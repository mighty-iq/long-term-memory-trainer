# Machi — stable facts

Machi: a free trainer of organic long-term memory (memories that come back by themselves, in any context, without a technique) through learning Japanese from English, built for the Chimera community (https://discord.gg/chmr). Owner's rules: RULES.md (git-ignored copy of the project's standing rules); owner's words: BRIEF.md (git-ignored). Playbook: project doc `claude/playbook.md`.

## Fixed requirements (from the standing rules)
- Chimera welcome pop-up on open (full first time, light later), permanent link, link in README line 1, guide, tutorial end, every share text, invites at high points; never interrupt a training block.
- Deliverables: repo ready for GitHub Pages; one self-contained offline HTML file; PDF guide with references and clickable links; Discord post < 2,000 chars; build log + playbook lessons in the project.
- Licences: code MIT; texts and guide CC BY-SA 4.0. No copied test items, no clinical-subtest clones, no GPL/AGPL/NC code or assets, no names or units of commercial trainers.
- Data stays on the device; versioned saves; export and import.
- No streaks of any kind. Difficulty at the edge on every dimension. Plateau detection with a stated change. Transfer by portfolio (each exercise tagged). Several progression modes on one record. Probes near/mid/far with baselines and alternate forms, poolable export. Two-minute start.
- Privacy: commits as `Claude <noreply@anthropic.com>` with TZ=UTC, no session links, nothing about the owner in public files; privacy check before every push.

## Where things are
- `docs/dev/PLAN.md` plan and milestones (after approval) · `docs/dev/STATE.md` live state · `docs/dev/DECISIONS.md` append-only decisions
- `docs/research/` research notes; `docs/research/ACCESS.md` sources not opened
- `docs/dev/CONTRACTS.md` interfaces, schemas and file ownership; `docs/dev/REQUESTS.md` requests between owners
- Code map: `src/manifest.json` (load order) · `src/app.html` (template) · `src/core` (util, rng, store, clock, save) · `src/engine` (fsrs, actr, facets, organic, match, ladder, intake, elo, contexts, session) · `src/content` (generated data, CC BY-SA) · `src/audio` (generated MP3 packs) · `src/ui`, `src/app`, `src/styles` (shell) · `src/ex/<exercise>` · `tools/content` (Python pipeline) · `tests/unit` (Node) · `tests/e2e` (Playwright) · `tests/sim` (simulated learners)

## Commands
- Build: `node tools/build.mjs` → `index.html` (links src/) and `dist/machi.html` (single file); `--test` → `dist/machi-test.html` with playtest mode; `--check` fails on stale outputs.
- Unit tests: `node tests/unit/run.mjs [filter]`. Browser tests: `tools/with-browser.sh python3 tests/e2e/<file>.py` (three slots; outputs in out/).
- Privacy: `python3 tools/privacy_check.py --history` (also the pre-push hook: `git config core.hooksPath tools/githooks`).
- Commit: `TZ=UTC git commit -m "…" -- <paths>` with the Co-Authored-By trailer and no session link (the lead uses a helper script kept outside the repository).
