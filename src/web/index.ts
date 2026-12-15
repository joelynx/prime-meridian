import { createAggregator, frames, type Timeframe } from '../core/Aggregator.ts'
import { createScene, type Features, type Point } from '../core/SceneBuilder.ts'
import type { Bar, GapSpan, Tick } from '../core/SeriesStore.ts'
import type { ScaleMode } from '../core/ScaleEngine.ts'
import type { ChartPlugin, PluginContext, PenApi } from '../core/Plugin.ts'
import { renderer } from './CanvasRenderer.ts'
import { inputController } from './InputController.ts'

export type { Bar, Tick, Timeframe, Features, ScaleMode, ChartPlugin, PluginContext, PenApi }
export type Options = { timeframe?: Timeframe; features?: Partial<Features>; scaleMode?: ScaleMode; visibleBars?: number }
export type Update = { type: 'history' | 'tick' | 'bar' | 'pin' | 'timeframe' | 'level' | 'scale' | 'paint' | 'plugin'; last?: Bar; pinTime?: number }

export function createChart(container: HTMLElement, options: Options = {}) {
  const data = createAggregator(), scene = createScene(), view = scene.view
  const root = document.createElement('div')
  root.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden'
  const layers = (['base', 'overlay'] as const).map(name => {
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;user-select:none;cursor:crosshair'
    canvas.setAttribute('aria-label', name === 'base' ? 'Price chart' : 'Chart interaction')
    root.appendChild(canvas)
    return { canvas, ...renderer(canvas) }
  })
  container.appendChild(root)
  let frame = options.timeframe ?? '1m'
  Object.assign(scene.features, options.features)
  scene.setMode(options.scaleMode ?? 'auto')
  view.hop(frames[frame])
  const subs = new Set<(e: Update) => void>()
  const series = () => data.view(frame)
  let raf: number | undefined, previous = 0, dirty = true, reset = true, dead = false, follow = true
  let pointer: Point | undefined, w = 0, h = 0, paints = 0, duplicates = 0
  let outages: GapSpan[] = []
  let unfoldTarget = 0, markMode = false

  function emit(type: Update['type']) {
    if (!subs.size) return
    const s = series()
    const event = { type, last: s.length ? s.at(s.length - 1) : undefined, pinTime: scene.pin?.time }
    for (const fn of subs) fn(event)
  }
  function invalidate(base = true) {
    if (dead) return
    dirty ||= base
    if (raf === undefined) raf = requestAnimationFrame(paint)
  }
  function interactiveCursor(p?: Point) {
    if (!p) return 'crosshair'
    if (scene.overFloor(p) || scene.overBezel(p) || scene.overRayPin(p) !== undefined
      || scene.levelDeleteAt(p) !== undefined || scene.inAxis(p)) return 'pointer'
    return markMode ? 'cell' : 'crosshair'
  }
  function paint(now: number) {
    raf = undefined
    const dt = Math.min(0.05, Math.max(0.001, (now - previous) / 1000))
    previous = now
    input.advance(dt)
    // Smooth 350ms logarithmic floor unfold tween (host-driven; core stays clock-free)
    if (Math.abs(scene.unfold - unfoldTarget) > 0.001) {
      const step = dt / 0.35
      const next = scene.unfold < unfoldTarget
        ? Math.min(unfoldTarget, scene.unfold + step)
        : Math.max(unfoldTarget, scene.unfold - step)
      scene.setUnfold(next)
      dirty = true
    } else if (scene.unfold !== unfoldTarget) {
      scene.setUnfold(unfoldTarget)
      dirty = true
    }
    if (dirty) {
      const moving = scene.prepare(series(), data.base, dt, reset)
      reset = dirty = false
      layers[0].paint(scene.base(outages))
      if (moving || scene.unfold !== unfoldTarget) invalidate()
    }
    layers[1].paint(scene.overlay(pointer))
    layers[1].canvas.style.cursor = interactiveCursor(pointer)
    paints++
    emit('paint')
  }
  function latest() {
    const s = series()
    return s.length ? s.at(s.length - 1).time + view.seconds : 0
  }
  function atLiveEdge() {
    const s = series()
    return !s.length || view.indexToX(s, s.length - 1) <= view.width
  }
  function tail() {
    view.anchor(latest(), view.width - (options.visibleBars ? 0 : Math.min(view.width * 0.08, 65)))
  }
  function bound() {
    const s = series()
    if (!s.length) return
    const first = view.x(s.at(0).time), end = view.x(latest())
    if (end < view.width * 0.15) view.pan(view.width * 0.15 - end)
    else if (first > view.width * 0.85) view.pan(view.width * 0.85 - first)
    follow = !scene.pin && atLiveEdge() && Math.abs(view.x(latest()) - view.width) < view.width * 0.1
  }
  function resize(width = container.clientWidth, height = container.clientHeight) {
    if (dead) return
    w = Math.max(1, width)
    h = Math.max(1, height)
    for (const layer of layers) layer.resize(w, h)
    scene.resize(w, h)
    if (follow) tail()
    reset = true
    invalidate()
  }
  function clearPin() {
    scene.setPin()
    emit('pin')
    invalidate()
  }
  function pinX(px: number, exactTime?: number) {
    if (!scene.features.pin) return
    const pin = view.pinAt(series(), px, exactTime)
    if (!pin) return
    input.stop()
    scene.setPin(pin)
    follow = false
    emit('pin')
    invalidate()
  }
  function resetFloor() {
    if (unfoldTarget !== 0 || scene.unfold !== 0) {
      unfoldTarget = 0
      scene.setUnfold(0)
      reset = true
    }
  }
  function toggleUnfold() {
    if (dead || !scene.features.floor || !series().length) return
    input.stop()
    scene.clearReveal()
    unfoldTarget = unfoldTarget > 0.5 ? 0 : 1
    emit('scale')
    invalidate()
  }
  function setUnfold(value: number) {
    if (dead) return
    const clamped = Math.max(0, Math.min(1, value))
    unfoldTarget = clamped
    scene.setUnfold(clamped)
    emit('scale')
    invalidate()
  }
  function pan(dx: number) { resetFloor(); scene.clearReveal(); view.pan(dx); bound(); invalidate() }
  function zoom(factor: number, x: number) {
    const s = series()
    if (!s.length) return
    resetFloor()
    scene.clearReveal()
    const count = (latest() - s.at(0).time) / view.seconds
    view.zoom(Math.max(factor, Math.min(9, view.width * 0.8 / count) / view.spacing), x - scene.left)
    bound()
    invalidate()
  }

  const input = inputController(layers[1].canvas, {
    pan, zoom, invalidate, clearPin,
    hover(p) { pointer = p; invalidate(false) },
    click(p, shift, alt) {
      if (!series().length) return
      // 1. Direct-click Y-axis price level stamp (no Shift+Click required)
      if (scene.inAxis(p)) {
        const price = scene.priceAt(p.y)
        if (Number.isFinite(price)) {
          scene.levels.add(price)
          emit('level')
          invalidate()
        }
        return
      }
      if (!scene.inside(p)) return
      // 2. Declared Floor pill has explicit hit-test priority over bezel
      if (!shift && !alt && scene.overFloor(p)) {
        toggleUnfold()
        return
      }
      // 3. Direct-click level deletion chip (×)
      if (!shift && !alt) {
        const delVal = scene.levelDeleteAt(p)
        if (delVal !== undefined) {
          scene.levels.delete(delVal)
          emit('level')
          invalidate()
          return
        }
      }
      // 4. Direct-click Memory Ray Pin chip (works for both on-screen & off-screen hits; no Alt+Click required)
      if (!shift && !alt && scene.features.ray && scene.features.pin) {
        const chipHit = scene.overRayPin(p)
        if (chipHit !== undefined) {
          const time = chipHit + view.seconds / 2
          const px = view.x(time)
          pinX(px < 0 ? p.x - scene.left : px, time)
          return
        }
      }
      // 5. Perimeter Bezel pill click
      if (!shift && !alt && scene.revealAt(p)) {
        resetFloor()
        input.stop()
        pointer = undefined
        reset = true
        emit('scale')
        invalidate()
        return
      }
      // 6. Optional mark-level toggle mode OR Shift+Click power shortcut
      if (shift || markMode) {
        const price = scene.priceAt(p.y)
        const near = [...scene.levels].find(v => Math.abs(v - price) < Math.abs(scene.priceAt(p.y + 6) - price))
        if (near !== undefined) scene.levels.delete(near)
        else scene.levels.add(price)
        emit('level')
        invalidate()
        return
      }
      // 7. Alt+Click power shortcut for Memory Ray hit
      if (alt && scene.features.ray && scene.features.pin) {
        const start = scene.memoryAt(p)?.hitTime
        if (start === undefined) return
        const time = start + view.seconds / 2
        const px = view.x(time)
        pinX(px < 0 ? p.x - scene.left : px, time)
        return
      }
      const hit = scene.target
      const x = hit && Math.hypot(hit.x - p.x, hit.y - p.y) < 8 ? hit.x : p.x
      if (scene.pin && Math.abs(view.x(scene.pin.time) + scene.left - x) < 5) clearPin()
      else pinX(x - scene.left)
    },
  })

  const observer = new ResizeObserver(() => { if (!dead) resize() })
  observer.observe(container)
  resize()

  function afterData(before: number, type: 'bar' | 'tick' | 'history') {
    if (outages.length && data.base.length) {
      const gaps = data.base.gaps, newest = data.base.at(data.base.length - 1).time
      outages = outages.filter(o => o.to > newest || gaps.some(g => o.from < g.to && o.to > g.from))
    }
    if (follow && latest() !== before) tail()
    emit(type)
    invalidate()
  }

  return {
    setHistory(rows: readonly Bar[], { merge = false } = {}) {
      if (dead) return
      const before = latest()
      data.history(rows, !merge)
      if (!merge) {
        input.stop()
        resetFloor()
        outages = []
        scene.clearReveal()
        scene.setPin()
        scene.levels.clear()
        pointer = undefined
        duplicates = 0
        follow = reset = true
        view.zoom((options.visibleBars ? view.width / options.visibleBars : 9) / view.spacing, 0)
        tail()
      }
      afterData(before, 'history')
    },
    markOutage(from: number, to: number) {
      if (dead) return
      if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to) throw new RangeError('Invalid outage span')
      outages.push({ from, to })
      invalidate()
    },
    pushTick(t: Tick) {
      if (dead) return
      const before = latest()
      if (!data.tick(t)) { duplicates++; return }
      afterData(before, 'tick')
    },
    pushBar(b: Bar) {
      if (dead) return
      const before = latest()
      data.bar(b)
      afterData(before, 'bar')
    },
    setTimeframe(next: Timeframe) {
      if (dead || next === frame) return
      data.view(next)
      input.stop()
      resetFloor()
      scene.clearReveal()
      view.hop(frames[next], scene.pin)
      frame = next
      if (follow) tail()
      reset = true
      emit('timeframe')
      invalidate()
    },
    setPin(time: number) { if (!dead) pinX(view.x(time), time) },
    clearPin,
    addLevel(price: number) {
      if (!Number.isFinite(price)) throw new RangeError('Invalid level')
      if (!dead) { scene.levels.add(price); emit('level'); invalidate() }
      return price
    },
    removeLevel(price: number) { scene.levels.delete(price); emit('level'); invalidate() },
    setMarkMode(enabled: boolean) { markMode = !!enabled; invalidate(false) },
    setScaleMode(mode: ScaleMode) { resetFloor(); scene.setMode(mode); emit('scale'); invalidate() },
    toggleUnfold,
    setUnfold,
    setFeatures(features: Partial<Features>) {
      Object.assign(scene.features, features)
      if (features.pin === false) clearPin()
      if (features.floor === false) resetFloor()
      resize(w, h)
    },
    use(plugin: ChartPlugin) {
      if (dead) return () => {}
      scene.use(plugin)
      emit('plugin')
      invalidate()
      return () => {
        if (dead) return
        scene.unuse(plugin.id)
        emit('plugin')
        invalidate()
      }
    },
    unuse(id: string) {
      if (dead) return
      scene.unuse(id)
      emit('plugin')
      invalidate()
    },
    describe: () => scene.describe(pointer),
    resize, panBy: pan, zoomBy: (factor: number) => zoom(factor, scene.left + view.width / 2),
    goLive() { input.stop(); resetFloor(); scene.clearReveal(); clearPin(); follow = true; tail(); reset = true; invalidate() },
    subscribe(fn: (e: Update) => void) {
      if (!dead) subs.add(fn)
      return () => { subs.delete(fn) }
    },
    getDiagnostics() {
      return {
        activeListeners: input.listeners, activeTimers: input.timers, activeRafs: Number(raf !== undefined),
        observers: Number(!dead), subscriptions: subs.size, paints, duplicates, frame, bars: series().length, atLiveEdge: atLiveEdge(),
        gaps: data.base.gaps.length, levels: scene.levels.size, pinTime: scene.pin?.time, pinStart: scene.pin?.start,
        barSpacing: view.spacing, plot: scene.plot, ray: scene.ray, lastPriceLabel: scene.lastPriceLabel,
        scaleMode: scene.mode, priceRange: scene.priceRange, unfold: scene.unfold, plugins: scene.plugins.map(p => p.id),
        pinX: scene.pin ? view.x(scene.pin.time) + scene.left : undefined, destroyed: dead,
      }
    },
    destroy() {
      if (dead) return
      dead = true
      observer.disconnect()
      input.destroy()
      if (raf !== undefined) cancelAnimationFrame(raf)
      raf = undefined
      subs.clear()
      outages = []
      for (const p of [...scene.plugins]) scene.unuse(p.id)
      for (const { canvas } of layers) {
        canvas.width = 0
        canvas.height = 0
      }
      root.remove()
      data.history([])
      scene.prepare(data.base, data.base, 0, true)
      scene.setPin()
      scene.levels.clear()
    },
  }
}
export type Chart = ReturnType<typeof createChart>
