# Machi — built by the Chimera community: https://discord.gg/chmr

**Machi (町, "town") trains organic long-term memory — memories that come back by themselves, in any context, fast, without a technique.** It is a town of districts: Japanese from English, **Word for word** (exact recall of lines you read or hear) and **the Shelf** (learn any text you paste or open). Free, works offline, and everything stays on your device.

## Play

- **In the browser:** https://mighty-iq.github.io/long-term-memory-trainer/ (phones and desktops).
- **As an app (v2.0.1):** open the web address on your phone and install it. Android, in Chrome or Edge: the menu's Install app, or the Install button Machi offers after your second session. iPhone or iPad: Safari's Share button, then Add to Home Screen. The app opens full screen and works without internet; You → Machi as an app saves every sound for offline use. On iPhone and iPad the installed app keeps its own progress, separate from the browser: export a backup there first (You → Backup and import) and import it in the app.
- **Offline, one file:** download [`dist/machi.html`](dist/machi.html) and open it from disk. Every district is inside, with sound for everything except the short Japanese echo stories, which you read without audio there.
- **Guide (PDF):** [`guide/machi-guide.pdf`](guide/machi-guide.pdf). It covers what Machi trains, how to train with it, and the research behind each choice, with references.

A newcomer is playing within two minutes: Today offers Japanese, a short Word for word round and "Learn your own text". Total beginners meet their first kana at once; readers can take a short, skippable placement.

## What is inside

- **Districts (v2.0):** each district you follow takes a turn in your sessions, with one shared minutes budget, a welcome-back round after a break and a rest switch; Japanese works as before.
- **Word for word:** read or hear a line, then tell it back exactly (tiles, first letters, saying it aloud, or typing), with a second try and a hint ladder; 60 short English lines in six machine voices, five Pieces learned line by line (public-domain poems and a speech, and scenes written for Machi), Japanese passages, Quick lines (hidden repeats), Spot the original (near-misses) and Overheard lines (heard in passing, asked about days later). A line is "known cold" only when you say it exactly, with no help, a week or more after you last saw it, on two days.
- **The Shelf:** paste a text or open a PDF, Word file or web page, or start from eight starter texts; questions rotate their form (gaps, reverse, what comes next, steps in order, recall, recognition, your own question), one idea in four is held back and checked at 7 and 28 days, and each text gets a book whose spine fills as its ideas come back by themselves.
- **AI helper (optional, off by default):** through claude.ai or your own key (Anthropic, OpenRouter, Gemini, or an OpenAI-compatible server such as a local model): application questions that quote your text and pass an independent check, grading of free answers, explanations. Keys stay in memory unless you save them locked with a password.
- **1,500 words** taught through small scenes with recurring people and places, all **kana**, the kanji those words use, **46 grammar points**, **62 micro-stories** in series plus **97 short echo stories** that bring recent words back, and **70 minimal pairs** for listening. All sentences are original.
- **Voices:** a cast of neural voices reads sentences and stories (each story character keeps its own voice); words, kana and pitch drills use voices with exact pitch accent.
- **Exercises**, each tagged with the transfer mechanism it bets on:
  - Recall with Scene shift (the same answer against changing scenes, voices and sentences), First meeting, kana, grammar
  - Twins (telling lookalikes apart), Stakes and forecasts (calibration), Flow (fluent retrieval), Ear (sound contrasts)
  - Stories, Sparks (surprise questions about details), Cues and the pop log (words that come to mind by themselves), Drift (calm practice), Moments (replaying your own day), Wayfinding
- **Five modes on one record:** Guided (default), Calm, Stories first, Exam and Free play.
- **Measurement:** two readouts in every district — "Kept because you trained" (trained against held-back items) and "Getting better at keeping new things" — memory checks at near, mid and far distance with baselines and alternate forms (including a Story check and Line span), meters that read up, flat or down with honest intervals, "your experiments", and a poolable export for the community.
- **Four tabs:** Today (one Start button), Town, Play (every exercise, grouped by what it trains) and You. "I don't know" on the kana check, the level check and practice questions.
- **Lantern Town and the game:** windows light up as words start coming back by themselves; right answers glow and play a note, blocks end with a short wrap, sessions with a finale; depth points only for memories that last, levels that unlock town looks, quests that never expire, memory cards, a companion from the stories. No streaks, nothing that punishes a missed day; a seeded Weekly Cup that everyone in a group plays identically.

## Your data

Progress is saved in the browser on your device only (the installed app keeps its files in the same browser storage); texts you add to the Shelf stay in the browser's own database. Backups and the pooled research export are files you make yourself from You and the Meters screen. AI keys never enter backups, exports or reports; a pooled export never carries any text. A pooled export carries a random install ID and no name (unless you type a nickname), no dates, time zone or locale unless you switch them on, and never your Moments notes.

## Develop

- `node tools/build.mjs` builds `index.html` (links `src/`), `sw.js` (the service worker, from `src/pwa/worker.js` with every file's hash) and `dist/machi.html` (one self-contained file); `--check` fails when `index.html` or `sw.js` is stale. `python3 tools/pwa_icons.py` draws the app icons in `src/pwa/`.
- `node tests/unit/run.mjs` runs the engine, content and storage tests; `node tests/sim/run.mjs` and `node tests/sim/modes.mjs` run simulated learners; browser tests are Python Playwright scripts in `tests/e2e/` (see `CLAUDE.md`).
- Plain JavaScript classic scripts on one global namespace (no modules, no build step needed to run). Code map: `CLAUDE.md`. Plan and decisions: `docs/dev/`. Research notes: `docs/research/`. Content pipeline: `tools/content/` and `docs/dev/CONTENT.md`.

## Licences

Code: MIT (`LICENSE`). Texts, the guide and the derived language data: CC BY-SA 4.0 — the data builds on JMdict and KANJIDIC2 (EDRDG), KanjiVG, wordfreq and kanjium; the accent-exact voices are the HTS voices "Tohoku F01" (CC BY 4.0) and "Mei" (CC BY 3.0) through Open JTalk; Japanese sentences and stories and Word for word's English lines use Supertonic 3 neural voices (BigScience OpenRAIL-M; the audio is machine-generated); Word for word's typo list uses the English Speller Database and wordfreq's English data (with SUBTLEX-US and SUBTLEX-UK); the Shelf reads files with pdf.js (with Adobe's character maps), mammoth, Readability and DOMPurify; the fonts are Barlow, Baloo 2 and Zen Maru Gothic (SIL OFL 1.1). Full credits: `DATA-LICENSES.md` and the app's Sources screen.
