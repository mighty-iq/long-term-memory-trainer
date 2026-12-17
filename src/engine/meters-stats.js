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
    z: 1.8, zSlow: 2.326, confirm: 1, gate: 1, ac: 1, acMax: 0.6,
    // waits the screens may say as a number (fix round 3, fp3-ret: "about 329 sessions"): beyond these they say what the
    // reading needs instead; waitWin = the latest sessions that tell how often a session adds to a measure
    waitMax: 20, waitMaxDays: 28, waitWin: 10 };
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
  // ---- v2.0 readouts (PLAN-v2 §8; CONTRACTS-5 §3) ----
  // Logistic regression with offsets (IRLS, a small ridge on the slopes): y in [0, 1] (fractional allowed), strata as
  // their own intercepts, covariates x (numbers). → { a: { stratum: intercept }, b: [slopes], p(o) }.
  function logit(rows, nx, iters) {
    const ks = Array.from(new Set(rows.map((r) => r.k))).sort(), K = ks.length, P = K + nx, idx = {};
    ks.forEach((k, i) => { idx[k] = i; });
    let beta = new Array(P).fill(0);
    for (const k of ks) { const rr = rows.filter((r) => r.k === k), m = rr.reduce((s, r) => s + r.y, 0) / rr.length, off = rr.reduce((s, r) => s + (r.off || 0), 0) / rr.length; const q = Math.min(0.97, Math.max(0.03, m)); beta[idx[k]] = Math.log(q / (1 - q)) - off; }
    const eta = (r) => (r.off || 0) + beta[idx[r.k]] + (r.x || []).reduce((s, v, j) => s + beta[K + j] * v, 0);
    for (let it = 0; it < (iters || 8); it++) {
      const A = Array.from({ length: P }, () => new Array(P).fill(0)), g = new Array(P).fill(0);
      for (const r of rows) {
        const p = 1 / (1 + Math.exp(-eta(r))), w = Math.max(1e-4, p * (1 - p)), res = r.y - p, z = [];
        z.length = P; z.fill(0); z[idx[r.k]] = 1; (r.x || []).forEach((v, j) => { z[K + j] = v; });
        for (let a = 0; a < P; a++) { if (!z[a]) continue; g[a] += z[a] * res; for (let c = 0; c < P; c++) if (z[c]) A[a][c] += w * z[a] * z[c]; }
      }
      for (let a = 0; a < P; a++) { A[a][a] += a >= K ? 1 : 0.05; g[a] -= a >= K ? beta[a] : 0.05 * beta[a]; }
      const d = solve(A, g); if (!d) break;
      let mx = 0; for (let a = 0; a < P; a++) { const s = Math.max(-2, Math.min(2, d[a])); beta[a] += s; mx = Math.max(mx, Math.abs(s)); }
      if (mx < 1e-5) break;
    }
    const a = {}; ks.forEach((k) => { a[k] = beta[idx[k]]; });
    return { a, b: beta.slice(K), p: (r) => 1 / (1 + Math.exp(-eta(r))) };
  }
  function solve(A, b) { // Gaussian elimination with partial pivoting on copies
    const n = b.length, a = A.map((r) => r.slice()), y = b.slice();
    for (let c = 0; c < n; c++) {
      let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[piv][c])) piv = r;
      if (!(Math.abs(a[piv][c]) > 1e-12)) return null;
      [a[c], a[piv]] = [a[piv], a[c]]; [y[c], y[piv]] = [y[piv], y[c]];
      for (let r = 0; r < n; r++) { if (r === c) continue; const f = a[r][c] / a[c][c]; if (!f) continue; for (let q = c; q < n; q++) a[r][q] -= f * a[c][q]; y[r] -= f * y[c]; }
    }
    return y.map((v, i) => v / a[i][i]);
  }
  // "Getting better at keeping new things": a logit shift of the latest sessions against the first ones, pooled over
  // every kind of delayed check. sessions: [{ obs: [{ y, k, x?: { name: value }, off? }] }] in time order (sessions with
  // fewer than minObs checks are dropped). The reference model (strata, covariates and a linear session term, so the
  // adjustment never absorbs the trend) gives each check its expected value at the mean session; a session's shift is
  // one Newton step from it, δ = Σ(y − p) / Σ p(1 − p). Windows grow with the data: the first third of the sessions (at
  // least kB) against the last third (at least kC); before kB + kC sessions the reading is still building. The interval
  // widens for over-dispersion between sessions (pooled with a prior, never below it) and for lag-1 autocorrelation.
  // o = { kB, kC, share, minObs, z, smc (logits), phi0, nu0, target (logits, for the projected wait), horizon }
  const shiftParams = { kB: 8, kC: 8, share: 1 / 3, minObs: 2, z: 2.05, smc: 0.35, phi0: 1.3, nu0: 6, target: 0.45, horizon: 300 };
  function windows(n, o) {
    if (n < o.kB + o.kC) return null;
    const nB = Math.max(o.kB, Math.floor(n * o.share)), nC = Math.min(n - nB, Math.max(o.kC, Math.floor(n * o.share)));
    return { nB, nC };
  }
  function logitShift(sessions, o) {
    o = Object.assign({}, shiftParams, o || {});
    const S = (sessions || []).filter((s) => s && s.obs && s.obs.length >= o.minObs);
    const out = { kind: 'shift', unit: 'logit', n: S.length, nCur: 0, base: null, value: null, diff: null, lo: null, hi: null, se: null, read: 'unclear', sessionsToClear: null, building: false, p0: null };
    const w = windows(S.length, o);
    if (!w) { out.building = true; out.sessionsToClear = o.kB + o.kC - S.length; return out; }
    // covariates by name ({ name: value }), each its own column (a name belongs to one kind of check)
    const names = Array.from(new Set([].concat(...S.map((s) => [].concat(...s.obs.map((x) => Object.keys(x.x || {}))))))).sort(), nx = names.length;
    const rows = [];
    S.forEach((s, si) => s.obs.forEach((x) => rows.push({ y: x.y, k: x.k, off: x.off || 0, x: names.map((nm) => (x.x && isFinite(x.x[nm]) ? x.x[nm] : 0)).concat([si / Math.max(1, S.length - 1)]), si })));
    const fit = logit(rows, nx + 1), tMean = rows.reduce((s, r) => s + r.x[nx], 0) / rows.length;
    const per = S.map(() => ({ num: 0, inf: 0, n: 0, y: 0 }));
    for (const r of rows) { const x0 = r.x.slice(); x0[nx] = tMean; const p = fit.p({ k: r.k, off: r.off, x: x0 }); const q = per[r.si]; q.num += r.y - p; q.inf += Math.max(1e-3, p * (1 - p)); q.n++; q.y += r.y; }
    const B = per.slice(0, w.nB), C = per.slice(per.length - w.nC);
    const agg = (W) => { const n = W.reduce((s, x) => s + x.num, 0), i = W.reduce((s, x) => s + x.inf, 0); return { d: n / i, i }; };
    const b = agg(B), c = agg(C);
    // dispersion: Pearson-type spread of the session shifts around their window's shift
    let ss = 0; for (const x of B) ss += x.inf * Math.pow(x.num / x.inf - b.d, 2); for (const x of C) ss += x.inf * Math.pow(x.num / x.inf - c.d, 2);
    const df = B.length + C.length - 2, phiObs = df > 0 ? ss / df : o.phi0, phiP = (ss + o.nu0 * o.phi0) / (df + o.nu0);
    const phi = Math.max(phiObs, phiP), dfE = phiObs >= phiP ? df : df + o.nu0;
    const infl = acInflation([per.map((x) => x.num / x.inf)]);
    const diff = c.d - b.d, se = Math.sqrt(phi * (1 / b.i + 1 / c.i)) * infl, t = tq(Math.max(1, dfE), o.z), hw = t * se;
    const yB = B.reduce((s, x) => s + x.y, 0), nBo = B.reduce((s, x) => s + x.n, 0);
    Object.assign(out, { nCur: C.length, nBase: B.length, base: b.d, value: c.d, diff, se, df: dfE, z: diff / se, lo: diff - hw, hi: diff + hw, phi, ac: infl, iB: b.i, iC: c.i, p0: nBo ? yB / nBo : null,
      read: diff - hw > 0 ? 'up' : diff + hw < 0 ? 'down' : Math.abs(diff) + hw <= o.smc && hw <= o.smc / 2 ? 'flat' : 'unclear' });
    out.perSession = per.slice(-Math.max(4, w.nC)).reduce((s, x) => s + x.inf, 0) / Math.max(4, w.nC);
    if (out.read === 'unclear') out.sessionsToClear = projectShift(out, S.length, o);
    return out;
  }
  // Projected wait: sessions until a change of o.target logits would read up about half the time (half-width ≤ target),
  // or until the interval would fit the flat band, at this player's information per session; null past the horizon.
  function projectShift(r, n, o) {
    const per = r.perSession;
    if (!(per > 0) || r.phi == null) return null;
    for (let m = 1; m <= o.horizon; m++) {
      const w = windows(n + m, o), iB = r.iB + per * Math.max(0, w.nB - r.nBase), iC = per * w.nC;
      const se = Math.sqrt(r.phi * (1 / iB + 1 / iC)) * (r.ac || 1), hw = tq(Math.max(1, r.df + m), o.z) * se;
      if (hw <= o.target || (Math.abs(r.diff) + hw <= o.smc && hw <= o.smc / 2)) return m;
    }
    return null;
  }
  // "Kept because you trained": trained against held-out checks at one delay. t, h: arrays of item scores in [0, 1]
  // (1/0 or a share). Proportions use the Agresti–Caffo difference (one success and one failure added per side); shares
  // a Welch difference with each side's SD pooled with a prior (ν0 = 2 at s0). Reads up when the one-sided interval
  // (z, default zSlow) clears zero; flat when it fits inside ±smc. eta = held checks still needed for a reading at this
  // spread and gap (null past 200). o = { z, smc, minT, minH, s0 }
  function contrast(t, h, o) {
    o = Object.assign({ z: params.zSlow, smc: 0.15, minT: 3, minH: 3, s0: 0.3 }, o || {});
    const nT = t.length, nH = h.length, out = { kind: 'contrast', nT, nH, trained: nT ? mean(t) : null, held: nH ? mean(h) : null, diff: null, lo: null, hi: null, read: 'unclear', eta: null };
    if (nT < o.minT || nH < o.minH) { out.eta = Math.max(0, o.minH - nH); out.etaT = Math.max(0, o.minT - nT); return out; }
    const bin = t.concat(h).every((v) => v === 0 || v === 1);
    let diff, se, df = 60;
    const seOf = (nh) => {
      if (bin) { const pt = (t.reduce((s, v) => s + v, 0) + 1) / (nT + 2), ph = (h.reduce((s, v) => s + v, 0) + 1) / (nH + 2); return { d: pt - ph, se: Math.sqrt(pt * (1 - pt) / (nT + 2) + ph * (1 - ph) / (nh + 2)) }; }
      const sp = (a) => { const m = mean(a), ss = ssq(a, m); return Math.sqrt((ss + 2 * o.s0 * o.s0) / (Math.max(0, a.length - 1) + 2)); };
      const st = sp(t), sh = sp(h), vt = st * st / nT, vh = sh * sh / nh;
      df = Math.pow(vt + vh, 2) / (vt * vt / (nT + 1) + vh * vh / (nh + 1));
      return { d: mean(t) - mean(h), se: Math.sqrt(vt + vh) };
    };
    const s0 = seOf(nH); diff = s0.d; se = s0.se;
    const tt = bin ? o.z : tq(Math.max(1, df), o.z), hw = tt * se;
    Object.assign(out, { diff, se, lo: diff - hw, hi: diff + hw, z: diff / se, df,
      read: diff - hw > 0 ? 'up' : diff + hw < 0 ? 'down' : Math.abs(diff) + hw <= o.smc ? 'flat' : 'unclear' });
    if (out.read === 'unclear') for (let m = 1; m <= 200; m++) { const x = seOf(nH + m), hw2 = (bin ? o.z : tq(Math.max(1, df + m), o.z)) * x.se; if (Math.abs(diff) - hw2 > 0 || Math.abs(diff) + hw2 <= o.smc) { out.eta = m; break; } }
    return out;
  }
  M.metersStats = { params, tq, pooled, compare, trend, props, composite, acInflation, logit, solve, logitShift, projectShift, contrast, shiftParams, windows };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
