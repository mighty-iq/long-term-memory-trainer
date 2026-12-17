# PLAN v2 — Machi grows districts (approved 2026-12-16 21:40 UTC)

Status: draft 2, 2026-12-16, revised after two independent plan reviews (consistency and science; fun and first minutes), then after the owner's answers of 18:38 UTC (no size limit for the offline file; features that really benefit from AI may require it). The owner's go (21:40 UTC) asks for about half of v2.0 first: M1–M3 and a first playable build; the second half follows when the owner says resume. Decisions taken: v2.0 before Russian (decision 2), the name stays Machi (decision 3, recommendation taken), the Russian voice question waits for v2.1 (decision 4). Research: `docs/research/R9-verbatim-memory.md` (verbatim memory), `R10-learn-from-pasted-content.md` (learning any material), `R11-llm-integration.md` (models, keys, speech synthesis), `R12-russian.md` (Russian), `R13-multitrack-code-map.md` (code), `R0-lead-checks.md` (claude.ai runtime). Decisions go to `DECISIONS.md`; deferred items to the next backlog.

## 0. Goals and honest promises

1. The standing bar holds in every district: fun, memory that comes back by itself, difficulty at the edge, plateau changes with a stated reason, transfer by portfolio, measurement that shows a real gain within weeks, a two-minute start, no streaks.
2. The owner's request (2026-12-16, paraphrased; words in BRIEF.md): more languages, Russian first, as one branch; a branch where players paste any material and the app helps them learn it; a language model where it makes this good, possibly through an API key; verbatim training of the kind the owner calls "Neumann", improved where we can. Goals come before feedback.
3. What "long-term memory improvement" can mean, strongest first (plan review A, from R9 and R10):
   - (a) **Much better retention of what you train** (spacing and retrieval practice; high confidence).
   - (b) **Using trained ideas under new questions** (transfer of retrieval practice; medium, needs elaborated feedback and high practice success).
   - (c) **Faster learning of new material in the same domain** (a language you know better; likely, near).
   - (d) **A better general ability to keep unrelated new things** (unproven; expected small).
   Machi aims at (a)–(c) and tests (d). The app and the guide name two readouts in every district: **"Kept because you trained"** and **"Getting better at keeping new things"** (§8).
4. Measurement rule: anything labelled long-term memory has a delay of at least one day; headline checks use 7 days. Immediate reproduction is reported as working memory, never as long-term memory.

## 1. Concept

Machi becomes a memory town with districts: one per language (Japanese now, Russian next) and the Shelf, for anything a player pastes in. Every district runs on the same engine: things come back at spaced times, in a new form or context each time, until they come back without help a week later. **Word for word** trains exact recall the organic way, without memory tricks, in every district. The core practice of every district works without AI. Features that really benefit from a language model may require it (the owner's call, 2026-12-16): varied application questions from pasted text, grading of free answers, explanations and extra stories run only with the **AI helper**, which a player switches on.

## 2. Structure, sessions and time

- **One town, several districts**, visible on the town map; one points ledger and one level (points stay memory-only); one quest board; one weekly challenge board. Tabs stay Today / Town / Play / You; Play filters by district.
- **Sessions run in district segments**, not trial-by-trial mixing across subjects: research supports interleaving for things that can be confused, so mixing happens inside a district (confusable ideas, words, forms), and districts take turns across segments and days. One shared minutes budget.
- **No piles:** no due counts anywhere; each district has a welcome-back round after a break and a "rest" switch; long sources enter as a series.
- **Modes per district on one record** (the default needs no setup): Guided (default), Calm (no time pressure, fewer forms, also for the new parts), Stories first (languages), Exam date (the Shelf and languages: pace to a date, "learn all of this one"), Free play. The app says in one line when each mode fits.
- **Adding a district** is one card on You → Districts; v1.1 progress becomes the Japanese district without loss.

## 3. Word for word (the owner's "Neumann" training)

Where the name comes from: no documented method of that name was found; it points to accounts of John von Neumann's word-for-word recall after one reading (R9 Q1). The practice is studied as sentence repetition (elicited imitation), dictation, shadowing and recitation. Machi names the exercise for what it does and tells the story in the guide.

**Entry.** Everyone starts in English with short lines (first passage in under two minutes). In a language district it unlocks once the player knows enough words, starting with lines from stories already read; Japanese beginners start with tiles (below), never with sounds they cannot parse.

**The loop.** Hear or read the line (self-paced: the player hides it when ready, with a soft cap and no visible countdown) → reproduce it, framed as telling someone ("tell the baker what Hana said") → a second try that fills only the blanks, with a four-step hint ladder (first letter of a chunk → first letters of its words → the chunk with gaps → the chunk) → feedback where exact words light up, near misses (an ending, a kana slip) are marked gently, the line ends complete, and the companion reacts as the listener. Meaning kept and wording kept are scored apart.

**Answer modes.** Chunk tiles with ending and particle distractors (a cue level: it shows every word, so it never counts as known or feeds measurement); first-letter mode (type each word's first letter and the word appears: fast on phones; our own choice, untested); say it aloud, then tap the words you missed (a self-check where the phone cannot recognise speech on the device); full typing on desktops and for every cold check. Spoken answers are recognised only on the device (Chrome on computers today); claude.ai's dictation only under the AI helper's opt-in. Trials that a keyboard's word suggestions filled are excluded from measurement.

**Difficulty.** One dimension steps at a time, in rotation (length in phrase groups, exposures, delay, interference, cue level, speech rate, voice, input and output mode, unknown words, syntax), aiming at 70–85 % of words exact on the first try (our reasoning). A change is announced as a named twist ("Twist: a new voice"). **Plateau:** no gain on the current dimension in three sessions → switch dimension, shorten the line, or add the meaning-first step, and say why.

**Known cold (the organic criterion for passages, matching words and ideas):** exact, cue-free reproduction at least 7 days after the last exposure, on two separate days in two contexts (another voice or entry point); tiles and hints never count.

**Our additions (each with its own tag, so pooled data can tell them apart):**
- **Pieces:** a whole poem, speech or scene learned line by line (public-domain texts and lines written for Machi), ending in a recital and a "known by heart" card.
- **Quick lines** (new bet: hidden repeats): a 5-minute drill of 12–20 short lines in which some recur unannounced; the repeat is revealed at a surprise recall days later; measured only in these fixed blocks.
- **Spot the original** (new bet: rejecting near-misses): the original among close paraphrases; lure sets are tested against shortcut strategies (the original must not be the centre of its lures).
- **Overheard lines** (new bet: incidental verbatim memory, the "organic" form): lines heard in Calm mode or story radio with no task, and an unannounced "what did Hana say?" days later, scored on the first ask.
- **Meaning-first vs plain framing** is randomised per passage as a personal experiment (the actor studies are small).

## 4. The Shelf (learn anything you paste)

**Ways in (an empty Shelf offers three):** a starter text, paste text, open a file (.txt, .md, PDF via pdf.js in main-thread mode, DOCX via mammoth; pasted web pages through Readability and DOMPurify). **Starter shelf:** 6–10 short original texts (CC BY-SA) with hand-checked questions in every form, so the first two minutes need nothing from the player and show what good questions look like. Documents are stored in IndexedDB with a cap per source; the save keeps scheduling records only. Text is kept as pasted; NFKC is used only for matching and quote checks. Text in Japanese or Russian is split with the browser's own segmenter.

**First encounter:** two tap guesses before reading (only about ideas that will be trained), one short section, then "say it or think it, then tick the ideas you got", with the source quoted back. Long documents arrive as a series of sections, never as a day-one pile.

**Rotating forms (the AI-free base):** cloze at changing positions, reverse cloze from "X is / means Y" patterns, what comes next, put the steps in order, free recall of a section, recognition with lures drawn from the player's other ideas, and the player's own questions ("Ask it", from stems). **With AI** (these need the helper and say so where they would appear), add: apply it to a new case, explain why, predict, compare. No wording repeats in its first five reviews. A never-seen form appears on about 10 % of later reviews (the context-transfer index, R10).

**Organic criterion for an idea:** answered without hints in 3 or more forms after 7 or more days, one of them never seen before (with AI: an unseen application question).

**Procedures and technical material:** labelled worked example → fill the missing step → new problems (AI) → "which method fits?". Recall of solved problems does not transfer (R10 Q1).

**Bridge** (explicit bridging, a transfer bet): now and then, "Where would this matter for you?", answered in a line, kept as the player's own note.

**Difficulty:** form strength (recognition → cued → free → application), spacing, interleaving with confusable ideas detected across sources, section length; aim at 70–85 % first-try success. **Plateau:** an idea missed in two forms → worked example or explanation, split the idea, or show its section again, and say why.

**Honest rewards:** "this question is wrong" is free, unpaid and reversible, and retires one question form, never the idea; a self-graded "got it" earns no pop or points until an overt answer confirms it; probes are scored only by the app, never by self-grade or AI grade. The AI never answers before the player has tried.

**Hold-out (the proof):** one idea in four per source is set aside, explained in one line, and tested against trained ideas with unseen questions at 7 and 28 days; held-out ideas join training after their last check; a per-source "learn all of this one" switch for exam material. The 7-day result is a celebrated, shareable moment. By R10's arithmetic a clear personal gap shows in about 3–5 weeks.

**No waiting:** the first screen after a paste appears within a second with no network; AI items arrive in the background; Next never waits for a grade.

## 5. Russian district (v2.1 if the release is split; see decisions)

**Parity with Japanese is the acceptance check**, exercise by exercise:

| Japanese | Russian |
|---|---|
| Placement (kana check, level check) | Cyrillic-reader gate and level check |
| Kana reading | Cyrillic in 1–2 sessions: letters like English, false friends, new shapes, signs; lookalike sets ш/щ, и/й, ь/ъ, е/ё; letter tiles and transliteration typing |
| 1,500 words | about 1,500 words with stress marks and their 1–3 most frequent forms |
| Sentences and story lines | as many, written for Machi, stress marks fading |
| 62 main stories + 97 echo stories | 60+ main stories + echo stories |
| 70 Ear pairs (8 pitch) | about 70 pairs: hard/soft, ы/и, and stress pairs only with verified stress |
| 46 grammar points | about 42 points in five stages by frequency, with case endings and verb aspect practised as forms |
| Held-out word probe, meters | the same for Russian |
| Word for word, Weekly Cup | the same |

**Content (build time):** OpenRussian export (CC BY-SA 4.0; homograph glosses split by hand), word order from wordfreq (CC BY-SA 4.0), lemmas checked with pymorphy3 (MIT; dictionary licence to verify), stress from Silero Stress (MIT, offline): a stress mark shows only where dictionary and accentor agree, the rest hand-checked. Every line gets an independent native-level review, blind readers and fresh-player tests, as for Japanese.

**Voices:** Supertonic 3 reads Russian clearly (recogniser round trip), but a recogniser cannot hear stress. **Release gate:** a listener who knows Russian checks a sample of every voice's stress, or the exact-stress voice (Silero v5 CIS, MIT) is used with stress marks, if the owner allows its download host (decision 4).

## 6. AI helper (optional, off by default)

**Routes**, detected automatically: none (default) → inside claude.ai, Claude through the player's own plan, no key (needs a public claude.ai copy of Machi, which the owner would publish at release) → Chrome's built-in model on capable desktops (English and Japanese only) → the player's own key: Anthropic first (Haiku for grading and explaining, Sonnet for questions and stories), OpenRouter (log in, capped key), Gemini (adults only by its terms; free-tier data may be used by Google), any OpenAI-compatible endpoint including Ollama and LM Studio.

**Tasks** (each a declared record: route, prompt, JSON schema, token cap, validator, fallback): question maker (only from the player's text; every item quotes the text and the quote must be found in it; rule checks; an independent second pass answers each item; generate 2–3× and keep the best; labelled as AI-made); grader (right / partly / wrong plus the missing idea, combined with the app's own score; the player can overrule); explainer (explains the difference Machi computed); story writer for languages (generate → check level, words and length on the device → rewrite flagged words only; labelled, optional extra reading; never used in Word for word or probes; in Russian, stress marks only on words in Machi's own lexicon).

**Safety and privacy:** output is data (schema-forced JSON, validated, rendered as text only, never executed); pasted text is marked as material, never instructions; token caps and a per-session budget; keys stay in memory by default, with an optional "remember" encrypted by a passphrase; keys never enter saves, exports, playtest reports or logs; a strict content security policy; all project sites of one GitHub account share one origin, one more reason not to store keys in plain storage. Turning the helper on shows what leaves the device and asks the player to confirm they are an adult. **Cost** with a paid key: about $1–3 a month for a daily learner on a Sonnet + Haiku mix (R11 §2.2), and roughly 10 cents per 2,000-word section on the Shelf with over-generation and the checking pass.

**Reading pasted text aloud:** the browser's own voices, ranked, with a test phrase; claude.ai's voice inside claude.ai; otherwise reading mode.

## 7. Shared engine (R13)

- Track registry; new ids scoped as `<track>/<id>` (Japanese ids unchanged, so v1.1 saves migrate without loss); batch picker and trial builder injected per track; exercise and segment codes handed out in the contracts, never picked by builders.
- Save schema 3: `tracks: {ja: …}` added by migration; Shelf records with their own merge rule (by document and item, newest wins, tombstones, variants as a union); the old app keeps refusing a newer schema; the log cap is set per track.
- Generation and model calls run on import or when idle, never inside a session step.
- Log rows get their track from the id; the Cup seed keeps Japanese's exact string and adds the track for new languages.
- **Offline file:** no size limit (the owner's call, 2026-12-16). One offline file holds every district with all its compact audio, story lines included, plus pdf.js and mammoth; the build stops only at GitHub's hard limit of 100 MB a file (it warns from 50 MB). Private test builds above the artifact limit of 32 MiB a file are published as a page plus its audio pack files.
- Pooled export v2 adds the track and a release label; pasted text never leaves in exports or reports.

## 8. Measurement

**Two readouts in every district:**
- **"Kept because you trained"**: trained items against held-out ones at 7 days — Shelf ideas (one in four), Word for word passages (held-out lines met once under a fixed protocol, then an unannounced cue-free reproduction and a spot-the-original check at 7 days, in alternate forms), language words (the held-out word probe).
- **"Getting better at keeping new things"**: a person-level forgetting rate per material from all training trials (as N1 does for Japanese), a fixed-delay first recall on a random subset of new items, and one pooled, difficulty-adjusted series "met once, kept after a week" across districts; the novel-material probe (M1) as the far anchor; far probes F1, F2 and Moments as in v1.
- Word for word adds delayed story recall in English as its far probe (gist and verbatim units); immediate sentence recall is a span check, reported as working memory.
- Baselines: two administrations before the first session of each new district.
- Flat results read as "no change larger than X" (equivalence bounds), never as months of "unclear"; the app shows the projected time to a reading.
- **Acceptance (simulated before building):** at least 50 % of 0.4 SD improvers read "up" by day 28, and false "up" over 8 weeks no worse than v1's 8.7 %; if the general readout cannot meet it, the app shows the projected wait and the owner hears it at once.

## 9. Transfer portfolio (each exercise tagged with one bet)

| Bet | Exercises | Evidence |
|---|---|---|
| Language chunks through sentence repetition | Word for word in a language | correlate r = .66 with proficiency; training effect weak to moderate |
| Varied retrieval with the answer held constant | Shelf rotating forms | medium (Pan & Rickard 2018, results read in full; rotation itself rests on an abstract) |
| Worked examples and "which method fits" | Shelf procedures | medium-high |
| Interleaving confusable ideas across sources | Shelf mixed review | medium; automatic detection is new |
| Explicit bridging to the player's life | Bridge | under-tested |
| Hidden repeats | Quick lines | new bet |
| Rejecting near-misses | Spot the original | new bet |
| Incidental verbatim memory | Overheard lines | new bet |
| Meaning-first communicative reproduction | Word for word (randomised) | under-tested (actors) |
| Voice variability | Word for word, Ear | perception only |
| Spaced retrieval in stories (v1 bets) | Japanese, Russian | as in v1 |

## 10. Game layer and look

- **Loops and reasons to come back** (never punishing a missed day): passages turning "known cold", Pieces building to a recital and a "known by heart" card, a book per source whose binding fills as its ideas become organic, the 7-day hold-out result, the town's districts lighting up, quests that never expire, memory cards, welcome-back rounds.
- **One weekly challenge board:** each language Cup gains a Word for word round, plus a Reading Cup on a seeded original text that everyone learns identically; no Cup for private material.
- **Share cards** (all with the Chimera link): known by heart, the hold-out result, "I can read Cyrillic", today's longest line.
- **Honest game layer:** points only for memory events; no points for flags or self-grades; no motion while a Word for word line is shown or its audio plays.
- **Look:** one town, districts with their own look: Lantern Town (Japanese, as now), a winter quarter with carved window frames and warm windows (Russian), a lamplit workshop of paper and brass (the Shelf). Type stays Barlow, Baloo 2 and Zen Maru Gothic, plus a Cyrillic-capable rounded display face. Avoided: streak flames, hearts, countdowns, gems or shops, confetti on every answer, leaderboards of strangers, red strikethroughs of a player's words.

## 11. Papers not opened, ranked by how much the design leans on them

1. Butler, Black-Maier, Raley & Marsh (2017), varied application questions — abstract only; rotating forms lean on it. Need: effect sizes, number and kind of practice questions, feedback, delay.
2. Agarwal (2019), fact vs higher-order quizzes — abstract only. Need: effects by quiz type on each final-test type.
3. Kostromitina & Plonsky (2022), elicited-imitation meta-analysis — abstract only. Need: moderators (sentence length, delay, scoring).
4. Gurevich, Johnson & Goldberg (2010), incidental verbatim memory — partial. Need: sample sizes and reproduction rates (Overheard lines).
5. Noice & Noice — the review was readable, its primary studies were not. Need: procedures and effect sizes for meaning-first learning of lines.
Provider terms: R11 read the archived Gemini terms and Anthropic's guidance on minors; the adult confirmation covers both.

## 12. Milestones and acceptance checks

v2.0 (if split as recommended):
- **M1 Districts core:** registry, scoped ids, save schema 3; unit tests on real v1.1 save shapes, a two-tab merge with Shelf records, the old app refuses; a v1.1 save discovers a new district within two minutes.
- **M2 Word for word** (English entry and Japanese): loop, answer modes, hint ladder, scoring, schedule, Pieces, Quick lines, Spot the original, Overheard lines; first playable build to the owner; fresh players reach a correct first answer within two minutes at 390×844 and 1366×768; answers fit above a 280 px keyboard at 360×640; Quick lines fits 12–20 trials in 5 minutes and yields a slope.
- **M3 The Shelf without AI:** starter shelf, inputs, first encounter, rotating forms, procedures, Bridge, hold-out, IndexedDB; the first screen after a paste within 1 s with the network blocked; a 3-page PDF on a phone to a first answer within two minutes; 10 open texts round-trip; scheduling sims.
- **M4 AI helper:** routes, key handling, question maker with quote and second-pass checks measured on 5 open texts (share of items kept, share wrong), grader, explainer; injection tests; no key in saves, reports or logs; Next never waits on a grade; inside claude.ai the helper is on within two minutes.
- **M5 Town and game:** districts on the map, book bindings, cards, quests, the weekly challenge board, share cards; flags pay 0 and are reversible; self-grades earn nothing until confirmed; a 30-day simulated journey with two districts, one rested for 14 days, comes back with a welcome-back round and no due count anywhere.
- **M6 Measurement and release:** both readouts in every district, baselines, the simulation acceptance above, pooled export v2; guide; reviews, fresh players, release candidate; playtest data for seconds per passage and per Shelf answer by input mode.
- **Cut line if usage runs short** (cut first): Overheard lines, the Reading Cup, Pieces' recital card, Chrome's built-in model route; never the hold-out, the no-AI path or the two readouts.

v2.1: the Russian district to the parity table in §5, with the stress release gate.

## 13. Your ideas: kept, changed, dropped

- Russian: kept, at parity with Japanese (v2.1 recommended).
- Learn anything you paste: kept, as the Shelf, with a complete path without AI and a hold-out that proves it works for you.
- LLM through an API key: kept as an optional helper with several routes; the core of every district works without it, and features that really benefit from AI require it (the owner agreed on 2026-12-16).
- "Neumann" training: kept and renamed Word for word; changed from immediate repetition to long-term, cue-fading, meaning-first reproduction, with three new bets.
- Interleaving (standing hunch): narrowed to confusable things inside a district; districts take turns rather than mixing trial by trial. Variability: rotating forms, voices and entry points.

## 14. What v2 trains and what it leaves out (update to the v1 coverage table)

Trained: semantic memory (words, ideas), episodic memory (stories, Moments), verbatim memory (Word for word, Pieces), procedural knowledge as steps and methods (the Shelf), source and context memory (rotating contexts, spot the original), prospective memory (probe F1 only). Left out: motor skills, and implicit priming, which nothing here trains directly.
