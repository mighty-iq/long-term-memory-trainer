// Simulated learners with a ground-truth memory that differs from the model the engines assume:
// exponential forgetting with a per-learner rate, per-item difficulty, multiplicative stability gains, a short-term trace,
// guessing on choice formats, and a small cost for distant contexts. M.sim.learner(rate, seed, o) -> learner.
// o.slip caps the chance of a right answer at 0.97; o.idk (0–1) is an honest "I don't know" responder (PLAN-v1.1 §1B):
// the chance of tapping it when the item is not in memory, never when it is; without o.idk the draws are as before.
(function (M) { 'use strict';
  const DAY = 86400000;
  function learner(rho, seed, o) {
    o = o || {};
    const rng = M.rng.make('learner/' + seed), mem = {};
    const L = { rho, mem, trials: 0, log: [] };
    const diff = (key) => 0.75 + 0.6 * (M.util.hash(key + '/' + seed) % 1000) / 1000;
    function pLong(m, now, dist) {
      if (!m) return 0;
      const t = (now - m.last) / DAY;
      return Math.pow(0.9, (t * rho) / m.S) * (1 - 0.06 * (dist || 0));
    }
    function pShort(m, now) { return m && m.enc ? Math.exp(-((now - m.last) / 1000) / (35 * (1 + 0.5 * m.n))) : 0; }
    // Respond to a trial at time now; returns { result, pTrue, ms }.
    // A word's other facets are not blank when first tested: they start from a share of the meaning's memory
    // (hearing a known word, reading its kanji, producing it) — without this the sim treats every opened facet as unknown.
    const TRANSFER = { listen: 0.6, read: 0.4, form: 0.3 };
    function seed(key) {
      const i = key.lastIndexOf('#'), f = TRANSFER[key.slice(i + 1)], mm = mem[key.slice(0, i) + '#mean'];
      return f && mm ? { S: mm.S * f, last: mm.last, n: 1, day: mm.day, enc: false } : null;
    }
    L.respond = function (tr, now, tz) {
      const study = tr.fmt === 'study';
      if (!mem[tr.key] && !study) { const s0 = seed(tr.key); if (s0) mem[tr.key] = s0; }
      const m = mem[tr.key];
      let ms, correct = true, p = 0, pl = 0, idk = false;
      if (!study) {
        pl = pLong(m, now, tr.dist);
        const ps = pShort(m, now);
        p = 1 - (1 - pl) * (1 - ps * 0.9);
        const k = M.ladder.nOptions(tr.fmt);
        let pc = tr.fmt === 'type' ? Math.pow(p, 1.2) : tr.fmt === 'tiles' ? Math.pow(p, 1.05) + (1 - p) * 0.05 : p + (1 - p) / (k || 1);
        // the honest IDK where the app offers it (not in Stakes or the near meter's fixed-delay first recall): on a
        // choice format the learner knows with p, and otherwise taps IDK or guesses; elsewhere a failed attempt can be one
        const offer = o.idk > 0 && !tr.stake && !tr.flc;
        if (offer && k > 1) { if (rng.next() < p) pc = 1; else if (rng.next() < o.idk) { pc = 0; idk = true; } else pc = 1 / k; }
        if (o.slip) pc = Math.min(pc, 0.97);
        correct = rng.next() < pc;
        if (offer && !(k > 1) && !correct && rng.next() < o.idk) idk = true;
        const base = 0.9 + 2.6 * Math.pow(1 - p, 1.0) + (tr.fmt === 'type' ? 1.5 : 0);
        ms = Math.round(1000 * (correct ? base : 3.2) * Math.exp(0.25 * (rng.next() + rng.next() + rng.next() - 1.5) * 2));
      } else ms = 2500;
      const at = now + ms;
      const p0 = study ? 0 : pLong(m, now, 0);
      // update the true memory
      const dayNow = M.util.dayIndex(at, tz || 0);
      if (!m) mem[tr.key] = { S: 0.5 / diff(tr.key), last: at, n: 1, day: dayNow, enc: true };
      else if (m.day === dayNow) { m.n++; m.S = Math.max(m.S, (0.5 / diff(tr.key)) * (1 + 0.35 * Math.min(m.n, 6))); m.last = at; }
      else {
        const pr = pLong(m, now, 0);
        if (correct) m.S = m.S * (2.2 + 4.0 * (1 - pr)); else m.S = Math.max(0.25, m.S * 0.3);
        m.last = at; m.day = dayNow; m.n = 1;
      }
      L.trials++;
      const result = { id: tr.id, key: tr.key, correct, near: false, diag: null, rtMs: ms, hint: false, ctxId: tr.ctx.id, at };
      if (idk) Object.assign(result, { correct: false, idk: true, rtMs: null }); // CONTRACTS-3 §2: a miss with no response time
      return { pTrue: p0, result, ms: ms + 1500, study };
    };
    return L;
  }
  M.sim = { learner };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
