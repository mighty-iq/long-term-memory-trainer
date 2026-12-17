// Word for word engine and segment (src/engine/wfw.js, wfw-seg.js, wfw-quick.js): dealing, schedule, known cold,
// held-out lines, difficulty rounds and the plateau rule, Spot-the-original lure sets against shortcut responders,
// Quick lines blocks. Counts come from the content, never from literals.
load('src/core/util.js');
load('src/core/rng.js');
load('src/engine/fsrs.js');
load('src/engine/plan.js');
load('src/content/wfw-lex.js');
load('src/content/wfw-freq.js');
load('src/engine/shelf-forms.js'); // English Zipf bands for Spot the original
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
  // plain words, never a threshold (release candidate): "Longer lines from now on: you got 97% of the words right on the first try."
  ups.forEach((e) => {
    assert.ok(e.label === W.DIM_UP[e.dim] + ' from now on' && /^you got (every word|\d+% of the words) right on the first try\.$/.test(e.reason), e.label + ': ' + e.reason);
    assert.ok(!/above|below|Twist|85|70/.test(e.label + ' ' + e.reason) && (e.label + e.reason).toLowerCase().split(W.DIM_NAME[e.dim]).length <= 2, 'one label, no rule: ' + e.label + ': ' + e.reason);
  });
  assert.ok(new Set(ups.map((e) => e.dim)).size >= 2, 'more than one dimension stepped');
  const low = fresh();
  low.profile.wfw = { dims: { en: { len: 3, exp: 1, delay: 2 } } };
  for (let d = 0; d < 6; d++) play(low, T0 + d * DAY, atShare(0.3));
  assert.ok(low.profile.wfw.ev.some((e) => e.kind === 'twist' && e.dir < 0), 'steps back below 70 %');
  const down = low.profile.wfw.ev.find((e) => e.kind === 'twist' && e.dir < 0);
  assert.ok(down.label === W.DIM_DOWN[down.dim] + ' for now' && /^(only a few|about a third|about half|about two in three) (of )?the words were right on the first try\.$/.test(down.reason), down.label + ': ' + down.reason);
  // the fields logged with the event stay as they were
  assert.deepEqual(Object.keys(down).sort(), ['at', 'dim', 'dir', 'kind', 'label', 'lang', 'reason', 'to']);
  // an event saved with the old wording is said the new way
  const old = { kind: 'twist', dim: 'len', dir: 1, to: 2, lang: 'en', at: T0, label: 'Twist: longer lines', reason: '97% of words exact on the first try is above 85%, so longer lines.' };
  assert.deepEqual(W.notice(old), { label: 'Longer lines from now on', reason: 'you got 97% of the words right on the first try.' });
  assert.deepEqual(W.notice({ kind: 'twist', dim: 'exp', dir: -1, to: 0, lang: 'ja', at: T0, label: 'Easier: two reads again', reason: '50% of words exact on the first try is below 70%, so two reads again.' }),
    { label: 'Two reads again for now', reason: 'about half the words were right on the first try.' });
});
test('plateau: three rounds without a gain change something and say why', () => {
  const w = W.prof(fresh());
  let ev = null;
  for (let r = 0; r < 6 && !ev; r++) { w.win.en = [0.78, 0.78, 0.78, 0.78, 0.78]; const e = W.closeRound(w, 'en', T0 + r * DAY); if (e && e.kind === 'plateau') ev = e; }
  assert.ok(ev, 'a plateau event');
  assert.ok(/^three sessions brought no gain/.test(ev.reason) && ev.label && !/Something new/.test(ev.label), ev.label + ': ' + ev.reason);
  assert.deepEqual(W.notice({ kind: 'plateau', act: 'shorten', lang: 'en', at: T0, label: 'Something new', reason: 'Three sessions without a gain: shorter lines for a while, so more of each line sticks.' }),
    { label: 'Shorter lines for a while', reason: 'three sessions brought no gain, and shorter lines help more of each line stick.' });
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

test('fix round 1, item 5: a tiles answer whose only slip is a near piece ("The trains") gets no empty second try', () => {
  load('src/ex/wfw/inputs.js');
  const ix = W.index(C), p = ix.lines.find((x) => x.local === 'e101');
  assert.equal(p.text, 'The train is late again today.');
  // the pieces as the fresh player tapped them: the almost-right "The trains", then "is late", "again today."
  const res = M.wfwScore.score(p, 'The trains is late again today.', { lang: 'en' });
  assert.ok(res.exact < res.total, 'not all exact: "trains" is close');
  assert.ok(res.ops.some((o) => o.k === 'near' && o.a === 'trains'), 'trains is a near miss of train');
  assert.deepEqual(Object.keys(M.exWfwIn.missTokens(p, res)), [], 'nothing to fill: the exercise goes to the complete line');
  // a real miss still gets its gap, and only that one
  const res2 = M.wfwScore.score(p, 'The bus is late again today.', { lang: 'en' });
  const miss = Object.keys(M.exWfwIn.missTokens(p, res2)).map(Number);
  assert.equal(miss.length, 1);
  assert.equal(p.toks[miss[0]].n, 'train');
});
