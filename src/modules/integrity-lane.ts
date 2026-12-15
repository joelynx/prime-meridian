import type { ChartPlugin, PluginContext, PenApi } from '../core/Plugin.ts'

// Integrity & Revision Audit Lane opt-in module.
// Concept inspired by & credited to AryB16/tape ("Integrity lane") and Mustafo-Z/td-live-charts ("Honest data").
// Marks every visible candle's provenance in a compact 5px strip along the plot floor:
// confirmed (emerald), partial/incomplete rollup (amber), backfilled/revised (violet), outage/gap (rose).
export type IntegrityLaneController = ChartPlugin & {
  markBackfilled(times: readonly number[]): void
  markRevised(time: number): void
  clearAudit(): void
}

export function integrityLanePlugin(): IntegrityLaneController {
  const backfilled = new Set<number>()
  const revised = new Set<number>()

  function classify(ctx: PluginContext) {
    const { a, b } = ctx.visible
    const step = ctx.view.seconds
    const baseStep = ctx.base.seconds
    const expectedMins = Math.max(1, Math.round(step / baseStep))
    let confirmedCount = 0, partialCount = 0, revisedCount = 0, backfilledCount = 0
    const marks: { x: number; w: number; color: number }[] = []
    const stride = Math.max(1, Math.ceil((b - a) / 360))
    const colW = Math.max(2, Math.floor(ctx.view.spacing * stride * 0.8))

    for (let i = a; i < b; i += stride) {
      const bar = ctx.series.at(i)
      const x = ctx.center(bar.time)
      if (x < ctx.plot.left || x >= ctx.plot.left + ctx.plot.width) continue
      const isRev = revised.has(bar.time)
      const isBack = backfilled.has(bar.time)
      const mins = step > baseStep
        ? ctx.base.lowerBound(bar.time + step) - ctx.base.lowerBound(bar.time)
        : 1
      const isPartial = step > baseStep && mins < expectedMins

      let color = 0xbb24c5a0
      if (isRev) { color = 0xffa99aff; revisedCount++ }
      else if (isBack) { color = 0xff6ec1ff; backfilledCount++ }
      else if (isPartial) { color = 0xfff5bb69; partialCount++ }
      else confirmedCount++
      marks.push({ x, w: colW, color })
    }
    return { marks, confirmedCount, partialCount, revisedCount, backfilledCount, gaps: ctx.base.gaps.length }
  }

  return {
    id: 'integrity-lane',
    label: 'Integrity Lane',
    credit: 'Inspired by AryB16/tape & Mustafo-Z/td-live-charts',
    markBackfilled(times: readonly number[]) {
      for (const t of times) backfilled.add(t)
    },
    markRevised(time: number) {
      revised.add(time)
    },
    clearAudit() {
      backfilled.clear()
      revised.clear()
    },
    afterBase(ctx: PluginContext, p: PenApi) {
      if (!ctx.series.length) return
      const res = classify(ctx)
      const { left, top, width, height } = ctx.plot
      const laneY = top + height - 6
      p.rect(left, laneY, width, 4, 0x99151b26)
      for (const m of res.marks) {
        p.rect(m.x - m.w / 2, laneY, m.w, 4, m.color)
      }
      // Explicitly color gaps amber and client outages rose on the provenance rail
      for (const g of ctx.base.gaps) {
        const gx = Math.max(left, ctx.px(g.from))
        const gw = Math.max(2, Math.min(left + width, ctx.px(g.to)) - gx)
        if (gx >= left + width || gx + gw <= left) continue
        const isOutage = ctx.outages.some(o => o.from < g.to && o.to > g.from)
        p.rect(gx, laneY, gw, 4, isOutage ? 0xfff36779 : 0xfff5bb69)
      }
      const total = Math.max(1, res.confirmedCount + res.partialCount + res.revisedCount + res.backfilledCount)
      const pct = ((res.confirmedCount / total) * 100).toFixed(0)
      const msg = `Integrity ${pct}% clean · ${res.partialCount} partial · ${res.backfilledCount} backfilled · ${res.revisedCount} revised · cr: tape & td-live-charts`
      const by = ctx.nextBadgeY()
      const bw = msg.length * 6.0 + 14
      p.rect(left + 6, by, bw, 18, 0xe81a2030, 4)
      p.text(left + 13, by + 9, msg, res.revisedCount || res.gaps ? 0xfff5bb69 : 0xff24c5a0, 10)
    },
    describe(ctx: PluginContext) {
      const res = classify(ctx)
      return {
        confirmed: res.confirmedCount,
        partial: res.partialCount,
        backfilled: res.backfilledCount,
        revised: res.revisedCount,
        gaps: res.gaps,
      }
    },
  }
}
