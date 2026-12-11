#!/usr/bin/env node
// PLAN-v1.1 §1B acceptance: a responder that answers "I don't know" honestly keeps retention at target. The same
// simulated learners and seeds as tests/sim/run.mjs (core session, default settings), once guessing as in v1 and once
// tapping IDK whenever an item is not in memory (where the app offers it). Reports the true recall at the first review
// of the day from day 14 (retention), the observed accuracy, the share of IDK answers, reviews and new items per day,
// and the extra reviews IDK brings. Exits non-zero when retention with IDK misses the target by more than 5 points
// (run.mjs's rule) or moves more than 2 points from the guessing run. Results go to out/sim-idk.json (git-ignored).
// Usage: node tests/sim/idk.mjs [--learners N] [--days N] [--words N] [--minutes N] [--idk Q]
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? +process.argv[i + 1] : d; };
const NL = arg('learners', 8), DAYS = arg('days', 50), NW = arg('words', 600), MIN = arg('minutes', 15), Q = arg('idk', 1);
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
const files = ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js',
  'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js',
  'src/engine/session.js', 'tests/sim/fixture.js', 'tests/sim/learner.js'];
for (const f of files) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const M = ctx.M, U = M.util, DAY = U.DAY;
const content = M.fixture.content({ words: NW, seed: 3 });
const TARGET = 0.85;

function run(q) {
  const t = { p: 0, n: 0, ok: 0, answers: 0, idk: 0, reviews: 0, newN: 0 };
  for (let i = 0; i < NL; i++) {
    const rho = 0.7 + (0.8 * i) / Math.max(1, NL - 1), L = M.sim.learner(rho, 'L' + i, { idk: q });
    const state = { items: {}, profile: { stage: 0, placement: {}, settings: { retention: TARGET, minutes: MIN } }, log: [] };
    const day0 = Date.UTC(2026, 0, 5);
    for (let d = 0; d < DAYS; d++) {
      let now = day0 + d * DAY + 18 * 3600000, n = 0;
      const s = M.session.create(state, content, now, M.rng.make('s/' + i + '/' + d), { minutes: MIN });
      for (let tr; (tr = s.next(now)); ) {
        const firstOfDay = !tr.isNew && state.items[tr.key] && state.items[tr.key].fsrs && U.dayIndex(state.items[tr.key].fsrs.last, 0) < U.dayIndex(now, 0);
        const r = L.respond(tr, now, 0);
        s.record(r.result);
        now = r.result.at + 1500;
        if (!r.study) { t.answers++; if (r.result.idk) t.idk++; }
        if (!r.study && firstOfDay && d >= 14) { t.p += r.pTrue; t.n++; if (r.result.correct) t.ok++; }
        if (tr.phase === 'review' || tr.phase === 'warm') t.reviews++;
        if (++n > 600) throw new Error('runaway session');
      }
      t.newN += s.summary().newN;
    }
  }
  return { idk: q, retention: +(t.p / t.n).toFixed(3), accuracy: +(t.ok / t.n).toFixed(3), idkShare: +(t.idk / t.answers).toFixed(3),
    reviewsPerDay: +(t.reviews / NL / DAYS).toFixed(1), newPerDay: +(t.newN / NL / DAYS).toFixed(1) };
}
const t0 = Date.now(), guess = run(0), honest = run(Q);
const extra = guess.reviewsPerDay ? (honest.reviewsPerDay - guess.reviewsPerDay) / guess.reviewsPerDay : 0;
const fail = [];
if (honest.retention < TARGET - 0.05) fail.push('retention with IDK ' + honest.retention + ' misses ' + TARGET + ' by more than 5 points');
if (Math.abs(honest.retention - guess.retention) > 0.02) fail.push('retention with IDK ' + honest.retention + ' moves more than 2 points from ' + guess.retention);
if (!(honest.idkShare > 0)) fail.push('the responder never tapped IDK');
const out = { learners: NL, days: DAYS, words: NW, minutes: MIN, target: TARGET, guess, honest, extraReviews: +extra.toFixed(3), runtimeSec: (Date.now() - t0) / 1000, fail };
fs.mkdirSync(path.join(root, 'out'), { recursive: true });
fs.writeFileSync(path.join(root, 'out/sim-idk.json'), JSON.stringify(out, null, 1));
console.log('guessing', JSON.stringify(guess));
console.log('honest IDK', JSON.stringify(honest));
console.log('extra reviews with IDK', (100 * extra).toFixed(1) + '%', 'runtime', out.runtimeSec.toFixed(1) + 's', fail.length ? 'FAIL: ' + fail.join('; ') : 'OK');
process.exit(fail.length ? 1 : 0);
