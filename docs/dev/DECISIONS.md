# Decisions (append-only, one line each, UTC)

- 2026-12-03 20:05 — Working folder `ltm`, local git with `main` (one-line README) and `build`; repository not yet created, so checkpoint zips go to the owner at phase ends until it exists.
- 2026-12-03 20:05 — Proposed a descriptive repository name (`long-term-memory-trainer`) so that the app's own name can be chosen on the decision board without renaming the repository.
- 2026-12-03 20:05 — Phase 1 research split into five agents: LTM taxonomy/trainability/transfer; fast-learning science for L2; scheduling, adaptivity, placement and measurement; Japanese content, data licences and audio spike; existing apps and gamification evidence.
- 2026-12-03 20:34 — Repository created by the owner (mighty-iq/long-term-memory-trainer); local history moved into the clone; privacy check and pre-push hook copied from Parallax; `.privacy.local` holds country/city strings only (the owner's email is unknown to this chat).
- 2026-12-03 20:40 — Closed five research flags with open copies instead of asking the owner (R0): palace progression from Dresler 2017 (start 5, +5 per perfect run, 40 = level 8, own routes); Clemenson & Stark 2015 effect small and fading; ZPDES gives no numeric hyperparameters, so d = 8, γ = 0.2, ω = 0.80 are ours, tuned by simulation; rate-of-forgetting estimation as in Sense 2018.
- 2026-12-03 20:45 — Scheduler: two time scales (in-session ACT-R with α, threshold 0.88; across-day FSRS-6, retention 0.85), our own JS implementation of the published FSRS-6 formulas (R3 1h).
- 2026-12-03 20:45 — Owner's interleaving hunch narrowed by research: interleave only lookalike/choice sets after a blocked first meeting; never plain word lists (R2 1.4, g = −0.39 for word materials).
- 2026-12-03 20:45 — Owner's variability hunch shaped by research: answer-congruent variation of voice, speed, sentence, font from the second encounter; visual/scene context only for items ≥ 80% recent success (R2 1.5, R1 2.8).
- 2026-12-03 20:45 — Audio pre-rendered with Open JTalk + HTS voice Mei (CC BY 3.0), MP3; browser speech only as an optional extra, because the Android WebView has no speech API (R4 Q2). Single file keeps all v1 audio under ~15 MB if speech-rate MP3 allows; otherwise R4's split.
- 2026-12-03 20:45 — v1 content: all kana, 1,500 lemmas, ~300 kanji, ~40 grammar points, ~40 scenes; derived data under CC BY-SA 4.0 in its own module with a Sources screen; JMdict refresh before release via a GitHub Actions workflow (container cannot reach EDRDG) (R4 Q1, Q3).
- 2026-12-03 20:45 — Answer input: multiple choice, kana tiles (phones), in-app romaji→kana typing (keyboards), tracing; no system IME by default (R4 Q4).
- 2026-12-03 20:45 — Exercise set for the board: Recall, First meeting, Palace walk, Twins, Scenes, Errands, Ear, Flow, Stakes, Wayfinding (+ Weekly Cup, Your experiment, Sleep bridge); Diary off by default → PLAN-v1.1.md.
- 2026-12-03 20:45 — Measurement per R3 5c (N1 continuous α + learning efficiency as headline; N2, M1, M2, F1–F4 probes; two baselines after an unscored run-in; bursts every 3 weeks; meter with personal intervals).
- 2026-12-03 20:45 — No sleep cueing (TMR): home use harmed some users and a web page cannot stage sleep (R1 2.10).
- 2026-12-03 20:45 — Level labels: own stages; JLPT only as an unofficial comparison in the guide (R4 3.5).
