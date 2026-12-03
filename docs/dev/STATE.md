# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-03 23:15 UTC

## Phase
2 — build, **half 1 of 2** (owner's go 23:07 UTC: accept all recommendations; build about half, then stop until the owner says finish). Name: **Machi**. Look: survey sheet. Session split: grows with level.

## Done
- Phase 1 (research, plan v2 organic). PLAN.md approved; §22 defines half 1 vs half 2.
- M0: scaffolding, CONTRACTS.md, build script (index.html + dist/machi.html), unit runner, browser-slot helper, CI workflow, README (Discord link on line 1), MIT licence.

## In progress (wave 1, parallel; briefs in tmp/briefs/, git-ignored)
- E (engines, sonnet) → src/core/{util,rng}.js, src/engine/*.js, tests/unit/engine-*.test.js, tests/sim/run.mjs.
- C (content, opus) → tools/content/**, src/content/*.js, src/audio/pack-*.js, DATA-LICENSES.md, docs/dev/CONTENT.md, tests/unit/content-*.test.js (kana, first 250 words, kanji, 2 sentences per word, audio).
- S (shell, opus) → src/core/{store,clock,save,audio-pack}.js, src/ui/**, src/app/**, src/styles/**, tests (store unit, shell e2e).

## Next three steps
1. When E and S report: wave 2 = exercises (kana path, First meeting, Recall with Scene shift, placement-lite) in src/ex/** (resume S or a new builder X).
2. Integrate, build with --test, run browser suites, publish the first playable test build (private artifact with playtest db) and send it to the owner.
3. Wind down half 1: state, decisions, status note, push; stop and wait for the owner's "finish".

## Open questions
- None blocking. Owner will send PDFs of the flagged papers (board list) tomorrow.

## Last verified
- M0: `node tools/build.mjs`, `--check`, unit runner (0 files) — commit 0fda762.

## Dead ends
- WebFetch returns a model summary capped near 100k characters (R0).
- Hugging Face, GitHub release assets, EDRDG, Tatoeba are refused here; PyPI, npm, git clone work (R4).
- Timestamps in committed files must come from `date -u` (privacy check rejects a later "UTC" time).
