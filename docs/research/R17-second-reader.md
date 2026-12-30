# R17 — Second reader of the six key papers (independent)

Written 2026-12-30 22:58 UTC. Second, independent reading; the first reader's notes (R9, R14–R16, tmp/notes) were not opened.

How it was read: every paper through the fetch tool, which answers questions about a page with a small model. Each KEY number
was asked for twice with different wording (and, where a second copy existed, from a second address). "Twice, same" below means
both answers agreed. Numbers that I worked out myself are marked "my arithmetic". No file was downloaded, so values that exist
only as points in a figure could not be read (this matters for paper 2). Used: 8 searches, 22 fetches.

Summary of read levels

| # | Paper | Read level | KEY numbers confirmed twice |
|---|---|---|---|
| 1 | Nakata, Suzuki & He 2022 | full text (accepted manuscript) | yes |
| 2 | Pyc & Rawson 2009 | full text, but figures not readable | text values yes; per-delay and per-criterion values are figure-only: NOT obtained |
| 3 | Katz, Ando & Wiseheart 2021 | full text (first 100,000 of 112,012 characters; the rest is references and appendices) | yes |
| 4 | Storm, Bjork & Storm 2010 | full text | yes |
| 5 | Karpicke & Roediger 2010 | full text | yes |
| 6 | Schweppe et al. 2015 | full text, two copies | marginal means yes; the four cell means are not in the paper |

---

## 1. Nakata, Suzuki & He (2022)

**Reference.** Nakata, T., Suzuki, Y., & He, X. (2022). Costs and benefits of spacing for second language vocabulary learning:
Does relearning override the positive and negative effects of spacing? *Language Learning*. https://doi.org/10.1111/lang.12553
**Read at:** https://cronfa-dev.swansea.ac.uk/Record/cronfa63134/Download/63134__27503__f017ed8d97e248a8b7c697c918ee2338.pdf
(the authors' accepted version, accepted 18 October 2022; this copy carries no volume or page numbers).
**Read level:** full text through the fetch tool, four passes.

**Design.**
- Japanese university students learned 20 rare English words (12 nouns, 8 verbs; 10,000-word level or rarer) as English–Japanese
  pairs. 170 recruited (42–43 per group), 54 excluded (no TOEIC score, a missed session, Japanese not the first language, prior
  exposure to the words; counts per reason not given), 116 analysed.
- 2 × 2 between groups: spacing within the first session (short or long) × spacing within a relearning session one week later
  (short or long). Analysed n: short–short 37, short–long 32, long–short 31, long–long 27.
- Short = the 20 words split into five blocks of four, each block cycled before the next (about three other items between two
  trials of a word). Long = cycling through all 20 (19 other items between). **No time in seconds or minutes is given for either
  lag** (asked three times). Trial timing only: first showing of a pair 8 s, typing the English word from the Japanese cue with no
  time limit, then the pair as feedback for 5 s.
- Stop rule of session 1: a word leaves practice after ONE correct typed answer; at most four retrieval trials per word. Session 2
  is described as identical minus the first showings (so the same rule is implied; the cap is not restated).
- Unannounced tests one week after session 2: productive (Japanese cue, type the English word, exact spelling, no partial credit,
  no hint) and receptive. Covariate: a paired-associate aptitude score. Words known at pretest were dropped per person.

**KEY numbers (twice, same).**

| Group (session 1 – session 2) | n | Productive, % (SD) — Table 1 | Receptive, % (SD) — Table 1 | Trials S1 — Table 3 | Trials S2 | Trials total | Words kept per trial, productive — Table 4 |
|---|---|---|---|---|---|---|---|
| short–short | 37 | 19.6 (17.2) | 44.9 (22.1) | 36.8 | 50.3 | 87.1 | 0.05 |
| short–long | 32 | 21.7 (16.0) | 52.2 (19.8) | 34.5 | 60.4 | 95.0 | 0.05 |
| long–short | 31 | 36.7 (21.9) | 65.2 (17.3) | 54.2 | 44.8 | 99.0 | 0.08 |
| long–long | 27 | 48.2 (18.5) | 70.4 (20.6) | 52.1 | 50.4 | 102.5 | 0.10 |

- Productive test, ANCOVA: first-session spacing F(1,113) = 44.75, ηp² = .28; relearning spacing F(1,113) = 5.66, p = .019,
  ηp² = .05; no interaction (p = .346). Pairwise (Table 2, Holm): short–short vs long–long d = 1.68; short–short vs long–short
  d = 1.06; short–long vs long–short d = 0.80; long–short vs long–long d = 0.62 (p = .049); short–short vs short–long d = 0.27 (n.s.).
- What one relearning session changed (Results, "Effectiveness", text): at the first attempt of session 2, a week after learning,
  2.6 % was recalled after short and 7.9 % after long first-session spacing (both near zero). The advantage of long spacing did
  not shrink through relearning: it grew from d = 0.64 at the start of relearning to d = 1.24 on the final productive test. The
  authors read this as against the "relearning override" idea (Rawson & Dunlosky 2013; Rawson et al. 2018).
- Cost: long spacing took about half as many trials again in session 1 (52–54 against 35–37), then fewer in session 2 when the
  relearning schedule is held equal (44.8 against 50.3; 50.4 against 60.4). Over both sessions long–long used 18 % more trials than
  short–short for 2.5 times the productive score (my arithmetic).
- Predictions (questionnaires): after session 1 learners did not expect a difference between schedules.

**What it does NOT show.**
- Nothing in minutes: neither the lag in time nor the total learning time is reported, so "long spacing costs X minutes" cannot be
  taken from it. Efficiency is per trial only.
- Nothing about spacing between sessions (both gaps were one week for everyone) and nothing beyond one relearning session.
- Nothing about sentences or texts: isolated word pairs, typed single words.
- "Short" is not massed; there is no massed group.

**Weaknesses.**
- A third of the sample was excluded and the groups are unequal (27 to 37); the authors say they fell short of their target of 34.
- The stop rule was one correct answer with a cap of four tries; how many words never reached it is not reported, so the groups
  may have left session 1 with different numbers of words learned.
- Whether the 20 first showings are inside the trial counts is not stated.
- Scores are low overall (productive 20–48 %), so "kept" is mostly "lost" in every group.
- The copy read prints the session-1 predictions inconsistently in two places (23.9 % and 21.4 % swapped).

---

## 2. Pyc & Rawson (2009)

**Reference.** Pyc, M. A., & Rawson, K. A. (2009). Testing the retrieval effort hypothesis: Does greater difficulty correctly
recalling information lead to higher levels of memory? *Journal of Memory and Language, 60*, 437–447.
**Read at:** https://core.ac.uk/download/357306317.pdf
**Read level:** full text through the fetch tool, four passes; **Figures 1–3 could not be read** (no data labels in the text).
A secondary summary (notes.andymatuschak.org/z5zckzyAM1DwEQqt94qMpsd) was checked for the figure values and has none.

**Design.**
- Experiment 1: 129 students, 70 Swahili–English pairs. Between groups: gap between two practice trials of the same pair (short =
  6 other items, about 1 minute; long = 34 other items, about 6 minutes) × delay of the final test (25 minutes or one week). Group
  sizes are not printed. Within person: how often each pair had to be recalled correctly before it left practice (1, 3, 5, 6, 7, 8
  or 10 times).
- Trial: cue shown, up to 8 s to type the answer; a wrong answer was followed by 4 s of restudy, a right answer by nothing.
  Practice was allowed up to 90 minutes.
- Experiment 2: 97 analysed (23–25 per group), final test after a 25-minute filler only. It separates fixed gaps (4 and 29 items)
  from gaps that shrink as pairs drop out (start at 6 and 34), and adds the latency of the first key press as the effort measure.
- The paper does not explain how "about 1" and "about 6" minutes were derived; they imply roughly 10 s per item slot (my arithmetic).

**KEY numbers.**
- Final cued recall, Experiment 1, collapsed over delay and criterion (Results text; twice, same): short gap .30 (SE .02), long gap
  .54 (SE .03). ANOVA (Table 1): gap F(1,124) = 61.74; delay F(1,124) = 254.97; criterion F = 33.92; all interactions with
  criterion significant.
- Final cued recall, Experiment 2, 25-minute test, collapsed (text; twice, same): short .62 (SE .02), long .87 (SE .03).
  Shrinking against fixed gaps: F(1,94) = 2.27, p = .14.
- **Recall per gap AND per delay (the four cells), and per criterion level: Figure 1 only. Not obtained.** The text gives no
  means by delay.
- What more correct recalls added at the short gap (Results text; twice, same): in the short-gap, one-week group recall was at the
  floor and did not differ reliably between one and ten correct recalls; the authors call that surprising. In the other three
  groups each further correct recall added less than the one before (a power curve fits best; R² .82–.95, Table 2). No level is
  named at which the gain stops.
- Latency, Experiment 2 (text): first key press 1.44 s at the short and 1.75 s at the long gap; latencies fell from the first to
  the tenth correct recall by 0.80–0.98 s (short) and 1.18–1.39 s (long).
- **Total practice time: not reported** (twice, same). Nor are the number of trials, the number of failed attempts, or whether
  everyone finished inside the 90 minutes. The paper makes no efficiency claim.

**What it does NOT show.**
- That a six-minute gap is "worth its cost": cost was not measured at all.
- A threshold such as "five recalls are enough": only diminishing returns, read off curves.
- Anything about one week except in Experiment 1, and there only against a floor at the short gap.
- Anything about connected text or exact wording: single word pairs, one typed word.

**Weaknesses.**
- Reaching a criterion at the long gap takes more trials and far more elapsed time, and neither is reported, so gap is confounded
  with time on task and with number of exposures (wrong answers earned restudy).
- Floor at short gap / one week (Experiment 1) and possible ceiling at the long gap (Experiment 2), both named by the authors.
- In Experiment 1 the real gap shrank as pairs dropped out; Experiment 2 was run to check this.
- Group sizes of Experiment 1 not printed; one participant removed in Experiment 2 for learning under half the pairs.

**Open for the lead.** The four cell means of Figure 1 (short/long gap × 25 min/one week, by criterion) need a person to open
the PDF, or the first reader's values should be treated as read-from-figure estimates.

---

## 3. Katz, Ando & Wiseheart (2021)

**Reference.** Katz, J. J., Ando, M., & Wiseheart, M. (2021). Optimizing song retention through the spacing effect. *Cognitive
Research: Principles and Implications, 6*, 79. https://doi.org/10.1186/s41235-021-00345-7
**Read at:** https://pmc.ncbi.nlm.nih.gov/articles/PMC8665960 (three passes; the publisher's page at link.springer.com failed).
**Read level:** full text through the fetch tool (the last 12,000 characters, references and appendices, were not covered).

**Design.**
- 112 started; 12 excluded (age, learning disability, missed or overheard sessions) and 13 dropped for missing the pass mark in
  session 1; 87 analysed, randomly assigned to a gap of 10 minutes, 2 days or 1 week between sessions 1 and 2.
- Learned: an unaccompanied two-verse song made for the study, 94 syllables (92 scored, the first two are the cue) and 74 quarter
  notes (72 scored). Melody first (line by line, up to four tests), then the words; 45-minute limit.
- Criterion of session 1: 95 % of the sung syllables correct (about 87 of 92, my arithmetic). Groups did not differ at the end of
  session 1 (all BF10 ≤ 0.37, Tables 7 and 8).
- Session 2: two tests first (2.1 cued by the first notes; 2.2 by notes and first words), then a FIXED review: three sing-alongs
  with the material, no relearning to criterion and no feedback described; then tests 2.3 and 2.4, whose results are not reported.
- Session 3, three weeks after session 2: tests 3.1 (notes) and 3.2 (notes and words), then relearning to criterion.
- Scoring per syllable (correct, wrong, left out); words spoken in the rhythm without singing also earned credit. Bayesian
  statistics (Bayes factors, no F or d).

**KEY numbers (twice, same; counts out of 92 syllables, mean (SD)).**

| Test | 10 minutes | 2 days | 1 week | Where |
|---|---|---|---|---|
| 2.1 start of session 2, notes as cue | 89.2 (6.7) | 38.3 (39.7) | 30.2 (32.6) | Table 1 |
| 2.2 start of session 2, notes + words | 86.8 (13.1) | 52.8 (34.6) | 45.9 (32.4) | Table 2 |
| 3.1 three weeks later, notes as cue | 35.5 (41.6) | 54.5 (39.6) | 65.6 (34.8) | Table 3 |
| 3.2 three weeks later, notes + words | 40.6 (39.8) | 68.9 (26.4) | 71.8 (28.2) | Table 4 |

- As shares (my arithmetic): test 2.1 97 % / 42 % / 33 %; test 3.1 39 % / 59 % / 71 %; test 3.2 44 % / 75 % / 78 %.
- Group sizes: Design text 30 / 28 / 29 (10 min / 2 days / 1 week); demographics table (Table 5) 30 / 29 / 28. The paper
  contradicts itself for the two spaced groups; both sum to 87.
- Evidence: test 3.1 overall BF10 = 3.4 (10 minutes vs 1 week: odds 5.5; 10 minutes vs 2 days: 0.59, inconclusive); test 3.2
  overall BF10 = 64.3 (10 minutes vs 2 days 9.4; vs 1 week 15.7). 2 days vs 1 week: 0.17–0.27, i.e. evidence for no difference.
- Relearning trials in session 3 (Table 9): 3.37 / 2.72 / 2.46.
- Notes (pitch): the same direction, but the authors call the evidence inconsistent.

**What it does NOT show.**
- A best gap. The authors only place the useful gap somewhere between ten minutes and two days; 2 days and 1 week did not differ.
- That a week's gap is safe by itself: after one week without review the spaced groups had lost about two thirds of the song (test
  2.1), and the benefit appears only after the review.
- Anything about spoken or written prose: the words rode on a melody, and melody and words are confounded (the authors say so).
- Any effect of relearning to criterion in session 2: the review was three fixed exposures.

**Weaknesses.**
- The first-notes-only tests (2.1, 3.1) have SDs of 33–42 syllables on a 92 scale, which looks all-or-none (my reading): a group
  mean of "54 syllables" describes few actual singers. The clearest evidence is on the easier, word-cued test 3.2.
- On the hardest test the 10-minute against 2-day contrast is inconclusive.
- The delay from first learning to the last test differs by group (3 weeks, 3 weeks + 2 days, 4 weeks), as in every such design.
- The tester knew the condition (scoring files were blinded; 10 % double-scored). Lenient scoring (spoken words counted).
- 13 people who missed the 95 % mark were removed, so the result holds for people who can learn the song in 45 minutes.
- Group sizes contradict between text and table.

---

## 4. Storm, Bjork & Storm (2010)

**Reference.** Storm, B. C., Bjork, R. A., & Storm, J. C. (2010). Optimizing retrieval as a learning event: When and why expanding
retrieval practice enhances long-term retention. *Memory & Cognition, 38*(2), 244–253. https://doi.org/10.3758/MC.38.2.244
**Read at:** https://bjorklab.psych.ucla.edu/wp-content/uploads/sites/13/2016/07/Storm_Bjork_Storm_2010.pdf
**Read level:** full text through the fetch tool, three passes.

**Design.**
- One 203-word passage about Antarctica with 15 critical facts; studied once (5 minutes in 1A, 1 minute in 1B, 2 and 3), then
  tested several times with reading in between; final test one week later. No feedback or restudy after any test.
- Experiments 1A, 1B and 2 (schedule between groups, four free-recall tests of 4 minutes each): expanding = tested at once, then
  after 3, 7 and 18 minutes of reading; uniform = after 7, 7, 7 and 7 minutes. 28 minutes of reading in both.
- Experiment 3 (schedule within person, cued recall of 12 facts in two sets of six, 8 s per question, answered aloud): expanding =
  at once, then after 7 and 14 minutes; uniform = after 7, 7 and 7 minutes. 21 minutes of reading in both.
- What filled the gaps: 1A/1B a long unrelated text on American government; 2 passages on ten other world regions built like the
  Antarctica passage (similar, meant to interfere); 3 between groups, either other regions or an unrelated text on the constitution.
- Whether the time spent on the tests counts inside the gaps is not stated.

**KEY numbers (proportion of critical facts, SE in brackets; twice, same).**

| Experiment, filler | Schedule | First test | Last practice test | One week, free recall | One week, cued recall | Where |
|---|---|---|---|---|---|---|
| 1A, unrelated (5 min study) | expanding | .66 (.03) | .67 | .45 (.03) | .64 (.04) | Table 1 |
| | uniform | .63 (.03) | .66 | .49 (.03) | .68 (.04) | |
| 1B, unrelated (1 min study) | expanding | .44 (.04) | .41 | .32 (.04) | .48 (.04) | Table 1 |
| | uniform | .40 (.04) | .43 | .33 (.04) | .48 (.04) | |
| 2, similar | expanding | .51 (.04) | .50 | .43 (.04) | .54 (.05) | Table 2 |
| | uniform | .25 (.04) | .27 | .19 (.03) | .33 (.03) | |
| 3, similar | expanding | .65 (.07) | .55 | — | .48 (.07) | Table 3 |
| | uniform | .34 (.07) | .36 | — | .29 (.07) | |
| 3, unrelated | expanding | .65 (.06) | .63 | — | .48 (.07) | Table 3 |
| | uniform | .55 (.06) | .59 | — | .54 (.06) | |

- Tests after a week: 1A+1B pooled, expanding .39 against uniform .42 free recall, t(86) = 0.68; cued .57 against .60, t(86) = 0.46
  (no difference). Experiment 2: free recall t(28) = 4.69, p < .001; cued t(28) = 3.57, p = .001 (expanding better). Experiment 3:
  interaction F(1,32) = 6.81, p < .05; similar filler t(15) = 3.75, p < .01 (expanding better); unrelated filler t(17) < 1.
- Group sizes: 1A 50, 1B 38 (half per schedule; exact split not printed); Experiment 2 30 (15 per schedule, implied by the degrees
  of freedom); Experiment 3 34 (16 with similar and 18 with unrelated filler, implied by the degrees of freedom).

**What it does NOT show.**
- That expanding gaps are better in general: with unrelated filler there was no difference, and numerically the even schedule led.
- A benefit of expansion as such. With similar filler the expanding schedule simply got its first test before forgetting (.51
  against .25; .65 against .34), and without feedback nothing recalled wrongly or not at all could be repaired later. The authors
  present this as the mechanism; it equally means "test early when similar material follows and there is no feedback".
- What happens with feedback (none was given) or with a first gap between 0 and 7 minutes.
- Verbatim recall: facts were scored, not wording.

**Weaknesses.**
- One short passage, 12–15 facts, one laboratory; 15 to 18 people per cell in Experiments 2 and 3; group sizes partly only implied.
- The schedules differ in the delay of the first test and in the gaps at the same time, so the two cannot be told apart here.
- Recall stays flat across practice tests in every condition (no feedback), so "practice" here is only repeated retrieval.
- Experiment 3's table header and rows do not line up cleanly in the copy read; the mapping above matches the Results text.

---

## 5. Karpicke & Roediger (2010)

**Reference.** Karpicke, J. D., & Roediger, H. L., III (2010). Is expanding retrieval a superior method for learning text
materials? *Memory & Cognition, 38*(1), 116–124. https://doi.org/10.3758/MC.38.1.116
**Read at:** https://www.Gwern.net/doc/psychology/spaced-repetition/2010-karpicke.pdf
**Read level:** full text through the fetch tool, three passes (some symbols were lost in the extracted text; numbers were intact).

**Design.**
- Short encyclopedia-style passages: 162 and 155 words in Experiment 1 (two passages); in Experiment 2 those two plus two of 170
  and 172 words, and five filler passages of about the same length. Each critical passage is cut into 20 idea units.
- Scoring: one point per idea unit recalled, i.e. by content, not by wording (two raters, r = .98 and .97).
- Experiment 1 (N = 80, 20 per condition, between groups), periods of 4 minutes, a computer game in the gaps, no feedback. Three
  free-recall tests: first test at once or after two periods, then equal (2, 2) or expanding (2, 4) gaps.
- Experiment 2 (N = 64; four passages = four learning conditions within person: read once, one test, four tests expanding, four
  tests equal; first-test position × feedback between groups, 16 each), periods of 3 minutes, reading filler passages in the gaps.
- Feedback (Experiment 2 only): rereading the passage for 1 minute after each recall test. Final test one week later.

**KEY numbers.**
- First gap (Method sections; twice, same): two periods before the delayed first test = **8 minutes in Experiment 1** (4-minute
  periods) and **6 minutes in Experiment 2** (3-minute periods). The General Discussion states these the other way round ("6 or 8"
  for Experiments 1 and 2); the Method sections are the ones to follow. The immediate first test came straight after reading.
- Experiment 1, proportion of idea units (Table 1; twice, same):

| Condition (periods before each test) | Test 1 | Test 3 | One week |
|---|---|---|---|
| first test at once, expanding (0-2-4) | .75 | .75 | .66 |
| first test at once, equal (0-2-2) | .77 | .77 | .65 |
| first test delayed, expanding (2-2-4) | .60 | .63 | .53 |
| first test delayed, equal (2-2-2) | .63 | .64 | .57 |

- Experiment 2, one week later (Table 4; twice, same):

| First test | Condition | No feedback | With feedback |
|---|---|---|---|
| at once | read once | .27 | .15 |
| at once | one test | .37 | .34 |
| at once | four tests, expanding (0-1-2-3) | .55 | .80 |
| at once | four tests, equal (0-2-2-2) | .53 | .78 |
| delayed | read once | .17 | .24 |
| delayed | one test | .32 | .46 |
| delayed | four tests, expanding (2-1-2-3) | .45 | .84 |
| delayed | four tests, equal (2-2-2-2) | .52 | .83 |

- Tests: expanding against equal, no reliable difference anywhere (F < 1). Delaying the first test: worse in Experiment 1
  (F(1,76) = 10.07, ηp² = .12), not reliable without feedback in Experiment 2 (p = .11), better with feedback (F(1,30) = 4.63,
  ηp² = .13). Feedback on repeated tests: F(1,60) = 59.65, ηp² = .50. Several tests against one: without feedback ηp² = .56, with
  feedback ηp² = .90.
- During learning with feedback recall climbed from about .5 to about .8 over four tests (Table 3); without feedback it stayed
  flat (Table 2).

**What it does NOT show.**
- Anything about exact wording: idea units only. A design that scores word for word cannot cite these proportions as its own.
- That delaying the first test helps in general: it helped only when each test was followed by rereading, and by a few points
  (.84/.83 against .80/.78); without feedback it hurt or did nothing.
- Anything about gaps of days: all tests fall inside one session of roughly half an hour, and the authors name longer gaps as an
  open question.
- That the schedule never matters: this is a null result with 16–20 people per cell.

**Weaknesses.**
- Feedback adds a minute of study after each test, so the feedback groups had four more minutes with the text; "feedback" and
  "more study time" are not separated.
- The first-test scores of the feedback groups differ oddly before any feedback could act (.43 against .56 for the single
  immediate test); the authors call the pattern puzzling. Between-group noise of this size sits under every comparison.
- In Experiment 2 each condition is tied to one passage per person (counterbalanced), and the filler was other reading, which may
  itself interfere.
- The contradiction about 6 and 8 minutes inside the paper.

---

## 6. Schweppe, Barth, Ketzer-Nöltge & Rummer (2015)

**Reference.** Schweppe, J., Barth, S., Ketzer-Nöltge, A., & Rummer, R. (2015). Does verbatim sentence recall underestimate the
language competence of near-native speakers? *Frontiers in Psychology, 6*, 63. https://doi.org/10.3389/fpsyg.2015.00063
**Read at:** https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4316704/ ,
https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2015.00063/full and
https://epub.ub.uni-muenchen.de/126513/1/fpsyg-06-00063.pdf (one pass each).
**Read level:** full text through the fetch tool, three copies. The paper has no table or figure of the recall results.

**Design.**
- 78 people: 54 native speakers of German (mean age 19; university, grammar-school and vocational students) and 24 non-native
  speakers with at least five years of German (mean 14.2 years; mean age 26.7; mixed first languages). The two groups had the same
  score on a C-Test (natives 90.43, non-natives 91.09 of 99).
- 40 German sentences of 16 to 20 words (mean 17.8), adapted from a reading-span test and lengthened so that natives also err. Each
  person got two blocks of ten (blocks rotated by Latin square, two practice trials per block).
- Presentation: first block heard over headphones (5 to 8 s per sentence), second block read on screen for the same time as the
  recording. **The order heard-then-read was the same for everyone.** Whether the written sentence appeared whole is not said
  outright (nothing suggests word-by-word display).
- Recall: written, straight after each sentence, no time limit, no task in between.
- Scoring: share of words reproduced in the same grammatical form; word order ignored; spelling slips ignored.
- ANCOVA with group (between) and modality (within); covariates C-Test and age.

**KEY numbers (Results, sentence recall, text only; same in all three copies).**
- Heard 77.29 % (SE 1.39) against read 72.12 % (SE 1.52): F(1,72) = 5.65, p = .02, ηp² = .07. A gap of about 5 points.
- Native 79.52 % (SE 1.52) against non-native 69.9 % (SE 2.48): F(1,72) = 9.61, p = .003, ηp² = .12. A gap of about 10 points at
  equal C-Test scores.
- Group × modality: F < 1. **The four cell means (native heard, native read, non-native heard, non-native read) are not printed
  anywhere in the paper.**
- C-Test as covariate: F(1,72) = 34.41, ηp² = .32. An oral-recall follow-up (9 + 9 people) gave "similar results", no numbers.

**What it does NOT show.**
- That hearing beats reading for verbatim recall: modality is completely confounded with block order (heard always first), so the
  5 points may be fatigue or interference building up over twenty long sentences. The authors offer only a check that the four
  sentence sets were equally hard.
- Anything about memory over time: recall was immediate, one sentence at a time.
- Anything about learners below near-native level (the authors say the result may not extend to them) or about any language pair
  but German as the second language.
- A training effect of any kind; it is a one-off measurement.

**Weaknesses.**
- Fixed block order (above). Reading time was tied to the recording's length (5–8 s for about 18 words), which may be short for
  second-language readers, yet there was no interaction.
- Groups differ in age and schooling (natives younger and more mixed); 24 against 54.
- "Verbatim" here ignores word order and spelling, so it is looser than strict word-for-word scoring.
- The oral follow-up is tiny and unreported in numbers.

---

## Points where the paper itself is inconsistent or silent (to settle against the first reader's notes)

1. Karpicke & Roediger: first gap 8 minutes (Experiment 1) and 6 minutes (Experiment 2) by the Method sections; the General
   Discussion swaps them.
2. Katz et al.: n of the 2-day and 1-week groups is 28/29 in the text and 29/28 in Table 5.
3. Nakata et al.: no minutes anywhere; the predicted-retention percentages after session 1 are printed in both orders.
4. Pyc & Rawson: the per-delay and per-criterion recall values exist only as points in Figures 1 and 3; no practice time, no trial
   counts.
5. Schweppe et al.: no cell means; fixed order of modality blocks.
6. Storm et al.: cell sizes for Experiments 2 and 3 are implied by degrees of freedom, not printed.

## Access

- Pyc & Rawson (2009), Figure 1 and Figure 3: not readable through the fetch tool. Needed from a person with the PDF: final recall
  for short and long gap at 25 minutes and at one week, at criterion 1, 3, 5, 6, 7, 8 and 10.
- Katz et al. (2021): the last 12,000 characters of the PMC page (references, appendices with the song and the session plan) were
  not covered.
- Nakata et al. (2022): the accepted manuscript was read, not the typeset article; volume and pages are not on that copy.
