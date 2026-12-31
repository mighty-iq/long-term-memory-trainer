// Word for word hooks for other owners (CONTRACTS-5 §3, CONTRACTS-6 §5): the Weekly Cup's fixed round (the same lines for
// everyone for a seed, whatever the save; never a training line; no audio; marks for the share grid), the measurement rows
// (held-out lines and their twins at the protocol's age: 11 days, 7 for those of v2.0; checks a week or more apart;
// training rows with their gaps), the game's event for a Piece, and the Shelf's ideas left to the Shelf. Counts come from
// the content and params.
load('tests/sim/rehearsal-player.js');
M.wfwPlayer.FILES.forEach((f) => load(f)); readJSON('src/manifest.d/packs21.json').content.forEach((f) => load(f));
const W = M.wfw, SEG = M.wfwSeg, C = M.content, DAY = 86400000, MIN = 60000;
const T0 = Date.UTC(2027, 0, 4, 9, 0, 0);
const fresh = () => ({ items: {}, log: [], sessions: [], profile: { id: 'p1', settings: {} }, game: {} });
const cupCtx = (st, seed, n, rng) => ({ state: st, content: C, rng: M.rng.make(rng || 'r'), now: T0, tz: 0, fixed: { week: '2027-W01', seed: 'cup/2027-W01/x/1', part: { id: 'wfw', ms: 120000, fixed: { seed, n } } } });

test('Cup: the same lines for every player for a seed, whatever the save and the session rng', () => {
  const a = fresh(), b = fresh();
  // b has trained a lot of lines
  const ix = W.index(C);
  ix.lines.slice(0, 20).forEach((p, i) => { b.items[p.id + '#vb'] = { first: T0 - 40 * DAY, seen: T0 - DAY, upd: T0, vb: null, cue: 4, arm: 'pl', h: [], cold: [], lastExp: T0 - DAY }; });
  b.profile.id = 'someone-else';
  const ta = [], tb = [];
  const sa = SEG.createSegment(cupCtx(a, 'seed-1', 5, 'one'), 120000), sb = SEG.createSegment(cupCtx(b, 'seed-1', 5, 'two'), 120000);
  for (let t; (t = sa.next(T0, 0));) ta.push(t);
  for (let t; (t = sb.next(T0, 0));) tb.push(t);
  assert.equal(ta.length, 5);
  assert.deepEqual(ta.map((t) => t.passage.text), tb.map((t) => t.passage.text));
  assert.deepEqual(ta.map((t) => t.frame.listener), tb.map((t) => t.frame.listener));
  const other = SEG.createSegment(cupCtx(a, 'seed-2', 5), 120000);
  const to = []; for (let t; (t = other.next(T0, 0));) to.push(t);
  assert.notDeepEqual(to.map((t) => t.passage.text), ta.map((t) => t.passage.text), 'another week, other lines');
  // never a training line, never a record key, no audio, first letters on every device
  const train = new Set(Object.values(ix.byId).map((p) => p.text));
  for (const t of ta) {
    assert.ok(!train.has(t.passage.text));
    assert.equal(t.key, null); assert.equal(t.step, 'cup'); assert.equal(t.force, 'letters'); assert.ok(!t.passage.audioKey);
    const n = t.passage.words.length;
    assert.ok(n >= M.wfwQuick.params.minWords && n <= M.wfwQuick.params.maxWords, t.passage.text);
  }
  assert.deepEqual(SEG.audio(cupCtx(a, 'seed-1', 5)), []);
  assert.equal(SEG.eligible(cupCtx(a, 'seed-1', 5)), 1);
});

test('Cup: n from the part (or the default), the seed from the part or the Cup itself', () => {
  const st = fresh();
  const count = (ctx) => { const s = SEG.createSegment(ctx, 120000); let k = 0; while (s.next(T0, 0)) k++; return k; };
  assert.equal(count(cupCtx(st, 'x', 3)), 3);
  assert.equal(count({ state: st, content: C, rng: M.rng.make('r'), now: T0, fixed: { seed: 'only-cup', part: { id: 'wfw' } } }), SEG.params.cupN);
  assert.equal(count({ state: st, content: C, rng: M.rng.make('r'), now: T0, fixed: { seed: 's', n: 2 } }), 2);
});

test('Cup: playing it leaves the save untouched; marks and score for the share grid', () => {
  const st = fresh(), before = JSON.stringify(st);
  const s = SEG.createSegment(cupCtx(st, 'seed-1', 4), 120000);
  const outs = [{ first: { share: 1, exact: 6, total: 6 } }, { first: { share: 0.5, exact: 3, total: 6 } }, { idk: true, first: { share: 0, exact: 0, total: 7 } }, { first: { share: 1, exact: 5, total: 5 } }];
  let k = 0;
  for (let t; (t = s.next(T0, 0));) { t.id = 'c' + k; t.out = outs[k]; s.record({ id: t.id, at: T0 + k * 1000, correct: outs[k].first.share === 1 }); k++; }
  assert.equal(JSON.stringify(st), before);
  const sum = s.summary();
  assert.deepEqual(sum.marks, [1, 0, 2, 1]);
  assert.equal(sum.n, 4); assert.equal(sum.correct, 2); assert.equal(sum.of, 4);
  assert.match(sum.lines[0], /2 of 4 lines word for word · 14 of 24 words/);
});

test('measureData: held-out lines with their week-later checks, trained lines with cold checks, firsts and reviews', () => {
  const st = fresh(), ix = W.index(C), held = ix.lines[0], tr = ix.lines[1];
  // a held-out line: met once, checked typed and spotted a week later
  W.newRec(st, held.id, T0, { arm: 'pl' }, null, true);
  W.apply(st, held.id, { at: T0, tz: 0, step: 'held', mode: 'type', cue: 4, share: 0.5, exact: 3, total: 6 });
  st.log.push({ id: 'a-1', ex: 'wfw', key: held.id + '#vb', at: T0, correct: false, x: { sh: 50, md: 'type', cu: 4, st: 'held', hn: 0, sg: 0, lg: 'en' } });
  W.apply(st, held.id, { at: T0 + 7 * DAY, tz: 0, step: 'held7', mode: 'type', cue: 4, share: 0.25, exact: 1, total: 4 });
  W.apply(st, held.id, { at: T0 + 7 * DAY + 60000, tz: 0, step: 'held7spot', mode: 'spot', cue: 4, share: 1, exact: 0, total: 0 });
  st.log.push({ id: 'b-1', ex: 'wfw', key: held.id + '#vb', at: T0 + 7 * DAY, correct: false, x: { sh: 25, md: 'type', cu: 4, st: 'held7', hn: 0, sg: 0, lg: 'en' } });
  // a trained line: new, retry, review next day (with its stability logged), cold check eight days after its last exposure
  W.newRec(st, tr.id, T0, { arm: 'pl' }, null, false);
  const att = [[T0, 'new', 60, 'type', 4], [T0 + 600000, 'later', 80, 'type', 3], [T0 + DAY, 'review', 100, 'letters', 3], [T0 + 9 * DAY, 'cold', 100, 'type', 4]];
  att.forEach((a, i) => {
    const S = st.items[tr.id + '#vb'].vb ? Math.round(st.items[tr.id + '#vb'].vb.S * 100) / 100 : null;
    W.apply(st, tr.id, { at: a[0], tz: 0, step: a[1], mode: a[3], cue: a[4], share: a[2] / 100, exact: a[2] === 100 ? 6 : 3, total: 6 });
    st.log.push({ id: 'c-' + i, ex: 'wfw', key: tr.id + '#vb', at: a[0], correct: a[2] === 100, x: { sh: a[2], md: a[3], cu: a[4], st: a[1], hn: 0, sg: 0, lg: 'en', S } });
  });
  // a line whose first later-day attempt was tiles: no first row
  const tl = ix.lines[2];
  W.newRec(st, tl.id, T0, { arm: 'pl' }, null, false);
  st.log.push({ id: 'e-1', ex: 'wfw', key: tl.id + '#vb', at: T0, correct: true, x: { sh: 100, md: 'type', cu: 4, st: 'new', hn: 0, sg: 0, lg: 'en' } });
  st.log.push({ id: 'e-2', ex: 'wfw', key: tl.id + '#vb', at: T0 + 2 * DAY, correct: true, x: { sh: 100, md: 'tiles', cu: 1, st: 'review', hn: 0, sg: 0, lg: 'en' } });
  st.log.push({ id: 'd-1', ex: 'wfw-quick', key: null, at: T0 + 2 * DAY, correct: true });
  // fix round 1 (S2): tr was first met on the held line's day, so it is a twin: its week check (twin7) is its row in the
  // contrast, whatever its cue level; its cold check (a sample selected by cue level) stays out of the item
  W.apply(st, tr.id, { at: T0 + 7 * DAY + 120000, tz: 0, step: 'twin7', mode: 'type', cue: 4, share: 0.5, exact: 3, total: 6 });
  // a trained line met on another day is no twin: its cold check is a row of kind 'cold'
  const ct = ix.lines[3];
  W.newRec(st, ct.id, T0 + 2 * DAY, { arm: 'pl' }, null, false);
  W.apply(st, ct.id, { at: T0 + 2 * DAY, tz: 0, step: 'new', mode: 'type', cue: 4, share: 1, exact: 6, total: 6 });
  st.log.push({ id: 'f-1', ex: 'wfw', key: ct.id + '#vb', at: T0 + 2 * DAY, correct: true, x: { sh: 100, md: 'type', cu: 4, st: 'new', hn: 0, sg: 0, lg: 'en' } });
  W.apply(st, ct.id, { at: T0 + 10 * DAY, tz: 0, step: 'cold', mode: 'type', cue: 4, share: 0, exact: 0, total: 6, idk: true });
  st.log.push({ id: 'f-2', ex: 'wfw', key: ct.id + '#vb', at: T0 + 10 * DAY, correct: false, idk: true, x: { sh: 0, md: 'type', cu: 4, st: 'cold', hn: 0, sg: 0, lg: 'en' } });
  // S1: a second held line answered "I don't know" at its week check: a miss kept as one, not a cued attempt
  const h2 = ix.lines[4];
  W.newRec(st, h2.id, T0, { arm: 'pl' }, null, true);
  W.apply(st, h2.id, { at: T0, tz: 0, step: 'held', mode: 'type', cue: 4, share: 0.5, exact: 3, total: 6 });
  W.apply(st, h2.id, { at: T0 + 8 * DAY, tz: 0, step: 'held7', mode: 'type', cue: 4, share: 0.4, exact: 2, total: 5, idk: true });
  const md = W.measureData(st, T0 + 20 * DAY, { content: C, tz: 0 });
  assert.equal(md.track, 'wfw');
  const h = md.items.find((x) => x.id === held.id), t = md.items.find((x) => x.id === tr.id);
  assert.equal(h.held, true); assert.equal(h.firstMet, T0); assert.equal(h.lang, 'en');
  assert.deepEqual(h.checks.map((c) => [c.day, c.gap, c.form, c.ok, c.cueFree]), [[7, 7, 'type', 0.25, true], [7, 7, 'spot', 1, true]]);
  assert.ok(st.items[held.id + '#vb'].ho.done, 'the week check completes the hold-out');
  assert.equal(t.held, false); assert.equal(t.kind, 'twin'); assert.equal(t.checks.length, 1);
  assert.deepEqual([t.checks[0].day, t.checks[0].gap, t.checks[0].ok, t.checks[0].cueFree, t.checks[0].form], [7, 7, 0.5, true, 'type']);
  const c3 = md.items.find((x) => x.id === ct.id);
  assert.equal(c3.kind, 'cold'); assert.deepEqual(c3.checks.map((c) => [c.ok, c.idk, c.cueFree]), [[0, true, true]]);
  const i2 = md.items.find((x) => x.id === h2.id);
  assert.deepEqual(i2.checks.map((c) => [c.ok, c.idk, c.cueFree]), [[0, true, true]]);
  // a twin is listed before its check (m2 counts the days until the next check from it)
  assert.deepEqual(W.measureData(st, T0 + 3 * DAY, { content: C }).items.find((x) => x.id === tr.id).checks, []);
  // firsts: the trained lines' first attempts on a later day (never the held line, never a tiles attempt)
  assert.deepEqual(md.firsts.map((f) => [f.id, f.at, f.ok, f.form, f.d]), [[tr.id, T0 + DAY, 1, 'letters', tr.band], [ct.id, T0 + 10 * DAY, 0, 'type', ct.band]]);
  // reviews: later-day attempts with the gap since the last exposure and the stability before; held checks left out
  const rv = md.reviews.filter((r) => r.id === tr.id);
  assert.deepEqual(rv.map((r) => [r.at, r.gap, r.ok, r.cueFree]), [[T0 + DAY, Math.round(((DAY - 600000) / DAY) * 1e4) / 1e4, 1, false], [T0 + 9 * DAY, 8, 1, true]]);
  assert.ok(rv.every((r) => typeof r.S === 'number' && r.S > 0));
  assert.ok(!md.reviews.some((r) => r.id === held.id || r.id === tl.id));
  assert.ok(md.items.concat(md.firsts, md.reviews).every((r) => r.track === 'wfw'));
  // nothing after now
  assert.equal(W.measureData(st, T0 + DAY, { content: C }).items.find((x) => x.id === ct.id), undefined);
});

test('known cold (S11): a miss between two cold successes starts the count again; the two successes fall within 60 days', () => {
  const ix = W.index(C), p = ix.lines[5];
  const cold = (st, at, ok, ctx) => W.apply(st, p.id, { at, tz: 0, step: 'cold', mode: 'type', cue: 4, share: ok ? 1 : 0.5, exact: ok ? 6 : 3, total: 6, ctx });
  const base = () => { const st = fresh(); W.newRec(st, p.id, T0, { arm: 'pl' }, null, false); W.apply(st, p.id, { at: T0, tz: 0, step: 'new', mode: 'type', cue: 4, share: 1, exact: 6, total: 6 }); return st; };
  // success, miss, success: not known (the miss reset the count)
  let st = base();
  cold(st, T0 + 8 * DAY, true, 'a'); cold(st, T0 + 16 * DAY, false, 'b'); const r1 = cold(st, T0 + 24 * DAY, true, 'b');
  assert.ok(!r1.known && !st.items[p.id + '#vb'].known, 'a miss between resets');
  const r1b = cold(st, T0 + 32 * DAY, true, 'c');
  assert.ok(r1b.known, 'two fresh successes after the miss');
  // two successes 70 days apart: not known; a third within 60 days of the second: known
  st = base();
  cold(st, T0 + 8 * DAY, true, 'a'); const r2 = cold(st, T0 + 78 * DAY, true, 'b');
  assert.ok(!r2.known, 'outside the window');
  assert.ok(cold(st, T0 + 90 * DAY, true, 'c').known, 'within the window');
});

test('the round logs the schedule\u2019s stability before each attempt (x.S), null before the first', () => {
  const p = M.wfwPlayer.make({ seed: 'S', always: 'right' }), a = p.round(T0), b = p.round(T0 + DAY), c = p.round(T0 + 4 * DAY);
  assert.ok(a.filter((t) => t.step === 'minute').every((t) => t._res.x.S === null)); const over = b.filter((t) => t.step === 'over'); assert.ok(over.length >= 1);
  const t3 = c.filter((t) => t.step === 'three'); assert.ok(t3.length >= 1); t3.forEach((t) => assert.ok(t._res.x.S > 0 && Math.abs(t._res.x.S - t._r0.vb.S) < 0.01));
});

test('a save of v2.0 with open checks: held-out lines and their twins are asked after seven days, and the rows say 7', () => {
  const st = fresh(), ix = W.index(C), held = ix.lines[0], tw = ix.lines[1], other = ix.lines[2];
  W.newRec(st, held.id, T0, null, null, true); W.apply(st, held.id, { at: T0, tz: 0, step: 'held', mode: 'type', cue: 4, share: 0.5, exact: 3, total: 6 });
  W.newRec(st, tw.id, T0 + 3600000); W.apply(st, tw.id, { at: T0 + 3600000, tz: 0, step: 'new', mode: 'type', cue: 4, share: 1, exact: 6, total: 6 });
  W.newRec(st, other.id, T0 + DAY); W.apply(st, other.id, { at: T0 + DAY, tz: 0, step: 'new', mode: 'type', cue: 4, share: 1, exact: 6, total: 6 });
  assert.deepEqual(Array.from(W.twins(st, 0)), [tw.id]);
  const p = M.wfwPlayer.make({ state: st, seed: 'tw', always: 'right' }), now = T0 + 7 * DAY + 7200000, tr = p.round(now), step = (id) => tr.filter((t) => t.pid === id && t.step !== 'spot').map((t) => t.step);
  assert.deepEqual(step(held.id), ['held7']); assert.deepEqual(step(tw.id), ['twin7'], 'the check stands in for the review'); assert.ok(tr.filter((t) => t.pid === held.id || t.pid === tw.id).every((t) => t.fmt !== 'wfw' || t.ask === 'type'));
  const md = W.measureData(st, now + DAY, { content: C, tz: 0 }), a = md.items.find((x) => x.id === held.id), b = md.items.find((x) => x.id === tw.id);
  assert.equal(a.checks[0].day, 7); assert.equal(b.kind, 'twin'); assert.equal(b.checks[0].day, 7); assert.equal(b.checks[0].ok, 1); assert.ok(a.checks[0].gap >= 7 && a.checks[0].cueFree);
  assert.ok(!p.round(now + 7 * DAY).some((t) => t.step === 'twin7' && t.pid === tw.id), 'once');
});

test('measureData for the rehearsal: checks at day 11 with their twins, letters and marks by the player kept apart, prompts are no free recall, nothing that is left out of the numbers', () => {
  let held = 0, twins = 0, cold = 0;
  for (const seed of ['m1', 'm2', 'm3', 'm4', 'm5']) {
    const p = M.wfwPlayer.make({ seed, id: seed, s: 0.7 }); let now = T0; for (let d = 0; d < 34; d++) { now = T0 + d * DAY + (d * 37 % 90) * MIN; p.round(now); }
    const md = W.measureData(p.st, now + DAY, { content: C, tz: 0 }), log = {}; p.st.log.forEach((e) => { if (e.key) (log[e.key] = log[e.key] || []).push(e); });
    md.items.forEach((x) => {
      const r = p.st.items[x.id + '#vb']; assert.ok(!r.out || x.kind === 'cold', x.id + ' is left out of the numbers');
      if (x.held) { x.checks.forEach((c) => { held++; assert.equal(c.day, 11); assert.ok(c.gap >= 10.7); }); } else if (x.kind === 'twin') { assert.ok(!r.ho && (r.cr === 'm' || r.cr === 'l') && !W.passage(C, x.id).piece, x.id + ' ' + r.cr); x.checks.forEach((c) => { twins++; assert.equal(c.day, 11); assert.ok(c.gap >= 10.7 && c.gap <= 25.1); }); } else { assert.equal(x.kind, 'cold'); x.checks.forEach((c) => { cold++; assert.ok(c.gap >= 6.7 && c.form === 'type'); }); }
    });
    md.firsts.concat(md.reviews).forEach((x) => { assert.ok(x.form === 'type' || x.form === 'letters', x.form); const e = log[x.id + '#vb'].find((y) => y.at === x.at); assert.equal(x.cueFree, x.form === 'type' && !e.x.pr && !e.x.sg); });
    assert.ok(md.reviews.length > 20 && md.firsts.length > 10); assert.ok(p.st.log.some((e) => e.x && e.x.md === 'quick' && !md.reviews.some((y) => y.at === e.at)), 'the player\u2019s own marks are no score');
  }
  assert.ok(held >= 4 && twins >= 4 && cold >= 30, [held, twins, cold].join());
});

test('piece-known: once, when every line of a Piece is known cold, and the Piece is done', () => {
  const st = fresh(), events = [], ix = W.index(C), pc = ix.pieces[0], w = W.prof2(st), last = pc.lines[pc.lines.length - 1];
  w.pieces[pc.id] = { at: T0 - 60 * DAY }; w.reh = 9;
  pc.lines.forEach((l) => { const r = W.newLine(st, l, T0 - 60 * DAY, { tz: 0, cr: 'm' }); Object.assign(r, { lastExp: T0 - 8 * DAY, look: T0 - 60 * DAY, lk: 1, st: l === last ? 5 : 6, best: 5, due: l === last ? T0 - DAY : T0 + 20 * DAY, vb: { S: 20, D: 5, last: T0 - 8 * DAY, reps: 4, lapses: 0 } }); if (l === last) r.wk = T0 - 8 * DAY; else r.known = T0 - DAY; r.h = [[T0 - 8 * DAY, 100, 'type', 4, 'week', 0, 'week', 1]]; });
  M.game = { event: (e) => events.push(e) };
  try { const p = M.wfwPlayer.make({ state: st, seed: 'pk', always: 'right' }), tr = p.round(T0); const t = tr.find((x) => x.pid === last.id); assert.equal(t.step, 'cold'); assert.ok(st.items[last.id + '#vb'].known); } finally { delete M.game; }
  assert.deepEqual(events.filter((e) => e.type === 'piece-known').map((e) => [e.track, e.id]), [['wfw', pc.id]]); assert.deepEqual(events.filter((e) => e.type === 'vb-cold').map((e) => e.id), [last.id]);
  assert.ok(w.pieces[pc.id].known && w.pieces[pc.id].done, 'known by heart: done, which the game reads');
});

test('a Piece the player starts himself comes first, a line every other round; one that is done cannot be started', () => {
  const p = M.wfwPlayer.make({ seed: 'mine', always: 'right' }); for (let d = 0; d < 4; d++) p.round(T0 + d * DAY);
  assert.equal(W.startPiece(p.st, 'knee', T0 + 4 * DAY), true); const seen = []; for (let d = 4; d < 16; d++) p.round(T0 + d * DAY).forEach((t) => { if (t.step === 'look' && W.passage(C, t.pid).piece) seen.push([d, W.passage(C, t.pid).piece.id]); });
  assert.ok(seen.filter((x) => x[1] === 'knee').length >= 4, JSON.stringify(seen)); const first = seen.findIndex((x) => x[1] === 'knee'); assert.ok(first >= 0 && first <= 1); assert.ok(seen.slice(first).slice(0, 4).every((x) => x[1] === 'knee')); for (let i = 1; i < seen.length; i++) assert.ok(seen[i][0] - seen[i - 1][0] >= 2);
  p.st.profile.wfw.pieces.knee.done = T0; assert.equal(W.startPiece(p.st, 'knee', T0), false);
});

test('the line of the week: taken on Play, it is the first new line of the next round, without cards, two looks when it lies above his size, never held out, never drawn; not in the first rehearsal, a short round or a listening round', () => {
  load('src/engine/cup.js'); load('src/engine/week-line.js'); const K = M.wfwWeek;
  for (const [seed, A] of [['w1', 11], ['w2', 14], ['w3', 21]]) {
    const p = M.wfwPlayer.make({ seed, id: seed, A }), st = p.st; W.prof2(st); assert.ok(K.take(st, T0)); const id = K.idOf(K.weekOf(T0)); assert.ok(p.round(T0).every((t) => t.pid !== id), 'not in the first rehearsal'); assert.equal(K.wanted(st), id);
    assert.ok(p.round(T0 + DAY, { budget: 4 * MIN }).every((t) => t.pid !== id)); assert.ok(p.round(T0 + 2 * DAY, { part: 'hear' }).every((t) => t.pid !== id));
    const tr = p.round(T0 + 3 * DAY), look = tr.findIndex((t) => t.step === 'look' && t.pid === id), t = tr[look], r = st.items[id + '#vb'], before = tr.slice(0, look).filter((x) => x.step === 'look' && x._res.x.n === 1); assert.ok(look >= 0); assert.ok(!before.length || tr.slice(0, look).some((x) => x.pid && M.wfwPacks.alike(W.passage(C, x.pid), W.passage(C, id))), 'the first new line, unless one like it was just asked'); assert.ok(tr[look - 1] === undefined || tr[look - 1].step !== 'cards'); assert.ok(/line of the week/.test(t.note.label)); assert.ok(!r.ho && !r.drawn && (r.cr === 'h' || r.cr === 'm')); assert.equal(t.looks, r.cr === 'h' ? 2 : 1);
    assert.ok(tr.some((x) => x.pid === id && x.step === 'last')); assert.equal(K.wanted(st), null); assert.ok(!p.round(T0 + 4 * DAY).some((x) => x.pid === id && x.step === 'look'));
  }
  assert.equal(M.wfwRound.weekLine, true);
  // too many older lines wait for a new one: the line he took still comes
  const q = M.wfwPlayer.make({ seed: 'w4' }); for (let d = 0; d < 24; d++) q.round(T0 + d * DAY); K.take(q.st, T0 + 45 * DAY); const tr = q.round(T0 + 45 * DAY), l = tr.filter((t) => t.step === 'look'); assert.equal(l.length, 1); assert.equal(l[0].pid, K.idOf(K.weekOf(T0 + 45 * DAY)));
});

test('two tabs: the player\u2019s choices follow their own time, what was asked stays asked; two devices: nothing reached is lost', () => {
  load('src/core/store-schema.js'); load('src/core/store-join.js'); const SC = M.storeSchema, copy = (x) => JSON.parse(JSON.stringify(x)), full = (st, upd) => Object.assign({ schema: 3, created: T0, updated: upd, flags: {}, runs: {}, probes: {} }, copy(st));
  const p = M.wfwPlayer.make({ seed: 'tt' }); for (let d = 0; d < 3; d++) p.round(T0 + d * DAY); const a = copy(p.st), q = M.wfwPlayer.make({ state: copy(p.st), seed: 'tt2' });
  // one tab changes the fields, the other one (which has not seen that) plays on and writes later
  W.setFields(a, 'en', ['sea'], T0 + 3 * DAY); W.setBy(a, 'en', 'mixed', T0 + 3 * DAY + 1); W.setAsked(a, 'sound', T0 + 3 * DAY + 2); q.round(T0 + 3 * DAY + 60000);
  for (const [x, y] of [[a, q.st], [q.st, a]]) { const m = SC.merge(full(x, T0), full(y, T0)), s = W.setOf(m), n = Object.keys(q.st.items).length; assert.deepEqual([s.fields.en.join(), s.by.en, s.asked.sound], ['sea', 'mixed', 1]); assert.equal(Object.keys(m.items).length, n); assert.equal(m.profile.wfw.reh, q.st.profile.wfw.reh, 'the block of the tab that played last'); }
  // two devices: a line further on the one, missed later on the other; the size from both histories; a Piece started here, the line of the week there
  const b = M.wfwPlayer.make({ state: copy(p.st), seed: 'tt3', always: 'right' }), c = M.wfwPlayer.make({ state: copy(p.st), seed: 'tt4', always: 'wrong' }); for (let d = 3; d < 16; d++) { b.round(T0 + d * DAY); if (d % 3 === 0) c.round(T0 + d * DAY + 3600000); } W.startPiece(b.st, 'knee', T0 + 16 * DAY); W.prof2(c.st).week = { wk: '2027-W01', id: 'wfw/law01', at: T0 + 9 * DAY };
  for (const [x, y] of [[b.st, c.st], [c.st, b.st]]) { const m = SC.mergeOrigins(full(x, T0 + 20 * DAY), full(y, T0 + 21 * DAY)); for (const k in b.st.items) if (k.slice(-3) === '#vb') { assert.ok(m.items[k], k); assert.ok((m.items[k].best || 0) >= (b.st.items[k].best || 0), k + ' keeps its best'); if (b.st.items[k].known) assert.ok(m.items[k].known); } const w = m.profile.wfw; assert.ok(w.pieces.knee && w.week && w.week.id === 'wfw/law01' && w.reh >= b.st.profile.wfw.reh); const at = w.size['en/letters'].h.map((h) => h[0]); assert.ok(at.length > b.st.profile.wfw.size['en/letters'].h.length || at.length === 40); }
});

test('the quests of this district survive a load and a merge', () => {
  load('src/core/store-schema.js'); load('src/core/store-join.js'); const SC = M.storeSchema, slot = (id, kind) => ({ id, kind, target: 2, from: T0, base: 0 });
  const st = (kinds) => ({ schema: SC.SCHEMA || 3, created: T0, updated: T0, items: {}, log: [], sessions: [], flags: {}, runs: {}, probes: {}, profile: { id: 'p' }, game: { v11: { v: 1, upd: T0, quests: { slots: kinds.map((k, i) => slot('q' + i, k)), done: [], gone: {} } } } });
  const m = SC.merge(st(['carry', 'hard', 'open']), st(['carry', 'hard', 'open'])).game.v11.quests.slots.map((x) => x.kind).sort(); assert.deepEqual(m, ['carry', 'hard', 'open']);
});

test('the Shelf\u2019s word-for-word ideas (track mat) are never dealt by Word for word\u2019s own segment', () => {
  const st = fresh(); st.items['mat/d1.i1#vb'] = { first: T0 - 3 * DAY, seen: T0 - 3 * DAY, upd: T0, vb: M.fsrs.review(null, 3, T0 - 3 * DAY), cue: 3, arm: 'pl', h: [], cold: [], lastExp: T0 - 3 * DAY };
  assert.equal(SEG.vbRecords(st).length, 0); assert.equal(W.records(st).length, 0); const p = M.wfwPlayer.make({ state: st, seed: 'mat' }); for (let d = 0; d < 3; d++) assert.ok(p.round(T0 + d * DAY).every((t) => t.pid !== 'mat/d1.i1'));
});
