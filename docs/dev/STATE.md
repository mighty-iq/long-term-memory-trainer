# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-11 01:50 UTC

## Phase
v1.1 — phase 3 (review, fix, release). Release candidate pushed (`build` = 925ee17; app code as of 6ca0713) and sent to the owner as a private test build with a release checklist page (links in BRIEF.md). Waiting for the owner's yes to merge `build` into `main`. v1.0 stays live on `main` (3bfc039, GitHub Pages).

## v1.1 scope (from the owner's request of 2026-12-10, paraphrased; words in BRIEF.md)
- Community feedback after v1.0: the voice audio sounded bad; the kana reading check needs an "I don't know" button; the app is liked overall.
- Owner: a more game-like, rewarding look and feel; established UX rules applied so the app is easy to understand and navigate; Claude proposes what else belongs in the update. Goals come before feedback (owner, 2026-12-10 15:17).

## Done in v1.1 (commits on build)
- "I don't know" everywhere planned, formula-scored in placement, scored 0 by the near meter (s11).
- Four tabs (Today, Town, Play, You), left rail from 900 px, plain copy with a ban-list scan (s11).
- Game layer: memory-event points, town levels, quests, cards, block melody, wrap and finale, the celebration experiment, Lantern Town night and day looks (g11).
- Voices: mixed cast (Tohoku F01 and Mei for kana, words, Ear and probe words; Supertonic 3 styles for sentences and story lines), recogniser and accent gates, kana for multi-reading kanji (a11).
- Echo stories (97) and keep-this-word (c11); 72 echo questions retired after blind readers.
- Guide rebuilt (45 pages; claims 282/282, evidence 73/73), README, DATA-LICENSES, announcement draft (1,935 characters).
- Voice licence re-read (Open RAIL-M key passages word for word): one line in You → Look and sound says every Japanese voice is machine-generated (6ca0713).
- The journey test now forces the echo closer (c11, 6d631cd): 17 of 17 segments met in --quick.

## Review status
- Code, science and play reviews: every finding fixed or deferred with a reason (DECISIONS.md). Japanese review: 81 rows fixed.
- Fresh players (phone newcomer, desktop returner): both played correctly within two minutes; fix round 3 handled their confusions.
- Deferred to v1.2 (PLAN-v1.2.md): first-session variety (four-word loop), echo stories for a short window, Cup replay, measurement sensitivity.

## Last verified (clean worktree of e1b8c0d, 2026-12-11 00:20–01:36 UTC; table in VERIFICATION-v1.1.md)
- Build and --check OK (single file 28.42 MB); unit 458/0; every browser suite green except journey --quick, which failed only on the echo segment and passes on 6d631cd.
- 6ca0713 on top: shell_strings 123 files, 0 failed; Look and sound screenshots checked on phone and desktop; guide claims re-run OK.
- Sims: normal .869, breaks .850; guided .869, calm .867, stories .871, exam .987 (target .95), free .879; IDK .868 vs .867 (+7.1 % reviews). Privacy clean (301 commits). Push gate on 925ee17: unit 458/0.

## Next (lead)
1. Owner: five-minute checklist page, the RC test build, the announcement text and image (sent 01:5x); wait for the yes.
2. CI on 925ee17 (running at 01:50).
3. On yes: merge build → main with dist/machi.html committed once; check CI and Pages; update the build log and the project status note.

## Running subagents (notes files)
- None. Builders s11, g11, a11, c11 and guide11 have finished their v1.1 work.

## Open questions / owner inputs
- No answers on the v1.1 checklist page yet and no playtest reports in the test build's database (checked 01:26).
- PDFs of the flagged papers: never received; parameters stay in the engines' params objects.

## Dead ends
- WebFetch returns a model summary capped near 100k characters (R0); ask it for verbatim quotes when wording matters.
- Hugging Face, GitHub release assets, EDRDG, Tatoeba are refused from the shell; PyPI, npm and git clone work (R4).
- The Pages API is refused through the proxy; the deployments list is readable.
- Committing the single file or audio re-renders on `build` bloats the history: the single file is committed once, at release.
- `git commit -- <path>` in the shared tree commits other agents' uncommitted hunks in that file; one active editor per file.
- The push gate moves `build` with update-ref, which left the shared index holding the old index.html (it looked staged); the gate now resets that entry after the move.
