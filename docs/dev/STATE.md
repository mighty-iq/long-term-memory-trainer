# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-10 14:42 UTC

## Phase
v1.1 — phase 1 (research and plan). v1.0 is released: `main` = `build` = 3bfc039, CI green on both, GitHub Pages deployed from `main` (deployment 2026-12-08 09:46 UTC). After the plan: decision board + plan message, then stop for the owner's go.

## v1.1 scope (from the owner's request of 2026-12-10, paraphrased; words in BRIEF.md)
- Community feedback after the release: the voice audio sounds bad; the kana reading check needs an "I don't know" button; the overall app is liked.
- Owner: visuals and UX more game-like and rewarding; apply the established UX rules so the app is easy to understand and navigate; propose what else belongs in the update.
- Backlog (now `docs/dev/PLAN-v1.2.md`; v1.1 takes some items) (measurement boost opt-in, story re-encounters, sound cues, English micro-stories with Japanese words, keep-this-word, sentence-level Ear pairs, more voices).

## In progress
- Research done: R6 UX structure, R7 game feel and IDK, R8 voices (samples in `tmp/tts-samples/`, spike in `tmp/tts-spike/`, not committed).
- Draft plan written: `docs/dev/PLAN-v1.1.md`; decisions logged. Decision board v1.1 published (private; link in BRIEF.md; source outside the repo): look previews, voice samples by ear, three sketches (block melody, block wrap + calm beat, memory-card reveal), cards, ranking, probe. Plan message sent; **waiting for the owner's go** (plan gate).

## Next (lead)
1. On the owner's reply: read the board's db doc `answers/owner` (or the pasted block), save it to BRIEF.md word for word, apply keep/drop and the two decisions to PLAN-v1.1.md, move dropped items to PLAN-v1.2.md.
2. Write `docs/dev/CONTRACTS-3.md` (router/tabs, game engine API, juice hooks, IDK result shape, audio manifest fields) and start at most three builders (audio, shell, game).
3. Sprint: simulate before building (target in PLAN-v1.1 §1F).

## Running subagents (notes files)
- None.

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
