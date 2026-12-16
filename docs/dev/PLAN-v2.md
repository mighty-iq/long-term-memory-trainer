# PLAN v2 — Machi grows districts (draft for the owner's go)

Status: draft, 2026-12-16. Research: `docs/research/R9-verbatim-memory.md` (verbatim memory), `R10-learn-from-pasted-content.md` (learning any material), `R11-llm-integration.md` (models, keys, speech synthesis), `R12-russian.md` (Russian), `R13-multitrack-code-map.md` (code), `R0-lead-checks.md` (claude.ai runtime). Decisions go to `DECISIONS.md`; deferred items to `PLAN-v2.1.md` or later backlogs.

## 0. Priorities

1. The standing bar holds for every district: memory that comes back by itself, difficulty at the edge, plateau changes with a stated reason, transfer by portfolio, measurement that shows a real gain within weeks, a two-minute start, no streaks.
2. The owner's request (2026-12-16, paraphrased; words in BRIEF.md): more languages, Russian first, as one branch; a second branch where players paste any material and the app helps them learn it; a language model where it makes this good, possibly through an API key; verbatim training of the kind the owner calls "Neumann" (reproduce word for word after hearing or reading), improved where we can.
3. Research decides form and dose. Where it overrules a hunch, §13 says so.

## 1. Concept

Machi becomes a memory town with districts: one per language (Japanese now, Russian next) and one for anything a player pastes in (the Shelf). Every district runs on the same engine: things come back at spaced times, in a new form or context each time, until they come back without help a week later. A new practice, **Word for word**, trains exact recall the organic way (hear or read, say it back as if telling someone, a second try with fading first letters, the passage returns days later) and works in every district. An optional **AI helper** turns pasted material into checked questions, grades free answers and writes graded stories; without it every feature still works, and nothing leaves the device.

## 2. Structure for players

- **One town, several districts.** The town map shows each district; each lights its own buildings from its own memory events. One points ledger and one level across districts (points stay memory-only). The tabs stay Today / Town / Play / You.
- **Today** builds one session across the districts the player follows, weighted by what is due; a session can also be one district only (a switch on Today).
- **Play** lists exercises by district, plus Word for word and the Shelf.
- **Adding a district** is one card on You → Districts: Japanese (v1 progress becomes this district without loss), Russian, the Shelf.

## 3. Word for word (the owner's "Neumann" training)

What the name refers to: no documented method of that name was found. It points to accounts of John von Neumann's word-for-word recall after one reading (R9 §Q1). The exercise itself is well studied as sentence repetition (elicited imitation), dictation, shadowing and recitation (R9). Machi names it for what it does and says where the idea comes from.

Our changes to plain repetition (each from R9; strength in brackets):
- **The target is long-term:** immediate reproduction is the first step; a passage counts as known only after exact, cue-free reproduction at least 7 days after the last exposure (principle strong; schedule is ours).
- **Fading cues:** full text → first letters of every word → first letter of each chunk → none, faded by measured success (word-pair studies; prose untested).
- **Second try before feedback:** missed chunks get their first letters one at a time under a gentle limit (2026 study, +10–15 points on words).
- **Meaning first, framed as telling someone** ("Tell the baker what Hana said"); no long analysis questions (actor studies, small).
- **Two scores:** meaning kept and wording kept, shown separately; the comparison marks exact words, near misses (wrong ending, kana slip), omissions, insertions and order.
- **New bet 1, hidden repeats:** some passages recur unannounced among new ones; their learning slope is an in-session index of organic verbatim learning, with a surprise recall days later (Hebb learning).
- **New bet 2, paraphrase rejection:** "Which one is word for word?" between the original and plausible paraphrases, as a trainer and as a probe (fuzzy-trace theory; untested as a trainer).
- **Voice variability** across reviews of the same passage (untested for verbatim; supported for perception).

Difficulty (one dimension stepped at a time, in rotation; first-try target 70–85 % exact words, our reasoning): length in phrase groups, exposures (2 → 1), delay (0 s → filled 3–10 s → end of block → next session → 7+ days), interference, cue level, speech rate, voice, input and output mode, unknown words, syntax.

Where it runs: Japanese and Russian sentences and story lines (input in kana via the existing romaji matcher, or word tiles for beginners), and exact lines from the Shelf (typed; first letters only as a quick check). Spoken answers only through on-device recognition (Chrome desktop) or claude.ai dictation; typed is the default. Speech scores never feed measurement.

## 4. The Shelf (learn anything you paste)

Input: paste text; open .txt, .md, PDF (pdf.js, main-thread mode; Apache-2.0) and DOCX (mammoth; BSD-2); pasted web pages through Readability (Apache-2.0). Text is NFKC-normalised. No OCR.

Processing (on the device; with or without AI):
1. **Split** into sections and knowledge units (ideas, exact lines, terms, procedures). The player can mark any line "learn word for word".
2. **First encounter:** 2–3 questions before reading (prequestions), the passage, free recall of what stuck, feedback that quotes the source (R10 Q1).
3. **Rotating forms:** each idea gets recall, reverse, multiple choice with wrong options from the player's other topics, apply to a new case, explain, predict, compare, what comes next. No wording repeats in its first 5 reviews; at least 3 forms are used (R10; Pan & Rickard 2018 read in full; Butler 2017 abstract only).
4. **Organic criterion for an idea:** answered without hints in 3 or more forms, one of them an unseen application question, after 7 or more days.
5. **Procedures and technical material:** labelled worked example → fill a missing step → new problems → mixed "which method fits?" (recall of solved problems does not transfer; R10 Q1).
6. **Interleaving** across the player's own sources, weighted toward ideas the player confuses (detected automatically: new).
7. **Ask it:** the player writes questions too; generating questions helped about as much as answering them (one study).
8. **The AI never answers before the player has tried** (a field experiment found unguarded help lowered unaided scores).

Without AI: free recall scored against the passage, cloze of salient terms, put-the-steps-in-order, first-letter and verbatim recall, player-made questions, self-grading with the answer shown (R11 §5.3).

## 5. Russian district (v2.1 if the release is split; see decisions)

- **Content (build time):** OpenRussian dictionary export (CC BY-SA 4.0; 59k lemmas with stress and glosses; homograph glosses split by hand), word order from wordfreq (CC BY-SA 4.0), lemmas and tags checked with pymorphy3 (MIT; dictionary licence to verify), stress from Silero Stress (MIT, runs offline): a stress mark is shown only where both sources agree, the rest hand-checked (R12 §2). Sentences and stories written for Machi, then an independent native-level review of every line and blind readers, as for Japanese.
- **Exercises:** Cyrillic reading in 1–2 sessions (letters like English, false friends В Е Н Р С У Х, new shapes, signs; lookalike sets ш/щ, и/й, ь/ъ, е/ё); stress pairs in Ear (paradigm pairs such as ру́ки/руки́, до́ма/дома́, plus word pairs за́мок/замо́к); hard/soft consonants and ы/и; about 42 grammar points in five stages ordered by measured frequency (genitive and the past tense early; R12 §1.3, §4); graded stories with stress marks fading; Word for word; the Weekly Cup per language.
- **Voices:** Supertonic 3 (already used for Japanese sentences; reads Russian reliably in a recogniser round trip; whether it obeys stress marks is unverified) for words, sentences and stories, with the recogniser gate. For trustworthy stress pairs, Silero v5 CIS base (MIT) with exact stress marks, if the owner allows one download host (decision 4).
- **Parity with Japanese (the acceptance check for the Russian release):** about 1,500 words with stress marks and their most frequent forms, 60+ main stories plus echo stories, about 70 Ear pairs, about 42 grammar points, Word for word, a held-out Russian word probe and the Weekly Cup, with the same native-level review of every line, blind readers and fresh-player tests. What differs is what the languages differ in: no kana, kanji or pitch accent; instead stress, case endings and verb aspect, each with its own practice.

## 6. AI helper (optional, off by default)

Routes, detected automatically, cheapest to set up first (R11 §5.1): none (default) → inside claude.ai, Claude through the player's own plan with no key → Chrome's built-in model on capable desktops (English and Japanese only) → the player's own key: Anthropic (a small model for grading and explaining, a mid model for items and stories; direct browser calls supported), OpenRouter (log in, capped key), Gemini (adults only: its terms say 18+; free tier data may be used by Google), any OpenAI-compatible endpoint including Ollama and LM Studio.

Tasks, each a declared record (prompt, JSON schema, token cap, validator, fallback):
- **Item maker:** questions only from the player's text; every item carries a supporting quote that must occur in the text; rule checks; an independent second pass answers each item; generate 2–3× and keep the best; "this item is wrong" in one tap (rewarded); AI items are labelled.
- **Grader:** right / partly / wrong plus the missing idea, combined with the app's own similarity score; the player can overrule in one tap.
- **Story writer** (languages): generate → check locally (level, given words, length) → rewrite flagged words only.
- **Explainer:** explains the diff Machi computed, at the player's level.

Safety and privacy: output is data (schema-forced JSON, validated, rendered as text only, never executed); pasted text is marked as material, never instructions; token caps and a per-session budget; the key stays in memory by default, with an optional "remember" encrypted by a passphrase; keys never enter saves, exports, playtest reports or error logs; a strict content security policy. All project sites of one GitHub account share one origin, which is one more reason not to store keys in plain storage. Turning the helper on shows what leaves the device and asks the player to confirm they are an adult. Typical cost with a paid key: about $1–3 a month for a daily learner (R11 §2; small models alone cost cents).

Reading pasted text aloud: the browser's own voices, ranked, with a test phrase; claude.ai's voice inside claude.ai; otherwise Word for word switches to reading mode for that text.

## 7. Shared engine (R13)

- Track registry; new ids scoped as `<track>/<id>` (Japanese ids unchanged, so v1.1 saves migrate without loss); the batch picker and trial builder injected per track.
- Save schema 3: `tracks: {ja: …}` added by migration; the Shelf in `state.mat` with its own merge rule (by document and item, newest wins, tombstones, variants as a union); the old app keeps refusing a newer schema.
- Generation and model calls run on import or when idle, never inside a session step; variants are stored on the item.
- Log rows get their track from the id; the Cup seed keeps Japanese's exact string and adds the track for new languages; no Cup for private material.
- One offline file holds every district: compact audio packs for both languages, story lines text-only offline, size guard raised from 30 to 45 MiB (GitHub warns at 50 MB). The web build keeps full audio.
- Pooled export v2 adds the track and a release label (fixes the v1.1 gap).

## 8. Measurement

- Per-track meters and probes; Japanese probes unchanged.
- The Shelf: 1 in 4 ideas per source held out and tested against trained ideas with unseen questions at 7 and 28 days; by R10's arithmetic 40–80 ideas show a clear personal gain within 2–4 weeks; a fixed text test written by us, in alternate forms, as the far measure.
- Word for word: a fixed-protocol sentence-recall probe in English with alternate forms (near), the same in the studied language (mid), the paraphrase-rejection probe and the hidden-repeat slope (new bets).
- Personal experiment (optional): fixed vs rotating wording for the Shelf, about 6–8 weeks to a verdict.

## 9. Transfer portfolio (each exercise tagged with one bet)

| Bet | Exercises | Evidence |
|---|---|---|
| Language chunks through sentence repetition | Word for word in a language | strong as a correlate (r = .66 with proficiency); training effect moderate |
| Varied retrieval with the answer held constant | Shelf rotating forms | strong (Pan & Rickard 2018) |
| Worked examples and "which method fits" | Shelf procedures | medium-high |
| Interleaving confusable ideas across your sources | Shelf mixed review | medium; automatic detection is new |
| Hidden repeats (incidental verbatim learning) | Word for word | new bet |
| Paraphrase rejection | Word for word, probe | new bet |
| Meaning-first, communicative reproduction | Word for word | under-tested (actors) |
| Voice variability | Word for word, Ear | perception only |
| Spaced retrieval in stories (v1 bets) | Japanese, Russian | as in v1 |

## 10. Game and look

- One town, districts with their own look: Lantern Town (Japanese, as now), a winter quarter with carved window frames and warm windows (Russian), and a workshop quarter of paper, brass and lamplight (the Shelf). Same type families (Barlow, Baloo 2, Zen Maru Gothic; a Cyrillic-capable display face to choose). Stock patterns avoided: no streak flames, no hearts, no countdowns, no gems or shop, no confetti on every answer, no leaderboards of strangers.
- Memory cards for ideas and exact lines that come back by themselves; quests per district; Word for word personal-best card (shareable, with the Chimera link); Weekly Cup per language.

## 11. Papers not opened, ranked by how much the design leans on them

1. Butler, Black-Maier, Raley & Marsh (2017), varied application questions in retrieval practice — abstract only; rotating forms lean on it (with Pan & Rickard, read in full). Need: effect sizes, number and kind of practice questions, feedback, delay.
2. Agarwal (2019), fact vs higher-order quizzes — abstract only; "application forms from the start" leans on it. Need: effects by quiz type on each final-test type.
3. Kostromitina & Plonsky (2022), elicited-imitation meta-analysis — abstract only. Need: moderators (sentence length, delay, scoring).
4. Gurevich, Johnson & Goldberg (2010), incidental verbatim memory — partial. Need: sample sizes and reproduction rates (hidden-repeat bet).
5. Noice & Noice, actors' line-learning studies — secondary. Need: procedures and effect sizes for "active experiencing".
6. Current Gemini API terms and Anthropic's terms on minors — not reachable from here; the adult confirmation covers both meanwhile.

## 12. Milestones (acceptance check for each)

v2.0 (if split as recommended):
- M1 Track registry, scoped ids, save schema 3 with lossless migration of v1.1 saves (unit tests on real v1.1 save shapes; two-tab merge; old app refuses).
- M2 Word for word in the Japanese district (loop, cues, second try, diff with two scores, schedule, hidden repeats, paraphrase rejection; fresh player plays it within two minutes).
- M3 The Shelf without AI (inputs, split, first encounter, rotating forms, procedures, held-out ideas; 10 open texts round-trip; sims for scheduling).
- M4 AI helper (routes, key handling, item maker with quote and second-pass checks measured on 5 open texts, grader, explainer; injection tests; no key ever in saves or reports).
- M5 Town districts, cards, quests, cards and shares; Today across districts.
- M6 Measurement (held-out ideas, Word for word probes, pooled export v2), guide, reviews, fresh players, release candidate.

v2.1: Russian pipeline (sources, stress agreement, glosses split), sentences and stories with native-level review, voices with gates, Cyrillic, stress pairs, grammar stages, Cup, guide, release.

## 13. Hunches: kept, changed, dropped

- Russian: kept (v2.1 recommended; content pipeline and voices are ready to start).
- Learn anything you paste: kept, as the Shelf, built on rotating forms and held-out ideas rather than fixed cards.
- LLM through an API key: changed to optional and off by default, with several routes (including Claude inside claude.ai with no key) and a fallback for every feature, because the standing data rule and players without keys.
- "Neumann" training: kept and renamed Word for word; changed from immediate repetition to long-term, cue-fading, meaning-first reproduction with two new bets.
- Interleaving and variability (standing): kept; interleaving targets confusable ideas, variability comes from rotating forms and voices.
