// Waits said as numbers (fix round 3, fp3-ret: a returner read "the first reading comes in about 329 sessions"): a wait
// is said as a number only within the caps (M.metersStats.params.waitMax sessions or checks, waitMaxDays days); past
// them the sentence says what the reading needs. A measure's count of sessions to go is scaled by how many of the
// latest sessions added a value to it, and waits (idle) when none did: the veteran seed's review-only sessions (no new
// words) kept "about 3 sessions" on screen for as long as they lasted.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/organic.js', 'src/engine/glyphs.js', 'src/engine/lures.js',
  'src/engine/probe-tasks.js', 'src/engine/probes.js', 'src/engine/meters-log.js', 'src/engine/meters-stats.js', 'src/engine/meters.js', 'src/engine/measure.js']) load(f);
const P = M.metersStats.params, MS = M.measure;
const numbers = (t) => (String(t).match(/\d+/g) || []).map(Number);

test('caps: waits up to the caps are said, past them they are not', () => {
  assert.equal(P.waitMax, 20); assert.equal(P.waitMaxDays, 28);
  assert.equal(M.meters.waitShown(3), true); assert.equal(M.meters.waitShown(P.waitMax), true);
  assert.equal(M.meters.waitShown(P.waitMax + 1), false); assert.equal(M.meters.waitShown(329), false);
  assert.equal(M.meters.waitShown(null), false); assert.equal(M.meters.waitShown(Infinity), false);
  assert.equal(M.meters.waitShown(28, 'days'), true); assert.equal(M.meters.waitShown(29, 'days'), false);
});

test('the windows projection of a small difference can run to hundreds of sessions (the fp3-ret case)', () => {
  // eight baseline sessions, one current session a little better than their mean: the interval's floor is the
  // baseline window's own uncertainty, so the projected wait is long or never
  const b = [0.1, -0.2, 0.05, 0.3, -0.25, 0.15, -0.1, -0.05], waits = [];
  for (const c of [0.12, 0.125, 0.13, 0.2]) waits.push(M.metersStats.compare(b, [c], { series: true, infl: 1 }).sessionsToClear);
  assert.ok(waits[0] > 100 && waits[0] <= P.horizon, 'hundreds of sessions: ' + waits);
  assert.ok(waits.filter((x) => x != null && x > P.waitMax).length >= 2, 'past the cap: ' + waits);
  assert.ok(waits[3] != null && waits[3] <= P.waitMax, 'a clear difference reads soon: ' + waits);
});

test('sentence: past the cap it says what the reading needs, never the number', () => {
  const s329 = M.meters.sentence({ read: 'unclear', sessionsToClear: 329, diff: 0.4, s: 1 });
  assert.ok(!/329/.test(s329), s329); assert.ok(/ups and downs/.test(s329) && /needs a bigger one/.test(s329), s329);
  const s5 = M.meters.sentence({ read: 'unclear', sessionsToClear: 5, diff: 0.4, s: 1 });
  assert.ok(/about 5 more sessions/.test(s5), s5);
  assert.ok(/about 1 more session until/.test(M.meters.sentence({ read: 'unclear', sessionsToClear: 1, diff: 0.4, s: 1 })));
  const b30 = M.meters.sentence({ read: 'unclear', building: true, sessionsToClear: 30 });
  assert.ok(!/30/.test(b30) && /Building your baseline/.test(b30), b30);
  assert.ok(/Building your baseline: 1 more session with/.test(M.meters.sentence({ read: 'unclear', building: true, sessionsToClear: 1 })));
  const idle = M.meters.sentence({ read: 'unclear', idle: true, sessionsToClear: null });
  assert.ok(/Waiting for sessions that add to this measure/.test(idle), idle);
  // no data and no wait: as before
  assert.equal(M.meters.sentence({ read: 'unclear', sessionsToClear: null }), 'Unclear so far: not enough data yet.');
});

test('sessions to go scale with how many of the latest sessions added a value; none of them: idle', () => {
  const st = { profile: { id: 'x' }, sessions: [], log: [], items: {}, probes: {}, game: {} };
  const row = (v) => ({ n1: { nd: v }, orgN: 3 });
  // a full baseline (run-in 2 + 8 sessions with a value), then 6 review-only sessions (no new words: no value)
  const rows = [row(0.5), row(0.5)];
  for (let i = 0; i < P.kB; i++) rows.push(row(0.5 + 0.05 * Math.sin(i)));
  const before = M.meters.look(st, rows, {}).parts.n1d;
  assert.equal(before.sessionsToClear, P.minC, 'every session added one so far: ' + before.sessionsToClear);
  const quiet = rows.concat([row(null), row(null), row(null), row(null), row(null), row(null)]);
  const after = M.meters.look(st, quiet, {}).parts.n1d;
  assert.ok(after.sessionsToClear > P.minC, 'scaled up: ' + after.sessionsToClear);
  assert.equal(after.sessionsToClear, Math.ceil(P.minC * 10 / 4), 'four of the latest ten added one');
  // ten review-only sessions in a row: none of the latest added one, so no count at all
  const idle = M.meters.look(st, quiet.concat([row(null), row(null), row(null), row(null)]), {}).parts.n1d;
  assert.equal(idle.sessionsToClear, null); assert.equal(idle.idle, true);
  assert.ok(/Waiting for sessions/.test(M.meters.sentence(idle)));
});

test('readout copy: set-aside checks and days past the caps are not said as numbers; the pointer to the readout for one player', () => {
  const kept = MS.COPY.keptText({ read: 'unclear', trained: 0.8, held: 0.7, nT: 12, nH: 6, lo: -0.2, hi: 0.35, eta: 45 });
  assert.ok(!/45/.test(kept) && /each set-aside check sharpens it/.test(kept), kept);
  const keptSoon = MS.COPY.keptText({ read: 'unclear', trained: 0.8, held: 0.7, nT: 12, nH: 6, lo: -0.2, hi: 0.35, eta: 4 });
  assert.ok(/about 4 more set-aside checks can tell/.test(keptSoon), keptSoon);
  const far = MS.COPY.keepText({ read: 'unclear', bound: 12, sessionsTo10: 240, eta: 350 });
  assert.ok(!/350|240/.test(far), far); assert.ok(/Kept because you trained/.test(far) && /pooled exports/.test(far), far);
  const none = MS.COPY.keepText({ read: 'unclear', bound: 12, sessionsTo10: null, eta: null });
  assert.ok(/Kept because you trained/.test(none), none);
  const near = MS.COPY.keepText({ read: 'unclear', bound: 12, sessionsTo10: 14, eta: 20 });
  assert.ok(/in about 20 more days/.test(near), near);
  assert.ok(/about 6 more days/.test(MS.COPY.keepWait(6)));
  assert.ok(!numbers(MS.COPY.keepWait(40)).length, MS.COPY.keepWait(40));
});
