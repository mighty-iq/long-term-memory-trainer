# Quick order-of-magnitude sim for a proposed Sprint block (v1.1 plan §1F), run before building it.
# Usage: python3 tests/sim/sprint_quick.py 4 8 12 20 30   (K = invented-symbol items per session; ~6-8 s each).
# Result 2026-12-10 15:24 UTC: a 0.4 SD gain read 'up' by day 21 for 16-35 % of simulated improvers (K 4-30; 48 % at K = 30 when the gain
# arrives at once after day 10) while this simple two-look rule already gives ~20-25 % false 'up' over 8 weeks, so Sprint was dropped.
# Per person z~N(0,1); improvers gain +0.4 SD linearly over days 0-14 (v1 sims' assumption).
# Sprint recall at session end: p = logistic(b0 + b1*z_t + u_day + e_item); b1 from an ACT-R estimate (alpha = 0.30-0.046z,
# two study presentations ~9 min before the test, s = 0.25 -> ~1.15 logits per SD), u_day ~ N(0, 0.3), e_item ~ N(0, 0.6).
# Meter: baseline = mean of the first 7 played days; current = trailing 7 played days; SE from per-day scores (independent days);
# "up" when z >= 1.8 on two consecutive daily looks from day 14 on. False "up" for non-learners over 56 days.
import numpy as np, sys
rng = np.random.default_rng(7)
def logistic(x): return 1/(1+np.exp(-x))
def run(K, people=4000, days=56, gain=0.4, b1=1.15, sd_day=0.3, sd_item=0.6, play=0.85, step=False):
    z0 = rng.normal(size=people)
    reach21 = np.zeros(people, bool); fals = np.zeros(people, bool)
    for improver in (True, False):
        g = gain if improver else 0.0
        out = np.zeros(people, bool)
        scores = np.full((people, days), np.nan)
        for d in range(days):
            played = rng.random(people) < play
            zt = z0 + (g * (1.0 if d >= 10 else 0.0) if step else g * min(d, 14) / 14)
            lp = -0.2 + b1 * zt + rng.normal(0, sd_day, people)
            p = logistic(lp[:, None] + rng.normal(0, sd_item, (people, K)))
            sc = (rng.random((people, K)) < p).mean(1)
            scores[played, d] = sc[played]
        prev = np.zeros(people, bool); upby = np.full(people, 10**6)
        for d in range(13, days):
            base = np.array([row[~np.isnan(row)][:7] for row in scores[:, :d+1]], dtype=object)
            z = np.zeros(people)
            for i in range(people):
                row = scores[i, :d+1]; v = row[~np.isnan(row)]
                if len(v) < 14: z[i] = 0; continue
                b, c = v[:7], v[-7:]
                se = np.sqrt(b.var(ddof=1)/len(b) + c.var(ddof=1)/len(c)) + 1e-9
                z[i] = (c.mean() - b.mean()) / se
            up = z >= 1.8
            hit = up & prev
            upby = np.where(hit & (upby > d), d, upby)
            prev = up
        if improver: r = (upby <= 21).mean()
        else: f = (upby < days).mean()
    return r, f
for K in [int(k) for k in sys.argv[1:]]:
    r, f = run(K, people=800)
    print(f"K={K:2d}  improvers 'up' by day 21: {r:.2f}   non-learners false 'up' within 8 weeks: {f:.3f}")
