#!/usr/bin/env node
// Points for equal minutes (PLAN-v2.1 §7): a simulated month of 8 minutes a day in one district, through the real engines,
// for Japanese (tests/sim/learner.js), the Shelf (an exponential memory over the starter texts, as tests/sim/shelf.mjs) and
// Word for word (tests/sim/rehearsal-player.js, three abilities, first letters and full typing). Points are what
// M.game.sync (after every session, as in the app) and totals give, first times included. Exits non-zero when Word for word's points a minute (the mean over
// players) are more than a factor of 1.3 from Japanese, the district the levels are calibrated on. The Shelf is shown beside
// them: its rule is v2.0's, and with 15 s a question and texts that run out it pays about a fifth of Japanese a minute. Results in out/sim-points.json.
// Usage: node tests/sim/points.mjs [--days N] [--minutes N] [--players N]
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? +process.argv[i + 1] : d; };
const DAYS = arg('days', 30), MIN = arg('minutes', 8), NP = arg('players', 6), DAY = 86400000, T0 = Date.UTC(2027, 0, 4, 9);
function world(files) {
  const c = vm.createContext({ console, Intl, structuredClone }); c.globalThis = c;
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), c, { filename: f });
  return c.M;
}
const GAME = ['src/engine/track.js', 'src/core/store-schema.js', 'src/engine/game.js', 'src/engine/game-board.js'];
const score = (M, state, end) => { M.game.sync(state, end, { tz: 0 }); const t = M.game.totals(state); return { points: t.points, first: t.got * M.game.params.organicPts }; };

function japanese(i) {
  const M = world(['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js',
    'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js', 'src/engine/session.js', 'tests/sim/fixture.js', 'tests/sim/learner.js', ...GAME]);
  const content = M.fixture.content({ words: 600, seed: 3 }), L = M.sim.learner(0.7 + 0.8 * i / Math.max(1, NP - 1), 'P' + i);
  const state = { items: {}, profile: { id: 'p', stage: 0, placement: {}, settings: { retention: 0.85, minutes: MIN } }, log: [], sessions: [], game: {} };
  let mins = 0, now = T0;
  for (let d = 0; d < DAYS; d++) {
    now = T0 + d * DAY; const s = M.session.create(state, content, now, M.rng.make('p/' + i + '/' + d), { minutes: MIN }), t0 = now;
    for (let tr; (tr = s.next(now)); ) { const r = L.respond(tr, now, 0); s.record(r.result); now = r.result.at + 1500; }
    mins += (now - t0) / 60000; M.game.sync(state, now, { tz: 0 });
  }
  return Object.assign({ mins }, score(M, state, now));
}
function shelf(i) {
  const M = world(['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/organic.js', 'src/engine/shelf-forms.js', 'src/engine/shelf.js', 'src/content/starter-shelf.js', ...GAME]);
  const S = M.shelf, rng = M.rng.make('shelf/' + i), ab = 0.7 + 0.6 * i / Math.max(1, NP - 1), mem = {}, map = {};
  const state = { items: {}, log: [], sessions: [], profile: { id: 'p', settings: { retention: 0.85 } }, game: {}, mat: { docs: {} } };
  for (const t of M.starterShelf) { const d = M.shelfForms.fromStarter(t); map[d.id] = d; S.add(state, d, T0); }
  const R = (k, now) => (mem[k] ? Math.pow(0.9, ((now - mem[k].last) / DAY) / mem[k].S) : 0);
  const learn = (k, now, ok, read) => { const m = mem[k] || (mem[k] = { S: 0.25 * ab, last: now }), g = (now - m.last) / DAY; if (!read) m.S = ok ? Math.min(400, Math.max(m.S * (1.5 + 2 * ab * Math.min(2, g / Math.max(0.05, m.S))), g < 0.1 ? 1.5 * ab : 0)) : Math.max(0.1, m.S * 0.4); m.last = now; };
  const key = (doc, id) => S.key(doc, map[doc].ideas.find((y) => y.id === id));
  let mins = 0, end = T0;
  for (let d = 0; d < DAYS; d++) {
    const now0 = T0 + d * DAY, sid = 'S' + now0, seg = S.createSegment({ state, now: now0, tz: 0, rng: M.rng.make('seg' + i + '/' + d), retention: 0.85, shelfDocs: map }, MIN * 60000); let ms = 0;
    for (let k = 1; seg && k < 200; k++) {
      const t = seg.next(now0 + ms, ms), now = now0 + ms; if (!t) break; t.id = sid + '-' + k;
      let ok = true, sec = 15;
      if (t.step === 'read') { map[t.doc].ideas.forEach((it) => { if (it.section === t.section) learn(S.key(t.doc, it), now, true, true); }); sec = 60; }
      else if (t.step === 'tick' || t.fmt === 'recall') {
        const doc = t.doc || S.parse(t.key).docId, got = t.ideas.filter((x) => { const kk = key(doc, x.id), y = rng.next() < R(kk, now); learn(kk, now, y); return y; }).map((x) => x.id);
        t.out = t.step === 'tick' ? { got } : { found: got, ticked: [] }; ok = got.length >= t.ideas.length / 2; sec = 40;
      } else if (t.key && t.fmt !== 'study') { const p = R(t.key, now); ok = rng.next() < (t.fmt === 'choice' ? p + (1 - p) / t.options.length : p * 0.95); if (t.fmt === 'self') t.out = { self: ok ? 'yes' : 'no' }; learn(t.key, now, ok); }
      const at = now + sec * 1000, res = { id: t.id, at, correct: ok, rtMs: 6000 };
      seg.record(res);
      state.log.push({ id: t.id, ex: t.ex, seg: 'shelf', fmt: t.fmt, key: t.key, correct: ok, at, ns: t.fmt === 'study' || t.skipFeedback ? 1 : undefined, x: res.x || (t.probe ? { pr: 1 } : undefined) });
      ms += sec * 1000;
    }
    state.sessions.push({ id: sid, end: now0 + ms }); mins += ms / 60000; end = now0 + ms; M.game.sync(state, end, { tz: 0 });
  }
  return Object.assign({ mins }, score(M, state, end));
}
let FILES = null;
function wfw(i) {
  if (!FILES) FILES = world(['src/core/util.js', 'tests/sim/rehearsal-player.js']).wfwPlayer.FILES;
  const M = world(['tests/sim/rehearsal-player.js', ...FILES, ...JSON.parse(fs.readFileSync(path.join(root, 'src/manifest.d/packs21.json'), 'utf8')).content, 'src/core/store-schema.js', 'src/engine/game.js', 'src/engine/game-board.js']);
  const p = M.wfwPlayer.make({ seed: 'pt' + i, A: [10, 14, 18][i % 3], way: i % 2 ? 'type' : 'letters' }); let mins = 0, end = T0;
  for (let d = 0; d < DAYS; d++) { const tr = p.round(T0 + d * DAY, { budget: MIN * 60000, check: false }); mins += tr.ms / 60000; end = T0 + d * DAY + tr.ms; p.st.log.forEach((e) => { e.seg = 'wfw'; }); M.game.sync(p.st, end, { tz: 0 }); }
  return Object.assign({ mins }, score(M, p.st, end));
}
const out = {}, mean = (l, f) => l.reduce((a, x) => a + f(x), 0) / l.length;
for (const [name, f] of [['japanese', japanese], ['shelf', shelf], ['wfw', wfw]]) {
  const l = []; for (let i = 0; i < NP; i++) l.push(f(i));
  out[name] = { perMinute: +mean(l, (x) => x.points / x.mins).toFixed(2), minutesADay: +(mean(l, (x) => x.mins) / DAYS).toFixed(1), firstTimes: +(mean(l, (x) => x.first / x.points)).toFixed(2), players: l.map((x) => +(x.points / x.mins).toFixed(1)) };
  console.log(name.padEnd(9), JSON.stringify(out[name]));
}
const J = out.japanese.perMinute, r = out.wfw.perMinute / J, off = Math.max(r, 1 / r);
out.wfwToJapanese = +r.toFixed(2); out.shelfToJapanese = +(out.shelf.perMinute / J).toFixed(2);
fs.mkdirSync(path.join(root, 'out'), { recursive: true }); fs.writeFileSync(path.join(root, 'out/sim-points.json'), JSON.stringify(out, null, 1));
console.log('Word for word pays ' + out.wfwToJapanese + ' times what Japanese pays a minute' + (off <= 1.3 ? ' (within a factor of 1.3)' : ' FAIL: more than a factor of 1.3 apart') + '; the Shelf ' + out.shelfToJapanese + ' (its rule is v2.0\'s, unchanged)');
process.exit(off <= 1.3 ? 0 : 1);
