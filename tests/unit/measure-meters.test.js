// Meter statistics (PLAN §8; R3 5b): simulated players per meter part. Non-learners must not read "up" more often than
// the 90 % interval allows (5 % per look, one tail); a gain reads up at the rates the noise allows (R3's assumption:
// session-to-session SD = 0.5 between-person SD); projections and the composite behave. The chain simulation through
// the real session (tests/unit/measure-sim.mjs) measures the N1 parts' actual noise; see tmp notes and REQUESTS.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/actr.js', 'src/engine/organic.js', 'src/engine/glyphs.js', 'src/engine/lures.js', 'src/engine/probe-tasks.js', 'src/engine/probes.js', 'src/engine/meters-log.js', 'src/engine/meters-stats.js', 'src/engine/meters.js', 'tests/unit/measure-family-gen.js']) load(f);
const S = M.metersStats, R = (s) => M.rng.make(String(s));
const gauss = (r) => { let u = 0; for (let i = 0; i < 12; i++) u += r.next(); return u - 6; };
const N = 2000;

// continuous part: kB baseline sessions, then kC current ones; within SD sw (in between-person SD units), gain g
function contRun(r, g, sw, nb, nc, s0) {
  const b = [], c = []; const p = gauss(r);
  for (let i = 0; i < nb; i++) b.push(p + sw * gauss(r));
  for (let i = 0; i < nc; i++) c.push(p + g + sw * gauss(r));
  return S.compare(b, c, { better: 1, s0, series: true });
}
test('continuous meters: non-learners read up ≤ 5 % (plus sampling slack), down ≤ 5 %, with or without the prior SD', () => {
  for (const s0 of [null, 0.5, 0.25, 1.0]) {
    let up = 0, down = 0;
    const r = R('nl' + s0);
    for (let i = 0; i < N; i++) { const x = contRun(r, 0, 0.5, 8, 8, s0); if (x.read === 'up') up++; if (x.read === 'down') down++; }
    assert.ok(up / N <= 0.065, 's0 ' + s0 + ': up ' + up / N);
    assert.ok(down / N <= 0.065, 's0 ' + s0 + ': down ' + down / N);
  }
});
test('continuous meters (per look, at the session level z = 1.8): with R3\'s noise (0.5 SD) a 0.4 SD gain reads up in about a third of players at 8 v 8 sessions, more at 8 v 12; at 0.3 SD noise most', () => {
  const rate = (g, sw, nb, nc) => { const r = R('p' + g + sw + nb + nc); let up = 0; for (let i = 0; i < N; i++) if (contRun(r, g, sw, nb, nc, sw).read === 'up') up++; return up / N; };
  const a = rate(0.4, 0.5, 8, 8), b = rate(0.4, 0.5, 8, 12), c = rate(0.4, 0.3, 8, 8), d = rate(0.8, 0.5, 8, 8);
  assert.ok(a > 0.2 && a < 0.5, '0.5 SD noise 8v8: ' + a);
  assert.ok(b > a, '8v12 ' + b);
  assert.ok(c > 0.65, '0.3 SD noise 8v8: ' + c);
  assert.ok(d > 0.8, 'a 0.8 SD gain: ' + d);
});
test('flat: only when the interval could have caught the step; a three-part composite of non-learners reads flat at 16 v 24 sessions, a 0.8-SD change almost never', () => {
  const r = R('flat'); let flat = 0, flatG = 0, flat1 = 0, early = 0;
  for (let i = 0; i < N; i++) {
    const nl = [0, 1, 2].map(() => ({ r: contRun(r, 0, 0.5, 16, 24, 0.5), w: 1 })), gl = [0, 1, 2].map(() => ({ r: contRun(r, 0.4, 0.5, 16, 24, 0.5), w: 1 }));
    if (S.composite([0, 1, 2].map(() => ({ r: contRun(r, 0, 0.5, 8, 8, 0.5), w: 1 }))).read === 'flat') early++;
    if (S.composite(nl).read === 'flat') flat++;
    if (S.composite(gl).read === 'flat') flatG++;
    if (nl[0].r.read === 'flat') flat1++;
  }
  assert.ok(flat / N > 0.3, 'composite flat ' + flat / N);
  assert.ok(flatG / N <= 0.06, 'flat with a 0.8-SD change (an equivalence test errs ≤ 5 % at the step) ' + flatG / N);
  assert.ok(flat1 / N < flat / N, 'a single part is less often flat (' + flat1 / N + ')');
  assert.equal(early, 0, 'never flat at 8 v 8 (too wide to have seen the step)');
});
test('unclear readings project the sessions until clear; the projection is right more often than not', () => {
  const r = R('proj'); let hit = 0, n = 0;
  for (let i = 0; i < 600; i++) {
    const p = gauss(r), b = [], c = [];
    for (let k = 0; k < 8; k++) b.push(p + 0.5 * gauss(r));
    for (let k = 0; k < 4; k++) c.push(p + 0.6 + 0.5 * gauss(r));
    const x = S.compare(b, c, { s0: 0.5 });
    if (x.read !== 'unclear' || x.sessionsToClear == null || x.sessionsToClear > 30) continue;
    for (let k = 0; k < x.sessionsToClear; k++) c.push(p + 0.6 + 0.5 * gauss(r));
    n++; if (S.compare(b, c, { s0: 0.5 }).read !== 'unclear') hit++;
  }
  assert.ok(n > 50 && hit / n > 0.5, hit + ' of ' + n);
});
// probes: two baseline runs, then two runs per burst every 21 days (sw = within SD of one run)
function probeRun(r, slopePerBurst, sw, bursts, s0) {
  const p = gauss(r), pts = [{ t: 0, y: p + sw * gauss(r) }, { t: 2, y: p + sw * gauss(r) }];
  for (let k = 1; k <= bursts; k++) for (const dd of [0, 2]) pts.push({ t: 21 * k + dd, y: p + slopePerBurst * k + sw * gauss(r) });
  return S.trend(pts, 2, { s0 });
}
test('probe meters (growth line over bursts): non-learners read up ≤ 5 % after 1, 2 and 4 bursts', () => {
  for (const b of [1, 2, 4]) {
    const r = R('pb' + b); let up = 0;
    for (let i = 0; i < N; i++) if (probeRun(r, 0, 0.5, b, 0.5).read === 'up') up++;
    assert.ok(up / N <= 0.065, b + ' bursts: up ' + up / N);
  }
});
test('probe meters: a steady gain gets clearer burst by burst, and the projection names the bursts', () => {
  const rate = (b) => { const r = R('pg' + b); let up = 0; for (let i = 0; i < N; i++) if (probeRun(r, 0.25, 0.5, b, 0.5).read === 'up') up++; return up / N; };
  const r1 = rate(1), r3 = rate(3);
  assert.ok(r3 > r1 + 0.1, r1 + ' → ' + r3);
  const x = probeRun(R('one'), 0.25, 0.5, 1, 0.5);
  if (x.read === 'unclear') assert.ok(x.burstsToClear >= 1 && x.sessionsToClear >= 1);
});
test('proportions (context transfer, per session): false up ≤ 5 %; a 15-point gain on 80 trials a window reads up in most players', () => {
  const r = R('pr'); let up = 0, upG = 0;
  const draw = (p, n) => { let k = 0; for (let i = 0; i < n; i++) if (r.next() < p) k++; return [n, k]; };
  for (let i = 0; i < N; i++) {
    if (S.props(draw(0.7, 60), draw(0.7, 60), { perSession: 6, series: true }).read === 'up') up++;
    if (S.props(draw(0.6, 80), draw(0.75, 80), { perSession: 6, series: true }).read === 'up') upG++;
  }
  assert.ok(up / N <= 0.065, 'false up ' + up / N);
  assert.ok(upG / N > 0.5, 'gain ' + upG / N);
});
test('composite: two independent parts with the same gain read up more often than either alone; non-learners ≤ 5 %', () => {
  const r = R('cmp'); let both = 0, one = 0, nl = 0;
  for (let i = 0; i < N; i++) {
    const a = contRun(r, 0.4, 0.5, 8, 8, 0.5), b = contRun(r, 0.4, 0.5, 8, 8, 0.5);
    if (S.composite([{ r: a, w: 1 }, { r: b, w: 1 }]).read === 'up') both++;
    if (a.read === 'up') one++;
    const c = contRun(r, 0, 0.5, 8, 8, 0.5), d = contRun(r, 0, 0.5, 8, 8, 0.5);
    if (S.composite([{ r: c, w: 1 }, { r: d, w: 1 }]).read === 'up') nl++;
  }
  assert.ok(both > one, both + ' vs ' + one);
  assert.ok(nl / N <= 0.065, 'composite false up ' + nl / N);
});
test('compute() on an empty and on a fresh state never throws and says what it is waiting for', () => {
  const st = { profile: { id: 'x' }, sessions: [], log: [], items: {}, probes: {}, game: {} };
  const m = M.meters.compute(st, Date.UTC(2026, 2, 2), 0);
  for (const k of ['near', 'mid', 'far', 'organic', 'cti']) { assert.ok(m[k], k); assert.equal(m[k].read, 'unclear'); }
  assert.match(M.meters.sentence(m.parts.n1a), /baseline/);
});

test('fixedRows: the item adjustment removes what delay and difficulty explain and keeps a real step; < 3 items read null', () => {
  const r = R('fx'), rows = [];
  for (let s = 0; s < 20; s++) {
    const L = s >= 10 ? 0.2 : 0, fi = [];
    // later sessions bring harder words and a slightly longer delay: raw scores would hide part of the gain
    for (let k = 0; k < (s === 4 ? 2 : 8); k++) { const lg = Math.log(30) + 0.02 * s + 0.2 * r.next(), d = 0.03 * s + r.next() - 0.5; fi.push([L - 0.3 * (lg - 3.4) - 0.2 * d + 0.03 * gauss(r), Math.log(3000) - L + 0.1 * d, lg, d]); }
    rows.push({ n1: { fi } });
  }
  const fx = M.meters.fixedRows(rows), step = (k) => M.util.mean(fx.slice(10).map((x) => x[k])) - M.util.mean(fx.slice(0, 10).filter((x) => x[k] != null).map((x) => x[k]));
  const raw = M.util.mean(rows.slice(10).map((x) => M.util.mean(x.n1.fi.map((c) => c[0])))) - M.util.mean(rows.slice(0, 10).map((x) => M.util.mean(x.n1.fi.map((c) => c[0]))));
  assert.ok(raw < 0.12, 'raw step ' + raw);
  assert.ok(Math.abs(step('f') - 0.2) < 0.04, 'fixed-delay step ' + step('f'));
  assert.ok(Math.abs(step('s') + 0.2) < 0.04, 'speed step ' + step('s'));
  assert.equal(fx[4].f, null);
});
test('N1 reads as one series: two copies of the same noisy part are not counted as independent evidence', () => {
  const st = (vals) => ({ items: {}, log: [], sessions: [], probes: {}, profile: {} });
  let upOne = 0, upTwo = 0; const n = 400, r = R('dup');
  for (let i = 0; i < n; i++) {
    const vals = []; for (let k = 0; k < 18; k++) vals.push(gauss(r) * 0.1);
    const rows = vals.map((v) => ({ n1: { c: v }, fxf: v, fxs: null, aAdj: null }));
    const parts = { n1c: M.meters.DEF && Object.assign({}, S.compare(vals.slice(2, 10), vals.slice(10), { better: 1 })) };
    parts.n1f = Object.assign({}, parts.n1c);
    const one = S.compare(vals.slice(2, 10), vals.slice(10), { better: 1 });
    if (one.read === 'up') upOne++;
    const c = M.meters.seriesComposite(st(), rows, parts, { n1c: (x) => x.n1.c, n1f: (x) => x.fxf });
    if (c.read === 'up') upTwo++;
  }
  assert.ok(upTwo / n <= 0.07, 'composite of duplicates false up ' + upTwo / n + ' (one part ' + upOne / n + ')');
});

test('repeated looks (review S7): up or down only when the look before agrees; a part only when its distance agrees; mid only after near, far only after mid', () => {
  const up = { read: 'up', diff: 1, se: 0.4 }, un = { read: 'unclear', diff: 0.5, se: 0.4 };
  assert.equal(M.meters.settle(up, up, null).read, 'up');
  const a = M.meters.settle(up, un, null); assert.equal(a.read, 'unclear'); assert.equal(a.lean, 'up'); assert.equal(a.why, 'confirm'); assert.equal(a.sessionsToClear, 1);
  const b = M.meters.settle(up, up, 'none'); assert.equal(b.read, 'unclear'); assert.equal(b.why, 'distance');
  assert.equal(M.meters.settle(up, up, 'up').read, 'up');
  assert.equal(M.meters.settle(un, up, 'up').read, 'unclear');
  assert.ok(/next session/.test(M.meters.sentence(a)) && /near meter/.test(M.meters.sentence(Object.assign({}, b, { id: 'mid' }))));
});
test('autocorrelated sessions (AR(1), rho 0.3): the inflation from the whole series keeps a series reading\'s false up per look near its level (≤ 5 %)', () => {
  const r = R('ar'); let up = 0, upNo = 0; const n = 1500;
  for (let i = 0; i < n; i++) {
    let e = 0; const v = []; for (let k = 0; k < 40; k++) { e = 0.3 * e + Math.sqrt(1 - 0.09) * gauss(r); v.push(e); }
    const b = v.slice(0, 8), rest = v.slice(8), c = rest.slice(-12);
    if (S.compare(b, c, { better: 1, series: true, infl: S.acInflation([b, rest]) }).read === 'up') up++;
    if (S.compare(b, c, { better: 1, series: true, infl: 1 }).read === 'up') upNo++;
  }
  assert.ok(up / n <= 0.05, 'false up with the correction ' + up / n + ' (without ' + upNo / n + ')');
  assert.ok(upNo / n > up / n, 'the correction matters');
});
test('family (review S7): over 8 weeks of near-daily play a non-learner sees a false up on any meter at any look in about 10 % of runs or fewer (old rule: most runs); improvers\' near reads up', () => {
  M.familySim.stub();
  const P = S.params, keep = Object.assign({}, P), n = 60, any = (rs) => rs.some((x) => x.up.length);
  let fa = 0; for (let i = 0; i < n; i++) if (any(M.familySim.player(i, 0, 0.3))) fa++;
  let imp = 0; for (let i = 0; i < 40; i++) if (M.familySim.player(1e6 + i, 0.8, 0.3).some((x) => x.d <= 28 && x.near === 'up')) imp++;
  Object.assign(P, { z: 1.645, zSlow: 1.645, confirm: 0, gate: 0, ac: 0 });
  let old = 0; try { for (let i = 0; i < 30; i++) if (any(M.familySim.player(i, 0, 0.3))) old++; } finally { Object.assign(P, keep); }
  assert.ok(fa / n <= 0.15, 'false up within 8 weeks ' + fa / n);
  assert.ok(old / 30 >= 0.6, 'old rule ' + old / 30);
  assert.ok(imp / 40 >= 0.2, 'improvers (0.8 session SD) near up by day 28 ' + imp / 40);
});
