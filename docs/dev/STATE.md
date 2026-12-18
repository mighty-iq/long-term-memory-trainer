# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-18 07:56 UTC

## Phase
**v2.0.1 released** 2026-12-18 07:54 UTC on the owner's go (07:53 UTC): `build` merged into `main` (d9d23a1, "Release Machi v2.0.1"), `build` fast-forwarded, both pushed; GitHub Pages deployed d9d23a1 at 07:55 UTC. Machi installs as an app from its web address (plan `docs/dev/PLAN-v2.0.1.md`); the single offline file stays v2.0. v2.0 was released 2026-12-17 22:24 UTC (2f9d733). Idle until the owner's next word (PLAN-v2.1: the opt-in online layer, Russian).

## Done in v2.0
- First half (2026-12-16): districts core (track registry, scoped ids, save schema 3, IndexedDB document store, district segments in one minutes budget, identity fixture for Japanese-only saves); Word for word; the Shelf without AI; first playable test build.
- Second half (2026-12-17): the AI helper (claude.ai `sample` and own-key routes, keys in memory, optional passphrase-locked copy, question maker with an independent checking pass, grader, explainer, injection screens, CSP); Word for word and the Shelf second half (English audio, Overheard lines, Cup round, split an idea, long texts, learn by a date, CJK maps for PDFs); town and game across districts (quarters, books, cards, quests, the Cup's Word for word part, share cards, no due counts); measurement (two readouts per district, held-out checks, Line span, Story check, baselines, pooled export v2, district-aware results); the guide (76 pages).
- Phase 3: four reviews of 45f1340, eight fresh players, blind readers in three rounds, AI stand-in rounds 1–3, three fix rounds, re-checks; release fixes from the clean-worktree runs and the full 30-day journey (string waits, the README text's first session, the Shelf's reading and feedback screens on phones, Word for word sideways, 44 px Spot options, difficulty notices in plain words, the shared test player's Stakes steps, a long AI-made case sideways).
- Release candidate: guide HTML and PDF committed once; verification table `docs/dev/VERIFICATION-v2.md`; announcement `docs/announcement-v2.md`; backlog `docs/dev/PLAN-v2.1.md`.

## Last verified
- v2.0.1 on clean worktrees of 961873d: pwa 28/0 (manifest and icons, the shell cached, boot and a session offline, saving everything, an update waiting outside sessions and switching without new downloads, the install offer once, nothing registered in the single file, on file:// or without ?sw=1), shell_sandbox, a11y_axe, journey --quick, shell_cup, ex_targets 20/0, districts_flow 47/0, shell_twotab 15/0, ex_play 1007/0 and shell_boot 194/0; before the commit unit 704/0, shell_boot 194/0, shell_strings 152 files/0.
- `docs/dev/VERIFICATION-v2.md`: full run on a clean worktree of 5a7fe90 (both builds, unit, every browser suite), the full 30-day journey on 5a7fe90, and after the last fix (549eca9) ai_shelf, ex_shelf, ex_shelf_v2, districts_flow and journey --quick on a clean worktree of 549eca9; guide checks (claims, PDF metadata and links, OCR for clock times); privacy check over the history; six-word shingles against the brief.
- The private test build carries the final app code (549eca9).

## Release record
- Single file `dist/machi.html` (39.4 MB) committed once in dbaca76, booted from disk at 390x844 and 1366x768 with no page errors; privacy check clean over the history and over the 236 pushed commits.
- No answers on the release checklist page and no playtest reports; the owner's chat message is the release decision.

## Open questions
- Optional: a public copy of the app on claude.ai (recommended not now).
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
