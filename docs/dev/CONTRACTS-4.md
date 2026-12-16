# CONTRACTS — v2.0, first half (interfaces, file ownership, schemas)

Extends CONTRACTS.md, CONTRACTS-2.md and CONTRACTS-3.md; where they differ, this file wins for v2.0. Plan: `PLAN-v2.md` (draft 2, approved 2026-12-16 21:40 UTC). Research: R9 (verbatim), R10 (pasted material), R11 (models), R13 (code map). Requests between owners: append to `REQUESTS.md` (one line: date UTC, from → to, what, why); the lead settles interface changes in one message to every owner.

**First half scope:** M1 districts core, M2 Word for word, M3 the Shelf without AI, and a first playable test build. Second half (later): M4 AI helper, M5 town and game, M6 measurement readouts, guide, reviews, release.

## 0. Ground rules

- One active editor per file. Commit only your own files: `git add <new files>; TZ=UTC git commit -m "<what>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <paths>`; run `git diff <file>` and `git status --porcelain` (look for `??`) first. Never push (the lead pushes). Never commit `dist/*.html` or rendered audio.
- New files go into your own manifest fragment `src/manifest.d/<owner>.json` (owners below). Vendored libraries go in `src/vendor/<name>/` with their licence file; only MIT, BSD, Apache-2.0 or OFL.
- Engines stay pure: no DOM, no `Date.now`, no `Math.random` (take `now` and an rng). Unit tests in `tests/unit/`; browser tests in `tests/e2e/` through `tools/with-browser.sh` (wrap in `timeout`). Tests take counts from the registry, never from literals.
- Nothing about the owner in committed files; repository-relative paths only; times from `date -u`. No streaks, hearts, lives, countdown pressure or leaderboards. Nothing decorative moves while a line is shown or its audio plays.
- Japanese behaviour must not change: a v1.1 save that follows only Japanese deals exactly the same session picks as before (identity fixture, §2).

## 1. Owners

| Owner | Files (first half) |
|---|---|
| **c2** districts core | new `src/engine/track.js`, `src/core/docstore.js`, `src/app/districts.js`; `src/core/store-schema.js`, `src/core/store.js`, `src/core/store-codec.js` (as needed); `src/engine/session.js` and `src/engine/teach.js` (injection only), `src/engine/plan.js` (district segments), `src/engine/meters-log.js` (track from id); `src/app/you.js` (one Districts row), `src/app/router.js` (one route), `src/app/home.js` (first-run doors only: Word for word and the Shelf under Start); `src/manifest.d/c2.json`; `tests/unit/track*.test.js`, `store-v3*.test.js`, `tests/e2e/districts_*.py`, the identity fixture |
| **w2** Word for word | new `src/engine/wfw.js`, `src/engine/wfw-score.js`, `src/engine/wfw-quick.js`, `src/engine/wfw-seg.js`, `src/content/wfw-lex.js` (+ `tools/content/wfw_lex.py`), `src/content/wfw-lines.js` (lines and Pieces), `src/ex/wfw/*`, `src/styles/wfw.css`; `src/manifest.d/w2.json`; `tests/unit/wfw*.test.js`, `tests/e2e/ex_wfw*.py` |
| **s2** the Shelf | new `src/engine/shelf.js`, `src/engine/shelf-forms.js`, `src/content/starter-shelf.js`, `src/app/shelf.js`, `src/ex/shelf/*`, `src/ui/import.js`, `src/vendor/pdfjs/`, `src/vendor/mammoth/`, `src/vendor/readability/`, `src/vendor/dompurify/`, `src/styles/shelf.css`; `src/manifest.d/s2.json`; `tests/unit/shelf*.test.js`, `tests/e2e/ex_shelf*.py`, `tests/sim/shelf.mjs` |
| lead | `docs/dev/*`, `src/manifest.json`, `tests/sim/*`, `tests/e2e/journey.py`, `tools/build.mjs` (size guard, test-build packaging), integration, test builds |

Codes handed out here (never pick your own): tracks `ja` (Japanese, existing), `wfw` (Word for word practice lines in English and Pieces), `mat` (the Shelf). Exercise ids `wfw`, `wfw-quick`, `wfw-spot`, `shelf`, `shelf-first`. Segment ids `wfw`, `shelf`. Facets: `vb` (verbatim, any track); Shelf `cz` (cloze), `rv` (reverse), `nx` (what comes next), `or` (steps in order), `rc` (recall a section), `rg` (recognition), `ak` (player's own question). Tombstone prefix `m:`. Log field `trk` (derived, §2).

## 2. Track registry and ids (c2)

- `M.track.register(def)`, `M.track.get(id)`, `M.track.list()`, `M.track.of(itemId)` (returns the track id: `ja` when no prefix), `M.track.kindOf(itemId)` (strips the track prefix, then the existing kind prefix rule). `def`: `{ id, kind: 'language'|'practice'|'material', title, blurb, lang, content(state) → object, index(content) → { byId }, teach: { nextBatch(state, content, size, sess, exclude) }, facets: { of(id), canOpen(facet, items, id) }, build(env, spec) → trial, check(input, target, kind, opts), segments: [ids] }`.
- Ids: Japanese ids unchanged. New tracks use `<track>/<local id>`: `wfw/<lineId>`, `mat/<docId>.<ideaId>`; a facet keeps the existing `#<facet>` suffix rule. Replace the 27 prefix tests (R13 §1.2) with `M.track.kindOf` where a new track's ids could reach them.
- `session.create(state, content, now, rng, opts)` takes `opts.track` (default `ja`); the batch picker and trial builder come from the track. `plan.create` composes **district segments**: one district per segment, districts in turn within the minutes budget (Japanese first for a v1.1 save); mixing stays inside a district.
- **Identity fixture first:** before any change, record the session picks of the current build for 20 seeded sessions over 3 saved states (fresh, 10 days, 40 days); after the change, a save that follows only Japanese must deal identical picks. Commit the fixture and its test.

## 3. Save schema 3 (c2)

- `SCHEMA = 3`; migration from 2 adds `profile.tracks = { ja: { id: 'ja', added: <created>, active: true, upd } }`; Japanese fields stay flat; nothing else moves. The v1.1 app keeps refusing a newer schema (memory mode, existing behaviour).
- `state.mat = { docs: { <docId>: { id, title, added, upd, sections: n, held: [ideaIds], learnAll: bool, src: 'paste'|'txt'|'pdf'|'docx'|'starter' } } }` — metadata only. Merge: documents by id, newest `upd` wins; tombstones `m:<docId>` (extend `normalise`, which today keeps only `g:` and `p:`).
- Text lives in **IndexedDB** through `M.docstore`: `put(docId, { text, sections:[{id,title,text}], ideas:[{id, section, text, kind, forms:{…}}] })`, `get(docId)`, `del(docId)`, `list()`, `estimate()`; a cap per source (`maxBytes` 2 MB) and an overall warning; where IndexedDB is missing (sandboxed preview, blocked storage) it runs from memory and says documents will not be kept. Item scheduling records stay in `state.items` under `mat/…` ids.
- Backup (`exportable`) gathers `mat` docs from the docstore (async) for the player's own backup; pooled exports and share cards never carry text (counts and hashed ids only). Import restores docs.
- Log rows: the track is derived from the id prefix (`M.track.of`); the log cap applies per track (Japanese keeps 2,000).

## 4. Word for word (w2)

- A passage: `{ id, track, lang: 'en'|'ja', text, chunks: [[start, end]...], audioKey?, piece?: { id, line } }`. Japanese passages come from existing sentence and story-line content (prefer lines from stories the player has read), with kana given for scoring.
- `M.wfw.score(target, answer, { lang })` → `{ ops, exact, near, total, meaning, wording, chunks }`: word alignment (English: case- and punctuation-insensitive tokens; Japanese: character alignment per word, kanji or kana accepted per word, near = a kana slip or a different ending). Meaning units come with each passage.
- Schedule and state per passage item (`<track>/<id>#vb`): cue level (0 full text … 4 none), the hint ladder (first letter of a chunk → first letters of its words → the chunk with gaps → the chunk), second try fills blanks only, difficulty dimensions rotated one at a time toward 70–85 % first-try exact words, a plateau rule (no gain in three sessions → switch dimension, shorten, or add the meaning-first step, with a stated reason), **known cold** = exact, cue-free reproduction ≥ 7 days after the last exposure on two separate days in two contexts; tiles and hints never count.
- Answer modes: chunk tiles with ending/particle distractors (cue level), first-letter mode, say-aloud then tap missed words (self-check), full typing (required for cold checks); keyboard-suggestion fills excluded from measurement (flag the trial).
- Additions with their own tags: Pieces (a few public-domain poems and speeches published before 1929, plus scenes written for Machi; recital at the end), Quick lines (`wfw-quick`: 12–20 short lines in 5 minutes, some recurring unannounced; surprise recall days later; fixed blocks only), Spot the original (`wfw-spot`: original among close paraphrases; a test proves the original is not the centre of its lures), meaning-first vs plain framing randomised per passage (logged arm). Overheard lines wait for the second half.
- Measurement data (computed in the second half): held-out passages met once under a fixed protocol, with an unannounced cue-free reproduction and a spot-the-original check at 7 days (alternate forms); immediate English sentence recall is a span check, logged as working memory.
- Entry: everyone starts with short English lines (first correct answer within two minutes on a phone); Japanese Word for word unlocks once the player knows enough words.

## 5. The Shelf without AI (s2)

- Inputs: paste; .txt and .md; PDF (pdf.js main-thread mode; the worker build hung in the single file); DOCX (mammoth); pasted HTML through Readability and DOMPurify. Text kept as pasted; NFKC only for matching; Japanese and Russian split with `Intl.Segmenter`. Long documents enter as a series of sections.
- **Starter shelf:** 6–10 short original texts (CC BY-SA, written for Machi) with hand-checked questions in every form, including two procedures.
- Ideas: extracted per section (sentences or short groups) with kinds `fact`, `definition` (X is / means Y), `step`, `exact` (marked "learn word for word" → becomes a Word for word passage on track `mat`).
- Forms (AI-free): `cz` cloze at changing positions, `rv` reverse cloze from definitions, `nx` what comes next, `or` steps in order, `rc` free recall of a section (self-check with the source shown), `rg` recognition with lures from the player's other ideas, `ak` the player's own question from stems. No wording repeats in an idea's first five reviews; a never-seen form on about 10 % of later reviews.
- First encounter (`shelf-first`): two tap guesses about ideas that will be trained, one short section, "say it or think it, then tick the ideas you got", the source quoted back.
- Organic criterion (AI-free): answered without hints in 3 or more forms after 7 or more days, one of them never seen before.
- Hold-out: one idea in four per source set aside (`state.mat.docs[id].held`), tested against trained ideas at 7 and 28 days with forms never trained; joins training after its last check; per-source "learn all of this one" switch.
- Honest rewards: "this question is wrong" is free, unpaid and reversible and retires one form, never the idea; self-graded success earns nothing until an overt answer confirms it; probes are scored only by the app.
- The first screen after a paste appears within one second with the network blocked.
- Shelf UI: the empty Shelf offers three ways in (starter text, paste, open a file); a book per source; review runs as the `shelf` segment.

## 6. Hooks between owners

- w2 and s2 register their tracks through `M.track.register` and their segments through `M.plan.register` (existing). Until c2's registry lands, build against the interface in §2 with a local stub inside your tests.
- Game events: emit `M.game && M.game.event && M.game.event({ type, track, id })` for `vb-cold` (passage known cold) and `idea-organic`, guarded; point rules for them come in the second half.
- Text in the UI comes from each owner's own copy table; plain words, sentence case, no jargon (the banned-words scan covers new files).
