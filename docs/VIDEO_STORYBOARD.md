# Prime Meridian — Video Storyboard, Critic Rehearsal & LinkedIn Guide

A plain-English, shot-by-shot recording plan designed so anyone—even with zero finance or charting background—can follow the problem, see the visual proof in seconds, and appreciate the engineering craft underneath.

---

## Pre-Recording 5-Minute Checklist

1. **Use a physical 60 Hz (or 120 Hz) monitor** — avoid Remote Desktop / virtual displays so `/bench` records true native display VSync (`60.0 FPS` instead of a 32 Hz RDP cap).
2. **Set browser window to `1440 × 900` (or `1920 × 1080` at 100% zoom)**, hide personal bookmarks bar, and close extra notifications.
3. **Start the live server locally** (`npm run dev` in `prime-meridian/`) and confirm the top-right status badge reads green **`Live`** on `BTC/USD`.
4. **Keep 3 tabs pre-opened (in order):**
   - Tab 1: `http://127.0.0.1:3000/` (Main terminal)
   - Tab 2: `http://127.0.0.1:3000/harness?run=1` (Wait to refresh until Scene 6)
   - Tab 3: `http://127.0.0.1:3000/bench` (Ready to click **Run benchmark**)
5. **Keep one clean terminal window ready** with `npm run verify` and `cd flutter && flutter test` ready in history.

---

## Full Walkthrough Storyboard (~3m 20s)

### Scene 1 — The Everyday Hook (0:00 – 0:25)
- **On screen:** Tab 1 (`/`). Immediately click **`92→98 Proof`** in the top header. Zoom in slightly or gesture across the tall green curve climbing from bottom to top.
- **Voiceover (plain English, zero jargon):**
  > *"Look at this chart. It climbs all the way from the bottom of the screen to the top. If you glanced at it, you'd think the price exploded. Now look at the numbers on the right: it went from 92 to 98. That's only a 6.5% move. Because the axis quietly started at 90, a 6.5% bump looks four times bigger than it really is. Every financial chart on earth does this silently, every single second."*
- **Visual cue:** Hover over the curve so the crosshair readout shows the apparent vs actual move, and let the viewer notice the bottom sawtooth edge reading **`×11 zoom · Show $0`**.

### Scene 2 — The One-Click Reveal: Declared Floor (0:25 – 0:50)
- **On screen:** Move cursor straight to the bottom-right **`×11 zoom · Show $0`** pill and click it. Pause for 2 full seconds as the 350ms logarithmic animation unfolds down to `$0`.
- **Voiceover:**
  > *"So we built **Declared Floor**. Whenever zero is cropped off-screen, Prime Meridian draws a physical paper-tear along the bottom and declares the vertical zoom factor. Click **Show $0** once, and the chart smoothly unfolds logarithmically to true zero. Watch what happens: the entire visible price window collapses into the top 8.9% of the screen—while a translucent ghost curve stays anchored underneath, so you can see both the magnified pattern and the true proportion in the same frame."*
- **Visual cue:** Point to **`TRUE ZERO FLOOR`**, **`8.90% of price · Restore`**, and the faint indigo ghost contour. Click **`Restore`** once to show it snaps back cleanly.

### Scene 3 — Explaining the Twelve Data Challenge from Scratch (0:50 – 1:25)
- **On screen:** Click the **`Simulation`** badge (or reload `/`) to return to live **`BTC/USD`** (green **`Live`** pill, `5,000 bars`). Demonstrate 4 smooth actions with plain clicks:
  1. Drag/scroll smoothly across live candles.
  2. Click a candle to **Chrono-Pin** it, then click `5m` → `15m` → `1m` (show it stays locked on the exact pixel with shaded sub-candle footprint).
  3. Hover any price so the **Memory Ray** traces back to the last candle that touched that price, then click the inline **`Pin`** chip to jump there.
  4. Click directly on the **Y-axis** to stamp a price level, then click its **`×`** button to delete it.
- **Voiceover:**
  > *"Here's what the Twelve Data charting challenge was really about. Real market feeds aren't clean CSV files: prices stream in live, duplicate ticks arrive, networks drop out, and users pan across 100,000 candles while switching timeframes. Most apps pull in massive frameworks to handle that. Prime Meridian builds the entire engine from scratch in **13.32 kilobytes gzipped** with zero runtime dependencies—and every core tool works with plain clicks, no hidden keyboard shortcuts."*

### Scene 4 — "Combining the Best Ideas Across the Playing Field" (1:25 – 2:05)
- **On screen:** Point to the footer: **`Core: 13.32 KiB gz (lean)`**. Click **`Modules (0/7)`** in the top header so the drawer slides open.
- **Voiceover:**
  > *"After freezing our hackathon submission, I studied the other standout entries on the playing field and asked one question: what could you get if you combined a lean portable core with everyone's strongest ideas—without bloating the default experience?"*
- **On screen action:**
  1. Switch chart to **`5m`**.
  2. In the drawer, toggle **`Clock-Phase Shift`** (`+1.16 KiB` gz, credited to `JahanzaibMohsin9/second-look`). Close drawer or slide the `+1m / +2m` offset slider right inside the drawer and watch fragile candles light up and flip color!
  3. Toggle **`Keystone Candles`** (`+0.65 KiB` gz, original) and **`Entropy Regime`** (`+1.02 KiB` gz, credited to `HyperionBurn/kairos`).
  4. Close the drawer and point to the clean stacked badges on the chart and the live footer readout (`Loaded: 16.14 KiB gz`).
- **Voiceover:**
  > *"Every extra lens is a strict pure-core plugin loaded lazily on demand. By default you pay zero bytes for them. Turn on Clock-Phase Shift—inspired by Second Look—and slide the minute offset to expose candles whose red or green color was just clock-boundary luck. Add Keystone Candles and Kairos-inspired Entropy Regimes, and the footer tracks every byte live. Even with all seven modules and the live feed loaded, the entire suite stays at 20.39 kilobytes gzipped—and every peer inspiration is explicitly credited."*

### Scene 5 — True 3-Target Portability, Not Vaporware (2:05 – 2:30)
- **On screen:** Cut briefly to terminal / GitHub Actions CI page (showing both green jobs: `Node 24 · Typecheck, AST Purity, Fuzz & SVG` and `Flutter · Analyze, Parity Tests & Web Build`), plus a quick flash of `docs/snapshot.svg`.
- **Voiceover:**
  > *"Because the core engine only emits flat drawing primitives—rectangles, lines, circles, and text with zero browser APIs—we enforce purity with a TypeScript compiler AST guard and compile against three real targets: Web Canvas2D, deterministic Node SVG, and a locally compiled Flutter and Dart package that runs the exact same cross-language golden test vectors in CI with zero Material dependencies."*

### Scene 6 — Proof Under Fire: `/harness` & `/bench` (2:30 – 3:00)
- **On screen:**
  1. Switch to Tab 2 (`/harness?run=1`), refresh so the live progress bar sweeps to **`PASS 10/10`** (`60/60` mid-hold destroys, `0` residual listeners/timers/canvases).
  2. Switch to Tab 3 (`/bench`), click **Run benchmark** (or cut cleanly to the finished table comparing Prime Meridian vs Lightweight Charts 5.0.8 vs uPlot 1.6.31 on 100,000 candles).
- **Voiceover:**
  > *"To prove it doesn't leak or stall, our public API harness mounts and destroys the chart 60 times mid-gesture and verifies zero leftover timers, listeners, or canvases—passing 10 out of 10 checks. And on 100,000 real-plus-resampled candles in isolated iframes, Prime Meridian ships at a sixth the size of Lightweight Charts, paints its first candle in 12 milliseconds, matches uPlot's 100k build speed, and leaves zero teardown residuals."*

### Scene 7 — Clean Close & Freeze Boundary (3:00 – 3:20)
- **On screen:** Return to Tab 1 (live BTC/USD with `92→98` or crisp live view) with the repo link overlaid cleanly.
- **Voiceover:**
  > *"Our original Meridian repository remains completely untouched at its submission commit for hackathon judging. Prime Meridian is the post-freeze exploration—combining outsider clarity, lean engineering rigor, and credit to the builders who made this challenge so much fun. Thanks for watching."*

---

## Optional 90-Second LinkedIn Cut

If posting natively on LinkedIn where shorter clips retain higher watch-through, cut to 4 tight beats:
1. **0:00–0:20:** Scene 1 (`92 → 98` looks 4× bigger when cropped at 90).
2. **0:20–0:40:** Scene 2 (One click on `Show $0` -> `TRUE ZERO FLOOR` + ghost contour).
3. **0:40–1:05:** Scene 4 (`13.32 KiB` lean core + lazy-loading credited Field Modules like `Clock-Phase Shift` & `Entropy Regime`).
4. **1:05–1:30:** Scene 6 (`/bench` 100k comparison + 3-target CI green badge + freeze-honesty closing line).

---

## LinkedIn Post Draft (Judging-Safe & Credit-Forward)

> After submitting **Meridian** for the Twelve Data charting hackathon (which stays completely frozen at its submission commit while judging wraps up), I kept asking one question:
>
> **What could you get if you combined the leanest portable core with the strongest ideas from across the entire hackathon playing field?**
>
> So in a separate post-freeze repo—**Prime Meridian**—I explored two things:
>
> 1️⃣ **Declared Floor (`92 → 98` shouldn't look 4× bigger silently):** Every financial chart crops its Y-axis. Prime Meridian draws a physical bottom tear declaring the exact zoom factor (`×11 zoom`) and lets you click **`Show $0`** once to logarithmically unfold to true zero—while keeping a translucent magnified ghost contour underneath so you see both the pattern and the true proportion together.
>
> 2️⃣ **Lean core by default (`13.32 KiB` gz), opt-in Field Modules on demand:** Instead of bloating the core bundle, every extra analytical lens is a pure TypeScript plugin lazy-loaded via dynamic `import()`—bringing together original lenses (`Keystone`, `Camera-Cancel`, `Polarity Mirror`) alongside clean-room inspirations crediting peer builders from the challenge (`second-look`, `undertow`, `kairos`, `tape`, `td-live-charts`, and `candor-chart`). Even with live transport and all 7 modules loaded, the entire suite stays at `20.39 KiB` gz.
>
> Under the hood: zero runtime browser dependencies, TypeScript AST purity checks, 200-seed / 360k-tick chaos fuzzing, 60 mid-hold destroy leak checks (`0` residuals), and 3 verified render targets (**Web Canvas2D**, **Node SVG**, and a locally compiled **Flutter / Dart** package passing shared golden vector tests in CI).
>
> Huge respect to the Twelve Data team for designing such a fun engineering challenge—and to every builder whose repos pushed my thinking further.
>
> *(Link to live demo + repo in comments once ready to publish.)*

---

## 10-Question Critic Rehearsal (Twelve Data / Staff Engineer Q&A)

1. **Q: Why did you build a separate repo instead of pushing to your hackathon submission?**
   > **A:** To keep the hackathon submission 100% fair and untouched at commit `4d404f5` while judging is underway. Prime Meridian carries over the two original commits for transparent provenance, lives in its own repo and Render service, and explicitly documents the freeze boundary at the top of the README.

2. **Q: You didn't copy code from competitor repos, right?**
   > **A:** Zero lines copied. Every peer-inspired Field Module (`phase-shift`, `market-relative`, `integrity-lane`, `activity-warp`) is a clean-room TypeScript implementation built directly against our pure `ChartPlugin` / `DrawCommand[]` contract, passes our TypeScript AST purity guard, and links directly to the inspiring author's repository in both the UI drawer and README.

3. **Q: Why bother making modules lazy when all 7 combined are only `+6.18 KiB` gz?**
   > **A:** Both payload discipline and visual clarity. Default embedders get a `13.32 KiB` gz zero-dependency chart with zero cognitive clutter, and the plugin architecture proves new analytical lenses can be added without modifying a single line of `SeriesStore`, `ScaleEngine`, or the Canvas renderer.

4. **Q: Why private `Float64Array` columns instead of normal JS candle objects?**
   > **A:** On 100,000 candles in Node 24 (`npm run bench:core`), scanning packed `Float64Array` columns runs `2.14×` faster than object arrays (`0.29 ms` vs `0.62 ms`) with zero per-bar heap allocations—and keeping them inside a closure prevents accidental host mutation or global exposure.

5. **Q: How does Memory Ray stay instant across 100,000 candles?**
   > **A:** Instead of scanning backward linearly (`0.178 ms` worst-case on unseen prices), we maintain a binary segment tree of subtree high/low envelopes and prune right-first—cutting worst-case unseen lookups to `0.000040 ms` (`4,458×` faster on the identical workload) and mixed hit lookups to `238 ns` p50.

6. **Q: Why does Declared Floor unfold logarithmically instead of linearly?**
   > **A:** Linear interpolation from `92–98` (`~×11` zoom) down to `0–98` dumps roughly two-thirds of the visual compression into the first fraction of the 350 ms animation, making the pull-back feel front-loaded. Logarithmic span interpolation (`span(t) = (U - L) * E^t`) spreads equal multiplicative zoom factors across equal frames, making the camera pull-back smooth and readable.

7. **Q: Is the Flutter package real or just a mock adapter?**
   > **A:** It is a real, zero-Material Flutter 3.50 / Dart 3.14 package (`flutter/`) that compiles and runs both locally and in GitHub Actions CI (`flutter analyze` 0 issues, `9/9` tests, `flutter build web --release`). It implements `SeriesStore`, `ScaleEngine` (with `unfoldedRange()`), and `ChartPainter` in Dart, and passes exact parity checks against the shared `fixtures/update-rules.json` and `fixtures/scene.json` vectors emitted by our TypeScript core. We also honestly note in our parity table that the 7 TypeScript Field Modules currently execute on Web Canvas2D and Node SVG, while Flutter renders their pre-built `DrawCommand[]` streams.

8. **Q: Why did your `/bench` screenshot report `32.0 FPS` instead of `60.0 FPS`?**
   > **A:** Because our automated test workstation ran over a virtual/RDP display whose compositor caps VSync at `32.0 Hz` (`31.25 ms` per frame)—so Prime Meridian, Lightweight Charts, and uPlot all hit the exact same `32.0 FPS` ceiling. Rather than cherry-picking or faking `60 FPS`, we reported the exact observed measurement and noted Meridian's physical 60 Hz baseline (`60.0 FPS` / `16.8 ms`).

9. **Q: How do you handle real Twelve Data quirks—like repeated prices, minute-floored timestamps, or a network disconnect?**
   > **A:** Live probes showed Twelve Data WebSocket quotes stamp the minute floor (`timestamp % 60 === 0`) at ~1 Hz with repeated identical prices. Our store preserves the first open on equal-timestamp ticks, advances close in arrival order while dropping exact consecutive repeats, widens wicks on delayed ticks without overwriting newer closes, and records client disconnects via `markOutage(from, to)`—rendering rose `OUTAGE` bands until REST backfill heals them.

10. **Q: How do you guarantee your README numbers never go stale?**
    > **A:** Every `npm run build` emits canonical byte counts to `dist/metrics.json`, and `npm run verify` runs `scripts/check-claims.mjs`, which fails CI if any bundle or module size in `README.md` or `DECISIONS.md` drifts from the actual build by even `0.01 KiB`.
