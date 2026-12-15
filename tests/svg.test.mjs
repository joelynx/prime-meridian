import test from 'node:test'
import assert from 'node:assert/strict'
import { createStore } from '../src/core/SeriesStore.ts'
import { createScene } from '../src/core/SceneBuilder.ts'
import { renderSvg } from '../src/svg/SvgRenderer.ts'

test('Node SVG renderer renders the exact DrawCommand[] stream deterministically', () => {
  const store = createStore()
  const rows = Array.from({ length: 40 }, (_, i) => {
    const t = 1704067200 + (i >= 20 ? i + 3 : i) * 60
    const p = 100 + Math.sin(i / 4) * 5
    return { time: t, open: p, high: p + 1.8, low: p - 1.4, close: p + (i % 2 ? 0.9 : -0.7), volume: 120 + i * 5 }
  })
  store.mergeHistory(rows, true)
  const scene = createScene(14)
  scene.resize(840, 440)
  scene.view.anchor(rows.at(-1).time + 60, scene.view.width - 30)
  scene.setPin({ time: rows[15].time + 30, start: rows[15].time, duration: 60, price: rows[15].close, fraction: 0.5 })
  scene.levels.add(125)
  scene.prepare(store, store, 0, true)

  const commands = [
    ...scene.base([{ from: rows[19].time + 60, to: rows[20].time }]),
    ...scene.overlay({ x: 520, y: 210 }),
  ]
  const svgA = renderSvg(commands, 840, 440)
  const svgB = renderSvg(commands, 840, 440)

  assert.equal(svgA, svgB, 'SVG output must be byte-for-byte deterministic')
  assert.ok(svgA.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="840" height="440"'))
  assert.ok(svgA.includes('data-layer="base"') && svgA.includes('data-layer="overlay"'))
  assert.ok(svgA.includes('>OUTAGE<'), 'Expected OUTAGE band label in SVG')
  assert.ok(svgA.includes('>PIN<'), 'Expected Chrono-Pin label in SVG')
  assert.ok(svgA.includes('>ATR<'), 'Expected Caliper label in SVG')
  assert.ok(svgA.includes('LEVEL +'), 'Expected off-screen Bezel pill in SVG')
  assert.ok(svgA.includes('last here'), 'Expected Memory Ray readout in SVG')
  // Every emitted DrawCommand maps 1-to-1 to an SVG element
  const countEl = (tag) => (svgA.match(new RegExp(`<${tag} `, 'g')) || []).length
  assert.equal(countEl('rect'), commands.filter(c => c.kind === 'rect').length)
  assert.equal(countEl('line'), commands.filter(c => c.kind === 'line').length)
  assert.equal(countEl('circle'), commands.filter(c => c.kind === 'circle').length)
  assert.equal(countEl('text'), commands.filter(c => c.kind === 'text').length)
})
