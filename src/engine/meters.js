// Meters (CONTRACTS-2 §5; PLAN §8): M.meters.compute(state, now, tz) → { near, mid, far, organic, cti, n1, parts, status }.
// Near: N1 learning efficiency (α of new items, their re-test at the session's close, their recall the next day), the
// organic meter (latency and its steadiness on organic items, once 20 exist) and N2. Mid: M1, M2, context transfer
// (never-seen scenes against familiar ones, from log entries with nov) and Sparks first-ask accuracy (low weight). Far:
// F1, F2, Moments replayed against held-out (low weight) and the pop log (lowest weight). Each part reads against the
// player's own baseline (meters-stats.js); a distance averages its parts in SD units. Pooled norms adopted from the
// pooling screen (state.probes.norms) replace the prior SDs, practice effects and smallest meaningful changes. Pure.
(function (M) { 'use strict';
  const DAY = 86400000;
  const S = () => M.metersStats;
  // part definitions: id, distance, group, label, unit, better (1 higher | -1 lower), prior SD, weight inside its distance
  const DEF = {
    n1a: { d: 'near', g: 'n1', label: 'Forgetting rate of new words (α)', unit: 'alpha', better: -1, s0: 0.03, w: 1 / 3 },
    n1c: { d: 'near', g: 'n1', label: 'Re-test of new words at the session’s end', unit: 'pct', better: 1, s0: 0.1, w: 1 / 3 },
    n1d: { d: 'near', g: 'n1', label: 'New words recalled the next day', unit: 'pct', better: 1, s0: 0.15, w: 1 / 3 },
    orgL: { d: 'near', g: 'organic', label: 'Speed of organic recalls', unit: 'ms', better: -1, s0: 250, w: 0.5 },
    orgV: { d: 'near', g: 'organic', label: 'Steadiness of organic recalls (CV)', unit: 'cv', better: -1, s0: 0.08, w: 0.5 },
    n2d1: { d: 'near', g: 'n2', label: 'Unreviewed words after a day', unit: 'pct', better: 1, s0: 0.12, w: 0.5, probe: 'n2', part: 't1' },
    n2d7: { d: 'near', g: 'n2', label: 'Unreviewed words after a week', unit: 'pct', better: 1, s0: 0.12, w: 0.5, probe: 'n2', part: 't7' },
    m1a: { d: 'mid', g: 'm1', label: 'Forgetting rate on a new script (α)', unit: 'alpha', better: -1, s0: 0.04, w: 0.5, probe: 'm1', part: 'main' },
    m1t: { d: 'mid', g: 'm1', label: 'New-script signs after a day', unit: 'pct', better: 1, s0: 0.2, w: 0.5, probe: 'm1', part: 't1' },
    m2: { d: 'mid', g: 'm2', label: 'Telling lookalikes apart (lure score)', unit: 'pts', better: 1, s0: 0.12, w: 1, probe: 'm2', part: 'main' },
    cti: { d: 'mid', g: 'cti', label: 'Recall in never-seen scenes against familiar ones', unit: 'pct', better: 1, w: 1 },
    spk: { d: 'mid', g: 'spk', label: 'Details nobody asked you to keep (first-ask sparks)', unit: 'pct', better: 1, w: 0.5 },
    f1h: { d: 'far', g: 'f1', label: 'Remembering to act on a sign (hits minus false taps)', unit: 'pts', better: 1, s0: 0.2, w: 0.5, probe: 'f1', part: 'main' },
    f1c: { d: 'far', g: 'f1', label: 'Cost of watching for it (slower pairs)', unit: 'rel', better: -1, s0: 0.1, w: 0.5, probe: 'f1', part: 'main' },
    f2: { d: 'far', g: 'f2', label: 'Where things were on a map (blocks off)', unit: 'cells', better: -1, s0: 0.25, w: 1, probe: 'f2', part: 'main' },
    mom: { d: 'far', g: 'mom', label: 'Your replayed moments against held-out ones', unit: 'rate', better: 1, w: 0.5 },
    pop: { d: 'far', g: 'pop', label: 'Japanese words that popped up in daily life (per week)', unit: 'rate', better: 1, w: 0.25 }
  };
  const GROUP_W = { n1: 1, organic: 1, n2: 1, m1: 1, m2: 1, cti: 1, spk: 0.5, f1: 1, f2: 1, mom: 0.5, pop: 0.25 };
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
  // continuous part from session rows: after a run-in of two sessions (the first sessions hold no reviews yet), the
  // first kB valid sessions against the latest kC–kCmax
  function seriesPart(state, id, rows, pick) {
    const D = DEF[id], N = norm(state, id), P = S().params;
    const vals = rows.slice(P.skip).map(pick).filter((v) => v != null && isFinite(v));
    const nb = Math.min(P.kB, vals.length), b = vals.slice(0, nb), rest = vals.slice(nb), c = rest.slice(-Math.max(P.kC, Math.min(P.kCmax, rest.length)));
    const r = S().compare(b, c, { better: D.better, s0: N.s != null ? N.s : (D.s0 != null ? D.s0 : null), pe: N.pe || 0, smc: N.smc });
    if (nb < P.kB) { r.read = 'unclear'; r.lo = r.hi = null; r.sessionsToClear = P.kB - nb + P.minC; r.building = true; }
    return r;
  }
  function ctiPart(rows) {
    const P = S().params, use = rows.slice(P.skip).filter((r) => r.cti && r.cti.nov[0] > 0);
    const sum = (a) => a.reduce((s, r) => [s[0] + r.cti.nov[0], s[1] + r.cti.nov[1], s[2] + r.cti.fam[0], s[3] + r.cti.fam[1]], [0, 0, 0, 0]);
    const b = sum(use.slice(0, P.kB)), c = sum(use.slice(P.kB).slice(-P.kCmax));
    // index per window: never-seen accuracy relative to familiar (difference of proportions); compare windows
    const per = use.length ? Math.max(1, Math.round(use.reduce((s, r) => s + r.cti.nov[0], 0) / use.length)) : 2;
    const idx = (x) => (x[0] && x[2] ? x[1] / x[0] - x[3] / x[2] : null);
    const r = S().props([b[0], b[1]], [c[0], c[1]], { perSession: per, min: 10 });
    // correct for the familiar-context level in each window so a better week overall does not read as transfer
    if (r.diff != null && b[2] && c[2]) { const fam = c[3] / c[2] - b[3] / b[2]; r.diff -= fam; r.lo -= fam; r.hi -= fam; r.read = r.lo > 0 ? 'up' : r.hi < 0 ? 'down' : r.read === 'flat' ? 'flat' : 'unclear'; }
    r.base = idx(b); r.value = idx(c); r.unitNote = 'never-seen minus familiar';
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
  function compute(state, now, tz) {
    tz = tz || 0;
    const rows = M.metersLog.series(state, now), rate = sessionsPerDay(state, now), parts = {};
    const adj = lagAdjusted(rows); rows.forEach((r, i) => { r.aAdj = adj[i]; });
    parts.n1a = seriesPart(state, 'n1a', rows, (r) => r.aAdj);
    parts.n1c = seriesPart(state, 'n1c', rows, (r) => r.n1 && r.n1.c);
    parts.n1d = seriesPart(state, 'n1d', rows, (r) => r.n1 && r.n1.nd);
    const orgRows = [null, null].concat(rows.filter((r) => r.org && (r.orgN == null || r.orgN >= 20))); // no run-in needed
    parts.orgL = seriesPart(state, 'orgL', orgRows, (r) => r && r.org.lat);
    parts.orgV = seriesPart(state, 'orgV', orgRows, (r) => r && r.org.cv);
    for (const id of ['n2d1', 'n2d7', 'm1a', 'm1t', 'm2', 'f1h', 'f1c', 'f2']) parts[id] = probePart(state, id, now, tz, rate);
    parts.cti = ctiPart(rows);
    const spk = sparksPart(state), mom = momentsPart(state), pop = popPart(state, now);
    if (spk) parts.spk = spk; if (mom) parts.mom = mom; if (pop) parts.pop = pop;
    for (const id in parts) Object.assign(parts[id], { id, label: DEF[id].label, unit: DEF[id].unit, better: DEF[id].better, dist: DEF[id].d, group: DEF[id].g });
    const group = (g) => S().composite(Object.keys(parts).filter((id) => DEF[id].g === g).map((id) => ({ r: parts[id], w: DEF[id].w })));
    const groups = {}; for (const g in GROUP_W) if (Object.keys(parts).some((id) => DEF[id].g === g)) groups[g] = Object.assign(group(g), { id: g });
    const dist = (d) => Object.assign(S().composite(Object.keys(groups).filter((g) => Object.keys(DEF).some((id) => DEF[id].g === g && DEF[id].d === d)).map((g) => ({ r: groups[g], w: GROUP_W[g] }))), { id: d });
    const orgCount = M.storeSchema && M.storeSchema.derive ? M.storeSchema.derive(state, now, { tz }).organic : null;
    const organic = Object.assign({}, groups.organic || S().composite([]), { count: orgCount, ready: orgCount != null && orgCount >= 20 });
    const cti = Object.assign({}, parts.cti);
    return { near: dist('near'), mid: dist('mid'), far: dist('far'), organic, cti, n1: groups.n1, groups, parts, sessions: rows.length, rate,
      status: M.probes ? M.probes.status(state, now, tz) : null, at: now };
  }
  // One plain sentence for a reading (the screen shows it under each meter).
  function sentence(r) {
    if (!r) return '';
    if (r.read === 'up') return 'Up: better than your baseline, beyond day-to-day noise.';
    if (r.read === 'down') return 'Down: lower than your baseline, beyond day-to-day noise.';
    if (r.read === 'flat') return 'Flat: any change is smaller than the step this meter is built to catch.';
    if (r.building) return 'Building your baseline: ' + r.sessionsToClear + ' more sessions with this measure until a first reading.';
    if (r.sessionsToClear != null) return 'Unclear so far: about ' + r.sessionsToClear + ' more sessions until it reads clearly' + (r.burstsToClear ? ' (' + r.burstsToClear + ' more burst' + (r.burstsToClear > 1 ? 's' : '') + ' of checks)' : '') + '.';
    if (r.waitDays != null) return 'Waiting for the next round of checks (in about ' + r.waitDays + ' days).';
    return 'Unclear so far: not enough data yet.';
  }
  M.meters = { DEF, GROUP_W, compute, sentence, probeValue, sessionsPerDay };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
