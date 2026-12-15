import { mkdir, writeFile } from 'node:fs/promises'
import { createStore } from '../src/core/SeriesStore.ts'
import { createScene } from '../src/core/SceneBuilder.ts'
import { renderSvg } from '../src/svg/SvgRenderer.ts'

// Generate shared cross-language verification fixtures consumed by BOTH Node and Flutter tests:
// - fixtures/update-rules.json (pattern credited to Mustafo-Z/td-live-charts)
// - fixtures/scene.json (pattern credited to mirgkoner/candor-chart & JahanzaibMohsin9/second-look)
// - docs/snapshot.svg (pattern credited to AryB16/tape)
await mkdir('fixtures', { recursive: true })
await mkdir('docs', { recursive: true })

// 1. Cross-language update-rules vectors (minute-floored ticks, out-of-order wicks, duplicates, gaps, backfill)
const minute = 1704067200
const events = [
  { kind: 'history', replace: true, bars: [
    { time: minute - 180, open: 100, high: 102, low: 99, close: 101 },
    { time: minute - 120, open: 101, high: 104, low: 100, close: 103 },
    { time: minute, open: 103, high: 103.5, low: 102.5, close: 103 },
  ]},
  { kind: 'tick', timestamp: minute, price: 105 },
  { kind: 'tick', timestamp: minute, price: 98 },
  { kind: 'tick', timestamp: minute, price: 103 },
  { kind: 'tick', timestamp: minute, price: 103 }, // duplicate
  { kind: 'tick', timestamp: minute + 60, price: 106 },
  { kind: 'tick', timestamp: minute, price: 111 }, // late minute-floored wick after rollover
  { kind: 'tick', timestamp: minute, price: 111 }, // duplicate late wick
  { kind: 'history', replace: false, bars: [
    { time: minute - 60, open: 103, high: 104.5, low: 102, close: 103.2 },
    { time: minute, open: 103, high: 105, low: 98, close: 103.1 },
  ]},
]

const store = createStore(60)
const accepted = []
for (const ev of events) {
  if (ev.kind === 'history') {
    store.mergeHistory(ev.bars, ev.replace)
    accepted.push(null)
  } else {
    accepted.push(store.ingestTick({ timestamp: ev.timestamp, price: ev.price }))
  }
}
const expectedBars = Array.from({ length: store.length }, (_, i) => {
  const b = store.at(i)
  return {
    time: b.time,
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
    volume: Number.isNaN(b.volume) ? null : b.volume,
  }
})
const lastSeenChecks = [
  { before: 4, price: 104, expected: store.lastSeen(4, 104) },
  { before: 4, price: 110.5, expected: store.lastSeen(4, 110.5) },
  { before: 4, price: 150, expected: store.lastSeen(4, 150) },
]

await writeFile(
  'fixtures/update-rules.json',
  JSON.stringify({ seconds: 60, events, accepted, expectedBars, expectedGaps: store.gaps, lastSeenChecks }, null, 2) + '\n'
)

// 2. Deterministic golden scene.json + docs/snapshot.svg
const sceneStore = createStore(60)
const rows = Array.from({ length: 60 }, (_, i) => {
  const t = minute + (i >= 30 ? i + 3 : i) * 60
  const base = 44200 + Math.sin(i / 6) * 45 + Math.cos(i / 17) * 20
  const close = base + Math.sin(i * 1.3) * 14
  return {
    time: t,
    open: Number(base.toFixed(2)),
    high: Number((Math.max(base, close) + 9 + (i % 5) * 2).toFixed(2)),
    low: Number((Math.min(base, close) - 8 - (i % 4) * 2).toFixed(2)),
    close: Number(close.toFixed(2)),
  }
})
sceneStore.mergeHistory(rows, true)
const scene = createScene(12)
const width = 920
const height = 460
scene.resize(width, height)
scene.view.anchor(rows.at(-1).time + 60, scene.view.width - 36)
scene.setPin({ time: rows[22].time + 30, start: rows[22].time, duration: 60, price: rows[22].close, fraction: 0.5 })
scene.levels.add(44420)
scene.prepare(sceneStore, sceneStore, 0, true)

const commands = [
  ...scene.base([{ from: rows[29].time + 60, to: rows[30].time }]),
  ...scene.overlay({ x: 640, y: 215 }),
]
await writeFile('fixtures/scene.json', JSON.stringify({ width, height, commandCount: commands.length, commands }, null, 2) + '\n')
await writeFile('docs/snapshot.svg', renderSvg(commands, width, height))
console.log(`Generated fixtures/update-rules.json (${expectedBars.length} bars), fixtures/scene.json (${commands.length} cmds), docs/snapshot.svg`)
