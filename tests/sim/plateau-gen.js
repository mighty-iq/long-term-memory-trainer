// Series for plateau-detection tests (classic script; loads in the sim and in unit tests). Needs M.rng, M.elo, M.plateau.
// learnerSeries: per-session rows whose items at 21-day stability and retained knowledge K grow per active hour with
// session noise; a planted stall (session index) stops the growth. skillSeries: per-session ability estimates at one
// ladder level from trials whose true ability grows 0.25 logits per 100 answers, or stops at a planted answer count.
(function (M) { 'use strict';
  const DAY = 86400000;
  function learnerSeries(rng, o) {
    const rate = 3 + rng.next() * 9, kRate = 20 + rng.next() * 40, warm = 6 + rng.int(6), hist = [];
    let h = 0, n = 0, s21 = 0, K = 0, at = Date.UTC(2026, 0, 1);
    for (let i = 0; i < o.sessions; i++) {
      const mins = 10 + rng.int(11), ans = Math.round(mins * (6 + rng.next() * 2));
      h += mins / 60; n += ans; at += DAY * (1 + (rng.next() < 0.25 ? 1 : 0));
      const stalled = o.stallAt != null && i >= o.stallAt, f = stalled ? 0.05 : 1;
      const lam = i >= warm ? rate * mins / 60 * f : 0;
      let add = 0; for (let j = 0; j < 40; j++) if (rng.next() < lam / 40) add++;
      s21 += add; K += kRate * mins / 60 * (stalled ? 0.02 : 1) + (rng.next() - 0.5) * 6;
      hist.push({ h, n, s21, K, at, items: 3000, due: 40, acc: 0.82, fat: null });
    }
    return hist;
  }
  function skillSeries(rng, o) {
    const rows = [], perSes = 25 + rng.int(15), items = {};
    let nTot = 0, ability = -0.5;
    for (let s = 0; s < o.sessions; s++) {
      const trials = [];
      for (let t = 0; t < perSes; t++) {
        if (o.stallAt == null || nTot < o.stallAt) ability += 0.0025;
        const key = 'w:' + (nTot % 400) + '#mean', d = ability - 0.6 + (rng.next() - 0.5) * 1.2;
        items[key] = { d };
        trials.push({ key, fmt: 'choice4', correct: rng.next() < M.elo.p(ability, d, 4) }); nTot++;
      }
      rows.push({ lvl: '1:1', th: M.plateau.sessionAbility(trials, items), n: nTot, at: s });
    }
    return rows;
  }
  // Detection over many learners. Returns { learner:{detected,falseAlarms,medianAnswers}, skill:{…} }.
  function run(NL, NS) {
    const P = M.plateau, med = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };
    const L = { hit: 0, fa: 0, lag: [] }, S = { hit: 0, fa: 0, lag: [] };
    for (let i = 0; i < NL; i++) {
      let rng = M.rng.make('pl' + i), stallAt = 24 + rng.int(14), hist = learnerSeries(rng, { stallAt, sessions: NS }), stallN = hist[stallAt - 1].n;
      for (let s = 16; s <= hist.length; s++) { const c = P.learnerCheck(hist.slice(0, s)); if (c && c.stall && s - 1 >= stallAt) { const lag = hist[s - 1].n - stallN; if (lag <= 800) L.hit++; L.lag.push(lag); break; } }
      const steady = learnerSeries(M.rng.make('st' + i), { stallAt: null, sessions: NS });
      for (let s = 16; s <= steady.length; s++) { const c = P.learnerCheck(steady.slice(0, s)); if (c && c.stall) { L.fa++; break; } }
      rng = M.rng.make('sk' + i); stallAt = 600 + rng.int(400);
      const rows = skillSeries(rng, { stallAt, sessions: NS });
      let runN = 0;
      for (let s = 4; s <= rows.length; s++) { const c = P.skillCheck(rows.slice(0, s)); runN = c && c.stall ? runN + 1 : 0; if (runN >= P.params.skillConfirm) { if (rows[s - 1].n >= stallAt) { const lag = rows[s - 1].n - stallAt; if (lag <= 800) S.hit++; S.lag.push(lag); break; } runN = 0; } }
      const sr = skillSeries(M.rng.make('sks' + i), { stallAt: null, sessions: NS });
      let r2 = 0;
      for (let s = 4; s <= sr.length; s++) { const c = P.skillCheck(sr.slice(0, s)); r2 = c && c.stall ? r2 + 1 : 0; if (r2 >= P.params.skillConfirm) { S.fa++; break; } }
    }
    return { learner: { detected: L.hit / NL, falseAlarms: L.fa / NL, medianAnswers: med(L.lag) }, skill: { detected: S.hit / NL, falseAlarms: S.fa / NL, medianAnswers: med(S.lag) } };
  }
  M.simPlateau = { learnerSeries, skillSeries, run };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
