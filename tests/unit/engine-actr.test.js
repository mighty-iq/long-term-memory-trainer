load('src/core/util.js'); load('src/engine/actr.js');
const A = M.actr, P = A.params;
const mk = (n, gap, a) => { const st = A.newState(a); for (let i = 0; i < n; i++) A.observe(st, 100 + i * gap, true, null); return st; };
test('parameters live in one exported object with the documented defaults', () => {
  for (const [k, v] of Object.entries({ c: 0.25, alpha0: 0.3, tau: -0.8, s: 0.25, F: 1.0, t0: 0.6, lookahead: 15, pThresh: 0.88 })) assert.equal(P[k], v, k);
});
test('activation decreases with time since the last encounter', () => {
  const st = mk(3, 10);
  let prev = Infinity; for (const dt of [1, 5, 20, 100, 1000, 10000]) { const m = A.activation(st.enc, 120 + dt); assert.ok(m < prev); prev = m; }
});
test('more encounters give higher activation; empty gives -Infinity and probability 0', () => {
  assert.ok(A.activation(mk(4, 10).enc, 200) > A.activation(mk(2, 10).enc, 200));
  assert.equal(A.activation([], 5), -Infinity); assert.equal(A.prob(-Infinity), 0);
});
test('probability rises with activation; 0.5 at threshold; RT falls with activation', () => {
  assert.ok(Math.abs(A.prob(P.tau) - 0.5) < 1e-12);
  assert.ok(A.prob(0.5) > A.prob(-0.5)); assert.ok(A.rtPred(0.5) < A.rtPred(-0.5));
  assert.ok(A.rtPred(1) > P.t0);
});
test('parameters are read from the p argument (not hard-coded)', () => {
  const st = mk(3, 10), p2 = Object.assign({}, P, { tau: 0 });
  assert.notEqual(A.prob(A.activation(st.enc, 140), P), A.prob(A.activation(st.enc, 140), p2));
  assert.notEqual(A.rtPred(0.2, P), A.rtPred(0.2, Object.assign({}, P, { F: 2 })));
});
test('alpha rises after a slow answer and after an error, falls after a fast answer', () => {
  const slow = mk(4, 12, 0.3); A.observe(slow, 180, true, 6.0); assert.ok(slow.alpha > 0.3, 'slow ' + slow.alpha);
  const wrong = mk(4, 12, 0.3); A.observe(wrong, 180, false, 3); assert.ok(wrong.alpha > 0.3, 'wrong ' + wrong.alpha);
  const fast = mk(4, 12, 0.3); A.observe(fast, 180, true, 0.65); assert.ok(fast.alpha < 0.3, 'fast ' + fast.alpha);
});
test('alpha moves at most 0.05 per observation and stays in [0.1, 0.8]', () => {
  const st = mk(4, 12, 0.3); const before = st.alpha; A.observe(st, 180, true, 60); assert.ok(st.alpha - before <= 0.05 + 1e-9);
  let hi = mk(4, 12, 0.79); for (let i = 0; i < 10; i++) A.observe(hi, 200 + i * 5, false, 3); assert.ok(hi.alpha <= 0.8 + 1e-12);
  let lo = mk(4, 12, 0.11); for (let i = 0; i < 10; i++) A.observe(lo, 200 + i * 5, true, 0.5); assert.ok(lo.alpha >= 0.1 - 1e-12);
});
test('a study presentation (no latency) never changes alpha', () => {
  const st = mk(5, 8, 0.4); A.observe(st, 300, true, null); assert.equal(st.alpha, 0.4);
});
test('projected probability looks ahead and is lower than the current probability', () => {
  const st = mk(3, 10); const now = 130;
  assert.ok(A.projected(st, now) < A.probNow(st, now));
  assert.equal(A.projected(st, now), A.prob(A.activation(st.enc, now + P.lookahead)));
});
test('records accept both [t,d] pairs and {t,d} objects', () => {
  assert.equal(A.activation([[10, 0.3]], 20), A.activation([{ t: 10, d: 0.3 }], 20));
});
