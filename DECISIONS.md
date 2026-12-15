# Prime Meridian Engineering Decisions

Prime Meridian builds directly on [Meridian](https://github.com/joelynx/Meridian) (frozen at commit `4d404f5`) and extends the [original brief](SPEC.md) with three core upgrades: the **Declared Floor** paradigm for honest Y-axis framing, an opt-in **Field Modules** plugin architecture crediting clean-room ideas from peer submissions, and verified **3-target portability** (Web Canvas2D, Node SVG, and locally compiled Flutter 3.50 / Dart 3.14).

---

## 1-Screen Decision Summary

| Architectural Area | Chosen Design | Measured Proof / Trade-Off |
| :--- | :--- | :--- |
| **Bundle Strategy** | Lean default core (`29.68 KiB` raw / `13.32 KiB` gz) + 7 lazy ES modules (`+0.62` to `+1.16 KiB` gz each) | Default visitors never download optional overlays; full 7-module suite + feed stays `20.39 KiB` gz (`20,879 B`). |
| **Series Storage** | Private `Float64Array` columns + binary min/max/volume segment tree | **`2.14×`** faster 100k scans than JS objects; **`4,458×`** faster worst-case unseen Memory Ray queries. |
| **Timeframe Rollups** | Lazy materialized caches + incremental single-bucket tick updates | **`9,745×`** faster than full 5m re-aggregation on 100k bars (`0.000438 ms` vs `4.268 ms`). |
| **Rendering Pipeline** | Pure `DrawCommand[]` stream + dual-layer base/overlay split | **`34.2×`** faster hover frame build at 100k visible bars (`0.011 ms` vs `0.372 ms`); portable to SVG & Flutter. |
| **Honest Y-Axis Scale** | **Declared Floor** sawtooth tear + 350ms logarithmic `$0` unfold + ghost contour | Eliminates silent `92→98` exaggeration while preserving exact live breakouts and 5-decimal FX precision. |
| **Purity Enforcement** | TypeScript Compiler AST guard (`tests/purity.test.mjs`) over `core/`, `modules/`, `svg/` | Mechanically prevents DOM, `Date.now`, `Math.random`, or network calls from leaking into portable code. |
| **Cross-Runtime Proof** | Shared golden fixtures (`fixtures/update-rules.json`, `fixtures/scene.json`) | Native Dart `SeriesStore`/`ScaleEngine` and `CustomPainter` pass `9/9` local & CI tests + `flutter build web --release`. |

---

## What We Tried, Rejected, and Why

*(Engineering discipline credited to [Mustafo-Z/td-live-charts](https://github.com/Mustafo-Z/td-live-charts): shipping only the winner hides the experiments that earned it.)*

1. **Rejected: Storing OHLC bars as arrays of JS objects (`{ time, open, high, low, close }[]`).**
   - *Why:* Pointer-chasing across 100,000 heap objects measured `0.6235 ms` per full scan vs `0.2919 ms` for packed `Float64Array` columns (`2.14×` slower) and creates GC pressure during backfills.
   - *Choice:* Private doubling `Float64Array` columns hidden inside a closure; external callers receive copies only on single-bar reads.
2. **Rejected: Linear reverse scans for Price Memory Ray.**
   - *Why:* On 100k bars, scanning backward for an unseen price takes `0.1783 ms` per pointer move (`178 µs`), scaling linearly with history depth.
   - *Choice:* Right-first pruning over a high/low binary segment tree completes worst-case unseen lookups in `0.000040 ms` (**`4,458×` faster** than linear unseen on the identical workload) and mixed hit lookups in `0.000238 ms` (`238 ns` p50).
3. **Rejected: Recomputing higher timeframes from 1m data on every live tick.**
   - *Why:* Re-rolling 100k minute candles into `5m` bars takes `4.268 ms` per tick (blowing a quarter of a 16.6 ms frame budget on data alone).
   - *Choice:* Materialize each timeframe on first access and update only the single touched bucket on live ticks (`0.000438 ms` — **`9,745×` faster**).
4. **Rejected: Single-canvas full redraw on crosshair hover.**
   - *Why:* Rebuilding base candles + grid + overlay on every pointer pixel moves `0.3721 ms` of CPU geometry work (plus full GPU rasterization) per move at 100k visible bars.
   - *Choice:* Split static base layer from dynamic hover/crosshair overlay (`0.010865 ms` — **`34.2×` faster**), mirrored in Flutter via cached `_baseCommands` inside two `RepaintBoundary` widgets.
5. **Rejected: Bundling all 7 analytical lenses into `chart.esm.js`.**
   - *Why:* Shipping all 7 lenses unconditionally would force default embedders to pay for unused analytical overlays (`6,332 B` / `6.18 KiB` combined across the 7 independently gzipped modules) and clutter the first-paint canvas for users who just want a fast, honest candlestick chart.
   - *Choice:* A tiny host-agnostic `ChartPlugin` hook contract (`beforeCandles`, `afterCandles`, `overlay`, `describe`) with dynamic `import('/dist/modules/*.js')` and a `nextBadgeY()` slot allocator so arbitrary combinations of modules never collide visually.
6. **Rejected: Linear interpolation (`L(t) = L * (1 - t)`) for the Declared Floor `$0` unfold.**
   - *Why:* When zooming out from `92–98` (`~×11` vertical zoom) to `0–98` over `350 ms`, linear floor interpolation already produces roughly two-thirds of the total visual height compression in the first ~15–20% of the animation, making the motion feel front-loaded and abrupt before crawling to a stop.
   - *Choice:* Logarithmic span unfolding: `span(t) = (U - L) * E^t` where `E = U / (U - L)`, `low(t) = U - span(t)`. Every millisecond covers an equal multiplicative zoom ratio, turning the unfold into a physically intuitive camera pull-back.
7. **Rejected: Regex-based purity tests.**
   - *Why:* Simple regexes false-positived on local helper identifiers like `function window()` while remaining vulnerable to indirect property access.
   - *Choice:* Full TypeScript Compiler API AST walking (`typescript.createSourceFile`) over `src/core/`, `src/modules/`, and `src/svg/`, statically forbidding DOM globals, timers, clocks, randomness, and external imports.
8. **Rejected: Modifier-only discovery (`Alt+Click` and `Shift+Click` as sole entry points).**
   - *Why:* Blind review and peer craft ([mirgkoner/candor-chart](https://github.com/mirgkoner/candor-chart)) showed that invisible keyboard modifiers hide the best features from first-time users and touch screens.
   - *Choice:* Keep power-user shortcuts while making every core action one-click direct: bottom-right `Show $0` pill, inline Memory Ray `Pin` chip, direct Y-axis click (or `Mark` toggle) to stamp levels, and inline `×` buttons to delete levels (newest-first on overlap).

---

## How the Benchmark & Playing Field Informed Prime Meridian

| Reference / Peer | Useful Idea | Choice and Cost |
| :--- | :--- | :--- |
| TradingView / [Lightweight Charts](https://tradingview.github.io/lightweight-charts/docs/api/interfaces/IChartApi) | Small imperative chart lifecycle and familiar crosshair navigation | Single factory, explicit data/plugin methods, testable zero-residual destructor. Portable in-house time and price scales. |
| [uPlot](https://github.com/leeoniya/uPlot/blob/master/dist/uPlot.d.ts) | Aligned numeric columns and lean update surface | Private `Float64Array` columns so hosts cannot mutate series state behind the renderer. |
| D3 / ECharts / amCharts | Composable pure transforms, explicit scene separation, toggleable layers | Pure `DrawCommand[]` scene contract with zero DOM dependencies and five toggleable core features. |
| [JahanzaibMohsin9/second-look](https://github.com/JahanzaibMohsin9/second-look) | Exposing candle-boundary clock fragility | Clean-room opt-in `phase-shift` module (`+1.16 KiB` gz) with live offset slider and `1m` safety clamp. |
| [youvandra/undertow](https://github.com/youvandra/undertow) | Separating drift baseline from idiosyncratic residual | Clean-room opt-in `market-relative` module (`+1.13 KiB` gz) with frame caching. |
| [HyperionBurn/kairos](https://github.com/HyperionBurn/kairos) | Entropy / activity-aware regime framing | Clean-room opt-in `activity-warp` module (`+1.02 KiB` gz) computing windowed Shannon entropy. |
| [AryB16/tape](https://github.com/AryB16/tape) | Cross-language golden fixture vectors & feed integrity visibility | Shared JSON test vectors (`fixtures/*.json`) verified by Node & Dart + opt-in `integrity-lane` module (`+0.97 KiB` gz). |
| [Mustafo-Z/td-live-charts](https://github.com/Mustafo-Z/td-live-charts) | Honest rejected-experiments log, strict portability proof, feed health | Added *What We Tried, Rejected, and Why*, locally compiled Flutter CI job, and `integrity-lane` attribution. |
| [mirgkoner/candor-chart](https://github.com/mirgkoner/candor-chart) | Zero-modifier ergonomics & structured self-description | Direct-click controls (`Show $0`, `Pin` chip, Y-axis levels, `×` delete) and `chart.describe()`. |

Neither Lightweight Charts nor uPlot ships in Prime Meridian. The optional `/bench` page loads Lightweight Charts `5.0.8` and uPlot `1.6.31` from jsDelivr inside isolated iframes purely for head-to-head measurement.

---

## Measurements

### Canonical Build Footprint (`dist/metrics.json`)

- **Lean core (`chart.esm.js`):** **`29.68 KiB`** raw (`30,390 B`) / **`13.32 KiB`** gzip (`13,636 B`)
- **Zero-global IIFE (`chart.iife.js`):** **`29.73 KiB`** raw (`30,446 B`) / **`13.35 KiB`** gzip (`13,666 B`)
- **Optional feed (`feed.js`):** **`1.64 KiB`** raw (`1,679 B`) / **`0.89 KiB`** gzip (`911 B`)
- **Core + Feed:** **`14.21 KiB`** gzip
- **All 7 opt-in pure-core modules combined:** `+6.18 KiB` gzip (`6,332 B`; `keystone` `0.65`, `camera-cancel` `0.62`, `polarity-mirror` `0.64`, `integrity-lane` `0.97`, `activity-warp` `1.02`, `market-relative` `1.13`, `phase-shift` `1.16`) -> **Full suite = `20.39 KiB` gzip (`20,879 B`)**

### Headless Core Micro-Benchmarks (`npm run bench:core`)

Run on **Node `v24.13.0` (Windows, Intel Xeon Gold 6430)**. Each cell reports **p50 / p95 / p99 in milliseconds per operation** from 501 samples after 100 warm-ups, directly comparing our shipped architecture against rejected naive alternatives on the identical dataset:

| 100,000-Bar Operation | Rejected Naive Approach (p50 / p95 / p99 ms) | Prime Meridian Core (p50 / p95 / p99 ms) | Median Speedup |
| :--- | ---: | ---: | ---: |
| Full OHLC scan (objects vs `Float64Array` columns) | `0.623500 / 0.637700 / 0.649500` | `0.291900 / 0.298100 / 0.300000` | **`2.14×`** |
| Memory Ray lookup (linear unseen vs segment tree unseen) | `0.178300 / 0.212800 / 0.298600` | `0.000040 / 0.000116 / 0.000174` | **`4,458×`** |
| Memory Ray lookup (segment tree mixed hits — varied prices) | *(different workload; see unseen row above)* | `0.000238 / 0.000312 / 0.000472` | `238 ns` p50 |
| Live 5m tick rollup (full re-rollup vs incremental bucket update) | `4.268400 / 6.743100 / 7.930600` | `0.000438 / 0.000800 / 0.002828` | **`9,745×`** |
| Hover frame build at 2,000 visible bars (full vs overlay-only) | `0.260400 / 0.355800 / 0.598600` | `0.010780 / 0.020245 / 0.028600` | **`24.2×`** |
| Hover frame build at 100,000 visible bars (full vs overlay-only) | `0.372100 / 0.541100 / 0.594800` | `0.010865 / 0.013070 / 0.024010` | **`34.2×`** |

Smaller datasets (`1,000` and `10,000` bars) follow the same pattern (`1k`: columns `0.001829 ms` vs objects `0.002613 ms`, indexed unseen ray `0.000048 ms` vs linear `0.002314 ms`; `10k`: columns `0.029760 ms` vs objects `0.032160 ms`, indexed unseen ray `0.000118 ms` vs linear `0.029120 ms`). These measurements isolate pure CPU data-structure work and exclude GPU rasterization and network I/O.

### Browser Run (`/bench`)

Captured in visible Microsoft Edge (`1440 × 900`, DPR 1) on **5,000 live Twelve Data BTC/USD 1m bars + 95,000 resampled bars**, with each renderer isolated in its own fresh `<iframe>`:

| Renderer | JS KiB | First Candle ms | Build & Paint ms | Pan FPS* | Worst Frame ms* | Tick → Frame ms* | Residuals (20 cycles) | Exposed Series |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| **Prime Meridian** | **29.67** *(29.68 current)* | **12.20** | 62.20 | 32.0 | 31.70 | 31.20 | **0** | None seen |
| Lightweight Charts 5.0.8 | 176.20 | 29.20 | 199.30 | 32.0 | 31.80 | 38.80 | 480 | None seen |
| uPlot 1.6.31 | 49.13 | 28.00 | **62.10** | 32.0 | 31.90 | 31.20 | 20 | None seen |

*\*Display VSync transparency:* Our verification workstation runs over a **32.0 Hz virtual/RDP compositor** (`31.25 ms` VSync period), so all three renderers hit the identical `32.0 FPS` / `31.7–31.9 ms` frame pacing ceiling. In this isolated run, Prime Meridian measured `12.20 ms` first candle (`2.4×` faster than Lightweight Charts' `29.20 ms` and `2.3×` faster than uPlot's `28.00 ms`), `62.20 ms` for the 100k build-and-paint (alongside uPlot's `62.10 ms` and `3.2×` faster than Lightweight Charts' `199.30 ms`), and **`0` teardown residuals** (vs `480` for Lightweight Charts and `20` for uPlot). As a separate historical observation on a physical 60 Hz display, frozen Meridian `4d404f5` measured `60.0 FPS` / `16.80 ms` worst frame (`18.00 ms` first candle, `108.00 ms` build); because display environments differed, treat the two runs as separate observations rather than a controlled before/after benchmark.

### Public API Stress Harness (`/harness?run=1`)

Upgraded from 8 checks to **10 checks** (`PASS 10/10` in `4.98 s` on visible Edge):
1. **60 mid-hold destroys** (`120` canvases zeroed and released, `0` residual listeners/timers/rAFs/observers/DOM children).
2. Adversarial stream (`100` duplicates rejected, out-of-order quotes reconciled, `3` missing minutes restored).
3. Five-decimal FX precision (`EUR/USD 1.08425 → 1.08426`).
4. Chrono-Pin exact round trip (`1m → 5m → 15m → 1h → 1m`, `0 px` drift).
5. Price Memory Ray (exact wick hit, gap crossing ring, Alt+Click pin, unseen amber ray).
6. 100k-bar continuous pan (`102.4 ms` load, `32.0 FPS` at workstation VSync, `p95 31.6 ms`).
7. Pointer, touch pinch/long-press, wheel, keyboard `Escape`, and off-screen bezel reveal.
8. Data hygiene (no raw series arrays on chart instance, DOM, or `window`).
9. **Declared Floor & direct clicks** (`Show $0` unfold + direct-click Y-axis price level).
10. **Modular plugin lifecycle** (`use()`, `describe()`, `unuse()` with clean teardown).

---

## Phase 4 Cross-Lab Blind Audit & Surgical Fixes

Before freezing code, Prime Meridian underwent a blind 3-lab review across **Codex (OpenAI)** (adversarial bug hunt), **Claude Sonnet 4.6 (Anthropic)** (Flutter/Dart + 7-module architecture audit), and **Gemini 4 Neon (Google)** (contrarian judge audit). Every verified issue was fixed and locked down with regression tests (`tests/modules.test.mjs`, `flutter/test/core_parity_test.dart`):

- **300px mobile `Restore` pill disappearance:** Narrow viewports hid the Declared Floor pill even while unfolded, stranding mobile users at `$0`. Fixed with a compact `Restore` fallback pill whenever `unfold > 0.02`.
- **Mid-tween label honesty:** Showing `TRUE ZERO FLOOR` while the 350ms unfold was still animating at `t = 0.25` was technically inaccurate. Split into `UNFOLDING TO $0` during transit and `TRUE ZERO FLOOR` only at `unfold >= 0.99`.
- **Live breakout ceiling during unfold:** Holding a frozen `unfoldCeiling` could clip live breakouts above the pre-unfold top. Extended `unfoldCeiling = Math.max(unfoldCeiling, liveHi)` while unfolded.
- **Overlapping level `×` deletion order:** Deleting overlapping manual levels previously removed the earliest item instead of the topmost rendered pill. Reversed hit-test traversal to newest-first.
- **EUR/USD 5-decimal precision under unfold:** Unfolding `1.08425` to `$0` widened span to `~1.1`, collapsing tick precision to 3 decimals and breaking 5-decimal FX inspection. Formatter now preserves fine precision (`Math.min(span, naturalSpan)`) on sub-unit FX ranges during unfold.
- **Zero / negative percentage edge cases:** Guarded `%` ratio displays against division by zero or negative base values.
- **Flutter null safety & real `RepaintBoundary` reuse:** Hardened `DrawCommand.fromJson` against optional nulls and cached `_baseCommands` in `flutter/lib/main.dart` so hover updates repaint only the overlay layer.
- **Plugin badge stacking & hot-loop caching:** Added `ctx.nextBadgeY()` in `PluginContext` so all 7 modules stack cleanly without overlapping each other or top bezel pills; moved `polarity-mirror` veil to `beforeCandles`; added frame caching to `activity-warp` and `market-relative`; clamped `phase-shift` bar widths on `1m`; added rose outage bars to `integrity-lane`.

---

## Data, Time, Scale, and Rendering Architecture

- **Data ownership & REST/WS reconciliation:** Private `Float64Array` columns + segment tree; UTC string normalization with atomic batch validation; equal-timestamp Twelve Data live quotes preserve the first open and advance close in arrival order while rejecting consecutive exact repeats; delayed quotes can widen wicks without rewriting the close; missing intervals retain elapsed width (`GAP` in amber, client-recorded `OUTAGE` in rose, healed on backfill); partial higher-timeframe buckets display `(partial)` until covered.
- **Scale & dense binning:** Anchored affine time scale; binary search for visible bars; subtree collapsing past `1 bar / px` preserving first open, max high, min low, last close, and summed volume; auto-scale adds 32% headroom with immediate spike expansion and critically damped settling (`ω = 8 s⁻¹`); ATR lock fixes 1 median true range at `14 px`.
- **3-Target Portability:** `SceneBuilder` emits explicit primitive draw commands (`rect`, `line`, `circle`, `text`) with integer ARGB colors and finite coordinates. Web Canvas2D aligns to physical pixels with DPR; `src/svg/SvgRenderer.ts` renders deterministic SVG in Node (`docs/snapshot.svg`); `flutter/` compiles and runs both a native Dart port (`SeriesStore`, `ScaleEngine` with `unfoldedRange()`, `ChartPainter`) and full golden `fixtures/scene.json` verification using zero Material widgets (`package:flutter/widgets.dart`).

---

## Data Hygiene and Deployment

The browser client is a presentation endpoint. Private closures, narrow APIs, zero global pollution (`window` untouched), and canvas rendering keep raw OHLC arrays out of public properties and DOM attributes, preventing accidental leaks. However, any authorized browser can inspect WebSocket frames, memory, and rendered pixels—minification and canvas are not access control.

Only the Node server reads `TWELVE_DATA_API_KEY`. The server enforces an explicit static asset allowlist, symbol and interval validation, bounded history sizes (`<= 5,000`), normalized price-only WebSocket payloads, and generic upstream errors (never logging or returning query strings containing API keys). CORS (`Access-Control-Allow-Origin: *`) is scoped strictly to the public library bundles (`/dist/chart.esm.js`, `/dist/chart.iife.js`, `/dist/modules/*`), never to `/api/history`. Before public multi-tenant deployment beyond a personal demo, add authentication, entitlement checks, per-user rate limits, TLS, and provider-compliant redistribution controls.
