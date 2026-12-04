// Regression tests for the science review (rows S1-S4, S13 of the review notes).
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js',
  'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js',
  'src/engine/options.js', 'src/engine/trials.js', 'src/engine/session.js', 'tests/sim/fixture.js']) load(f);
const DAY = 86400000, T0 = Date.UTC(2026, 0, 5, 18, 0, 0);

// One simulated player: a core session per day; responder(trial, firstAttemptToday, day) → correct.
function player(words) {
  const content = M.fixture.content({ words, seed: 2 });
  const state = { items: {}, profile: { stage: 1, placement: { kana: true }, settings: { retention: 0.85, minutes: 15 } }, log: [] };
  const seen = {};
  function play(day, responder) {
    let now = T0 + day * DAY; const rng = M.rng.make('p' + day);
    const s = M.session.create(state, content, now, rng, { minutes: 15 });
    const first = {};
    for (let tr, i = 0; (tr = s.next(now)) && i < 400; i++) {
      const isFirst = tr.fmt !== 'study' && !first[tr.key];
      if (tr.fmt !== 'study') first[tr.key] = 1;
      const ok = tr.fmt === 'study' ? true : responder(tr, isFirst, day);
      now += 1500 + 1200;
      s.record({ id: tr.id, key: tr.key, correct: ok, near: false, diag: null, rtMs: 1500, hint: false, ctxId: tr.ctx.id, at: now });
      if (tr.fmt !== 'study') (seen[day] = seen[day] || {})[tr.key] = (seen[day][tr.key] || 0) + 1;
    }
  }
  const organic = () => Object.keys(state.items).filter((k) => M.organic.check(state.items[k], { type: 'tap' }).organic);
  return { content, state, play, organic, seen };
}

test('S1: a success after a same-day miss writes no success row; the next row bridges the time since that practice', () => {
  const P = player(40);
  for (let d = 0; d < 12; d++) P.play(d, () => true);
  const day = 12, dn = M.util.dayIndex(T0 + day * DAY, 0);
  const before = {};
  for (const k of Object.keys(P.state.items)) before[k] = P.state.items[k].succ.length;
  P.play(day, (tr, first) => !first); // the first attempt of the day fails, every retry succeeds
  const missed = Object.keys(P.seen[day] || {}).filter((k) => P.seen[day][k] >= 2);
  assert.ok(missed.length >= 5, 'retries happened: ' + missed.length);
  for (const k of missed) {
    const r = P.state.items[k];
    assert.ok(!r.succ.some((s) => M.util.dayIndex(s[0], 0) === dn), k + ': no success row on the day of the miss');
    assert.ok(!r.succ.length || r.miss > r.succ[r.succ.length - 1][0], k + ': the miss is newer than the last success row');
    assert.equal(M.organic.check(r, { type: 'tap' }).organic, false, k + ': not organic after a miss');
  }
  P.play(day + 1, () => true);
  const dn1 = dn + 1;
  for (const k of missed) {
    const r = P.state.items[k], row = r.succ.find((s) => M.util.dayIndex(s[0], 0) === dn1);
    if (row) assert.ok(row[1] < 1.1, k + ': the day-after success bridges about one day (' + row[1] + '), not the time since the old success');
  }
});

test('S1: only the first attempt of the day sets the row; later successes that day never replace its gap or RT', () => {
  const P = player(60);
  for (let d = 0; d < 2; d++) P.play(d, () => true);
  const day = 2, dn = M.util.dayIndex(T0 + day * DAY, 0);
  P.play(day, () => true);
  const twice = Object.keys(P.seen[day] || {}).filter((k) => P.seen[day][k] >= 2);
  assert.ok(twice.length >= 1, 'some item-facet came back twice in one day');
  for (const k of twice) {
    const rows = P.state.items[k].succ.filter((s) => M.util.dayIndex(s[0], 0) === dn);
    assert.equal(rows.length, 1, k + ': one row per day');
    const firstLog = P.state.log.find((e) => e.key === k && e.fmt !== 'study' && M.util.dayIndex(e.at, 0) === dn);
    assert.equal(rows[0][0], firstLog.at, k + ': the row is the first attempt of the day');
  }
});

test('S1: a learner whose first attempt of each day always fails writes no success rows and gains no organic items', () => {
  // The review harness let warm-phase first attempts succeed; those are real first-attempt recalls (after the fix 176 → 268
  // organic, before 271). Failing every first attempt isolates the retry path: before the fix 176 → 212, after it no change.
  const P = player(120);
  for (let d = 0; d < 25; d++) P.play(d, () => true);
  const o1 = P.organic().length, t2 = T0 + 25 * DAY;
  for (let d = 25; d < 40; d++) P.play(d, (tr, first) => !first);
  const o2 = P.organic(), rows = [];
  for (const k of Object.keys(P.state.items)) for (const r of P.state.items[k].succ) if (r[0] >= t2) rows.push(k);
  console.log('  [S1] organic after 25 perfect days', o1, '→ after 15 days of failed first attempts', o2.length);
  assert.deepEqual(rows, [], 'no success row is dated in the fail-first phase');
  assert.ok(o2.length <= o1, 'organic must not grow: ' + o1 + ' → ' + o2.length);
  assert.ok(o2.every((k) => !(P.state.items[k].miss >= t2)), 'no item missed in that phase counts as organic');
});
