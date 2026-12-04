// Sparks: never about content the player did not see (simulated histories), open vs reserved types, first-ask
// bookkeeping over bursts (3 never-asked types, ≥ 30 first-ask trials over ≥ 2 days), expectancy creep, the Weekly Cup.
load('tests/unit/organic-helpers.js');
const { DAY, T0, C, blank, know, sessions, ctx } = M.orgT, SP = M.sparks, S = M.stories;

// A simulated history: stories read to the end, abandoned or never opened; first meetings before and after `now`.
function history(seed, now) {
  const r = M.rng.make('h' + seed), s = know(blank('p' + seed), 250, now - 30 * DAY, { stage: 2 });
  const seen = { stories: new Set(), words: new Set() };
  C.stories.forEach((st) => {
    const x = r.next(), at = now - (1 + r.int(20)) * DAY + r.int(DAY);
    if (x < 0.35) { S.noteRead(s, st, { seen: st.lines.length, done: true }, at); seen.stories.add(st.id); }
    else if (x < 0.5) S.noteRead(s, st, { seen: 1 + r.int(st.lines.length - 1), done: false }, at);
    else if (x < 0.6) S.noteRead(s, st, { seen: st.lines.length, done: true }, now + 1000 + r.int(DAY)); // during this session
  });
  C.words.slice(0, 250).forEach((w) => {
    const x = r.next();
    if (x < 0.5) { const at = now - (1 + r.int(25)) * DAY; s.game['meet:' + w.id] = { g: 1, at, upd: at }; seen.words.add(w.id); }
    else if (x < 0.6) { s.game['meet:' + w.id] = { g: 1, at: now + 5000, upd: now + 5000 }; } // met later in this session
    else if (x < 0.65) { const at = now - 3 * DAY; s.game['meet:' + w.id] = { g: 1, at, upd: at }; s.items[w.id + '#mean'].reanchor = 1; }
  });
  return { s, seen };
}

test('never asks about content the player did not see (300 simulated histories)', () => {
  let asked = 0;
  for (let i = 0; i < 300; i++) {
    const now = T0 + 40 * DAY, { s, seen } = history(i, now);
    sessions(s, i % 2 ? 3 : 12, now - 20 * DAY);
    const seg = SP.createSegment(ctx(s, now, 'sp' + i));
    if (!seg) continue;
    let t, n = 0;
    while ((t = seg.next(now, 0))) {
      t.id = 'q' + (++n); asked++;
      if (t.src === 'story') assert.ok(seen.stories.has(t.story), 'story not read to its end before: ' + t.story);
      else assert.ok(seen.words.has(t.word), 'first meeting not seen before: ' + t.word);
      assert.ok(t.enc < now);
      assert.equal(t.options[t.answerIdx], t.answer);
      assert.equal(new Set(t.options).size, t.options.length);
      seg.record({ id: t.id, correct: i % 3 > 0, at: now + n * 4000, conf: 0.7 });
    }
  }
  assert.ok(asked > 300, 'questions asked: ' + asked);
});

test('ordinary sparks: 1–3 questions, open types only, at most one per type, sparse eligibility', () => {
  const now = T0 + 10 * DAY, counts = {};
  let elig = 0;
  for (let i = 0; i < 200; i++) {
    const { s } = history(1000 + i, now);
    sessions(s, 3, now - 5 * DAY);
    const sel = SP.select(s, C, now, 0, M.rng.make('o' + i));
    assert.equal(sel.burst, null, 'no burst before 6 sessions');
    assert.ok(sel.qs.length <= 3);
    counts[sel.qs.length] = (counts[sel.qs.length] || 0) + 1;
    const open = SP.openTypes(s);
    sel.qs.forEach((q) => assert.ok(open.indexOf(q.type) >= 0, 'type ' + q.type));
    assert.equal(new Set(sel.qs.map((q) => q.type)).size, sel.qs.length);
    if (M.plan.segments.sparks.eligible(ctx(s, now, 'e' + i))) elig++;
  }
  assert.ok(counts[1] && counts[2] && counts[3], JSON.stringify(counts));
  assert.ok(elig > 80 && elig < 160, 'sparse: eligible in ' + elig + ' of 200');
});

test('types: 30+ in the bank plus two scene types; ≥ 24 reserved for first-ask bursts at the start', () => {
  const all = SP.allTypes(C), s = blank();
  assert.ok(all.length >= 32, 'types ' + all.length);
  assert.ok(SP.OPEN0.every((t) => all.indexOf(t) >= 0));
  assert.ok(SP.reservedTypes(s, C).length >= 24);
  SP.noteTypeAsked(s, 'colour', T0);
  assert.ok(SP.openTypes(s).indexOf('colour') >= 0 && SP.reservedTypes(s, C).indexOf('colour') < 0);
});

// A player with plenty of material and the sessions a burst needs.
function burstPlayer(seed) {
  const now = T0 + 30 * DAY, s = know(blank('b' + seed), 300, T0, { stage: 2, meet: true });
  C.stories.filter((x) => x.band === 1).forEach((st, i) => S.noteRead(s, st, { seen: 8, done: true }, T0 + (5 + i) * DAY));
  sessions(s, 10, T0);
  return { s, now };
}
test('a burst opens three never-asked types and asks first-ask questions about older material', () => {
  const { s, now } = burstPlayer(1);
  const sel = SP.select(s, C, now, 0, M.rng.make('b1'));
  assert.ok(sel.burst, 'burst opened');
  const b = sel.burst;
  assert.equal(b.types.length, 3);
  b.types.forEach((t) => assert.ok(SP.OPEN0.indexOf(t) < 0 && !s.game['sparkT:' + t], 'never asked: ' + t));
  const fa = sel.qs.filter((q) => b.types.indexOf(q.type) >= 0), rep = sel.qs.filter((q) => b.types.indexOf(q.type) < 0);
  assert.ok(fa.length >= 3 && fa.length <= SP.params.burstPer, 'first-ask questions ' + fa.length);
  assert.ok(rep.length <= 1);
  fa.forEach((q) => assert.ok(SP.firstAskable(s, q)));
  // seeded per player: another install gets another order of types (alternate forms)
  const other = new Set();
  for (let i = 2; i < 12; i++) { const p = burstPlayer(i); other.add(SP.select(p.s, C, p.now, 0, M.rng.make('x')).burst.types.join(',')); }
  assert.ok(other.size >= 3, 'type sets vary by player: ' + other.size);
});

test('burst bookkeeping: first-ask rows, closes after ≥ 30 first-ask trials on ≥ 2 days; creep = repeat − first-ask', () => {
  const { s, now } = burstPlayer(7);
  let at = now, k = null, days = 0;
  for (let sess = 0; sess < 30; sess++) {
    const c = ctx(s, at, 'bk' + sess);
    const seg = SP.createSegment(c);
    if (!seg) { at += DAY; continue; }
    let t, n = 0;
    while ((t = seg.next(at, 0))) { t.id = 's' + sess + '-' + (++n); seg.record({ id: t.id, correct: (n + sess) % 3 !== 0, at: at + n * 3000, conf: 0.9 }); }
    const b = SP.bursts(s)[0];
    if (b) k = b;
    if (k && k.close != null) break;
    at += sess % 2 ? 0.6 * DAY : 0.3 * DAY;
    days++;
  }
  assert.ok(k, 'a burst ran'); assert.ok(k.close != null, 'it closed');
  const fa = k.rows.filter((r) => r[1] === 1);
  assert.ok(fa.length >= 30 || k.close - k.open >= SP.params.burstMaxDays * DAY || SP.pool(s, C, k.close).filter((q) => k.types.indexOf(q.type) >= 0 && SP.firstAskable(s, q)).length === 0, 'closed for a reason');
  assert.ok(k.days.length >= 2);
  const r = SP.firstAsk(s);
  assert.equal(r.bursts.length, 1); assert.equal(r.bursts[0].n, fa.length);
  assert.ok(r.n >= fa.length); assert.ok(r.chance > 0.2 && r.chance <= 0.34);
  assert.ok(Object.keys(r.byType).length >= 3);
  assert.equal(r.creep == null, !(r.n >= 10 && r.repeat.n >= 10));
  // after the burst its types are open; the next burst waits 21 days
  k.types.forEach((t) => assert.ok(SP.openTypes(s).indexOf(t) >= 0));
  assert.equal(SP.maybeOpenBurst(s, C, k.close + 5 * DAY, 0, SP.pool(s, C, k.close + 5 * DAY)), null);
});

test('first-ask flag: material encoded after a type\'s first ask is repeat-ask; a question asked twice is never first-ask', () => {
  const s = know(blank(), 250, T0, { stage: 2, meet: true });
  const w = C.words[3], t0 = T0 + 10 * DAY;
  const q = { qid: 'sc:l:' + w.id, type: 'scene-place', enc: s.game['meet:' + w.id].at };
  assert.ok(SP.firstAskable(s, q));
  let r = SP.noteAnswer(s, Object.assign({ options: [1, 2, 3, 4] }, q), { correct: true, at: t0 }, t0, 0);
  assert.equal(r.fa, 1);
  assert.ok(!SP.firstAskable(s, q), 'asked once: no longer first-ask');
  const later = { qid: 'sc:l:x', type: 'scene-place', enc: t0 + DAY };
  assert.ok(!SP.firstAskable(s, later), 'encoded after the type was first asked');
  r = SP.noteAnswer(s, Object.assign({ options: [1, 2, 3, 4] }, later), { correct: false, at: t0 + 2 * DAY }, t0, 0);
  assert.equal(r.fa, 0);
  const fa = SP.firstAsk(s);
  assert.equal(fa.n, 1); assert.equal(fa.repeat.n, 1);
});

test('scene questions: the answer is the anchor scene\'s person or place, foils are distinct', () => {
  const now = T0 + 20 * DAY, s = know(blank(), 250, T0, { stage: 2, meet: true });
  const pl = SP.pool(s, C, now).filter((q) => q.src === 'scene');
  assert.ok(pl.length >= 400);
  const freq = { 'scene-person': {}, 'scene-place': {} };
  pl.forEach((q) => { freq[q.type][q.answer] = (freq[q.type][q.answer] || 0) + 1; });
  pl.slice(0, 120).forEach((q, i) => {
    const t = SP.build(q, C, M.rng.make('sc' + i), now, freq);
    const sent = C.sents.find((x) => x.id === q.word.sents[0]);
    assert.equal(t.optionIds[t.answerIdx], q.type === 'scene-person' ? sent.who : sent.place);
    assert.equal(new Set(t.optionIds).size, 4);
  });
});

test('Weekly Cup sparks: about the cup story, open-from-the-start types, the same for every player, nothing written', () => {
  const fx = { seed: 'cup-w9', tier: 1, week: 9 }, now = T0 + 9 * DAY;
  const a = SP.createSegment(ctx(blank('a'), now, 'a', { fixed: fx })), b = SP.createSegment(ctx(know(blank('b'), 200, T0), now, 'b', { fixed: fx }));
  const take = (seg) => { const out = []; let t, n = 0; while ((t = seg.next(now, 0))) { t.id = 'c' + (++n); out.push(t); seg.record({ id: t.id, correct: true, at: now }); } return out; };
  const ta = take(a), tb = take(b), story = S.fixedStory(C, fx);
  assert.ok(ta.length >= 1 && ta.length <= 3);
  assert.deepEqual(ta.map((t) => t.qid), tb.map((t) => t.qid));
  ta.forEach((t) => { assert.equal(t.story, story.id); assert.ok(SP.OPEN0.indexOf(t.type) >= 0); });
});

test('a detail whose story line came back as a Scene-shift frame is skipped (log ln, kept in the history past the log)', () => {
  const now = T0 + 20 * DAY, s = know(blank(), 250, T0, { stage: 2 }), st = C.stories[0];
  S.noteRead(s, st, { seen: 8, done: true }, T0 + 5 * DAY);
  const ids = () => SP.pool(s, C, now).filter((q) => q.src === 'story').map((q) => q.qid);
  const d = st.details.find((x) => x.type !== 'order'), before = ids();
  assert.ok(before.indexOf(d.id) >= 0);
  s.log.push({ id: 'z-1', key: 'w:0001#mean', seg: 'core', fmt: 'choice4', correct: true, at: T0 + 2 * DAY, ln: d.line }); // before the reading: no effect
  assert.ok(ids().indexOf(d.id) >= 0);
  s.log.push({ id: 'z-2', key: 'w:0001#mean', seg: 'core', fmt: 'choice4', correct: true, at: T0 + 8 * DAY, ln: d.line });
  assert.ok(ids().indexOf(d.id) < 0, 'skipped once its line came back');
  assert.equal(ids().length, before.length - st.details.filter((x) => x.line === d.line || (x.foilRefs || []).indexOf(d.line) >= 0).length);
  SP.noteReshown(s, C);
  assert.deepEqual(S.hist(s, st.id).rs, [d.line]);
  s.log.length = 0; // the log moves on: the history remembers
  assert.ok(ids().indexOf(d.id) < 0);
});

test('a story counts from its latest exposure: re-read or replayed on the radio after a type\'s first ask is not first-ask', () => {
  const s = know(blank(), 250, T0, { stage: 2 }), st = C.stories[0], d = st.details[0];
  S.noteRead(s, st, { seen: 8, done: true }, T0 + DAY);
  SP.noteTypeAsked(s, d.type, T0 + 2 * DAY);
  let q = SP.pool(s, C, T0 + 9 * DAY).find((x) => x.qid === d.id);
  assert.ok(q && SP.firstAskable(s, q), 'read before the first ask');
  S.radioNote(s, st.id, T0 + 3 * DAY);
  q = SP.pool(s, C, T0 + 9 * DAY).find((x) => x.qid === d.id);
  assert.equal(q.enc, T0 + 3 * DAY); assert.ok(!SP.firstAskable(s, q), 'heard again after the first ask');
  S.noteRead(s, st, { seen: 8, done: true }, T0 + 4 * DAY);
  q = SP.pool(s, C, T0 + 9 * DAY).find((x) => x.qid === d.id);
  assert.equal(q.enc, T0 + 4 * DAY);
  assert.ok(!SP.pool(s, C, T0 + 4 * DAY).some((x) => x.qid === d.id), 'not asked in the session that re-read it');
});

test('expectancy creep is compared within type and delay band (exploratory); the raw cross-type difference stays apart', () => {
  const s = blank('cr'), rows = [];
  // easy open type, hard reserved type, no change within either: first-ask rows mostly of the hard type, repeat rows of the easy one
  const add = (type, fa, n, ok, delay) => { for (let i = 0; i < n; i++) rows.push([type, fa, i < ok ? 1 : 0, 70, delay, 4]); };
  add('speaker', 1, 10, 9, 3); add('speaker', 0, 40, 36, 3);
  add('colour', 1, 40, 12, 3); add('colour', 0, 10, 3, 3);
  s.game['sparkP:0'] = { rows, upd: T0 };
  const r = SP.firstAsk(s);
  assert.ok(r.creepRaw > 0.3, 'raw difference driven by type difficulty: ' + r.creepRaw);
  assert.ok(Math.abs(r.creep) < 0.01, 'no change within type: ' + r.creep);
  assert.equal(r.creepCells, 2); assert.ok(/exploratory/.test(r.creepNote));
  // a real within-type gain shows; a delay band with too few answers on one side is left out
  const s2 = blank('cr2'), rows2 = [];
  const add2 = (type, fa, n, ok, delay) => { for (let i = 0; i < n; i++) rows2.push([type, fa, i < ok ? 1 : 0, 70, delay, 4]); };
  add2('speaker', 1, 20, 10, 1); add2('speaker', 0, 20, 16, 1); add2('speaker', 0, 2, 0, 20);
  s2.game['sparkP:0'] = { rows: rows2, upd: T0 };
  const r2 = SP.firstAsk(s2);
  assert.equal(r2.creep, 0.3); assert.equal(r2.creepCells, 1);
  assert.equal(SP.firstAsk(blank('none')).creep, null);
});
