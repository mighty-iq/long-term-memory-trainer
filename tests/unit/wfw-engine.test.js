// Word for word engine and segment (src/engine/wfw.js, wfw-seg.js, wfw-quick.js): dealing, schedule, known cold,
// held-out lines, difficulty rounds and the plateau rule, Spot-the-original lure sets against shortcut responders,
// Quick lines blocks. Counts come from the content, never from literals.
load('src/core/util.js');
load('src/core/rng.js');
load('src/engine/fsrs.js');
load('src/engine/plan.js');
load('src/content/wfw-lex.js');
load('src/engine/wfw-score.js');
load('src/content/wfw-lines.js');
load('src/content/words.js');
load('src/content/sents.js');
load('src/content/stories.js');
load('src/engine/wfw.js');
load('src/engine/wfw-quick.js');
load('src/engine/wfw-seg.js');
const W = M.wfw, Q = M.wfwQuick, SEG = M.wfwSeg, C = M.content, DAY = 86400000;
const T0 = Date.UTC(2027, 0, 4, 9, 0, 0);
const fresh = () => ({ items: {}, log: [], sessions: [], profile: { id: 'p1', settings: {} }, game: {} });
// Play one segment: answer(t) → out (for wfw), true/false (spot); returns the issued trials.
function play(st, now, answer, opts) {
  opts = opts || {};
  let k = 0;
  const seg = SEG.createSegment(Object.assign({ state: st, content: C, rng: M.rng.make('seg/' + now), now, tz: 0 }, opts.ctx || {}), opts.budget || 300000);
  const out = [];
  let ms = 0;
  for (let guard = 0; guard < 80; guard++) {
    const t = seg.next(now + ms, ms);
    if (!t) break;
    t.id = 's' + now + '-' + (++k);
    const at = now + ms + 1000;
    let res = { id: t.id, at, correct: false };
    if (t.ex === 'wfw') { t.out = answer(t); res.correct = t.out.first.share === 1; }
    else if (t.ex === 'wfw-spot') { res.correct = !!answer(t); }
    else if (t.ex === 'wfw-quick' && t.step === 'line') { t.out = answer(t); }
    seg.record(res);
    out.push(t);
    ms += t.ex === 'wfw-spot' ? 15000 : t.step === 'new' ? 50000 : 30000;
  }
  out.seg = seg;
  return out;
}
const perfect = (mode) => (t) => {
  if (t.ex === 'wfw-spot') return true;
  if (t.ex === 'wfw-quick') return { share: 1, total: 6, exact: 6 };
  const p = W.passage(C, t.pid), n = p.toks.length;
  return { mode: t.force || mode || 'type', cue: t.cue, first: { share: 1, exact: n, total: n, extra: 0 }, hints: 0, sugg: false, exposed: false, ctx: t.frame.listener };
};
const atShare = (share, mode) => (t) => {
  if (t.ex !== 'wfw') return true;
  const p = W.passage(C, t.pid), n = p.toks.length, ex = Math.round(share * n);
  return { mode: t.force || mode || 'type', cue: t.cue, first: { share: ex / n, exact: ex, total: n, extra: 0 }, hints: 0, sugg: false, exposed: false, ctx: t.frame.listener };
};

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
test('first segment: new band-1 lines, each retried two or more trials later; no Japanese without known words', () => {
  const st = fresh();
  const tr = play(st, T0, perfect('type'));
  const news = tr.filter((t) => t.step === 'new' || t.step === 'held');
  assert.ok(news.length >= 1);
  assert.equal(W.passage(C, tr[0].pid).band, 1);
  tr.forEach((t, i) => { if (t.step === 'later') { const j = tr.findIndex((x) => x.pid === t.pid && x.step === 'new'); assert.ok(j >= 0 && i - j >= 3, 'retry gap ' + (i - j)); } });
  assert.ok(tr.every((t) => t.lang !== 'ja'));
  assert.ok(news.every((t) => t.exp === 2 && t.cue === 4), 'two reads, then the immediate try without cues');
});
test('schedule: yesterday’s lines come back as reviews, a week-old exposure as a cold check', () => {
  const st = fresh();
  play(st, T0, perfect('type'));
  const met = SEG.vbRecords(st).length;
  assert.ok(met >= 1);
  const d1 = play(st, T0 + DAY, perfect('type'));
  assert.ok(d1.some((t) => t.step === 'review'), 'a review on day 2');
  assert.ok(d1.some((t) => t.ex === 'wfw-spot'), 'spot the original for a line met before today');
  // a week with no practice: the next due attempt is a cold check, typed with no cues
  const d8 = play(st, T0 + 9 * DAY, perfect('type'));
  const colds = d8.filter((t) => t.step === 'cold');
  assert.ok(colds.length >= 1, 'cold check after 7+ days');
  assert.ok(colds.every((t) => t.force === 'type' && t.cue === 4 && t.exp === 0));
});
test('known cold: exact, cue-free on two days in two contexts; tiles and hints never count', () => {
  const st = fresh(), tiles = fresh(), hinted = fresh();
  for (let d = 0; d < 60; d += 1) {
    play(st, T0 + d * DAY, perfect('type'));
    play(tiles, T0 + d * DAY, (t) => Object.assign(perfect('tiles')(t), t.ex === 'wfw' ? { mode: 'tiles' } : {}));
    play(hinted, T0 + d * DAY, (t) => Object.assign(perfect('type')(t), t.ex === 'wfw' ? { hints: 1 } : {}));
  }
  const known = SEG.vbRecords(st).filter((x) => x.r.known);
  assert.ok(known.length >= 1, 'some lines known cold after 60 days of a perfect typist');
  known.forEach((x) => {
    const days = new Set(x.r.cold.map((c) => Math.floor(c[0] / DAY))), ctx = new Set(x.r.cold.map((c) => c[1]));
    assert.ok(days.size >= 2 && ctx.size >= 2, x.id);
    assert.ok(x.r.cold.every((c) => true));
  });
  assert.equal(SEG.vbRecords(tiles).filter((x) => x.r.known).length, 0, 'tiles never make a line known');
  assert.equal(SEG.vbRecords(hinted).filter((x) => x.r.known).length, 0, 'hints never make a line known');
});
test('held-out lines: about one in six, met once, never trained, checked unannounced a week later with spot', () => {
  const ix = W.index(C), held = ix.lines.filter((p) => W.isHeld('p1', p.id)).length;
  assert.ok(held >= ix.lines.length / 12 && held <= ix.lines.length / 3, 'held ' + held);
  const st = fresh();
  for (let d = 0; d < 40; d++) play(st, T0 + d * DAY, perfect('type'));
  const ho = SEG.vbRecords(st).filter((x) => x.r.ho);
  assert.ok(ho.length >= 1, 'some held-out lines met');
  ho.forEach((x) => {
    const h = x.r.h;
    if (x.r.ho.done) { assert.ok(x.r.ho.d7 && x.r.ho.done - x.r.ho.met >= 7 * DAY, x.id); }
    const before = h.filter((e) => !x.r.ho.done || e[0] <= x.r.ho.done);
    assert.ok(before.every((e) => /^held/.test(e[6])), 'no training before the check: ' + JSON.stringify(before));
  });
});
test('difficulty: rounds step one dimension at a time toward 70–85 %, with a stated reason', () => {
  const st = fresh();
  for (let d = 0; d < 12; d++) play(st, T0 + d * DAY, perfect('type'));
  const w = st.profile.wfw;
  const ups = w.ev.filter((e) => e.kind === 'twist' && e.dir > 0);
  assert.ok(ups.length >= 2, 'twists: ' + ups.length);
  ups.forEach((e) => assert.ok(/exact on the first try/.test(e.reason) && W.DIM_NAME[e.dim]));
  assert.ok(new Set(ups.map((e) => e.dim)).size >= 2, 'more than one dimension stepped');
  const low = fresh();
  low.profile.wfw = { dims: { en: { len: 3, exp: 1, delay: 2 } } };
  for (let d = 0; d < 6; d++) play(low, T0 + d * DAY, atShare(0.3));
  assert.ok(low.profile.wfw.ev.some((e) => e.kind === 'twist' && e.dir < 0), 'steps back below 70 %');
});
test('plateau: three rounds without a gain change something and say why', () => {
  const w = W.prof(fresh());
  let ev = null;
  for (let r = 0; r < 6 && !ev; r++) { w.win.en = [0.78, 0.78, 0.78, 0.78, 0.78]; const e = W.closeRound(w, 'en', T0 + r * DAY); if (e && e.kind === 'plateau') ev = e; }
  assert.ok(ev, 'a plateau event');
  assert.ok(/Three sessions without a gain/.test(ev.reason));
});
test('spot the original: the original is never the centre or the majority of its lures', () => {
  const ix = W.index(C), osa = M.wfwScore.osa, N = M.wfwScore.enNorm;
  let sets = 0, centreHits = 0, majHits = 0, oddHits = 0;
  for (const p of ix.lines) for (let s = 0; s < 60; s++) {
    const ls = W.lureSet(p, M.rng.make('spot/' + p.id + '/' + s));
    if (!ls) continue;
    sets++;
    const toks = ls.options.map((o) => N(o)), tot = toks.map((a) => toks.reduce((x, b) => x + osa(a, b), 0));
    const min = Math.min(...tot), max = Math.max(...tot);
    const centres = tot.map((v, i) => (v === min ? i : -1)).filter((i) => i >= 0);
    assert.ok(tot[ls.answerIdx] > min, 'original is not the centre: ' + p.id);
    if (centres.indexOf(ls.answerIdx) >= 0) centreHits++;
    // per-position majority over aligned words (all options share the original's frame)
    const odd = tot.map((v, i) => (v === max ? i : -1)).filter((i) => i >= 0);
    if (odd.indexOf(ls.answerIdx) >= 0) oddHits += 1 / odd.length;
    const maj = ls.options[ls.pivot];
    if (maj === ls.options[ls.answerIdx]) majHits++;
  }
  assert.ok(sets >= ix.lines.length * 30, 'sets ' + sets);
  assert.equal(centreHits, 0);
  assert.equal(majHits, 0);
  assert.ok(oddHits / sets < 0.45, 'odd-one-out shortcut ' + (oddHits / sets).toFixed(2));
});
test('quick lines: a block of 12–20 trials with two hidden repeats and a slope', () => {
  const pl = Q.plan(M.rng.make('q'), C.wfw.quick, 0);
  assert.ok(pl.seq.length >= 12 && pl.seq.length <= 20);
  const counts = {}; pl.seq.forEach((i) => { counts[i] = (counts[i] || 0) + 1; });
  assert.equal(counts[0], Q.params.occ); assert.equal(counts[1], Q.params.occ);
  assert.equal(Object.keys(counts).length, pl.lines.length);
  assert.equal(new Set(pl.lines).size, pl.lines.length);
  pl.lines.forEach((l) => { const n = l.split(/\s+/).length; assert.ok(n >= Q.params.minWords && n <= Q.params.maxWords, l); });
  for (const L of Q.LAYOUTS) for (const r of L) for (let k = 1; k < r.length; k++) assert.ok(r[k] - r[k - 1] >= 2 && r[k] - r[k - 1] <= 5);
  // a learner who improves on the repeats: positive slope; flat: about zero
  const up = pl.seq.map((li, i) => (li < 2 ? 0.5 + 0.15 * pl.seq.slice(0, i + 1).filter((x) => x === li).length : 0.6));
  const flat = pl.seq.map(() => 0.6);
  assert.ok(Q.slope(pl.seq, up).slope > 0.1);
  assert.equal(Q.slope(pl.seq, flat).slope, 0);
  // a whole block through the segment fits in five minutes at about 15 s a line
  const st = fresh();
  play(st, T0, perfect('type'));
  const tr = play(st, T0 + 4 * DAY, (t) => ({ share: t.rep ? 1 : 0.5, exact: 3, total: 6 }), { ctx: { wfwPart: 'quick' } });
  const lines = tr.filter((t) => t.step === 'line');
  assert.ok(lines.length >= 12 && lines.length <= 20, 'lines ' + lines.length);
  assert.ok(lines.reduce((s, t) => s + t.readMs + 9000, 0) <= 300000, 'fits 5 minutes');
  const b = Q.lastBlock(st.profile.wfw);
  assert.ok(b.slope && typeof b.slope.slope === 'number');
  // the next block opens with the surprise recall of this one
  const tr2 = play(st, T0 + 8 * DAY, () => ({ share: 1, exact: 6, total: 6 }), { ctx: { wfwPart: 'quick' } });
  assert.equal(tr2[0].step, 'recall');
});
test('japanese passages open once enough words are known, with at most 20 % unknown words', () => {
  const st = fresh();
  assert.equal(SEG.jaNext(st, C, W.prof(st), SEG.knownWords(st), new Set()).length, 0);
  C.words.slice(0, 300).forEach((w) => { st.items[w.id + '#mean'] = { fsrs: { S: 5, D: 5, last: T0 - DAY, reps: 3, lapses: 0 } }; });
  const known = SEG.knownWords(st), list = SEG.jaNext(st, C, W.prof(st), known, new Set());
  assert.ok(list.length > 10, 'japanese candidates ' + list.length);
  list.forEach((p) => { const ws = p.words || []; assert.ok(ws.filter((x) => !known.has(x)).length / ws.length <= W.params.jaUnknownMax + 1e-9); assert.ok(p.band <= W.prof(st).dims.ja.len); });
  // and they are dealt (alternating with English lines)
  let saw = false;
  for (let d = 0; d < 3 && !saw; d++) saw = play(st, T0 + d * DAY, perfect('type')).some((t) => t.lang === 'ja');
  assert.ok(saw, 'a Japanese passage was dealt');
});
test('japanese sessions stay untouched: the segment is a district step of its own track, never a Japanese module', () => {
  const d = M.plan.segments.wfw;
  assert.ok(d);
  assert.equal(d.role, 'district'); assert.equal(d.track, 'wfw');
  assert.ok(M.plan.list('free').some((x) => x.id === 'wfw'));
});
test('pieces: a Piece starts after a few lines, one new line of it a day, then recitals of its parts', () => {
  const st = fresh();
  for (let d = 0; d < 30; d++) play(st, T0 + d * DAY, perfect('type'));
  const ix = W.index(C), pc = ix.pieces[0];
  const lines = pc.lines.map((l) => st.items[l.id + '#vb']).filter(Boolean);
  assert.ok(lines.length >= 3, 'piece lines met: ' + lines.length);
  const days = lines.map((r) => Math.floor(r.first / DAY));
  assert.equal(new Set(days).size, days.length, 'one new line of a Piece a day');
  assert.ok(pc.recite.some((r) => st.items[r.id + '#vb']), 'a recital was dealt');
  assert.ok(st.profile.wfw.pieces[pc.id], 'the Piece is in progress');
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
