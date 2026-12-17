# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-17 20:14 UTC

## Phase
v2.0 — **release gate**. Release candidate on `build` (see Last verified), waiting for the owner's yes to merge into `main`. v1.1 stays live on `main` (c9949e3) until then.

## Done in v2.0
- First half (2026-12-16): districts core (track registry, scoped ids, save schema 3, IndexedDB document store, district segments in one minutes budget, identity fixture for Japanese-only saves); Word for word; the Shelf without AI; first playable test build.
- Second half (2026-12-17): the AI helper (claude.ai `sample` and own-key routes, keys in memory, optional passphrase-locked copy, question maker with an independent checking pass, grader, explainer, injection screens, CSP); Word for word and the Shelf second half (English audio, Overheard lines, Cup round, split an idea, long texts, learn by a date, CJK maps for PDFs); town and game across districts (quarters, books, cards, quests, the Cup's Word for word part, share cards, no due counts); measurement (two readouts per district, held-out checks, Line span, Story check, baselines, pooled export v2, district-aware results); the guide (76 pages).
- Phase 3: four reviews of 45f1340, eight fresh players, blind readers in three rounds, AI stand-in rounds 1–3, three fix rounds, re-checks; release fixes from the clean-worktree runs and the full 30-day journey (string waits, the README text's first session, the Shelf's reading and feedback screens on phones, Word for word sideways, 44 px Spot options, difficulty notices in plain words, the shared test player's Stakes steps, a long AI-made case sideways).
- Release candidate: guide HTML and PDF committed once; verification table `docs/dev/VERIFICATION-v2.md`; announcement `docs/announcement-v2.md`; backlog `docs/dev/PLAN-v2.1.md`.

## Last verified
- `docs/dev/VERIFICATION-v2.md`: full run on a clean worktree of 5a7fe90 (both builds, unit, every browser suite), the full 30-day journey on 5a7fe90, and after the last fix (549eca9) ai_shelf, ex_shelf, ex_shelf_v2, districts_flow and journey --quick on a clean worktree of 549eca9; guide checks (claims, PDF metadata and links, OCR for clock times); privacy check over the history; six-word shingles against the brief.
- The private test build carries the final app code (549eca9).

## At the owner's yes (in this order)
1. `node tools/build.mjs` on `build`, then commit `dist/machi.html` once (the single file is never committed before the release).
2. Merge `build` into `main` with a release commit; push both; check the Pages deployment and CI in the Actions and deployments lists.
3. Fast-forward `build` to `main`; update the project status note and the brief; tell the owner the release is live.
- The Cup's seed uses the content version (unchanged); the release label is `rel` 2.0 in the build info and session rows. No release-day constants need moving.

## Open questions
- None blocking. Optional: a public copy of the app on claude.ai (recommended not now).
- The owner's question of 18:33 UTC (online features and a phone app; at 22:01 UTC he said it is about Machi, not Parallax) is answered in chat; the plan sits in PLAN-v2.1 and nothing is built for it until his word.

## Next version (PLAN-v2.1)
- The Russian district (parity table; voice host open), the AI story writer for languages, the Reading Cup, Chrome's built-in model route, a per-player general readout that can show a gain, the Japanese-only review-tail cycle, Spot lure validation, the Shelf's what-comes-next cue.

## Running subagents
- None at the release gate.

## Dead ends
- WebFetch returns a model summary capped near 100k characters (R0); ask it for verbatim quotes when wording matters. It drops script tags, so check a deploy by fetching a file that only the new version has.
- Hugging Face, GitHub release assets, EDRDG, Tatoeba and en.wikipedia.org are refused from the shell; PyPI, npm and git clone work (R4).
- The Pages API is refused through the proxy; the deployments list and its statuses are readable.
- Committing the single file or audio re-renders on `build` bloats the history: the single file is committed once, at release.
- `git commit -- <path>` in the shared tree commits other agents' uncommitted hunks in that file; one active editor per file.
- The push gate moves `build` with update-ref, which left the shared index holding the old index.html; the gate now resets that entry after the move. Do not commit while the gate runs.
- Artifact pages take 32 MiB per file: the test page keeps the vendored libraries and compact audio packs as separate files (`--vendor-files --audio-files`).
- A page CSP without 'unsafe-eval' breaks Playwright string predicates; every wait is a function.
- Suites that pass only in a builder's checkout (axe-core in tmp/axe, the test page in dist/) fail in a clean worktree: build `--test` and install axe-core there first.
