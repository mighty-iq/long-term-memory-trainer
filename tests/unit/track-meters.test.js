// Log rows get their district from the key (CONTRACTS-4 §3): the session meters read Japanese rows unless a track is
// named; another district's rows count whichever segment dealt them.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js',
  'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js',
  'src/engine/session.js', 'src/engine/plan.js', 'src/engine/track.js', 'src/engine/meters-log.js']) load(f);
const L = M.metersLog, T0 = Date.UTC(2026, 0, 5, 18);
const row = (sid, n, key, extra) => Object.assign({ id: sid + '-' + n, key, fac: key.slice(key.lastIndexOf('#') + 1), fmt: 'choice4', phase: 'review', correct: true, rtMs: 1500 + n, at: T0 + n * 1000 }, extra || {});

test('track meters: Japanese series read Japanese rows only; a named district reads its own', () => {
  const log = [
    row('s1', 1, 'w:0001#mean'), row('s1', 2, 'w:0002#mean', { fmt: 'study' }), row('s1', 3, 'mat/d1.i1#cz', { seg: 'shelf' }),
    row('s1', 4, 'wfw/l1#vb', { seg: 'wfw', fmt: 'wfw' }), row('s1', 5, 's:00001#vb', { seg: 'wfw', fmt: 'wfw' }), row('s1', 6, 'mat/d1.i2#rv', { seg: 'shelf' }),
    row('s2', 7, 'k:h:あ#kana'), row('s2', 8, 'mat/d1.i1#cz', { seg: 'shelf', fmt: 'type' }), row('s2', 9, 'twins:x', { seg: 'twins' })
  ];
  const ja = L.groups(log);
  assert.deepEqual(ja.map((g) => [g.sid, g.es.map((e) => e.key)]), [['s1', ['w:0001#mean', 'w:0002#mean']], ['s2', ['k:h:あ#kana']]]);
  const mat = L.groups(log, 'mat');
  assert.deepEqual(mat.map((g) => [g.sid, g.es.length]), [['s1', 2], ['s2', 1]]);
  assert.deepEqual(L.groups(log, 'wfw').map((g) => g.es.map((e) => e.key)), [['wfw/l1#vb', 's:00001#vb']], 'Word for word reads its Japanese passages too');
  assert.equal(L.fmtMedians(log, 'mat').type, undefined, 'fewer than five rows of a format: no median of its own');
  assert.ok(L.fmtMedians(log)._all < 1510, 'Japanese medians from Japanese rows');
});
