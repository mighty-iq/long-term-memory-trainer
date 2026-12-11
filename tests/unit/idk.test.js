// "I don't know" (CONTRACTS-3 §2; R7 §7): every scoring path. Placement formula scoring equals v1 with no IDK; the kana
// gate's early end; Elo without the guessing floor; the core records an IDK as a miss (FSRS grade 1, ACT-R miss, no
// response time); Twins raises the pair's miss weight; the Weekly Cup scores 0 and shows a neutral square.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js',
  'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js',
  'src/engine/session.js', 'src/engine/plan.js', 'src/engine/twins.js', 'src/engine/placement.js', 'src/engine/cup.js', 'src/ex/placement/gate.js', 'tests/sim/fixture.js']) load(f);
const P = M.placement, E = M.elo, C = M.cup;
const near = (a, b, eps) => Math.abs(a - b) < (eps || 1e-12);

test('placement: formula score (R − W/(k−1))/n equals v1 (p − 1/k)/(1 − 1/k) whenever nobody taps IDK', () => {
  for (let k = 2; k <= 6; k++) for (let n = 1; n <= 12; n++) for (let R = 0; R <= n; R++) {
    const v1 = (R / n - 1 / k) / (1 - 1 / k);
    assert.ok(near(P.formula(R, n - R, n, k), v1), `k ${k} n ${n} R ${R}`);
  }
});
test('placement: rescale with IDK rows; a v1 record (no w) rescales exactly as before', () => {
  const r = { est: 600, lo: 400, hi: 800 };
  // v1 record: { n, ok } only → W = n − ok
  const v1 = (v) => { const p = v.ok / v.n, k = Math.max(0, Math.min(1, (p - 0.25) / 0.75)), kk = (v.n * k + 3) / (v.n + 3); return Math.round(600 * kk); };
  for (const v of [{ n: 10, ok: 10 }, { n: 10, ok: 7 }, { n: 8, ok: 2 }, { n: 4, ok: 0 }]) assert.equal(P.rescale(r, v).est, v1(v));
  // tally keeps right, wrong and IDK apart
  const rows = [[0, 1, 1], [1, 2, 0], [2, -1, 0], [3, -1, 0], [4, 0, 1]];
  assert.deepEqual(P.tally(rows), { n: 5, ok: 2, w: 1, idk: 2 });
  // an IDK costs less than a wrong pick (it is not a failed guess), and more than nothing
  const withIdk = P.rescale(r, { n: 10, ok: 7, w: 0, idk: 3 }).verified, withWrong = P.rescale(r, { n: 10, ok: 7, w: 3, idk: 0 }).verified;
  assert.ok(withIdk > withWrong, withIdk + ' > ' + withWrong);
  assert.ok(near(withIdk, 0.7, 1e-3));
  assert.ok(near(P.rescale(r, { n: 10, ok: 7, w: 3, idk: 0 }).verified, (0.7 - 0.25) / 0.75, 1e-3));
});
test('kana gate: a part ends once its pass is out of reach (3 of 12 hiragana, 2 of 6 katakana not correct)', () => {
  const G = M.exGate, p = G.params;
  assert.equal(G.passOpen(p.nH, p.passH, 2), true);
  assert.equal(G.passOpen(p.nH, p.passH, 3), false);
  assert.equal(G.passOpen(p.nK, p.passK, 1), true);
  assert.equal(G.passOpen(p.nK, p.passK, 2), false);
  // a non-reader who taps IDK on everything is done after three items, not twelve
  let notOk = 0, shown = 0; while (G.passOpen(p.nH, p.passH, notOk) && shown < p.nH) { shown++; notOk++; }
  assert.equal(shown, 3);
});
test('Elo: IDK is scored without the guessing floor and never as correct', () => {
  for (const [th, d, n] of [[0, 0, 0], [1.2, -0.4, 5], [-1, 0.8, 30]]) {
    const plain = E.update(th, d, false, n, 1), idk4 = E.update(th, d, false, n, 4, true), guess4 = E.update(th, d, false, n, 4);
    assert.ok(near(idk4.theta, plain.theta) && near(idk4.d, plain.d), 'k = 1 for IDK');
    assert.ok(near(E.update(th, d, true, n, 4, true).theta, idk4.theta), 'an IDK is never correct');
    // the floor makes a wrong pick look less likely to be a lucky miss: the IDK update is the smaller step down
    assert.ok(idk4.theta < th && guess4.theta < idk4.theta, 'IDK lowers theta less than a wrong pick at k = 4');
  }
});
test('core: an IDK is a miss for FSRS (grade 1) and ACT-R, with no response time and no success row', () => {
  const content = M.fixture.content({ words: 60, seed: 5 }), T0 = Date.UTC(2026, 0, 5, 18, 0, 0);
  // the same session twice; the first scored trial is answered "I don't know" in one and with a wrong pick in the other
  const run = (idk) => {
    const st = { items: {}, profile: { stage: 1, placement: {}, settings: { retention: 0.85, minutes: 10 } }, log: [] };
    const s = M.session.create(st, content, T0, M.rng.make('idk'), { minutes: 10 });
    let now = T0;
    for (let tr, i = 0; (tr = s.next(now)) && i < 200; i++) {
      now += 3000;
      if (tr.fmt === 'study') { s.record({ id: tr.id, key: tr.key, correct: true, near: false, diag: null, rtMs: 2000, hint: false, ctxId: tr.ctx.id, at: now }); continue; }
      const res = idk ? { id: tr.id, key: tr.key, correct: false, idk: true, near: false, diag: null, rtMs: null, hint: false, ctxId: tr.ctx.id, at: now }
        : { id: tr.id, key: tr.key, correct: false, near: false, diag: null, rtMs: 2500, hint: false, ctxId: tr.ctx.id, at: now };
      return { st, tr, out: s.record(res), now };
    }
    return null;
  };
  const a = run(true), b = run(false);
  assert.ok(a && b && a.tr.key === b.tr.key, 'a scored trial came');
  assert.equal(a.out.grade, 1, 'FSRS grade 1 (again)');
  const le = a.st.log[a.st.log.length - 1], rec = a.st.items[a.tr.key];
  assert.equal(le.correct, false); assert.equal(le.rtMs, null); assert.equal(le.g, 1);
  assert.ok(rec && rec.miss === a.now, 'the miss blocks organic until a later success');
  assert.ok(!(rec.succ || []).some((x) => x[0] === a.now), 'no success row');
  assert.deepEqual(rec.fsrs, b.st.items[b.tr.key].fsrs, 'FSRS state as after a wrong pick');
  assert.deepEqual(rec.actr, b.st.items[b.tr.key].actr, 'ACT-R: observe(false, null), as after a wrong pick');
  assert.equal(le.idk, 1, 'IDK flag on the log row');
  assert.equal(b.st.log[b.st.log.length - 1].idk, undefined, 'no flag on a wrong pick');
  // Elo: the IDK took the no-floor step, so theta fell less than after the wrong pick
  const sk = Object.keys(a.st.profile.elo || {})[0];
  assert.ok(sk && a.st.profile.elo[sk].theta > b.st.profile.elo[sk].theta, 'Elo theta after IDK > after a wrong pick');
});
test('Twins: an IDK raises the pair\'s miss weight like a miss; a right answer lowers it', () => {
  for (const f of ['meta', 'kana', 'words', 'kanji', 'sents', 'world', 'pseudo', 'audio-index']) load('src/content/' + f + '.js');
  const Cn = M.content, st = { items: {}, profile: {}, log: [] };
  Cn.kana.forEach((k) => { st.items[k.id + '#kana'] = { fsrs: null }; }); Cn.words.forEach((w) => { st.items[w.id + '#mean'] = { fsrs: null }; });
  const seg = M.plan.segments.twins.create({ state: st, content: Cn, rng: M.rng.make('tw-idk'), mode: 'guided' }, 120000);
  let t = 0, tr = null;
  for (let i = 0; i < 50 && (tr = seg.next(t, t)); i++) { tr.id = 'x' + i; if (tr.edge) break; seg.record({ id: tr.id, correct: true, at: t }); t += 3000; }
  assert.ok(tr && tr.edge, 'a pair trial with an edge');
  const before = (st.profile.twins.miss || {})[tr.edge] || 0;
  seg.record({ id: tr.id, correct: false, idk: true, rtMs: null, at: t });
  assert.equal(st.profile.twins.miss[tr.edge], before + 1);
});
test('Weekly Cup: an IDK scores 0, is stored as mark 2 and shows as a neutral square; flattened marks fall back to counts', () => {
  const content = M.fixture.content({ words: 900, seed: 21 }), T = Date.UTC(2026, 11, 4, 10, 0, 0);
  const st = { items: {}, log: [], sessions: [{ id: 'a', end: T - 86400000 }], profile: { id: 'p', settings: {} }, game: {} };
  const sp = C.spec(st, content, T);
  const seg = M.plan.segments['cup-words'].create({ content, fixed: Object.assign({}, sp, { part: { id: 'cup-words', phase: 'learn' } }) });
  let i = 0;
  for (let t; (t = seg.next()); ) { if (t.fmt === 'study') { seg.record({ correct: true }); continue; } seg.record(i === 1 ? { correct: false, idk: true } : i === 2 ? { correct: false } : { correct: true }); i++; }
  const sum = seg.summary();
  assert.equal(sum.correct, 4); assert.equal(sum.n, 6); assert.deepEqual(sum.marks, [1, 2, 0, 1, 1, 1]);
  const r = C.save(st, sp, { segs: [Object.assign({ id: 'cup-words' }, sum)] }, T);
  assert.deepEqual(r.parts.words.marks, [1, 2, 0, 1, 1, 1]);
  const text = C.share(st, sp.week);
  assert.ok(text.indexOf('Fresh words ●□○●●● 4/6') >= 0, text);
  assert.ok(!/✕|idk|know/i.test(text), 'no cross and no IDK count in the share text');
  // a summary that turned 2 into 1 (an older plan) must not show the IDK as right
  const st2 = { items: {}, log: [], sessions: [], profile: { id: 'q', settings: {} }, game: {} };
  const r2 = C.save(st2, sp, { segs: [{ id: 'cup-words', n: 6, correct: 4, marks: [1, 1, 0, 1, 1, 1], of: 6 }] }, T);
  assert.equal(r2.parts.words.marks, null);
  assert.ok(C.share(st2, sp.week).indexOf('●●●●○○ 4/6') >= 0);
});
test('plan: a segment IDK is logged with idk: 1 and its share mark 2 survives the summary; Twins keeps Cup marks', () => {
  for (const f of ['meta', 'kana', 'words', 'kanji', 'sents', 'world', 'pseudo', 'audio-index']) load('src/content/' + f + '.js');
  const content = M.content, T = Date.UTC(2026, 11, 4, 10, 0, 0);
  const st = { items: {}, log: [], sessions: [{ id: 'a', end: T - 86400000 }], profile: { id: 'cupper', settings: {} }, game: {} };
  content.words.slice(0, 60).forEach((w) => { st.items[w.id + '#mean'] = { fsrs: { S: 3, D: 5, last: T - 86400000, reps: 2, lapses: 0 }, succ: [], upd: 1 }; });
  const sp = C.spec(st, content, T), p = M.plan.create(st, content, T, M.rng.make('cup-idk'), { mode: 'cup', cup: sp, minutes: 6 });
  let now = T, k = 0;
  for (let t; (t = p.next(now, now - T)); ) {
    now += 3000;
    const idk = t.fmt !== 'study' && k++ % 3 === 1;
    p.record(idk ? { id: t.id, key: t.key, correct: false, idk: true, near: false, rtMs: null, hint: false, at: now } : { id: t.id, key: t.key, correct: true, near: false, rtMs: 1500, hint: false, at: now });
  }
  const sum = p.summary(), rows = st.log.filter((e) => e.idk === 1);
  assert.ok(rows.length >= 3 && rows.every((e) => e.correct === false), 'IDK rows logged as misses with idk: 1');
  const segs = sum.segs.filter((s) => Array.isArray(s.marks));
  assert.ok(segs.length >= 1, 'marks kept');
  for (const s of segs) { assert.ok(s.marks.indexOf(2) >= 0, s.id + ' keeps mark 2'); assert.equal(s.marks.filter((m) => m === 1).length, s.correct, s.id + ' ones = score'); }
  if (M.plan.segments.twins) assert.ok(segs.some((s) => s.id === 'twins'), 'Twins (fixed) has marks');
});
test('near meter (meters-log n1): formula scoring — identical to v1 without IDK, an IDK scores 0, never −1/(k−1)', () => {
  load('src/engine/meters-log.js');
  const L = M.metersLog, T = Date.UTC(2026, 0, 5, 18, 0, 0), H = 3600000;
  const v1 = (e) => { const k = M.ladder.nOptions(e.fmt), g = k ? 1 / k : 0; return ((e.correct ? 1 : 0) - g) / (1 - g); };
  const r3 = (x) => Math.round(x * 1000) / 1000;
  // a session of new words: study, a fixed-delay first recall (flc), a close re-test; their next-day recall later
  const build = (rows, rng) => {
    const es = [], later = []; let n = 0;
    rows.forEach((r, i) => {
      const key = 'w:' + String(1000 + i) + '#mean', at = T + i * 60000;
      es.push({ id: 's1-' + n++, key, fmt: 'study', phase: 'new', correct: true, at });
      es.push({ id: 's1-' + n++, key, fmt: r.f[0], phase: 'new', correct: r.c[0], idk: r.i[0] ? 1 : undefined, flc: 30, rtMs: 2000, at: at + 30000 });
      es.push({ id: 's1-' + n++, key, fmt: r.f[1], phase: 'close', correct: r.c[1], idk: r.i[1] ? 1 : undefined, rtMs: 2000, at: at + 900000 });
      later.push({ id: 's2-' + i, key, fmt: r.f[2], phase: 'review', correct: r.c[2], idk: r.i[2] ? 1 : undefined, rtMs: 2000, at: at + 24 * H });
    });
    return { g: { sid: 's1', t0: T, es }, later };
  };
  const fmts = ['choice2', 'choice4', 'choice6', 'tiles', 'type'], rng = M.rng.make('meter-idk');
  for (let rep = 0; rep < 40; rep++) {
    // no IDK anywhere: every part equals v1's guessing-corrected value
    const rows = Array.from({ length: 3 + rng.int(6) }, () => ({ f: [0, 1, 2].map(() => fmts[rng.int(fmts.length)]), c: [0, 1, 2].map(() => rng.next() < 0.6), i: [false, false, false] }));
    const { g, later } = build(rows), out = L.n1(g, later, { _all: 2000 }, null);
    const close = g.es.filter((e) => e.phase === 'close'), fl = g.es.filter((e) => e.flc);
    assert.deepEqual(out.ci.map((r) => r[0]), close.map((e) => r3(v1(e))), 'close rows as v1');
    assert.deepEqual(out.fi.map((r) => r[0]), fl.map((e) => r3(v1(e))), 'first-recall rows as v1');
    if (out.nd != null) assert.equal(out.nd, r3(later.reduce((s, e) => s + v1(e), 0) / later.length), 'next-day mean as v1');
  }
  // "I don't know" on choice2 and choice4: 0 in every part (a wrong guess would be −1 and −1/3)
  const rows = [{ f: ['choice2', 'choice2', 'choice2'], c: [false, false, false], i: [true, true, true] },
    { f: ['choice4', 'choice4', 'choice4'], c: [false, false, false], i: [true, true, true] },
    { f: ['choice4', 'choice4', 'choice4'], c: [true, true, true], i: [false, false, false] }];
  const { g, later } = build(rows), out = L.n1(g, later, { _all: 2000 }, null);
  assert.deepEqual(out.ci.map((r) => r[0]), [0, 0, 1]);
  assert.deepEqual(out.fi.map((r) => r[0]), [0, 0, 1]);
  assert.equal(out.nd, r3(1 / 3));
  assert.equal(L.scored({ fmt: 'choice2', correct: false }), -1);
  assert.equal(L.scored({ fmt: 'choice2', correct: false, idk: 1 }), 0);
});
