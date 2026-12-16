# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-16 10:27 UTC

## Phase
v2 — phase 1 (research and plan). The owner asked on 2026-12-16 10:22 for an expansion (paraphrased; words in BRIEF.md): more languages (Russian first) as one branch, a second branch where players paste any material and the app helps them learn it, an LLM (possibly through an API key) to make that good, and verbatim "Neumann" memory training (reproduce word for word after hearing or reading), with our own improvements welcome. v1.1 stays live on `main` (c9949e3). After the plan: stop for the owner's go (plan message + decision board).

## In progress
- Research agents (briefs `tmp/briefs/v2/common.md` + `R<n>.md`, git-ignored): R9 verbatim memory → `docs/research/R9-verbatim-memory.md`; R10 learning pasted material → `R10-learn-from-pasted-content.md`; R11 LLM integration (+ speech synthesis for pasted text) → `R11-llm-integration.md`; R12 Russian → `R12-russian.md`; R13 multi-track code map → `R13-multitrack-code-map.md`.
- Lead check: the claude.ai artifact runtime offers `sample` (ask Claude without a key, on the viewer's plan), `tts` and `dictation`, only inside claude.ai (`R0-lead-checks.md`).

## Next (lead)
1. Read the five notes; write `docs/dev/PLAN-v2.md` (concept, tracks, exercises with transfer tags, LLM routes and privacy, Russian content and voices, verbatim training, measurement, milestones with acceptance checks, scope split).
2. Decision board v2 (private page): exercise cards, decisions with recommendations (name, LLM route/default, scope split, look), playable sketches of the least certain mechanics, ranking, papers not opened, device probe.
3. Plan message (five parts), then stop for the go.

## Open questions for the owner (to the plan message)
- The data rule (everything stays on the device) vs LLM features that send pasted material to a provider: recommendation pending research.
- The name: Machi (町) is Japanese; a multi-language, any-subject tool may want a name decision.

## Last verified
- v1.1 release checks (2026-12-11): see VERIFICATION-v1.1.md; `main` = c9949e3, Pages deployed, CI green.

## Running subagents (notes files)
- R9, R10, R11, R12, R13 as above (started about 10:25 UTC).

## Dead ends
- WebFetch returns a model summary capped near 100k characters (R0); ask it for verbatim quotes when wording matters. It drops script tags, so check a deploy by fetching a file that only the new version has.
- Hugging Face, GitHub release assets, EDRDG, Tatoeba are refused from the shell; PyPI, npm and git clone work (R4).
- The Pages API is refused through the proxy; the deployments list and its statuses are readable.
- Committing the single file or audio re-renders on `build` bloats the history: the single file is committed once, at release.
- `git commit -- <path>` in the shared tree commits other agents' uncommitted hunks in that file; one active editor per file.
- The push gate moves `build` with update-ref, which left the shared index holding the old index.html; the gate now resets that entry after the move.
