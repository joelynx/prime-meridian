import type { SeriesStore, GapSpan } from './SeriesStore.ts'
import type { ViewportState, ScaleEngine, Pin } from './ScaleEngine.ts'
import type { pen } from './DrawCommand.ts'

export type PenApi = ReturnType<typeof pen>

export type PluginContext = {
  series: SeriesStore
  base: SeriesStore
  view: ViewportState
  scale: ScaleEngine
  plot: { left: number; top: number; width: number; height: number }
  width: number
  height: number
  py: (price: number) => number
  px: (time: number) => number
  center: (time: number) => number
  price: (v: number) => string
  pointer?: { x: number; y: number }
  pin?: Pin
  unfold: number
  visible: { a: number; b: number; left: number; right: number }
  outages: readonly GapSpan[]
  /** Allocates the next non-overlapping top-left pill Y coordinate for stacked plugins. */
  nextBadgeY: () => number
}

/**
 * Pure, framework-free extension contract.
 * Every plugin runs strictly inside the pure core and emits only standard
 * DrawCommand primitives (rect, line, circle, text), guaranteeing 1-to-1
 * portability across Web Canvas2D, Node SVG, and Flutter CustomPainter.
 */
export type ChartPlugin = {
  readonly id: string
  readonly label: string
  readonly credit?: string
  beforeCandles?(ctx: PluginContext, p: PenApi): void
  afterBase?(ctx: PluginContext, p: PenApi): void
  afterOverlay?(ctx: PluginContext, p: PenApi): void
  describe?(ctx: PluginContext): Record<string, unknown>
}
