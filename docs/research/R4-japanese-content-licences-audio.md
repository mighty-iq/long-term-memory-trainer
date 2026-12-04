# R4 — Japanese content: open data licences, v1 content plan, audio, answer input

Research agent R4, phase 1. Started 2026-12-03 (UTC). Notes written in my own words; short quotes are marked.
Read-level tags: `[full text]`, `[abstract only]`, `[secondary: <source>]`, plus `[hands-on]` for things I installed, ran or measured in the build container (repository scratch folder `tmp/r4/`, git-ignored).

Status: complete (2026-12-03, UTC). Web budget used: 22 searches. Hands-on checks ran in a scratch virtualenv; nothing was installed system-wide.

## 1. Answers

### Q1. Openly licensed data (licence, attribution, bundling, size, does it install here)

**Bottom line.** Everything the v1 content needs (word list and frequencies, glosses and readings, kanji facts, component trees, stroke paths, pitch accent, a build-time sentence checker) is available under licences that fit MIT code plus CC BY-SA 4.0 texts. The ShareAlike sources (JMdict/KANJIDIC2/KRADFILE, KanjiVG, wordfreq data, kanjium) bind only the **data we derive from them**, not our code: keep derived data in its own clearly labelled data module (CC BY-SA 4.0, with source credits), and keep the code MIT. All the derived data for v1 fits in well under 1 MB; audio is the only heavy part (Q2).

Licence-compatibility notes that apply throughout:
- CC BY-SA 3.0 (KanjiVG; EDRDG text as shipped in 2021) lets adaptations go out under "a later version of this License with the same License Elements" (clause read in KanjiVG's COPYING, section 4(b)) `[hands-on]`. So a derived data file can be published under CC BY-SA 4.0, matching the project's text licence.
- CC BY-SA 3.0 says a "Collection" is not an Adaptation (same COPYING, section 1). The EDRDG licence states outright that software using its files need not be under any open-source licence `[hands-on: licence copy bundled in jamdict-data]`. Both support MIT code next to CC BY-SA data in one HTML file, if the data block is marked as a separately licensed part.
- In the shipped app and in the repo, put one "Sources and licences" screen (reachable from the menu, not just the start screen, which EDRDG explicitly says is not enough for apps) plus a `DATA-LICENSES` file listing each source, its licence, its link and "modified" notes.

#### 1.1 Word frequency: wordfreq `[hands-on]`
- Installed from PyPI: `wordfreq 3.1.1` (code **Apache-2.0**, per package metadata; I had expected MIT, but the metadata says Apache-2.0, which is permissive and fine). Data files **CC BY-SA 4.0** (README licence section). Japanese list built from 5 sources: Wikipedia, subtitles (OpenSubtitles 2018), web (OSCAR), Twitter, Reddit (README source table).
- Required credits (README): CC BY-SA 4.0 for the data; Google Books Ngrams acknowledgement is "appreciated"; OpenSubtitles "may be used with attribution"; the SUBTLEX credit condition applies to languages with SUBTLEX data (not Japanese). Suggested credit line: "Word frequencies derived from wordfreq by Robyn Speer (CC BY-SA 4.0), which uses Wikipedia, OpenSubtitles 2018, OSCAR, Twitter and Reddit data."
- Size in the package: `small_ja` 141 KB (30,215 entries), `large_ja` 1.2 MB (214,960 entries) as msgpack.gz.
- **Pitfall found by running it:** the Japanese entries are MeCab/IPAdic *surface pieces*, not dictionary words: top 60 includes の に て は が た ... なっ まし だっ; conjugation stems like 食べ appear as entries. And `zipf_frequency()` for Japanese fails without the optional MeCab extra (`ModuleNotFoundError: No module named 'MeCab'`). So it cannot be used as a lemma list as-is.
- **Fix tested here:** re-tokenise each of the top 40,000 surface entries with fugashi + unidic-lite and sum frequencies by UniDic lemma (script `tmp/r4/scripts/lemma_freq.py`). Result: 26,452 lemmas, of which 21,828 content lemmas and 82 particles/auxiliaries. POS mix of the top 1,500 content lemmas: nouns 1,071, verbs 189, adverbs 70, i-adjectives 48, na-adjectives 37, interjections 30, pronouns 29, conjunctions 19, adnominals 7. Word origin: native 684, Sino-Japanese 662, loanwords 131, mixed 23.
- Coverage proxy (share of all wordfreq token mass, counting all particles, auxiliaries and punctuation as known): top 500 content lemmas 66.7%, top 1,000 71.6%, top 1,500 74.6%, top 2,000 76.7%, top 3,000 79.6%, top 5,000 82.8%. This is a rough proxy (short-unit tokens, web/social/subtitle text, context-free lemma assignment), but it shows the expected Japanese pattern: a long tail, so 1,500 words do not reach "comfortable reading" coverage; they give a strong base for everyday sentences built inside the app.
- **Curation still needed** (seen in the top 80): UniDic lemma spellings that learners never see (為る = する, 居る = いる, 有る = ある, 此の = この, 此れ = これ, 遣る = やる, 下さる = ください, 仕舞う = しまう, 此処 = ここ), chat noise (んー, うー, えー), fragments (だっ, あっ) and brand names (楽天). Use JMdict's "usually written in kana" (`uk`) tag for the display form: 185 of the top 1,500 carry it.

#### 1.2 Dictionary glosses and readings: JMdict (EDRDG) via jamdict + jamdict-data `[hands-on]`
- Installed from PyPI: `jamdict 0.1a11.post2` (MIT) and `jamdict-data 1.5`, a 325 MB SQLite file **compiled 17 Apr 2021** (so 5+ years old). Its package metadata says "MIT", but the bundled `LICENSE.md` is the EDRDG licence: the data are **not** MIT. Contents: 191,541 JMdict entries, 13,108 KANJIDIC2 characters, JMnedict names, plus `kradfile-u.gz` and `radkfile.gz` inside the jamdict package.
- EDRDG licence (copy bundled in jamdict-data, 2021): **CC BY-SA 3.0**; commercial use allowed; software using the files need not be open source. Attribution duties for an app: acknowledge use and source in docs/site; provide or link the licence; for phone/tablet apps the acknowledgement must sit on a separate screen such as "About"/"Sources" (a start-up page alone is not enough); never claim copyright over material from the files.
- **Current EDRDG licence online (web check, `[full text]`, page undated):** now **CC BY-SA 4.0**, same attribution duties, and a new section 4 "Updating Dictionary Versions": a software package, web server, phone app etc. that uses or incorporates data from the files must have "a procedure for regular updating" from the latest versions; web dictionary servers should update at least monthly; not keeping versions up to date is called a licence violation. The section does not say how this applies to an app shipped with a fixed copy, and it does not cover vocabulary-list extracts (those fall under the acknowledgement rule). **Consequence for us:** keep a scripted refresh (`build: refresh JMdict/KANJIDIC2 → re-derive glosses → diff → review`) and run it before every release; show the JMdict version date on the Sources screen. Because this container cannot reach EDRDG, the refresh must run on a machine with normal internet (flag for the lead).
- Suggested credit: "This app uses the JMdict/EDICT and KANJIDIC dictionary files. These files are the property of the Electronic Dictionary Research and Development Group, and are used in conformance with the Group's licence." with links to the EDRDG website, its licence page and the JMdict and KANJIDIC project pages. This follows EDRDG's sample-acknowledgement page `[full text]`: the software-package sample is the website sample with "package" for "site", the samples embed exactly those four links, and the page says any reasonable variant is acceptable. For the printed guide, the "publication" variant applies (the guide includes material from the JMdict files under the Group's licence).
- Priority tags are in the data and are useful for ordering: `news1` 23,403 / `news2` 21,664 / `ichi1` 18,740 / `gai1` 4,178 / `spec1` 3,276 / `spec2` 3,198 element tags; frequency bins `nf01`–`nf48` (about 500 words each). 22,448 entries carry at least one "common" marker.
- Matching test: 1,493 of the top 1,500 content lemmas (1.1) found in JMdict; 1,424 carry a common marker.
- **Size if bundled:** 1,500 lemmas with reading, up to 3 English glosses, frequency and JMdict id: 137 KB raw JSON, 48 KB gzip, 64 KB as base64 of the gzip. Bundling is no problem.
- Fresher JMdict is not reachable here: `ftp.edrdg.org` did not resolve; npm has no JMdict data package (`jmdict`, `jmdict-simplified` 404; only `@scriptin/jmdict-simplified-types`, MIT, types only). A 2021 snapshot is fine for 1,500 core words; refresh from a machine with normal internet before release if possible.
- Reading pitfall: both UniDic (fugashi) and SudachiDict give 私 the reading ワタクシ; learner materials want わたし. Every reading shown to players must come from JMdict plus a hand-checked override list, not from an analyser.

#### 1.3 Kanji data: KANJIDIC2 (EDRDG) `[hands-on]`
- Same licence as JMdict, plus special conditions: some fields belong to named third parties who gave permission (SKIP codes by Jack Halpern under their own similar CC licence; Four Corner and Morohashi data; Spahn-Hadamitzky descriptors; De Roo codes; pinyin; Korean readings). **Recommendation: ship only literal, readings, meanings, stroke count, grade and frequency; drop the third-party index codes.**
- Fields in jamdict's copy: stroke_count, grade, freq, jlpt. Grade counts: 1: 80, 2: 160, 3: 200, 4: 220, 5: 185, 6: 181 (sum 1,026 = the school-grade list), 8 (other jōyō): 1,110, 9/10 (name kanji): 650/212. `freq` (newspaper rank) exists for 2,501 characters. The `jlpt` field uses the **old 4-level** test (1: 1,207, 2: 739, 3: 181, 4: 103), so it does not map onto today's five levels.
- My own frequency check: 5,202 distinct kanji in wordfreq's Japanese list; the top 100 cover 37.7% of kanji occurrences, top 250 58.7%, top 500 76.3%, top 1,000 91.7%, top 1,500 97.2%, top 2,000 99.1%. The top 250 are mostly early-grade (grade 1: 42, 2: 74, 3: 69, 4: 38, 5: 19, 6: 3, other jōyō: 5), mean 8.1 strokes.
- Kanji needed to write the core list in its normal written form (non-`uk` words): top 500 lemmas need 326 distinct kanji (288 school-grade), top 1,000 need 596 (518), top 1,500 need 801 (650).

#### 1.4 Component decomposition `[hands-on]`
- **KRADFILE (kradfile-u, in jamdict):** 13,108 kanji, 253 distinct components. Flat lists of visible parts for dictionary lookup (e.g., 休 = ⺅ + 木; 語 = 一 言 口 五; 親 = 見 十 辛 并 木 立 亠). Licence split by range, read from the file header: the 6,355 JIS X 0208 decompositions are © Michael Raine, Jim Breen and EDRDG (EDRDG licence); the JIS X 0212 and 0213 additions are © James Rose / KanjiCafe.com under a separate grant at a KanjiCafe URL that I did not open. All jōyō kanji are in JIS X 0208, so v1 can stay inside the EDRDG part.
- **KanjiVG (better for teaching):** each SVG carries a hierarchical component tree with position labels and the classical radical, e.g. 語 → 言 (left, radical) + 吾 (right) → 五 + 口; 親 → 立 + 木 + 見 (right) → 目 + 儿; 読 → 言 + 売 → 士 冖 儿. That is exactly what component-based mnemonics need. Licence: **© Ulrich Apel, CC BY-SA 3.0** (README + COPYING read).
- IDS data (CHISE / cjkvi-ids / BabelStone): not checked here (no budget). They are not needed when KanjiVG trees exist. Some IDS sets are reported to be GPL; treat them as excluded unless checked.

#### 1.5 Stroke order: KanjiVG `[hands-on]`
- `git clone` of the public repo works (sparse, blob-less; last commit 2026-11-28); release zips are GitHub release assets (refused here) but are not needed. 11,941 SVG files under `kanji/`.
- Per-kanji size: raw SVG 3.0–5.1 KB; paths only (one SVG path string per stroke) 0.5–1.3 KB; five-kanji sample gzips to about 465 B per kanji. **300 kanji ≈ 0.3 MB raw paths / ~0.14 MB gzip; 800 kanji ≈ 0.8 MB raw / ~0.4 MB gzip.** Strokes are in order, with stroke-type labels (㇒ ㇑ ㇐ …), so the app can animate, quiz order, and grade tracing.
- Attribution: "Stroke order and component data from KanjiVG, © Ulrich Apel, CC BY-SA 3.0; modified (paths extracted)." State the modification (CC BY-SA 3.0, section 3(b)).
- Caution: do not clone the whole blob history and avoid `git ls-tree -l` on a blob-less clone: it lazily fetches each file one by one and hung for minutes here.

#### 1.6 Example sentences: Tatoeba
- **Not reachable from this container:** `downloads.tatoeba.org` refused by the agent proxy (HTTP 403, "no rule ... allows this host"). No npm or PyPI data package found (`tatoeba` 404 on both).
- Licence facts (Tatoeba terms of use, in force since 24 April 2022, `[full text]`): sentences default to **CC BY 2.0 FR**; contributors may license individual sentences (CC0 is mentioned as an option); reuse requires citing the author's name. **Audio is different:** recordings may be under other CC licences, including non-commercial ("must not be marketed"), no-derivatives and share-alike, or not licensed for use outside the site at all. So: Tatoeba audio is excluded outright under the project's no-NC rule; Tatoeba text would need per-sentence author credit.
- Independently of licence, the project rule "generate original items and verify them" points to **writing our own sentences** from the controlled vocabulary and verifying them (1.8), with Tatoeba at most a build-time reference for natural collocations (on a machine that can reach it).

#### 1.7 Pitch accent `[hands-on]`
Three open sources were checked against each other on the core list (script `tmp/r4/scripts/accent_agree.py`):
- **UniDic 2.1.2 via unidic-lite** (dictionary triple-licensed GPL/LGPL/**BSD**, usable under BSD; packaging MIT/WTFPL). The `aType` field gives the accent nucleus: 橋 2, 箸 1, 端 0 (the textbook minimal triple, all correct), 猫 1, 魚 0, 昨日 "2,0" (variants listed).
- **Open JTalk dictionary via pyopenjtalk-plus** (NAIST + UniDic content, **BSD**): `run_frontend()` returns `acc` and mora count: 橋 2, 箸 1, 端 0, 雨 1, 飴 0, ありがとう 2, 日本語 0.
- **kanjium `accents.txt`** (git clone works): 124,137 word–reading pairs, **CC BY-SA 4.0**, with an attribution sentence the author asks for (credits the contributor "Uros O."). The README does not say where the accent values originally came from: a provenance gap to keep in mind.
- **Agreement on 1,275 core words present in all three:** UniDic–Open JTalk 95.9%, UniDic–kanjium 98.2%, Open JTalk–kanjium 96.7%, **all three 94.7%**. Disagreements cluster in counters/suffix nouns (年, 分), kana-usual words looked up in rare kanji spelling (此処, 有り難う), and words with real variation (時, 所).
- Not reachable: Wiktionary extracts at kaikki.org (proxy 403). Wiktionary itself is CC BY-SA (not verified here).
- **Recommendation:** show pitch marks only where at least two open sources agree (≈95% of core words); hand-check or hide the rest. Use the UniDic or Open JTalk value as primary (BSD, no attribution request beyond the BSD notice) and kanjium as a tie-breaker credited with its requested line. Always look words up in their normal written form, not the UniDic lemma spelling.

#### 1.8 Morphological analysis for verifying generated sentences `[hands-on]`
- **SudachiPy 0.7.0** (Apache-2.0) + **sudachidict_core 20261015** (Apache-2.0; 202 MB `system.dic`) — installed and ran.
- **fugashi 1.5.2** (MIT AND BSD-3-Clause) + **unidic-lite 1.0.8** (UniDic 2.1.2 from 2013; 249 MB installed; BSD option) — installed and ran.
- **kuromoji (npm 0.1.2, Apache-2.0)** exists for in-browser analysis but is 41 MB unpacked: not for a single-file app. TinySegmenter (npm `tiny-segmenter`, licence pointer to its BSD-style LICENCE) segments only.
- Both analysers split, lemmatise and read test sentences correctly (e.g., 降っていた → 降る + て + いる + た; パン屋 kept as one unit in Sudachi mode C).
- **They do not detect bad Japanese:** 「猫を魚が食べましたた。」 passed with every token "ok" in both; a nonsense word (ぴょろりん) was split into single-kana pieces with no unknown-word flag. So use them as **vocabulary/reading gates**, not grammar checkers.
- Verification pipeline to build (all build-time, nothing shipped): (1) analyse each generated sentence with both analysers; (2) every content lemma must be in the allowed list for that sentence's level (target ≥ 95–98% known tokens, one new item at most); (3) reject sentences with single-kana noun/adverb fragments or unknown tokens; (4) compare the intended furigana with JMdict plus the override list; (5) compare against the TTS front-end reading (Q2); (6) human or second-model review of grammar and naturalness. No analyser replaces step 6.

**Licence table (Q1)**

| Source | Licence | Attribution | Bundle in single file? | Size (v1 slice) | Installs/reachable here |
|---|---|---|---|---|---|
| wordfreq data | CC BY-SA 4.0 (code Apache-2.0) | credit wordfreq + its sources | yes (derived list) | < 0.1 MB | yes, PyPI |
| JMdict | EDRDG = CC BY-SA 4.0 now (3.0 in the 2021 copy) + update duty | About/Sources screen + licence link; refresh procedure | yes | ~50 KB gzip / 1,500 words | yes (2021 data, PyPI); fresh copy no |
| KANJIDIC2 | EDRDG (+ third-party fields) | as JMdict; drop SKIP etc. | yes | ~20–40 KB for 300 kanji (est.) | yes (PyPI) |
| KRADFILE (JIS X 0208 part) | EDRDG | as JMdict | yes | small | yes (inside jamdict) |
| KanjiVG | CC BY-SA 3.0 (→ 4.0 for adaptations) | credit + "modified" | yes | 0.14–0.4 MB gzip | yes (git clone) |
| Tatoeba | text CC BY 2.0 FR (some CC0); audio mixed incl. NC/ND | cite each sentence's author | avoid | — | **no** (proxy 403) |
| UniDic 2.1.2 accent | BSD option | BSD notice | yes (accent numbers only) | tiny | yes (PyPI) |
| Open JTalk dict | BSD | BSD notice | n/a (build-time) | — | yes (pyopenjtalk-plus) |
| kanjium accents | CC BY-SA 4.0 (provenance unclear) | requested credit line | yes, as tie-breaker | tiny | yes (git clone) |
| SudachiPy + dict | Apache-2.0 | n/a (build-time) | no (202 MB) | — | yes (PyPI) |
| fugashi + unidic-lite | MIT/BSD | n/a (build-time) | no (249 MB) | — | yes (PyPI) |
| WanaKana | MIT | keep notice | yes | 20.7 KB min / 7.0 KB gzip | yes (npm) |

### Q2. Audio

**Bottom line.** Do not rely on the browser's speech voices: no Japanese voice can be guaranteed, the Android WebView has no speech API at all, and Chrome on Android may "speak" Japanese text with an English voice. **Pre-render all audio at build time with Open JTalk (pyopenjtalk-plus, HTS voice "Mei", CC BY 3.0)**. It installed and rendered here in seconds, its licences are clean, its readings and accents are good on core words, and its quality is robotic but clear. Ship MP3 (mono, 24 kHz, ~32 kbps) for universal decoding. Use `speechSynthesis` only as an optional extra for content that has no recorded clip, and only after a one-tap "did you hear Japanese?" check.

#### 2a. Browser `speechSynthesis` with Japanese
Platform-by-platform (from Readium's maintained voice list `json/ja.json`, BSD-3-Clause, last commit 2026-11-30, read via git clone `[full text]`; and Readium's `docs/WebSpeech.md` `[full text]`):

| Platform | Japanese voices listed | Quality label | Preloaded? | Notes |
|---|---|---|---|---|
| Edge (any OS) | Microsoft Nanami / Keita Online (Natural) | very high | yes (in Edge) | **online only**; Edge on Android returns an empty voice list |
| Chrome desktop (Win/Mac/Linux) | "Google 日本語" | high | yes | **online only, no offline fallback**; bug when an utterance runs longer than 14 s; no boundary events |
| Windows (Chrome/Edge, OS voices) | Microsoft Ayumi, Haruka, Ichiro | normal | flagged preloaded | I could not verify whether an English-language Windows install has them without adding Japanese speech; test on devices |
| macOS / iOS / iPadOS (Safari and every iOS browser) | Kyoko, O-Ren (preloaded); Otoya, Hattori (download) | low–normal; Hattori high | Kyoko, O-Ren yes | Safari does not list downloaded voices; some voices appear twice; `default` is true for every voice |
| Android (Google engine) | 4 Google voices (ja-jp-x-htm/jab/jac/jad, local + network) | high | flagged preloaded | Readium's general note: on Android only the system language and some popular languages are preloaded; Chrome on Android lists languages whose voice data are **not installed** and then **falls back to an English voice**; first utterance may take up to a minute |
| ChromeOS | Google/Chrome OS 日本語 1–4 | high | yes | voice packs often uninstalled by updates |
| Samsung devices / Samsung TTS engine | not covered by Readium | — | — | unknown: measure with the device probe |
| **Android WebView** | **none: API absent** | — | — | the Chromium deprecation post (2018) says WebView does not support the Web Speech API; caniuse marks the WebView entry unsupported; a 2026 report on WebView/Chromium 138 found `speechSynthesis` undefined `[full text of the post]` |
| Firefox | no voices of its own; uses OS voices | — | — | Firefox on Android uses odd language codes such as `eng-US-f000` |

Other known problems:
- **User activation:** Chrome planned (2018) to make `speak()` fail with an error unless autoplay rules are met, matching iOS Safari; the right to speak in an iframe depends on that frame or a parent having had a user activation `[full text: blink-dev intent]`. So the first `speak()` must come from a tap, and a sandboxed preview iframe adds risk. I found no source on `speechSynthesis` inside sandboxed iframes specifically: treat it as untested, and probe it.
- **Voice list loading:** `getVoices()` may be empty at first in Chrome; listen for `voiceschanged` (the Readium doc does not discuss this event; this is standard practice, not verified from a source here). Language tags vary (`ja-JP`, `ja_JP`, `jpn-JPN-…`): match on a lowercase prefix `ja`.
- **Online voices** (Edge Natural, Chrome desktop Google) break the offline promise and send text to a vendor's server; that is a privacy point worth stating in the app's About page if they are used at all.
- **Quality:** per Readium, Apple's preloaded Kyoko/O-Ren are "low/normal"; the best voices are online-only.

**Recommendation (2a):** treat browser speech as a fallback layer: (1) pick a voice whose `lang` starts with `ja`, preferring `localService === true`; (2) on first use, play one known word and ask "Did you hear Japanese?" (one tap; remember the answer per device); (3) never let any exercise *require* it; (4) record in the device probe: `speechSynthesis` present, number of `ja` voices, their names and `localService`, and the yes/no answer.

#### 2b. Pre-rendered open TTS `[hands-on]`
**Rendered here: Open JTalk via `pyopenjtalk-plus 0.4.1.post10` (PyPI).**
- Licences, read from the installed package: wrapper **MIT** (© 2018 Ryuichi Yamamoto; fork by tsukumijima); Open JTalk engine **modified BSD**; system dictionary **BSD** (© NAIST 2009 and © UniDic Consortium 2011–2017; custom naist-jdic plus UniDic-CSJ 2.2.0 additions); voice **HTS voice "Mei", © 2009–2013 Nagoya Institute of Technology, CC BY 3.0** (MMDAgent project); optional accent estimator "marine" Apache-2.0. Plain `pyopenjtalk` downloads its dictionary from a GitHub release asset at first run, which is refused here; `pyopenjtalk-plus` bundles it (package 136 MB installed).
- Required credit for the audio: "Japanese speech synthesised with Open JTalk (modified BSD) using the HTS voice 'Mei' by Nagoya Institute of Technology (CC BY 3.0)". Keep the BSD notices in `DATA-LICENSES`.
- Speed: 30 clips (20 words + 10 sentences) rendered in **1.7 s** on 2 CPU cores. A full 2,500-clip set takes minutes.
- Durations (48 kHz output): words 1.11 s untrimmed (0.94–1.30), **0.49 s after trimming silence**; sentences 2.63 s untrimmed, **2.10 s trimmed** (10 sentences of 10–27 morae).
- Speaking rate at default speed: **7.7 morae/s** (5.9–8.9). `speed=0.85` lengthened a sentence from 2.60 s to 3.06 s (about 6.5 morae/s), a sensible beginner default.
- **Clipping found:** raw output exceeds the 16-bit range (one sentence peaked at 36,238, with 19 samples over full scale). Normalising to a −1 dBFS peak before conversion removed it (flat factor 0). Integrated loudness of an unnormalised sentence was −17.1 LUFS. Recommendation: peak-normalise each clip to −1 dBFS, then loudness-match the set to about −18 LUFS.
- **Readings:** front-end reading test on 14 context-dependent items: 今日 (きょう), 一日中 (いちにち), 四月一日 (ついたち), 何を (なに), 方 (かた / ほう), 行った (いった / おこなった), 大人, 二十歳 (はたち), 上手, 人気 were all right. 何時 came out ナニジ until `onnxruntime` was installed (it enables the package's 何-reading model); then it was correct. **One error remained: 生物 read as セーブツ where なまもの was meant**, a true homograph. Unlike the UniDic analysers, it reads 私 as ワタシ.
- **Accent:** front-end accent values are correct on the standard minimal pairs (橋 2, 箸 1, 端 0; 雨 1, 飴 0); see 1.7 for agreement with other sources.
- Quality judgement (mine; I cannot listen): HTS statistical-parametric voices are intelligible but buzzy and flat compared with neural voices; that matches the voice's age (2009–2013). Fine for words and short sentences; not pleasant for long listening.

**Size estimate (measured on the trimmed clips, projected to 1,500 words + 1,000 sentences):**

| Format | per word | per sentence | 1,500 + 1,000 total | as base64 inside HTML |
|---|---|---|---|---|
| MP3 32 kbps mono 24 kHz | 2,440 B | 8,887 B | **12.5 MB** | 16.7 MB |
| MP3 48 kbps | 3,542 B | 13,211 B | 18.5 MB | 24.7 MB |
| Opus 16 kbps (WebM) | 1,649 B | 5,283 B | 7.8 MB | 10.3 MB |
| Opus 24 kbps (WebM) | 2,057 B | 7,113 B | 10.2 MB | 13.6 MB |
| Opus 24 kbps (Ogg) | 1,554 B | 6,252 B | 8.6 MB | 11.4 MB |
| AAC 32 kbps (m4a) | 2,799 B | 9,490 B | 13.7 MB | 18.3 MB |

- Codec support: caniuse lists Opus as fully supported on iOS Safari only from **18.4**, "partial" on earlier iOS and on all macOS Safari versions `[full text: caniuse table]`. MP3 is the safe single format.
- **Recommendation (sizes):** the single offline HTML should carry kana (about 110 sounds) plus the first ~300–500 core words and ~200 sentences as MP3 32 kbps (≈ 2–3 MB, ≈ 3–4 MB base64), stored as one concatenated "audio sprite" with an offset table (one container header, one decode). The GitHub Pages build can lazy-load the rest as separate files. If one file must hold everything, expect ~17 MB of base64 with MP3.

**Other engines considered (not rendered here):**
- **Kokoro-82M**: weights Apache-2.0 `[full text: model card]`. Japanese voices jf_alpha (grade C+), jf_gongitsune (C), jf_nezumi (C−), jf_tebukuro (C), jm_kumo (C−); four of them name CC BY sources (Koniwa) that need credit `[full text: VOICES.md]`. The author's own grades say Japanese is weak (little data). Training data include synthetic audio from closed commercial TTS, which is a provenance point to weigh. Weights live on Hugging Face (refused here), so I could not test it.
- **Piper**: PyPI `piper-tts 1.9.0` is **GPL-3.0-or-later** (project OHF-voice/piper1-gpl) per package metadata, and it ships a Japanese phonemiser. Excluded by the project's no-GPL rule; voices are on Hugging Face anyway.
- **VOICEVOX**: free for commercial use, but generated audio falls under each voice library's own terms and needs a credit naming VOICEVOX and the voice; the terms also mention conditions on licensing generated audio to third parties `[secondary: Re-BIRTH article, 2026-10-27, summarising the official terms]`. Not an open licence: do not use for shipped assets.

#### 2c. Speech recognisers to verify rendered clips
- On PyPI: `openai-whisper 20250625` (code and weights **MIT**, per its README), `faster-whisper 1.2.1`, `vosk 0.3.45`, `sherpa-onnx 2.0.3` (Apache-2.0), `pywhispercpp 1.5.1`. No ReazonSpeech or kotoba-whisper packages on PyPI.
- **None can run here:** their model weights come from hosts the proxy refuses (Whisper: `openaipublic.azureedge.net` 403; Vosk: `alphacephei.com` 403; faster-whisper, pywhispercpp and ReazonSpeech: Hugging Face; sherpa-onnx: GitHub releases).
- **What works instead, and is arguably the better check for learner audio:** (1) compare the TTS front-end reading (`pyopenjtalk.g2p(text, kana=True)`) with the intended JMdict reading and the hand-checked override list, and fail the build on any mismatch (this catches 何時-type errors, the main failure mode); (2) signal checks: no clipping (peak ≤ −1 dBFS), loudness within ±2 LU of the target, silence trimmed, speaking rate inside 5.5–8.5 morae/s; (3) on a machine with normal internet, a Whisper (MIT) round trip with a character error rate threshold as a second gate; (4) the owner listens to a random 2% sample.

### Q3. v1 content plan

**Bottom line.** v1 = all kana (with stroke order from KanjiVG) + **1,500 core lemmas** chosen by corpus frequency and taught in small situational sets that never mass words from one semantic category + **~300 kanji** reached through those words, introduced component-first (KanjiVG trees) + **~40 grammar points** in five stages, sequenced by corpus frequency, with recognition before production + an adaptive **5-minute placement** (kana gate, frequency-band vocabulary with pseudowords, a listen-and-fill-one-kana processing task). Level labels: our own stage names; JLPT and CEFR appear only as descriptive, unofficial comparisons in the guide.

#### 3.1 Kana sets
- Counts (standard inventory; arithmetic mine): hiragana 46 basic (incl. ん) + 25 with voicing marks (20 dakuten, 5 handakuten) + 33 contracted sounds (きゃ-type: 7 plain rows × 3 + 3 voiced × 3 + ぴ × 3) = **104 sound units**, plus small っ and long-vowel spelling rules. Katakana: the same 104 + the long mark ー + about 20–30 extended loanword spellings (ティ, ファ, ウィ, ジェ, チェ, ヴ …).
- Stroke order for all of them comes from KanjiVG (86 hiragana-range and 87 katakana-range SVGs present in the repo, `[hands-on]`).
- **Mnemonics:** the evidence is thin. Manalo, Mizutani & Trafford (2004) `[full text]`: pictorial-mnemonic tutorials for 27 self-selected struggling students raised the course pass rate from 51.41% to 64.81% (t(26) = 2.50, p < .05) but not the mean score (51.39% → 55.81%, n.s.); no control for instruction time, no delayed test; students rated kana mnemonics 4.16/5 useful. Matsunaga (2003) `[abstract only]`: 66 beginners in the US, 40 hiragana in four computer sessions, four methods (picture + sound mnemonic, picture only, sound only, flash cards); picture + sound helped on the immediate self-test only for learners whose first script is Roman; **on the 2–5-day delayed test no method beat flash cards for either group**. Recommendation: offer a picture/sound hint as an optional scaffold shown after a miss, not as the method; rely on retrieval practice with spacing, plus tracing (Q4).
- **Confusable kana** (my own list from shape similarity, not from a source): シ/ツ, ソ/ン, ノ/メ, ク/ケ/タ, ウ/ワ/フ, コ/ユ, チ/テ, ぬ/め, は/ほ, わ/れ/ね, る/ろ, さ/ち, い/り, あ/お. Nakata & Suzuki (2019) found massed related items produce within-set confusions (below), so: teach each member separately first, then run interleaved contrast drills once each is stable.
- Order: gojūon rows give 5-item sets with shared consonants (a natural chunk); mix in one or two high-frequency words per set as soon as they are spellable, so kana are retrieved in words early. Katakana can start after ~50% of hiragana is stable; loanwords are 131 of the top 1,500 core lemmas (8.7%) and give English speakers quick wins.

#### 3.2 Core vocabulary: size and order
- **Size for v1: 1,500 content lemmas** (+ ~80 particles/auxiliaries taught as grammar). Measured proxy (1.1): top 1,000 content lemmas + all function words = 71.6% of wordfreq token mass; 1,500 = 74.6%; 2,000 = 76.7%; 3,000 = 79.6%; 5,000 = 82.8%. I found no open Japanese-specific coverage study within budget (two searches; the most relevant thesis record was withdrawn). Treat these figures as a rough proxy, not a reading threshold.
- **Order: frequency first, theme inside the band.** Rank by lemma frequency (wordfreq re-lemmatised with UniDic), confirm with JMdict common markers (1,424 of the top 1,500 are marked), then hand-curate (remove noise, use JMdict kana spellings for `uk` words, add classroom-essential words that frequency underrates, such as 駅, 切符, 曜日). Inside each 100–150-word band, build **situational sets** (at the station, ordering food, time and dates), because those give sentence material.
- **Never mass semantic coordinates** (colours, family members, body parts, weekdays, animals). Nakata & Suzuki (2019) `[full text, CC BY 4.0]`: 133 Japanese students learned 48 English nouns in sets of six coordinates or six unrelated words. Relatedness did not lower recall overall (delayed: 21.95% vs 22.54%), but **massed related sets raised within-set confusions** (learning phase 8.22% vs 2.69%, d = 0.86; delayed posttest 6.32% vs 0.47%), and spacing cut them (delayed related massed 6.32% vs spaced 3.70%, d = 0.31). The spacing benefit was larger for unrelated items (delayed d = 0.72) than related ones (d = 0.38). Massed learners also predicted 31.70% but scored 16.12%, a large overconfidence gap. Design: spread category members across sessions (at most two from one category in a session, never adjacent), and add a later "contrast round" that interleaves them on purpose.
- Everyday-memory angle (overlaps with other agents' briefs): numbers, prices, times, dates, names and directions are both high-utility and everyday-memory targets; include them early but spread as above.

#### 3.3 Kanji: set and order for v1
- **Size: ~300 kanji** = the kanji needed by the first ~500–600 core lemmas (the top 500 non-`uk` lemmas need 326 distinct kanji, 288 of them school-grade) plus a few frequent stand-alone kanji. For scale: the top 250 kanji by frequency cover 58.7% of kanji occurrences, top 500 cover 76.3%, and the 801 kanji needed by all 1,500 core lemmas would be a v2 target.
- **Order: word-driven, component-ready.** A kanji enters when (a) a core word needs it and (b) its components (from the KanjiVG tree) are known or taught in the same step. Teach readings through words, not as lists (a kanji's reading depends on the word); show furigana until a kanji is learned, then fade it.
- Evidence for component-based teaching: Flaherty & Noguchi (1998) `[full text]`: 29 English-L1 adults, 30 kanji; component analysis with stories beat whole-kanji drilling on short- and long-term tests (e.g., long-term meaning, Japan group 25.33 vs 14.44 of 30; F(1,28) = 34.69); at one month the advantage held in Japan but not in Ireland. Small, confounded study (7–8 per cell, different materials and teachers). Xu, Chang & Perfetti (2014) `[full text]` on Chinese characters: for 48 beginners, **grouping six characters that share a radical** beat spreading them out on meaning production (.40 vs .27 posttest), character production (.24 vs .15; delayed .12 vs .06) and radical-meaning awareness (.87 vs .72), but cost sound matching (.56 vs .65), which the authors put down to visual similarity; no effect for intermediates.
- Recommendation: **group-then-interleave**: introduce 3–6 kanji sharing a component together for beginners, then schedule their later reviews interleaved with other families, and add contrast drills for look-alikes (e.g., 待/持/特, 未/末, 土/士). Write our own component names and keywords; do not reuse the keyword lists or order of any commercial kanji book.

#### 3.4 Grammar points, beginner → intermediate
Three inputs: (1) corpus frequency of grammatical forms in wordfreq's Japanese data `[hands-on]` (rank among all tokens); (2) acquisition-order findings reported in Hüter (1998) `[full text, chapters 1–4; findings of others are secondary through this thesis]`; (3) the usual textbook order (my own knowledge, not sourced here).
- Frequency ranks (web/social/subtitle text): の 1, に 2, て 3, は 4, が 5, た 6, を 7, で 8, と 10, ない 12, も 13, だ 14, か 16, から 18, です 19, よ 21, ます 22, こと 24, ね 27, てる (contracted ている) 28, そう 43, たら 45, ば 46, けど 48, よう 50, たい 55, まで 57, なら 60, れる 70, ので 84, なかっ 98, られ 99, かも 123, みたい 134, せる 229, らしい 379. Plain forms (だ, た, ない) far outrank polite ones (です, ます), and conditionals (たら, ば) sit near rank 45, earlier than typical textbook placement.
- Acquisition findings (secondary via Hüter 1998): in L1 Japanese (Clancy 1985), tense and negation come early, V-te iru follows, past negative comes last among inflections, passives and causatives late; in L2 (Kanagy), negation appears first as an unanalysed じゃない on nouns, then verbs, adjectives last, non-past before past; は is used before が and を, and learners over-use の to join adjectives and clauses to nouns. Hüter's own learners did not acquire structures in the order taught; only one of them produced a passive in an elicitation task after more than a year of instruction.
- **Proposed v1 sequence** (my synthesis; each stage gives recognition first, then production):
  - Stage 1: N は N です / じゃないです; か questions; N の N; こ・そ・あ・ど words; も; numbers and counters for time, price and people.
  - Stage 2: verbs in ます / ません / ました / ませんでした; を, に (time, goal), で (place of action), へ, と (with); あります / います; い- and な-adjectives (present, negative; past later, matching the late adjective inflection finding); 好き / ほしい with が; から / まで (time, place).
  - Stage 3: て-form (link, ～てください, ～ている / ～てる); plain forms (dictionary, ない, た, だ), **recognised early because they dominate real input**; ～たい; reason から, contrast けど.
  - Stage 4: たら, ば, なら, と conditionals; potential (れる / られる); ～と思う; そう / みたい / かもしれない; ので, のに; ～たことがある; ～ながら.
  - Stage 5 (intermediate): passive, causative (late in acquisition), giving and receiving (あげる / くれる / もらう and their て-forms), relative clauses, basic honorific and humble forms.
- Teaching consequence of the "not in taught order" finding: keep the stages as a production syllabus, but **recycle earlier forms constantly and expose later forms receptively** (in listening and reading items) before asking for them.

#### 3.5 Level labels and trademarks
- The JLPT has five levels (N5 lowest to N1) since the 2010 revision (four levels before); the organisers describe N5 as understanding "some basic Japanese" and N4 as "basic Japanese"; **no official vocabulary or kanji lists are published for the current levels** `[secondary: Wikipedia, citing the JLPT organisers]`. The Japan Foundation publishes a correspondence between JLPT scores and CEFR (N5 pass 80+ ≈ A1; N4 pass 90+ ≈ A2; N3 104+ ≈ B1, 95–103 ≈ A2), and score reports show a CEFR level from December 2025 `[secondary: same]`. Self-reported study hours for learners without kanji background: N5 325–600 h, N4 575–1,000 h, N3 950–1,700 h `[secondary: same, citing self-reported data for students living in Japan, 2010–2015, published by the Japanese Language Education Center]`.
- KANJIDIC2's `jlpt` field is the **old 4-level** scheme (1.3) and must not be shown as N-levels.
- Trademark status: **not verified** (the official JLPT site served only a maintenance page twice; my search found no trademark statement). Conservative rule meanwhile: in the app, levels are our own (e.g., "Stage 1–5" or a named scale of the app's own), and "JLPT"/"N5" appear only in the guide as descriptive comparisons, e.g. "v1's content is roughly the scope that learners associate with the two lowest JLPT levels (unofficial comparison; the JLPT is run by the Japan Foundation and JEES and publishes no word lists; this app is not affiliated)". Players may still choose "about N5 / N4" as a self-report option in placement.
- Community "N-level" word lists (e.g., the lists kanjium credits to tanos.co.uk) are unofficial approximations; I did not check their licences. Do not depend on them.

#### 3.6 What a good placement must cover
1. **Kana gate** (≤ 60 s): sound → kana and kana → sound for a sample of ~12 hiragana and ~8 katakana, timed. Failing it sends the player to the kana module at once (keeps the two-minute start).
2. **Vocabulary breadth by frequency band** (adaptive over bands of 250 lemmas): yes/no checklist with **~20% pseudowords** (phonotactically legal, generated, checked absent from JMdict and wordfreq), scored as **hit rate and false-alarm rate separately**; and a short meaning-choice check on a few "yes" items to keep self-report honest. Harsch & Hartig (2016) `[full text]`: in 559 German secondary students learning English, a yes/no test (100 words + 20 pseudowords) explained R² = .32 of listening and .24 of reading (observed scores), while a C-test explained .58 and .53, and the yes/no test added almost nothing once the C-test was included; they advise keeping hits and false alarms as separate scores. So the yes/no part is for **vocabulary band only**, not for overall level.
3. **Processing / grammar** (C-test-like for Japanese): a sentence is heard and shown; the player picks the missing kana (a particle or an inflection ending) within a few seconds. This mirrors the published SPOT design (audio + text, one hiragana blank chosen for its grammar, 3 s per item, ~60 items), which its developers present as a quick measure of overall ability that separates a group into 2–4 levels and is not a diagnostic tool `[full text: TTBJ teacher guide]`. **Write original items only** (SPOT, J-CAT and JLPT items are others' copyright; the project forbids copied test items).
4. **Kanji**: reading and meaning recognition for a sample from the band reached in step 2.
5. **Listening**: only if audio works on the device (it doubles as the audio check from Q2).
6. Self-report (prior study, scripts known) as a prior, never as the result.
- Total ≤ 5 minutes, adaptive stopping, skippable ("start from zero"), re-estimated continuously during training (the owner asked for this). Use alternate forms (parallel item pools) so placement can be re-run as a probe.

### Q4. Answer input

**Bottom line.** Do not require the system Japanese keyboard (IME): most beginners do not have one, its candidate list gives away kanji answers, and Enter-during-composition breaks naive web forms. Default to **in-app romaji → kana conversion** on physical keyboards and **kana tiles** on phones, with **multiple choice** for receptive items and **tracing/handwriting** for kana and kanji form learning. Treat answer format as a **difficulty dimension** (choice → tiles → free typing → typing from audio only) that the adaptive engine moves along.

#### 4.1 Typed Japanese with the system IME
- Needs setup: a Japanese input source on desktop or a Japanese keyboard on the phone. Beginners rarely have one, so it cannot be the default (no source measured how many learners have one; this is an assumption to check with the device probe or a setup question).
- **Web-app pitfalls (Chrome developer guide, updated 2026-11-01, `[full text]`):** Enter confirms an IME conversion, so an Enter-to-submit handler sends half-composed text. Fix: in `keydown`, if `key === 'Enter'`, call `preventDefault()`, then return when `event.isComposing` is true or `keyCode === 229`; Safari delivers `compositionend` before the confirming `keydown` (WebKit bug 165004), which the 229 check covers; a fallback ignores Enter within 50 ms of `compositionend`. Always keep a real submit button.
- Learning problem (my analysis): the IME converts kana to kanji by offering candidates, so a kanji-writing item becomes a recognition task; for kana answers it may auto-convert to kanji. Use it only as an opt-in "I have a Japanese keyboard" mode for intermediate players, checking answers in kana space (convert any kanji the IME inserted back to its reading only if it matches the target word exactly).

#### 4.2 Romaji typed and converted to kana in the app `[hands-on]`
- WanaKana 5.3.1 (npm, MIT, 20.7 KB minified, 7.0 KB gzip) converts as you type and works on any keyboard. Its MIT notice must stay in the bundled code (the copyright line names the community of the commercial kanji app the library came from; it is a required notice, not branding, but the lead may prefer to avoid it). A home-made converter of ~200 lines is the alternative.
- Behaviour found by testing 44 inputs (`tmp/r4/scripts/wk_test.js`): Hepburn and Kunrei both work (shi/si, tsu/tu, chi/ti, ji/zi); っ from doubled consonants works (kitte → きって); long marks work (ka-do → かーど); uppercase input gives katakana (KAADO → カアド). **Pitfalls:** `konnichiwa` in IME mode becomes **こんいちわ** (nn is read as ん); `shimbun` (Hepburn m before b) becomes **しmぶん**; `honya` becomes **ほにゃ** (needs `hon'ya`/`honnya`); macrons (`gakkō`) are not converted; `tokyo` → ときょ (learners often drop long vowels); `dzu` unsupported; the particle は is typed as `wa` by most learners.
- **Answer checking must therefore be tolerant and diagnostic:** compare in a normalised kana space, accept は/わ, を/お, へ/え for particles, n/n'/nn/m before b-m-p, and ō/ou/oo; but treat missing long vowels, missing っ and wrong ん as real errors with specific feedback ("long vowel: とうきょう"), because they change words.
- Phone keyboards: set `autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"` on the input (standard HTML attributes; not from a source here). Romaji typing is slow on phones, so prefer tiles there.

#### 4.3 Kana tiles (on-screen kana keyboard or tile bank)
- No install, fast on phones, and every answer is built from kana, so kana reading is practised on every item. Cost: it is easier than free recall because the answer's letters are visible (recognition support). Make the difficulty adjustable: tile count, confusable distractors (シ/ツ, ソ/ン …), and a full 50-key kana pad as the hardest tile mode.
- Evidence on format: Nakata (2016) `[abstract only]`: in a flashcard study (64 English-speaking students, 60 Swahili–English pairs), recall formats beat recognition for productive spelling knowledge, and recognition was the better choice when spelling knowledge is not the goal. Yanagisawa (2016) `[abstract only]`: with 18 students and 24 pseudowords, productive retrieval gave the best productive test scores, and receptive retrieval matched it on receptive tests. So match format to goal and move items toward recall as they stabilise.

#### 4.4 Multiple choice
- Fastest, works everywhere, right for receptive goals and for brand-new items (first exposure), and for English-meaning answers (typed English meanings are hard to grade fairly). Weak for production. Distractors drawn from the same semantic category create exactly the confusions Nakata & Suzuki (2019) measured, so pick distractors by form (similar kana or kanji) when the goal is discrimination, and avoid semantic coordinates during first learning.

#### 4.5 Tracing and handwriting on touch screens
- Wiley & Rapp (2021) `[full text, PMC]`: 42 adults (36 completed, 12 per group) learned 20 Arabic letters by copying them with a pen on a tablet, by typing them on a keyboard, or by visual judgement, with identical displays and timing. Writers reached criterion in 3.67 sessions (typing 3.92, visual 4.25); at posttest, letter **recognition did not differ**, but writers did better on letter writing (91.0% vs typing 78.5% vs visual 64.5%), letter naming (93.4% vs 86.2% vs 82.8%) and word spelling (76.3% vs 62.3% for typing, p < .05). Small groups; not preregistered.
- Design: kana and kanji tracing (with fading guides) and free writing graded **stroke by stroke** against KanjiVG paths (order, direction, start/end region). For free-form kanji recognition there is KanjiCanvas (MIT, 16 KB minified; its reference patterns are 6.7 MB / 2.4 MB gzip for the full set, so ship only the v1 subset) `[hands-on: git clone]`. Finger on a phone is not a pen on a tablet: that difference is untested (a bet, see section 2).

#### 4.6 Rendering note (engineering, not from a source here)
- Mark every Japanese text node with `lang="ja"` so systems pick Japanese rather than Chinese glyph shapes for shared characters, and check in the device probe that a few kana and kanji render (tofu detection by measuring glyph width). Bundling a Japanese font (e.g., a subset of an OFL-licensed font) is possible but was not measured here.

#### 4.7 Recommended defaults
| Item type | Phone default | Desktop default | Harder step |
|---|---|---|---|
| Kana learning | trace + sound→kana choice | same | free writing from sound |
| Word, meaning → Japanese | kana tiles | romaji→kana typing | typing from audio only, then under time limit |
| Word, Japanese → meaning | multiple choice | multiple choice | type the meaning, self-graded with a check |
| Kanji reading | kana tiles | romaji→kana typing | reading in a new compound |
| Kanji form | tracing | tracing (mouse or pen) | free writing, stroke-graded |
| Grammar | choose the kana ending / particle | same | build the sentence from tiles |

## 2. What is recent or under-tested (2018–2026) and worth a bet

1. **Pitch-accent listening as an auditory memory channel (new for a memory trainer).** Open accent data now agree three ways on ~95% of core words (1.7), and Open JTalk renders accents correctly on minimal pairs, so a minimal-pair exercise (橋/箸/端, 雨/飴) is buildable offline at no cost. Evidence: Shport (2011, abstract only) found identification training improved English listeners on **accented** patterns with generalisation to new words and contexts, but **not on the unaccented (flat) pattern**; Hosaka & Saito (2026, CC BY, read in part) found brief perceptual stress training helped trained words (75.3% → 89.4%) far more than untrained ones (73.5% → 80.3%). Bet: teach the flat pattern explicitly ("listen for no drop"), vary speed and pitch of the synthetic voice (`speed`, `half_tone` in pyopenjtalk) for variability, and measure on **untrained words** as a near-transfer probe.
2. **Finger tracing on phones for script learning.** Wiley & Rapp (2021) showed handwriting beats typing and visual study for letter writing, naming and spelling, but with a pen on a tablet. Whether finger tracing on a phone gives the same benefit is untested; the app can test it (A/B: tracing vs tile practice on matched kana sets, measured by naming speed and writing).
3. **Group-then-interleave for kanji families.** Xu, Chang & Perfetti (2014) found grouping by shared radical helps beginners' meaning and production but costs sound discrimination and stops helping intermediates. A schedule that groups at first exposure and interleaves at review is a plausible synthesis that nobody I found has tested.
4. **Category-spread scheduling** from Nakata & Suzuki (2019, open access): measured interference from massed semantic sets, reduced by spacing, plus a 2-to-1 overconfidence gap in massed learners (predicted 31.70%, scored 16.12%). Cheap to implement; the overconfidence finding also supports showing players their calibration.
5. **Frequency-led receptive grammar.** In modern web/social text, plain forms and conditionals are among the most frequent grammatical tokens (た rank 6, ない 12, たら 45, ば 46), well ahead of where textbooks introduce them; Hüter (1998) found acquisition does not follow taught order. Bet: expose these forms receptively from Stage 2–3, demand production later.
6. **Build-time content QA with open tools (engineering, new for this project):** the reading check (TTS front end vs JMdict reading + override list) caught the 何時 error and flags homographs like 生物; the three-source accent vote; analyser-based vocabulary gating. These make "generate original items and verify them" concrete for Japanese.
7. **Placement by a listen-and-fill processing task.** The SPOT design (audio + one-kana blank, 3 s per item) is an old Japanese idea; using an original, adaptive version as both placement and a repeatable probe with alternate forms is, as far as I found, not done in learner apps.

## 3. Flags for the lead

Papers or facts that a design decision leans on and that I could **not** read in full (ranked by how much the design leans on them):

1. **Nakata, T. (2016). Effects of retrieval formats on second language vocabulary learning. IRAL 54(3), 257–289. https://doi.org/10.1515/iral-2015-0022** (paywalled; abstract only). Needed: the four conditions' exact procedures (recognition, recall, hybrid, productive recall), retention intervals, and results per test type with effect sizes. Decision affected: the answer-format ladder (4.7). Assumption meanwhile: recall formats for production goals, recognition for receptive-only goals, and a recognition-then-recall progression per item.
2. **Shport, I. A. (2011). Cross-linguistic perception and learning of Japanese lexical prosody by English listeners. PhD dissertation, University of Oregon. https://scholarsbank.uoregon.edu/items/365f9a70-f949-4d77-ac71-2b51543dd80e/full** (rights reserved; abstract only). Needed: training procedure (number of items, talkers, sessions, trials, feedback), accuracy before and after, generalisation tests, the size of the failure on the flat pattern. Decision affected: the pitch-accent bet (section 2, item 1). Assumption meanwhile: several short sessions of identification with immediate feedback improve accented patterns; the flat pattern needs an explicit cue.
3. **Kawaguchi's Processability Theory work on Japanese as a second language** (e.g., the Western Sydney records listed in my search results; not opened). Needed: the stage hierarchy of Japanese structures and its evidence. Decision affected: grammar staging (3.4). Assumption meanwhile: the five-stage order in 3.4 (frequency + Hüter's secondary findings + common practice).
4. **Matsunaga, S. (2003). Effects of mnemonics on immediate and delayed recalls of hiragana by learners of Japanese as a foreign language. Sekai no Nihongo Kyoiku 13, 19–40. https://doi.org/10.20649/00000331** (abstract only; the PDF is offered only as a download). Needed: per-method means and SDs on the delayed test; which kana rows benefited. Decision affected: whether mnemonics are a core kana method. Assumption meanwhile: optional hint only.
5. **JLPT trademark status** (not a paper). The official site served only maintenance pages. Needed: whether "日本語能力試験", "JLPT" or the "N1–N5" labels are registered trademarks and any usage policy. Assumption meanwhile: no JLPT names as level labels in the app; descriptive, non-affiliated mentions in the guide only.
6. **EDRDG update duty for a fixed-copy app** (licence section 4 is open-ended). Needed: the lead's decision on a release-time refresh procedure, run outside this container (EDRDG hosts do not resolve here).

All parameters that depend on items 1–4 should live in one config block (answer-format ladder thresholds, accent-module on/off and session length, grammar stage table, kana hint policy) so they can be changed in minutes.

## 4. Access list (sources tried and not opened)

| Source | Link | What blocked it |
|---|---|---|
| Tatoeba Japanese sentence export | https://downloads.tatoeba.org/exports/per_language/jpn/jpn_sentences.tsv.bz2 | agent proxy 403 ("no rule ... allows this host") |
| JMdict current release (EDRDG) | http://ftp.edrdg.org/pub/Nihongo/JMdict_e.gz | host did not resolve from the container |
| Wiktionary Japanese extracts (kaikki.org) | https://kaikki.org/dictionary/Japanese/index.html | agent proxy 403 |
| Vosk small Japanese model | https://alphacephei.com/vosk/models/vosk-model-small-ja-0.22.zip | agent proxy 403 |
| Whisper model weights | https://openaipublic.azureedge.net/main/whisper/models/ (tiny.pt) | agent proxy 403 |
| Kokoro, Piper voices, faster-whisper, ReazonSpeech models | huggingface.co | refused host per brief (not attempted with curl) |
| pyopenjtalk dictionary, KanjiVG release zips, jmdict-simplified releases, sherpa-onnx models | GitHub release assets | refused per brief (not attempted); worked around via pyopenjtalk-plus and git clone |
| Thesis "In what order should learners learn Japanese vocabulary? A corpus-based approach" (Victoria University of Wellington) | https://ir.wgtn.ac.nz/handle/123456789/28233 | record withdrawn |
| Matsunaga (2003) full PDF | https://jpf.repo.nii.ac.jp/record/337/files/Sekai13_matsunaga.pdf | redirects to a signed download-only URL (not followed); abstract read on https://jpf.repo.nii.ac.jp/records/337 |
| Matsunaga (2003) CiNii record | https://cir.nii.ac.jp/crid/1390009224882398592 | page rendered empty |
| Nakata (2016) IRAL | https://www.degruyterbrill.com/document/doi/10.1515/iral-2015-0022/html | paywall (abstract only) |
| Shport (2011) dissertation | https://scholarsbank.uoregon.edu/xmlui/handle/1794/12087 | rights reserved; abstract only on record page |
| JLPT official FAQ / policy / mock-test pages | https://www.jlpt.jp/e/faq/ · https://jlpt.jp/e/policy.html · https://www.jlpt.jp/sp/mogiinfo/index.html | site in maintenance mode |
| KanjiCafe KRADFILE grant | http://www.kanjicafe.com/kradfile_license.htm | not in search results (not fetched); only matters beyond JIS X 0208 |
| Kawaguchi PT studies on Japanese | https://researchers.westernsydney.edu.au/en/publications/processability-theory-and-japanese-as-a-second-language/ | not opened (budget) |
| Hüter (1998) thesis, later chapters | https://core.ac.uk/download/159465077.pdf | read the first 200,000 of 500,000 characters only (budget) |

Not a block, for the record: one Cambridge link and one Wikipedia link redirected to URLs outside my search results; I read the same documents through a mirror (Nakata & Suzuki) and the cloud browser (Wikipedia), reading only.

## 5. References

Read levels: `[full text]` = I read the document (for long theses: the part stated); `[abstract only]`; `[secondary: X]`; `[hands-on]` = installed, ran or read files inside the package or repository.

**Data, software and licences**
- wordfreq 3.1.1 (R. Speer). PyPI https://pypi.org/project/wordfreq/ ; https://github.com/rspeer/wordfreq/ `[hands-on: README licence section, data files]`
- jamdict 0.1a11.post2 and jamdict-data 1.5 (compiled 17 Apr 2021). https://github.com/neocl/jamdict ; https://github.com/neocl/jamdict_data `[hands-on: database, bundled EDRDG LICENSE.md, kradfile-u header]`
- EDRDG. General Dictionary Licence Statement. https://www.edrdg.org/edrdg/license.html `[full text]`; sample acknowledgements https://www.edrdg.org/edrdg/sample.html `[full text]`
- KanjiVG (U. Apel), CC BY-SA 3.0. https://github.com/KanjiVG/kanjivg `[hands-on: README, COPYING, 5 kanji SVGs, file list]`
- SudachiPy 0.7.0 and SudachiDict core 20261015 (Works Applications), Apache-2.0. https://github.com/WorksApplications/sudachi.rs ; https://github.com/WorksApplications/SudachiDict `[hands-on]`
- fugashi 1.5.2 (MIT AND BSD-3-Clause) and unidic-lite 1.0.8 (UniDic 2.1.2; GPL/LGPL/BSD). https://github.com/polm/fugashi ; https://github.com/polm/unidic-lite `[hands-on: COPYING, BSD file]`
- pyopenjtalk-plus 0.4.1.post10 (MIT; Open JTalk modified BSD; dictionary BSD; HTS voice "Mei" CC BY 3.0, Nagoya Institute of Technology). https://github.com/tsukumijima/pyopenjtalk-plus `[hands-on: licence files, rendering]`
- kanjium (CC BY-SA 4.0). https://github.com/mifunetoshiro/kanjium `[hands-on: README, accents.txt]`
- WanaKana 5.3.1 (MIT). https://www.npmjs.com/package/wanakana `[hands-on]`
- KanjiCanvas (MIT; D. Klein, S. Clydesdale). https://github.com/asdfjkl/kanjicanvas `[hands-on: LICENSE, README, file sizes]`
- kuromoji 0.1.2 (Apache-2.0), tiny-segmenter 0.2.0 (npm registry metadata) `[hands-on: metadata only]`
- openai-whisper 20250625 (MIT, README states weights MIT), vosk 0.3.45, sherpa-onnx 2.0.3 (Apache), faster-whisper 1.2.1, pywhispercpp 1.5.1, piper-tts 1.9.0 (GPL-3.0-or-later) `[hands-on: PyPI metadata and package files]`
- Readium Foundation. Readium Speech: Japanese voice list `json/ja.json` and `docs/WebSpeech.md` (BSD-3-Clause). https://github.com/readium/speech ; https://raw.githubusercontent.com/readium/speech/HEAD/docs/WebSpeech.md `[full text]`
- H. Gardeur. Web speech recommended voices. https://github.com/HadrienGardeur/web-speech-recommended-voices `[full text of README]`
- Tatoeba. Terms of use (effective 24 April 2022). https://www.tatoeba.org/en/terms_of_use `[full text]`
- Kokoro-82M model card and VOICES.md (hexgrad). https://huggingface.co/hexgrad/Kokoro-82M ; https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md `[full text]`
- Re-BIRTH. "VOICEVOXを商用で使うには｜クレジットとキャラクター規約の確認手順" (2026-10-27). https://re-birth-ai.com/voicevox-commercial-use-credit-guide/ `[full text; secondary for the official VOICEVOX terms]`

**Browser speech, codecs, input**
- Xibo Community (2026-07-18). Android Player: speechSynthesis / Web Speech API unavailable in WebView (Chromium 138). https://community.xibo.org.uk/t/android-player-speechsynthesis-web-speech-api-unavailable-in-webview-chromium-138/38219 `[full text]`
- caniuse: SpeechSynthesis getVoices. https://caniuse.com/mdn-api_speechsynthesis_getvoices `[full text of table]`; Opus audio format https://caniuse.com/opus `[full text of table]`
- Chromium blink-dev (2018-06-22). Intent to Deprecate: speechSynthesis.speak without user activation. https://groups.google.com/a/chromium.org/g/blink-dev/c/XpkevOngqUs `[full text]`
- Chrome for Developers (updated 2026-11-01). IME-safe enter-to-submit. https://developer.chrome.com/docs/modern-web-guidance/guides/forms/ime-safe-enter-submit `[full text]`

**Learning research**
- Nakata, T., & Suzuki, Y. (2019). Effects of massing and spacing on the learning of semantically related and unrelated words. Studies in Second Language Acquisition, 41(2), 287–311. https://doi.org/10.1017/S0272263118000219 (CC BY 4.0) `[full text]`
- Flaherty, M., & Noguchi, M. S. (1998). Effectiveness of different approaches to kanji education with second language learners. JALT Journal, 20(2), 60–78. https://jalt-publications.org/sites/default/files/pdf-article/jj-20.2-art4.pdf `[full text]`
- Xu, Y., Chang, L.-Y., & Perfetti, C. A. (2014). The effect of radical-based grouping in character learning in Chinese as a foreign language. The Modern Language Journal, 98(3), 773–793. https://www.lrdc.pitt.edu/perfettilab/pubpdfs/ChineseRadicalBasedGrouping.pdf `[full text]`
- Manalo, E., Mizutani, S., & Trafford, J. (2004). Using mnemonics to facilitate learning of Japanese script characters. JALT Journal, 26(1), 55–78. https://jalt-publications.org/sites/default/files/pdf-article/jj-26.1-art3.pdf `[full text]`
- Matsunaga, S. (2003). Effects of mnemonics on immediate and delayed recalls of hiragana by learners of Japanese as a foreign language (in Japanese). Sekai no Nihongo Kyoiku, 13, 19–40. https://doi.org/10.20649/00000331 `[abstract only]`
- Quackenbush, H., Nakajo, K., Nagatomo, K., & Tawada, S. (1989), hiragana mnemonics study `[secondary: Matsunaga 2003 abstract]`
- Wiley, R. W., & Rapp, B. (2021). The effects of handwriting experience on literacy learning. Psychological Science. https://doi.org/10.1177/0956797621993111 ; https://pmc.ncbi.nlm.nih.gov/articles/PMC8641140 `[full text]`
- Nakata, T. (2016). Effects of retrieval formats on second language vocabulary learning. IRAL, 54(3), 257–289. https://doi.org/10.1515/iral-2015-0022 `[abstract only]`
- Yanagisawa, A. (2016). The effects of receptive and productive word retrieval practice on second language vocabulary learning. KATE Journal, 30, 139–152. https://doi.org/10.20806/katejournal.30.0_139 `[abstract only]`
- Harsch, C., & Hartig, J. (2016). Comparing C-tests and Yes/No vocabulary size tests as predictors of receptive language skills. Language Testing, 33(4), 555–575. https://doi.org/10.1177/0265532215594642 ; https://www.pedocs.de/volltexte/2018/14980/pdf/0265532215594642_A.pdf `[full text]`
- TTBJ Project Team. Tsukuba Test-Battery of Japanese, teacher guide (SPOT and other tests). https://ttbj.cegloc.tsukuba.ac.jp/doc/teacher/doc_en.pdf `[full text]`; Kobayashi & Ford (1992) and later SPOT papers `[secondary: TTBJ guide]`
- Hüter, K. I. (1998). The acquisition of syntax and morphology by learners of Japanese as a second language. PhD thesis, Australian National University. https://core.ac.uk/download/159465077.pdf `[full text: first ~40% (chapters 1–4)]`; Clancy (1985), Kanagy (1991, 1994), Doi & Yoshioka (1990), Nagatomo et al. (1993) `[secondary: Hüter 1998]`
- Shport, I. A. (2011). Cross-linguistic perception and learning of Japanese lexical prosody by English listeners. PhD dissertation, University of Oregon. https://scholarsbank.uoregon.edu/items/365f9a70-f949-4d77-ac71-2b51543dd80e/full `[abstract only]`
- Hosaka, I., & Saito, K. (2026). Dimension-specific roles of pitch and non-pitch processing in instructed L2 suprasegmental learning. Bilingualism: Language and Cognition (FirstView). https://doi.org/10.1017/S1366728926101576 (CC BY 4.0) `[full text: first half of the page text]`
- Matsushita, T. (2014). KAKEN project report 24820012 (J-LEX, Japanese reading vocabulary size test). https://kaken.nii.ac.jp/ja/file/KAKENHI-PROJECT-24820012/24820012seika.pdf `[full text; no coverage figures in it]`
- Yamada, J., & Leong, C. K. (2005). Differential reading, naming, and transcribing speeds of Japanese romaji and hiragana. Reading and Writing, 18, 303–323. https://doi.org/10.1007/s11145-005-3356-y `[abstract only; native readers, not used for design]`

**Test and level information**
- Wikipedia. Japanese-Language Proficiency Test (accessed 2026-12-03, read via the cloud browser). https://en.wikipedia.org/wiki/Japanese-Language_Proficiency_Test `[secondary: Wikipedia, citing the JLPT organisers and the Japan Foundation]`
- JLPT official site (maintenance pages only). https://www.jlpt.jp/e/faq/ `[not usable]`

**Scratch scripts (git-ignored, `tmp/r4/scripts/`)**: `wf_check.py`, `lemma_freq.py`, `kanji_check.py`, `kvg_check.py`, `morph_check.py`, `tts_render.py`, `encode_sizes.sh`, `reading_check.py`, `rate_norm.py`, `accent_agree.py`, `grammar_freq.py`, `wk_test.js`. Worth moving into the repo's build tools in phase 2 (they are build-time only and use packages listed above).

<!-- END OF FILE -->
