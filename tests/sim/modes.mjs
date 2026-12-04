#!/usr/bin/env node
// Simulated learners per mode through the session plan (M.plan.create): retention on first reviews of the day must stay
// within 5 points of the mode's target and the due backlog must not run away. Modules are stand-in segments that only
// use time (25 s a trial), so the core's share of each session is what the plan gives it.
// Modes: guided (one module once eligible), calm (no Drift registered: the gentler core), stories (two module slots,
// half intake), exam (Guided until day 10, then an exam 30 days out on what was met + the next 60 words, 95%), free
// (Guided until day 10, then due reviews only). Usage: node tests/sim/modes.mjs [--learners N] [--days N] [--mode m].
// Output: out/sim-modes.json; exit 1 when a bound is missed.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const NL = +arg('learners', 6), DAYS = +arg('days', 50), ONLY = arg('mode', null);
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js',
  'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js',
  'src/engine/session.js', 'src/engine/plan.js', 'src/engine/modes.js', 'src/engine/experiments.js', 'src/engine/plateau.js', 'tests/sim/fixture.js', 'tests/sim/learner.js'])
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const M = ctx.M, U = M.util, DAY = U.DAY;
const content = M.fixture.content({ words: 700, seed: 3 });
// stand-in module: trials that only take time
const stand = (id, modes) => M.plan.register(id, { role: 'module', title: id, modes, minMs: 60000, maxMs: 420000,
  create(c, budget) { let k = 0; return { next(now, ms) { if (ms >= budget) return null; k++; return { ex: 'demo', fmt: 'choice2', key: id + ':' + k, answer: 'a' }; }, record() { return null; }, summary() { return { title: id, lines: [], n: k, correct: k }; } }; } });
stand('mod-a', { guided: 1, stories: 1 }); stand('story', { stories: 3 });

function runLearner(i, mode) {
  const rho = 0.7 + (0.8 * i) / Math.max(1, NL - 1), L = M.sim.learner(rho, 'M' + i);
  const target = mode === 'exam' ? 0.95 : 0.85;
  const state = { items: {}, profile: { id: 'sim' + i, stage: 1, placement: { kana: true }, settings: { retention: 0.85, minutes: 15, experiments: false } }, log: [], sessions: [], game: {} };
  const day0 = Date.UTC(2026, 0, 5), days = [];
  for (let d = 0; d < DAYS; d++) {
    let now = day0 + d * DAY + 18 * 3600000;
    let m = mode, opts = { minutes: 15 };
    if ((mode === 'exam' || mode === 'free') && d < 10) m = 'guided';
    if (mode === 'exam' && d === 10) state.game.exam = M.modes.examSet(state, content, { day: U.dayIndex(now, 0) + 30, extra: 60, now, tz: 0 });
    if (mode === 'exam' && d >= 40) m = 'guided';
    if (m === 'free') opts.pick = 'review';
    opts.mode = m;
    const start = now, p = M.plan.create(state, content, now, M.rng.make('s/' + mode + '/' + i + '/' + d), opts);
    const rec = { d, n: 0, pSum: 0, pN: 0, ok: 0, due0: null, mode: m };
    for (let tr; (tr = p.next(now, now - start)); ) {
      if (rec.due0 == null) rec.due0 = (p._debug.core() && p._debug.core().summary().due0) || 0;
      if (tr.seg !== 'core') { p.record({ id: tr.id, key: tr.key, correct: true, near: false, rtMs: 2000, hint: false, at: now + 25000 }); now += 25000; continue; }
      const it = state.items[tr.key], first = !tr.isNew && it && it.fsrs && U.dayIndex(it.fsrs.last, 0) < U.dayIndex(now, 0);
      const inSet = mode !== 'exam' || (state.game.exam && state.game.exam.ids && state.game.exam.ids.indexOf(tr.itemId) >= 0 && d >= 10 && d < 40);
      const r = L.respond(tr, now, 0);
      p.record(r.result);
      now = r.result.at + 1500; rec.n++;
      if (!r.study && first && inSet) { rec.pSum += r.pTrue; rec.pN++; if (r.result.correct) rec.ok++; }
      if (rec.n > 800) throw new Error('runaway session');
    }
    state.sessions.push({ id: p.id, start, end: now, activeMs: now - start, n: rec.n, correct: 0, newN: p.summary().newN });
    days.push(rec);
  }
  return { days, target };
}
const t0 = Date.now(), out = { learners: NL, days: DAYS, modes: {} }, fail = [];
for (const mode of ['guided', 'calm', 'stories', 'exam', 'free']) {
  if (ONLY && ONLY !== mode) continue;
  const runs = []; for (let i = 0; i < NL; i++) runs.push(runLearner(i, mode));
  const from = mode === 'exam' || mode === 'free' ? 14 : 14, to = mode === 'exam' ? 39 : DAYS;
  let p = 0, n = 0, ok = 0; for (const r of runs) for (const x of r.days) if (x.d >= from && x.d < to) { p += x.pSum; n += x.pN; ok += x.ok; }
  const due = (a, b) => { const v = []; for (const r of runs) for (const x of r.days) if (x.d >= a && x.d <= b && x.due0 != null) v.push(x.due0); return v.length ? v.reduce((s, y) => s + y, 0) / v.length : 0; };
  const target = runs[0].target, sc = { retention: n ? +(p / n).toFixed(3) : null, acc: n ? +(ok / n).toFixed(3) : null, reviews: n, target, dueMid: +due(20, 30).toFixed(1), dueLate: +due(DAYS - 10, DAYS).toFixed(1) };
  if (sc.retention != null && Math.abs(sc.retention - target) > 0.05) fail.push(mode + ': retention ' + sc.retention + ' vs ' + target);
  if (sc.dueLate > Math.max(3 * sc.dueMid, 60) + 40) fail.push(mode + ': backlog grows (late ' + sc.dueLate + ', mid ' + sc.dueMid + ')');
  out.modes[mode] = sc;
  console.log(mode, JSON.stringify(sc));
}
out.runtimeSec = (Date.now() - t0) / 1000; out.fail = fail;
fs.mkdirSync(path.join(root, 'out'), { recursive: true });
fs.writeFileSync(path.join(root, 'out/sim-modes.json'), JSON.stringify(out, null, 1));
console.log('runtime', out.runtimeSec.toFixed(1) + 's', fail.length ? 'FAIL: ' + fail.join('; ') : 'OK');
process.exit(fail.length ? 1 : 0);
