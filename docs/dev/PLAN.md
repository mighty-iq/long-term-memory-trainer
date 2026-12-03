# PLAN — long-term memory trainer through Japanese (draft, phase 1)

Status: DRAFT — not yet approved by the owner. Times UTC.

## 1. Concept
(to be written from the research synthesis)

## 2. Long-term memory coverage
(table: component → status → where trained → why / what is left out)

## 3. Exercises and transfer bets
(one row per exercise: trains, mechanism bet, adaptive dimensions, tutorial format)

## 4. Learning engine
(scheduler, facets, session composer, interleaving and variability doses, intake control, leeches)

## 5. Progression modes
(default + alternatives, and when each is right)

## 6. Placement and level estimation

## 7. Plateau detection

## 8. Measurement (probes, baselines, alternate forms, export)

## 9. Game layer (no streaks)

## 10. Content and data (sources, licences, verification)

## 11. Audio

## 12. Visual concept (idea, palette, type; stock patterns avoided)

## 13. Architecture (fixed by the playbook)
- Plain JavaScript classic scripts on one global namespace; no ES modules, no fetch of local files, no required service worker. A build script inlines everything into one self-contained HTML file (`dist/<name>.html`) that runs from `file://`, GitHub Pages, a sandboxed `srcdoc` preview and phones.
- Pure engine modules (no DOM, seeded randomness) loaded in Node for unit tests: scheduler, session composer, placement, plateau detector, probe generators, scorers, content generators and their independent solvers.
- Views are thin; routing in memory with a guarded hash mirror; one click listener for in-app links.
- Storage: versioned schema, guarded load/import, migrations forward only, two-tab merge by ID with a revision counter and a merge rule per field, save on each answer and on `visibilitychange`, recovery of an interrupted session at boot, lasting "not saved" state when a write fails; export/import with one file-save helper (artifact `downloads` capability, Blob link, Copy fallback).
- One active-time clock; pauses on hidden tab and idle; stimuli onset stamped from the animation frame that shows them.
- Phones from 360 px, 44 px targets, every scored item fits 360×640 and 640×360 without scrolling (enforced by a test).
- Playtest mode in test builds (fun/clarity/difficulty taps, per-screen notes, Copy playtest report, database save in the test-build artifact); behind a setting, off by default at release.

## 14. Deliverables
1. Repository on GitHub, ready for Pages (`main` serves the root).
2. Single-file offline HTML.
3. PDF guide (HTML → headless Chromium, two passes for the contents), CC BY-SA 4.0, references with clickable links.
4. Discord announcement under 2,000 characters.
5. Build log in the project and playbook lessons merged.

## 15. Milestones and acceptance checks
(to be written)

## 16. Verification
Follows the playbook's verification section: Node unit tests for engines; independent solvers over ≥10,000 seeds per generator; shortcut-responder bounds per level and per combination; simulated learners for every progression mode (200 learners × 60 days); Playwright on Chromium at 1366×768, 390×844 and 640×360, light and dark, `srcdoc` sandbox, storage blocked; long automated play-throughs; two-tab run; cross-screen journey test over simulated days; fresh-player agents per exercise group; independent reviews (code, play-through, claims vs code, item validity, texts and accessibility); privacy check before every push.
