# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-10 23:08 UTC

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
- s11 done (IDK, runner, tabs, screens, copy and ban-list scan, ex copy/contrast; all suites green, journey --quick passed); g11 done (engine, schema, juice, components, experiment, Lantern Town); c11: echo stories (about 51 % of bands 1–3 words meet 3+ stories within 250 words of intake in the built content, v1 9/1/0.4 %; players: about a third within 250 words, under 2 % within 10 days) and keep-this-word (151c003, 9ebc6c8).
- Pushed 9ebc6c8; the push gate now retries the index.html commit when a builder commits during the gate (CI failed twice on a stale index.html for that reason).

## Review status
- Round 1 (rv11-code, rv11-science on efb601f) → fix round 1 (s11, g11). Re-check on f17ba2d: C1–C7 fixed (index.html is committed by the push gate); S-rows 20/21 fixed; new risks fixed in fix round 2 (kanji readings for neural voices — a11 re-rendering; single-file echo keys; kept-word rules and meter; experiment's skipped-block bias; calm beat; mid-meter count; 44 px links; Wayfinding labels). rv11-play: 0 bugs, 2 risks (fixed), 4 nits (fixed). Japanese review: 81 rows fixed; blind readers: 72 echo questions retired.
- Fresh players (fp11-new phone, fp11-return desktop): both played correctly within two minutes; fix round 3 (`tmp/notes/fix-round3.md`) running for their clearest confusions.
- Sims on f17ba2d: run.mjs normal .869 / breaks .850; modes stories .871, exam .987, free .879 (targets .85/.95).

## Next (lead)
1. After a11 and fix round 3: final guide pass (resume guide11: check_claims flags 3.1, 4.8 Ear 70/8, 6.4 experiment rule; N1/N2 wording; offline echo text-only), full unit + browser suites + journey + sims on one commit, privacy, push.
2. Release candidate: republish the test build (same private link), publish the release checklist page (source outside the repository), announcement `docs/announcement-v1.1.md` (1,935 characters), send the five-minute checklist to the owner; wait for the yes.
3. On yes: merge build → main with dist/machi.html committed once, check Pages and CI; build log and playbook lessons in the project.

## Running subagents (notes files)
- a11: N1 re-render (neural lines get kana for multi-reading words; `tmp/a11/render6.log`), then D2.
- s11, g11: fix round 3.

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
