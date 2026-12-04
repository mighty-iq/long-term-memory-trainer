// M.modes: mode texts, the Exam set and status, the workload projection per retention target.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js', 'src/engine/session.js', 'src/engine/plan.js', 'src/engine/modes.js', 'tests/sim/fixture.js']) load(f);
const DAY = 86400000, T0 = Date.UTC(2026, 3, 6, 18, 0, 0);
const content = M.fixture.content({ words: 120, seed: 5 });
function grown(days) {
  const st = { items: {}, profile: { stage: 1, placement: { kana: true }, settings: { retention: 0.85, minutes: 10 } }, log: [], sessions: [], game: {} };
  for (let d = 0; d < days; d++) {
    let now = T0 + d * DAY; const rr = M.rng.make('r' + d);
    const s = M.session.create(st, content, now, M.rng.make('s' + d), { minutes: 10 });
    for (let tr; (tr = s.next(now)); ) { const rt = 1500 + rr.int(2000); now += rt + 1000; s.record({ id: tr.id, key: tr.key, correct: rr.next() < 0.85, near: false, diag: null, rtMs: rt, hint: false, ctxId: tr.ctx.id, at: now }); }
    st.sessions.push({ id: 's' + d, start: T0 + d * DAY, end: now, n: 50 });
  }
  return st;
}
test('every mode says what changes and when it is the right one; unknown ids fall back to Guided', () => {
  assert.deepEqual(M.modes.list().map((m) => m.id), ['guided', 'calm', 'stories', 'exam', 'free']);
  for (const m of M.modes.list()) { assert.ok(m.name && m.changes.length > 20 && m.when.length > 10, m.id); assert.ok(!/streak|don't break|in a row/i.test(m.changes + m.when)); }
  assert.equal(M.modes.info('nope').id, 'guided');
  assert.ok(/39%/.test(M.modes.info('stories').cost), 'Stories first names its honest cost');
});
test('exam set: everything met plus the next words in teaching order; status counts met and secured', () => {
  const st = grown(6), now = T0 + 6 * DAY, day = M.util.dayIndex(now, 0) + 20;
  const met = new Set(Object.keys(st.items).map((k) => k.slice(0, k.lastIndexOf('#'))));
  const ex = M.modes.examSet(st, content, { day, extra: 10, now, tz: 0 });
  assert.equal(ex.ids.length, met.size + 10);
  const extra = ex.ids.slice(met.size);
  const order = content.words.filter((w) => !met.has(w.id)).slice(0, 10).map((w) => w.id);
  assert.deepEqual(extra, order);
  assert.equal(ex.retention, 0.95);
  assert.equal(M.modes.examSet(st, content, { day: day + 40, extra: 0, now, tz: 0 }).retention, 0.92, 'far dates keep 0.92');
  st.game.exam = ex;
  const s = M.modes.examStatus(st, now, 0);
  assert.equal(s.left, 20); assert.equal(s.total, met.size + 10); assert.equal(s.met, met.size); assert.ok(s.secured >= 0 && s.secured <= s.met);
});
test('exam mode uses the set: reviews come back after ~20% of the time left; new items only up to the set', () => {
  const st = grown(5), now = T0 + 5 * DAY;
  st.game.exam = M.modes.examSet(st, content, { day: M.util.dayIndex(now, 0) + 10, extra: 4, now, tz: 0 });
  const p = M.plan.create(st, content, now, M.rng.make('x'), { mode: 'exam', minutes: 10 });
  const set = new Set(st.game.exam.ids); let studies = 0;
  for (let tr, i = 0, t = now; (tr = p.next(t, t - now)) && i < 300; i++) { t += 4000; if (tr.fmt === 'study') studies++; assert.ok(set.has(tr.itemId), 'outside the set ' + tr.itemId); p.record({ id: tr.id, key: tr.key, correct: true, near: false, rtMs: 2000, hint: false, ctxId: tr.ctx && tr.ctx.id, at: t }); }
  assert.ok(studies <= 4, 'studies ' + studies);
});
test('workload: higher targets cost more minutes on a grown record; every row has minutes and reviews', () => {
  const st = grown(14), w = M.modes.workload(st, { now: T0 + 14 * DAY, newPerDay: 5 });
  assert.deepEqual(w.map((x) => x.r), [0.8, 0.85, 0.9, 0.95]);
  for (const x of w) assert.ok(x.minutes > 0 && x.perDay > 0);
  assert.ok(w[3].minutes > w[2].minutes && w[2].minutes > w[1].minutes, w.map((x) => x.minutes.toFixed(2)).join(' '));
  assert.ok(w[3].minutes > 1.5 * w[1].minutes, '95% costs clearly more than 85%');
});
test('seconds per review come from the player\'s own answer times', () => {
  const st = { log: Array.from({ length: 50 }, (_, i) => ({ rtMs: 3000 + (i % 5) * 100, fmt: 'choice4' })) };
  assert.equal(M.modes.secPerReview(st), 3.2 + 4);
  assert.equal(M.modes.secPerReview({ log: [] }), M.modes.params.secDefault);
});
