#!/usr/bin/env node
// Chain simulation for the near meter (V4): simulated learners play through the real core session (M.session) and the
// meter code reads their logs. Learners differ in forgetting rate (rho, between-person spread); improvers' rho falls over
// the first two weeks so that their mean N1 composite rises by `--gain` between-person SDs (calibrated on non-learners).
// Reports, per N1 part and for the N1 composite: within- and between-person SD, the share reading "up" at day 21 and
// 28 (improvers) and the false "up" rate per look (non-learners). Output: out/measure-sim.json.
// Usage: node tests/unit/measure-sim.mjs [--players 60] [--days 28] [--gain 0.4]
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? +process.argv[i + 1] : d; };
const NP = arg('players', 60), DAYS = arg('days', 28), GAIN = arg('gain', 0.4), CAL = arg('cal', 1);
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js',
  'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js',
  'src/engine/session.js', 'tests/sim/fixture.js', 'src/engine/meters-log.js', 'src/engine/meters-stats.js', 'src/engine/meters.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const M = ctx.M, U = M.util, DAY = U.DAY;
const content = M.fixture.content({ words: 600, seed: 3 });

// learner with a mutable forgetting rate (same model family as tests/sim/learner.js)
function learner(seed) {
  const rng = M.rng.make('L/' + seed), mem = {};
  const L = { rho: 1 };
  const diff = (key) => 0.75 + 0.6 * (U.hash(key + '/' + seed) % 1000) / 1000;
  const pLong = (m, now, dist) => (m ? Math.pow(0.9, ((now - m.last) / DAY) * L.rho / m.S) * (1 - 0.06 * (dist || 0)) : 0);
  const pShort = (m, now) => (m && m.enc ? Math.exp(-((now - m.last) / 1000) / (35 * L.rho * (1 + 0.5 * m.n) / L.rho / L.rho)) : 0);
  L.respond = function (tr, now) {
    const m = mem[tr.key], study = tr.fmt === 'study';
    let ms, correct = true;
    if (!study) {
      const p = 1 - (1 - pLong(m, now, tr.dist)) * (1 - pShort(m, now) * 0.9), k = M.ladder.nOptions(tr.fmt);
      const pc = tr.fmt === 'type' ? Math.pow(p, 1.2) : tr.fmt === 'tiles' ? Math.pow(p, 1.05) + (1 - p) * 0.05 : p + (1 - p) / (k || 1);
      correct = rng.next() < pc;
      const base = 0.9 + 2.6 * (1 - p) + (tr.fmt === 'type' ? 1.5 : 0);
      ms = Math.round(1000 * (correct ? base : 3.2) * Math.exp(0.25 * (rng.next() + rng.next() + rng.next() - 1.5) * 2));
    } else ms = 2500;
    const at = now + ms, dayNow = U.dayIndex(at, 0);
    if (!m) mem[tr.key] = { S: 0.5 / diff(tr.key), last: at, n: 1, day: dayNow, enc: true };
    else if (m.day === dayNow) { m.n++; m.S = Math.max(m.S, (0.5 / diff(tr.key)) * (1 + 0.35 * Math.min(m.n, 6))); m.last = at; }
    else { const pr = pLong(m, now, 0); if (correct) m.S = m.S * (2.2 + 4.0 * (1 - pr)); else m.S = Math.max(0.25, m.S * 0.3); m.last = at; m.day = dayNow; m.n = 1; }
    return { result: { id: tr.id, key: tr.key, correct, near: false, diag: null, rtMs: ms, hint: false, ctxId: tr.ctx && tr.ctx.id, at }, ms: ms + 1500 };
  };
  return L;
}
const day0 = Date.UTC(2026, 0, 5);
// one player: rho0, improver flag (g = proportional fall of rho, reached by day 14); readings per day from day 7
function play(i, rho0, g) {
  const L = learner('p' + i), state = { items: {}, profile: { id: 'p' + i, stage: 0, placement: {}, settings: { retention: 0.85, minutes: 15 } }, log: [], sessions: [], probes: {}, game: {} };
  const reads = {};
  for (let d = 0; d < DAYS; d++) {
    if (d % 7 === 6) continue; // near-daily: one day off a week
    L.rho = rho0 * (1 - g * Math.min(1, d / 14));
    let now = day0 + d * DAY + 18 * 3600000;
    const s = M.session.create(state, content, now, M.rng.make('s/' + i + '/' + d), { minutes: 15 });
    const t0 = now;
    for (let tr; (tr = s.next(now, now - t0)); ) { const r = L.respond(tr, now); s.record(r.result); now = r.result.at + 1500; }
    state.sessions.push({ id: 'S' + d, start: t0, end: now, activeMs: now - t0, n: 1, correct: 1, newN: 1 });
    if (d >= 7) { const m = M.meters.compute(state, now + 3600000, 0); reads[d] = { n1: m.groups.n1 && m.groups.n1.read, a: m.parts.n1a.read, c: m.parts.n1c.read, nd: m.parts.n1d.read, z: m.groups.n1 && m.groups.n1.diff }; }
  }
  const rows = M.metersLog.series(state, day0 + DAYS * DAY);
  // session make-up next to N1: how many answers, how many were reviews, the formats used
  const gs = M.metersLog.groups(state.log), mk = gs.map((g) => ({ n: g.es.length, rev: g.es.filter((e) => e.phase === 'review' || e.phase === 'warm').length, fresh: new Set(g.es.filter((e) => e.fmt === 'study').map((e) => e.key)).size,
    fmt: g.es.reduce((o, e) => { o[e.fmt] = (o[e.fmt] || 0) + 1; return o; }, {}) }));
  return { reads, rows: rows.map((r) => r.n1), mk };
}
const pop = (i) => Math.exp(0.25 * ((U.hash('rho' + i) % 10000) / 10000 * 2 - 1) * 1.7); // rho spread ≈ ±35 %
const sd = (a) => U.sd(a), mean = (a) => U.mean(a);
// calibration: between-person SD of each part's person mean, and the effect of g on the composite
function partStats(players) {
  const out = {};
  for (const k of ['a', 'c', 'nd']) {
    const pm = [], within = [];
    for (const p of players) { const v = p.rows.map((r) => r && r[k]).filter((x) => x != null); if (v.length >= 6) { pm.push(mean(v)); within.push(sd(v)); } }
    out[k] = { between: sd(pm), within: mean(within), ratio: mean(within) / sd(pm), n: pm.length };
  }
  return out;
}
const t0 = Date.now();
const non = []; for (let i = 0; i < NP; i++) non.push(play(i, pop(i), 0));
const ps = partStats(non);
// find g: improvers' mean change of the standardized N1 composite ≈ GAIN between-person SDs (one calibration pass)
let g = 0.25;
const imp = []; for (let i = 0; i < NP; i++) imp.push(play(1000 + i, pop(1000 + i), g));
const rate = (arr, d, key) => { const v = arr.map((p) => p.reads[d] && p.reads[d][key]).filter(Boolean); return { up: v.filter((x) => x === 'up').length / v.length, flat: v.filter((x) => x === 'flat').length / v.length, down: v.filter((x) => x === 'down').length / v.length, n: v.length }; };
// effect actually produced, in between-person SD units of each part (late sessions vs early sessions)
function effect(players, k) {
  const ch = players.map((p) => { const v = p.rows.map((r) => r && r[k]); const e = v.slice(0, 7).filter((x) => x != null), l = v.slice(-7).filter((x) => x != null); return e.length && l.length ? mean(l) - mean(e) : null; }).filter((x) => x != null);
  return mean(ch);
}
const eff = {}; for (const k of ['a', 'c', 'nd']) eff[k] = (effect(imp, k) - effect(non, k)) / ps[k].between;
const looks = (arr, key) => { const all = []; arr.forEach((p) => Object.keys(p.reads).forEach((d) => all.push(p.reads[d][key]))); return all.filter((x) => x === 'up').length / all.length; };
// drift: mean of each part by session index (non-learners)
const drift = {}; for (const k of ['a', 'c', 'nd', 'nn', 'fresh']) { drift[k] = []; for (let s = 0; s < 24; s++) { const v = non.map((p) => p.rows[s] && p.rows[s][k]).filter((x) => x != null); drift[k].push(v.length ? Math.round(mean(v) * 1000) / 1000 : null); } }
drift.rev = []; drift.n = []; for (let s = 0; s < 24; s++) { const v = non.map((p) => p.mk[s]).filter(Boolean); drift.rev.push(v.length ? Math.round(mean(v.map((x) => x.rev))) : null); drift.n.push(v.length ? Math.round(mean(v.map((x) => x.n))) : null); }
drift.fmt = [0, 5, 10, 20].map((s) => { const o = {}; non.forEach((p) => { const f = p.mk[s] && p.mk[s].fmt; if (f) for (const k in f) o[k] = (o[k] || 0) + f[k]; }); return o; });
const report = { drift, players: NP, days: DAYS, g, partStats: ps, effectSD: eff,
  improvers: { d21: rate(imp, 21, 'n1'), d26: rate(imp, 26, 'n1'), parts21: { a: rate(imp, 21, 'a'), c: rate(imp, 21, 'c'), nd: rate(imp, 21, 'nd') } },
  nonLearners: { d21: rate(non, 21, 'n1'), d26: rate(non, 26, 'n1'), perLookUp: { n1: looks(non, 'n1'), a: looks(non, 'a'), c: looks(non, 'c'), nd: looks(non, 'nd') } },
  secs: Math.round((Date.now() - t0) / 1000) };
fs.mkdirSync(path.join(root, 'out'), { recursive: true });
fs.writeFileSync(path.join(root, 'out/measure-sim.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
