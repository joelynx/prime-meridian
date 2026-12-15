import type { ChartPlugin, PluginContext, PenApi } from '../core/Plugin.ts'

// Activity & Entropy Regime Ribbon opt-in module.
// Concept inspired by & credited to HyperionBurn/kairos ("Information-Theoretic & Entropy Regime").
// Computes strictly causal rolling 5-state Shannon entropy H_t in [0, 1] of discretized log returns
// to visually separate low-entropy directional conviction from high-entropy choppy dead air.
export function activityWarpPlugin(windowBars = 24): ChartPlugin {
  const WIN = Math.max(8, windowBars)
  let cacheKey = ''
  let cached: { cells: { x: number; w: number; entropy: number }[]; latestH: number } = { cells: [], latestH: 0.5 }

  function analyzeRaw(ctx: PluginContext) {
    const { a, b } = ctx.visible
    const n = b - a
    if (n < 4) return { cells: [] as { x: number; w: number; entropy: number }[], latestH: 0.5 }
    const start = Math.max(1, a - WIN)
    const rets: number[] = []
    for (let i = start; i < b; i++) {
      const prev = ctx.series.at(i - 1).close
      const cur = ctx.series.at(i).close
      rets.push(prev > 0 && cur > 0 ? Math.log(cur / prev) : 0)
    }
    const stride = Math.max(1, Math.ceil(n / 240))
    const colW = Math.max(2, Math.floor(ctx.view.spacing * stride))
    const cells: { x: number; w: number; entropy: number }[] = []
    let latestH = 0.5

    for (let i = a; i < b; i += stride) {
      const idx = i - start
      const lo = Math.max(0, idx - WIN + 1)
      const count = idx - lo + 1
      if (count < 4) continue
      // Compute causal rolling std for 5-state discretization
      let sumSq = 0
      for (let k = lo; k <= idx; k++) sumSq += rets[k] * rets[k]
      const sigma = Math.sqrt(sumSq / count) || 1e-6
      const bins = [0, 0, 0, 0, 0]
      for (let k = lo; k <= idx; k++) {
        const z = rets[k] / sigma
        const bi = z < -1.2 ? 0 : z < -0.35 ? 1 : z <= 0.35 ? 2 : z <= 1.2 ? 3 : 4
        bins[bi]++
      }
      let h = 0
      for (const c of bins) {
        if (c > 0) {
          const pr = c / count
          h -= pr * Math.log2(pr)
        }
      }
      const normH = Math.max(0, Math.min(1, h / Math.log2(5)))
      latestH = normH
      const x = ctx.center(ctx.series.at(i).time)
      if (x >= ctx.plot.left && x < ctx.plot.left + ctx.plot.width) {
        cells.push({ x, w: colW, entropy: normH })
      }
    }
    return { cells, latestH }
  }

  function analyze(ctx: PluginContext) {
    const key = `${ctx.series.version}:${ctx.visible.a}:${ctx.visible.b}:${ctx.view.spacing.toFixed(3)}:${ctx.plot.width}`
    if (key !== cacheKey) {
      cacheKey = key
      cached = analyzeRaw(ctx)
    }
    return cached
  }

  return {
    id: 'activity-warp',
    label: 'Entropy Regime',
    credit: 'Inspired by HyperionBurn/kairos',
    beforeCandles(ctx: PluginContext, p: PenApi) {
      const { cells } = analyze(ctx)
      const { top, height } = ctx.plot
      for (const c of cells) {
        // Low entropy = structured directional flow (emerald tint); high entropy = chop (muted veil)
        const col = c.entropy < 0.62 ? 0x1824c5a0 : c.entropy > 0.82 ? 0x16f5bb69 : 0x0c8c99af
        p.rect(c.x - c.w / 2, top, c.w, height, col)
      }
    },
    afterBase(ctx: PluginContext, p: PenApi) {
      const { cells, latestH } = analyze(ctx)
      const { left, top } = ctx.plot
      for (const c of cells) {
        const barCol = c.entropy < 0.62 ? 0xff24c5a0 : c.entropy > 0.82 ? 0xfff5bb69 : 0xff6b7790
        p.rect(c.x - c.w / 2, top, c.w, 3, barCol)
      }
      const regime = latestH < 0.62 ? 'STRUCTURED TREND' : latestH > 0.82 ? 'CHAOTIC CHOP' : 'MIXED REGIME'
      const msg = `Entropy H=${latestH.toFixed(2)} · ${regime} · cr: kairos`
      const by = ctx.nextBadgeY()
      const bw = msg.length * 6.1 + 14
      p.rect(left + 6, by, bw, 18, 0xe81a2030, 4)
      p.text(left + 13, by + 9, msg, latestH < 0.62 ? 0xff24c5a0 : 0xfff5bb69, 10)
    },
    describe(ctx: PluginContext) {
      const { latestH } = analyze(ctx)
      return {
        entropy: Number(latestH.toFixed(3)),
        regime: latestH < 0.62 ? 'structured' : latestH > 0.82 ? 'chop' : 'mixed',
      }
    },
  }
}
