# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-11 14:46 UTC

## Phase
v1.1 released. The owner said yes at 14:35; `build` was merged into `main` (c9949e3, "Release Machi v1.1") at 14:41 and `build` was fast-forwarded to the same commit. GitHub Pages deployed c9949e3 at 14:45 (the live site serves the v1.1 files). Next version: backlog in `PLAN-v1.2.md`, waiting for the owner.

## What v1.1 is (from the owner's request of 2026-12-10, paraphrased; words in BRIEF.md)
- Community feedback after v1.0 (voices, an "I don't know" on the kana check) and the owner's wish for a more game-like, rewarding look and feel with established UX rules; goals come before feedback.
- Shipped: "I don't know" where it helps; four tabs; the game layer (memory-event points, levels, quests, memory cards, block melody, wrap, finale, companion, the celebration experiment); Lantern Town night and day; the mixed voice cast with recogniser and accent gates; 97 echo stories and keep-this-word; the guide (45 pages); the announcement (1,970 characters) and an image for it, sent to the owner.

## Release checks (2026-12-11)
- Full run on a clean worktree of e1b8c0d: build, unit 458/0, every browser suite, sims on target, privacy clean (table in VERIFICATION-v1.1.md); journey --quick 17/17 segments on 6d631cd.
- Before the merge: guide PDF metadata and links (Chimera community, UTC dates, 116 https links, no file:// or paths), OCR of all 45 pages (only the UTC build stamp), six-word shingles of committed docs against the brief (none); one three-word community quote in R6 paraphrased (owner told at once); the single file booted from disk on phone and desktop (welcome, tabs, voice note, playtest off, no console errors).
- Versions stay 0.1.0: the Cup's six fresh words come out the same on v1.0 and v1.1 for weeks W49–W51 at every tier only while the content version is unchanged; release labels for pooled exports are a v1.2 item.

## Next
1. The owner posts the announcement and the image on Discord.
2. v1.2 when the owner asks: `PLAN-v1.2.md` (first-session variety, echo stories within a short window, Cup replay, measurement sensitivity, release label in pooled exports, and the earlier backlog).
3. If the owner wants the community quote out of the history: a history rewrite needs his yes (playbook: Rewriting history).

## Running subagents (notes files)
- None.

## Open questions / owner inputs
- No answers on the v1.1 checklist page and no playtest reports in the test build's database (checked 14:34).
- PDFs of the flagged papers: never received; parameters stay in the engines' params objects.

## Dead ends
- WebFetch returns a model summary capped near 100k characters (R0); ask it for verbatim quotes when wording matters. It drops script tags, so check a deploy by fetching a file that only the new version has.
- Hugging Face, GitHub release assets, EDRDG, Tatoeba are refused from the shell; PyPI, npm and git clone work (R4).
- The Pages API is refused through the proxy; the deployments list and its statuses are readable.
- Committing the single file or audio re-renders on `build` bloats the history: the single file is committed once, at release.
- `git commit -- <path>` in the shared tree commits other agents' uncommitted hunks in that file; one active editor per file.
- The push gate moves `build` with update-ref, which left the shared index holding the old index.html (it looked staged); the gate now resets that entry after the move.
