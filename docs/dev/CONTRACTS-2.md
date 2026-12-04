# CONTRACTS — half 2 (interfaces, file ownership, schemas)

Written by the lead, 2026-12-04 UTC. Extends `CONTRACTS.md` (half 1): its ground rules (§0), content schemas (§2), engine APIs (§3), save state (§4) and exercise host (§5) still hold unless this file changes them. Builders code against both files. Requests between owners go in `docs/dev/REQUESTS.md` (append-only, one line each: UTC date, from → to, request). Never edit another owner's file; if you must touch one line of it to unblock yourself, log it in REQUESTS.md in the same commit.

## 0. Ground rules (additions)
- Read `CLAUDE.md`, `CONTRACTS.md`, this file, `PLAN.md` §3–§9 (the parts for your modules) and `tmp/PLAYBOOK.md` before coding. `RULES.md` and `BRIEF.md` are private: never quote them in committed files.
- Times you write into committed files come from `date -u`. No absolute container paths in committed files. Commit only your own paths: `git add <new files>; TZ=UTC git commit -m "…" -- <paths>`; the message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and has **no** session link. Do not push (the lead pushes).
- Write progress notes as you go to `tmp/notes/<you>.md` (git-ignored) so that a restart can resume you: what is done, what is next, what failed.
- Large files: write in chunks of ≤ 400 lines per call; keep source files ≤ ~400 lines.
- Browser tests run behind `tools/with-browser.sh` (three slots). Never `pkill -f` a pattern that appears in your own command. Long runs in the background with output to a file under `out/`.
- Engine and content files stay pure (no DOM, no `Date.now()`, no `Math.random()`); they load in Node.
- **Memory is a shortcut too** (playbook): every scored exercise gets a shortcut-responder test (answer-only cues in the option set, the middle option, the most-frequent past answer, a strict memory responder that remembers each item's answer by the cues on screen) that must score near chance, per level, plus one held-out responder you write last.
- Each exercise: a tutorial that gets a newcomer playing correctly within two minutes; every answer layout appears in practice before it is scored; the whole trial fits 360×640 and 640×360 without scrolling; controls ≥ 44 px; nothing decorative moves while a stimulus or reveal is on screen.

## 1. File ownership (half 2; supersedes CONTRACTS §1 for the files listed)

| Owner | Files |
|---|---|
| lead | `docs/dev/*`, `src/app.html`, `src/manifest.json` (base), `tools/build.mjs`, `tools/with-browser.sh`, `tests/unit/run.mjs`, `tests/e2e/lib.py`, `.github/**`, `README.md`, `LICENSE`, `CLAUDE.md`, `guide/**` |
| C2 — content | `tools/content/**`, `src/content/*.js`, `src/audio/*.js`, `DATA-LICENSES.md`, `docs/dev/CONTENT.md`, `tests/unit/content-*.test.js`, the `content`/`audio`/`audioLazy` lists of `src/manifest.json` |
| V1 — recall family (Twins, Stakes, Flow, Ear, grammar items) | `src/engine/{fsrs,actr,facets,organic,match,ladder,teach,options,trials,elo}.js`, new `src/engine/{twins,stakes,flow,ear,grammar}.js`, `src/ex/{style,common,tutor}.js`, `src/ex/{kana,meet,recall}/**`, new `src/ex/{twins,stakes,flow,ear}/**`, `tests/unit/engine-*.test.js` for those engines, `tests/e2e/ex_*.py` |
| V3 — spine, progression and game | `src/engine/{session,intake,contexts}.js`, new `src/engine/{plan,modes,plateau,experiments,town,cup,readouts}.js`, `src/core/**`, `src/app/**`, `src/ui/**`, `src/styles/**`, `tests/e2e/shell_*.py`, `tests/unit/{store,plan,modes,plateau,town,cup}-*.test.js`, `tests/sim/**` |
| V2 — organic family (wave 2) | new `src/engine/{stories,sparks,cues,drift,moments}.js`, new `src/ex/{story,spark,cue,drift,moment}/**`, `tests/unit/organic-*.test.js` (+ `organic-helpers.js`), `tests/e2e/org_*.py` (+ `org_common.py`) |
| IT — integration (after the builders) | `tests/e2e/journey*.py`; small cross-module fixes in finished owners' files, each logged in its commit |
| V4 — measurement, placement, Wayfinding (wave 2) | new `src/engine/{probes,probe-tasks,probe-seg,meters,meters-log,meters-stats,pool,placement,wayfind,glyphs,lures}.js`, `src/ex/placement/**`, new `src/ex/{probe,wayfind}/**`, new screens `src/app/{meters,pool}.js`, `tests/unit/measure-*.test.js`, `tests/e2e/msr_*.py` |

Manifest fragments: besides the base `src/manifest.json`, the build merges every `src/manifest.d/<owner>.json` (same group keys: `core`, `engine`, `content`, `audio`, `shell`, `ex`, `boot`; each fragment's files are appended to that group after the base list, fragments in file-name order). Each owner lists only its new files, in its own fragment (`v1.json`, `v2.json`, `v3.json`, `v4.json`). Moved ownership of a half-1 file changes nothing in the manifest.

## 2. The session plan (V3 builds; everyone plugs in) — `src/engine/plan.js`

`M.plan.create(state, content, now, rng, opts)` replaces `M.session.create` in the runner and returns the same interface: `{ id, next(nowMs, activeMs) → trial|null, record(res) → {event, grade}|null, summary() → {...}, cueActive() → Boolean }`. `opts = { minutes, retention, tz, mode, pick, cup, probe }`; `mode ∈ 'guided'|'calm'|'stories'|'exam'|'free'|'cup'` (default from `profile.settings.mode`); `pick` = a segment id chosen in Free play; `cup` = the Weekly Cup spec (§7).

Guided order (PLAN §5): opener segments (a scheduled probe, a Moments replay) → warm + core (`M.session`: review with Scene shift, new items; its close is held back) → one **module** segment → the core's close (re-test of today's new items) → closer segments (sparks, forecasts, a Moments note). Module share of the session grows with words known: `0.20 + 0.30 × clamp((wordsKnown − 150) / 850, 0, 1)`, none before the player's second session or before 20 items are known. Calm: the `drift` main segment, then the Moments note. Stories-first: intake halved, two story segments. Exam: core only at the exam settings. Free: the picked segment (due reviews offered first by the Free play screen).

Segments register themselves:
```js
M.plan.register(id, {
  role: 'opener' | 'module' | 'closer' | 'main',   // 'main' replaces the core (Drift in Calm)
  title, blurb,                                      // Free play list: name and one line
  ex: ['story'],                                     // exercise ids it emits (M.ex.register ids)
  modes: { guided: 1, stories: 3, free: 1 },         // base weights; absent = never in that mode
  minMs: 60000, maxMs: 300000, grace: 60000,         // budget bounds; may overrun by grace to finish a unit
  eligible(ctx) → Number,                            // 0 = not now; multiplies the mode weight
  create(ctx, budgetMs) → seg                        // seg = { next(nowMs, segActiveMs) → trial|null, record(res) → info|null, summary() → { title, lines:[String], n, correct } }
});
```
`ctx = { state, content, now, tz, rng (forked per segment), mode, minutes, retention, known:{kana, words, kanji, grammar}, sessions (finished count), day (local day index), hour (local 0–23), fixed:null | { seed, tier, week } }`. With `ctx.fixed` (Weekly Cup) a segment draws only from a device-independent scope derived from `fixed.seed`/`tier` (never from the player's own items or history) and writes no item records.

Inline contributions to the core (planted-cue retrievals, focal-cue flags, Stakes blocks):
```js
M.plan.inline(id, { modes:{…}, prepare(ctx) → st|null, insert(st, info) → trial|null, decorate(trial, st) → void, record(res, trial, st) → void })
```
`insert` is asked before each core pick (`info = { n, t (0–1 of the core budget), phase }`) and may return a trial to show instead (rare: the inline def rations itself). `decorate` may add flags to a core trial (`stake:true`, `cueBtn:true`, `cue:{id}`). `record` sees every core result.

Trials from segments and inline defs carry `ex` (a registered exercise id) and whatever their exercise needs; the plan sets `id` (`<sid>-<n>`, one counter for core and segments), `seg` (segment or inline id) and `phase` (`'opener'|'module'|'closer'|'main'` or the core's phases). The plan routes `record(res)` to the issuer and writes one `state.log` entry per scored trial: core trials as today; segment trials `{ id, ex, seg, phase, key:trial.key||null, fac:trial.facet||null, fmt, correct, near, rtMs, hint, conf?, at }`. Non-scored steps (reading, notes, study) use `fmt:'study'` or `skipFeedback:true` and are logged with `correct:true` only if `fmt:'study'`.

Focal-cue button (V3 runner): while the current trial has `cueBtn:true`, the session bar shows a fixed small button (label from `trial.cueLabel || '◇'`, `data-rt-ignore`); a tap during the trial adds `res.cueTap = true` (between trials it goes to the last trial). Captions (test builds and a hidden setting): every `M.audio.play(key)` shows the clip's text and speaker in a caption line, cleared at each trial start (fresh-player agents cannot hear).

## 3. Item-level teaching (V1) used by the core (V3)
- `M.teach.nextKanaBatch`, `nextWordBatch` as today; new `M.teach.nextGrammarBatch(state, content, size, planned)` → grammar items (`kind:'grammar'`) once their stage is open (V1 decides the opening rule from known words); keys `g:NN#mean` and `g:NN#form`. The core asks for a grammar batch at most every third batch.
- `M.trials.build(env, sp)` may return a Twins trial for a recognition key (`ex:'twins'`, V1 decides the 20–30% share) and grammar trials (`ex:'recall'` or `'twins'`); the core treats them like any trial of that key.
- `M.stakes` (V1): `score(conf, correct) = 1 − (conf − correct)²`; inline def `'stakes'` marks runs of 6–10 core recall trials with `stake:true` (the recall/kana exercises then ask confidence 50/70/90/99 % after the answer, before feedback, and send `conf`); closer segment `'forecast'` (predict tomorrow's recall of today's new items) and `M.stakes.forecastResult(state, now, tz)` → `{ day, asked, predicted, actual }|null` for the warm start, results and Home.
- Segments `'twins'`, `'flow'`, `'ear'` (role `module`), exercises `twins`, `flow`, `ear`, `forecast`.

## 4. Organic family (V2) — names others may call
- Segments: `'story'` (module; story selection by coverage ≥ 98 % known words, ≤ 3 targets, re-encounters), `'sparks'` (closer; 1–3 surprise questions about details from earlier sessions, never announced), `'drift'` (main in Calm), `'moment-replay'` (opener), `'moment-note'` (closer). Inline def `'cues'` (planted-cue retrievals and focal-cue flags).
- `M.sparks.firstAsk(state)` → `{ n, correct, byType }` for meters; `M.cues.popCount(state, sinceMs)`; `M.moments.counts(state)` (counts only; text never leaves the device).
- Screens `cues` (weekly planting card) and `moments` (note list); Home panels via §6.

## 5. Measurement and placement (V4)
- `M.probes.due(state, now, tz)` → probe segment id | null; probe segments (role `opener`): `'probe-n2'`, `'probe-m1'`, `'probe-m2'`, `'probe-f1'`, `'probe-f2'`; probe data in `state.probes['<probeId>:<n>'] = {…, upd}`; probes never enter the scheduler and never reuse training content.
- `M.meters.compute(state, now, tz)` → `{ near:{…}, mid:{…}, far:{…}, organic:{…}, cti:{…} }` each with `{ value, base, lo, hi, read:'up'|'flat'|'down'|'unclear', sessionsToClear }`.
- `M.pool.record(state, opts)` → poolable export (no names but the typed nickname, no dates/timezone/locale/user agent unless opted in, no Moments text); `M.pool.merge(records)` → group stats. Screens `meters`, `pool`.
- Full placement replaces placement-lite in `src/ex/placement/**` and the `M.app.onboard` hook (§6).
- Segment `'wayfind'` (module), exercise `wayfind`.

## 6. Shell hooks (V3 provides)
- `M.app.onboard(start)` — Home's Start calls it; placement (V4) registers `M.app.onboard = fn` (replaces X's runner wrap).
- `M.app.results.extras.push(fn(sheet, r))` — lines on the results sheet (replaces X's results wrap).
- `M.app.home.panel(id, { order, render(el, ctx) })` — Home panels (pop log, this week's cues, today's moment, meters, forecast result, experiment reveals).
- `M.save.addFilter(fn(copy, kind))` with `kind ∈ 'backup'|'pool'` — strips private fields before a file leaves (Moments text out of every export unless the player switches "include my Moments notes in backups" on).
- `M.audio.ensure(keys) → Promise` loads lazy audio packs (Pages build; pack name → path in `window.MACHI_BUILD.audioLazy`, empty in the single file) before a set starts; `M.audio.has(key)` is the one availability check for every draw; the single file has every pack inline.

## 7. Game layer (V3, after the spine)
Town (Home): districts = content areas, buildings = item groups, height = stability, a foundation mark when organic, "ready for a deep recall" marks; readouts never reset (organic, secured, 30-day survivors, deep recalls, depth gained, forgetting rate, context transfer, calibration, popped words, personal bests). Weekly Cup: seed from the UTC week and `M.content.meta.version`, tiers by stage, plan mode `'cup'` with `ctx.fixed`; share card (tier, week, scores as a grid, https://discord.gg/chmr, never answers). Welcome-back round after a break; unlocks by mastery. **Never**: streaks, streak freezes, warnings about breaking a chain, hearts, coins, leagues, leaderboards (a test asserts no such strings).

## 8. Content additions (C2 produces; schemas extend CONTRACTS §2)
- `words`: 1,500 total in teaching order, `band` 1–6 (250 each), same fields; every new word has an anchor sentence (`sents[0]`, the word as `target`) using only earlier words and their kanji (or kana); a second context may be a story line.
- `M.content.forms = { '<wordId>': { <formId>: { jp, kana } } }` for verbs (`dict, masu, masen, mashita, masendeshita, te, ta, nai, nakatta, tai, mashou, teiru`), i-adjectives (`dict, kunai, katta, kunakatta, kute, desu`), na-adjectives (`da, desu, janai, datta, na, de`).
- `M.content.grammar = [{ id:'g:01', stage:1–5, rank, kind:'particle'|'form'|'pattern', name, en, form?, examples:['s:…'|'sl:…'] }]` (~40). In sentence and story-line `parts`, a part that realises a grammar point carries `g:'g:NN'` (particles, verb endings).
- `M.content.stories = [{ id:'st:01-01', series:'01', ep, band, title:{jp, en}, place, who:[…], lines:[{ id:'sl:…', parts:[…], en, who|null (speaker), audio:'sl:…' }], targets:['w:…'] (≤ 3), words:[…], details:[{ id:'sd:…', type, q, answer, foils:[3], line:'sl:…' }] (≥ 6, ≥ 24 types across the bank), predict:{ q, options:[3], answer, after:'sl:…' } }]` — ≥ 98 % of tokens known at the story's band, series with recurring characters in town places.
- `M.content.ear = [{ id:'ea:…', type:'long'|'sokuon'|'n'|'pitch', a:{ jp, kana, audio, w? }, b:{…}, band }]` (minimal pairs; audio for both members; pitch pairs only where the accent is certain).
- `M.content.kanji[].twins` (lookalikes: 未/末, 土/士 …), `words[].twins` kept; `M.content.signs = [{ id, w?, jp, kana, en, kind:'place'|'direction'|'exit'|'facility' }]` for Wayfinding.
- `M.content.probeWords = [{ id:'p:001', jp, kana, gloss, audio, set:1–12 }]` — ≥ 120 held-out words never used in training, sentences or stories (V4's N2 probe; alternate forms by set).
- Audio: kana and words keep their quality; sentences, story lines and Ear pairs may use a lower speech bitrate if needed. The single file must stay ≤ 30 MiB (32 MiB publish limit); the Pages build loads `audio` (kana + band 1) at start and `audioLazy` packs by band on demand. `M.content.audioIndex[key] = 'pack-NN'` covers every clip.

## 9. Save-state additions (half 2)
- `state.tombs = { '<game|probes key>': upd }` — a deleted key's tombstone; merges keep a key deleted unless it was set again (or changed) after the deletion.
- Item records may carry `miss` (time of the newest miss; the item stays out of organic while it is newer than the last success row) and `xp` (experiment arm); log entries may carry `nov`, `ln` (a story-line frame), `conf`, `cueTap`, `seg`, `ex`.
- Saves are format 2 (`src/core/store-codec.js`): a head plus parts (item buckets, game and probe buckets, sessions, one log part per session); an answer's save runs after its feedback frame (`M.app.runner.flushSave()` forces it in tests).
