// The block-wrap experiment (src/engine/experiments.js; CONTRACTS-3 §3; review round 1 S2–S4, S9): arms per block, block
// outcomes from the log (next scored attempt on a later day, up to three days on), blocks cut short left out, a one-sided
// permutation test on block means, ready only with 20 blocks a side, and the words of the reveal.
for (const f of ['src/core/util.js', 'src/engine/fsrs.js', 'src/engine/organic.js', 'src/engine/game.js', 'src/engine/experiments.js']) load(f);
const X = M.experiments, DAY = 86400000, T0 = Date.UTC(2026, 11, 14, 18, 0, 0), d0 = M.util.dayIndex(T0, 0);
const fresh = () => ({ profile: { id: 'abc', settings: { experiments: true } }, items: {}, log: [], game: {} });
const sum = (keys) => ({ scored: keys.length, right: keys.length, keys, ids: [] });

test('arms: about half pause, stable per block, recorded with the day and keys; no day limit; off or revealed: the default or the winner', () => {
  const st = fresh();
  let pause = 0;
  for (let i = 0; i < 200; i++) { const a = X.wrapArm(st, 'b' + i, sum(['w:000' + (i % 9) + '#mean']), T0, 0); if (a === 'pause') pause++; assert.ok(a === 'wrap' || a === 'pause'); }
  assert.ok(pause > 70 && pause < 130, 'about half: ' + pause);
  assert.equal(X.wrapArm(st, 'b7', sum([]), T0 + 5000, 0), st.game.v11.wrapArm.b7, 'stable');
  assert.deepEqual(st.game.v11.wrapKeys.b0, [d0, ['w:0000#mean'], '']);
  assert.equal(st.game.v11.wxStart, d0);
  // elapsed days never stop the experiment: arms are still assigned 40 days on
  const late = X.wrapArm(st, 'late', sum(['w:1#mean']), T0 + 40 * DAY, 0);
  assert.equal(st.game.v11.wrapArm.late, late);
  const off = fresh(); off.profile.settings.experiments = false;
  assert.equal(X.wrapArm(off, 'b1', sum(['w:1#mean']), T0, 0), 'wrap'); assert.ok(!off.game.v11 || !off.game.v11.wrapArm.b1);
  const won = fresh(); won.game.xp = { revealed: { wx: T0 }, winner: { wx: 'pause' } };
  assert.equal(X.wrapArm(won, 'b1', sum(['w:1#mean']), T0, 0), 'pause');
});

test('outcomes: first scored attempt on a later day within three days; both arms the same day count for neither; how each block ended is kept', () => {
  const st = fresh(), v = M.game.block(st);
  v.wxStart = d0;
  v.wrapArm = { A: 'wrap', B: 'pause', C: 'wrap' };
  v.wrapKeys = { A: [d0, ['w:1#mean', 'w:2#mean', 'w:3#mean', 'w:9#mean'], ''], B: [d0, ['w:4#mean', 'w:5#mean', 'w:9#mean'], ''], C: [d0 + 1, ['w:6#mean'], ''] };
  assert.equal(X.wrapEnd(st, 'A', 'time', T0), true); assert.equal(X.wrapEnd(st, 'B', 'tap', T0), true); assert.equal(X.wrapEnd(st, 'nope', 'time', T0), false);
  const row = (key, at, correct, extra) => st.log.push(Object.assign({ id: 's-' + st.log.length, key, fac: 'mean', fmt: 'choice4', correct, at }, extra || {}));
  row('w:1#mean', T0 + DAY, true); row('w:1#mean', T0 + DAY + 60000, false);
  row('w:2#mean', T0 + DAY, false, { idk: 1 });
  row('w:3#mean', T0 + 5 * DAY, true);
  row('w:4#mean', T0 + 2 * DAY, true);
  row('w:5#mean', T0 + DAY, true, { fmt: 'study' }); row('w:5#mean', T0 + DAY + 1000, false);
  row('w:9#mean', T0 + DAY, true);
  row('w:6#mean', T0 + 2 * DAY, true);
  assert.equal(X.harvestWrap(st, T0 + 3 * DAY, 0), 0, 'the window is still open');
  assert.equal(X.harvestWrap(st, T0 + 4 * DAY, 0), 2, 'day d0 closes');
  assert.deepEqual(v.wrapOut.A, [2, 1, 't']); assert.deepEqual(v.wrapOut.B, [2, 1, 's']);
  assert.ok(!v.wrapKeys.A && !v.wrapKeys.B && v.wrapKeys.C);
  M.game.sync(st, T0 + 6 * DAY, { tz: 0 });
  assert.deepEqual(v.wrapOut.C, [1, 1, 'x'], 'no end recorded');
  const b = X.wrapBlocks(st);
  assert.deepEqual([b.wrap.n, b.wrap.mean, b.wrap.unknown, b.pause.n, b.pause.skipped], [1, 0.5, 1, 0, 1], 'only A counts: B was cut short, C has no end mark');
});

function mkBlocks(wrapShares, pauseShares) {
  const st = fresh(), v = M.game.block(st);
  v.wxStart = d0;
  wrapShares.forEach((p, i) => { v.wrapArm['w' + i] = 'wrap'; v.wrapOut['w' + i] = [10, Math.round(p * 10), 't']; });
  pauseShares.forEach((p, i) => { v.wrapArm['p' + i] = 'pause'; v.wrapOut['p' + i] = [10, Math.round(p * 10), 't']; });
  return st;
}
const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i));

test('status and reveal: running until 20 blocks a side, whatever the days; the celebration stays unless the pause wins clearly; plain words', () => {
  assert.equal(X.status(fresh(), T0, 0).wx.phase, 'off');
  const few = X.status(mkBlocks(rep(19, () => 0.8), rep(25, () => 0.4)), T0 + 90 * DAY, 0).wx;
  assert.equal(few.phase, 'running', 'not by elapsed days'); assert.equal(few.result.enough, false); assert.equal(few.result.winner, 'wrap');
  const tie = mkBlocks(rep(20, (i) => (i % 2 ? 0.7 : 0.8)), rep(20, (i) => (i % 2 ? 0.8 : 0.7))), st1 = X.status(tie, T0, 0).wx;
  assert.equal(st1.phase, 'ready'); assert.equal(st1.result.winner, 'wrap');
  assert.ok(/keep their celebrations/.test(X.text('wx', st1)) && /up to three days on/.test(X.text('wx', st1)) && /20 blocks/.test(X.text('wx', st1)));
  const pauseWins = mkBlocks(rep(20, (i) => 0.4 + (i % 3) * 0.1), rep(20, (i) => 0.7 + (i % 3) * 0.1)), st2 = X.status(pauseWins, T0, 0).wx;
  assert.equal(st2.result.winner, 'pause'); assert.ok(st2.result.p < 0.05);
  const r = X.reveal(pauseWins, 'wx', T0, 0);
  assert.equal(r.phase, 'revealed'); assert.equal(pauseWins.game.xp.winner.wx, 'pause');
  assert.ok(/quiet pause came out ahead clearly/.test(X.text('wx', r)));
  assert.equal(X.wrapArm(pauseWins, 'new', sum(['w:1#mean']), T0 + DAY, 0), 'pause', 'after the reveal every block takes the winner');
  const lean = mkBlocks(rep(20, (i) => [0.5, 0.6, 0.7, 0.8, 0.9][i % 5]), rep(20, (i) => [0.5, 0.6, 0.7, 0.8, 1][i % 5])), st3 = X.status(lean, T0, 0).wx;
  assert.equal(st3.result.winner, 'wrap'); assert.ok(/could still be chance/.test(X.text('wx', st3)));
  assert.ok(!/helped/.test(X.text('wx', st1) + X.text('wx', st2) + X.text('wx', st3)), 'no causal claim');
  // skipped and unfinished blocks never count toward the 20
  const sk = mkBlocks(rep(20, () => 0.8), rep(20, () => 0.8)); Object.keys(sk.game.v11.wrapOut).slice(0, 3).forEach((k) => { sk.game.v11.wrapOut[k][2] = 's'; });
  assert.equal(X.status(sk, T0, 0).wx.phase, 'running');
  assert.ok(X.LABELS.wx.name && /up to three days on/.test(X.LABELS.wx.running));
  const all = X.status(tie, T0, 0); assert.ok(all.sp && all.sc && all.wx);
});

test('the block-level test keeps the false-switch rate near 5% when blocks differ in make-up and days differ (no true effect)', () => {
  let seed = 7; // mulberry32: 32-bit arithmetic throughout (a plain LCG overflows double precision in JavaScript)
  const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let x = seed; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const logit = (p) => Math.log(p / (1 - p)), inv = (x) => 1 / (1 + Math.exp(-x)), gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += rnd(); return (s - 3) * Math.SQRT2; };
  const block = (dayEff) => { const isNew = rnd() < 0.5, p = inv(logit(isNew ? 0.6 : 0.88) + dayEff + 0.3 * gauss()), n = isNew ? 3 + Math.floor(rnd() * 6) : 1 + Math.floor(rnd() * 3); let ok = 0; for (let i = 0; i < n; i++) if (rnd() < p) ok++; return ok / n; };
  let sw = 0, runs = 400;
  for (let r = 0; r < runs; r++) {
    const A = [], B = [];
    while (A.length < 22 || B.length < 22) { const de = 0.3 * gauss(); for (let k = 0; k < 3; k++) (rnd() < 0.5 ? A : B).push(block(de)); }
    const res = X.decideBlocks({ wrap: { list: A }, pause: { list: B } });
    if (res.winner === 'pause') sw++;
  }
  assert.ok(sw / runs <= 0.075, 'false switch rate ' + (sw / runs).toFixed(3));
  console.log('  [wx] false switches with no true effect: ' + sw + ' of ' + runs);
});
