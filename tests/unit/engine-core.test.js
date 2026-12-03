load('src/core/util.js'); load('src/core/rng.js');
test('rng is deterministic per seed and differs between seeds', () => {
  const a = M.rng.make('x'), b = M.rng.make('x'), c = M.rng.make('y');
  const sa = Array.from({ length: 20 }, () => a.next()), sb = Array.from({ length: 20 }, () => b.next()), sc = Array.from({ length: 20 }, () => c.next());
  assert.deepEqual(sa, sb); assert.notDeepEqual(sa, sc);
  assert.ok(sa.every((x) => x >= 0 && x < 1));
});
test('rng int, pick, shuffle (copy), fork', () => {
  const r = M.rng.make(7);
  for (let i = 0; i < 500; i++) { const v = r.int(6); assert.ok(v >= 0 && v < 6 && Number.isInteger(v)); }
  const arr = [1, 2, 3, 4, 5, 6, 7, 8], sh = r.shuffle(arr);
  assert.deepEqual(arr, [1, 2, 3, 4, 5, 6, 7, 8]); assert.deepEqual(sh.slice().sort((x, y) => x - y), arr);
  assert.ok(arr.includes(r.pick(arr)));
  assert.deepEqual(M.rng.make('a').fork('b').next(), M.rng.make('a').fork('b').next());
  assert.notEqual(M.rng.make('a').fork('b').next(), M.rng.make('a').fork('c').next());
});
test('rng looks uniform', () => {
  const r = M.rng.make('u'), bins = new Array(10).fill(0);
  for (let i = 0; i < 20000; i++) bins[Math.floor(r.next() * 10)]++;
  assert.ok(bins.every((b) => b > 1800 && b < 2200), bins.join(','));
});
test('util basics', () => {
  const u = M.util;
  assert.equal(u.clamp(5, 0, 3), 3); assert.equal(u.mean([1, 2, 3]), 2); assert.equal(u.median([3, 1, 2]), 2); assert.equal(u.median([1, 2, 3, 4]), 2.5);
  assert.ok(Math.abs(u.sd([2, 4, 4, 4, 5, 5, 7, 9]) - 2.138) < 0.01);
  assert.equal(u.hash('abc'), u.hash('abc')); assert.notEqual(u.hash('abc'), u.hash('abd'));
  assert.equal(u.uid(M.rng.make(1)).length, 12);
});
test('dayIndex follows the local day (getTimezoneOffset convention)', () => {
  const t = Date.UTC(2026, 0, 5, 23, 30);
  assert.equal(M.util.dayIndex(t, 0) + 1, M.util.dayIndex(t, -60));   // UTC+1: already the next local day
  assert.equal(M.util.dayIndex(t, 0), M.util.dayIndex(t, 300));       // UTC-5
});
