import type { ChartPlugin, PluginContext, PenApi } from '../core/Plugin.ts'

// Prime Meridian original opt-in module (discovered via C_P04 & D_codex):
// Separates real quote displacement from vertical "camera shift" caused by live autoscale.
export function cameraCancelPlugin(): ChartPlugin {
  let prevPrice: number | undefined
  let prevY: number | undefined
  let prevSpan: number | undefined
  let lastCameraShift = 0
  let lastQuoteShift = 0

  return {
    id: 'camera-cancel',
    label: 'Camera Cancellation',
    credit: 'Original · Prime Meridian',
    afterBase(ctx: PluginContext, p: PenApi) {
      if (!ctx.series.length || ctx.unfold > 0.02) {
        prevPrice = prevY = prevSpan = undefined
        return
      }
      const last = ctx.series.at(ctx.series.length - 1)
      const nowY = ctx.py(last.close)
      const span = ctx.scale.span
      const { left, top, width, height } = ctx.plot

      if (prevPrice !== undefined && prevY !== undefined && prevSpan !== undefined && prevSpan > 0) {
        // Where the PREVIOUS price moved purely due to Y-axis rescaling
        const projectedOldY = ctx.py(prevPrice)
        const cameraShift = projectedOldY - prevY
        const quoteShift = nowY - projectedOldY
        if (Math.abs(cameraShift) >= 2.5) {
          lastCameraShift = cameraShift
          lastQuoteShift = quoteShift
        } else {
          lastCameraShift *= 0.85
          lastQuoteShift *= 0.85
        }
        if (Math.abs(lastCameraShift) >= 3) {
          const x = Math.min(left + width - 18, Math.max(left + 18, ctx.center(last.time) + 12))
          const ghostY = Math.max(top + 8, Math.min(top + height - 8, nowY - lastCameraShift))
          p.dash(x, ghostY, x, nowY, 0xcca99aff, 2, 2)
          p.dot(x, ghostY, 4, 0xffa99aff)
          p.dot(x, ghostY, 2, 0xff10141d)
          const label = `Camera ${lastCameraShift > 0 ? '↓' : '↑'}${Math.abs(lastCameraShift).toFixed(0)}px · Quote ${Math.abs(lastQuoteShift) < 1 ? 'flat' : (lastQuoteShift < 0 ? '↑' : '↓') + Math.abs(lastQuoteShift).toFixed(0) + 'px'}`
          const bw = label.length * 6.1 + 12
          const lx = Math.max(left + 6, x - bw - 8)
          const ly = Math.max(top + 28, Math.min(top + height - 28, (ghostY + nowY) / 2))
          p.rect(lx, ly - 9, bw, 18, 0xee1a2030, 4)
          p.text(lx + 6, ly, label, 0xffa99aff, 10)
        }
      }
      prevPrice = last.close
      prevY = nowY
      prevSpan = span
    },
    describe() {
      return {
        cameraShiftPx: Number(lastCameraShift.toFixed(1)),
        quoteShiftPx: Number(lastQuoteShift.toFixed(1)),
      }
    },
  }
}
