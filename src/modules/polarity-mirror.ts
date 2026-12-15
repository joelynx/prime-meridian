import type { ChartPlugin, PluginContext, PenApi } from '../core/Plugin.ts'

// Prime Meridian original opt-in module (discovered via behavioral persona C_P03 & Stage 5 Peer A):
// Inverts price trajectory vertically around the visible midpoint and flips bull/bear colors
// to test confirmation bias ("Still buying if this chart were flipped upside down?").
export function polarityMirrorPlugin(): ChartPlugin {
  return {
    id: 'polarity-mirror',
    label: 'Polarity Mirror',
    credit: 'Original · Prime Meridian',
    beforeCandles(ctx: PluginContext, p: PenApi) {
      const { left, top, width, height } = ctx.plot
      const midY = top + height / 2
      // Subtle mirror backdrop behind candles (never obscures other base-layer plugins)
      p.rect(left, top, width, height, 0x262b1b36)
      p.dash(left, midY, left + width, midY, 0x77a99aff, 4, 4)
    },
    afterBase(ctx: PluginContext, p: PenApi) {
      const { a, b } = ctx.visible
      if (b - a < 2) return
      const { left, top, width, height } = ctx.plot
      const midY = top + height / 2
      const stride = Math.max(1, Math.ceil((b - a) / 400))
      const bodyW = Math.max(1, Math.floor(ctx.view.spacing * 0.65))
      const mirrorY = (price: number) => Math.max(top, Math.min(top + height, 2 * midY - ctx.py(price)))

      for (let i = a; i < b; i += stride) {
        const bar = ctx.series.at(i)
        const x = ctx.center(bar.time)
        if (x < left || x >= left + width) continue
        const invColor = bar.close >= bar.open ? 0xfff36779 : 0xff24c5a0
        const yHi = mirrorY(bar.low)
        const yLo = mirrorY(bar.high)
        const yO = mirrorY(bar.open)
        const yC = mirrorY(bar.close)
        p.line(x, yHi, x, yLo, invColor)
        p.rect(x - bodyW / 2, Math.min(yO, yC), bodyW, Math.max(1, Math.abs(yO - yC)), invColor)
      }
      const by = ctx.nextBadgeY()
      const badge = 'POLARITY MIRROR · Inverted Y & Colors — Still same conviction?'
      const bw = badge.length * 6.2 + 16
      p.rect(left + 6, by, bw, 18, 0xf02b1b36, 4)
      p.text(left + 14, by + 9, badge, 0xfff5bb69, 10)
    },
    describe() {
      return { mirrored: true }
    },
  }
}
