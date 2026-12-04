# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-04 01:17 UTC

## Phase
2 — build. **Half 1 of 2 DONE; paused until the owner says "finish"** (owner, 2026-12-03 23:07 UTC: build about half now because of his weekly token budget). Name Machi; look survey sheet; session split grows with level.

## Done (half 1)
- M0 scaffolding and contracts (docs/dev/CONTRACTS.md; REQUESTS.md holds the builders' notes and deviations — read it before changing shared code).
- M1 core engines (src/engine/*): FSRS-6 across days, ACT-R in-session controller, facets, organic state, teaching order, options, trials, session composer (warm/review/new/close), ladder, intake, Elo, contexts (Scene shift), our own romaji→kana matcher. Simulated learners: tests/sim/run.mjs.
- M2 content for half 1 (tools/content/**, src/content/*, src/audio/pack-01..07): 233 kana, 250 words, 211 kanji, 12 places, 10 people, 500 original sentences, 150 pseudowords, 1,123 clips (Mei voice, 32 kbps). Rebuild: tmp/venv-content (see docs/dev/CONTENT.md).
- M3 shell (src/core, src/ui, src/app, src/styles): save state with migrations, two-tab merge, quota and blocked-storage paths, session mirror and recovery, active-time clock, file-save helper, Web Audio player, components, Home (town placeholder + readouts), session runner, results, Settings, Sources, Chimera welcome/light card/link, playtest mode with db save.
- M4-lite exercises (src/ex/**): kana, First meeting (guess → scene reveal → say it → self-link), Recall with Scene shift (all facets × formats), placement-lite (3 taps + 60-s kana gate), inline tutorials, end-of-first-session Chimera invite.
- First playable test build published (link in BRIEF.md; playtest reports land in its db collection playtest/<deviceId>).

## Last verified (2026-12-04 01:17 UTC, on the commit after this file)
- Unit 119/0 (`node tests/unit/run.mjs`); sim OK, retention 0.849 at target 0.85 (`node tests/sim/run.mjs --learners 6`).
- Browser (tools/with-browser.sh): shell_session 426/0, shell_boot 202/0, shell_widgets 108/0, shell_playtest 34/0, shell_sandbox 22/0, shell_twotab 15/0, ex_play 1,080/0, ex_types 444/0, ex_targets 20/0, ex_items 10/0 (solver and shortcut checks).
- Kana lookalike shortcut now at chance (k=2/4/6: 0.500/0.250/0.167). Single file 6.5 MB.

## Running subagents
- None.

## Next (half 2, when the owner says finish) — in this order
1. Read the test build's playtest reports (db_list playtest on the test-build slug) and the owner's notes; save them to BRIEF.md; fix what they show.
2. Close REQUESTS items: reading options return meanings (X works around in src/ex/recall); romaji labels for 11 kana and doubled vowels = ー for katakana; one foil per semantic set; shell CSS order bug for sideways feedback and proper onboarding/results hooks (X wraps them now); incremental saves before 1,500 words.
3. PLAN §22 half 2: content to 1,500 words + stories + spark details (+ an independent Japanese review of all sentences); Twins, Stakes, Flow; Stories, Sparks, Cues + pop log, Drift, Moments, Ear, Wayfinding; town and game layer, Weekly Cup, experiments, sleep bridge; full placement and modes; probes, meters, export and pooling page; integration, reviews, fresh-player tests, guide, Discord post, release checklist.

## Open questions / owner inputs
- PDFs of the flagged papers (board list) — the owner said he would send them.
- Voice: speed 0.9 (7.8 morae/s) may feel fast; one setting in tools/content/audio.py.
- Licence-required attributions name three data authors (KanjiVG, wordfreq, kanjium) in Sources and DATA-LICENSES.md.

## Dead ends
- WebFetch returns a model summary capped near 100k characters (R0).
- Hugging Face, GitHub release assets, EDRDG, Tatoeba are refused here; PyPI, npm, git clone work (R4).
- Timestamps in committed files must come from `date -u`; container home paths in committed files fail the privacy check.
- The container restarted once (2026-12-04 ~01:00 UTC); a running agent resumed via SendMessage and finished.
