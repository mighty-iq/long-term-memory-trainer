// Wayfinding (PLAN §3): every generated route is solved independently (10,000 routes over all levels), responders
// without memory stay near chance at the corner view, the ladder moves one dimension at a time, and the Weekly Cup's
// fixed form is the same on every device.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/wayfind.js']) load(f);
load('src/content/signs.js');
const W = M.wayfind, C = M.content, R = (s) => M.rng.make(String(s));
const SPECS = []; for (const t of W.DIMS.turns.steps) for (const e of W.DIMS.extra.steps) for (const d of W.DIMS.distract.steps) SPECS.push({ turns: t, extra: e, distract: d });
// independent solver: directions from the coordinates alone
function relDir(a, b, c) { const v1 = [b[0] - a[0], b[1] - a[1]], v2 = [c[0] - b[0], c[1] - b[1]]; const cr = v1[0] * v2[1] - v1[1] * v2[0], dot = v1[0] * v2[0] + v1[1] * v2[1]; return dot > 0 ? 'S' : cr > 0 ? 'R' : cr < 0 ? 'L' : 'B'; }
function solve(r) {
  const p = r.path, n = r.n, errs = [], k = (q) => q[0] + ',' + q[1];
  for (let i = 1; i < p.length; i++) if (Math.abs(p[i][0] - p[i - 1][0]) + Math.abs(p[i][1] - p[i - 1][1]) !== 1) errs.push('jump');
  if (new Set(p.map(k)).size !== p.length) errs.push('revisits');
  if (p.some((q) => q[0] < 0 || q[1] < 0 || q[0] >= n || q[1] >= n)) errs.push('outside');
  const turns = []; for (let i = 1; i < p.length - 1; i++) if (relDir(p[i - 1], p[i], p[i + 1]) !== 'S') turns.push(i);
  if (turns.length !== r.spec.turns) errs.push('turns ' + turns.length);
  if (p.length - 1 !== 2 * r.spec.turns + 1 + r.spec.extra) errs.push('length');
  const dec = r.decisions;
  for (const i of turns) if (!dec.some((d) => d.i === i)) errs.push('turn without a sign');
  if (dec.filter((d) => d.kind === 'pass').length !== Math.ceil(r.spec.turns / 2)) errs.push('passes');
  for (const d of dec) {
    const q = p[d.i];
    if (!(q[0] > 0 && q[1] > 0 && q[0] < n - 1 && q[1] < n - 1)) errs.push('decision on the edge');
    if (r.signs[k(q)] !== d.sign) errs.push('sign missing');
    if (relDir(p[d.i - 1], q, p[d.i + 1]) !== d.ans) errs.push('answer');
  }
  const ids = Object.values(r.signs).concat([r.goal]);
  if (new Set(ids).size !== ids.length) errs.push('sign twice');
  const onRoute = new Set(p.map(k));
  const off = Object.keys(r.signs).filter((x) => !onRoute.has(x));
  if (off.length !== r.spec.distract) errs.push('distractors ' + off.length);
  if (Object.keys(r.signs).filter((x) => onRoute.has(x)).length !== dec.length) errs.push('stray sign on the route');
  return errs;
}
test('10,000 routes over every level: valid walks, turns and passes at signed inner corners, one right way at each', () => {
  let bad = 0, first = null;
  for (let s = 0; s < 10000; s++) { const sp = SPECS[s % SPECS.length], r = W.route(R('w' + s), sp, C), e = solve(r); if (e.length) { bad++; first = first || e; } }
  assert.equal(bad, 0, JSON.stringify(first));
});
// The walk shows only the corner you stand at (its sign), never the map: a responder without memory has the sign and
// the order of corners. Constant, random and alternating guesses, and a strict memory responder that gives each sign the
// answer it had on an earlier route, must stay near chance. (With the whole map in view, map-reading guesses would
// beat chance, because routes must fit the town: M.wayfind.cheap measures it, and the walk never shows the map.)
function walkScore(routes, choose) {
  let ok = 0, n = 0; const mem = {};
  routes.forEach((r) => r.decisions.forEach((d, j) => { const c = choose(d, j, mem); if (c === d.ans) ok++; n++; mem[d.sign] = d.ans; }));
  return ok / n;
}
test('memoryless responders at the corner (straight, random, alternating, same answer as this sign had before) stay near chance', () => {
  const g = R('rr');
  const RESP = { straight: () => 'S', random: () => ['L', 'S', 'R'][g.int(3)], alt: (d, j) => (j % 2 ? 'L' : 'R'), signMemory: (d, j, mem) => mem[d.sign] || 'S' };
  for (const t of W.DIMS.turns.steps) {
    const routes = []; for (let s = 0; s < 600; s++) routes.push(W.route(R('walk' + t + s), { turns: t, extra: s % 3, distract: W.DIMS.distract.steps[s % 4] }, C));
    for (const name in RESP) { const m = walkScore(routes, RESP[name]); assert.ok(m < 0.42, name + ' at ' + t + ' turns: ' + m.toFixed(3)); }
  }
});
test('why the walk hides the map: with it in view, "head for the centre" would beat chance on short routes', () => {
  let c = 0, n = 0;
  for (let s = 0; s < 400; s++) { const x = W.cheap(W.route(R('ch' + s), { turns: 2, extra: s % 3, distract: 3 }, C)); c += x.centre; n += x.n; }
  assert.ok(c / n > 0.4, 'centre guess with the map ' + (c / n).toFixed(3));
});
test('the ladder: a good walk raises one dimension (in turn), a poor one lowers the last raised; nothing moves in between', () => {
  const st = { game: {} };
  const c1 = W.adapt(st, 1, 1), c2 = W.adapt(st, 0.9, 2), c3 = W.adapt(st, 0.6, 3), c4 = W.adapt(st, 0.3, 4);
  assert.deepEqual([c1.dim, c1.dir], ['turns', 1]);
  assert.deepEqual([c2.dim, c2.dir], ['distract', 1]);
  assert.equal(c3.dim, null);
  assert.deepEqual([c4.dim, c4.dir], ['distract', -1]);
  assert.deepEqual(st.game.wayfind.lv, { turns: 1, extra: 0, distract: 0, delay: 0 });
  for (let i = 0; i < 40; i++) W.adapt(st, 1, 10 + i);
  const top = st.game.wayfind.lv;
  for (const k in W.DIMS) assert.equal(top[k], W.DIMS[k].steps.length - 1, k + ' reaches its top');
  assert.ok(W.changeText({ dim: 'turns', dir: 1 }).indexOf('more turns') >= 0);
});
test('the segment: eligible after 20 known words; a fixed (Weekly Cup) form is identical everywhere and writes nothing', () => {
  assert.equal(W.eligible({ known: { words: 10 }, content: C }), 0);
  assert.equal(W.eligible({ known: { words: 30 }, content: C }), 1);
  const mk = () => { const st = { game: {}, flags: {} }; const s = W.create({ state: st, content: C, fixed: { seed: 'cup-2026-49', tier: 2 }, rng: R('dev' + Math.random()) }, 120000); const t = s.next(0, 0); return { st, t }; };
  const a = mk(), b = mk();
  assert.deepEqual(a.t.route.path, b.t.route.path);
  assert.deepEqual(a.st.game, {});
});
