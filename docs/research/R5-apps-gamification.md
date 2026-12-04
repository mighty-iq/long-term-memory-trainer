# R5 - Existing apps and gamification evidence

Written 2026-12-03 (UTC). Own-words notes. Read-level tags: [full text] = opened the document through a fetch tool (note: the fetch tool returns a model summary of the page, so numbers were taken from that summary and long documents were read only in the first ~100k characters, stated where relevant); [abstract only]; [secondary: X]; [vendor/blog] = commercial or community claim, not peer reviewed; [own knowledge] = from my background knowledge, NOT verified this session.

Web budget used: about 24 searches.

---------------------------------------------------------------------
## 1. ANSWERS
---------------------------------------------------------------------

### Q1. What do the leading tools do, what do users like and hate, and what gaps remain?

#### 1.1 Scheduling engines (the "memory model" layer)

**Anki + FSRS.** FSRS is an open scheduler that models each card by stability (how long the memory lasts), difficulty (per-card, mean-reverting so cards do not get stuck in "ease hell", capped at 10) and a power-law forgetting curve (since v4). Parameters are fitted to the user's own review log (7 parameters in v1, 17 in v4, two more in v5). The user sets a "desired retention"; the scheduler picks intervals to hit it. Built into Anki 23.10 and later; AnkiDroid support followed in 2024. [full text: LessWrong history of FSRS, via fetch summary]
- Open benchmark: about 350 million reviews from 9,999 collections (anki-revlogs-10k). FSRS-6 beats SM-2 in 99.6% of collections on the benchmark's pairwise measure, with a caveat from the author that SM-2 never produced probabilities so the comparison is rough. An RWKV neural model beats FSRS on all three metrics "by a very big margin" (log loss, RMSE-bins, AUC); the author says FSRS-7 will be the last version. Even the best AUCs are modest (HLR 0.6333), so per-review prediction is far from sharp. FSRS-6 with fitted parameters beats default parameters in 84.3% of collections, mostly because small collections generalise poorly. [full text: expertium benchmark page, via fetch summary; vendor-neutral but a single author's benchmark, not peer reviewed]
- Design lesson: personalised scheduling is a solved-enough problem and the weights are open. For a single-file offline app with sparse per-user data, the **defaults matter more than fitting** (the 84.3% result), so ship good defaults and fit only after hundreds of reviews.
- Leeches: Anki defines a leech as a card lapsed 8 times; default action is tag plus suspend, warnings repeat every 4 lapses. Manual advice, in order: rewrite the card (simplify, add a mnemonic, add related cards), delete it, or wait if the cause is interference with a similar item (learn one first, then unsuspend the other). [full text: Anki manual leeches page, via fetch summary]
- Complaints seen on the Anki forum (titles only, I did not open threads): "ease hell" under FSRS, workload rising dramatically after switching to FSRS, uneven difficulty. [secondary: search-result titles only]

**Duolingo (half-life regression and later models).** Settles & Meeder (ACL 2016) describe half-life regression: a trainable model that predicts recall half-life from review history and word features; code and dataset are open (duolingo/halflife-regression). I could not open the abstract or results (see Access list), so I do not report its numbers. [secondary: ACL Anthology metadata page only]

#### 1.2 Japanese and language tools

Descriptions below come mostly from a **vendor** blog (Clozemaster), so treat strengths and weaknesses as marketing-shaded. [vendor/blog: clozemaster.com blog, via fetch summary]
- **WaniKani:** radicals, then kanji, then vocabulary, all spaced-repetition with mnemonics; no grammar or sentence building; fixed (non-adjustable) review stages. Community forum complaints (threads opened: one at full length, others only as titles): reviews feel draining; accuracy drops around level 10; a break from reviews backfires because forgotten items return as a pile; "easy" old reviews eat study time; vocabulary in isolation does not stick when reading. Advice users give each other: cap the number of items in the early stages, skip new lessons when a spike looms, split reviews into small batches of 30-40, reset to an earlier level, or switch to native material. [full text of one forum thread via fetch summary; other thread titles only; anecdotal]
- **Bunpro:** grammar SRS with fill-in-the-blank sentences by JLPT level; works as reinforcement, not as a teacher. [vendor/blog]
- **Clozemaster:** real sentences with one word removed, audio, frequency and JLPT ordering; assumes you can already parse sentences. [vendor/blog; self-description is biased]
- **LingoDeer:** structured introduction of kana, furigana kanji, particle and conjugation explanations; at about N4 learners find it repetitive. [vendor/blog]
- **Duolingo:** free, strongly gamified; weak on grammar explanation, sentence variety and speaking; learners plateau near N4. [vendor/blog]
- **Satori Reader, Pimsleur, Memrise, Renshuu, Migaku, Kanji Study:** I could not obtain reliable per-app detail from the sources I opened (the fetched comparison did not cover Renshuu, Migaku or Kanji Study; Pimsleur and Satori Reader had no complaints listed). From [own knowledge, unverified]: Pimsleur uses graduated-interval audio recall; Satori Reader gives graded stories with tap-through glosses; Migaku does sentence mining from video into SRS; Renshuu bundles many study modes with a free tier; Memrise moved from user-made mnemonic decks to video clips of native speakers. Treat as leads, not findings.

#### 1.3 Memory-skill training tools

- **Memory League:** free web platform; disciplines are numbers, words, images, cards, names, international names; memorise against the clock (about one minute) then recall (up to four minutes); solo "Train" mode and head-to-head "Compete" mode; seasonal online league. [full text: artofmemory.com/memory-league, via fetch summary] The sport itself is described in an arXiv overview: memorise windows of at most one minute and recall of at most four minutes in Memory League versus 5 to 60 minutes in the classical decathlon; core strategies are concrete images, linking items into a story, and placing images along a memory palace; the 2024 world champion reported about five months at about three hours a day; several champions won within two years of starting. The paper estimates a power law between time and information rate and says reading items into images takes most of the time. [full text: arXiv 2504.06747v2, first 100k of 361k characters, via fetch summary]
- **Gap:** these tools train **competitive speed on arbitrary items with a mnemonic method**. They do not teach a language, do not schedule long-term review, and do not measure the learner's own forgetting.
- **Commercial "brain games" (Lumosity, Elevate, BrainHQ, Peak):** the 2016 review by Simons and colleagues concludes training reliably improves the practised task, transfer to closely related tasks is weaker, and evidence for distant tasks or everyday performance is thin; no study they reviewed met all of their best-practice criteria (active control groups matched on expectations, preregistration, no selective reporting). About half of the 24 in-scope companies cited no peer-reviewed intervention evidence; the Lumos Labs FTC settlement was a $50 million judgment with $2 million paid. [full text: Simons et al. 2016, first 100k of 499k characters, via fetch summary]
- **Counter-evidence worth noting (not memory training):** the 20-year follow-up of the ACTIVE trial (2,802 older adults enrolled 1998-99; 2,021 followed) reports that speed-of-processing training with boosters was the only arm linked to lower dementia diagnosis (40% vs 49% for control; the press release states 25% reduction, but the raw proportions give about 18%, unexplained). Memory and reasoning training arms showed no such association. Press release only; no hazard ratio given. [secondary: Johns Hopkins press release for the Alzheimer's & Dementia: TRCI paper] Implication: the one training line with a long-term "real-world" signal is a speed task in older adults, not memory training; do not copy it for a language-learning audience, and do not claim dementia benefits.
- **Mnemonic platforms in research and adaptive fact-learning labs:** I did not find or open sources on specific lab tools in this session. Gap in my coverage, see Flags.

#### 1.4 What users complain about (pattern across tools)
1. **Review pile-ups and backlog guilt** (WaniKani, Anki). Breaks make the pile worse, which punishes absence.
2. **Leeches and repeated failure** (Anki manual, WaniKani threads): the same item fails again and again, morale drops. Tools mostly say "rewrite the card" and leave it to the learner.
3. **Isolated items do not feel usable** (WaniKani thread): recognition in context is better than in the drill.
4. **Gamification misuse and anxiety** (Duolingo): see Q2.
5. **Plateau and thin grammar** in gamified apps (vendor blog).

#### 1.5 Gaps no tool fills (my synthesis, from the above)
- No tool combines **memory-skill training** (imagery, loci, linking, retrieval strategy) **with language learning** in one loop, with the skill practised on the learner's own vocabulary.
- No tool **measures the learner's own memory** (their personal forgetting rate, their encoding speed, their strategy gains) and shows change over weeks. FSRS fits per-user parameters but does not present them as a progress measure; Memory League gives scores but not retention.
- Review load is almost never **capped and shaped for the learner's mood and time** (the user community builds workarounds by hand).
- Leech handling is manual. A tool could detect interference pairs and auto-switch to a different encoding (image, sound, etymology).

#### Design recommendations for this app (Q1)
- Use FSRS-style three-state scheduling (stability, difficulty, retrievability) with open default weights; start fitting per-user only after about 400+ reviews; show **desired retention as a visible slider** with a plain-language workload preview (reviews per day expected).
- **Hard cap on daily reviews and on young items** (suggest: new items per session gated by the current due count; for example no new items while more than about 60-80 reviews are due). Offer "catch-up" that reschedules overdue items by priority instead of presenting a pile. A missed week must **not** show a number growing in red.
- Leech policy: after 4 lapses, switch the item to a different encoding mode (offer image-story, sound-alike, kanji component story, or a contrasting pair if it is an interference case), after 8 park it and re-introduce later.
- Sell the gap: "train the skill on your own words, and see your own memory change" with a baseline task battery (R-other agents define it).

---

### Q2. Gamification evidence

#### 2.1 Meta-analyses
- **Sailer & Homner (2020), Educational Psychology Review.** 38 publications, 40 experiments, random effects. Hedges g: cognitive learning .49 [0.30, 0.69] (k = 19, N = 1,686, I2 = 72%); motivational .36 [0.18, 0.54] (k = 16, N = 2,246, I2 = 75%); behavioural .25 [0.04, 0.46] (k = 9, 10 experiments, N = 951, I2 = 64%). Only the cognitive effect survived the high-rigour subset (g = .42, k = 9); motivational (.22) and behavioural (.27) did not. Moderators: game fiction (narrative) did not matter for cognitive or motivational outcomes but raised behavioural outcomes (g = .41 with fiction vs .10 without); **competition alone did not help** while **competition combined with collaboration** did (behavioural g = .70 vs -.06 with no social interaction; motivational, high-rigour subset g = .61 vs -.09 for competition only); motivational effects were larger for interventions of up to half a year (g = .59) than for one day or less (g = .19); cognitive effects were bigger in school settings (g = 1.12) than higher education (.41) or informal settings (.19) - the informal-setting figure is the nearest to this app. Authors warn that many subgroups are small. [full text: Augsburg repository PDF, first 100k of 123k characters, via fetch summary]
- **Meta-analysis in PMC10591086 (2023, 41 studies, 49 samples, more than 5,071 participants, 2010-2022).** Overall g = 0.822 (95% CI 0.567-1.078), I2 about 94%; academic performance g = 1.015 (k = 30), engagement g = 0.383 (k = 16), motivation g = 2.206 (k = 3 only). The fetch summary lists several internal inconsistencies in the paper (text vs table; heterogeneity figures) and implausible subgroup values (offline g = 35.227 from one study). Publication bias judged only by funnel plot. I treat this as **low-trust**; it is a reminder that headline gamification effects of g near 0.8 are not credible once rigour is considered. [full text: first 100k of 154k characters, via fetch summary; authors not recorded in my notes]
- Take-away for design: realistic effect on learning from gamification is **small (about g .2 to .5)**, mostly from cognitive outcomes, and **high-rigour studies find motivation and behaviour effects do not reliably hold**. Gamification is therefore a **retention-of-engagement tool, not a learning engine**; the learning engine is retrieval practice and spacing.

#### 2.2 Overjustification and extrinsic reward
- **Deci, Koestner & Ryan (1999), Psychological Bulletin,** 128 studies (101 with free-choice behaviour, 84 with self-report). Free-choice behaviour: expected tangible rewards d = -0.36 (92 studies); engagement-contingent d = -0.40; completion-contingent d = -0.36; performance-contingent d = -0.28; unexpected tangible d = 0.01 (9 studies); verbal praise/positive feedback d = 0.33 (21 studies). Self-reported interest: expected tangible d = -0.07; verbal d = 0.31. All rewards combined: free-choice d = -0.24, self-report d = 0.04. Tangible rewards hurt children more than college students; verbal rewards enhanced free choice in college students (d = 0.43) but not children (d = 0.11). The authors say collapsing moderators probably understates undermining. [full text: washington.edu PDF, first 100k of 248k characters, via fetch summary; the PubMed abstract page returned nothing]
- Reading for a points-and-badges app: **points that are paid for showing up or finishing are the category with the biggest harm** (engagement- and completion-contingent). **Informational feedback about competence is the safe and positive category.** Unexpected rewards are neutral. Design consequence: make points a **readout of skill and accuracy** (e.g. how much you know, how long your memories last) rather than a payment for time spent; use surprise rewards sparingly and do not make them contingent on a tally.
- Caveat: these studies mostly use initially interesting tasks and short sessions; effects on drill tasks that were never interesting are less clear, and the meta-analysis does not tell us about in-game points as feedback.

#### 2.3 Leaderboards, badges, points
- **Balci, Secaur & Morris (PMC8916940), two randomised 2x2 experiments in online physics courses** (Exp 1: n = 102, Exp 2: n = 88): badges, leaderboards, both, or neither. No effect on grades in either (e.g. final grade, Exp 2: badges p = .55, leaderboards p = .99). Attitudes toward the tools were positive (about 3.5 to 3.8 on a 5-point scale). In Exp 2, 22.7% of the both-tools group and 10% of the leaderboard-only group agreed that rank comparison was discouraging; upward comparison was more common than downward (40% vs 25%; 63.6% vs 54.6%). [full text: first 100k of 107k characters, via fetch summary; small and single-university]
- **Preference survey (arXiv 2512.08551), 125 participants, best-worst scaling of 10 game elements** (a convenience sample; hypothetical prototypes; no learning outcomes): ranked progress bar (0.419), achievements (0.243), feedback (0.213), concept map (0.156), points (0.104), badges (0.009), leaderboards (-0.137), storytelling (-0.147), virtual currency (-0.367), avatar (-0.493). Progress bar was best in 60.5% of appearances. Leaderboards were seen as both motivating and discouraging depending on how competitive the person is. [full text: first part via fetch summary]
- **Qualitative Duolingo study (Mogavi et al., L@S 2022; 357 forum posts, 30,618 comments, plus 15 interviews):** about 21% of the forum complaints were about misuse of gamification; reported harms include lower confidence and interest, anxiety about leagues, self-blame, and some quitting; dark nudges centred on leagues (demotion despite meeting goals; random grouping of different levels felt unfair); cheating spread through herding ("others cheat"). Users asked for optional gamification, fairer grouping, and rewards tied to difficulty rather than repetitive easy tasks. Qualitative, one app. [full text via fetch summary]
- Duolingo's own description of leagues: weekly cycle, 10 tiers, grouped by similar study habits and time zone, optional by hiding profile, no engagement numbers published beyond "a little competition worked for a lot of learners". [vendor/blog]
- **Recommendation:** no global leaderboards; no ranked tiers with demotion. Allow comparison **only against your own past** and, optionally, against a fixed daily seed score (see Q3) that you can ignore. Progress bars, a skill map ("what you know") and informational feedback sit at the top of what learners say they want.

#### 2.4 Narrative, quests, collections, variable rewards
- Narrative: Sailer & Homner found fiction irrelevant for cognitive and motivational outcomes and helpful for behavioural outcomes; the preference survey ranked storytelling near the bottom (-0.147). Treat narrative as a **light layer** (a world that unlocks as skill grows), not a commitment.
- Quests, collections and variable rewards: I did not locate a rigorous source in this session. Variable rewards fall under the "unexpected reward" category in Deci 1999 (neutral for intrinsic motivation, d = 0.01 on free choice, 9 studies). Hypothesis only: a **collection of the player's own mastered words** (a growing gallery) is informational and tied to competence, so low risk. Flag as untested.

#### 2.5 Streaks and loss aversion; what brings people back without punishing missed days
- **Barasch & Silverman, Journal of Consumer Research** (INSEAD summary; seven experiments, more than 4,000 participants, including language-learning and fitness simulations). Intact streaks raise persistence (example: 66.23% repeated the exercise with an intact streak vs 57.86% with a broken one); a broken streak lowers persistence, more so when people blame themselves, less when they can repair it; almost half would watch an advert to keep or repair a streak, which suggests streaks become goals in themselves. [secondary: INSEAD Knowledge article; I did not open the paper]
- **Peru field experiment (Aulagnon, Cristia, Cueto, Malamud, IPR working paper 26-05, Feb 2026 draft):** 60,000 students in grades 4-6, four arms (streak-highlighting messages, personalised reminder, generic reminder, control) during a six-week summer break. Control: 5.3% connected at least once. Streak arm +2.8 percentage points, personalised +3.8, generic +1.4. Among connectors, weeks connected: streak +9.4 pp, personalised +6.9. Endline math: streak 0.13 to 0.17 SD, but only 1,503 students (2.3%) took the endline test and arms did not differ statistically. **Personalised, warm reminders did as well as streak messages for getting people to come at all.** [full text: first 100k of 104k characters, via fetch summary; working paper, not peer reviewed]
- Duolingo's internal tests as reported in a footnote of that paper: highlighting streaks about +1% daily actives and +3% day-14 retention; a "streak wager" item +14% day-7 retention. [secondary: footnote citing Econsultancy 2023 and Duolingo blog; numbers not verified]
- Compulsion costs: Mogavi et al. report anxiety and self-blame (above). Producing guilt is the mechanism that streaks use; the owner bans it.
- **Alternatives that keep people coming back without punishing a missed day** (my synthesis, partly untested; flagged):
  1. **Daily seeded challenge that is the same for everyone** (Q3): a reason to open the app that expires without a penalty.
  2. **"Return reward"**: the longer you were away, the **kinder** the welcome: a short "warm-up" session of items you are most likely to still remember (to give a success experience), and a message about what has been kept ("you still know about 70% of your last 100 words").
  3. **Cumulative, never-resetting counters** ("words secured in long-term memory", "sessions", "total minutes of retrieval"): they only go up. Barasch & Silverman suggest the harm comes from the reset; cumulative counters give a sense of accomplishment without a loss frame. (Untested for this exact claim.)
  4. **Weekly rhythm**: goals expressed as "3 of the next 7 days" so a miss never zeroes anything.
  5. **Personalised reminders** only if the user opts in, with warm wording; the Peru result says personalised messages matched streak messages for first connection.
  6. **Visible progress on something the learner cares about**: the learner's own measured memory (retention curve, number of words that have survived 30 days), a unique selling point.
  7. **Content unlock by mastery** (a new story or topic appears when you have secured enough items) rather than by calendar.

#### 2.6 Making spaced and interleaved practice feel rewarding
- **Kornell & Bjork (2008), Psychological Science** (full text, via fetch summary). Exp 1a: 120 undergraduates, 12 artists, 6 paintings each, 3 s per painting, 12-way test. Artist identification: spaced 61% vs massed 35% (1a); 59% vs 36% (1b, between-subjects, n = 72); Exp 2 recognition hit rate 77% vs 67% (n = 80). 78% did better with spacing in 1a; 78% rated massing as equally or more effective (83% across 1a and 2 combined; in Exp 2, 64 of the 72 who saw a difference judged massing better). So **learners believe the worse method is the better one** even when they have just scored higher with the other.
- **Design recommendations:**
  - Do not ask learners to choose between massed and spaced; decide for them, and explain once, with their own data, why ("you recalled 61% of the spaced words vs 35% of the crammed ones" in a short built-in experiment with their own words, if feasible). Making the better method visible in the learner's own results is the main lever; it also supports the "measure the learner's own memory" goal.
  - Mix topics inside a session (interleaving) but show **progress on mastery** (secured items) instead of "accuracy this session", since interleaving lowers in-session accuracy and learners read that as failure.
  - Keep in-session success rate near the 80-90% band for **motivation** by adding easy warm-up items at the start and end, while letting the scheduler handle the long gaps. (Success-band number is my suggestion, not a sourced value.)
  - Frame early forgetting as "desirable difficulty" in microcopy.

#### 2.7 Self-determination theory (SDT) applied to learning apps
- A conceptual paper on SDT and gamification (NSF-funded, paper ID par.nsf.gov 10591267, no data) argues that: (a) game elements span a continuum from controlled to autonomous motivation; (b) autonomy, competence and relatedness should be supported together; (c) what matters is **how the user experiences** the element, not the designer's intent. It notes that results of gamification are mixed. [full text via fetch summary; conceptual only]
- App design mapping: **Autonomy** = choose what to learn and when, opt-out of every game layer, no obligations; **Competence** = informational feedback, visible mastery, optimal difficulty; **Relatedness** = shared daily challenge and result sharing without a server or ranking.
- Test: any mechanic that would be removed if the learner said "I do not care about points" is probably controlled motivation and should be optional.

#### 2.8 Games and narrative for second-language vocabulary
- I could not open the digital game-based language learning meta-analysis (Hawaii ScholarSpace, blocked by a browser check; result titles only for other items). No effect size from this literature is reported here. Evidence I did read in this area: a 9-participant Turkish-on-Duolingo case study (Loewen et al. 2019, ReCALL 31(3)): learners improved, time on app correlated moderately with gains, flexibility and gamification were viewed positively, some frustration with materials; far too small to generalise. [abstract only, via fetch summary]
- Recommendation: do not claim that "games raise vocabulary retention" without a source; the safer claim is that games sustain engagement while spacing and retrieval produce retention.

---

### Q3. Serverless community features: seeded daily and weekly challenges and share cards

What I could verify (press and university commentary, all [secondary / vendor: news pieces quoting academics]):
- **Wordle:** one puzzle a day, the same for everyone, six guesses; Northeastern researchers (Bart, Pearce) and the creator attribute success to: one-per-day scarcity (the wait creates anticipation), a share button that posts a grid of coloured squares **without revealing the answer**, no ads and no tracking, familiar word-game format, pandemic timing. [full text of Northeastern news piece via fetch summary]
- University of Florida commentary adds: ease of solving feels good, challenge level holds attention but is not frustrating, scarcity keeps the habit fresh, sharing gives belonging and validation and enables social comparison (motivating or discouraging by person). [full text of UF news piece via fetch summary]
- I did not search for other daily-puzzle examples within budget (flag: other seeded daily games exist and could be examined).

**How this maps to a serverless app (design):**
- Seed = hash of the UTC date (and a version string) feeding a seeded pseudo-random generator, so every player gets the **same item set** with no server. Daily challenge: a short (3 to 5 min) fixed-length round. If everyone plays identically the content cannot be personalised, so use a **two-part design**: (a) same "frame" for all (same task type, same count, same difficulty tier names) and (b) items from a **shared pool tier** chosen by seed (for example, a beginner pool and an intermediate pool, player picks a tier). Compare results only inside a tier.
- Share card: text-only (emoji grid plus score line plus date plus short code; no personal data) so it works in sandboxed previews with clipboard fallback. Never reveal the answers. Include a tier and a version code so cards are comparable.
- Weekly challenge: a longer seeded run; same rules.
- **No streak counter on the daily**; show "plays this month" (cumulative) at most. Missed days leave no mark.
- Verification of cheating is not possible without a server; accept that; make results fun to share, not ranked. Optional: a **self-check code** (hash of seed plus score plus a secret in the file) only deters casual edits; not security.

---

### Q4. Stock UI patterns to avoid; trademarks and names not to reuse

I did not research this with sources. Everything below is [own knowledge, unverified] except where cited above. Lawyer review recommended before publishing.
- **Patterns to avoid** (they are also the ones that drew complaints in Mogavi et al. or ranked low in the preference survey): flame/fire streak counters and "streak freeze" items; mascots that guilt-trip via notifications; gem/coin currencies and shops (virtual currency and avatars ranked last in the preference survey: -0.367 and -0.493); hearts/lives that block learning; weekly ranked leagues with promotion and demotion; "perfect lesson" XP bonuses paying for repetition; leaderboards by default; confetti on every trivial action; fake-urgency timers and countdown offers.
- **Names and marks not to reuse** (check each owner before use; this list is from memory): Duolingo ("Duo", "Birdbrain", "Super", "Leagues" as a branded league system, "Streak Freeze", "Gems", "XP" as used in their product), Anki ("Anki" and ankiweb; "AnkiMobile" and the "FSRS" name is an open project but check its license text before using the logo), WaniKani ("Guru", "Apprentice", "Master", "Enlightened", "Burned" stage names; "Radicals" used as a lesson label; the crab/turtle mascots "Crabigator", "Koichi"), Memrise ("Mems", "Memrise"), Memory League / Art of Memory ("Memory League" and discipline format and names), Lumosity/BrainHQ/Elevate/Peak product and test names, Pimsleur ("Pimsleur method", "graduated interval recall" branding), Migaku, Bunpro ("Bunpro" and its "Ghost reviews"), Renshuu, Clozemaster, LingoDeer, Satori Reader, JLPT (a test mark of the Japan Foundation and JEES; do not claim "JLPT N5 certified"; descriptive references like "roughly N5 level" are generally tolerated but check), Wordle (trademark owned by the New York Times; avoid "Wordle" and "-dle" names, green/yellow/grey 5x6 grid look).
- **Safe route:** use plain descriptive names for stages ("New", "Learning", "Secured", "Long-term"), original mascot-free branding, and your own naming for the daily challenge ("Daily Set", "Weekly Run").

---------------------------------------------------------------------
## 2. WHAT IS RECENT OR UNDER-TESTED (2018-2026) AND WORTH A BET
---------------------------------------------------------------------
1. **Warm, personalised returns instead of streaks** (Peru field experiment, 2026 draft: personalised reminder matched streak highlighting for first connection; streak highlighting only edged ahead on weeks connected). Worth a bet: no punishment, comparable pull. Test in-app: A/B inside a single user's weeks is impossible serverless; plan a **local-only A/B** by random assignment with results exported voluntarily, or ship one design and watch per-person return intervals.
2. **Cumulative never-resetting counters** as the replacement for streaks (untested head to head).
3. **Learner's own measured forgetting as the reward** (retention curves, "words that have survived 30 days"): no tool does this; SDT's competence need supports it. Under-tested.
4. **Seeded daily set with tier choice and share card** (Wordle-style): well proven for engagement, untested for learning.
5. **Open FSRS-class schedulers** (2022-2026): proven on 350 million reviews for prediction, but modest AUC; fitted-vs-default result (84.3%) suggests careful defaults for small data.
6. **ACTIVE 20-year follow-up** (2026): suggests long-horizon benefit specific to speed training; keeps the transfer question open but does not apply to memory or language training.
7. **Gamification misuse research** (Mogavi 2022): design for cheating-resistance and optional gamification.

---------------------------------------------------------------------
## 3. FLAGS FOR THE LEAD
---------------------------------------------------------------------
1. **Settles & Meeder (2016), "A Trainable Spaced Repetition Model for Language Learning", ACL 2016, pp. 1848-1858.** Link: https://preview.aclanthology.org/landing_page/P16-1174 (PDF: .../P16-1174.pdf). Needed: the half-life regression equation, features, data size, accuracy vs Leitner and Pimsleur-like baselines, and the live A/B engagement effect. Assumption meanwhile: use FSRS (open benchmark) rather than HLR.
2. **Digital game-based language learning meta-analysis**, "Second language (L2) gains through digital game-based language learning (DGBLL): A meta-analysis", Language Learning & Technology, https://scholarspace.manoa.hawaii.edu/handle/10125/73464 (blocked by a browser check). Needed: number of studies, pooled g for vocabulary, moderators (game type, duration, control). Assumption meanwhile: small to moderate positive effect, no claim made.
3. **Barasch & Silverman, "On or Off Track: How (Broken) Streaks Affect Consumer Decisions", Journal of Consumer Research** - I only saw the INSEAD summary. Needed: effect sizes, the repair-condition result (exactly how much a repair option reduces harm), whether cumulative (non-resetting) counters were tested. Assumption meanwhile: resets cause the harm; cumulative counters are safe.
4. **Gamification meta-analysis in PMC10591086** - author names not recorded; internal inconsistencies noted; do not cite without checking the table. Assumption: low-trust.
5. **Quests, collections, variable-reward evidence in learning apps** - no source found. Assumption: treat as untested.
6. **Adaptive fact-learning lab tools and mnemonic-training platforms used in research** (Question 1) - not covered. Needed: names, mechanisms, results. Assumption: none.
7. **Trademark list in Q4** - from memory; needs checking against official registers or by the owner.
8. **Deci, Koestner & Ryan (1999)**: read only the first 100k of 248k characters; the numbers I quote came from the early results sections, but the later moderator analyses (task interest, feedback type) were not read.

---------------------------------------------------------------------
## 4. ACCESS LIST (could not open or only partly)
---------------------------------------------------------------------
- PubMed abstract page for Deci, Koestner & Ryan 1999 (https://pubmed.ncbi.nlm.nih.gov/10589297/): returned only the page shell. Used the washington.edu PDF instead.
- Settles & Meeder 2016 landing page: metadata only (see Flag 1).
- Hawaii ScholarSpace DGBLL meta-analysis (two URLs): Cloudflare browser check (Flag 2). I did not use the remote browser (budget and time).
- Search results I did not open: Sage 2026 gamification paper (journals.sagepub.com/doi/10.1177/21582440261421375), the Springer 2023 meta-analysis (s11423-023-10337-7), Frontiers 2023 (fpsyg.2023.1253549), the Duolingo blogs on streaks, Anki forum threads, Reddit, WaniKani forum threads other than one, Pimsleur, Migaku, Bunpro, Renshuu pages, Yu-kai Chou "recovery-first streak design", Mobbin "859 streak designs" study, ACTIVE paper itself (only press release read), BrainHQ pages.
- Simons et al. 2016 read only to character 100k of 499k (the recommendations section was not reached).

---------------------------------------------------------------------
## 5. REFERENCES
---------------------------------------------------------------------
Gamification and motivation
1. Sailer, M., & Homner, L. (2020). The gamification of learning: a meta-analysis. Educational Psychology Review. https://link.springer.com/article/10.1007/s10648-019-09498-w ; full text read from https://opus.bibliothek.uni-augsburg.de/opus4/files/109056/109056.pdf [full text, first 100k of 123k]
2. Gamification meta-analysis, 41 studies / 49 samples, 2010-2022 (authors not recorded). https://pmc.ncbi.nlm.nih.gov/articles/PMC10591086/ [full text, first 100k of 154k; low trust]
3. Deci, E. L., Koestner, R., & Ryan, R. M. (1999). A meta-analytic review of experiments examining the effects of extrinsic rewards on intrinsic motivation. Psychological Bulletin. https://pubmed.ncbi.nlm.nih.gov/10589297/ ; read: https://depts.washington.edu/techdocs/papers/deciExtrinsicRewardsAndIntrinsicMotivation99.pdf [full text, first 100k of 248k]
4. Balci, S., Secaur, J. M., & Morris, B. J. Comparing the effectiveness of badges and leaderboards on academic performance and motivation of students in fully versus partially gamified online physics classes. https://pmc.ncbi.nlm.nih.gov/articles/PMC8916940 [full text, first 100k of 107k]
5. Gamification with Purpose: What Learners Prefer to Motivate Their Learning (preference survey, n = 125). https://arxiv.org/pdf/2512.08551 [full text via fetch summary]
6. Mogavi, R. H., et al. (2022). When Gamification Spoils Your Learning: A Qualitative Case Study of Gamification Misuse in a Language-Learning App. L@S '22. https://arxiv.org/pdf/2203.16175 [full text, first 100k of 102k]
7. Conceptual paper: Advancing Gamification Research and Practice with Three Underexplored Ideas in Self-Determination Theory. https://par.nsf.gov/servlets/purl/10591267 [full text via fetch summary; conceptual]
8. Loewen, S., et al. (2019). Mobile-assisted language learning: A Duolingo case study. ReCALL 31(3). https://www.cambridge.org/core/journals/recall/article/abs/mobileassisted-language-learning-a-duolingo-case-study/A4D7C8F71782A37D258C19F357DDBCBE [abstract only]

Streaks and returning
9. Barasch, A., & Silverman, J. On or Off Track: How (Broken) Streaks Affect Consumer Decisions. Journal of Consumer Research. Summary: https://knowledge.insead.edu/marketing/consumer-streaks-are-motivating-key-keeping-them-alive [secondary: INSEAD Knowledge]
10. Aulagnon, Cristia, Cueto, & Malamud (2026). Streaks to Success? The Effects of Highlighting Streaks on Student Effort and Learning. IPR Working Paper WP-26-05. https://www.ipr.northwestern.edu/documents/working-papers/2026/wp-26-05.pdf [full text, first 100k of 104k; working paper]
11. Duolingo blog, leagues. https://blog.duolingo.com/duolingo-leagues-leaderboards/ [vendor/blog]

Spacing and learner beliefs
12. Kornell, N., & Bjork, R. A. (2008). Learning concepts and categories: Is spacing the "enemy of induction"? Psychological Science. https://bjorklab.psych.ucla.edu/wp-content/uploads/sites/13/2016/07/Kornell_Bjork_2008_PsychScience.pdf [full text via fetch summary]

Apps, schedulers, memory sport
13. The history of FSRS for Anki (LessWrong). https://www.lesswrong.com/posts/G7fpGCi8r7nCKXsQk/the-history-of-fsrs-for-anki [full text via fetch summary; community write-up]
14. Benchmark of Spaced Repetition Algorithms. https://expertium.github.io/Benchmark.html [full text via fetch summary; single-author, unreviewed]
15. Anki manual, leeches. https://docs.ankiweb.net/leeches.html [full text via fetch summary]
16. Settles, B., & Meeder, B. (2016). A Trainable Spaced Repetition Model for Language Learning. ACL. https://preview.aclanthology.org/landing_page/P16-1174 [metadata only]
17. WaniKani community thread, "SRS is making me hate learning japanese". https://community.wanikani.com/t/srs-is-making-me-hate-learning-japanese-it-makes-me-want-to-quit-the-language/74989 [full text via fetch summary; anecdotal]
18. Clozemaster blog, best apps to learn Japanese. https://www.clozemaster.com/blog/?p=7275 [vendor/blog]
19. Memory League (Art of Memory). https://artofmemory.com/memory-league/ [full text via fetch summary]
20. An introduction to memory competitions, records and techniques (arXiv 2504.06747v2). https://arxiv.org/html/2504.06747v2 [full text, first 100k of 361k]
21. Simons, D. J., et al. (2016). Do "Brain-Training" Programs Work? Psychological Science in the Public Interest. Read from https://www.vumc.org/psychiatry/sites/default/files/GRED%20pdfs/GRED%20Nov%2020%20Do%20%E2%80%9CBrain-Training%E2%80%9D%20Programs%20Work.pdf [full text, first 100k of 499k]
22. ACTIVE 20-year follow-up press release (Johns Hopkins). https://www.hopkinsmedicine.org/news/newsroom/news-releases/2026/02/cognitive-speed-training-linked-to-lower-dementia-incidence-up-to-20-years-later [secondary: press release; paper in Alzheimer's & Dementia: TRCI not opened]

Daily challenge
23. Northeastern University, What makes Wordle so G-R-E-A-T? https://news.northeastern.edu/2022/01/21/what-makes-wordle-so-g-r-e-a-t/ [full text via fetch summary; news]
24. University of Florida, Why we Wordle. https://news.ufl.edu/2022/01/why-we-wordle/ [full text via fetch summary; news]
