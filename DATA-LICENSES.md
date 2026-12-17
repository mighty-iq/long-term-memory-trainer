# Data licences and credits

Machi's **code** is MIT (see `LICENSE`). The **data module** — every file in `src/content/` and `src/audio/`, and the
curated sources in `tools/content/data/` — is a separately licensed part: it is shared under
**CC BY-SA 4.0** (https://creativecommons.org/licenses/by-sa/4.0/), because it adapts the ShareAlike sources below.
The same credits appear in the app on the Sources screen (`M.content.meta.licences`).

Nothing below is a copy of a whole source: the app ships short extracts and numbers derived from them, listed per
source. Build-time tools that leave no data in the app are listed at the end.

## Sources that the shipped data derive from

### JMdict/EDICT and KANJIDIC2 — Electronic Dictionary Research and Development Group (EDRDG)
- Copy used: `jamdict-data` 1.5 (PyPI), compiled 2021-04-17 (JMdict 1.08, KANJIDIC2 1.6 in its metadata).
- Licence: the EDRDG General Dictionary Licence; the copy used was issued under CC BY-SA 3.0, whose section 4(b)
  allows adaptations under a later version with the same licence elements, so the derived data are CC BY-SA 4.0
  (the EDRDG's current licence is itself CC BY-SA 4.0). https://www.edrdg.org/edrdg/licence.html
- Used: readings, the first sense's part of speech and English glosses (shortened, some rewritten as learner
  glosses — see `tools/content/data/words.tsv`), "usually written in kana" tags; kanji meanings and on/kun
  readings. Third-party index codes in KANJIDIC2 (SKIP and others) are not used. KRADFILE is not used.
- Attribution:

  > This app uses the JMdict/EDICT and KANJIDIC dictionary files. These files are the property of the Electronic
  > Dictionary Research and Development Group, and are used in conformance with the Group's licence.

  Links: https://www.edrdg.org/ · https://www.edrdg.org/edrdg/licence.html ·
  https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project ·
  https://www.edrdg.org/wiki/index.php/KANJIDIC_Project
- Update duty: the EDRDG licence asks applications to keep a procedure for regular updates. The refresh procedure
  is in `docs/dev/CONTENT.md` ("EDRDG refresh"); it runs on a machine with normal internet access before each release.

### KanjiVG — Ulrich Apel
- Copy used: git commit `9b39713` of https://github.com/KanjiVG/kanjivg (2026-11-28).
- Licence: CC BY-SA 3.0; adaptations shared under CC BY-SA 4.0. https://kanjivg.tagaini.net
- Used: stroke paths (in stroke order) for kana and kanji; component trees (top-level components and all
  elements, used for kanji component lists); the rendered shapes of the paths, compared at build time to check
  kanji lookalike pairs (twins).
- Modified: paths extracted from the SVG files and their coordinates rounded to one decimal (every point moves by
  at most 0.05 units of the 109×109 box; relative steps are rewritten so the rounding never adds up); for
  two-character kana units (きゃ, ティ …) both characters' paths are scaled by 0.5 and placed side by side in one box.
- Attribution:

  > Stroke order and component data from KanjiVG, copyright Ulrich Apel, CC BY-SA 3.0 (https://kanjivg.tagaini.net).
  > Modified: stroke paths extracted and their coordinates rounded to one decimal; two-character kana units scaled
  > into one box. Kanji lookalikes were checked against the shapes of these paths.

### wordfreq — Robyn Speer
- Copy used: `wordfreq` 3.1.1 (PyPI). Data CC BY-SA 4.0; code Apache-2.0 (build time only, not shipped).
  https://github.com/rspeer/wordfreq
- Used: the Japanese "large" list, re-counted by UniDic lemma; the app ships each word's frequency rank only.
- Also used (v2.0): the English words with a Zipf frequency of 3 or more, joined into Word for word's typo list `src/content/wfw-lex.js` (words only), and English Zipf bands in `src/content/wfw-freq.js` (the Shelf ranks which word to blank). Attribution for the English data:

  > English word frequencies from wordfreq by Robyn Speer (CC BY-SA 4.0), including SUBTLEX-US and SUBTLEX-UK by Marc
  > Brysbaert et al.
- Attribution:

  > Word frequencies derived from wordfreq by Robyn Speer (CC BY-SA 4.0), which uses Wikipedia, OpenSubtitles 2018
  > (https://www.opensubtitles.org), OSCAR, Twitter and Reddit data.

### UniDic 2.1.2 — The UniDic Consortium (via `unidic-lite` 1.0.8)
- Licence: UniDic is offered under GPL, LGPL or BSD; used here under the BSD licence below.
- Used: lemma counts for the frequency ranks; one of the three pitch-accent votes (only accent numbers that at
  least two sources agree on are shipped).
- Notice (from `unidic-lite`):

  > Copyright (c) 2011-2013, The UniDic Consortium. All rights reserved.
  >
  > Redistribution and use in source and binary forms, with or without modification, are permitted provided that
  > the following conditions are met: Redistributions of source code must retain the above copyright notice, this
  > list of conditions and the following disclaimer. Redistributions in binary form must reproduce the above
  > copyright notice, this list of conditions and the following disclaimer in the documentation and/or other
  > materials provided with the distribution. Neither the name of the UniDic Consortium nor the names of its
  > contributors may be used to endorse or promote products derived from this software without specific prior
  > written permission.
  >
  > THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED
  > WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A
  > PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR ANY
  > DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO,
  > PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
  > CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR
  > OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

### kanjium — pitch accent list
- Copy used: `data/source_files/raw/accents.txt` at git commit `9ebca45` of https://github.com/mifunetoshiro/kanjium
  (2026-10-03). Licence: CC BY-SA 4.0.
- Used: one of the three pitch-accent votes.
- Attribution (the wording the author asks for, shortened to the part we use):

  > The pitch accent notation was provided in part by Uros O. through his free database (kanjium).

### Speech: Open JTalk with HTS voices, and Supertonic 3 neural voices
Every clip in `src/audio/` is machine-generated. `src/audio/manifest.json` records, per clip, the voice, the engine
and (for neural clips) the build-time gate results; `src/content/voices.js` lists the voices used and their credits
(shown on the Sources screen). The voice option in force is one line in `tools/content/data/voice_option.txt`.
- Engine for accent-exact voices: Open JTalk (modified BSD; copyright Nagoya Institute of Technology, Department of
  Computer Science), run through `pyopenjtalk-plus` 0.4.1.post10 (MIT, copyright 2018 Ryuichi Yamamoto). Its
  dictionary is BSD: copyright (c) 2009 Nara Institute of Science and Technology, and (c) 2011-2017 The UniDic
  Consortium. https://open-jtalk.sourceforge.net · https://github.com/tsukumijima/pyopenjtalk-plus
- Voice "Mei": HTS voice "Mei", copyright (c) 2009-2013 Nagoya Institute of Technology, Department of Computer
  Science, released by the MMDAgent Project Team under CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/).
  http://www.mmdagent.jp/ Used for the second talker of band-1 words (`@hi`) and as the fallback voice of story lines.
- Voice "Tohoku F01": HTS voice tohoku-f01, copyright (c) 2015 Intelligent Communication Network (Ito-Nose)
  Laboratory, Tohoku University, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/);
  https://github.com/icn-lab/htsvoice-tohoku-f01 (git commit pinned in `tools/content/voices_setup.py`). Used for
  kana, words, Ear pairs, probe words and the fallback of sentences. Changes: trimmed, loudness-matched, compressed.
- Neural voices: Supertonic 3 by Supertone Inc. Sample code MIT (copyright (c) 2025 Supertone Inc.); the model is
  released under the BigScience OpenRAIL-M licence (https://huggingface.co/Supertone/supertonic-3, licence text read
  on 2026-12-10). Build used the model files from the npm packages `@3sln/donki-lle-voice-multi` (-2, -3) v0.1.1,
  checked against SHA-256 pins in `tools/content/voices_setup.py`. About the licence, as read: the licensor claims no
  rights in the output (section 6); the use-based restrictions of Attachment A bind uses of the model and must be passed
  on where the *model or its derivatives* are distributed (section 4), which Machi does not do (it ships rendered clips
  only); Attachment A(e) forbids passing off machine-generated content as human, so the app and the guide say
  that this audio is machine-generated. This is a builder's reading, not legal advice.
- Used only at build time and never shipped: Whisper small (OpenAI, MIT; CTranslate2 int8 conversion from the npm
  packages `@skillninja/shortmovie-telop-model-p0..p3`, pinned) as the recogniser that gates neural clips.
- Gate limits: the recogniser round trip turns the transcript into kana with Open JTalk's dictionary, so it cannot
  detect a misread kanji; neural clips are therefore given the kana reading of every kanji word that has more than one
  JMdict reading. The accent comparison cannot tell good from bad accent in the neural voices (chance level in our
  test); it only replaces the least similar tenth as a precaution.
- Processing: every clip trimmed, 70 Hz high-passed, loudness-matched to −16 LUFS with peaks at or below −1.5 dBFS,
  and encoded as MP3 (mono) at two sets of bitrates: the website's lazy packs (sentences and story lines 48 kbps at
  32 kHz; words and kana 40 kbps at 24 kHz) and the single file's compact packs (sentences and story lines 24 kbps at 16 kHz with a 7.5 kHz low-pass; words and kana 32 kbps at 22.05 kHz).
- English speech (Word for word, v2.0): six Supertonic 3 English voices (three women's, three men's), chosen by a recogniser
  test for clarity; 353 clips for 136 lines (practice lines, Piece lines and overheard lines), each through the recogniser
  gate (Whisper small, English) on both decoded MP3s, the rule recorded in `src/audio/wfw-index.js`; one line without a
  passing clip stays text only. Made by `tools/content/wfw_audio.py`; the website's lazy packs `src/audio/wfw-01.js` …
  `wfw-09.js` and the single file's compact packs `src/audio/wfw-c01.js` … `wfw-c05.js`. Every clip trimmed, loudness-matched
  and compressed to MP3.
- Attribution:

  > Japanese speech synthesised with Open JTalk (modified BSD) and the HTS voices "Mei" by Nagoya Institute of
  > Technology (CC BY 3.0) and "Tohoku F01" by Tohoku University (CC BY 4.0), and with Supertonic 3 by Supertone Inc.
  > (OpenRAIL-M). English speech for Word for word synthesised with Supertonic 3 by Supertone Inc. (OpenRAIL-M).
  > The audio is machine-generated.

### English Speller Database (ESDB, formerly SCOWL) — Kevin Atkinson

- Used for: `src/content/wfw-lex.js`, a list of 64,969 lowercase English words that Word for word's scorer uses so that a typo is never accepted when it spells another real word: the ESDB list at size 50, joined with wordfreq's English words of Zipf frequency 3 or more (see the wordfreq entry). Made by `tools/content/wfw_lex.py`.
- Licence: permissive. Copyright 2000-2026 by Kevin Atkinson. Permission to use, copy, modify, distribute, and sell any part of the database, or word lists created from it, is granted without fee, provided that the copyright notice appears in all copies and that both the copyright notice and the permission notice appear in supporting documentation; provided "as is" without warranty. The full notice is at the top of `src/content/wfw-lex.js`.

### Machi's own content
- Example sentences and their translations, the stories with their questions and translations, the selection
  and order of words, learner glosses, the grammar points, the minimal pairs (chosen from JMdict words), the signs,
  the held-out probe words (chosen from JMdict and wordfreq), the places, the characters, the context-reading list
  and the pseudowords were written or chosen for Machi by the Chimera community: CC BY-SA 4.0. Verb and adjective
  forms are generated by our own rules and checked with the analysers.

## Libraries that ship with the Shelf

Loaded only when the Shelf needs them; each folder under `src/vendor/` keeps its licence file.

- **pdf.js** (Mozilla and contributors), Apache License 2.0 — reads PDF files. With it, the **Adobe CMap resources** (Copyright 1990-2009 Adobe Systems Incorporated), under Adobe's BSD-style licence (`src/vendor/pdfjs/LICENSE-cmaps`), so Japanese and other CJK PDF files can be read.
- **mammoth** (Michael Williamson), BSD 2-Clause — reads Word (.docx) files.
- **Readability** (Copyright 2010 Arc90 Inc; maintained by Mozilla), Apache License 2.0 — keeps the article text of pasted web pages.
- **DOMPurify** (Cure53 and contributors), Apache License 2.0 (dual-licensed with MPL 2.0; used under Apache 2.0) — cleans pasted HTML.

## Build-time tools (nothing of them ships)
- SudachiPy 0.7.0 and SudachiDict core 20261015 (Apache-2.0) — sentence vocabulary gate.
- fugashi 1.5.2 (MIT and BSD-3-Clause) — tokenisation for frequency counts and the sentence gate.
- pyloudnorm (MIT), NumPy, SciPy and librosa (BSD/ISC), soundfile (BSD), faster-whisper (MIT), onnxruntime (MIT) — loudness, signal processing and the recogniser gate; FFmpeg (the distribution's GPL build)
  with the LAME MP3 encoder (LGPL), run as external programs — their licences do not extend to the audio they encode.
- jamdict 0.1a11 (MIT) — the SQLite reader for the EDRDG files.
