# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-10 16:16 UTC

## Phase
v1.1 — phase 2 (build). The owner's go came 2026-12-10 15:17 UTC (goals before feedback; recommendations taken; no board answers). v1.0 stays released on `main` (3bfc039, GitHub Pages). Look and voice remain open until they become expensive to change; then Lantern Town and the mixed cast, and the owner is told.

## v1.1 scope (from the owner's request of 2026-12-10, paraphrased; words in BRIEF.md)
- Community feedback after the release: the voice audio sounds bad; the kana reading check needs an "I don't know" button; the overall app is liked.
- Owner: visuals and UX more game-like and rewarding; apply the established UX rules so the app is easy to understand and navigate; propose what else belongs in the update.
- Backlog (now `docs/dev/PLAN-v1.2.md`; v1.1 takes some items) (measurement boost opt-in, story re-encounters, sound cues, English micro-stories with Japanese words, keep-this-word, sentence-level Ear pairs, more voices).

## In progress
- Research done: R6 UX structure, R7 game feel and IDK, R8 voices (samples in `tmp/tts-samples/`, spike in `tmp/tts-spike/`, not committed).
- Plan approved: `docs/dev/PLAN-v1.1.md` (with the goals-first rule §0). Contracts: `docs/dev/CONTRACTS-3.md`. Decision board v1.1 published (private; link in BRIEF.md); no answers yet.
- Builders (briefs in `tmp/briefs/build-common.md` + `s11.md`, `g11.md`, `a11.md`; progress notes `tmp/notes/<owner>-progress.md`): s11 shell, navigation and IDK; g11 game layer and look; a11 voices and audio.

## Done in v1.1 so far (commits on build)
- IDK everywhere planned (9e7b4eb), runner step/minutes and guarded game hooks (b1a9214), save schema v1.1 (d8b79d8), game engine (87ff5b2), block-wrap experiment (1b5fcb4), tabs and screens (1023652), Lantern Town look (a244bc0; taken as recommended, owner told). Sprint dropped after simulation (7ccaf2d).
- CI on 1b5fcb4 failed only on a stale index.html (the push gate lost a ref race with a builder's commit); the next push commits it.

## Next (lead)
1. Poll the board db (`answers/owner`) and REQUESTS.md; settle interface requests; copy builders' decision lines to DECISIONS.md; push at milestones.
2. Sprint: simulate before building (target in PLAN-v1.1 §1F) while builders work (Node sims, no browser).
3. First playable test build with playtest mode to the owner as soon as IDK + tabs + juice run together; then content (story echoes, keep-this-word) and reviews.

## Running subagents (notes files)
- s11, g11, a11 (started 2026-12-10 15:22 UTC) → `tmp/notes/s11-progress.md`, `g11-progress.md`, `a11-progress.md`.

## Last verified (2026-12-04 20:18 UTC, commit 0ea1385; release checks on 3bfc039's tree)
- Unit 386/0; every browser suite green; sims retention 0.867–0.880 at 0.85; a11y 0 violations; privacy clean; build --check OK.

## Open questions / owner inputs
- No answers on the v1 checklist page and no playtest reports (checked 2026-12-10).
- PDFs of the flagged papers — never received; parameters stay in the engines' params objects.

## Dead ends
- WebFetch returns a model summary capped near 100k characters (R0).
- Hugging Face, GitHub release assets, EDRDG, Tatoeba are refused here; PyPI, npm, git clone work (R4).
- The Pages API is refused through the proxy; the deployments list is readable.
- Committing the single file or audio re-renders on `build` bloats the history: the single file is untracked until release.
- `git commit -- <path>` in the shared tree commits other agents' uncommitted hunks in that file; one active editor per file.
