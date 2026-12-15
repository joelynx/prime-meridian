# Prime Meridian: Editable On-Screen Video Text (Option C x Twelve Data Docs)

Edit any line directly in this file. Every piece of text that appears on screen in the 1:50 (`110 s`) video is listed below in exact playback order, mapped to **Option C's Left-Rail Split-Pane** layout (styled after `https://twelvedata.com/docs/`).

- **Keep headlines short** (roughly 5 to 10 words) so they stay readable on a phone screen with sound muted.
- **Sublines** sit directly underneath the headline in the left narrative column (1 to 2 short sentences max; leave blank if you want a shot to feel quieter).
- **Spec rows** sit at the bottom of the left column (like Twelve Data Docs parameter/metadata rows; leave blank or trim any row you don't want).
- **Route pill** is the subtle blue outlined monospace tag above the headline (e.g. `/declared-floor`), borrowed directly from Twelve Data Docs.

---

## Global Left-Rail Elements (Always Visible in Split-Pane Shots)

- **Wordmark:** `prime meridian` *(bold `prime` + light `meridian`, mirroring `twelvedata`)*
- **Top right tag:** `V2 · 1:50`
- **Chapter Navigation Items (4 items in sidebar):**
  1. `01 · Declared Floor` *(badge: `New`)*
  2. `02 · Core Engine` *(badge: `13.32 KiB`)*
  3. `03 · Field Modules` *(badge: `7 optional`)*
  4. `04 · Portability & Bench` *(badge: `CI green`)*

---

## PART 1: The Everyday Axis Hook (`0:00 – 0:22`)

### Shot 1A (`0:00 – 0:04`): Animated 92 vs 98 Bar Chart (Cropped at 90)
- **Active chapter:** `01 · Declared Floor`
- **Route pill:** `/axis-problem`
- **Badge:** `Truncated Y-axis` *(red accent style)*
- **Headline:** `The second bar looks 4 times taller.`
- **Subline:** `Most financial charts crop the vertical axis without marking where the cut starts.`
- **Bottom spec rows:**
  - `Values shown` : `92 → 98`
  - `Y-axis floor` : `90 (unmarked)`
  - `Visual ratio` : `4.0× taller`
- **In-chart labels (right pane):**
  - Left bar: `92` / `Before`
  - Right bar: `98` / `After`
  - Side bracket callout: `4× taller`

### Shot 1B (`0:04 – 0:08`): Axis Slides Down from 90 → $0
- **Active chapter:** `01 · Declared Floor`
- **Route pill:** `/axis-problem`
- **Badge:** `True zero floor` *(soft green badge)*
- **Headline (0:04 – 0:06):** `It's a +6.5% increase.`
- **Headline (0:06 – 0:08):** `Because the axis started at 90.`
- **Subline:** `The real proportion only becomes obvious when the baseline is set to zero.`
- **Bottom spec rows:**
  - `Actual gain` : `+6.52%`
  - `Y-axis floor` : `$0`
  - `Visual distortion` : `None`
- **In-chart labels (right pane):**
  - Gap callout between bars: `+6.5%`
  - Baseline tag: `$0 true baseline`

### Shot 2A (`0:08 – 0:13`): Live App `92→98 Proof` Cropped View + Zoom onto Sawtooth Edge
- **Active chapter:** `01 · Declared Floor`
- **Route pill:** `/declared-floor`
- **Badge:** `Live app` *(soft blue badge)*
- **Headline:** `When the zero line is off-screen, the bottom edge marks the cut.`
- **Subline:** `A sawtooth edge along the bottom shows you how much the vertical axis is zoomed in.`
- **Bottom spec rows:**
  - `Visible zoom` : `×11 vertical`
  - `Floor status` : `Cropped at 91.65`
  - `Action` : `Click Show $0`

### Shot 2B (`0:13 – 0:19`): Live App Click `Show $0` → Unfolds to `TRUE ZERO FLOOR`
- **Active chapter:** `01 · Declared Floor`
- **Route pill:** `/declared-floor`
- **Badge:** `TRUE ZERO FLOOR` *(soft green badge)*
- **Headline (0:13 – 0:16):** `Click Show $0 to drop the axis to zero.`
- **Headline (0:16 – 0:19):** `The faint curve keeps the original shape visible.`
- **Subline:** `The actual 92 to 98 move shrinks down to its true height at the top, while a faint 11× outline stays underneath so you can still read the shape.`
- **Bottom spec rows:**
  - `Real price band` : `8.90% of plot`
  - `Ghost contour` : `11× shape`
  - `Unfold curve` : `350 ms log scale`

### Shot 2C (`0:19 – 0:22`): Live App Click `Restore`
- **Active chapter:** `01 · Declared Floor`
- **Route pill:** `/declared-floor`
- **Badge:** `Reversible` *(soft blue badge)*
- **Headline:** `Click Restore to switch back.`
- **Subline:** `Inspect the actual scale for a second, then switch back into normal trading view.`
- **Bottom spec rows:**
  - `Transition` : `One-click toggle`
  - `Modifiers needed` : `None`

---

## PART 2: Explaining the Challenge & Lean Core (`0:22 – 0:42`)

### Shot 3A (`0:22 – 0:29`): Full-Width Twelve Data Spec Sheet (What the Challenge Asked For)
*(Left sidebar smoothly retracts for a calm full-width editorial card)*
- **Top section label:** `TWELVE DATA CHARTING HACKATHON · BRIEF`
- **Card title:** `What the Twelve Data challenge asked for`
- **Rows (reveal one by one):**
  1. **Live market feed** : `Handle 1-second ticks, repeated prices, and dropouts`
  2. **Scalability** : `Zoom and pan across 100,000 candles without freezing the tab`
  3. **No UI frameworks** : `Build the chart engine from scratch without any runtime dependencies`
  4. **Portable renderer** : `Work beyond HTML, with clean support for Canvas, SVG, and Flutter`

### Shot 3B (`0:29 – 0:32`): Live App `BTC/USD` Pan & Zoom
- **Active chapter:** `02 · Core Engine`
- **Route pill:** `/core`
- **Badge:** `13.32 KiB gz` *(soft green badge)*
- **Headline:** `The Core Bundle is 13.32 KiB (gzipped).`
- **Subline:** `This is live BTC/USD streaming straight from Twelve Data, running with zero external libraries.`
- **Bottom spec rows:**
  - `Live series` : `BTC/USD · 5,000 bars`
  - `Core gzip` : `13.32 KiB`
  - `Dependencies` : `0`

### Shot 3C (`0:32 – 0:36`): Live App Chrono-Pin (`1m → 5m → 15m → 1m`)
- **Active chapter:** `02 · Core Engine`
- **Route pill:** `/chrono-pin`
- **Badge:** `0 px drift` *(soft blue badge)*
- **Headline:** `Click a candle to pin it across timeframes.`
- **Subline:** `Switch between 1m, 5m, and 15m without losing the exact moment you were inspecting.`
- **Bottom spec rows:**
  - `Anchor drift` : `0 px`
  - `Sub-candle span` : `Shaded footprint`
  - `Trigger` : `Plain click`

### Shot 3D (`0:36 – 0:39`): Live App Memory Ray Hover + Inline `Pin` Chip
- **Active chapter:** `02 · Core Engine`
- **Route pill:** `/memory-ray`
- **Badge:** `Segment tree` *(soft blue badge)*
- **Headline:** `Hover any price to see when it last traded.`
- **Subline:** `It traces back to the last candle that touched that price and lets you jump straight to it.`
- **Bottom spec rows:**
  - `Lookup engine` : `Binary segment tree`
  - `100k speedup` : `4,458× vs full scan`
  - `Jump action` : `Click Pin chip`

### Shot 3E (`0:39 – 0:42`): Live App Direct-Click Y-Axis Price Level & `×` Clear
- **Active chapter:** `02 · Core Engine`
- **Route pill:** `/price-levels`
- **Badge:** `cr: candor-chart` *(soft purple badge)*
- **Headline:** `Click the Y-axis to mark a price. Click × to clear it.`
- **Subline:** `In V2, you can mark and clear levels with plain clicks instead of holding down Shift.`
- **Bottom spec rows:**
  - `Stamp level` : `Click Y-axis`
  - `Remove level` : `Click inline ×`
  - `Inspired by` : `mirgkoner/candor-chart`

---

## PART 3: Quiet Pivot & Optional Field Modules (`0:42 – 1:12`)

### Shot 4A (`0:42 – 0:48`): Full-Width Quiet Transition Slate
*(Left sidebar smoothly glides away for an unhurried full-screen pause)*
- **Top muted line:** `After the challenge ended, I spent a lot of time looking at the other submissions.`
- **Main bold statement:** `A couple of them stood out to me, and it inspired me to start work on a V2, pairing their ideas with new ones of my own.`
- **Bottom signature:** `Prime Meridian`

### Shot 4B (`0:48 – 0:53`): Live App Footer Footprint & Opening `Modules (0/7)`
- **Active chapter:** `03 · Field Modules`
- **Route pill:** `/modules`
- **Badge:** `Lazy loaded` *(soft blue badge)*
- **Headline:** `Extra features only download when you turn them on.`
- **Subline:** `By default, visitors only load the 13.32 KiB core. Optional modules are only fetched when you click to turn them on.`
- **Bottom spec rows:**
  - `Default core` : `13.32 KiB gz`
  - `Optional modules` : `7 pure-core plugins`
  - `Cost until clicked` : `0 B`

### Shot 4C (`0:53 – 1:03`): Live App `Clock-Phase Shift` Slider (`+1m → +2m → +3m`)
- **Active chapter:** `03 · Field Modules`
- **Route pill:** `/modules/phase-shift`
- **Badge:** `cr: second-look` *(soft purple badge)*
- **Headline (0:53 – 0:58):** `Shift the 5-minute clock by 1 minute.`
- **Headline (0:58 – 1:03):** `Green candles turn red on the exact same prices.`
- **Subline:** `Candle color depends on arbitrary minute boundaries. Sliding the clock exposes the fragile bars immediately.`
- **Bottom spec rows:**
  - `Module size` : `+1.16 KiB gz`
  - `Timeframe` : `5m BTC/USD`
  - `Inspired by` : `JahanzaibMohsin9/second-look`

### Shot 4D (`1:03 – 1:08`): Live App Enabling `Keystone` + `Entropy Regime` + Live Footer Update
- **Active chapter:** `03 · Field Modules`
- **Route pill:** `/modules/suite`
- **Badge:** `3 / 7 active` *(soft green badge)*
- **Headline:** `Each module updates the live bundle size in the footer.`
- **Subline:** `You can combine my own ideas with modules inspired by other entries, and every one of them runs through the same portable renderer.`
- **Bottom spec rows:**
  - `Keystone (original)` : `+0.65 KiB gz`
  - `Entropy (cr: kairos)` : `+1.02 KiB gz`
  - `Loaded total` : `16.15 KiB gz`

### Shot 4E (`1:08 – 1:12`): Full-Width Peer Credits Grid (6 Credited Projects)
- **Top label:** `CLEAN-ROOM CREDITS`
- **Title:** `Projects from the challenge I learned from`
- **6 Cards:**
  1. `second-look` (`JahanzaibMohsin9/second-look`) : `Shifts the clock boundary to show how candles flip color on the exact same prices.`
  2. `undertow` (`youvandra/undertow`) : `Separates a coin's own move from the broader market trend moving underneath it.`
  3. `kairos` (`HyperionBurn/kairos`) : `Uses Shannon entropy to separate clean breakouts from choppy, sideways noise.`
  4. `tape` (`AryB16/tape`) : `Tracks bar-by-bar feed health and inspired our shared cross-language test fixtures.`
  5. `td-live-charts` (`Mustafo-Z/td-live-charts`) : `Inspired our feed health visibility, rejected-experiments log, and portability testing.`
  6. `candor-chart` (`mirgkoner/candor-chart`) : `Inspired direct-click Y-axis price levels and one-click × removal with no modifier keys.`
- **Bottom soft-blue note banner:** `Core, live feed, and all 7 modules combined come to 20.39 KiB gzipped.`

---

## PART 4: Portability, Stress Harness & 100k Benchmark (`1:12 – 1:38`)

### Shot 5A (`1:12 – 1:21`): Full-Width 3-Column Portability Proof
- **Top label:** `04 · PORTABILITY & VERIFICATION`
- **Headline:** `One chart engine, tested across Canvas, Node SVG, and Flutter.`
- **Subline:** `All three targets are verified against the same golden fixtures in CI.`
- **Column 1 (`Web Canvas2D`, `60 FPS`):**
  - `Target` : `HTML5 Canvas2D · 2 layers`
  - `Core` : `13.32 KiB gz · 0 dependencies`
  - `Motion` : `Live pan · sub-pixel DPR`
- **Column 2 (`Node SVG`, `Deterministic`):**
  - `Output` : `docs/snapshot.svg`
  - `Runtime` : `0 DOM · 0 canvas · 0 timers`
  - `Parity` : `Byte-identical golden fixture`
- **Column 3 (`GitHub Actions CI`, `Pass · main`):**
  - Summary: `All checks passed` / `Shared golden fixtures`
  - Job 1: `Node 24 · Core, Purity & Fuzz` (`17s`): `Typecheck strict`, `40/40 tests`, `AST purity audit`, `360k-tick fuzz + SVG parity`
  - Job 2: `Flutter · Analyze, Parity & Web` (`1m 27s`): `flutter analyze (0 issues)`, `9/9 Dart golden parity tests`, `flutter build web --release`

### Shot 5B (`1:21 – 1:29`): Live App Public API Stress Harness (`/harness` `PASS 10/10`)
- **Active chapter:** `04 · Portability & Bench`
- **Route pill:** `/harness`
- **Badge:** `PASS 10/10` *(soft green badge)*
- **Headline (1:21 – 1:25):** `The chart is mounted and destroyed mid-drag 60 times.`
- **Headline (1:25 – 1:29):** `It leaves behind 0 timers, listeners, or canvases.`
- **Subline:** `This automated harness checks that tearing down the chart mid-interaction cleans up every single resource.`
- **Bottom spec rows:**
  - `Lifecycle destroys` : `60 / 60`
  - `Residual resources` : `0`
  - `Checks passed` : `10 / 10`

### Shot 5C (`1:29 – 1:38`): 100k Isolated Iframe Benchmark (`/bench`)
- **Active chapter:** `04 · Portability & Bench`
- **Route pill:** `/bench`
- **Badge:** `100,000 candles` *(soft blue badge)*
- **Headline (1:29 – 1:33.5):** `We tested 100,000 candles inside isolated iframes.`
- **Headline (1:33.5 – 1:38):** `Prime Meridian vs Lightweight Charts vs uPlot.`
- **Subline:** `Each engine gets the same 5,000 live Twelve Data bars plus 95,000 resampled bars, run one frame at a time.`
- **Sweeping Spec Callouts (update smoothly as columns highlight):**
  - Sweep 1 (`1:30–1:33`): `Bundle (raw)` : `29.68 KiB vs 176.20 KiB vs 49.13 KiB`
  - Sweep 2 (`1:33–1:35.5`): `100k Build / First Candle` : `62.20 ms (12.20 ms first) vs 199.30 ms vs 62.10 ms`
  - Sweep 3 (`1:35.5–1:38`): `20× Destroy Residuals` : `0 vs 480 vs 20`
- **Honest measurement footnote (keep intact):** `Captured on 32 Hz virtual display (all 3 engines hit VSync)`

---

## PART 5: Closing Glide & Final Fadeaway Credits (`1:38 – 1:50`)

### Shot 6A (`1:38 – 1:40`): Clean Full-Bleed Live Chart Gliding into Darkness
- *(2.0 s serene glide, trimmed 2 s so the credits get a full 10 seconds to read)*

### Shot 6B (`1:40 – 1:50`): Final Fadeaway Credits (Inspired by Twelve Data's Dark Editorial Footer)
- **Brand Header:** `prime meridian` *(bold/light wordmark)*
- **One-line spec summary:** `13.32 KiB core · 7 optional modules · Canvas / SVG / Flutter`
- **4 Clean Credit Columns:**

  **Column 1: Host & Documentation**
  - `Twelve Data` *(REST API, WebSocket feed, and the charting hackathon)*
  - `twelvedata.com/docs` *(Visual and typographic inspiration for this video and UI)*
  - `Organizers` *(Anna Maslova, Yury Sokolov, Nick Matiushenkov, Den Abdulkerimov)*

  **Column 2: Credited Hackathon Repos**
  - `JahanzaibMohsin9/second-look` *(Jahanzeb Mohsin)*
  - `youvandra/undertow` *(Youvandra Febrial)*
  - `HyperionBurn/kairos` *(Wasif Waseem)*
  - `AryB16/tape` *(Aryesh Biswas)*
  - `Mustafo-Z/td-live-charts` *(Mustafo Ziyamukhamedov)*
  - `mirgkoner/candor-chart` *(mirgkoner)*

  **Column 3: Open-Source Benchmarks & Targets**
  - `TradingView Lightweight Charts 5.0.8` *(Isolated 100k benchmark and API reference)*
  - `uPlot 1.6.31` *(Isolated 100k benchmark and columnar layout reference)*
  - `Flutter / Dart & TypeScript Compiler API` *(3-target parity and AST purity checks)*

  **Column 4: Research & Craft**
  - `Human-in-the-loop ideation & diversity research`
    *(Maier et al. '26 · Wang et al. '25 · Lu et al. '25 · Moon et al. '26 · Artiles et al. '26 · Terwiesch et al. '26 · Vardi & Choudhary '26)*
  - `Anti-AI-slop UI guide (birep/LLM_UI_SMELLS)`

- **Bottom CTA line:** `Links to the live demo, repo, and all credited projects are in the comments.`
