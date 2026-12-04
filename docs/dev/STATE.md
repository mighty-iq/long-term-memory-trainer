# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-04 14:05 UTC

## Phase
2 — build, **half 2 in progress** (owner said "Continue" 2026-12-04 11:38 UTC). Name Machi; look survey sheet; session split grows with level. Half 1 is done (see DECISIONS and the commit "Half 1 done").

## How half 2 is organised
- Contracts: `docs/dev/CONTRACTS-2.md` (with `CONTRACTS.md`). Owners per file in CONTRACTS-2 §1. Requests: `docs/dev/REQUESTS.md`.
- Wave 1: **C2** content (running; words to 1,000+ with stories per band), **V1** recall family (done 12:58 UTC), **V3** spine, progression and game layer (done ~13:35 UTC: plan, modes, saves format 2, experiments, sleep bridge, welcome-back, plateau, town, readouts, Weekly Cup).
- Wave 2: **V2** organic family (done ~14:15 UTC: Stories, Sparks with first-ask bursts, Cues + pop log, Drift, Moments); **V4** measurement + full placement + Wayfinding (running since ~13:35 UTC); **IT** integration journey tests and cross-module fixes (running since ~14:20 UTC).
- Then: independent Japanese review of every sentence and story; integration (lead); reviews on a frozen commit; fresh-player agents; fix rounds; guide PDF; Discord post; release checklist page → owner's yes → merge to main.

## In progress (intent)
- Lead: stub `src/engine/plan.js` (registries only) and manifest fragments (`src/manifest.d/<owner>.json`) in place so builders can register segments at load time; V3 adds `M.plan.create`.
- Builders write progress notes to `tmp/notes/<name>.md` (git-ignored); the lead polls REQUESTS.md and the notes.

## Next (lead)
1. Poll builders; settle interface changes in one message to every owner; keep the manifest and build working.
2. When C2 finishes: start the Japanese reviewer (brief tmp/briefs/jp-review.md, sonnet), then C2 fixes what it flags.
3. When V2 and V4 finish: integration (plan end-to-end browser runs over simulated days, phones, two tabs, size), then reviews on a frozen commit and fresh-player agents.

## Running subagents (notes files)
- C2 content (opus) — `tmp/notes/c2.md`; agent IDs for resuming are in `tmp/notes/lead.md`
- IT integration (sonnet) — `tmp/notes/it.md` (started ~14:20 UTC)
- V4 measurement, placement, Wayfinding (opus) — `tmp/notes/v4.md` (started ~13:35 UTC)

## Last verified (2026-12-04 11:49 UTC)
- Unit 119/0; build and `--check` OK with manifest fragments and lazy-audio support (no lazy packs yet). Half-1 browser suites as in the half-1 commit.

## Open questions / owner inputs
- PDFs of the flagged papers (board list) — not received yet; affected parameters stay in the engines' params objects.
- Voice speed 0.9 (7.8 morae/s) may feel fast — release checklist item.
- No playtest reports in the test build's database yet (checked 2026-12-04 11:40 UTC).

## Dead ends
- WebFetch returns a model summary capped near 100k characters (R0).
- Hugging Face, GitHub release assets, EDRDG, Tatoeba are refused here; PyPI, npm, git clone work (R4).
- Timestamps in committed files must come from `date -u`; container home paths in committed files fail the privacy check.
- The container restarted at 2026-12-04 ~01:00 and ~11:38 UTC; agents resume via SendMessage or a new agent with the old notes.
