# R2 — Learning science for fast L2 acquisition and durable retention (Japanese for English speakers)

Research agent R2, phase 1. Started 2026-12-03 20:10 UTC. Notes in my own words; numbers as the sources give them.
Read-level tags: `[full text]` = the full text was fetched and its methods/results queried with targeted questions
(mostly through a summarising fetch tool, so not line by line; partial reads are marked "first N%");
`[abstract only]` = abstract or abstract-level summary; `[secondary: X]` = reported by source X, original not opened. Where I add background that
I did not re-open this session, it is tagged `[not opened this session]` and listed under Flags if a decision
depends on it.

Status: complete for phase 1 (2026-12-03, ~21:00 UTC). 25 web searches used. Companion notes: R1 (LTM components and
transfer), R3 (schedulers, adaptivity, measurement), R4 (content, licences, audio), R5 (apps, gamification) — this
file covers the learning science of fast L2 learning and its Japanese specifics; scheduler maths is R3's.

---

## 1. Answers

### Q1. Mechanisms (effect sizes, boundary conditions, dose)

#### 1.1 Spacing

**Findings**
- Cepeda et al. 2006 (Psych Bull; 317 experiments in 184 articles, 839 assessments) `[full text, first ~65%]`: spaced beat
  massed in nearly all comparisons (only 12 of 271 showed no or a negative effect). The best inter-study interval
  (ISI) grows with the retention interval (RI): under a minute for RIs under a minute, a month or more for RIs of
  six months or more. Across long-retention studies, distributed practice improved retention by about 15 percentage
  points on average. Expanding vs fixed ISIs: only 22 comparisons / 8 effect sizes, conflicting, no firm support;
  the authors explicitly warn that software schedules built on expanding-interval assumptions rest on weak data.
  Only 4% of comparisons used RIs over a month; ~85% of data are from young adults.
- Cepeda et al. 2008 (Psych Sci; N = 1,354 online adults, 32 obscure facts, gaps 0–105 days, RIs 7/35/70/350 days)
  `[full text]`: optimal gap for recall = 1 day at RI 7 (14% of RI), 11 days at RI 35 (31%), 21 days at RI 70 (30%),
  21 days at RI 350 (6%; fitted optimum 23 days, 7%). Benefit of the optimal gap over a zero gap in recall, as the
  paper reports it in percent: 10% (RI 7), 59% (RI 35), 111% (RI 70), 77% (RI 350); recognition 1%, 10%, 31%, 60%.
  **Asymmetry**: accuracy rises steeply up to the optimum and falls gently after it, so a gap that is too short
  costs far more than one that is too long.
- Latimier, Peyre & Ramus 2021 (Educ Psych Rev; 29 studies) `[abstract only]`: spacing out *retrieval* practice
  vs massing it, g = 0.74 (39 effect sizes); expanding vs uniform spacing, g = 0.034, not significant (54 effect
  sizes). The only moderator reported in the abstract: the more retrieval exposures, the more expanding tends to
  beat uniform. CI and N not on the page I could open.
- Kim & Webb 2022 (Language Learning 72(1), 269–319; 98 effect sizes, 48 experiments, N = 3,411) `[abstract only]`:
  spacing has a "medium-to-large" effect on L2 learning (numeric value not in the abstract — see Flags). Shorter
  spacing equals longer spacing on immediate posttests but is worse on delayed posttests; equal and expanding
  spacing are statistically equivalent. Six moderators explained variance: learning target, number of sessions,
  type of practice, activity type, feedback timing, retention interval. Kim's thesis (Western University) adds two
  experiments: spaced > massed on 2-week delayed tests for flashcards, fill-in-the-blank and sentence-production
  activities, with no difference on immediate tests for sentence production `[abstract only]`.
- Serrano 2022 (SSLLT 12(3), narrative review of 47 L2 studies) `[full text]`: within-session spacing reliably helps
  L2 vocabulary (e.g., Nakata 2015, 128 Japanese students, 33 word pairs, four repetitions: spaced > massed); lag
  effects across sessions are inconsistent for vocabulary; for grammar, delayed receptive tests favour spacing but
  productive measures often show no difference or a *short-lag* advantage (Suzuki 2017: 3.3-day > 7-day lag for
  accuracy); for speaking fluency, massed task repetition helps but too much repetition backfires. At programme
  level, *intensive* courses often beat thinly spread ones (confounded by hours in some studies).

**Boundary conditions**
- Benefits are largest at long RIs and on recall; small at a 1-week RI (+10% in Cepeda 2008).
- Spacing helps less (or reverses) when the gap is so long that the item is forgotten and the review becomes a fresh
  study trial without retrieval (see 1.2 on initial success); this is why adaptive scheduling targets a retrieval
  probability rather than a fixed gap.
- For skills (conjugation fluency, speaking), short lags and some massing within a session look fine or better.

**Design recommendation**
- Schedule per item on predicted recall (R3's model) rather than on a fixed expanding ladder; the shape of the
  ladder matters little (g ≈ 0.03), the gap length relative to the retention goal matters a lot.
- When unsure, err long, not short (asymmetry). Never re-show an item in the same session immediately: put at least
  several other trials between two presentations (suggested floor: 4–8 intervening trials or ~1 minute; L2
  within-session spacing evidence is solid, the exact lag number is my choice).
- First cross-session review the next day (after sleep), then about 1 week, then about 3–5 weeks: this matches the
  10–30% gap/RI band for the 1–3-month horizons the app measures. For probes at 1 week, a 1-day gap is optimal.
- Grammar and conjugation drills: allow shorter lags (1–3 days) and a few massed repetitions inside a session for
  fluency; keep spaced retrieval for meaning and form.

#### 1.2 Retrieval practice

**Findings**
- Rowland 2014 (Psych Bull; 61 studies, 159 effect sizes) `[full text, first half]`: overall testing vs restudy
  g = 0.50 [0.42, 0.58], I² = 84%; in the high-exposure subset g = 0.66. Initial format: cued recall g = 0.61,
  free recall 0.29 (0.81 in high-exposure set), recognition 0.29 (0.36). Final format: recognition finals show
  the smallest benefit (0.31). Feedback: g = 0.73 with feedback vs 0.39 without (k = 52 vs 107); delayed feedback
  1.38 (k = 6) vs immediate 0.66 (k = 46), flagged by the author as tentative. **Initial success** (no-feedback
  studies): ≤50% correct g = 0.03, 51–75% g = 0.29, >75% g = 0.56. RI ≥ 1 day g = 0.69 vs < 1 day 0.41. Paired
  associates (the format of vocabulary cards) g = 0.59. Conclusion: effortful retrieval contributes; elaboration
  accounts get limited support.
- Racsmány, Szőllősi & Marián 2020 (Mem Cogn; 36 Swahili–Hungarian pairs, N = 84 over 3 experiments, 6 practice
  cycles, 7-day RI) `[full text]`: with one initial study exposure, practice recall was ~25–29% and the testing
  effect *reversed* once feedback was given at final test; with three or six exposures (practice success 66–81%),
  the testing effect was large (d = 1.33 and 1.71 on the first final test; 61% vs 28% recall in Exp. 3) and
  persisted. Lesson: retrieval practice pays off when the learner succeeds often enough during practice.
- Kubik & Opitz 2024 (Cogn Res; artificial language, N ≈ 96, two-option cloze retrieval vs restudy, no feedback)
  `[full text]`: restudy led at 5 minutes (d = 0.47), retrieval led at 1 week (d = 0.48) on grammaticality judgments
  of *new* sentences — retrieval practice of sentences helped later judgments about unseen sentences (rule
  learning), though overall reliance on rules was small.
- Rivers, Northern & Tauber 2025 (Educ Psych Rev, open access, 2 experiments) `[abstract only]`: overt (typed)
  retrieval beat covert (silent) retrieval, especially for longer definitions; both beat restudy; covert retrieval
  was more time-efficient.
- Huang, Cao, Wang & Liu 2025 (Behavioral Sciences 15(11):1540; 108 Chinese–English bilinguals; 60 Swahili–Chinese
  pairs on computer flashcards with feedback vs time-matched restudy; 3 vs 4 rounds; cued recall 30 min later on paper
  or screen) `[full text, read in the browser: abstract, method, results]`: retrieval beat restudy, and the gap grew
  with rounds (3 rounds: .50 vs .354; 4 rounds: .739 vs .519); no difference between paper and screen tests. Its
  review reports that within one session 5 or 7 retrievals beat 1 or 3 (Nakata 2017) and that 6-minute gaps between
  retrievals beat 1-minute gaps (Pyc & Rawson 2009) `[secondary: Huang et al. 2025]`. Short (30-min) delay only.

**Boundary conditions**
- Low success during practice (≤50%) wipes out the benefit; feedback then matters most.
- Recognition (multiple choice) practice gives roughly half the benefit of recall practice.
- Benefits grow with delay; at short delays restudy can look as good or better — which feeds learner illusions (1.8).

**Design recommendation**
- Default practice format = cued recall with immediate correct-answer feedback on every trial. Use recognition
  (choice among options) only as a scaffold for brand-new or failing items, and move each item to recall as soon as
  its success rate allows.
- Keep practice success in the ~75–90% band per session (more initial exposures or easier cues for items below it;
  harder formats/longer gaps above it). This doubles as the "edge of ability" rule for the retrieval dimension.
- Overt answers (typed kana/romaji, tile assembly, spoken) for production; self-graded "reveal" recall is acceptable
  for speed on simple meaning recall, but require overt production at regular intervals because covert self-grading
  inflates success.

#### 1.3 Successive relearning

**Findings**
- Dunlosky, Greve & Badali 2023 (practitioner chapter, APA Div. 2 e-book) `[full text]`: the procedure = in each
  session, test every item until it is recalled correctly once (correct items drop out, missed items go back into
  the stack); repeat in later sessions at least a day apart; studies used ≥3 sessions; suggested plan = initial
  learning + about three relearning sessions ~2 days apart; stacks of 6–8 concepts (8–10 for long definitions).
  Reported outcomes: >60% vs <20% recall of course concepts 24 days later vs self-study (Rawson et al. 2013);
  ~10% exam gains (Janes et al. 2020); Higham et al. 2022 (time-matched, large course): better recall of practised
  terms at 42 and 68 days, minimal benefit on new/transfer questions, and students came to rate it as more effective
  and less anxiety-provoking after using it. Efficiency: first relearning session ~15 min vs 30–40 min initial
  learning for 8–10 long definitions; the next one <5 min. The optimal number of sessions for very long retention is
  explicitly unknown.
- Vaughn, Dunlosky & Rawson 2016 (Mem Cogn 44, 897–909; Swahili–English pairs; initial criterion 1–7 correct
  recalls; relearning sessions one week apart, each to one correct recall) `[abstract + results summary, publisher
  page]`: the advantage of a high initial criterion shrank from partial η² = .34 (session 2) to .11 by sessions 4–5
  (Exp. 1) and was small and non-significant at a one-month test (η² = .08, Exp. 2). Criterion-1 items with three
  relearning sessions reached ~72% recall after 8.5 total trials, whereas criterion-7 items (9.1 trials in session 1)
  reached only 29% one week later. Extra trials in the first session are an inefficient use of time when relearning
  follows.
- Higham, Fastrich, Potts, Murayama, Pickering & Hadwin 2023 (Educ Psych Rev 35:98; 40 Swahili–English pairs, three
  practice sessions 2 days apart, online samples) `[full text, first 75%]`: without per-item memory ratings,
  spaced retrieval beat spaced restudy (0.65 vs 0.55, dz = 0.44); when learners rated their memory on each trial,
  restudy *beat* retrieval (dz = 0.36) — rating reactivity. Overt vs covert retrieval did not differ here (dz = 0.09).

**Boundary conditions**
- Gains are biggest for the exact items practised; transfer to new questions is small (Higham 2022 via the chapter).
- Self-scoring errors (learners marking wrong answers as right) drop items too early; overt answers make scoring
  honest.
- Per-trial confidence/memory ratings during practice may change what works (Higham 2023); use them sparingly.

**Design recommendation**
- Make successive relearning the backbone of each item's life: new item → learn to **one** correct recall in the
  session (not three or more) → relearn in ≥3 later sessions at growing gaps (1 day, ~1 week, ~3–5 weeks), each to
  one correct recall, with failed items re-queued later in the same session.
- Treat "relearned to criterion in 3+ spaced sessions" as the app's definition of a learned item ("secured"), which
  is also a clean, honest progress unit to show players.
- Ask for confidence only on a sampled subset of trials (e.g., for hypercorrection and calibration training, 1.7 and
  1.8), not on every trial.

#### 1.4 Interleaving

**Findings**
- Brunmair & Richter 2019 (Psych Bull; 59 papers, 238 effect sizes, N = 8,466) `[full text, first 85%]`: overall
  g = 0.42 [0.34, 0.50] (trim-and-fill corrected 0.29 [0.20, 0.38]). By material: paintings 0.67, naturalistic
  photos 0.35, maths tasks 0.34, expository texts n.s., **words −0.39 [−0.64, −0.14] (blocking better)**.
  Moderators: larger benefit when categories are *similar to each other*; smaller when exemplars *within* a category
  are similar (i.e., interleaving pays when the hard part is telling categories apart); contrasting exemplars in
  immediate succession g = 0.73 vs spread out with other items 0.22. Retention interval and retention-vs-transfer
  tests did not moderate. The authors warn interleaving may even hurt for grammar rules, foreign languages or words —
  a caution, not a finding, since few such studies existed.
- Pan, Tajran, Lovelett, Osuna & Rickard 2019 (J Educ Psych; Spanish preterite vs imperfect, regular -ar verbs,
  4 experiments, N ≈ 85–91 each, tests on *new* verbs) `[full text]`: single-session interleaving gave no benefit
  (Exp. 1 blocked .58 vs interleaved .48, d = 0.42 favouring blocking, p = .057; Exp. 2 parity). With two weekly
  sessions and a **blocked start for rules/suffixes followed by interleaved conjugation practice**, interleaving won
  at 1 week: d = 0.53 (Exp. 3, multiple choice) and d = 0.79 (Exp. 4, short answer, .49 vs .30; retention per minute
  of training d = 0.54). Interleaved learners scored lower during practice and rated it harder.
- Pan, Rodríguez Flores, Kaku & Lai 2025 (Learning and Instruction 95, 102045; 4 experiments, N = 88–109; two
  weekly sessions, 1-week delayed test) `[full text]`: interleaving tenses improved conjugation in all four
  experiments (internal meta-analysis d = .52 [.32, .73]) and tense/language identification (d = .36 [.12, .60]),
  including for tenses that are *dissimilar* in use and suffixes (Exp. 2 conjugation d = .63) — so the benefit is not
  only discrimination; the authors suggest strengthened tense–pronoun–suffix links and spacing as contributors.
- Nakata & Suzuki 2019 (Modern Language Journal; 115 Japanese university students; English tenses and conditionals)
  `[secondary: Serrano 2022]`: interleaved > blocked on the 7-day delayed test, no difference immediately.
- Suzuki & Sunada 2019 (SSLA; 129 intermediate EFL learners; input vs output practice × blocked / interleaved /
  hybrid) `[abstract only]`: a **hybrid** schedule (blocked then interleaved) gave the most skill development;
  practice is skill-specific (input practice builds comprehension, output practice builds production, with limited
  crossover).
- Firth, Rivers & Boyle 2021 (Review of Education; 26 studies) `[full text, first 80%]`: blocked-to-interleaved hybrids
  were no worse than pure interleaving and better than pure blocking (Yan et al. 2017); even two interleaved categories
  can help; mixing *unrelated* materials (science terms with foreign vocabulary, Hausman & Kornell 2014) gave no
  benefit; blocking can win when categories are internally very diverse. No evidence-based optimum for the *amount*
  of interleaving.
- Carpenter & Mueller 2013 (Mem Cogn; French pronunciation rules) `[not opened this session]`: as I recall, blocking
  beat interleaving for learning spelling-to-sound rules — a boundary case worth keeping in mind for kana/kanji
  readings (see Flags).

**Boundary conditions**
- Helps where the difficulty is *discrimination* between similar categories or *choosing* the right procedure
  (which tense, which suffix); does not help, or hurts, for plain word–meaning pairs and unrelated mixes.
- Needs a blocked introduction first and practice spread over ≥2 sessions; single-session interleaving from the
  start can be worse than blocking.
- Learners do worse during interleaved practice and judge it worse — performance in practice is a misleading signal.

**Design recommendation**
- Vocabulary: do not add "interleaving" as a separate mechanism; the spaced review queue already mixes items.
  Introduce new words in small sets and keep near-synonyms / look-alike words *out* of the same new set (see 1.9),
  then contrast them once each is known.
- Use deliberate interleaving for discrimination sets: confusable kana (e.g., シ/ツ, ソ/ン, ぬ/め, わ/れ/ね),
  look-alike kanji, particles (は/が, に/で, を/が), verb classes and forms (dictionary/ます/て/た/ない; plain vs
  polite), adjective types, counters, and listening contrasts (short/long vowel, single/geminate consonant, pitch
  patterns).
- Schedule per discrimination set: blocked introduction of each member (rule + 3–5 examples), then from the next
  session onward mixed practice of 2–4 members with randomised order constrained so that consecutive trials usually
  switch category (suggested 60–80% switch trials — my parameter; evidence gives no optimum). Put contrasting
  exemplars side by side or back to back when the goal is telling them apart (g = 0.73 for immediate succession).
- Tell players up front that mixed practice will feel harder and that delayed scores, not practice scores, show
  learning; show them their own delayed results by schedule (1.8).

#### 1.5 Variability (context, talker, HVPT, practice variability)

**Findings — environmental/context variability**
- Smith & Handy 2014 (JEP:LMC; face–name pairs; five retrieval-practice-with-feedback blocks, each over the same vs a
  different 5-s everyday video background) `[full text]`: varied backgrounds slowed acquisition but improved 2-day
  recall (0.61 vs 0.43, d = 0.71 with new backgrounds at test; 0.76 vs 0.49, d = 1.14 with a blank background), and
  varied-context learners forgot almost nothing (1–7% vs ~47%). With *restudy* instead of retrieval, variation gave
  no benefit (Exp. 4). Small samples (21–48 per experiment).
- Imundo, Pan, Bjork & Bjork 2020/2021 (English nouns, free recall, three sessions 48 h apart, rooms/modes varied;
  N = 106 and 203) `[full text]`: the opposite pattern — variation helped *restudy* (26% vs 14%, d = 0.78) and gave
  no benefit to retrieval practice; when retrieval in the new context mostly failed (17% vs 36% recall in session 2),
  the final result was worse (18% vs 37%). Their advice: build enough initial learning for high success, and give
  feedback or restudy after errors.
- Mizuho, Narumi & Kuzuoka (arXiv 2404.05007, ~2024; 63 Japanese adults; 20 Tagalog–Japanese pairs; five retrieval
  practices with feedback in one vs five different 360° VR scenes; test ~47 h later) `[full text]`: no difference in
  final recall, but less forgetting from day 1 to day 2 with varied scenes (rank-biserial r = 0.33–0.38). A follow-up
  varying the *partner avatar* (N = 24, 1-week test; arXiv 2501.09442) found lower recall during practice and no
  retention benefit `[full text]`.
- Reading across the four: variation of context during retrieval helps only when retrieval still succeeds (with
  feedback); variation that makes retrieval fail costs more than it gives.

**Findings — talker/acoustic variability in L2 word learning**
- Fichtner, Barcroft, Sommers & Olejarczuk 2025 (SSLA 47(4), 1071–1095; English speakers learning German nouns with
  pictures) `[abstract only]`: hearing each word from six speakers of six regional varieties beat six speakers of one
  variety, in two experiments (picture→L2 and L2→L1 tests). The abstract summarises earlier work (Barcroft & Sommers
  2005; Sommers & Barcroft 2007) as: variability in **talker, speaking style or speaking rate** helps L2 word learning;
  variability in **amplitude or fundamental frequency** does not `[secondary: Fichtner et al. 2025 abstract]`.
- Xie, Liu & Jaeger 2021 (JEP:General; N = 640 online; accented-speech adaptation) `[full text, first half]`:
  multi-talker exposure was *not necessary* for generalisation to a new talker; multi- vs single-talker advantage was
  weak and non-significant. Generalisation depends on how similar the exposure and test talkers are.

**Findings — high-variability phonetic training (HVPT)**
- Uchihara, Karas & Thomson 2025 (SSLA; meta-analysis of 79 studies, canonical HVPT = several talkers, varied
  phonetic contexts, trial-by-trial feedback) `[full text, first 75%]`: pre–post g = .92 (.71 after trim-and-fill);
  vs controls g = .67; typical gain ~13–14 percentage points on trained items; gains held at delayed posttests
  0.5–6 months later (pre→delayed g = .98; post→delayed −.08; lower-proficiency learners lost a little, −.23);
  generalisation to new words/talkers is real but smaller (−.25 relative to trained). Moderators: identification
  training (g = .95) > discrimination (.57); response labels as keywords/orthography/phonetic symbols (≈ .90–1.03) >
  pictures (.47); syllable structure (1.41) and vowels (1.00) among the most trainable targets; **total training
  time helps up to ~400 minutes, then levels off**; number of talkers (2–30) had no overall effect (post hoc: higher-
  proficiency learners benefited up to ~6 talkers). Not significant: feedback type, blocked vs mixed talkers,
  adaptive difficulty, audiovisual input, session length. Japanese was a target language in 12 groups but not
  analysed by contrast.
- Zhang et al. 2021 (JSLHR 64(12), 4802–4825; 18 studies, 549 participants; multi- vs single-talker) `[abstract
  only; authors from Uchihara et al. 2025]`: immediate advantage g = 0.46 [0.08, 0.84] shrinks to −0.04 after outlier
  removal and bias correction; generalisation to new talkers g = 0.72; long-term retention g = 1.09; production gains
  n.s.
- Brekelmans, Lavan, Saito, Clayards & Wonnacott 2022 (JML 126, 104352; N = 166; preregistered replication of the
  classic multi- vs single-talker study) `[abstract only]`: both groups learned; no detectable high-variability
  advantage; if one exists it is much smaller than first reported.

**Findings — Japanese length and pitch with English speakers** (also used in Q2)
- Hirata & Kelly 2010 (JSLHR 53; N = 60 English speakers; 4 × ~30-min sessions over 2 weeks, 160 trials each, nonsense
  words in a carrier sentence, slow rate, 4 talkers, right/wrong feedback; tests with new sentences, new talkers and
  3 rates) `[full text]`: vowel-length identification 0.66 → 0.75; seeing the talker's moving mouth doubled the gain
  over audio-only (0.14 vs 0.07; significant on gain scores, marginal with pretest as covariate, p = .053); hand
  gestures did not help, and mouth + hands did worse than mouth alone.
- Hirata, Kelly, Huang & Manansala 2014 (JSLHR 57; N = 88; 4 sessions × 80 trials, 2 talkers, slow, fast, then mixed
  rates; syllable vs mora gestures, observed vs produced) `[full text]`: 70.3% → 79.4% on new words, new talker, new
  sentences; all gesture conditions equal (~9-point gains); fast speech (70.2%) and word-final contrasts (71.0%)
  hardest.
- Hirata et al. 2006 (Interspeech; N = 29; fast-rate-only training, 4 × 160 trials, 4 talkers) `[full text]`: no
  overall gain beyond test–retest controls (65.4 → 73.1% vs 64.1 → 68.9%); low-variability fast-only training did not
  work.
- PMID 18177169 (JASA 2008; I believe Tajima, Kato, Rothwell, Akahane-Yamada & Munhall — names not shown on the page
  I opened) `[abstract only]`: isolated-word training at one normal rate helped trained contrast types but not
  speaking-rate variation or untrained contrasts; overall gains over controls were limited.
- Hirata, Friedman, Kaicher & Kelly 2024 (Language and Cognition 16(4); N = 66 and 48 English speakers; four-mora
  words with four pitch patterns, 4-choice identification, ~50 min training) `[full text]`: notation that draws pitch
  height spatially improved both trained and novel words; tracing gestures improved novel words only; in the
  within-subject experiment no condition differed (46–50% correct, chance 25%). Learners preferred and would
  practise longer with the visual notation. The review calls pitch accent very hard for English speakers.
- Ochiai 2024 (JALT Journal 46(2); 48 US university learners; 12 weeks of self-directed accent homework vs meaning-
  focused homework) `[full text]`: pronunciation of unmarked nouns improved only in the accent group (5.35 → 6.65 of
  13, p = .001); listening tasks showed no group difference (near ceiling); listening at pretest predicted later
  pronunciation, not the reverse.

**Boundary conditions**
- Variability helps generalisation more than it helps the trained items; its *extra* benefit over low-variability
  training is smaller and less certain than older studies implied (Brekelmans 2022; Zhang 2021 corrected estimate).
- What varies matters: talker, speaking style, rate and regional variety help word learning; loudness and pitch
  shifting of one voice do not.
- Too much variability early, or variation that drives retrieval success down, hurts (Imundo; Mizuho avatar study).

**Design recommendation**
- Audio for each word and sentence: rotate among all available Japanese voices (R4 decides which) and at least two
  speaking rates; prefer real talker/rate/style differences over pitch-shifting one voice (F0 variation does not
  help). Keep one clear voice at normal-slow rate for the first encounters; add voices and the fast rate once the item
  is recalled.
- A dedicated listening module ("ear training") for Japanese contrasts: 2- or 4-choice *identification* with
  immediate feedback, response labels in kana or a pitch line (not pictures), words embedded in short sentences, mixed
  slow/normal/fast rates, ≥2 voices; targets ordered: long/short vowels, single/double consonants, moraic ん, then
  pitch accent patterns with a height-drawing notation. Dose: 5–8 minutes in most sessions; plan ~400 minutes total
  (≈ 50–80 sessions) before expecting the plateau; expect ~10–15 point gains. Add a test-retest control: the app's
  own probe must use new words and an untrained voice so test practice is not mistaken for learning (control groups
  gained ~3–5 points just from retesting).
- Context variation for retrieval: once an item is recalled reliably (e.g., success ≥ 80% on its last two reviews),
  vary its surface context on each review — different example sentence, voice, visual theme/scene, script (kana vs
  kanji), position and response mode — always with feedback. Hold context constant while the item is still new or
  failing. This is a cheap, under-tested bet on decontextualised (transferable) memories.
- Grammar: present each pattern through many different sentences (no fixed frame), test on unseen sentences
  (Pan 2019/2025 and Kubik & Opitz 2024 all tested on new verbs/sentences).

#### 1.6 Generation, production (saying aloud), keyword mnemonic, pictures/gesture

**Findings**
- *Generation effect.* Classic meta-analyses (Bertsch, Pesta, Wiscott & McDaniel 2007, Mem Cogn; McCurdy et al.
  2020, PB&R) `[not opened this session]` put the advantage of self-generating over reading at roughly 0.4 SD, larger
  on recall than recognition and when generation succeeds. I could not verify their numbers here (see Flags). In L2
  terms the strongest form of generation *is* retrieval practice (1.2) and errorful guessing (1.7).
- *Production effect (saying aloud).*
  - Mem Cogn 2023 (DOI 10.3758/s13421-023-01510-7; two online experiments, German–English and English–German
    unbalanced bilinguals, N = 58 and 57; 80 known nouns, half read aloud, immediate yes/no recognition)
    `[full text; authors not shown in the text I received]`: words read aloud were recognised far better than words
    read silently (ηp² = .63–.67 on d′), and the benefit was *larger for L2 words* (aloud d′ 3.28 L2 vs 2.33 L1).
    Known words only, immediate test.
  - López Assef, Strahm, Boyce, Page & Zamuner 2023 (Glossa 8(1); 65 English speakers; 32 novel CVC words) `[full
    text]`: repeating aloud vs hearing twice raised free recall for novel words built from *frequent* English sound
    patterns (0.46 vs 0.27) but not for *infrequent* patterns (0.16 vs 0.19); recognition (>90%) showed no effect.
    Their review: production helps L2 words that fit familiar phonology (Ellis & Sinclair 1996, Welsh; Icht & Mama
    2019) and reverses for unfamiliar non-native sounds (Kaushanskaya & Yoo 2011) `[secondary: López Assef 2023]`.
- *Keyword mnemonic.*
  - Qu, Liu, Qiao & Wang 2024 (Heliyon 10(3) e25212; N = 110 Chinese undergraduates; 20 English–Chinese nouns; two
    cued-recall rounds; delay not specified) `[full text]`: plain retrieval practice started at 25% success and ended
    no better than restudy (23% vs 32%, n.s.); keyword + retrieval raised first-round success to 43% (keyword given)
    or 59% (learner-generated keyword) and final recall to ~46% and ~57%, both above restudy and plain retrieval. The
    mnemonic's value here is that it lifts initial retrieval success into the range where retrieval practice works.
  - Durability and direction: older studies (Wang, Thomas & Ouellette 1992; Wang & Thomas 1995) are widely reported
    to show faster forgetting of keyword-learned words over a week or more and weaker effects on productive (L1→L2)
    recall `[not opened this session]`. I could not open a modern L2 keyword meta-analysis (see Flags/Access).
- *Pictures and gestures.*
  - Andrä, Mathias, Schwager, Macedonia & von Kriegstein 2020 (Educ Psych Rev; three experiments, 43–54 German
    8–10-year-olds each; 24–40 English words; 5 days × ~35 min) `[full text, tables missing]`: self-performed iconic
    gestures beat audio-only learning by ~14% at 3 days, 2 months and 6 months (abstract nouns g = 0.65–0.86);
    gestures and pictures were equally good in the head-to-head experiment.
  - Mathias, Andrä, Schwager, Macedonia & von Kriegstein (arXiv 2102.04720; 75 German 12- and 14-year-olds learning
    Spanish) `[full text]`: both gesture (+22–25%) and picture enrichment (+12–20%) beat audio-only, benefits held at
    6 months; 14-year-olds gained more from gestures than pictures. Adults (Mayer et al. 2015, ~90 words, ~15 h):
    gestures beat pictures at 6 months, ~10% translation benefit `[secondary: Andrä 2020]`. Meaningless gestures do
    not help (Macedonia et al. 2011) `[secondary: Andrä 2020]`.

**Boundary conditions**
- Production helps when the learner can pronounce the word from a good model; unfamiliar phonology can reverse it.
- Mnemonics help most at the start (initial success); durability and productive recall need spaced retrieval on
  top. A learner-made keyword beat an imposed one numerically.
- Enrichment must be meaningful (semantically related gesture/picture); concrete words benefit most from pictures.

**Design recommendation**
- New-word encounter = hear (model audio) → see meaning + a simple picture or line drawing where the word is
  imageable → **say it aloud** (button "I said it"; no microphone needed) → optional mnemonic hint → first recall
  attempt within the same session. Saying aloud is cheap and supported; ask for it after the model audio, not before.
- Offer a keyword/story mnemonic for hard items and for kana/kanji forms (Q2), and let players write their own; use
  it to lift first-session success, then rely on spaced retrieval for durability (do not count mnemonic-supported
  recall as "secured").
- Gestures: a playful optional "act it out" prompt for action verbs and concrete nouns (phones in hand make full
  gestures awkward); evidence is strongest in children and moderate in adults, so keep it optional and tagged as a
  bet.

#### 1.7 Pretesting / errorful generation, hypercorrection, feedback type and timing

**Findings**
- Pan & Carpenter 2023 (Educ Psych Rev, review of prequestioning/pretesting) `[full text, first 80%]`: answering
  before studying (and usually failing) improves later memory for the pretested content, d = 0.44 to >2.0 at
  ≥24 h across texts, videos, trivia and word pairs. **For word pairs the benefit needs a meaningful cue–target
  link**: unrelated pairs showed no cued-recall advantage; for foreign-language words and unfamiliar definitions,
  recognition tests usually show a benefit and cued recall usually does not. **Immediate feedback is required for
  paired associates** (delayed feedback removed the benefit in three studies). Pan & Sana 2021 found pretesting
  beat post-study retrieval practice (d = 0.30 and 0.14) while other studies found the reverse or no difference
  `[secondary: Pan & Carpenter 2023]`. Benefits last ≥7 days for text and grew with delay in one study (Kliegl et
  al. 2022). Learners rank pretesting as least effective even when it works best (Huelser & Metcalfe 2012; 78% in
  Yang et al. 2017 preferred reading) `[secondary: Pan & Carpenter 2023]`.
- Feedback (Rowland 2014, see 1.2) `[full text]`: testing with feedback g = 0.73 vs 0.39 without; the delayed-feedback
  advantage (1.38 vs 0.66) rests on k = 6 and is tentative. Racsmány et al. 2020 `[full text]`: when practice success
  is low, feedback-supported restudy can catch up with or overtake testing.
- Hypercorrection (high-confidence errors are corrected more readily than low-confidence ones once feedback is
  given; Butterfield & Metcalfe 2001; Metcalfe 2017 review) `[not opened this session]`: the effect is well known; I
  did not re-verify its size or durability here (Flags).

**Boundary conditions**
- Guessing first pays when the learner has something to reason from (a related cue, a known component, context);
  for arbitrary sound–meaning pairs it mostly adds time.
- Feedback must follow the attempt at once for pair learning; for facts/concepts the timing matters less.

**Design recommendation**
- Every retrieval attempt gets immediate correct-answer feedback (form + audio + meaning). After an error: show the
  answer, have the player reproduce it once (type/assemble/say), and re-queue the item a few trials later in the same
  session (successive relearning, 1.3). For grammar errors add a one-line "why" (rule) rather than a long explanation.
- Use "guess first" (errorful generation) only where a meaningful link exists, and make it a signature mechanic
  there: guess the meaning of a new kanji compound from its known component kanji (e.g., known 火 + 山 → guess
  "fire-mountain" → volcano), guess a word's meaning from a sentence context, predict a conjugated form from the rule,
  guess which particle fits. Do not pretest arbitrary new vocabulary by recall; at most a quick multiple-choice guess.
- Collect confidence on a sample of trials (one tap: sure / unsure) to (a) flag high-confidence errors for a prompt
  re-test and an extra contrast trial (hypercorrection bet), and (b) feed calibration displays (1.8). Keep it to a
  minority of trials because per-trial ratings can change outcomes (Higham 2023, 1.3).

#### 1.8 Desirable difficulties and metacognitive illusions

**Findings**
- Kirk-Johnson, Galla & Fraundorf 2019 (Cognitive Psychology; 4 studies, N ≈ 80–89 each) `[full text, first half]`:
  68% chose blocked over interleaved study after trying both; only 31% (online) and 47.5% (students) chose retrieval
  practice over restudy. Interleaving and retrieval felt more effortful; felt effort lowered *perceived* learning, and
  perceived learning (not actual accuracy) drove the choice ("misinterpreted effort"). In Study 3, facts learners
  chose to practise by retrieval were later recalled better (7.95 vs 6.40 of 15; self-selected, correlational).
- David et al. 2024 (Educ Psych Rev; MASEM of 35 papers, 83 samples, N = 3,973) `[full text, first 90%; authors not
  shown in the text I received, citation confirmed by de Bruin et al. 2025]`: higher perceived effort → lower judgments of learning (β = −0.19 [−0.27, −0.12]);
  judgments → outcomes β = 0.29; effort is linked to outcomes only indirectly (β = −0.05) — effort is used as a cue
  for learning even though it barely predicts outcomes. No moderators reached significance.
- de Bruin, Janssen, Waldeyer et al. 2025 (Educ Psych Rev 37:65, editorial, open access) `[full text]`: Abel et al.
  2024 raised learners' use of interleaving by stressing the *value of telling categories apart* as the goal
  (explaining that interleaving shows differences did not help on its own); recommended shift from reading effort as
  failure to reading it as investment ("goal-driven" interpretation).
- Pan et al. 2019 and Pan et al. 2025 (1.4): interleaved learners scored lower in practice and rated it harder, then
  won on the delayed test. Pan & Carpenter 2023 (1.7): learners rank pretesting least effective.
- Yan, Bjork & Bjork 2016 (JEP:General) `[not opened this session]`: as widely cited, the preference for blocking
  survives even after learners experience the interleaving benefit unless the benefit is made explicit.

**Boundary conditions**
- Telling learners that a strategy works is weak; experiencing *their own* delayed benefit, plus a goal framing,
  works better (partly inferred; direct L2 evidence is thin).
- A difficulty is only desirable if the learner can still succeed (1.2 success band; 1.5 context variation).

**Design recommendation**
- Never let practice accuracy be the headline number. The headline is *delayed* performance: next-day and next-week
  recall of items learned earlier ("what stuck"), which favours the good schedules by construction.
- Build a built-in "personal experiment": in the first two weeks, a small set of words is learned under a massed /
  blocked schedule and a matched set under spaced / interleaved scheduling; a week later the app shows the player
  their own comparison (and pools it anonymously if exported). Tag as a metacognition bet.
- Reframe effort in the interface: a short line when a mixed or hard block starts ("mixed practice feels harder and
  sticks better — check your one-week score"), framed by goal ("telling は from が apart is the skill") rather than by
  instruction about strategies.
- Keep the schedule in the app's hands by default; offer a free "cram/browse" mode that is clearly labelled and does
  not count toward "secured" items.
- Calibration: occasionally ask "will you remember this next week?" and show predicted vs actual one week later —
  doubles as metamemory training (R1's domain).

#### 1.9 Sleep, retrieval-induced forgetting, load and sequencing, items per day, input vs explicit practice

**Sleep and new words — findings**
- Schimke, Angwin, Cheng & Copland 2021 (PB&R; systematic review and meta-analysis, DOI 10.3758/s13423-021-01980-3)
  `[bibliographic record only]`: concludes that sleep generally benefits novel word learning in healthy adults (as
  cited by Schimke et al. 2023); I could not get its effect sizes (Flags).
- Hulme & Rodd 2023 (Journal of Cognition; N = 84 + 84 online; new meanings for familiar words learned from stories)
  `[full text]`: after 12 h including sleep, cued recall 47.9% vs 36.3% after 12 h awake, multiple choice 74.1% vs
  60.1%; but in a preregistered 12:12 design the sleep-first advantage was **gone at 24 h** (14.8% vs 16.5%). The
  authors lean toward passive protection from daytime interference rather than active consolidation; lexical
  integration measures were null.
- Schimke, Copland, Gomersall & Angwin 2023 (QJEP; N = 74; 40 novel words inferred from sentence contexts; 12 h sleep
  vs wake) `[full text]`: no sleep benefit for recognition of context-learned words.
- Kimel, Hairston, Ben-Zion, Akal, Prior, Gaskell & Bitan 2025 (Cortex; N = 29; artificial language learned in the
  evening; polysomnography) `[full text]`: vocabulary accuracy rose overnight, more with more slow-wave sleep
  (r = .50); spindle density predicted less forgetting of *infrequent* words between day 3 and day 9; rule-based
  inflection improved only between day 2 and day 3; generalisation to new words did not change. Vocabulary and
  grammar consolidate on different timelines; the authors stress delayed rather than immediate testing.
- Design: sleep timing is a weak lever for an app (benefits shrink by 24 h). Use it two ways only: (1) the first
  spaced review of new items is scheduled for the next day (after a night), and (2) in-app learning measures and
  probes count next-day (or later) retention, never same-session accuracy. An optional "short evening review" is
  harmless and can be offered without claims.

**Retrieval-induced forgetting (RIF) — findings**
- Murayama, Miyatsu, Buchli & Storm 2014 (Psych Bull 140(5); 512 samples) `[full text, first 55%]`: practising some
  members of a category impairs recall of the unpractised members, g = 0.35 [0.32, 0.38]; about half that
  (g = 0.22) when output interference is controlled; at ≥24 h the pooled effect was n.s. (g = 0.09, k = 38) but
  returned to 0.40 (k = 21) without text materials; **well-integrated text showed no RIF** (g = 0.01).
- Vlasceanu, Tachihara, Goldberg & Coman 2020 (CogSci proceedings; N = 100 English–Spanish bilinguals) `[full text]`:
  retrieval practice boosted practised items in both languages (d ≈ 1.1), but RIF was significant only in L1
  (d = 0.58) and not in L2 — weaker semantic organisation in a new language means less competition.
- Hulbert & Anderson 2020 (Memory; A–B then A–C word pairs, N = 32 and 64) `[full text]`: retrieving the newer
  association (A–C) produced cue-independent forgetting of the older one (A–B); extra study did not. Relevant where
  one English cue maps to several Japanese words (e.g., "wear": 着る / はく / かぶる).
- Levy, McVeigh, Marful & Anderson 2007 (Psych Sci; L2 naming suppressing L1 word access) `[not opened this session]`.
- Design: RIF risk is modest and mainly short-term; mitigate cheaply by (a) letting all members of a semantic or
  form set rotate through retrieval rather than drilling a few, (b) embedding words in sentences/mini-stories
  (integration removed RIF), (c) teaching one-cue-many-answers sets (wear, counters, readings of a kanji) as an
  explicit contrast set with interleaved discrimination (1.4) after each member is known, rather than as rival
  answers to the same bare English cue.

**Spacing numbers for L2 that complete 1.1** — Kim & Webb 2022 as cited by Zheng, Nakata, Clenton & Boutorwick 2026
`[secondary: Zheng et al. 2026]`: spaced vs massed g = 0.58 on immediate and g = 0.80 on delayed posttests; spacing
effects much larger for **vocabulary (g = 0.76–1.15) than for grammar (g = 0.11–0.14)**; longer vs shorter spacing
g = −0.15 immediate (n.s.) and g = 0.40 delayed. Zheng et al. 2026 itself (SSLLT; 69 Japanese EFL students; 48
pseudowords; one study + three retrievals with feedback; repeats back-to-back vs after 47 intervening trials ≈ 10.5
min, one ~62-min session) `[full text]`: meaning recall 65% vs 18% immediately and 52% vs 14% two days later
(d = 1.63); form–meaning matching 86% vs 61%; implicit (priming) knowledge showed no spacing advantage.

**Load, sequencing and semantic sets — findings**
- Nakata & Suzuki 2019 (SSLA; 116 Japanese university students; 48 low-frequency English words, 24 in semantic sets
  of six coordinates vs 24 unrelated; four encounters each, massed by set vs spaced) `[full text]`: semantic sets did
  not lower accuracy overall but produced more within-set confusions (massed related 8.22% vs unrelated 2.69%
  errors in learning; 6.32% vs 0.47% at one week). Spacing beat massing at one week for both (unrelated 29.09% vs
  15.99%, d = 0.72; related 24.15% vs 17.74%, d = 0.38): ~1.6 times the retention. Massed learners overestimated
  their one-week retention (predicted 31.70%, actual 16.12%); spaced learners were accurate (28.63% vs 27.53%).
  Note how low one-week recall is after four encounters in a single session — cross-session relearning is needed.
- Sequencing evidence for difficulty: blocked-then-interleaved hybrids (1.4; Pan 2019, Suzuki & Sunada 2019) and
  keeping practice success high (1.2) are the best-supported rules. Classic cognitive-load work (worked examples,
  expertise reversal; Sweller, Kalyuga) `[not opened this session]` points the same way: more support for novices,
  fade it as skill grows.
- Set size: Nakata & Webb 2016 (SSLA, "Does studying vocabulary in smaller sets increase learning?") `[not opened;
  both the abstract page and the PDF failed]` — as I recall, splitting a list into small sets did not help once
  spacing was equated; the amount of spacing was what mattered (Flags).

**How many new items per session/day — evidence is thin**
- No study I found tests daily intake caps directly. What the studies give: ~4 exposures in one session leave only
  ~22–29% one week later (Nakata & Suzuki 2019); one correct recall per session over 3–4 spaced sessions leaves ~70%
  (Vaughn et al. 2016); 48 words with four well-spaced exposures took ~62 minutes (Zheng 2026, ≈1.3 min per word);
  successive-relearning stacks of 6–10 complex items (Dunlosky chapter).
- My recommendation (a design parameter, not a finding): treat intake as a budget. A new word costs roughly 4–6
  retrieval trials in session 1 and ~4–8 more over its first month; at ~6–8 s per trial a 15-minute session holds
  ~110–150 trials. Default intake 8–12 new words/session for vocabulary (beginners start at 5–8, plus kana), capped
  so new-item trials stay ≤ ~25–30% of a session, and **automatically lowered when the due-review backlog grows or
  next-day recall of yesterday's new items drops below ~70%**; raised when next-day recall stays above ~85%.
- Introduce at most 2–3 members of any confusable set (semantic or visual) in the same new batch.

**Incidental learning from input vs explicit practice — findings**
- Webb, Uchihara & Yanagisawa 2023 (Language Teaching 56(2), 161–180; 24 studies, 29 effect sizes, N = 2,771) `[full
  text, via fetch summary]`: incidental learning from input picks up 9–18% of target words on immediate tests and
  6–17% on delayed tests; reading 17%/15%, listening 15%/13%, reading-while-listening 13%/17%, viewing 7%/5%
  (immediate/delayed). Encounters spread over sessions beat one session on delayed tests (g = 1.71 vs 0.58). For
  comparison, intentional activities (Webb, Yanagisawa & Uchihara 2020 meta-analysis) gave ~39.4% on delayed meaning
  recall `[secondary: Webb et al. 2023]`, though designs differ.
- Interpretation: explicit spaced retrieval is several times faster per word; input adds the many varied encounters
  that build fuller knowledge (form, collocation, usage) and keeps words alive.

**Design recommendation (input)**
- Explicit spaced retrieval is the engine for speed. Add short graded inputs (2–6 sentences of reading or listening,
  read-while-listening by default) built almost entirely from the player's known words plus 1–3 recently learned
  targets, appearing in later sessions so they act as spaced, context-varied encounters (1.5) and as the
  "integration" that protects against RIF.
- Make each input end with one or two comprehension or "notice the word" retrievals so it also counts as practice.
- Coverage: keep unknown words in a passage to a small minority (the classic 95–98% known-word rule of thumb;
  `[not opened this session]`) and gloss them on tap.

### Q2. Japanese specifics for English-speaking learners

Evidence specific to Japanese is much thinner than for the general mechanisms; several entries below borrow from
Chinese-character research with alphabetic-L1 learners. R4 owns the content plan (kana sets, word and kanji order);
this section is about *how* to teach and practise them.

#### Q2.1 Kana
- Manalo, Mizutani & Trafford 2004 (JALT Journal 26(1); 27 struggling beginners in a New Zealand university course
  who attended pictorial-mnemonic tutorials for hiragana, katakana, vocabulary (keyword) and kanji; 169 non-attending
  classmates as comparison) `[full text]`: weekly-test pass rate rose from 51.41% to 64.81% (significant), mean score
  51.39% → 55.81% (n.s.); students rated kana mnemonics 4.16/5 and kanji mnemonics 4.33/5. Mnemonics whose picture
  *looks like* the character helped more than strained associations. Quasi-experimental, self-selected — weak causal
  evidence. Manalo et al. note that earlier kana-mnemonic studies (Gruneberg & Sykes; Lu et al.) were lab studies that
  did not require writing, and judge the delayed listening advantage in Quackenbush et al. 1989 unproven for lack of a
  pretest `[secondary: Manalo 2004]`.
- Matsunaga 2009 (Journal of the National Council of Less Commonly Taught Languages 6, 85–112) `[abstract only]`:
  conventional mnemonics did **not** improve short- or long-term katakana retention (learned after hiragana), for
  learners with Roman or non-Roman L1 scripts; spatial ability correlated with immediate recall in the Roman-script
  group. Her 2003 hiragana study `[not opened: repository serves only a file download]`.
- Tashiro 2015 (Purdue PhD dissertation; 31 first-semester learners; 4 weeks of online katakana *word* recognition
  exercises) `[abstract only]`: a spell-the-loanword-you-hear task sped recognition of practised and unpractised
  words; read-aloud with model audio improved accuracy on practised words; all groups improved meaning retrieval.
- Design: (1) teach each kana with model audio plus an optional shape-resembling picture hint and let players make
  their own hints; (2) drive kana to *automatic* reading — the target is speed as well as accuracy (time each
  response; progress = fast, correct reading of kana in real words, not single-symbol accuracy); (3) after blocked
  introduction of a row, interleave look-alike sets side by side (シ/ツ, ソ/ン, ぬ/め, わ/ね/れ, る/ろ, さ/ち,
  は/ほ, あ/お, こ/に, katakana vs hiragana twins such as へ/ヘ, り/リ); (4) move to whole-word reading within the
  first sessions, and use katakana loanwords (listen → assemble/spell, read → meaning) because katakana is mostly met
  in words. Do not expect mnemonics to carry katakana; spaced retrieval does.

#### Q2.2 Kanji
- Flaherty & Noguchi 1998 (JALT Journal 20(2); 29 adult English speakers in Japan and Ireland; 30 new kanji in three
  sets; short-term, surprise long-term and one-month tests) `[full text]`: **component analysis** (break the kanji into
  meaningful parts + linking story) beat whole-character rote writing on meaning, writing and pronunciation in short-
  and long-term tests; after a month the advantage held for meaning and writing (Japan group) but not for readings;
  component learners said readings were hard to remember. Small, exploratory, some inconsistent statistics.
- Chang, Tang, Lee & Chen 2022 (Frontiers in Psychology 13:783898; 66 non-beginner learners of Chinese; 30 visually
  similar vs dissimilar character pairs) `[full text]`: a verbal formula + key-image mnemonic gave the best immediate
  writing, especially for *similar* pairs (ηp² ≈ .06–.07), but no strategy difference remained after one week;
  similar pairs were harder than dissimilar ones; learners strongly preferred the mnemonic strategies (enjoyment
  ηp² = .31).
- Hou & Jiang 2022 (Frontiers in Psychology 13:783613; 40 alphabetic-L1 learners of Chinese; 120 characters)
  `[full text]`: coloured radical markings and stroke-order animations shown *during learning* lowered immediate
  recognition accuracy (extra visual load); no effects at one week.
- Tamaoka, Hoàng, Zhang, Kawahara & Verdonschot 2026 (Frontiers in Language Sciences 5:1705688; 35 Vietnamese learners,
  real-time handwriting of 40 kanji from dictation) `[full text]`: handwriting accuracy averaged 62.43%; stroke count
  and kanji frequency drove accuracy and writing time; recommends structured handwriting practice plus frequent
  reading exposure. Cites Jackson & Malone 2009: Chinese and Japanese take English speakers over four times as long
  as French, Dutch or Spanish `[secondary: Tamaoka 2026]`.
- Not opened: Chinese handwriting-vs-typing studies (e.g., Guan, Liu, Chan, Ye & Perfetti 2011), research on inferring
  meanings of kanji compounds from components (Mori & Nagy 1999; Mori 2003; Kondo-Brown 2006) — see Flags.
- Design: (1) teach kanji by components: each component gets a stable keyword; each kanji gets a short meaning
  story from its components (player-editable); (2) primary practice = recognition-to-recall in *words* (kanji word →
  meaning and reading; meaning → pick/assemble the kanji), because component learning leaves readings weak; (3) a
  production proxy that fits phones: "assemble the kanji from components" and optional finger tracing with stroke
  order for those who want writing — handwriting is a real skill but costs time; make it a separate opt-in track;
  (4) keep display clean while learning (no colour-coded radicals or animations by default; show structure on tap);
  (5) never introduce two look-alike kanji in the same new batch; once both are known, run contrast trials side by
  side with the distinguishing component named (e.g., 待/持, 未/末, 土/士, 人/入); (6) a "guess the compound" bet:
  when both component kanji of a new compound are known, ask for a meaning guess before revealing (errorful
  generation with a meaningful cue, 1.7).

#### Q2.3 Vocabulary through kanji vs kana
- No direct study opened. Reasoned recommendation: beginners learn spoken form + kana spelling first (kana is
  required to read furigana and particles); show the kanji spelling with furigana from the start as incidental
  exposure; make the kanji spelling a *tested* target once the word's component kanji have been taught, then fade
  furigana for items whose kanji are "secured". Compound words whose kanji are already known become cheap to learn
  (the guess-the-compound mechanic). Flag: the claim that kanji knowledge speeds compound-word learning for English
  speakers rests on the not-opened Mori studies.

#### Q2.4 Grammar: particles, conjugation, word order
- Conjugation: interleaving tenses after a blocked start improved conjugation of new verbs at one week by d ≈ 0.5–0.8
  in Spanish/French (Pan et al. 2019; 2025) `[full text]`. Japanese verb morphology was the target in Suzuki &
  DeKeyser 2017 (1- vs 7-day lags) and short lags (3.3 days) beat 7 days for accuracy in Suzuki 2017
  `[secondary: Serrano 2022]`. Spacing effects for grammar are small overall (g = 0.11–0.14 vs 0.76–1.15 for vocabulary,
  Kim & Webb 2022 via Zheng 2026).
- Practice is skill-specific: input (comprehension) practice builds comprehension speed; output practice builds
  production accuracy; hybrid blocked→interleaved schedules gave the best development (Suzuki & Sunada 2019,
  `[abstract only]`). Retrieval practice on example sentences improved judgments about *new* sentences a week later
  (Kubik & Opitz 2024).
- は/が: Woods 2021 (ANU PhD thesis; 134 English-L1 learners from beginner to upper-advanced, 36 native speakers;
  cloze choice of は or が) `[abstract only]`: learners lean on sentence meaning rather than discourse information;
  even upper-advanced learners still differ from native speakers — a long-horizon target. Anzai 1985 (ANU MA thesis)
  `[abstract only]` describes は/が for subject-like nouns as among the hardest points for English speakers.
- I found no Japanese-specific experimental evidence on how to practise particles or word order; the design below
  transfers the general findings.
- Design: each grammar point = short explicit rule card + 3–5 worked examples (blocked) → input practice (choose
  meaning/function, pick the right particle in a sentence, sentence-picture match) → output practice (assemble or type
  the form, transform plain↔polite, conjugate) → from the next session, mixed practice with sibling points
  (conjugation forms and verb classes; に/で/へ; を/が; は/が in two-line dialogues). Many different sentences per
  point; test on unseen sentences. Short lags (1–3 days) early for conjugation fluency, then normal spacing.
  Word order (SOV, modifiers before nouns, particles after nouns) is best served by sentence assembly tasks (tiles) —
  a reasoned choice, not a tested one.

#### Q2.5 Listening and pronunciation (details in 1.5)
- Trainable: vowel-length identification rose ~9 points after four short sessions (66→75%, 70.3→79.4%) and
  generalised to new words, voices and sentences; fast speech and word-final contrasts stay hardest; single-rate
  fast-only training did not work; isolated words at one rate generalised poorly. Seeing the speaker's mouth helped;
  hand gestures did not. Pitch accent is very hard for English speakers; a notation that draws pitch height helped
  generalisation to new words; accent lines help pronunciation while visible, and a semester of self-directed accent
  homework improved unmarked pronunciation. HVPT overall: ~13–14-point gains, retained for months, plateau around
  ~400 minutes of training.
- Design: build the "ear" module as described in 1.5: start with long vs short vowels and single vs double
  consonants in sentences at varied rates, then moraic ん and pitch patterns with a height-drawing notation; ask the
  player to say the word aloud after each feedback (production effect + perception–production link).

#### Q2.6 What is hardest and most time-consuming; hours to milestones
- Hardest for English speakers (from the sources above): kanji volume and the form–reading–meaning triad (component
  learning helps meaning and form but leaves readings weak); look-alike characters; は/が and discourse-driven particle
  choices (persisting into advanced levels); pitch accent; fast-speech length contrasts; and sheer vocabulary size.
- Time: Japanese is among the slowest languages for English speakers — over four times as long as French, Dutch or
  Spanish (Jackson & Malone 2009 `[secondary: Tamaoka 2026]`; the familiar US government estimate of ~88 weeks /
  ~2,200 class hours is `[not opened this session]`). Study-hour bands for the five levels of the main Japanese
  proficiency test, from a language-school data set ("JLPT Study Hour Comparison Data 2010–2015", Japanese Language
  Education Center) `[secondary: Wikibooks JLPT Guide]`: learners **without** kanji background — N5 325–600 h,
  N4 575–1,000 h, N3 950–1,700 h, N2 1,600–2,800 h, N1 3,000–4,800 h; with kanji background — N5 250–450 h, N4 400–700 h,
  N3 700–1,100 h, N2 1,150–1,800 h, N1 1,700–2,600 h. These are school estimates, not research; a commercial school
  blog gives much lower, unattributed figures, which I do not use. Arithmetic for the app: 15 min/day ≈ 90 h/year, so
  by the school bands a non-kanji learner would need roughly 3.5–6.5 years of daily 15-minute sessions to reach the
  first level, if the app were the only study (efficient retrieval scheduling may beat classroom hours for vocabulary
  and kanji, but not for listening and reading fluency). Implication: show growth as items secured, retention and
  speed, not as levels; make longer or extra sessions easy for players who want faster level progress (R4 handles
  level labels and trademarks).

### Q3. Recommended 10–20 minute session structure

Default = 15 minutes (~110–150 trials at 6–8 s each); a 10-minute version keeps every phase at about two-thirds
length with about half the intake; a 20-minute version adds ~5 minutes to the skill module (input and listening),
not more new words. Percentages are of session
time. Evidence grade per element: **S** strong (meta-analyses/replications), **M** moderate (several experiments,
not L2 or not Japanese), **T** thin (one study, reasoning or my parameter).

| Phase (15 min) | Time | What happens | Doses and rules | Evidence |
|---|---|---|---|---|
| 1. Warm start | ~1 min | 5–8 due items likely to succeed (yesterday's new words first — their first next-day review); for today's new kanji compounds whose parts are known, one "guess the meaning" card each | Immediate feedback on every card | Next-day review S (spacing); guess-first for related cues M; warm-start ordering T |
| 2. Mixed review | ~6 min (40%) | Due items across types (word recall both directions, kana/kanji in words, conjugation, particles, listening of known words), scheduled by R3's model; failed items re-queued 4–8+ trials later until one correct recall (successive relearning) | Recall formats by default; recognition only for failing items; keep session success 75–90% by adjusting cue strength and format; discrimination sets mixed with 60–80% switch trials; secured items get a varied context (voice, sentence, script, theme) | Retrieval + feedback S; successive relearning S; success band M; interleaving for discrimination S/M; context variation M/T |
| 3. New items | ~3 min (20%) | 8–12 new words (5–8 plus kana for beginners), in groups of 3–4: hear → meaning (+ picture if imageable) → say aloud → mnemonic hint (optional, player-editable) → first recall after a few intervening trials; grammar: one new point at most, blocked rule + examples | No two look-alikes or near-synonyms in one batch; intake auto-adjusts to backlog and next-day recall (lower if < ~70%, raise if > ~85%) | Production effect M; pictures/gesture M; mnemonic → initial success M; intake numbers T |
| 4. Skill module (rotates) | ~3.5 min (~23%) | One of: (a) ear training (identification of length/gemination/pitch with feedback, 2+ voices, mixed rates, kana/pitch-line labels); (b) grammar practice (input then output, mixed sibling forms after the first session); (c) graded micro-input (2–6 sentences, read-while-listening, built from known words + 1–3 recent targets, ends with 1–2 retrieval questions) | Ear training in most sessions until ~400 min total; input whenever ≥ ~150 words known | HVPT S (dose plateau M); skill-specific practice M; incidental gains from input S (small per encounter) |
| 5. Closing round | ~1–1.5 min | Re-test every new item from phase 3 (long within-session lag), re-test today's failures once more; 2–3 "will you remember this next week?" predictions (calibration sample) | Items failing here start tomorrow's session | Long within-session lag S/M (d = 1.63 in Zheng 2026); calibration display T |
| 6. Result screen | ≤30 s | Headline = delayed retention ("yesterday's words: 9/11 recalled today", "last week's: 78%"), items secured, speed; not practice accuracy | No streaks; nothing that punishes a missed day | Metacognitive illusions M |

**Across sessions**
- Item life cycle: new → one correct recall in session → next day → ~1 week → ~3–5 weeks → longer (adaptive);
  "secured" after correct recalls in ≥3 separate later sessions. Shape of the interval ladder matters little;
  avoid too-short gaps.
- Interleaving: blocked introduction of any new form or contrast, interleaved from the following session; mixed
  practice of 2–4 siblings.
- Variability: rotate voices and rates from the second encounter; vary sentence frames always; vary visual/scene
  context only for items above ~80% recent success.
- Personal experiment in the first two weeks (massed/blocked vs spaced/interleaved on matched item sets), revealed at
  day 7–14 with the player's own numbers.

**Where the evidence is thin**
- Daily intake and session-share numbers (no study tests caps; my budget arithmetic).
- The best amount of interleaving (no optimum in any review) and the exact switch-trial ratio.
- Context variation as a deliberate retention booster (four studies, conflicting; none in a language app over weeks).
- Japanese-specific grammar practice (no experiments found on particles or word order; conjugation evidence borrowed
  from Spanish/French).
- Kana mnemonics (one quasi-experiment for, one experiment against for katakana) and kanji handwriting vs recognition
  (not resolved here).
- Pitch-accent training dose and its effect on comprehension; the role of talker number with synthetic voices.
- Gesture enrichment in adults on phones (evidence mostly from children and lab adults).
- Sleep timing (benefit fades by 24 h; use only for scheduling the first review).
- Transfer of any of this beyond the trained items: gains are strongest on practised items (successive relearning,
  HVPT) and smaller on new items or talkers; Kubik & Opitz 2024 and Pan 2019/2025 show transfer to *new sentences or
  verbs* within the same rule — that is the realistic "near transfer" inside the language.

---

## 2. What is recent or under-tested (2018–2026) and worth a bet

Ranked by (expected value for this app) × (evidence that it is real), with the gap each bet would test.

1. **Context-varied retrieval once an item is secure ("decontextualisation").** Smith & Handy 2014 (d = 0.71–1.14,
   almost no forgetting), Mizuho et al. ~2024 (VR scenes, less forgetting r ≈ .35); counter-evidence when retrieval
   fails (Imundo et al. 2020/21) or when the varied element is a social partner (Mizuho et al. ~2025). Never tested in
   a language app over weeks. Bet: memories practised in many surface contexts are retrieved better in untrained
   contexts — a direct LTM-transfer mechanism. Tag: *variability*.
2. **Kanji-compound meaning inference as errorful generation.** Pretesting works when cue and target are meaningfully
   related and feedback is immediate (Pan & Carpenter 2023); kanji compounds built from known kanji are exactly that.
   Untested as a training mechanic. Tag: *generation / relational structure*.
3. **Hybrid blocked→interleaved practice for Japanese conjugation, particles and look-alike characters.** Pan et al.
   2019 and 2025 (d ≈ 0.5–0.8 on new verbs), Suzuki & Sunada 2019, Nakata & Suzuki 2019 (MLJ). Not tested on Japanese
   verb forms or particles. Tag: *interleaving*.
4. **Within-session long lags + successive relearning as the item life cycle.** Zheng et al. 2026 (d = 1.63 for a
   ~10-minute lag), Vaughn et al. 2016, Higham et al. 2022/2023, Huang et al. 2025. Under-used as an explicit
   "criterion + relearning" structure in language apps. Tag: *spacing / retrieval*.
5. **Japanese HVPT with a pitch-height notation, delivered in short daily doses.** Uchihara et al. 2025 (~400-minute
   plateau), Hirata et al. 2024 (notation generalises to new words), Ochiai 2024. No app-based long-duration study of
   Japanese length + pitch training exists that I found. Tag: *perceptual learning / variability*.
6. **A built-in personal experiment against metacognitive illusions.** Kirk-Johnson et al. 2019, David et al. 2024,
   Abel et al. 2024 (goal framing). Under-tested: showing learners their *own* delayed benefit of spacing/interleaving
   inside the tool. Tag: *metamemory / explicit bridging*.
7. **Mnemonic-boosted first retrieval.** Qu et al. 2024: keyword + retrieval lifted first-round success from 25% to
   43–59% and final recall above both restudy and plain retrieval. Bet: mnemonics as a ramp into retrieval practice,
   not as the memory itself. Tag: *general strategy (mnemonics)*.
8. **Say-aloud for L2 words.** Production benefit larger for L2 than L1 words (Mem Cogn 2023), but only for
   pronounceable patterns (López Assef et al. 2023). Cheap, no microphone needed. Tag: *production / encoding*.
9. **Retrieval practice on sentences for rule generalisation.** Kubik & Opitz 2024: a week later, retrieval-practised
   learners judged *unseen* sentences better (d = 0.48). Tag: *relational structure / near transfer*.
10. **Regional/talker variety in audio.** Fichtner et al. 2025 (six regional varieties > one). For Japanese this
    would mean several voices (and possibly regional accents) — limited by available open voices (R4). Tag:
    *variability*; low priority if only synthetic voices exist.

---

## 3. Flags for the lead

Papers a design decision may depend on that I could not open in full. For each: what is needed and the working
assumption meanwhile.

1. **Kim & Webb 2022**, "The effects of spaced practice on second language learning: A meta-analysis", Language
   Learning 72(1), 269–319, https://doi.org/10.1111/lang.12479. Need: pooled estimates per moderator (number of
   sessions, lag/RI ratio, activity type, feedback timing, learning target), and the expanding-vs-equal estimate.
   Meanwhile: spaced vs massed g = 0.58 immediate / 0.80 delayed; vocabulary g = 0.76–1.15, grammar g = 0.11–0.14;
   longer > shorter spacing on delayed tests g = 0.40 (all as cited by Zheng et al. 2026); expanding ≈ equal.
2. **Latimier, Peyre & Ramus 2021**, Educ Psych Rev 33, https://doi.org/10.1007/s10648-020-09572-8. Need: CIs, the
   "number of exposures" moderator detail. Meanwhile: spaced retrieval g = 0.74; expanding vs uniform g = 0.034.
3. **Schimke, Angwin, Cheng & Copland 2021**, PB&R 28, 1811–1838, https://doi.org/10.3758/s13423-021-01980-3. Need:
   sleep effect sizes for recall, recognition, lexical integration; nap vs night. Meanwhile: small explicit-memory
   benefit that fades by 24 h (Hulme & Rodd 2023); use sleep only to time the first review.
4. **Nakata & Webb 2016**, "Does studying vocabulary in smaller sets increase learning?", SSLA 38(3)
   (Cambridge page https://resolve-he.cambridge.org/core/journals/studies-in-second-language-acquisition/article/does-studying-vocabulary-in-smaller-sets-increase-learning/E17B75ABAE1300734AF014C363D59FBC).
   Need: set sizes, spacing control, results. Meanwhile: set size is irrelevant once spacing is equal; use small
   introduction groups (3–4) for attention, not for memory.
5. **Carpenter & Mueller 2013**, "The effects of interleaving versus blocking on foreign language pronunciation
   learning", Memory & Cognition 41. Need: procedure and effect sizes (as I recall, blocking won for spelling-to-sound
   rules). Meanwhile: blocked introduction of kana rows and reading rules, interleaving only for look-alike
   discrimination after introduction.
6. **Generation-effect meta-analyses**: Bertsch, Pesta, Wiscott & McDaniel 2007 (Mem Cogn 35); McCurdy, Viechtbauer,
   Sklenar, Frankenstein & Leshikar 2020 (PB&R 27). Need: effect sizes by test type and generation constraint.
   Meanwhile: ~0.4 SD benefit, only when generation succeeds; implement generation through retrieval and guess-first.
7. **Keyword mnemonic durability**: Wang, Thomas & Ouellette 1992 (J Educ Psych 84); Wang & Thomas 1995; any modern
   L2 mnemonic meta-analysis. Need: forgetting rates of keyword-learned words over ≥1 week, receptive vs productive.
   Meanwhile: mnemonics only lift initial success; durability comes from spaced retrieval.
8. **Hypercorrection**: Butterfield & Metcalfe 2001 (JEP:LMC 27); Butler, Fazio & Marsh 2011 (PB&R 18); Metcalfe 2017
   (Annual Review of Psychology 68). Need: size and durability (high-confidence errors may return after a week).
   Meanwhile: re-test high-confidence errors in the same session and the next day.
9. **Mori & Nagy 1999** (Reading Research Quarterly 34), **Mori 2003** (Modern Language Journal 87), **Kondo-Brown 2006**
   (Language Learning 56): inferring meanings of unknown kanji compounds from components and context. Needed for bet
   #2. Meanwhile: assume inference is possible for transparent compounds and always reveal the answer immediately.
10. **Guan, Liu, Chan, Ye & Perfetti 2011** (J Educ Psych 103): handwriting vs typing for character learning. Needed to
    decide whether tracing/handwriting earns a place in the default path. Meanwhile: opt-in handwriting track,
    component assembly as default production proxy.
11. **Suzuki & DeKeyser 2017**, "Effects of distributed practice on the proceduralization of morphology", Language
    Teaching Research 21(2): the only spacing study on Japanese morphology I know of. Need: lags, measures, results.
    Meanwhile: 1–3-day lags early for conjugation fluency.
12. **Brekelmans et al. 2022** (JML 126, 104352) and **Zhang et al. 2021** (JSLHR 64(12)) full texts: talker counts
    and effect sizes for multi- vs single-talker training. Meanwhile: include voice variety (cheap) without expecting
    a large extra gain.
13. **Matsunaga 2003** (Sekai no Nihongo Kyoiku 13; hiragana mnemonics) and Matsunaga 2009 full text. Meanwhile:
    offer kana mnemonics as optional hints only.
14. **US government language-difficulty estimate for Japanese** and the primary "JLPT Study Hour Comparison Data
    2010–2015" (Japanese Language Education Center). Meanwhile: use the bands quoted in Q2.6 only as rough context and
    never in app copy as a promise.
15. **Yan, Bjork & Bjork 2016** (JEP:General 145): how hard metacognitive illusions are to mend. Meanwhile: personal
    experiment + goal framing (Abel et al. 2024).

---

## 4. Access list (tried, could not open)

| Source | Link tried | What blocked me |
|---|---|---|
| Latimier, Peyre & Ramus 2021 (Educ Psych Rev) | https://link.springer.com/10.1007/s10648-020-09572-8 | Subscription; abstract only |
| Kim & Webb 2022 (Language Learning) | https://www.bohrium.com/en/paper-details/the-effects-of-spaced-practice-on-second-language-learning-a-meta-analysis/813033326355939328-6763 ; https://eld.bl.uk/catalog/100152978253_0x000001 | Anti-bot firewall page; library catalogue gives the abstract only |
| Kim (thesis, Western University) | https://ir.lib.uwo.ca/etd/8600/ | Record page only, no PDF link shown |
| "Testing the reminding account of the lag effect in L2 vocabulary learning" (Applied Psycholinguistics) | https://resolve-he.cambridge.org/core/journals/applied-psycholinguistics/article/testing-the-reminding-account-of-the-lag-effect-in-l2-vocabulary-learning/4D03D1F5169B719D90F14BBE474015F5 | Redirect to a URL not returned by search; not followed |
| JSLHR 2024 article 24-00599 (talker variability) | https://pubs.asha.org/doi/10.1044/2024_JSLHR-24-00599 | Site returned a client error |
| "Review of laboratory studies of adult second language vocabulary training" (SSLA) | https://www.cambridge.org/core/journals/studies-in-second-language-acquisition/article/review-of-laboratory-studies-of-adult-second-language-vocabulary-training/18F0A5D1FFC829CE05931B2EEE83124A | Site returned a client error |
| "Pretesting effects on incidental L2 vocabulary learning through reading" (SSLA) | https://resolve-he.cambridge.org/core/journals/studies-in-second-language-acquisition/article/pretesting-effects-on-incidental-l2-vocabulary-learning-through-reading/8D819C67CC7562CDC3DB6F60C46B30E0 | Server error |
| Pan & Sana 2021 (JEP:Applied) | https://pubmed.ncbi.nlm.nih.gov/33793291/ | Browser-check (CAPTCHA) page; not attempted further |
| Murayama et al. 2014 (Reading repository copy) | https://centaur.reading.ac.uk/37052/1/Murayama%20et%20al_2014_PB.pdf | Bot protection; opened instead via core.ac.uk (first 55%) |
| Schimke et al. 2021 (PB&R sleep meta-analysis) | https://ouci.dntb.gov.ua/works/4KyKYZp9 | Bibliographic record and references only |
| "Learning to live with interfering neighbours" (PMC6502395) | https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6502395/ | Redirect to another host form; not followed |
| Matsunaga 2003 (hiragana mnemonics) | https://jpf.repo.nii.ac.jp/record/337/files/Sekai13_matsunaga.pdf ; https://cir.nii.ac.jp/crid/1390009224882398592 | Repository serves a signed file download (not followed: download); CiNii page rendered empty |
| Nakata & Webb 2016 (SSLA, set size) | https://resolve-he.cambridge.org/core/journals/studies-in-second-language-acquisition/article/does-studying-vocabulary-in-smaller-sets-increase-learning/E17B75ABAE1300734AF014C363D59FBC | Server error |
| Nakata & Suzuki 2019 SSLA PDF | resolve.cambridge.org PDF link | Redirect not followed; full text obtained from the Cambridge product page instead |
| Webb, Uchihara & Yanagisawa 2023 (product page) | https://www.cambridge.org/core/product/E38E3468FD2090B1FA3051051DE8E70C | Server error; full text obtained from the alternate Cambridge link |
| Fichtner et al. 2025 (SSLA) | https://www.cambridge.org/core/product/D804BDBC5017A6EAA637EF47B5B49CFA/core-reader | Paywall; abstract and references only |
| Suzuki & Sunada 2019 (SSLA) | https://www.cambridge.org/core/journals/studies-in-second-language-acquisition/article/dynamic-interplay-between-practice-type-and-practice-schedule-in-a-second-language/C01D682D82EDBD00AF29965FCA57BAF3 | Paywall; abstract only |
| Brekelmans et al. 2022 (JML) | https://ora.ox.ac.uk/objects/uuid:6d460df2-e4c8-48bc-b3ff-af4fa5c749f1 | Repository record (abstract) only |
| Zhang et al. 2021 (JSLHR meta-analysis) | https://pubs.asha.org/doi/10.1044/2021_JSLHR-21-00181 | Abstract only; author names not shown |
| Wa/ga identifiability thesis (University of Hawai‘i) | https://scholarspace.manoa.hawaii.edu/items/bdd644b5-7915-4cf8-b5f4-b7b7a511f14d/full | Cloudflare browser check |
| UMD DRUM thesis PDF (Japanese acquisition, unknown title) | https://drum.lib.umd.edu/bitstreams/41f255cc-d379-4495-a53c-5838d9c71728/download | Redirect to an API host; not followed |
| Huang et al. 2025 (PMC12649105) via fetch | https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12649105/ | Fetch redirect; read instead in the cloud browser (reading only) |

Not attempted for budget reasons (all listed in Flags): Bertsch et al. 2007; McCurdy et al. 2020; Wang & Thomas 1995;
Wang, Thomas & Ouellette 1992; Butterfield & Metcalfe 2001; Butler, Fazio & Marsh 2011; Metcalfe 2017; Carpenter &
Mueller 2013; Yan, Bjork & Bjork 2016; Levy et al. 2007; Guan et al. 2011; Mori & Nagy 1999; Mori 2003; Kondo-Brown
2006; Suzuki & DeKeyser 2017; the US government language-difficulty list.

---

## 5. References

Read-level tags as defined at the top. "Full text" here means the full text was fetched and queried with targeted
questions (often through a summarising fetch tool), not read line by line; the share fetched is noted where the tool
reported a partial read. Page numbers are omitted where I could not confirm them.

**Spacing**
- Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). Distributed practice in verbal recall tasks:
  A review and quantitative synthesis. *Psychological Bulletin, 132*(3). https://escholarship.org/content/qt3rr6q10c/qt3rr6q10c.pdf `[full text, first ~65%]`
- Cepeda, N. J., Vul, E., Rohrer, D., Wixted, J. T., & Pashler, H. (2008). Spacing effects in learning: A temporal
  ridgeline of optimal retention. *Psychological Science, 19*(11). https://doi.org/10.1111/j.1467-9280.2008.02209.x —
  full text: https://escholarship.org/content/qt0kp5q19x/qt0kp5q19x.pdf `[full text]`
- Latimier, A., Peyre, H., & Ramus, F. (2021). A meta-analytic review of the benefit of spacing out retrieval practice
  episodes on retention. *Educational Psychology Review, 33*. https://link.springer.com/10.1007/s10648-020-09572-8 `[abstract only]`
- Kim, S. K., & Webb, S. (2022). The effects of spaced practice on second language learning: A meta-analysis.
  *Language Learning, 72*(1), 269–319. https://doi.org/10.1111/lang.12479 `[abstract only; effect sizes secondary: Zheng et al. 2026]`
- Kim, S. K. (n.d.). *Spaced practice and second language vocabulary learning* (doctoral thesis, Western University).
  https://ir.lib.uwo.ca/etd/8600/ `[abstract only]`
- Serrano, R. (2022). A state-of-the-art review of distribution-of-practice effects on L2 learning. *Studies in Second
  Language Learning and Teaching, 12*(3), 355–379. https://pressto.amu.edu.pl/index.php/ssllt/article/download/35602/30649/76142 `[full text]`
- Zheng, G., Nakata, T., Clenton, J., & Boutorwick, T. J. (2026). Effects of spacing on the acquisition of explicit and
  implicit vocabulary knowledge: An approximate replication of Nakata and Elgort (2021). *Studies in Second Language
  Learning and Teaching* (online first). https://pressto.amu.edu.pl/index.php/ssllt/article/download/49487/43675/136838 `[full text]`
- Nakata, T., & Suzuki, Y. (2019). Effects of massing and spacing on the learning of semantically related and
  unrelated words. *Studies in Second Language Acquisition, 41*. https://www.cambridge.org/core/product/F58BA8D70385603B9C42E408BFCB8A10 `[full text]`
- Nakata, T. (2015). Effects of expanding and equal spacing on second language vocabulary learning. *SSLA, 37*.
  `[secondary: Serrano 2022]`
- Suzuki, Y. (2017). The optimal distribution of practice for the acquisition of L2 morphology. *Language Learning,
  67*. `[secondary: Serrano 2022]`
- Suzuki, Y., & DeKeyser, R. (2017). Effects of distributed practice on the proceduralization of morphology.
  *Language Teaching Research, 21*(2). `[secondary: Serrano 2022]`
- Nakata, T., & Webb, S. (2016). Does studying vocabulary in smaller sets increase learning? *SSLA, 38*(3).
  https://resolve-he.cambridge.org/core/journals/studies-in-second-language-acquisition/article/does-studying-vocabulary-in-smaller-sets-increase-learning/E17B75ABAE1300734AF014C363D59FBC `[not opened: server error]`

**Retrieval practice and successive relearning**
- Rowland, C. A. (2014). The effect of testing versus restudy on retention: A meta-analytic review of the testing
  effect. *Psychological Bulletin, 140*(6). https://pubmed.ncbi.nlm.nih.gov/25150680/ — PDF:
  https://courseware.epfl.ch/assets/courseware/v1/fdde2f0aa590bf3b1324077a6bf1540c/asset-v1%3AEPFL%2BDEMO%2B2020%2Btype%40asset%2Bblock/Rowland2014-meta-analysis.pdf `[full text, first ~50%]`
- Racsmány, M., Szőllősi, Á., & Marián, M. (2020). Reversing the testing effect by feedback is a matter of performance
  criterion at practice. *Memory & Cognition*. https://doi.org/10.3758/s13421-020-01041-5 — https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7498445/ `[full text]`
- Kubik, V., & Opitz, B. (2024). Far transfer of retrieval-practice benefits: Rule-based learning as the underlying
  mechanism. *Cognitive Research: Principles and Implications, 9*, 65. https://doi.org/10.1186/s41235-024-00598-y —
  https://pmc.ncbi.nlm.nih.gov/articles/PMC11461721/ `[full text]`
- Rivers, M. L., Northern, P. E., & Tauber, S. K. (2025). Does retrieval demand moderate the effectiveness of covert
  retrieval practice? *Educational Psychology Review, 37*, 61. https://link.springer.com/article/10.1007/s10648-025-10040-4 `[abstract only]`
- Huang, S., Cao, H.-W., Wang, J., & Liu, S. (2025). The moderating role of learning rounds: Effects on retrieval
  practice and context dependence in digital flashcard foreign language vocabulary learning. *Behavioral Sciences,
  15*(11), 1540. https://doi.org/10.3390/bs15111540 — https://pmc.ncbi.nlm.nih.gov/articles/PMC12649105/ `[full text, partly: abstract, introduction, method, results; read in the cloud browser]`
- Nakata, T. (2017). Does repeated practice make perfect? The effects of within-session repeated retrieval on second
  language vocabulary learning. *SSLA, 39*. `[secondary: Huang et al. 2025]`
- Pyc, M. A., & Rawson, K. A. (2009). Testing the retrieval effort hypothesis. *Journal of Memory and Language, 60*.
  `[secondary: Huang et al. 2025]`
- Dunlosky, J., Greve, M., & Badali, S. (2023). Successive relearning: An introduction and guide for educators. In
  C. E. Overson et al. (Eds.), *In their own words* (APA Division 2 e-book), 83–91. (File name also lists Wissman and
  Rawson.) https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-successive-relearning-dunlosky-greve-badali-wissman-rawson.pdf `[full text]`
- Vaughn, K. E., Dunlosky, J., & Rawson, K. A. (2016). Effects of successive relearning on recall: Does relearning
  override the effects of initial learning criterion? *Memory & Cognition, 44*, 897–909. https://link.springer.com/10.3758/s13421-016-0606-y `[results as served on the publisher page]`
- Higham, P. A., Fastrich, G. M., Potts, R., Murayama, K., Pickering, J. S., & Hadwin, J. A. (2023). Spaced retrieval
  practice: Can restudying trump retrieval? *Educational Psychology Review, 35*, 98. https://link.springer.com/content/pdf/10.1007/s10648-023-09809-2.pdf `[full text, first ~75%]`
- Higham, P. A., Zengel, B., Bartlett, L. K., & Hadwin, J. A. (2022). The benefits of successive relearning on multiple
  learning outcomes. *Journal of Educational Psychology*. https://eprints.soton.ac.uk/449677/1/Higham_et_al._in_press_JEdPsych.pdf `[secondary: Dunlosky et al. 2023]`
- Rawson, K. A., Dunlosky, J., & Sciartelli, S. M. (2013). The power of successive relearning. *Educational Psychology
  Review, 25*. `[secondary: Dunlosky et al. 2023]`

**Interleaving**
- Brunmair, M., & Richter, T. (2019). Similarity matters: A meta-analysis of interleaved learning and its moderators.
  *Psychological Bulletin, 145*. https://pubmed.ncbi.nlm.nih.gov/31556629/ — manuscript:
  https://www.psychologie.uni-wuerzburg.de/fileadmin/06020400/2019/Brunmair_Richter_in_press__2019_META-ANALYSIS_OF_INTERLEAVED_LEARNING.pdf `[full text, first ~85%]`
- Pan, S. C., Tajran, J., Lovelett, J., Osuna, J., & Rickard, T. C. (2019). Does interleaved practice enhance foreign
  language learning? The effects of training schedule on Spanish verb conjugation skills. *Journal of Educational
  Psychology, 111*. https://sc-pan.github.io/pdf/PTLOR_2019W.pdf `[full text]`
- Pan, S. C., Rodríguez Flores, S., Kaku, M. E., & Lai, W. H. E. (2025). Interleaved practice enhances grammar skill
  learning for similar and dissimilar tenses in Romance languages. *Learning and Instruction, 95*, 102045.
  https://sc-pan.github.io/pdf/PRKL_2024.pdf `[full text]`
- Firth, J., Rivers, I., & Boyle, J. (2021). A systematic review of interleaving as a concept learning strategy.
  *Review of Education*. https://strathprints.strath.ac.uk/75711/7/Firth_etal_RE_2021_A_systematic_review_of_interleaving.pdf `[full text, first ~80%]`
- Suzuki, Y., & Sunada, M. (2019). Dynamic interplay between practice type and practice schedule in a second
  language: The potential and limits of skill transfer and practice schedule. *SSLA*. https://www.cambridge.org/core/journals/studies-in-second-language-acquisition/article/dynamic-interplay-between-practice-type-and-practice-schedule-in-a-second-language/C01D682D82EDBD00AF29965FCA57BAF3 `[abstract only]`
- Nakata, T., & Suzuki, Y. (2019). Mixing grammar exercises facilitates long-term retention: Effects of blocking,
  interleaving, and increasing practice. *Modern Language Journal, 103*. `[secondary: Serrano 2022]`
- Carpenter, S. K., & Mueller, F. E. (2013). The effects of interleaving versus blocking on foreign language
  pronunciation learning. *Memory & Cognition, 41*. `[not opened this session]`

**Variability, talker variability, HVPT, Japanese speech**
- Smith, S. M., & Handy, J. D. (2014). Effects of varied and constant environmental contexts on acquisition and
  retention. *JEP: Learning, Memory, and Cognition, 40*. https://people.tamu.edu/~stevesmith/SmithHandy2014.pdf `[full text]`
- Imundo, M. N., Pan, S. C., Bjork, E. L., & Bjork, R. A. (2021). Where and how to learn: The interactive benefits of
  contextual variation, restudying, and retrieval practice for learning. *Quarterly Journal of Experimental
  Psychology*. https://journals.sagepub.com/doi/10.1177/1747021820968483 — manuscript: https://sc-pan.github.io/pdf/IPBB_2020.pdf `[full text]`
- Mizuho, T., Narumi, T., & Kuzuoka, H. (n.d., ~2024). Reduction of forgetting by contextual variation during
  encoding using 360-degree video-based immersive virtual environments. arXiv:2404.05007. https://arxiv.org/pdf/2404.05007 `[full text]`
- Mizuho, T., Narumi, T., & Kuzuoka, H. (n.d., ~2025). Effects of social contextual variation using partner avatars
  on memory acquisition and retention. arXiv:2501.09442. https://arxiv.org/pdf/2501.09442 `[full text]`
- Fichtner, F., Barcroft, J., Sommers, M., & Olejarczuk, P. (2025). Effects of sociophonetic variability on L2
  vocabulary learning. *SSLA, 47*(4), 1071–1095. https://doi.org/10.1017/S0272263125100648 `[abstract only]`
- Barcroft, J., & Sommers, M. S. (2005). Effects of acoustic variability on second language vocabulary learning.
  *SSLA, 27*. `[secondary: Fichtner et al. 2025]`
- Xie, X., Liu, L., & Jaeger, T. F. (2021). Cross-talker generalization in the perception of non-native speech: A
  large-scale replication. *JEP: General, 150*(11), e22–e56. https://doi.org/10.1037/xge0001039 — https://pmc.ncbi.nlm.nih.gov/articles/PMC8724328 `[full text, first ~55%]`
- Uchihara, T., Karas, M., & Thomson, R. I. (2025). High variability phonetic training (HVPT): A meta-analysis of L2
  perceptual training studies. *SSLA*. https://resolve.cambridge.org/core/services/aop-cambridge-core/content/view/6ABB8C1F32D88D53EA8D05A4565E76F6/S0272263125100879a.pdf/high-variability-phonetic-training-hvpt-a-meta-analysis-of-l2-perceptual-training-studies.pdf `[full text, first ~75%]`
- Zhang et al. (2021). The role of talker variability in nonnative phonetic learning: A systematic review and
  meta-analysis. *JSLHR, 64*(12), 4802–4825. https://pubs.asha.org/doi/10.1044/2021_JSLHR-21-00181 `[abstract only]`
- Brekelmans, G., Lavan, N., Saito, H., Clayards, M., & Wonnacott, E. (2022). Does high variability training improve
  the learning of non-native phoneme contrasts over low variability training? A replication. *Journal of Memory and
  Language, 126*, 104352. https://doi.org/10.1016/j.jml.2022.104352 `[abstract only]`
- Hirata, Y., & Kelly, S. D. (2010). Effects of lips and hands on auditory learning of second-language speech sounds.
  *JSLHR, 53*, 298–310. https://colgate.edu/media/12211/download `[full text]`
- Hirata, Y., Kelly, S. D., Huang, J., & Manansala, M. (2014). Effects of hand gestures on auditory learning of
  second-language vowel length contrasts. *JSLHR, 57*, 2090–2101. https://colgate.edu/media/12166/download `[full text]`
- Hirata, Y., Whitehurst, E., Cullings, E., Whiton, J., & Glenn (2006). Training native English speakers to identify
  Japanese vowel length with fast rate sentences. *Interspeech 2006*. https://www.isca-archive.org/interspeech_2006/hirata06_interspeech.pdf `[full text]`
- JASA 2008 study of length-contrast training for English listeners, PMID 18177169 (I believe Tajima, Kato, Rothwell,
  Akahane-Yamada & Munhall; names not shown on the page). https://pubmed.ncbi.nlm.nih.gov/18177169 `[abstract only]`
- Hirata, Y., Friedman, E., Kaicher, C., & Kelly, S. D. (2024). Multimodal training on L2 Japanese pitch accent:
  Learning outcomes, neural correlates and subjective assessments. *Language and Cognition, 16*(4), 1718–1755.
  https://cambridge.org/core/services/aop-cambridge-core/content/view/AB2195C963F348823C8175220F9F9EA1/S1866980824000243a.pdf/multimodal_training_on_l2_japanese_pitch_accent_learning_outcomes_neural_correlates_and_subjective_assessments.pdf `[full text, first ~85%]`
- Ochiai, K. (2024). The effects of self-directed perception training on Japanese noun accent by American learners
  of Japanese. *JALT Journal, 46*(2). https://jalt-publications.org/sites/default/files/pdf-article/jj46.2-art2.pdf `[full text]`

**Generation, production, mnemonics, pictures and gestures**
- Production effect in L1 vs L2 words, *Memory & Cognition* (2023). https://doi.org/10.3758/s13421-023-01510-7 —
  https://link.springer.com/article/10.3758/s13421-023-01510-7 `[full text; authors not shown in the text I received]`
- López Assef, B., Strahm, S., Boyce, K., Page, M. P. A., & Zamuner, T. S. (2023). Production benefits recall of novel
  words with frequent, but not infrequent, sound patterns. *Glossa, 8*(1). https://uhra.herts.ac.uk/id/eprint/10165/1/glossa-8582-l_pez_assef.pdf `[full text]`
- Qu, K., Liu, T., Qiao, Y., & Wang, P. (2024). The facilitative effect of the keyword mnemonic on L2 vocabulary
  retrieval practice. *Heliyon, 10*(3), e25212. https://pmc.ncbi.nlm.nih.gov/articles/PMC10839596 `[full text]`
- Lei, Y., & Reynolds, B. L. (2022). Learning English vocabulary from word cards: A research synthesis. *Frontiers in
  Psychology*. https://pmc.ncbi.nlm.nih.gov/articles/PMC9485613 `[full text, first ~80%; little used]`
- Andrä, C., Mathias, B., Schwager, A., Macedonia, M., & von Kriegstein, K. (2020). Learning foreign language
  vocabulary with gestures and pictures enhances vocabulary memory for several months post-learning in eight-year-old
  school children. *Educational Psychology Review, 32*. https://link.springer.com/article/10.1007%2Fs10648-020-09527-z `[full text, tables missing]`
- Mathias, B., Andrä, C., Schwager, A., Macedonia, M., & von Kriegstein, K. (n.d.). Twelve- and fourteen-year-old
  school children differentially benefit from sensorimotor- and multisensory-enriched vocabulary training.
  arXiv:2102.04720. https://pdf.arxiv.org/pdf/2102.04720 `[full text]`
- Mayer, K. M., Yildiz, I. B., Macedonia, M., & von Kriegstein, K. (2015). Visual and motor cortices differentially
  support the translation of foreign language words. *Current Biology, 25*. `[secondary: Andrä et al. 2020]`
- Bertsch, S., Pesta, B. J., Wiscott, R., & McDaniel, M. A. (2007). The generation effect: A meta-analytic review.
  *Memory & Cognition, 35*. `[not opened this session]`
- McCurdy, M. P., Viechtbauer, W., Sklenar, A. M., Frankenstein, A. N., & Leshikar, E. D. (2020). Theories of the
  generation effect and the impact of generation constraint: A meta-analytic review. *Psychonomic Bulletin & Review,
  27*. `[not opened this session]`
- Wang, A. Y., Thomas, M. H., & Ouellette, J. A. (1992). Keyword mnemonic and retention of second-language vocabulary
  words. *Journal of Educational Psychology, 84*. `[not opened this session]`

**Pretesting, feedback, hypercorrection, metacognition**
- Pan, S. C., & Carpenter, S. K. (2023). Prequestioning and pretesting effects: A review of empirical research,
  theoretical perspectives, and implications for educational practice. *Educational Psychology Review, 35*.
  https://link.springer.com/10.1007/s10648-023-09814-5 `[full text, first ~80%]`
- Pan, S. C., & Sana, F. (2021). Pretesting versus posttesting: Comparing the pedagogical benefits of errorful
  generation and retrieval practice. *JEP: Applied*. https://pubmed.ncbi.nlm.nih.gov/33793291/ `[secondary: Pan & Carpenter 2023]`
- Butterfield, B., & Metcalfe, J. (2001). Errors committed with high confidence are hypercorrected. *JEP: LMC, 27*.
  `[not opened this session]`; Metcalfe, J. (2017). Learning from errors. *Annual Review of Psychology, 68*. `[not opened this session]`
- Kirk-Johnson, A., Galla, B. M., & Fraundorf, S. H. (2019). Perceiving effort as poor learning: The
  misinterpreted-effort hypothesis of how experienced effort and perceived learning relate to study strategy choice.
  *Cognitive Psychology*. https://www.msrlab.pitt.edu/wp-content/uploads/2021/08/Kirk-Johnson-et-al-2019_Perceiving-effort-as-poor-learning.pdf `[full text, first ~50%]`
- David, L., et al. (2024). The relation between perceived mental effort, monitoring judgments, and learning outcomes:
  A meta-analysis. *Educational Psychology Review*. https://link.springer.com/10.1007/s10648-024-09903-z `[full text, first ~90%]`
- de Bruin, A. B. H., Janssen, E. M., Waldeyer, J., et al. (2025). Cognitive load and challenges in self-regulation:
  An introduction and reflection on the topical collection. *Educational Psychology Review, 37*, 65.
  https://link.springer.com/article/10.1007/s10648-025-10042-2 `[full text]` (reports Abel et al. 2024 `[secondary]`)
- Yan, V. X., Bjork, E. L., & Bjork, R. A. (2016). On the difficulty of mending metacognitive illusions. *JEP: General,
  145*. `[not opened this session]`

**Sleep, retrieval-induced forgetting, input**
- Schimke, E. A. E., Angwin, A. J., Cheng, B. B. Y., & Copland, D. A. (2021). The effect of sleep on novel word
  learning in healthy adults: A systematic review and meta-analysis. *Psychonomic Bulletin & Review, 28*.
  https://doi.org/10.3758/s13423-021-01980-3 `[bibliographic record only]`
- Schimke, E. A. E., Copland, D. A., Gomersall, S. R., & Angwin, A. J. (2023). To sleep or not to sleep? No effect of
  sleep on contextual word learning in younger adults. *QJEP*. https://doi.org/10.1177/17470218231179459 —
  https://pmc.ncbi.nlm.nih.gov/articles/PMC10960315 `[full text]`
- Hulme, R. C., & Rodd, J. M. (2023). The role of sleep in learning new meanings for familiar words through stories.
  *Journal of Cognition*. https://doi.org/10.5334/joc.282 — https://pmc.ncbi.nlm.nih.gov/articles/PMC10275344 `[full text]`
- Kimel, E., Hairston, I. S., Ben-Zion, D., Akal, Y., Prior, A., Gaskell, M. G., & Bitan, T. (2025). Vocabulary
  learning and regularity extraction: Temporal dynamics of consolidation and associations with slow-wave sleep and
  sleep spindles. *Cortex*. https://doi.org/10.1016/j.cortex.2025.07.012 — https://eprints.whiterose.ac.uk/id/eprint/231230/1/Manuscript_final.pdf `[full text]`
- Murayama, K., Miyatsu, T., Buchli, D., & Storm, B. C. (2014). Forgetting as a consequence of retrieval: A
  meta-analytic review of retrieval-induced forgetting. *Psychological Bulletin, 140*(5), 1383–1409.
  https://core.ac.uk/download/42148921.pdf `[full text, first ~55%]`
- Vlasceanu, M., Tachihara, K., Goldberg, A., & Coman, A. (2020). Lexical associations in a native and non-native
  language affect retrieval-induced forgetting. *Proceedings of the Cognitive Science Society, 42*.
  https://escholarship.org/content/qt0dj8v09t/qt0dj8v09t.pdf `[full text]`
- Hulbert, J. C., & Anderson, M. C. (2020). Does retrieving a memory insulate it against memory inhibition? A
  retroactive interference study. *Memory*. https://doi.org/10.1080/09658211.2019.1710216 — https://pmc.ncbi.nlm.nih.gov/articles/PMC7114917 `[full text]`
- Levy, B. J., McVeigh, N. D., Marful, A., & Anderson, M. C. (2007). Inhibiting your native language: The role of
  retrieval-induced forgetting during second-language acquisition. *Psychological Science, 18*. `[not opened this session]`
- Webb, S., Uchihara, T., & Yanagisawa, A. (2023). How effective is second language incidental vocabulary learning?
  A meta-analysis. *Language Teaching, 56*(2), 161–180. https://cambridge.org/core/services/aop-cambridge-core/content/view/S0261444822000507 `[full text, via fetch summary]`
- Webb, S., Yanagisawa, A., & Uchihara, T. (2020). How effective are intentional vocabulary-learning activities? A
  meta-analysis. *Modern Language Journal, 104*. `[secondary: Webb et al. 2023]`

**Japanese and characters**
- Manalo, E., Mizutani, S., & Trafford, J. (2004). Using mnemonics to facilitate learning of Japanese script
  characters. *JALT Journal, 26*(1). https://jalt-publications.org/sites/default/files/pdf-article/jj-26.1-art3.pdf `[full text]`
- Matsunaga, S. (2009). Retention of katakana as foreign scripts: The effects of mnemonics and spatial ability.
  *Journal of the National Council of Less Commonly Taught Languages, 6*, 85–112. https://doaj.org/article/af5ca5db2c014ed2aa0b0dbf67be6406 `[abstract only]`
- Matsunaga, S. (2003). Effects of mnemonics on immediate and delayed recalls of hiragana by learners of Japanese as a
  foreign language. *Sekai no Nihongo Kyoiku, 13*. https://jpf.repo.nii.ac.jp/records/337 `[not opened: download only]`
- Tashiro, Y. (2015). *The effects of online katakana word recognition training among novice learners of Japanese as
  a foreign language* (doctoral dissertation, Purdue University). https://docs.lib.purdue.edu/dissertations/AAI10075591 `[abstract only]`
- Flaherty, M., & Noguchi, M. S. (1998). Effectiveness of different approaches to kanji education with second
  language learners. *JALT Journal, 20*(2). https://jalt-publications.org/sites/default/files/pdf-article/jj-20.2-art4.pdf `[full text]`
- Chang, L.-Y., Tang, Y.-Y., Lee, C.-Y., & Chen, H.-C. (2022). The effect of visual mnemonics and the presentation of
  character pairs on learning visually similar characters for Chinese-as-second-language learners. *Frontiers in
  Psychology, 13*, 783898. https://doi.org/10.3389/fpsyg.2022.783898 `[full text]`
- Hou, F., & Jiang, X. (2022). Interference effects of radical markings and stroke order animations on Chinese
  character learning among L2 learners. *Frontiers in Psychology, 13*, 783613. https://doi.org/10.3389/fpsyg.2022.783613 —
  https://pmc.ncbi.nlm.nih.gov/articles/PMC9403612 `[full text, first ~80%]`
- Tamaoka, K., Hoàng, T. L. P., Zhang, J., Kawahara, J., & Verdonschot, R. G. (2026). How Vietnamese tackle Japanese
  kanji: Key factors behind handwriting competence in Japanese. *Frontiers in Language Sciences, 5*, 1705688.
  https://doi.org/10.3389/flang.2026.1705688 `[full text]` (reports Jackson & Malone 2009 `[secondary]`)
- Nakamura, K., & Ito, E. (2026). Effectiveness of K-code-based kanji form instruction (in Japanese). *Journal of
  Japanese Language Education Methods, 32*(2), 42–43. https://www.jstage.jst.go.jp/article/jlem/32/2/32_42/_article/-char/en `[abstract only; consulted, not used]`
- Woods, H. (2021). *L2 acquisition of interface properties: Case of Japanese wa and ga* (doctoral thesis, Australian
  National University). https://doi.org/10.25911/5QZ2-6D61 `[abstract only]`
- Anzai, Y. (1985). *Teaching WA and GA to English-speaking students* (MA sub-thesis, Australian National
  University). https://openresearch-repository.anu.edu.au/items/678bdb14-04a1-49c1-85a6-64644b45c690 `[abstract only]`
- Wikibooks contributors. *JLPT Guide/About JLPT* (cites "JLPT Study Hour Comparison Data 2010–2015", Japanese
  Language Education Center). https://en.wikibooks.org/wiki/JLPT_Guide/About_JLPT `[full text of a secondary page]`
- Guan, C. Q., Liu, Y., Chan, D. H. L., Ye, F., & Perfetti, C. A. (2011). Writing strengthens orthography and
  alphabetic-coding strengthens phonology in learning to read Chinese. *Journal of Educational Psychology, 103*.
  `[not opened this session]`
- Mori, Y., & Nagy, W. (1999). Integration of information from context and word elements in interpreting novel kanji
  compounds. *Reading Research Quarterly, 34*. `[not opened this session]`
