#!/usr/bin/env node
// A total beginner's first session (fix round 3: a fresh player saw the review loop cycle four words for about 30
// items). Simulated beginners (tests/sim/learner.js) play one core session from an empty record; the report gives the
// new items met, the answers per new item, the trials before the second batch of new items, and the longest run of
// trials drawn from only four items. --minutes is the core's share of the session (a first 15-minute session gives the
// core about 8 after its other steps); --pace adds seconds per answer for reading the feedback and tapping Next (a
// person; the simulated learner alone answers in 2-5 s). Usage: node tests/sim/first-session.mjs [--learners N]
// [--minutes N] [--pace S] [--set name=value ...] (session.js params, for trying a value without editing the engine).
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? +process.argv[i + 1] : d; };
const NL = arg('learners', 20), MIN = arg('minutes', 10), PACE = arg('pace', 0);
const sets = []; process.argv.forEach((a, i) => { if (a === '--set') sets.push(process.argv[i + 1].split('=')); });
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
const files = ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js',
  'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js',
  'src/engine/session.js', 'tests/sim/fixture.js', 'tests/sim/learner.js'];
// --plan: the whole first session through the session plan (M.plan.create, guided, --minutes for the session), with a
// stand-in module that only takes time (25 s a trial), as in tests/sim/modes.mjs; the counts are the core's answers
const PLAN = process.argv.indexOf('--plan') > 0;
if (PLAN) files.push('src/engine/plan.js', 'src/engine/modes.js', 'src/engine/experiments.js', 'src/engine/plateau.js', 'src/engine/stakes.js');
for (const f of files) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const M = ctx.M;
if (PLAN) M.plan.register('mod-a', { role: 'module', title: 'mod-a', modes: { guided: 1 }, minMs: 60000, maxMs: 270000,
  create(c, budget) { let k = 0; return { next(now, ms) { if (ms >= budget) return null; k++; return { ex: 'demo', fmt: 'choice2', key: 'mod-a:' + k, answer: 'a' }; }, record() { return null; }, summary() { return { title: 'mod-a', n: k }; } }; } });
for (const [k, v] of sets) M.session.params[k] = +v;
// --real: the app's own content (kana before words, words waiting for their kana) instead of the sims' fixture
const REAL = process.argv.indexOf('--real') > 0;
if (REAL) for (const f of ['meta', 'kana', 'words', 'kanji', 'sents', 'forms', 'grammar', 'world', 'signs']) vm.runInContext(fs.readFileSync(path.join(root, 'src/content/' + f + '.js'), 'utf8'), ctx, { filename: f });
const content = REAL ? M.content : M.fixture.content({ words: 600, seed: 3 });
const item = (key) => M.facets.parse(key).itemId;
// the longest stretch of consecutive answers that uses at most `k` different items
function longestRun(keys, k) {
  let best = 0, lo = 0; const cnt = new Map();
  for (let hi = 0; hi < keys.length; hi++) {
    cnt.set(keys[hi], (cnt.get(keys[hi]) || 0) + 1);
    while (cnt.size > k) { const x = keys[lo++]; cnt.set(x, cnt.get(x) - 1); if (!cnt.get(x)) cnt.delete(x); }
    best = Math.max(best, hi - lo + 1);
  }
  return best;
}
const rows = [];
for (let i = 0; i < NL; i++) {
  const rho = 0.7 + (0.8 * i) / Math.max(1, NL - 1), L = M.sim.learner(rho, 'B' + i);
  const state = { items: {}, profile: { id: 'b' + i, stage: 0, placement: {}, settings: { retention: 0.85, minutes: MIN, experiments: false } }, log: [], sessions: [], game: {} };
  let now = Date.UTC(2026, 0, 5, 18), t0 = now;
  const s = PLAN ? M.plan.create(state, content, now, M.rng.make('first/' + i), { minutes: MIN, mode: 'guided' }) : M.session.create(state, content, now, M.rng.make('first/' + i), { minutes: MIN });
  const ans = [], studies = [];
  for (let tr, n = 0; (tr = PLAN ? s.next(now, now - t0) : s.next(now)); n++) {
    if (PLAN && tr.seg !== 'core') { s.record({ id: tr.id, key: tr.key, correct: true, near: false, rtMs: 2000, hint: false, at: now + 25000 }); now += 25000; continue; }
    const r = L.respond(tr, now, 0); s.record(r.result); now = r.result.at + 1500 + PACE * 1000;
    if (tr.fmt === 'study') studies.push(ans.length); else ans.push(item(tr.key));
    if (n > 800) throw new Error('runaway session');
  }
  const newN = studies.length;
  // the second batch: the first study card after a run of answers
  let second = null; for (let j = 1; j < studies.length; j++) if (studies[j] > studies[j - 1]) { second = studies[j]; break; }
  rows.push({ rho: +rho.toFixed(2), minutes: +((now - t0) / 60000).toFixed(1), answers: ans.length, newItems: newN, perNew: newN ? +(ans.length / newN).toFixed(1) : null,
    beforeSecondBatch: second, longestFour: longestRun(ans, 4), longestSix: longestRun(ans, 6) });
}
const mean = (k) => +(rows.reduce((a, r) => a + (r[k] || 0), 0) / rows.length).toFixed(1);
const max = (k) => Math.max(...rows.map((r) => r[k] || 0));
const out = { learners: NL, minutes: MIN, pace: PACE, set: Object.fromEntries(sets), mean: { answers: mean('answers'), newItems: mean('newItems'), perNew: mean('perNew'), beforeSecondBatch: mean('beforeSecondBatch'), longestFour: mean('longestFour'), longestSix: mean('longestSix') },
  max: { longestFour: max('longestFour'), beforeSecondBatch: max('beforeSecondBatch') }, rows };
fs.mkdirSync(path.join(root, 'out'), { recursive: true });
fs.writeFileSync(path.join(root, 'out/sim-first.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ real: REAL, plan: PLAN, set: out.set, minutes: MIN, pace: PACE, mean: out.mean, max: out.max }));
