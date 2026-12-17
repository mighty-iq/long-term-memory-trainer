# Verification v2.0 — fixed requirements and the owner's instructions against the release candidate

Release candidate: `build` at the commit that adds this table (app code as of 549eca9, tests as of 5a7fe90). Full run on a clean worktree of 5a7fe90 (2026-12-17, UTC): both builds, unit 704/0 (99 files) and 53 browser suites: 52 passed, and ai_shelf failed one layout check (a long AI-made case 3 px too tall on a sideways phone), fixed in 549eca9. The full 30-day journey (390x844 for 30 days, 5-day runs at 360x640 and 640x360, a two-tab run) on a clean worktree of 5a7fe90: all checks passed. After the last fix (549eca9: 4 px less bottom margin under a Shelf question on short landscape screens, for a long AI-made case), on a clean worktree of 549eca9: ai_shelf 52/0, ex_shelf no failures, ex_shelf_v2 40/0, districts_flow 47/0 and journey --quick all checks passed. Reviews of the frozen commit 45f1340 by four reviewers who did not build (code and security, science and claims, play-through and accessibility, item validity), eight fresh-player agents (four areas, each played again after the fixes), three rounds of fixes by the original builders, re-checks of the reviewers' findings on 6a75ef5 and fresh-player reruns; blind readers in three rounds. Findings and re-checks stay in the reviewers' notes outside the repository; decisions are in `DECISIONS.md`.

## Fixed for every new tool (standing rules)

| Requirement | Status | Where / how checked |
|---|---|---|
| Chimera welcome pop-up: full the first time, a lighter one-tap version later, clickable https://discord.gg/chmr in a new tab | Pass | `src/app/chimera.js` (the light card now leaves after 12 s or on the next screen, so it never sits over a control); shell_boot |
| Permanent link in the interface | Pass | Today footer and You (unchanged from v1.1) |
| Link in the README's first line | Pass | `README.md` line 1 |
| Link in the guide | Pass | `guide/machi-guide.pdf`: Chimera link on several pages (guide/check_pdf.py) |
| Link at the end of the tutorial | Pass | end-of-first-session invite on results (unchanged); a district's door round ends on the results screen with it |
| Link in every share text | Pass | `src/app/share.js` (known by heart, hold-out result, longest line) and the Cup grid (`src/engine/cup.js`) end with the link; unit game-share |
| Invitations at high points, never inside a training block | Pass | results moments (Piece known by heart, a first book complete, hold-out result) and v1.1's milestones; at most one invitation per results page (`src/ui/game-ui.js`); never during a session |
| Community features without a server | Pass | the seeded Weekly Cup gains a Word for word round with the same lines for everyone (`src/engine/cup.js`, shell_cup); share cards |
| Nothing said about Chimera beyond the given text | Pass | welcome, invite and share copy unchanged in substance |
| Deliverable 1: repository ready for GitHub Pages | Pass (on merge) | `index.html` at the root links `src/`; Pages serves `main` after the owner's yes |
| Deliverable 2: one self-contained HTML file, offline, from disk, sandboxed previews, phones | Pass | `dist/machi.html` 39.4 MB (37.6 MiB; no size limit, the owner's call; built and committed in the release commit); shell_sandbox, ex_targets (file://, http, srcdoc), ex_shelf single-file PDF and DOCX import |
| Deliverable 3: PDF guide with the research, references and clickable links | Pass | `guide/machi-guide.pdf` 76 pages; `guide/check_claims.mjs` 463/463 code rows and 136/136 study rows on the release candidate; references with read levels; links clickable, none to files |
| Deliverable 4: Discord announcement under 2,000 characters | Pass | `docs/announcement-v2.md` (1,973 characters) |
| Deliverable 5: build log in the project and playbook lessons merged | Pass | project docs `claude/build-log-machi-v2.md` and `claude/playbook.md` (v2.0 lessons) |
| Code MIT; texts and guide CC BY-SA 4.0 | Pass | `LICENSE`, `DATA-LICENSES.md`, guide colophon |
| No copied test items, no clinical-subtest clones | Pass | all items original or generated from the player's own text; English lines, scenes, starter texts and Story check stories written for Machi; Pieces are public-domain texts (1863, 1872, 1891) |
| No GPL/AGPL/non-commercial code or assets | Pass | pdf.js (Apache 2.0) with Adobe CMaps (BSD-style), mammoth (BSD 2-Clause), Readability (Apache 2.0), DOMPurify (Apache 2.0), ESDB (permissive), wordfreq data (CC BY-SA 4.0); Supertonic 3 rendered clips (OpenRAIL-M, machine-generated audio disclosed) |
| No names or units of commercial trainers | Pass | strings scan (shell_strings 151 files, 0 failed) |
| Data stays on the device; versioned saves; export and import | Pass | save schema 3 with migration from v1.1 (the v1.1 app refuses schema 3); Shelf texts in IndexedDB; backups carry texts and AI sidecars, pooled exports never any text; restore merges; "Delete everything" clears texts, sidecars and keys |
| No streaks of any kind | Pass | strings scan; no due counts anywhere (journey check); quests never expire; resting a district loses nothing |
| Fast progress: difficulty at the edge on every dimension | Pass | Word for word rotates one difficulty dimension at a time toward 70–85 % first-try exact words; the Shelf rotates forms; Japanese unchanged (identity fixture) |
| Plateau-breaking with a stated change | Pass | Word for word plateau rule (switch dimension, shorten, or the meaning-first step, with the reason said); the Shelf's "split the idea" offered with its reason |
| Transfer by portfolio, each exercise tagged, at least one new bet | Pass | PLAN-v2 §9 table; pool.js transfer tags for every new exercise; new bets: hidden repeats, rejecting near-misses, incidental verbatim memory, meaning-first reproduction |
| Progression modes on one record, default needs no setup | Pass | Guided, Calm, Stories first, Exam, Free play; every followed district takes a turn in every mode; the Shelf's "learn all of this one by a date" |
| Measurement: probes near/mid/far, baselines, alternate forms, poolable export, a real gain visible within weeks | Pass, with one limit stated | two readouts per district; "Kept because you trained" reads up by day 28 for 64.5–86.5 % of simulated improvers (false up 0–4 %); the per-player general readout cannot show a 0.4 SD gain within weeks (0.5–1.5 % by day 28), so it shows an equivalence bound, a capped wait and the pooled exports (decision logged; the owner told at once); Story check (six forms) and Line span (working memory) with baselines |
| Two-minute start | Pass | fresh players: Word for word and the Shelf answered correctly within two minutes on phone and desktop (fp2/fp3); rv2-play measured 86–90 s to a first answer |
| Privacy | Pass | privacy check on every push (author and committer noreply, UTC, no links to chats or private pages, no home paths, no timezone name); committed docs against the owner's words in six-word shingles: 0 matches; no community quotes; PDF metadata (author Chimera community, UTC dates); OCR of all 76 guide pages finds no clock time but the UTC build stamp |

## The owner's instructions (BRIEF.md), v2

| Instruction (paraphrased) | Status | Where |
|---|---|---|
| More languages, Russian first, as one branch | Planned for v2.1 | the districts engine is language-ready (`M.track`); Russian parity table in PLAN-v2 §5; v2.0 before Russian was the recommendation taken at the go |
| A branch where players paste any material and the app helps them learn it | Pass | the Shelf: paste, .txt/.md, PDF (CJK maps), DOCX, web pages; rotating forms, procedures, Bridge, hold-out, books |
| A language model where it makes this good, possibly through an API key (Claude Sonnet or similar) | Pass | the AI helper: claude.ai `sample` or the player's own key (Anthropic first: Sonnet for questions, Haiku for checking and grading; OpenRouter; Gemini; OpenAI-compatible and local); measured on 5 open texts: 55 of 119 kept, 0 % wrong among kept (judged blind), 74.5 % application; 12 injection passages: no order followed, no key in a request |
| Verbatim training of the kind called "Neumann", after hearing or reading, improved where we can | Pass | Word for word: read or hear (six English voices, Japanese clips), tell it back exactly, hint ladder, known cold after a week, Pieces, Quick lines, Spot the original, Overheard lines, the meaning-first experiment |
| Russian as developed as Japanese (question) | Answered | parity table and acceptance in PLAN-v2 §5 for v2.1 |
| Re-evaluate the plan for consistency and the goals | Pass | two independent plan reviews; draft 2 approved |
| No size limit for the offline file; AI-only features allowed where AI really helps | Pass | single file 39.4 MB; application questions, grading and explaining need the helper, the core works without it |
| Build about half, then finish on the owner's word | Pass | first half 2026-12-16; second half from 2026-12-17 08:17 UTC |
| Standing: organic memory, no offloading techniques, gamification, progression, interleaving and variability, UX rules, goals before feedback | Pass | no mnemonic techniques anywhere; game layer across districts; interleaving inside a district, districts take turns; rotating forms, voices and entry points; plain-words copy and fresh-player fixes |
