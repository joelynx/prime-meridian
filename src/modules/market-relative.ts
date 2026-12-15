import type { ChartPlugin, PluginContext, PenApi } from '../core/Plugin.ts'
import type { Bar } from '../core/SeriesStore.ts'

// Market-vs-Coin Counterfactual Beta Decomposition opt-in module.
// Concept inspired by & credited to youvandra/undertow ("Was it the market, or the coin?").
// Computes rolling OLS beta of the visible asset against a benchmark series and plots
// the beta-implied market drag line alongside the asset's idiosyncratic alpha move.
export type MarketRelativeController = ChartPlugin & {
  setBenchmark(bars: readonly Bar[], label: string): void
}

export function marketRelativePlugin(initialBars: readonly Bar[] = [], initialLabel = 'BTC/USD'): MarketRelativeController {
  let benchMap = new Map<number, number>()
  let benchLabel = initialLabel
  let benchVer = 0
  let cacheKey = ''
  let cached: ReturnType<typeof computeRaw>

  function load(bars: readonly Bar[], label: string) {
    benchMap = new Map()
    benchLabel = label
    benchVer++
    cacheKey = ''
    for (const b of bars) {
      if (Number.isFinite(b.time) && Number.isFinite(b.close) && b.close > 0) benchMap.set(b.time, b.close)
    }
  }
  load(initialBars, initialLabel)

  function computeRaw(ctx: PluginContext) {
    const { a, b } = ctx.visible
    const matched: { time: number; asset: number; bench: number }[] = []
    for (let i = a; i < b; i++) {
      const bar = ctx.series.at(i)
      const bp = benchMap.get(bar.time)
      if (bp !== undefined && bar.close > 0) matched.push({ time: bar.time, asset: bar.close, bench: bp })
    }
    if (matched.length < 4) return undefined

    const ra: number[] = [], rb: number[] = []
    for (let i = 1; i < matched.length; i++) {
      ra.push(Math.log(matched[i].asset / matched[i - 1].asset))
      rb.push(Math.log(matched[i].bench / matched[i - 1].bench))
    }
    const meanA = ra.reduce((s, v) => s + v, 0) / ra.length
    const meanB = rb.reduce((s, v) => s + v, 0) / rb.length
    let cov = 0, varB = 0
    for (let i = 0; i < ra.length; i++) {
      const da = ra[i] - meanA, db = rb[i] - meanB
      cov += da * db
      varB += db * db
    }
    const beta = varB > 1e-14 ? Math.max(-3, Math.min(3, cov / varB)) : 1
    const baseAsset = matched[0].asset
    const baseBench = matched[0].bench
    const implied = matched.map(m => ({
      time: m.time,
      price: baseAsset * Math.exp(beta * Math.log(m.bench / baseBench)),
    }))
    const assetPct = ((matched.at(-1)!.asset / baseAsset) - 1) * 100
    const marketDragPct = ((implied.at(-1)!.price / baseAsset) - 1) * 100
    const ownAlphaPct = assetPct - marketDragPct
    return { beta, implied, assetPct, marketDragPct, ownAlphaPct }
  }

  function compute(ctx: PluginContext) {
    const key = `${ctx.series.version}:${ctx.visible.a}:${ctx.visible.b}:${benchVer}`
    if (key !== cacheKey) {
      cacheKey = key
      cached = computeRaw(ctx)
    }
    return cached
  }

  return {
    id: 'market-relative',
    label: 'Market vs Coin (β)',
    credit: 'Inspired by youvandra/undertow',
    setBenchmark: load,
    afterBase(ctx: PluginContext, p: PenApi) {
      const res = compute(ctx)
      const { left, top, width, height } = ctx.plot
      const by = ctx.nextBadgeY()
      if (!res) {
        const msg = `Market vs Coin: awaiting overlapping ${benchLabel} bars`
        p.rect(left + 6, by, msg.length * 6.1 + 14, 18, 0xe81a2030, 4)
        p.text(left + 13, by + 9, msg, 0xff8c99af, 10)
        return
      }
      const clip = (pr: number) => Math.max(top, Math.min(top + height, ctx.py(pr)))
      const stride = Math.max(1, Math.ceil(res.implied.length / 300))
      let px0: number | undefined, py0: number | undefined
      for (let i = 0; i < res.implied.length; i += stride) {
        const pt = res.implied[i]
        const x = ctx.center(pt.time)
        if (x < left || x >= left + width) continue
        const y = clip(pt.price)
        if (px0 !== undefined && py0 !== undefined) p.dash(px0, py0, x, y, 0xdd6ec1ff, 4, 3)
        px0 = x
        py0 = y
      }
      const sign = (v: number) => (v >= 0 ? '+' : '') + v.toFixed(2) + '%'
      const msg = `vs ${benchLabel} (β=${res.beta.toFixed(2)}) · Market ${sign(res.marketDragPct)} · Own ${sign(res.ownAlphaPct)} · cr: undertow`
      const bw = msg.length * 6.1 + 14
      p.rect(left + 6, by, bw, 18, 0xe81a2030, 4)
      p.text(left + 13, by + 9, msg, res.ownAlphaPct >= 0 ? 0xff24c5a0 : 0xfff36779, 10)
    },
    describe(ctx: PluginContext) {
      const res = compute(ctx)
      if (!res) return { benchmark: benchLabel, ready: false }
      return {
        benchmark: benchLabel,
        beta: Number(res.beta.toFixed(3)),
        assetPct: Number(res.assetPct.toFixed(3)),
        marketDragPct: Number(res.marketDragPct.toFixed(3)),
        ownAlphaPct: Number(res.ownAlphaPct.toFixed(3)),
      }
    },
  }
}
