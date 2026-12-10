# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-10 13:47 UTC

## Phase
v1.1 — phase 1 (research and plan). v1.0 is released: `main` = `build` = 3bfc039, CI green on both, GitHub Pages deployed from `main` (deployment 2026-12-08 09:46 UTC). After the plan: decision board + plan message, then stop for the owner's go.

## v1.1 scope (from the owner's request of 2026-12-10, paraphrased; words in BRIEF.md)
- Community feedback after the release: the voice audio sounds bad; the kana reading check needs an "I don't know" button; the overall app is liked.
- Owner: visuals and UX more game-like and rewarding; apply the established UX rules so the app is easy to understand and navigate; propose what else belongs in the update.
- Backlog to weigh: `docs/dev/PLAN-v1.1.md` (measurement boost opt-in, story re-encounters, sound cues, English micro-stories with Japanese words, keep-this-word, sentence-level Ear pairs, more voices).

## In progress
- Research agents (briefs in `tmp/briefs/`, common brief `research-common.md`):
  - r6 UX structure → `docs/research/R6-ux-structure.md` (screenshots in `tmp/r6-shots/`)
  - r7 game feel, rewards vs learning, "I don't know" evidence → `docs/research/R7-game-feel.md`
  - r8 Japanese TTS and audio quality → `docs/research/R8-japanese-tts.md` (samples in `tmp/tts-samples/`, spike in `tmp/tts-spike/`)
- Lead: wait for notes, then write `docs/dev/PLAN-v1.1.md` (full plan) and a new decision board (look options shown side by side, sketches of the least-certain mechanics, voice samples to choose by ear).

## Next (lead)
1. Read the three notes; decide; write the plan and the board; send the five-part plan message.
2. Stop for the owner's go.
3. Then contracts and builders (at most three at once).

## Running subagents (notes files)
- r6, r7, r8 as above (started 2026-12-10 13:45 UTC).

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
