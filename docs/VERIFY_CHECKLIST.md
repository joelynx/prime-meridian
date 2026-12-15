# Prime Meridian — Verification Checklist & Pre-Committed Adopt Rules

## Inspectable Code Assertions (Must All Pass Before Release)
- [ ] `npm run typecheck:core` — zero DOM / ambient types in `src/core/`
- [ ] `npm test` — includes `tests/purity.test.mjs` (0 banned globals/clocks/randomness in `src/core/`), 200-seed / 360k-tick convergence fuzz, minute-floored WS mechanism sanity tests, and Node SVG golden parity
- [ ] `npm run verify` — builds ESM/IIFE/feed + emits `dist/metrics.json` (raw & gzipped KiB), checks TypeScript consumer, checks `0` window globals, runs secret scan (`0` hits)
- [ ] `flutter analyze` + `flutter test` + `flutter build web` — passes BOTH locally (`C:\src\flutter`) AND in GitHub Actions CI, verifying numerical parity against TypeScript golden `scene.json`
- [ ] Real visible 60 Hz GPU browser `/harness?run=1` — `PASS 8/8` (or expanded `PASS N/N`) including 60+ mid-touch destroys
- [ ] Real visible 60 Hz GPU browser `/bench` — captures live 60 Hz numbers & matched screenshots against Lightweight Charts & uPlot
- [ ] `about:blank` DevTools 5-line drop-in test — renders live chart with `0` window globals
- [ ] Cold 3-minute usability walkthrough — zero keybindings required to discover every feature
- [ ] Formal Check 10 (Claims Check) — script confirms every number in `README.md` & `DECISIONS.md` matches `dist/metrics.json` and latest test/bench runs
- [ ] `privacy_scan.py` positive-control check — zero leaked credentials or local paths

## Pre-Committed Adopt Rules
1. **Bundle budget gate:** Adopt a core upgrade only if `dist/chart.esm.js` stays lean (`<= 14.0 KiB` gzipped — preserving smallest-in-class standing vs uPlot ~49 KiB / Lightweight Charts ~176 KiB raw).
2. **Cognitive load gate:** Never exceed 1 primary 5-second visual hook + clean progressive controls; reject any addition that fails a 3-minute cold usability test.
3. **Portability parity gate:** Every new visual primitive in `SceneBuilder.ts` MUST render identically across Canvas2D, Node SVG, and Flutter `CustomPainter` with zero `measureText` or canvas-only hacks.

## Protected 15% Delivery Reserve Gate
Once implementation hits code-complete, **freeze all feature additions** and spend the final phase exclusively on:
1. Clean-checkout verification + GitHub Actions CI green run
2. Real visible 60 Hz GPU `/bench` & screenshot/GIF capture
3. Render deployment (`prime-meridian`) + instant-snapshot & cold-start verification
4. Inverted-pyramid `README.md` + `DECISIONS.md` Claims Check
5. Video storyboard & recording prep + Mode B active mastery drills
