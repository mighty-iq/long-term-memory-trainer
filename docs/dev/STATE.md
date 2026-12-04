# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-04 19:21 UTC

## Phase
2 — build, **half 2 in progress** (owner said "Continue" 2026-12-04 11:38 UTC). Name Machi; look survey sheet; session split grows with level. Half 1 is done (see DECISIONS and the commit "Half 1 done").

## How half 2 is organised
- Contracts: `docs/dev/CONTRACTS-2.md` (with `CONTRACTS.md`). Owners per file in CONTRACTS-2 §1. Requests: `docs/dev/REQUESTS.md`.
- Built: **C2** content (1,500 words, 1,899 sentences, 62 stories, forms, 46 grammar points, 69 Ear pairs, 144 probe words; Japanese review applied), **V1** recall family, **V3** spine, progression and game layer, **V2** organic family, **V4** probes, meters, pooling, full placement, Wayfinding.
- Running: **IT** journey tests and cross-module fixes (plus placement start, Flow particle alternatives, Settings extras hook); **V4** resumed to make the near meter readable within ~3 weeks (fixed-protocol micro-block); **guide** writing the PDF guide.
- Then: freeze a commit → reviews (code, items, science and claims, play-through and accessibility) and fresh-player agents (driver `tests/e2e/fp_driver.py`; briefs in tmp/briefs/review-*.md and fresh-player.md) → fix rounds by resuming the original builders → test build to the owner → release checklist page → owner's yes → merge to main.

## In progress (intent)
- Lead: stub `src/engine/plan.js` (registries only) and manifest fragments (`src/manifest.d/<owner>.json`) in place so builders can register segments at load time; V3 adds `M.plan.create`.
- Builders write progress notes to `tmp/notes/<name>.md` (git-ignored); the lead polls REQUESTS.md and the notes.

## Next (lead)
1. Poll IT, V4 and guide; push when the unit suite is green on committed files (the lead's push helper, kept outside the repository).
2. When IT and V4 finish: freeze a commit, start the reviewers (three at a time), then fresh-player agents per exercise group.
3. Send the owner a new test build (playtest mode) once the reviews' fixes are in; then the release checklist page.

## Running subagents (notes files)
- IT integration (sonnet) — `tmp/notes/it.md`; V4 (opus, resumed) — `tmp/notes/v4.md`; guide (sonnet) — `tmp/notes/guide.md`. Agent IDs for resuming are in `tmp/notes/lead.md`.

## Last verified (2026-12-04 15:00 UTC, commit 786f845 pushed)
- Unit 338/0 on committed files (clean worktree); privacy check clean; sims: retention 0.867–0.882 in every mode (target 0.85), exam 0.987 (0.95); single file 29.4 MiB.

## Open questions / owner inputs
- PDFs of the flagged papers (board list) — not received yet; affected parameters stay in the engines' params objects.
- Voice speed 0.9 (7.8 morae/s) may feel fast — release checklist item.
- No playtest reports in the test build's database yet (checked 2026-12-04 11:40 UTC).

## Dead ends
- WebFetch returns a model summary capped near 100k characters (R0).
- Hugging Face, GitHub release assets, EDRDG, Tatoeba are refused here; PyPI, npm, git clone work (R4).
- Timestamps in committed files must come from `date -u`; container home paths in committed files fail the privacy check.
- The container restarted at 2026-12-04 ~01:00 and ~11:38 UTC; agents resume via SendMessage or a new agent with the old notes.
