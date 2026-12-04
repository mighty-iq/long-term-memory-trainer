// Drift: secure items only, calm reveals as FSRS reviews on the first review of a day (self-report = grade), story radio,
// the mini-task every other Drift session, verification of typed pops.
load('tests/unit/organic-helpers.js');
const { DAY, T0, C, blank, know, ctx, drive } = M.orgT, D = M.drift, S = M.stories;

test('secure items: stability ≥ 5 days or secured, not reviewed today, most faded first', () => {
  const now = T0 + 30 * DAY, s = know(blank(), 40, T0, { S: 8, last: now - 6 * DAY });
  s.items[C.words[0].id + '#mean'].fsrs.S = 2;                                   // young: out
  s.items[C.words[1].id + '#mean'].fsrs.last = now - 1000;                        // reviewed today: out
  s.items[C.words[2].id + '#mean'].fsrs.last = now - 20 * DAY;                    // most faded: first
  const list = D.secureItems(s, C, now, 0);
  assert.equal(list.length, 38);
  assert.equal(list[0].key, C.words[2].id + '#mean');
  assert.ok(list.every((x, i) => i === 0 || x.R >= list[i - 1].R));
  assert.equal(M.plan.segments.drift.eligible(ctx(s, now, 'e')), 1);
  assert.equal(M.plan.segments.drift.eligible(ctx(know(blank(), 4, T0), now, 'e')), 0);
});

test('reveals: self-report becomes the FSRS grade once a day; nothing timed is recorded', () => {
  const now = T0 + 30 * DAY, s = know(blank(), 40, T0, { S: 8, last: now - 6 * DAY });
  const before = JSON.parse(JSON.stringify(s.items));
  const seg = D.createSegment(ctx(s, now, 'd1'), 10 * 60000);
  const map = ['yes', 'slow', 'no'];
  let i = 0;
  const ts = drive(seg, now, (t) => (t.step === 'reveal' ? { out: { self: map[i++ % 3] }, correct: map[(i - 1) % 3] !== 'no' } : { out: {} }), 12);
  const rev = ts.filter((t) => t.step === 'reveal');
  assert.ok(rev.length >= 10);
  rev.forEach((t, j) => {
    const r = s.items[t.key], b = before[t.key];
    assert.equal(r.fsrs.reps, b.fsrs.reps + 1);
    const self = map[j % 3];
    if (self === 'no') assert.equal(r.fsrs.lapses, b.fsrs.lapses + 1); else assert.ok(r.fsrs.S > b.fsrs.S);
    if (self === 'slow') assert.ok(r.fsrs.S < M.fsrs.review(b.fsrs, 3, r.fsrs.last).S);
    assert.deepEqual(r.actr, b.actr); assert.deepEqual(r.succ, b.succ);
    assert.ok(r.upd > b.upd);
  });
  // the same item again today: no second FSRS update
  const k = rev[0].key, reps = s.items[k].fsrs.reps;
  const seg2 = D.createSegment(ctx(s, now + 3600000, 'd2'), 60000);
  drive(seg2, now + 3600000, (t) => ({ out: { self: 'yes' } }), 5);
  assert.equal(s.items[k].fsrs.reps, reps);
  assert.equal(D.secureItems(s, C, now + 3600000, 0).some((x) => x.key === k), false);
});

test('story radio: a read story, the least heard first; noted only when heard', () => {
  const now = T0 + 30 * DAY, s = know(blank(), 250, T0, { stage: 2, S: 8, last: now - 6 * DAY });
  assert.equal(D.radioPick(s, C), null);
  const [a, b] = C.stories;
  S.noteRead(s, a, { seen: 8, done: true }, now - 5 * DAY); S.noteRead(s, b, { seen: 8, done: true }, now - 4 * DAY);
  assert.equal(D.radioPick(s, C).id, a.id);
  const seg = D.createSegment(ctx(s, now, 'r1'), 20 * 60000);
  const ts = drive(seg, now, (t) => (t.step === 'radio' ? { out: { heard: true } } : { out: { self: 'yes' } }), 14);
  const radio = ts.find((t) => t.step === 'radio');
  assert.ok(radio && ts.indexOf(radio) === D.params.block, 'radio after the first block');
  assert.equal(S.hist(s, a.id).radio, 1);
  assert.equal(D.radioPick(s, C).id, b.id);
});

test('mini-task every other Drift session from the second; results stored; typed pops verified against met words', () => {
  const now = T0 + 30 * DAY, s = know(blank(), 100, T0, { S: 8, last: now - 6 * DAY });
  const hasPops = [];
  for (let i = 0; i < 4; i++) {
    const seg = D.createSegment(ctx(s, now + i * DAY, 'p' + i), 20 * 60000);
    const ts = drive(seg, now + i * DAY, (t) => (t.step === 'pops' ? { out: { ms: 75000, pops: 2, un: 1, ws: ['w:0045'], tg: [5, 6], fa: 1 } } : { out: { self: 'yes' } }), 16);
    const p = ts.find((t) => t.step === 'pops');
    hasPops.push(!!p);
    if (p) { assert.ok(p.phrases.length >= 5); assert.equal(p.first, i === 1); }
  }
  assert.deepEqual(hasPops, [false, true, false, true]);
  const rate = D.popsRate(s);
  assert.equal(rate.length, 2); assert.equal(rate[0].perMin, 1.6);
  const w = C.words.find((x) => x.lemma === '水');
  assert.equal(D.verify(s, C, 'mizu'), w.id); assert.equal(D.verify(s, C, 'みず'), w.id); assert.equal(D.verify(s, C, 'water'), w.id);
  assert.equal(D.verify(s, C, 'zzqx'), null);
  assert.equal(D.verify(know(blank(), 5, T0), C, 'mizu'), null, 'only words the player has met');
});

test('registration: main segment in Calm and Free play; never in the Weekly Cup', () => {
  const d = M.plan.segments.drift;
  assert.equal(d.role, 'main'); assert.deepEqual(Object.keys(d.modes).sort(), ['calm', 'free']);
  assert.equal(D.createSegment(ctx(know(blank(), 40, T0), T0 + 9 * DAY, 'x', { fixed: { seed: 1, tier: 1 } }), 60000), null);
});

test('the block is planned and ends on its own: a set of five, the story radio, a second set, the watch when due', () => {
  const now = T0 + 30 * DAY, s = know(blank(), 250, T0, { stage: 2, S: 8, last: now - 6 * DAY });
  S.noteRead(s, C.stories[0], { seen: 8, done: true }, now - 5 * DAY);
  s.game.drift = { n: 1, upd: now - DAY };                  // the second Drift session: the watch is due
  const seg = D.createSegment(ctx(s, now, 'blk'), 60 * 60000); // an hour of budget: the plan, not the clock, ends it
  const ts = drive(seg, now, (t) => (t.step === 'reveal' ? { out: { self: 'yes' } } : t.step === 'radio' ? { out: { heard: true } } : { out: { ms: 60000 } }), 60);
  assert.deepEqual(ts.map((t) => t.step), ['reveal', 'reveal', 'reveal', 'reveal', 'reveal', 'radio', 'reveal', 'reveal', 'reveal', 'reveal', 'reveal', 'pops']);
  assert.equal(seg.next(now + 3600000 - 1, 1000), null, 'nothing after the plan');
  const rv = ts.filter((t) => t.step === 'reveal');
  assert.deepEqual(rv.map((t) => [t.set, t.setN, t.setOf]), [[1, 1, 5], [1, 2, 5], [1, 3, 5], [1, 4, 5], [1, 5, 5], [2, 1, 5], [2, 2, 5], [2, 3, 5], [2, 4, 5], [2, 5, 5]]);
  // a small pool: shorter sets, still an end
  const s2 = know(blank(), 7, T0, { S: 8, last: now - 6 * DAY });
  const ts2 = drive(D.createSegment(ctx(s2, now, 'small'), 60 * 60000), now, () => ({ out: { self: 'yes' } }), 60);
  assert.deepEqual(ts2.map((t) => t.setOf), [5, 5, 5, 5, 5, 2, 2]);
});
