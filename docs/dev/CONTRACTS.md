# CONTRACTS — half 1 (interfaces, file ownership, schemas)

Written by the lead, 2026-12-03 UTC. Builders code against this file. Changes go through `docs/dev/REQUESTS.md` (append-only; one line: date, from, to, request) — never edit another owner's file.

## 0. Ground rules (all builders)
- Plain JavaScript (ES2018 is fine), **classic scripts**, no `import`/`export`, no fetch of local files, no build step needed to run. Every file is one IIFE that attaches to the global namespace `M`:
  ```js
  (function (M) { 'use strict';
    /* ... */
    M.fsrs = { /* public API */ };
  })(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
  ```
- Engine and content files (`src/core/rng.js`, `src/core/util.js`, `src/engine/*`, `src/content/*`) must not touch the DOM, `window`, `Date.now()` or `Math.random()` directly: time and randomness come in as arguments (seeded RNG). They load in Node for tests.
- Times: engine functions take `now` in **milliseconds since epoch** (number) unless stated; ACT-R works in seconds internally.
- No `alert/confirm/prompt`. No `localStorage` outside `src/core/store.js`. No `innerHTML` with data values (use `textContent` or the `M.ui.esc` helper).
- Japanese text nodes carry `lang="ja"`.
- Files ≤ ~400 lines; split when larger. Commit with `git commit -- <your paths>` (shared index), `TZ=UTC`, author `Claude <noreply@anthropic.com>`, message ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and **no** session link. Every time you write into a committed file comes from `date -u`. No absolute container paths in committed files.
- Tests: `node tests/unit/run.mjs [filter]` (Node 22). Browser tests: Python Playwright via `tools/with-browser.sh python3 tests/e2e/<file>.py` (three slots).

## 1. File ownership

| Owner | Files |
|---|---|
| lead | `src/app.html`, `src/manifest.json`, `tools/build.mjs`, `tools/with-browser.sh`, `tests/unit/run.mjs`, `tests/e2e/lib.py`, `.github/workflows/ci.yml`, `README.md`, `LICENSE`, `CLAUDE.md`, `docs/dev/*` |
| E — engines | `src/core/rng.js`, `src/core/util.js`, `src/engine/*.js`, `tests/unit/engine-*.test.js`, `tests/sim/*` |
| C — content | `tools/content/**`, `src/content/*.js` (generated), `src/audio/*.js` (generated packs), `DATA-LICENSES.md`, `docs/dev/CONTENT.md`, `tests/unit/content-*.test.js` |
| S — shell | `src/core/store.js`, `src/core/clock.js`, `src/core/save.js`, `src/ui/**`, `src/app/**`, `src/styles/**`, `tests/e2e/shell_*.py`, `tests/unit/store-*.test.js` |
| X — exercises (wave 2) | `src/ex/**`, `tests/e2e/ex_*.py` |

`src/manifest.json` lists every script and stylesheet in load order; to add a file, append a line to REQUESTS.md (the lead adds it) — or, if the lead is idle, add only your own files in your own section of the manifest.

## 2. Content data (C produces, everyone reads) — `src/content/*.js`

All ids are strings. All arrays sorted by teaching order unless noted.
- `M.content.meta = { version, built (UTC date), counts: {...}, licences: [{name, licence, url, attribution}] }`
- `M.content.kana = [{ id:'k:h:あ', ch:'あ', script:'h'|'k', romaji:'a', row:'a', kind:'basic'|'dakuten'|'handakuten'|'youon'|'small'|'ext', audio:'k:h:あ', strokes:['M…', …] (KanjiVG path data, scaled to a 109×109 box), twins:['k:h:お', …] }]`
- `M.content.words = [{ id:'w:0001', lemma:'駅', kana:'えき', romaji:'eki', gloss:['station'], pos:'noun'|'verb'|'i-adj'|'na-adj'|'adv'|'expr'|…, rank:Number, band:1…, accent:{n:Number, agree:2|3}|null, kanji:['駅'], uk:Boolean, set:'travel', loan:Boolean, twins:['w:…'], audio:'w:0001', sents:['s:00001', …] (≥ 2, anchor first) }]`
- `M.content.kanji = [{ ch:'駅', meanings:['station'], on:['エキ'], kun:[], comps:['馬','尺'], strokes:['M…', …], words:['w:…'], twins:['…'] }]`
- `M.content.sents = [{ id:'s:00001', parts:[{t:'ユキ'}, {t:'は'}, {t:'駅', r:'えき', w:'w:0001'}, …], en:'Yuki is waiting at the station.', words:['w:0001', …], target:'w:0001'|null, place:'station', who:'yuki', level:Number, audio:'s:00001' }]` — `parts` concatenated = the sentence; `r` = reading for kanji parts (furigana).
- `M.content.places = [{ id:'station', jp:'駅', kana:'えき', en:'station' }]` (~12); `M.content.people = [{ id:'yuki', jp:'ユキ', en:'Yuki', hue:Number }]` (~10).
- `M.content.pseudo = ['ぬれぽ', …]` (placement pseudowords, checked absent from JMdict and wordfreq).
- Audio: `src/audio/pack-XX.js` call `M.audioPack({ '<audio key>': '<base64 mp3>', … })`; `src/content/audio-index.js` sets `M.content.audioIndex = { '<key>': 'pack-XX' }`. MP3 mono, speech bitrate, peak −1 dBFS. Keys: kana `k:h:あ`, words `w:0001`, sentences `s:00001`, plus variants with a suffix `@slow` / `@hi` where rendered.

## 3. Engines (E) — public APIs

- `M.rng.make(seed:String|Number)` → `{ next()→[0,1), int(n), pick(arr), shuffle(arr) (copy), fork(label) }` (deterministic; xmur3 + sfc32 or equivalent).
- `M.util`: `clamp, mean, median, sd, hash(str)→uint32, uid(rng)→String, dayIndex(now, tzOffsetMin)`.
- `M.fsrs` (FSRS-6, formulas in docs/research/R3 §1a): `W` (21 default weights), `init(G, w)→{S,D}`, `R(tDays, S, w)`, `next(state{S,D}, G, tDays, w)→{S,D}` (recall and lapse branches, lapse stability capped at S), `interval(S, r, w)→days`. Grades G: 1 again, 2 hard, 3 good, 4 easy. FSRS updates **only on the first review of an item-facet on a new day**; same-day repetitions are ACT-R's job (FSRS-6's same-day formula is unverified).
- `M.actr` (in-session latency model, R3 §1d, R0): params `{ c:0.25, alpha0:0.3, tau:-0.8, s:0.25, F:1.0, t0:0.6, lookahead:15, pThresh:0.88 }`; `activation(enc[{t,d}], tSec, p)`, `prob(m, p)`, `rtPred(m, p)`, `observe(st, tSec, correct, rtSec, p)` (appends the encounter with its decay, adjusts α by bounded search so predicted RT matches observed RT on correct answers; errors raise α), `projected(st, tSec, p)` = prob at tSec + lookahead.
- `M.facets`: facet ids `'mean'` (JP→meaning), `'form'` (meaning→JP), `'listen'` (audio→meaning), `'read'` (kanji word→reading), `'kana'` (kana↔sound); `key(itemId, facet)`; `siblings(key)`; rules: production (`form`) opens only after `mean` S ≥ 3 days; siblings never in the same block of 5 trials; a pass on `form` gives capped credit to `mean`.
- `M.organic.check(rec, cfg)` → `{ organic:Boolean, why:[…] }`, cfg defaults `{ gapDays:7, contexts:3, hintFree:3, rtFactor:1.5, rtDefault:{tap:2500, recall:4000} }` (O1 Q5).
- `M.match`: `romajiToKana(str, {katakana})` (our own converter — handles っ from doubled consonants, ん from n/n'/nn/m before b-m-p, long vowels as written, small ゃゅょ, ー with '-'), `toHira(str)`, `check(input, target, kind)` → `{ ok, near, diag }` with diag ∈ `'long-vowel'|'sokuon'|'n'|'dakuten'|'particle'|'typo'|null`; meaning checks against `gloss` + synonyms, case/article-insensitive.
- `M.ladder`: per skill `{ fmt, ctx, hist }`; `pick(skill, rng)` → `{ fmt:'choice2'|'choice4'|'choice6'|'tiles'|'type'|'audio', ctxDist:0|1|2|3 }`; `update(skill, correct)`; target band 0.65–0.80 per dimension, one dimension steps at a time.
- `M.intake.target(stats, settings)` → new items for this session (8–12 default, 5–8 beginners; < 70% next-day recall lowers, > 85% raises; capped by projected review minutes).
- `M.elo`: `p(theta, d, k)`, `update(theta, d, correct, n, k)` (Pelánek, R3 §2).
- `M.contexts.pick(itemRec, content, rng, distance)` → a context spec `{ id, sent?, font:'gothic'|'mincho', voice:{rate, hi}, place, who }`, never repeating the last context; the first retrievals use the anchor first, then ≥ 3 distinct contexts in the first 5; ~10% never-seen contexts later.
- `M.session.create(state, content, now, rng, opts)` → object with `next(nowMs)` → trial spec or `null` (end), `record(result)`, `summary()`. Phases in half 1: `warm` (~1 min, likely-success due items), `review` (due facets, ACT-R re-presentations, Scene shift), `new` (First meeting batches of 3–4 with an early check after 4–8), `close` (re-test today's new items). Trial spec: `{ id, phase, ex:'kana'|'meet'|'recall', key, item, facet, fmt, ctx, options?:[…], answer, isNew? }`. Result: `{ id, key, correct, near, diag, rtMs, hint:Boolean, conf?:0..1, ctxId, at:nowMs }`.
- `M.sim`: simulated learners (`tests/sim/`) for retention and backlog checks.

## 4. Save state (S owns code; E writes item records through these shapes)

`localStorage['machi:v1']` = JSON `{ schema:1, writer:'<app version>', rev:Int, created, updated, profile:{ id, nickname:'', stage:0, placement:{…}, settings:{ minutes:15, retention:0.85, split:'grows', mode:'guided', theme:'auto', romaji:'fade', playtest:false } }, items:{ '<key>': { fsrs:{S,D,last,reps,lapses}, actr:{alpha, enc:[[tSec,d],…]}, ctx:['ctxId',…], succ:[[at, gapDays, ctxId, rtMs, hint]…] (last 8), first:at, seen:at, upd:at } }, sessions:[{ id, start, end, activeMs, n, correct, newN }], log:[trial results, last 2,000], game:{}, probes:{} }`.
- Merge (two tabs): items by key, newest `upd` wins; sessions and log by id (union); `rev` max + 1; derived totals recomputed. Old app versions never overwrite a newer `schema`/`writer` (run from memory and say so).
- Export: same JSON minus nothing private (no dates beyond what is stored; no user agent); import validates schema, migrates forward, merges.

## 5. UI host for exercises (S provides, X uses)

`M.ex.register(id, { title, render(trial, host) })`. `host` gives `{ el, content, audio:{ play(key, opts)→Promise }, ui (components), now(), done(result), hint(), rng }`. An exercise renders one trial into `host.el` and calls `host.done(result)` exactly once. Feedback, the "reproduce after an error" step and timing (onset stamped from the animation frame that shows the stimulus) are the host's job via `M.ui.feedback` and `M.ui.onset`. Every answer control ≥ 44 px; the whole trial fits 360×640 and 640×360 without scrolling.

## 6. Build and outputs (lead)

`node tools/build.mjs` → `index.html` (Pages: links `src/` files) and `dist/machi.html` (everything inlined, all audio packs included). `--test` turns playtest mode on by default and stamps "test build". `--check` fails if outputs are stale. CI runs unit tests, `build --check` and the privacy check.
