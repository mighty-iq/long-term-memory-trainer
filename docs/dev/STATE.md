# STATE (rewritten at every milestone; under 100 lines; times UTC)

Updated: 2026-12-17 11:47 UTC

## Phase
v2.0 — **phase 3 (review, fix, release)** since 11:47 UTC. All second-half builders finished (a2 AI helper, w3 Word for word and the Shelf incl. English audio and Overheard lines, g2 town and game, m2 measurement, gd2 guide). Review freeze 45f1340 (pushed 9678a6c + docs). v1.1 stays live on `main` (c9949e3).

## In progress
- Reviewers on frozen worktrees of 45f1340 (outside the repository): rv2-code, rv2-science, rv2-items, rv2-play (briefs `tmp/briefs/v2b/review-*.md`; findings `tmp/notes/review2-<name>.md`). Fresh players fp2-wfw (phone), fp2-shelf (desktop); fp2-ret and fp2-ai next.
- Test build updated for the owner (link in BRIEF.md; declares `sample` so he can try the AI helper inside claude.ai).
- Next: blind readers for rv2-items if asked; fix rounds by the original builders (resume a2, w3, g2, m2 with their findings and an explicit file list); rerun suites; release candidate (playtest off by default, single file, guide PDF committed once, announcement, build log, playbook lessons); release checklist page; verification table; stop for the owner's yes.

## Done in the first half
- M1 districts core (c2): track registry `M.track` (ja, wfw, mat), scoped ids `<track>/<id>`, save schema 3 (the v1.1 app refuses it; migration byte-equal), `M.docstore` (IndexedDB, memory fallback, 2 MB per source), district segments in every session, Districts card, first-run doors on Today, "See all districts", Play entries. Identity fixture: a save that follows only Japanese deals exactly the v1.1 picks. Plateau, readouts and quests count Japanese only.
- M2 Word for word (w2): 60 English lines, Pieces (three public-domain texts), Japanese passages inside the district, answer modes (tiles, first letters, say-aloud self-check, typing), four-step hint ladder, scorer with the ESDB word list, schedule in `rec.vb`, known cold, held-out lines (1 in 6), Quick lines, Spot the original, meaning-first arm, difficulty rounds and plateau actions.
- M3 the Shelf without AI (s2): starter shelf (8 original texts), paste / PDF / DOCX / web page imports (pdf.js, mammoth, Readability, DOMPurify, loaded lazily), first encounter, rotating forms, procedures, hold-out (1 in 4 ideas, checks at 7 and 28 days), organic rule, self-grades unpaid until an overt answer confirms them; sim of 40 learners over 60 days.
- Lead: build group `vendorLazy` and `--vendor-files`; size guard fails at 95 MiB, warns at 50 MB; runner feedback nodes; Sources credits for ESDB and the libraries; Play card fixes; builders' decisions copied into DECISIONS.md.
- First playable test build: a private page with playtest mode, link in BRIEF.md; the owner has the link.

## Last verified
- 2026-12-16 23:31–23:47 UTC on 4a19b85: unit 557/0 (74 files); browser ex_wfw 62/0, ex_shelf 0 fails, districts_flow 47/0, shell_boot 194/0, shell_strings 143 files/0, shell_twotab 15/0, shell_sandbox 28/0; the staged test page from disk boots with no errors, tracks ja/mat/wfw, vendor map present.
- 2026-12-17 00:11 UTC: journey --quick all checks passed, with its coverage check leaving out the districts its Japanese-only player does not follow and asserting that player never meets them.
- Pushed through the push gate: aeace49 (unit 557/0, privacy clean), then the closing commit of this half.

## Second half (only after the owner says resume)
1. M4 AI helper: routes (claude.ai `sample`, Chrome's built-in model, own key: Anthropic first, OpenRouter, Gemini adults only, OpenAI-compatible), keys in memory with an optional passphrase-encrypted remember, question maker with quote and second-pass checks measured on 5 open texts, grader, explainer, injection tests, no key in saves, reports or logs, Next never waits on a grade.
2. M5 Town and game: districts on the map, book bindings, cards, quests, weekly challenge board, share cards (Word for word "known by heart", recital card, vb-cold points); flags pay 0 and are reversible; 30-day sim with two districts, one rested 14 days → welcome-back round, no due count anywhere.
3. M6 Measurement and release: both readouts in every district (held-out day-7 checks, Quick slopes, span, the Shelf's hold-out moment), baselines, simulation acceptance, pooled export v2 (pool.js tags for wfw and the Shelf), district-aware results headline; guide; reviews by agents that did not build; fresh players; release candidate and checklist page; merge only on the owner's yes.
- Cut line if usage runs short (cut first): Overheard lines, the Reading Cup, Pieces' recital card, Chrome's built-in model route. Never cut the hold-out, the no-AI path or the two readouts.
- v2.1: the Russian district (parity table, PLAN-v2 §5); the Russian voice host is still open.

## Open items carried into the second half
- From c2: Exam, Free play review and the Cup compose Japanese only; probes and openers do not run when Japanese is rested (M6 decides person-level probes with track '*'); readouts.afterSession and game-board scopeOf may mix districts.
- From w2: Overheard lines not built; English lines have no audio yet; the finale says "new words and kana"; the results headline is Japanese-shaped; interference is folded into the filled pause; one clip per Japanese line.
- From s2: `exact` ideas should become Word for word passages; the "split the idea" plateau action; pdf.js CJK cMaps for Japanese PDFs; a section chooser for texts over 20,000 words (cut with a note today).
- The test page is staged by the lead's script outside the repository: `node tools/build.mjs --test --vendor-files`, plus the claude:search meta, with the `src/vendor` files beside the page.

## Decisions
- Taken: AI helper as a player's opt-in; AI-only features allowed where AI really helps; no size limit for the offline file (owner, 18:38 UTC); v2.0 before Russian; the name stays Machi.

## Running subagents
- Reviewers rv2-code, rv2-science, rv2-items, rv2-play; fresh players fp2-wfw, fp2-shelf (notes in tmp/notes/). Builders a2, w3, g2, m2, gd2 finished (resumable by the lead for fix rounds).

## Dead ends
- WebFetch returns a model summary capped near 100k characters (R0); ask it for verbatim quotes when wording matters. It drops script tags, so check a deploy by fetching a file that only the new version has.
- Hugging Face, GitHub release assets, EDRDG, Tatoeba and en.wikipedia.org are refused from the shell; PyPI, npm and git clone work (R4).
- The Pages API is refused through the proxy; the deployments list and its statuses are readable.
- Committing the single file or audio re-renders on `build` bloats the history: the single file is committed once, at release.
- `git commit -- <path>` in the shared tree commits other agents' uncommitted hunks in that file; one active editor per file.
- The push gate moves `build` with update-ref, which left the shared index holding the old index.html; the gate now resets that entry after the move. Do not commit while the gate runs.
- Artifact pages take 32 MiB per file: the test page keeps the vendored libraries as separate files (`--vendor-files`).
