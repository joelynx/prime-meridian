# Prime Meridian — R0 Anomalies & Unanswered Judge Questions

Baseline `R0`: Frozen Meridian (`4d404f5`, `23.13 KiB` raw / `10.70 KiB` gzipped ESM, `33/33` Node tests, `PASS 8/8` browser harness).

## Unanswered Judge / Reviewer Questions on R0 (Paradigm-Ceiling Triggers)
1. **Portability ceiling (Criterion 3):** *"Does your Flutter adapter actually compile, run, and match your TypeScript engine—or is it an unverified 64-line sketch?"*
   - **R0 status:** Schema-reviewed only (`flutter/custom_painter_adapter.dart` had no `pubspec.yaml`, no Dart engine/parser tests, no CI).
   - **Prime Meridian fix:** Real `flutter/` package with Dart core math + `DrawCommand` decoder + `ChartPainter` + golden `scene.json` parity tests passing locally (Flutter 3.50.3 / Dart 3.14.3) AND in GitHub Actions CI + `flutter build web`, plus a deterministic Node SVG renderer (`src/svg/`).
2. **Product originality & 5-second visual shock ceiling (Criterion 4):** *"Why should a busy engineer stop scrolling on LinkedIn after 5 seconds? Meridian's 4 tools feel like a subtle telemetry HUD rather than one unmistakable visual revelation."*
   - **R0 status:** All 4 features sit inside the telemetry HUD cluster; calm Sunday crypto makes ATR Lock subtle; undeclared Y-axis truncation ("92 vs 98 starting from 90 looks 4×") is only hinted via a 32px text caliper.
   - **Prime Meridian fix:** Run the full 3-lab *Algorithmic Bubbles* prompting experiment & divergence pipeline anchored on the user's undeclared-kink / visual-honesty seed, then ship a cohesive 5-second visual hook + Volatility Regime Showcase without kitchen-sink bloat.
3. **Cold-user discoverability ceiling (Criterion 4):** *"How does someone clicking the chart cold discover `Alt+Click` (ray pinning) and `Shift+Click` within 6px (price levels) without reading a manual?"*
   - **R0 status:** Hidden behind keyboard modifiers and footer fine print.
   - **Prime Meridian fix:** First-class visible direct-click affordances on Memory Ray hits (on- and off-screen) and visible direct-click level marking/removal, keeping `Alt`/`Shift` as power shortcuts.
4. **Top-of-README & benchmark credibility ceiling:** *"Why did your frozen README hide `10.70 KiB` gzipped, `/bench` (`0` vs `480` residuals), and `/harness` past character 7,200—and why did your demo video show `31.x FPS` headless while narrating `60 FPS`?"*
   - **R0 status:** Bottom-heavy README, `22.60` vs `23.13 KiB` drift in `DECISIONS.md`, headless 32 Hz VSync capture, Render cold-start risk.
   - **Prime Meridian fix:** Inverted-pyramid README with screenshots/GIFs, auto-generated `dist/metrics.json` + automated Claims Check, real visible 60 Hz GPU capture, and instant-snapshot Render server.
5. **Engineering proof & determinism ceiling:** *"Beyond `tsconfig.core.json`, what proves `src/core/` is pure/deterministic, survives 360k ticks across 200+ seeds, and drops into `about:blank` in 5 lines?"*
   - **R0 status:** 10k single-seed fuzz, 50 destroys, analytical trade-off prose without internal multiverse benchmarks.
   - **Prime Meridian fix:** Static purity guard (`tests/purity.test.mjs`), 200-seed / 360k-tick fuzzing + 60+ mid-touch destroys, internal multiverse micro-benchmarks in `scripts/bench-core.mjs`, and verified 5-line `about:blank` DevTools snippet (explicitly crediting peer inspirations).
