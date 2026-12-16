// District segments in the session plan (CONTRACTS-4 §2): one step per followed district after Japanese's steps, shares of
// one minutes budget, rotation when the minimums do not fit, district context, segment ownership, Free play lists,
// plan.trackSegment, res.x in segment rows, per-track welcome-back.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/core/store-schema.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js',
  'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js',
  'src/engine/session.js', 'src/engine/plan.js', 'src/engine/track.js', 'tests/sim/fixture.js']) load(f);
const DAY = 86400000, T0 = Date.UTC(2026, 0, 5, 18, 0, 0);
const JA = M.fixture.content({ words: 150, seed: 5 });
M.content = JA;
function trackDef(id, content, extra) {
  const cache = new WeakMap();
  return Object.assign({ id, kind: 'practice', title: 'Track ' + id, content: () => content,
    index(c) { let ix = cache.get(c); if (!ix) { ix = { byId: {} }; for (const it of c.items) ix.byId[it.id] = it; cache.set(c, ix); } return ix; },
    teach: { nextBatch: (state, c, size, sess, ex) => c.items.filter((it) => !state.items[it.id + '#a'] && !(ex && ex.has(it.id))).slice(0, size) },
    facets: { of: () => ['a'], canOpen: () => true },
    build: (env, sp) => (sp.study ? { ex: 'meet-' + id, answer: 'x' } : { ex: 'ask-' + id, fmt: 'choice2', options: ['x', 'y'], answer: 'x', answerIdx: 0 }),
    check: (i, t) => ({ ok: i === t }) }, extra || {});
}
const items = (id, n) => ({ items: Array.from({ length: n }, (_, i) => ({ id: id + '/i' + (i + 1) })) });
const CON = { ta: items('ta', 30), tb: items('tb', 30), tc: items('tc', 30) };
for (const t of ['ta', 'tb', 'tc']) M.track.register(trackDef(t, CON[t]));
// fake district segments that record what they see
const seen = {};
function district(id, track, o) {
  o = o || {};
  M.plan.register(id, { role: o.role || 'district', track, title: 'D-' + id, modes: o.modes || { guided: 1, stories: 1, calm: 1, free: 1 }, minMs: o.minMs || 60000, maxMs: o.maxMs || 400000,
    eligible: o.eligible || (() => 1),
    create(ctx, budget) {
      seen[id] = { ctx, budget };
      let k = 0;
      return { next(now, ms) { if (ms >= budget) return null; k++; return { ex: 'demo-' + id, fmt: 'choice2', key: track + '/i' + k + '#a', answer: 'a' }; },
        record() { return null; }, summary() { return { title: 'S-' + id, lines: [], n: k, correct: k }; } };
    } });
}
district('dta', 'ta'); district('dtb', 'tb', { minMs: 150000 });
M.plan.register('jmod', { role: 'module', title: 'J', modes: { guided: 1, free: 1 }, minMs: 60000, maxMs: 120000, create() { let k = 0; return { next(now, ms) { return ms > 60000 ? null : { ex: 'j', fmt: 'choice2', key: 'j' + (++k), answer: 'a' }; }, record() { return null; }, summary() { return {}; } }; } });
// a segment of another track registered as a module: never drawn as a Japanese module
M.plan.register('tcmod', { role: 'module', track: 'tc', title: 'C', modes: { guided: 1000, stories: 1000 }, minMs: 60000, maxMs: 120000, create() { return null; } });
const state = (tracks) => ({ created: T0 - 30 * DAY, items: {}, profile: { stage: 1, placement: { kana: true }, settings: { retention: 0.85, minutes: 15 }, tracks }, log: [], sessions: [], game: {} });
const blocks = (o) => { const out = { ja: { id: 'ja', added: T0 - 30 * DAY, active: o.ja !== false, upd: 0 } }; let i = 1; for (const t of ['ta', 'tb', 'tc']) if (t in o) out[t] = { id: t, added: T0 - 30 * DAY + i++, active: !!o[t], upd: 1 }; return out; };
function play(st, day, seed, opts) {
  let now = T0 + day * DAY; const start = now, rr = M.rng.make('r' + seed);
  const p = M.plan.create(st, JA, now, M.rng.make('p' + seed), Object.assign({ minutes: 15, mode: 'guided' }, opts || {}));
  const trials = [];
  for (let tr, i = 0; (tr = p.next(now, now - start)) && i < 900; i++) {
    now += 3000;
    p.record({ id: tr.id, key: tr.key, correct: rr.next() < 0.85, near: false, rtMs: 1500, hint: false, at: now, x: tr.x0 });
    trials.push(tr);
  }
  const sum = p.summary();
  st.sessions.push({ id: sum.id, start, end: now, activeMs: now - start, n: sum.nAll, correct: sum.correctAll, newN: sum.newN });
  return { p, trials, sum, ms: now - start };
}

test('plan districts: Japanese alone composes as before; a followed district adds one step after Japanese\'s', () => {
  const a = play(state(undefined), 0, 1), b = play(state(blocks({ ta: false, tb: false })), 0, 1);
  assert.deepEqual(a.sum.steps, b.sum.steps, 'rested districts change nothing');
  assert.ok(!a.sum.steps.some((s) => s.indexOf('district:') === 0));
  const c = play(state(blocks({ ta: true })), 0, 1);
  const i = c.sum.steps.indexOf('district:dta');
  assert.ok(i > 0 && c.sum.steps.indexOf('core:close') < i, c.sum.steps.join(' > '));
  assert.ok(c.trials.some((t) => t.seg === 'dta') && c.trials.some((t) => t.seg === 'core'));
  const at = c.trials.map((t, k) => (t.seg === 'dta' ? k : -1)).filter((k) => k >= 0);
  assert.equal(at[at.length - 1] - at[0] + 1, at.length, 'the district runs as one block');
  const d = play(state(blocks({ ta: true, tb: true })), 0, 1);
  assert.deepEqual(d.sum.steps.filter((s) => s.indexOf('district:') === 0), ['district:dta', 'district:dtb'], 'in the order they were added');
  assert.ok(Math.abs(d.ms - 15 * 60000) < 4 * 60000, 'one shared budget (' + Math.round(d.ms / 1000) + ' s)');
});
test('plan districts: a district\'s segment sees its track, content, own break, the session id and counter, and the step time', () => {
  const st = state(blocks({ ta: true }));
  st.log.push({ id: 'x-1', key: 'ta/i1#a', at: T0 - 3 * DAY, correct: true });
  const r = play(st, 0, 2);
  const ctx = seen.dta.ctx;
  assert.equal(ctx.track, 'ta');
  assert.equal(ctx.content, CON.ta);
  assert.ok(Math.abs(ctx.away - 3) < 1e-9, 'days since the district\'s last answer');
  assert.equal(ctx.sid, r.sum.id);
  assert.equal(typeof ctx.nextId, 'function');
  assert.ok(ctx.now > T0, 'the time the step starts');
  assert.ok(seen.dta.budget >= 60000);
  const ids = r.trials.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, 'one id counter');
});
test('plan districts: Japanese rested: only the districts; nothing to run falls back to Japanese', () => {
  const r = play(state(blocks({ ja: false, ta: true, tb: true })), 0, 3);
  assert.deepEqual(r.sum.steps, ['district:dta', 'district:dtb']);
  assert.ok(r.trials.every((t) => t.seg !== 'core'));
  const none = play(state(blocks({ ja: false, tc: true })), 0, 3); // tc has no district segment
  assert.ok(none.sum.steps.indexOf('core:main') >= 0, 'never an empty session');
});
test('plan districts: another district\'s module is never drawn as a Japanese module', () => {
  const st = state(undefined);
  for (let i = 0; i < 40; i++) st.items['w:' + String(i + 1).padStart(4, '0') + '#mean'] = { fsrs: { S: 5, D: 5, last: T0 - DAY, reps: 3, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [], first: T0 - 5 * DAY, upd: 1 };
  for (let s = 0; s < 12; s++) { const r = play(st, s, 100 + s); assert.ok(!r.sum.steps.some((x) => x.indexOf('tcmod') >= 0), r.sum.steps.join(' > ')); }
  assert.equal(M.plan.trackOfSeg(M.plan.segments.tcmod), 'tc');
  assert.equal(M.plan.trackOfSeg(M.plan.segments.jmod), 'ja');
});
test('plan districts: when the minimums do not fit, the district played most recently waits', () => {
  const st = state(blocks({ ta: true, tb: true }));
  st.log.push({ id: 'a-1', key: 'ta/i1#a', at: T0 - DAY, correct: true }, { id: 'b-1', key: 'tb/i1#a', at: T0 - 2 * DAY, correct: true });
  const r = play(st, 0, 4, { minutes: 5 });
  assert.deepEqual(r.sum.steps.filter((s) => s.indexOf('district:') === 0), ['district:dtb'], r.sum.steps.join(' > '));
  st.log.push({ id: 'b-2', key: 'tb/i2#a', at: T0 + DAY / 2, correct: true });
  const r2 = play(st, 1, 5, { minutes: 5 });
  assert.deepEqual(r2.sum.steps.filter((s) => s.indexOf('district:') === 0), ['district:dta']);
});
test('plan districts: an ineligible district gets no step; modes without districts compose as v1.1', () => {
  M.plan.segments.dta.eligible = () => 0;
  const r = play(state(blocks({ ta: true })), 0, 6);
  assert.ok(!r.sum.steps.some((s) => s.indexOf('district:') === 0));
  M.plan.segments.dta.eligible = () => 1;
  const f = play(state(blocks({ ta: true })), 0, 7, { mode: 'free', pick: 'review' });
  assert.ok(!f.sum.steps.some((s) => s.indexOf('district:') === 0));
  const g = play(state(blocks({ ta: true })), 0, 7, { mode: 'free', pick: 'dta' });
  assert.deepEqual(g.sum.steps, ['module:dta']);
  assert.equal(seen.dta.ctx.track, 'ta', 'a district picked in Free play gets its context');
});
test('plan districts: Free play lists the segments of followed districts only', () => {
  const ids = (st) => M.plan.listFor(st, JA, T0, 0, 'free').map((x) => x.id);
  assert.ok(ids(state(undefined)).indexOf('jmod') >= 0);
  assert.ok(ids(state(undefined)).indexOf('dta') < 0);
  const st = state(blocks({ ta: true }));
  const row = M.plan.listFor(st, JA, T0, 0, 'free').find((x) => x.id === 'dta');
  assert.equal(row.track, 'ta');
  assert.equal(row.ok, true);
  M.plan.segments.dta.eligible = (ctx) => (ctx.content === CON.ta ? 0 : 1);
  assert.equal(M.plan.listFor(st, JA, T0, 0, 'free').find((x) => x.id === 'dta').ok, false, 'eligible() sees the district\'s content');
  assert.equal(M.plan.canRun(state(undefined), JA, T0, 0, 'dta'), false, 'canRun: with its district\'s context, followed or not');
  M.plan.segments.dta.eligible = () => 1;
  assert.equal(M.plan.canRun(state(undefined), JA, T0, 0, 'dta'), true);
  assert.equal(M.plan.canRun(state(undefined), JA, T0, 0, 'nope'), false);
});
test('plan districts: trackSegment runs the session engine on the track, with the plan\'s ids and its own log rows', () => {
  M.plan.trackSegment('tc', { id: 'dtc', title: 'Track c', minMs: 90000, maxMs: 300000 });
  assert.equal(M.plan.segments.dtc.role, 'district');
  assert.equal(M.plan.segments.dtc.track, 'tc');
  const st = state(blocks({ tc: true }));
  const r = play(st, 0, 8);
  const tcT = r.trials.filter((t) => t.seg === 'dtc');
  assert.ok(tcT.length > 5, 'trials from the track session');
  assert.ok(tcT.every((t) => M.track.of(t.key) === 'tc' && t.track === 'tc'));
  const ids = r.trials.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((x) => x.indexOf(r.sum.id + '-') === 0));
  const rows = st.log.filter((e) => e.seg === 'dtc');
  assert.equal(rows.length, tcT.length, 'one row per trial, written by the session');
  assert.ok(rows.every((e) => e.fac === 'a' && M.track.of(e.key) === 'tc'));
  const answered = tcT.filter((t) => t.fmt !== 'study').length;
  assert.ok(r.sum.nAll >= answered, 'counted in the plan\'s tally');
  assert.ok(Object.keys(st.items).some((k) => k.indexOf('tc/') === 0 && st.items[k].fsrs));
});
test('plan districts: segment rows carry res.x scalars as e.x', () => {
  assert.deepEqual(M.plan.scalars({ exact: 0.75, mode: 'tiles', cue: 2, arm: 'mf', kb: false, none: null }), { exact: 0.75, mode: 'tiles', cue: 2, arm: 'mf', kb: false, none: null });
  assert.equal(M.plan.scalars({ text: 'x'.repeat(41), obj: { a: 1 }, arr: [1], nan: NaN, 'bad key': 1, fn() {} }), null);
  assert.equal(M.plan.scalars(null), null);
  assert.equal(M.plan.scalars([1, 2]), null);
  const many = {}; for (let i = 0; i < 30; i++) many['k' + i] = i;
  assert.equal(Object.keys(M.plan.scalars(many)).length, M.plan.params.xKeys);
  const st = state(blocks({ ta: true }));
  const p = M.plan.create(st, JA, T0, M.rng.make('x1'), { minutes: 5, mode: 'free', pick: 'dta' });
  const tr = p.next(T0, 0);
  p.record({ id: tr.id, key: tr.key, correct: true, rtMs: 900, at: T0 + 900, x: { exact: 1, mode: 'type', secret: { t: 'no' } } });
  assert.deepEqual(st.log[st.log.length - 1].x, { exact: 1, mode: 'type' });
});
test('plan districts: Japanese\'s welcome-back reads its own break when other districts are followed', () => {
  const st = state(blocks({ ta: true }));
  st.log.push({ id: 'j-1', key: 'w:0001#mean', at: T0 - 10 * DAY, correct: true });
  st.sessions.push({ id: 's1', start: T0 - DAY, end: T0 - DAY + 60000, n: 5 }); // yesterday: the other district only
  const r = play(st, 0, 9);
  assert.equal(r.sum.welcome, true);
  assert.equal(r.sum.away, 10);
  const one = state(undefined);
  one.log.push({ id: 'j-1', key: 'w:0001#mean', at: T0 - 10 * DAY, correct: true });
  one.sessions.push({ id: 's1', start: T0 - DAY, end: T0 - DAY + 60000, n: 5 });
  assert.equal(play(one, 0, 9).sum.welcome, false, 'Japanese alone: the v1.1 rule (days since the last session)');
});
