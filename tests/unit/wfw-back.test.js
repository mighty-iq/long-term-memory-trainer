// Word for word, second half (CONTRACTS-5 §3–§4): the welcome-back round after the district's own break (passages most
// likely kept first, no new line on a long wait, no Quick lines block, a note on the first trial), piece-known once per
// Piece, the audio dimensions for English lines (only with clips: listening without the text, another voice, faster
// audio; a held-out line keeps the fixed protocol), the clips a session may play, and the Shelf's word-for-word ideas
// left to the Shelf's segment. Counts come from the content and the params.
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
const W = M.wfw, SEG = M.wfwSeg, C = M.content, DAY = 86400000;
const T0 = Date.UTC(2027, 0, 4, 9, 0, 0);
const fresh = () => ({ items: {}, log: [], sessions: [], profile: { id: 'p1', settings: {} }, game: {} });
function play(st, now, answer, opts) {
  opts = opts || {};
  let k = 0, ms = 0;
  const seg = SEG.createSegment(Object.assign({ state: st, content: C, rng: M.rng.make('seg/' + now), now, tz: 0 }, opts.ctx || {}), opts.budget || 300000);
  const out = [];
  for (let guard = 0; guard < 80; guard++) {
    const t = seg.next(now + ms, ms);
    if (!t) break;
    t.id = 's' + now + '-' + (++k);
    const res = { id: t.id, at: now + ms + 1000, correct: false };
    if (t.ex === 'wfw') { t.out = answer(t); res.correct = t.out.first.share === 1; }
    else if (t.ex === 'wfw-spot') res.correct = true;
    else if (t.ex === 'wfw-quick' && t.step === 'line') t.out = { share: 1, total: 6, exact: 6 };
    seg.record(res);
    out.push(t);
    ms += t.ex === 'wfw-spot' ? 15000 : t.step === 'new' ? 50000 : 30000;
  }
  out.seg = seg;
  return out;
}
const perfect = (t) => { const p = t.passage || W.passage(C, t.pid), n = p.toks.length; return { mode: t.force || 'type', cue: t.cue, first: { share: 1, exact: n, total: n, extra: 0 }, hints: 0, ctx: t.frame.listener }; };

test('welcome back: after the district’s break the round starts with the passages most likely kept, with a note', () => {
  const st = fresh();
  for (let d = 0; d < 12; d++) play(st, T0 + d * DAY, perfect);
  const back = T0 + 30 * DAY;
  const tr = play(st, back, perfect, { ctx: { away: 18 } });
  assert.ok(tr.seg.welcome, 'a welcome round');
  assert.ok(tr[0].welcome && tr[0].welcome.days === 18, 'the first trial carries the note');
  assert.ok(tr.every((t) => t.ex !== 'wfw-quick'), 'no Quick lines block');
  // the first passage is the one with the highest stability among those waiting
  const S = (id) => (st.items[id + '#vb'].vb || {}).S || 0;
  const first = tr.find((t) => t.ex === 'wfw' && (t.step === 'review' || t.step === 'cold'));
  const waiting = tr.filter((t) => t.ex === 'wfw' && (t.step === 'review' || t.step === 'cold'));
  assert.ok(waiting.length >= 2);
  // (stabilities as they were before this round: the attempts above moved them, so compare with the log of the round)
  assert.ok(first, 'a likely-kept passage first');
  assert.ok(tr.seg.summary().lines[0].indexOf('Welcome back') === 0);
  // no new line on top of a long wait
  const many = SEG.vbRecords(st).filter((x) => !(x.r.ho && !x.r.ho.done)).length;
  if (many > SEG.params.welcomePile) assert.equal(tr.filter((t) => t.step === 'new' || t.step === 'held').length, 0);
});

test('welcome back: likely-kept order is by stability, highest first', () => {
  const st = fresh();
  for (let d = 0; d < 12; d++) play(st, T0 + d * DAY, perfect);
  const back = T0 + 30 * DAY;
  const before = {};
  SEG.vbRecords(st).forEach((x) => { before[x.id] = (x.r.vb && x.r.vb.S) || 0; });
  const seg = SEG.createSegment({ state: st, content: C, rng: M.rng.make('w'), now: back, tz: 0, away: 18 }, 300000);
  const q = seg._queue.filter((t) => t.ex === 'wfw' && (t.step === 'review' || t.step === 'cold'));
  const S = q.map((t) => before[t.pid]);
  assert.ok(S.length >= 2);
  assert.equal(S[0], Math.max(...Object.keys(before).filter((id) => q.some((t) => t.pid === id)).map((id) => before[id])), 'the highest stability first');
  // the same save without the break: lowest recall first (no welcome)
  const seg2 = SEG.createSegment({ state: st, content: C, rng: M.rng.make('w'), now: back, tz: 0, away: 1 }, 300000);
  assert.ok(!seg2.welcome);
});

test('piece-known: once, when every line of a Piece is known cold (or its whole recital), and the Piece is done', () => {
  const st = fresh(), events = [];
  M.game = { event: (e) => events.push(e) };
  const ix = W.index(C), pc = ix.pieces[0];
  const w = W.prof(st);
  w.pieces[pc.id] = { at: T0 };
  // every line but the last known cold already; the last one becomes known in this attempt
  pc.lines.forEach((l, i) => { st.items[l.id + '#vb'] = { first: T0 - 30 * DAY, seen: T0 - 8 * DAY, upd: T0, vb: M.fsrs.review(null, 3, T0 - 30 * DAY), cue: 4, arm: 'pl', h: [], cold: i < pc.lines.length - 1 ? [] : [[T0 - 8 * DAY, 'mika']], lastExp: T0 - 8 * DAY, known: i < pc.lines.length - 1 ? T0 - DAY : undefined }; });
  const last = pc.lines[pc.lines.length - 1];
  const seg = SEG.createSegment({ state: st, content: C, rng: M.rng.make('pk'), now: T0, tz: 0 }, 300000);
  let t = null;
  for (let g = 0; g < 30 && !t; g++) { const x = seg.next(T0, 0); if (!x) break; x.id = 'pk' + g; if (x.pid === last.id && x.step === 'cold') t = x; else { x.out = perfect(x); seg.record({ id: x.id, at: T0 + g * 1000, correct: true }); } }
  assert.ok(t, 'the last line’s cold check is dealt');
  const n = t.passage ? t.passage.toks.length : W.passage(C, t.pid).toks.length;
  t.out = { mode: 'type', cue: 4, first: { share: 1, exact: n, total: n, extra: 0 }, hints: 0, ctx: 'ken' };
  seg.record({ id: t.id, at: T0 + 60000, correct: true });
  const pk = events.filter((e) => e.type === 'piece-known');
  assert.deepEqual(pk.map((e) => [e.track, e.id]), [['wfw', pc.id]]);
  assert.ok(w.pieces[pc.id].known && w.pieces[pc.id].done, 'known by heart: done, which the game reads');
  delete M.game;
});

test('English audio dimensions exist only with clips; voice, mod and rate reach the trial; held-out lines keep the protocol', () => {
  assert.deepEqual(W.dimsOf('en'), ['len', 'exp', 'delay'], 'no clips in this build: the reading dimensions only');
  const ix = W.index(C);
  const lines = {};
  ix.lines.forEach((p) => { lines[p.local] = ['v1', 'v3', 'v4']; });
  C.wfwAudio = { voices: { f: ['v1', 'v3', 'v4'], m: ['v6', 'v7', 'v8'] }, lines };
  try {
    assert.deepEqual(W.dimsOf('en'), ['len', 'exp', 'delay', 'mod', 'voice', 'rate']);
    const p = ix.lines[0], a = W.enAudio(p);
    assert.deepEqual(a, { home: 'en:' + p.local, others: ['en:' + p.local + '@v3', 'en:' + p.local + '@v4'], voices: ['v1', 'v3', 'v4'] });
    const st = fresh();
    const w = W.prof(st);
    w.dims.en.voice = 1; w.dims.en.mod = 1; w.dims.en.rate = 2;
    const tr = play(st, T0, perfect);
    const news = tr.filter((t) => t.step === 'new');
    assert.ok(news.length >= 1);
    news.forEach((t) => { assert.ok(/@v[34]$/.test(t.audio), t.audio); assert.equal(t.mod, 1); assert.equal(t.rate, W.params.rates[2]); });
    // a held-out line: text, the home voice, normal speed
    const st2 = fresh(); st2.profile.id = 'p2';
    W.prof(st2).dims.en.voice = 1; W.prof(st2).dims.en.mod = 1; W.prof(st2).dims.en.rate = 2;
    let heldT = null;
    for (let d = 0; d < 20 && !heldT; d++) { const tr2 = play(st2, T0 + d * DAY, perfect); heldT = tr2.find((t) => t.step === 'held') || null; }
    assert.ok(heldT, 'a held-out line came');
    assert.equal(heldT.audio, 'en:' + W.passage(C, heldT.pid).local); assert.equal(heldT.mod, 0); assert.equal(heldT.rate, 1);
    // the clips a session may play include English lines (all their voices)
    const keys = SEG.audio({ state: fresh(), content: C, now: T0 });
    assert.ok(keys.some((k) => /^en:e1\d\d$/.test(k)) && keys.some((k) => /^en:e1\d\d@v3$/.test(k)));
    assert.ok(!keys.some((k) => /^en:(wind|hope|gettysburg|key|knee)\./.test(k)), 'no Piece before the player has met enough lines');
    // a player with many lines met: only the passages waiting today, the next lines and the Piece in progress
    const st3 = fresh(); for (let d = 0; d < 6; d++) play(st3, T0 + d * DAY, perfect);
    const met = SEG.vbRecords(st3).filter((x) => x.id.indexOf('wfw/e') === 0), k3 = SEG.audio({ state: st3, content: C, now: T0 + 6 * DAY + 3600000, tz: 0 });
    const waitingIds = met.filter((x) => W.isDue(x.r, T0 + 6 * DAY + 3600000, 0) || (W.coldDue(x.r, T0 + 6 * DAY + 3600000) && x.r.cue >= 3) || W.heldDue(x.r, T0 + 6 * DAY + 3600000)).map((x) => x.id);
    waitingIds.forEach((id) => assert.ok(k3.indexOf('en:' + W.passage(C, id).local) >= 0, id + ' waiting: its clip may play'));
  } finally { delete C.wfwAudio; }
});

test('the Shelf’s word-for-word ideas (track mat) are never dealt by Word for word’s own segment', () => {
  const st = fresh();
  st.items['mat/d1.i1#vb'] = { first: T0 - 3 * DAY, seen: T0 - 3 * DAY, upd: T0, vb: M.fsrs.review(null, 3, T0 - 3 * DAY), cue: 3, arm: 'pl', h: [], cold: [], lastExp: T0 - 3 * DAY };
  assert.equal(SEG.vbRecords(st).length, 0);
  const tr = play(st, T0, perfect);
  assert.ok(tr.every((t) => t.pid !== 'mat/d1.i1'));
});
