import { createStore } from '../src/core/SeriesStore.ts'
import { createAggregator, rollup } from '../src/core/Aggregator.ts'
import { createScene } from '../src/core/SceneBuilder.ts'
import { cpus } from 'node:os'

let checksum = 0
function measures(fn, reps = 1) {
  for (let i = 0; i < 100; i++) checksum += fn(i)
  const samples = []
  for (let i = 0; i < 501; i++) {
    const start = performance.now()
    for (let j = 0; j < reps; j++) checksum += fn(i + j)
    samples.push((performance.now() - start) / reps)
  }
  samples.sort((a, b) => a - b)
  return {
    p50: Number(samples[250].toFixed(6)),
    p95: Number(samples[475].toFixed(6)),
    p99: Number(samples[495].toFixed(6)),
    text: [250, 475, 495].map(i => samples[i].toFixed(6)).join(' / '),
  }
}

console.log(process.version, process.platform, cpus()[0].model)
console.log('p50 / p95 / p99, milliseconds per operation (501 samples)')

for (const n of [1000, 10000, 100000]) {
  const rows = Array.from({ length: n }, (_, i) => {
    const p = 200 + Math.sin(i / 15) * 10
    return { time: i * 60, open: p, high: p + 3, low: p - 2, close: p + 1 }
  })
  const high = Float64Array.from(rows, b => b.high)
  const low = Float64Array.from(rows, b => b.low)
  const store = createStore()
  store.mergeHistory(rows, true)

  // Internal multiverse A/B #1: JS object array vs columnar Float64Array full range scan
  function objects() {
    let h = -Infinity, l = Infinity
    for (let i = 0; i < n; i++) { h = Math.max(h, rows[i].high); l = Math.min(l, rows[i].low) }
    return h - l
  }
  function columns() {
    let h = -Infinity, l = Infinity
    for (let i = 0; i < n; i++) { h = Math.max(h, high[i]); l = Math.min(l, low[i]) }
    return h - l
  }
  if (columns() !== objects()) throw new Error('Scan mismatch')

  // Internal multiverse A/B #2: Naive reverse linear scan vs indexed segment-tree lastSeen
  function linearLastSeen(before, p) {
    for (let i = before - 1; i >= 0; i--) {
      if (low[i] <= p && p <= high[i]) return i
    }
    return -1
  }

  const reps = Math.max(1, 100000 / n)
  console.log(n, 'objects', measures(objects, reps).text)
  console.log(n, 'columns', measures(columns, reps).text)
  console.log(n, 'linear ray (unseen worst-case)', measures(i => linearLastSeen(n - (i % 19), 260), Math.min(50, reps)).text)
  console.log(n, 'indexed ray (unseen worst-case)', measures(i => store.lastSeen(n - (i % 19), 260).index, 50).text)
  console.log(n, 'indexed ray (mixed hits)', measures(i => store.lastSeen(n - (i % 19), 190 + (i % 32)).index, 50).text)

  if (n === 100000) {
    // Internal multiverse A/B #3: Full 5m rollup vs incremental single-bucket tick update
    const agg = createAggregator()
    agg.history(rows, true)
    agg.view('5m')
    let tickStep = 0
    console.log(n, 'full 5m rollup (rejected naive)', measures(() => rollup(store, 300).length, 1).text)
    console.log(n, 'incremental 5m tick update', measures(() => {
      tickStep++
      agg.tick({ timestamp: (n - 1) * 60 + (tickStep % 55), price: 200 + (tickStep % 7) * 0.1 })
      return agg.view('5m').length
    }, 50).text)

    // Internal multiverse A/B #4: Single-canvas full redraw vs Dual-canvas overlay-only hover
    for (const visible of [2000, 100000]) {
      const scene = createScene(1000 / visible)
      scene.resize(1118, 580)
      scene.view.anchor(0, 0)
      scene.prepare(store, store, 1 / 60, true)
      console.log(n, 'base+overlay redraw, visible', visible, measures(i => {
        scene.view.pan(i % 2 ? 1 : -1)
        scene.prepare(store, store, 1 / 60, false)
        return scene.base().length + scene.overlay({ x: 300 + (i % 200), y: 200 + (i % 80) }).length
      }).text)
      console.log(n, 'overlay-only hover, visible', visible, measures(i => {
        return scene.overlay({ x: 300 + (i % 200), y: 200 + (i % 80) }).length
      }, 20).text)
    }
  }
}
if (!Number.isFinite(checksum)) throw new Error('Invalid measurement')
