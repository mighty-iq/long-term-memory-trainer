// Stakes: scoring, runs in the core, calibration summary, forecasts across days.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/plan.js', 'src/engine/stakes.js']) load(f);
const S = M.stakes, DAY = 86400000, T0 = Date.UTC(2026, 0, 5, 18, 0, 0);

test('score = 1 - (conf - correct)^2 and is a proper rule: honest confidence maximises the expectation', () => {
  assert.equal(S.score(0.99, true), 1); assert.equal(S.score(0.99, false), 0.02); assert.equal(S.score(0.5, true), 0.75); assert.equal(S.score(0.5, false), 0.75);
  assert.equal(S.score(90, true), 0.99);
  for (const p of [0.5, 0.7, 0.9, 0.99]) {
    const ev = (c) => p * S.score(c, true) + (1 - p) * S.score(c, false);
    const best = S.CONF.reduce((b, c) => (ev(c) > ev(b) ? c : b), S.CONF[0]);
    assert.equal(best, p, 'true rate ' + p);
  }
});

function core(seed, nTrials) {
  const ctx = { rng: M.rng.make(seed), state: { items: {}, profile: {}, log: [] }, mode: 'guided' };
  const d = M.plan.inlines.stakes, st = d.prepare(ctx), out = [];
  for (let i = 0; i < nTrials; i++) {
    const t = { ex: i % 7 === 3 ? 'meet' : i % 5 === 0 ? 'kana' : 'recall', fmt: i % 7 === 3 ? 'study' : 'choice4', phase: 'review' };
    d.decorate(t, st); out.push(t);
  }
  return { out, st, d, ctx };
}
test('runs: 6-10 consecutive recall/kana trials marked stake, at most 2 per session, none before the 8th, never study trials', () => {
  for (let s = 0; s < 300; s++) {
    const { out } = core('stk' + s, 120), el = out.filter((t) => t.ex !== 'meet');
    const first = el.findIndex((t) => t.stake); assert.ok(first >= 7, 'first run starts after 8 eligible trials, got ' + first);
    assert.ok(out.every((t) => !(t.stake && t.ex === 'meet')));
    const runs = []; let cur = 0;
    el.forEach((t) => { if (t.stake) cur++; else if (cur) { runs.push(cur); cur = 0; } }); if (cur) runs.push(cur);
    assert.ok(runs.length >= 1 && runs.length <= 2, 'runs ' + runs.length); runs.forEach((r) => assert.ok(r >= 6 && r <= 10, 'run ' + r));
    el.filter((t) => t.stake).forEach((t) => assert.ok(t.stakeN >= 1 && t.stakeN <= t.stakeOf));
  }
});
test('a short session with fewer trials never leaves a half run; other modes do not register', () => {
  const { st } = core('short', 20); assert.ok(st.runs <= 1);
  assert.deepEqual(Object.keys(M.plan.inlines.stakes.modes).sort(), ['free', 'guided', 'stories']);
});
test('record: only stake trials with conf land in the bins; calibration reads over / under / well', () => {
  const state = { items: {}, profile: {}, log: [] };
  const rng = M.rng.make('cal'), d = M.plan.inlines.stakes, st = d.prepare({ rng, state, mode: 'guided' });
  const feed = (conf, rate, n) => { for (let i = 0; i < n; i++) d.record({ conf, correct: i / n < rate, at: T0 }, { stake: true }, st); };
  d.record({ conf: 0.9, correct: true, at: T0 }, { stake: false }, st); assert.equal(S.calibration(state).n, 0);
  feed(0.9, 0.6, 20); feed(0.5, 0.5, 10);
  let c = S.calibration(state); assert.equal(c.n, 30); assert.equal(c.read, 'over'); assert.ok(c.gap > 0.08);
  assert.deepEqual(c.bins.filter((b) => b.conf >= 50).map((b) => b.n), [10, 0, 20, 0]); assert.equal(c.bins.find((b) => b.conf === 90).rate, 0.6); assert.ok(/over-sure/.test(S.line(c)) && /90%/.test(S.line(c)));
  const st2 = { items: {}, profile: {}, log: [] }, s2 = d.prepare({ rng, state: st2, mode: 'guided' });
  for (let i = 0; i < 20; i++) d.record({ conf: 0.7, correct: i < 17, at: T0 }, { stake: true }, s2);
  assert.equal(S.calibration(st2).read, 'under'); assert.ok(/trust your recall/.test(S.line(S.calibration(st2))));
  const st3 = { items: {}, profile: {}, log: [] }, s3 = d.prepare({ rng, state: st3, mode: 'guided' });
  for (let i = 0; i < 20; i++) d.record({ conf: 0.7, correct: i < 14, at: T0 }, { stake: true }, s3);
  assert.equal(S.calibration(st3).read, 'well'); assert.equal(S.line(S.calibration({ profile: {}, log: [] })), null);
});
test('calibration from the log since a time (the session sheet)', () => {
  const log = [{ conf: 0.9, correct: true, at: T0 - 5 }, { conf: 0.9, correct: false, at: T0 + 1 }, { conf: 0.5, correct: true, at: T0 + 2 }, { conf: 0.7, correct: true, at: T0 + 3, ns: 1 }, { ex: 'forecast', conf: 0.5, correct: true, at: T0 + 4 }];
  const c = S.calibration({ log, profile: {} }, { since: T0 }); assert.equal(c.n, 2); assert.deepEqual(c.bins.filter((b) => b.conf >= 50).map((b) => b.n), [1, 0, 1, 0]); assert.equal(c.score, (0.75 + 0.19) / 2);
});

function dayLog(day, keys, tz) { return keys.map((k, i) => ({ id: 'a' + i, key: k, fmt: 'study', correct: true, at: T0 + day * DAY + i * 1000 })); }
test('forecast: asked once a day from three new items; result appears after the next review, scored against the actual share', () => {
  const state = { items: {}, profile: {}, log: dayLog(0, ['a#mean', 'b#mean', 'c#mean', 'd#mean'], 0) }, now0 = T0 + 600000;
  assert.deepEqual(S.newToday(state, now0, 0), ['a#mean', 'b#mean', 'c#mean', 'd#mean']);
  const seg = M.plan.segments.forecast; assert.equal(seg.eligible({ state, now: now0, tz: 0 }), 1);
  assert.equal(seg.eligible({ state: { items: {}, profile: {}, log: dayLog(0, ['a#mean', 'b#mean'], 0) }, now: now0, tz: 0 }), 0);
  const ctx = { state, now: now0, tz: 0, rng: M.rng.make('f'), mode: 'guided' }, src = seg.create(ctx, 20000);
  const t = src.next(); assert.equal(t.ex, 'forecast'); assert.equal(t.n, 4); assert.deepEqual(t.options, [0, 25, 50, 75, 100]); assert.equal(src.next(), null);
  src.record({ conf: 0.75, at: now0 }); assert.equal(seg.eligible(ctx), 0); assert.ok(/75%/.test(src.summary().lines[0]));
  assert.equal(S.forecastResult(state, T0 + DAY + 1000, 0), null, 'nothing reviewed yet');
  state.log.push({ key: 'a#mean', fmt: 'choice4', correct: true, at: T0 + DAY + 5000 });
  assert.equal(S.forecastResult(state, T0 + DAY + 9000, 0), null, 'a quarter reviewed is not enough');
  state.log.push({ key: 'b#mean', fmt: 'choice4', correct: false, at: T0 + DAY + 6000 }, { key: 'a#mean', fmt: 'choice4', correct: false, at: T0 + DAY + 7000 }, { key: 'c#mean', fmt: 'choice4', correct: true, at: T0 + 2 * DAY });
  const r = S.forecastResult(state, T0 + 2 * DAY + 9000, 0);
  assert.deepEqual([r.asked, r.reviewed, r.predicted, r.actual], [4, 3, 0.75, 0.667]); assert.equal(r.score, S.score(0.75, 0.667)); assert.ok(/expected 75% of 3 new items; you recalled 67%/.test(S.forecastLine(r)));
  assert.equal(S.forecastResult(state, T0 + 600000, 0), null, 'same day: not yet'); // forecasts from earlier days only
  const cup = seg.eligible({ state, now: now0, tz: 0, fixed: { seed: 1 } }); assert.equal(cup, 0);
});
test('forecast keeps a bounded history and respects the local day (timezone offset)', () => {
  const state = { items: {}, profile: {}, log: [] };
  for (let d = 0; d < 45; d++) S.recordForecast(state, T0 + d * DAY, 0, ['k#mean'], 0.5, T0 + d * DAY);
  assert.equal(Object.keys(state.profile.stakes.fc).length, S.params.fcKept);
  const late = Date.UTC(2026, 0, 5, 23, 30);   // 23:30 UTC is the next local day at UTC+2 (offset -120)
  assert.notEqual(M.util.dayIndex(late, 0), M.util.dayIndex(late, -120));
});

test('S5: the lowest confidence is the trial\'s own chance level; calibration reads guesses as guesses', () => {
  assert.deepEqual(S.levels(S.chanceOf({ options: [1, 2, 3, 4] })), [0.25, 0.5, 0.7, 0.9, 0.99]);
  assert.deepEqual(S.levels(S.chanceOf({ options: [1, 2] })), [0.5, 0.7, 0.9, 0.99]);
  assert.deepEqual(S.levels(S.chanceOf({ options: [1, 2, 3, 4, 5, 6] })), [0.17, 0.5, 0.7, 0.9, 0.99]);
  assert.deepEqual(S.levels(S.chanceOf({ fmt: 'type' })), [0.1, 0.5, 0.7, 0.9, 0.99]);
  // an honest guesser at 4 options (right 25% of the time, says 25%) is calibrated and not over-confident
  const st = { items: {}, profile: {}, log: [] };
  for (let i = 0; i < 40; i++) S.note(st, 0.25, i % 4 === 0, 1000 + i);
  const cal = S.calibration(st); assert.equal(cal.read, 'well'); assert.equal(cal.bins.find((b) => b.conf === 25).n, 40);
  assert.equal(S.binKey(0.1667), '17'); assert.equal(S.binKey(0.1), '10');
});
