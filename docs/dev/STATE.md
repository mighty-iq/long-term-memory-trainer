# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-30 23:42 UTC

## Phase
**v2.1 is being built on `build`** (Word for word becomes a rehearsal: `docs/dev/PLAN-v2.1.md`, interfaces `docs/dev/CONTRACTS-6.md`). Live is v2.0.1 (`main` = d9d23a1, released 2026-12-18). The build stops at the release gate: merging into `main` needs the owner's yes.

## Done
- Research R14 to R17 (timing, first contact and hearing then writing, transfer and material, a second reading of six key papers); two idea lists; plan draft 1, plan check, draft 2; decisions of 2026-12-30.
- Lines: twelve English fields (30 lines each, ten entry lines being added), six new Pieces, checker `tools/content/packs_check.mjs`; converter for Japanese lines `tools/content/ja_packs.py`.
- Back goes one step per press (`src/app/back.js`, `tests/e2e/back.py`), found broken in v2.0.1.

## In progress
- Backup import that keeps the longer history, small points of the installed app (b-shell).
- Entry lines (two authors), Japanese packs (one author).
- Check of the contracts; then the engine and the screens start in parallel.

## Next three steps
1. Settle the contract findings; start e21 (engine) and v21 (screens).
2. Blind readers for the hard words (`src/content/packs/hard.js`), first item review.
3. First playable test build to the owner, then shell and game, measurement, audio.

## Open questions
- None that block. A paper that would help: see docs/research/ACCESS.md.

## Last verified
- 07bb95b and earlier: unit 730/0 (b-shell's run), back 53/0, shell_boot 194/0, shell_tabs 244/0, shell_sandbox 28/0, shell_twotab 15/0, shell_session 437/0, districts_flow 47/0. Pack checker without errors on 12 packs of 30.

## Running subagents (files they write)
- b-shell: `src/app/back.js`, `router.js`, `runner.js` (Back), `src/core/store*.js`, `pwa*`; notes `tmp/notes/b-shell.md`.
- c-en-a, c-en-b: `src/content/packs/*.js`; c-ja: `tools/content/data/ja_packs.txt`, `src/content/packs/ja.js`; notes `tmp/notes/c-*.md`.
- contracts check: `tmp/notes/contracts-check-v21.md`.

## Dead ends
- WebFetch returns a model summary capped near 100k characters (R0); ask it for verbatim quotes when wording matters. It drops script tags, so check a deploy by fetching a file that only the new version has.
- Hugging Face, GitHub release assets, EDRDG, Tatoeba and en.wikipedia.org are refused from the shell; PyPI, npm and git clone work (R4).
- The Pages API is refused through the proxy; the deployments list and its statuses are readable.
- Committing the single file or audio re-renders on `build` bloats the history: the single file is committed once, at release.
- `git commit -- <path>` in the shared tree commits other agents' uncommitted hunks in that file; one active editor per file.
- The push gate moves `build` with update-ref, which left the shared index holding the old index.html; the gate now resets that entry after the move. Do not commit while the gate runs.
- Artifact pages take 32 MiB per file: the test page keeps the vendored libraries and compact audio packs as separate files (`--vendor-files --audio-files`).
- A page CSP without 'unsafe-eval' breaks Playwright string predicates; every wait is a function.
- Suites that pass only in a builder's checkout (axe-core in tmp/axe, the test page in dist/) fail in a clean worktree: build `--test` and install axe-core there first.
- Research subagents stall on a page fetch whose address did not come from their own search (it waits for a person): tell them to fetch only addresses their searches returned word for word.
- Subagents cannot read the project's documents (no such tool): paste or patch the text for them.
- The gap between look and recall is too weak to be an adaptive dial (R14 2.1, plan check S1): size the line instead.
