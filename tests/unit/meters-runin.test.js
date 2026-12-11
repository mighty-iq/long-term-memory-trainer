// Meters' "sessions to go" (review S14): while a baseline builds, the count includes the run-in sessions not yet played
// (the first sessions hold no reviews yet), so a player who has played none or one sees the true number, and the count
// falls by exactly one with every session from the very first.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/actr.js', 'src/engine/organic.js', 'src/engine/glyphs.js', 'src/engine/lures.js',
  'src/engine/probe-tasks.js', 'src/engine/probes.js', 'src/engine/meters-log.js', 'src/engine/meters-stats.js', 'src/engine/meters.js']) load(f);

test('near meter: sessions to go = run-in + baseline + first current window, falling by one per session', () => {
  const P = M.metersStats.params, full = P.skip + P.kB + P.minC, st = { profile: { id: 'x' }, sessions: [], log: [], items: {}, probes: {}, game: {} };
  const rows = [], seen = [];
  for (let n = 0; n < P.skip + P.kB; n++) {
    const L = M.meters.look(st, rows, {});
    seen.push(L.parts.n1d.sessionsToClear);
    assert.equal(L.parts.n1d.building, true, 'building after ' + n);
    assert.equal(L.parts.n1d.sessionsToClear, full - n, 'after ' + n + ' sessions');
    // the near meter's count is the soonest of its parts: here the same (review S14's example: 12 after the first)
    assert.equal(L.near.sessionsToClear, full - n, 'near after ' + n + ' sessions');
    rows.push({ n1: { nd: 0.5 + 0.05 * Math.sin(n) }, orgN: 3 });
  }
  assert.equal(seen[0], full, 'a new player: ' + seen[0]);
  // the came-back-by-itself parts have no rows before 20 items come back by themselves: no count, a plain sentence
  const org = M.meters.look(st, [], {}).parts.orgL;
  assert.equal(org.sessionsToClear, null);
  assert.equal(M.meters.sentence(org), 'Building your baseline: it starts once 20 items come back by themselves.');
  // from 20 on (or a v1 row without the count), each session can add a row and they count as before, with no run-in
  for (const orgN of [24, undefined]) {
    const o2 = M.meters.look(st, [{ n1: { nd: 0.5 }, orgN }], {}).parts.orgL;
    assert.equal(o2.sessionsToClear, P.kB + P.minC, 'orgN ' + orgN);
  }
});

test('mid meter, never-seen contexts: sessions to go = run-in + baseline + the current window\'s first items, falling by one per session', () => {
  const P = M.metersStats.params, st = { profile: { id: 'x' }, sessions: [], log: [], items: {}, probes: {}, game: {} };
  const rows = [], per = 2, first = Math.ceil(10 / per);
  for (let n = 0; n <= P.skip + P.kB + 2; n++) {
    const c = M.meters.look(st, rows, {}).parts.cti, left = P.skip + P.kB + first - n;
    // fix round 2: a new player read "about 5 more sessions" while the current window opens only after the baseline
    assert.equal(c.sessionsToClear, left, 'after ' + n + ' sessions');
    assert.equal(!!c.building, n < P.skip + P.kB, 'building after ' + n);
    rows.push({ n1: { nd: 0.5 }, orgN: 3, cti: { nov: [per, 1], fam: [6, 5] } });
  }
  assert.equal(M.meters.look(st, [], {}).parts.cti.sessionsToClear, 15);
});
