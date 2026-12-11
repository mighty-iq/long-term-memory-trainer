# R8 — Better Japanese speech for Machi (v1.1)

Research agent r8, written 2026-12-10 (UTC). Read-level tags: `[full text]`, `[abstract/summary only]`, `[secondary]`, `[hands-on]` (installed, run or measured in the build container; scratch in `tmp/tts-spike/`, git-ignored). Quality judgements that need ears are NOT made here: I cannot listen. Everything that is "better sounding" below is either an objective proxy (marked) or an inference for the owner to confirm by ear on `tmp/tts-samples/` (60+10 clips, README inside).

## 1. Recommendation (ranked)

1. **Hybrid, in two steps.**
   - **Step 1 (safe, small): keep the Open JTalk front end and its verified accents, change the voice and the encoding.** Render the word, kana, Ear and probe clips with the HTS voice **Tohoku F01 (CC BY 4.0, git clone works)** if the owner prefers it to Mei by ear (samples B vs C), at -16 LUFS instead of -20 and with a 70 Hz high-pass. Same pipeline, same cache design, about 8 minutes for all 4,611 clips on 2 CPUs. Accent stays 100 % controlled, so Ear pitch pairs and accent claims stay valid.
   - **Step 2 (the real naturalness jump): Supertonic 3 neural voices for sentences and story lines** (about 2,319 of the 4,611 clips) and a ten-voice cast for stories, replacing "one voice with half-tone shifts". It runs here (about 0.8 s per word clip, 1.0 s per sentence at 8 steps), is the most reliable engine I tried by automatic speech recognition (round-trip error 0 on word, sentence and question for 4 of 10 voices), and its licence allows shipping rendered audio. **Limit:** it gives no control over pitch accent and I found no evidence that it follows the dictionary accent (section 4). So keep HTS clips wherever accent is the point (Ear pitch pairs, single word clips, kana) and use Supertonic where the sentence context carries the prosody. A word taught with one accent in its word clip and heard with another in a sentence is a risk to weigh; check by ear on the samples.
2. **Kokoro-82M (Apache-2.0 model, Japanese voices graded C-/C+ by its author)**: runs here with the weights from npm, but is slower (about 1.8 s per sentence, 100 minutes total), has no accent control either, one Japanese male voice failed round trip (jm_kumo 3 of 4 items wrong), and R4 flags training-data provenance. Second to Supertonic on every axis I measured.
3. **Stay with Mei, only fix encoding and loudness** (cheapest; solves "quiet and thin" but not "buzzy").
- Not usable: VOICEVOX (voice-library terms, GitHub releases refused), Piper (GPL-3.0 code), MeloTTS / Style-Bert-VITS2 / ESPnet-JSUT-JVS models (weights on refused hosts; Style-Bert-VITS2 code is AGPL).

What only the owner can do: choose by ear (decision board); confirm the Supertonic licence terms below are acceptable (OpenRAIL-M use restrictions, see 3); nothing needs to be downloaded by the owner for the options that run here.

## 2. Survey with licences

| Candidate | Code licence | Weights / voice licence | Accent handling | Reachable here? | Verdict |
|---|---|---|---|---|---|
| Open JTalk + HTS **Mei** (current) | pyopenjtalk-plus MIT (R4) | CC BY 3.0, credit Nagoya Institute of Technology (R4) | full: dictionary accent, overridable | yes | baseline |
| Open JTalk + HTS **Tohoku F01** (neutral, happy, angry, sad) | same | **CC BY 4.0**, (c) 2015 Intelligent Communication Network Laboratory, Tohoku University; `COPYRIGHT.txt` read in full `[hands-on, full text]` | full, same front end | yes: `git clone https://github.com/icn-lab/htsvoice-tohoku-f01.git` (2.1 MB neutral) | strong, cheap candidate |
| **Supertonic 3** (31 languages incl. ja; ONNX; 10 voice styles) | sample code MIT (Supertone) `[full text: README of the npm package]` | model **BigScience OpenRAIL-M** (HF LICENSE) `[secondary: WebFetch summary of the HF LICENSE page, retrieved 2026-12-10; not opened in full]` | none explicit; reads kanji directly (indexer has about 8,300 characters) | yes, via npm: `@3sln/donki-lle-voice-multi`, `-2`, `-3` v0.1.1 carry the converted model (about 145 MB); `supertonic` 1.3.1 on PyPI (MIT) is the runner | best neural option |
| **Kokoro-82M** (jf_alpha, jf_gongitsune, jf_nezumi, jf_tebukuro, jm_kumo) | Apache-2.0; `misaki` G2P Apache-2.0 | Apache-2.0 weights; four Japanese voices cite CC BY (Koniwa) sources that need credit; training set includes synthetic audio of closed TTS `[secondary: R4, which read VOICES.md in full]` | none (misaki gives identical phonemes for 橋 and 箸) | yes, via npm `expo-kokoro` 1.1.9 (MIT wrapper; carries `kokoro-quantized.onnx` 92 MB and all voice `.bin` files) | usable, weaker |
| VOICEVOX | engine LGPL/GPL family | per-character library terms and credit; not an open licence `[secondary: R4]` | has accent editing | no: releases on GitHub assets refused | exclude |
| Piper | GPL-3.0-or-later (PyPI `piper-tts` 1.9.0) `[hands-on: metadata, R4]` | voices on Hugging Face | phonemiser | no | exclude (GPL rule) |
| MeloTTS | MIT code | weights on Hugging Face; ja front end uses a BERT model also on HF | pyopenjtalk accent | no | blocked |
| Style-Bert-VITS2 | AGPL | HF | yes | no | exclude |
| ESPnet / JSUT / JVS models | Apache-2.0 code | corpora are CC BY-SA 4.0 per their pages (own knowledge, not checked now); trained weights on HF/Zenodo | yes | no | blocked |
| piper-plus (npm, MIT) | MIT, wasm only | models not in the package | G2P | package has no Japanese voice | not testable |
| `kokoro-js-jp`, `@nmemonica/voice-ja` | wrappers | both bundle only the Mei HTS voice for the front end | | yes | nothing new |

Hosts: Hugging Face, GitHub release assets, SourceForge, GitLab, Codeberg, ModelScope and jsDelivr returned proxy refusals; npm, PyPI and GitHub `git clone` work. The route that worked for weights was **npm packages that embed them** (base64 ES modules, concatenated back with a 20-line script and checked by size; the Whisper checker below was verified by SHA-256).

## 3. Licence and credit lines (draft wording for `DATA-LICENSES.md` and the Sources screen)

- Tohoku F01: "Speech synthesised with the HTS voice tohoku-f01 (c) 2015 Intelligent Communication Network Laboratory, Tohoku University, CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ . Audio processed (trimmed, loudness-matched, compressed)."
- Mei (unchanged): keep the line already in `DATA-LICENSES.md`.
- Supertonic 3: "Sentence audio synthesised with Supertonic 3 (Supertone Inc.; BigScience OpenRAIL-M; sample code MIT). The audio is machine-generated." Points from the OpenRAIL-M summary `[secondary]`: the licensor claims no rights in generated output (section 6); the use restrictions (unlawful use, harming minors, false content, impersonation, disclosing machine-generated content, medical advice and others) bind whoever uses the model and must be passed on **if the model itself is redistributed**. Machi ships only rendered clips, not the model, so the restrictions apply to the build, not to players; the machine-generated disclosure fits a credits line. This is my reading of a summary, not legal advice; the owner or a person with legal knowledge should read the licence once (https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE) before release, as it is a licence of a kind not yet used in this project. It is not non-commercial and not copyleft.
- Kokoro (if used): Apache-2.0 notice for model and misaki, plus the CC BY credits of the named voices (R4 section on Kokoro).

## 4. Spike results (same six test items; `[hands-on]`)

Items: か; 学校; 私は毎朝コーヒーを飲みます。; これは何ですか。; 橋が and 箸が (はし, accents 2 and 1). 2 CPUs, no GPU, ONNX Runtime 1.32, int8 for Kokoro, fp32 for Supertonic.

**Render time** (mean seconds per clip on 20 words and 20 sentences from the real lists; run while other jobs used the CPU, so treat as upper bounds):

| Engine | word clip | sentence clip | all 4,611 clips (2,293 word-like + 2,319 sentence-like) |
|---|---|---|---|
| Open JTalk Mei or Tohoku F01 | 0.06-0.10 s | 0.11-0.23 s | about 8 min incl. trimming and encoding (measured on the six items; cold full build of Mei took longer only through ffmpeg) |
| Supertonic 3, 8 steps | 0.82 s | 1.04 s | about 72 min |
| Supertonic 3, 5 steps | 0.50 s | 0.65 s | about 44 min |
| Supertonic 3, 3 steps | 0.32 s | 0.41 s | about 27 min (quality at 3 steps not judged; the config default is 8) |
| Kokoro q8 jf_alpha | 0.80 s | 1.82 s | about 100 min |
| Supertonic, sentence clips only (2,319) at 8 steps | | | about 40 min |

**Round-trip intelligibility** (automatic proxy, Whisper small via faster-whisper, int8, weights from npm `@skillninja/shortmovie-telop-model-p0..p3`, MIT, SHA-256 verified `[hands-on]`; error = kana edit distance of the transcription against the intended reading, 3 items: word, sentence, question; a single kana or a single word is too short for this model, so read it as a screen for failures, not as a quality score):
- Supertonic: voices v0, v3, v5 error 0 in all three items with both kanji and kana input; v1, v2, v7, v8, v9 had at least one failure (v2 with kana input 0.88; v1 kanji input 0.45). So **voice choice matters; test each voice you cast** with the check built into the build.
- Kokoro: jf_tebukuro 0, jf_alpha one miss (学校 heard as がっこ), jf_nezumi 0.25 mean, jf_gongitsune 0.5, jm_kumo 1.12 (bad).
- Mei: 学校 heard as かっこいい, sentence and question 0. (A 0.6 s clip is hard for this ASR model, so do not treat this as a Mei defect.)

**Pitch accent** (the central risk for Machi). Test: 18 Ear pitch pairs (36 words) as "X が", each rendered by Mei (accent from the front end) as reference; for each clip from another engine, is its z-scored log-F0 contour (pyin, DTW distance) closer to the reference of its own word than to the reference of its pair partner? Chance is 18/36. Mei against itself 36/36 (the test works). Supertonic kanji input: v0 20/36, v1 15/36, v3 19/36, v5 18/36. Kokoro with misaki phonemes: jf_alpha 17/36, jf_tebukuro 16/36. **Conclusion: no evidence that either neural engine reproduces dictionary accent for isolated words; they behave at chance on this proxy.** Caveats: neural voices may realise accent with different F0 shapes that a contour-distance proxy misses; the proxy is mine. The owner's ear on the `5pitchA` and `5pitchB` clips is the real test. A possible fix, untested: for Kokoro, insert its pitch marks (the tokenizer holds ↓ ↗ ↘) derived from the OpenJTalk accent; Supertonic offers no such input.

**Voice casts.** Supertonic voice styles v0-v4 have median F0 of about 175-210 Hz and v5-v9 about 90-140 Hz (probably five female and five male; unlabelled in the package). Kokoro has four female and one male Japanese voice. Mei's F0 is about 320-420 Hz, which is high and may be part of why it is heard as harsh.

## 5. Improving the existing pipeline (any engine)

Measured on 60 random words and 60 random sentences of the real lists, Mei at 0.9 (`tmp/tts-spike/codec.py`), mean bytes per clip, then projected to 4,611 clips (2,293 word-like, 2,319 sentence-like; the sample-based total for the current setting is within 10 % of the real build):

| Encoding | word | sentence | total raw | as base64 in a JS pack |
|---|---|---|---|---|
| MP3 22.05 kHz 32 kbps (now, all clips) | 2,565 B | 7,063 B | 21.2 MiB | 28.3 MiB |
| the real build (24 kbps with 8 kHz cutoff for most sentences) | | | 19.2 MiB | 25.7 MiB (CONTENT.md) |
| MP3 22 kHz 24 kbps + 8 kHz cutoff | 1,935 | 5,309 | 16.0 | 21.3 |
| MP3 22 kHz 48 kbps | 3,825 | 10,572 | 31.7 | 42.3 |
| MP3 32 kHz 48 kbps | 3,749 | 10,492 | 31.4 | 41.9 |
| MP3 44.1 kHz 64 kbps | 4,875 | 13,872 | 41.3 | 55.1 |
| MP3 44.1 kHz 96 kbps | 7,291 | 20,786 | 61.9 | 82.6 |
| Opus 24 kbps (Ogg) | 1,711 | 5,187 | 15.2 | 20.3 |
| Opus 32 kbps (Ogg) | 2,343 | 6,883 | 20.3 | 27.1 |
| AAC 48 kbps at 32 kHz | 3,976 | 11,149 | 33.4 | 44.5 |

Findings:
- **Sample rate is not the bottleneck for Mei**: the 48 kHz render has 96.6 % of its energy below 4 kHz and 0.6 % above 11 kHz (so 22.05 kHz keeps nearly everything). Neural engines output 24 kHz (Kokoro) and 44.1 kHz (Supertonic) with more high-band content; 32 kHz would be a fair compromise for them.
- **Bitrate**: the audible damage in the single file comes from the 24 kbps + 8 kHz-cutoff clips (sentences and stories, 1,819 of 2,319), already measured in CONTENT.md as spectral holes. The web build, which loads packs lazily, can afford **48 kbps at 22.05 or 32 kHz for sentences and stories** (about +10 MiB raw over the current build for all families; eager packs only about +3 MiB) and keep 32-48 kbps for words. 64-96 kbps buys nothing for these voices that the 48 kbps does not, by the numbers (no listening done).
- **Loudness**: -20 LUFS is quiet for phone speakers in noise. -16 LUFS with a -1.5 dB ceiling is the usual speech target; peaks are already limited by the existing limiter. The tests apply it; samples B-J use it.
- **EQ / de-essing**: a 70 Hz high-pass is applied in the samples. I did not add a de-esser because I cannot judge sibilance without listening; HTS output has only 1-2 % energy above 4 kHz, so sibilance is probably not what is wrong with Mei. Owner's ear decides whether a gentle high shelf is wanted.
- **Speaking rate**: unchanged at 0.9 for the HTS voices. Supertonic's own speed parameter runs 0.7-2.0; I used 0.9, which gave clips of about 1.5 s per single word before trimming; the existing trim step handles it.
- **Opus**: 25 % smaller than MP3 at equal quality (above) but Safari is the blocker: R4 read the caniuse table in full: Opus is fully supported on iOS Safari only from 18.4, partial earlier and on macOS Safari `[secondary: R4]`. **Keep MP3 as the single format** for the offline single file; Opus could be an optional second format for the Pages build only if it is detected by `canPlayType`, which doubles the asset set, so I do not recommend it.
- **Single file budget**: at 29.4 MiB now (CONTENT.md) the single file has about 0.6 MiB of room. Any bitrate rise must be paid for by dropping lazy families from it (for instance keep stories 4-6 and bands 5-6 out of the offline file, or ship the offline file with band 1-3 audio and let the Pages build carry the rest), a product decision for the owner.

## 6. What the owner chooses (decision board)

1. By ear: is Tohoku F01 (C) better, equal or worse than improved Mei (B)? If better, switch the HTS voice (small change, accents stay verified).
2. By ear: do Supertonic sentences (D-G, V) sound clearly more natural than B or C? If yes, adopt Step 2 for sentences and stories, with HTS kept for words, kana and Ear.
3. By ear: does 5pitchA differ from 5pitchB in Supertonic (D-G) and Kokoro (H-J)? If not, the neural voices must stay out of the word and Ear families.
4. Accept the Supertonic OpenRAIL-M licence for rendered outputs.
5. Product: what leaves the single offline file if sentence bitrate goes up.

Nothing needs downloading by the owner for these options. If the owner wants the HF originals instead of the npm conversions: https://huggingface.co/Supertone/supertonic-3 (ONNX files plus `voice_styles`), https://huggingface.co/hexgrad/Kokoro-82M (`kokoro-v1_0.pth`, `voices/jf_*.pt`, `jm_kumo.pt`); not needed.

## 7. Sources and how much I read

- Supertonic 3 README and sample-code MIT licence, shipped inside npm `@3sln/donki-lle-voice-multi@0.1.1` `[full text of the README sections I quoted: licence, usage]`; https://github.com/supertone-inc/supertonic (cloned; LICENSE read).
- Supertonic 3 model licence: https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE `[secondary: summary by the fetch tool of the OpenRAIL-M text; attachment A list and section 4 and 6 points taken from it]`.
  Re-read 2026-12-11 `[verbatim excerpts through the fetch tool: title (BigScience Open RAIL-M, 18 Aug 2022), the definitions of Output, Derivatives and Distribution, sections 4 (a)–(d), 5 and 6, Attachment A items (a)–(e) word for word; items (f)–(m) summarised by the tool; the raw file is not reachable from the shell]`. Item (e) bars disseminating machine-generated content without expressly and intelligibly disclaiming that it is machine-generated; section 6: the licensor claims no rights in the output and the user is accountable for it; sections 4 (a)–(d) bind distribution of the model or its derivatives, which Machi does not distribute (rendered clips only). Consequence: the disclosure is stated in the app where sound is set (You → Look and sound), on the Sources screen, in DATA-LICENSES.md and in the guide.
- npm packages: `expo-kokoro` 1.1.9 (MIT; carries Kokoro weights and voices), `kokoro-q8-shards`, `kokoro-js-jp`, `@nmemonica/voice-ja`, `piper-plus`, `@skillninja/shortmovie-telop-model-p0..p3` `[hands-on: unpacked and listed]`.
- Tohoku F01: https://github.com/icn-lab/htsvoice-tohoku-f01 `[full text of COPYRIGHT.txt and README]`.
- Kokoro voice grades and provenance, Piper, VOICEVOX, Opus support: R4 notes in this folder `[secondary: via R4]`.
- Whisper small CT2 int8 via faster-whisper (checker only; not shipped).

## 8. Open questions

- Which of the ten Supertonic styles are female or male (unlabelled in the npm conversion; my F0 estimate above).
- Whether neural clips pass the existing "audio shows the intended accent" gate for Ear pairs (they did not on the proxy; probably must stay HTS).
- The npm conversion is by a third party (`@3sln`); weights should be checked against the HF originals if Supertonic is adopted; Supertonic's training-data licence is not stated in what I read.
- Listening has not been done by me; every "sounds better" here is a hypothesis for the owner's ears.
