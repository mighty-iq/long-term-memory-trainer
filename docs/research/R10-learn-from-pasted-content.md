# R10 — Learning any pasted material (v2 research)

Research agent R10, started 2026-12-16 10:26 UTC. Notes in my own words; short quoted phrases are marked with quotation marks.
Read-level tags on every source: `[full text]`, `[abstract only]`, `[secondary: via <source>]`, `[hands-on]` (installed, run or measured in the container), `[vendor]` (a product's own page; marketing-shaded). Statements from general background knowledge not checked in this session are tagged `[bg]` and must not become design claims until checked.

Related notes already in this folder (not repeated here): R2 (retrieval practice, spacing, successive relearning, interleaving for L2 words: Rowland 2014 g = 0.50 etc.), R3 (schedulers, measurement arithmetic), R5 (Anki/FSRS, Duolingo, Memory League), O1 (organic memory; varied-context retrieval, Smith & Handy 2014), O2 (incidental language learning). R11 covers LLM providers, costs, key security and prompt injection; this note covers item quality and validation from the learning side.

Status: complete (finished 2026-12-16 UTC). Web budget used: 24 of 25 searches, 35 of 35 fetches (three fetches failed or were cut and were retried). Hands-on library checks ran in a scratch folder outside the repository. Appendix A (A1–A32) holds the per-source extracts that the answers cite.

## 1. Answers

### Bottom line for the lead

1. **The engine stays; the item changes.** Spaced retrieval with feedback is the best-supported method for arbitrary text: practice testing d = 0.74 and distributed practice d = 0.85 across 242 studies (A1); testing g = 0.50 vs restudy (R2). What changes for pasted material is *what* is retrieved: an idea (a "knowledge unit", KU) asked in many forms, not one card asked the same way every time.
2. **Transfer has known levers** (A2, about 78% of the text read, including all results): keep the *answer* constant while the question changes (+0.35 d), retrieve broadly with elaborative feedback (+0.22), keep practice success high (about +0.46 across the observed 19–98% range). With all three, predicted transfer d ≈ 0.90; with none, about zero after bias correction. Varied application questions beat one repeated question in four experiments (A3, abstract only); higher-order quizzes were needed for higher-order outcomes, and fact quizzes did not provide them (A4, abstract only).
3. **Organic memory for ideas = Scene shift for ideas.** Each KU gets a family of "faces" (wordings, formats, examples, applications, comparisons) with one constant answer, rotated so no face repeats early. A KU is "organic" when it is retrieved hint-free across ≥ 3 faces, including one never-seen application, after ≥ 7 days. This maps O1's varied-context retrieval onto content and rests on A2, A3 and A28 (benefits "do not depend on an exact match" of wording).
4. **Procedures and technical material need a different front end** (A5–A9): worked examples with labelled subgoals first, then problems that vary, interleaved across problem types. Retrieving a solved problem improves memory for that problem, not transfer (A5, A6). In Pan & Rickard's data, worked-example problems transferred through testing at d ≈ 0.05 (A2).
5. **LLM-generated items are useful only behind a verification pipeline.** Item quality ranged from a pooled accuracy of 0.73 with older models (A14) to about two-thirds of Gemini Flash items failing instructors' standards (A20). Grounded, guideline-driven GPT-4o items matched expert ratings in one medical domain (A15). Pipeline: generate from the source only; require a verbatim supporting quote and check it in the browser; apply deterministic flaw rules (rules agreed with experts 91% vs GPT-4 79%, A32); have an independent call re-answer each item; over-generate and filter; give a one-tap "this item is wrong". Feedback always shows the source quote, because MC lures are learned when no feedback follows (A19).
6. **The AI never answers for the player during practice.** Unguarded GPT-4 access raised practice grades but lowered later unaided exam grades by 17% (A22). The LLM writes and checks items and explains after an attempt.
7. **One person's gain can show within 2–4 weeks**: hold out 1 in 4 KUs of each source (read once, never reviewed), then test trained and held-out KUs with never-seen faces at 7 and 28 days. 40–80 KUs give a 90% interval that excludes zero for gaps of 0.25–0.40 (my arithmetic, Q4; a lab gap of that size: 67% vs 27% at one week, A12).
8. **Existing tools leave a clear gap** (A24–A26, A30): in the descriptions I read, they all turn sources into fixed cards or quizzes. None varies the question across reviews, makes application items the core, verifies items beyond "check it yourself", interleaves across the user's sources by confusability, or measures retention and transfer with held-out items. Learn Your Way (A23) is the nearest research system and stops at a 3–5-day test.
9. **Inputs are cheap**: paste, .txt/.md, DOCX (mammoth, 101 KB gzip, BSD-2) and PDF (pdf.js, about 514 KB gzip with its worker, Apache-2.0) work offline from one HTML file; in the single file pdf.js runs only with its main-thread fallback. OCR is too heavy (A31, hands-on).

### Q1. Learning methods for arbitrary text material

**What studies found**

| Method | Evidence (effect, source) | Boundary or note |
|---|---|---|
| Spaced practice | d = 0.85, k = 150 (A1); expanding vs equal spacing g = 0.03 (A28, secondary) | the scheduler's job (FSRS, R3) |
| Retrieval practice | d = 0.74, k = 374 (A1); g = 0.50 vs restudy, larger with feedback and with practice success > 75% (Rowland 2014, R2) | most studies test within a day and on surface knowledge (A1) |
| Free recall of a passage | 67% vs 49% repeated study vs 45% concept mapping at one week (A12); free recall the best initial format in one study (A28) | the passage itself is the feedback |
| Short answer vs MC | classrooms often show no short-answer advantage (A27); lab: MC better without feedback, short answer better with it (A28) | MC must show the correct answer (A19) |
| Cloze / fill-in-the-blank | paragraph recall beat fill-in on transfer (A28); 15% of small-model cloze items leaked the answer (A17) | for terms and exact wording, not the default |
| True/false | 24% unusable from small models; 78% keyed "true" (A17) | drop |
| Higher-order quizzes | needed for higher-order outcomes; fact quizzes did not help them (A4) | mix from the start |
| Varied application questions | better transfer than one question repeated, 4 experiments (A3) | effect sizes not seen |
| Elaborative interrogation | d = 0.56, k = 254 (A1) | said to need prior knowledge `[bg: Dunlosky et al. 2013, not opened]` |
| Self-explanation | d = 0.54 (A1); 0.55, 0.41 time-equated (Bisra 2018, via A11) | prompts added to maths worked examples moderated the effect negatively (A7) |
| Concept mapping | 0.72 vs weak controls (A11), but below retrieval at equal time (A12) | only as retrieval (map from memory) `[bg]` |
| Learner-generated questions | ≈ testing, > restudy at one week (A21); unguided ones ≈ rereading; stems and training needed (A11) | no hallucination risk |
| Prequestions | help the prequestioned content even when mostly wrong; ≥ one week for text; little for complex inferences (A29) | before the passage, with feedback |
| Case comparison (analogies) | d = 0.50; principle given after the comparison 1.18; similarities 0.68 > similarities + differences 0.28 (A13) | falls to 0.22 by the next day: an encoding move, not a review |
| Interleaving | d = 0.47 (A1); physics homework d = 0.40 and 0.91 (A9); interleaved MC quizzes d = 0.35 vs blocked at one month (A10); blocking better for plain word lists (R2) | interleave *confusable* kinds; practice accuracy drops (A9, A10) |
| Worked examples | g = 0.48 in maths (A7); subgoal-labelled examples in a programming course: quizzes d = 0.44, exam totals d = 0.26, exam average d = 0.20 ns, fewer failing (A8) | testing after worked examples ≈ restudy for problem solving (A6) |
| Transfer-appropriate processing | same answer on practice and final test +0.35; format change transferred well, d = 0.58 (A2); wording need not match (A28) | practise the *kind* of retrieval the use needs (apply, explain) (A4) |
| Summarisation, underlining, re-reading | d = 0.44–0.47, lowest ranked (A1) | not core activities |

**What differs for technical and procedural material** (A2, A5–A9)
- Retrieving a solved problem improves memory for that problem, not the ability to solve a new-looking one (A5). Testing after worked-example study ≈ restudy (A6). Pan & Rickard: problem-solving skills d = 0.29 (ns), worked-example problems d ≈ 0.05 (A2). Explanation offered: high element interactivity; problems need construction, not literal retrieval (A6).
- What works: worked examples (A7), with subgoal labels for code (A8), then practice problems interleaved across problem types so that choosing the method is practised (A9). Testing helps "once a relatively comprehensive schema has been acquired" (A6). Comparing two cases, with the principle revealed afterwards, targets recognising when a method applies (A13).
- Facts inside technical material (definitions, API names, formulas, constants) behave like ordinary facts: spaced retrieval. In A9, formula recall gained more than exact correctness (stage 2: d = 0.96 vs 0.40).

**Design recommendations (mine)**
- Default loop for an expository passage: 2–3 MC prequestions → read the passage → immediate retrieval (free recall, or 3–5 items) with feedback that shows the source → spaced reviews with rotating faces. Keep practice success in Machi's 0.75–0.90 band (A2: transfer depends on initial accuracy).
- For a procedure or code: a labelled worked example → a completion problem (fill in the missing step) `[fading: bg, Renkl and Atkinson, not opened]` → a full problem with new values → problems interleaved with other procedures → "which method fits this case?" items.
- Item mix per KU from the first session: recall, recognition, application. Add explanation and comparison faces once the KU is secured.

### Q2. Turning pasted text into learning items

**What studies found**
- Classic automatic question generation (templates, syntactic transforms) yields cloze and factoid questions `[bg: Kurdi et al. 2020 review, not opened]`. LLM-based generation now dominates the recent literature (A14–A20).
- Accuracy and quality: older models had a pooled accuracy of 0.73 (95% CI 0.57–0.87), GRADE very low; the page did not define the measure clearly (A14). GPT-4o with source excerpts, writing guidelines and examples: blind expert medians 9 of 10, like committee-written items (A15). Retrieval grounding beat ungrounded generation (A16). Gemini 2.0/2.5 Flash from course notebooks: about two-thirds failed instructors' standards; from batches of 15 or more, instructors kept about 5 per lecture segment (A20). Small local models: 8% unusable MC, 24% unusable true/false, 15% of cloze items gave the answer away (A17).
- Checking: deterministic rules agreed with experts on item-writing flaws 91% of the time vs 79% for GPT-4, which over-flagged (4.2 flaws per item vs 1.6) (A32). A deterministic QC layer is easy to build but does not guarantee meaning (A18). **I found no study that measured how well a second model's re-answer catches wrong keys in generated educational items**; the round-trip idea comes from QA-dataset generation `[bg: Alberti et al. 2019, not opened]`.
- Learner vs machine: generating questions ≈ answering them for one-week retention (A21); unguided self-made questions are no better than rereading; stems and training are needed (A11). No head-to-head of learner-written vs LLM-written questions for learning was found.
- Cost of bad items: MC lures are learned as facts when no feedback follows; feedback reduces this (A19). A wrong key is probably worse, because the feedback then confirms the error (my inference from the same mechanism; no study found). Unguarded AI help harmed unaided performance (A22).

**Validation pipeline (my design, from the findings)**
1. **Generate from the source only.** The prompt carries one chunk of the player's text (about 800–1,500 words, ours), item-writing rules and two examples; every item must be answerable from that chunk (A14 recommendation, A15 pattern, A16).
2. **Check the quote in the browser.** Each item carries the verbatim sentence(s) that support its key; after NFKC and whitespace normalisation the quote must occur in the chunk. Deterministic; catches invented content.
3. **Apply rule checks** (A32, A18, A17): exactly one key; no "all/none of the above"; no true/false; no option-length cue; no absolute terms; the stem must not contain the key; near-duplicate items and options rejected.
4. **Re-answer independently.** A second call (fresh context, ideally another model) answers each item from the chunk without the key and says whether another option is defensible. Disagreement → reject, or keep as "disputed" outside the scheduler.
5. **Over-generate and filter**: ask for about 2–3 times the items needed (A20 kept about one in three).
6. **Make the player the last filter.** Feedback shows the source quote; "this item is wrong or unclear" is one tap, removes the item and earns the same points as a correct answer (judging an item against the text is itself elaboration; my reasoning).
7. **"Ask it"**: the player writes questions from stems; the LLM, if present, checks that the text answers them and drafts the model answer; these questions join the pool (A21, A11).
8. **Without a key**: Machi can still split text (Intl.Segmenter, A31), offer free recall scored by content-word overlap with the passage, order-the-steps items, player-made cloze with suggested terms, and player-written Q&A. Varied faces and application items need the LLM.

### Q3. Organic long-term memory for pasted material

**How O1 maps onto ideas.** O1's organic state: hint-free, fast and stable, correct in ≥ 3 contexts after a gap of ≥ 7 days. For words, a context is a scene, voice or sentence frame (O1 A17). For an idea, the context is the surface of the question: wording, format, example, application, source. Evidence that varying it builds transferable memory: a constant answer under a changing question is the strongest transfer pattern in Pan & Rickard (A2); varied application examples beat repetition (A3); changes of wording do not erase testing benefits (A28); interleaving confusable concepts helped after more than a week (A9) and after a month (A10).

**Design (mine)**
- **Knowledge unit (KU)**: one idea from the text (a claim, definition, cause and effect, step or example) with a canonical answer, a source quote, a source ID and tags for confusable KUs.
- **Faces per KU**, generated at paste time, 3–5 wordings each (ours): recall; reverse (description → term); recognition with lures from the player's *other*, confusable KUs; application (a new case → which idea explains it?); explanation (why or how); prediction (what happens if…); comparison (two cases → their shared principle, revealed after the attempt, A13); passage cue (what comes next?); free recall of a section.
- **Rotation**: no wording repeats in a KU's first 5 retrievals; ≥ 3 different faces among them; about 10% of later reviews use a face held back for the purpose (never seen), which feeds the context-transfer index of Machi's measurement (PLAN §8).
- **Organic KU**: last success after ≥ 7 days; correct on ≥ 3 faces including one application or never-seen face; last 3 successes hint-free; the latency criterion applies only to recognition and short-recall faces (typed explanations are not speed tasks).
- **Interleaving across sources**: the first encounter is blocked by passage; reviews mix the player's sources, with confusable pairs scheduled close together (A9, A10). R2's finding that blocking wins for plain word lists argues against mixing unrelated items for its own sake.
- **Re-encounters elsewhere**: Sparks about sources ("which article said this?"); Drift (calm review of mature KUs); a "came to mind" log for ideas, like the pop log; once a KU is secure, a "Bridge" prompt ("where would you use this?"), tagged as a new bet because evidence is thin (explicit bridging is in the owner's list).
- **Cross-branch bet**: with an LLM, the language branch can write graded sentences or stories *about* the player's own material, so ideas recur in another language. Untested; risk of overload; use secured KUs only.

### Q4. Measurement for user material

**Findings that shape it**: lab gaps between retrieval and study-once at one week are large (67% vs 27%, A12); transfer to application questions is smaller (d = 0.32, A2); most studies test within a day (A1), so delayed tests are the point; prequestion effects grew with delay in one study (A29).

**Design (mine)**
- **Within-person hold-out**: at paste time, 1 in 4 KUs of each source are randomly held out (read once in the passage, never scheduled). Trained and held-out KUs are tested with never-seen faces at 7 and 28 days; these probe items are generated and verified at paste time and locked until then.
- **Distances**: near = the same KU in a new wording after ≥ 7 days; mid = the same KU with a new application example or in another format; far = (a) questions that combine two KUs or carry one into another domain, and (b) a **Text probe** that does not depend on the player's material: our own short passages on invented but plausible topics with verified fact and inference questions, alternate forms, a fixed study protocol and one-week recall ("learning to learn from text"; comparable across players for pooled exports; written by us, no copied test items).
- **Arithmetic (mine)**: trained 0.70 vs held-out 0.45 (gap 0.25) with 60 trained and 20 held-out KUs gives SE ≈ 0.126 and a 90% interval of ±0.21, which excludes zero. With a lab-sized gap of 0.40, about 40 KUs suffice. At 20–25 new KUs a week, that is 2–4 weeks.
- **Personal experiment (new bet)**: half the KUs are reviewed with one fixed wording and half with rotating faces; the outcome is novel application questions at 2–3 weeks (A3's design on the player's own material). The effect is smaller, so it needs about 150 or more KUs (about 6–8 weeks).
- **Continuous meters**: growth of KU stability (FSRS), organic KUs, the context-transfer index (familiar vs never-seen faces), the held-out gap.
- **Export**: counts and accuracies per condition and distance; never source text, item text or titles (privacy and copyright).

### Q5. Existing apps and tools

| Tool | What it does with pasted content | Spaced review | Missing or weak |
|---|---|---|---|
| Anki (+ AI add-ons) | a scheduler for the user's cards; generators are separate (A26) | yes (FSRS, R5) | fixed cards; no generation, verification or transfer items in the core |
| RemNote | AI cards from notes and its PDF reader; preview and edit; "Need to Learn" queue (A26) | yes | fixed wording; fact level |
| SuperMemo incremental reading | extracts → cloze; passages scheduled as topics (A25) | yes | manual and steep (months to learn, by its own help) |
| Quizlet | AI study sets from notes, PDFs, photos, Drive (A26) | not described | sets "may not match your course"; no transfer items |
| NotebookLM | grounded flashcards and quizzes; difficulty control; CSV export (A24, A26) | missed-card review only | no scheduler; correctness not established |
| Brainscape | AI cards from text, files, photos; confidence-based repetition (A26) | yes | daily caps; fixed cards |
| Knowt, Quizgecko | AI cards and tests from files and links; spaced review; Anki export (A26) | yes | quality unverified; warnings about scans and tables |
| Readwise | resurfaces highlights; user-written cloze or Q&A cards (A30) | yes | re-reading without retrieval; no generation |
| Learn Your Way (research) | re-levelled, personalised text with embedded questions, quizzes, audio, mind maps; RCT 78% vs 67% at 3–5 days (A23) | no | no spacing; no long-term measure |
| Mochi; chat "study modes" | not opened (section 4) | | |

**Gaps Machi can fill** (my synthesis): rotating faces instead of fixed cards; application and comparison items as the core; a verification pipeline built on source quotes; interleaving across the player's sources by confusability; support for procedures (worked example → problem); held-out measurement of retention and transfer; an AI that never answers for the player.

### Q6. Inputs in a static browser app

The findings are in A31 (hands-on). Recommendations (mine):
- **A paste box first** (plain and rich paste; rich HTML goes through DOMPurify and Readability), plus .txt and .md files.
- **DOCX** with mammoth (405 KB raw, 101 KB gzip; BSD-2 with permissive dependencies). It keeps headings, lists and tables, which help to split the text into sections.
- **PDF** with pdf.js (Apache-2.0; 136 KB + 378 KB gzip). On the web, use a normal worker file; in the single offline file, use the main-thread fallback (a module worker from a blob URL timed out in Chromium). Load it lazily on the web; in the single file it adds about 0.5 MB gzip, plus about 0.1 MB if the Japanese cMaps are included. Normalise extracted text with NFKC (fixes the Kangxi-radical artefact) and tell the player that code indentation and scanned PDFs do not survive.
- **Web articles**: no fetching by URL (CORS). The player pastes, saves the page and opens the file, or uses the phone's share sheet.
- **No OCR** in v2: tesseract.js needs multi-megabyte core and language files.
- **Splitting**: Intl.Segmenter for sentences (fine for Japanese and Russian; merge English abbreviations); headings and paragraphs for sections; chunks of about 800–1,500 words for generation (ours).
- **Limits (ours)**: a cap per source (for example 20,000 words), with the player choosing sections. Source text stays on the device and is never exported or shared.
- **Phones**: not tested on devices here. Before release, check memory use and time on a mid-range phone with a 50-page PDF.

## 2. What is recent or under-tested and worth a bet

| Finding (year) | Why it matters here | Status | Bet for Machi |
|---|---|---|---|
| Answer-constant, question-varied retrieval transfers (Pan & Rickard 2018, A2); varied application questions (Butler et al. 2017, A3) | the core of rotating faces | lab and classroom studies with hand-written items; I found no test with LLM-generated variants on material the learner chose | rotating faces as the default, plus the fixed-vs-rotating personal experiment (Q4) |
| LLM item quality 2024–2026 (A14–A20, A32) | generation is feasible but error-prone | no study measured how well verification checks catch errors in educational items | quote check + re-answer + player flags; log flag rates per model on the device (pooled export: rates only) |
| Learn Your Way (2025, A23) | multiple representations plus embedded retrieval beat a PDF reader at 3–5 days | one small RCT, one topic | add spacing, varied faces and held-out delayed tests |
| AI as a crutch (Bastani et al. 2025, A22) | unguarded help lowered unaided performance | high-school maths | the LLM never answers before the player's attempt |
| Prequestions, effect growing with delay (A29) | a cheap lever at first encounter | text studies used hand-written prequestions | LLM prequestions before each passage |
| Interleaved retrieval in real classrooms (2021–2022, A9, A10) | gains at more than a week and at a month | teachers chose the confusable sets | detect confusable KUs across a player's own sources automatically (new) |
| Generating questions ≈ answering them (A21) | items without hallucination risk | one-week delay, lecture material | "Ask it" with an LLM answerability check (hybrid, untested) |
| Case comparison with the principle revealed afterwards, d = 1.18 (A13) | a strong, cheap encoding move for concepts | the effect fades by the next day | "Compare" faces for secured KUs, always followed by spaced retrieval |
| Ideas recurring in the language branch (cross-branch) | organic re-encounter in a new context | untested | optional, secured KUs only, measured against matched KUs |

## 3. Flags for the lead

Core decisions resting on sources I could not open in full, or on reasoning without direct evidence:
1. **Butler et al. 2017 (A3), abstract only.** Rotating faces lean on it, together with Pan & Rickard (results read in full). Needed: effect sizes, number and kind of practice questions, feedback, delay.
2. **Agarwal 2019 (A4), abstract only.** The "higher-order items from the start" decision leans on it. Needed: effect sizes for fact vs higher-order vs mixed quizzes on each kind of final test, and whether mixed equals higher-order. A PDF is linked from the Berklee repository page (section 4).
3. **No evidence on how well verification catches errors.** The pipeline in Q2 is my design. Recommended build-phase check (needs an API key, R11): generate items from 5 openly licensed texts (for example OpenStax), hand-check a sample, and compute what each check catches.
4. **An et al. 2025 (A20) is a preprint from one course.** The over-generation factor (keep about one in three) rests on it. Riehm et al. 2026 (A14) pooled older models, and its "accuracy 0.73" was not clearly defined on the page I read.
5. **Barbieri et al. 2023 (A7), abstract only.** Fading, prior knowledge and delay moderators were not visible. Fading and expertise reversal in the procedure front end are `[bg]`.
6. **A5's authors and title were not shown** on the page I read; verify the citation before the guide quotes it.
7. **Measurement arithmetic (Q4) is mine.** It assumes gaps of 0.25–0.40 between trained and held-out KUs on never-seen faces; the real gap on application faces may be smaller (A2: 0.32 d for application questions).

## 4. Not opened

| Source | Link (from my searches) | What I needed |
|---|---|---|
| Butler, Black-Maier, Raley & Marsh 2017, JEP: Applied 23(4) | https://scholars.duke.edu/publication/1292911 (abstract page) | effect sizes, procedure, number of varied questions, delay |
| Agarwal 2019, J Educ Psych 111(2) | PDF linked from https://remix.berklee.edu/faculty-works/11 | fact vs higher-order vs mixed quiz effects |
| Roediger & Marsh 2005, JEP:LMC 31(5) | https://profiles.wustl.edu/en/publications/the-positive-and-negative-consequences-of-multiple-choice-testing/ | size of the lure-learning effect |
| Karpicke & Aue 2015; Rawson 2015 (Educ Psych Rev 27, replies on complex materials) | https://link.springer.com/article/10.1007/s10648-015-9310-x | counter-evidence to A6 |
| Fiorella & Mayer 2016, "Eight ways to promote generative learning" | https://link.springer.com/doi/10.1007/s10648-015-9348-9 | median effect sizes per strategy (got some via Brod) |
| Fiorella 2023, "Making sense of generative learning" | https://link.springer.com/10.1007/s10648-023-09769-7 | update on generative strategies |
| Bisra et al. 2018; Schroeder et al. 2018 (self-explanation, concept maps) | none from my searches | moderators (secondary via Brod only) |
| Learn Your Way technical report | linked from https://research.google/blog/learn-your-way-reimagining-textbooks-with-generative-ai/ | statistics, item accuracy |
| McDermott et al. 2014 (MC and short-answer quizzes in schools) | https://www.scribd.com/document/445510582/McDermott-etal-InPress-JEPA | effects by quiz format and on reworded exam items |
| McDaniel et al. 2013, "Quizzing in middle school science: successful transfer performance on classroom exams" | https://profiles.wustl.edu/en/publications/quizzing-in-middle-school-science-successful-transfer-performance/ | transfer to reworded and application exam items |
| Pan & Rickard 2017, JEP: Applied (term–definition facts and transfer) | https://sc-pan.github.io/pdf/PR_JEPA_2017.pdf | transfer of definition practice to rearranged questions |
| Smith & Karpicke 2014, Memory (short answer, MC, hybrid tests) | https://learninglab.psych.purdue.edu/downloads/2014/2014_Smith_Karpicke_Memory.pdf | format effects (secondary via A28 only) |
| Pretesting with conversational AI (arXiv 2412.13487) | https://arxiv.org/pdf/2412.13487 | LLM prequestions and retention |
| Question-generation reviews and benchmarks (PeerJ CS 2025 review; EQGBench 2025; ErrEval 2026) | https://peerj.com/articles/cs-3203 ; https://arxiv.org/html/2508.10005v1 ; https://arxiv.org/html/2601.10406v1 | error taxonomies, automatic checks |
| Medical-education MCQ studies naming newer models (Mitra et al.; AI vs human MCQs cohort study) | https://pubmed.ncbi.nlm.nih.gov/39923067/ | error rates of 2024–2025 models |
| Kurdi et al. 2020 (AQG review); Alberti et al. 2019 (round-trip consistency); Dunlosky et al. 2013; Renkl & Atkinson (fading); Kalyuga (expertise reversal) | not searched (budget) | background claims tagged `[bg]` |
| Mochi; Anki AI add-ons; ChatGPT Study Mode, Gemini Guided Learning, Claude learning mode | not searched (budget) | what they do with pasted content |

## 5. References

Read level in brackets; details in Appendix A.
- An, Y., Liu, J., Acharya, N., & Hashmi, R. (2025). Enhancing student learning with LLM-generated retrieval practice questions: An empirical study in data science courses. arXiv:2507.05629v2. [full text, via fetch summary] (A20)
- Agarwal, P. K. (2019). Retrieval practice & Bloom's taxonomy: Do students need fact knowledge before higher order learning? J. Educ. Psychol., 111(2), 189–209. doi:10.1037/edu0000282 [abstract only] (A4)
- Alfieri, L., Nokes-Malach, T. J., & Schunn, C. D. (2013). Learning through case comparisons: A meta-analytic review. Educational Psychologist, 48(2), 87–113. [full text, ~100k of 140k characters] (A13)
- Barbieri, C. A., Clerjuste, S. N., & Chawla, K. (2023). A meta-analysis of the worked examples effect on mathematics performance. Educ. Psychol. Rev., 35. doi:10.1007/s10648-023-09745-1 [abstract only] (A7)
- Bastani, H., Bastani, O., Sungu, A., Ge, H., Kabakcı, Ö., & Mariman, R. (2025). Generative AI without guardrails can harm learning: Evidence from high school mathematics. PNAS, 122(26), e2422633122. doi:10.1073/pnas.2422633122 [abstract only] (A22)
- Brod, G. (2021). Generative learning: Which strategies for what age? Educ. Psychol. Rev., 33, 1295–1318. doi:10.1007/s10648-020-09571-9 [full text, ~100k of 105k characters] (A11)
- Butler, A. C., Black-Maier, A. C., Raley, N. D., & Marsh, E. J. (2017). Retrieving and applying knowledge to different examples promotes transfer of learning. J. Exp. Psychol.: Applied, 23(4), 433–446. doi:10.1037/xap0000142 [abstract only] (A3)
- Butler, A. C., & Roediger, H. L. (2008). Feedback enhances the positive effects and reduces the negative effects of multiple-choice testing. Mem. Cogn., 36(3), 604–616. doi:10.3758/mc.36.3.604 [abstract only] (A19)
- Donoghue, G. M., & Hattie, J. A. C. (2021). A meta-analysis of ten learning techniques. Frontiers in Education, 6, 581216. doi:10.3389/feduc.2021.581216 [full text, via fetch summary] (A1)
- Ebersbach, M., Feierabend, M., & Barzagar Nazari, K. B. (2020). Comparing the effects of generating questions, testing, and restudying on students' long-term recall in university learning. Appl. Cogn. Psychol., 34(3), 724–736. doi:10.1002/acp.3639 [abstract only] (A21)
- Gholami, S., Mummert, D. B., Wilson, B., et al. (2025). [LLM-generated ophthalmology MCQs vs committee-written items]. JAMA Ophthalmology, 143(11), 955–961. [abstract and key points] (A15)
- Google Research (2025). Learn Your Way: Reimagining textbooks with generative AI (blog). [full text of the post] (A23)
- Google Workspace Updates (2025, Sept 11). Flashcards, quizzes and reports in NotebookLM for Google Education. [vendor] (A24)
- Karpicke, J. D. (2025). Retrieval-based learning. In Learning and Memory: A Comprehensive Reference (3rd ed., ch. 4.21, pp. 411–435). Elsevier. [full text, ~100k of 179k characters] (A28)
- Karpicke, J. D., & Blunt, J. R. (2011). Retrieval practice produces more learning than elaborative studying with concept mapping. Science, 331, 772–775. [secondary: via the What Works Clearinghouse quick review] (A12)
- Lipow, G., & Rowe, N. C. (2025). Not ready for prime time: Generating and grading test questions for adult learners with large language models. Proc. CSCI 2025. [full text] (A17)
- Margulieux, L. E., Morrison, B. B., & Decker, A. (2020). Reducing withdrawal and failure rates in introductory programming with subgoal labeled worked examples. Int. J. STEM Educ., 7, 19. doi:10.1186/s40594-020-00222-7 [full text] (A8)
- McDaniel, M. A., & Little, J. L. (2019). Multiple-choice and short-answer quizzing on equal footing in the classroom. In J. Dunlosky & K. A. Rawson (Eds.), The Cambridge Handbook of Cognition and Education (pp. 480–499). [abstract only] (A27)
- Moore, S., Nguyen, H. A., Chen, T., & Stamper, J. (2023). Assessing the quality of multiple-choice questions using GPT-4 and rule-based methods. EC-TEL 2023; arXiv:2307.08161. [full text] (A32)
- Pan, S. C., & Carpenter, S. K. (2023). Prequestioning and pretesting effects: A review of empirical research, theoretical perspectives, and implications for educational practice. Educ. Psychol. Rev., 35. doi:10.1007/s10648-023-09814-5 [full text, ~100k of 122k characters] (A29)
- Pan, S. C., & Rickard, T. C. (2018). Transfer of test-enhanced learning: Meta-analytic review and synthesis. Psychol. Bull., 144(7), 710–756. doi:10.1037/bul0000151 [full text, ~200k of 258k characters] (A2)
- Psychonomic Bulletin & Review (2023). [Problem-solving practice vs worked-example study for analogical transfer; four experiments]. doi:10.3758/s13423-023-02268-4 [full text body; authors and title not shown] (A5)
- Quizgecko (2026, Oct 9). Best AI flashcard generators in 2026: choose by source, review and export (blog). [vendor] (A26)
- Readwise (n.d.). How to increase retention with Mastery (docs). [vendor] (A30)
- Riehm, L., Nanji, K., Lakhani, M., Pankiv, E., Hasanee, D., & Pfeifer, W. (2026). The use of large language models in generating multiple choice questions for health professions education: A systematic review and network meta-analysis. PLOS ONE, 21(1), e0340277. [full text, via fetch summary] (A14)
- Samani, J., & Pan, S. C. (2021). Interleaved practice enhances memory and problem-solving ability in undergraduate physics. npj Sci. Learn., 6, 32. doi:10.1038/s41539-021-00110-x [full text, ~100k of 110k characters] (A9)
- Sana, F., & Yan, V. X. (2022). Interleaving retrieval practice promotes science learning. Psychol. Sci., 33(5), 782–788. doi:10.1177/09567976211057507 [full text] (A10)
- Shintani, S. A. (2026). Self-hosted lecture-to-quiz: Local LLM MCQ generation with deterministic quality control. arXiv:2603.08729. [full text] (A18)
- SuperMemo (n.d.). Incremental reading (help archive, 1990–2015). [vendor] (A25)
- Tyndall, E., Gayheart, C., Some, A., Genz, J., Wagner, T., & Langhals, B. (2025). Impact of retrieval augmented generation and large language model complexity on undergraduate exams created and taken by AI agents. Data & Policy, 7. [full text, ~100k of 147k characters] (A16)
- van Gog, T., Kester, L., Dirkx, K., Hoogerheide, V., Boerboom, J., & Verkoeijen, P. P. J. L. (2015). Testing after worked example study does not enhance delayed problem-solving performance compared to restudy. Educ. Psychol. Rev., 27, 265–289. [full text] (A6)
- Libraries (hands-on, A31): pdfjs-dist 6.5.438 (Apache-2.0); mammoth 1.13.1 (BSD-2-Clause); @mozilla/readability 0.6.0 (Apache-2.0); dompurify 3.5.1 (MPL-2.0 OR Apache-2.0); tesseract.js 7.0.0 and tesseract.js-core 6.1.2 (Apache-2.0); jszip 3.10.2 (MIT OR GPL-3.0-or-later). [hands-on: npm metadata and tarballs]
- Secondary only (cited through the sources above): Rowland 2014; Rosenshine et al. 1996; Fiorella & Zhang 2018; Adesope & Trevisan 2017; Carpenter & DeLosh 2006; Kang et al. 2007; Smith & Karpicke 2014; Latimier et al. 2021; Butler 2010; Little & Bjork 2016; Kliegl et al. 2022; Denner & Rickards 1987; Catrambone & Holyoak 1989; Dunlosky et al. 2013.

## Appendix A — Source extracts (working notes, written while reading)

### A1. Ten learning techniques, re-meta-analysed — Donoghue & Hattie 2021, "A meta-analysis of ten learning techniques", Frontiers in Education 6:581216, doi 10.3389/feduc.2021.581216 `[full text, via fetch summary]`
- 242 studies, 1,619 effects, 169,179 participants; overall d = 0.56. Studies only up to 2014 (authors' own limitation).
- Per technique (d, k effects): distributed practice 0.85 (150); practice testing 0.74 (374); elaborative interrogation 0.56 (254); imagery for text 0.56 (135); self-explanation 0.54 (93); keyword mnemonic 0.50 (107); re-reading 0.47 (113); interleaved practice 0.47 (104); underlining 0.44 (56); summarisation 0.44 (234).
- Moderators: near transfer d = 0.61 vs far d = 0.39 (the paper's own counts look inconsistent: it says far effects were few, the table lists N = 1,385); **surface outcomes d = 0.60 vs deep outcomes d = 0.26 (N = 109)**; delay hardly mattered (< 1 day 0.58 … 1–6 months 0.51), but 68% of studies tested within a day; high-ability learners d = −0.11 (6 studies only).
- Authors: "the majority of studies are based on Surface learning of factual, academic content"; do not generalise to deep learning and far transfer.
- Use for Machi: the ranking at the top (spacing, testing) is robust across two syntheses (Dunlosky et al. 2013 rated these two "high utility" `[secondary: via Donoghue & Hattie 2021]`). Comparison conditions vary, so the d values of low-ranked techniques are not "gains over nothing"; I read them as ordering, not as additive gains.

### A2. Transfer of test-enhanced learning — Pan & Rickard 2018, Psychological Bulletin 144(7):710–756, doi 10.1037/bul0000151 `[full text, author PDF, read in two parts (~200k of 258k characters, via fetch summary)]`
- 67 articles, 122 experiments, 192 transfer effect sizes, N = 10,382. Overall transfer vs a non-testing re-exposure control: d = 0.40 [0.31, 0.50].
- By category (k, d): test format change (56) 0.58; stimulus–response rearrangement (33) 0.22 (p = .066); untested material seen during study (17) 0.16 (ns); **application and inference questions (41) 0.32**; problem-solving skills (18) 0.29 (p = .10); mediator/related cues (27) 0.61. Sub-categories: medical diagnosis and treatment 0.59; **worked-example problems ≈ 0.05**.
- Moderators (simultaneous fit): **response congruency** (the same answer on the practice and the final test) +0.35; **elaborated retrieval practice** (broad retrieval, elaborative feedback) +0.22; **initial test accuracy**: +0.0058 d per 1% correct (≈ +0.46 across the observed 19–98% range). With all three favourable, predicted d ≈ 0.90; at low initial accuracy, near zero. Elaborative feedback gave positive transfer in 36 of 40 effects; plain correct-answer feedback was not linked to better transfer.
- Publication-bias corrections left moderators intact but shrank intercepts, "often indicating no positive transfer when none of the aforementioned moderators are present".
- Recommendations (in the paper): transfer likeliest when the answers on practice and final tests are the same; retrieve broadly (discriminate between concepts, construct explanations, ask questions at several levels incl. high and low order); give restudy or elaborative feedback after tests. Mainly lab evidence.
- Use for Machi: this is the backbone for pasted material. (1) Keep the *answer* constant while varying the question (paraphrase, new example, new format) — that is response congruency plus format change, the two strongest categories. (2) Elaborative feedback, not just the key. (3) Keep practice success high (≥ ~75%) or transfer vanishes. (4) Worked-example problems do not transfer through testing alone — procedures need a different route (see A-later on worked examples).

### A3. Varied application questions during retrieval practice — Butler, Black-Maier, Raley & Marsh 2017, "Retrieving and applying knowledge to different examples promotes transfer of learning", Journal of Experimental Psychology: Applied 23(4):433–446, doi 10.1037/xap0000142 `[abstract only, via the Duke scholars page; the abstract on that page is cut off]`
- Geology lecture clips; practice = answering application questions, either the same question three times or three different questions; final test two days later with new application questions.
- Variable retrieval practice gave better transfer in all four experiments; Exps 3–4 also showed a testing effect and a benefit of studying different examples.
- Use for Machi: for any concept, generate several *different* application questions that share one underlying answer or principle, and never repeat the same wording as the main review route. Effect sizes not seen (abstract only).

### A4. Fact quizzes vs higher-order quizzes — Agarwal 2019, "Retrieval practice & Bloom's taxonomy: Do students need fact knowledge before higher order learning?", Journal of Educational Psychology 111(2):189–209, doi 10.1037/edu0000282 `[abstract only, via the Berklee repository page]`
- Middle-school and college students; retrieval practice with fact questions, higher-order questions, or a mix, vs rereading or no quiz; lab and classroom.
- Retrieval practice beat rereading and no quiz on delayed tests; higher-order and mixed quizzes improved higher-order final tests, "fact quizzes did not".
- Use for Machi: an item bank of pasted material must not be all facts and definitions; generate higher-order items (apply, compare, explain why, predict) from the start, mixed with fact items, not "facts first, thinking later".

### A5. Problem-solving practice vs worked-example study for analogical transfer — Psychonomic Bulletin & Review 2023, doi 10.3758/s13423-023-02268-4 `[full text body, via fetch summary; the page did not show authors or title — sites (Iowa State, Syracuse) suggest Corral, Carpenter and colleagues, unverified]`
- Four experiments (n = 106, 115, 228, 341), analogous "divide and converge" problems (Catrambone & Holyoak 1989), posttest on a novel analogue. Problem-solving practice with feedback vs example study vs mixed.
- No posttest difference between training conditions in any experiment (e.g., Exp 1 at one week, BF = 0.21; Exp 4 BF = 0.014); all training beat a no-training control (Exp 3). Practice did help on *repeated* problems (Exp 4).
- Authors: "retrieval practice benefits memory, but not necessarily transfer".
- Use for Machi: for procedures and solution strategies, retrieval of the same problem improves memory of that problem but does not by itself make the strategy fire on a new-looking problem. Transfer needs comparison of varied cases (see analogical encoding, later) and recognising *when* a strategy applies.

### A6. Testing after worked-example study does not beat restudy for problem solving — van Gog, Kester, Dirkx, Hoogerheide, Boerboom & Verkoeijen 2015, Educational Psychology Review 27:265–289 `[full text, repository PDF, via fetch summary]`
- Four experiments (n = 120, 124, 129, 75); delayed problem-solving tests; no testing benefit over restudy of worked examples. Small meta-analysis of their experiments: d = 0.19, 95% CI of the mean difference [−0.6, 12.3] points, ns.
- Argument: the testing effect was mostly shown with low "element interactivity" material (word lists, facts) that needs literal retrieval; problem solving needs construction. Testing may still help with longer acquisition, feedback, restudy after tests, part-task testing or fading, successive relearning, learning to criterion — "but only once has a relatively comprehensive schema been acquired".
- Part of a 2015 special issue with replies arguing the testing effect holds for complex material (Karpicke & Aue 2015; Rawson 2015) `[secondary: via search-result titles; not opened]`.
- Use for Machi: for technical material, start a procedure with studied worked examples (and completion problems), then move to retrieval and problem practice as the schema forms. Do not treat "flashcards of a procedure" as the main route.

### A7. Worked examples in mathematics, meta-analysis — Barbieri, Clerjuste & Chawla 2023, Educational Psychology Review 35, doi 10.1007/s10648-023-09745-1 `[abstract only, via the publisher PDF page]`
- 43 articles, 55 studies, 181 effects; overall g = 0.48 (robust variance estimation). Adding self-explanation prompts to examples moderated the effect *negatively*; correct examples alone beat incorrect or mixed examples; medium effects whether used for first acquisition or for practice. Fading, prior knowledge, delay and transfer moderators not visible in the abstract.
- Use for Machi: worked examples are a solid default for maths-like procedures; do not stack prompts on every example.

### A8. Subgoal-labelled worked examples in a programming course — Margulieux, Morrison & Decker 2020, International Journal of STEM Education 7:19, doi 10.1186/s40594-020-00222-7 `[full text, via fetch summary]`
- Quasi-experiment, Java CS1, five sections: subgoal-labelled worked examples (n = 120) vs conventional worked examples (n = 145), 5 of 15 weeks. Subgoal labels = "short instructional explanations of the purpose of pieces of code".
- Quizzes 48% vs 41% (d = 0.44); exam totals 140 vs 128 of 200 (d = 0.26, p = .04; exam average d = 0.20 ns); students averaging ≤ 70%: 25% vs 44%; missing two exams 5% vs 13%.
- Use for Machi: when pasted material is code or a procedure, the generator should cut it into labelled steps ("what this part is for") and ask about the purpose of steps, not just the syntax.

### A9. Interleaved physics homework — Samani & Pan 2021, "Interleaved practice enhances memory and problem-solving ability in undergraduate physics", npj Science of Learning 6:32, doi 10.1038/s41539-021-00110-x `[full text via PMC, ~100k of 110k characters, via fetch summary]`
- 350 undergraduates (analysed 290 / 286), within-subject, counterbalanced over two 4-week stages; homework blocked (three isomorphic problems per topic in a row) vs interleaved (one problem per topic, topics switching); 84 problems per stage. Surprise tests > 1 week after last practice, with novel, harder problems (two combined two topics).
- Test scores interleaved vs blocked: 0.54 vs 0.43 (d = 0.40) and 0.47 vs 0.27 (d = 0.91). Formula recall d = 0.41 / 0.96; exact correctness d = 0.25 / 0.40. Homework accuracy was lower with interleaving (0.69 vs 0.74; 0.67 vs 0.76) and students rated it harder and less helpful. Midterms (after cramming) showed no difference.
- Mechanisms the authors list: inductive learning of problem categories (discriminative contrast), spacing, reduced lag to test, relational processing, practice at choosing a strategy.
- Use for Machi: across a player's pasted topics, interleave items of *confusable* kinds (similar procedures, related concepts) so that choosing the right method is practised; expect lower practice accuracy and players disliking it — frame it, as Machi already does for Scene shift.

### A10. Interleaved retrieval practice in high-school science — Sana & Yan 2022, "Interleaving retrieval practice promotes science learning", Psychological Science 33(5):782–788, doi 10.1177/09567976211057507 `[full text, via fetch summary]`
- 155 students, 8 classrooms; weekly 10–12-min multiple-choice quizzes on teacher-chosen confusable concepts, blocked vs interleaved; surprise test one month after the last quiz.
- Final test: not quizzed 47%; blocked quiz 54% (d = 0.30 vs control); interleaved quiz 63% (d = 0.35 vs blocked; d = 0.71 vs control). Practice scores were lower with interleaving (55% vs 59%).
- Use for Machi: even multiple-choice retrieval, when interleaved across confusable concepts, gave a month-long gain in a real classroom. Pasted material from different sources can be mixed at review, with the biggest value where concepts are similar.

### A11. Generative strategies by age — Brod 2021, "Generative learning: Which strategies for what age?", Educational Psychology Review 33:1295–1318, doi 10.1007/s10648-020-09571-9 `[full text, open repository PDF, ~100k of 105k characters, via fetch summary]`
- Six strategies, effect sizes cited from meta-analyses: concept mapping (self-generated) 0.72 SD (Schroeder et al. 2018; college 0.73); self-explanation 0.55 (Bisra et al. 2018; 0.41 when time-equated; university 0.61); learner questioning 0.35 on standardised and 0.82 on non-standardised tests (Rosenshine et al. 1996); practice testing 0.50 vs restudy (Rowland 2014) and 0.60–0.70 vs no activity (Adesope & Trevisan 2017); drawing 0.46 comprehension, 0.75 transfer (Fiorella & Zhang 2018); predicting effective but no meta-analysis `[all secondary: via Brod 2021]`.
- "all six generative learning strategies reviewed have proven effective for university students". Unguided self-generated questions were no better than rereading (Denner & Rickards 1987 `[secondary: via Brod 2021]`); question generation needs training and stems. Prediction and testing work best with corrective feedback.
- Use for Machi: for adults, explaining, predicting, questioning and mapping all have support; question generation by the player needs stems/templates and feedback to work.

### A12. Retrieval practice vs concept mapping — Karpicke & Blunt 2011, Science 331:772–775, as reviewed by the What Works Clearinghouse (quick review, 2011) `[secondary: via the WWC quick review, full text of the review]`
- 80 undergraduates, a 276-word science text; study once, repeated study (3 × 5 min more), concept mapping (25 min), or retrieval practice (two cycles of free recall then reread). Test after one week with factual and conceptual questions.
- 67% retrieval practice, 49% repeated study, 45% concept mapping, 27% study once; retrieval practice significantly higher than all. WWC: meets standards; caution about unequal time for the two study-only arms (concept mapping and retrieval had equal time).
- Use for Machi: free recall of a short passage ("write what you remember") is a cheap, strong exercise that also helped conceptual questions here; it outperformed time-matched concept mapping. Note the contrast with A11 (mapping 0.72 vs other controls): mapping helps against weak controls, retrieval helps more.

### A13. Case comparison (analogical encoding) — Alfieri, Nokes-Malach & Schunn 2013, "Learning through case comparisons: A meta-analytic review", Educational Psychologist 48(2):87–113 `[full text, author PDF, ~100k of 140k characters, via fetch summary; discussion section cut off]`
- 57 experiments, 336 tests; comparing cases vs other instruction d = 0.50 [0.44, 0.56] (experiment level 0.60).
- Moderators the authors trust: **principle given after the comparison d = 1.18** (before 0.37, none 0.47); finding **similarities** 0.68 vs similarities-and-differences 0.28 (differences only −0.19, one experiment); perceptual content 0.72 > conceptual 0.54 > procedural 0.40; immediate tests 0.57 > next-day 0.22.
- Not consistent: rich vs minimal cases, age, domain (maths 0.23, science 0.72), near (0.52) vs far (0.34) transfer (reversed in maths).
- Use for Machi: a "Compare" item type for pasted concepts — two short cases (generated or taken from the text) that share one principle; the player says what they have in common; the principle is revealed *after* the attempt. The drop at next-day tests means comparison is an encoding move, to be followed by spaced retrieval, not a substitute for it.

### A14. LLM-generated MCQs in health-professions education, systematic review and network meta-analysis — Riehm, Nanji, Lakhani, Pankiv, Hasanee & Pfeifer 2026, PLOS ONE 21(1):e0340277 `[full text via PMC, via fetch summary]`
- 15 studies; models ChatGPT 3.5, ChatGPT 4, Llama 2, Bard 1.0, ChatPDF (older generation). Single-arm pooled **accuracy 0.73 (95% CI 0.57–0.87)**; GRADE very low.
- ChatGPT 4 vs humans: no significant difference in relevance, clarity or distractor quality; Llama 2 clearly worse on clarity and distractors; difficulty and discrimination indices not different overall, ChatGPT 4 lower on discrimination in an exploratory test.
- Recommendations: experts must fact-check stems and keys; constrain generation to course texts or instructor resources; pilot items before formal use.
- Use for Machi: with older models the pooled accuracy was 0.73 (the page did not define the measure precisely; it may be a share of accurate items or a rating). Even if current models do better (A15–A16), items must be grounded in the pasted text and pass checks before they reach the scheduler, and the player needs a one-tap "this item is wrong".

### A15. GPT-4o MCQs grounded in a textbook, rated blind by experts — Gholami, Mummert, Wilson et al. 2025, JAMA Ophthalmology 143(11):955–961 `[abstract and key points, via the publisher page]`
- Prompts held topic, excerpts of the professional society's course text, item-writing guidelines and 1–5 example items. 64 LLM vs 57 committee-written items, rated masked by 10 ophthalmologists: medians 9 vs 9 on appropriateness, clarity, relevance; discriminative power 8 vs 9 (P = .52). 95% of LLM items had low similarity to the existing bank. Interrater agreement low (ICC 0.63, Krippendorff α near zero). Authors: human oversight still necessary.
- Use for Machi: grounded generation with guidelines and examples (few-shot) reaches expert-like ratings in a narrow domain; this is the pattern to copy (source excerpt + item-writing rules + examples in the prompt).

### A16. Retrieval-grounded vs ungrounded exam generation — Tyndall, Gayheart, Some, Genz, Wagner & Langhals 2025, "Impact of retrieval augmented generation and large language model complexity on undergraduate exams created and taken by AI agents", Data & Policy 7 (Cambridge) `[full text, first ~100k of 147k characters, via fetch summary]`
- GPT-3.5 Turbo vs GPT-4 Turbo, each with and without the course textbook (open textbook) as retrieval context; 14 exams × 10 items (T/F, MC, short answer). Retrieval-grounded models significantly outperformed ungrounded ones; GPT-4 Turbo beat GPT-3.5 Turbo, especially on short answers. No item-level error rates on the pages read; hallucination described qualitatively.
- Use for Machi: supports always passing the player's own text as the only allowed source.

### A17. Small local models generating and grading tests — Lipow & Rowe 2025, "Not ready for prime time: Generating and grading test questions for adult learners with large language models", Proc. CSCI 2025 `[full text, author PDF, via fetch summary]`
- Small local models (Cogito, Gemma, Granite, Dolphin; < 8 GB via Ollama) with retrieval from course material; 30 items per model and type, hand-checked.
- Unusable items: multiple choice ~8% (≈ 5% hallucinations; ambiguity the most common flaw); true/false 24% (78% of keys were "true"); fill-in-the-blank: 15% gave the answer away. Grading by the same models was poor (e.g., answer swapping in ~70% of MC tests; totals inconsistent with per-item judgments in 75%). "the technology appears premature for unsupervised or routine use".
- Use for Machi: in-browser or small local models are not trustworthy as generators or graders without strong checks; avoid true/false items entirely (key bias, low value); check that a cloze stem does not leak its answer.

### A18. Deterministic quality control for a local MCQ generator — Shintani 2026, "Self-hosted lecture-to-quiz: Local LLM MCQ generation with deterministic quality control", arXiv:2603.08729 `[full text, via fetch summary]`
- Qwen2.5-14B; generation restricted to page-referenced chunks; hard checks (JSON schema, exactly one key, near-duplicate rejection at similarity ≥ 0.92, numeric-equivalence checks) and soft warnings (6.7% of items flagged). Semantic correctness and faithfulness are *not* guaranteed; the author calls QC "triage". No error rates measured.
- Use for Machi: a cheap deterministic layer (schema, single key, duplicate and leak checks, source quote present in the text) is easy in the browser and catches format failures; it does not catch wrong facts.

### A19. Feedback after multiple-choice tests — Butler & Roediger 2008, "Feedback enhances the positive effects and reduces the negative effects of multiple-choice testing", Memory & Cognition 36(3):604–616, doi 10.3758/mc.36.3.604 `[abstract only, PubMed; authors from the search result, not shown on the page read]`
- Passages, then an MC test with immediate, delayed or no feedback; later cued recall. Without feedback, MC lures can be learned as facts (the negative effect); both feedback conditions raised correct answers and *reduced lure intrusions*. Background: Roediger & Marsh 2005, "The positive and negative consequences of multiple-choice testing", JEP:LMC 31(5) `[secondary: via search-result titles; not opened]`.
- Use for Machi: every MC item must show the correct answer after the attempt; distractors must be *wrong but not misleading in a lasting way*; a wrong key (bad item) is worse than a lure, because it is "confirmed" by feedback. Hence verification of keys matters more than distractor polish.

### A20. LLM-generated retrieval practice in data-science courses — An, Liu, Acharya & Hashmi 2025, "Enhancing student learning with LLM-generated retrieval practice questions: An empirical study in data science courses", arXiv:2507.05629v2 `[full text, via fetch summary; preprint, not peer reviewed]`
- Gemini 2.0/2.5 Flash generated ≥ 15 MCQs per batch from course notebooks pasted into the prompt; instructors kept about 5 per lecture segment after checking accuracy, clarity, distractors and hallucinations. **About two-thirds of generated MCQs did not meet their standards** (12 problem types incl. wrong answers, hallucinations, hints in the stem, duplicate or ambiguous options, trivial distractors).
- Quasi-experiment, ~60 students: weeks with LLM retrieval practice 0.89 vs weeks without 0.73 on weekly quizzes (r = 0.59); different material in the two quizzes, short-term only.
- "Human verification and validation is indispensable."
- Use for Machi: plan for *over-generation and filtering* (generate 3× the items needed, keep the best that pass checks). With no teacher in the loop, the player is the last filter, so the app must make rejecting an item a normal, rewarded act.

### A21. Generating questions vs testing vs restudy — Ebersbach, Feierabend & Barzagar Nazari 2020, Applied Cognitive Psychology 34(3):724–736, doi 10.1002/acp.3639 `[abstract only, via the university repository]`
- University lecture content; generating questions, answering questions (testing) and restudying; recall after one week. Question generation and testing both beat restudy overall; frequentist tests showed the testing benefit for factual knowledge only, Bayesian analyses suggested both helped factual and transfer knowledge.
- Use for Machi: a player-written question is a learning event in its own right (about as good as answering one) and a source of items with no hallucination risk; combine with A11 (stems and feedback needed).

### A22. Generative-AI crutch effect in a field experiment — Bastani, Bastani, Sungu, Ge, Kabakcı & Mariman 2025, "Generative AI without guardrails can harm learning: Evidence from high school mathematics", PNAS 122(26):e2422633122, doi 10.1073/pnas.2422633122 `[abstract only, via RePEc]`
- Field experiment, nearly 1,000 high-school maths students. GPT-4 during practice raised practice grades (+48% "GPT Base", a ChatGPT-like interface; +127% "GPT Tutor", prompts designed to protect learning). When access was removed, GPT Base students scored **17% lower** than students who never had access; GPT Tutor's harm was "largely mitigated". Explanation: students used the AI as a crutch.
- Use for Machi: in the pasted-material branch the LLM must never answer *for* the player during practice: it writes items, checks answers and explains after an attempt. No chat box that solves the item. This matches the organic-memory rule (nothing before the attempt).

### A23. Learn Your Way (Google Research, 2025) — "Learn Your Way: Reimagining textbooks with generative AI", Google Research blog, Sept 2025 `[full text of the blog post, via fetch summary; the tech report not opened]`
- Turns a textbook PDF into re-levelled, interest-personalised text with embedded questions, section quizzes, slides with fill-in-the-blank, an audio lesson (simulated teacher and student) and mind maps. Expert ratings of transformed OpenStax material ≥ 0.85 on accuracy, coverage and learning-science criteria (no item-level accuracy for quizzes).
- RCT, 60 students aged 15–18, one topic, up to 40 min: immediate quiz +9% (computation unclear); **retention test 3–5 days later 78% vs 67%** (standard digital PDF reader as control). Authors call these "early indicators"; statistics deferred to the tech report.
- Use for Machi: the closest research system to the pasted-material branch. It shows that multiple representations + embedded retrieval from one source beat reading in a short RCT. It does not schedule spaced reviews or measure retention beyond 5 days: room for Machi to go further (spacing, varied re-encounters, delayed probes).

### A24. NotebookLM flashcards and quizzes — Google Workspace Updates blog, 11 Sept 2025 `[vendor, full text via fetch summary]`
- Flashcards (key terms, dates, concepts) and quizzes generated from the user's uploaded sources, "grounded only in your source materials"; topic and difficulty adjustable; shareable by link. The page does not mention spaced repetition, review scheduling, export, or answer-to-source citations.
- Use for Machi: generation from sources is now a commodity; scheduling, varied re-encounters, transfer questions and measurement are not (gap analysis in Q5).

### A25. SuperMemo incremental reading — SuperMemo help, "Incremental reading" (archive of the 1990–2015 help pages) `[vendor, full text via fetch summary]`
- Import articles with a priority (0–100%); read in portions; turn interesting passages into "extracts" (scheduled mini-articles), then into cloze items (one-sentence extracts advised). Articles and extracts are "topics" with intervals growing by a heuristic A-Factor; items use the full SuperMemo algorithm; a priority queue with auto-postpone handles overload; many articles in parallel. Target retention ~95–98%.
- The page itself warns that the method "may seem complex at first" and needs months of practice, touch-typing and good language skills; it links to critiques; unsupported claim that reading 3% of an article may give half its value.
- Use for Machi: the strongest pre-LLM idea for pasted text is *incremental* processing: material is scheduled too, not only the items, and the learner turns text into items in small steps. Machi can keep the scheduling of source passages (re-reading a passage at growing intervals) and replace the heavy manual extraction with generated candidates that the player accepts or rejects.

### A26. AI flashcard generators compared — Quizgecko blog, "Best AI flashcard generators in 2026: choose by source, review and export", 9 Oct 2026 (modified 18 Oct 2026) `[vendor: Quizgecko compares itself with competitors; full text via fetch summary]`
- Quizgecko: files, pasted text, URLs (PDF, PowerPoint) → editable cards, quizzes, notes, podcasts; spaced review; Anki export; warns to check text extracted from scans and tables.
- Knowt: notes, PDFs, slides, recordings → flashcards, Learn mode, practice tests; spaced repetition; free AI allowance very small.
- Quizlet: typed notes, PDFs, slides, photos of handwriting, Drive docs → study sets the user can edit; spaced repetition not explicitly described; generated or shared sets "may not match your course".
- RemNote: text selected in notes and a PDF reader → cards of chosen detail and type; preview, discard or edit before use; new cards go to a "Need to Learn" queue, then spaced review; AI uses credits.
- Brainscape: pasted text, files, images, photos → flashcards; confidence-rated review; daily AI caps.
- NotebookLM (also called Gemini Notebook in Google help): flashcards with difficulty and prompt controls, explanations, quizzes; missed-card review but no established spaced scheduler; CSV export; content "not established as correct" — check against the source.
- Anki: a scheduler, not a generator; AI add-ons and external generators are separate workflows.
- Use for Machi (my synthesis, Q5): every tool turns a source into *flashcards or MCQs* and (sometimes) schedules them. None, in these descriptions, varies the question across reviews, builds transfer or application items as the core, interleaves across the user's topics by design, separates "memory of this card" from "can you use it", or measures retention and transfer with held-out items.

### A27. Multiple-choice and short-answer quizzing in classrooms — McDaniel & Little 2019, "Multiple-choice and short-answer quizzing on equal footing in the classroom", ch. 19 in Dunlosky & Rawson (eds.), *The Cambridge Handbook of Cognition and Education*, pp. 480–499 `[abstract only, publisher page]`
- Classroom studies often fail to find the advantage of short-answer over multiple-choice quizzes on final exams that lab work predicts; the authors attribute this to indirect effects of tests.
- Use for Machi: MC is a legitimate review format for pasted material (cheap to answer on phones, easy to grade without an LLM), as long as feedback follows and recall formats are mixed in.

### A28. Retrieval-based learning, 2025 review — Karpicke 2025, "Retrieval-based learning", ch. 4.21 in *Learning and Memory: A Comprehensive Reference*, 3rd ed. (Elsevier), pp. 411–435 `[full text, author PDF, first ~100k of 179k characters, via fetch summary; cut off inside the transfer section]`
- Formats: initial free recall gave the best final score in Carpenter & DeLosh 2006 (0.39 vs cued recall 0.33, recognition 0.28, restudy 0.34); short answer vs MC mixed (MC better without feedback, short answer better with feedback, Kang et al. 2007; d = 0.07 across four experiments in Smith & Karpicke 2014) `[secondary: via Karpicke 2025]`; paragraph recall beat fill-in-the-blank on transfer; fewer letter cues during retrieval helped later free recall.
- Transfer: retrieval helped new inference questions (Butler 2010 `[secondary]`); benefits "do not depend on an exact match" between practice and final formats or wording.
- Initial success above ~75% strengthens effects; expanding vs equal spacing: no reliable difference (g = 0.03, 54 effects, Latimier et al. 2021 `[secondary]`).
- Episodic context account: retrieval reinstates and updates the study context; retrieval improved memory for when and where items occurred but not for surface features (voice, font colour).
- Use for Machi: (1) "Write what you remember" (free recall of a passage) and paragraph-level recall belong in the pasted-material branch, not only cards. (2) Cloze is the weakest recall format for transfer; use it for terms and exact wording, not as the default. (3) Fade cues (fewer letters shown) as items mature. (4) Rewording questions is safe: benefits carry across wording.

### A29. Prequestions and pretesting — Pan & Carpenter 2023, "Prequestioning and pretesting effects: A review of empirical research, theoretical perspectives, and implications for educational practice", Educational Psychology Review 35, doi 10.1007/s10648-023-09814-5 `[full text, ~100k of 122k characters, via fetch summary]`
- Questions asked *before* reading reliably help the prequestioned content, even when learners get most of them wrong (often ≥ 75% wrong); effects held at 24 h and, for text, one week, and grew with delay in one study (Kliegl et al. 2022 `[secondary]`). Effects on non-prequestioned content: mixed, no decrement reported; MC prequestions with competitive lures were the variant that spread to untested content (Little & Bjork 2016 `[secondary]`). Classroom figures 7–12% `[secondary]`.
- Boundaries: little gain for complex-inference prequestions; feedback needed (for prose, delayed feedback still worked); MC vs cued recall made little difference.
- Recommendations: use prequestions for facts and concepts stated directly in the text; tell learners that wrong answers are expected; place them before the relevant passage; combine with later retrieval practice.
- Use for Machi: when the player opens a pasted passage for the first time, 2–3 MC prequestions on directly stated points, then the passage with the answers in it, then retrieval later. This is the text analogue of Machi's "guess first" Anchor episodes (O1 A23).

### A30. Readwise Daily Review and Mastery — Readwise docs, "How to increase retention with Mastery" `[vendor, full text via fetch summary]`
- Daily Review mixes resurfaced (passive) highlights with "Mastery" cards; the user turns a highlight into a cloze (default) or a self-written Q&A; cards come back on a spaced schedule rated "soon / later / someday / never"; mobile sessions of up to five cards. Cards are user-written; AI help only through a custom prompt in the companion reader.
- Use for Machi: passive resurfacing of the player's own highlights is the commercial form of "re-encounter"; it is re-reading, which O1 A17 found gives nothing without retrieval. Machi should resurface a passage *as a cue for retrieval* (what comes next? why?) rather than as a quote to re-read.

### A31. Hands-on: reading PDF, DOCX and web articles in the browser, from one offline file `[hands-on, 2026-12-16, in a scratch folder outside the repository; headless Chromium via Playwright from a file:// page; packages fetched with npm pack, not executed outside the browser test]`
| Library (npm version) | Licence | Browser build | Size raw / gzip | Notes |
|---|---|---|---|---|
| pdfjs-dist 6.5.438 (Mozilla pdf.js) | Apache-2.0 | `build/pdf.min.mjs` + `build/pdf.worker.min.mjs` | 474 KB / 136 KB + 1,272 KB / 378 KB | cMaps 1.17 MB for 169 files (Japanese ones ~25–41 KB each; needed for some CJK PDFs without ToUnicode maps); standard fonts 0.8 MB and the wasm decoders (JPX, JBIG2, colour, scripting) are for rendering and not needed to extract text |
| mammoth 1.13.1 (DOCX) | BSD-2-Clause; bundles jszip (MIT or GPL-3.0, take MIT), underscore MIT, lop BSD-2, @xmldom/xmldom MIT, xmlbuilder MIT, base64-js MIT, dingbat-to-unicode BSD-2, pako MIT AND Zlib | `mammoth.browser.min.js` | 405 KB / 101 KB | raw text and semantic HTML (headings, lists, tables kept) |
| @mozilla/readability 0.6.0 | Apache-2.0 | `Readability.js` | 90 KB / 25 KB | extracts the article from pasted or saved HTML; cannot fetch URLs itself |
| dompurify 3.5.1 | MPL-2.0 OR Apache-2.0 (take Apache) | `purify.min.js` | 31 KB / 12 KB | sanitise any HTML before display |
| tesseract.js 7.0.0 (OCR) | Apache-2.0 | 63 KB + worker 111 KB, plus tesseract.js-core wasm (package 30.6 MB unpacked, several variants) and per-language trained data downloaded at run time | multi-MB | too heavy for the single file; web-only optional extra at most |
- Results on synthetic fixtures (English, Japanese, Russian, a code block, a two-column paragraph, a table):
  - **pdf.js from a single inlined file on file:// works only with the main-thread ("fake") worker**: the module worker created from a blob URL timed out (20 s) in headless Chromium. Main-thread extraction: 1 page in 211 ms; a 60-page, 214k-character PDF in 776 ms on the container CPU (phones slower; yield between pages to keep the UI responsive). On GitHub Pages a normal worker file is the better path.
  - Text came out in the right order including the two-column paragraph; Japanese and Russian intact except **one kanji returned as a Kangxi radical code point (行 as U+2F8F)** — a known PDF font-mapping artefact; `normalize('NFKC')` fixed it in a test. **Code indentation was lost** in PDF extraction (DOCX HTML kept it with line breaks).
  - mammoth: DOCX → raw text and HTML in 481 ms (both calls, cold), headings, list and table kept.
  - Readability on a saved news-like page: article text kept, navigation, advert and footer dropped.
- Sentence splitting: built-in `Intl.Segmenter` (sentence granularity) split Japanese and Russian correctly in Node 22 / ICU 78; English split after "Dr." and "Mr."; the ICU suppression extension (`-u-ss-standard`) is ignored, so an abbreviation-merge pass is needed `[hands-on]`.
- Web articles by URL: a static app cannot fetch arbitrary pages (CORS); the player pastes text, or saves the page and opens the file, or uses the share sheet on phones `[bg; standard browser security model]`.
- Phones: not tested on a real device here. pdf.js is the PDF viewer of Firefox (desktop and Android) `[bg]`; memory on large or scanned PDFs is the main risk; scanned PDFs have no text layer and need OCR (left out).

### A32. Detecting item-writing flaws: rules vs GPT-4 — Moore, Nguyen, Chen & Stamper 2023, "Assessing the quality of multiple-choice questions using GPT-4 and rule-based methods", EC-TEL 2023 (LNCS), arXiv:2307.08161 `[full text, via fetch summary; venue inferred from the code link and the publisher chapter in the search results]`
- 200 student-written MCQs (chemistry, biochemistry, statistics, a collaboration course); 19 item-writing-flaw criteria (ambiguity, implausible distractors, "none of the above", longest option correct, convergence cues, absolute terms…); ≥ 2 flaws = unacceptable.
- Agreement with human experts: **rule-based 90.9% vs GPT-4 78.9%** (Hamming loss 0.09 vs 0.21); acceptable/unacceptable verdict matched 65% vs 62%. GPT-4 over-flagged (4.2 flaws per item vs 1.6 by humans, 2.1 by rules). Both missed logical cues; implausible distractors were the most common human-found flaw.
- Use for Machi: format and cue flaws are best caught by cheap, deterministic rules in the browser; an LLM judge (2023 vintage) over-flags. Use the LLM for what rules cannot check (is the key supported by the source? is a second option also defensible?), and keep its verdicts as one signal, not the gate.

