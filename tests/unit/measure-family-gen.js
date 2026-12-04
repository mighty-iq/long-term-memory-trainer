// Simulated players for the family-wise meter check (review S7), shared by tests/unit/measure-family.mjs and
// measure-meters.test.js: 8 weeks of near-daily play (6 sessions a week) with every meter fed — session rows for N1,
// organic and context transfer (AR(1) session noise), the five probes on their schedule (baseline, bursts at weeks 3
// and 6), sparks bursts, moments and pops — read by the real M.meters.compute() after every session. Improvers gain
// `gain` session SDs on every near part from day 10. Returns per look the readings the Meters screen shows as "up".
(function (M) { 'use strict';
  const DAY = 86400000, day0 = Date.UTC(2026, 0, 5);
  function stub() {
    M.probes = { runs: (st, p) => (st._runs[p] || []).filter((r) => r.day <= st._day), status: () => ({ daysToBurst: 5 }) };
    M.sparks = { firstAsk: (st) => ({ bursts: st._spk.filter((b) => b.day <= st._day) }) };
    M.moments = {};
    M.cues = { popCount: (st, t) => st._pops.filter((x) => x < t).length };
  }
  function player(i, gain, RHO) {
  const r = M.rng.make('fam/' + i), g = () => { let u = 0; for (let k = 0; k < 12; k++) u += r.next(); return u - 6; };
  const binom = (n, p) => { let k = 0; for (let j = 0; j < n; j++) if (r.next() < p) k++; return k; };
  const st = { items: {}, log: [], sessions: [], probes: {}, game: {}, profile: {}, _runs: {}, _spk: [], _pops: [], _day: 0 };
  const ar = {}; const e = (k) => { ar[k] = RHO * (ar[k] || 0) + Math.sqrt(1 - RHO * RHO) * g(); return ar[k]; };
  // probe runs: two baseline runs, bursts at days 21-23 and 42-44; near probe (n2) gains with the near parts
  const runDays = [[1, 'base', 0], [2, 'base', 0], [21, 'burst', 1], [23, 'burst', 1], [42, 'burst', 2], [44, 'burst', 2]];
  for (const [d, ph, k] of runDays) {
    const up = gain && d >= 10 ? gain : 0;
    st._runs.n2 = (st._runs.n2 || []).concat([{ ph, k, day: d, parts: { t1: { done: 1, recall: { acc: 0.5 + 0.1 * g() + 0.1 * up }, recog: { corr: 0.6 + 0.1 * g() + 0.1 * up } }, t7: { done: 1, recall: { acc: 0.3 + 0.1 * g() + 0.1 * up }, recog: { corr: 0.5 + 0.1 * g() + 0.1 * up } } } }]);
    st._runs.m1 = (st._runs.m1 || []).concat([{ ph, k, day: d, parts: { main: { done: 1, sc: { alpha: 0.3 + 0.04 * g() } }, t1: { done: 1, sc: { corr: 0.5 + 0.15 * g() } } } }]);
    st._runs.m2 = (st._runs.m2 || []).concat([{ ph, k, day: d, parts: { main: { done: 1, sc: { ldi: 0.4 + 0.12 * g() } } } }]);
    st._runs.f1 = (st._runs.f1 || []).concat([{ ph, k, day: d, parts: { main: { done: 1, sc: { hit: 0.7 + 0.15 * g(), fa: 1, costRel: 0.1 + 0.1 * g() } } } }]);
    st._runs.f2 = (st._runs.f2 || []).concat([{ ph, k, day: d, parts: { main: { done: 1, sc: { err: 1.5 + 0.3 * g() } } } }]);
  }
  for (const d of [7, 28, 49]) st._spk.push({ day: d, n: 8, correct: binom(8, 0.6) });
  for (let w = 0; w < 8; w++) for (let k = 0; k < 2; k++) st._pops.push(day0 + (w * 7 + r.next() * 7) * DAY);
  const reads = [];
  for (let d = 0, s = 0; d < 56; d++) {
    if (d % 7 === 6) continue;
    st._day = d; s++;
    const at = day0 + d * DAY + 18 * 3600000, up = gain && d >= 10 ? gain : 0;
    const ef = e('f') + up, es = e('s') - up, ec = e('c') + up, ea = e('a') - up, ed = e('d') + up, el = e('l') - up, ev = e('v') - up;
    const fi = [], ci = [];
    for (let k = 0; k < 8; k++) fi.push([0.4 + 0.15 * ef + 0.1 * g(), Math.log(3000) + 0.12 * es + 0.1 * g(), Math.log(30), 0]);
    for (let k = 0; k < 6; k++) ci.push([0.75 + 0.08 * ec + 0.05 * g(), Math.log(300) + 0.3 * g(), 0]);
    const row = { sid: 'S' + d, at, fin: 1, n1: { a: 0.3 + 0.03 * ea, ai: 6, lag: 3.5 + 0.3 * g(), c: 0.75, cn: 6, nd: 0.9 + 0.1 * ed, nn: 6, fresh: 10, fi, ci },
      cti: { nov: [6, binom(6, Math.min(0.95, 0.6 + 0.05 * up))], fam: [20, binom(20, 0.8)] } };
    if (s > 5) Object.assign(row, { org: { lat: Math.round(1500 * Math.exp(0.08 * el)), cv: 0.3 + 0.04 * ev, n: 30 }, orgN: 25 });
    st.probes['ses:' + row.sid] = row;
    st.sessions.push({ id: row.sid, start: at, end: at + 15 * 60000, activeMs: 15 * 60000, n: 60 });
    if (d % 7 === 3) st.game['moment:' + d] = { chk: [at, 1 + Math.floor(r.next() * 5)], held: (d / 7 | 0) % 2 === 0 };
    const m = M.meters.compute(st, at + 20 * 60000, 0, null);
    const shown = [['near', m.near], ['mid', m.mid], ['far', m.far], ['organic', m.organic], ['cti', m.cti]].concat(Object.keys(m.parts).map((k) => [k, m.parts[k]]));
    reads.push({ d, s, up: shown.filter(([, x]) => x && x.read === 'up').map(([k]) => k), near: m.near.read, n1: m.parts.n1f && m.parts.n1f.read });
  }
  return reads;
  }
  M.familySim = { stub, player };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
