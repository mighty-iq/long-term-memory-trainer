// FSRS-6 (published formulas, default weights). Cross-day scheduling only: callers update it on the first
// review of an item-facet on a new local day. The same-day formula of FSRS-6 is not implemented on purpose.
(function (M) { 'use strict';
  const DAY = 86400000;
  const W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614,
    0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
  const cD = (d) => (d < 1 ? 1 : d > 10 ? 10 : d);
  const factor = (w) => Math.pow(0.9, -1 / w[20]) - 1;
  const D0 = (G, w) => cD(w[4] - Math.exp(w[5] * (G - 1)) + 1);

  function init(G, w) { w = w || W; return { S: Math.max(w[G - 1], 0.01), D: D0(G, w) }; }
  function R(tDays, S, w) { w = w || W; return Math.pow(1 + factor(w) * Math.max(tDays, 0) / S, -w[20]); }
  function interval(S, r, w) { w = w || W; return (S / factor(w)) * (Math.pow(r, -1 / w[20]) - 1); }
  function nextD(D, G, w) {
    const d1 = D + (-w[6] * (G - 3)) * (10 - D) / 9;
    return cD(w[7] * D0(4, w) + (1 - w[7]) * d1);
  }
  function next(state, G, tDays, w) {
    w = w || W;
    const S = state.S, D = state.D, r = R(tDays, S, w);
    let S2;
    if (G === 1) {
      const sf = w[11] * Math.pow(D, -w[12]) * (Math.pow(S + 1, w[13]) - 1) * Math.exp(w[14] * (1 - r));
      S2 = Math.min(sf, S);
    } else {
      const hard = G === 2 ? w[15] : 1, easy = G === 4 ? w[16] : 1;
      S2 = S * (1 + Math.exp(w[8]) * (11 - D) * Math.pow(S, -w[9]) * (Math.exp(w[10] * (1 - r)) - 1) * hard * easy);
    }
    return { S: Math.max(S2, 0.01), D: nextD(D, G, w) };
  }
  // Item record update (fsrs field {S,D,last,reps,lapses}); returns a new object.
  function review(f, G, nowMs, w) {
    if (!f) { const s = init(G, w); return { S: s.S, D: s.D, last: nowMs, reps: 1, lapses: 0 }; }
    const s = next(f, G, Math.max(0, (nowMs - f.last) / DAY), w);
    return { S: s.S, D: s.D, last: nowMs, reps: f.reps + 1, lapses: f.lapses + (G === 1 ? 1 : 0) };
  }
  // Grade from a trial result. ref: { medianRt (ms), conf }
  function grade(res, ref) {
    ref = ref || {};
    const med = ref.medianRt > 0 ? ref.medianRt : 3000;
    if (!res.correct) return 1;
    if (res.near || res.hint || (res.rtMs != null && res.rtMs > 2.5 * med)) return 2;
    const confOk = res.conf == null || res.conf >= 0.9;
    if (res.rtMs != null && res.rtMs < 0.6 * med && confOk) return 4;
    return 3;
  }
  M.fsrs = { W, init, R, next, interval, review, grade, D0 };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
