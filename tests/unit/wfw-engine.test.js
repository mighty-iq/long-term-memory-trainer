// Word for word's shared engine (src/engine/wfw.js, wfw-seg.js, wfw-quick.js): the lines of v2.0 as content, Spot-the-original
// lure sets against shortcut responders, Quick lines blocks, and the rules of v2.0 that the Shelf's word-for-word ideas keep
// (cue levels, known cold on two days in two contexts). The rehearsal has its own suites: wfw-round, wfw-station, wfw-size.
// Counts come from the content, never from literals.
load('tests/sim/rehearsal-player.js');
M.wfwPlayer.FILES.forEach((f) => load(f));
const W = M.wfw, Q = M.wfwQuick, SEG = M.wfwSeg, C = M.content, DAY = 86400000;
const T0 = Date.UTC(2027, 0, 4, 9, 0, 0);
const fresh = () => ({ items: {}, log: [], sessions: [], profile: { id: 'p1', settings: {} }, game: {} });

test('content: three length bands of English lines, every line parsed with chunks and units', () => {
  const ix = W.index(C);
  const bands = {};
  ix.lines.forEach((p) => { (bands[p.band] = bands[p.band] || []).push(p.nWords); assert.ok(p.chunks.length >= 1 && p.units.length >= 1, p.id); });
  assert.deepEqual(Object.keys(bands).sort(), ['1', '2', '3']);
  assert.ok(Math.max(...bands[1]) <= 8 && Math.min(...bands[2]) >= 9 && Math.max(...bands[2]) <= 13 && Math.min(...bands[3]) >= 14 && Math.max(...bands[3]) <= 20);
  assert.ok(ix.lines.length >= 55 && ix.lines.length <= 70, 'about 60 lines: ' + ix.lines.length);
  const pd = ix.pieces.filter((p) => p.kind !== 'scene'), sc = ix.pieces.filter((p) => p.kind === 'scene');
  assert.equal(pd.length, 3); assert.equal(sc.length, 2);
  pd.forEach((p) => assert.ok(p.year < 1929, p.title));
  // every line's units name words of the line itself
  ix.lines.forEach((p) => p.units.forEach((u) => assert.ok(M.wfwScore.enNorm(p.text).indexOf(M.wfwScore.enNorm(u[0])[0]) >= 0, p.id + ' ' + u[0])));
  // every English line has three close paraphrases for Spot the original
  ix.lines.forEach((p) => assert.ok(p.swaps.length >= 3, p.id));
});
test('held-out lines: about one in six of every field, fixed for a player', () => {
  const ix = W.index(C), held = ix.lines.filter((p) => W.isHeld('p1', p.id)).length;
  assert.ok(held >= ix.lines.length / 12 && held <= ix.lines.length / 3, 'held ' + held);
  assert.equal(W.isHeld('p1', ix.lines[0].id), W.isHeld('p1', ix.lines[0].id));
  assert.ok(new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((u) => ix.lines.filter((p) => W.isHeld(u, p.id)).map((p) => p.id).join())).size > 6, 'another player, other lines');
});
test('spot the original: no shortcut finds the original (review2-items I1-I3), pooled and per line', () => {
  // the responders of review2-items: drop the centre (then at random, or the commonest-worded), the centre itself, the
  // commonest-worded (mean and rarest-word Zipf), the shortest, the longest, the one sharing the fewest words, the odd one
  // out, first, last; plus the middle length and middle frequency (the balance must not move O there instead)
  const ix = W.index(C), osa = M.wfwScore.osa, N = M.wfwScore.enNorm, Z = (w) => { const z = M.shelfForms.zipfOf(w, 'en'); return z == null ? 2.5 : z; };
  const share = (vals, f, a) => { const best = f.apply(null, vals), idx = vals.map((v, j) => (v === best ? j : -1)).filter((j) => j >= 0); return idx.indexOf(a) >= 0 ? 1 / idx.length : 0; };
  const middle = (vals, a) => { const mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals), mid = vals.map((v, j) => (v !== mx && v !== mn ? j : -1)).filter((j) => j >= 0); return mid.length ? (mid.indexOf(a) >= 0 ? 1 / mid.length : 0) : 1 / vals.length; };
  const pooled = {}, per = {};
  let sets = 0;
  const usable = ix.lines.filter((p) => W.spotSets(p));
  assert.ok(usable.length >= 18, 'lines usable for Spot ' + usable.length);
  for (const p of usable) for (let s = 0; s < 60; s++) {
    const ls = W.lureSet(p, M.rng.make('spot/' + p.id + '/' + s));
    assert.ok(ls, 'a set for a usable line ' + p.id);
    sets++;
    const o = ls.options, a = ls.answerIdx, toks = o.map((x) => N(x));
    assert.equal(new Set(toks.map((t) => t.join(' '))).size, 4);
    const tot = toks.map((t) => toks.reduce((x, u) => x + osa(t, u), 0)), minT = Math.min.apply(null, tot);
    const mz = toks.map((t) => t.reduce((x, w) => x + Z(w), 0) / t.length), minz = toks.map((t) => Math.min.apply(null, t.map(Z)));
    const cw = toks.map((t) => new Set(t.filter((w) => w.length > 3))), ov = cw.map((c, k) => cw.reduce((x, d, j) => x + (j === k ? 0 : [...c].filter((w) => d.has(w)).length), 0));
    const len = o.map((x) => x.length);
    const cen = tot.map((v, j) => (v === minT ? j : -1)).filter((j) => j >= 0), rest = o.map((x, j) => j).filter((j) => cen.length === 4 || cen.indexOf(j) < 0);
    const rz = rest.map((j) => mz[j]), win = rest.filter((j, k) => rz[k] === Math.max.apply(null, rz));
    // the hand-judged naturalness (alternatives marked ^ read as naturally as the original): a reader's prior picks the
    // option with the fewest changes that read less naturally (blind round 2: 5 of 8 by "guessing")
    const unnat = o.map((x) => { let c = 0; for (const sw of p.swaps) sw.alts.forEach((alt, k) => { if (!k || (sw.nat && sw.nat[k])) return; const t = W.applySwaps(p, [{ sw, alt }]), ow = p.text.split(' '), ch = t.split(' ').filter((w, j) => w !== ow[j]).join(' '); if (ch && x.indexOf(ch) >= 0 && p.text.indexOf(ch) < 0) c++; }); return c; });
    const r = { natural: share(unnat, Math.min, a), dropCentre: rest.indexOf(a) >= 0 ? 1 / rest.length : 0, dropCentreCommon: win.indexOf(a) >= 0 ? 1 / win.length : 0, centre: share(tot, Math.min, a),
      common: share(mz, Math.max, a), commonRarestWord: share(minz, Math.max, a), shortest: share(len, Math.min, a), longest: share(len, Math.max, a),
      fewestShared: share(ov, Math.min, a), oddOne: share(tot, Math.max, a), first: a === 0 ? 1 : 0, last: a === 3 ? 1 : 0, middleLength: middle(len, a), middleFrequency: middle(mz, a) };
    for (const k of Object.keys(r)) { pooled[k] = (pooled[k] || 0) + r[k]; per[k] = per[k] || {}; per[k][p.id] = (per[k][p.id] || 0) + r[k] / 60; }
  }
  for (const k of Object.keys(pooled)) {
    assert.ok(pooled[k] / sets < 0.25 + 0.15, k + ' pooled ' + (pooled[k] / sets).toFixed(3));
    const worst = Object.entries(per[k]).sort((x, y) => y[1] - x[1])[0];
    assert.ok(worst[1] <= 0.7, k + ' per line ' + worst[0] + ' ' + worst[1].toFixed(2));
  }
  // the structure alone (square or simplex) and the natural-only sets: O is the centre, the odd one out, the "drop the
  // centre" pick and the most natural wording at chance
  for (const k of ['centre', 'oddOne', 'dropCentre', 'natural']) assert.ok(Math.abs(pooled[k] / sets - 0.25) < 0.02, k + ' ' + (pooled[k] / sets).toFixed(3));
});
test('quick lines: a block of 12–20 trials with two hidden repeats and a slope', () => {
  const pl = Q.plan(M.rng.make('q'), C.wfw.quick);
  assert.ok(pl.seq.length >= 12 && pl.seq.length <= 20);
  const counts = {}; pl.seq.forEach((i) => { counts[i] = (counts[i] || 0) + 1; });
  assert.equal(counts[pl.rep[0]], Q.params.occ); assert.equal(counts[pl.rep[1]], Q.params.occ);
  assert.equal(Object.keys(counts).length, pl.lines.length);
  assert.equal(new Set(pl.lines).size, pl.lines.length);
  pl.lines.forEach((l) => { const n = l.split(/\s+/).length; assert.ok(n >= Q.params.minWords && n <= Q.params.maxWords, l); });
  // fix round 1 (review2-items Q1): which lines recur and where is drawn per block: 2–5 trials apart, and a repeat's first
  // meeting falls anywhere it fits, not only among the first lines met
  const firsts = new Set(), which = new Set();
  for (let s = 0; s < 200; s++) {
    const p = Q.plan(M.rng.make('q' + s), C.wfw.quick);
    for (const li of p.rep) {
      const pos = p.seq.map((x, i) => (x === li ? i : -1)).filter((i) => i >= 0);
      assert.equal(pos.length, Q.params.occ);
      for (let k = 1; k < pos.length; k++) assert.ok(pos[k] - pos[k - 1] >= 2 && pos[k] - pos[k - 1] <= 5, 'gap ' + pos);
      firsts.add(pos[0]); which.add(li);
    }
  }
  assert.ok(Math.max.apply(null, [...firsts]) >= 4 && firsts.size >= 5, 'first meetings ' + [...firsts].sort((a, b) => a - b));
  assert.ok(which.size >= 8, 'repeated line indices ' + [...which]);
  // a learner who improves on the repeats: positive slope and gain; flat: zero
  const up = pl.seq.map((li, i) => (pl.rep.indexOf(li) >= 0 ? 0.5 + 0.15 * pl.seq.slice(0, i + 1).filter((x) => x === li).length : 0.6));
  const flat = pl.seq.map(() => 0.6);
  assert.ok(Q.slope(pl.seq, up, pl.rep).slope > 0.1);
  assert.equal(Q.slope(pl.seq, flat, pl.rep).slope, 0);
  // review2-science S3 / review2-items Q2: a warm-up alone (every line better later in the block) or tiring alone reads
  // about zero, in slope and in gain
  let sumS = 0, sumG = 0, nB = 0;
  for (let s = 0; s < 100; s++) {
    const p = Q.plan(M.rng.make('w' + s), C.wfw.quick);
    for (const dir of [1, -1]) {
      const sh = p.seq.map((li, i) => 0.6 + dir * 0.02 * (i - 7.5));
      const r = Q.slope(p.seq, sh, p.rep);
      sumS += Math.abs(r.slope); sumG += Math.abs(r.gain); nB++;
    }
  }
  assert.ok(sumS / nB < 0.01 && sumG / nB < 0.01, 'warm-up reads ' + (sumS / nB).toFixed(3) + ' / ' + (sumG / nB).toFixed(3));
  // a whole block through the segment fits in five minutes at about 15 s a line
  const st = fresh();
  const block = (now, answer) => { const seg = SEG.createSegment({ state: st, content: C, rng: M.rng.make('q/' + now), now, tz: 0, wfwPart: 'quick' }, 300000), out = []; let ms = 0, t; while ((t = seg.next(now + ms, ms)) && out.length < 60) { t.id = 'q' + now + '-' + out.length; if (t.step === 'line') t.out = answer(t); seg.record({ id: t.id, at: now + ms + 1000, correct: true }); out.push(t); ms += 15000; } return out; };
  const tr = block(T0 + 4 * DAY, (t) => ({ share: t.rep ? 1 : 0.5, exact: 3, total: 6 }));
  const lines = tr.filter((t) => t.step === 'line');
  assert.ok(lines.length >= 12 && lines.length <= 20, 'lines ' + lines.length);
  assert.ok(lines.reduce((s, t) => s + t.readMs + 9000, 0) <= 300000, 'fits 5 minutes');
  const b = Q.lastBlock(st.profile.wfw);
  assert.ok(b.slope && typeof b.slope.slope === 'number');
  // the next block opens with the surprise recall of this one
  const tr2 = block(T0 + 8 * DAY, () => ({ share: 1, exact: 6, total: 6 }));
  assert.equal(tr2[0].step, 'recall');
});
test('japanese sessions stay untouched: the segment is a district step of its own track, never a Japanese module', () => {
  const d = M.plan.segments.wfw;
  assert.ok(d);
  assert.equal(d.role, 'district'); assert.equal(d.track, 'wfw');
  assert.ok(M.plan.list('free').some((x) => x.id === 'wfw'));
});
test('wouldKnow agrees with apply: the second cold success in another context makes a line known', () => {
  const st = fresh(), id = 'wfw/e101', now = T0 + 30 * DAY;
  W.newRec(st, id, T0, { arm: 'pl', forced: false }, W.prof(st), false);
  const r = st.items[id + '#vb'];
  r.cold = [[now - 8 * DAY, 'mika']]; r.lastExp = now - 8 * DAY; r.cue = 4; r.vb = { S: 20, D: 5, last: now - 8 * DAY, reps: 4, lapses: 0 };
  const o = { at: now, tz: 0, step: 'cold', mode: 'type', cue: 4, share: 1, exact: 6, total: 6, extra: 0, hints: 0, sugg: false, idk: false, exposed: false, ctx: 'ken' };
  assert.equal(W.wouldKnow(st, id, o), true);
  assert.equal(W.wouldKnow(st, id, Object.assign({}, o, { ctx: 'mika' })), false, 'same context twice is not enough');
  assert.equal(W.wouldKnow(st, id, Object.assign({}, o, { sugg: true })), false, 'keyboard suggestions never count');
  assert.equal(W.wouldKnow(st, id, Object.assign({}, o, { mode: 'letters' })), false, 'first letters never count');
  const a = W.apply(st, id, o);
  assert.ok(a.known && st.items[id + '#vb'].known === now);
});
test('the Shelf\u2019s ideas keep the rules of v2.0: known cold after two exact, cue-free checks a week apart in two contexts; tiles, letters and prompts never count', () => {
  const doc = { id: 'd1', lang: 'en', title: 'A text' }, p = W.matPassage(doc, { id: 'i1', text: 'The harbour closes at nine, and the last boat waits for nobody.' });
  const run = (mode, extra) => {
    const st = fresh(); W.newRec(st, p.id, T0);
    const go = (at, step, ctx) => { const t = SEG.passageTrial(st, p, step, { rng: M.rng.make('m' + at) }), n = p.toks.length; t.id = 'm' + at; t.out = Object.assign({ mode, first: { share: 1, exact: n, total: n, extra: 0 }, hints: 0, sugg: false, idk: false, ctx }, extra || {}); return SEG.recordAttempt(st, t, { id: t.id, at }, { now: at, tz: 0 }); };
    go(T0, 'new', 'ken'); go(T0 + DAY, 'review', 'ken'); go(T0 + 9 * DAY, 'cold', 'mika'); const a = go(T0 + 17 * DAY, 'cold', 'ken'); return { a, r: st.items[p.id + '#vb'] };
  };
  const ok = run('type'); assert.ok(ok.a.known && ok.r.known === T0 + 17 * DAY); assert.equal(ok.r.st, undefined, 'no station'); assert.equal(ok.r.due, undefined); assert.equal(new Set(ok.r.cold.map((c) => c[1])).size, 2);
  for (const [mode, extra] of [['tiles', null], ['letters', null], ['type', { hints: 1 }], ['type', { sugg: true }], ['type', { idk: true }]]) assert.ok(!run(mode, extra).r.known, mode + ' ' + JSON.stringify(extra));
});
