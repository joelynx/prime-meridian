# Prime Meridian

**What happens when you combine a lean, zero-dependency portable charting core with the best ideas from across the Twelve Data hackathon playing field?**

Prime Meridian is a zero-dependency, framework-free market chart built as a post-freeze evolution of [Meridian](https://github.com/joelynx/Meridian) (which remains untouched at commit `4d404f5` for hackathon judging). It ships a **`13.32 KiB` gzipped** pure-TypeScript core featuring **Declared Floor** (making hidden Y-axis truncation honest and one-click reversible), compiles and tests across **three independent render targets** (Web Canvas2D, Node SVG, and Flutter 3.50 / Dart 3.14), and lets users lazy-load **7 opt-in pure-core Field Modules**—clean-room implementations of original analytical lenses alongside credited ideas from peer hackathon submissions.

[![CI](https://github.com/joelynx/prime-meridian/actions/workflows/ci.yml/badge.svg)](https://github.com/joelynx/prime-meridian/actions/workflows/ci.yml) · [Engineering Decisions & Micro-Benchmarks](DECISIONS.md) · [Original Hackathon Brief](SPEC.md) · [Video Storyboard](docs/VIDEO_STORYBOARD.md)

![Prime Meridian live terminal showing BTC/USD on Twelve Data with Declared Floor and 13.32 KiB lean core](docs/img/hero_live.png)

---

## Why Declared Floor? (The 92 → 98 Proof)

Most financial charts auto-crop their Y-axis to fit the visible window—and rarely declare it. In the classic bar-chart illustration, comparing **92 to 98** on an axis starting at **90** makes the second bar look **4× taller** even though the actual gain is **`+6.52%`**. In our `92 → 98` candlestick proof (`91.65–98.35` plus auto-scale headroom), the visible price window spans just **`8.90%`** of the zero-to-top range—an **`×11` vertical magnification**.

Prime Meridian never hides a truncated axis:
1. A crisp **sawtooth tear** along the bottom edge declares the rounded vertical zoom factor (`×11 zoom · Show $0`) whenever `$0` is off-screen.
2. One direct click on **`Show $0`** smoothly unfolds the axis logarithmically to **`TRUE ZERO FLOOR`**, shrinking the visible price window to its honest share (`8.90%` of the plot) while keeping a translucent **magnified ghost contour** anchored underneath so you see *both* the visual distortion and the true scale in one frame.

| Cropped Auto-Scale (`×11 zoom` declared) | One Click on `Show $0` (`TRUE ZERO FLOOR` + Ghost) |
| :---: | :---: |
| ![92 to 98 cropped with Declared Floor sawtooth and Show $0 pill](docs/img/kink92_cropped.png) | ![92 to 98 unfolded to true zero floor with magnified ghost contour](docs/img/kink92_unfolded.png) |

Click **`92→98 Proof`** or **`Calm vs Crash`** in the top header of the live app to reproduce this in one click without touching a debug drawer.

---

## Honest 3-Tier Byte Budget & Modular Field Suite

All numbers below are mechanically verified against generated `dist/metrics.json` by [`scripts/check-claims.mjs`](scripts/check-claims.mjs) on every build. You start lean by default and only pay wire bytes for modules you actively load via dynamic `import()`.

| Deployment Tier | Included Artifacts | Raw Size | Gzip Size |
| :--- | :--- | ---: | ---: |
| **Tier 1 — Lean Core (Recommended Default)** | `dist/chart.esm.js` (Declared Floor, Memory Ray, Chrono-Pin, ATR Caliper, Off-Screen Bezel, `describe()`, plugin hooks) | **29.68 KiB** | **13.32 KiB** |
| **Tier 1b — Zero-Global Classic Script** | `dist/chart.iife.js` (factory attached to `<script>`, zero `window` globals) | 29.73 KiB | 13.35 KiB |
| **Tier 2 — Core + Live Transport** | `chart.esm.js` + `dist/feed.js` (`1.64 KiB` raw / `0.89 KiB` gz, REST backfill + WS watchdog) | 31.32 KiB | **14.21 KiB** |
| **Tier 3 — Full Field Suite (All 7 Opt-In Modules)** | Core + Feed + all 7 lazy `dist/modules/*.js` plugins (`+6.18 KiB` gz / `6,332 B` combined) | 42.49 KiB | **20.39 KiB** |

### Opt-In Pure-Core Field Modules (Zero Cost Until Loaded)

Every module lives in [`src/modules/`](src/modules/), passes strict TypeScript AST purity checks (zero DOM, timers, or external dependencies), emits the same portable `DrawCommand[]` stream, and is dynamically imported on demand.

| Module | Lazy Cost (gz / raw) | What It Reveals | Clean-Room Credit / Inspiration |
| :--- | ---: | :--- | :--- |
| **`keystone`** | **`+0.65 KiB`** / `1.11 KiB` | Flags single-bar outlier dominance (`>35%` of visible net return) so one news candle can't masquerade as a trend. | Original (Prime Meridian) |
| **`camera-cancel`** | **`+0.62 KiB`** / `1.02 KiB` | Holds a fading ghost outline whenever auto-scale shifts, separating camera motion from real price action. | Original (Prime Meridian) |
| **`polarity-mirror`** | **`+0.64 KiB`** / `0.94 KiB` | Flips the visual Y-axis (`180°` debiasing veil) to test if a "bullish" setup still convinces you upside-down. | Original (Prime Meridian) |
| **`phase-shift`** | **`+1.16 KiB`** / `2.35 KiB` | Shifts higher-timeframe bucket boundaries (`+1m..+(N-1)m`) to expose candles whose red/green polarity flips purely from clock luck. | Inspired by [JahanzaibMohsin9/second-look](https://github.com/JahanzaibMohsin9/second-look) |
| **`market-relative`** | **`+1.13 KiB`** / `2.14 KiB` | Decomposes visible return into drift baseline vs idiosyncratic alpha residual (zero-sum decomposition overlay). | Inspired by [youvandra/undertow](https://github.com/youvandra/undertow) |
| **`integrity-lane`** | **`+0.97 KiB`** / `1.83 KiB` | Adds a dedicated feed-integrity ribbon reporting exact minute coverage %, stale intervals, and rose outage bands. | Inspired by [AryB16/tape](https://github.com/AryB16/tape) & [Mustafo-Z/td-live-charts](https://github.com/Mustafo-Z/td-live-charts) |
| **`activity-warp`** | **`+1.02 KiB`** / `1.78 KiB` | Classifies Shannon-entropy volatility regimes (`QUIET DRIFT`, `NORMAL`, `CHAOTIC CHOP`) with regime backdrop bands. | Inspired by [HyperionBurn/kairos](https://github.com/HyperionBurn/kairos) |

*Additional peer engineering craft gratefully acknowledged and credited:*
- **[Mustafo-Z/td-live-charts](https://github.com/Mustafo-Z/td-live-charts)** — inverted-pyramid documentation, explicit *"What we tried, rejected, and why"* engineering logs, and multi-target portability rigor.
- **[mirgkoner/candor-chart](https://github.com/mirgkoner/candor-chart)** — zero-modifier direct-click discoverability (removing mandatory `Alt+Click`/`Shift+Click` gates) and self-describing `describe()` state snapshots.
- **[AryB16/tape](https://github.com/AryB16/tape)** — cross-language golden fixture vectors (`fixtures/update-rules.json`, `fixtures/scene.json`) enforcing bit-accurate math parity across runtimes.

![Three opt-in Field Modules stacked cleanly on live 5m BTC/USD](docs/img/modules_active_chart.png)

---

## Honest 3-Target Portability & Parity Matrix

Prime Meridian's pure core emits a flat, host-agnostic `DrawCommand[]` stream (rects, lines, circles, monospace text, integer ARGB colors, finite logical coordinates). Rather than claiming unverified portability, all three render targets are built and tested in CI:

| Capability | Web Canvas2D (`src/web/`) | Node SVG (`src/svg/`) | Flutter 3.50 / Dart 3.14 (`flutter/`) |
| :--- | :---: | :---: | :---: |
| **Zero external UI/chart deps** | Yes (`CanvasRenderingContext2D`) | Yes (pure TS string emitter) | Yes (`package:flutter/widgets.dart`, zero Material) |
| **Pure engine / update rules** | `src/core/` (TypeScript) | `src/core/` (TypeScript) | Native Dart `SeriesStore` + `ScaleEngine` (`flutter/lib/src/`) |
| **Cross-language golden vector parity** | Generates `fixtures/update-rules.json` & `fixtures/scene.json` | Renders `docs/snapshot.svg` deterministically | Passes exact vector parity on both golden fixtures (`9/9` tests) |
| **Declared Floor (`$0` unfold)** | Full 350ms log tween + ghost | Static rendered frame | Native Dart `unfoldedRange()` + interactive toggle in `flutter/lib/main.dart` |
| **Dual-layer hover optimization** | Dual `<canvas>` (base + overlay) | Single SVG document | Cached `_baseCommands` in two `RepaintBoundary` layers |
| **Opt-in Field Modules (`src/modules/`)** | Full runtime `use()` / `unuse()` | Full static rendering via `SceneBuilder` | Renders pre-built `DrawCommand[]` JSON (native Dart plugin port is future work) |
| **Automated verification** | `40/40` Node tests (CI) + `PASS 10/10` browser harness (local visible Edge) | `tests/svg.test.mjs` + AST purity guard (CI) | `flutter analyze` (0 issues), `flutter test` (`9/9`), `flutter build web --release` (verified locally on Flutter 3.50.3 / Dart 3.14.3; CI tracks Flutter `stable`) |

---

## Verified 4-Line Cross-Origin Drop-In

No framework, stylesheet, build step, or global namespace pollution. CORS (`Access-Control-Allow-Origin: *`) is enabled on `/dist/chart.esm.js`, `/dist/chart.iife.js`, and `/dist/modules/*`:

```js
// Verified in Edge from a blank cross-origin page (addedGlobals: 0, postResiduals: 0, hostChildrenAfterDestroy: 0).
// Works from about:blank against any HTTPS deployment (e.g. Render), or from any blank local/foreign page against http://127.0.0.1:3000.
const { createChart } = await import('http://127.0.0.1:3000/dist/chart.esm.js')
const host = document.body.appendChild(Object.assign(document.createElement('div'), { style: 'width:800px;height:420px' }))
const chart = createChart(host)
chart.setHistory(Array.from({ length: 60 }, (_, i) => ({ time: 1704067200 + i * 60, open: 92 + i * 0.1, high: 92.8 + i * 0.1, low: 91.6 + i * 0.1, close: 92.2 + i * 0.1 })))
```

*(Note on Chromium Local Network Access: `about:blank` is treated as a non-secure opaque origin and blocked by Chromium from fetching `http://127.0.0.1`, while fetching a public `https://` deployment from `about:blank` or fetching `http://127.0.0.1` from any blank foreign origin such as `http://localhost` succeeds cleanly.)*

---

## Measured Performance & Browser Verification

Every comparison engine runs in its own freshly created, isolated `<iframe>` on the exact same 100,000-candle dataset (**5,000 live Twelve Data BTC/USD 1m bars + 95,000 resampled bars**). See [DECISIONS.md](DECISIONS.md#measurements) for full methodology and Node micro-benchmarks (`2.14×` column speedup, `4,458×` indexed ray speedup, `9,745×` incremental rollup speedup, `34.2×` dual-canvas hover speedup).

| Renderer | JS Bundle (raw) | First Candle | 100k Build & Paint | Pan FPS* | Worst Frame* | Tick → Frame* | 20× Destroy Residuals | Exposed Series |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| **Prime Meridian** | **29.68 KiB** *(29.67 in run)* | **12.20 ms** | 62.20 ms | 32.0 | 31.70 ms | 31.20 ms | **0** | None seen |
| Lightweight Charts 5.0.8 | 176.20 KiB | 29.20 ms | 199.30 ms | 32.0 | 31.80 ms | 38.80 ms | 480 | None seen |
| uPlot 1.6.31 | 49.13 KiB | 28.00 ms | **62.10 ms** | 32.0 | 31.90 ms | 31.20 ms | 20 | None seen |

*\*Honest measurement note: This visible Edge run was captured on a virtual/RDP workstation whose display compositor caps VSync at **32.0 Hz** (`31.25 ms` per frame), so all three renderers hit the identical `32.0 FPS` ceiling. Open `/bench` on a physical 60 Hz or 120 Hz monitor to verify native display VSync (Meridian's earlier physical 60 Hz run measured `60.0 FPS` / `16.80 ms` worst frame).*

| Isolated 100k Browser Benchmark (`/bench`) | Public API Stress Harness (`/harness?run=1` — **PASS 10/10**) |
| :---: | :---: |
| ![Browser benchmark comparing Prime Meridian, Lightweight Charts, and uPlot](docs/img/bench_100k.png) | ![Public API harness passing 10 of 10 checks with 60 mid-hold destroys and 0 residuals](docs/img/harness_pass.png) |

---

## Zero-Modifier Direct Interactions

Power-user keyboard modifiers still work, but every core feature is discoverable with plain clicks:

- **Declared Floor:** Click the bottom-right **`Show $0`** pill to unfold to true zero (click **`Restore`** to return). Toggle `Floor` in the toolbar if you want a classic chart.
- **Price Memory Ray:** Hover any price to trace back to the exact previous candle (`dot` = wick touch, `ring` = price gap crossing, `amber` = unseen). Click the inline **`Pin`** chip on the ray (or `Alt+Click`) to jump straight to that historical moment.
- **Chrono-Pin:** Click any candle to anchor its exact UTC instant, then switch between `1m`, `5m`, `15m`, and `1h` with `0 px` drift and shaded sub-candle footprints. Click the pin or press `Escape` to clear.
- **Direct Price Levels & Off-Screen Bezel:** Click directly on the **Y-axis** (or toggle **`Mark`** / `Shift+Click`) to stamp a price level. Click a level's inline **`×`** button to delete it. When a level moves off-screen, click its top/bottom **Bezel** pill to smoothly reveal it.
- **ATR Caliper & Lock:** The left gutter shows the exact pixel height of one median true range. Click **`ATR lock`** to fix 1 ATR at `14 px` so calm markets can't disguise themselves as crashes.
- **Field Modules:** Click **`Modules (0/7)`** in the header to lazy-load any combination of the 7 pure-core plugins and watch the live footer footprint update in real time.

---

## Run Locally & Deploy to Render

Requires **Node 24**. Put your Twelve Data key in an ignored `.env` file (`TWELVE_DATA_API_KEY=...`). No API key is needed for offline replay mode.

```sh
npm install
npm run dev
```

Open [the terminal](http://127.0.0.1:3000/), [the embed proof](http://127.0.0.1:3000/embed), [the 10-check public API harness](http://127.0.0.1:3000/harness?run=1), or [the 100k benchmark](http://127.0.0.1:3000/bench). Set `REPLAY=1` (PowerShell: `$env:REPLAY='1'`) to force synthetic replay.

### Deploying on Render

This repo ships a standalone [`render.yaml`](render.yaml), [`Dockerfile`](Dockerfile), and [`deploy-server.mjs`](deploy-server.mjs) (which binds `0.0.0.0:$PORT`, serves `/healthz`, and pre-warms `BTC/USD` on boot so cold-start visitors never see a blank chart). Create a new Render Web Service pointing at this repository, set `TWELVE_DATA_API_KEY` in Render Environment Variables, and leave any existing services untouched.

---

## Modular JavaScript / TypeScript API

```ts
import { createChart } from '/dist/chart.esm.js'

const chart = createChart(document.getElementById('market')!, {
  timeframe: '5m',
  scaleMode: 'auto',
  features: { floor: true, ray: true, pin: true, caliper: true, bezel: true },
})

chart.setHistory(bars)                  // ascending or descending UTC seconds, volume optional
chart.pushTick({ timestamp, price })    // minute-floored Twelve Data WS quote reconciliation
chart.toggleUnfold()                    // 350ms smooth log unfold to $0 (or setUnfold(true/false))

// Lazy-load any pure-core Field Module only when requested:
const { createPhaseShift } = await import('/dist/modules/phase-shift.js')
chart.use(createPhaseShift({ offsetMinutes: 1 }))
console.log(chart.describe())           // structured state snapshot (floor zoom, active modules, range)
chart.unuse('phase-shift')
chart.destroy()                         // idempotent zero-residual teardown (zeros canvas backing stores)
```

| Method | Behavior |
| :--- | :--- |
| `setHistory(bars, { merge? })` | Atomic copy & validation; replaces series or merges overlapping backfill while preserving viewport, pins, and levels. |
| `pushTick({ timestamp, price })` / `pushBar(bar)` | Reconciles live Twelve Data quotes (preserving open on equal-timestamp ticks and widening wicks on delayed ticks). |
| `markOutage(from, to)` | Records a client disconnect over `[from, to)` UTC seconds; overlapping gaps render rose `OUTAGE` bands until repaired. |
| `setTimeframe(frame)` | Local `1m`, `5m`, `15m`, `1h`, or `4h` UTC rollup with partial-bucket tracking. |
| `toggleUnfold()` / `setUnfold(bool)` | Smoothly unfolds/restores the Y-axis to true `$0` (`Declared Floor`). |
| `use(plugin)` / `unuse(id)` | Registers or removes any pure-core `ChartPlugin` at runtime with immediate re-render. |
| `setFeatures({ floor, ray, pin, caliper, bezel })` | Independently toggle any core feature. |
| `setPin(time)` / `clearPin()` | Anchor an exact UTC instant (supports fractional seconds). |
| `addLevel(price)` / `removeLevel(price)` / `setMarkMode(bool)` | Manage horizontal price levels programmatically or via one-click mark mode. |
| `setScaleMode('auto' \| 'locked')` | Toggle adaptive scaling vs locked `14 px / ATR` ruler. |
| `panBy(px)` / `zoomBy(factor)` / `goLive()` / `resize(w?, h?)` | Programmatic navigation and sizing. |
| `describe()` / `getDiagnostics()` / `subscribe(fn)` / `destroy()` | Structured state snapshot, live resource counters, event stream, and idempotent teardown. |

### Optional Live Transport (`dist/feed.js`)

```js
import { connect } from '/dist/feed.js'
const feed = connect('BTC/USD', {
  history: (bars, merge) => chart.setHistory(bars, { merge }),
  tick: tick => chart.pushTick(tick),
  outage: (from, to) => chart.markOutage(from, to),
  status: state => { document.title = state },
})
// On unmount, close transport first, then destroy chart:
feed.close()
chart.destroy()
```

---

## Verification Commands

| Command | What It Checks |
| :--- | :--- |
| `npm run verify` | Strict ES2022 pure-core typecheck, full build (`dist/metrics.json`), **40/40** Node tests (TS AST purity across `core`+`modules`+`svg`, 200-seed/360k-tick chaos fuzzing, Declared Floor, 7 modules, Node SVG, lifecycle), TS consumer check, export hygiene, and credential scan. |
| `npm run check:claims` | Mechanically verifies zero drift between `dist/metrics.json`, `README.md`, and `DECISIONS.md`. |
| `npm run bench:core` | Headless Node micro-benchmarks (columns vs objects, indexed ray vs linear scan, incremental vs full rollup, dual-canvas hover vs full redraw). |
| `node scripts/generate-fixtures.mjs` | Regenerates cross-language golden vectors (`fixtures/update-rules.json`, `fixtures/scene.json`, `docs/snapshot.svg`). |
| `cd flutter && flutter analyze && flutter test && flutter build web --release` | Compiles and tests the native Dart core & `CustomPainter` against the exact golden fixtures (**0 analyzer issues, 9/9 tests, Web release build**). |

**Data hygiene & threat model:** Encapsulation (private closures, zero global properties, zero DOM bar arrays) prevents accidental exposure, but any authorized browser can still inspect delivered WebSocket frames, memory, and canvas pixels. Authentication, market-data entitlements, and upstream key isolation belong strictly on the server (see [DECISIONS.md](DECISIONS.md#data-hygiene-and-deployment)).
