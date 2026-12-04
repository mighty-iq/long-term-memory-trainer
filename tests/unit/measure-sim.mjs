#!/usr/bin/env node
// Chain simulation for the near meter (V4): simulated learners play through the real core session (M.session) and the
// meter code reads their logs. Each person has one trait z ~ N(0, 1): improvers' z rises by --gain (default 0.4, i.e. a
// 0.4 between-person SD gain in the trait) over the first two weeks. Two learner models:
//  exp    — the scheduler sims' family (tests/sim/learner.js): exponential forgetting at rate rho = e^(-0.245 z); within a
//           day memory hardly fades, so only next-day retention differs between people;
//  hybrid — within a day ACT-R memory with a personal rate of forgetting α = 0.30 − 0.046 z (Sense et al. 2018: mean
//           0.296, SD 0.046) and latencies from activation, deliberately not the estimator's model (decay intercept
//           c = 0.18 vs the estimator's 0.25), plus item difficulty; across days the exponential model with rho as above.
// Reports per meter part and for N1: within- and between-person SD, the share of improvers reading "up" at day 21,
// and the false "up" rate per look for non-learners. Output: out/measure-sim.json.
// Usage: node tests/unit/measure-sim.mjs [--players 30] [--days 26] [--gain 0.4] [--learner hybrid|exp]
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? +process.argv[i + 1] : d; };
const NP = arg('players', 30), DAYS = arg('days', 26), GAIN = arg('gain', 0.4);
const LEARNER = (() => { const i = process.argv.indexOf('--learner'); return i > 0 ? process.argv[i + 1] : 'hybrid'; })();
const STEP = process.argv.indexOf('--step') > 0;   // improvers gain all at once after the baseline window (day 10) instead of over days 0–14
const FLC = arg('flc', 0);                           // fixed delay of the first retrieval in seconds (0 = the session's default)
const OUT = (() => { const i = process.argv.indexOf('--out'); return i > 0 ? process.argv[i + 1] : 'out/measure-sim.json'; })();
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js',
  'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js',
  'src/engine/session.js', 'tests/sim/fixture.js', 'src/engine/meters-log.js', 'src/engine/meters-stats.js', 'src/engine/meters.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const M = ctx.M, U = M.util, DAY = U.DAY;
if (FLC) M.session.params.flcMs = FLC * 1000;
const content = M.fixture.content({ words: 600, seed: 3 });

// exp learner: a mutable forgetting rate (same model family as tests/sim/learner.js)
function learner(seed) {
  const rng = M.rng.make('L/' + seed), mem = {};
  const L = { rho: 1, setZ(z) { L.rho = Math.exp(-0.245 * z); } };
  const diff = (key) => 0.75 + 0.6 * (U.hash(key + '/' + seed) % 1000) / 1000;
  const pLong = (m, now, dist) => (m ? Math.pow(0.9, ((now - m.last) / DAY) * L.rho / m.S) * (1 - 0.06 * (dist || 0)) : 0);
  const pShort = (m, now) => (m && m.enc ? Math.exp(-((now - m.last) / 1000) / (35 * (1 + 0.5 * m.n) / L.rho)) : 0);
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
// hybrid learner: ACT-R within a day (personal alpha, item difficulty, latency from activation), exponential across days
function hybrid(seed) {
  const rng = M.rng.make('H/' + seed), mem = {};
  const L = { alpha: 0.3, rho: 1, setZ(z) { L.alpha = 0.30 - 0.046 * z; L.rho = Math.exp(-0.245 * z); } };
  const C_TRUE = 0.18, TAU = -0.8, S = 0.25, F = 1.0, T0 = { type: 2.2, tiles: 1.6 }, T0D = 1.1;
  const delta = (key) => 0.035 * (((U.hash(key + '/d/' + seed) % 2000) / 1000) - 1);   // item difficulty on alpha
  const diff = (key) => 0.75 + 0.6 * (U.hash(key + '/' + seed) % 1000) / 1000;
  const act = (enc, t) => { let x = 0; for (const e of enc) { const dt = t - e[0]; if (dt > 0) x += Math.pow(Math.max(dt, 0.05), -e[1]); } return x > 0 ? Math.log(x) : -Infinity; };
  const pLong = (m, now) => Math.pow(0.9, ((now - m.last) / DAY) * L.rho / m.S);
  L.respond = function (tr, now) {
    const key = tr.key, study = tr.fmt === 'study', tSec = now / 1000, dayNow = U.dayIndex(now, 0);
    let m = mem[key];
    if (m && m.day !== dayNow) { // a new day: the first retrieval leans on long-term memory; the day's trace starts here
      m.pl = pLong(m, now); m.enc = []; m.day = dayNow; m.n = 0; m.newDay = true;
    }
    let ms, correct = true, p = 1;
    if (!study) {
      const a = m ? act(m.enc, tSec) : -Infinity, pShort = a === -Infinity ? 0 : 1 / (1 + Math.exp((TAU - a) / S));
      const pl = m && m.pl != null ? m.pl : 0;
      p = 1 - (1 - pShort) * (1 - pl);
      const k = M.ladder.nOptions(tr.fmt);
      const pc = tr.fmt === 'type' ? Math.pow(p, 1.2) : tr.fmt === 'tiles' ? Math.pow(p, 1.05) + (1 - p) * 0.05 : p + (1 - p) / (k || 1);
      correct = rng.next() < pc;
      const mEff = p >= 0.999 ? 3 : TAU + S * Math.log(p / (1 - p)); // the activation that gives this recall probability
      const base = F * Math.exp(-mEff) + (T0[tr.fmt] || T0D);
      ms = Math.round(1000 * (correct ? Math.min(base, 8) : 3.6) * Math.exp(0.25 * (rng.next() + rng.next() + rng.next() - 1.5) * 2));
    } else ms = 2500;
    const at = now + ms, t = at / 1000;
    if (!m) m = mem[key] = { enc: [], S: 0.5 / diff(key), last: at, day: dayNow, n: 0, pl: null };
    // encode: decay from the activation at this moment (true model, c = 0.18 — not the estimator's 0.25)
    const a0 = act(m.enc, t), d = C_TRUE * (a0 === -Infinity ? 0 : Math.exp(a0)) + L.alpha + delta(key);
    m.enc.push([t, Math.max(0.05, d)]);
    if (m.newDay) { m.newDay = false; m.S = correct ? m.S * (2.2 + 4.0 * (1 - (m.pl || 0))) : Math.max(0.25, m.S * 0.3); }
    else if (correct || study) { m.n++; m.S = Math.max(m.S, (0.5 / diff(key)) * (1 + 0.35 * Math.min(m.n, 6))); }
    m.last = at;
    return { result: { id: tr.id, key, correct, near: false, diag: null, rtMs: ms, hint: false, ctxId: tr.ctx && tr.ctx.id, at }, ms: ms + 1500 };
  };
  return L;
}
const day0 = Date.UTC(2026, 0, 5);
// one player: trait z0; improvers gain g (in between-person SD of the trait) linearly over the first 14 days
function play(i, z0, g) {
  const L = LEARNER === 'exp' ? learner('p' + i) : hybrid('p' + i), state = { items: {}, profile: { id: 'p' + i, stage: 0, placement: {}, settings: { retention: 0.85, minutes: 15 } }, log: [], sessions: [], probes: {}, game: {} };
  const reads = {};
  for (let d = 0; d < DAYS; d++) {
    if (d % 7 === 6) continue; // near-daily: one day off a week
    L.setZ(z0 + g * (STEP ? (d >= 10 ? 1 : 0) : Math.min(1, d / 14)));
    let now = day0 + d * DAY + 18 * 3600000;
    const s = M.session.create(state, content, now, M.rng.make('s/' + i + '/' + d), { minutes: 15 });
    const t0 = now;
    for (let tr; (tr = s.next(now, now - t0)); ) { const r = L.respond(tr, now); s.record(r.result); now = r.result.at + 1500; }
    state.sessions.push({ id: 'S' + d, start: t0, end: now, activeMs: now - t0, n: 1, correct: 1, newN: 1 });
    if (d >= 7) {
      const m = M.meters.compute(state, now + 3600000, 0, content), rd = { n1: m.groups.n1 && m.groups.n1.read, z: m.groups.n1 && m.groups.n1.diff };
      for (const k in m.parts) if (m.dist !== undefined || m.parts[k].dist === 'near') rd[k] = m.parts[k].read;
      reads[d] = rd;
    }
  }
  const rows = M.metersLog.series(state, day0 + DAYS * DAY, content);
  const fx = M.meters.fixedRows(rows); rows.forEach((r, i) => { if (r.n1) { r.n1.f = fx[i].f; r.n1.s = fx[i].s; r.n1.cx = fx[i].c; } });
  const gs = M.metersLog.groups(state.log), mk = gs.map((gg) => ({ n: gg.es.length, rev: gg.es.filter((e) => e.phase === 'review' || e.phase === 'warm').length, fmt: gg.es.reduce((o, e) => { o[e.fmt] = (o[e.fmt] || 0) + 1; return o; }, {}) }));
  return { reads, rows: rows.map((r) => r.n1), mk };
}
// trait z ~ N(0, 1) from two hashed uniforms (Box–Muller)
const pop = (i) => { const u1 = ((U.hash('z1/' + i) % 100000) + 0.5) / 100000, u2 = (U.hash('z2/' + i) % 100000) / 100000; return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); };
const sd = (a) => U.sd(a), mean = (a) => U.mean(a);
// calibration: between-person SD of each part's person mean, and the effect of g on the composite
function partStats(players) {
  const out = {};
  for (const k of ['a', 'c', 'cx', 'nd', 'f', 's']) {
    const pm = [], within = [];
    for (const p of players) { const v = p.rows.map((r) => r && r[k]).filter((x) => x != null); if (v.length >= 6) { pm.push(mean(v)); within.push(sd(v)); } }
    out[k] = { between: sd(pm), within: mean(within), ratio: mean(within) / sd(pm), n: pm.length };
  }
  return out;
}
const t0 = Date.now();
const non = []; for (let i = 0; i < NP; i++) non.push(play(i, pop(i), 0));
const ps = partStats(non);
const g = GAIN;
const imp = []; for (let i = 0; i < NP; i++) imp.push(play(1000 + i, pop(1000 + i), g));
const rate = (arr, d, key) => { const v = arr.map((p) => p.reads[d] && p.reads[d][key]).filter(Boolean); return { up: v.filter((x) => x === 'up').length / v.length, flat: v.filter((x) => x === 'flat').length / v.length, down: v.filter((x) => x === 'down').length / v.length, n: v.length }; };
// effect actually produced, in between-person SD units of each part (late sessions vs early sessions)
function effect(players, k) {
  const ch = players.map((p) => { const v = p.rows.map((r) => r && r[k]); const e = v.slice(0, 7).filter((x) => x != null), l = v.slice(-7).filter((x) => x != null); return e.length && l.length ? mean(l) - mean(e) : null; }).filter((x) => x != null);
  return mean(ch);
}
const eff = {}; for (const k of ['a', 'c', 'cx', 'nd', 'f', 's']) eff[k] = (effect(imp, k) - effect(non, k)) / ps[k].between;
const looks = (arr, key) => { const all = []; arr.forEach((p) => Object.keys(p.reads).forEach((d) => all.push(p.reads[d][key]))); return all.filter((x) => x === 'up').length / all.length; };
// drift: mean of each part by session index (non-learners)
const drift = {}; for (const k of ['a', 'c', 'nd', 'nn', 'fresh']) { drift[k] = []; for (let s = 0; s < 24; s++) { const v = non.map((p) => p.rows[s] && p.rows[s][k]).filter((x) => x != null); drift[k].push(v.length ? Math.round(mean(v) * 1000) / 1000 : null); } }
drift.rev = []; drift.n = []; for (let s = 0; s < 24; s++) { const v = non.map((p) => p.mk[s]).filter(Boolean); drift.rev.push(v.length ? Math.round(mean(v.map((x) => x.rev))) : null); drift.n.push(v.length ? Math.round(mean(v.map((x) => x.n))) : null); }
drift.fmt = [0, 5, 10, 20].map((s) => { const o = {}; non.forEach((p) => { const f = p.mk[s] && p.mk[s].fmt; if (f) for (const k in f) o[k] = (o[k] || 0) + f[k]; }); return o; });
const partsAt = (arr, d) => { const ids = new Set(); arr.forEach((p) => Object.keys(p.reads[d] || {}).forEach((k) => ids.add(k))); const o = {}; ids.forEach((k) => { if (k !== 'z') o[k] = rate(arr, d, k); }); return o; };
const lookAll = (arr) => { const ids = new Set(); arr.forEach((p) => Object.values(p.reads).forEach((r) => Object.keys(r).forEach((k) => ids.add(k)))); const o = {}; ids.forEach((k) => { if (k !== 'z') o[k] = Math.round(looks(arr, k) * 1000) / 1000; }); return o; };
const last = DAYS - 1 - ((DAYS - 1) % 7 === 6 ? 1 : 0);
const report = { learner: LEARNER, drift, players: NP, days: DAYS, gain: g, partStats: ps, effectSD: eff,
  improvers: { d21: rate(imp, 21, 'n1'), last: rate(imp, last, 'n1'), parts21: partsAt(imp, 21), partsLast: partsAt(imp, last) },
  nonLearners: { d21: rate(non, 21, 'n1'), perLookUp: lookAll(non) },
  secs: Math.round((Date.now() - t0) / 1000) };
fs.mkdirSync(path.join(root, 'out'), { recursive: true });
fs.writeFileSync(path.join(root, OUT), JSON.stringify(Object.assign(report, { step: STEP, flc: FLC || M.session.params.flcMs / 1000 }), null, 1));
console.log(JSON.stringify(report, null, 1));
