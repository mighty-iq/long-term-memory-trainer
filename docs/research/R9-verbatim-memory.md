# R9 — Verbatim memory training ("Neumann memory training")

Research agent R9, v2 plan. Started 2026-12-16 10:27 UTC. Notes in my own words; short quotations are marked and attributed.
Read-level tags on every source: `[full text]` (the full text was fetched and queried, usually through a summarising fetch tool, so not line by line; partial reads say how much), `[abstract only]`, `[secondary: via <source>]`. Background knowledge that I did not check in this session is tagged `[bg]` and must not become a design claim until checked.

Scope note from the lead (received 2026-12-16 ~10:30 UTC): when Machi runs as a claude.ai artifact, a page can use a `dictation` capability (the viewer's speech turned into text). It exists only inside claude.ai, not on GitHub Pages or in the offline file. Treated in Q5 as one option beside the browser's own recognition; not researched here (R0 also lists it).

Status: complete (2026-12-16 10:46 UTC). Web budget used: 25 of 25 searches, 35 of 35 fetches. Appendix A (A1–A33) holds the per-source extracts; sections 1–3 cite them by number. Related notes, not repeated here: O1 (organic vs offloading; the "organic item" state), R1 (transfer meta-analyses and failure modes), R2 (spacing, retrieval practice, production effect, variability), R4 and R8 (speech synthesis; R8's Whisper round-trip checks), R11 (LLM and TTS for pasted text; another agent).

## 1. Bottom line for the lead

1. **"Neumann memory training" is not a documented method.** Searches in English and Russian, plus two popular memory-training sources, found no method, course, book or app under that name (A1, A22, A26). The name points to accounts of John von Neumann's recall, chiefly his colleague Herman Goldstine's: von Neumann could quote a book or article word for word after one reading, even years later, and once recited the first chapter of *A Tale of Two Cities* for 10–15 minutes (A1). That describes an outcome, not a training method. Confidence: high that no established method exists; medium-high that no recent video or course uses the name (social video platforms were not searchable here).
2. **The exercise itself is well studied under other names, and it suits a language trainer.** Repeating a heard sentence exactly ("elicited imitation", EI) correlates r = .66 with L2 proficiency over 46 reports, and longer sentences correlate more (A2). The reason: sentence recall runs on long-term language knowledge. Span is about 5 unrelated words but about 15 in a sentence (A5). In a second language, practising it trains and reveals the language; it does not train a "span". Confidence: high.
3. **Immediate reproduction is a working-memory event. Long-term verbatim memory needs the same passage to come back later, without cues.** Verbatim (surface form) and gist (meaning) are separate traces, and verbatim fades faster (A14). Make delayed, spaced, cue-free reproduction the core, with immediate reproduction as its first step. Confidence: high for the principle; the schedule is design reasoning.
4. **Organic routes to verbatim memory exist and need no mnemonic devices.** Each rests on small or single studies. Confidence: medium.
   - Meaning-first, communicative reproduction ("active experiencing"): 60% vs 50% for rote memorisation; analysis on its own hurt, 33% vs 57% (A6).
   - Small chunks, short frequent sessions and cumulative review: one man memorised 60,000 words of Milton starting at 58, without mnemonic devices, and got .88 of words correct at a test (A8).
   - Incidental verbatim traces: listeners reproduced sentences heard once, without being asked to, six days later (A4).
   - Hebb learning: a sequence repeated among new ones is learned through immediate recall attempts and kept for months (A15).
5. **Start with full cues, then fade them.** Removing letters across practice rounds beat both restudy and plain retrieval practice when retrieval was hard and no feedback was given (.39 vs .27 vs .31; d = 0.51 against retrieval practice). It matched retrieval practice when feedback was given (A9, A10). A second recall attempt before feedback, cued by first letters shown one at a time, recovered missed items (+10 to +15 points; A11). All of this was tested on words, not prose. Confidence: medium.
6. **Transfer: bet on language and on encoding habits, not on capacity.** Working-memory and span training transfers within the same task structure (serial recall d ≈ 0.45) and about zero to unlike tasks after bias correction (A17; R1). Plausible carry-over, each with weak or moderate evidence (A2, A3, A7, A16, A6):
   - L2 listening and speaking through chunks;
   - pronunciation and fluency through shadowing (a 44-study review, narrative only);
   - listening through dictation;
   - reuse of memorised phrases;
   - in older adults, word recall after four weeks of theatre training, lasting four months.
   Confidence: medium-low. The failure modes to design around are listed in Q3.
7. **Scoring.** Align the response to the target with edit distance over tokens. In Japanese, compare characters or kana, accepting kanji or kana per token. In Russian, separate stem errors from ending errors. Report separate scores for exact words, content words, function words and endings (particles, case endings), order and gist, plus a 0–4 EI-style overall score for measurement. Automated EI scoring agrees with human raters at QWK ≈ .87 (written German EI; A28) and r > .9 for speech recognition when the target is known (A29). Confidence: medium-high.
8. **Speech: typed by default, spoken as an on-device option.** Confidence: high for the facts read; medium for language coverage.
   - On-device recognition ships in Chrome desktop from version 139 (`processLocally`, `available()`, `install()`, about 60 MB per language).
   - Edge exposes the same API, but Microsoft's local model is still in preview builds and lists six languages.
   - Firefox plans a "strictly on device" version for desktop 161. My estimate from the four-week release cycle is early 2027, so it is not in release yet.
   - Safari and Chrome for Android do not have it (A18–A24).
   - Whether Japanese and Russian are available on device is not documented. Ask `available()` at run time. Edge's local model lists neither (A21).
   - Default recognition (`processLocally = false`) may send audio to a server (A19, A24). That conflicts with the standing rule that data stays on the device, so do not use it unless the owner explicitly accepts it.
   - Whisper in the browser stays on the device, but it needs a 40 MB+ download, and its fast path needs WebGPU. One 2026 blog says Safari lacks WebGPU (A27).
   - Inside claude.ai, the `dictation` capability is a further option (lead's note).
9. **Existing apps** (text memorisers, shadowing and dictation apps) do progressive hiding, first-letter typing, recitation with speech recognition, and reminders; one uses streaks. None fades cues according to measured success, scores verbatim and gist separately, schedules delayed cue-free reproduction from a memory model, hides repetitions to train incidental verbatim learning, or measures transfer (A30–A33). Confidence: medium (store listings only).

## 2. Answers by question

### Q1. What "Neumann memory training" refers to

**Findings.**
- Historical source: Goldstine's book (1972, p. 167), quoted in Princeton Alumni Weekly. Von Neumann had "instant recall": after reading a book or article once, he could quote it back word for word, even years later. Asked how *A Tale of Two Cities* began, he recited the first chapter without pause until stopped after 10–15 minutes (A1).
- The account does not say how often von Neumann had read the novel, and it describes no training. It is one colleague's anecdote.
- Modern use of the name: none found. Searches covered English ("von Neumann" memory training technique; train memory like von Neumann, 2025) and Russian (a "von Neumann method" of memory training with word-for-word retelling). The hits were generic mnemonics pages, a 2025 mnemonics podcast that never mentions him (A22) and a Russian mnemonics digest (A26).
- What the owner describes, reproducing information word for word right after hearing or reading it, matches these established paradigms:
  - immediate serial recall (lists);
  - sentence repetition, called elicited imitation in L2 research (A2, A5);
  - dictation, i.e. typed reproduction of heard text (A7);
  - shadowing, i.e. repeating speech while it plays (A3);
  - recitation and memorisation of texts (A8, A16).
- My inference, not checked: the name may blend the von Neumann anecdote with the popular "Feynman technique" (which is about explaining, not verbatim recall).

**Recommendation.**
- Do not present a "von Neumann method" in the app or the guide. No such method is documented, and claiming one would break the wording rule.
- The anecdote may appear once, attributed to Goldstine, as an illustration of what exact recall can look like. Name the exercise for what it does.
- Avoid "Echo" as its name: Machi already has "echo stories".

### Q2. Evidence on training verbatim reproduction

| Practice | Evidence (Appendix refs) | Read level | What it means for the design |
|---|---|---|---|
| **Sentence repetition / elicited imitation** | Correlates r = .66 with L2 proficiency (46 reports, 60 effect sizes); longer stimuli correlate more (A2). Sentences beat word lists in recall by d ≈ 2 because long-term language structure chunks them (A5). | abstract only (A2); full text (A5) | Immediate reproduction of L2 sentences is a valid, cheap read-out of language knowledge and a natural training task. Sentence length has to exceed raw span, or the task can be done by parroting sounds. |
| **Dictation** | Dictation that continues a text first read beat listening-only dictation for listening gains, moderated by difficulty (one small study, A7). No meta-analysis found. | abstract only | Use as the typed output mode of the same exercise. "Read the context, then transcribe" is a weak hint for gist-first. |
| **Shadowing** (repeating speech while it plays) | A systematic review of 44 studies (master's thesis) reports gains in comprehensibility, intelligibility, accentedness, fluency and prosody; evidence on individual sounds inconclusive; learners enjoy it (A3). | abstract only | Strong for pronunciation and prosody, but it is concurrent repetition, not recall. Include it as a warm-up before reproduction, not as the memory task. |
| **Serial recall of prose and verse; chunking by prosody and syntax** | Span of about 15 words in sentences vs about 5 for lists (A5). Listeners chunk speech into temporal groups of about 3–4 items (A12). The Paradise Lost memoriser worked in seven-line chunks (A8). Verse constraints (rhyme, metre) aid verbatim recall in oral traditions `[bg: Rubin 1995, not opened]`. | full text (A5, A8, A12); bg | Grow length in prosodic or phrase units (Japanese bunsetsu, Russian phrase groups), not raw words. Cue at chunk starts. Score order within and across chunks. |
| **Rote learning of long texts** (actors, scripture, poetry) | Actors rarely use rote. They tie words to the character's goals, and meaning-focused communicative rehearsal beat memorisation (60% vs 50%) (A6). One man memorised *Paradise Lost* from 58 (about one hour a day, "do as little as you can as often as you can", focus on meaning, no mnemonic techniques); test accuracy .88; less-practised books and mid-text entry points were weakest (A8). Lengthy verbatim recall is said to arise only with written texts and rehearsal, while oral traditions reconstruct `[bg: Hunter 1985, not opened]`. | full text (A6, A8); bg | Long-text memorisation is a practice skill that needs no device. The weak points are entry points in the middle and sections reviewed less. Cue from random positions and schedule the weak sections. |
| **First-letter cueing and cue fading** | Diminishing cues (full word, then fewer letters) beat restudy and plain retrieval practice without feedback; with feedback, equal to retrieval practice (A9, A10). Time-limited initial-letter cues amplify net gains across repeated tests (A11). No study opened on first-letter displays for prose (gap). | full text | First letters are a scaffold to fade, adapted to success, never a permanent display. |
| **Retrieval practice for exact wording** | Retrieval helps only when it succeeds often enough. With low success and no feedback, plain testing did not beat restudy (A9). With brief exposures, one restudy before the first test beat testing from the start (A13). | full text | Give one or two exposures before the first attempt, keep first-attempt success at roughly 70–85%, and give feedback after every attempt. |
| **Spacing for verbatim retention** | No verbatim-specific spacing study opened. Verbatim fades faster than gist (A14). The memoriser's daily short sessions (A8). General spacing evidence in R2. | full text (A14, A8); secondary R2 | Bring the first verbatim review back early (same session, then next day), then expand. Use the existing scheduler with a verbatim-specific memory trace (separate from the item's meaning trace). |
| **Gist vs verbatim** (fuzzy-trace theory) | Separate traces; verbatim less stable; gist reliance grows with expertise; verbatim protects against meaning-consistent false memories (A14). | full text | Score verbatim and gist separately. A correct paraphrase is real memory of a different kind. Training exact wording means learning to reject plausible paraphrases. |
| **Incidental verbatim memory** | Sentences heard once in 300-word stories were recognised and recalled above chance, and reproduced unprompted six days later (A4). Hebb learning: repeated sequences hidden among new ones are learned through recall attempts and kept for at least three months (A15). | abstract only (A4); full text (A15) | Verbatim memory can form organically. Test it with unannounced later recall and with unprompted reuse, not only with announced recitation. |
| **Expertise** | Actors (A6); the Milton memoriser (A8). The trained digit-span expert "SF" reached about 80 digits, but his letter span did not improve `[bg: Ericsson, Chase & Faloon 1980, not opened]`. | full text; bg | Expert verbatim memory is domain knowledge plus practised retrieval structures. It does not become a general capacity. |

**How the design excludes mnemonic devices.**
- Nothing in the exercise asks the player to build images, loci, pegs, number codes or acrostic sentences.
- First letters appear only as a fading retrieval cue taken from the target itself. They are never a code the player has to learn.
- An item counts as "known word for word" only after cue-free, exact reproduction after a delay. This mirrors O1's organic item state: no hint, stable, after at least 7 days.

### Q3. Transfer beyond the trained texts

**What was found, by distance.**
- Near (same task, new material): practice on a task improves that task and its look-alikes. Serial-recall training transfers to other serial-recall tasks (d ≈ 0.45 over 16 studies), more for unfamiliar material than for verbal material, because verbal serial recall uses an established system that leaves little new routine to learn (A17). So expect players to get better at reproducing new sentences. In L2, much of that gain will be language knowledge (A2, A5).
- Mid (other language skills):
  - Pronunciation, fluency and prosody from shadowing: moderate evidence, narrative synthesis only (A3).
  - Listening from dictation: weak (A7).
  - Writing from text memorisation: weak, with no control group (A16).
  - EI predicts proficiency (A2). That shows shared knowledge, not that training EI raises proficiency.
- Far:
  - Older adults: four weeks of theatre training (learning lines through meaning and communication) raised word recall and problem solving, with gains lasting four months. The review gives no effect sizes (A6). The primary studies were not opened.
  - Working-memory training in general: far transfer about 0 after bias and placebo correction (g = 0.00–0.01; Sala et al. 2019, `[secondary: via R1 A7]`).
  - Working-memory training gains: d = 0.19 right after training and −0.06 about 8 months later (Melby-Lervåg & Hulme 2013, `[secondary: via R1, via Simons 2016]`).
  - Test-enhanced learning transfers d = 0.40 on average, but about 0 when none of three helpers is present: the same answer on practice and test, elaborated feedback, high initial accuracy (Pan & Rickard 2018, `[secondary: via R1 A19]`).

**Failure modes to design around** (R1 lists the general ones; these are specific to verbatim training).

| # | Failure mode | Evidence | Design response |
|---|---|---|---|
| V1 | Gains are task strategies, not capacity | A17; SF `[bg]` | Claim gains only on structurally different probes. Vary the material type (dialogue, narrative, instructions, verse, technical text) so that no single trick works. |
| V2 | "Transfer" measured on near-identical tasks | Simons 2016 `[secondary: via R1]` | Label EI-style probes as near. Use mid and far probes with a different structure (Q4.6). |
| V3 | Gains fade after training stops | Melby-Lervåg & Hulme 2013 `[secondary: via R1]` | Delayed probes (at least 1 month) and probes after breaks. |
| V4 | Parroting: echoic repetition without parsing | EI correlates more with longer stimuli (A2); sentence advantage (A5) | Lengths beyond raw span, a short filled delay, a gist check, meaning-first framing. |
| V5 | Practising an established system (verbal serial recall) leaves little new routine to learn | A17 | Put the learnable routine in the language: chunks, particles and endings, prosodic grouping. |
| V6 | Retrieval practice without success or feedback does nothing | A9, A13; Pan & Rickard `[secondary: via R1]` | Adaptive cues, feedback after every attempt, a first-attempt success target. |
| V7 | Strategy abandonment and crutches | O1, R1 | Organic methods only; scaffolds fade; cue-free criterion. |
| V8 | Anxiety reduces practice and performance | `[bg]` | Partial credit, no output timers by default, private results, no streaks, an "I don't know" option. |
| V9 | Recognition errors scored as memory errors | A29, A21 | Probes never depend on speech recognition; recogniser-flagged trials are excluded from measurement. |

**Transfer bets to tag, per the standing rules.**
- (a) Language chunks: reproduction builds and reveals chunks. Supported, near to mid.
- (b) Phonological and prosodic processing: shadowing warm-up and heard-input reproduction. Moderate, mid.
- (c) Meaning-first encoding habit: communicative framing. Actors and older adults; under-tested in L2.
- (d) Organic verbatim learning: hidden Hebb repetitions and incidental reuse. New, under-tested.
- (e) Paraphrase rejection: training exact-form recollection to reject gist-consistent lures, with a probe on untrained material. New, under-tested; derived from fuzzy-trace theory (A14).

### Q4. Design

**4.1 Core loop** (working name "Word for word")
1. **Expose.** Hear (L2: the app's voices) or read a passage. Reading uses a timed display, then hides the text; nothing decorative runs on screen meanwhile (standing rule). Give two exposures early on and one later (A13).
2. **Optional gist tap.** One quick meaning check, which blocks parroting (V4) and yields the gist score.
3. **Reproduce.** Output is word tiles (beginners or phones), typed first letters (cheap retrieval check; L1 or pasted text only), typed in full, or spoken. Typed in full is the default when form matters, as with particles and endings. Timing is immediate at first, later after a 3–10 s filled delay.
4. **Second pass before feedback.** Missed chunks get their first letters shown one at a time under a gentle time limit; the player tries again (A11).
5. **Feedback.** An aligned diff marks exact words, near misses (wrong ending, kana slip), near-synonyms, omissions, insertions and order. Missed chunks can be replayed. "Meaning kept" and "wording kept" are shown separately.
6. **Come back.** The passage returns later in the session, the next day, then on an expanding schedule, with cue level fading across reviews (A9, A10). It reaches the organic verbatim state after exact, cue-free reproduction at least 7 days after the last exposure (O1).
7. **Hidden repetitions.** Some passages recur unannounced among new ones in the immediate drill, every 3–12 trials (A15). Their learning slope against new passages is an in-session index of organic verbatim learning; a surprise recall comes days later (A4).
8. **Communicative framing.** "Tell the baker what Hana said." Reproduction is framed as telling someone, not as reciting (A6). No long analysis questions: analysis on its own hurt (A6).

**4.2 Difficulty dimensions** (each one adaptive; step one dimension at a time and rotate the dimension stepped; target 70–85% exact words on the first attempt. The target is design reasoning from A9, A13 and R1's summary of Pan & Rickard: retrieval pays off only with enough initial success.)

| Dimension | Range | Notes / evidence |
|---|---|---|
| Length | 1 to N prosodic or phrase groups (about 3–4 words or 6–10 morae each); paragraphs for L1 pasted text | A5, A12; JB's seven-line chunks (A8) |
| Exposures before the attempt | 2 → 1 | A13 |
| Delay | 0 s → 3–10 s filled → end of block → next session → ≥ 7 days | A14 (verbatim fades fast); core of the long-term goal |
| Interference | none → another passage between exposure and recall | design reasoning |
| Cue level | full text (shadowing) → first letters of every word → first letter of each chunk → none | A9, A10, A11 |
| Speech rate | about 0.8× to 1.25× natural | design reasoning |
| Voice | one voice → several voices across reviews | R2 1.5 (talker variability for perception); untested for verbatim |
| Input modality | listen / read / both | A7 (read-then-listen helped) |
| Output modality | tiles → first letters → full typing → spoken | design reasoning; spoken needs on-device recognition (Q5) |
| Lexical novelty | share of words the learner model marks unknown, 0% to about 20% | A5 (long-term knowledge drives span) |
| Syntax | simple clauses → subordinate clauses, Japanese pre-nominal relatives, Russian word-order variants | design reasoning |
| Language and material | L2 curated sentences; L1 or L2 pasted material (v2 branch) | — |

Plateau rule (standing rule): when exact-word accuracy and first-attempt success stall over N sessions, change the dimension mix, for example from length to delay or from voice to cue level, and tell the player what changed and why.

**4.3 Scoring**
- **Normalise.** Case, punctuation, whitespace; Russian ё→е and stress marks; English contractions.
- **Japanese.** Compare at character level. The content pipeline already knows each target token's reading, so accept either the surface or the kana form per token (a lattice). For pasted Japanese, readings need an in-browser morphological analyser `[bg: kuromoji.js, about 12–17 MB of dictionary, Apache-2.0; not checked]` or the LLM route (R11).
- **Russian.** Classify a token with the same stem but a different ending as a form error with partial credit (case and agreement endings carry the grammar) `[bg: Snowball stemmer, BSD licence; not checked]`.
- **Alignment.** Token-level edit distance (Damerau-Levenshtein for typos, as in A28). WER = (S + D + I) / N, capped at 1. Japanese uses kana character error rate.
- **Scores reported.**
  - exact = 1 − WER;
  - content words (nouns, verbs, adjectives, adverbs);
  - function words and endings (Japanese particles, Russian endings, English articles and prepositions);
  - order (longest-common-subsequence ratio over matched tokens);
  - gist (meaning units: precomputed for curated sentences; for pasted text, content-word recall as a local proxy, or LLM idea units per R11);
  - EI-style 0–4: 4 exact; 3 meaning kept with minor form changes or near-synonyms; 2 meaning partly changed or a content unit missing; 1 fragments; 0 nothing. Adapted from the Ortega et al. (2002) rubric, `[secondary: via A28]`.
- **Spoken responses.** Run the same aligner on the transcript. Do not penalise trials the recogniser flags as low confidence. Let the player mark "it misheard me", which excludes the trial from measurement. Known-target recognisers over-credit (A29), so spoken scores are labelled as such and never feed probes.
- **Verbatim span.** The longest passage reproduced at ≥ 90% exact, tracked per language and modality.

**4.4 Ways to improve on plain repetition**

| Method | Evidence | Status | Recommendation |
|---|---|---|---|
| Delayed and spaced cue-free reproduction | A14, A8; R2 | principle well supported; verbatim-specific spacing not tested in the sources read | **Core** |
| Diminishing cues, fading as success allows | A9, A10 | tested on word pairs; prose untested | **Core** (as a fading scaffold) |
| Second attempt before feedback | A11 (2026) | tested on word lists | **Add**, cheap |
| Chunk-by-chunk build-up; cues from random entry points | A8, A12, A5 | case study plus mechanism | **Core** for passages longer than about 3 groups |
| Communicative framing | A6 | tested on actors' lines and lay learners; not L2 | **Default framing**, tagged as a bet |
| Gist-first reconstruction (retell the meaning, then the exact words) | A7, A14, A6 | **under-tested** | **Bet**, A/B against exact-first |
| Hidden Hebb repetitions | A15, A4 | robust in the lab; applied use untested | **New bet**, doubles as a measure |
| Paraphrase rejection ("exactly this?" with gist-consistent lures) | A14 | **under-tested** as training | **Bet**, doubles as a probe |
| Interleaving passages | none found for verbatim | untested | use as within-session spacing and measure it (standing hunch) |
| Voice and speed variability across reviews | R2 (perception) | untested for verbatim | **Bet**; vary between reviews, never within a timed stimulus |
| Saying aloud | R2 (production effect for words) | supported for words | spoken option |
| Shadowing warm-up | A3 | supported for pronunciation | optional pre-step |

**4.5 Risks and mitigations**
- **Rote parroting without understanding.** Short sentences can be echoed without parsing (V4). Mitigations: lengths beyond raw span, filled delays, the gist tap, gist scored separately, communicative framing.
- **Anxiety and perfectionism.** Exact scoring is harsh.
  - Show what was right first and give partial credit.
  - No output timers by default; the only timer is the gentle one on the second pass.
  - Results are private and there are no streaks (standing rule).
  - Keep the "I don't know" option (v1.1 feedback). Recognition errors are never charged to the player.
- **Crutches and offloading.** Visible text or permanent first letters would be offloading (O1). Cues fade, and only cue-free reproduction counts.
- **Recognition unfairness.** Accents, noise and language availability vary. Typed fallback; probes are typed; an override for misheard trials.
- **Copyright of pasted material** (lyrics, books, scripture translations). It stays on the device for personal practice. Shared or seeded challenges use original or openly licensed texts (standing rules). Result cards never contain the text.
- **Privacy of audio.** Nothing is recorded by default. Self-recordings for self-comparison stay local and can be deleted.

**4.6 Measurement hooks** (the standing rules ask for near, mid and far probes, baselines and alternate forms)
- **Near.**
  - EI-style immediate reproduction of new sentences, in matched alternate forms (length, syntax, novelty).
  - Verbatim span.
  - Expect fast gains; label them as near.
- **Mid.**
  - Cue-free reproduction one week after a single in-app study of a passage (organic verbatim).
  - Dictation of new passages.
  - Listening comprehension of new passages.
- **Far, all under-tested.**
  - L1 story recall after a filled delay, scored in gist and verbatim units.
  - Paraphrase-rejection recognition on untrained material.
  - Unprompted reuse: describe a picture and count exact phrases reused from passages heard days earlier (modelled on A4, Exp. 5).
- **Fast-visible index.** The within-session Hebb slope (hidden against new passages) should show change within days, which serves the rule that one person's real gain becomes visible within weeks. Design reasoning; no data on its reliability.

### Q5. Spoken reproduction in the browser

| Platform | On-device recognition | Japanese / Russian on device | Does audio leave the device? | Source |
|---|---|---|---|---|
| Chrome desktop 139+ | Yes: `processLocally = true`, `SpeechRecognition.available({langs, processLocally})`, `install()`; engine SODA (Live Caption); packs about 60 MB, consent to download | not documented; check `available()` | Not with `processLocally = true`. Default (`false`): the browser may process remotely; Blink "had a cloud path for a long time" | A18, A19, A20, A23, A24 |
| ChromeOS | on-device disabled in August 2025 (incomplete) | — | default path only | A23 |
| Edge desktop | `install()` with `processLocally` from 139 (caniuse). Microsoft's local model: Canary/Dev 150+, behind a flag | **not listed** (en, de, it, pt, es, ko only) | local model: never; stable Edge default: likely cloud `[bg]` | A20, A21 |
| Firefox desktop (planned: intent to ship in 161; not yet released at the time of writing by my estimate of the four-week cycle `[bg]`) | "strictly on device" | not stated | No | A24, A20 |
| Safari (macOS, iOS) | `processLocally` unsupported; recognition requires Siri | — | probably (one user report; no Apple statement found) | A20, A25 |
| Chrome for Android | `processLocally` unsupported | — | presumably yes (inference) | A20 |
| Android WebView | Web Speech absent (synthesis checked in R4; recognition presumably too) | — | — | R4 |
| Whisper via transformers.js (WebGPU or WASM) | yes, after the model download (40 MB tiny to 3 GB) | 99 languages including ja and ru; accuracy not checked here. In R8, Whisper small transcribed Japanese sentences without kana errors; single words were unreliable | No | A27; R8 |
| claude.ai `dictation` capability | inside claude.ai only | not researched | goes through claude.ai | lead's note |

**Recommendation.**
1. Typed reproduction everywhere, tiles on phones for beginners, spoken mode as an option.
2. Offer spoken mode only through on-device recognition.
   - Feature-detect with `available({langs: [lang], processLocally: true})`.
   - On "downloadable", offer `install()` with one plain line (about 60 MB, stays on this device).
   - On "unavailable", offer self-check instead: record locally, play the model and your own recording one after the other, and rate yourself, with no recognition.
3. Do not call default recognition (`processLocally = false`) or Safari's recognition unless the owner explicitly accepts audio leaving the device. That would break the rule that everything stays on the device; it is a question for the owner.
4. Probes never depend on recognition (V9).
5. Whisper as an optional download on the GitHub Pages build is a later step. Its size makes it impossible to inline in the offline single file, and Safari lacks WebGPU according to one 2026 blog. Licence of the weights `[bg: MIT]` to be checked.
6. Note for the lead: early on-device Chrome did not implement `interimResults` or `maxAlternatives` (A18). Do not rely on alternatives.

### Q6. Existing apps for verbatim memorisation

| App (listing) | Material | Methods | Speech | Scheduling | Game layer | Notes |
|---|---|---|---|---|---|---|
| Memorize By Heart (A30) | pasted text, 27 languages incl. ja, ru | progressive removal, type first letters, blanks, unscramble, multiple choice, type or recite from memory, TTS | "Speak" game; seemingly limited | reminders at "optimized intervals" | — | 4.8 from 2.5K ratings; freemium |
| Bible Memory: Scripture Typer (A31) | verses | 3 steps; first letters or full typing; flash cards | recitation with recognition (paid) | review schedule, heat maps | badges, ranks, **streaks** | 4.8 from 34K ratings; groups |
| MemoCoach (A32) | scripts, lyrics, speeches; English only | read aloud, hide more words each round; hide lines or first letters; actors' own lines only | none listed | none listed | — | 4.6 from 2.6K ratings |
| Kage Japanese Shadowing (A33) | curated Japanese texts by JLPT level | shadowing with scrolling text, recording | "pronunciation scoring" | saved-word flashcards | seasonal challenge | subscription |
| MediaDict (A33) | YouTube or own video with subtitles | dictation (word order or character typing), subtitles hidden except on rewind, repeat player | phrase recognition | — | — | paid |
| Anki cloze `[bg: not opened]` | user cards | blanks inside text | — | spaced repetition | — | — |

**What is missing, and where Machi can go further.**
1. Cue fading adapted to measured success. Apps fade on fixed steps or by the user's choice.
2. Separate verbatim and gist scores, and partial credit by kind of error (endings, particles, order).
3. Delayed cue-free reproduction scheduled from a memory model, with an organic criterion.
4. Hidden repetitions and unannounced recall to train and measure incidental verbatim learning.
5. Adaptation on several dimensions (length, delay, voice, speed, cue level, novelty).
6. Probes and pooled export showing whether anything carries over.
7. L2 integration. Shadowing and dictation apps do not schedule retrieval; memorisers do not teach the language.
8. Privacy-first speech: on-device only, with a self-check fallback.

## 3. What is recent or under-tested and worth a bet (ranked)
1. **Hidden Hebb passages plus an unprompted-reuse probe.** Organic verbatim learning without intent, measurable within a session (A15, A4). New in applied form.
2. **Diminishing cues for sentences and prose, faded as success allows.** Extends A9 and A10, which used only word pairs.
3. **Gist-first, then exact.** Trains both traces in order; under-tested. A7 is a weak hint; A14 gives the rationale.
4. **Paraphrase-rejection training and probe.** Recollection rejection from fuzzy-trace theory (A14); never used as a trainer as far as I found.
5. **Second pass before feedback with timed first-letter cues.** From a 2026 hypermnesia study (A11); cheap.
6. **Communicative framing of reproduction** for L2 sentences (A6); tested on actors, not in L2 apps.
7. **Voice variability across reviews** of the same passage. Untested for verbatim memory; R2 supports it for perception.
8. **Delayed EI (a filled delay before repetition) as a probe** of long-term language knowledge rather than echoic memory. Design reasoning; the delay moderator in EI meta-analyses was not seen (A2 abstract only).

## 4. Not opened
- Goldstine, H. H. (1972). *The Computer from Pascal to von Neumann*. Princeton University Press. Needed: the exact context of the p. 167 passage (seen only as quoted, A1).
- Kostromitina & Plonsky (2022), SSLA, full text. Needed: moderators of the EI–proficiency correlation (delay before repetition, scoring method, sentence length in syllables, proficiency range). https://www.cambridge.org/core/journals/studies-in-second-language-acquisition/article/elicited-imitation-tasks-as-a-measure-of-l2-proficiency/C52297B9096EF1DA34FA28639242E3ED
- Yan, Maeda, Lv & Ginther (2016), Language Testing, EI meta-analysis. Needed: the same moderators (citation only).
- Gurevich, Johnson & Goldberg (2010), Language and Cognition 2(1):45–78, full text. Needed: Ns, recognition and recall rates, the Exp. 5 reuse measure (abstract only).
- Noice & Noice primary studies: active experiencing vs memorisation (Ns, delays, materials) and the older-adult theatre trials (Noice, Noice & Staines 2004; later RCTs), for effect sizes and controls. Only the 2006 review was read (A6).
- Potter & Lombardi (1990, 1998), regeneration of sentences from meaning; Sachs (1967), fast loss of verbatim form. Seen only as secondary (A5) or `[bg]`.
- Rubin (1995), *Memory in Oral Traditions*; Hunter (1985), "Lengthy verbatim recall". `[bg]` claims in Q2.
- Ericsson, Chase & Faloon (1980), SF's digit span. `[bg]` claim in Q2.
- Karpicke & Roediger (2010), "Is expanding retrieval a superior method for learning text materials?" (Memory & Cognition). Needed: schedule effects for text (title only seen in search results; PubMed 19966244).
- Primary studies of shadowing for listening (not pronunciation) and of dictation; no meta-analysis found. Whitworth (2024) full text, for study-level effects (A3, abstract only).
- Miao (2021), CJAL, full text. Needed: N and effect sizes (A7).
- Official documentation of Chrome's on-device recognition languages (Japanese, Russian), Firefox's engine and languages, and Apple's statement on Safari speech-recognition data handling (A23–A25).
- Ortega et al. (2002) EI rubric. Seen only as adapted in A28.
- Whisper's published error rates for Japanese and Russian (the Whisper paper) and the licence of the weights `[bg]`.
- Anki's cloze documentation `[bg]`.
- No study found or opened on first-letter displays for memorising prose, on typing only first letters vs full words, or on interleaving passages for verbatim memory. These are gaps in the evidence, not only access problems.

## 5. References
Read levels as in Appendix A.
1. Allen, R. J., Hitch, G. J., & Baddeley, A. D. (2018). Exploring the sentence advantage in working memory: Insights from serial recall and recognition. *Quarterly Journal of Experimental Psychology*. https://eprints.whiterose.ac.uk/125983/1/Sentence_Recall_Recognition_QJEP_preprint.pdf `[full text, accepted manuscript]`
2. Ashby, S. R., & Zeithamova, D. (2023). A combination of restudy and retrieval practice maximizes retention of briefly encountered facts. *Frontiers in Cognition* 2:1258955. https://www.frontiersin.org/articles/10.3389/fcogn.2023.1258955 `[full text, first ~82%]`
3. Chifligarov, M., et al. (2025). Automated scoring of a German written elicited imitation test. *BEA 2025*, ACL, 237–247. https://preview.aclanthology.org/acl25-workshop-ingestion/2025.bea-1.18.pdf `[full text]`
4. Edwards, J. R. (2012, 4 April). An early history of computing at Princeton. *Princeton Alumni Weekly*. https://paw.princeton.edu/article/early-history-computing-princeton `[full text]` (quotes Goldstine 1972, p. 167: `[secondary: via Edwards 2012]`)
5. Fiechter, J. L., & Benjamin, A. S. (2018). Diminishing-cues retrieval practice. *Psychonomic Bulletin & Review* 25:1868–1876. https://link.springer.com/content/pdf/10.3758/s13423-017-1366-9.pdf `[full text]`
6. Finley, J. R., Benjamin, A. S., Hays, M. J., Bjork, R. A., & Kornell, N. (2011). Benefits of accumulating versus diminishing cues in recall. *Journal of Memory and Language* 64:289–298. https://bjorklab.psych.ucla.edu/wp-content/uploads/sites/13/2016/07/Finley_Benjamin_Hays_RBjork_Kornell_2011.pdf `[full text]`
7. Gathercole, S. E., Dunning, D. L., Holmes, J., & Norris, D. (2019). Working memory training involves learning new skills. *Journal of Memory and Language* 105:19–42. https://pmc.ncbi.nlm.nih.gov/articles/PMC6591133 `[full text, first ~34%]`
8. Gilbert, A. C., Boucher, V. J., & Jemel, B. (2014). Perceptual chunking and its effect on memory in speech processing. *Frontiers in Psychology* 5:220. https://pmc.ncbi.nlm.nih.gov/articles/PMC3959615 `[full text]`
9. Gurevich, O., Johnson, M. A., & Goldberg, A. E. (2010). Incidental verbatim memory for language. *Language and Cognition* 2(1):45–78. https://adele.scholar.princeton.edu/publications/incidental-verbatim-memory-language `[abstract only]`
10. Helm, R. K., & Reyna, V. F. (2023). Fuzzy trace theory. In *Memory in Science for Society*, Oxford University Press. https://hdpublications.human.cornell.edu/hdpublic/docs/Helm%20&%20Reyna_2023-Fuzzy-trace%20theory-Memory%20and%20decision-making%20in%20law,%20medicine,%20&%20public%20health.pdf `[full text, ~96%]`
11. Hirsch, M. L., Kliegl, O., & Bäuml, K.-H. T. (2026). Boosting hypermnesia with a cued-recall test format. *Memory & Cognition*. https://epub.uni-regensburg.de/79823/1/s13421-026-01910-5.pdf `[full text]`
12. Kostromitina, M., & Plonsky, L. (2022). Elicited imitation tasks as a measure of L2 proficiency: A meta-analysis. *Studies in Second Language Acquisition*. (link in section 4) `[abstract only]`
13. Lonsdale, D., & Christensen, C. (≈2011). Automating the scoring of elicited imitation tests. https://homepages.inf.ed.ac.uk/htang2/sigml/symposium2011/papers/Lonsdale+Christensen_Imitation.pdf `[full text]`
14. Miao, H. (2021). Effects of reading-listening integrated dictation on Chinese EFL students' listening performance. *Chinese Journal of Applied Linguistics* 44(3):417–429. https://www.degruyterbrill.com/document/doi/10.1515/CJAL-2021-0026/html `[abstract only]`
15. Noice, H., & Noice, T. (2006). What studies of actors and acting can tell us about memory and cognitive functioning. *Current Directions in Psychological Science* 15(1):14–18. https://homepage.villanova.edu/diego.fernandezduque/Teaching/CognitivePsychology/Lectures_and_Labs/sssAppliedIssues/CurrDirActing.pdf `[full text]`
16. Norris, D., Page, M. P. A., & Hall, J. (2018). Learning nonwords: the Hebb repetition effect as a model of word learning. *Memory*. https://pmc.ncbi.nlm.nih.gov/articles/PMC5954922 `[full text]`
17. Seamon, J. G., Punjabi, P. V., & Busch, E. A. (2010). Memorising Milton's *Paradise Lost*. *Memory* 18(5):498–503. https://www.gwern.net/docs/spaced-repetition/2010-seamon.pdf `[full text]`
18. Wang, Q. (2023). Text memorization: An effective strategy to improve Chinese EFL learners' argumentative writing proficiency. *Frontiers in Psychology* 14:1126194. https://pmc.ncbi.nlm.nih.gov/articles/PMC10112396 `[full text]`
19. Whitworth, B. (2024). *Shadowing for pronunciation: a systematic review*. MSc thesis, University of Oxford. https://ora.ox.ac.uk/objects/uuid:3104cae1-3a6b-400a-b173-de44384238d2 `[abstract only]`
20. Web platform: blink-dev "Intent to Ship: On-device Web Speech API" (2025), https://groups.google.com/a/chromium.org/g/blink-dev/c/VNOok2dbmHM `[full text]`; Chrome AI dev-preview thread (August 2025), https://groups.google.com/a/chromium.org/g/chrome-ai-dev-preview-discuss/c/Rlyc2uAsFCY `[full text]`; Mozilla dev-platform intent (September–October 2026), https://groups.google.com/a/mozilla.org/g/dev-platform/c/6f4l8P9hO6o `[full text]`; MDN processLocally, https://developer.mozilla.org/docs/Web/API/SpeechRecognition/processLocally `[full text, compat table missing]`; caniuse, https://caniuse.com/mdn-api_speechrecognition_install_static_options_parameter_options_processlocally_parameter `[full text]`; Microsoft Learn, Speech recognition API in Edge (updated 2026-11-23), https://learn.microsoft.com/en-us/microsoft-edge/web-platform/speech-recognition-api `[full text]`; Apple Developer Forums thread 690575, https://developer.apple.com/forums/thread/690575 `[full text, user posts]`; OfflineTTS (2026), https://offlinetts.com/blog/browser-speech-recognition-whisper-comparison/ `[full text, vendor blog]`.
21. App listings (App Store): Memorize By Heart https://apps.apple.com/us/app/memorize-by-heart-learn-texts/id1436935583 ; Scripture Typer https://apps.apple.com/us/app/bible-memory-scripture-typer/id496790833 ; MemoCoach https://apps.apple.com/us/app/memorize-lines-by-heart-memy/id1220188894 ; Kage Japanese Shadowing https://apps.apple.com/pl/app/id6764762161 ; MediaDict https://apps.apple.com/us/app/mediadict/id851485894 `[full text of listings]`. Name checks: Podwise episode page https://podwise.ai/episodes/7906653 `[abstract only]`; Teletype digest https://teletype.in/@bookstud/V8DGjbm7fmM `[full text]`.
22. Via other notes in this folder: Sala et al. 2019; Pan & Rickard 2018; Simons et al. 2016; Melby-Lervåg & Hulme 2013 `[secondary: via R1]`; production effect and talker variability `[secondary: via R2]`; Whisper round-trip checks `[secondary: via R8, hands-on there]`; Web Speech absence in Android WebView `[secondary: via R4]`.

## Appendix A — Source extracts (written while reading)

### A1. Von Neumann's verbatim recall: Goldstine's account — Goldstine, H. H. (1972). *The Computer from Pascal to von Neumann*, Princeton University Press, p. 167 `[secondary: via Edwards, J. R. (2012), "An early history of computing at Princeton", Princeton Alumni Weekly, 4 April 2012, which block-quotes p. 167]`
- Goldstine (von Neumann's collaborator on the IAS computer) wrote that von Neumann seemed able, after reading a book or article once, to quote it back word for word, even years later. Goldstine says he tested this by asking how *A Tale of Two Cities* began; von Neumann recited the first chapter without pause until asked to stop after 10–15 minutes.
- What this is: one anecdote from a colleague, about a novel that von Neumann may have read many times (the account does not say how often or when he read it). It describes an outcome, not a method. No training procedure is described.
- Search for a method under the name: WebSearch for "von Neumann" memory training technique verbatim recall method (2026-12-16) returned only generic memory-training pages (mnemonics blogs, a 2017 Stanford news item on memory-athlete training), none using the name. See Q1.

### A2. Elicited imitation as a proficiency measure — Kostromitina, M., & Plonsky, L. (2022, online 2021). Elicited imitation tasks as a measure of L2 proficiency: A meta-analysis. *Studies in Second Language Acquisition* (Methods Forum), Cambridge University Press `[abstract only; the Cambridge page shows the abstract; full text is paywalled]`
- 46 reports, 60 independent effect sizes. Elicited imitation (EI: hear a sentence, repeat it exactly) correlated r = .66 on average with other L2 proficiency measures. Longer stimuli went with stronger correlations. Other moderators exist but are not named in the abstract.
- Earlier meta-analysis: Yan, Maeda, Lv & Ginther (2016), Language Testing, "Elicited imitation as a measure of second language proficiency: A narrative review and meta-analysis" `[citation only: British Library catalogue entry in search results; not opened]`.
- Design relevance: immediate verbatim repetition of L2 sentences is largely a measure of L2 knowledge, which is why it predicts proficiency; longer sentences exceed raw rote span and force reliance on language knowledge (see A-sentence recall entries below).

### A3. Shadowing for pronunciation — Whitworth, B. (2024). *Shadowing for pronunciation: a systematic review*. MSc thesis, University of Oxford (supervisor H. Rose) `[abstract only, ORA record]`
- 44 studies, six databases, narrative synthesis (no pooled effect size). Shadowing training improved comprehensibility, intelligibility, accentedness, fluency and prosody; segmental control evidence inconclusive. Learners tend to rate shadowing as enjoyable and effective. Weaknesses flagged: over-reliance on controlled speaking tasks; perception data mostly from surveys.
- A master's thesis, not peer reviewed; useful as a map of the literature, weak as evidence.

### A4. Incidental verbatim memory for language — Gurevich, O., Johnson, M. A., & Goldberg, A. E. (2010). Incidental verbatim memory for language. *Language and Cognition* 2(1):45–78, doi 10.1515/langcog.2010.003 `[abstract only, via the author's publication page]`
- Five experiments. Listeners heard 300-word non-interactive stories once, with no memory test announced. They recognised and recalled full sentences above chance, and this held with lexical content and gist controlled.
- Experiment 5: after six days, when asked to describe scenes (not to recall anything), participants reproduced sentences they had heard. Verbatim traces of language heard once can come back unbidden.
- Design relevance: verbatim memory is not only the product of deliberate rote rehearsal; a weak verbatim trace forms incidentally and can be reused spontaneously. This fits the app's "organic" aim (memory that comes back by itself) and suggests measuring unprompted reuse of exact wording, not only prompted recitation. Sample sizes and rates not seen.

### A5. The sentence advantage in immediate recall — Allen, R. J., Hitch, G. J., & Baddeley, A. D. (2018). Exploring the sentence advantage in working memory: Insights from serial recall and recognition. *Quarterly Journal of Experimental Psychology* `[full text, accepted manuscript on White Rose]`
- Background stated by the authors: immediate span is about 5 unrelated words but around 15 words in a sentence, because sentences allow chunking through long-term language knowledge. Potter & Lombardi's regeneration account: sentences are held mainly as meaning and the wording is regenerated from recently activated words at recall `[secondary: via Allen 2018]`.
- Four experiments (N = 20, 20, 20, 22; native English speakers; auditory and visual): serial recall order errors .19 vs .32 (Exp 1) and .10 vs .25 (Exp 3) for sentences vs word lists; recall effect d ≈ 2.0; recognition effect much smaller (d ≈ 0.2–0.8, depending on method). Earlier work (Baddeley, Hitch & Allen 2009) found concurrent tasks hurt sentences and lists equally (attention-demanding load the most, then articulatory suppression, then visual load) `[secondary: via Allen 2018]`.
- Conclusion: sentence structure helps at encoding, storage and retrieval; the advantage is an automatic consequence of long-term language structure.
- Design relevance: (1) In L2, the size of a learner's sentence advantage is a direct read-out of how much of the language has become long-term chunks; this is the mechanism behind elicited imitation's validity (A2). (2) Verbatim span for meaningful language is mostly long-term memory doing working-memory's job, so "verbatim training" in a language trains the language, not a span. (3) Paraphrase errors in recall are diagnostic: they show meaning was kept and form was regenerated.

### A6. Actors' line learning and "active experiencing" — Noice, H., & Noice, T. (2006). What studies of actors and acting can tell us about memory and cognitive functioning. *Current Directions in Psychological Science* 15(1):14–18 `[full text, course-hosted copy]`
- Protocol analyses of more than 100 actors: they rarely learn lines by rote; they work out meaning, the character's goals in each "beat", and tie the words to those goals. Verbatim recall comes out of that analysis.
- Undergraduates without acting training: the actors' analytic questioning taught on its own did worse than plain memorisation (33% vs 57% retention); told to focus on conveying meaning to a real or imagined listener ("active experiencing", AE), they did better than memorisers (60% vs 50%), "replicated with various populations and materials". Adding meaningful movement to AE gave the highest recall (values only in a figure). Sample sizes and delays not given in this review.
- Older adults (65–90), four-week theatre training vs art-appreciation and no-treatment controls: gains in word recall and problem solving, marginal working-memory gain, quality of life up; gains persisted 4 months. No effect sizes or Ns in the review. Authors attribute the gains to general mental stimulation (training not aimed at the tests).
- Design relevance: verbatim memory can be produced by meaning-first, communicative processing, without rote and without mnemonic devices: an organic route. The analytic route works only when it ends in actually communicating the words (generation for a listener), not as analysis alone.

### A7. Reading-listening integrated dictation — Miao, H. (2021). Effects of reading-listening integrated dictation on Chinese EFL students' listening performance. *Chinese Journal of Applied Linguistics* 44(3):417–429, doi 10.1515/CJAL-2021-0026 `[abstract only]`
- Two groups of first-year EFL students, counterbalanced: traditional listening-only dictation vs dictation in which listening continues a text first read. The integrated version gave larger listening gains, moderated by text difficulty; students reported more confidence and interest. Ns and effect sizes not visible.
- Design relevance: dictation with a reading lead-in (context first, then exact transcription) beat plain dictation in one small study: a weak but direct hint for "gist first, then exact form".

### A8. Memorising *Paradise Lost* without mnemonic devices — Seamon, J. G., Punjabi, P. V., & Busch, E. A. (2010). Memorising Milton's *Paradise Lost*: A study of a septuagenarian exceptional memoriser. *Memory* 18(5):498–503, doi 10.1080/09658211003781522 `[full text, hosted copy]`
- One man (JB) began at 58 and memorised all 12 books (10,565 lines, over 60,000 words), about one hour a day for roughly 9 years (3,000–4,000 hours by his estimate). Method: chunks of seven lines, his rule "do as little as you can as often as you can", repetition and performance, and a focus on meaning (knowing the story deeply enough to tell it). The authors say he used no mnemonic techniques.
- Test at 73 (unannounced): 24 trials, each giving two lines and asking for the next ten verbatim. Proportion of words correct .88 overall; opening cues .98 (sequential) and .92 (random); middle-of-book cues .73 and .90; least-practised books weak (.42 and .24). Commission errors 1.42 words per 10 lines; extra cues needed on 13 of 24 trials (mean 3.5 words). Live performance .97–.98.
- No controls and no standard memory tests; his everyday memory was described as normal for his age (self-report). The authors conclude that exceptional memorisers are "made, not born", but improvement over time was not measured.
- Design relevance: a documented, organic route to very large verbatim memory: small chunks, frequent short sessions, cumulative review, meaning-first performance. It also shows the main weakness: mid-text entry points and less-reviewed sections decay; a trainer should cue from random positions and schedule weak sections.

### A9. Diminishing-cues retrieval practice — Fiechter, J. L., & Benjamin, A. S. (2018). Diminishing-cues retrieval practice: A memory-enhancing technique that works when regular testing doesn't. *Psychonomic Bulletin & Review* 25:1868–1876, doi 10.3758/s13423-017-1366-9 `[full text]`
- Method: the full target is shown first; on later practice rounds letters are removed (e.g. one letter per round over six rounds) until the learner produces the whole word. Materials: word pairs only (English–Iñupiaq, low-association English pairs, Swahili–English). Online samples of 60–184 per experiment; tests after 10 min, 24 h or 1 week.
- No feedback, low initial retrievability (~25%): plain retrieval practice (.27) did not beat restudy (.31); diminishing cues (.39) beat both (d = 0.51 vs retrieval practice, d = 0.37 vs restudy). Higher retrievability (~66%): diminishing cues .68 vs retrieval .61 vs restudy .56. With feedback after each try: retrieval practice (.39) and diminishing cues (.36) both beat restudy (.26) and did not differ.
- Authors' explanation: plain testing fails when retrieval is too hard; fading cues keep success high while the task stays effortful. Feedback after failure equalises the methods.
- Design relevance: the evidence base for "cue fading" in verbatim training. Fading should be adaptive to success, and its advantage matters most when feedback is absent or weak. Not yet tested on prose or on exact wording of sentences (my reading: an open, testable extension).

### A10. Accumulating vs diminishing cues — Finley, J. R., Benjamin, A. S., Hays, M. J., Bjork, R. A., & Kornell, N. (2011). Benefits of accumulating versus diminishing cues in recall. *Journal of Memory and Language* 64:289–298 `[full text, lab copy]`
- 12 English–Iñupiaq pairs, 6 practice trials each, final cued recall after a 10-minute distractor; N = 80 per experiment, within subjects.
- No feedback: diminishing cues .40 vs accumulating cues .25 vs study-only .29; diminishing cues gave twice the successful practice retrievals (11.5 vs 5.8). With 4 s of feedback after every trial: diminishing .58, accumulating .51 (marginal difference), study-only .40.
- Authors: each effortful accumulating-cue success may be more potent, but diminishing cues win on number of successes. Longer delays untested.
- Design relevance: start full, then fade (not start empty, then add), unless every attempt is followed by feedback. Retention interval only minutes: treat as provisional for days-long retention.

### A11. First-letter cued recall and hypermnesia — Hirsch, M. L., Kliegl, O., & Bäuml, K.-H. T. (2026). Boosting hypermnesia with a cued-recall test format. *Memory & Cognition*, doi 10.3758/s13421-026-01910-5 `[full text, repository PDF]`
- Hypermnesia = net recall gains across repeated tests without feedback. Lists of 15 items; three recall cycles. A time-constrained initial-letter cued recall test (each item's initial letter shown for 6 s, in random order) produced larger hypermnesia than free recall: +15.3 points in Exp 1 (N = 44), +10.1 points after 24 h in Exp 3 (ILCR η²p = .44 vs free recall .14; N = 88). Removing the order and timing constraints (all letters shown at once, 90 s) removed the advantage (3.0 vs 2.0 points; Exp 4).
- Longer delay increased hypermnesia mainly by reducing item losses (fits a retrieval-practice account, not directly tested).
- Design relevance: repeated recall attempts without showing the answer recover items that the first attempt missed; first-letter cues presented one at a time, under a gentle time limit, amplify this. A "second pass before feedback" is cheap to build. Word lists only, not text.

### A12. Perceptual chunks in speech — Gilbert, A. C., Boucher, V. J., & Jemel, B. (2014). Perceptual chunking and its effect on memory in speech processing: ERP and behavioral evidence. *Frontiers in Psychology* 5:220 `[full text via PMC]`
- 16 French speakers, nine-word utterances whose timing created groups of three or four syllables; recognition of a probe word with EEG. Accuracy 92–96% (ceiling); four-syllable groups gave a larger N400 than three-syllable groups; targets in the first group were recognised faster (RT and P300 latency).
- Authors: listeners chunk speech into temporal groups that rarely exceed about four items; chunks appear to be stored and scanned in serial order.
- Design relevance (my inference): present and score heard passages by rhythm groups of about 3–4 words/units, and grow length by adding groups rather than raw words. Behavioural effect on recall not shown here (ceiling); treat as a mechanism hint.

### A13. Restudy plus one self-test for briefly encountered facts — Ashby, S. R., & Zeithamova, D. (2023). A combination of restudy and retrieval practice maximizes retention of briefly encountered facts. *Frontiers in Cognition* 2:1258955 `[full text, first ~82%]`
- Single factual sentences (one keyword blanked at test), three brief encounters each (study S or covert self-test T without feedback); N = 65 (2-day delay) and 71 (7-day delay). Delayed recall: SST 60% vs about 50% for SSS and STT; STS and SST equal at delay (60%), STS better immediately (70% vs 63%, d = 0.50). Testing improved judgement of what was not yet learned.
- Not verbatim text, but relevant to the first exposures of a passage: when each exposure is brief, one or two exposures before the first attempt beat testing from the start, and testing without feedback is not automatically superior. Consistent with A9/A10: retrieval needs enough initial success.

### A14. Fuzzy-trace theory on verbatim vs gist — Helm, R. K., & Reyna, V. F. (2023). Fuzzy trace theory. In R. H. Logie et al. (Eds.), *Memory in Science for Society*, Oxford University Press, doi 10.1093/oso/9780192849069.003.0005 `[full text, ~96%]`
- Verbatim (surface form) and gist (meaning) are encoded, stored and retrieved separately; their relation depends on conditions (independent after a short delay; negative when a verbatim test is immediate after repeated verbatim study; positive after about a week).
- "Verbatim memory is less stable than gist memory" (Helm & Reyna 2023): people fall back on gist as verbatim fades. Verbatim memory protects against meaning-consistent false memories. Reliance on gist increases with age, experience and expertise. Tasks push people toward verbatim processing when the material is meaningless or the options share the same gist.
- Design relevance: (1) exact-wording memory needs its own retrieval practice; meaning-level practice will not keep it. (2) Fast verbatim decay means spaced verbatim reviews must start soon after learning. (3) Scoring should separate verbatim accuracy from gist accuracy; they are different traces, and a gist-correct paraphrase is real memory of a different kind. (4) Gist-consistent intrusions are the expected error; training exact wording can be framed as learning to reject plausible paraphrases (a recollection-rejection skill), my inference.

### A15. Hebb repetition learning as word-form learning — Norris, D., Page, M. P. A., & Hall, J. (2018). Learning nonwords: the Hebb repetition effect as a model of word learning. *Memory* (doi prefix 10.1080/09658211; journal inferred) `[full text via PMC]`
- Hebb effect: in immediate serial recall, a sequence repeated every few trials among new sequences is gradually learned, while new lists show no improvement. Here 19 analysed participants; two Hebb lists each repeated 8 times, every 6 trials; learning for syllable lists (t(18) = 6.77) and for the same syllables spoken as one nonword (t(18) = 3.70); filler lists flat.
- Cited background: Hebb-list memory has lasted at least three months; earlier work found learning even at a 12-trial spacing `[secondary: via Norris 2018]`. Awareness not reported in this paper.
- Design relevance: Hebb learning is a lab model of verbatim learning by repeated short-term reproduction, which is exactly what "hear it, say it back" practice does. An under-tested bet: hide a repeated passage among new ones in the immediate-reproduction exercise and measure its unannounced long-term gain (organic verbatim learning without intent to memorise). 

### A16. Text memorisation and L2 writing — Wang, Q. (2023). Text memorization: An effective strategy to improve Chinese EFL learners' argumentative writing proficiency. *Frontiers in Psychology* 14:1126194, doi 10.3389/fpsyg.2023.1126194 `[full text via PMC]`
- One class, no control group (N = 33 English majors), nine weeks: seven model essays, one per week, each followed a week later by a verbatim-recall test; students chose their own methods (reading aloud, repetition, outlining, sentence analysis, translation, review). Writing on a new prompt rose from 10.64 to 12.21 (t(32) = −3.88; no effect size; two raters with r = .64–.67); memorisation scores correlated r = .63 with the post-test.
- Cited tradition: Ding (2007), Dai & Ding (2010), Yu (2013, speaking gains reported), Harris (2015) `[secondary: via Wang 2023]`.
- Weak design (no control, teacher-researcher, low rater agreement). It shows the claim exists and that learners report reusing memorised phrases; it does not show causation.

### A17. Why span training fails to transfer: the cognitive-routine account — Gathercole, S. E., Dunning, D. L., Holmes, J., & Norris, D. (2019). Working memory training involves learning new skills. *Journal of Memory and Language* 105:19–42 `[full text via PMC, first ~34%: framework, meta-analysis tables]`
- Claim: training transfers only when it builds a new complex routine, and then only to tasks with the same structure: "they can only be applied to other similarly-structured tasks" (Gathercole et al. 2019). Tasks run by well-established systems (verbal serial recall) leave little room for new routines, so little transfer.
- Meta-analysis of RCTs: 113 trained/untrained task pairs, mean d = 0.42. Transfer within the same paradigm: serial recall d = 0.45 (16 studies), verbal serial recall d = 0.51, visuo-spatial serial recall d = 1.05, backward span d = 0.72; complex span d = 0.32. Transfer weaker for verbal than visuo-spatial serial recall. Re-analysis of Cogmed data: transfer only to tasks sharing the new routine's properties. Children with higher fluid ability transferred more.
- Design relevance: practising "hear it, say it back" will mainly improve that task and its look-alikes (immediate verbatim reproduction of new material), largely through task strategies and, in L2, language knowledge. It will not raise a general capacity. Any claim of transfer needs probes that are structurally different from the trained task.

### A18. Chrome's on-device Web Speech API: Intent to Ship (blink-dev thread, January–June 2025) `[full text of the thread page]`
- Initially desktop only (Windows, Mac, Linux; ChromeOS to follow; Android not listed). Each language pack about 60 MB. Purpose: lets sites ensure that neither audio nor transcript goes to a third-party service; downloading a language pack needs user consent through the same UI as on-device translation. The thread's API names (`onDeviceWebSpeechAvailable`, `installOnDeviceSpeechRecognition`, mode "ondevice-only") were later replaced by `processLocally`, `available()` and `install()` (see A19–A21). Approved by API owners May–June 2025; a Mozilla engineer had called an earlier version premature (February 2025). Languages not listed in the thread.

### A19. MDN: `SpeechRecognition.processLocally` `[full text of the page; compatibility table not rendered by the fetch tool]`
- `processLocally = true`: recognition "must be done locally"; `false` (the default): "the user agent can choose whether to do the processing locally or remotely". Static methods `available()` and `install()` exist.

### A20. caniuse: `install()` with `processLocally` `[full text of the support table, retrieved 2026-12-15 copy]`
- Supported: Chrome 139+, Edge 139+, Opera 123+, Firefox 160+. caniuse also lists versions not yet released; by my estimate of the four-week cycle `[bg]`, Firefox 160+ is not in release as of mid-December 2026. Not supported: Safari (desktop and iOS, through 27.x), Chrome for Android (159), Samsung Internet. Global usage of the sub-feature about 27%.

### A21. Microsoft Learn: Speech recognition API in Edge (updated 2026-11-23) `[full text]`
- Edge's local model (Canary/Dev 150+, behind a flag) keeps speech on the device ("never leaves the device") and works offline after the first model download. On-device languages listed: en-US, de-DE, it-IT, pt-PT, es-ES, ko-KR; **Japanese and Russian not listed**. API: `processLocally`, `SpeechRecognition.available({langs, processLocally})` returning "available", "downloadable" or "downloading", and `SpeechRecognition.install(...)`.

### A22. Name check: a 2025 memory-training podcast episode (Podwise page for a September 2025 episode of a mnemonics podcast) `[abstract only: episode summary]`
- Covers mnemonics (peg systems, memory palace, first-letter mnemonics, linking) and focus drills; no mention of von Neumann or of a "Neumann" method. Listed only as evidence that the obvious popular sources do not use the name.

### A23. Chrome AI developer-preview thread: on-device speech recognition with the Web Speech API (August 2025) `[full text of the thread page]`
- A Chrome developer-relations reply: on-device recognition is supported from Chrome 139. Works on Macs; on ChromeOS en-US returned "language-not-supported" and on-device Web Speech was then disabled on ChromeOS (19 August 2025) because the implementation was incomplete.
- The on-device engine is SODA (Speech On-Device API), the component behind Live Caption; installed language packs show under chrome://components, and languages are added through the Live Caption settings. My inference: Chrome's on-device languages are the Live Caption languages; whether Japanese and Russian are among them for Web Speech was not stated, so the app must ask `available()` at run time.

### A24. Mozilla dev-platform: Intent to prototype and ship Web Speech SpeechRecognition (on device) (posted 16 September 2026; ship decision 12 October 2026) `[full text of the thread page]`
- "A strictly on device implementation" of SpeechRecognition (Mozilla's intent); Mozilla intends to ship it in Firefox 161 on all desktop platforms; Android tracked separately (hardware acceleration needed). Engine, languages and model size not stated. caniuse lists `install()` with `processLocally` from Firefox 160 (A20), probably counting pre-release builds.

### A25. Apple Developer Forums thread 690575: how Safari's Web Speech recognition handles voice data `[full text; user posts only, no Apple reply, undated]`
- Users report that Safari's SpeechRecognition requires Siri to be enabled; one user asserts, without a source, that there is no on-device recognition and that all of it goes through Siri. No official statement found. Treat Safari recognition as possibly server-based until Apple documents otherwise.

### A26. Name check in Russian: a Russian-language memory-techniques digest on Teletype (2022) `[full text]`
- Covers associations, chains, substitute words, phonetic number codes and peg systems; no mention of von Neumann. A WebSearch in Russian for a "von Neumann method" of memory training with word-for-word retelling (2026-12-16) returned only general mnemonics books and articles.

### A27. Browser speech recognition landscape (vendor blog) — OfflineTTS Editorial Team (2026, 28 April; updated 1 August). Browser Speech Recognition in 2026: Whisper and the STT Landscape `[full text; a vendor blog, no measurements of its own on phones]`
- Whisper through transformers.js (onnxruntime-web, WebGPU or WASM): 99 languages, downloads 40 MB (tiny) to 3 GB; real-time factor on WebGPU 10–15× (tiny), 5–8× (base), 2–4× (small). whisper.cpp WASM has no GPU acceleration. Moonshine (6–61 MB) and Distil-Whisper are English only. WebGPU: "Safari: not supported as of 2026" (per the blog; relevant to iPhones), Chrome/Edge 113+, Firefox experimental.
- No accuracy figures for Japanese or Russian. In-project data point: R8 ran Whisper small (faster-whisper, int8) in the build container and found Japanese sentences and questions transcribed with zero kana error for good voices, while single short words were unreliable `[secondary: via R8 section 4, hands-on]`.

### A28. Automated scoring of a written elicited-imitation test (German) — Chifligarov, M., Laâguidi, J., Schellenberg, M., Dill, A., Timukova, A., Drackert, A., & Laarmann-Quante, R. (2025). Automated scoring of a German written elicited imitation test. *Proceedings of the 20th Workshop on Innovative Use of NLP for Building Educational Applications (BEA 2025)*, ACL, pp. 237–247 `[full text, ACL preview PDF]`
- 195 learners (47 first languages; Russian, Turkish, English, Spanish most common), 20 items, 3,900 responses; human 0–4 rubric adapted from Ortega et al. (2002), weighting grammar errors more than lexical ones; three raters, κ ≈ .986.
- Rule-based scorer (spaCy; Damerau-Levenshtein alignment with edit distance ≤ 3 for typos; >30% dependency loss = structural deviation; sentence-embedding cosine ≥ .987 for meaning kept) vs fine-tuned DistilBERT. Quadratic weighted kappa with humans: rule-based .87 overall and .87 on unseen items; weighted DistilBERT .87 overall, .94 on seen items, .83 on unseen.
- Rubric details useful for Machi: the lowest-level deviation sets the score, with downgrades for several same-level errors; near-synonym substitutions score 3 of 4; the rule-based scorer struggled to judge whether a substitution kept meaning and over-credited real-word typos.

### A29. Automating the scoring of spoken elicited imitation — Lonsdale, D., & Christensen, C. (≈2011). Automating the scoring of elicited imitation tests. Brigham Young University; symposium paper hosted by the University of Edinburgh `[full text]`
- English EI, over 1,200 learners and 175,000 responses; Sphinx4 ASR with forced alignment to the known target sentence; graded 0–4. Correlation of ASR scores with human scores "greater than 0.9" (metric not given). In a simulated adaptive test, ASR-based decisions matched human-based ones less well (77.0%, best method 89.1%, vs 95.7%). Authors judge accented speech "very tractable" because the target sentence is known.
- Design relevance: when the target is known, recognition can be biased toward it (forced alignment), which makes scoring of accented L2 speech much easier than open transcription; but it can also over-credit (the recogniser "hears" the target). The Web Speech API offers no forced alignment; on-device engines vary.

### A30. Memorize By Heart (App Store listing, retrieved 2026-11 copy) `[full text of the listing]`
- Pasted text; progressive removal of letters and words; type first letters; fill-in-the-blank; unscramble; multiple choice; type from memory; recite (a "Speak" game with speech-to-text, apparently limited); text-to-speech with "Natural Voices"; own-voice recording; spaced-repetition reminders; 27 languages including Japanese and Russian. Freemium (USD 4.99/month, 19.99/year, 49.99 lifetime); 4.8 stars from 2.5K ratings. Science claims without sources.

### A31. Bible Memory: Scripture Typer (App Store listing, retrieved 2026-12 copy) `[full text of the listing]`
- Three guided steps from learning a verse to recalling it; type first letters (with a forgiving keyboard) or every word; flash cards; speech recognition for reciting aloud (paid tier); own audio recording; review schedule with heat maps of trouble spots; badges, ranks, **streaks and streak notifications**; groups for churches, families and friends; shareable progress videos. 4.8 stars from 34K ratings. Paid tiers and an AI study add-on.

### A32. MemoCoach / "Memorize lines" (App Store listing, retrieved 2026-12 copy) `[full text of the listing]`
- For actors, singers, speakers and students: read aloud, hide a few words, repeat, hide more until the full text is recited; "10+ memorization methods" (hide words, lines, first letters); actors can practise only their own lines; imports PDF, TXT, RTF, HTML. English only. 4.6 stars from 2.6K ratings. No speech checking or review scheduling mentioned.

### A33. Kage Japanese Shadowing (App Store listing, version 2.2.1 of 30 November, year not shown) and MediaDict (App Store listing) `[full text of both listings]`
- Kage: short curated Japanese texts by JLPT level (N5–N1), scrolling text while shadowing, voice recording, "pronunciation scoring", AI scenario conversations, saved-word flashcards; no spaced repetition or game layer described; subscription.
- MediaDict: dictation from YouTube or one's own video with subtitles (arrange words, or type character by character), "RewindSub" (subtitles hidden, shown only on rewind), a repeat player for shadowing, speech recognition for phrases; paid; scoring not described.
