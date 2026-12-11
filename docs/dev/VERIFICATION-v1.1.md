# Verification v1.1 — fixed requirements and the owner's instructions against the release candidate

Release candidate: `build` at 75c45c8 (app code as of 6ca0713). Full run on a clean worktree of e1b8c0d (2026-12-11 00:20–01:36 UTC): build and `--check`, unit 458/0, every browser suite green (journey --quick failed only on the echo segment; fixed in 6d631cd, then 17 of 17 segments met), sims on target, privacy check clean over 299 commits. On 6ca0713: strings scan 123 files, 0 failed; guide claims 282/282 and 73/73. The v1 table is `VERIFICATION.md`.

## Fixed for every new tool (standing rules)

| Requirement | Status | Where / how checked |
|---|---|---|
| Chimera welcome pop-up: full the first time, a lighter one-tap version later, clickable https://discord.gg/chmr in a new tab | Pass | `src/app/chimera.js`; shell_boot 194/0; both fresh players saw it |
| Permanent link in the interface | Pass | Today footer (`src/app/home.js`) and the Chimera section on You (`src/app/you.js`) |
| Link in the README's first line | Pass | `README.md` line 1 |
| Link in the guide | Pass | `guide/machi-guide.pdf` (45 pages): title page and closing box; link check in `guide/build.py` |
| Link at the end of the tutorial | Pass | end-of-first-session invite on results (`src/app/results.js`); ex_play 1007/0 |
| Link in every share text | Pass | town card (`src/app/town-view.js` shareText) and Weekly Cup card (`src/engine/cup.js`) both end with the link |
| Invitations at high points, never inside a training block | Pass | milestones and plateau on results (`src/app/results.js`), the celebration experiment's result (`src/ui/game-ui.js`), Cup, progress, backup export; the block wrap carries none (game_juice 201/0) |
| Community features without a server | Pass | seeded Weekly Cup (shell_cup 52/0); town card |
| Nothing said about Chimera beyond the given text | Pass | welcome and invite copy: built by the Chimera community on Discord, invitation to join |
| Deliverable 1: repository ready for GitHub Pages | Pass (on merge) | `index.html` at the root links `src/`; Pages serves `main` after the owner's yes |
| Deliverable 2: one self-contained HTML file, offline, from disk, sandboxed previews, phones | Pass | `dist/machi.html` 28.42 MB (compact voice packs; echo-story lines are text only offline, stated in README and guide); shell_sandbox 28/0 |
| Deliverable 3: PDF guide with the research, references and clickable links | Pass | `guide/machi-guide.pdf` 45 pages; `guide/check_claims.mjs` 282/282 code claims, 73/73 study claims |
| Deliverable 4: Discord announcement under 2,000 characters | Pass | `docs/announcement-v1.1.md` (1,970 characters) |
| Deliverable 5: build log in the project and playbook lessons merged | Pass | project docs `claude/build-log-machi-v1.1.md` and `claude/playbook.md` (v1.1 lessons) |
| Code MIT; texts and guide CC BY-SA 4.0 | Pass | `LICENSE`, `DATA-LICENSES.md`, guide colophon |
| No copied test items, no clinical-subtest clones | Pass | all items original or generated; echo stories written for Machi and checked by blind readers |
| No GPL/AGPL/non-commercial code or assets | Pass | fonts Barlow, Baloo 2, Zen Maru Gothic (OFL); voices Mei (CC BY 3.0), Tohoku F01 (CC BY 4.0), Supertonic 3 rendered clips (model OpenRAIL-M, no NC term; machine-generated audio disclosed on Sources, in Look and sound, DATA-LICENSES.md and the guide); sound effects synthesised in code |
| No names or units of commercial trainers | Pass | strings scan; "depth points" and "memory cards" are Machi's own |
| Data stays on the device; versioned saves; export and import | Pass | save format 2 with the v1.1 game block merged by its own rules; backup and import screens; store unit tests, shell_twotab 15/0 |
| No streaks of any kind | Pass | strings scan 0 hits; points never reset, quests never expire, the melody never resets on a miss |
| Fast progress: difficulty at the edge on every dimension | Pass | sims: retention 0.850–0.879 at target 0.85, exam 0.987 at 0.95; "I don't know" costs 7.1 % more reviews and no retention |
| Plateau-breaking with a stated change | Pass | unchanged from v1 (`src/engine/plateau.js`) |
| Transfer by portfolio, each exercise tagged, at least one new bet | Pass | v1 portfolio plus a new player-run bet: the celebration experiment (block-level, both analyses must agree) |
| Several progression modes on one record | Pass | Guided, Calm, Stories first, Exam, Free play; shell_modes 51/0 |
| Measurement: probes near/mid/far, baselines, alternate forms, poolable export | Pass | unchanged probes; msr suites green (placement 177/0, probes 411/0, meters 30/0, wayfind 49/0) |
| A real gain visible within weeks | Partly | as in v1; the measurement boost is in `PLAN-v1.2.md` |
| Two-minute start, tested on fresh agents | Pass | fresh players on a phone (new) and a desktop (returning) both played correctly within two minutes; fix round 3 handled their confusions |
| Privacy: noreply commits in UTC, no session links, nothing about the owner, exports without personal data, pre-push check | Pass | `tools/privacy_check.py --history` clean (299 commits); screenshots and fixtures from simulated players only |

## The owner's instructions (paraphrased; words in the private brief)

| Instruction | Status | Where |
|---|---|---|
| v1 instructions (long-term memory through Japanese, non-language exercises only where needed, progression, interleaving and variability, placement, game elements, no offloading techniques) | Pass | unchanged from `VERIFICATION.md`; v1.1 adds no mnemonic devices |
| Community feedback: the audio sounded bad | Pass (by ear: owner) | mixed cast: accent-exact voices for kana, words, pitch pairs and probe words, neural voices for sentences and story lines; recogniser round trip on every clip; loudness matched |
| Community feedback: "I don't know" on the kana reading check | Pass | kana check, level check and practice questions (shell_idk); scored as a miss without guessing |
| Propose what else belongs in the update | Pass | echo stories, keep-this-word, memory cards, quests, companion, celebration experiment; deferred items in `PLAN-v1.2.md` |
| A more game-like, rewarding look and feel | Pass (feel: owner) | answer pop, block melody, block wrap, finale, levels, town looks, Lantern Town night and day; nothing decorative moves during items |
| Apply the established UX rules for understanding and navigation | Pass | four tabs with a rail on desktop, step counter, plain copy with a banned-words scan, 44 px targets, Back one step up; a11y scan 0 violations |
| Goals come before feedback; feedback is a suggestion | Pass | `PLAN-v1.1.md` §0; Sprint dropped after simulation; accent-exact voices kept for words although neural voices sound smoother |
