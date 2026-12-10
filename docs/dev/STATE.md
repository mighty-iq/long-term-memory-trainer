# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-10 18:33 UTC

## Phase
v1.1 — phase 2 (build). The owner's go came 2026-12-10 15:17 UTC (goals before feedback; recommendations taken; no board answers). v1.0 stays released on `main` (3bfc039, GitHub Pages). Look and voice remain open until they become expensive to change; then Lantern Town and the mixed cast, and the owner is told.

## v1.1 scope (from the owner's request of 2026-12-10, paraphrased; words in BRIEF.md)
- Community feedback after the release: the voice audio sounds bad; the kana reading check needs an "I don't know" button; the overall app is liked.
- Owner: visuals and UX more game-like and rewarding; apply the established UX rules so the app is easy to understand and navigate; propose what else belongs in the update.
- Backlog (now `docs/dev/PLAN-v1.2.md`; v1.1 takes some items) (measurement boost opt-in, story re-encounters, sound cues, English micro-stories with Japanese words, keep-this-word, sentence-level Ear pairs, more voices).

## In progress
- Research done: R6 UX structure, R7 game feel and IDK, R8 voices (samples in `tmp/tts-samples/`, spike in `tmp/tts-spike/`, not committed).
- Plan approved: `docs/dev/PLAN-v1.1.md` (with the goals-first rule §0). Contracts: `docs/dev/CONTRACTS-3.md`. Decision board v1.1 published (private; link in BRIEF.md); no answers yet.
- Builders (briefs in `tmp/briefs/build-common.md` + `<owner>.md`; progress notes `tmp/notes/<owner>-progress.md`): s11 (done), g11 (done), a11 voices (full render running, resumable; restarted after the 17:43 UTC server restart), c11 story echoes and keep-this-word (finishing).
- First playable test build sent to the owner 16:38 UTC (private link in BRIEF.md); no playtest reports yet.

## Done in v1.1 so far (commits on build)
- IDK everywhere planned (9e7b4eb), runner step/minutes and guarded game hooks (b1a9214), save schema v1.1 (d8b79d8), game engine (87ff5b2), block-wrap experiment (1b5fcb4), tabs and screens (1023652), Lantern Town look (a244bc0; taken as recommended, owner told). Sprint dropped after simulation (7ccaf2d).
- s11 done (IDK, runner, tabs, screens, copy and ban-list scan, ex copy/contrast; all suites green, journey --quick passed); g11 done (engine, schema, juice, components, experiment, Lantern Town); c11: echo stories (fe13845: 53 % of bands 1–3 words meet 3+ stories within 250 words, v1 9/1/0.4 %) and keep-this-word (151c003, 9ebc6c8).
- Pushed 9ebc6c8; the push gate now retries the index.html commit when a builder commits during the gate (CI failed twice on a stale index.html for that reason).

## Next (lead)
1. When c11 reports: Japanese review of the new lines (brief `tmp/briefs/jp11-review.md`), copy c11's decisions; freeze a commit for reviews.
2. Reviews in two batches of three (briefs `review11-common.md`, `review11-specs.md`, `fresh-player.md`): rv11-code, rv11-science, jp11 first; rv11-play and two fresh players after the render (CPU).
3. Fix rounds by the original builders (resume by agent id with the report path), then the guide update, release candidate, release checklist page, announcement, build log and playbook.

## Running subagents (notes files)
- a11 voices (render resumed after the 17:43 UTC restart; `tmp/a11/render.log`, `tmp/notes/a11-progress.md`).
- c11 (resumed): echo scheduling (efb601f) and keep-word in teach.js (d1bf51e) done; player-level re-encounter sims, then fixes from the Japanese review (`tmp/notes/jp11-review.md`, 81 rows) and blind readers round 1 (`tmp/notes/blind11-round1.md`, 127/295 right, chance 25 %).
- guide11 (guide PDF update) → `tmp/notes/guide11-progress.md`.
- Reviewers on frozen worktrees of efb601f: rv11-code and rv11-science (worktrees outside the repository) → `tmp/notes/review-rv11-*.md`.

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
