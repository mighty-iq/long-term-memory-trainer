# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-04 22:44 UTC

## Phase
3 — **released** (owner's yes 2026-12-04 22:32 UTC): `build` merged into `main` (release commit c1da050; both branches now at the same commit), `dist/machi.html` committed once. GitHub Pages must be switched on by the owner (the API path is refused through the proxy). Next version backlog: `docs/dev/PLAN-v1.1.md`.

## What exists (release candidate)
- Content: 1,500 words, 1,899 sentences, 62 stories (419 lines, 399 detail questions), 46 grammar points, 69 Ear pairs, 144 held-out probe words, 4,611 clips; independent Japanese review applied.
- Exercises: kana, First meeting, Recall with Scene shift (story lines as further frames), grammar, Twins, Stakes and forecasts, Flow, Ear, Stories, Sparks, Cues and pop log, Drift, Moments, Wayfinding; five probes (N2, M1, M2, F1, F2); full placement.
- Session plan with segments and inline contributions; modes Guided, Calm, Stories first, Exam, Free play; experiments; sleep bridge; welcome-back; plateau; survey-plan town, readouts, milestones; Weekly Cup with share card; meters with repeated-look protection; pooled export and pooling screen.
- Deliverables: `dist/machi.html` (built at release, 29.5 MiB), `guide/machi-guide.pdf` (33 pages, 166/166 code claims, 36/36 study claims), `docs/announcement.md` (1,919 characters), `docs/dev/VERIFICATION.md`, README, licences.

## In progress
- Nothing running. CI runs on main and build were in progress at the release; check them and the Pages deployment once the owner has switched Pages on.

## Next (lead)
1. After the owner switches Pages on: confirm https://mighty-iq.github.io/long-term-memory-trainer/ serves the app and the guide, and that CI is green on main.
2. Read any playtest reports or checklist answers that arrive; plan the next version from PLAN-v1.1 (measurement boost, story re-encounters, sound cues, mixed-language stories, keep-this-word, sentence-level Ear pairs) when the owner asks.

## Running subagents (notes files)
- None.

## Last verified (2026-12-04 20:18 UTC, commit 0ea1385 pushed)
- Unit 386/0 on committed files; every browser suite green (ex_targets after a test-race fix; journey 30 days all checks); sims retention 0.867–0.880 at 0.85 in every mode, exam 0.987 at 0.95; accessibility scan 0 violations (phone and desktop, light and dark); privacy check clean; shingle check against the brief: 0 matches; guide PDF metadata Chimera community, UTC, 59 https links.

## Open questions / owner inputs (on the release checklist page)
- Measurement boost: an optional one-minute fixed-protocol block per session would make a personal gain readable sooner (now 10–18 % of simulated improvers read "up" by day 21; probes give a first burst reading at ~6 weeks). Recommended: an opt-in in the next version.
- Voice speed (0.9, about 7.6 morae per second): keep unless it feels fast.
- PDFs of the flagged papers — never received; parameters stay in the engines' params objects.

## Dead ends
- WebFetch returns a model summary capped near 100k characters (R0).
- Hugging Face, GitHub release assets, EDRDG, Tatoeba are refused here; PyPI, npm, git clone work (R4).
- Committing the single file or audio re-renders on `build` bloats the history: the single file is untracked until release.
- `git commit -- <path>` in the shared tree commits other agents' uncommitted hunks in that file; one active editor per file.
- The session server restarted several times on 2026-12-04; background agents resumed automatically.
