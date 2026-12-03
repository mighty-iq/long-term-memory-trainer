load('src/core/util.js'); load('src/core/rng.js'); load('src/engine/ladder.js');
const L = M.ladder;
// Responder: success probability from a latent ability and the two dimensions' levels (plus 1/k guessing).
function run(ability, n, seed, facet) {
  const rng = M.rng.make(seed), sk = L.make(facet || 'mean'), res = [], lv = [];
  for (let i = 0; i < n; i++) {
    const u = L.pick(sk, rng), li = u.lvl.fmt, lc = u.lvl.ctx;
    const p = 1 / (1 + Math.exp(-(ability - 0.8 * li - 0.7 * lc)));
    const k = L.nOptions(u.fmt) || 1, pc = 1 / k + (1 - 1 / k) * p;
    const ok = rng.next() < pc; L.update(sk, ok, u); res.push(ok ? 1 : 0); lv.push(sk.fmt + sk.ctx);
  }
  return { sk, res, lv };
}
const rate = (a) => a.reduce((x, y) => x + y, 0) / a.length;
test('success stays near the band for abilities from low to high', () => {
  for (const ab of [0, 1, 2, 3]) {
    const r = run(ab, 4000, 'a' + ab); const s = rate(r.res.slice(1000));
    assert.ok(s > 0.6 && s < 0.9, `ability ${ab}: success ${s.toFixed(3)}`);
  }
});
test('higher ability ends higher on the ladder; it never leaves the allowed range', () => {
  const lo = run(0, 3000, 'b'), hi = run(4, 3000, 'b');
  assert.ok(rate(hi.lv.slice(500)) > rate(lo.lv.slice(500)));
  for (const r of [lo, hi]) { assert.ok(r.sk.fmt >= 0 && r.sk.fmt <= r.sk.fmts.length - 1); assert.ok(r.sk.ctx >= 0 && r.sk.ctx <= 3); }
});
test('one dimension steps at a time, and the event says which and why', () => {
  const sk = L.make('mean'); let ev = null;
  for (let i = 0; i < 10; i++) ev = L.update(sk, true) || ev;
  assert.ok(ev && ev.dim && ev.dir === 1 && /above/.test(ev.reason));
  assert.equal(sk.fmt + sk.ctx, 1);
  const first = ev.dim; ev = null;
  for (let i = 0; i < 10; i++) ev = L.update(sk, true) || ev;
  assert.notEqual(ev.dim, first); assert.equal(sk.fmt + sk.ctx, 2);
  for (let i = 0; i < 10; i++) ev = L.update(sk, false) || ev;
  assert.equal(ev.dir, -1); assert.equal(sk.fmt + sk.ctx, 1);
});
test('a ceiling is reported, not silently ignored; the floor holds', () => {
  const sk = L.make('mean'); let ceil = false;
  for (let i = 0; i < 400; i++) { const e = L.update(sk, true); if (e && e.ceiling) ceil = true; }
  assert.ok(ceil); assert.equal(sk.fmt, sk.fmts.length - 1); assert.equal(sk.ctx, 3);
  const f = L.make('kana'); for (let i = 0; i < 100; i++) L.update(f, false); assert.equal(f.fmt + f.ctx, 0);
});
test('exploration trials do not move the window', () => {
  const sk = L.make('mean'); for (let i = 0; i < 30; i++) L.update(sk, true, { frontier: false });
  assert.equal(sk.fmt + sk.ctx, 0); assert.equal(sk.win.length, 0);
});
test('pick returns a format of the skill and a context distance in 0..3; kana ladder offers 2/4/6 options then typing', () => {
  const rng = M.rng.make(1), sk = L.make('kana');
  for (let i = 0; i < 100; i++) { const u = L.pick(sk, rng); assert.ok(sk.fmts.includes(u.fmt)); assert.ok(u.ctxDist >= 0 && u.ctxDist <= 3); }
  assert.deepEqual(sk.fmts, ['choice2', 'choice4', 'choice6', 'type']); assert.equal(L.nOptions('choice6'), 6); assert.equal(L.nOptions('type'), 0);
});
