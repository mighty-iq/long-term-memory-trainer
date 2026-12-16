# R12 — Russian for English speakers (Machi v2)

Research agent R12, started 2026-12-16 10:26 UTC. Notes in my own words; short quotes are marked.
Read-level tags after every source: `[full text]`, `[abstract only]`, `[secondary: via <source>]`, plus `[hands-on]` for things I installed, ran or measured in the build container (scratch in `tmp/r12/`, git-ignored). Where a statement is my own knowledge and not checked in this session, it is marked *(own knowledge, unchecked)*; where it is my design reasoning, *(ours)*.

Status: complete under a time limit set by the lead (2026-12-16, about 13:00 UTC). Questions 2 and 3 are covered in depth with hands-on checks; question 1 has measured frequency data and a short difficulty section; question 4 is design reasoning; question 5 was not researched (see Not opened). Web budget used: 9 searches, 10 fetches.

## 0. Summary

1. **Dictionary (high confidence):** the OpenRussian export on GitHub (`git clone` works) is CC BY-SA 4.0 and gives stress-marked lemmas, English glosses (99–100 % of the first 1,000 nouns, verbs, adjectives) and full paradigms with stress for 59 k lemmas; 2021 snapshot; homograph glosses need hand-splitting (2.1).
2. **Frequency and morphology (high):** wordfreq `large_ru` (CC BY-SA 4.0, PyPI) for word order; pymorphy3 + OpenCorpora dictionary (PyPI; MIT code; dictionary licence stated only as "permissive open-source" in the pymorphy2 paper, exact CC version unverified) as the build-time lemma/tag gate (2.2–2.3).
3. **Stress data (high):** Silero Stress (MIT, model inside the PyPI wheel, offline) resolves homographs in context and agrees with OpenRussian on 97–98 % of isolated forms; show stress only where both agree, hand-check the rest (2.4).
4. **Sentences (medium):** Tatoeba is unreachable from here; write our own sentences and gate them, as for Japanese (2.5).
5. **Voices (medium):** Supertonic 3 (OpenRAIL-M, already in the container) reads Russian very reliably by Whisper round trip (word CER 0 in 3 of 4 voices, sentence CER ≤ 0.006), takes the acute stress mark and ё through NFKD, but its stress control is **unverified**: two acoustic proxies failed validation, so a listener must check `tmp/r12/st3ru2/`. Silero `v5_cis_base` is MIT, includes Russian (`ru_` speakers) and takes explicit `+` stress, but its weights are only on a refused host. Exclude: Silero main models (CC BY-NC), RHVoice NC-ND voices, Piper irina (dataset licence "Unknown", RHVoice-derived), MMS, XTTS (3).
6. **Frequent forms (high, measured):** genitive is the top noun case in written text, nominative in Taiga; genitive plural ≈ nominative plural; past tense is 54–64 % of finite verbs; dative arrives through pronouns; the top five preposition + case pairs cover about half of preposition uses; each word has 1–3 dominant forms (1.3).
7. **Mapping (ours):** Cyrillic reading in 1–2 sessions with Twins sets; stress pairs mostly from paradigms (ру́ки/руки́, до́ма/дома́) plus lexical pairs (за́мок/замо́к); about 42 grammar points in five stages ordered by frequency (4).

## 1. What makes Russian hard for English speakers; progression; frequent forms (Q1)

### 1.3 Which forms are frequent in real text `[hands-on]`

Measured on four Universal Dependencies treebanks cloned from GitHub (script `tmp/r12/ud_stats.py`, `ud_more.py`; output `tmp/r12/ud_stats.json`, `ud_more.txt`). Tokens counted without punctuation. Licences: SynTagRus CC BY-NC-SA 4.0 (news, non-fiction, fiction; 1.23 M tokens) — used here only to compute research figures, nothing from it may be shipped; Taiga CC BY-SA 4.0 (blogs, fiction, news, poetry, social media, wiki; 1.38 M tokens; the closest to everyday language); GSD CC BY-SA 4.0 (wiki, 80 k); PUD CC BY-SA 3.0 (news/wiki, 16 k). In UD, "Loc" is the prepositional case; perfective non-past is tagged Tense=Fut.

**Noun case (share of case-marked NOUN tokens)**

| Case | SynTagRus | Taiga | GSD | PUD |
|---|---|---|---|---|
| Genitive | 32.9 % | 26.0 % | 37.2 % | 34.7 % |
| Nominative | 24.1 % | 30.0 % | 22.5 % | 20.0 % |
| Accusative | 18.5 % | 19.3 % | 13.8 % | 17.5 % |
| Prepositional | 10.9 % | 10.2 % | 13.7 % | 13.2 % |
| Instrumental | 8.2 % | 9.4 % | 7.9 % | 9.2 % |
| Dative | 5.4 % | 5.0 % | 4.9 % | 5.4 % |
| Partitive / vocative | < 0.1 % | 0.1 % | ~0 | 0 |

- Case × number, Taiga (everyday mix): Nom Sg 22.3, Gen Sg 17.7, Acc Sg 14.4, Gen Pl 8.3, Prep Sg 8.0, Nom Pl 7.7, Ins Sg 6.8, Acc Pl 5.0, Dat Sg 3.7, Ins Pl 2.6, Prep Pl 2.2, Dat Pl 1.2 %. SynTagRus has the same top 8 in a slightly different order (Gen Sg first, 21.4 %). **The genitive plural (8–12 %) is more frequent than the nominative plural in news and wiki, and almost equal in Taiga** — it is a high-priority form, not an advanced one (it follows numbers 5+, quantities, negation).
- Adjective case (SynTagRus / Taiga): Gen 30.8 / 24.5, Nom 26.1 / 33.4, Acc 18.0 / 17.2, Ins 11.0 / 11.7, Prep 10.0 / 9.6, Dat 4.2 / 3.7 %.
- Personal pronouns are different: Nom about 50 %, then Acc 15–17, Gen 10–15, **Dat 10–12 %** (мне, тебе, ему: "мне нравится", "мне надо"), Prep 4–6, Ins 5–6 %. So the dative arrives early through pronouns even though it is the rarest noun case.
- Animate nouns are 13.7 % (SynTagRus) to 16.8 % (Taiga) of noun tokens: the animate accusative (= genitive form) matters, but less than inanimate accusative = nominative.
- **Prepositions:** the top five pairs carry about 53 % of all preposition + noun uses: в + Prep (21.5 %), в + Acc (9–10 %), на + Acc (7.6 %), с + Ins (7.5–7.9 %), на + Prep (7 %); then по + Dat, к + Dat, из + Gen, от + Gen, для + Gen, о + Prep, с + Gen, у + Gen (1.4–1.9 %), за + Acc, до + Gen. 93 % of prepositional-case nouns, 61–63 % of dative, 38–39 % of instrumental, 32–33 % of accusative and 21–24 % of genitive nouns follow a preposition. Teaching cases through their top prepositions covers most uses of the prepositional, dative and instrumental.

**Verbs**

| | SynTagRus | Taiga |
|---|---|---|
| VERB+AUX forms: finite / infinitive / participle / converb | 64 / 17 / 13 / 3 % | 68 / 14 / 10 / 4 % |
| Finite: past / present / perfective future / imperative | 54 / 38 / 7 / 1.3 % | 57 / 32 / 7 / 4 % |
| Aspect (VERB): imperfective / perfective | 53 / 43 % | 51 / 45 % |
| Present and future by person: 3sg / 3pl / 1sg / 1pl / 2sg / 2pl | 58 / 28 / 5 / 5 / 2 / 2 % | 52 / 23 / 11 / 6 / 5 / 2 % |
| Voice: active / middle (-ся) / passive | 72 / 18 / 10 % | 75 / 18 / 7 % |

- Top aspect × form cells (Taiga): perfective past 23.9 %, imperfective present 22.5 %, imperfective past 14.1 %, imperfective infinitive 7.4 %, perfective infinitive 7.3 %, perfective past participle 7.1 %, perfective future 4.2 %, imperatives about 3 % (both aspects). **The past tense is the most frequent finite form in every treebank** (54–64 %), and the perfective past is the single largest cell in Taiga: past forms should come early (they are also the easiest: gender/number endings only, no conjugation class).
- Reflexive verbs (-ся/-сь) are 18–19 % of verb tokens; short adjectives 8.5 % of adjective tokens; comparatives mostly adverbial (больше, лучше).
- **Verbs of motion:** the unidirectional идти is the 9th–12th most frequent verb; the prefixed perfectives прийти, пойти, выйти, уйти, войти rank 28–114; ходить ranks 52–103; ехать 140–255; the other pairs (ездить, летать/лететь, бегать, плыть/плавать, возить/везти, водить) rank in the hundreds or beyond. A learner meets prefixed идти-forms far more than the full 14-pair system; the system can be taught as a later chunk around идти/ходить, ехать/ездить and the prefixes при-, у-, вы-, в-, по-.
- Top 40 verb lemmas (Taiga): мочь, быть, сказать, говорить, стать, знать, можно, хотеть, смотреть, иметь, видеть, идти, надо, стоять, делать, сделать, жить, нет, называть, писать, думать, дать, значить, сидеть, увидеть, найти, взять, прийти, спросить, пойти, любить, давать, понять, казаться, написать, … (можно, надо and нет are tagged as verbs/predicatives in this scheme).

**Forms per word.** For nouns with at least 20 tokens, the most frequent single form of each noun covers 34–44 % of its tokens, the top two 54–67 %, the top three 68–79 %; verbs: top form 38–56 %, top three 70–84 % (higher in the small treebanks because fewer forms are observed). This reproduces, on different data, the claim of Janda & Tyers that a lexeme usually has 1–3 dominant forms (1.4).

**Vocabulary size (lemma token coverage, proper nouns and punctuation excluded):** top 100 lemmas 35–41 %, 500: 54–62 %, 1,000: 64–74 %, 2,000: 75–85 %, 3,000: 80–92 %, 5,000: 86–87 % (the 92–100 % values come from the 16 k-token PUD and are inflated). In the two large treebanks, 2,000 lemmas give about 75 % and 3,000 about 80 %: like Japanese in R4, a long tail; a 1,500–2,500-word core is a base for in-app sentences, not for reading native text unaided *(ours)*.

## 2. Content sources and licences (Q2)

Container reachability (checked 2026-12-16): **reachable:** GitHub (`git clone`, `api.github.com`, `raw.githubusercontent.com`), PyPI, npm. **Refused by the agent proxy (HTTP 403):** dumps.wikimedia.org, kaikki.org, en/ru.wiktionary.org, tatoeba.org and downloads.tatoeba.org, manythings.org, opencorpora.org, openrussian.org, OPUS (opus.nlpl.eu, object.pouta.csc.fi), ruscorpora.ru, dict.ruslang.ru, corpus.leeds.ac.uk, zenodo.org, lindat.mff.cuni.cz. The proxy asks not to probe further hosts; routes below use GitHub, PyPI and npm only.

### 2.1 OpenRussian dictionary export (GitHub `Badestrand/russian-dictionary`) `[hands-on: cloned; README and LICENSE read in full]`
- **Licence CC BY-SA 4.0** (LICENSE file is the full CC BY-SA 4.0 legal code; README: "You can use the data quite freely"). Data for en.openrussian.org; origin "various sources including Wiktionary" plus corrections by the team and users.
- Files (last commit 9 Aug 2021; README says the CSVs are "a bit outdated" and the live database is on TogetherDB, which is a web app, not a host we can fetch): nouns 26,982 rows, verbs 14,871, adjectives 11,941, others 5,031; about 22 MB. Rows are ordered by frequency (человек, год, … first).
- Columns: bare form, accented form (stress as an apostrophe after the stressed vowel: `челове'к`), English and German glosses; nouns: gender, aspect partner, animacy, indeclinable, singular/plural-only, **all 12 case forms with stress**; verbs: aspect, aspect partner, imperatives, past m/f/n/pl, **present/future 1sg–3pl with stress**; adjectives: comparative, superlative, short forms, **all 24 long forms with stress**.
- Coverage (`tmp/r12/or_stats.py`): English gloss on 81 % of nouns, 84 % of verbs, 80 % of adjectives, 42 % of others, but on 99–100 % of the first 1,000 nouns, verbs and adjectives (others 85 %). Stress marked on 98 % of polysyllabic nouns, 99 % of verbs, 97 % of adjectives.
- **Defects found:** homographs exist as two rows with stress but the English glosses are often merged (а́тлас/атла́с both "atlas, satin"; хло́пок/хлопо́к both "cotton, clap, bang"; и́рис/ири́с, ки́рка/кирка́, па́рить/пари́ть likewise), while за́мок "castle" / замо́к "lock" and му́ка "torment" / мука́ "flour" are split correctly. Some plurals are odd for learners (год → plural лета́/лет, which is the counting form; the everyday plural го́ды is missing). Curation is needed, as with JMdict in R4.
- The website's About page names its sources: Tatoeba (sentences), Wiktionary ("attributes & flexions"), Dicipedia (translations), Starling (flexions), Shtooka (audio) `[full text: en.openrussian.org/about via fetch summary]`. The CSV export carries only the word data, not the Tatoeba sentences or Shtooka audio. The Starling and Dicipedia provenance of some inflections and translations is a point to note in DATA-LICENSES (the export as a whole is published under CC BY-SA 4.0 by its maintainers).

### 2.2 Inflection and lemmas: pymorphy3 + OpenCorpora dictionary `[hands-on: installed from PyPI, ran]`
- `pymorphy3` 2.0.6 (MIT, Oct 2025) and `pymorphy3-dicts-ru` 2.4.417150.4580142 (package metadata says MIT; the data inside is the **OpenCorpora** dictionary: `meta.json` gives source opencorpora.org, version 0.92, revision 417150, 391,778 lexemes, compiled 2022-01-08). As with jamdict-data in R4, the package label is not the data licence: the OpenCorpora dictionary's own licence must be credited (see 2.6 for the web check). 16.8 MB wheel.
- Works offline: full noun declension (друг → друзья, друзей …), verb lexemes (пойти → пошёл, пошла, пойду, пойдёшь …), lemma + tag analysis with probabilities (стали → стать past pl / сталь gen sg …), ё-normalisation (ежик → ёжик).
- **No stress** in the data. Use it as a build-time gate (lemma, POS, case/number/aspect tags of every token of a generated sentence; unknown-word flag) and as a second inflection source next to OpenRussian, not as the shipped dictionary.

### 2.3 Word frequency: wordfreq (Russian) `[hands-on]`
- `wordfreq` 3.1.1: code Apache-2.0, data CC BY-SA 4.0 (as in R4). Russian list built from **5 sources: Wikipedia, subtitles (OpenSubtitles 2018), news, Google Books, Twitter** (README table in the package metadata). `large_ru` 4.5 MB, `small_ru` 0.35 MB (msgpack.gz). The README asks wordfreq users to credit the SUBTLEX authors only where SUBTLEX data are included (no SUBTLEX for Russian); the general credit line from R4 applies.
- Unlike Japanese (R4), Russian entries are real orthographic words, so lemmatising is simple: summing the top 60,000 surface forms by pymorphy3 first-parse lemma gives 21,481 lemmas. Coverage of the top-60k mass by top N lemmas: 100 → 44.7 %, 500 → 62.9 %, 1,000 → 72.1 %, 1,500 → 77.6 %, 2,000 → 81.5 %, 3,000 → 86.5 %, 5,000 → 91.9 % (a rough proxy, higher than the treebank figures in 1.3 because the mass is truncated at 60k forms and includes function words). POS mix of the top 1,500 lemmas: nouns 734, adjectives 201 (+11 short), verbs 268 (finite + infinitive analyses), adverbs 107, prepositions 38, conjunctions 32, particles 26.
- Noise to curate: numerals ("1", "2"), abbreviations ("г", "м"), place names high up (россия, российский, область), first-parse lemma errors on ambiguous forms (стали, мою, есть).
- Note: wordfreq's author announced in 2024 that the data will no longer be updated *(own knowledge, unchecked here)*; the frozen 2021–2023 data are fine for a core list.

### 2.4 Stress: two independent sources and an automatic accentor `[hands-on]`
- **Silero Stress** (`silero-stress` 1.5 on PyPI, Sept 2026; **MIT** — the LICENSE file in the wheel is the plain MIT text, "Copyright (c) 2020-present Silero Team"; **the model weights ship inside the wheel** (`accentor.pt` 56 MB, plus Ukrainian and Belarusian models), so it runs offline here). Its README claims coverage of about 4 M known word forms "with 100% accuracy" and about 2.2 K homographs with per-word accuracy 94 % `[full text: README in the package metadata]`. Output marks stress with `+` before the vowel and restores ё.
- My test (`tmp/r12/stress_test.py`, output `stress_test.txt`): in context it resolved every homograph I tried: за́мок (castle) / замо́к (lock), ру́ки (nom pl) / руки́ (gen sg), до́ма (at home) / дома́ (houses), мука́ (flour) / му́ка (torment), плачу́ (I pay) / пла́чу (I cry), все / всё. About 10 ms per sentence on 2 CPU threads.
- **Agreement with OpenRussian on isolated forms of the first 1,000 nouns, verbs and adjectives** (polysyllabic forms only): nouns 97.2 % (8,294/8,534), verbs 97.7 % (9,688/9,915), adjectives 97.7 % (6,382/6,535); forms whose spelling has two stresses inside one paradigm (e.g. ру́ки/руки́) 100 % when the accentor's choice is one of them. Disagreements are mostly words that are homographs of a *different* word when seen without context (дорога́ short adjective vs доро́га road; мою́ "my" vs мо́ю "I wash"; ду́шу vs душу́; стои́м "we stand" vs сто́им "we cost"; imperative смотри́те vs present смо́трите), plus real errors on both sides: OpenRussian has ста́тей (should be стате́й); the accentor gave нача́л for the normative на́чал and осно́вной for основно́й in isolation. 
- **Rule for the build (ours, like the pitch-accent rule in R4):** show a stress mark only where OpenRussian and Silero agree for that form in that sentence; hand-check the rest (about 2–3 % of forms); for sentences, run Silero on the whole sentence (it uses context) and check each stressed token against the OpenRussian paradigm of the lemma that pymorphy3 assigns.
- Other accentors on PyPI not tested: `ruaccent` 1.6.0 (no licence in the metadata; models come from Hugging Face at run time, which is refused here), `russtress` 0.1.4 (2020, no licence in the metadata), `ru-accent-poet` 0.1.5 (MIT, poetry-oriented).

### 2.5 Example sentences
- **Tatoeba** (text CC BY 2.0 FR, per-sentence author credit; audio mixed incl. NC, so excluded — R4): every route here is refused (tatoeba.org, downloads.tatoeba.org, manythings.org, OPUS, Hugging Face). `tatoebatools` (PyPI, MIT) only downloads from tatoeba.org at run time, so it does not help. The live OpenRussian database carries Tatoeba sentences with IDs and user names (README), but the GitHub CSV export has no sentence file. **Route if Tatoeba is wanted:** export on a machine with normal internet (owner or CI with network) and commit only a derived, credited subset; or ask for tatoeba.org to be allowed. **Recommended instead (ours, matches the project rule "generate original items"):** write our own sentences from the controlled vocabulary, gate them with pymorphy3 (every lemma in the allowed list, tags as intended), stress them with Silero + OpenRussian (2.4), and review them by a second model or a person, as for Japanese (R4 1.8).
- **UD treebanks with CC BY-SA licences** (Taiga 1.38 M tokens, GSD 80 k, Poetry, PUD) are reachable by `git clone` and could serve as a build-time source of authentic collocations and frequency facts; their sentences are real web/wiki text of mixed quality and adult topics, so do not ship them raw. SynTagRus is CC BY-NC-SA: research counts only (1.3).

### 2.6 Licence summary (Q2)

| Source | Licence | Size / content | Reachable here | Use |
|---|---|---|---|---|
| OpenRussian export (GitHub `Badestrand/russian-dictionary`) | CC BY-SA 4.0 `[hands-on: LICENSE]` | 59 k lemmas; stress; English glosses; full paradigms; 2021 snapshot | yes (git clone) | **primary dictionary: glosses, stress, paradigms** (curate homograph glosses) |
| wordfreq `large_ru` | data CC BY-SA 4.0, code Apache-2.0 | 4.5 MB; Wikipedia, subtitles, news, books, Twitter | yes (PyPI) | **frequency order** of the core list |
| pymorphy3 + OpenCorpora dictionary | code MIT; dictionary: the pymorphy2 paper (Korobov, arXiv:1503.07283) says "All the dictionaries and corpora pymorphy2 depends on are also available under permissive open-source licenses" `[fetch summary of the full text]`; my recollection that OpenCorpora uses CC BY-SA is unverified — see Not opened | 391,778 lexemes, no stress | yes (PyPI) | build-time lemma/tag gate, second inflection source |
| Silero Stress | MIT, weights in the wheel `[hands-on]` | 56 MB model | yes (PyPI) | build-time stress marks and homograph resolution |
| UD Russian Taiga / GSD / Poetry | CC BY-SA 4.0 | 1.38 M / 80 k / poetry | yes (git clone) | collocation and form-frequency facts; not shipped raw |
| UD Russian PUD | CC BY-SA 3.0 | 16 k | yes | same |
| UD Russian SynTagRus | **CC BY-NC-SA 4.0** | 1.23 M | yes | research figures only, never shipped |
| Tatoeba | text CC BY 2.0 FR (per-author credit); audio mixed incl. NC | — | **no** | optional, via an outside machine |
| Wiktionary / kaikki.org extracts | CC BY-SA (+GFDL) | — | **no** | OpenRussian already derives from it |
| RNC frequency dictionary (Lyashevskaya & Sharov 2009), Sharoff lists | not checked; no open licence known to me *(own knowledge, unchecked)* | — | no (hosts refused) | not needed: wordfreq + treebanks cover frequency |
| Zaliznyak grammatical dictionary | copyrighted *(own knowledge, unchecked)* | — | — | exclude |
| UDPipe models | CC BY-NC-SA *(own knowledge, unchecked)* | — | — | exclude |

Credit lines to draft in DATA-LICENSES: OpenRussian ("Dictionary data from OpenRussian.org (https://en.openrussian.org), CC BY-SA 4.0; modified: selected, corrected, re-formatted"); wordfreq (R4 line); OpenCorpora (once its licence version is confirmed); Silero Stress is a build tool (MIT notice in the build docs, nothing shipped).

## 3. Russian speech synthesis (Q3)

### 3.1 Survey

| Candidate | Code licence | Weights / voice licence | Stress handling | Reachable here | Verdict |
|---|---|---|---|---|---|
| **Supertonic 3** (already used for Japanese, R8) | sample code MIT | BigScience OpenRAIL-M (R8 read the use restrictions; rendered clips only, machine-generated disclosure) | automatic; accepts the combining acute U+0301 (in its character table, survives its NFKD step); `+` marks are **not** usable (words come out corrupted); ё works only because NFKD turns it into е + U+0308, which is in the table (precomposed ё is not) `[hands-on]` | **yes** (model already in `tmp/tts-spike/st3m`; Russian listed among its 31 languages in the cloned README) | **best available now** |
| **Silero `v5_cis_base` / `_nostress`** | MIT | **MIT** (`LICENSE_CIS`, read in the cloned repo; README: "All of the below models are published under MIT") | **explicit `+` stress marks required** for Russian (`к+ошка`); pairs with Silero Stress (MIT) for automatic marks | **no**: weights only at models.silero.ai (proxy 403) | strongest licence + stress-control combination; needs the owner to download one file or allow the host |
| Silero `v5_ru` / `v5_x_ru` / `v4_ru` (aidar, baya, kseniya, xenia, eugene) | MIT package | **CC BY-NC 4.0** (README: all models under the main licence "CC-NC-BY" except the CIS base models) | auto stress + homographs | no | **exclude** (non-commercial) |
| Silero `v5_cis_ext` | | CC BY-NC | | no | exclude |
| Piper `ru_RU` irina | piper1-gpl GPL-3.0 (PyPI `piper-tts` 1.9.2, Dec 2026); original rhasspy/piper MIT, archived | MODEL_CARD: dataset URL "https://github.com/RHVoice/RHVoice", **"License: Unknown"**, fine-tuned from the English lessac voice `[secondary: fetch summary of the MODEL_CARD]` | espeak-ng phonemes (stress from espeak's Russian rules) | no (Hugging Face) | **exclude** irina (unknown data licence, likely derived from an RHVoice voice); denis, dmitri, ruslan cards not opened |
| RHVoice Russian voices | engine LGPL/GPL family *(own knowledge, unchecked)* | aleksandr-hq, arina, artemiy, evgeniy-rus, mikhail, pavel, victoria, vitaliy, yuriy: **CC BY-NC-ND 4.0**; Aleksandr, Anna, Elena, Irina (original four): licence not stated on the pages read `[secondary: README.LICENSES index; rhvoice.org page]` | `+` marks supported *(own knowledge, unchecked)* | PyPI wrappers are GPLv3 and carry no voices | exclude the NC-ND voices; the original four need their licence files read before any use |
| Chatterbox Multilingual (Resemble AI) | MIT | MIT (HF metadata "license: mit"); 0.5 B; 23 languages incl. Russian; every output carries an imperceptible Perth watermark `[secondary: fetch summary of the HF README]` | automatic, no stress input known | no (weights on Hugging Face) | licence-clean alternative; heavy on CPU; untested |
| Kokoro-82M | Apache-2.0 | Apache-2.0 | — | yes via npm | **no Russian voice** *(own knowledge + R4 voice list; unchecked this session)* |
| espeak-ng | GPL-3.0 code | formant voices | dictionary rules; explicit stress via phoneme input | PyPI `espeakng-loader` (bundled library) | robotic; usable only as a phonemiser; rendered audio is the program's output, not GPL-covered code *(own knowledge of the GPL FAQ, unchecked)* — but the project rule already excluded GPL tools for Japanese (R8), so treat as excluded unless the lead decides otherwise |
| MMS-TTS `rus` (Meta) | | **CC BY-NC 4.0** *(own knowledge, unchecked)* | | no | exclude |
| XTTS v2 (Coqui) | | Coqui Public Model License, non-commercial *(own knowledge, unchecked)* | | no | exclude |
| Vosk TTS (Russian multi-speaker) | Apache-2.0 (PyPI `vosk-tts` 0.3.61 classifier) | model licence not checked; models from alphacephei.com (refused, R4) | | no | unknown |
| F5-TTS Russian fine-tunes | | base model trained on Emilia (NC) *(own knowledge, unchecked)* | | no | exclude |

### 3.2 Supertonic 3 on Russian `[hands-on]`
Scripts `tmp/r12/st3ru_render.py`, `st3ru_eval.py`, `st3ru2_render.py`, `st3ru2_eval.py`; clips in `tmp/r12/st3ru/` and `tmp/r12/st3ru2/` (voices v0, v3, v5, v7; 8 steps; speed 0.9; 44.1 kHz).
- **Speed:** about 0.8 s per clip on 2 CPUs, as for Japanese.
- **Intelligibility (Whisper small round trip, `language='ru'`):** 16 words: CER 0 for v0, v3, v5; v7 one miss (сыр heard as "сеер"). 6 sentences: CER 0–0.006, WER 0–0.033. Russian reading by Supertonic is reliable on this screen.
- **`+` stress marks:** 1 of 40 clips read the plus aloud, but most words were mangled (замок → "сбамок", хлопок → "хлоплопок", руки → "ртуки"). Never send `+` to Supertonic.
- **Stress control (the central risk):** the acute U+0301 reaches the model, but whether it moves the stress is **unverified**. I built two acoustic proxies (syllable-nucleus prominence; and voiced-run duration/loudness/pitch on words where a voiceless consonant separates the two vowels). **Both failed validation** on words with known stress (4/16 correct; then AUC 0.37 on 17 words, below chance; pitch-tracking jumps dominate the score). So the counts "marked first syllable more prominent than marked second" (20/28, 20/33) mean nothing. Stress must be judged **by ear**: `tmp/r12/st3ru2/` holds 10 stress pairs (му́ка/мука́, ру́ки/руки́, пла́чу/плачу́, хло́пок/хлопо́к, по́лки/полки́, а́тлас/атла́с, за́мки/замки́, кру́жки/кружки́, стре́лки/стрелки́, ду́хи/духи́) as `_plain`, `_A` (acute on the first vowel) and `_B` (acute on the second) in four voices, plus 17 known-stress words. A listener needs about five minutes.
- **Implication (ours):** as for Japanese pitch accent (R8), do not rely on a neural engine for the stress-pair exercise until a listener confirms it follows the marks. Word and sentence clips can use Supertonic if a listener spot-checks stress on, say, 100 random word clips; a wrong stress in a teaching clip is a real error for Russian (stress is lexical and moves through the paradigm).

### 3.3 Recommendation for Russian audio (ours)
1. **Now, no owner action:** Supertonic 3 for words, sentences and stories (OpenRAIL-M rendered clips, same credit and machine-generated disclosure as Japanese). Input text: plain Cyrillic with ё restored (Silero Stress restores ё), optionally the acute on the stressed vowel if the listening check shows it helps. Whisper round-trip gate as in R8.
2. **Best stress control, one owner action:** Silero `v5_cis_base` (MIT) with Silero Stress `+` marks: stress is then fully determined by our checked marks, which makes the stress-pair Ear exercise trustworthy. Needs `https://models.silero.ai/models/tts/ru/v5_cis_base.pt` (and/or `v5_cis_base_nostress.pt`) fetched on the owner's machine or the host allowed. Open questions: the Russian voices are the CIS speakers reading Russian (`ru_` prefix); whether they sound native has to be judged by ear.
3. Chatterbox Multilingual (MIT) is the fallback if neither suits, but it needs Hugging Face and a 0.5 B model on CPU.
4. Exclude: Silero main models, RHVoice NC-ND voices, Piper irina, MMS, XTTS, F5 fine-tunes, GPL engines as shipped tools.

## 1. (continued) Difficulty and progression (Q1; brief, written under time limit)

### 1.1 What is hard for English speakers (from sources read; items without a source are marked)
- **Inflection volume:** "on the order of one hundred" possible forms per verb and 28 per adjective; 45 % of running-text words are morphologically ambiguous; under 1 % of noun lexemes appear in 12 or more forms; a lexeme usually has 1–3 dominant forms (Janda & Tyers 2018) `[secondary: fetch summary of the full-text PDF]`. My treebank counts (1.3) agree.
- **Learning case and gender in adults:** learners extract case endings better when input endings are regular and similar (diminutives such as -ик/-ка as gender cues: Kempe & Brooks 2001; Brooks, Kempe & Donachie 2011); balanced item frequency helped generalising case to new nouns briefly (25.5 % vs 18.8 % at session 2, gone by session 3), and pattern-extraction aptitude and nonverbal intelligence predicted success more than working memory (Brooks, Kwoka & Kempe 2016) `[secondary: fetch summary of the 2016 full text, which reports the earlier studies]`.
- **Stress:** free and mobile; it shifts inside paradigms (ру́ки/руки́, до́ма/дома́, о́кна/окна́, го́рода/города́ — all present with stress in OpenRussian) and drives vowel reduction (unstressed о → [ɐ]/[ə]); written Russian omits stress marks *(general knowledge; no L2 stress study opened this session — see Not opened)*.
- Palatalised vs plain consonants (мат/мать, брат/брать), ы vs и, clusters (здравствуйте, взгляд), aspect pairs, verbs of motion, and information-structure word order *(general knowledge, unchecked this session)*.

### 1.2 Progression implied by the data (ours)
- Teach forms by frequency, not by paradigm tables: past tense early (54–64 % of finite verbs); genitive singular and plural early (gen pl ≈ nom pl in frequency); prepositional through в/на; dative first through pronouns (мне нравится/надо); instrumental through с; accusative animate later (13–17 % of nouns animate); participles and converbs for recognition at B1 (13–17 % of verb forms in written text, less in Taiga).
- Per word, teach and review its 1–3 dominant forms first (OpenRussian paradigms × treebank form frequencies give each word's top forms), then generalise with regular, similar-ending items (Kempe & Brooks line), then interleave case contrasts (the owner's hunch; the case system is a lookalike set, which is where R2/PLAN found interleaving useful).

## 4. Mapping Machi's Japanese parts to Russian (Q4) (ours)

- **Kana reading → Cyrillic reading (33 letters):** groups: same as English (А К М О Т), false friends (В Е Н Р С У Х), new shapes (Б Г Д Ж З И Й Л П Ф Ц Ч Ш Щ Ы Э Ю Я), signs (Ь Ъ) and Ё. Twins sets: ш/щ, и/й, ь/ъ, е/ё, ц/ч, б/в, з/э, п/л/д in italics; an "I don't know" answer as in v1.1. One or two sessions, versus weeks for kana.
- **Pitch pairs → stress pairs (Ear):** lexical: за́мок/замо́к, му́ка/мука́, о́рган/орга́н, а́тлас/атла́с, хло́пок/хлопо́к, и́рис/ири́с (glosses must be split by hand, 2.1); paradigm pairs (more useful because they carry grammar): ру́ки/руки́, но́ги/ноги́, до́ма/дома́, о́кна/окна́, сте́ны/стены́, го́ловы/головы́, го́рода/города́, пла́чу/плачу́, сто́ит/стои́т, кру́жки/кружки́, стре́лки/стрелки́, за́мки/замки́, по́лки/полки́, ду́хи/духи́ (avoid пи́сать/писа́ть). Keep a pair only where OpenRussian and Silero agree and a listener confirms the audio (as R4/R8 did for pitch). Other Ear contrasts replacing long/sokuon/ん: hard/soft (мат/мать, брат/брать, угол/уголь, вес/весь, лук/люк), ы/и (был/бил, мыл/мил), and one non-contrast lesson (final devoicing: код and кот sound the same).
- **Graded stories:** same engine; stress marks on every word at the first stages, fading later (natives write without them); case forms counted per story so each story recycles each word's dominant forms.
- **Grammar points (≈42 for A1–B1, five stages like Machi's 46):**
  - Stage 1: zero copula (Это …, Я студент); gender by ending; personal pronouns, ты/вы; question words and intonation questions; не/нет; possessives мой/твой/наш/ваш/его/её/их; nominative plural.
  - Stage 2: prepositional of place в/на (где?); present tense 1st conjugation; present 2nd conjugation; accusative inanimate; adjective agreement (nominative); у меня есть; **past tense**; genitive singular after нет/у/из/от/для.
  - Stage 3: numbers with nouns (1 / 2–4 / 5+); **genitive plural**; accusative animate; dative of pronouns (мне нравится, мне надо, мне холодно) and к/по + dative; instrumental with с and with работать/быть/стать; -ся verbs; можно/нельзя/надо/нужно, мочь, хотеть.
  - Stage 4: aspect in the past (делал/сделал); future (буду + impf; perfective non-past); imperative; идти/ходить and ехать/ездить; prefixed motion verbs при-/у-/вы-/в-/по-; куда/где/откуда (в/на + acc vs prep; из/с + gen); adjective and pronoun case forms; о + prepositional and the -у locative (в лесу).
  - Stage 5: time expressions (в понедельник, в мае, через/назад); comparatives with чем; short adjectives (рад, должен, готов, занят); что/потому что/если/когда/чтобы; который; бы; себя/свой; -то/-нибудь; никто не / ничего не; participles and converbs for recognition.

## 5. Existing Russian-learning apps (Q5) — not researched under the time limit
No sources opened. From general knowledge only *(unchecked)*: the large apps (Duolingo, Busuu, Memrise, Babbel, Mondly, Pimsleur, Rosetta Stone) teach Russian with sentence translation or audio drills and rarely mark stress or train stress perception; OpenRussian is a dictionary with stress and a word trainer; SMARTool (UiT, Janda 2019) gives the most frequent forms of about 3,000 words *(count from memory)*. Gap to verify: none of them is known to me to train each word's dominant case forms by corpus frequency, stress pairs by ear, or organic memory. Needs a follow-up search before any claim goes into the app or guide.

## 6. Sources and how much I read
- Janda, L. A., & Tyers, F. M. (2018). Less is more: why all paradigms are defective, and why that is a good thing. *Corpus Linguistics and Linguistic Theory* (online first). doi:10.1515/cllt-2018-0031. https://lajanda.github.io/mypubs/LessIsMore.pdf `[secondary: fetch-tool summary of the full-text PDF; Table 3 garbled in the text layer]`
- Janda, L. A. (2019). Businessmen and ballerinas take different forms: a strategic resource for acquiring Russian vocabulary and morphology. *Russian Language Journal* 69(1). doi:10.70163/0036-0252.1045. https://scholarsarchive.byu.edu/rlj/vol69/iss1/9 `[abstract only]`
- Brooks, P. J., Kwoka, N., & Kempe, V. (2016). Distributional effects and individual differences in L2 morphology learning. *Language Learning*. doi:10.1111/lang.12204. https://core.ac.uk/download/228177556.pdf `[full text via fetch summary]`
- Kempe & Brooks 2001 (*Language Learning* 51(2), 221–256); Brooks, Kempe & Sionov 2006 (*Applied Psycholinguistics* 27, 185–209); Kempe & Brooks 2008 (*Language Learning* 58(4), 703–746); Brooks, Kempe & Donachie 2011 (*Language Learning* 61(4), 1142–1172) `[secondary: via Brooks et al. 2016]`
- OpenRussian About page, https://en.openrussian.org/about `[full text via fetch summary]`; GitHub `Badestrand/russian-dictionary` README + LICENSE `[hands-on, full text]`
- Universal Dependencies: UD_Russian-SynTagRus, -Taiga, -GSD, -PUD, -Poetry READMEs (licence metadata) `[hands-on, full text of the metadata blocks]`
- PyPI packages: pymorphy3, pymorphy3-dicts-ru (meta.json), wordfreq (README table), silero-stress (LICENSE, README) `[hands-on]`
- Silero models: PyPI `silero` description and cloned `snakers4/silero-models` (README, LICENSE_CIS, models.yml) `[hands-on, full text of the licence section and model tables]`; https://pypi.org/project/silero `[fetch summary]`
- Supertonic: cloned README (archived repo; languages; per-language WER table: Russian 3.99 % for Supertonic 3 vs 3.31 VoxCPM2, 4.53 OmniVoice, 4.48 Qwen3-TTS on Minimax-MLS-test) `[hands-on, full text]`
- Piper irina MODEL_CARD, https://huggingface.co/rhasspy/piper-voices/blob/5fc01c2e94761ab2a335bd9384037bdd6e17baed/ru/ru_RU/irina/medium/MODEL_CARD `[full text via fetch summary]`
- RHVoice voice licence index, https://slackware.uk/slint/x86_64/slint-15.0/source/RHVoice/README.LICENSES `[full text via fetch summary]`; https://rhvoice.org/ru-voices `[full text via fetch summary]`
- Chatterbox README, https://huggingface.co/ResembleAI/chatterbox/blob/main/README.md `[fetch summary]`
- Web budget used: 7 searches, 9 fetches.

## 7. Not opened
- Silero `v5_cis_base.pt` weights — https://models.silero.ai/models/tts/ru/v5_cis_base.pt — proxy 403. Needed to test the MIT voice with forced stress (quality of the `ru_` voices, accent, stress compliance).
- OpenCorpora licence page (opencorpora.org refused) — needed: exact CC licence and version of the dictionary inside pymorphy3-dicts-ru, and the credit wording.
- Piper MODEL_CARDs for ru_RU denis, dmitri, ruslan (Hugging Face; not searched under the time limit) — dataset and licence of each.
- RHVoice licence files for Aleksandr, Anna, Elena, Irina (RHVoice GitHub repos; not cloned under the time limit).
- Tatoeba Russian export (tatoeba.org, downloads.tatoeba.org, manythings.org refused).
- Wiktionary dumps and kaikki.org extracts (refused).
- L2 Russian stress-perception and stress-mark reading studies; palatalisation perception studies; FSI hours; TORFL lexical minima; reviews of Russian apps — not searched (time limit set by the lead). Needed before any claim about these goes into the app or guide.
- SMARTool contents and licence (full text of Janda 2019 not opened).
