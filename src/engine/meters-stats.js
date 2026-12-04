// Meter statistics (PLAN §8; R3 5b–5c; O1 Q6): readings against the player's own baseline. Continuous
// measures (N1 learning efficiency, organic latency and steadiness) compare the first sessions with the latest ones;
// probes fit a line through the baseline runs and every finished burst (R3: two-point methods do not extend to three or
// more assessments). Each reading has an interval from the player's own session-to-session
// SD (pooled with a prior SD, ν0 = 4, so early intervals are honest rather than absurd; widened for the session series'
// own lag-1 autocorrelation, since neighbouring sessions are not independent), minus the expected practice effect (0
// after the run-in unless pooled norms say otherwise), and reads up / flat / down or unclear with the projected sessions
// until it will be clear. A distance (near, mid, far) averages its measures in their own SD units, weighted
// (composite). Looks repeat after every session over many meters (review S7): readings that change every session use a
// 95 % interval (params.z) and meters.js reads them up or down only when two looks in a row agree; readings that change
// only at bursts, weeks or moments use 98 % (zSlow); a composite keeps the fewest degrees of freedom of its inputs.
// Below a distance, a reading says up or down only when that distance does, and the distances are read in a fixed
// order (near, then mid, then far): a transfer distance says up only after near does. Pure.
(function (M) { 'use strict';
  const DAY = 86400000;
  const params = { skip: 2, kB: 8, kC: 8, kCmax: 12, minB: 3, minC: 3, smc: 0.8, nu0: 4, horizon: 400, burstEvery: 21,
    z: 1.8, zSlow: 2.326, confirm: 1, gate: 1, ac: 1, acMax: 0.6 };
  // one-sided 95 % t quantiles (= a two-sided 90 % interval), interpolated in 1/df
  const TQ = [[1, 6.314], [2, 2.92], [3, 2.353], [4, 2.132], [5, 2.015], [6, 1.943], [7, 1.895], [8, 1.86], [9, 1.833], [10, 1.812], [12, 1.782], [15, 1.753], [20, 1.725], [30, 1.697], [60, 1.671], [120, 1.658], [1e9, 1.645]];
  // t quantile at level z (default params.z): the table at z = 1.645, else a Cornish-Fisher expansion in z (df >= 3)
  function tq(df, z) {
    if (!(df >= 1)) return Infinity;
    if (z == null) z = params.z;
    if (z !== 1.645) { const d = Math.max(3, df), z3 = z * z * z, z5 = z3 * z * z; return z + (z3 + z) / (4 * d) + (5 * z5 + 16 * z3 + 3 * z) / (96 * d * d); }
    for (let i = 1; i < TQ.length; i++) if (df <= TQ[i][0]) { const [a, ta] = TQ[i - 1], [b, tb] = TQ[i], f = (1 / df - 1 / a) / (1 / b - 1 / a); return ta + (tb - ta) * f; }
    return 1.645;
  }
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const ssq = (a, m) => a.reduce((s, x) => s + (x - m) * (x - m), 0);
  // The SD to read with: the observed within-person SD, pooled with the prior (ν0 pseudo-degrees of freedom) only when
  // that makes it larger, so a prior that is too small can never shrink an interval below what the data show.
  function pooled(ss, df, s0, nu) {
    const so = df >= 1 ? Math.sqrt(ss / df) : null;
    if (s0 == null || !nu) return so ? { s: so, df } : null;
    const sp = Math.sqrt((ss + nu * s0 * s0) / (Math.max(0, df) + nu));
    if (so == null || sp >= so) return { s: sp || s0, df: Math.max(0, df) + nu };
    return { s: so, df };
  }
  // Session series: the variance of a window mean grows by (1 + ρ) / (1 − ρ) under lag-1 autocorrelation ρ. ρ is
  // pooled over the consecutive pairs of the segments given (each centred on its own mean), corrected for its
  // small-sample bias (Kendall: E r1 ≈ ρ − (1 + 3ρ) / n) and kept in [0, acMax].
  function acInflation(segs) {
    let num = 0, den = 0, n = 0;
    for (const w of segs) {
      if (!w || w.length < 3) continue;
      const m = mean(w); n += w.length;
      for (let i = 0; i < w.length; i++) { den += (w[i] - m) * (w[i] - m); if (i) num += (w[i] - m) * (w[i - 1] - m); }
    }
    if (n < 6 || !(den > 0)) return 1;
    const rho = Math.max(0, Math.min(params.acMax, ((num / den) * n + 1) / (n - 3)));
    return Math.sqrt((1 + rho) / (1 - rho));
  }
  // flat = the interval sits inside ±smc and is narrow enough (half-width ≤ smc / 2) to have caught a change of that size
  function readOf(diff, se, t, s, smc) {
    const lo = diff - t * se, hi = diff + t * se, hw = t * se;
    return { lo, hi, read: lo > 0 ? 'up' : hi < 0 ? 'down' : Math.abs(diff) + hw <= smc * s && hw <= smc * s / 2 ? 'flat' : 'unclear' };
  }
  // Two windows of one measure. o = { better: 1 | -1, s0, nu0, pe, smc, minB, minC }; values in natural units.
  function compare(b, c, o) {
    o = o || {};
    const sg = o.better || 1, nb = b.length, nc = c.length, smc = o.smc || params.smc, nu = o.s0 != null ? (o.nu0 == null ? params.nu0 : o.nu0) : 0;
    const out = { kind: 'windows', n: nb, nCur: nc, base: nb ? mean(b) : null, value: nc ? mean(c) : null, read: 'unclear', lo: null, hi: null, diff: null, s: null, sessionsToClear: null };
    if (nb < (o.minB || params.minB) || nc < 1) { out.sessionsToClear = nb < (o.minB || params.minB) ? (o.minB || params.minB) - nb + (o.minC || params.minC) : (o.minC || params.minC) - nc; return out; }
    const mb = out.base, mc = out.value, sd = pooled(ssq(b, mb) + ssq(c, mc), nb - 1 + nc - 1, o.s0, nu);
    if (!sd) { out.sessionsToClear = 2; return out; }
    const s = sd.s, df = sd.df, infl = o.series && params.ac ? (o.infl || acInflation([b, c])) : 1, zq = o.series ? params.z : params.zSlow;
    const diff = sg * (mc - mb) - (o.pe || 0), se = infl * s * Math.sqrt(1 / nb + 1 / nc), t = tq(df, zq);
    Object.assign(out, { diff, s, se, df, z: diff / se, ac: infl, ser: !!o.series }, readOf(diff, se, t, s, smc));
    if (nc < (o.minC || params.minC) && out.read !== 'unclear') { out.read = 'unclear'; out.sessionsToClear = (o.minC || params.minC) - nc; }
    if (out.read === 'unclear' && out.sessionsToClear == null) {
      for (let m = 1; m <= params.horizon; m++) {
        const se2 = infl * s * Math.sqrt(1 / nb + 1 / (nc + m)), t2 = tq(df + m, zq);
        if (Math.abs(diff) - t2 * se2 > 0 || (Math.abs(diff) + t2 * se2 <= smc * s && t2 * se2 <= smc * s / 2)) { out.sessionsToClear = m; break; }
      }
    }
    return out;
  }
  // A growth line through probe runs: pts [{ t (days), y }], baseline at the start. Change = slope × (last t − mean
  // baseline t). o as compare, plus every (days between bursts) and runsPer (runs a burst adds) for the projection.
  function trend(pts, nBase, o) {
    o = o || {};
    const sg = o.better || 1, n = pts.length, smc = o.smc || params.smc, nu = o.s0 != null ? (o.nu0 == null ? params.nu0 : o.nu0) : 0;
    const base = pts.slice(0, nBase), out = { kind: 'trend', n: nBase, nCur: n - nBase, base: base.length ? mean(base.map((p) => p.y)) : null, value: null, read: 'unclear', lo: null, hi: null, diff: null, s: null, sessionsToClear: null };
    if (nBase < 2 || n - nBase < 2) return out;
    const fit = (P) => {
      const tm = mean(P.map((p) => p.t)), ym = mean(P.map((p) => p.y)), sxx = ssq(P.map((p) => p.t), tm);
      const b1 = sxx > 0 ? P.reduce((s, p) => s + (p.t - tm) * (p.y - ym), 0) / sxx : 0, b0 = ym - b1 * tm;
      const res = P.reduce((s, p) => s + Math.pow(p.y - (b0 + b1 * p.t), 2), 0);
      return { tm, sxx, b1, b0, res };
    };
    const f = fit(pts), t0 = mean(base.map((p) => p.t)), t1 = pts[n - 1].t, sd = pooled(f.res, n - 2, o.s0, nu);
    if (!sd) return out;
    const s = sd.s, df = sd.df;
    const dt = t1 - t0, diff = sg * f.b1 * dt - (o.pe || 0), se = f.sxx > 0 ? s * Math.abs(dt) / Math.sqrt(f.sxx) : Infinity, t = tq(df, params.zSlow);
    out.value = f.b0 + f.b1 * t1;
    Object.assign(out, { diff, s, se, df, z: diff / se }, readOf(diff, se, t, s, smc));
    if (out.read === 'unclear') {
      // more bursts on the same line: when would the interval clear?
      const every = o.every || params.burstEvery, per = o.runsPer || 2, rate = o.sessionsPerDay || 0.8, P = pts.slice();
      for (let k = 1; k <= 12; k++) {
        const tk = t1 + every * k;
        for (let r = 0; r < per; r++) P.push({ t: tk, y: f.b0 + f.b1 * tk });
        const g = fit(P), d2 = sg * g.b1 * (tk - t0) - (o.pe || 0), df2 = P.length - 2 + (df > n - 2 ? nu : 0), se2 = s * (tk - t0) / Math.sqrt(g.sxx), t2 = tq(df2, params.zSlow);
        if (Math.abs(d2) - t2 * se2 > 0 || (Math.abs(d2) + t2 * se2 <= smc * s && t2 * se2 <= smc * s / 2)) { out.sessionsToClear = Math.max(1, Math.round(every * k * rate)); out.burstsToClear = k; break; }
      }
    }
    return out;
  }
  // Proportions in two windows (context transfer, first-ask sparks): [n, ok] counts; o.perSession = trials a session adds.
  // s = the SD of one session's proportion, so composites read every measure in session-SD units.
  function props(b, c, o) {
    o = o || {};
    const min = o.min || 10, k = o.perSession || 10;
    const out = { kind: 'props', n: b[0], nCur: c[0], base: b[0] ? b[1] / b[0] : null, value: c[0] ? c[1] / c[0] : null, read: 'unclear', lo: null, hi: null, diff: null, s: null, sessionsToClear: null };
    if (b[0] < min || c[0] < min) { out.sessionsToClear = Math.max(1, Math.ceil((min - Math.min(b[0], c[0])) / k)); return out; }
    const pb = (b[1] + 0.5) / (b[0] + 1), pc = (c[1] + 0.5) / (c[0] + 1), flat = o.flat || 0.08;
    const diff = (o.better || 1) * (pc - pb) - (o.pe || 0) - (o.shift || 0), se = Math.sqrt(pb * (1 - pb) / b[0] + pc * (1 - pc) / c[0] + (o.var2 || 0));
    const s = Math.sqrt(((pb * (1 - pb) + pc * (1 - pc)) / 2) / k);
    const zq = o.series ? params.z : params.zSlow, lo = diff - zq * se, hi = diff + zq * se;
    Object.assign(out, { diff, s, se, df: 60, z: diff / se, ser: !!o.series, lo, hi, read: lo > 0 ? 'up' : hi < 0 ? 'down' : Math.abs(diff) + zq * se <= flat ? 'flat' : 'unclear' });
    if (out.read === 'unclear') {
      for (let m = 1; m <= params.horizon; m++) { const se2 = Math.sqrt(pb * (1 - pb) / b[0] + pc * (1 - pc) / (c[0] + m * k) + (o.var2 || 0)); if (Math.abs(diff) - zq * se2 > 0 || Math.abs(diff) + zq * se2 <= flat) { out.sessionsToClear = m; break; } }
    }
    return out;
  }
  // Combine readings in their own SD units: d = Σ w z / Σ w (z = diff / s), SE from the parts.
  function composite(parts) {
    const use = parts.filter((p) => p && p.r && p.r.diff != null && p.r.s > 0 && isFinite(p.r.se) && p.w > 0);
    const out = { kind: 'composite', unit: 'sd', value: null, base: 0, lo: null, hi: null, diff: null, read: 'unclear', sessionsToClear: null, n: use.length };
    if (!use.length) { const pend = parts.filter((p) => p && p.r && p.r.sessionsToClear != null).map((p) => p.r.sessionsToClear); out.sessionsToClear = pend.length ? Math.min(...pend) : null; return out; }
    const W = use.reduce((s, p) => s + p.w, 0);
    const d = use.reduce((s, p) => s + p.w * p.r.diff / p.r.s, 0) / W;
    const se = Math.sqrt(use.reduce((s, p) => s + Math.pow(p.w * p.r.se / p.r.s, 2), 0)) / W;
    const ser = use.some((p) => p.r.ser), df = Math.min(...use.map((p) => (p.r.df == null ? 60 : p.r.df))), t = tq(df, ser ? params.z : params.zSlow);
    // s = 1: the reading is already in session-SD units, so a distance can average groups the way a group averages parts
    Object.assign(out, { value: d, diff: d, se, z: d / se, s: 1, ser, df }, readOf(d, se, t, 1, params.smc));
    if (out.read === 'unclear') {
      const pend = use.map((p) => p.r.sessionsToClear).filter((x) => x != null);
      out.sessionsToClear = pend.length ? Math.min(...pend) : null;
    }
    return out;
  }
  M.metersStats = { params, tq, pooled, compare, trend, props, composite, acInflation };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
