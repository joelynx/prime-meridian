import { createChart } from '/dist/chart.esm.js'
import { connect, history as fetchHistory } from '/dist/feed.js'
import { extend } from './dataset.js'

const $ = id => document.getElementById(id)
const format = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const featureButtons = [...document.querySelectorAll('[data-feature]')]
const frameButtons = [...$('frames').querySelectorAll('button')]
const features = { floor: true, ray: true, pin: true, caliper: true, bezel: true }
let chart, feed, frame = '1m', scaleMode = 'auto', bars = [], job, streamState
let unread = 0, outageStart, markMode = false

// Dynamic on-demand Field Module registry (0 bytes loaded until toggled!)
const MODULE_CATALOG = [
  {
    id: 'keystone', group: 'orig', name: 'Keystone Candles', exportName: 'keystonePlugin',
    desc: 'Marks any single bar whose removal reverses the visible trend.',
    credit: 'Original · Prime Meridian', url: null,
  },
  {
    id: 'camera-cancel', group: 'orig', name: 'Camera Cancellation', exportName: 'cameraCancelPlugin',
    desc: 'Exposes vertical price jumps manufactured by live autoscaling.',
    credit: 'Original · Prime Meridian', url: null,
  },
  {
    id: 'polarity-mirror', group: 'orig', name: 'Polarity Mirror', exportName: 'polarityMirrorPlugin',
    desc: 'Inverts Y-axis & bull/bear colors in place to test confirmation bias.',
    credit: 'Original · Prime Meridian', url: null,
  },
  {
    id: 'phase-shift', group: 'field', name: 'Clock-Phase Shift', exportName: 'phaseShiftPlugin',
    desc: 'Flags candles whose color flips when higher-TF minute boundaries shift.',
    credit: 'Inspired by JahanzaibMohsin9/second-look', url: 'https://github.com/JahanzaibMohsin9/second-look',
  },
  {
    id: 'market-relative', group: 'field', name: 'Market vs Coin (β)', exportName: 'marketRelativePlugin',
    desc: 'Plots beta-implied market drag against the sibling pair to isolate own move.',
    credit: 'Inspired by youvandra/undertow', url: 'https://github.com/youvandra/undertow',
  },
  {
    id: 'integrity-lane', group: 'field', name: 'Integrity Lane', exportName: 'integrityLanePlugin',
    desc: 'Provenance strip flagging confirmed, partial, backfilled, and revised bars.',
    credit: 'Inspired by AryB16/tape & Mustafo-Z/td-live-charts', url: 'https://github.com/AryB16/tape',
  },
  {
    id: 'activity-warp', group: 'field', name: 'Entropy Regime', exportName: 'activityWarpPlugin',
    desc: 'Causal Shannon return-entropy ribbon separating breakouts from choppy noise.',
    credit: 'Inspired by HyperionBurn/kairos', url: 'https://github.com/HyperionBurn/kairos',
  },
]

let metrics = { bundles: { 'chart.esm.js': { gzipKiB: 13.13 } }, modules: {} }
const activeModules = new Map() // id -> { plugin, unuse, gzipKiB }

function updateFootprint() {
  const coreGz = metrics.bundles?.['chart.esm.js']?.gzipKiB ?? 13.13
  let extra = 0
  for (const m of activeModules.values()) extra += m.gzipKiB
  const total = (coreGz + extra).toFixed(2)
  const n = activeModules.size
  $('modulesCount').textContent = `Modules (${n}/${MODULE_CATALOG.length})`
  $('footprint').textContent = n
    ? `Loaded: ${total} KiB gz (+${extra.toFixed(2)} KiB · ${n} mod${n === 1 ? '' : 's'})`
    : `Core: ${coreGz.toFixed(2)} KiB gz (lean)`
  $('drawerFootprint').innerHTML = n
    ? `Loaded bundle: <b>${total} KiB gz</b> (core ${coreGz.toFixed(2)} + ${n} opt-in module${n === 1 ? '' : 's'})`
    : `Loaded bundle: <b>${coreGz.toFixed(2)} KiB gz</b> (lean core only · 0 optional modules loaded)`
  $('phaseControl').hidden = !activeModules.has('phase-shift')
}

async function toggleModule(meta, btn) {
  if (activeModules.has(meta.id)) {
    const entry = activeModules.get(meta.id)
    entry.unuse()
    activeModules.delete(meta.id)
    btn.setAttribute('aria-pressed', 'false')
    updateFootprint()
    return
  }
  btn.disabled = true
  try {
    const mod = await import(`/dist/modules/${meta.id}.js`)
    const factory = mod[meta.exportName]
    let plugin
    if (meta.id === 'phase-shift') {
      plugin = factory(Number($('phaseSlider').value) || 1)
      if (frame === '1m') selectFrame('5m')
    } else if (meta.id === 'market-relative') {
      const sibling = $('symbol').value === 'BTC/USD' ? 'ETH/USD' : 'BTC/USD'
      const bench = await fetchHistory(sibling).catch(() => ({ bars: [] }))
      plugin = factory(bench.bars || [], sibling)
    } else {
      plugin = factory()
    }
    const unuse = chart.use(plugin)
    const gzipKiB = metrics.modules?.[meta.id]?.gzipKiB ?? 0.8
    activeModules.set(meta.id, { plugin, unuse, gzipKiB })
    btn.setAttribute('aria-pressed', 'true')
    updateFootprint()
  } catch (err) {
    log('Module load failed: ' + err.message)
  } finally {
    btn.disabled = false
  }
}

function renderModuleCatalog() {
  $('modListOrig').innerHTML = ''
  $('modListField').innerHTML = ''
  for (const meta of MODULE_CATALOG) {
    const gz = metrics.modules?.[meta.id]?.gzipKiB
    const card = document.createElement('div')
    card.className = 'mod-card'
    const btn = document.createElement('button')
    btn.className = 'mod-toggle'
    btn.setAttribute('aria-pressed', String(activeModules.has(meta.id)))
    btn.innerHTML = `<span class="mod-head"><b>${meta.name}</b><span class="mod-size">+${gz !== undefined ? gz.toFixed(2) : '0.80'} KiB gz</span></span><span class="mod-desc">${meta.desc}</span>`
    btn.onclick = () => toggleModule(meta, btn)
    card.appendChild(btn)
    const credit = document.createElement('div')
    credit.className = 'mod-credit'
    credit.innerHTML = meta.url
      ? `<a href="${meta.url}" target="_blank" rel="noreferrer">${meta.credit} ↗</a>`
      : `<span>${meta.credit}</span>`
    card.appendChild(credit)
    $(meta.group === 'orig' ? 'modListOrig' : 'modListField').appendChild(card)
  }
  updateFootprint()
}

fetch('/dist/metrics.json').then(r => r.ok ? r.json() : null).then(m => {
  if (m) metrics = m
  renderModuleCatalog()
}).catch(() => renderModuleCatalog())

function setUnread(count) {
  if (unread === count) return
  unread = count
  $('latestText').textContent = count ? 'Latest (+' + count + ')' : 'Latest'
}
function endOutage() {
  if (outageStart === undefined) return
  const nowSec = Date.now() / 1000
  if (nowSec > outageStart) chart.markOutage(outageStart, nowSec)
  outageStart = undefined
}
function stats(lastPrice) {
  if (!bars.length) return
  const latest = bars.at(-1), since = latest.time - 86400
  let hi = lastPrice, lo = lastPrice, first = latest.open
  for (let i = bars.length - 1; i >= 0 && bars[i].time > since; --i) {
    const b = bars[i]
    hi = Math.max(hi, b.high)
    lo = Math.min(lo, b.low)
    first = b.open
  }
  const change = 100 * (lastPrice / first - 1)
  $('change').textContent = (change >= 0 ? '↗ +' : '↘ ') + change.toFixed(2) + '%  24h'
  $('change').className = change >= 0 ? 'positive' : 'negative'
  $('high').textContent = format(hi)
  $('low').textContent = format(lo)
  $('meter').style.left = 100 * (lastPrice - lo) / (hi - lo || 1) + '%'
}
function summary() {
  const d = chart.getDiagnostics()
  scaleMode = d.scaleMode
  $('scale').setAttribute('aria-pressed', scaleMode === 'locked')
  $('summary').textContent = d.bars.toLocaleString('en-US') + ' bars · ' + d.gaps + (d.gaps === 1 ? ' gap' : ' gaps')
  $('pinstatus').textContent = d.pinTime === undefined ? 'No pin' : 'Pin ' + new Date(d.pinTime * 1000).toISOString().slice(11, 19)
  $('pinstatus').classList.toggle('active', d.pinTime !== undefined)
}
function mount() {
  chart = createChart($('chart'), { features, timeframe: frame, scaleMode })
  for (const [id, entry] of activeModules) {
    entry.unuse = chart.use(entry.plugin)
  }
  chart.subscribe(({ type, last }) => {
    if (type === 'paint') {
      const { lastPriceLabel, atLiveEdge } = chart.getDiagnostics()
      if (atLiveEdge) setUnread(0)
      const label = lastPriceLabel ?? '—'
      if ($('price').textContent !== label) $('price').textContent = label
      return
    }
    if (last && (type === 'tick' || type === 'history' || type === 'bar')) {
      if (bars.length && streamState !== 'simulation') bars.at(-1).close = last.close
      stats(last.close)
    }
    summary()
  })
  if (bars.length) chart.setHistory(bars)
  summary()
}
function status(s) {
  if ((s === 'reconnecting' || s === 'offline') && bars.length && streamState !== 'replay') {
    outageStart ??= Date.now() / 1000
  }
  if (s === 'live') endOutage()
  if (s === 'simulation' || s === 'replay') outageStart = undefined
  streamState = s
  $('stream').dataset.status = s
  $('stream').lastElementChild.textContent = s[0].toUpperCase() + s.slice(1)
  $('provider').textContent = s === 'replay' ? 'Synthetic replay' : s === 'simulation' ? 'Showcase / Chaos' : 'Twelve Data'
}
function load() {
  clearTimeout(job)
  feed?.close()
  outageStart = undefined
  setUnread(0)
  const symbol = $('symbol').value
  const btc = symbol === 'BTC/USD'
  $('coin').textContent = btc ? '₿' : '♦'
  $('coin').className = btc ? '' : 'eth'
  $('pairname').textContent = btc ? 'Bitcoin / US Dollar' : 'Ether / US Dollar'
  bars = []
  chart.setHistory([])
  for (const id of ['price', 'change', 'high', 'low']) $(id).textContent = '—'
  feed = connect(symbol, {
    status,
    history(data, merge) {
      if (merge) {
        endOutage()
        const integ = activeModules.get('integrity-lane')?.plugin
        if (integ?.markBackfilled) integ.markBackfilled(data.map(b => b.time))
        const map = new Map(bars.map(b => [b.time, b]))
        for (const b of data) map.set(b.time, b)
        bars = [...map.values()].sort((a, b) => a.time - b.time)
      } else {
        outageStart = undefined
        setUnread(0)
        bars = data
      }
      chart.setHistory(data, { merge })
    },
    tick(t) {
      const b = bars.at(-1)
      if (!b) return
      const time = Math.floor(t.timestamp / 60) * 60
      if (time > b.time) bars.push({ time, open: t.price, high: t.price, low: t.price, close: t.price })
      else if (time === b.time) {
        b.high = Math.max(b.high, t.price)
        b.low = Math.min(b.low, t.price)
      }
      chart.pushTick(t)
      if (time > b.time && !chart.getDiagnostics().atLiveEdge) setUnread(unread + 1)
    },
  })
  // Refresh market-relative sibling benchmark if active
  if (activeModules.has('market-relative')) {
    const sibling = btc ? 'ETH/USD' : 'BTC/USD'
    fetchHistory(sibling).then(res => {
      activeModules.get('market-relative')?.plugin?.setBenchmark?.(res.bars || [], sibling)
      chart.resize()
    }).catch(() => {})
  }
}
function selectFrame(next) {
  frame = next
  chart.setTimeframe(frame)
  for (const el of frameButtons) el.setAttribute('aria-pressed', String(el.textContent === frame))
}
for (const el of frameButtons) el.onclick = () => selectFrame(el.textContent)
for (const el of featureButtons) {
  el.setAttribute('aria-pressed', 'true')
  el.onclick = () => {
    const name = el.dataset.feature
    features[name] = !features[name]
    el.setAttribute('aria-pressed', features[name])
    chart.setFeatures(features)
  }
}
$('markLevel').onclick = () => {
  markMode = !markMode
  $('markLevel').setAttribute('aria-pressed', String(markMode))
  chart.setMarkMode(markMode)
}
$('scale').onclick = () => chart.setScaleMode(scaleMode === 'auto' ? 'locked' : 'auto')
$('symbol').onchange = load
$('stream').onclick = () => streamState === 'live' ? feed.reconnect() : load()
$('full').onclick = () => $('panel').classList.toggle('expanded')
$('latest').onclick = () => { setUnread(0); chart.goLive() }
$('plus').onclick = () => chart.zoomBy(1.3)
$('minus').onclick = () => chart.zoomBy(1 / 1.3)
$('modulesBtn').onclick = () => $('modulesDrawer').showModal()
$('closeModules').onclick = () => $('modulesDrawer').close()
$('modulesDrawer').onclick = e => { if (e.target === $('modulesDrawer') && e.clientX < $('modulesDrawer').getBoundingClientRect().left) $('modulesDrawer').close() }
$('phaseSlider').oninput = e => {
  const v = Number(e.target.value)
  $('phaseVal').textContent = '+' + v + 'm'
  const ph = activeModules.get('phase-shift')?.plugin
  if (ph?.setOffset) { ph.setOffset(v); chart.resize() }
}
$('harness').onclick = () => $('drawer').showModal()
$('proofKink').onclick = () => runScenario('kink92')
$('proofRegime').onclick = () => runScenario('regime')
$('close').onclick = () => $('drawer').close()
$('drawer').onclick = e => { if (e.target === $('drawer') && e.clientX < $('drawer').getBoundingClientRect().left) $('drawer').close() }
$('restore').onclick = () => { load(); $('drawer').close(); $('log').textContent = 'Ready' }

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('drawer').open && !$('modulesDrawer').open) {
    $('panel').classList.remove('expanded')
    if (e.target.tagName !== 'CANVAS') chart.clearPin()
  }
})
const log = msg => { $('log').textContent = msg }

$('scenarios').onclick = e => {
  const action = e.target.dataset.run
  if (action) runScenario(action)
}

function runScenario(action) {
  if (action === 'snippet') {
    const origin = location.origin
    const code = `const {createChart}=await import('${origin}/dist/chart.esm.js');\nconst d=document.body.appendChild(Object.assign(document.createElement('div'),{style:'height:420px'}));\nconst c=createChart(d);\nc.setHistory(Array.from({length:60},(_,i)=>({time:1704067200+i*60,open:92+i*.1,high:92.8+i*.1,low:91.6+i*.1,close:92.2+i*.1})));`
    navigator.clipboard?.writeText(code).catch(() => {})
    return log('5-line about:blank DevTools snippet (copied):\n\n' + code)
  }
  if (action === 'kink92') {
    clearTimeout(job); feed?.close(); status('simulation'); selectFrame('1m')
    const base = Math.floor(Date.now() / 60000) * 60 - 45 * 60
    const kinkBars = Array.from({ length: 45 }, (_, i) => {
      const p = 92 + (i / 44) * 6 + Math.sin(i / 4) * 0.25
      const o = i === 0 ? 92 : 92 + ((i - 1) / 44) * 6 + Math.sin((i - 1) / 4) * 0.25
      const c = i === 44 ? 98 : p
      return { time: base + i * 60, open: Number(o.toFixed(2)), high: Number((Math.max(o, c) + 0.35).toFixed(2)), low: Number((Math.min(o, c) - 0.35).toFixed(2)), close: Number(c.toFixed(2)) }
    })
    bars = kinkBars
    chart.setHistory(kinkBars)
    chart.setScaleMode('auto')
    $('drawer').close()
    return log('Loaded 92 → 98 Kink Proof\nClick the bottom-right "Show $0" pill on the sawtooth floor to watch the 4× visual chasm collapse into +6.52%!')
  }
  if (action === 'regime') {
    clearTimeout(job); feed?.close(); status('simulation'); selectFrame('1m')
    const base = Math.floor(Date.now() / 60000) * 60 - 140 * 60
    let p = 44200
    const regBars = Array.from({ length: 140 }, (_, i) => {
      const calm = i < 95
      const step = calm ? Math.sin(i * 0.7) * 9 : (i < 115 ? -135 + Math.sin(i) * 40 : 55 + Math.cos(i) * 35)
      const o = p
      const c = p + step
      p = c
      const wick = calm ? 12 : 110
      return { time: base + i * 60, open: Number(o.toFixed(2)), high: Number((Math.max(o, c) + wick).toFixed(2)), low: Number((Math.min(o, c) - wick).toFixed(2)), close: Number(c.toFixed(2)) }
    })
    bars = regBars
    chart.setHistory(regBars)
    chart.setScaleMode('locked')
    $('drawer').close()
    return log('Loaded Calm vs. Crash Regime with ATR Lock ON\nPan left into the quiet zone to see honest calm height vs. the liquidation cascade!')
  }
  if (bars.length < 6) return log('Waiting for history…')
  clearTimeout(job)
  setUnread(0)
  if (action === 'mount') {
    chart.destroy()
    const d = chart.getDiagnostics()
    mount()
    return log('After destroy()\nlisteners: ' + d.activeListeners + ', timers: ' + d.activeTimers + ', rAF: ' + d.activeRafs +
      '\nobservers: ' + d.observers + ', plugins: ' + d.plugins.length + '\nRemounted · ' + chart.getDiagnostics().bars.toLocaleString('en-US') + ' bars')
  }
  feed.close()
  status('simulation')
  selectFrame('1m')
  chart.setHistory(bars)
  const last = bars.at(-1)
  if (action === 'gap') {
    const { plot, barSpacing } = chart.getDiagnostics()
    const offset = Math.min(60, Math.max(4, Math.floor(plot.width * 0.7 / barSpacing)))
    const from = Math.max(1, bars.length - offset)
    if (plot.width < 500 && $('drawer').open) $('drawer').close()
    chart.setHistory(bars.slice(0, from))
    for (const b of bars.slice(from + 3)) chart.pushBar(b)
    chart.markOutage(bars[from].time, bars[from + 3].time)
    log('Disconnected · skipped 3 minutes\nOpen gaps: ' + chart.getDiagnostics().gaps + '\nBackfilling in 3 seconds…')
    job = setTimeout(() => {
      const filled = bars.slice(from, from + 3)
      const integ = activeModules.get('integrity-lane')?.plugin
      if (integ?.markBackfilled) integ.markBackfilled(filled.map(b => b.time))
      chart.setHistory(filled, { merge: true })
      log('Merged 3 missing bars\nOpen gaps: ' + chart.getDiagnostics().gaps + '\nResuming stream…')
      load()
    }, 3000)
  } else if (action === 'dup') {
    const tick = { timestamp: last.time + 30, price: last.close }
    for (let i = 0; i < 501; i++) chart.pushTick(tick)
    log('501 identical ticks\nDuplicates dropped: ' + chart.getDiagnostics().duplicates + '\nBars: ' + chart.getDiagnostics().bars)
  } else if (action === 'storm') {
    for (let i = 0; i < 500; i++) {
      const b = bars[bars.length - 1 - (i * 37 % Math.min(100, bars.length))]
      chart.pushTick({ timestamp: b.time + ((i * 17) % 60), price: i % 2 ? b.high : b.low })
    }
    log('500 ticks in shuffled time order\nBars: ' + chart.getDiagnostics().bars + '\nGaps: ' + chart.getDiagnostics().gaps)
  } else if (action === 'stress') {
    const data = extend(bars.slice(-5000))
    const start = performance.now()
    chart.setHistory(data)
    chart.zoomBy(0.00001)
    chart.goLive()
    const off = chart.subscribe(({ type }) => {
      if (type !== 'paint') return
      off()
      log('100,000 bars · extended returns\nSet + first frame: ' + (performance.now() - start).toFixed(1) + ' ms\nScroll to inspect the series')
    })
  }
}

function clock() { $('clock').textContent = new Date().toISOString().slice(11, 19) + ' UTC' }
clock()
const timer = setInterval(clock, 1000)
mount()
load()
window.addEventListener('pagehide', () => { feed.close(); clearInterval(timer); clearTimeout(job); chart.destroy() }, { once: true })
window.addEventListener('pageshow', e => { if (e.persisted) location.reload() })
