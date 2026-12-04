# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-04 11:55 UTC

## Phase
2 — build, **half 2 in progress** (owner said "Continue" 2026-12-04 11:38 UTC). Name Machi; look survey sheet; session split grows with level. Half 1 is done (see DECISIONS and the commit "Half 1 done").

## How half 2 is organised
- Contracts: `docs/dev/CONTRACTS-2.md` (with `CONTRACTS.md`). Owners per file in CONTRACTS-2 §1. Requests: `docs/dev/REQUESTS.md`.
- Wave 1 (running): **C2** content, **V1** recall family, **V3** spine + progression, then game layer.
- Wave 2 (as slots free; at most three builders at once): **V4** measurement + full placement + Wayfinding (after V1), **V2** organic family (after V3's spine and C2's first stories).
- Then: independent Japanese review of every sentence and story; integration (lead); reviews on a frozen commit; fresh-player agents; fix rounds; guide PDF; Discord post; release checklist page → owner's yes → merge to main.

## In progress (intent)
- Lead: stub `src/engine/plan.js` (registries only) and manifest fragments (`src/manifest.d/<owner>.json`) in place so builders can register segments at load time; V3 adds `M.plan.create`.
- Builders write progress notes to `tmp/notes/<name>.md` (git-ignored); the lead polls REQUESTS.md and the notes.

## Next (lead)
1. Poll builders; settle interface changes in one message to every owner; keep the manifest and build working.
2. When V1 finishes: start V4. When V3's spine is in and C2 has band-1 stories: start V2.
3. When C2 finishes: start the Japanese reviewer (all new sentences and stories), then C2 fixes.

## Running subagents (notes files)
- C2 content — `tmp/notes/c2.md`
- V1 recall family — `tmp/notes/v1.md`
- V3 spine and game — `tmp/notes/v3.md`

## Last verified (2026-12-04 11:55 UTC)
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
