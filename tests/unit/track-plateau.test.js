// Japanese-only rules in a save with other districts (v2.0 first half, CONTRACTS-4): a Shelf record, a Shelf row or a
// Word for word passage (facet vb on a Japanese id) never triggers a Japanese plateau, never adds to Japanese milestones
// and depth, never counts for a quest, never counts as a Japanese log row (cap) and never sets Japanese's last answer.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/core/store-schema.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js',
  'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js',
  'src/engine/trials.js', 'src/engine/session.js', 'src/engine/plan.js', 'src/engine/track.js', 'src/engine/plateau.js', 'src/engine/readouts.js', 'src/engine/game.js',
  'src/engine/game-board.js']) load(f);
const DAY = 86400000, T0 = Date.UTC(2026, 2, 2, 18);
M.plan.register('shelf', { role: 'district', track: 'mat', create: () => null });
M.plan.register('wfw', { role: 'district', track: 'wfw', create: () => null });
// a record that every item rule would flag: 9 lapses (park), stable reps (leech), slow spaced successes
const bad = (t) => ({ upd: t, fsrs: { S: 2, D: 9, last: t - DAY, reps: 14, lapses: 9 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [],
  succ: [[t - 9 * DAY, 2, 'c', 9000, 0], [t - 7 * DAY, 2, 'c', 9000, 0], [t - 5 * DAY, 2, 'c', 9000, 0], [t - 3 * DAY, 2, 'c', 9000, 0], [t - 2 * DAY, 2, 'c', 9000, 0]], first: t - 30 * DAY, seen: t - DAY });
const good = (t) => ({ upd: t, fsrs: { S: 30, D: 3, last: t - DAY, reps: 6, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [], first: t - 30 * DAY, seen: t - DAY });
function state() {
  const s = { created: T0 - 60 * DAY, items: {}, profile: { settings: { retention: 0.85 }, tracks: { ja: { id: 'ja', added: 0, active: true, upd: 0 }, mat: { id: 'mat', added: 1, active: true, upd: 1 } } }, log: [], sessions: [], game: {}, probes: {} };
  for (let i = 1; i <= 6; i++) s.items['w:000' + i + '#mean'] = good(T0);
  s.items['mat/d1.i1#cz'] = bad(T0); s.items['mat/d1.i2#rv'] = bad(T0); s.items['s:00001#vb'] = bad(T0); s.items['sl:01-01-1#vb'] = bad(T0);
  return s;
}

test('districts and plateaus: other districts\' records are never parked, re-anchored or marked slow by the Japanese rules', () => {
  const s = state();
  const out = M.plateau.itemCheck(s, T0);
  for (const list of [out.leech, out.park, out.slow]) assert.deepEqual(list.filter((k) => M.track.rowOf(k) !== 'ja'), []);
  s.items['w:0009#mean'] = bad(T0);
  assert.ok(M.plateau.itemCheck(s, T0).park.indexOf('w:0009#mean') >= 0, 'a Japanese record with the same history is parked');
  delete s.items['w:0009#mean'];
  // a whole afterSession with a session that is half Shelf rows
  const sid = 'sx';
  for (let i = 1; i <= 40; i++) s.log.push({ id: sid + '-' + i, key: i % 2 ? 'w:000' + (1 + (i % 6)) + '#mean' : 'mat/d1.i1#cz', seg: i % 2 ? undefined : 'shelf', fac: i % 2 ? 'mean' : 'cz', fmt: 'choice4', correct: i % 4 !== 0, rtMs: 1500, at: T0 + i * 1000, nov: i % 2 ? undefined : (i % 4 === 0 ? 1 : 0) });
  M.plateau.afterSession(s, { sid, activeMs: 600000, n: 40 }, T0 + DAY, 0, null);
  for (const k of ['mat/d1.i1#cz', 'mat/d1.i2#rv', 's:00001#vb', 'sl:01-01-1#vb']) assert.ok(!s.items[k].park && !s.items[k].reanchor && !s.items[k].slow, k + ' untouched');
  const row = s.game.plateau.hist[s.game.plateau.hist.length - 1];
  assert.equal(row.items, 6, 'only Japanese records in the snapshot');
  assert.ok(Math.abs(row.h - 600000 * 0.5 / 3600000) < 1e-12, 'the Shelf\'s half of the session is not Japanese practice time');
  assert.equal(row.n, 20);
});
test('districts and plateaus: never-seen against familiar accuracy reads Japanese rows only', () => {
  const s = state();
  for (let i = 0; i < 30; i++) s.log.push({ id: 'a-' + i, key: 'mat/d1.i1#cz', seg: 'shelf', fmt: 'choice4', nov: i % 2, correct: i % 2 === 0, at: T0 + i });
  assert.equal(M.plateau.ctxGap(s), null, 'Shelf rows alone: nothing to read');
  for (let i = 0; i < 30; i++) s.log.push({ id: 'b-' + i, key: 'w:0001#mean', fmt: 'choice4', nov: i % 2, correct: true, at: T0 + 100 + i });
  assert.equal(M.plateau.ctxGap(s), 0, 'Japanese rows alone decide it');
});
test('districts and readouts: Shelf rows and Word for word passages add no long-gap recalls, survivors or depth', () => {
  const s = state(), sid = 'r1';
  const rec = (gap) => ({ upd: T0, fsrs: { S: 40, D: 3, last: T0, reps: 5, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [[T0 + 1000, gap, 'c', 1500, 0]], d: 1 });
  s.items['mat/d2.i1#cz'] = rec(40); s.items['s:00009#vb'] = rec(40); s.items['w:0007#mean'] = rec(40);
  s.log.push({ id: sid + '-1', key: 'mat/d2.i1#cz', correct: true, fmt: 'choice4', at: T0 + 1000 }, { id: sid + '-2', key: 's:00009#vb', correct: true, fmt: 'wfw', at: T0 + 1000 });
  let r = M.readouts.afterSession(s, sid, T0 + 2000);
  assert.equal(r.deep, 0); assert.equal(r.depth, 0); assert.equal(r.survivors, 0);
  s.log.push({ id: sid + '-3', key: 'w:0007#mean', correct: true, fmt: 'choice4', at: T0 + 1000 });
  r = M.readouts.afterSession(s, sid, T0 + 3000);
  assert.equal(r.deep, 1, 'the Japanese row counts');
  for (let i = 0; i < 20; i++) s.log.push({ id: 'n-' + i, key: 'mat/d1.i1#cz', seg: 'shelf', nov: i % 2, correct: true, fmt: 'choice4', at: T0 + 5000 + i });
  assert.equal(M.readouts.compute(s, T0 + DAY, 0).transfer, null, 'Shelf rows do not make a Japanese transfer reading');
});
test('districts and quests: only Japanese words and kana count', () => {
  const s = state();
  for (let i = 0; i < 12; i++) { s.items['mat/d3.i' + i + '#cz'] = Object.assign(good(T0 - 30 * DAY), { seen: T0 - 30 * DAY }); s.items['s:0001' + i + '#vb'] = Object.assign(good(T0 - 30 * DAY), { seen: T0 - 30 * DAY }); }
  const need = M.game.quests.needs(s, { stories: [] }, T0);
  assert.ok(need.meet && need.meet.scope, 'fewer than 40 Japanese items met: a meet quest');
  const meet = M.game.quests.progress(s, { kind: 'meet', scope: 'words', target: 5, from: 0 });
  assert.equal(meet, 6, 'the six Japanese words, not the Shelf ideas or the passages');
  assert.equal(M.game.quests.progress(s, { kind: 'back', scope: 'words', target: 3, gap: 1, from: 0 }), 0);
});
test('districts and the log: Word for word passages count as Word for word rows (cap) and never as Japanese\'s last answer', () => {
  const log = [];
  for (let i = 0; i < 300; i++) log.push({ id: 'v' + i, key: 's:00001#vb', at: i });
  for (let i = 0; i < 2050; i++) log.push({ id: 'j' + i, key: 'w:0001#mean', at: 1000 + i });
  M.storeSchema.trimLog(log);
  assert.equal(log.filter((e) => e.key === 's:00001#vb').length, 300, 'the passages keep their rows');
  assert.equal(log.filter((e) => e.key === 'w:0001#mean').length, 2000);
  const s = { log: [{ at: 5, key: 'w:0001#mean' }, { at: 7, key: 'wfw/e1#vb' }, { at: 9, key: 's:00001#vb' }] };
  assert.equal(M.track.lastPlayed(s, 'ja'), 5);
  assert.equal(M.track.lastPlayed(s, 'wfw'), 9);
  assert.equal(M.track.rowOf('s:00001#vb'), 'wfw');
  assert.equal(M.track.rowOf('mat/d1.i1#vb'), 'mat');
  assert.equal(M.track.rowOf('w:0001#mean'), 'ja');
  assert.equal(M.storeSchema.derive({ items: { 's:00001#vb': good(T0), 'w:0001#mean': good(T0) }, sessions: [] }, T0, { track: 'wfw' }).met, 1, 'Word for word\'s totals hold its Japanese passages');
});
