# Backlog for v1.2 and later

Items deferred during the v1 and v1.1 builds, each with the reason and where it was decided (UTC). Items that v1.1 takes up are listed in `PLAN-v1.1.md`; they leave this file when the owner confirms the v1.1 scope.

- **Diary** — replaced on 2026-12-03 by Moments (replay of the player's own noted moments, O1 A28), which has controlled real-life evidence.
- **Keyword first-aid hints** (player-made, for items failed twice, fading) — suggested by O1; left out of v1 under the owner's no-scaffold instruction. Only on the owner's request.
- **3D exploration module** — deferred 2026-12-03: lure-discrimination gains from 3D exploration are small and fade within two weeks (R0); the tested dose (30–45 min/day) is far above an app session; v1 tests the cheaper 2D Wayfinding bet first.
- **More open voices** — find licence-clean HTS or neural Japanese voices reachable from the build environment (R4 Q2); v1 uses one voice with rate and timbre variation.
- **IME answer mode** for intermediate players with a Japanese keyboard (R4 4.1).
- **Second language pack** on the same engine.
- **FSRS-7** once its formulas are published in text (R3 flag F1).
- Sound cues for the focal-cue exercise (only kanji-part and voicing-mark cues exist).
- English micro-stories with a few Japanese words inserted for players under 150 words (O2 bet; no content yet).
- A "keep this word" button for words first met in a story (adds it to the player's items).
- Sentence-level Ear pairs (same carrier, one contrast) for the word-vs-sentence dimension.
- Story re-encounter density: rewrite the anchors of bands 2–6 so each also uses one or two words of the previous ~250 (about 1,900 more encounters at the same audio size), and text-only "echo" stories, so a new word meets ≥ 3 other stories within ~10 days (v1 reaches that for 27 of 1,500 words).
- **Measurement sensitivity** (from v1.1 §1F, 2026-12-10 15:24 UTC): a 40-second Sprint block could not make a 0.4 SD gain readable by day 21 (simulated 16–21 % of improvers; target 50 %). Simulate a longer fixed delay for new words' first recall and a person-level rate-of-forgetting estimate from all training trials, with false "up" held at v1's level.
- **Weekly Cup replay** (R7 mechanic 11, deferred from v1.1 on 2026-12-10 19:23 UTC): last week's Cup playable without a share card.
- **Echo stories for a short window** (from v1.1, 2026-12-10 19:36 UTC): simulated Guided players meet ~5 new words a day, so the v1.1 echoes (written for a 250-word window) give 1.8 % of words ≥ 3 other stories within 10 days; about 150 more echoes written for a ~50-word window would be needed (tests/sim/echo.mjs measures it).
- **First-session variety** (from v1.1 fresh players, 2026-12-10 23:40 UTC): a total beginner's first session runs about 10 answers on the same four new items (tests/sim/first-session.mjs); find a teaching change (not a parameter) that adds variety without delaying the second batch.
- **Release label in pooled exports.** v1.0 and v1.1 both report app and content version 0.1.0 (kept for the Cup seed and the writer check, DECISIONS 2026-12-11). Add a separate release field to MACHI_BUILD and the pool record, leaving the Cup seed and the store's writer version alone.
