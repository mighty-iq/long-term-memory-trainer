# CONTRACTS — v1.1 (interfaces, file ownership, schemas)

Extends CONTRACTS.md and CONTRACTS-2.md; where they differ, this file wins for v1.1. Plan: `PLAN-v1.1.md`. Research: R6 (UX), R7 (game feel, "I don't know"), R8 (voices). Requests between owners: append to `REQUESTS.md` (one line: date UTC, from → to, what, why); the lead settles interface changes.

## 0. Ground rules
- One active editor per file. Commit only your own files: `git add <new files>; TZ=UTC git commit -m "<what>\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <paths>`; `git diff <file>` before committing. Never push (the lead pushes). Never commit `dist/machi.html`, rendered audio outside the pack files you own, `tmp/`, `BRIEF.md` or `RULES.md`.
- New files go into your own manifest fragment `src/manifest.d/<owner>.json` (owners: `s11`, `g11`, `a11`).
- Engines stay pure (no DOM, `Date.now` or `Math.random`; take `now` and an rng). Unit tests in `tests/unit/`, browser tests in `tests/e2e/` through `tools/with-browser.sh` (wrap in `timeout`).
- Nothing about the owner in committed files; repository-relative paths only; times from `date -u`.
- Nothing decorative moves while a stimulus, an audio clip or a "Here it is" reveal is on screen; no saves or re-renders during a timed stimulus (playbook).
- No streak, hearts, lives, energy, combo, countdown-pressure or leaderboard mechanics or wording.

## 1. Owners
| Owner | Files (v1.1) |
|---|---|
| **s11** shell and IDK | `src/app/router.js`, `home.js` (split as you see fit: Today, Town view), `free.js` (Play), `settings.js` (You), `meters.js`, `results.js`, `runner.js`, `plain.js`, `sources.js`, `pool.js`, `chimera.js`, `progress.js`, `modes.js` (app), new shell files; `src/ui/choice.js`, `feedback.js`, `dialog.js`, `dom.js`, `captions.js`; `src/styles/layout.css`, `components.css`; IDK lines in `src/ex/**` (choice call sites only), `src/ex/placement/*`, `src/engine/placement.js`, `src/engine/elo.js`, `src/engine/twins.js` (IDK weight and fixed-mode marks), `src/app/ex-registry.js`, IDK lines in `src/engine/session.js` and `src/engine/plan.js`, copy/contrast/layout lines in `src/ex/**` until s11 reports done, `tests/e2e/journey.py` route updates, `src/app/cup.js` and `src/engine/cup.js` (IDK scoring, share grid); `tests/e2e/shell_strings.py` |
| **g11** game and look | new `src/engine/game.js`, `src/ui/juice.js`, `src/ui/sfx.js`, game UI components (quests, cards, level chip, companion); `src/ui/town.js`, `src/engine/town.js`, `src/engine/readouts.js` (if needed), `src/engine/experiments.js` (wrap arm); `src/styles/base.css` (token values), new `src/styles/game.css`, `src/styles/fonts/*` and `src/styles/font.css`; `src/core/store-schema.js`, `store-codec.js`, `store.js` (all v1.1 save fields, §4) |
| **a11** voices and audio | `tools/content/**` audio pipeline, `src/audio/**` packs, `src/core/audio-pack.js`, `src/ui/audio.js`, pack parts of `tools/build.mjs`, `DATA-LICENSES.md` voice lines, a generated credits data file for the Sources screen |
| lead | `docs/dev/*`, `src/manifest.json`, `tests/sim/*`, `tests/e2e/journey.py`, integration |

A change in someone else's file goes through `REQUESTS.md`, except a one-line call into your own API that the owner has agreed to there.

## 2. "I don't know" (s11; R7 §7)
- Result shape: `{ correct: false, idk: true, rtMs: null }`; meta `{ given: null, idk: true }`. FSRS grade 1 and ACT-R `observe(false, null)` through the normal record path; Elo with no guessing floor for IDK; Twins: IDK raises the pair's miss weight; a log row carries `r: 'idk'` (or `idk: 1`, your choice, documented in CONTRACTS-3 §4 by g11's schema).
- Where: kana gate (counts as not correct; a script's part ends as soon as its pass is impossible; katakana skipped when hiragana fails); placement meaning, listening and kanji checks (formula score `(R − W/(k−1))/n`, equal to v1 with no IDK; R, W, IDK stored separately); every practice choice through `M.ui.choice({ …, idk: true, onIdk })`; Twins; typed recall's existing "Don't know" mapped to the same shape; Weekly Cup (IDK = 0, a neutral square in the share grid). Not in First-meeting guesses, Stakes, Sparks or probes.
- Feel: one quiet full-width button under the options, ≥ 44 px, label "I don't know", key `0`. The runner shows verdict `info` titled "Here it is" (no ✕, no red, no "Your answer:" line, no sound, no vibration), the answer with its audio, then the existing reproduction step and Next. IDK counts never appear on screen or in shares.

## 3. Runner ↔ game hooks (s11 calls, g11 implements; every call guarded `if (M.juice && M.juice.x)`)
- `M.game.snapshot(t) → before` — called by the runner just before `R.engine.record(res, meta)`; g11 reads what it needs to grade the event.
- `M.game.tier(t, res, before) → 0..4` — 0 not right; 1 right; 2 right after a gap ≥ 7 days; 3 right after ≥ 21 days; 4 the item just came back by itself for the first time (organic). Pure.
- `M.juice.verdict({ el, t, res, tier })` — on a right answer only, after the verdict and the `is-right` mark are painted, inside the existing auto-advance window; ≤ 400 ms; effects on `el` (the right option) or the feedback panel, never on the stimulus. Melody note, ≤ 15 ms vibration where supported, a Japanese cheer for tiers ≥ 3.
- Blocks: the runner ends a block at a plan-segment change or after 10 scored answers in one segment (never inside a story or an exercise's own sequence), and only shows a wrap when the block had ≥ 4 scored answers. `M.juice.blockEnd(el, summary) → Promise` (summary: scored, right, tier counts, item keys, points earned, segment id); the runner pauses its active-time clock with reason `wrap` until it resolves; ≤ 5 s wrap + ≤ 5 s calm beat, skippable by tap or key. No wraps in Calm mode, Drift, placement, probes, the Cup or Exam.
- Experiment arm (g11): within-person, about half the eligible blocks get a same-length neutral pause instead of the wrap (no points shown, no lighting, no sound); outcome = next-day first-attempt recall of the block's items; shown in Your experiments with the v1 rule (≥ 20 outcomes per arm, Fisher p < .05) before any claim.
- `M.juice.finale(el, summary) → Promise` — results calls it at the top of the results screen; ≤ 30 s, skippable; town lighting, the headline retention number, at most one card reveal, the share card hook, "next time" line. Results stays usable if it rejects.
- `M.juice.reset()` on session start; `M.juice.quiet(true|false)` for Calm mode and Drift (no melody, no wraps).
- Sound: `M.sfx` (g11) uses `M.audio.context()` and never starts while `M.audio.busy()` is true; it listens to `M.audio.onState(fn)` (a11 provides these three in its first commit; until then `M.sfx` creates its own context and treats speech as unknown).
- Reduced motion keeps colour, text and sound, no motion. Probes, placement and Sparks get no juice and no points.

## 4. Save state and settings (g11 owns the schema; versioned, merged, exported)
- `state.game.v11 = { quests: { slots: [{ id, kind, target, from, acceptedAt }], done: [{ id, at }] }, cards: { revealed: { <itemKey>: t } }, wrapArm: { <blockId>: 'wrap'|'pause' }, seenTabs: t|null }` — merge: slots by id with tombstones, `done` and `revealed` by union, totals never stored (points, level and card lists are derived from the training log on load and after every merge).
- Settings additions: `sfx` (0–1, default 0.6), `melody` (bool, true), `haptics` (bool, true), `theme` ('night'|'day'|'system', default 'night'), `sprint` (bool, reserved for the Sprint milestone). s11 renders the controls in You.
- Points: derived only from memory events (a day's first-attempt success after a gap, the first time an item comes back by itself, a similar pair told apart); Sparks and probes earn none (R7 P13); never from trials, minutes or visits. Totals stay derived: per-session recall points recomputed from the log and max-merged, plus 50 per first-organic item and 15 per pair told apart (unions), because the log keeps only the newest 2,000 rows (g11 request 2026-12-10 15:34). Levels unlock only cosmetic or optional things (town styles, themes, Scene-shift fonts, bonus stories outside the plan); nothing in the learning plan is gated.
- Old saves load unchanged; v1 players see points and cards computed from their own history.

## 5. Screens (s11 composes; g11 supplies components)
- Routes: `today` (default; `home` stays an alias), `town`, `play`, `you`, plus existing sub-routes. Bottom tab bar on phones, a left rail at ≥ 900 px; hidden inside a session, placement and the Cup; a first-day player sees it after the first results.
- Today: greeting line, `M.ui.level.chip(el)` (g11), `M.ui.town.mini(el)` (g11), one Start button with minutes, at most three cards from `M.app.home.panel` registrations (existing API kept) plus `M.ui.quests.card(el)` (g11), "continue" when a run is open.
- Town: `M.ui.town.full(el)` (g11), four headline numbers, a meters strip that opens Meters, `M.ui.quests.board(el)`, `M.ui.cards.grid(el)` (g11), milestones, personal bests, the share card.
- Play: exercises grouped by what they train, plain names, one filled button (the recommended one); the Cup; Sprint later.
- You: Training (mode, minutes), Look (theme), Sound (speech volume if any, effects volume, melody, haptics, captions), Backup and import, Experiments, Moments and cues archive, Pooling, Sources and licences, the permanent Chimera link, version.
- Session: "Step n of m · x min left" from the plan; each exercise names its length in its intro.
- Results: three headline numbers, the next step pinned in the lower band, engine lines under "See details".
- Copy: `src/app/plain.js` is the single place for player wording; the ban list in R6 §3.5 becomes a CI scan in `tests/e2e/shell_strings.py`.

## 6. Look (g11 sets values; everyone uses tokens)
- Screens use the existing token names in `base.css` (`--paper`, `--ink`, `--verm`, `--tide`, …) plus new ones g11 adds (`--glow`, `--gold`, `--night`, `--display`); no hard-coded colours in s11's CSS.
- The look is decided by the owner (board) or, when g11 reaches the look work without an answer, by the lead (recommendation: Lantern Town, night default, day theme). Fonts are OFL, self-hosted with their licence files, Japanese display text subset at build time; learning items keep the Scene-shift faces.

## 7. Audio (a11)
- Clip ids and pack names stay stable; voices are baked per clip at render time from a manifest (`voice`, `engine`, `gate` results, `fallback`), and the credits data file lists every voice and licence used.
- Targets: the website build loads lazy packs at 48 kbps for sentences and stories (32 kHz for neural voices), 32–40 kbps for words and kana; the single file keeps every clip at compact bitrates and stays ≤ 30 MiB; MP3 only; −16 LUFS, −1.5 dB ceiling, 70 Hz high-pass.
- Gates: every neural clip passes the recogniser round trip and the accent comparison with Open JTalk, else it falls back to the accent-exact voice; each cast voice passes a per-voice gate; the build fails on a missing clip or a clip without a licence row.
- Player additions: `M.audio.context()`, `M.audio.busy()`, `M.audio.onState(fn)` (states `start`, `end`).
- The voice option (mixed cast / classic cast / today's voice fixed) is one switch in the pipeline; the recommended mixed cast is rendered first.
