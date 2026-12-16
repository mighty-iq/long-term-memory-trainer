# R0 — Lead's follow-up checks on flagged papers (phase 1)

Written by the lead on 2026-12-03 (UTC) to close flags raised in R1 and R3 where an open-access copy existed. Read level: `[full text via fetch]` means the full open-access text was fetched and queried with targeted questions (the fetch tool returns a model summary of the page, not the page itself); numbers below are as the summary reported them. Notes are in my own words.

## Method-of-loci training protocol (closes R1 flag on Wagner 2021 supplement)

- **Dresler, M., Shirer, W. R., Konrad, B. N., Müller, N. C. J., Wagner, I. C., Fernández, G., Czisch, M., & Greicius, M. D. (2017).** Mnemonic training reshapes brain networks to support superior memory. *Neuron, 93*(5), 1227–1235.e6. https://doi.org/10.1016/j.neuron.2017.02.003 · open copy: https://pmc.ncbi.nlm.nih.gov/articles/PMC5439266 `[full text via fetch, first ~100k of 109k characters]`
  - Training at home on a web platform (a commercial memory-sport platform, not named in our files), 30 min daily for 40 days; logs checked daily; weekly lab visits with interview, supervised training and the next week's plan.
  - Material: random words or images. Participants built their **own** loci routes: first route in a 2-hour introduction, three more in weeks 1–2, four routes used for the rest of training. Loci per route not reported.
  - **Progression: lists start at 5 words; length rises by 5 after a perfectly recalled run; level 8 (40 words) was the reference level, reached by 16 of 17 trainees.** No maximum, time limit or per-word timing reported for training.
  - Test: 72 concrete nouns, 2 s each with 2–5 s jitter, 30 s pause every six words; written free recall 5 + 5 min; 24-h recall by phone. Group × time effects: 20-min recall η² = .47; 24-h recall η² = .58; 4-month follow-up η² ≈ .38–.39. Forgetting from 20 min to 24 h was unchanged by training (10.3 ± 7.0 words before, 10.7 ± 8.5 after). In a 5-minute random-word discipline, trainees rose from 16.6 to 42.3 words.
- **Wagner, I. C., et al. (2021).** Durable memories and efficient neural coding through mnemonic training using the method of loci. *Science Advances, 7*(10), eabc7606. https://doi.org/10.1126/sciadv.abc7606 · preprint https://www.biorxiv.org/content/10.1101/2020.04.29.067561v1 `[full text via fetch]`
  - Same regime: 40 × 30 min at home over six weeks; weekly small-group (2–3 people) lab visits with supervised training; active control did dual n-back on the same schedule; the progression rules are referred to Dresler 2017.
- **Design consequence.** Palace progression = start at 5 items, +5 after a perfect run, level 8 = 40 items as the reference milestone; routes are the player's own places (several routes, rotated); the weekly community challenge and the in-app weekly plan stand in for the weekly supervised visits. Forgetting *rate* did not change with training in Dresler 2017 — the method raises what is encoded, which fits R1's "measured, not trained" entry for forgetting rate.

## Video-game exploration and lure discrimination (closes R1 flag on Clemenson & Stark 2015)

- **Clemenson, G. D., & Stark, C. E. L. (2015).** Virtual environmental enrichment through video games improves hippocampal-associated memory. *Journal of Neuroscience, 35*(49). https://doi.org/10.1523/jneurosci.2580-15.2015 · open copy: https://escholarship.org/uc/item/3tc2802h `[full text via fetch]`
  - 69 non-gamers aged 18–22: no-contact (n = 24), 2D game (n = 22), 3D exploration game (n = 23); 30 min a day on 10 weekdays (~2 weeks).
  - Lure discrimination rose only in the 3D group (change t(22) = 2.5, p = .02; vs controls t(66) = 2.03, p = .05), driven by more "similar" answers to lures (0.548 → 0.64 vs 0.548 → 0.579). Ordinary recognition did not change. In a virtual water maze, learning did not differ; probe-trial search was better in the 3D group (F(1,58) = 5.51).
  - Two weeks after training ended the effect was "equivocal" and beginning to dissipate (group × time F = 0.6, p = .44).
- **Design consequence.** Exploration effects on lure discrimination are small and short-lived; treat the Wayfinding exercise's transfer as an under-tested bet, measure it with the generated-image lure probe (R3 M2), and do not claim it.

## Adaptive learning-progress bandit (R3 flag F2)

- **Clement, B., Roy, D., Oudeyer, P.-Y., & Lopes, M. (2015).** Multi-armed bandits for intelligent tutoring systems. *Journal of Educational Data Mining, 7*(2). https://arxiv.org/abs/1310.3174 `[full text via fetch]`
  - Learning-progress reward r = (success rate over the last d/2 attempts) − (success rate over the d/2 before); weights w_a ← β·w_a + η·r; sampling p_a = (1 − γ)·w̃_a + γ·uniform; the next level of an ordered dimension opens when w_{a_i} < θ·w_{a_{i+1}} (θ < 1) and the success rate exceeds ω. **No numeric values for d, β, η, γ, θ or ω are given in the paper.**
- **Design consequence.** Our values are our own and are tuned by simulated learners before release: d = 8, γ = 0.2, ω = 0.80 (R3's interim assumptions); recorded in DECISIONS.md and kept in one config module.

## Rate-of-forgetting estimation (R3 flag F3)

- **Sense, F., Meijer, R. R., & van Rijn, H. (2018).** Exploration of the rate of forgetting as a domain-specific individual differences measure. *Frontiers in Education, 3*, 112. https://doi.org/10.3389/feduc.2018.00112 `[full text via fetch]`
  - 20-minute session; 35 Swahili–Dutch pairs (31.7 studied on average); 7.0 repetitions per item on average; every item starts at a rate of forgetting of 0.3; the person-level value is the mean of final item values over items repeated at least three times; observed mean 0.296 (SD 0.046, range 0.186–0.442; n = 66). Rate of forgetting explained 62.4% of the variance in 3-day delayed recall; working-memory capacity and general ability added nothing to the best model. No explicit minimum amount of data is recommended.
- **Design consequence.** Person-level α = mean of item α over items with ≥ 3 presentations; report it weekly once ≥ 10 such items exist (R3's interim rule), separately per material type (stable within material, weak across materials per Sense 2016 in R3).

## v2: what the claude.ai artifact runtime offers a page (checked 2026-12-16)

- Source: the artifact server's own capability descriptions (runtime contract 0.2.110), read in full by the lead `[full text]`.
- **`sample` asks Claude** from page code, with no API key: the call uses the viewer's own Claude plan, asks for consent on the first call, can be refused or rate-limited, and is memoryless (each call carries its own instructions and data). It supports streaming, JSON answers, model tiers and page-defined tools; a specific model only when the person names one.
- **`tts`** reads text aloud in a Claude voice; **`dictation`** turns the viewer's speech into text.
- All three exist only when the page runs as a claude.ai artifact. GitHub Pages and the offline single file cannot use them, so they can only be one route among several (a player's own key, a local model, no model at all).
