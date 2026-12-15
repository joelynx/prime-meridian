import type { ChartPlugin, PluginContext, PenApi } from '../core/Plugin.ts'

// Clock-Phase Fragility & Shift opt-in module.
// Concept inspired by & credited to JahanzaibMohsin9/second-look ("Shift the Clock").
// Computes from the underlying 1-minute base store how shifting aggregation boundaries
// by k minutes flips candle colors, marking clock-fragile candles and overlaying shifted bars.
export type PhaseShiftController = ChartPlugin & {
  setOffset(minutes: number): void
  getOffset(): number
}

export function phaseShiftPlugin(initialOffsetMinutes = 1): PhaseShiftController {
  let offsetMinutes = Math.max(0, Math.floor(initialOffsetMinutes))

  function shiftedBars(ctx: PluginContext, stepSec: number, shiftSec: number) {
    const base = ctx.base
    const out: { time: number; open: number; high: number; low: number; close: number; count: number }[] = []
    const { left, right } = ctx.visible
    const i0 = Math.max(0, base.lowerBound(left - stepSec))
    const i1 = Math.min(base.length, base.lowerBound(right + stepSec))
    let cur: { time: number; open: number; high: number; low: number; close: number; count: number } | undefined
    for (let i = i0; i < i1; i++) {
      const m = base.at(i)
      const bucketStart = Math.floor((m.time - shiftSec) / stepSec) * stepSec + shiftSec
      if (!cur || cur.time !== bucketStart) {
        cur = { time: bucketStart, open: m.open, high: m.high, low: m.low, close: m.close, count: 1 }
        out.push(cur)
      } else {
        cur.high = Math.max(cur.high, m.high)
        cur.low = Math.min(cur.low, m.low)
        cur.close = m.close
        cur.count++
      }
    }
    return out
  }

  function evaluate(ctx: PluginContext) {
    const stepSec = Math.max(300, ctx.view.seconds) // Evaluate at active TF (or 5m if viewing 1m)
    const maxShifts = Math.min(15, Math.floor(stepSec / 60))
    const shiftMin = offsetMinutes % maxShifts
    const defaultBars = shiftedBars(ctx, stepSec, 0)
    const offsetBars = shiftMin > 0 ? shiftedBars(ctx, stepSec, shiftMin * 60) : defaultBars

    // For each default bucket, count how many alternative start-minute offsets flip its polarity
    const base = ctx.base
    let fragileCount = 0
    let flippedAtOffset = 0
    const fragileTimes = new Set<number>()
    const flippedTimes = new Set<number>()

    for (const bar of defaultBars) {
      const origUp = bar.close >= bar.open
      let flips = 0
      for (let s = 1; s < maxShifts; s++) {
        const startT = bar.time + s * 60
        const endT = startT + stepSec
        const lo = base.lowerBound(startT)
        const hi = base.lowerBound(endT)
        if (hi - lo < 2) continue
        const sOpen = base.at(lo).open
        const sClose = base.at(hi - 1).close
        const shiftedUp = sClose >= sOpen
        if (shiftedUp !== origUp) {
          flips++
          if (s === shiftMin) {
            flippedAtOffset++
            flippedTimes.add(bar.time)
          }
        }
      }
      if (flips > 0) {
        fragileCount++
        fragileTimes.add(bar.time)
      }
    }
    return { stepSec, maxShifts, shiftMin, defaultBars, offsetBars, fragileCount, flippedAtOffset, fragileTimes, flippedTimes }
  }

  return {
    id: 'phase-shift',
    label: 'Clock-Phase Shift',
    credit: 'Inspired by JahanzaibMohsin9/second-look',
    setOffset(minutes: number) {
      offsetMinutes = Math.max(0, Math.floor(minutes))
    },
    getOffset() {
      return offsetMinutes
    },
    afterBase(ctx: PluginContext, p: PenApi) {
      if (!ctx.base.length) return
      const ev = evaluate(ctx)
      const { left, top, width, height } = ctx.plot
      const clip = (pr: number) => Math.max(top, Math.min(top + height, ctx.py(pr)))

      // Mark clock-fragile candles cleanly along their wick crown
      for (const bar of ev.defaultBars) {
        if (!ev.fragileTimes.has(bar.time)) continue
        const x = ctx.px(bar.time + ev.stepSec / 2)
        if (x < left || x >= left + width) continue
        const flipped = ev.flippedTimes.has(bar.time)
        const y = Math.max(top + 10, clip(bar.high) - 8)
        p.dot(x, y, flipped ? 4 : 3, flipped ? 0xfff5bb69 : 0xffa99aff)
        p.dot(x, y, flipped ? 2 : 1.5, 0xff10141d)
      }

      // Draw translucent shifted-clock candle silhouettes when offset > 0 (clamped so 1m never draws blobs)
      if (ev.shiftMin > 0) {
        const rawW = (ev.stepSec / ctx.view.seconds) * ctx.view.spacing * 0.42
        const w = Math.max(2, Math.min(Math.max(4, ctx.view.spacing * 0.9), Math.floor(rawW)))
        for (const bar of ev.offsetBars) {
          const x = ctx.px(bar.time + ev.stepSec / 2)
          if (x < left || x >= left + width) continue
          const col = bar.close >= bar.open ? 0x8824c5a0 : 0x88f36779
          const o = clip(bar.open), c = clip(bar.close)
          p.rect(x - w / 2, Math.min(o, c), w, Math.max(2, Math.abs(o - c)), col)
        }
      }

      const tfLabel = ev.stepSec >= 3600 ? (ev.stepSec / 3600) + 'h' : (ev.stepSec / 60) + 'm'
      const msg = `Phase +${ev.shiftMin}m (${tfLabel}) · ${ev.fragileCount}/${ev.defaultBars.length} fragile · ${ev.flippedAtOffset} flipped · cr: second-look`
      const by = ctx.nextBadgeY()
      const bw = msg.length * 6.1 + 14
      p.rect(left + 6, by, bw, 18, 0xe81a2030, 4)
      p.text(left + 13, by + 9, msg, ev.flippedAtOffset ? 0xfff5bb69 : 0xffa99aff, 10)
    },
    describe(ctx: PluginContext) {
      const ev = evaluate(ctx)
      return {
        offsetMinutes: ev.shiftMin,
        windowStepSec: ev.stepSec,
        fragileCandles: ev.fragileCount,
        flippedAtOffset: ev.flippedAtOffset,
        evaluatedCandles: ev.defaultBars.length,
      }
    },
  }
}
