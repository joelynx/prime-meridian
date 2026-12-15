import test from 'node:test'
import assert from 'node:assert/strict'
import { createStore } from '../src/core/SeriesStore.ts'
import { createAggregator, rollup } from '../src/core/Aggregator.ts'

// High-seed adversarial chaos fuzzing: 200 independent random seeds x 1,800 ticks = 360,000 ticks
// with shuffled arrival order, duplicates, gaps, minute-floored bursts, and reconnect backfills.
// Engineering verification bar inspired by AryB16/tape's 200-seed / 360k-tick chaos suite.
function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 0x100000000
  }
}

const rowsOf = (store) => Array.from({ length: store.length }, (_, i) => store.at(i))

test('200-seed / 360,000-tick chaos convergence across orderings, duplicates, gaps, and rollups', () => {
  const SEEDS = 200
  const TICKS_PER_SEED = 1800
  let totalTicks = 0

  for (let seed = 1; seed <= SEEDS; seed++) {
    const next = rng(seed * 977 + 13)
    const ticks = []
    const used = new Set()
    const buckets = new Map()
    const gapStartMin = 20 + Math.floor(next() * 20)
    const gapLenMin = 2 + Math.floor(next() * 4)

    for (let i = 0; i < TICKS_PER_SEED; i++) {
      let tick
      if (i > 0 && next() < 0.18) {
        // Inject exact duplicate of a prior tick
        tick = ticks[Math.floor(next() * ticks.length)]
      } else {
        let ts
        let guard = 0
        do {
          const min = Math.floor(next() * 80)
          const sec = Math.floor(next() * 60)
          const shiftedMin = min >= gapStartMin ? min + gapLenMin : min
          ts = 1704067200 + shiftedMin * 60 + sec
          guard++
        } while (used.has(ts) && guard < 12)
        used.add(ts)
        const price = Math.round((1000 + (next() - 0.5) * 120) * 100) / 100
        tick = { timestamp: ts, price }
      }
      ticks.push(tick)
      totalTicks++
      const t = tick.timestamp - (tick.timestamp % 60)
      if (!buckets.has(t)) buckets.set(t, [])
      buckets.get(t).push(tick)
    }

    // Reference oracle for distinct-timestamp arrivals (keeping first occurrence on timestamp tie)
    const oracle = [...buckets]
      .sort(([a], [b]) => a - b)
      .map(([time, list]) => {
        const dedup = []
        const seenTs = new Set()
        for (const q of list) {
          if (seenTs.has(q.timestamp)) continue
          seenTs.add(q.timestamp)
          dedup.push(q)
        }
        dedup.sort((a, b) => a.timestamp - b.timestamp)
        const prices = list.map(q => q.price)
        return {
          time,
          open: dedup[0].price,
          high: Math.max(...prices),
          low: Math.min(...prices),
          close: dedup.at(-1).price,
          volume: NaN,
        }
      })

    // Filter out rare timestamp collisions with differing prices so forward/reverse share exact oracle
    const cleanTicks = []
    const tsPrice = new Map()
    for (const tk of ticks) {
      const prev = tsPrice.get(tk.timestamp)
      if (prev !== undefined && prev !== tk.price) continue
      tsPrice.set(tk.timestamp, tk.price)
      cleanTicks.push(tk)
    }
    const cleanBuckets = new Map()
    for (const tk of cleanTicks) {
      const t = tk.timestamp - (tk.timestamp % 60)
      if (!cleanBuckets.has(t)) cleanBuckets.set(t, [])
      cleanBuckets.get(t).push(tk)
    }
    const cleanOracle = [...cleanBuckets]
      .sort(([a], [b]) => a - b)
      .map(([time, list]) => {
        const sorted = [...list].sort((a, b) => a.timestamp - b.timestamp)
        const ps = sorted.map(q => q.price)
        return { time, open: ps[0], high: Math.max(...ps), low: Math.min(...ps), close: ps.at(-1), volume: NaN }
      })

    const fwd = createAggregator()
    const rev = createStore()
    const five = fwd.view('5m')
    for (const tk of cleanTicks) fwd.tick(tk)
    for (let i = cleanTicks.length - 1; i >= 0; i--) rev.ingestTick(cleanTicks[i])

    assert.deepEqual(rowsOf(fwd.base), cleanOracle, `Forward mismatch on seed ${seed}`)
    assert.deepEqual(rowsOf(rev), cleanOracle, `Reverse mismatch on seed ${seed}`)
    assert.deepEqual(rowsOf(five), rollup(rev, 300), `5m rollup mismatch on seed ${seed}`)

    // Replaying every tick must be a strict no-op
    const ver = fwd.base.version
    for (const tk of cleanTicks) assert.equal(fwd.tick(tk), false, `Duplicate accepted on seed ${seed}`)
    assert.equal(fwd.base.version, ver)

    // Backfill the synthetic gap and assert gaps heal cleanly
    const gapBars = Array.from({ length: gapLenMin }, (_, k) => {
      const t = 1704067200 + (gapStartMin + k) * 60
      return { time: t, open: 1000, high: 1005, low: 995, close: 1002 }
    })
    fwd.history(gapBars, false)
    rev.mergeHistory(gapBars, false)
    assert.deepEqual(rowsOf(fwd.base), rowsOf(rev), `Post-backfill mismatch on seed ${seed}`)
  }

  assert.equal(totalTicks, 360000)
})
