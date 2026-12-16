# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-16 11:10 UTC

## Phase
v2 — phase 1 (research and plan). The owner asked on 2026-12-16 10:22 for an expansion (paraphrased; words in BRIEF.md): more languages (Russian first) as one branch, a second branch where players paste any material and the app helps them learn it, an LLM (possibly through an API key) to make that good, and verbatim "Neumann" memory training (reproduce word for word after hearing or reading), with our own improvements welcome. v1.1 stays live on `main` (c9949e3). After the plan: stop for the owner's go (plan message + decision board).

## In progress
- Plan gate: `docs/dev/PLAN-v2.md` (draft) and the private decision board v2 (link in BRIEF.md; answers in its db doc `answers/owner`) are with the owner. Waiting for the go; nothing is built yet.
- Research done and committed: R9 verbatim memory, R10 learning pasted material, R11 LLM integration (+ speech synthesis), R12 Russian, R13 multi-track code map; lead check of the claude.ai runtime in R0.

## Decisions for the owner (in the plan message and on the board)
1. May the AI helper send text to an AI service (opt-in exception to the data rule)? Recommended: yes, off by default, adults only, no cloud speech recognition.
2. Release split. Recommended: v2.0 Shelf + Word for word + AI helper, then v2.1 Russian.
3. Name. Recommended: keep Machi (districts).
4. Russian voice: allow the Silero download host for exact stress? Recommended: yes, to test it.

## Next (after the go)
1. Read the board answers into BRIEF.md word for word; settle PLAN-v2 into the approved plan with milestones; contracts for builders.
2. M1 track registry, scoped ids, save schema 3 with migration tests.
3. M2 Word for word in the Japanese district; first playable build to the owner with playtest mode.

## Last verified
- v1.1 release checks (2026-12-11): see VERIFICATION-v1.1.md; `main` = c9949e3, Pages deployed, CI green.

## Running subagents (notes files)
- None.

## Dead ends
- WebFetch returns a model summary capped near 100k characters (R0); ask it for verbatim quotes when wording matters. It drops script tags, so check a deploy by fetching a file that only the new version has.
- Hugging Face, GitHub release assets, EDRDG, Tatoeba are refused from the shell; PyPI, npm and git clone work (R4).
- The Pages API is refused through the proxy; the deployments list and its statuses are readable.
- Committing the single file or audio re-renders on `build` bloats the history: the single file is committed once, at release.
- `git commit -- <path>` in the shared tree commits other agents' uncommitted hunks in that file; one active editor per file.
- The push gate moves `build` with update-ref, which left the shared index holding the old index.html; the gate now resets that entry after the move.
