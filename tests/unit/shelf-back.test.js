// The Shelf, second half (CONTRACTS-5 §4): the welcome-back round after the Shelf's own break (ideas most likely kept
// first, memory checks after the first few, no new part on a long wait, a note on the first trial). Counts come from
// the content and the params.
load('src/core/util.js'); load('src/core/rng.js'); load('src/engine/fsrs.js'); load('src/engine/actr.js');
load('src/engine/shelf-forms.js'); load('src/engine/shelf.js'); load('src/content/starter-shelf.js');
const F = M.shelfForms, S = M.shelf, DAY = 86400000, T0 = Date.UTC(2026, 11, 1, 8);
const docs = () => M.starterShelf.map(F.fromStarter);
function fresh(list) {
  const state = { items: {}, log: [], sessions: [], profile: {}, game: {}, mat: { docs: {} } }, map = {};
  for (const d of list) { map[d.id] = d; S.add(state, d, T0); }
  return { state, map };
}
function play(state, map, now, p, ctx) {
  const seg = S.createSegment(Object.assign({ state, now, tz: 0, rng: M.rng.make('seg' + now), retention: 0.85, shelfDocs: map }, ctx || {}), 600000);
  if (!seg) return [];
  const out = [], rng = M.rng.make('ans' + now);
  let ms = 0;
  for (let k = 0; k < 200; k++) {
    const t = seg.next(now + ms, ms);
    if (!t) break;
    t.id = 's' + now + '-' + k;
    const right = rng.next() < p;
    if (t.step === 'tick') t.out = { got: t.ideas.map((x) => x.id) };
    if (t.fmt === 'recall') t.out = { found: t.ideas.slice(0, 1).map((x) => x.id), ticked: t.ideas.map((x) => x.id) };
    if (t.fmt === 'self') t.out = { self: 'yes' };
    seg.record({ id: t.id, at: now + ms, correct: t.fmt === 'study' ? true : right, rtMs: 5000 });
    out.push(t);
    ms += t.fmt === 'study' ? 30000 : 12000;
  }
  out.seg = seg;
  state.sessions.push({ id: 'x' + now, end: now + ms });
  return out;
}

test('welcome back: after the Shelf’s break the likely-kept ideas come first, checks after them, a note, no new part on a pile', () => {
  const { state, map } = fresh(docs());
  for (let d = 0; d < 10; d++) play(state, map, T0 + d * DAY, 0.85);
  const back = T0 + 40 * DAY;
  const before = {};
  for (const k of Object.keys(state.items)) if (state.items[k].fsrs) before[k] = state.items[k].fsrs.S;
  const tr = play(state, map, back, 0.85, { away: 30 });
  assert.ok(tr.seg.welcome, 'a welcome round');
  assert.equal(tr[0].note, 'Welcome back! First, ideas you most likely still know.');
  // the first review is the waiting idea with the highest stability before the round
  const dueKeys = tr.seg._debug.reviews.map((d) => d.key);
  assert.ok(dueKeys.length >= 2);
  const firstReview = tr.find((t) => t.stage === 'review');
  assert.ok(firstReview);
  const maxS = Math.max(...dueKeys.map((k) => before[k] || 0));
  assert.equal(before[dueKeys[0]], maxS, 'the highest stability leads the reviews');
  // memory checks never open the round
  assert.ok(!tr.slice(0, S.params.welcomeFirst).some((t) => t.probe), 'no memory check in the first answers');
  assert.ok(tr.seg.summary().lines[0].indexOf('Welcome back') === 0);
  if (dueKeys.length > S.params.welcomePile) assert.ok(!tr.some((t) => t.ex === 'shelf-first'), 'no new part on a long wait');
  // without a break: lowest recall first, no note
  const { state: s2, map: m2 } = fresh(docs());
  for (let d = 0; d < 10; d++) play(s2, m2, T0 + d * DAY, 0.85);
  const tr2 = play(s2, m2, T0 + 11 * DAY, 0.85, { away: 1 });
  assert.ok(!tr2.seg.welcome && !tr2[0].note);
});

test('split the idea: offered after misses in three sessions in two kinds of question; split keeps the hold-out sample', () => {
  const doc = docs().find((d) => d.ideas.some((it) => S.splitParts(it, d.lang) && S.sample(d).held.concat(S.sample(d).twins).indexOf(it.id) < 0));
  assert.ok(doc, 'a starter text with a splittable idea outside the sample');
  const s0 = S.sample(doc), idea = doc.ideas.find((it) => S.splitParts(it, doc.lang) && s0.held.concat(s0.twins).indexOf(it.id) < 0);
  const { state, map } = fresh([doc]);
  S.put(doc);
  const e = S.env(state, map), k = S.key(doc.id, idea);
  state.items[k] = S.newRec(T0, { fsrs: M.fsrs.review(null, 3, T0) });
  const tally = { n: 0, ok: 0, probes: 0, probesOk: 0, self: 0 };
  const miss = (day, form) => S.recordTrial(state, e, { key: k, form, wid: form + ':0', stage: 'review' }, { correct: false }, {}, T0 + day * DAY, 0, { tally, relearn: [], n: 0, reviews: [] });
  miss(1, 'cz'); miss(2, 'cz');
  assert.ok(!state.items[k].sp, 'two days are not enough');
  miss(3, 'cz');
  assert.ok(!state.items[k].sp, 'one kind of question is not enough');
  miss(4, 'rg');
  assert.ok(state.items[k].sp && state.items[k].sp.why === S.SPLIT_WHY, 'offered, with the reason');
  assert.equal(tally.split, 1);
  // the split: two halves in the idea's place, the sample frozen, the old record kept as history
  const heard = [];
  const off = S.on('split', (x) => heard.push(x));
  const r = S.split(doc, idea.id);
  assert.deepEqual(r.to, [idea.id + 'a', idea.id + 'b']);
  assert.equal(r.doc.ideas.length, doc.ideas.length + 1);
  assert.ok(r.doc.ideas.every((x) => x.id !== idea.id));
  r.doc.ideas.filter((x) => x.of === idea.id).forEach((x) => { assert.ok(x.forms.terms.length >= 1); assert.equal(x.section, idea.section); });
  assert.deepEqual(S.sample(r.doc), s0, 'the hold-out sample does not move');
  assert.deepEqual(S.sample(JSON.parse(JSON.stringify(r.doc))), s0, 'not even after the document is stored and read back');
  S.put(r.doc);
  S.applySplit(state, doc.id, r.from, r.to, T0 + 5 * DAY);
  S.emit('split', { docId: doc.id, from: r.from, to: r.to });
  off();
  assert.deepEqual(state.items[k].split.to, r.to);
  assert.ok(!state.items[k].sp);
  r.to.forEach((id) => { const it = r.doc.ideas.find((x) => x.id === id), rk = S.key(doc.id, it); assert.ok(state.items[rk] && state.items[rk].fsrs && state.items[rk].from === idea.id); });
  assert.deepEqual(heard.map((x) => [x.docId, x.from, x.to.join(',')]), [[doc.id, idea.id, r.to.join(',')]]);
  // the halves come back tomorrow through the segment
  const e2 = S.env(state, { [doc.id]: r.doc });
  const due = S.due(state, e2, T0 + 6 * DAY, 0, 0.85).map((d) => d.idea.id);
  r.to.forEach((id) => assert.ok(due.indexOf(id) >= 0, id + ' due'));
  // declining: no offer again for a while
  const k2 = S.key(doc.id, r.doc.ideas.find((x) => x.id === r.to[0]));
  state.items[k2].sp = { at: T0, why: 'x' };
  S.declineSplit(state, k2, T0 + 6 * DAY);
  assert.ok(!state.items[k2].sp && state.items[k2].spNo);
  state.items[k2].mx = [[10, 'cz'], [11, 'rg'], [12, 'cz']];
  assert.ok(!S.splitDue(state.items[k2], T0 + 7 * DAY), 'declined recently');
  assert.ok(S.splitDue(state.items[k2], T0 + 6 * DAY + (S.params.splitAgainDays + 1) * DAY));
});

test('split boundaries: strong clause boundaries only, never a list, a fronted clause or a step', () => {
  const P = (text, kind) => S.splitParts({ text, kind: kind || 'fact' }, 'en');
  assert.deepEqual(P('A fridge does not make cold; it moves heat out of the food and into the kitchen.'), ['A fridge does not make cold.', 'It moves heat out of the food and into the kitchen.']);
  assert.equal(P('Early on Saturday the farmers bring honey, eggs, and flowers down from the hills.'), null);
  assert.equal(P('When their home dries out, a tardigrade pulls in its legs and loses its water.'), null);
  assert.equal(P('Fill the kettle; then boil the water until it bubbles hard.', 'step'), null);
  assert.equal(P('Short one; short two.'), null);
});
