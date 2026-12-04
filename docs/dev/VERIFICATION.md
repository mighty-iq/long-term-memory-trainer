# Verification — fixed requirements and the owner's instructions against the build

Checked on the release candidate (branch `build`), 2026-12-04 UTC. "How checked" names the file, test or review that shows it. The owner's instructions are paraphrased.

## Fixed for every new tool (standing rules)

| Requirement | Status | Where / how checked |
|---|---|---|
| Chimera welcome pop-up on open: full the first time, lighter one-tap version later, clickable https://discord.gg/chmr in a new tab | Pass | `src/app/chimera.js`; shell_boot; seen by fresh players (first launch: full card; returning: light card) |
| Permanent link in the interface | Pass | Home footer "Chimera Discord" (`src/app/home.js`); shell_widgets |
| Link in the README's first line | Pass | `README.md` line 1 |
| Link in the guide | Pass | `guide/machi-guide.pdf` page 1 and the closing "Join us" box (clickable; link check in `guide/build.py`) |
| Link at the end of the tutorial | Pass | end-of-first-session invite on results (`M.app.results.extras`); ex_play |
| Link in every share text | Pass | Weekly Cup share card (`src/app/cup.js`), pooled-export screen; science review checked placements |
| Invitations at high points (personal best, milestone, plateau, export), never inside a training block | Pass | milestones in `src/engine/readouts.js`, plateau message (`src/engine/plateau.js`), export screens; shown on results/Home only |
| Community features without a server | Pass | seeded Weekly Cup identical for everyone at a tier, share card without answers (`src/engine/cup.js`; shell_cup) |
| Nothing said about Chimera beyond the given text | Pass | welcome and invite copy: built by the Chimera community on Discord, invitation to join |
| Deliverable 1: repository ready for GitHub Pages | Pass (on merge) | `index.html` at the root links `src/`; Pages serves `main` after the owner's yes |
| Deliverable 2: one self-contained HTML file, offline, from disk, sandboxed previews, phones | Pass | `dist/machi.html` (29.5 MiB, every clip inline; committed to `main` at release); shell_sandbox (srcdoc), file:// runs in the journey test, phone viewports in every suite |
| Deliverable 3: PDF guide with research, references and clickable links | Pass | `guide/machi-guide.pdf` (33 pages, 50 references); `guide/check_claims.mjs` 166/166 code claims, 36/36 study claims; https links only |
| Deliverable 4: Discord announcement under 2,000 characters | Pass | `docs/announcement.md` (1,919 characters) |
| Deliverable 5: build log in the project and playbook lessons merged | Pass | project docs `claude/build-log-machi.md` and `claude/playbook.md` |
| Code MIT; texts and guide CC BY-SA 4.0 | Pass | `LICENSE`, `DATA-LICENSES.md`, guide title page and colophon |
| No copied test items, no clinical-subtest clones | Pass | all items original or generated (pseudowords from our own n-gram model; probes procedural); R1 Q5 list respected (science review) |
| No GPL/AGPL/non-commercial code or assets | Pass | own romaji converter (no third-party IME library); font Barlow (OFL), voice Mei (CC BY 3.0), data CC BY-SA; axe-core used only as a test tool outside the app |
| No names or units of commercial trainers | Pass | science review; strings scan |
| Data stays on the device; versioned saves; export and import | Pass | `src/core/store*.js` (format 2 with migrations), backups and pooled export; store-* unit tests, shell_twotab, journey export/import check |
| No streaks of any kind | Pass | `tests/e2e/shell_strings.py` in CI: 0 hits |
| Fast progress: difficulty at the edge on every dimension | Pass | ACT-R in-session, FSRS-6 across days, per-dimension ladders, intake controller; sims: retention 0.867–0.880 at 0.85 in every mode |
| Plateau-breaking with a stated change | Pass | `src/engine/plateau.js` (item, skill, learner); 400 simulated learners: stalls found ≥ 91 % within 800 answers |
| Transfer by portfolio, each exercise tagged, at least one new or under-tested bet | Pass | tags in Free play and the guide; new bets: Scene shift for L2 words, Sparks, Cues with language, Stakes, Twins, Wayfinding |
| Several progression modes on one record, default needs no setup, says when each is right | Pass | Guided, Calm, Stories first, Exam, Free play (`src/engine/modes.js`); shell_modes |
| Measurement: untrained probes near/mid/far, baselines, alternate forms, poolable export | Pass | five probes with run-in, two baselines and bursts; pooling screen |
| A real gain visible within weeks | Partly | meters are honest (false "up" 8.7 % over 8 weeks) but a 0.4 SD near gain reads "up" by day 21 for only 10–18 % of simulated improvers; probes give a first burst reading at about six weeks. An optional measurement block is proposed to the owner (DECISIONS) |
| Two-minute start, tested on fresh agents | Pass | four fresh-player agents (phone, sideways, desktop); their findings fixed in the UX round |
| Privacy: commits as noreply in UTC, no session links, nothing about the owner, exports without personal data, pre-push check | Pass | `tools/privacy_check.py --history` clean; code review of exports |

## The owner's instructions (paraphrased)

| Instruction | Status | Where |
|---|---|---|
| Train long-term memory through learning Japanese, covering its parts, and say what is left out | Pass | PLAN §2 table; guide chapter 9 (trained, partly trained, measured only, left out with reasons) |
| Non-language exercises only where language cannot train an aspect, and say so | Pass | Wayfinding (spatial), probes on non-Japanese material on purpose, Moments for one's own day; stated in the guide |
| Japanese from English for v1 | Pass | 1,500 words, kana, kanji, 46 grammar points, 62 stories |
| Strong progression mechanics, interleaving and variability, mechanics for transfer and fast learning | Pass | interleaving for lookalikes and choices; variability as Scene shift during retrieval (research decided the form; DECISIONS) |
| Ask the player's level, then keep gauging it | Pass | full placement (self-report prior, adaptive and skippable), continuous Elo and ladders |
| Good game elements | Pass | survey-plan town, readouts that never reset, milestones, Weekly Cup with share card |
| No offloading techniques (memory palace and the like); memory that works when relaxed | Pass | no mnemonic devices anywhere; Calm mode and Drift; organic criterion |
| Build about half, then finish when told | Pass | half 1, then half 2 after the owner's go |
| All board recommendations accepted (name Machi, survey-sheet look, session split grows with level, every exercise kept) | Pass | name and look throughout; module share grows with words known (`src/engine/plan.js`) |
