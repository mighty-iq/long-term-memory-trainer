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
