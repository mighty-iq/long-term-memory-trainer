load('src/engine/organic.js'); load('src/engine/facets.js'); load('src/engine/elo.js'); load('src/engine/intake.js'); load('src/core/util.js'); load('src/engine/fsrs.js');
const O = M.organic;
const day = 86400000, T = Date.UTC(2026, 0, 1);
const good = () => ({ succ: [[T, 0, 'a', 2000, 0], [T + 8 * day, 8, 'b', 1900, 0], [T + 20 * day, 12, 'c', 1800, 0], [T + 40 * day, 20, 'd', 1700, 0]] });
test('organic when all four criteria hold', () => { const r = O.check(good()); assert.deepEqual([r.organic, r.why], [true, []]); });
test('gap under 7 days fails', () => { const g = good(); g.succ[3][1] = 3; const r = O.check(g); assert.equal(r.organic, false); assert.ok(r.why.some((w) => /gap/.test(w))); });
test('fewer than 3 contexts fails; contexts from ctxOk count too', () => {
  const g = good(); g.succ.forEach((s) => (s[2] = 'a')); assert.equal(O.check(g).organic, false);
  g.ctxOk = ['b', 'c']; assert.equal(O.check(g).organic, true);
});
test('a hint in the last 3 successes fails; an older hint does not', () => {
  let g = good(); g.succ[2][4] = 1; assert.equal(O.check(g).organic, false);
  g = good(); g.succ[0][4] = 1; assert.equal(O.check(g).organic, true);
});
test('slow RT fails: default 2.5 s for taps, 4 s for recall', () => {
  const g = good(); g.succ[3][3] = 2600; assert.equal(O.check(g).organic, false); assert.equal(O.check(g, { type: 'recall' }).organic, true);
  g.succ[3][3] = 4100; assert.equal(O.check(g, { type: 'recall' }).organic, false);
});
test('with >= 20 organic items the threshold is 1.5 x the running median', () => {
  const g = good(); g.succ[3][3] = 3000;
  assert.equal(O.check(g, { medianRt: 2000, nOrganic: 25 }).organic, true);   // limit 3000
  assert.equal(O.check(g, { medianRt: 1900, nOrganic: 25 }).organic, false);  // limit 2850
  assert.equal(O.check(g, { medianRt: 2000, nOrganic: 5 }).organic, false);   // not enough items: default 2500
});
test('no history is not organic; stats counts organic items', () => {
  assert.equal(O.check({}).organic, false); assert.equal(O.check({ succ: [] }).organic, false);
  const s = O.stats({ a: good(), b: good(), c: { succ: [] } }, 'tap');
  assert.equal(s.nOrganic, 2); assert.equal(s.medianRt, 1700);
});
test('facets: keys, siblings, opening rules, sibling spacing, credit', () => {
  const F = M.facets;
  assert.equal(F.key('w:0001', 'mean'), 'w:0001#mean'); assert.deepEqual(F.parse('w:0001#mean'), { itemId: 'w:0001', facet: 'mean' });
  assert.deepEqual(F.siblings('w:0001#mean').sort(), ['w:0001#form', 'w:0001#listen', 'w:0001#read']); assert.deepEqual(F.siblings('k:h:あ#kana'), []);
  const items = { 'w:1#mean': { fsrs: { S: 2.9 } } };
  assert.equal(F.canOpen('form', items, 'w:1'), false); items['w:1#mean'].fsrs.S = 3; assert.equal(F.canOpen('form', items, 'w:1'), true);
  assert.equal(F.canOpen('form', {}, 'w:9'), false); assert.equal(F.canOpen('mean', {}, 'w:9'), true);
  assert.equal(F.siblingOk(['w:1#mean', 'a#mean', 'b#mean', 'c#mean'], 'w:1#form'), false);
  assert.equal(F.siblingOk(['w:1#mean', 'a#mean', 'b#mean', 'c#mean', 'd#mean'], 'w:1#form'), true);
  assert.equal(F.siblingOk(['w:1#mean', 'a#mean'], 'w:1#mean'), true);
  const m = { 'w:1#mean': { fsrs: { last: 0 } } }; F.credit(m, 'w:1', 1000); assert.equal(m['w:1#mean'].fsrs.last, 300);
});
test('elo: probability, update direction and uncertainty decay, difficulty prior', () => {
  const E = M.elo;
  assert.equal(E.p(0, 0, 1), 0.5); assert.ok(Math.abs(E.p(0, 0, 4) - 0.625) < 1e-12); assert.ok(E.p(2, 0, 4) > E.p(0, 0, 4));
  const up = E.update(0, 0, true, 0, 4), dn = E.update(0, 0, false, 0, 4);
  assert.ok(up.theta > 0 && up.d < 0 && dn.theta < 0 && dn.d > 0);
  assert.ok(Math.abs(E.update(0, 0, true, 100, 4).theta) < Math.abs(up.theta));
  assert.ok(E.prior({ kana: 'ああああああ', kanji: ['x'] }) > E.prior({ kana: 'あい', loan: true }));
});
test('intake: bands, adjustment by next-day recall, cap by projected review minutes', () => {
  const I = M.intake;
  const beg = I.target({ beginner: true }, { minutes: 15 }), norm = I.target({ beginner: false }, { minutes: 15 });
  assert.ok(beg >= 5 && beg <= 8, beg); assert.ok(norm >= 8 && norm <= 12, norm);
  assert.ok(I.target({ beginner: false, nextDayRecall: 0.6, nextDayN: 20 }, { minutes: 15 }) < norm);
  assert.ok(I.target({ beginner: false, nextDayRecall: 0.9, nextDayN: 20 }, { minutes: 15 }) > norm);
  assert.equal(I.target({ beginner: false, nextDayRecall: 0.6, nextDayN: 3 }, { minutes: 15 }), norm);  // too few observations to act on
  assert.ok(I.target({ beginner: false }, { minutes: 5 }) < norm);
  assert.ok(I.target({ beginner: false, projMinPerDay: 7.4 }, { minutes: 15 }) <= 1);
  assert.equal(I.target({ beginner: false, projMinPerDay: 9 }, { minutes: 15 }), 0);
  assert.equal(I.target({ beginner: false }, { minutes: 15, maxNew: 3 }), 3);
});
