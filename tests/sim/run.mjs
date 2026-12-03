#!/usr/bin/env node
// Simulated learners over 60 days with the default settings. Reports retention vs target, review load and
// backlog after 3- and 7-day breaks; exits non-zero when retention misses the target by more than 5 points
// or the backlog grows without bound. Results go to out/sim.json (git-ignored).
// Usage: node tests/sim/run.mjs [--learners N] [--days N] [--words N] [--minutes N]
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? +process.argv[i + 1] : d; };
const NL = arg('learners', 10), DAYS = arg('days', 60), NW = arg('words', 600), MIN = arg('minutes', 15);
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
const files = ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js',
  'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js',
  'src/engine/session.js', 'tests/sim/fixture.js', 'tests/sim/learner.js'];
for (const f of files) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const M = ctx.M, U = M.util, DAY = U.DAY;
const content = M.fixture.content({ words: NW, seed: 3 });
const TARGET = 0.85;

function runLearner(i, breaks) {
  const rho = 0.7 + (0.8 * i) / Math.max(1, NL - 1);
  const L = M.sim.learner(rho, 'L' + i);
  const state = { items: {}, profile: { stage: 0, placement: {}, settings: { retention: TARGET, minutes: MIN } }, log: [] };
  const days = [];
  const day0 = Date.UTC(2026, 0, 5);
  for (let d = 0; d < DAYS; d++) {
    if (breaks.some(([a, b]) => d >= a && d <= b)) { days.push({ d, off: true }); continue; }
    let now = day0 + d * DAY + 18 * 3600000;
    const rng = M.rng.make('s/' + i + '/' + d);
    const s = M.session.create(state, content, now, rng, { minutes: MIN });
    const rec = { d, n: 0, review: 0, newN: 0, pSum: 0, pN: 0, okN: 0, due0: s.summary().due0, mins: 0 };
    const t0 = now;
    for (let tr; (tr = s.next(now)); ) {
      const firstOfDay = !tr.isNew && state.items[tr.key] && state.items[tr.key].fsrs && U.dayIndex(state.items[tr.key].fsrs.last, 0) < U.dayIndex(now, 0);
      const r = L.respond(tr, now, 0);
      s.record(r.result);
      now = r.result.at + 1500;
      rec.n++;
      if (!r.study && firstOfDay) { rec.pSum += r.pTrue; rec.pN++; if (r.result.correct) rec.okN++; }
      if (tr.phase === 'review' || tr.phase === 'warm') rec.review++;
      if (rec.n > 600) throw new Error('runaway session');
    }
    rec.newN = s.summary().newN; rec.mins = (now - t0) / 60000;
    days.push(rec);
  }
  return { rho, days, items: Object.keys(state.items).length };
}
const t0 = Date.now();
const scenarios = { normal: [], breaks: [[20, 22], [30, 36]] };
const out = { learners: NL, days: DAYS, words: NW, minutes: MIN, scenarios: {} };
let fail = [];
for (const [name, br] of Object.entries(scenarios)) {
  const runs = []; for (let i = 0; i < NL; i++) runs.push(runLearner(i, br));
  const agg = (fn, from, to) => { const v = []; for (const r of runs) for (const x of r.days) if (!x.off && x.d >= from && x.d <= to) { const y = fn(x); if (y != null) v.push(y); } return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const pooled = (from, to) => { let p = 0, n = 0, ok = 0; for (const r of runs) for (const x of r.days) if (!x.off && x.d >= from && x.d <= to) { p += x.pSum; n += x.pN; ok += x.okN; } return n ? { p: p / n, acc: ok / n, n } : null; };
  const perLearner = runs.map((r) => { let p = 0, n = 0; for (const x of r.days) if (!x.off && x.d >= 14) { p += x.pSum; n += x.pN; } return n ? p / n : null; });
  const sc = { retention: pooled(14, DAYS), retentionByLearner: perLearner.map((x) => x && +x.toFixed(3)), meanDueByWeek: [], loadByWeek: [], newPerDay: agg((x) => x.newN, 0, DAYS), minutesPerSession: agg((x) => x.mins, 0, DAYS), itemsEnd: runs.map((r) => r.items) };
  for (let w = 0; w * 7 < DAYS; w++) { sc.meanDueByWeek.push(+(agg((x) => x.due0, w * 7, w * 7 + 6) || 0).toFixed(1)); sc.loadByWeek.push(+(agg((x) => x.review, w * 7, w * 7 + 6) || 0).toFixed(1)); }
  if (name === 'breaks') {
    const ret = (day) => { const v = runs.map((r) => (r.days[day] && !r.days[day].off ? r.days[day].due0 : null)).filter((x) => x != null); return v.reduce((a, b) => a + b, 0) / (v.length || 1); };
    const base = agg((x) => x.due0, 14, 19);
    sc.backlog = { baselineDue: +base.toFixed(1), after3dayBreak: +ret(23).toFixed(1), after7dayBreak: +ret(37).toFixed(1), twoWeeksAfter: +ret(51).toFixed(1) };
    sc.retentionAfterBreak = { d23: pooled(23, 24), d37: pooled(37, 38) };
  }
  const late = agg((x) => x.due0, DAYS - 14, DAYS), mid = agg((x) => x.due0, 20, 34);
  sc.dueLate = late; sc.dueMid = mid;
  if (sc.retention && sc.retention.p < TARGET - 0.05) fail.push(name + ': retention ' + sc.retention.p.toFixed(3) + ' misses ' + TARGET + ' by more than 5 points');
  if (late > Math.max(3 * (mid || 0), 60) + 40) fail.push(name + ': backlog grows without bound (late due ' + late.toFixed(1) + ', mid ' + (mid || 0).toFixed(1) + ')');
  out.scenarios[name] = sc;
}
out.runtimeSec = (Date.now() - t0) / 1000; out.fail = fail;
fs.mkdirSync(path.join(root, 'out'), { recursive: true });
fs.writeFileSync(path.join(root, 'out/sim.json'), JSON.stringify(out, null, 1));
for (const [n, s] of Object.entries(out.scenarios)) console.log(n, 'retention(true p, day>=14):', s.retention && s.retention.p.toFixed(3), 'acc', s.retention && s.retention.acc.toFixed(3), 'due/wk', s.meanDueByWeek.join(','), 'review/day/wk', s.loadByWeek.join(','), 'new/day', s.newPerDay.toFixed(1), 'min/session', s.minutesPerSession.toFixed(1), s.backlog ? JSON.stringify(s.backlog) : '');
console.log('runtime', out.runtimeSec.toFixed(1) + 's', fail.length ? 'FAIL: ' + fail.join('; ') : 'OK');
process.exit(fail.length ? 1 : 0);
