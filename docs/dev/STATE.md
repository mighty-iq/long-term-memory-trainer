# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-04 19:21 UTC

## Phase
3 — review, fix and release. **Release candidate built; waiting for the owner's checklist and yes** (merge `build` → `main`, GitHub Pages from `main`). Half 1 and half 2 are done; every builder, reviewer and fix round has finished except the last regression fix below.

## What exists (release candidate)
- Content: 1,500 words, 1,899 sentences, 62 stories (419 lines, 399 detail questions), 46 grammar points, 69 Ear pairs, 144 held-out probe words, 4,611 clips; independent Japanese review applied.
- Exercises: kana, First meeting, Recall with Scene shift (story lines as further frames), grammar, Twins, Stakes and forecasts, Flow, Ear, Stories, Sparks, Cues and pop log, Drift, Moments, Wayfinding; five probes (N2, M1, M2, F1, F2); full placement.
- Session plan with segments and inline contributions; modes Guided, Calm, Stories first, Exam, Free play; experiments; sleep bridge; welcome-back; plateau; survey-plan town, readouts, milestones; Weekly Cup with share card; meters with repeated-look protection; pooled export and pooling screen.
- Deliverables: `dist/machi.html` (built at release, 29.5 MiB), `guide/machi-guide.pdf` (33 pages, 166/166 code claims, 36/36 study claims), `docs/announcement.md` (1,919 characters), `docs/dev/VERIFICATION.md`, README, licences.

## In progress
- V3 fixing a regression found by the full browser run: in memory mode (sandboxed `srcdoc` / blocked storage) the feedback zone re-renders in a loop, so Next cannot be clicked (ex_targets "srcdoc"). After the fix: rerun ex_targets, shell_sandbox, shell_session, ex_play; republish the test build.
- Full browser run on the release candidate: `/tmp/rc_suites.sh` → `/tmp/rc/summary.txt` (journey and the remaining suites still running).

## Next (lead)
1. When the regression fix is in and the suites are green: push, republish the test build (same private link), tell the owner (checklist page link, decisions).
2. On the owner's yes: build `dist/machi.html` on `build`, commit it with `git add -f`, merge `build` into `main`, push, check that Pages serves `main` (REST API or give the owner the taps), check CI and the Pages deploy.
3. Then: status note and brief to the project; the release announcement text is `docs/announcement.md`.

## Running subagents (notes files)
- V3 (opus, resumed) — `tmp/notes/v3.md`. Agent IDs for resuming are in `tmp/notes/lead.md`.

## Last verified (2026-12-04 19:15 UTC, pushed 5f9c587; later commits local)
- Unit 386/0 on committed files; sims retention 0.867–0.880 at 0.85 in every mode, exam 0.987 at 0.95; accessibility scan 0 violations (phone and desktop, light and dark); privacy check clean; shingle check against the brief: 0 matches; guide PDF metadata Chimera community, UTC, 59 https links.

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
