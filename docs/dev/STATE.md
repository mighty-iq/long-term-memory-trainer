# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-16 21:43 UTC

## Phase
v2.0 — phase 2 (build), first half. The owner's go came 2026-12-16 21:40 UTC: build about half of v2.0, then stop until the owner says resume (usage). First half = M1 districts core, M2 Word for word, M3 the Shelf without AI, and a first playable test build. Plan `docs/dev/PLAN-v2.md` (approved), contracts `docs/dev/CONTRACTS-4.md`. v1.1 stays live on `main` (c9949e3).

## Decisions
- Taken: AI helper as a player's opt-in, AI-only features allowed where AI really helps, no size limit for the offline file (owner, 18:38 UTC); v2.0 before Russian; the name stays Machi (recommendation). Open for v2.1: the Russian voice host.

## In progress
- Builders (briefs `tmp/briefs/v2/build-common.md` + `<owner>.md`; progress notes `tmp/notes/<owner>-progress.md`): c2 districts core (identity fixture first, registry, save schema 3, docstore, Districts card), w2 Word for word, s2 the Shelf without AI. Requests between them in `docs/dev/REQUESTS.md`.

## Next (lead)
1. Watch REQUESTS.md; settle interface questions at once; integrate as pieces land.
2. First playable test build (new private artifact with playtest mode; page plus audio pack files if over 32 MiB) the moment Word for word and the Shelf run; send it to the owner with one line on what to try.
3. At the end of the first half: full unit and browser suites, push, STATE and the project notes updated, a short message to the owner, then stop.

## Last verified
- v1.1 release checks (2026-12-11): see VERIFICATION-v1.1.md; `main` = c9949e3, Pages deployed, CI green.

## Running subagents (notes files)
- c2, w2, s2 (started 21:44 UTC); notes in tmp/notes/<owner>-progress.md.

## Dead ends
- WebFetch returns a model summary capped near 100k characters (R0); ask it for verbatim quotes when wording matters. It drops script tags, so check a deploy by fetching a file that only the new version has.
- Hugging Face, GitHub release assets, EDRDG, Tatoeba are refused from the shell; PyPI, npm and git clone work (R4).
- The Pages API is refused through the proxy; the deployments list and its statuses are readable.
- Committing the single file or audio re-renders on `build` bloats the history: the single file is committed once, at release.
- `git commit -- <path>` in the shared tree commits other agents' uncommitted hunks in that file; one active editor per file.
- The push gate moves `build` with update-ref, which left the shared index holding the old index.html; the gate now resets that entry after the move.
