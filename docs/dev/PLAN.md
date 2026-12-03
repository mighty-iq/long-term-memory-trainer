# PLAN — long-term memory trainer that teaches Japanese (v1)

Status: DRAFT for the owner's go (phase 1 → plan gate), 2026-12-03 UTC. Working name below: "the app" (name options on the decision board).
Evidence: `docs/research/R0`–`R5`. Every design claim cites the note it comes from; parameters marked *(ours)* are our own choices, tuned by simulation and logged in DECISIONS.md.

## 1. Concept

The app trains long-term memory by making the player learn Japanese with every lever memory science offers, and it measures the player's own memory while doing it. Japanese is the ideal workout material: thousands of arbitrary pairings (word ↔ meaning ↔ reading ↔ sound), near-identical characters and sounds that must be kept apart, sentences that must be put in order, and stories whose speakers and places can be remembered (R1 Q1, R2 Q2). Each exercise trains one named memory operation that everyday memory reuses — binding, discrimination, source, order, intentions, strategies, calibration, fluency — and carries a tagged transfer bet (R1 bottom line 1). A two-time-scale memory model (in-session ACT-R with a personal rate of forgetting; across-day FSRS-6) keeps every item at the edge of forgetting, and a learning-progress controller keeps every challenge dimension at the edge of ability (R3 Q1–Q2). The home screen is a surveyed town whose buildings stand for memories and rise as they consolidate; nothing punishes a missed day.

What makes it beyond existing tools (R5 Q1): no app combines memory-skill training with language learning, and none measures the learner's own memory (forgetting rate, learning efficiency, calibration, lure discrimination, prospective memory) with untrained probes.

## 2. Long-term memory coverage (R1 Q1, Q4; R0)

| Part of LTM | Status | Where |
|---|---|---|
| Semantic (meanings, facts) | Trained | Recall, First meeting |
| Associative binding (word–meaning–reading, name–face) | Trained | Recall facets, Scenes characters (names thread) |
| Episodic (events in time and place) | Trained | Scenes |
| Source (who said it, where) | Trained | Scenes; Recall in several voices; 10–20% source questions |
| Temporal order | Trained (evidence thin) | Palace order, Scenes order questions |
| Recognition vs recall; recollection | Trained | format ladder; repetition-lag foils in Twins |
| Procedural / automaticity | Trained | Flow, tracing |
| Perceptual learning (sound contrasts) | Trained | Ear |
| Prospective, event-based | Trained | Errands |
| Prospective, time-based | Partly | in-session hidden clock, weekly real if–then plans |
| Spatial memory | Trained | Palace (own routes), object location in Scenes |
| Navigation, routes | Partly | Wayfinding (2D town; the one non-language-led exercise) |
| Autobiographical | Partly | where→who→what replay in Scenes; Diary deferred |
| Metamemory (monitoring, control) | Trained | Stakes, Your experiment |
| Pattern separation | Trained | Twins |
| Interference resistance | Trained | contrast scheduling, category spreading, interim checks |
| Retrieval fluency | Trained | speed dimension, Flow |
| Consolidation, sleep | Scheduled, not trained | Sleep bridge (evening learn → morning relearn), optional quiet close |
| Personal forgetting rate | Measured, not trained | the headline meter; bet: does it fall on new material? |
| Conditioning | Left out | not a memory capacity worth training (R1 Q4) |
| Priming as a capacity | Left out | automatic; happens incidentally in reading |
| Sleep cueing (TMR) | Left out | a web page cannot stage sleep; home use harmed some users (R1 2.10) |
| Emotional memory | Left out | not an appropriate target |
| Face perception | Left out | face–name binding is in; recognising faces as faces is not trainable through language |

The transfer probes (section 8) use non-Japanese material on purpose, because transfer must be measured on untrained stimuli.

## 3. Exercises and transfer bets

Tags name the one mechanism each exercise bets on (standing rules: transfer by portfolio). "New bet" = under-tested.

| Exercise | Trains | Transfer bet (tag) | Key evidence | Adaptive dimensions | Tutorial |
|---|---|---|---|---|---|
| **Recall** | semantic + associative retrieval of words, kana and kanji in words, grammar forms, listening | answer-congruent variability: same answer, varied voice, speed, sentence frame, font, script | retrieval g = 0.50; same-answer format transfer d = 0.58; context variation helps only while retrieval succeeds (R1 2.8, R2 1.2, 1.5) | format ladder, cue strength, foils, speed, context | inline: first two items guided |
| **First meeting** | encoding of new items: hear → meaning (+picture) → say aloud → keyword image / kanji component story → interim check every 4–8 items; guess-the-compound | general strategies (mnemonics as a ramp into retrieval; forward testing) | keyword + retrieval lifted first-try success 25% → 43–59% (R2 1.6); interim tests help the next batch (R1 2.8) | intake, batch size, hint level | inline, with one worked example |
| **Palace walk** | serial order and spatial binding on the player's own routes | general strategy (method of loci) | d = 0.88 young adults, very low certainty; 4-month durability; lists start at 5, +5 per perfect run, 40 = level 8 (R1 2.1, R0) | list length, encoding time, list type | build first route (60 s), one 5-item walk |
| **Twins** | telling lookalikes apart (シ/ツ, 未/末, おばさん/おばあさん); old/similar/new; repetition-lag foils | lure discrimination — **new bet** (no study trains verbal lure discrimination and tests transfer) | 3D exploration moved lure discrimination ~0.1 (R0); repetition-lag training large on task (R1 2.7, A10) | similarity level, lag, speed | demo of each foil type, then 4 practice trials |
| **Scenes** | episodes with recurring characters in town places; delayed questions on who (source), order, exact words vs paraphrase lures, where; names | source-tagged learning + episodic replay — **new bet** | ESI raises episodic detail briefly; source training under-tested (R1 2.2, 2.4) | scene length, characters, delay, lure closeness | first scene narrated |
| **Errands** | prospective memory: hidden event cues (1–3 per 10 min), in-session time tasks with a hidden clock, cross-day errands, weekly real if–then plans with an "aid used?" check-in | explicit bridging to real intentions | PM training g = 0.54 immediate, 0.20 at 3–5 months; external aids g = 0.805 (R1 2.5) | cue salience, cue rarity, delay, number of intentions | first errand set on day 1, explained in one card |
| **Ear** | perceptual learning of vowel length, double consonants, moraic ん, pitch (height notation); identify, then say aloud | high-variability perceptual learning | HVPT pre–post g = .92 (.71 bias-corrected), plateau ~400 min; length identification +9 points in four sessions; pitch notation generalised (R2 1.5, Q2.5) | contrast type, rate, voice variation, sentence vs word | listen-and-tap demo with both answers heard |
| **Flow** | fluency: kana reading speed, conjugation, particles under adaptive deadlines; blocked first, then mixed siblings | interleaving (hybrid blocked → interleaved) | blocked→interleaved improved conjugation of new verbs d = 0.53–0.79 (R2 1.4) | deadline, sibling mix, form set | 3 untimed trials, then the clock appears |
| **Stakes** | metamemory: stake confidence on answers (score 1 − (confidence − correct)²), forecast tomorrow's recall, calibration chart | calibration training — **new bet** (transferred to untrained recognition in one study) | Carpenter 2019 via R1 2.6 | block accuracy ~75% | one card + first scored block shown |
| **Wayfinding** | routes and landmarks in a 2D town map with Japanese signs; walk a route from memory; landmark questions | spatial exploration — **new bet** (2D untested; 3D effects small and short-lived) | R0 Clemenson & Stark | route length, turns, landmark density, delay | one guided 3-turn route |
| **Diary** *(off by default)* | autobiographical replay (where → who → what) | episodic replay | uncontrolled pilot only (R1 2.2) | — | deferred (backlog) |

Features on the same board (switchable):
- **Weekly Cup** — one seeded challenge per week, identical for everyone in a level tier; share card with no answers; community layer standing in for the supervision that made home training work (R1 F7, R5 Q3).
- **Your experiment** — in the first two weeks, matched item sets learned crammed vs spaced; the player's own delayed result is revealed on day 7–14 (R2 1.8, bet 6).
- **Sleep bridge** — suggests evening new items and a morning relearn; logs whether a night fell between learning and first review (natural experiment) (R1 2.10).

## 4. Learning engine (R3 Q1–Q2, R2 Q1, Q3)

- **Item record:** one record per word, kana, kanji and grammar point; separate memory states per facet (meaning recall, form recall, listening, kanji reading, production/assembly), linked by priors and sibling rules (R3 1f). Practise each direction separately: reversed-direction transfer is only 0.22 (R1 2.3).
- **Within a session:** latency-informed ACT-R controller with α per item × learner (start 0.3 or the item prior; update after ≥ 3 presentations); re-present at predicted recall ≈ 0.88, tuned per learner in 0.80–0.94; a new item enters only when no learned item is below threshold (R3 1d, 1h; R0).
- **Across days:** FSRS-6 (21 parameters, published defaults; our own JS implementation of the published formulas) with desired retention 0.85 by default; a regularised per-user fit after ~300 cross-day reviews, adopted only if it predicts held-out reviews better (R3 1h). Judge scheduler changes by probes, not log loss (MaiMemo A/B, R3).
- **Life cycle:** criterion 1 correct recall in the first session; then next day, ~1 week, 3–5 weeks, adaptive; "secured" after correct recalls in ≥ 3 later sessions (R2 1.3, Q3).
- **Intake:** 8–12 new words per 15-min session (5–8 plus kana for beginners), lowered when next-day recall < 70%, raised when > 85%, and capped so that projected review time over the next 14 days fits the chosen daily budget (R2 Q3, R3 Q2).
- **Interleaving (owner's hunch, research-shaped):** only for lookalike and choice sets — kana and kanji twins, particles, verb forms, listening contrasts — after a blocked first meeting; 2–4 siblings mixed; 60–80% switch trials *(ours)*. Plain word lists are not interleaved, because blocking wins for word materials (g = −0.39) (R2 1.4). Category members are spread across sessions (≤ 2 per session, never adjacent) to avoid within-set confusions (R4 3.2).
- **Variability (owner's hunch, research-shaped):** from the second encounter rotate voices/rates, sentence frames and fonts while the answer stays the same; vary scene/visual context only for items ≥ 80% recent success (R2 1.5, R1 2.8).
- **Feedback:** immediate on every trial; after an error the player reproduces the answer and the item returns 4–8+ trials later; elaborative feedback (image, components, the twin it was confused with) after errors (R2 Q3, R1 2.8).
- **Challenge dimensions (outer loop):** a ZPDES-style learning-progress bandit per material × skill over format (2/4/6 options → tiles → typing → audio-only), cue strength, foil similarity (from the player's confusion log), speed (deadline from the player's median RT × 1.5 → × 1.2, only after accuracy ≥ 0.85), context variability, list length and intake; target band 0.65–0.80 per dimension, session success clamped to 0.75–0.90; one dimension steps up at a time; the player is told which moved and why (R3 Q2, R0). Option count from G = (P_target − P_est)/(1 − P_est) (R3 Q2).
- **Ratings:** Elo θ per (learner, skill) and item difficulty priors from features (frequency band, mora length, kanji count, loanword status) (R3 Q2–Q3).
- **Leeches:** ≥ 4 lapses after reaching 1-day stability, or ≥ 8 in total → re-encode (keyword image, components, audio) and contrast with its confuser; park at 8+ lapses and reintroduce later (R3 Q4, R5).
- **Answer input:** multiple choice for receptive items and first exposures; kana tiles on phones; in-app romaji → kana typing on keyboards (tolerant, diagnostic checking: は/わ, を/お, n/nn; long vowels, っ and ん are real errors with specific feedback); tracing for kana and kanji form (R4 Q4).

## 5. Progression modes (one learner record; the app says when each is right)

| Mode | What changes | When it is the right one |
|---|---|---|
| **Guided** (default, no setup) | the session composer below; retention 0.85; all dimensions adaptive | almost always; start here |
| **Exam** | successive relearning toward a date: criterion 1, then ≥ 3 relearning sessions with gaps ≈ 10–30% of the time left; retention 0.92–0.95 (R2 1.1, 1.3) | a known test or trip date with a fixed set of material |
| **Strategist** | more Palace, First-meeting strategy work, Twins and Scenes; fewer new words; strategy experiments | the goal is memory technique itself, or a strategy plateau |
| **Immersion** | more scenes and graded micro-input (read-while-listening), fewer drills; plain about the cost: input alone retains 6–18% of words vs ~39% for deliberate study (R2 1.9) | ≥ ~300 words known and drills feel dull; reading fluency matters more than new words |
| **Free play** | the player picks exercises; due reviews still offered first | exploring, or a short break from the plan |

Retention target setting: 0.80 light / 0.85 default / 0.90 thorough / 0.95 exam, with projected minutes per day shown (R3 1g).

**Guided session (15 min; 5/10/20 variants scale each phase; split per the "balance" decision, recommended memory-first):**
1. Warm start (~1 min): likely-success due items (yesterday's new words first), yesterday's forecast result, today's errand set.
2. Mixed review (~5 min): Recall with Twins trials (20–30% of recognition trials), source questions (10–20%), Stakes blocks; Errand cues hidden inside.
3. New items (~3 min): First meeting, groups of 3–4, interim check every 4–8.
4. Memory-skill module (~4.5 min; rotates via the bandit and the plan): Palace / Scenes / Ear / Flow / Wayfinding / Twins-focus.
5. Closing round (~1.5 min): re-test today's new items (long within-session lag, d = 1.63, R2 1.1), two forecasts, optional quiet close.
6. Result (≤ 30 s): headline = delayed retention ("yesterday's words: 9/11 today"), items secured, depth gained; never practice accuracy (R2 Q3).
Probes, when scheduled, open a session (2–3 min) and never interrupt a block.

## 6. Placement and continuous level estimate (R3 Q3, R4 3.6)

Three taps of self-report (scripts known, rough word count, goal) set a prior only. Total beginners skip testing and meet their first kana within 30 seconds (two-minute start). Others get ≤ 5 minutes, adaptive and skippable: (1) kana gate, ~12 hiragana + ~8 katakana, sound ↔ kana, timed; (2) vocabulary breadth over 250-lemma frequency bands, yes/no with ~20–25% of our own generated pseudowords (checked absent from JMdict and wordfreq), hits and false alarms scored separately, band moves Elo-style, run flagged unreliable if false alarms > 0.25; (3) 8–12 meaning checks on "yes" words; (4) a listen-and-fill-one-kana processing task with original items (particle or ending), which doubles as the audio check; (5) kanji recognition for the reached band. After three sessions the training data replace the placement estimate; Elo keeps re-placing continuously. Parallel item pools let placement be re-run as a probe.

Level labels are our own stages (Stage 1–5); the JLPT appears only in the guide as an unofficial, non-affiliated comparison (R4 3.5).

## 7. Plateau detection (R3 Q4)

Three levels: item (leech rules above); skill (no level-up and no θ gain beyond its standard error after ≥ 50 trials and ≥ 3 sessions at a level); learner (weekly Theil–Sen trend over 14 days or 8 sessions on items reaching 21-day stability per hour, with retained knowledge K = Σ R flat, confirmed by a two-piece vs one-piece AICc fit). Before calling a stall, rule out a ceiling, a recent change (wait ≥ 50 trials: 78% of transitions dip first), and a scale artifact. Each intervention names its cause to the player: ceiling → step up one dimension; overload → halve intake for a week and step the hardest dimension back; leech → re-encode and contrast; strategy plateau → a one-week within-person strategy experiment shown as a lab result; fatigue signature → shorter split sessions. Every intervention is logged with its reason and outcome. A plateau message carries the Chimera invite.

## 8. Measurement (R3 Q5, R1 Q3 F1–F14, Q5)

Probes are generated with alternate forms from seeds, never reuse training content, and copy no clinical test structure (R1 Q5 list).
- **Near:** N1 new-item learning efficiency + difficulty-adjusted α per material, continuous from normal training (hundreds of trials a week — the headline meter); N2 unreviewed delayed recall: 8–12 words from a held-out pool studied with a fixed protocol, never reviewed, tested at 24 h and 7 days.
- **Mid:** M1 invented-script associations (generated glyphs ↔ English words, 3–4 min with the latency model, 24-h test) — gives α on novel material, the "learning to learn" bet; M2 similar-lure recognition with our own generated visual stimuli at 5 similarity levels (continuous old/similar/new, ~4–5 min, ≥ 40 lure trials).
- **Far:** F1 embedded prospective memory in probe sessions with a different ongoing task (≥ 8 opportunities per burst, new cue each time) plus a time-based code word between days; F2 spatial-location memory on a map grid (Euclidean error, 1–2 min); F3 order and source of the player's own sessions (exploratory, not in the headline until pooled reliability exists); F4 a short weekly self-report of everyday lapses written by us (secondary only).
- **Schedule:** day 1 play only; sessions 2–6 open with one probe each (first exposure to each type unscored run-in); baseline = the next two administrations (two baselines absorb the first-retest gain, R1 F4); re-test bursts every 3 weeks with ≥ 2–3 administrations per probe over ≥ 2 days; N1 continuous. A one-line expectation rating precedes each probe run (R1 F5).
- **Meter:** per distance, burst mean vs baseline with a 90% interval from the player's own session-to-session SD, minus the expected practice effect; reads up / flat / down, and when unclear, the projected number of sessions until it will be clear (R3 5b–5c). Within-person comparisons (multiple baseline across skills; opt-in randomised delayed start of transfer-bet modules) separate training from time and probe practice.
- **Export:** one schema-versioned JSON per player (random install ID, nickname only if typed, no dates/timezone/locale unless opted in), poolable; a pooling page merges exports and computes norms, practice means and group change (R3 5c).

## 9. Game layer (no streaks; R5)

- **The town:** home is a survey plan of the player's memory town. Districts = content areas (kana harbour, word market, kanji hill, grammar line, scene quarter); each building = a group of items; its height = stability; items whose predicted recall has fallen below target show as "ready for a deep recall" (framed as opportunity, never as loss). Districts and characters unlock by mastery, not by calendar.
- **Readouts, not payments** (rewards contingent on showing up lower intrinsic motivation, d −0.36 to −0.40; informational feedback helps, d +0.33 — R5): Secured, 30-day survivors, Deep recalls (recall after ≥ 21 days), depth gained (grows with the interval survived and the difficulty overcome, so spacing feels rewarding), forgetting rate α, learning efficiency, calibration, personal bests per exercise. Counters never reset.
- **Return reasons that never punish a missed day:** yesterday's forecast result, cross-day errands, the morning relearn after an evening session, the experiment reveal on day 7–14, the Weekly Cup, new scenes when a district opens; after a break, a warm welcome-back round of likely-retained items and a priority catch-up instead of a visible pile.
- **Never:** streaks or streak freezes, hearts or lives, gems or coins, leagues, global leaderboards, guilt mascots, push reminders.
- **Weekly Cup:** seed from the UTC week and the content version; tiers by stage; share card shows tier, week, scores as a grid, the Discord link, never answers.
- **Chimera:** full welcome on first launch, one-tap version later, permanent link, end of tutorial, every share text, invites at personal bests, milestones (first 100 secured, first deep recall), plateaus and exports; never inside a block.

## 10. Content and data (R4 Q1, Q3)

- **v1 scope:** all kana (104 sound units per script + katakana extensions); 1,500 core lemmas by frequency (wordfreq re-lemmatised with UniDic, confirmed by JMdict common markers, hand-curated, situational sets inside 100–150-word bands, category members spread); ~300 kanji reached through those words, component-first (KanjiVG trees), group-then-interleave; ~40 grammar points in five stages (recognition before production, frequent plain forms recognised early); ~40 scenes with ~10 recurring characters in ~12 town places; original example sentences (~1,000).
- **Sources and licences:** wordfreq data (CC BY-SA 4.0), JMdict/KANJIDIC2/KRADFILE (EDRDG, CC BY-SA), KanjiVG (CC BY-SA 3.0 → adaptations under 4.0), pitch accent shown only where ≥ 2 of UniDic (BSD), Open JTalk (BSD) and kanjium (CC BY-SA 4.0) agree (~95% of core words). Derived data live in one data module under CC BY-SA 4.0 with a Sources screen in the app and a `DATA-LICENSES` file; code stays MIT. Third-party KANJIDIC2 index codes are dropped.
- **Verification (build time):** every sentence passes two analysers (SudachiPy, fugashi + unidic-lite) as vocabulary/reading gates (≥ 95–98% known tokens, ≤ 1 new item); readings come from JMdict plus a hand-checked override list (analysers read 私 as わたくし); TTS front-end reading must match the intended reading; an independent reviewer agent checks grammar and naturalness (analysers do not catch bad Japanese). Pseudowords and lure sets are checked by independent solvers.
- **EDRDG update duty:** a scripted refresh (download → re-derive → diff → review) run before each release on a machine with normal internet; a GitHub Actions workflow is the planned way, since this container cannot reach EDRDG.

## 11. Audio (R4 Q2)

The Android WebView (where the Claude app opens artifacts) has no speech API and browser voices are unreliable, so all audio is pre-rendered at build time with Open JTalk (modified BSD) and the HTS voice "Mei" (CC BY 3.0), peak-normalised to −1 dBFS and loudness-matched near −18 LUFS, MP3 mono. Variability comes from speaking rate and pitch/timbre settings, plus more open voices if a licence-clean one is found (to check in phase 2). The offline single file carries all v1 audio, encoded for speech at a bitrate that keeps the whole file under ~15 MB (so it also fits the 16 MiB preview limit); R4's fallback if quality suffers: the file carries kana + the first 300–500 words + ~200 sentences (~3 MB) and the web version loads the rest on demand. Browser speech is an optional extra only, after a one-tap check. Build-time checks: reading match, no clipping, loudness ±2 LU, rate 5.5–8.5 morae/s; the owner spot-listens to a 2% sample.

## 12. Visual concept

- **Idea:** a surveyor's plan of the player's memory — a precise town map in the manner of a cadastral survey sheet: parcels, contour lines for stability, a tide line for forgetting, grid references, a scale bar in days. The lab instrument is the survey; the game is building and keeping the town.
- **Palette:** survey-paper white `#FFFFFF` (dark: night survey `#0E1A24`), ink `#1B2129` / `#E9EEF2`, tide cyan `#2A9FD6`, survey vermilion `#E0452B` (actions, marks), contour sepia `#9A7B5B` (lines only).
- **Type:** an embedded subset of an OFL grotesk for Latin and tabular numerals; system Japanese fonts with `lang="ja"` on every Japanese node; Mincho and Gothic both used as a variability dimension.
- **Avoids:** mascots, flame or streak counters, gem or coin shops, hearts, confetti bursts, cherry blossoms/torii/rising sun/kawaii stock, purple gradients, leaderboards, progress rings on every card.
- Timed stimuli stay clean: nothing decorative moves while an item is on screen.

## 13. Architecture (fixed by the playbook)

- Plain JavaScript classic scripts on one global namespace; no ES modules, no fetch of local files, no required service worker. `tools/build` inlines everything into one self-contained HTML file that runs from `file://`, GitHub Pages, a sandboxed `srcdoc` preview and phones; the Pages build may load audio packs as classic script files on demand.
- Layout: `src/core` (rng, time, store, util), `src/engine` (memory models, composer, bandit, Elo, placement, plateau, probes, scoring — pure, no DOM, Node-tested), `src/content` (generated data modules, CC BY-SA 4.0), `src/ui` (shell, router, components, town), `src/ex/<exercise>` (one folder per exercise), `tools/content` (Python build pipeline), `tests/unit`, `tests/e2e`, `tests/sim` (simulated learners).
- Storage: versioned schema with forward-only migrations; guarded load and import; two-tab merge by ID with a revision counter and a merge rule per field; derived totals rebuilt after a merge; save as each answer lands and on `visibilitychange`; an interrupted session recovered once at boot; quota warnings and a lasting "not saved" state; old code never overwrites newer data.
- One active-time clock for every reported minute; pauses on hidden tab and idle input; stimulus onset stamped from the animation frame that shows it; no saves or re-renders during a timed stimulus.
- Phones from 360 px, 44 px targets, every scored item fits 360×640 and 640×360 without scrolling (enforced by a test); keyboard and touch everywhere; dialogs trap focus; reduced motion respected; colour never the only cue.
- Playtest mode in test builds (fun/clarity/difficulty taps after each exercise, a note button on every screen, Copy playtest report, reports saved to the test page's database); behind a setting, off by default at release.
- File saves through one helper (artifact `downloads` capability, Blob link, Copy fallback). No `alert`/`confirm`/`prompt`.

## 14. Deliverables

1. Repository mighty-iq/long-term-memory-trainer, ready for GitHub Pages (`main` serves the root).
2. Single-file offline HTML in `dist/`.
3. PDF guide (HTML → headless Chromium, two passes for the contents; CC BY-SA 4.0; references with clickable links; UTC metadata; credits the Chimera community).
4. Discord announcement under 2,000 characters.
5. Build log in the project and playbook lessons merged.

## 15. Milestones (phase 2–3) and acceptance checks

| # | Milestone | Owner(s) | Acceptance check |
|---|---|---|---|
| M0 | Scaffolding, contracts (`docs/dev/CONTRACTS.md`), build, test harness, CI, privacy hook | lead | unit runner green; built page loads from file://, srcdoc, http and at 390×844; CI green |
| M1 | Engines: FSRS-6, ACT-R controller, facets, composer, bandit, Elo, format/intake controllers, plateau detector, placement scorer, answer matching, calibration scoring, probe generators | builder E | unit tests; 200 simulated learners × 60 days per mode: retention within ±5 points of target, no runaway backlog, plateau detection ≥ 90% within 800 answers on planted stalls; generators checked by independent solvers over ≥ 10,000 seeds; shortcut responders near chance per level |
| M2 | Content pipeline: words, kanji, components, strokes, accents, pseudowords, twin sets, grammar, sentences, scenes, audio, data modules, DATA-LICENSES | builder C (+ authoring and review agents) | every reading matches JMdict/override; analyser gates pass; reviewer agent passes grammar; accent shown only on ≥ 2-source agreement; audio checks pass; generators reproducible (`--check`); sizes within budget |
| M3 | Shell, storage, audio player, input widgets (tiles, romaji typing, tracing), Chimera pop-up, settings, export/import, playtest mode | builder S | browser tests desktop/phone/sideways, light/dark, srcdoc, storage blocked, two-tab merge |
| M4 | Core exercises: Recall, First meeting, Twins, Stakes, Flow, kana path, placement-lite → **first playable build to the owner** | builder X1 | fresh-player agent plays each correctly within 2 minutes; no-scroll test; 30-minute automated run |
| M5 | Memory-skill exercises: Palace, Scenes, Errands, Ear, Wayfinding | builder X2 | as M4; route and scene generators solver-checked; audio timing check |
| M6 | Town, readouts, unlocks, Weekly Cup + share card, experiments, welcome-back, results | builder G | journey test over simulated days; no streak-like element (asserted by test); share text carries the link |
| M7 | Full placement, modes, retention setting with workload preview, plateau messages | builders E + S | simulated placement accuracy; each mode's simulation; plateau messages name cause and change |
| M8 | Probes, schedule, meter, export and pooling page | builder M | simulated players: a 0.4 SD N1 gain reads "up" within ~3 weeks of near-daily play; probes share no items with training (test); alternate forms equated |
| M9 | Integration, long runs, phones, accessibility, performance, size | lead + builders | all suites green on the merged build; single file ≤ ~15 MB; frame timing on software WebGL-free UI at 4× CPU throttle |
| M10 | Independent reviews (code, play-through, claims vs code, item validity, texts, accessibility) and fresh-player tests; fix rounds | reviewers, then original builders | all findings resolved or logged |
| M11 | Guide, announcement, release checklist page, release candidate → owner's yes → merge to `main` | lead | verification table for every fixed requirement and every BRIEF instruction |

## 16. Verification

Follows the playbook's verification section: Node unit tests for engines; independent solvers; shortcut-responder bounds per level and per combination, also for a single low-variety simulated player; simulated learners for every mode; Playwright on Chromium at 1366×768, 390×844 and 640×360, light and dark, `srcdoc`, storage blocked; long automated play-throughs; two-tab run on an http origin; cross-screen journey test over simulated days; fresh-player agents per exercise group at phone and desktop sizes; independent reviewers; privacy check before every push; the PDF opened page by page with links checked.

## 17. The owner's hunches: kept, changed, dropped

- **Kept:** long-term memory trained *through* Japanese — nearly every part of LTM can use Japanese as its material (section 2); strong progression (two-time-scale memory model + learning-progress controller + five modes); ask the level, then keep measuring it (self-report prior → ≤ 5-minute adaptive placement → continuous Elo); real game feel (the town, readouts, Weekly Cup).
- **Changed — interleaving:** used for lookalikes and choices (kana/kanji twins, particles, verb forms, sound contrasts) after a blocked first meeting; not for plain word lists, where blocking wins (g = −0.39; R2 1.4).
- **Changed — variability:** the answer stays the same while voice, speed, sentence, font and script vary; scene/visual context varies only once a memory is secure, because variation hurts while recall still fails (R2 1.5, R1 2.8).
- **Changed — "train every part":** most parts are trained; consolidation is scheduled and forgetting rate is measured rather than trained; five parts are left out with reasons; one exercise (Wayfinding) is led by space rather than language, and the transfer probes use non-Japanese material on purpose.
- **Dropped:** nothing from the brief; the Diary exercise is deferred to the backlog.

## 18. Gaps in the brief and the defaults chosen

Session length 15 min (5/10/20 options); audio pre-rendered with an open voice (the Claude app's Android WebView has no speech API); speaking practised by saying aloud with self-check (no microphone, no cloud speech); handwriting as tracing (kana, kanji form) with an opt-in writing track; romaji only as a typing method and a fading first-week crutch; standard Tokyo Japanese, polite forms produced first and plain forms recognised early; v1 scope as in section 10; the offline file carries all v1 audio; own stage names instead of exam levels; no notifications (no server); future languages as content packs on the same engine; dictionary data in a separately licensed data module with a release-time refresh.

## 19. Decisions for the owner (decision board)

1. **Name** — recommended: Machi (町, "town"; also 待ち, "waiting" — the spacing that makes memories last). Alternatives: Kura (蔵, storehouse), Tidemark.
2. **Look** — recommended: survey-sheet town (section 12). Alternatives: tree-ring lab, specimen archive.
3. **Balance per session** — recommended: memory-first (~40% memory-skill modules, ~60% Japanese core). Alternatives: balanced (~25/75), Japanese-first (~10/90).

## 20. Papers not opened in full (ranked by how much the design leans on them)

1. Nakata (2016), IRAL, doi:10.1515/iral-2015-0022 — answer-format ladder (R4 flag 1).
2. Jennings & Jacoby (2003) and Jennings et al. (2005) — original repetition-lag recollection-training schedule for Twins (R1 flag); meanwhile Stamenova 2014's settings.
3. Chen et al. (2015) — implementation intentions and prospective memory (R1 flag); dose of if–then plans in Errands.
4. Kim & Webb (2022), Language Learning, doi:10.1111/lang.12479 — spacing moderators for L2 (R2 flag 1).
5. Mori & Nagy (1999); Mori (2003) — inferring kanji-compound meanings (R2 flag 9); the guess-the-compound bet.
6. Shport (2011) dissertation — pitch-accent training (R4 flag 2).
7. Carpenter & Mueller (2013), Memory & Cognition — blocked vs interleaved for spelling-to-sound rules (R2 flag 5); kana order.
Closed by the lead with open copies: Dresler 2017, Wagner 2021, Clemenson & Stark 2015, Clement et al. 2015, Sense et al. 2018 (R0).

## 21. Backlog for the next version

`docs/dev/PLAN-v1.1.md` (created at the first deferral): Diary; a 3D exploration module; more open voices; IME mode for intermediate players; a second language pack.
