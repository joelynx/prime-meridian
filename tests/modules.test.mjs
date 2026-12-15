import test from 'node:test'
import assert from 'node:assert/strict'
import { createStore } from '../src/core/SeriesStore.ts'
import { createAggregator } from '../src/core/Aggregator.ts'
import { createScene } from '../src/core/SceneBuilder.ts'
import { unfoldedRange, truncationRatio } from '../src/core/ScaleEngine.ts'
import { renderSvg } from '../src/svg/SvgRenderer.ts'
import { keystonePlugin } from '../src/modules/keystone.ts'
import { cameraCancelPlugin } from '../src/modules/camera-cancel.ts'
import { polarityMirrorPlugin } from '../src/modules/polarity-mirror.ts'
import { phaseShiftPlugin } from '../src/modules/phase-shift.ts'
import { marketRelativePlugin } from '../src/modules/market-relative.ts'
import { integrityLanePlugin } from '../src/modules/integrity-lane.ts'
import { activityWarpPlugin } from '../src/modules/activity-warp.ts'

test('Declared Floor math captures 92 vs 98 above 90 (4x apparent vs +6.52% actual) and smooth log unfold', () => {
  const tr = truncationRatio(92, 98, 90)
  assert.equal(Number(tr.apparentRatio.toFixed(4)), 4)
  assert.equal(Number(tr.actualPct.toFixed(2)), 6.52)

  const u0 = unfoldedRange(90, 100, 0)
  assert.equal(u0.low, 90)
  assert.equal(u0.high, 100)
  assert.equal(u0.zoom, 10)
  assert.equal(u0.spanPct, 10)

  const uMid = unfoldedRange(90, 100, 0.5)
  assert.ok(uMid.low > 65 && uMid.low < 70, 'Logarithmic midpoint span = 10 * sqrt(10) ~ 31.62 -> low ~ 68.38')

  const u1 = unfoldedRange(90, 100, 1)
  assert.equal(u1.low, 0)
  assert.equal(u1.high, 100)
})

test('Declared Floor renders sawtooth tear, Show $0 pill, ghost contour on unfold, and direct-click ray Pin & level delete', () => {
  const s = createStore()
  const rows = Array.from({ length: 30 }, (_, i) => {
    const p = 92 + (i / 29) * 6
    return { time: 1704067200 + i * 60, open: p - 0.3, high: p + 0.6, low: p - 0.6, close: p }
  })
  s.mergeHistory(rows, true)
  const scene = createScene(20)
  scene.resize(900, 460)
  scene.view.anchor(rows.at(-1).time + 60, scene.view.width - 30)
  scene.levels.add(95)
  scene.prepare(s, s, 0, true)

  const croppedCmds = scene.base()
  assert.ok(croppedCmds.some(c => c.kind === 'text' && c.text.includes('Show $0')), 'Expected Declared Floor Show $0 pill')
  assert.ok(croppedCmds.some(c => c.kind === 'text' && c.text === '×'), 'Expected direct-click level delete × chip')

  // Unfold to true zero: ghost polyline + Restore pill + $0 UTC label
  scene.setUnfold(1)
  scene.prepare(s, s, 0, false)
  const unfoldedCmds = scene.base()
  assert.ok(unfoldedCmds.some(c => c.kind === 'text' && c.text.includes('Restore')), 'Expected Restore pill when unfolded')
  assert.ok(unfoldedCmds.some(c => c.kind === 'text' && c.text === '$0 UTC'), 'Expected $0 UTC axis label')
  assert.ok(unfoldedCmds.some(c => c.kind === 'text' && c.text.includes('Magnified ghost')), 'Expected ghost contour annotation')
  assert.equal(scene.priceRange.low, 0)

  // Direct-click Memory Ray Pin chip on hover (no Alt+Click required)
  scene.setUnfold(0)
  scene.prepare(s, s, 0, true)
  scene.base()
  const hover = { x: scene.left + scene.view.indexToX(s, 25), y: scene.plot.top + scene.scale.y(95) }
  const ov = scene.overlay(hover)
  assert.ok(ov.some(c => c.kind === 'text' && c.text === 'Pin'), 'Expected clickable Pin chip on Memory Ray hit')

  // Right Y-axis hover previews direct-click level stamp (+ price)
  const axisOv = scene.overlay({ x: scene.plot.left + scene.plot.width + 20, y: 200 })
  assert.ok(axisOv.some(c => c.kind === 'text' && c.text.startsWith('+ ')), 'Expected direct-click Y-axis + level preview')
})

test('all 7 opt-in pure-core Field Modules run cleanly, emit valid DrawCommands, describe(), and render to SVG', () => {
  const agg = createAggregator()
  const baseRows = Array.from({ length: 180 }, (_, i) => {
    const spike = i === 150 ? 12 : 0
    const p = 100 + Math.sin(i / 5) * 2.5 + (i >= 150 ? 12 : 0)
    const c = p + (i % 3 === 0 ? -0.9 : 0.7) + (spike ? 2 : 0)
    return { time: 1704067200 + i * 60, open: p, high: Math.max(p, c) + 1.1, low: Math.min(p, c) - 1.1, close: c }
  })
  const benchRows = baseRows.map((b, i) => ({
    ...b,
    open: 500 + Math.sin(i / 5) * 14,
    high: 502 + Math.sin(i / 5) * 14,
    low: 498 + Math.sin(i / 5) * 14,
    close: 500 + Math.sin(i / 5) * 14 + (i * 0.04),
  }))

  agg.history(baseRows, true)
  const scene = createScene(18)
  scene.resize(960, 480)
  scene.view.hop(300) // 5m timeframe to exercise phase-shift on 1m base
  const five = agg.view('5m')
  scene.view.anchor(five.at(five.length - 1).time + 300, scene.view.width - 30)

  const phase = phaseShiftPlugin(1)
  const market = marketRelativePlugin(benchRows, 'BTC/USD')
  const integrity = integrityLanePlugin()
  integrity.markBackfilled([five.at(five.length - 2).time])
  integrity.markRevised(five.at(five.length - 3).time)

  const plugins = [
    keystonePlugin(),
    cameraCancelPlugin(),
    polarityMirrorPlugin(),
    phase,
    market,
    integrity,
    activityWarpPlugin(16),
  ]

  for (const pl of plugins) {
    scene.use(pl)
    scene.prepare(five, agg.base, 1 / 60, true)
    const cmds = [...scene.base(), ...scene.overlay({ x: 540, y: 220 })]
    for (const c of cmds) {
      assert.ok(['line', 'circle', 'rect', 'text'].includes(c.kind), `Invalid primitive kind from ${pl.id}`)
      assert.ok(Number.isInteger(c.color) && c.color >= 0 && c.color <= 0xffffffff)
      assert.ok(Object.values(c).filter(v => typeof v === 'number').every(Number.isFinite), `Non-finite number in ${pl.id}`)
    }
    const svg = renderSvg(cmds, 960, 480)
    assert.ok(svg.startsWith('<svg') && svg.includes('</svg>'), `SVG render failed for ${pl.id}`)
    const desc = scene.describe()
    assert.ok(desc.pluginDetails && pl.id in desc.pluginDetails, `Missing describe() payload for ${pl.id}`)
    scene.unuse(pl.id)
  }

  assert.equal(scene.plugins.length, 0)
})

test('Phase 4 audit regressions: 300px mobile Restore fallback, mid-tween honesty, EUR/USD 5-decimal unfold, breakout ceiling', () => {
  // 1. Mobile 300px width keeps Restore clickable when unfolded
  const s = createStore()
  const fx = Array.from({ length: 20 }, (_, i) => {
    const p = 1.08425 + (i % 4) * 0.00001
    return { time: 1704067200 + i * 60, open: p, high: p + 0.00003, low: p - 0.00003, close: p }
  })
  s.mergeHistory(fx, true)
  const sc = createScene(10)
  sc.resize(300, 400)
  sc.view.anchor(fx.at(-1).time + 120, sc.view.width - 20)
  sc.prepare(s, s, 0, true)
  sc.base()
  sc.setUnfold(1)
  sc.prepare(s, s, 0, false)
  const mobileUnfolded = sc.base()
  assert.ok(mobileUnfolded.some(c => c.kind === 'text' && c.text.includes('Restore')), 'Restore pill vanished on 300px screen')
  // 2. EUR/USD keeps 5-decimal precision even when unfolded to $0
  assert.equal(sc.lastPriceLabel, fx.at(-1).close.toFixed(5))

  // 3. Mid-tween (unfold=0.5) shows UNFOLDING TO $0, never false TRUE ZERO FLOOR
  sc.resize(800, 460)
  sc.setUnfold(0.5)
  sc.prepare(s, s, 0, false)
  const midCmds = sc.base()
  assert.ok(midCmds.some(c => c.kind === 'text' && c.text === 'UNFOLDING TO $0'))
  assert.ok(!midCmds.some(c => c.kind === 'text' && c.text === 'TRUE ZERO FLOOR'))

  // 4. Live breakout above frozen unfold ceiling extends ceiling instead of clipping candles off-screen
  sc.setUnfold(1)
  sc.prepare(s, s, 0, false)
  s.ingestTick({ timestamp: 1704067200 + 20 * 60, price: 1.50000 })
  sc.prepare(s, s, 0, false)
  assert.ok(sc.priceRange.high >= 1.5, 'Breakout candle clipped above frozen unfold ceiling')

  // 5. Multiple simultaneously active plugins stack badges dynamically with zero Y overlap
  sc.setUnfold(0)
  sc.use(keystonePlugin())
  sc.use(polarityMirrorPlugin())
  sc.use(activityWarpPlugin(8))
  sc.prepare(s, s, 0, true)
  const stacked = sc.base().filter(c => c.kind === 'rect' && c.x === sc.left + 6 && c.h === 18)
  const ys = new Set(stacked.map(r => r.y))
  assert.equal(ys.size, stacked.length, 'Stacked plugin badges overlapped on Y')
})
