# Machi v1.1 — plan (approved 2026-12-10 15:17 UTC)

Written 2026-12-10 14:30 UTC; approved by the owner's go at 15:17 UTC with the recommendations (no board answers yet; the look and voice stay open until they become expensive to change, then the recommendation is taken and the owner is told). Research: `docs/research/R6-ux-structure.md` (UX rules, audit, information architecture), `R7-game-feel.md` (game feel, rewards and learning, "I don't know"), `R8-japanese-tts.md` (voices, encoding, licences). Deferred items: `PLAN-v1.2.md`. After the go this file becomes the approved plan; the milestone list at the end is the checklist.

## 0. Priorities

The project's goals come first (the standing bar: fun, fast progress, plateau-breaking, transfer by portfolio, progression modes, measurement, a two-minute start). Community feedback is input, not a requirement: an item enters v1.1 only where it serves those goals, in the form the evidence supports. The three community points pass that test: better speech serves learning and transfer (talker variety, natural input) as well as fun; "I don't know" serves honest scheduling and cleaner placement (R7 §7.1), which is why it goes everywhere it helps and nowhere it would cost learning or measurement; the liked engine stays. Where a request and a goal pull apart, the goal wins and the plan says why (example: accent-exact voices stay on words and pitch drills even if a neural voice sounds nicer there).

## 0b. Concept

v1.1 keeps Machi's engine (spaced, context-shifting recall; stories; untrained probes) and changes how it feels, sounds and reads. The game layer pays only for memory that lasts: a right answer glows for a moment, the big celebrations come between blocks and at the end of a session, and the town's windows light up as words start coming back by themselves, so the reward and the measurement are the same picture. Nothing punishes a miss or a missed day. A real multi-voice cast replaces the single synthetic voice, and the screens follow the standard usability rules: four tabs, one main button per screen, a visible goal in every session, plain words.

Why these choices (from the notes):
- Effects tied to success raise felt competence; the same effects firing regardless of success lower it (R7 A1). Juice goes on the right answer only, after the verdict, never near a stimulus (R7 P1–P2).
- A reward shortly after studying helped memory a week later, graded and helped by rest (R7 D1–D3). Block wraps and a short calm beat after them carry that bet; it is new for language items and gets a within-person experiment.
- Feedback after a miss drives learning (R7 E1–E2), so a miss or "I don't know" gets the calmest, richest screen: the answer, its sound and scene, one reproduction.
- Talker and speaking-style variety helps L2 word learning, while pitch or loudness variety does not (R2, Barcroft & Sommers line). v1 varied one voice by pitch; v1.1 casts several real voices.
- Hidden navigation is the least discoverable, a tab bar with 3–5 destinations is the standard, and status must stay visible (R6 §1).

## 1. Work packages

### A. Voice and sound (community: "the audio sounds bad")
- Default cast (owner chooses by ear on the board): kana, words, Ear pairs and probe words stay on Open JTalk with dictionary pitch accent, voiced by **Tohoku F01** (CC BY 4.0; four speaking styles) and Mei (CC BY 3.0); sentences and story lines move to **Supertonic 3** neural voices (model licence BigScience OpenRAIL-M; output not claimed by the licensor; credited as machine-generated). Each recurring story character keeps one voice; Scene-shift sentence frames rotate voices (talker variety).
- Gates in the build: every neural clip passes an open-vocabulary recogniser round trip (Whisper small, from npm, hash-pinned); every cast voice passes a per-voice gate; neural sentence clips are compared with the Open JTalk accent pattern and the worst fall back to the accent-exact voice; a clip that fails any gate falls back too. Licence ledger and credits are generated from the manifest (R8 §3).
- Encoding: −16 LUFS (−1.5 dB ceiling), 70 Hz high-pass. Website packs: 48 kbps for sentences and stories (32 kHz for neural), 32–40 kbps for words. The offline single file keeps every clip except the echo story lines at compact bitrates to stay ≤ 30 MiB (R8 §5).
- Sound effects: synthesised in Web Audio (no recorded assets), one pentatonic scale, ducked under speech and never started while a Japanese clip plays, own volume slider; 10–15 ms vibration on success where the browser supports it (not iPhone Safari).
- Accept: all gates pass on the release build; loudness within ±1 LU; single file ≤ 30 MiB; owner's ear check on the release checklist.

### B. "I don't know" (community request; R7 §7)
- Offered: kana gate, placement meaning/listening/kanji checks, every practice choice trial (`M.ui.choice`), Twins, typed recall (existing "Don't know" unified), Weekly Cup. Not offered: First-meeting guesses (they are predictions that help memory), Stakes (calibration needs a committed answer), Sparks and probes (formats stay fixed so baselines stay comparable).
- Scoring: kana gate counts IDK as not correct and ends a script's part as soon as a pass is impossible; placement checks switch to formula scoring (R − W/(k−1))/n, equal to v1's value when nobody taps IDK; practice IDK = a miss for FSRS and ACT-R, Elo without the guessing floor, Twins raises the pair's miss weight.
- Feel: one quiet full-width button, key 0; "Here it is" reveal with the answer's sound and scene, no red, no ✕, no sound effect; IDKs are never counted on screen or shared.
- Accept: unit tests for each scoring path (formula score equals v1 with zero IDKs); gate stops early for a non-reader; a sims responder that answers IDK honestly keeps retention at target.

### C. Navigation and screens (UX rules; R6 §2–§4)
- Four tabs: **Today** (one Start button with minutes, at most three cards: Cup, cues or moments, continue), **Town** (the town, four headline numbers, meters strip, milestones, personal bests, share card), **Play** (exercises grouped by what they train, plain names, one filled button), **You** (training settings, look, sound, backup, experiments, pooling, sources, the permanent Chimera link). Bottom bar on phones, left rail from 900 px; hidden inside a session, placement and the Cup. First-day players see the tabs after their first results.
- Every session shows "step n of m" and minutes left; each exercise names its length in its intro; Drift and story radio show an end.
- Results: three headline numbers, the next step pinned low, engine lines under "See details", a plain reason when a check did not count.
- Copy pass with a ban list (lookalike as a noun, stake score, organic as a bare noun, secured, deep recall, surveyed, tier, engine phrasing); `src/app/plain.js` stays the single place for player wording; a CI scan fails on banned words in the shell, like the no-streak scan.
- Smaller fixes from the audit: first-launch town card, meters "not enough data yet: n more sessions", settings split one level deep, explainers that show before they tell, stale feedback line cleared, confidence row visible in advance, toast and captions never over controls, pop log enabled with its reason, primary action in the lower-centre band.
- Accept: fresh-player agents reach a correct first answer within two minutes at 390×844 and 1366×768 and find every exercise from Play; axe 0 violations; the 360×640 no-scroll test stays green; journey test over 30 simulated days passes with the new routes.

### D. Game layer (R7 §2–§4)
- Answer pop on real success only, ≤ 400 ms on the answer itself, graded by the memory event (fast and sure; back after a week; back after three weeks; first time it came back by itself), with a short Japanese cheer and its gloss on the biggest ones.
- Block melody: each right answer plays the next note of a short phrase; a miss or IDK plays nothing and never resets it; the phrase resolves at the block end.
- Block wrap (≤ 5 s: one headline, depth points counting up, windows lighting) and a calm beat (≤ 5 s, skippable) after every block; session finale (≤ 30 s, skippable) with the town, the headline retention number, at most one card reveal, the share card, and "next time" (never "one more round"). New bet: the wrap as a consolidation tag; tested as an arm in Your experiments (blocks with and without a wrap, next-day recall, the v1 switching rule).
- Depth points pay only for memory events (recall after a gap, first time a word comes back by itself, a similar pair told apart, a first-ask spark right); never for trials, minutes or visits; shown between blocks. Levels unlock town styles, story series, themes and Scene-shift fonts. Returning v1 players get points computed from their own history.
- Memory cards: one per word that comes back by itself, with its scene, the places it came back and the day it was met; a rare finish after 60+ days; the finish style varies; finite, earned, nothing to buy, at most two animated reveals per session.
- Quest board: three slots drawn from the plan's needs; the player picks; slots never expire.
- Companion: one story character as a flat 2D figure with a few expressions, one short line per block at most; never in reminders, never sad about absence, never comments on misses.
- Weekly Cup: as v1 (a replay of last week's Cup was deferred to v1.2 on 2026-12-10 19:23 UTC: missing a week already loses nothing but the share card).
- Calm mode and Drift: no melody and no wraps; reduced motion keeps colour, text and sound.
- Accept: tests that a miss or IDK triggers no effect, no motion runs while a stimulus or a reveal is on screen, effects stay within budget, points come only from memory events, quests never expire; sims show the scheduler unchanged by the game layer; the shell scan also bans hearts, lives, energy, combo and streak wording.

### E. Look (owner chooses on the board; recommended Lantern Town)
- Lantern Town: evening in the player's memory town; every word that comes back by itself lights a window; night by default with a day theme. Palettes and type per R7 §5 with contrast ≥ 4.7:1; display type from OFL fonts self-hosted from npm, Japanese display text subset at build time; learning items stay in legible Gothic and Mincho faces (Scene shift). Alternatives on the board: Pocket Quest (pixel RPG), Signal Lab (lab instrument).
- Accept: phone and desktop screenshots of every screen in both themes reviewed; axe 0 violations; reduced motion honoured; fonts carry their licence files; size budget kept.

### F. A faster personal readout (standing measurement rule) — Sprint dropped after simulation
- Sprint (invented symbols, ~40 s per session, recalled at the session end) was simulated before building (`tests/sim/sprint_quick.py`, 2026-12-10 15:24 UTC): a 0.4 SD gain read "up" by day 21 for only 16–21 % of simulated improvers at 4–8 items per session, 35 % at 30 items (about 3 minutes per session), 48 % in the most favourable case, while even a lenient two-look rule gave 20–25 % false "up" over 8 weeks. It cannot meet the target at an acceptable cost, so it is out of v1.1.
- v1.1 instead makes the wait honest and visible (meters: "not enough data yet: n more sessions", the expected first reading around week 6 for a daily player). Measurement sensitivity moves to v1.2 with two directions to simulate: a longer fixed delay for the first recall of new words (more information per item where forgetting rates differ) and a person-level rate-of-forgetting estimate from all training trials.

### G. Content
- Story echoes: short extra stories so a new word meets at least three other stories within about ten days (v1: 27 of 1,500 words); bands 1–3 first; every new line gets an independent native-level review.
- Keep this word: a button on words first met in a story adds them to the player's items.
- Deferred by default (owner can switch on): sentence-level Ear pairs, English micro-stories with Japanese words for players under 150 words, sound cues.

### H. Release
Guide PDF updated (new screens, rewards and why, voices and credits; the claim checker extended); README and announcement under 2,000 characters; release checklist page; build log and playbook lessons in the project.

## 2. Owner's hunches: kept, changed, dropped
- Kept: more game and a "dopamine" feel, in the form the research supports: celebrate real success, big moments between blocks, collections and unlocks. Apply the UX rules: kept in full. Interleaving and variability: kept; v1.1 adds talker variety. "I don't know": kept and widened from the kana check to every practice choice and the placement checks.
- Changed: v1's "no mascots" becomes one quiet companion (2D characters raised self-efficacy and interest by about .3, R7 C1–C2). The standing default "research-lab instrument" look gives way to the gamey look the owner asked for; Signal Lab keeps that option on the board.
- Dropped: per-trial points, combos that break, hearts or lives, timers as pressure, leaderboards, daily rewards, confetti on every tap, loot boxes (R7 §4). "I don't know" stays out of First meeting, Stakes, Sparks and probes, for the reasons in B.

## 3. Defaults chosen where the brief is silent
- Offline file: every clip at compact quality except the echo story lines, which play as text there (≤ 30 MiB); the website streams the higher-quality packs.
- Night theme by default; a day theme in You; reduced motion honoured.
- Vibration on success only, where supported.
- v1 saves migrate forward; depth points and cards are computed from each player's own history.
- Tabs appear after the first results; tested with fresh players at both sizes.
- The companion is one of the existing story characters.

## 4. Decisions for the owner (board)
1. Look: Lantern Town (recommended), Pocket Quest, Signal Lab — shown as screens and in the sketches.
2. Voice: neural sentences and stories with accent-exact words (recommended, listen first), several classic voices only, or the classic voice fixed.
3. Keep or drop each work-package card; rate the three sketches (block melody, block wrap with calm beat, memory-card reveal).

## 5. Sources not opened (ranked by how much v1.1 leans on them)
1. Supertonic 3 licence text (BigScience OpenRAIL-M) on Hugging Face — read only as a summary; the voice decision leans on it.
2. Stoeckel, Bennett & McLean 2016 (IDK in vocabulary tests) — placement IDK scoring.
3. Kornell, Klein & Rawson 2015; Kornell, Hays & Bjork 2009; Vaughn et al. 2017 — IDK costs little when feedback follows (supported by an opened source).
4. Sundararajan & Adesope 2020 — gamification effect sizes (a press release read).

## 6. Builders (after the go; contracts first, at most three at once)
- Audio: `tools/content` voice pipeline, gates, packs, ledger (long renders under the machine-wide lock).
- Shell: router and tabs, Today/Town/Play/You, results, progress bar, copy pass, settings split, IDK in `M.ui.choice` and the gate.
- Game: pure engine (`src/engine/game.js`: points, levels, unlocks, quests, cards; Node tests), juice layer and synth, companion, theme tokens and town redraw.
- Later: Sprint (sims first), story echoes (content + native review), reviewers who did not build, fresh players.

## 7. Milestones (acceptance checks in §1)
- [ ] M0 Contracts, theme tokens, router plan; board answers saved
- [ ] M1 IDK + kana gate + placement scoring
- [ ] M2 Tabs, Today/Town/Play/You, progress bar, results, copy scan
- [ ] M3 Voice pipeline and gates; first re-rendered bands
- [ ] M4 Game engine + juice layer + look; first playable test build sent to the owner
- [ ] M5 Content (echoes, keep-this-word); Sprint dropped after simulation (§1F)
- [ ] M6 Full re-render, integration, journey and sims
- [ ] M7 Reviews, fresh players, fixes
- [ ] M8 Guide, announcement, release checklist; the owner's yes
