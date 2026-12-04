load('src/core/util.js'); load('src/core/rng.js'); load('src/engine/fsrs.js');
const F = M.fsrs;
test('21 default weights', () => assert.equal(F.W.length, 21));
test('R(S,S) = 0.9 and interval(S,0.9) = S', () => {
  for (const S of [0.1, 1, 2.3, 10, 100, 1000]) { assert.ok(Math.abs(F.R(S, S) - 0.9) < 1e-9); assert.ok(Math.abs(F.interval(S, 0.9) - S) < 1e-9 * Math.max(1, S)); }
});
test('R is 1 at t=0, decreasing in t, interval grows with S and with lower retention', () => {
  assert.equal(F.R(0, 5), 1);
  let prev = 1; for (let t = 1; t < 50; t += 3) { const r = F.R(t, 5); assert.ok(r < prev); prev = r; }
  assert.ok(F.interval(10, 0.8) > F.interval(10, 0.9)); assert.ok(F.interval(20, 0.9) > F.interval(10, 0.9));
});
test('initial stability and difficulty per grade', () => {
  assert.equal(F.init(3).S, F.W[2]); assert.equal(F.init(1).S, F.W[0]);
  assert.ok(F.init(1).D > F.init(4).D);
  for (const G of [1, 2, 3, 4]) { const d = F.init(G).D; assert.ok(d >= 1 && d <= 10); }
});
test('recall never lowers stability; hard < good < easy gain', () => {
  for (const S of [0.3, 1, 5, 30, 200]) for (const D of [1, 3, 5, 8, 10]) for (const t of [0, 0.5, 1, 5, 30, 200]) {
    const g = [2, 3, 4].map((G) => F.next({ S, D }, G, t).S);
    for (const x of g) assert.ok(x >= S - 1e-12, `S=${S} D=${D} t=${t} -> ${x}`);
    assert.ok(g[0] <= g[1] && g[1] <= g[2]);
  }
});
test('lapse stability is capped at the old stability and positive', () => {
  for (const S of [0.2, 1, 5, 30, 200, 3000]) for (const D of [1, 5, 10]) for (const t of [0.1, 1, 10, 100]) {
    const s2 = F.next({ S, D }, 1, t).S; assert.ok(s2 <= S + 1e-12 && s2 > 0);
  }
});
test('difficulty stays in [1,10] under long random grade sequences; easy lowers, again raises', () => {
  const r = M.rng.make('d'); let st = F.init(3);
  for (let i = 0; i < 2000; i++) { st = F.next(st, 1 + r.int(4), r.next() * 20); assert.ok(st.D >= 1 && st.D <= 10 && st.S > 0 && isFinite(st.S)); }
  const a = F.next({ S: 5, D: 5 }, 1, 5), e = F.next({ S: 5, D: 5 }, 4, 5);
  assert.ok(a.D > 5 && e.D < 5);
});
test('lower retrievability at review gives a larger gain (spacing effect)', () => {
  assert.ok(F.next({ S: 5, D: 5 }, 3, 20).S > F.next({ S: 5, D: 5 }, 3, 1).S);
});
test('review() builds and updates records', () => {
  const day = 86400000, t0 = Date.UTC(2026, 0, 1);
  let f = F.review(null, 3, t0);
  assert.deepEqual([f.reps, f.lapses, f.last], [1, 0, t0]);
  const f2 = F.review(f, 1, t0 + 3 * day); assert.equal(f2.reps, 2); assert.equal(f2.lapses, 1); assert.ok(f2.S <= f.S);
  const f3 = F.review(f2, 3, t0 + 4 * day); assert.equal(f3.lapses, 1);
});
test('grade mapping: wrong 1, slow/near/hint 2, right 3, fast and confident 4', () => {
  const ref = { medianRt: 2000 };
  assert.equal(F.grade({ correct: false, rtMs: 500 }, ref), 1);
  assert.equal(F.grade({ correct: true, rtMs: 5200 }, ref), 2);
  assert.equal(F.grade({ correct: true, rtMs: 1500, near: true }, ref), 2);
  assert.equal(F.grade({ correct: true, rtMs: 1500, hint: true }, ref), 2);
  assert.equal(F.grade({ correct: true, rtMs: 2000 }, ref), 3);
  assert.equal(F.grade({ correct: true, rtMs: 1000 }, ref), 4);
  assert.equal(F.grade({ correct: true, rtMs: 1000, conf: 0.5 }, ref), 3);
  assert.equal(F.grade({ correct: true, rtMs: 1000, conf: 0.95 }, ref), 4);
});
