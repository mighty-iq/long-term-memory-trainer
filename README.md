# Machi — built by the Chimera community: https://discord.gg/chmr

**Machi (町, "town") trains organic long-term memory — memories that come back by themselves, in any context, fast, without a technique — while you learn Japanese from English.** Free, works offline, and everything stays on your device.

## Play

- **In the browser:** https://mighty-iq.github.io/long-term-memory-trainer/ (phones and desktops).
- **Offline, one file:** download [`dist/machi.html`](dist/machi.html) and open it from disk. Every word, story and sound clip is inside.
- **Guide (PDF):** [`guide/machi-guide.pdf`](guide/machi-guide.pdf). It covers what Machi trains, how to train with it, and the research behind each choice, with references.

A newcomer is playing within two minutes. Total beginners meet their first kana at once; readers can take a short, skippable placement.

## What is inside

- **1,500 words** taught through small scenes with recurring people and places, all **kana**, the kanji those words use, **46 grammar points**, **62 micro-stories** in series with audio, and **69 minimal pairs** for listening. All sentences are original.
- **Exercises**, each tagged with the transfer mechanism it bets on:
  - Recall with Scene shift (the same answer against changing scenes, voices and sentences), First meeting, kana, grammar
  - Twins (telling lookalikes apart), Stakes and forecasts (calibration), Flow (fluent retrieval), Ear (sound contrasts)
  - Stories, Sparks (surprise questions about details), Cues and the pop log (words that come to mind by themselves), Drift (calm practice), Moments (replaying your own day), Wayfinding
- **Five modes on one record:** Guided (default), Calm, Stories first, Exam and Free play.
- **Measurement:** memory checks at near, mid and far distance with baselines and alternate forms, meters that read up, flat or down with honest intervals, "your experiments", and a poolable export for the community.
- **The town:** Home is a survey plan of your memory town; buildings grow with stability and take root when their memories turn organic. No streaks, nothing that punishes a missed day; a seeded Weekly Cup that everyone at a tier plays identically.

## Your data

Progress is saved in the browser on your device only. Backups and the pooled research export are files you make yourself from Settings and the Meters screen. A pooled export carries a random install ID and no name (unless you type a nickname), no dates, time zone or locale unless you switch them on, and never your Moments notes.

## Develop

- `node tools/build.mjs` builds `index.html` (links `src/`) and `dist/machi.html` (one self-contained file); `--check` fails when `index.html` is stale.
- `node tests/unit/run.mjs` runs the engine, content and storage tests; `node tests/sim/run.mjs` and `node tests/sim/modes.mjs` run simulated learners; browser tests are Python Playwright scripts in `tests/e2e/` (see `CLAUDE.md`).
- Plain JavaScript classic scripts on one global namespace (no modules, no build step needed to run). Code map: `CLAUDE.md`. Plan and decisions: `docs/dev/`. Research notes: `docs/research/`. Content pipeline: `tools/content/` and `docs/dev/CONTENT.md`.

## Licences

Code: MIT (`LICENSE`). Texts, the guide and the derived language data: CC BY-SA 4.0 — the data builds on JMdict and KANJIDIC2 (EDRDG), KanjiVG, wordfreq and kanjium; the voice is the HTS voice "Mei" (CC BY 3.0) through Open JTalk; the Latin font is Barlow (SIL OFL 1.1). Full credits: `DATA-LICENSES.md` and the app's Sources screen.
