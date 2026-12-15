# Prime Meridian — Brief, Audience Profile & Standing Invariants

## Target Audience & Judge/Reviewer Profile
- **Primary reviewers:** Twelve Data engineers, hiring leads, and open-source builders skimming `README.md` for **90 seconds** on GitHub or watching a **2–5 minute LinkedIn demo clip**, then possibly clicking the live HTTPS URL or cloning the repo to inspect `src/core/`, `flutter/`, and `tests/`.
- **Core signal to send:** Authentic agency, extreme engineering craft, real multi-target portability (Web Canvas2D + Node SVG + locally compiled & CI-tested Flutter), visual honesty that lands in 5 seconds without a keybinding manual, and explicit credit to peer engineering rigor.
- **Freeze ethics boundary:** `joelynx/Meridian` (and local `Twelve_Data`) remains strictly frozen and untouched at `4d404f5`. `prime-meridian` stays Private while under construction and is clearly framed as a post-hackathon v2 exploration.

## Authority-Tagged Constraints & Verified Facts
| Fact / Constraint | Authority | Source / Verification Date |
| :--- | :--- | :--- |
| Zero third-party charting libs (no Chart.js, Lightweight Charts, uPlot in chart core) | Official (`SPEC.md`) | Verified 2026-12-15 |
| Framework-agnostic pure core portable to Flutter (`src/core/` zero DOM) | Official (`SPEC.md`) | Verified 2026-12-15 |
| Live Twelve Data REST crypto/FX (`BTC/USD`, `ETH/USD`, `EUR/USD`) omits `volume`, returns newest-first; equities (`AAPL`) includes `volume` and closes at `20:59 UTC` | Empirical live probe | Probed 2026-12-15 07:32 UTC |
| Live Twelve Data WS emits ~1 Hz `price` events with minute-floored `timestamp % 60 === 0` and consecutive exact price repeats | Empirical live probe | Probed 2026-12-15 07:32 UTC |
| TradingView added opt-in interval-switch left-edge lock in Nov 2024; Lightweight Charts v5 (~35 KB) added multi-panes + conflation (`conflationThresholdFactor`), still no first-party native Flutter Skia/Impeller engine | Web search verified | Checked 2026-12-15 |
| TradingView/Lightweight Charts/uPlot still rely on undeclared Y-axis truncation by default (only offering manual scale locks / log mode, not declared visual-kink / lie-factor indicators) | Web search verified | Checked 2026-12-15 |

## Standing Engineering Invariants (Hard Cap: 18 rules, strictly <50 per IFScale)
1. **Never touch `Twelve_Data` / `joelynx/Meridian` or `meridian-live`.** All work happens exclusively in `prime-meridian`.
2. **Zero runtime browser dependencies** in `dist/chart.esm.js` and `dist/chart.iife.js`.
3. **Zero window globals & zero raw OHLC arrays in DOM/public properties.**
4. **Pure deterministic `src/core/`:** Zero DOM types (`tsconfig.core.json`), zero `Date.now` / `Math.random` / `performance.now` / timers / globals (enforced by `tests/purity.test.mjs`).
5. **Strict bundle discipline:** Track exact raw & gzipped KiB in `dist/metrics.json` on every build; justify every +1 KiB gzip increase.
6. **Three verified render targets from one `DrawCommand[]` contract:** Web Canvas2D, deterministic Node SVG, and locally compiled + CI-tested Flutter `CustomPainter` with golden `scene.json` parity.
7. **Zero hidden modifier-key dependency:** Every interactive capability works via visible direct click/tap; `Alt`/`Shift` stay optional power shortcuts only.
8. **Loud blockers (Invariant 8):** Never silently drop a failed CLI, timed-out persona, or failing test; log execution status explicitly.
9. **Mechanism sanity before trusting green tests:** Every upstream quirk (`t % 60 === 0`, repeated prices, missing volume, out-of-order late wicks, reconnect overlap) must be explicitly tested.
10. **Single source of truth for numbers (Check 10):** Every metric in `README.md`, `DECISIONS.md`, and video script must match canonical script outputs.
11. **Real GPU 60 Hz capture only:** Never publish headless 32 Hz VSync `/bench` numbers or screenshots.
12. **Inverted-pyramid `README.md`:** Live URL, CI badges, screenshots/GIF, raw+gzipped hero metrics, portability proof, and 5-line `about:blank` drop-in snippet above the fold.
13. **Credit peers honestly:** Credit adopted verification/rigor ideas (`Candor`, `Tape`, `Second Look`, `td-live-charts`) explicitly; never clone another finalist's signature product hook.
14. **Strict credential hygiene:** Never print `.env` or API keys to logs, files, or prompts; run secret scan on every `npm run verify`.
15. **Render cold-start resilience:** `deploy-server.mjs` trims env vars, logs safe status only, exposes `/healthz`, and serves an instant cached snapshot while upstream connects.
16. **Phase-scoped implementation:** Keep each build pass focused (<25 constraints) and green before starting the next.
17. **Protected 15% Delivery Reserve:** Freeze features before final GPU capture, clean-checkout verify, Render deploy, Claims Check, and video storyboarding.
18. **Mode A during build, Mode B after build:** No teaching friction during implementation; run structured active mastery drills after build before LinkedIn outreach.
