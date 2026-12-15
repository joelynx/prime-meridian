import { bucket, type SeriesStore, type Hit, type GapSpan } from './SeriesStore.ts'
import { niceTicks, scaleEngine, truncationRatio, unfoldedRange, viewport, volatility, type ScaleMode, type Pin } from './ScaleEngine.ts'
import { pen, type DrawCommand } from './DrawCommand.ts'
import type { ChartPlugin, PluginContext } from './Plugin.ts'

const bg = 0xff10141d, grid = 0xff1e2531, border = 0xff293140, ink = 0xffdbe3f2, muted = 0xff8c99af
const up = 0xff24c5a0, down = 0xfff36779, accent = 0xffa99aff, amber = 0xfff5bb69
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max))
const format = (v: number, decimals: number) => v.toFixed(decimals).replace(/\B(?=(\d{3})+\.)/g, ',')
const date = (t: number) => new Date(t * 1000).toISOString()
const hour = (t: number) => date(t).slice(11, 16)
const day = (t: number) => date(t).slice(5, 10).replace('-', '/')
const age = (sec: number) => {
  const m = Math.floor(sec / 60)
  return (m >= 1440 ? Math.floor(m / 1440) + 'd ' : '') + (m >= 60 ? Math.floor(m / 60) % 24 + 'h ' : '') + m % 60 + 'm'
}
const formatZoom = (z: number) => z >= 1000 ? (z / 1000).toFixed(1) + 'k' : z >= 10 ? Math.round(z).toString() : z.toFixed(1)

export type Features = { ray: boolean; pin: boolean; caliper: boolean; bezel: boolean; floor: boolean }
export type Point = { x: number; y: number }
type Ray = { hitTime?: number; crossingTime?: number; unseen: boolean }
type Guide = { name: 'SESSION HIGH' | 'SESSION LOW' | 'PIN' | 'LEVEL'; value: number; color: number }
type HitBox = { x: number; y: number; w: number; h: number }

export function createScene(spacing = 9) {
  const view = viewport(1, 60, spacing), scale = scaleEngine()
  function price(v: number) {
    // Preserve instrument tick precision (e.g. 5-decimal EUR/USD) while unfolded to $0
    const span = unfold > 0 && cropBounds ? Math.max(1e-9, cropBounds.high - cropBounds.low) : scale.span
    return format(v, span < 0.05 ? 5 : span < 1 ? 4 : span < 10 ? 3 : 2)
  }
  const features: Features = { ray: true, pin: true, caliper: true, bezel: true, floor: true }
  const levels = new Set<number>()
  const plugins: ChartPlugin[] = []
  const pills: { x: number; y: number; w: number; guide: Guide }[] = []
  const levelDelBoxes: { x: number; y: number; w: number; h: number; value: number }[] = []
  let floorBox: HitBox | undefined
  let rayPinBox: (HitBox & { hitTime: number }) | undefined
  let revealed: Guide | undefined
  let mode: ScaleMode = 'auto', pin: Pin | undefined
  let width = 0, height = 0, L = 32, R = 0, H = 0
  const T = 40
  let series: SeriesStore, gaps: GapSpan[] = [], baseline = { atr: 1 }
  let revision = -1, cachedBase: SeriesStore | undefined, baseVersion = -1
  const memo = new Map<number, { index: number; value: number; result: Hit; crossing?: number }>()
  let target: Point | undefined
  let ray: Ray | undefined
  let unfold = 0
  let cropBounds: { low: number; high: number } | undefined
  let lastOutages: readonly GapSpan[] = []

  const py = (p: number) => T + scale.y(p)
  const X = (t: number) => L + view.x(t)
  const center = (t: number) => X(t + view.seconds / 2)
  const inside = (p: Point) => p.x >= L && p.x <= R && p.y >= T && p.y <= T + H
  const inAxis = (p: Point) => p.x > R && p.x <= width && p.y >= T && p.y <= T + H
  const inBox = (p: Point, b?: HitBox) => !!b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h

  function bezelAt(p: Point) {
    if (inBox(p, floorBox)) return undefined
    return pills.find(b => p.x >= b.x && p.x <= b.x + b.w && Math.abs(p.y - b.y) <= 9)?.guide
  }
  function levelDeleteAt(p: Point) {
    // Reverse order so the topmost (most recently painted) chip wins on overlap
    for (let i = levelDelBoxes.length - 1; i >= 0; i--) {
      if (inBox(p, levelDelBoxes[i])) return levelDelBoxes[i].value
    }
    return undefined
  }
  function clearReveal() {
    revealed = undefined
    pills.length = 0
  }
  function revealAt(p: Point) {
    const guide = bezelAt(p)
    if (!features.bezel || !guide) return false
    mode = 'auto'
    revealed = guide
    pills.length = 0
    return true
  }
  function setUnfold(value: number) {
    const next = clamp(value, 0, 1)
    if (next > 0 && unfold === 0 && series?.length && scale.span > 0) {
      cropBounds = { low: scale.price(H), high: scale.price(0) }
    } else if (next === 0) {
      cropBounds = undefined
    }
    unfold = next
  }
  function resize(w: number, h: number) {
    pills.length = 0
    levelDelBoxes.length = 0
    floorBox = undefined
    width = w
    height = h
    L = features.caliper ? 32 : 7
    R = Math.max(L + 1, w - (w < 480 ? 77 : 92))
    H = Math.max(1, h - T - 36)
    view.resize(R - L)
  }
  function prepare(data: SeriesStore, base: SeriesStore, dt: number, reset: boolean) {
    if (series !== data || revision !== data.version) {
      memo.clear()
      ray = target = rayPinBox = undefined
      series = data
      revision = data.version
      if (series.length) baseline = volatility(series)
    }
    if (cachedBase !== base || baseVersion !== base.version) {
      cachedBase = base
      gaps = base.gaps
      baseVersion = base.version
    }
    if (!series.length) { clearReveal(); cropBounds = undefined; return false }
    const { a, b } = view.window(series)
    const range = series.range(Math.min(a, series.length - 1), Math.max(1, b))
    if (unfold > 0) {
      if (!cropBounds) {
        scale.update(range.low, range.high, H, baseline.atr, mode, dt, true)
        cropBounds = { low: scale.price(H), high: scale.price(0) }
      } else if (range.high > cropBounds.high) {
        // Never clip live breakouts above the frozen unfold ceiling
        cropBounds = { low: cropBounds.low, high: range.high * 1.01 }
      }
      if (cropBounds.low > 0) {
        const u = unfoldedRange(cropBounds.low, cropBounds.high, unfold)
        scale.setBounds(u.low, u.high, H)
        return false
      }
    }
    if (revealed) {
      const selected = revealed
      revealed = features.bezel ? marks().find(m => m.name === selected.name &&
        (m.name !== 'LEVEL' || m.value === selected.value)) : undefined
      if (revealed) {
        range.low = Math.min(range.low, revealed.value)
        range.high = Math.max(range.high, revealed.value)
      }
    }
    const moving = scale.update(range.low, range.high, H, baseline.atr, mode, dt, reset)
    if (unfold === 0) cropBounds = { low: scale.price(H), high: scale.price(0) }
    return moving
  }

  let badgeSlot = 0
  function makeContext(pointer?: Point, resetSlots = false): PluginContext {
    if (resetSlots) badgeSlot = 0
    return {
      series,
      base: cachedBase ?? series,
      view,
      scale,
      plot: { left: L, top: T, width: view.width, height: H },
      width,
      height,
      py,
      px: X,
      center,
      price,
      pointer,
      pin,
      unfold,
      visible: view.window(series),
      outages: lastOutages,
      nextBadgeY: () => T + 28 + (badgeSlot++) * 22,
    }
  }

  function axes(p: ReturnType<typeof pen>) {
    const lowPrice = scale.price(H), highPrice = scale.price(0)
    for (const value of niceTicks(lowPrice, highPrice, H / 64)) {
      const y = py(value)
      if (y < T + 8 || y > H + T - 7) continue
      p.line(L, y, R, y, grid)
      p.text(R + 12, y, price(value), muted)
    }
    const seconds = view.seconds, spacingVal = view.spacing
    const step = [60, 120, 300, 600, 900, 1800, 3600, 7200, 14400, 21600, 43200, 86400, 172800, 604800, 2592000]
      .find(s => s * spacingVal >= 95 * seconds) ?? Math.ceil(95 * seconds / spacingVal)
    const start = Math.ceil(view.time(0) / step) * step
    for (let t = start; t < view.time(view.width); t += step) {
      const x = X(t)
      p.line(x, T, x, T + H, grid)
      if (x > 22 && x < R - 16) p.text(x, height - 17, t % 86400 === 0 || step >= 86400 ? day(t) : hour(t), muted, 11, 'center')
    }
    p.line(R, T, R, T + H, border)

    const atTrueZero = lowPrice <= 1e-9 && unfold >= 0.99
    // Declared Floor: replace straight bottom border with a crisp sawtooth tear whenever yMin > 0.
    const truncated = features.floor && lowPrice > 1e-9 && highPrice > lowPrice
    if (truncated) {
      const stepX = 12, amp = 2.6, baseY = T + H
      let prevX = L, prevY = baseY
      for (let x = L + stepX / 2, flip = 1; prevX < R; x += stepX / 2, flip = -flip) {
        const nx = Math.min(R, x)
        const ny = nx >= R ? baseY : baseY + flip * amp
        p.line(prevX, prevY, nx, ny, 0xbb62708a, 1.2)
        prevX = nx
        prevY = ny
      }
    } else {
      p.line(L, H + T, R, H + T, atTrueZero ? 0xff24c5a0 : border)
    }
    p.text((width + R) / 2, height - 17, atTrueZero ? '$0 UTC' : 'UTC', atTrueZero ? up : muted, 10, 'center')

    // Declared Floor clickable pill (bottom-right inside plot — guaranteed compact Restore fallback at 300px).
    floorBox = undefined
    const refLow = cropBounds?.low ?? lowPrice
    const refHigh = cropBounds?.high ?? highPrice
    if (features.floor && refLow > 0 && refHigh > refLow && width >= 260) {
      const info = unfoldedRange(refLow, refHigh, unfold)
      const pctStr = info.spanPct < 0.1 ? info.spanPct.toFixed(3) : info.spanPct < 10 ? info.spanPct.toFixed(2) : info.spanPct.toFixed(1)
      let label = unfold > 0.02
        ? (width < 520 ? 'Restore' : `${pctStr}% of price · Restore`)
        : (width < 520 ? `×${formatZoom(info.zoom)} · $0` : `×${formatZoom(info.zoom)} zoom · Show $0`)
      let w = label.length * 6.5 + 20
      if (R - w - 6 <= L + 4) {
        label = unfold > 0.02 ? 'Restore' : 'Show $0'
        w = label.length * 6.5 + 16
      }
      const bx = R - w - 6, by = T + H - 19
      if (bx > L + 4) {
        floorBox = { x: bx, y: by, w, h: 18 }
        p.rect(bx, by, w, 18, unfold > 0.02 ? 0xf528223d : 0xf21b2231, 4)
        p.line(bx, by, bx + w, by, unfold > 0.02 ? accent : amber, 1)
        p.text(bx + w / 2, by + 9, label, unfold > 0.02 ? accent : amber, 10, 'center')
      }
    }

    if (!features.caliper) return
    const pixels = H * baseline.atr / scale.span
    const mid = T + H / 2, top = mid - pixels / 2, bottom = mid + pixels / 2
    const a = clamp(top, T + 14, T + H - 34), b = clamp(bottom, T + 14, T + H - 34)
    const cx = L / 2
    if (H >= 48) {
      p.line(cx, a, cx, b, accent)
      for (const [y, dir] of [[a, top < a ? 1 : 0], [b, bottom > b ? -1 : 0]]) {
        p.line(cx - 5, y, cx + 5, y, accent)
        if (dir) {
          const d = dir * Math.min(4, (b - a) / 2)
          p.line(cx - 4, y + d, cx, y, accent)
          p.line(cx + 4, y + d, cx, y, accent)
        }
      }
    }
    p.text(cx, b + 13, 'ATR', accent, 9, 'center')
    const pixelLabel = Math.round(pixels) + 'px'
    p.text(cx, b + 25, pixelLabel, muted, Math.min(9, 46 / pixelLabel.length), 'center')
    const ratio = pixels / 14
    const label = atTrueZero ? 'TRUE ZERO FLOOR'
      : unfold > 0.02 ? 'UNFOLDING TO $0'
      : mode === 'locked' ? 'ATR LOCK'
      : ratio.toFixed(1) + '× ' + (ratio > 1.2 ? 'STRETCHED' : ratio < 0.8 ? 'COMPRESSED' : 'TRUE SCALE')
    if (width >= 560) p.text(R - 4, 19, label, atTrueZero ? up : unfold > 0.02 ? accent : ratio > 1.2 ? amber : accent, 11, 'right')
    else {
      const short = atTrueZero ? '$0' : unfold > 0.02 ? '→0' : ratio.toFixed(1) + '×'
      p.text(cx, a - 12, short, atTrueZero ? up : ratio > 1.2 ? amber : accent, Math.min(9, 46 / short.length), 'center')
    }
  }

  function marks() {
    const result: Guide[] = []
    if (features.bezel) {
      const all = series.range()
      result.push({ name: 'SESSION HIGH', value: all.high, color: muted }, { name: 'SESSION LOW', value: all.low, color: muted })
    }
    if (pin && features.pin) result.push({ name: 'PIN', value: pin.price, color: accent })
    for (const value of levels) result.push({ name: 'LEVEL', value, color: amber })
    return result
  }

  function guides(p: ReturnType<typeof pen>, last: number) {
    levelDelBoxes.length = 0
    const space = [L + 5, L + 5], hidden = [0, 0]
    const bottomRightLimit = floorBox ? floorBox.x - 24 : R - 28
    for (const guide of marks()) {
      const { name, value, color } = guide
      const y = py(value)
      if (y >= T && y <= T + H) {
        p.line(L, y, R, y, (color & 0xffffff) + 0x66000000)
        if (Math.abs(y - py(last)) > 17 && y > T + 10 && y < T + H - 10) {
          const textLabel = name + '  ' + price(value)
          p.text(L + 6, y - 8, textLabel, color, 10)
          if (name === 'LEVEL') {
            const dx = L + 12 + textLabel.length * 6.2
            levelDelBoxes.push({ x: dx - 4, y: y - 16, w: 18, h: 16, value })
            p.rect(dx - 2, y - 15, 14, 14, 0xd0262c3b, 3)
            p.text(dx + 5, y - 8, '×', down, 10, 'center')
          }
        }
      } else if (features.bezel) {
        const side = y < T ? 0 : 1, pos = side ? T + H - 10 : T + 10
        const delta = value - last, distance = Math.abs(delta) / baseline.atr
        const pctLabel = last > 0 ? ((delta >= 0 ? '+' : '') + (delta / last * 100).toFixed(2) + '%') : 'n/a'
        const label = (width < 620 ? name.replace('SESSION ', '') : name) + ' ' + pctLabel + ' · ' + distance.toFixed(distance < 10 ? 1 : 0) + ' ATR'
        const w = 29 + label.length * 6.7, x = space[side]
        const limit = side === 1 ? bottomRightLimit : R - 28
        if (x + w > limit) { hidden[side]++; continue }
        const tint = (((color === muted ? ink : color) & 0xffffff) + Math.round(180 + 75 * Math.exp(-distance / 4)) * 0x1000000) >>> 0
        pills.push({ x, y: pos, w, guide })
        p.rect(x, pos - 9, w, 18, 0xf5212938, 4)
        p.line(x + 6, pos + (side ? -2 : 2), x + 10, pos + (side ? 2 : -2), tint, 1.5)
        p.line(x + 10, pos + (side ? 2 : -2), x + 14, pos + (side ? -2 : 2), tint, 1.5)
        p.text(x + 20, pos, label, tint, 11)
        space[side] += w + 6
      }
    }
    hidden.forEach((n, i) => {
      if (n) p.text(i ? bottomRightLimit + 18 : R - 4, i ? T + H - 10 : T + 10, '+' + n, muted, 10, 'right')
    })
  }

  function base(outages: readonly GapSpan[] = []) {
    lastOutages = outages
    pills.length = 0
    const out: DrawCommand[] = [], p = pen('base', out)
    p.rect(0, 0, width, height, bg)
    if (!series?.length) {
      p.text(width / 2, height / 2, 'Waiting for history…', muted, 12, 'center')
      return out
    }
    axes(p)
    const { a, b, left, right } = view.window(series)
    const dense = view.spacing < 1
    const bars = dense ? series.bins(a, b, view.spacing / view.seconds, left)
      : Array.from({ length: b - a }, (_, i) => series.at(i + a))

    // Declared Floor unfolded visual proof: honest altitude band + cropped-shape ghost polyline
    if (features.floor && unfold > 0.02 && cropBounds && cropBounds.low > 0) {
      const bandTop = clamp(py(cropBounds.high), T, T + H)
      const bandBot = clamp(py(cropBounds.low), T, T + H)
      const bandH = Math.max(1, bandBot - bandTop)
      p.rect(L, bandTop, R - L, bandH, 0x2224c5a0)
      p.line(L, bandTop, R, bandTop, 0x6624c5a0)
      p.line(L, bandBot, R, bandBot, 0x6624c5a0)
      const cropSpan = Math.max(1e-9, cropBounds.high - cropBounds.low)
      const ghostY = (v: number) => clamp(T + H * (cropBounds!.high - v) / cropSpan, T, T + H)
      // Cap ghost segments to <= 320 for 60 FPS on dense windows
      const stride = Math.max(1, Math.ceil(bars.length / 320))
      let prevX: number | undefined, prevY: number | undefined
      for (let i = 0; i < bars.length; i += stride) {
        const bx = center(bars[i].time)
        if (bx < L || bx >= R) continue
        const by = ghostY(bars[i].close)
        if (prevX !== undefined && prevY !== undefined) p.line(prevX, prevY, bx, by, 0x45a99aff, 1.2)
        prevX = bx
        prevY = by
      }
      const info = unfoldedRange(cropBounds.low, cropBounds.high, unfold)
      const pctLabel = info.spanPct < 0.1 ? info.spanPct.toFixed(3) : info.spanPct.toFixed(2)
      const note = `Magnified ghost (${formatZoom(info.zoom)}×) · Real band = ${pctLabel}% (${bandH.toFixed(1)}px of ${Math.round(H)}px)`
      p.text(L + 8, clamp(bandBot + 16, T + 24, T + H - 32), note, muted, 10)
    }

    let lo = 0, hi = gaps.length, previous = -Infinity, nextLabel = -Infinity
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (gaps[mid].to < left) lo = mid + 1
      else hi = mid
    }
    for (let i = lo; i < gaps.length && gaps[i].from <= right; i++) {
      const g = gaps[i]
      const x = Math.max(L, X(g.from)), w = Math.max(2, Math.min(R, X(g.to)) - x)
      if (x < previous + 2) continue
      previous = x
      const outage = outages.some(o => o.from < g.to && o.to > g.from)
      p.rect(x, T, w, H, outage ? 0x22f06a78 : 0x16f5bb69)
      if (x >= nextLabel) {
        p.dash(x, T, x, T + H, outage ? 0x99f06a78 : 0x88f5bb69)
        p.text(x + 3, T + H - (features.floor ? 34 : 28), outage ? 'OUTAGE' : 'GAP', outage ? down : amber, 10)
        nextLabel = x + (outage ? 50 : 36)
      }
    }
    if (pin && features.pin) {
      const x = X(pin.time), l = Math.max(L, X(pin.start)), r = Math.min(R, X(pin.start + pin.duration))
      if (r > l) p.rect(l, T, Math.max(1, r - l), H, 0x30a99aff)
      if (x >= L && x <= R) {
        p.dash(x, T, x, T + H, accent)
        p.dot(x, T + 6, 4, accent)
        p.text(x, T + H - 27, 'PIN', accent, 10, 'center')
      }
    }

    const ctx = plugins.length ? makeContext(undefined, true) : undefined
    if (ctx) for (const pl of plugins) pl.beforeCandles?.(ctx, p)

    const body = Math.max(1, Math.floor(view.spacing * 0.71))
    const clip = (pr: number) => clamp(py(pr), T, T + H)
    let maxVol = 0
    for (const bar of bars) maxVol = Math.max(maxVol, bar.volume || 0)
    for (const bar of bars) {
      const x = dense ? Math.floor(center(bar.time)) : center(bar.time)
      if (x < L || x >= R) continue
      const color = bar.close >= bar.open ? up : down
      const w = Math.min(body, 2 * (x - L), 2 * (R - x))
      if (maxVol && bar.volume) {
        const h = H * 0.12 * bar.volume / maxVol
        p.rect(x - w / 2, T + H - h, w, h, (color & 0xffffff) + 0x44000000)
      }
      if (py(bar.low) < T || py(bar.high) > T + H) continue
      const top = clip(bar.high), bottom = clip(bar.low)
      if (view.spacing <= 2) p.rect(x, top, 1, Math.max(1, bottom - top), color)
      else {
        p.line(x, top, x, bottom, color)
        const oa = clip(bar.open), oc = clip(bar.close)
        p.rect(x - w / 2, Math.min(oa, oc), w, Math.max(1, Math.abs(oa - oc)), color)
      }
    }
    const last = series.at(series.length - 1)
    guides(p, last.close)
    const y = py(last.close), color = last.close >= last.open ? up : down
    if (y >= T && y <= T + H) {
      p.dash(L, y, R, y, (color & 0xffffff) + 0xaa000000, 3, 4)
      p.rect(R + 1, y - 11, width - R - 3, 22, color, 4)
      p.text((R + width) / 2, y, price(last.close), bg, 11, 'center')
      const x = center(last.time)
      if (x >= L && x < R) {
        p.dot(x, y, 7, (color & 0xffffff) + 0x30000000)
        p.dot(x, y, 3, color)
      }
    }
    if (ctx) for (const pl of plugins) pl.afterBase?.(ctx, p)
    return out
  }

  function memoryAt(pointer: Point) {
    if (!features.ray || !series?.length || !inside(pointer)) return
    const y = Math.round(pointer.y), value = scale.price(y - T)
    const t = bucket(view.time(pointer.x - L), view.seconds), index = series.lowerBound(t)
    let entry = memo.get(y)
    if (!entry || entry.index !== index || entry.value !== value) {
      const first = series.lastSeen(index, value)
      const i = view.indexAt(series, pointer.x - L)
      const currentGap = i > 0 && (series.at(i).open - value) * (series.at(i - 1).close - value) < 0
      const crossing = currentGap ? i : first.kind === 'gap' ? first.index : undefined
      const result = first.kind === 'gap' ? series.lastSeen(index, value, false) : first
      entry = { index, value, result, crossing }
      memo.set(y, entry)
    }
    const hitTime = entry.result.index >= 0 ? series.at(entry.result.index).time : undefined
    const crossingTime = entry.crossing === undefined ? undefined : series.at(entry.crossing).time
    return { hitTime, crossingTime, unseen: hitTime === undefined, bars: index - entry.result.index }
  }

  function overlay(pointer?: Point) {
    const out: DrawCommand[] = [], p = pen('overlay', out)
    ray = target = rayPinBox = undefined
    if (!series?.length) return out
    let i = series.length - 1
    if (pointer && inAxis(pointer)) {
      // Direct-click level stamp preview on the right Y-axis (zero Shift+Click required!)
      const y = Math.round(pointer.y), value = scale.price(y - T)
      p.dash(L, y, R, y, 0x88f5bb69, 3, 4)
      p.rect(R + 1, y - 11, width - R - 3, 22, amber, 3)
      p.text((R + width) / 2, y, '+ ' + price(value), bg, 10, 'center')
    } else if (pointer && inside(pointer) && !bezelAt(pointer) && !inBox(pointer, floorBox)) {
      const x = pointer.x, y = Math.round(pointer.y)
      const t = bucket(view.time(x - L), view.seconds)
      i = view.indexAt(series, x - L)
      const value = scale.price(y - T)
      p.dash(x, T, x, T + H, 0xaa9caabe)
      p.dash(features.ray ? x : L, y, R, y, 0xaa9caabe)
      p.rect(R + 1, y - 11, width - R - 3, 22, ink, 3)
      p.text((R + width) / 2, y, price(value), bg, 11, 'center')
      const partial = i >= 0 && cachedBase && view.seconds > cachedBase.seconds &&
        cachedBase.lowerBound(t + view.seconds) - cachedBase.lowerBound(t) < view.seconds / cachedBase.seconds
      const half = partial ? 82 : 54
      const tx = clamp(x, half + 2, R - half - 2)
      p.rect(tx - half, T + H + 4, half * 2, 24, border, 4)
      p.text(tx, height - 19, day(t) + ' ' + hour(t) + (partial ? ' (partial)' : ''), ink, 11, 'center')
      const memory = memoryAt(pointer)
      if (memory) {
        const { hitTime, crossingTime, unseen, bars } = memory
        ray = { hitTime, crossingTime, unseen }
        const found = !unseen, start = hitTime ?? view.time(0)
        const sx = Math.max(L, center(start)), color = found ? accent : amber
        p.dash(found ? sx : L, y, x, y, color, 5, 3)
        if (found && center(start) >= L) {
          target = { x: sx, y }
          p.dot(sx, y, 7, 0x35a99aff)
          p.dot(sx, y, 4.5, color)
        }
        if (crossingTime !== undefined) {
          const gx = X(crossingTime)
          if (gx >= L && gx <= R) { p.dot(gx, y, 5, amber); p.dot(gx, y, 3, bg) }
        }
        const label = found ? 'last here · ' + bars + (bars === 1 ? ' bar' : ' bars') + ' · ' + age(t - start) + ' ago' : 'unseen in loaded window'
        const pinChipW = found ? 36 : 0
        const w = label.length * 6.7 + 14 + pinChipW, lx = clamp(x - w - 8, L, R - w)
        const ly = y < T + 36 ? y + 17 : y - 17
        p.rect(lx, ly - 10, w, 20, 0xf5222838, 4)
        p.text(lx + 7, ly, label, color, 11)
        if (found && hitTime !== undefined) {
          const cx = lx + w - pinChipW + 2
          rayPinBox = { x: cx, y: ly - 9, w: pinChipW - 4, h: 18, hitTime }
          p.rect(cx, ly - 8, pinChipW - 4, 16, 0x40a99aff, 3)
          p.text(cx + (pinChipW - 4) / 2, ly, 'Pin', ink, 10, 'center')
        }
      }
      // When hovered candle differs from latest close under a truncated floor, show apparent vs actual %
      if (features.floor && unfold === 0 && i >= 0 && i < series.length - 1) {
        const lowP = scale.price(H), hov = series.at(i).close, latestClose = series.at(series.length - 1).close
        const { apparentRatio, actualPct } = truncationRatio(hov, latestClose, lowP)
        if (apparentRatio >= 1.5 && Number.isFinite(actualPct) && Math.abs(actualPct) < 50 && width >= 620) {
          const ratioText = `${apparentRatio.toFixed(1)}× taller on screen · ${actualPct >= 0 ? '+' : ''}${actualPct.toFixed(2)}% actual`
          const rw = ratioText.length * 6.3 + 14
          p.rect(L + 6, T + 6, rw, 18, 0xe81a2030, 4)
          p.text(L + 13, T + 15, ratioText, amber, 10)
        }
      }
    }
    if (i < 0) p.text(L + 5, 19, 'No candle at this time', muted)
    else {
      const b = series.at(i), color = b.close >= b.open ? up : down
      const compact = width < 440
      let x = compact ? 5 : L + 4
      for (const [key, number] of [['O', b.open], ['H', b.high], ['L', b.low], ['C', b.close], ['V', b.volume]] as const) {
        if (number == null || !Number.isFinite(number)) continue
        const label = key === 'V' ? format(number, 2) : price(number)
        const w = compact ? label.length * 6.1 + 18 : label.length * 6.7 + 30
        if (x + w > (width >= 560 ? R - 135 : width)) break
        p.text(x, 19, key, muted, compact ? 10 : 11)
        p.text(x + (compact ? 10 : 14), 19, label, color, compact ? 10 : 11)
        x += w
      }
    }
    if (plugins.length) {
      const ctx = makeContext(pointer)
      for (const pl of plugins) pl.afterOverlay?.(ctx, p)
    }
    return out
  }

  function describe(pointer?: Point) {
    if (!series?.length) {
      return { bars: 0, scaleMode: mode, unfold, plugins: plugins.map(p => p.id) }
    }
    const { a, b } = view.window(series)
    const first = series.at(Math.min(a, series.length - 1))
    const last = series.at(Math.max(0, b - 1))
    const refLow = cropBounds?.low ?? scale.price(H)
    const refHigh = cropBounds?.high ?? scale.price(0)
    const floorInfo = unfoldedRange(refLow, refHigh, unfold)
    const ctx = makeContext(pointer)
    const pluginDetails: Record<string, unknown> = {}
    for (const pl of plugins) {
      if (pl.describe) pluginDetails[pl.id] = pl.describe(ctx)
    }
    return {
      bars: series.length,
      visibleBars: Math.max(0, b - a),
      visibleChangePct: Number((((last.close - first.open) / (first.open || 1)) * 100).toFixed(4)),
      priceRange: { low: scale.price(H), high: scale.price(0) },
      floor: { zoom: Number(floorInfo.zoom.toFixed(2)), spanPct: Number(floorInfo.spanPct.toFixed(4)), unfold },
      scaleMode: mode,
      gaps: gaps.length,
      levels: levels.size,
      pinTime: pin?.time,
      features: { ...features },
      plugins: plugins.map(p => ({ id: p.id, label: p.label, credit: p.credit })),
      pluginDetails,
    }
  }

  return {
    view, scale, features, levels, resize, prepare, base, overlay, inside, inAxis, memoryAt, revealAt, clearReveal,
    describe, setUnfold,
    overBezel: (p: Point) => !!bezelAt(p),
    overFloor: (p: Point) => inBox(p, floorBox),
    overRayPin: (p: Point) => inBox(p, rayPinBox) ? rayPinBox!.hitTime : undefined,
    levelDeleteAt,
    use(plugin: ChartPlugin) {
      const idx = plugins.findIndex(x => x.id === plugin.id)
      if (idx >= 0) plugins[idx] = plugin
      else plugins.push(plugin)
    },
    unuse(id: string) {
      const idx = plugins.findIndex(x => x.id === id)
      if (idx >= 0) plugins.splice(idx, 1)
    },
    get plugins(): readonly ChartPlugin[] { return plugins },
    get unfold() { return unfold },
    get mode() { return mode },
    get priceRange() { return { low: scale.price(H), high: scale.price(0) } },
    get ray() { return ray && { ...ray } },
    get lastPriceLabel() { return series?.length ? price(series.at(series.length - 1).close) : undefined },
    get plot() { return { left: L, top: T, width: view.width, height: H } },
    get left() { return L }, get pin() { return pin }, get target() { return target },
    priceAt: (y: number) => scale.price(y - T),
    setMode(value: ScaleMode) { clearReveal(); mode = value },
    setPin(value?: Pin) {
      if (revealed?.name === 'PIN') clearReveal()
      pin = value
    },
  }
}
