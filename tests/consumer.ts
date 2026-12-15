// Compiled against the generated types by npm run verify.
import { createChart, type Bar, type Tick, type Timeframe, type ChartPlugin } from '../dist/chart.esm.js'

export function install(host: HTMLElement, initial: Bar[], timeframe: Timeframe, plugin?: ChartPlugin) {
  const chart = createChart(host, { timeframe, features: { ray: true, floor: true } })
  chart.setHistory(initial)
  chart.markOutage(60, 240)
  const unuse = plugin ? chart.use(plugin) : () => {}
  const atLiveEdge: boolean = chart.getDiagnostics().atLiveEdge
  const summary = chart.describe()
  const stop = chart.subscribe(event => void event.last?.close)
  return {
    atLiveEdge,
    summary,
    toggleZero: () => chart.toggleUnfold(),
    quote: (tick: Tick) => chart.pushTick(tick),
    dispose() {
      unuse()
      stop()
      chart.destroy()
      return chart.getDiagnostics().activeRafs
    },
  }
}
