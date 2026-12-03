# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-03 23:02 UTC

## Phase
1 — research and plan, revision round DONE: the owner asked (22:22 UTC) to drop scaffold/offloading techniques and aim at organic memory. O1/O2 researched; PLAN.md v2 written; board v2 republished; revised-plan message sent. **Plan gate: waiting for the owner's go.** Do not start phase 2 before the go.

## Done
- Rules and playbook read; BRIEF.md and RULES.md (git-ignored) kept up to date.
- Repository mighty-iq/long-term-memory-trainer attached; `main` (one-line README) and `build` pushed; pre-push privacy check active (`git config core.hooksPath tools/githooks`; `.privacy.local` git-ignored).
- Research notes R1–R5, O1–O2 (agents) + R0 (lead's checks of five flagged papers with open copies) + ACCESS.md in docs/research/.
- docs/dev/PLAN.md (draft for the owner's go), PLAN-v1.1.md (backlog), DECISIONS.md.
- Decision board published privately (link in BRIEF.md, not here); its answers land in the page's database document `answers/owner`; source and build script live outside the repository in the container's checkin/board folder.

## In progress
- Nothing running. Waiting for the owner.

## Next three steps (after the go)
1. Read the board answers (db_get answers/owner) or the pasted block; save them to BRIEF.md word for word; apply name/look/balance/keep-drop to PLAN.md; mark PLAN approved.
2. M0: scaffolding, `docs/dev/CONTRACTS.md` (interfaces, file ownership), build script, unit runner, Playwright harness with browser slots, CI workflow.
3. Wave 1 builders in parallel: engines (M1), content pipeline (M2; reuse spike scripts in tmp/r4/scripts, recreate the Python venv), shell/storage (M3).

## Open questions (on the board)
- Name (recommended Machi), look (recommended survey sheet), session split (recommended: stories and memory modules grow with level), exercise keep/drop, voice check answers.

## Last verified
- Board v2: Playwright on Chromium at 390×844 (light, dark), 360×640, 1366×768 — no console errors, no horizontal overflow, all three sketches play through, voice samples play, Accept all and Copy work (database absent from file:// → fallback message shown).
- Privacy check `--history build main`: clean (commit after this file).

## Dead ends
- WebFetch returns a model summary capped near 100k characters: long PDFs are only partly read; use targeted prompts or open copies (R0).
- Hugging Face, GitHub release assets, EDRDG, Tatoeba downloads are refused here; PyPI, npm and git clone work (R4).
- Timestamps in committed files must come from `date -u`: a guessed time later than the commit fails the privacy check.
