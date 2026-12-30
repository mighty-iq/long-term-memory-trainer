# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-30 23:55 UTC

## Phase
**v2.1 is being built on `build`** (Word for word becomes a rehearsal: `docs/dev/PLAN-v2.1.md`, interfaces `docs/dev/CONTRACTS-6.md`). Live is v2.0.1 (`main` = d9d23a1, released 2026-12-18). The build stops at the release gate: merging into `main` needs the owner's yes.

## Done
- Research R14 to R17, two idea lists, plan draft 2 after the plan check, contracts settled after their check (`CONTRACTS-6.md`); decisions of 2026-12-30.
- Lines written: twelve English fields of 40, six new Pieces, five Japanese learner packs and one of classics (96 lines); tools `packs_check.mjs`, `ja_packs.py`, `wfw_hard.mjs` (blind readers). In the build through `src/manifest.d/packs21.json`.
- Back goes one step per press (`src/app/back.js`, `tests/e2e/back.py`), found broken in v2.0.1.

## In progress
- b-shell: backup import that keeps the longer history; small points of the installed app.
- e21: engine (`src/engine/wfw*.js`, `plan.js`); skeleton first. v21: screens (`src/ex/wfw/*`).
- First review of the lines, packs law to hist, on ab99e4a.

## Next three steps
1. Second half of the first line review (wild to odd, Pieces), then the Japanese packs; fixes by the authors; check of the fixes by another model.
2. First playable test build to the owner as soon as engine and screens meet.
3. Blind readers for the hard words, knocks, then shell and game (s21), measurement (m21), audio (a21).

## Open questions
- None that block. A paper that would help: see docs/research/ACCESS.md.

## Last verified
- 07bb95b and earlier: unit 730/0 (b-shell's run), back 53/0, shell_boot 194/0, shell_tabs 244/0, shell_sandbox 28/0, shell_twotab 15/0, shell_session 437/0, districts_flow 47/0. Pack checker without errors on 12 packs of 30.

## Running subagents (files they write)
- b-shell: `router.js`, `back.js`, `runner.js` (Back), `src/core/store*.js`, `settings.js` (import), `pwa*`; notes `tmp/notes/b-shell.md`.
- e21, v21: files in CONTRACTS-6 §7; notes `tmp/notes/e21.md`, `v21.md`.
- r-en-a: `tmp/notes/review-items21-a.md`.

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
