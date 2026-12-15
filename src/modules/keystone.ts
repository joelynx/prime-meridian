import type { ChartPlugin, PluginContext, PenApi } from '../core/Plugin.ts'

// Prime Meridian original opt-in module (discovered via dispersed-persona experiment C_P04):
// Identifies "keystone" candles whose individual close-to-close move, if removed from the
// visible window, flattens or reverses the entire visible return.
export function keystonePlugin(): ChartPlugin {
  function analyze(ctx: PluginContext) {
    const { a, b } = ctx.visible
    const n = b - a
    if (n < 3) return { net: 0, indices: [] as number[], total: n }
    const first = ctx.series.at(a)
    const last = ctx.series.at(b - 1)
    const net = last.close - first.open
    if (Math.abs(net) < 1e-12) return { net: 0, indices: [] as number[], total: n }
    const indices: number[] = []
    for (let i = a; i < b; i++) {
      const bar = ctx.series.at(i)
      const prev = i > a ? ctx.series.at(i - 1).close : bar.open
      const contrib = bar.close - prev
      // Removing this single candle flattens or flips the entire visible move
      if ((net - contrib) * net <= 0 && Math.abs(contrib) > 0) indices.push(i)
    }
    return { net, indices, total: n }
  }

  return {
    id: 'keystone',
    label: 'Keystone Candles',
    credit: 'Original · Prime Meridian',
    afterBase(ctx: PluginContext, p: PenApi) {
      const { indices, total } = analyze(ctx)
      const { left, top, width } = ctx.plot
      for (const i of indices) {
        const b = ctx.series.at(i)
        const x = ctx.center(b.time)
        if (x < left || x >= left + width) continue
        const hi = Math.max(top + 4, ctx.py(b.high) - 6)
        // Hollow amber crown frame + diamond marker above each load-bearing candle
        p.dot(x, hi, 4.5, 0xfff5bb69)
        p.dot(x, hi, 2.2, 0xff10141d)
        p.dash(x, hi + 5, x, ctx.py(b.low), 0x88f5bb69, 2, 2)
      }
      const msg = indices.length
        ? `Keystone: ${indices.length} of ${total} ${indices.length === 1 ? 'bar' : 'bars'} can flip visible trend`
        : `Keystone: broad move (no single bar dominates ${total} bars)`
      const by = ctx.nextBadgeY()
      const bw = msg.length * 6.2 + 14
      p.rect(left + 6, by, bw, 18, 0xe81a2030, 4)
      p.text(left + 13, by + 9, msg, indices.length ? 0xfff5bb69 : 0xff8c99af, 10)
    },
    describe(ctx: PluginContext) {
      const { indices, total } = analyze(ctx)
      return { keystoneCount: indices.length, visibleBars: total }
    },
  }
}
