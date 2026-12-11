# Machi — built by the Chimera community: https://discord.gg/chmr

**Machi (町, "town") trains organic long-term memory — memories that come back by themselves, in any context, fast, without a technique — while you learn Japanese from English.** Free, works offline, and everything stays on your device.

## Play

- **In the browser:** https://mighty-iq.github.io/long-term-memory-trainer/ (phones and desktops).
- **Offline, one file:** download [`dist/machi.html`](dist/machi.html) and open it from disk. Every word and story is inside, with sound for everything except the short echo stories, which you read without audio there.
- **Guide (PDF):** [`guide/machi-guide.pdf`](guide/machi-guide.pdf). It covers what Machi trains, how to train with it, and the research behind each choice, with references.

A newcomer is playing within two minutes. Total beginners meet their first kana at once; readers can take a short, skippable placement.

## What is inside

- **1,500 words** taught through small scenes with recurring people and places, all **kana**, the kanji those words use, **46 grammar points**, **62 micro-stories** in series plus **97 short echo stories** that bring recent words back, and **70 minimal pairs** for listening. All sentences are original.
- **Voices:** a cast of neural voices reads sentences and stories (each story character keeps its own voice); words, kana and pitch drills use voices with exact pitch accent.
- **Exercises**, each tagged with the transfer mechanism it bets on:
  - Recall with Scene shift (the same answer against changing scenes, voices and sentences), First meeting, kana, grammar
  - Twins (telling lookalikes apart), Stakes and forecasts (calibration), Flow (fluent retrieval), Ear (sound contrasts)
  - Stories, Sparks (surprise questions about details), Cues and the pop log (words that come to mind by themselves), Drift (calm practice), Moments (replaying your own day), Wayfinding
- **Five modes on one record:** Guided (default), Calm, Stories first, Exam and Free play.
- **Measurement:** memory checks at near, mid and far distance with baselines and alternate forms, meters that read up, flat or down with honest intervals, "your experiments", and a poolable export for the community.
- **Four tabs:** Today (one Start button), Town, Play (every exercise, grouped by what it trains) and You. "I don't know" on the kana check, the level check and practice questions.
- **Lantern Town and the game:** windows light up as words start coming back by themselves; right answers glow and play a note, blocks end with a short wrap, sessions with a finale; depth points only for memories that last, levels that unlock town looks, quests that never expire, memory cards, a companion from the stories. No streaks, nothing that punishes a missed day; a seeded Weekly Cup that everyone in a group plays identically.

## Your data

Progress is saved in the browser on your device only. Backups and the pooled research export are files you make yourself from You and the Meters screen. A pooled export carries a random install ID and no name (unless you type a nickname), no dates, time zone or locale unless you switch them on, and never your Moments notes.

## Develop

- `node tools/build.mjs` builds `index.html` (links `src/`) and `dist/machi.html` (one self-contained file); `--check` fails when `index.html` is stale.
- `node tests/unit/run.mjs` runs the engine, content and storage tests; `node tests/sim/run.mjs` and `node tests/sim/modes.mjs` run simulated learners; browser tests are Python Playwright scripts in `tests/e2e/` (see `CLAUDE.md`).
- Plain JavaScript classic scripts on one global namespace (no modules, no build step needed to run). Code map: `CLAUDE.md`. Plan and decisions: `docs/dev/`. Research notes: `docs/research/`. Content pipeline: `tools/content/` and `docs/dev/CONTENT.md`.

## Licences

Code: MIT (`LICENSE`). Texts, the guide and the derived language data: CC BY-SA 4.0 — the data builds on JMdict and KANJIDIC2 (EDRDG), KanjiVG, wordfreq and kanjium; the accent-exact voices are the HTS voices "Tohoku F01" (CC BY 4.0) and "Mei" (CC BY 3.0) through Open JTalk; sentences and stories use Supertonic 3 neural voices (BigScience OpenRAIL-M; the audio is machine-generated); the fonts are Barlow, Baloo 2 and Zen Maru Gothic (SIL OFL 1.1). Full credits: `DATA-LICENSES.md` and the app's Sources screen.
