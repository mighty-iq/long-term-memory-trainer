// Meters (CONTRACTS-2 §5; PLAN §8): M.meters.compute(state, now, tz) → { near, mid, far, organic, cti, n1, parts, status }.
// Near: N1 learning efficiency (α of new items, their re-test at the session's close, their recall the next day), the
// organic meter (latency and its steadiness on organic items, once 20 exist) and N2. Mid: M1, M2, context transfer
// (never-seen scenes against familiar ones, from log entries with nov) and Sparks first-ask accuracy (low weight). Far:
// F1, F2, Moments replayed against held-out (low weight) and the pop log (lowest weight). Each part reads against the
// player's own baseline (meters-stats.js); a distance averages its parts in SD units. Pooled norms adopted from the
// pooling screen (state.probes.norms) replace the prior SDs, practice effects and smallest meaningful changes. Pure.
// v2.0: the Story check a week on (wrg details, wrv exact words) joins far; the Line span stays out of these long-term
// meters (working memory: M.measure.span). The two v2 readouts per district live in src/engine/measure.js.
(function (M) { 'use strict';
  const DAY = 86400000;
  const S = () => M.metersStats;
  // part definitions: id, distance, group, label, unit, better (1 higher | -1 lower), prior SD, weight inside its distance
  const DEF = {
    n1a: { d: 'near', g: 'n1', label: 'Forgetting rate of new words (α)', unit: 'alpha', better: -1, s0: 0.03, w: 0 },
    n1c: { d: 'near', g: 'n1', label: 'Re-test of new words at the session’s end', unit: 'pct', better: 1, s0: 0.1, w: 0.3 },
    n1d: { d: 'near', g: 'n1', label: 'New words recalled the next day', unit: 'pct', better: 1, s0: 0.15, w: 0 },
    n1f: { d: 'near', g: 'n1', label: 'New words recalled 30 s after meeting them (the same delay every session)', unit: 'pct', better: 1, s0: 0.15, w: 0.4 },
    n1s: { d: 'near', g: 'n1', label: 'Speed of those recalls', unit: 'logms', better: -1, s0: 0.12, w: 0.3 },
    orgL: { d: 'near', g: 'organic', label: 'Speed of recalls of words that come back by themselves', unit: 'ms', better: -1, s0: 250, w: 0.5 },
    orgV: { d: 'near', g: 'organic', label: 'Steadiness of those recalls (spread of the times)', unit: 'cv', better: -1, s0: 0.08, w: 0.5 },
    n2d1: { d: 'near', g: 'n2', label: 'Unreviewed words after a day', unit: 'pct', better: 1, s0: 0.12, w: 0.5, probe: 'n2', part: 't1' },
    n2d7: { d: 'near', g: 'n2', label: 'Unreviewed words after a week', unit: 'pct', better: 1, s0: 0.12, w: 0.5, probe: 'n2', part: 't7' },
    m1a: { d: 'mid', g: 'm1', label: 'Forgetting rate on a new script (α)', unit: 'alpha', better: -1, s0: 0.04, w: 0.5, probe: 'm1', part: 'main' },
    m1t: { d: 'mid', g: 'm1', label: 'New-script signs after a day', unit: 'pct', better: 1, s0: 0.2, w: 0.5, probe: 'm1', part: 't1' },
    m2: { d: 'mid', g: 'm2', label: 'Telling similar objects apart (lure score)', unit: 'pts', better: 1, s0: 0.12, w: 1, probe: 'm2', part: 'main' },
    cti: { d: 'mid', g: 'cti', label: 'Recall in never-seen scenes against familiar ones', unit: 'pct', better: 1, w: 1 },
    spk: { d: 'mid', g: 'spk', label: 'Details nobody asked you to keep (first-ask sparks)', unit: 'pct', better: 1, w: 0.5 },
    f1h: { d: 'far', g: 'f1', label: 'Remembering to act on a sign (hits minus false taps)', unit: 'pts', better: 1, s0: 0.2, w: 0.5, probe: 'f1', part: 'main' },
    f1c: { d: 'far', g: 'f1', label: 'Cost of watching for it (slower pairs)', unit: 'rel', better: -1, s0: 0.1, w: 0.5, probe: 'f1', part: 'main' },
    f2: { d: 'far', g: 'f2', label: 'Where things were on a map (blocks off)', unit: 'cells', better: -1, s0: 0.25, w: 1, probe: 'f2', part: 'main' },
    mom: { d: 'far', g: 'mom', label: 'Your replayed moments against held-out ones', unit: 'rate', better: 1, w: 0.5 },
    pop: { d: 'far', g: 'pop', label: 'Japanese words that popped up in daily life (per week)', unit: 'rate', better: 1, w: 0.25 },
    // v2.0: the Story check a week after reading (Word for word and the Shelf), gist and exact words
    wrg: { d: 'far', g: 'wr', label: 'A story read once, a week later: its details', unit: 'pct', better: 1, s0: 0.15, w: 0.5, probe: 'wr', part: 't7' },
    wrv: { d: 'far', g: 'wr', label: 'A story read once, a week later: its exact words', unit: 'pct', better: 1, s0: 0.08, w: 0.5, probe: 'wr', part: 't7' }
  };
  const GROUP_W = { n1: 1, organic: 1, n2: 1, m1: 1, m2: 1, cti: 1, spk: 0.5, f1: 1, f2: 1, mom: 0.5, pop: 0.25, wr: 1 };
  // a probe run's value for a part, or null
  function probeValue(id, run) {
    const x = run.parts && run.parts[DEF[id].part];
    if (!x || !x.done) return null;
    if (id === 'n2d1' || id === 'n2d7') return x.recall && x.recog && x.recall.acc != null && x.recog.corr != null ? (x.recall.acc + x.recog.corr) / 2 : null;
    const sc = x.sc || {};
    if (id === 'm1a') return sc.alpha == null ? null : sc.alpha;
    if (id === 'm1t') return sc.corr == null ? null : sc.corr;
    if (id === 'm2') return sc.ldi == null ? null : sc.ldi;
    if (id === 'f1h') return sc.hit == null ? null : sc.hit - (sc.fa || 0) / Math.max(1, 20);
    if (id === 'f1c') return sc.costRel == null ? null : sc.costRel;
    if (id === 'f2') return sc.err == null ? null : sc.err;
    // a story read again (after every form has run) is not comparable with a first reading: left out
    if ((id === 'wrg' || id === 'wrv') && run.form && run.form.rep > 0) return null;
    if (id === 'wrg') return sc.gist == null ? null : sc.gist;
    if (id === 'wrv') return sc.verb == null ? null : sc.verb;
    return null;
  }
  function sessionsPerDay(state, now) {
    const s = (state.sessions || []).filter((x) => x && now - x.start <= 28 * DAY);
    return Math.max(0.2, s.length / 28);
  }
  const norm = (state, id) => ((state.probes && state.probes.norms && state.probes.norms.parts) || {})[id] || {};
  // probe part: baseline runs and runs of finished bursts (both runs in) on a line over days
  function probePart(state, id, now, tz, rate) {
    const D = DEF[id], N = norm(state, id), runs = M.probes ? M.probes.runs(state, D.probe, tz) : [];
    const base = runs.filter((r) => r.ph === 'base'), byK = {};
    runs.filter((r) => r.ph === 'burst').forEach((r) => { (byK[r.k] = byK[r.k] || []).push(r); });
    const done = Object.keys(byK).map(Number).filter((k) => byK[k].length >= 2).sort((a, b) => a - b);
    const pts = [];
    base.forEach((r) => { const y = probeValue(id, r); if (y != null) pts.push({ t: r.day, y }); });
    const nb = pts.length;
    done.forEach((k) => byK[k].forEach((r) => { const y = probeValue(id, r); if (y != null) pts.push({ t: r.day, y }); }));
    const r = S().trend(pts, nb, { better: D.better, s0: N.s != null ? N.s : D.s0, pe: N.pe || 0, smc: N.smc, sessionsPerDay: rate });
    r.runs = { base: nb, bursts: done.length };
    if (r.read === 'unclear' && r.sessionsToClear == null && M.probes) {
      const st = M.probes.status(state, now, tz);
      r.waitDays = nb < 2 ? null : st.daysToBurst;
    }
    return r;
  }
  // α read at a common spacing: the player's own regression of session α on the mean log gap between a new item's
  // encounters (later sessions hold more reviews, so new items meet at longer gaps, which a latency model reads as
  // faster forgetting); every session's α is moved to the mean gap.
  function lagAdjusted(rows) {
    const pts = rows.map((r) => r.n1).filter((x) => x && x.a != null && x.lag != null);
    if (pts.length < 6) return rows.map((r) => (r.n1 && r.n1.a != null ? r.n1.a : null));
    const lm = pts.reduce((s, x) => s + x.lag, 0) / pts.length, am = pts.reduce((s, x) => s + x.a, 0) / pts.length;
    const sxx = pts.reduce((s, x) => s + (x.lag - lm) ** 2, 0), b = sxx > 0 ? pts.reduce((s, x) => s + (x.lag - lm) * (x.a - am), 0) / sxx : 0;
    return rows.map((r) => (r.n1 && r.n1.a != null ? r.n1.a - (r.n1.lag != null ? b * (r.n1.lag - lm) : 0) : null));
  }
  // The fixed-delay first retrieval (session.js flc): each item adjusted for its delay and difficulty prior by the
  // player's own regression (session order in the model, so a real trend is not taken for difficulty), then averaged
  // per session (≥ 3 items): f = recall with guessing removed, s = log response time of right answers.
  function ols(X, y) { // least squares with an intercept; X rows of k predictors
    const k = X[0].length + 1, A = Array.from({ length: k }, () => new Array(k).fill(0)), b = new Array(k).fill(0);
    X.forEach((x, i) => { const r = [1].concat(x); for (let a = 0; a < k; a++) { b[a] += r[a] * y[i]; for (let c = 0; c < k; c++) A[a][c] += r[a] * r[c]; } });
    for (let a = 0; a < k; a++) A[a][a] += 1e-6;
    for (let c = 0; c < k; c++) { let piv = c; for (let r = c + 1; r < k; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r; [A[c], A[piv]] = [A[piv], A[c]]; [b[c], b[piv]] = [b[piv], b[c]];
      for (let r = 0; r < k; r++) { if (r === c || !A[c][c]) continue; const f = A[r][c] / A[c][c]; for (let q = c; q < k; q++) A[r][q] -= f * A[c][q]; b[r] -= f * b[c]; } }
    return b.map((v, i) => (A[i][i] ? v / A[i][i] : 0));
  }
  // Per-item adjustment: regress the item scores on their covariates (centred) with the session index as a covariate,
  // so the adjustment never absorbs the trend, and remove the covariates' part from each item's score.
  function adjuster(items, pick, cov) {
    const P = items.filter((it) => pick(it) != null);
    if (P.length < 12) return (it) => pick(it);
    const k = cov(P[0]).length, m = new Array(k).fill(0);
    P.forEach((it) => cov(it).forEach((v, j) => { m[j] += v / P.length; }));
    const b = ols(P.map((it) => cov(it).map((v, j) => v - m[j]).concat([it.si])), P.map(pick));
    return (it) => pick(it) - cov(it).reduce((a, v, j) => a + b[j + 1] * (v - m[j]), 0);
  }
  const meanOf = (xs, f, min) => (xs.length >= min ? xs.reduce((a, it) => a + f(it), 0) / xs.length : null);
  // fixed-delay first retrievals (f accuracy, s log RT) and the close re-test of new words (c), adjusted for the delay
  // (since the first meeting for c) and the items' difficulty priors
  function fixedRows(rows) {
    const items = [];
    rows.forEach((r, si) => ((r.n1 && r.n1.fi) || []).forEach((x) => items.push({ si, c: x[0], rt: x[1], lg: x[2], d: x[3] })));
    const cis = []; rows.forEach((r, si) => ((r.n1 && r.n1.ci) || []).forEach((x) => cis.push({ si, c: x[0], lg: x[1], d: x[2] })));
    const cov = (it) => [it.lg, it.d], fc = adjuster(items, (it) => it.c, cov), fr = adjuster(items, (it) => it.rt, cov), cc = adjuster(cis, (it) => it.c, cov);
    return rows.map((r, si) => {
      const mine = items.filter((it) => it.si === si), rr = mine.filter((it) => it.rt != null), cl = cis.filter((it) => it.si === si);
      return { f: meanOf(mine, fc, 3), s: meanOf(rr, fr, 3), c: meanOf(cl, cc, 3) };
    });
  }
  // continuous part from session rows: after a run-in of two sessions (the first sessions hold no reviews yet), the
  // first kB valid sessions against the latest kC–kCmax
  function seriesPart(state, id, rows, pick, def) {
    const D = def || DEF[id], N = id ? norm(state, id) : {}, P = S().params;
    const vals = rows.slice(P.skip).map(pick).filter((v) => v != null && isFinite(v));
    const nb = Math.min(P.kB, vals.length), b = vals.slice(0, nb), rest = vals.slice(nb), c = rest.slice(-Math.max(P.kC, Math.min(P.kCmax, rest.length)));
    // autocorrelation from the whole series (baseline window, then everything after it), not from the windows alone
    const infl = S().acInflation([b, rest]);
    const r = S().compare(b, c, { better: D.better, s0: N.s != null ? N.s : (D.s0 != null ? D.s0 : null), pe: N.pe || 0, smc: N.smc, series: true, infl });
    // sessions to go count the run-in sessions not yet played too (review S14)
    if (nb < P.kB) { r.read = 'unclear'; r.lo = r.hi = null; r.sessionsToClear = P.kB - nb + P.minC + Math.max(0, P.skip - rows.length); r.building = true; }
    // the count assumes every session adds a value; a returner's sessions can be all reviews (no new words: fix round 3,
    // the veteran seed's "about 3 sessions" never came), so it is scaled by how many of the latest sessions added one,
    // and with none of them it waits for sessions that do (idle)
    const recent = rows.slice(P.skip).slice(-P.waitWin), got = recent.filter((x) => { const v = pick(x); return v != null && isFinite(v); }).length;
    if (r.sessionsToClear != null && recent.length >= 3 && got < recent.length) {
      if (!got) Object.assign(r, { sessionsToClear: null, idle: true });
      else r.sessionsToClear = Math.ceil(r.sessionsToClear * recent.length / got);
    }
    return r;
  }
  const N1PICK = { n1a: (r) => r.aAdj, n1c: (r) => r.cUse, n1d: (r) => r.n1 && r.n1.nd, n1f: (r) => r.fxf, n1s: (r) => r.fxs };
  // N1 as one series: each session's weighted mean of its parts in their own session-SD units (a missing part counts
  // at its own mean), compared over the same windows; the interval comes from the combined series, so parts that move
  // together (the same new words) are not counted as independent evidence.
  function seriesComposite(state, rows, parts, picks) {
    const ids = Object.keys(picks).filter((id) => DEF[id].w > 0 && parts[id] && parts[id].s > 0);
    if (!ids.length) return S().composite(Object.keys(picks).map((id) => ({ r: parts[id], w: DEF[id].w })));
    const W = ids.reduce((a, id) => a + DEF[id].w, 0), P = S().params;
    const mean = {}; for (const id of ids) { const v = rows.map(picks[id]).filter((x) => x != null && isFinite(x)); mean[id] = v.length ? v.reduce((a, x) => a + x, 0) / v.length : 0; }
    const comb = rows.map((r) => {
      let have = 0; const z = ids.reduce((a, id) => { const v = picks[id](r); if (v == null || !isFinite(v)) return a; have++; return a + DEF[id].w * DEF[id].better * (v - mean[id]) / parts[id].s; }, 0);
      return have ? z / W : null;
    });
    const s0 = Math.sqrt(ids.reduce((a, id) => a + DEF[id].w * DEF[id].w, 0)) / W;
    const r = seriesPart(state, null, comb.map((v) => ({ v })), (x) => x.v, { better: 1, s0 });
    const out = { kind: 'composite', unit: 'sd', value: null, base: 0, lo: null, hi: null, diff: null, se: null, read: r.read, sessionsToClear: r.sessionsToClear, n: ids.length, series: true, ser: true };
    if (r.diff != null && r.s > 0) Object.assign(out, { value: r.diff, diff: r.diff, lo: r.lo, hi: r.hi, se: r.se, z: r.z, df: r.df, s: r.s });
    return out;
  }
  function ctiPart(rows) {
    const P = S().params, use = rows.slice(P.skip).filter((r) => r.cti && r.cti.nov[0] > 0);
    const sum = (a) => a.reduce((s, r) => [s[0] + r.cti.nov[0], s[1] + r.cti.nov[1], s[2] + r.cti.fam[0], s[3] + r.cti.fam[1]], [0, 0, 0, 0]);
    const b = sum(use.slice(0, P.kB)), c = sum(use.slice(P.kB).slice(-P.kCmax));
    // index per window: never-seen accuracy relative to familiar (difference of proportions); compare windows
    const per = use.length ? Math.max(1, Math.round(use.reduce((s, r) => s + r.cti.nov[0], 0) / use.length)) : 2;
    const idx = (x) => (x[0] && x[2] ? x[1] / x[0] - x[3] / x[2] : null);
    // corrected for the familiar-context level in each window (so a better week overall does not read as transfer),
    // with that difference's own sampling variance in the interval
    let shift = 0, var2 = 0;
    if (b[2] && c[2]) { const fb = (b[3] + 0.5) / (b[2] + 1), fc = (c[3] + 0.5) / (c[2] + 1); shift = fc - fb; var2 = fb * (1 - fb) / b[2] + fc * (1 - fc) / c[2]; }
    const MIN = 10, r = S().props([b[0], b[1]], [c[0], c[1]], { perSession: per, min: MIN, series: true, shift, var2 });
    r.base = idx(b); r.value = idx(c); r.unitNote = 'never-seen minus familiar';
    // while the baseline window fills, the current window has no sessions yet: the count is the run-in left, the
    // baseline sessions left and the current window's first items (fix round 2: "about 5" for a new player needs ~15)
    if (use.length < P.kB && r.read === 'unclear') Object.assign(r, { building: true, sessionsToClear: Math.max(0, P.skip - rows.length) + (P.kB - use.length) + Math.ceil(Math.max(0, MIN - c[0]) / per) });
    return r;
  }
  function sparksPart(state) {
    if (!M.sparks || !M.sparks.firstAsk) return null;
    let fa; try { fa = M.sparks.firstAsk(state); } catch (e) { return null; }
    const bs = (fa.bursts || []).filter((b) => b.n > 0);
    if (bs.length < 2) return Object.assign(S().props([0, 0], [0, 0], {}), { sessionsToClear: null, note: 'after two bursts of sparks' });
    return S().props([bs[0].n, bs[0].correct], [bs[bs.length - 1].n, bs[bs.length - 1].correct], { perSession: 2, min: 8 });
  }
  function momentsPart(state) {
    if (!M.moments) return null;
    const ms = []; for (const k in state.game || {}) if (k.indexOf('moment:') === 0 && state.game[k] && state.game[k].chk && !state.game[k].del) ms.push(state.game[k]);
    const held = ms.filter((m) => m.held).map((m) => m.chk[1]), rep = ms.filter((m) => !m.held).map((m) => m.chk[1]);
    const r = S().compare(held, rep, { better: 1, s0: 1, minB: 2, minC: 2 });
    r.kind = 'contrast'; r.note = 'replayed against held-out moments (your ratings)';
    return r;
  }
  function popPart(state, now) {
    if (!M.cues || !M.cues.popCount) return null;
    const first = (state.sessions || []).reduce((t, s) => (s && s.start < t ? s.start : t), now), weeks = Math.floor((now - first) / (7 * DAY));
    if (weeks < 4) return Object.assign(S().compare([], [], {}), { sessionsToClear: null, note: 'after four weeks' });
    const per = (a, b) => M.cues.popCount(state, first + a * 7 * DAY) - M.cues.popCount(state, first + b * 7 * DAY);
    const base = [per(0, 1), per(1, 2)], cur = [per(weeks - 2, weeks - 1), per(weeks - 1, weeks)];
    return S().compare(base, cur, { better: 1, s0: 2, minB: 2, minC: 2 });
  }
  const PROBE_IDS = ['n2d1', 'n2d7', 'm1a', 'm1t', 'm2', 'f1h', 'f1c', 'f2', 'wrg', 'wrv'];
  // One look: every reading from these session rows (slow parts — probes, sparks, moments, pops — come computed).
  function look(state, rows0, slow) {
    const rows = rows0.map((r) => Object.assign({}, r)), parts = {};
    const adj = lagAdjusted(rows); rows.forEach((r, i) => { r.aAdj = adj[i]; });
    const fx = fixedRows(rows); rows.forEach((r, i) => { r.fxf = fx[i].f; r.fxs = fx[i].s; r.fxc = fx[i].c; });
    // the delay-adjusted close re-test once most sessions carry its item rows (older saves: the raw proportion)
    const adjC = rows.filter((r) => r.fxc != null).length >= 0.8 * rows.filter((r) => r.n1 && r.n1.c != null).length;
    rows.forEach((r) => { r.cUse = adjC ? r.fxc : r.n1 && r.n1.c; });
    for (const id in N1PICK) parts[id] = seriesPart(state, id, rows, N1PICK[id]);
    const orgRows = [null, null].concat(rows.filter((r) => r.org && (r.orgN == null || r.orgN >= 20))); // no run-in needed
    parts.orgL = seriesPart(state, 'orgL', orgRows, (r) => r && r.org.lat);
    parts.orgV = seriesPart(state, 'orgV', orgRows, (r) => r && r.org.cv);
    // before 20 items come back by themselves these parts get no rows at all, so a count of sessions would understate
    // the wait (review S14: the near meter's "N more sessions" is the soonest of its parts)
    const orgNow = rows.length ? rows[rows.length - 1].orgN : 0;
    if (orgRows.length === 2 && orgNow != null && orgNow < 20) for (const id of ['orgL', 'orgV']) Object.assign(parts[id], { sessionsToClear: null, waitOrg: 20 });
    for (const id in slow) parts[id] = slow[id];
    parts.cti = ctiPart(rows);
    for (const id in parts) Object.assign(parts[id], { id, label: DEF[id].label, unit: DEF[id].unit, better: DEF[id].better, dist: DEF[id].d, group: DEF[id].g });
    const group = (g) => S().composite(Object.keys(parts).filter((id) => DEF[id].g === g).map((id) => ({ r: parts[id], w: DEF[id].w })));
    const groups = {}; for (const g in GROUP_W) if (Object.keys(parts).some((id) => DEF[id].g === g)) groups[g] = Object.assign(g === 'n1' ? seriesComposite(state, rows, parts, N1PICK) : group(g), { id: g });
    const dist = (d) => Object.assign(S().composite(Object.keys(groups).filter((g) => Object.keys(DEF).some((id) => DEF[id].g === g && DEF[id].d === d)).map((g) => ({ r: groups[g], w: GROUP_W[g] }))), { id: d });
    return { parts, groups, near: dist('near'), mid: dist('mid'), far: dist('far'), n: rows.length };
  }
  // Repeated looks over many meters (review S7): a reading says up or down only when the look before (the same data
  // without the latest session) said so too, and a part or group only when its distance reads the same way; otherwise
  // it is unclear and leans (lean, why: 'confirm' | 'distance').
  function settle(cur, prev, dRead) {
    const r = Object.assign({}, cur), P = S().params, dir = r.read === 'up' || r.read === 'down' ? r.read : null;
    if (!dir) return r;
    let why = null;
    if (P.confirm && (!prev || prev.read !== dir)) why = 'confirm';
    else if (P.gate && dRead != null && dRead !== dir) why = 'distance';
    if (why) Object.assign(r, { read: 'unclear', lean: dir, why, sessionsToClear: why === 'confirm' ? 1 : null });
    return r;
  }
  function compute(state, now, tz, content) {
    tz = tz || 0;
    const rows = M.metersLog.series(state, now, content), rate = sessionsPerDay(state, now), slow = {};
    // parts whose data change only at bursts, weeks or moments: one evaluation serves both looks
    for (const id of PROBE_IDS) slow[id] = probePart(state, id, now, tz, rate);
    const spk = sparksPart(state), mom = momentsPart(state), pop = popPart(state, now);
    if (spk) slow.spk = spk; if (mom) slow.mom = mom; if (pop) slow.pop = pop;
    const cur = look(state, rows, slow), prev = rows.length > 1 ? look(state, rows.slice(0, -1), slow) : null;
    const out = { parts: {}, groups: {} }, P = S().params;
    const dRead = (d) => (out[d].read === 'up' || out[d].read === 'down' ? out[d].read : 'none');
    // fixed order: near first; mid only when near reads the same way, far only when mid does (closed testing)
    out.near = settle(cur.near, prev && prev.near, null);
    out.mid = settle(cur.mid, prev && prev.mid, P.gate ? dRead('near') : null);
    out.far = settle(cur.far, prev && prev.far, P.gate ? dRead('mid') : null);
    for (const id in cur.parts) out.parts[id] = settle(cur.parts[id], prev && prev.parts[id], dRead(DEF[id].d));
    for (const g in cur.groups) {
      const d = DEF[Object.keys(DEF).find((id) => DEF[id].g === g)].d;
      out.groups[g] = Object.assign(settle(cur.groups[g], prev && prev.groups[g], dRead(d)), { id: g });
    }
    const orgCount = M.storeSchema && M.storeSchema.derive ? M.storeSchema.derive(state, now, { tz }).organic : null;
    const organic = Object.assign({}, out.groups.organic || S().composite([]), { count: orgCount, ready: orgCount != null && orgCount >= 20 });
    const cti = Object.assign({}, out.parts.cti);
    return { near: out.near, mid: out.mid, far: out.far, organic, cti, n1: out.groups.n1, groups: out.groups, parts: out.parts, sessions: cur.n, rate,
      status: M.probes ? M.probes.status(state, now, tz) : null, at: now };
  }
  // A wait the screens may say as a number: within about four weeks of play (fix round 3: "about 329 sessions" told a
  // returner nothing but to give up); beyond it they say what the reading needs. unit: 'sessions' (also checks) | 'days'
  function waitShown(n, unit) {
    const P = S().params;
    return n != null && isFinite(n) && n >= 0 && n <= (unit === 'days' ? P.waitMaxDays : P.waitMax);
  }
  const sessionsWord = (n) => n + (n === 1 ? ' more session' : ' more sessions');
  // One plain sentence for a reading (the screen shows it under each meter).
  function sentence(r) {
    if (!r) return '';
    if (r.read === 'up') return 'Up: better than your baseline, beyond day-to-day noise, and two sessions agree.';
    if (r.read === 'down') return 'Down: lower than your baseline, beyond day-to-day noise, and two sessions agree.';
    if (r.read === 'flat') return 'Flat: any change is smaller than the step this meter is built to catch.';
    if (r.lean && r.why === 'confirm') return 'Pointing ' + r.lean + ': it reads ' + r.lean + ' if the next session agrees.';
    if (r.lean && r.id === 'mid') return 'Pointing ' + r.lean + ': it reads ' + r.lean + ' once the near meter does.';
    if (r.lean && r.id === 'far') return 'Pointing ' + r.lean + ': it reads ' + r.lean + ' once the mid meter does.';
    if (r.lean) return 'Pointing ' + r.lean + ': it reads ' + r.lean + ' once its distance as a whole does.';
    if (r.building && r.sessionsToClear == null && r.waitOrg) return 'Building your baseline: it starts once ' + r.waitOrg + ' items come back by themselves.';
    if (r.idle) return 'Waiting for sessions that add to this measure: your latest sessions had none to measure (it reads as they come).';
    if (r.building) return waitShown(r.sessionsToClear) ? 'Building your baseline: ' + sessionsWord(r.sessionsToClear) + ' with this measure until a first reading.' : 'Building your baseline: it needs more sessions with this measure before a first reading; they come as you play.';
    if (waitShown(r.sessionsToClear)) return 'Unclear so far: about ' + sessionsWord(r.sessionsToClear) + ' until it reads clearly' + (r.burstsToClear ? ' (' + r.burstsToClear + ' more burst' + (r.burstsToClear > 1 ? 's' : '') + ' of checks)' : '') + '.';
    if (r.diff != null) return 'Unclear so far: the change since your start is still within your day-to-day ups and downs; a reading needs a bigger one.';
    if (r.waitDays != null) return 'Waiting for the next round of checks (in about ' + r.waitDays + ' days).';
    return 'Unclear so far: not enough data yet.';
  }
  M.meters = { DEF, GROUP_W, compute, look, settle, sentence, waitShown, probeValue, sessionsPerDay, fixedRows, ols, seriesComposite };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
