// Word for word hooks for other owners (CONTRACTS-5 §3): the Weekly Cup's fixed round (the same lines for everyone for a
// seed, whatever the save; never a training line; no audio; marks for the share grid) and the measurement rows m2 reads
// (held-out lines, trained passages' cold checks, training rows with their gaps). Counts come from the content and params.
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

test('the segment logs the schedule’s stability before each attempt (res.x.S)', () => {
  const st = fresh();
  const seg = SEG.createSegment({ state: st, content: C, rng: M.rng.make('s'), now: T0, tz: 0 }, 300000);
  const t = seg.next(T0, 0); t.id = 'x-1';
  t.out = { mode: 'type', cue: 4, first: { share: 1, exact: 4, total: 4, extra: 0 } };
  const res = { id: 'x-1', at: T0 + 1000, correct: true, x: { sh: 100 } };
  seg.record(res);
  assert.equal(res.x.S, null, 'no schedule before the first attempt');
});

test('twins (S2): lines first met on a held line’s day get one unannounced cue-free typed check a week later, standing in for that day’s review', () => {
  const st = fresh(), ix = W.index(C), held = ix.lines[0], tw = ix.lines[1], other = ix.lines[2];
  W.newRec(st, held.id, T0, { arm: 'pl' }, null, true);
  W.apply(st, held.id, { at: T0, tz: 0, step: 'held', mode: 'type', cue: 4, share: 0.5, exact: 3, total: 6 });
  W.newRec(st, tw.id, T0 + 3600000, { arm: 'pl' }, null, false);
  W.apply(st, tw.id, { at: T0 + 3600000, tz: 0, step: 'new', mode: 'type', cue: 4, share: 1, exact: 6, total: 6 });
  W.newRec(st, other.id, T0 + DAY, { arm: 'pl' }, null, false);
  W.apply(st, other.id, { at: T0 + DAY, tz: 0, step: 'new', mode: 'type', cue: 4, share: 1, exact: 6, total: 6 });
  assert.deepEqual(Array.from(W.twins(st, 0)), [tw.id]);
  const seg = SEG.createSegment({ state: st, content: C, rng: M.rng.make('tw'), now: T0 + 7 * DAY + 7200000, tz: 0 }, 600000);
  const steps = [];
  for (let k = 0; k < 30; k++) { const t = seg.next(T0 + 7 * DAY + 7200000, k * 30000); if (!t) break; t.id = 'tw' + k; steps.push([t.pid, t.step, t.force, t.cue]); t.out = { first: { share: 1, exact: 6, total: 6 }, mode: 'type' }; seg.record({ id: t.id, at: T0 + 7 * DAY + 7200000 + k * 30000, correct: true }); }
  const twinTrials = steps.filter((x) => x[1] === 'twin7');
  assert.deepEqual(twinTrials.map((x) => x[0]), [tw.id], 'one twin check ' + JSON.stringify(steps));
  assert.equal(twinTrials[0][2], 'type'); assert.equal(twinTrials[0][3], 4);
  // no other told-back attempt of the line that day (a Spot the original may follow the check: it never comes before it)
  const mine = steps.filter((x) => x[0] === tw.id);
  assert.ok(mine[0][1] === 'twin7' && !mine.some((x) => x[1] !== 'twin7' && x[1] !== 'spot'), 'the twin check stands in for the review ' + JSON.stringify(mine));
  assert.ok(st.items[tw.id + '#vb'].tw && st.items[tw.id + '#vb'].tw.done, 'recorded');
  // done once: the next week deals no second twin check
  const seg2 = SEG.createSegment({ state: st, content: C, rng: M.rng.make('tw2'), now: T0 + 14 * DAY, tz: 0 }, 600000);
  for (let k = 0; k < 30; k++) { const t = seg2.next(T0 + 14 * DAY, k * 30000); if (!t) break; t.id = 'tx' + k; assert.notEqual(t.step, 'twin7'); t.out = { first: { share: 1, exact: 6, total: 6 }, mode: 'type' }; seg2.record({ id: t.id, at: T0 + 14 * DAY + k * 30000, correct: true }); }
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
