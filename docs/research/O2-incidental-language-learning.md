# O2 — Incidental language learning: picking up Japanese from meaningful input

Research agent O2, phase 1 (follow-up round). Written 2026-12-03 22:26 – 2026-12-03 22:48 UTC. Notes in my own words.

Read-level tags: `[full text]` = I read the full paper (or the full text through a fetch summary, marked as such);
`[abstract only]`; `[secondary: X]` = reported by source X, original not opened. Numbers are copied as the source
gives them; where a source is silent I say so.

Scope note: R2 (docs/research/R2-fast-learning-L2.md, section 1.9) already summarises Webb, Uchihara & Yanagisawa 2023
at headline level and recommends short graded inputs. This file goes deeper on the input side: encounters, spacing,
coverage, glosses, enhancement, hybrids, contextual diversity, low-effort exposure, Japanese specifics (tadoku,
furigana, kanji from reading, captions) and memory for story details. It does not repeat R2's explicit-retrieval
findings.

Owner's framing (from the brief): the goal is "organic" long-term memory, keeping track of facts while relaxed and
not paying much attention, without scaffolds such as the method of loci.

Structure: 1 Answers (Q1–Q6) · 2 Recent and under-tested · 3 Flags · 4 Access list · 5 References · 6 Appendix: source notes W1–W22 (all numbers with read levels). Web budget: 20 searches used.

## 1. Answers

Source tags in brackets (W1–W22) point to the source notes in the appendix at the end of this file, where every
number is given with its source and read level. "My inference" marks reasoning that no source tested.

### Q1. Incidental vocabulary learning from reading, listening and reading-while-listening

**Findings**
- **How much sticks.** Across 24 controlled studies, meaning-focused input without any word work taught **9–18% of
  unknown target words on immediate tests and 6–17% on delayed tests** (mean delay 34 days); overall g = 1.14
  immediate, 0.93 delayed vs controls [W1]. By mode (immediate/delayed): reading 17/15%, listening 15/13%,
  reading-while-listening 13/17% (only 2 studies), viewing 7/5% [W1]. A 2025 study with Japanese-L1 learners of
  English found the same ordering: predicted accuracy reading 28%, RWL 21%, listening 10%; meaning recall only 11 /
  6 / 3% after 10–20 encounters per word; **two-week decay 20% → 16%, the same in every mode** [W16].
- **What moderates it** [W1]: texts written for learners beat texts for native speakers (delayed g 1.34 vs 0.44);
  narrative beats expository (1.33 vs 0.43); **encounters spread over several sessions beat one session (delayed g
  1.71 vs 0.58)**; learners beyond basic level gain more at first (1.40 vs 0.70), but not at delay.
- **Number of encounters.** The correlation between encounters and learning is medium, r = .34 (Uchihara et al.
  2019) [W19, secondary]. Each extra encounter or use adds about 9.4 percentage points on immediate tests, but
  frequency drops out of the model for delayed tests: piled-up repetitions in one sitting do not last unless they span
  days [W2]. Returns diminish: about 3 points per exposure at 2 exposures, 1.25 at 8 [W12, Bisson 2014]. In an
  eye-tracking study, each encounter raised the odds of form recognition, meaning recognition and meaning recall by
  roughly 21%, 29% and 43% [W8, secondary], and summed reading time on the word predicted learning better than the
  count. After 8 encounters, L2 readers still read a word met only in the story more slowly than a known word (medium
  effect), and a pre-taught word only slightly more slowly (small effect) [W18]. A busy, fragmented input can cancel extra repetitions (10 exposures worked, 20–30 did not, in a speech-sound
  study) [W19]. No study gives a threshold number.
- **Text coverage** (share of running words known). Comprehension rises linearly with coverage, with no threshold:
  ≈ 50% comprehension at 90% coverage, ≈ 60% at 95%, ≈ 68% at 98%, ≈ 75% at 100% (+2.3 points per coverage point)
  [W11]. Listening reached adequate comprehension near 95% [W11]; documentary viewing near 80–95% (images help) [W11].
  A Japanese-as-a-foreign-language programme chose books so that each learner knew ≥ 95% of the words [W10].
- **Glosses.** Glossed reading: 45.3% immediate / 33.4% delayed vs 26.6% / 19.8% without glosses (42 studies) [W3].
  **Multiple-choice glosses** (pick the meaning from options) were the most effective; L1 glosses beat L2 glosses;
  text, picture and audio glosses did not differ; in-text glosses and end glossaries were weakest [W3]. Dictionary
  searching tends to lower delayed retention (time spent searching displaces processing) [W2].
- **Input enhancement and noticing.** Bolding target items raised 1-week meaning recall (e.g., 0.39 → 0.57 with a
  definition after the text) [W18]. Underlining in captions drew the eyes (skipping .27 → .17), and learning followed
  the extra reading time [W18]. Enhancement effects in captions faded within about two weeks [W6]. Knowing that a
  vocabulary check will come raised attention to glossed words and form recall (d = 0.74; d = 0.61 at one week)
  without hurting comprehension [W18]; a pretest before reading had only a small, non-significant effect [W8].
  Enhancement may reduce memory for unenhanced text (Choi 2017) [W18, secondary].

**Boundary conditions.** Most studies are English L2, short-term, with pseudowords or low-frequency nouns, and test
only form–meaning links; delayed tests are scarce (k = 9 in W1). Japanese-L1 learners of English appear in W7 and
W16; learners of Japanese appear in almost none of the controlled studies.

**Design recommendation**
- Treat input as the **depth-and-maintenance** layer, not the intake engine: unaided input teaches roughly one or two
  new words per short text, which explicit spaced retrieval beats per minute by an order of magnitude (R2 §1.9).
- Coverage: **≥ 98% known running content tokens for reading, ≥ 95% for listening**, counting particles and
  auxiliaries as known only once taught (R4's token proxy). At most **1–3 learning targets per story**, at most about
  one per 25–50 running words; any other unknown word is glossed automatically and never tested.
- Glosses: English, on tap, one tap away. On a target's **first** appearance use a quick multiple-choice gloss (three
  English options, one tap) — the most effective gloss type and an "infer then confirm" moment; afterwards a plain
  tap-gloss. No dictionary look-up flow.
- Enhancement: mark learning targets with a quiet dotted underline (not colour blocks); drop the mark once the word is
  secured in the scheduler. Never mark more than 3 items per screen.
- Encounters: each target meets the player in **≥ 3 different stories across ≥ 3 days** within its first ~10 days,
  in addition to its retrieval reviews (my inference from W1, W2, W7, W19; parameter in one config module).

### Q2. Hybrids: incidental exposure plus retrieval or focus on form; contextual diversity

**Findings**
- **One quick test right after a story** is the strongest cheap add-on: adults who were tested once immediately
  after reading a story recalled story-learned meanings **28.8 percentage points better the next day** than untested
  items (10.6 points for intentionally learned items); a multiple-choice check worked as well as cued recall
  [W8, Hulme & Rodd 2021]. Story-learned meanings showed no forgetting over 24 h on multiple choice (83.9 → 83.1%)
  while intentionally learned ones dropped (96.0 → 87.9%) [W8].
- **Infer first, confirm after.** Definitions given **after** reading beat definitions before reading, and both beat
  none: 1-week meaning recall 0.57 (after, bold) vs 0.34 (before, bold) vs 0.07 (none, bold); after vs before odds
  ratio 2.81 at delay [W18, Tadayonifar 2025].
- **Pre-teach, then read.** A short pre-reading study of the words (definitions + matching) followed by reading gave
  meaning recall ≈ 5.4 of 6 for L2 readers vs ≈ 2.3 of 6 for reading only, and beat the same instruction without the
  story [W18, Pellicer-Sánchez 2020/21]. Intentional repeated reading beat the incidental version [W21].
- **Covert retrieval inside the story** (an uninformative context that forces recall) helps only when recall succeeds;
  informative contexts are the safer default [W8, van den Broek 2022]. Tasks that make the learner judge a word
  against context ("evaluation") or use it in a new sentence add about 8–23 points [W2].
- **Neither alone is enough**: the authors of the incidental meta-analysis conclude that incidental and intentional
  learning both work but neither builds comprehensive word knowledge quickly [W1]; intentional activities yield about
  39% on delayed meaning recall vs 6–17% incidentally, with different designs (R2 §1.9).
- **Contextual diversity (CD).** At a fixed 8 exposures, spreading them over 8 texts gave ≈ 28–30% recall vs ≈ 3%
  in one text, in L1 and L2 alike [W7, Frances 2020]. Diverse contexts build meanings that transfer to **new**
  contexts (≈ 60 vs 53%), while one-topic learning wins in **familiar** contexts (≈ 68 vs 53%) [W7, Norman]. Without
  an anchor, one consistent topic beat six topics; after 5 anchoring exposures in one topic, varied contexts helped
  [W7, Mak]. In 124 Japanese-L1 learners, high CD beat low CD on 1-week recognition (d = 0.26) and the benefit grew
  with vocabulary size; low-vocabulary learners did better with low CD [W7, Oikawa & Uchihara 2026]. Meta-analysis:
  d = 0.44, but only three L2 studies [W19, Chen 2026].
- **Re-reading the same story**: five readings daily vs weekly — daily gave bigger immediate gains; weekly gave better
  long-term retention in the incidental study [W21]; in the intentional replication daily won, with uneven test delays.

**Most retained words per minute (my synthesis).** For brand-new words, explicit spaced retrieval is fastest. The best
hybrid per minute is **pre-teach (explicit, a few seconds per word) → meet in a story (informative context) → one
quick check straight after → re-meet in different stories on later days**. Each step has direct support (W8, W18, W7,
W1); the full chain has not been tested as a package.

**Design recommendation**
- Two entry routes for a target word: (a) **explicit first** (learned in the retrieval module, then scheduled into
  stories as an anchor-then-vary series); (b) **story first** for strong players (≥ ~1,000 words): met in context with
  a multiple-choice gloss, confirmed after the story, and offered to the scheduler with one tap ("keep this word").
- **Anchor then vary.** A new word's first 2–3 story encounters sit in one recurring storyline or scene; later
  encounters move to other characters, places, speakers and genres. Below ~500 known words, keep stories in narrow
  topical series; widen the variety as vocabulary grows (Oikawa's crossover is a different test and language, so
  set the switch point as a parameter, initially 500 words, and tune it from the logs).
- **Post-story check, every story**: 2–4 items in ~30 s — one or two target words (alternate multiple-choice and typed
  or spoken recall), one story detail; reveal the answer at once.
- Inside stories, contexts stay informative; do not write deliberately opaque "retrieval" sentences for words the
  player is unlikely to recall.

### Q3. Relaxed, low-effort exposure: extensive listening, captioned video, background exposure, sleep

**Findings**
- **Extensive listening** taught fewer words than reading: listening-only about a third of reading's learning [W16];
  in a JFL programme, the listening group gained ~1,181 headwords vs ~1,444 for reading, RWL and controls alike
  (n.s.), and some listeners could not stay focused [W10]. For understanding what is heard, **hearing it again** and a
  short topic preview help most; vocabulary lists help least and raise anxiety [W22].
- **Captioned video**: L2 audio + L2 captions d = 1.73 (k = 5) vs L1 subtitles d = 0.43 (k = 6) for vocabulary, a
  non-significant difference across 20 studies with very high heterogeneity; animation highest [W4]. Uncaptioned
  viewing g = 0.89 pre–post [W5]; viewing teaches only 5–7% of target words [W1]. Retention after viewing can collapse
  (38.74% → 2.20% at 3 weeks in one study) or hold (36.82% → 33.76% at 1 week in another) [W5]. Captions help word
  form, dual (L2 + L1) text helps meaning, complete novices gain little, and difficulty must match level [W6].
- **Background / ambient exposure.** Sound played during an unrelated task, with no meaning on offer, taught nothing
  about meaning (audio-only = control) [W12, Bisson 2015]. Welsh words heard and seen with a picture during an
  unrelated letter-search task were learned faster in a later explicit task (savings), with the gain front-loaded in
  the first few exposures [W12, Bisson 2014]; with audio + English translation + picture, an advantage remained at one
  week, with audio + translation it was only a trend [W12, Bisson 2015]. Word segmentation from a speech
  stream survived a demanding distractor task (familiarity above chance), but full attention gave stronger learning
  [W12, Batterink & Paller 2019]. Alternating short practice blocks with background exposure to the same sounds
  matched twice the practice for a sound contrast [W12, Wright et al. 2015, secondary].
- **Sleep.** Playing cues of already-learned material during deep (NREM) sleep: g = 0.29, bias-corrected 0.13–0.21;
  language tasks 0.40 in NREM; REM and waking cues do nothing; cues must not wake the sleeper; learning new material
  during sleep is not supported [W13]. The plain sleep benefit for new words fades by 24 h (R2 §1.9).
- O1 covers divided attention, test expectancy and levels of processing for non-language material.

**Design recommendation**
- **Relaxed modes are top-ups, never the core**, and the app says so: "This keeps words warm and tunes your ear; it
  does not add new words."
  1. **Story radio**: listening-only replays of stories the player has already read and understood, at natural speed,
     with optional screen-off playback where the browser allows it. Bets: perceptual tuning, familiarity, story
     memory through re-hearing (W12, W22). Not scored.
  2. **Picture glimpses (bet)**: a calm, self-advancing slideshow of word + picture + audio for words the player has
     not yet studied, to be used while doing something else; later explicit learning of those words is compared with
     matched unseen words (savings), which gives the player a personal answer to "does ambient exposure help me?"
     (W12). Only imageable words. Cap at ~6 exposures per word (diminishing returns).
- **Video**: no authentic video in v1 (licences, coverage, weak retention). Animated or illustrated story scenes with
  Japanese captions (kana with furigana per the player's kanji state) and an English line on tap fit the evidence.
- **Sleep**: no cueing feature. Use sleep for timing only: a short evening story or review, and the morning
  story-memory check (W13, R2).

### Q4. Japanese specifics: tadoku, kanji from reading, furigana, captions in kana or kanji

**Findings**
- **Tadoku / extensive reading in Japanese.** 144 third- and fourth-year JFL learners, 14 × 50-min sessions, books
  chosen so each learner knew ≥ 95% of the words: reading rate rose slightly in all reading groups (RWL +5.88 cpm,
  reading +4.64, listening +3.98, control +1.38; n.s.), and vocabulary size grew by ~1,444 headwords **in the control
  group too** — no advantage over control in this short programme [W10, Peterson & Warnick]. Second-semester beginners
  can do extensive reading (13 learners, 190 graded readers in 18 weeks, ~78% self-rated comprehension), but at ~7
  minutes per short book a 45-book target was out of reach [W10, Mohar 2024]. Intermediate readers became faster on
  one of two graded readers after a 3-month course and recalled more of the story (tiny sample) [W10]. General ER
  reviews: gains in motivation, vocabulary and fluency, but classroom learners need much guidance [W10].
- **Kanji from reading.** No study found that measures how many kanji or kanji readings English speakers pick up from
  reading alone. Inferring the meaning of a new compound of familiar kanji works best with both the kanji and the
  context, and at group level the two clues add up — but **nearly half of 74 English-speaking learners used only
  one** [W20, Mori 2002]. Learners appear to rely on a kanji word's reading when identifying it [W9, Yanamoto]; kanji
  whose phonetic component matches the reading are recalled better [W9, Hagiwara].
- **Furigana.** No study tested whether furigana helps, hinders or delays kanji learning for adult English-speaking
  learners over days or weeks. Furigana helped learners infer the meanings of unknown kanji words while reading
  [W9, Palmer 2012, abstract]; it did not change comprehension in Japanese L1 pupils [W9]; adult beginners with pinyin
  over every Chinese character still looked mainly at unfamiliar characters and found the pinyin distracting, whereas
  children leaned on it [W9, Wang 2022]. Extra visual cues during character learning can cost attention [W9, Hou &
  Jiang 2022 via R2]. Memory research predicts that a reading that is always visible is not retrieved, so it is learned
  less (my inference; untested here).
- **Captions in kana or kanji.** No controlled study for learners of Japanese. Chinese learners of Japanese prefer
  Mandarin subtitles, and the more motivated and vocabulary-minded use Japanese captions more [W17]; beginners
  struggled with authentic captioned shows [W17]. RWL helped kana words but not kanji cognates for Chinese-L1 readers
  [W9, Guan 2020].

**Design recommendation**
- **Generated graded stories are the app's tadoku.** Print graded readers cannot fit each player's known words and run
  out quickly (Mohar); the app can generate micro-stories from the player's own known items (R4's pipeline) and
  re-use them across days. Keep the tadoku spirit (choice, pleasure, no testing of every word) in a **free-reading
  shelf**, separate from the scored stream.
- **Furigana policy: "earn the reading."**
  - Kanji not yet taught: show furigana always.
  - Kanji whose reading is being learned in this word: **furigana on tap** (or after a short delay, ~1.5 s, so the
    player tries first); a tap counts as a "peek" for the scheduler.
  - Kanji secured: no furigana; long-press shows it.
  - **In-app experiment (bet):** randomly assign half of eligible kanji words to always-on furigana and half to
    on-tap, then compare kanji-reading recall at 1 and 4 weeks. The player sees their own result.
- **Kanji compounds in stories**: when both kanji are known, prompt both clue sources once ("the two kanji mean … and
  …; what fits here?"), then confirm after the sentence (W20, W18).
- **Captions**: every story's audio has Japanese text in kana + furigana per the rules above, plus an English line on
  tap; the player can hide the text for listening-only rounds.

### Q5. Memory for story details in a second language

**Findings**
- **How much is remembered depends on language first.** In immediate retelling of four short stories, idea units
  rose with proficiency and fell with story length (e.g., 16.55 → 4.00 for modest learners, 25.23 → 11.60 for L1
  speakers, short → long), and **the number of common phrases a learner could reproduce explained 60–90% of the
  variance** [W14, Coulson 2024]. L2 story recall therefore measures language and memory together.
- **What improves understanding and memory of a story:** topic background and hearing it again were the best
  listening supports (19.12 and 17.95 of 30 vs 14.90 for pre-taught vocabulary) [W22]; story-learned word meanings
  held for 24 h and an immediate test boosted next-day recall [W8]; pictures helped one-week retention of words
  (W12) but did not improve children's retelling (W14); repeated retelling under shrinking time with sentence-level
  images improved fluent use of target words in a 9-day web study (W14, RetAssist).
- **Prediction and curiosity** boost memory for **the answer they target**: guessing before feedback helped the
  guessed item (88.9 vs 79.3%) but nothing shown in between [W15, Hollins 2022]; curiosity helped unrelated material
  only within ~2–4 s (+15.8 points at 2 s at one day, none at 6–8 s) [W15, Murphy 2021]; high curiosity even lowered
  memory for unrelated facts nearby [W15, Keller 2024]; making a prediction raised curiosity (d = 0.41) [W15].
- **How it is tested**: free recall scored by idea units (the clinical logical-memory format, which R1 says not to
  clone), retelling rated by raters, multiple-choice and true/false, sequencing. Verbatim wording: no source on L2
  verbatim memory was opened this session (background: verbatim form fades much faster than meaning — unverified).

**Design recommendation**
- **Story-memory checks that separate memory from language:** ask about details in English or by picture choice
  ("Who brought the umbrella?" → three character portraits), and in Japanese only for details whose words are
  secured. Detail types rotate: who, what, where, which came first (order), who said it (source), and an exact-phrase
  item for advanced players.
- **Prediction prompt aimed at a detail worth keeping**: once per story, pause before a key line ("What will Aoi
  buy?"), take a one-tap guess, then play the line within ~2 s. Aim it at a line that contains a learning target.
- **Retelling round (optional)**: after a story, rebuild it by ordering 4–6 picture tiles, then (advanced) retell
  aloud or type 2–3 sentences, with a second, shorter round. Not the clinical format: no read-aloud of a stand-alone
  paragraph and no idea-unit scoring at a fixed delay.
- Story memory is reported as **its own curve** (immediate, next day, one week), so the player can see whether story
  details last longer over the weeks — an untrained-format probe for episodic memory belongs to R1/R3's probe set.

### Q6. A comprehension-first stream: concrete parameters

**Text and audio types.** Narrative first (W1: narrative ≫ expository), written for learners (W1), in **series with
recurring characters and places** (anchoring, W7; fits R1's names thread), mostly dialogue plus short narration, two
or more voices (R2: talker variability). Later: diary entries, messages, notices, short explainers for variety.

**Length (design parameters).**

| Player's known words | Story length | Audio | Targets per story |
|---|---|---|---|
| < 150 (kana not yet fluent) | codeswitched: an English mini-story with 3–6 Japanese words in kana + audio | 20–40 s | 1–2 |
| 150–500 | 3–6 sentences, all Japanese | 20–60 s | 1–2 |
| 500–1,000 | 8–15 sentences | 1–2 min | 2–3 |
| > 1,000 | 300–800 words (episodes of a series) | 2–5 min | 2–3 |

The codeswitched row rests on Ong & Zhang 2018 (L1 text with five L2 words: d = 1.27 at one week, secondary) and van
den Broek 2022 (after a brief study phase, meeting the L2 words again inside an L1 story raised recall 1–2 days later
from 12–35% for unread control words to 44–62%) [W8]; it is a bet for Japanese. The Japanese words appear in kana
with audio, so the row also gives kana practice in context.

**Share of unknown words.** ≥ 98% known content tokens in reading, ≥ 95% in listening; ≤ 1 target per ~25–50 running
words and ≤ 3 per story; everything else unknown is glossed and untested (W11, W1).

**How words re-appear.** Anchor (first 2–3 encounters in one storyline within 1–2 days), then vary (≥ 3 further
stories with different characters, places or voices) on a widening schedule (same day, next day, ~4 days, ~10 days),
selected so that a story re-uses words that are **close to due** in the scheduler, where a reminder helps most (my
inference). Re-reads of a whole story follow the same widening gaps (W21). Total ≥ 6–10 encounters per target in its
first two weeks, counting story encounters and retrieval reviews.

**Checks.**
- Immediately after each story: 2–4 items, ~30 s: target words (multiple choice and recall alternating) and one
  detail; definitions shown after the story, never before, for story-first words (W8, W18).
- Next session (ideally next day): 1–2 detail questions about yesterday's stories, unannounced in content but
  expected in format (W15; expectancy effects belong to O1); and a one-week detail question for a random sample.
- Story-first words that the player keeps enter the scheduler; words never kept still reappear in stories (they
  remain "incidental" items, which allows an in-app comparison of story-only vs story + retrieval words).

**Balance with explicit spaced retrieval (design parameters, tune from logs).**
- Retrieval stays the intake engine. Story stream share of active session time: **~20–25% at 150–500 words, ~30–35% at
  500–1,000, ~40–50% above 1,000**; codeswitched micro-stories (1–2 min) before that. Relaxed modes (story radio,
  picture glimpses, free-reading shelf) sit outside the session and are not counted.
- A story stream session never introduces more than 3 targets; new-word intake is counted against R2's daily intake
  budget.

**Transfer bets carried by the stream (for the portfolio tags).** Contextual variability (new-context use, W7);
retrieval after input (W8); narrative binding of who/what/where/order (episodic, R1); prediction-driven attention
(W15); audio–text integration (W16).

## 2. What is recent or under-tested (2018–2026) and worth a bet

1. **Anchor-then-vary contextual diversity, keyed to vocabulary size** (Mak et al. 2021; Norman et al.; Oikawa &
   Uchihara 2026 with Japanese-L1 learners; Chen, Miller & Ke 2026 meta-analysis with only three L2 studies) [W7,
   W19]. Bet: an adaptive schedule that keeps a new word in one storyline for its first encounters and then scatters
   it across stories, with the switch point tied to the player's known-word count. Measurable in-app: new-context vs
   familiar-context checks.
2. **One quick check straight after every story** (Hulme & Rodd 2021, L1 adults; +28.8 points next day) [W8]. Never
   tested with L2 Japanese; cheap; doubles as measurement.
3. **Infer during the story, confirm after it, with the target bolded** (Tadayonifar, Elgort & Siyanova-Chanturia
   2025) [W18]. Under-tested beyond phrasal verbs.
4. **Codeswitched (English-with-Japanese) micro-stories for absolute beginners** (Ong & Zhang 2018; van den Broek
   et al. 2022) [W8]. Large, durable effects in two studies with alphabetic or Chinese-English pairs; untested for an
   L2 with a new script. Bet: gives day-one learners meaningful input before they can read Japanese text.
5. **"Earn the reading" furigana, with a within-player experiment** (always-on vs on-tap furigana per word) [W9]. No
   study exists for adult learners; the app can generate the first evidence and show each player their own result.
6. **Picture glimpses with a savings test** (Bisson et al. 2014, 2015) [W12]. Ambient exposure with meaning on offer
   speeds later learning in the lab; nobody has tested it as a daily low-effort mode. Bet and built-in measurement.
7. **Reading-ahead-friendly RWL** (TwiLex Group 2024; Malone & Hui 2026; Firestone et al. 2025) [W16]: no forced
   lockstep highlighting; audio as support the eyes may outrun.
8. **Prediction prompts aimed at a target detail, answered within ~2 s** (Murphy et al. 2021; Hollins et al. 2022;
   Keller et al. 2024) [W15]. Recent work narrows curiosity effects to the gap-closing answer; aiming the prompt at a
   line that carries a learning target is a new combination.
9. **Repeated retelling with shrinking time and pictures** (RetAssist 2024) [W14]: an enjoyable rehearsal format from
   human–computer interaction research, untested for Japanese.
10. **Re-reading on a widening schedule inside a varied stream** (Serrano & Huang 2018, 2021) [W21]: the two studies
    disagree on daily vs weekly; a widening schedule is untested.

## 3. Flags for the lead (papers a core decision may lean on, not opened in full)

| Rank | Reference | Link | What is needed | Assumption meanwhile |
|---|---|---|---|---|
| 1 | Uchihara, T., Webb, S., & Yanagisawa, A. (2019). The effects of repetition on incidental vocabulary learning: A meta-analysis of correlational studies. *Language Learning*. | https://doi.org/10.1111/lang.12343 | Moderators: spacing of encounters, visual support, learners' vocabulary size, engagement, test format; shape of the dose–response; any frequency band where gains level off | r = .34; diminishing returns; each target ≥ 3 stories over ≥ 3 days (config value) |
| 2 | Yanagisawa, A., Webb, S., & Uchihara, T. (2020). How do different forms of glossing contribute to L2 vocabulary learning from reading? A meta-regression analysis. *SSLA*. | https://www.cambridge.org/core/product/38124150D59DF3039EE1FF5AE88FE922 | Effect of gloss location (pop-up/hyperlink vs margin), details of multiple-choice glosses (options, feedback), interactions with delay and test type, effect sizes | English tap-glosses; a multiple-choice gloss on a target's first appearance |
| 3 | Serrano, R., & Huang, H.-Y. (2018). Learning vocabulary through assisted repeated reading: How much time should there be between repetitions of the same text? *TESOL Quarterly*. | https://doi.org/10.1002/tesq.445 | Scores, test delays, effect sizes for daily vs weekly re-reading | Re-reads on a widening schedule (same day, next day, ~4 d, ~10 d) |
| 4 | Ong & Zhang (2018), codeswitched reading study (journal not named in the secondary source, Thomas 2020) | via Thomas 2020: https://scholarspace.manoa.hawaii.edu/server/api/core/bitstreams/5328ad9f-9901-453c-9c58-18434fa56563/content | Journal, procedure, share of L2 words, maximum score, whether learners knew the words were L2 targets, delayed-test format | Codeswitched micro-stories for players below ~150 words, as a measured bet |
| 5 | Palmer, J. A. (2012). *The effect of furigana on lexical inferencing of unknown kanji words* (MA thesis, BYU). | https://scholarsarchive.byu.edu/etd/3235 | Sample, proficiency, numbers, and whether any later test of kanji readings was made | Furigana on tap for kanji whose reading is being learned; run the within-player experiment |
| 6 | Pagán, A., & Nation, K. (2019). Learning words via reading: Contextual diversity, spacing, and retrieval effects in adults. *Cognitive Science*. | https://doi.org/10.1111/cogs.12705 | Retrieval × diversity interaction, effect sizes, test delays | Post-story check rather than covert retrieval in the text |
| 7 | Wright, B. A., Baese-Berk, M. M., et al. (2015), *Journal of the Acoustical Society of America* (exact title and author list not verified; known only from a magazine report). | (not searched; only a magazine report was read) | Sample, exposure schedule, effect sizes, whether it holds for word-level learning | "Story radio" is a top-up for the ear, not counted as practice |
| 8 | Mori, Y. (2002). Individual differences in the integration of information from context and word parts in interpreting unknown kanji words. *Applied Psycholinguistics, 23*(3), 375–397. | https://doi.org/10.1017/S0142716402003041 | Share of integrators, item design, whether integration can be trained | Prompt both clue sources once per compound, then confirm |
| 9 | Puimège, E., Caltabellotta, E., & Peters, E. (2025). Pretesting effects on incidental L2 vocabulary learning through reading. *SSLA, 47*(3), 774–793. | https://doi.org/10.1017/S0272263125100910 | Numbers per pretest type; delays | Pretests neither help nor hurt; use the post-story check instead |

Closes or narrows earlier flags: R2's "95–98% coverage rule, not opened" is now read in full (Schmitt, Jiang & Grabe
2011: linear, no threshold) [W11]; R2's flag on the Mori kanji-compound studies is narrowed to abstract level [W20].

## 4. Access list (sources tried and not opened in full)

| Source | Link tried | What blocked it |
|---|---|---|
| Uchihara, Webb & Yanagisawa 2019 | https://zendy.io/title/10.1111/lang.12343 ; https://scinapse.io/papers/2920898950 | Empty page; reCAPTCHA browser check |
| Yanagisawa, Webb & Uchihara 2020 (glossing) | https://cambridge.org/core/journals/studies-in-second-language-acquisition/article/how-do-different-forms-of-glossing-contribute-to-l2-vocabulary-learning-from-reading/38124150D59DF3039EE1FF5AE88FE922 | Abstract and references only |
| Puimège, Caltabellotta & Peters 2025 | https://www.cambridge.org/core/product/8D819C67CC7562CDC3DB6F60C46B30E0 | Paywall; abstract only |
| Robb & Ewert 2024 | https://www.cambridge.org/core/journals/language-teaching/article/classroombased-extensive-reading-a-review-of-recent-research/30D66954997FCF1236B077AED3D3D8C1 | Paywall; abstract only |
| Pagán & Nation 2019 | https://figshare.le.ac.uk/articles/journal_contribution/Learning_Words_Via_Reading_Contextual_Diversity_Spacing_and_Retrieval_Effects_in_Adults/10199570 | Repository embargo; abstract only |
| Mohar 2024 (RFL) and another RFL article on Japanese ER | https://scholarspace.manoa.hawaii.edu/server/api/core/bitstreams/7724a5cd-614c-4548-b775-b738e5db91cf/content ; https://nflrc.hawaii.edu/rfl/item-detail/604 | Cloudflare browser check on the repository; NFLRC page gives the abstract |
| RFL 33(2) article (title unknown) | https://scholarspace.manoa.hawaii.edu/bitstream/10125/67407/1/33_2_10125-67407.pdf | Cloudflare browser check |
| Language Teaching Research 2022 article (Reading repository) | https://centaur.reading.ac.uk/108688/8/13621688221140521.pdf | Bot protection (Anubis) |
| Palmer 2012; Wang 2022 (BYU theses) | https://scholarsarchive.byu.edu/etd/3235 ; https://scholarsarchive.byu.edu/etd/9461/ | Abstract pages; full PDFs are download links (not followed) |
| Serrano & Huang 2018 | https://diposit.ub.edu/dspace/handle/2445/164091?mode=full | Record and abstract; PDF is a download link not returned by search (not followed) |
| Chan et al. 2019 | https://link.springer.com/article/10.1007/s10936-018-9600-9 | Paywall; abstract only |
| Current Psychology 2017 article | https://link.springer.com/article/10.1007%2Fs12144-017-9760-z | Client error |
| Mori 2002; Mori 1996 | https://www.cambridge.org/core/journals/applied-psycholinguistics/article/abs/individual-differences-in-the-integration-of-information-from-context-and-word-parts-in-interpreting-unknown-kanji-words/AC24CA1CA69714F78EBAC324318B7FF7 ; https://ideals.illinois.edu/items/22896 | Paywall; dissertation restricted to the university |
| Chang & Read 2006 | https://researchspace.auckland.ac.nz/handle/2292/18245 | Abstract only |
| Guan 2020; Peng, Liang & Sasao 2022; Yoshino, Kano & Akahori 2000 | NTNU scholar page; J-STAGE pages (see References) | Abstract pages only |
| Partly read (fetch limit or truncation): ILH Plus (~92%), Mak et al. (~80%), van den Broek et al. 2022 (~70%), Hu et al. 2020 (~70%), Kim et al. 2023 (~70%), TwiLex 2024 (~65%), Lee & Lloyd 2025 (~70%), Chen, Miller & Ke 2026 (~60%), Malone & Hui 2026 (~58%), RetAssist (~55%) | see References | Page longer than the reader's limit or truncated before results |
| Not searched (budget): Wright et al. 2015 (JASA); Baese-Berk & Samuel 2016; Montero Perez et al. 2013 (captions meta-analysis); Peters & Webb 2018; Webb & Chang 2015; Pellicer-Sánchez 2016; Choi 2017; Ong & Zhang 2018; Mohamed 2018; Sachs 1967 | — | Web budget (20 searches) used up |

## 5. References

Read-level tags as above. "via fetch summary" = the fetch tool returned a model summary of the full page.

**Meta-analyses and reviews**
- Webb, S., Uchihara, T., & Yanagisawa, A. (2023). How effective is second language incidental vocabulary learning? A
  meta-analysis. *Language Teaching, 56*(2), 161–180. https://cambridge.org/core/services/aop-cambridge-core/content/view/S0261444822000507 `[full text, via fetch summary]`
- Yanagisawa, A., & Webb, S. (2022). Involvement Load Hypothesis Plus: Creating an improved predictive model of
  incidental vocabulary learning. *Studies in Second Language Acquisition* (FirstView 2021). https://www.cambridge.org/core/services/aop-cambridge-core/content/view/5C5984B326F37FBF3A3DDA3C0EB2996C/S0272263121000577a.pdf/involvement-load-hypothesis-plus-creating-an-improved-predictive-model-of-incidental-vocabulary-learning.pdf `[full text, via fetch summary, ~92%]`
- Yanagisawa, A., Webb, S., & Uchihara, T. (2020). How do different forms of glossing contribute to L2 vocabulary
  learning from reading? A meta-regression analysis. *SSLA*. https://www.cambridge.org/core/product/38124150D59DF3039EE1FF5AE88FE922 `[abstract only]`
- Uchihara, T., Webb, S., & Yanagisawa, A. (2019). The effects of repetition on incidental vocabulary learning: A
  meta-analysis of correlational studies. *Language Learning*. https://doi.org/10.1111/lang.12343 `[secondary: Lee & Lloyd 2025]`
- Reynolds, B. L., Cui, Y., Kao, C.-W., & Thomas, N. (2022). Vocabulary acquisition through viewing captioned and
  subtitled video: A scoping review and meta-analysis. *Systems, 10*(5), 133. https://www.mdpi.com/2079-8954/10/5/133/htm `[full text, via fetch summary]`
- Sutton, D., & Webb, S. (2026, online 18 Feb). The effects of audiovisual input on second language learning: A
  meta-analysis (Cambridge University Press journal; journal name not shown in the copy read). https://www.cambridge.org/core/product/9B61BAEF14F110F01148E398D171634A/core-reader `[full text, via fetch summary]`
- Wei, R., & Fan, L. (2022). On-screen texts in audiovisual input for L2 vocabulary learning: A review. *Frontiers in
  Psychology, 13*, 904523. https://pmc.ncbi.nlm.nih.gov/articles/PMC9136233 `[full text, via fetch summary]`
- Chen, S., Miller, R. T., & Ke, S. (2026). The effect of contextual diversity on L1 and L2 word learning: A
  systematic review and meta-analysis. *Applied Psycholinguistics, 47*, e26. https://www.cambridge.org/core/product/56CB12725024BBE5DD57F374008F193D/core-reader `[full text, via fetch summary, ~60%]`
- Hu, X., Cheng, L. Y., Chiu, M. H., & Paller, K. A. (2020). Promoting memory consolidation during sleep: A
  meta-analysis of targeted memory reactivation. *Psychological Bulletin*. https://pmc.ncbi.nlm.nih.gov/articles/PMC7144680 `[full text, via fetch summary, ~70%]`
- Robb, T. N., & Ewert, D. (2024). Classroom-based extensive reading: A review of recent research. *Language
  Teaching, 57*(3), 295–324. https://www.cambridge.org/core/journals/language-teaching/article/classroombased-extensive-reading-a-review-of-recent-research/30D66954997FCF1236B077AED3D3D8C1 `[abstract only]`
- Thomas, N. (2020). Incidental L2 vocabulary learning: Recent developments and implications for future research.
  *Reading in a Foreign Language, 32*(1), 49–60. https://scholarspace.manoa.hawaii.edu/server/api/core/bitstreams/5328ad9f-9901-453c-9c58-18434fa56563/content `[full text, via fetch summary]`

**Contextual diversity, frequency, hybrids, noticing**
- Frances, C., Martin, C. D., & Duñabeitia, J. A. (2020). The effects of contextual diversity on incidental vocabulary
  learning in the native and a foreign language. *Scientific Reports*. https://doi.org/10.1038/s41598-020-70922-1 —
  https://pmc.ncbi.nlm.nih.gov/articles/PMC7435265 `[full text, via fetch summary]`
- Norman, R., Hulme, R. C., Sarantopoulos, C., Chandran, V., Shen, H., Rodd, J. M., Joseph, H., & Taylor, J. S. H.
  Contextual diversity during word learning through reading benefits generalisation of learned meanings to new
  contexts. *Quarterly Journal of Experimental Psychology* (accepted manuscript, revision 2022). https://discovery.ucl.ac.uk/10155594/1/QJE-STD-22-091.R1.pdf `[full text, via fetch summary]`
- Mak, M. H. C., Hsiao, Y., & Nation, K. (2021). Anchoring and contextual variation in the early stages of
  incidental word learning during reading (journal not visible in the copy read; year from Oikawa & Uchihara 2026).
  https://ora.ox.ac.uk/objects/uuid:a164a856-1c92-48c2-addb-ea5cdc649e48/files/rnk322d69b `[full text, via fetch summary, ~80%]`
- Pagán, A., & Nation, K. (2019). Learning words via reading: Contextual diversity, spacing, and retrieval effects in
  adults. *Cognitive Science*. https://doi.org/10.1111/cogs.12705 `[abstract only]`
- Oikawa, G., & Uchihara, T. (2026). The effects of contextual diversity on incidental vocabulary learning. *SSLA,
  48*(3), 757–783. https://doi.org/10.1017/S0272263126101818 — https://www.cambridge.org/core/product/F83A1EB55404E2E07FDC1695B0BC2BAE/core-reader `[full text, via fetch summary]`
- Lee, A. H., & Lloyd, J. S. (2025). The effects of incidental learning and input frequency on the perception of
  non-native speech. *Second Language Research, 41*(2), 367–396. https://pmc.ncbi.nlm.nih.gov/articles/PMC11954681 `[full text, via fetch summary, ~70%]`
- Hulme, R. C., & Rodd, J. M. (2021). Learning new word meanings from story reading: The benefit of immediate testing.
  *PeerJ, 9*, e11693. https://peerj.com/articles/11693 `[full text, via fetch summary, ~95%]`
- van den Broek, G. S. E., Wesseling, E., Huijssen, L., Lettink, M., & van Gog, T. (2022). Vocabulary learning
  during reading: Benefits of contextual inferences versus retrieval opportunities. *Cognitive Science, 46*(4),
  e13135. https://pmc.ncbi.nlm.nih.gov/articles/PMC9285746 `[full text, via fetch summary, ~70%]`
- Puimège, E., Caltabellotta, E., & Peters, E. (2025). Pretesting effects on incidental L2 vocabulary learning through
  reading. *SSLA, 47*(3), 774–793. https://doi.org/10.1017/S0272263125100910 `[abstract only]`
- Ong & Zhang (2018), codeswitched reading; Mohamed (2018), eye-tracking of repeated exposure `[secondary: Thomas 2020]`
- Tadayonifar, M., Elgort, I., & Siyanova-Chanturia, A. (2025). Contextual learning and retention of phrasal verbs:
  The effects of definition placement and typographic enhancement. *SSLA, 47*, 157–180. https://www.cambridge.org/core/services/aop-cambridge-core/content/view/128F4CAA5D71E7146B0F579E919AF794/S0272263124000718a.pdf/contextual-learning-and-retention-of-phrasal-verbs-the-effects-of-definition-placement-and-typographic-enhancement.pdf `[full text]`
- Choi, S. (2017), enhancement and recall of unenhanced text `[secondary: Tadayonifar et al. 2025]`
- Pellicer-Sánchez, A., Conklin, K., & Vilkaitė-Lozdienė, L. (2020, online). The effect of pre-reading instruction on
  vocabulary learning: An investigation of L1 and L2 readers' eye movements. *Language Learning*. https://nottingham-repository.worktribe.com/OutputFile/4746163 `[full text, via fetch summary, ~94%]`
- Kim, H., Choi, S., & Kweon, S.-O. (2023). Effects of announcing a vocabulary test before reading a glossed text on
  reading behaviors and vocabulary acquisition: An eye-tracking study. *PLoS ONE, 18*(1), e0280552. https://pmc.ncbi.nlm.nih.gov/articles/PMC9851552 `[full text, via fetch summary, ~70%]`
- Puimège, E., Montero Perez, M., & Peters, E. (accepted). Promoting L2 acquisition of multiword units through
  textually enhanced audiovisual input: An eye-tracking study. *Second Language Research*. https://lirias.kuleuven.be/retrieve/630761 `[full text, via fetch summary]`
- Serrano, R., & Huang, H.-Y. (2018). Learning vocabulary through assisted repeated reading: How much time should
  there be between repetitions of the same text? *TESOL Quarterly*. https://doi.org/10.1002/tesq.445 —
  https://diposit.ub.edu/dspace/handle/2445/164091?mode=full `[abstract only]`
- Serrano, R., & Huang, H.-Y. (2021). Time distribution and intentional vocabulary learning through repeated reading:
  A partial replication and extension. *Language Awareness*. https://diposit.ub.edu/dspace/bitstream/2445/176516/1/709140.pdf `[full text, earlier manuscript version, via fetch summary]`

**Coverage, modes of input, captions**
- Schmitt, N., Jiang, X., & Grabe, W. (2011). The percentage of words known in a text and reading comprehension.
  *Modern Language Journal, 95*(1). https://www.lextutor.ca/cover/papers/schmitt_etal_2011.pdf `[full text, via fetch summary]`
- Schmitt, N., Cobb, T., Horst, M., & Schmitt, D. How much vocabulary is needed to use English? Replication of van
  Zeeland & Schmitt (2012), Nation (2006) and Cobb (2007). *Language Teaching* (replication proposal; year not visible
  in the copy read). https://www.cambridge.org/core/product/1D217A56A2E0056E67802A6A8360FDDE/core-reader `[full text, via fetch summary]`;
  van Zeeland & Schmitt 2012/2013 `[secondary: this article]`
- Durbahn, M., Rodgers, M., Macis, M., & Peters, E. (2024). Lexical coverage in L1 and L2 viewing comprehension.
  *SSLA, 46*, 1045–1068. https://www.cambridge.org/core/services/aop-cambridge-core/content/view/DFCA6605076705D5762C98F286D16B27/S0272263124000391a.pdf/lexical-coverage-in-l1-and-l2-viewing-comprehension.pdf `[full text, via fetch summary]`
- The TwiLex Group (2024). First language effects on incidental vocabulary learning through bimodal input: A
  multisite, preregistered, and close replication of Malone (2018). *SSLA, 46*(5), 1413–1438. https://www.cambridge.org/core/product/9BCAE9803013AC2323290FE7DA716F46/core-reader `[full text, via fetch summary, ~65%]`
- Firestone, E., McLean, S., & Dabrowski, A. (2025). Towards accurate measurement of incidental vocabulary
  acquisition: Input-matched assessments of reading, listening, and reading-while-listening. *Language Testing in
  Asia, 15*, 34. https://link.springer.com/10.1186/s40468-025-00367-8 `[full text, via fetch summary]`
- Malone, J., & Hui, B. (2026). Audiovisual (a)synchrony: Reading ahead as a mechanism for L2 vocabulary processing and
  learning benefits of reading while listening. *SSLA, 48*(2), 350–372. https://www.cambridge.org/core/product/E9478ADE37908019FAF84A262200E2C4/core-reader `[full text, via fetch summary, ~58%]`
- Chang, A. C.-S., & Read, J. (2006). [Listening support study]. *TESOL Quarterly*. https://researchspace.auckland.ac.nz/handle/2292/18245 `[abstract only]`
- Chang, A. C.-S., & Read, J. (2008). Reducing listening test anxiety through various forms of listening support.
  *TESL-EJ, 12*(1). https://www.cc.kyoto-su.ac.jp/information/tesl-ej/ej45/a1.html `[full text, via fetch summary]`
- Cited through the caption reviews only `[secondary: Wei & Fan 2022 or Sutton & Webb 2026]`: Montero Perez et al.
  2013, 2014, 2015, 2018; Peters et al. 2016; Peters 2019; Peters & Webb 2018; Teng 2019, 2020; Majuddin et al. 2021;
  Wang & Pellicer-Sánchez 2022; Bisson et al. 2014 (subtitles); Winke et al. 2010, 2013; Mohsen & Mahdi 2021;
  Pattemore & Muñoz 2022; Wisniewska & Mora 2020.

**Low-attention exposure and sleep**
- Bisson, M.-J., van Heuven, W. J. B., Conklin, K., & Tunney, R. J. (2014). The role of repeated exposure to
  multimodal input in incidental acquisition of foreign language vocabulary. *Language Learning, 64*(4), 855–877.
  https://pmc.ncbi.nlm.nih.gov/articles/PMC4277705 `[full text, via fetch summary]`
- Bisson, M.-J., van Heuven, W. J. B., Conklin, K., & Tunney, R. J. (2015). The role of verbal and pictorial
  information in multimodal incidental acquisition of foreign language vocabulary. *Quarterly Journal of Experimental
  Psychology* (per DOI prefix). https://pmc.ncbi.nlm.nih.gov/articles/PMC4487591 `[full text, via fetch summary]`
- Batterink, L. J., & Paller, K. A. (2019). Statistical learning of speech regularities can occur outside the focus of
  attention. *Cortex, 115*, 56–71. https://faculty.wcas.northwestern.edu/paller/Cortex2019.pdf `[full text, via fetch summary]`
- "Learn a new lingo while doing something else" (Scientific American), reporting Wright, Baese-Berk et al. 2015
  (JASA) and Baese-Berk & Samuel 2016 (JML). https://www.scientificamerican.com/article/learn-a-new-lingo-while-doing-something-else/ `[secondary: magazine report]`

**Japanese: extensive reading, furigana, kanji, captions**
- Peterson, J., & Warnick, J. P. Exploring the effects of three modes of extensive reading on vocabulary gain and
  reading rate. *Proceedings of the Sixth World Congress on Extensive Reading* (year not shown). https://jalt-publications.org/content/index.php/jer/article/download/petersonandwarnick/124/9599 `[full text, via fetch summary; interim report]`
- Mohar, B. (2024). Can beginner JFL learners do ER? Text comprehension, reading rate, materials, and reading targets
  for beginner JFL reading. *Reading in a Foreign Language, 36*(1), 1–30. https://nflrc.hawaii.edu/rfl/item-detail/604 `[abstract only]`
- Suzuki, M., & Kumada, M. (2018). The role of extensive reading in Japanese as a second language. *Proceedings of
  CLaSIC 2018*, 280–286. https://fass.nus.edu.sg/cls/wp-content/uploads/sites/32/2020/10/suzuki_mika.pdf `[full text, via fetch summary]`
- Palmer, J. A. (2012). *The effect of furigana on lexical inferencing of unknown kanji words* (MA thesis, Brigham
  Young University). https://scholarsarchive.byu.edu/etd/3235 `[abstract only]`
- Arai, T., Bunji, K., Todo, N., Arai, N. H., & Matsuzaki, T. (2018). Evaluating reading support systems through
  reading skill test. *Proceedings of the 40th Annual Meeting of the Cognitive Science Society*. https://escholarship.org/content/qt41c5p41c/qt41c5p41c.pdf?t=sgin1r `[full text, via fetch summary]`
- Wang, Y.-W. (2022). *Pinyin facilitation or hindrance of character acquisition for beginning Chinese learners* (MA
  thesis, Brigham Young University). https://scholarsarchive.byu.edu/etd/9461/ `[abstract only]`; Yan, Miller, Li &
  Shu 2008 `[secondary: Wang 2022]`
- Cui, Y. (2023). Eye movements of second language learners when reading spaced and unspaced Chinese texts.
  *Frontiers in Psychology, 14*, 783960. https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2023.783960/pdf `[full text, via fetch summary]`
- Guan, Y. H. (2020). Exploring the effects of phonological processing on foreign-language reading: An eye-tracking
  study for Chinese learners of Japanese-as-a-foreign-language. *Bulletin of Educational Psychology, 51*(3), 483–504.
  https://scholar.lib.ntnu.edu.tw/en/publications/exploring-the-effects-of-phonological-processing-on-foreign-langu-2/ `[abstract only]`
- Yanamoto, D. KAKEN project 19K13234 final report (2019–2023): Visualization of the processing of Japanese kanji
  words by non-kanji-background learners. https://kaken.nii.ac.jp/en/report/KAKENHI-PROJECT-19K13234/19K13234seika `[full text of report summary]`
- Hagiwara, A. (~2019). [Learning that makes form–sound–meaning links explicit for non-kanji-background learners]
  (in Japanese). *Kanji and Japanese Language Education Research, 7*. https://www.kanken.or.jp/project/data/investigation_aid_2017_a2.pdf `[full text, via fetch summary]`
- Mori, Y. (2002). Individual differences in the integration of information from context and word parts in
  interpreting unknown kanji words. *Applied Psycholinguistics, 23*(3), 375–397. https://doi.org/10.1017/S0142716402003041 `[abstract only]`
- Mori, Y. (1996). *Beliefs about language learning and their relationship to the ability to integrate information
  from multiple sources in interpreting novel kanji compounds* (PhD dissertation, University of Illinois). https://ideals.illinois.edu/items/22896 `[abstract only]`
- Hatakeyama, M. (2012). Lexical inferencing in L2 Japanese reading. *ICU Studies in Japanese Language Education, 9*,
  13–31. https://icu.repo.nii.ac.jp/record/200/files/rcjle9_%2002%E8%AB%96%E6%96%872-%E7%95%A0%E5%B1%B1.pdf `[full text, via fetch summary]`
- Kuwabara, Y. KAKEN project 26580093 final report (2014–2017), Sino-Japanese verbal nouns and non-kanji-background
  learners. https://kaken.nii.ac.jp/en/report/KAKENHI-PROJECT-26580093/26580093seika `[report summary]`
- Peng, Y., Liang, Z., & Sasao, Y. (2022). The use of video captions and subtitles in Japanese learning: Insights from
  the choice of language. *Studies of Language and Cultural Education, 20*, 335–356. https://www.jstage.jst.go.jp/article/gbkkg/20/0/20_335/_article/-char/en `[abstract only]`
- Azam, K., Musaev, T., Wong, N. L., & Prasetyo, Y. T. (2023). Malaysian students' perceptions of "telop" as a teaching
  tool to enhance the Japanese learning experience. *Sustainability, 15*(4), 3272. https://mdpi.com/2071-1050/15/4/3272 `[full text, via fetch summary]`
- Yoshino, S., Kano, N., & Akahori, K. (2000). The effects of English and Japanese captions on the listening
  comprehension of Japanese EFL students. *Language Laboratory, 37*, 111–130. https://www.jstage.jst.go.jp/article/llaj/37/0/37_KJ00007039904/_article/-char/en `[abstract only]`
- Checked for scope, not used: Hosogoshi 2016 (JALT CALL Journal 12(3)), https://files.eric.ed.gov/fulltext/EJ1125240.pdf;
  Hayakawa, Honda & Iori 2021 (Hitotsubashi Review of Arts and Sciences 15), https://hermes-ir.lib.hit-u.ac.jp/hermes/ir/re/71656/jinbun0001501410.pdf;
  Yamato & Dassanayaka 2022, https://ir.library.osaka-u.ac.jp/repo/ouka/all/90718/sjlc32_023.pdf; Yamato KAKEN
  16K21145, https://kaken.nii.ac.jp/en/file/KAKENHI-PROJECT-16K21145/16K21145seika.pdf `[full text checked for scope]`

**Story memory, curiosity, prediction**
- Coulson, D. G. (2024). Retelling of stories with common phrasal expressions by high-proficiency learners:
  Implications for learning and high-stakes testing. *Languages, 9*(11), 337. https://www.mdpi.com/2226-471X/9/11/337/html `[full text, via fetch summary]`
- Chan, T. K. S., Wong, S. W. L., Wong, A. M.-Y., & Leung, V. W.-H. (2019). The influence of presentation format of
  story on narrative production in Chinese children learning English-as-a-second-language. *Journal of
  Psycholinguistic Research, 48*, 221–242. https://link.springer.com/article/10.1007/s10936-018-9600-9 `[abstract only]`
- Chen, Q., Liu, S., Huang, K., Wang, X., Ma, X., Zhu, J., & Peng, Z. (2024). RetAssist: Facilitating vocabulary
  learners with generative images in story retelling practices. *DIS '24*. https://arxiv.org/html/2405.14794v1 `[full text, via fetch summary, ~55%]`
- Murphy, C., Dehmelt, V., Yonelinas, A. P., Ranganath, C., & Gruber, M. J. (2021). Temporal proximity to the
  elicitation of curiosity is key for enhancing memory for incidental information. *Learning & Memory*. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7812865/ `[full text, via fetch summary]`
- Hollins, T. J., Seabrooke, T., Inkster, A., Wills, A., & Mitchell, C. J. (2022). Pre-testing effects are
  target-specific and are not driven by a generalised state of curiosity. *Memory*. https://orca.cardiff.ac.uk/154931/1/Inkster.%20Pre-testing%20effects%20are%20target-specific.pdf `[full text, via fetch summary]`
- Keller, N. E., Salvi, C., Leiker, E. K., Gruber, M. J., & Dunsmoor, J. E. (2024). States of epistemic curiosity
  interfere with memory for incidental scholastic facts. *npj Science of Learning, 9*, 22. https://pmc.ncbi.nlm.nih.gov/articles/PMC10948872/ `[full text, via fetch summary]`
- Brod, G., & Breitwieser, J. (2019). Lighting the wick in the candle of learning: Generating a prediction stimulates
  curiosity. *npj Science of Learning, 4*, 17. https://link.springer.com/article/10.1038/s41539-019-0056-y `[full text, via fetch summary]`

**From other notes in this folder (not re-read here):** R2 §1.7 (pretesting), §1.9 (sleep, incidental vs explicit,
Webb, Yanagisawa & Uchihara 2020 intentional meta-analysis `[secondary: Webb et al. 2023]`), §Q2.2 (Hou & Jiang 2022);
R1 (clinical formats not to clone; names thread); R4 (token coverage proxy, story-generation pipeline).

## 6. Appendix: source notes (W1–W22)

Raw findings per source, in the order read. The Answers above cite them as [W1]–[W22].

### W1. Webb, Uchihara & Yanagisawa 2023 — incidental learning meta-analysis (moderators) `[full text, via fetch summary]`
- Inclusion: meaning-focused input; learners not told of a vocabulary test; glossing and captions excluded; prior
  knowledge controlled; between-groups design with a control group. 24 studies, 29 independent effect sizes at first
  posttest (N = 2,771); only 9 delayed effect sizes (N = 741). Mean delay of delayed tests 34.1 days.
- Overall g = 1.14 [0.86, 1.41] immediate; g = 0.93 [0.44, 1.42] delayed. Rates: 9–18% immediate, 6–17% delayed.
- By test: form recognition 18% → 6% (delayed); meaning recognition 15% → 17%; meaning recall 9% → 12%.
- By mode: reading 17%/15%; listening 15%/13%; reading-while-listening 13%/17% (k = 2); viewing 7%/5%.
- Moderators (g, immediate | delayed): **spaced 1.51 vs massed 0.97 | 1.71 vs 0.58 (p = .013)**; **texts written for
  L2 learners 1.56 vs texts for L1 users 0.71 | 1.34 vs 0.44**; **narrative 1.43 vs expository 0.61 | 1.33 vs 0.43**;
  proficiency basic 0.70 vs beyond basic 1.40 (p = .051) | 0.87 vs 0.97; mode reading 1.45, listening 0.97,
  RWL 0.78, viewing 0.60 (immediate, p = .023) | n.s. at delay (RWL 1.07).
- Not analysed: number of encounters, glossing, text length. Authors: both incidental and intentional learning give
  large effects, but neither alone builds comprehensive word knowledge quickly; do not compare the incidental rates
  directly with the intentional meta-analysis (different designs).
- Limits: few delayed tests, few listening/RWL/viewing studies, only form–meaning knowledge tested, lab conditions.

### W2. Yanagisawa & Webb 2022, "Involvement Load Hypothesis Plus" (SSLA) `[full text, via fetch summary, ~92%]`
- 42 studies, N = 4,628, 398 posttest means (2001–April 2019); outcome = proportion of unknown target words learned;
  three-level meta-regression.
- **Each additional encounter or use: about +9.4 percentage points on immediate tests (p = .033); frequency did not
  enter the delayed-test model** (authors: repetitions probably need to span days to last). No threshold reported.
- Task components (immediate | delayed, percentage points): need +20.9 | +13.8; evaluation +8.3 | +9.1;
  sentence-level varied use (writing the word in a new sentence) +15.3 | +11.5; composition-level use +23.3 | +21.0;
  dictionary search −5.1 at delay (n.s., p = .140; time spent searching may displace processing).
- Each day between learning and test: about −0.4 points (p = .014). Recognition tests +22.5/+19.2 points above
  receptive recall; productive recall −12.7/−12.3.
- Retrieval practice and time on task were not modelled (time on task too rarely reported). Spoken activities about
  −9.8 points on immediate tests (p = .091).
- Practical: tasks that make learners judge a word against context (evaluation) and use it in new contexts, plus more
  repetitions, predict learning; avoid search-heavy designs when delayed retention matters.

### W3. Yanagisawa, Webb & Uchihara 2020, glossing meta-regression (SSLA) `[abstract only]`
- 42 studies, 359 effect sizes, N = 3,802. Glossed reading: 45.3% immediate / 33.4% delayed vs non-glossed
  26.6% / 19.8% (different study pool from W1, so the non-glossed rates are not comparable with W1's).
- Multiple-choice glosses (learner picks the meaning from options) were most effective; in-text glosses and
  end-of-text glossaries least. L1 glosses beat L2 glosses, with no interaction with proficiency. Textual, pictorial
  and auditory glosses did not differ significantly. Location (margin vs pop-up) and effect sizes: not in the abstract.

### W4. Reynolds, Cui, Kao & Thomas 2022, captioned/subtitled video meta-analysis (Systems 10(5):133) `[full text, via fetch summary]`
- 34 studies in the scoping review, 20 with control groups meta-analysed; mostly L2 English; I² = 94.8%.
- Overall d = 0.874 (fixed) / 0.884 (random). By text type (random d): L2 audio + L2 captions 1.732 (k = 5);
  "intralingual subtitles" 0.877 (k = 7); standard L1 subtitles 0.430 (k = 6); reversed −0.401 (k = 2); differences
  not significant (Q = 5.122, p = .163). Animation 1.652 (k = 4) highest medium; TV series 0.453, movies −0.775 (k = 2).
- Incidental vs intentional viewing did not differ (0.836 vs 0.905). Delayed tests too rare to analyse. No data on
  Japanese/Chinese L2 or non-alphabetic captions.

### W5. Sutton & Webb 2026, audiovisual input meta-analysis (Cambridge journal, online 18 Feb 2026) `[full text, via fetch summary]`
- 56 experiments, 75 effect sizes, n = 1,954; **uncaptioned** viewing only (pre–post); overall g = 0.89 (described
  by the authors as small, consistent with within-group benchmarks).
- Supplemented viewing (with pre/post activities) g = 1.09 vs viewing alone 0.76 (overlapping intervals); single
  session 0.87 vs multiple sessions 0.92.
- Vocabulary from viewing as cited: Peters & Webb 2018 meaning recall 19.12%, meaning recognition 11.29%; Peters 2019
  meaning recall 12.36%. **Retention as cited: Mohsen & Mahdi 2021 38.74% immediate → 2.20% at 3 weeks; Pattemore &
  Muñoz 2022 36.82% → 33.76% at 1 week** `[secondary: Sutton & Webb 2026]`.
- L1 moderator: Chinese-L1 learners g = 0.96; Japanese-L1 and Arabic-L1 intervals spanned zero (these are learners of
  other languages, not learners of Japanese). Captions may hurt pronunciation gains (Wisniewska & Mora 2020)
  `[secondary]`. Authors recommend captions, repeated viewing and pre/post activities for entertainment video.

### W6. Wei & Fan 2022, on-screen text review (Frontiers in Psychology 13:904523) `[full text, via fetch summary; narrative review, no effect sizes]`
- Captions (L2 text) beat L1 subtitles for word form (Peters et al. 2016; Peters 2019); dual (L1+L2) subtitles
  better for meaning recall/recognition, captions for form recognition (Wang & Pellicer-Sánchez 2022) `[secondary]`.
- No gains for complete novices (Bisson et al. 2014) or when input is too hard; caption difficulty must match level
  (Winke et al. 2010, 2013) `[secondary]`.
- Keyword vs full captions: mixed (keyword better for form recognition in Montero Perez et al. 2015; full better in
  Teng 2019); **glossed captions** ranked best in Teng 2020 and Montero Perez et al. 2018 `[secondary]`.
- Typographic enhancement of target words in captions helped immediately but faded within ~2 weeks (Majuddin et al.
  2021; Cintrón-Valentín & García-Amaya 2021) `[secondary]`.
- More viewings and more occurrences of a word → more learning (Majuddin et al. 2021; Teng 2019; Fievez et al. 2021;
  Muñoz et al. 2021) `[secondary]`. Delayed tests drop sharply but stay above controls; re-exposure needed.
- Japanese, Chinese and Arabic as L2s are under-studied; the review makes no script comparison.

### W7. Contextual diversity (CD) vs repetition in one context — five studies
- **Frances, Martin & Duñabeitia 2020** (Scientific Reports, doi:10.1038/s41598-020-70922-1) `[full text, via fetch
  summary]`: 88 Spanish speakers reading in L1 or in L2 English (≥ B2); pseudowords replacing familiar concepts;
  **total exposures fixed at 8, spread over 1, 2, 4 or 8 different texts**; read for comprehension (true/false after
  each text); test after a 10-min distractor, no delayed test. Recall ≈ 3% (1 text), 13–17% (2), 16–22% (4),
  28–30% (8 texts); F(3,258) = 13.71, ηp² = .14. Recognition ≈ 59–63% (1 text) to 80–89% (8 texts), ηp² = .11.
  Comprehension 88% throughout, unaffected; reading time unaffected by CD. Same pattern in L1 and L2.
- **Norman, Hulme, Sarantopoulos, Chandran, Shen, Rodd, Joseph & Taylor** (QJEP; accepted manuscript, revision
  submitted Aug 2022) `[full text, via fetch summary]`: 239 adults online; 8 pseudowords × 10 sentences; diverse =
  10 different topics, non-diverse = one topic (no verbatim repetition). Immediate tests only. Form recognition: no
  CD effect. Meaning (cloze): **old contexts favour non-diverse (≈68% vs 53%); new contexts favour diverse (≈60% vs
  53%)**; interaction χ²(1) = 58.19. Diversity builds flexible meanings that generalise; one-topic learning builds
  context-bound meanings.
- **Mak, Hsiao & Nation** (Oxford; journal and year not visible in the copy read, published as JML 2021 per
  Oikawa & Uchihara 2026) `[full text, via fetch summary, ~80%]`: Exp. 1 (n = 40, 10 words × 6 exposures, no
  anchoring): **one-topic exposure beat six-topic exposure** on form and meaning (semantic relatedness accuracy
  z = 6.60). Exp. 2 (n = 40, 12 words × 8 exposures, 5 exposures in one topic first, then 3 in a new topic): after
  anchoring, varied contexts gave better form learning (pseudoword-inferiority 35.7% vs 42.5%) and 21 ms faster
  recognition; meaning n.s. Immediate tests only. Authors' tentative implication: anchor first, then vary.
- **Pagán & Nation 2019** (Cognitive Science 43, doi:10.1111/cogs.12705) `[abstract only]`: eye-tracked adult
  readers; same sentence × 4 vs 4 different sentences. Diverse contexts slowed reading during learning but gave
  better immediate learning; distributed presentation slowed learning with no posttest benefit; an extra exposure
  beat a retrieval attempt overall, but retrieval helped for words met in diverse contexts.
- **Oikawa & Uchihara 2026** (SSLA 48(3), 757–783, doi:10.1017/S0272263126101818) `[full text, via fetch summary]`:
  124 **Japanese-L1** university learners of English (pre-intermediate to intermediate); 10 target words × 6
  exposures across three ~1,000-word texts; high CD = narrative + science + society texts; low CD = one genre and
  topic; test-only control. Meaning recall (of 10): HCD 0.84 → 2.16 → 3.24 (pre → immediate → 1 week), LCD
  0.69 → 2.12 → 2.64, control 0.53 → 0.72 → 1.41; HCD vs LCD n.s. Meaning recognition at 1 week: HCD 5.48 vs LCD
  4.55, d = 0.26 [0.06, 0.45]. **Prior vocabulary moderated CD**: on immediate recognition, HCD rose from ~20% to
  >60% with vocabulary size while LCD stayed ~40%; crossover near uVLT ≈ 125; below it, low CD was better. Low test
  reliability (α .49–.56). Authors: start lower-level learners on narrow (one-topic) reading, move to diverse texts
  as vocabulary grows.
- Synthesis: CD is a real but conditional lever. Spread a word's encounters over several texts (Frances: 8 texts ≫ 1
  text at equal exposure count), but give beginners and brand-new words a stable anchor first (Mak Exp. 1–2; Oikawa:
  low-vocabulary learners), and expect the CD gain to show mostly on **new-context** tests (Norman) and at delay
  (Oikawa). Gains are small to moderate in absolute words.

### W8. Hybrids: reading plus testing, retrieval inside the story, pretesting, codeswitched text
- **Hulme & Rodd 2021**, "Learning new word meanings from story reading: the benefit of immediate testing" (PeerJ
  9:e11693) `[full text, via fetch summary, ~95%]`: adults; new meanings for familiar English words, 8 items, 8
  exposures each; story (~2,300–2,450 words, comprehension questions after each page; meanings inferred from plot)
  vs intentional definition reading + matching. Exp. 1 (n = 40/31): cued recall immediate → 24 h: intentional
  85.2% → 84.9%; incidental 62.1% → 70.1%; multiple choice: intentional 96.0% → 87.9% (significant drop), incidental
  83.9% → 83.1% (no forgetting). Exp. 2 (n = 99, preregistered): a surprise test after ~24 h; **items given one
  immediate test after the story were recalled far better next day: +28.8 percentage points for story-learned items,
  +10.6 for intentionally learned items.** Exp. 3 (n = 98): delayed cued recall 49.5–58.3% for immediately tested
  items vs 25.5–26.5% untested; an immediate multiple-choice test was as good as (non-significantly better than) cued
  recall. Authors: intentional learning is more efficient, story-learned meanings may forget less (needs
  replication), and one quick test straight after reading is enough to secure much more of what the story taught.
- **van den Broek, Wesseling, Huijssen, Lettink & van Gog 2022**, Cognitive Science 46(4):e13135 `[full text, via
  fetch summary, ~70%]`: Lithuanian words (after a brief study phase) embedded in an L1 story, bolded; 24 words (16
  in story, 8 controls); test 1–2 days later. Exp. 1 (101 15-year-olds, ~10 min encoding): story words 44% vs 12%
  control; informative context 49% vs uninformative (covert retrieval) 39%. Exp. 2 (72 adults, fuller encoding):
  story 62% vs 35%; informative 62% vs retrieval + feedback 63% (equivalent within ~4.9 points). Authors: covert
  retrieval during reading helps only when retrieval succeeds; rich, informative contexts are the safer default;
  explicit retrieval exercises remain effective.
- **Puimège, Caltabellotta & Peters 2025**, "Pretesting effects on incidental L2 vocabulary learning through
  reading" (SSLA 47(3), 774–793, doi:10.1017/S0272263125100910) `[abstract only]`: 143 learners; no pretest vs
  meaning-recall, meaning-recognition or form-recognition pretest before meaning-focused reading; **pretesting had a
  small, non-significant effect on posttest scores** (but changed learners' perceptions, most for recall and form
  pretests). Reading: a vocabulary pretest does not much inflate or boost incidental learning from a text.
- **Ong & Zhang 2018** (codeswitched reading) `[secondary: Thomas 2020, RFL 32(1)]`: 154 Chinese-L1 university
  students; 535-word passage; experimental text in L1 Chinese with **five English target words left in English**,
  comparison text all in English; no warning of a test. Recall immediate 9.76 vs 6.95 (d = 0.69); unannounced test at
  one week 8.21 vs 3.18 (d = 1.27). (Score units as reported; the summary does not say what the maximum was.)
- **Mohamed 2018** (eye-tracking, graded text of 4,649 words, 20 pseudowords met 1–30 times, 42 advanced learners)
  `[secondary: Thomas 2020]`: total reading time on a target fell ~12% per encounter; each encounter raised the
  probability of form recognition ~21%, meaning recognition ~29%, meaning recall ~43% (the summary does not say
  whether these are odds ratios); summed reading time on the word predicted learning better than encounter count.
  Means of 20: form recognition 8.36, meaning recognition 6.06, meaning recall 2.59.
- Synthesis for hybrids: (1) a short test right after the input (Hulme & Rodd) is the cheapest, best-supported
  add-on; (2) a pretest before reading neither helps nor hurts much (Puimège); (3) covert retrieval inside the text
  only helps when the learner can succeed (van den Broek), so keep story contexts informative; (4) L1 text with L2
  words inserted gave large, durable gains (Ong & Zhang; van den Broek's format) — a natural on-ramp for beginners
  who cannot yet read Japanese text.

### W9. Furigana and phonetic annotation (pinyin as the nearest analogue)
- No controlled study found that tests whether furigana helps, hinders or delays **kanji learning** by adult
  English-speaking learners over days or weeks (two English searches, one Japanese search, one pinyin search). What
  exists:
- **Palmer 2012**, "The effect of furigana on lexical inferencing of unknown kanji words" (BYU MA thesis, etd/3235)
  `[abstract only]`: a passage with furigana over all kanji words vs the same passage without; think-aloud on 16
  unknown kanji words. **The furigana group made more correct meaning inferences** and rated the kanji easier;
  liking, perceived difficulty and self-rated understanding did not differ. No numbers, sample or delayed test
  in the abstract; it measured inference during reading, not later kanji knowledge.
- **Arai, Bunji, Todo, Arai & Matsuzaki 2018** (Proc. CogSci 40) `[full text, via fetch summary]`: 198 Japanese
  **L1** pupils, grades 5–8, reading-skill test with or without furigana: no accuracy effect in any grade; only
  8th graders slowed down (signs they read the furigana). Not about L2 learners or learning.
- **Wang 2022**, "Pinyin facilitation or hindrance of character acquisition for beginning Chinese learners" (BYU MA
  thesis, etd/9461) `[abstract only]`: eye-tracking with pinyin above all characters; **adult beginners looked
  more at the unfamiliar and new characters than at the pinyin**, and most found the pinyin distracting; immersion
  children looked mainly at the pinyin (used it as a crutch). Attention only, no learning outcome. Builds on Yan,
  Miller, Li & Shu 2008 (native 2nd graders) `[secondary: Wang 2022]`.
- **Cui 2023** (Frontiers in Psychology 14:783960) `[full text, via fetch summary]`: 24 English-L1 intermediate
  learners of Chinese read whole passages in pinyin only vs characters; comprehension equal (4.25 vs 4.54 of 5),
  pinyin gave more fixations and regressions; learners felt faster with pinyin but understood better with
  characters. Not a learning study.
- **Hou & Jiang 2022** (in R2 §Q2.2) `[full text, R2]`: added visual cues during character learning lowered
  immediate recognition. Relevant as a general "extra annotation costs attention" caution.
- **Guan 2020** (Bulletin of Educational Psychology 51(3), doi:10.6251/BEP.202003_51(3).0007) `[abstract only]`:
  advanced Chinese-L1 JFL readers; read-aloud and reading-while-listening did not raise comprehension;
  reading-while-listening tended to help **kana words** but not kanji cognates.
- **Yanamoto, KAKEN 19K13234 final report (2019–2023)** `[full text of report summary]`: eye movements of
  intermediate/advanced non-kanji-background learners reading kanji words; activating single-kanji meanings did not
  speed word-meaning identification; learners seemed to rely on the word's reading; suggests strengthening the link
  between a word's written form and its sound rather than memorising single-kanji meanings.
- **Hagiwara (~2019)**, Kanji and Japanese Language Education 7 (Kanken research-grant report) `[full text, via
  fetch summary]`: 57 intermediate non-kanji-background learners (mostly English L1), 32 kanji in 48 min; kanji
  whose phonetic component matches the reading were recalled better for meaning and reading (large/medium effects);
  learning meaning, reading and form together was not overloading. Recommends teaching phonetic components.
- My reading: furigana makes a text readable and helps inference during reading (Palmer); adult learners do not
  automatically lean on annotation (Wang), but children do; whether constant furigana slows the learning of kanji
  readings is **untested** for this population. The memory literature predicts that always-visible readings remove
  the need to retrieve the reading, so readings would be learned less (a "crutch" effect) — this is my inference,
  not a finding.

### W10. Tadoku / extensive reading (ER) in Japanese as a foreign language
- **Peterson & Warnick** (BYU; Proc. 6th World Congress on Extensive Reading, year not shown in copy) `[full text,
  via fetch summary; interim report]`: 144 3rd–4th-year university JFL learners, randomly assigned: extensive
  reading (ER, n = 36), **reading while listening (AER, n = 36)**, extensive listening (EL, n = 37), control
  (watched English-language programmes about Japan, n = 35); 14 × 50-min in-class sessions; **each learner's book list
  chosen so they knew ≥ 95% of the vocabulary**, from a database of 462 books/passages (~300 graded readers).
  Reading-rate gains (characters per minute): AER 5.88, ER 4.64, EL 3.98, control 1.38 (groups n.s., p = .918).
  Comprehension of timed passages rose slightly in all groups. **Vocabulary size gains (Matsushita 150-item test): AER,
  ER and control ~1,444 headwords each, EL ~1,181 — no advantage over control** (p = .643). Some EL learners had
  trouble staying focused. Authors recommend audio narration with reading.
- **Mohar 2024**, "Can beginner JFL learners do ER?" (RFL 36(1), 1–30, doi:10.64152/10125/67468) `[abstract only,
  via NFLRC page]`: 13 second-semester learners, 18 weeks of ER homework, 190 texts self-reported (187 graded
  readers); **about 78% self-reported comprehension; about 7 minutes per text; a 45-text target was unattainable**
  with the available materials. Beginner ER is possible, but material supply, genre, speed and habits limit it.
- **Suzuki & Kumada 2018** (Proc. CLaSIC 2018, 280–286) `[full text, via fetch summary]`: intermediate JFL learners
  (21 volunteers; 4–6 per analysed cell), 3-month ER course; eye-tracked reading of two ~800–925-character graded
  readers (Tadoku Supporters rewrites) before and after, plus free recall scored by idea units. One text: reading time
  641.95 s → 465.31 s (significant, r ≈ 0.6–0.8); the other: no change. More story content recalled after the course.
  Tiny sample.
- **Robb & Ewert 2024**, "Classroom-based extensive reading: a review of recent research" (Language Teaching 57(3),
  295–324) `[abstract only]`: ER supports motivation, vocabulary and fluency, but classroom learners need much
  guidance and transitional activities; most studies are non-experimental.
- Reading: Japanese ER is feasible from the second semester with graded readers, but short programmes did not show
  vocabulary-size gains over controls (Peterson & Warnick), beginners read slowly (~7 min per short book) and
  run out of suitable texts (Mohar). In an app, input must therefore be generated to fit the player's known words
  (a supply problem that apps can solve and print readers cannot), and explicit retrieval must carry the bulk of
  vocabulary growth.

### W11. Text coverage (share of running words known) and comprehension
- **Schmitt, Jiang & Grabe 2011** (Modern Language Journal 95(1)) `[full text]` (lextutor copy): 661 learners, 12
  L1s, 8 countries, two authentic ~600–750-word texts; coverage from a yes/no checklist with nonword controls.
  Comprehension (30-point test): ≈ 50% at 90% coverage, ≈ 60% at 95%, ≈ 68% at 98%, ≈ 75% at 100%. **Essentially
  linear, no threshold**: about +2.3 comprehension points per +1 point of coverage between 92% and 100%. ~95%
  coverage for 60% comprehension, 98–99% for 70%. Range below 90% not studied.
- **van Zeeland & Schmitt 2012/2013** (listening) `[secondary: Schmitt, Cobb, Horst & Schmitt, Language Teaching
  replication-proposal article]`: four ~2-min first-person anecdotes heard twice; 10-item test: 9.62 (100%),
  8.22 (98%), 7.65 (95%), 7.35 (90%); 95% vs 90% not different on average, but variability much larger at 90%;
  authors settled on ~95% for adequate listening. Possibly best-case (short, well-organised stories, two hearings).
- **Durbahn, Rodgers, Macis & Peters 2024** (SSLA 46, 1045–1068) `[full text]`: documentary clips (~2 min) with
  0/5/10/20% of words replaced by nonwords; 76 L2 viewers (Spanish L1) and 40 L1 viewers; 14 questions each. L2 means
  ≈ 11.77 (100%), 11.36 (95%), 10.78 (90%), 10.29 (80%) of 14; L1 viewers similar. Proposed thresholds: ~95% for
  optimal adequate comprehension (12/14), ~80% for minimal adequate (10/14). Images help inference; large individual
  differences.
- Reading for this app: comprehension falls smoothly as unknown words rise; there is no magic number. For
  pleasurable, inference-friendly reading the player should know ~98% of running words; listening tolerates ~95%;
  video with clear images tolerates less. For a **learning** text the trade-off runs the other way: each unknown word
  is a learning opportunity, but inference fails when many cluster together.

### W12. Low-attention and background exposure
- **Bisson, van Heuven, Conklin & Tunney 2014** (Language Learning 64(4), 855–877) `[full text, via fetch summary]`:
  66 English speakers with no Welsh; while doing an unrelated **letter-search task**, they saw/heard 40 Welsh words
  (audio + written form + picture) 2, 4, 6 or 8 times, without being told about any test. In a later explicit
  translation-recognition task, exposed words beat new words at every dose (block 1: 61.2 vs 55.3% at 2 exposures,
  68.9 vs 58.8% at 8; ηp² = .39 overall). **Gains per exposure shrank: ~3 points per exposure at 2 exposures, ~1.25 at
  8.** Authors: beginners pick up form–meaning links from as few as two picture-supported exposures, which speed later
  explicit learning; attention drifts after the first few exposures. Same-session test only.
- **Bisson, van Heuven, Conklin & Tunney 2015** (QJEP, doi prefix 10.1080/17470218) `[full text, via fetch summary]`:
  53 English speakers; incidental letter-search with Welsh words heard 6 times in three conditions: audio only (A),
  audio + English translation (AW), audio + translation + picture (AWP); then explicit learning next day; test at
  one week. **Audio-only exposure gave no benefit** (A = control); AW and AWP helped next-day learning (ηp² = .10–.13);
  **only AWP words were recalled better at one week** (ηp² = .29 vs control); longer late dwell on the picture
  (1.2–3 s) predicted learning; time on the written word did not. Authors: unattended sound is processed, but
  learning needs meaning on offer; pictures helped retention.
- **Batterink & Paller 2019** (Cortex 115, 56–71) `[full text, via fetch summary]`: 46 adults; 12 min of a nonsense
  speech stream with 4 repeating "words"; full attention (watching passive images) vs divided attention (demanding
  visual 3-back while ignoring the speech). Word-level neural entrainment equal; familiarity ratings both above
  chance (group difference n.s.); the reaction-time learning effect was larger with full attention (18.3% vs 10.9%,
  p = .038). Authors: segmenting words from a speech stream can happen outside the focus of attention, but attention
  matters more for storing and retrieving what was learned.
- **Wright, Baese-Berk et al. 2015** (Journal of the Acoustical Society of America) `[secondary: Scientific American
  article "Learn a new lingo while doing something else"]`: learners of a non-native sound contrast either practised
  1 h/day for 2 days, or **alternated 10 min of practice with 10 min of an unrelated written task while the sounds
  played in the background**; the alternating group improved as much with half the practice time. No numbers in the
  article. Baese-Berk & Samuel 2016 (JML) `[same secondary]`: repeating a sound aloud during perceptual training
  hurt learning of a new contrast compared with listening only.
- Reading for this app: "learning while not paying attention" works for **perceptual tuning and familiarity** (sound
  categories, word-form segmentation), and works best as a top-up to active practice; it does **not** create word
  meanings unless meaning is visibly available (a picture or translation) at the moment of exposure, and even then
  the gain is small and front-loaded (first 2–4 exposures). Attention mainly governs storage and later retrieval.

### W13. Sleep: cueing memories during sleep (targeted memory reactivation, TMR)
- **Hu, Cheng, Chiu & Paller 2020**, "Promoting memory consolidation during sleep: A meta-analysis of targeted memory
  reactivation" (Psychological Bulletin; PMC7144680) `[full text, via fetch summary, ~70%]`: 91 experiments, 212
  effect sizes, N = 2,004. Re-playing sounds or odours linked to **already learned** material during sleep:
  g = 0.29 [0.21, 0.38]; SWS 0.27, N2 0.32, **REM −0.06 (n.s.)**, cueing while awake 0.07 (n.s.). Declarative 0.23,
  skill 0.44; **vocabulary + grammar (NREM) 0.40 [0.14, 0.65]**. Naps and nights similar. **Bias-corrected estimates
  0.13–0.21** (trim-and-fill 0.18; selection model 0.13). Cues must not wake the sleeper (a home study helped only
  those whose sleep was not disturbed). Learning **new** material during sleep was excluded and is possible only in
  very restricted circumstances.
- R2 (§1.9) already found that the plain sleep benefit for new words fades by 24 h; use sleep only to time the first
  review.
- Reading for this app: a phone web page cannot reliably play quiet cues for hours, detect NREM sleep without EEG,
  or guarantee it does not disturb sleep; the bias-corrected gain is small. Do **not** build sleep cueing. The
  practical use of sleep is scheduling: a short evening input/review and a morning check.

### W14. Memory for L2 stories: how it is tested and what limits it
- **Coulson 2024**, "Retelling of stories with common phrasal expressions by high-proficiency learners" (Languages
  9(11):337, doi:10.3390/languages9110337) `[full text, via fetch summary]`: Mandarin-L1 university students in New
  Zealand (IELTS 5.5–6.0, n = 20; IELTS 6.5+, n = 22) and 12 English-L1 controls; four ~52-word stories modelled on a
  clinical logical-memory subtest, read in 5, 4, 2 or 1 segments; immediate retelling scored by idea units. Idea
  units (short/medium/long segments): modest 16.55/9.89/4.00, competent 23.18/17.96/10.91, L1 25.23/16.55/11.60.
  **The number of common phrases a learner reproduced explained 60–90% of the variance in idea-unit scores.** No
  delayed test. Author warns that L2 story recall confounds memory with language knowledge.
- **Chan, Wong, Wong & Leung 2019** (Journal of Psycholinguistic Research 48, 221–242) `[abstract only]`: 51 Chinese
  children (7–8 y) learning English read one story as text only, illustrated book or graphic novel, then retold it:
  **no group difference**; children captured main ideas but were weak on structure, elaboration and cohesion.
- **Chen, Liu, Huang, Wang, Ma, Zhu & Peng 2024**, "RetAssist" (DIS '24; arXiv 2405.14794) `[full text, via fetch
  summary, ~55%]`: web app; learners read a short story with target words, then **retell it aloud three times under
  shrinking time limits (120, 90, 60 s)** with a generated image for each sentence; 24 Chinese undergraduates,
  within-subjects vs the same tool without images; test at 1 week. Abstract-level result: images improved fluency in
  using the target words and lowered perceived workload. Exact means not reached in the part read.
- **Suzuki & Kumada 2018** (W10): JFL learners recalled more of a graded-reader story after a 3-month ER course.
- Reading for this app: (1) recall of an L2 story measures language and memory at once — a "story memory" score must
  be separated from comprehension (e.g., ask about details in English or by picture choice; score only details whose
  Japanese the player demonstrably understood); (2) idea-unit scoring of a read-aloud short story at a fixed delay is
  the clinical logical-memory format (R1 says do not clone it) — use other formats (who-said-what, order, picture
  choice, true/false about details, source questions); (3) pictures do not automatically help retelling in children;
  (4) repeated retelling with shrinking time (4/3/2-style) is a cheap, enjoyable rehearsal format.

### W15. Curiosity, prediction and pre-questions: what they do and do not boost
- **Murphy, Dehmelt, Yonelinas, Ranganath & Gruber 2021** (Learning & Memory, doi:10.1101/lm.052241.120) `[full text,
  via fetch summary]`: trivia questions, then an unrelated face during the wait for the answer. Exp. 1 (n = 61,
  10-min test): faces 1 s after a high-curiosity question were recollected better (30.04 vs 26.17%, d = 0.505); at
  7 s no benefit. Exp. 2 (n = 32, **surprise test next day**): high- vs low-curiosity benefit **+15.80 points at 2 s,
  +5.54 at 4 s, ~0 at 6–8 s**. Curiosity helps incidental material only in the first few seconds after it is sparked.
- **Hollins, Seabrooke, Inkster, Wills & Mitchell 2022** (Memory, doi:10.1080/09658211.2022.2153141) `[full text, via
  fetch summary]`: three experiments (n = 39–43): guessing before feedback improved memory for the guessed target
  (88.9 vs 79.3%; dz = 0.92 in Exp. 2) but **gave no benefit to other information shown between the guess and the
  answer** (Bayes factors favour the null). The pretesting effect is specific to the information that closes the gap.
- **Keller, Salvi, Leiker, Gruber & Dunsmoor 2024** (npj Science of Learning 9:22) `[full text, via fetch summary]`:
  N = 239; unrelated scholastic facts shown near high-curiosity trivia were remembered **worse** than near
  low-curiosity trivia (trial-level OR = 0.93 per curiosity point), whether before or after the answer; immediate
  test only. Curiosity may narrow attention and compete with complex incidental material.
- **Brod & Breitwieser 2019** (npj Science of Learning 4:17) `[full text, via fetch summary]`: n = 29; generating a
  prediction raised curiosity vs generating an example (ratings 5.57 vs 5.13, d = 0.41) and a larger pupil
  "surprise" response; high-curiosity facts recalled slightly better (61.95 vs 58.21%, d = 0.33) but recall did not
  differ between prediction and example conditions; short delay only.
- R2 §1.7 already covers pretesting (Pan & Carpenter 2023): strong benefit for the pretested content when feedback
  follows promptly.
- Reading for this app: a prediction or curiosity question in a story boosts memory for **the answer it asks about**,
  not for the story in general; incidental details benefit only if they land within ~2–4 s of the question; a
  high-curiosity hook can even pull attention away from unrelated details. So aim each "what happens next?" prompt at
  a detail worth keeping (ideally one that contains a target word), and reveal it within a few seconds.

### W16. Reading while listening (RWL) vs reading only vs listening only
- **TwiLex Group 2024**, preregistered multisite close replication of Malone 2018 (SSLA 46(5), 1413–1438,
  doi:10.1017/S0272263124000275) `[full text, via fetch summary, ~65%]`: 175 English learners at four sites (Chinese
  L1 vs Germanic L1); RWL vs reading only × 2 vs 4 exposures; 32 concrete nouns in four ~700–770-word stories; audio
  120–140 wpm; reading time per line held equal; surprise tests, same session. **Bayesian evidence favoured "all four
  groups equal"** on form recognition and form–meaning tests (effects within ±0.5 d), contradicting the original;
  RWL > reading only on form–meaning only at 2 exposures (~.73 vs .67); Chinese-L1 learners with lower working memory
  did better reading only. Authors: audio helps some learners and distracts others.
- **Firestone, McLean & Dabrowski 2025** (Language Testing in Asia 15:34) `[full text, via fetch summary]`: 104
  **Japanese-L1** university learners of English; 2,716-word narrative written for the study (95.7% coverage of the
  first 4,000 word families), 9 pseudowords met 10, 15 or 20 times; reading only (self-paced, ~28 min) vs listening only
  vs RWL (audio 20 min 36 s, ~131.5 wpm); immediate and 2-week tests in the same mode as the input. Predicted
  probability correct: reading 28%, RWL 21%, listening 10%. Recognition: reading 53%, RWL 50%, listening 27%. Recall:
  reading 11% > RWL 6% (interaction OR 1.90, p = .048), listening 3%. Mean recall gains out of 9: 1.97 / 1.27 /
  0.58. **Decay over two weeks 20% → 16%, similar for all modes.** RWL matched reading on recognition in ~8 fewer
  minutes.
- **Malone & Hui 2026**, "Audiovisual (a)synchrony" (SSLA 48(2), 350–372) `[full text, via fetch summary, ~58%]`: 59
  learners, RWL of a modified Tolstoy story at 160–180 wpm, 25 pseudowords × 10; eye tracking showed **readers ran
  ahead of the audio on about half of instances**; reading ahead went with shorter gaze durations early and predicted
  meaning recall (not recognition). Strict lockstep highlighting is not required; letting eyes lead the voice may
  even help.
- Peterson & Warnick (W10): for JFL learners, RWL had the largest (non-significant) reading-rate gain. Guan 2020
  (W9): RWL helped kana words but not kanji cognates. Webb et al. 2023 (W1): RWL 13%/17% (k = 2).
- Reading for this app: listening alone teaches far fewer new words than reading (≈ a third); RWL is about as good as
  reading, sometimes slightly worse on recall, sometimes better with few exposures, and it saves time. In Japanese,
  where beginners decode kana slowly and cannot yet read many kanji, audio carries comprehension and the spoken form;
  so RWL fits as the default for beginners, with the player in control of pace (no forced karaoke lockstep) and an
  option to read silently or re-listen. Listening-only fits re-hearing stories the player already knows.

### W17. Captions for learners of Japanese
- No controlled study found comparing kana vs kanji (or furigana) captions for English-speaking learners of Japanese.
- **Peng, Liang & Sasao 2022**, "The use of video captions and subtitles in Japanese learning: insights from the
  choice of language" (Studies of Language and Cultural Education 20, 335–356, doi:10.14960/gbkkg.20.335)
  `[abstract only]`: Chinese learners of Japanese (questionnaire n = 527; spoken vocabulary test n = 199) watching
  Japanese video outside class used **Mandarin subtitles more often than Japanese captions**; interest in the content
  drove the choice; more motivated learners and those more aware of vocabulary learning used Japanese captions more;
  vocabulary size had only a weak effect.
- **Azam, Musaev, Wong & Prasetyo 2023** (Sustainability 15(4):3272) `[full text, via fetch summary]`: 8 Malaysian
  Japanese majors (N3 level), variety-show clips with on-screen text ("telop"); qualitative only: learners valued the
  on-screen text for checking what they heard, kanji and new words; intermediate learners coped, beginners struggled;
  short clips (~3 min) recommended.
- **Yoshino, Kano & Akahori 2000** (Language Laboratory 37, 111–130) `[abstract only]`: Japanese learners of English;
  L2 (English) captions helped recall of film content for both proficiency groups; L1 (Japanese) captions helped or
  hindered depending on proficiency and difficulty.
- **Hosogoshi 2016** (JALT CALL Journal 12(3), 153–178) `[full text checked for scope only]`: Japanese learners of
  English; listening strategies with captions/subtitles; no vocabulary outcomes — not used further.
- Combined with W4–W6: captions in the target language help most for word form, dual (L2 + L1) text helps meaning,
  enhancement fades fast, and complete novices gain little from captioned authentic video. For Japanese, the extra
  issue is that kanji captions are unreadable to beginners; kana or furigana captions are the obvious choice, but this
  is untested.

### W18. Noticing: typographic enhancement, definitions before vs after, test announcement, pre-teaching
- **Tadayonifar, Elgort & Siyanova-Chanturia 2025** (SSLA 47, 157–180) `[full text]`: 85 Persian-L1 high-school
  learners of English (mostly pre-intermediate); 42 figurative phrasal verbs, each met 3 times in short texts (77–92
  words); within-participants: **bold vs plain × definition before the text / after the text / none**; tests immediate
  and 1 week. Meaning recall at 1 week: none 0.04–0.07; before 0.26 (plain) / 0.34 (bold); **after 0.39 (plain) /
  0.57 (bold)**. Form recall (gap-fill) at 1 week: none 0.04/0.07; before 0.27/0.34; after 0.38/0.54. After vs
  before OR 2.38 (form) and 2.81 (meaning) at delay; before vs none OR ≈ 13; bolding significant on both tests and
  enlarged the after-definition advantage. Authors: let learners infer first, give the definition after reading, and
  bold the targets. Attention cost to unbolded text was not measured (Choi 2017 found enhancement reduced recall of
  unenhanced text `[secondary: Tadayonifar 2025]`).
- **Pellicer-Sánchez, Conklin & Vilkaitė-Lozdienė 2020/2021** (Language Learning) `[full text, via fetch summary,
  ~94%]`: 92 L1 and 88 L2 English readers; 6 pseudowords × 8 in a 2,290-word story; pre-reading instruction
  (definitions + matching) then reading vs reading only vs instruction only (+ unrelated text). Meaning recall (of 6):
  pre-reading + reading ≈ 5.4 (L2) / 5.6 (L1) vs reading only ≈ 2.3 (L2) / 3.7 (L1); **pre-reading + reading beat both
  reading only and instruction only**; pre-taught words were read almost as fast as known words by the 8th encounter
  (L2: d ≈ 0.41–0.45 vs baseline, against 0.65–0.74 for reading-only words). Immediate tests only.
- **Kim, Choi & Kweon 2023** (PLoS ONE 18(1):e0280552) `[full text, via fetch summary, ~70%]`: 65 Korean university
  learners, a 1,628-word graded story with 16 L1-glossed pseudowords; **announcing a vocabulary test before reading**
  raised attention to glossed words in the margin (total time d = 0.79) and form recall (3.21 vs 1.90, d = 0.74;
  1 week 1.57 vs 0.81, d = 0.61); meaning recall/recognition trends n.s.; **no comprehension cost** (10.55 vs 10.94,
  n.s.).
- **Puimège, Montero Perez & Peters** (accepted, Second Language Research) `[full text, via fetch summary]`: 26 Dutch-L1
  university students watched 30 min of a captioned documentary; 28 multiword units, half underlined in the captions;
  underlining increased first-pass reading (≈ 472 → 663 ms) and reduced skipping (.27 → .17); it predicted learning
  only via total reading time (each doubling of time on the item: OR 1.63 for recall); transparent items were learned
  far better (OR 9.49); normalised gains ≈ .20; immediate test only.
- Reading for this app: making a target word visible (bold, a dotted underline, a tap-gloss) reliably buys attention
  and improves form learning; the strongest cheap combination in these studies is **infer during the story, then
  confirm the meaning right after** (definition after > before > none, especially at one week); pre-teaching a few
  words before a story roughly doubles meaning recall relative to reading alone; knowing that a check will come
  increases attention without hurting comprehension.

### W19. Frequency of encounters and a CD meta-analysis
- **Uchihara, Webb & Yanagisawa 2019**, "The effects of repetition on incidental vocabulary learning: a meta-analysis
  of correlational studies" (Language Learning, doi:10.1111/lang.12343): overall correlation between number of
  encounters and learning **r = .34 (medium)** `[secondary: Lee & Lloyd 2025, SLR]`. Moderators not obtained (zendy
  page empty, scinapse behind a browser check). R2 did not have it either.
- **Lee & Lloyd 2025**, "The effects of incidental learning and input frequency on the perception of non-native
  speech" (Second Language Research 41(2), 367–396; PMC11954681) `[full text, via fetch summary, ~70%]`: 100 English
  speakers, Korean stop contrasts embedded in a counting video watched twice, 0/2/10/20/30 occurrences; **only the
  10-occurrence group improved** (d′ e.g. 1.63 → 3.33; still above control at a delayed test, mostly 12–33 days);
  20 and 30 did not — authors blame fragmented, overloaded videos (attention), not frequency itself.
- **Chen, Miller & Ke 2026**, "The effect of contextual diversity on L1 and L2 word learning: a systematic review and
  meta-analysis" (Applied Psycholinguistics 47, e26, doi:10.1017/S0142716426100691) `[full text, via fetch summary,
  ~60%]`: 20 studies, 35 samples, N = 1,540; behavioural CD effect **d = 0.44**; eye-tracking: words learned in diverse
  contexts were later read faster (gaze duration d = −0.574; total time d = −0.691); age moderates; **only three L2
  studies** — CD for L2 learners is under-tested.
- Combined with W2 (+9.4 points per encounter on immediate tests, not on delayed ones) and W1 (spaced ≫ massed at
  delay): more encounters help, but **spreading them over days and contexts matters more for retention than piling
  them up in one sitting**, and a busy, fragmented input can cancel the benefit of extra repetitions.

### W20. Kanji: learning kanji words through reading and inferring compounds
- **Mori 2002**, "Individual differences in the integration of information from context and word parts in
  interpreting unknown kanji words" (Applied Psycholinguistics 23(3), 375–397, doi:10.1017/S0142716402003041)
  `[abstract only]`: 74 English-speaking college learners inferred meanings of unknown compounds made of **familiar
  kanji**, in isolation, from context only, or with both. At group level the two clue sources added up; **nearly half
  the learners did not combine them** and over-relied on either the kanji or the context; over-reliance related to
  learners' beliefs about strategies. (Partly closes R2's flag on the "guess the compound" mechanic.)
- **Mori 1996** (University of Illinois PhD dissertation) `[abstract only]`: 59 English-speaking JFL learners; two
  clue sources beat one; decomposing compounds and using context look like different abilities; a belief in quick
  learning went with less use of context.
- **Hatakeyama 2012** (ICU Studies in Japanese Language Education 9, 13–31) `[full text, via fetch summary]`: 19
  learners; meaning inference for pseudo-kanji with transparent semantic radicals correlated with kanji-meaning and
  radical knowledge (|r| ≈ .60); exploratory, low reliability.
- **Kuwabara, KAKEN 26580093 (2014–2017)** `[report summary]`: German-L1 learners' judgments about two-kanji
  compounds were driven mostly by the second (right-hand) kanji.
- See also W9 (Yanamoto: learners lean on a kanji word's reading; Hagiwara: phonetic components aid recall of reading
  and meaning).
- Reading for this app: once component kanji are known, compounds met in a story are a chance for **integrated
  inference** (kanji meanings + context), but many learners use only one clue; prompting both ("what do the two kanji
  mean? what does the sentence need?") and then confirming the meaning after the sentence (W18) is the evidence-based
  shape. No study found that measures how many kanji or kanji readings English-speaking learners pick up from
  extensive reading alone.

### W21. Re-reading the same story: daily vs weekly repetitions
- **Serrano & Huang 2018**, "Learning vocabulary through assisted repeated reading: how much time should there be
  between repetitions of the same text?" (TESOL Quarterly, doi:10.1002/tesq.445) `[abstract only]`: 71 Taiwanese EFL
  learners aged 16; the same text read **with audio** five times, either daily (5 consecutive days) or weekly (5
  weeks); incidental (no test announced). **Daily repetition gave larger immediate gains; weekly repetition gave
  better long-term retention.** Numbers and test delays not in the abstract.
- **Serrano & Huang 2021**, "Time distribution and intentional vocabulary learning through repeated reading: a
  partial replication and extension" (Language Awareness; earlier manuscript version) `[full text, via fetch
  summary]`: 69 grade-10 learners; a 419-word text with 36 targets, read-while-listening 5 × ~20 min with an L1
  glossary and comprehension questions; learners **told to learn the words**. Daily vs weekly; delayed test kept at
  25% of the gap (4 days vs 28 days). Scores of 36: daily 13.97 → 25.45 → 23.69; weekly 13.05 → 21.66 → 18.30;
  pre-to-delayed gain 9.72 vs 5.25 (d = 0.97, favouring daily); loss immediate→delayed −1.75 vs −3.36 (p = .058).
  Here daily won at both tests — but the weekly group was tested 28 days later than the daily group's 4, so the
  comparison is uneven. Intentional learning beat the 2018 incidental version for both schedules.
- Reading for this app: re-meeting the same story is an efficient vocabulary booster (≈ 40–50% of unknown words
  learned in five readings with audio and glosses). Five readings spread a week apart lose more between readings when
  nothing else happens in between; in the app, re-reads would sit inside a stream that also re-uses the words in new
  stories and spaced retrieval, so a widening schedule (e.g., same day, next day, ~4 days, ~10 days) is the sensible
  compromise — my inference, not a tested schedule.

### W22. Supports for understanding L2 listening: repetition, background, preview, vocabulary
- **Chang & Read 2006** (TESOL Quarterly) `[abstract only, via Auckland repository record]`: 160 Taiwanese college
  learners, four listening supports: **topic background information was the most effective, repetition of the input
  second**; question preview interacted with proficiency; vocabulary instruction was least useful at every level.
- **Chang & Read 2008**, "Reducing listening test anxiety through various forms of listening support" (TESL-EJ 12(1))
  `[full text, via fetch summary]`: 160 learners (4 classes × 40), two short expository talks (260 and 369 words), 30
  multiple-choice items: topic preparation 19.12, **repeated input (heard 3 times) 17.95**, question preview 16.47,
  vocabulary pre-teaching 14.90; topic preparation and repetition also lowered post-test anxiety, while vocabulary
  lists and question preview raised it, especially for weaker learners. Expository talks, not narratives; no delayed
  memory test.
- Reading for this app: for understanding a story by ear, the best cheap supports are a one-line scene setter
  (who/where, in English or with a picture) and hearing it again; a pre-taught word list helps comprehension least
  (but W18 shows pre-teaching does help *word learning* from the text — different goal).

