// In-session latency model (ACT-R base-level learning with item-by-learner rate of forgetting alpha).
// State: { alpha, enc:[[tSec, d], ...] }. All parameters live in `params`.
(function (M) { 'use strict';
  const params = { c: 0.25, alpha0: 0.3, tau: -0.8, s: 0.25, F: 1.0, t0: 0.6, lookahead: 15, pThresh: 0.88,
    step: 0.05, aMin: 0.1, aMax: 0.8, minPrior: 2, errMult: 1.5, maxEnc: 30, dMax: 1.5, minDt: 0.05 };

  const tOf = (e) => (Array.isArray(e) ? e[0] : e.t);
  const dOf = (e) => (Array.isArray(e) ? e[1] : e.d);
  function activation(enc, tSec, p) {
    p = p || params;
    let s = 0;
    for (const e of enc) { const dt = tSec - tOf(e); if (dt > 0) s += Math.pow(Math.max(dt, p.minDt), -dOf(e)); }
    return s > 0 ? Math.log(s) : -Infinity;
  }
  function prob(m, p) { p = p || params; return m === -Infinity ? 0 : 1 / (1 + Math.exp((p.tau - m) / p.s)); }
  function rtPred(m, p) { p = p || params; return m === -Infinity ? 60 : p.F * Math.exp(-m) + p.t0; }
  const errRt = (p) => p.errMult * (p.F * Math.exp(-p.tau) + p.t0);
  // Recompute every decay for a candidate alpha: d_j = c * e^{m_{j-1}} + alpha.
  function rebuild(enc, alpha, p) {
    const out = [];
    for (const e of enc) {
      const t = tOf(e), m = activation(out, t, p);
      out.push([t, Math.min(p.dMax, p.c * (m === -Infinity ? 0 : Math.exp(m)) + alpha)]);
    }
    return out;
  }
  function newState(alpha, p) { return { alpha: alpha == null ? (p || params).alpha0 : alpha, enc: [] }; }
  // Record one encounter at tSec. rtSec == null (a study presentation) adds the encounter without adjusting alpha.
  function observe(st, tSec, correct, rtSec, p) {
    p = p || params;
    if (st.alpha == null) st.alpha = p.alpha0;
    st.enc = st.enc || [];
    const prior = st.enc.length;
    const before = st.alpha;
    const obs = correct ? rtSec : errRt(p);
    if (obs != null && prior >= (correct ? p.minPrior : 1)) {
      const lo = Math.max(p.aMin, st.alpha - p.step), hi = Math.min(p.aMax, st.alpha + p.step);
      const f = (a) => rtPred(activation(rebuild(st.enc, a, p), tSec, p), p) - obs;
      let a;
      if (f(lo) >= 0) a = lo; else if (f(hi) <= 0) a = hi;
      else { let l = lo, h = hi; for (let i = 0; i < 12; i++) { const mid = (l + h) / 2; if (f(mid) > 0) h = mid; else l = mid; } a = (l + h) / 2; }
      st.alpha = a;
      st.enc = rebuild(st.enc, a, p);
    }
    const m = activation(st.enc, tSec, p);
    st.enc.push([tSec, Math.min(p.dMax, p.c * (m === -Infinity ? 0 : Math.exp(m)) + st.alpha)]);
    if (st.enc.length > p.maxEnc) st.enc = st.enc.slice(-p.maxEnc);
    return { alphaBefore: before, alpha: st.alpha, predRt: rtPred(m, p), pBefore: prob(m, p) };
  }
  function projected(st, tSec, p) { p = p || params; return prob(activation(st.enc || [], tSec + p.lookahead, p), p); }
  function probNow(st, tSec, p) { return prob(activation(st.enc || [], tSec, p), p); }
  M.actr = { params, activation, prob, rtPred, observe, projected, probNow, newState, rebuild };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
