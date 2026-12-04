# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-04 00:05 UTC

## Phase
2 — build, **half 1 of 2** (owner's go 23:07 UTC: accept all recommendations; build about half, then stop until the owner says finish). Name: **Machi**. Look: survey sheet. Session split: grows with level.

## Done
- Phase 1 (research, plan v2 organic). PLAN.md approved; §22 defines half 1 vs half 2.
- M0: scaffolding, CONTRACTS.md, build script (index.html + dist/machi.html), unit runner, browser-slot helper, CI workflow, README (Discord link on line 1), MIT licence.
- Wave 1 done: E engines (75 unit tests; sim 0.853 retention at target 0.85), C content (233 kana, 250 words, 211 kanji, 500 sentences, 1,123 clips at 32 kbps; single file 6.46 MiB), S shell (store, clock, save, UI, Home, runner, Settings, Sources, Chimera, playtest; 838 browser checks). Lead fixes: session phase from active time; small kana taught through words; --test writes only dist/machi-test.html.

## In progress (wave 2; brief tmp/briefs/X.md, git-ignored)
- X (exercises, opus) → src/ex/{kana,meet,recall,placement}/**, tests/e2e/ex_*.py; then rebuild normal and --test outputs.

## Next three steps
1. When X reports: run all unit, sim and browser suites on the merged build; look at phone and desktop screenshots.
2. Integrate, build with --test, run browser suites, publish the first playable test build (private artifact with playtest db) and send it to the owner.
3. Wind down half 1: state, decisions, status note, push; stop and wait for the owner's "finish".

## Open questions
- None blocking. Owner will send PDFs of the flagged papers (board list) tomorrow.

## Last verified
- 3ed8765: unit 119/0; build --check ok; S's browser suites 838/0 and C's content checks before the lead fixes.

## Dead ends
- WebFetch returns a model summary capped near 100k characters (R0).
- Hugging Face, GitHub release assets, EDRDG, Tatoeba are refused here; PyPI, npm, git clone work (R4).
- Timestamps in committed files must come from `date -u` (privacy check rejects a later "UTC" time).
