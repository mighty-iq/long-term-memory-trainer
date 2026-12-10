// The block-wrap experiment (src/engine/experiments.js; CONTRACTS-3 §3): arms per block, next-day first-attempt outcomes
// from the log, contamination excluded, the v1 reveal rule, and the words of the reveal.
for (const f of ['src/core/util.js', 'src/engine/fsrs.js', 'src/engine/organic.js', 'src/engine/game.js', 'src/engine/experiments.js']) load(f);
const X = M.experiments, DAY = 86400000, T0 = Date.UTC(2026, 11, 14, 18, 0, 0), d0 = M.util.dayIndex(T0, 0);
const fresh = () => ({ profile: { id: 'abc', settings: { experiments: true } }, items: {}, log: [], game: {} });
const sum = (keys) => ({ scored: keys.length, right: keys.length, keys, ids: [] });

test('arms: about half pause, stable per block, recorded with the block day and keys; off, revealed or past the window: the default', () => {
  const st = fresh();
  let pause = 0;
  for (let i = 0; i < 200; i++) { const a = X.wrapArm(st, 'b' + i, sum(['w:000' + (i % 9) + '#mean']), T0, 0); if (a === 'pause') pause++; assert.ok(a === 'wrap' || a === 'pause'); }
  assert.ok(pause > 70 && pause < 130, 'about half: ' + pause);
  assert.equal(X.wrapArm(st, 'b7', sum([]), T0 + 5000, 0), st.game.v11.wrapArm.b7, 'stable');
  assert.deepEqual(st.game.v11.wrapKeys.b0, [d0, ['w:0000#mean']]);
  assert.equal(st.game.v11.wxStart, d0);
  // past the 28-day window: no new arms
  assert.equal(X.wrapArm(st, 'late', sum(['w:1#mean']), T0 + 28 * DAY, 0), 'wrap');
  assert.equal(st.game.v11.wrapArm.late, undefined);
  const off = fresh(); off.profile.settings.experiments = false;
  assert.equal(X.wrapArm(off, 'b1', sum(['w:1#mean']), T0, 0), 'wrap'); assert.ok(!off.game.v11 || !off.game.v11.wrapArm.b1);
  const won = fresh(); won.game.xp = { revealed: { wx: T0 }, winner: { wx: 'pause' } };
  assert.equal(X.wrapArm(won, 'b1', sum(['w:1#mean']), T0, 0), 'pause');
});

test('outcomes: the first scored attempt on a later day within three days; items that met both arms that day count for neither', () => {
  const st = fresh(), v = M.game.block(st);
  v.wxStart = d0;
  v.wrapArm = { A: 'wrap', B: 'pause', C: 'wrap' };
  v.wrapKeys = { A: [d0, ['w:1#mean', 'w:2#mean', 'w:3#mean', 'w:9#mean']], B: [d0, ['w:4#mean', 'w:5#mean', 'w:9#mean']], C: [d0 + 1, ['w:6#mean']] };
  const row = (key, at, correct, extra) => st.log.push(Object.assign({ id: 's-' + st.log.length, key, fac: 'mean', fmt: 'choice4', correct, at }, extra || {}));
  row('w:1#mean', T0 + DAY, true); row('w:1#mean', T0 + DAY + 60000, false);   // first attempt counts: right
  row('w:2#mean', T0 + DAY, false, { idk: 1 });                               // IDK = not right
  row('w:3#mean', T0 + 5 * DAY, true);                                        // outside the window: no outcome
  row('w:4#mean', T0 + 2 * DAY, true);
  row('w:5#mean', T0 + DAY, true, { fmt: 'study' }); row('w:5#mean', T0 + DAY + 1000, false);
  row('w:9#mean', T0 + DAY, true);                                            // in a wrap and a pause block that day
  row('w:6#mean', T0 + 2 * DAY, true);
  assert.equal(X.harvestWrap(st, T0 + 3 * DAY, 0), 0, 'the window is still open');
  assert.equal(X.harvestWrap(st, T0 + 4 * DAY, 0), 2, 'day d0 closes');
  assert.deepEqual(v.wrapOut.A, [2, 1]); assert.deepEqual(v.wrapOut.B, [2, 1]);
  assert.ok(!v.wrapKeys.A && !v.wrapKeys.B && v.wrapKeys.C);
  const t = X.wrapTally(st);
  assert.deepEqual([t.wrap.n, t.wrap.ok, t.wrap.wait, t.pause.n, t.pause.ok], [2, 1, 1, 2, 1]);
  // through M.game.sync (tz passed by the shell)
  M.game.sync(st, T0 + 6 * DAY, { tz: 0 });
  assert.deepEqual(v.wrapOut.C, [1, 1]);
});

test('status and reveal: hidden until 6 a side; the celebration stays unless the pause wins clearly (20 a side, p < .05); plain words', () => {
  const mk = (wrapOk, wrapN, pauseOk, pauseN) => {
    const st = fresh(), v = M.game.block(st);
    v.wxStart = d0; v.wrapArm = { a: 'wrap', b: 'pause' }; v.wrapOut = { a: [wrapN, wrapOk], b: [pauseN, pauseOk] };
    return st;
  };
  assert.equal(X.status(fresh(), T0, 0).wx.phase, 'off');
  const few = X.status(mk(3, 4, 1, 4), T0 + 30 * DAY, 0).wx;
  assert.equal(few.result, null);
  const tie = mk(30, 40, 29, 40), st1 = X.status(tie, T0 + 30 * DAY, 0).wx;
  assert.equal(st1.phase, 'ready'); assert.equal(st1.result.winner, 'wrap');
  assert.ok(/keep their celebrations/.test(X.text('wx', st1)));
  const pauseWins = mk(14, 40, 30, 40), st2 = X.status(pauseWins, T0 + 30 * DAY, 0).wx;
  assert.equal(st2.result.winner, 'pause');
  const r = X.reveal(pauseWins, 'wx', T0 + 30 * DAY, 0);
  assert.equal(r.phase, 'revealed'); assert.equal(pauseWins.game.xp.winner.wx, 'pause');
  assert.ok(/quiet pause won clearly/.test(X.text('wx', r)));
  assert.equal(X.wrapArm(pauseWins, 'new', sum(['w:1#mean']), T0 + 31 * DAY, 0), 'pause', 'after the reveal every block takes the winner');
  const lean = mk(20, 40, 26, 40), st3 = X.status(lean, T0 + 30 * DAY, 0).wx;
  assert.equal(st3.result.winner, 'wrap'); assert.ok(/could still be chance/.test(X.text('wx', st3)));
  assert.ok(X.LABELS.wx.name && X.LABELS.sp.ready && X.LABELS.sc.running);
  // the old experiments keep their entries
  const all = X.status(tie, T0, 0); assert.ok(all.sp && all.sc && all.wx);
});
