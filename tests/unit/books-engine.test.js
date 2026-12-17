// Books (src/engine/books.js): one book per Shelf source; bands per part fill as ideas come back by themselves (the
// Shelf's rule); set-aside ideas belong to the book from the start (the binding never shrinks); bound at 80 % of the ideas
// trained now with every part read, and bound for good once flagged; a source without its document on this device is
// drawn from its records and never binds by itself. Counts come from the fixture document, never from literals.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/organic.js', 'src/engine/track.js',
  'src/core/store-schema.js', 'src/engine/shelf-forms.js', 'src/engine/shelf.js', 'src/engine/game.js', 'src/engine/books.js']) load(f);
const B = M.books, S = M.shelf, DAY = 86400000, T0 = Date.UTC(2026, 11, 1, 9);
// a document: two parts, eight ideas (one learned word for word), two set aside
const doc = { id: 'd1', title: 'Cells', sections: [{ id: 's1', title: 'What a cell is' }, { id: 's2', title: 'How cells divide' }],
  ideas: [['i1', 's1', 'fact'], ['i2', 's1', 'definition'], ['i3', 's1', 'fact'], ['i4', 's1', 'step'], ['i5', 's2', 'fact'], ['i6', 's2', 'fact'], ['i7', 's2', 'definition'], ['i8', 's2', 'exact']]
    .map((x) => ({ id: x[0], section: x[1], kind: x[2] })) };
const HELD = ['i3', 'i6'], HOME = { fact: 'cz', definition: 'rv', step: 'or', exact: 'vb' };
const keyOf = (it) => 'mat/d1.' + it.id + '#' + HOME[it.kind];
function state() {
  return { items: {}, log: [], flags: {}, profile: {}, game: {}, mat: { docs: { d1: { id: 'd1', title: 'Cells', added: T0, upd: T0, sections: 2, held: HELD.slice(), learnAll: false, src: 'paste' } } } };
}
// a record met on day 0 (just read)
const met = (st, it) => { st.items[keyOf(it)] = S.newRec(T0); return st.items[keyOf(it)]; };
// a record that meets the Shelf's rule: three forms, the last after 8 days, hint-free, one form never seen before
function organic(st, it) {
  if (it.kind === 'exact') { st.items[keyOf(it)] = { first: T0, known: T0 + 20 * DAY, cold: [] }; return; }
  const r = met(st, it);
  r.fsrs = { S: 20, D: 4, last: T0 + 20 * DAY, reps: 4 };
  r.succ = [[T0 + 2 * DAY, 2, 'cz', 3000, 0], [T0 + 12 * DAY, 10, 'rv', 3000, 0], [T0 + 20 * DAY, 8, 'nx*', 3000, 0]]; r.ctxOk = ['cz', 'rv', 'nx']; r.nv = T0 + 20 * DAY;
}

test('a new source: one band per part, nothing filled, set-aside ideas counted from the start, not bound', () => {
  const st = state(), b = B.list(st, { d1: doc })[0];
  assert.equal(b.parts.length, doc.sections.length); assert.equal(b.ideas, doc.ideas.length);
  assert.equal(b.held, HELD.length); assert.equal(b.trainable, doc.ideas.length - HELD.length);
  assert.equal(b.fill, 0); assert.equal(b.bound, false); assert.equal(b.partial, false);
});

test('bands fill as ideas come back by themselves; the book binds at 80 % of the ideas trained now with every part read', () => {
  const st = state(), trained = doc.ideas.filter((it) => HELD.indexOf(it.id) < 0);
  doc.ideas.forEach((it) => { if (HELD.indexOf(it.id) >= 0) met(st, it); });
  const need = Math.ceil(B.params.bindShare * trained.length);
  trained.slice(0, need - 1).forEach((it) => organic(st, it));
  trained.slice(need - 1).forEach((it) => met(st, it));
  let b = B.list(st, { d1: doc })[0];
  assert.equal(b.organic, need - 1); assert.equal(b.bound, false);
  assert.ok(b.parts.every((p) => p.fill > 0 && p.fill < 1));
  organic(st, trained[need - 1]);
  b = B.list(st, { d1: doc })[0];
  assert.equal(b.bound, true, 'bound at ' + need + ' of ' + trained.length); assert.equal(b.fill, need / doc.ideas.length, 'the fill counts set-aside ideas too');
  assert.deepEqual(B.newlyBound(st, { d1: doc }), ['d1']);
  st.flags[B.flagKey('d1')] = T0 + 21 * DAY;
  assert.deepEqual(B.newlyBound(st, { d1: doc }), []);
  // an idea that stops coming back by itself never unbinds a bound book
  trained.forEach((it) => { const r = st.items[keyOf(it)]; if (r && r.succ) r.miss = T0 + 30 * DAY; });
  b = B.list(st, { d1: doc })[0];
  assert.equal(b.bound, true); assert.equal(b.boundAt, T0 + 21 * DAY); assert.equal(B.boundCount(st), 1);
});

test('a part not read yet keeps the book open; a set-aside idea joining training keeps the total (the binding never shrinks)', () => {
  const st = state(), trained = doc.ideas.filter((it) => HELD.indexOf(it.id) < 0 && it.section === 's1');
  trained.forEach((it) => organic(st, it));
  let b = B.list(st, { d1: doc })[0];
  assert.equal(b.parts[1].met, 0); assert.equal(b.bound, false, 'part two not read');
  const total = b.ideas;
  const h = doc.ideas.find((it) => it.id === HELD[0]); met(st, h).fsrs = { S: 1, D: 5, last: T0 + 28 * DAY, reps: 1 };
  b = B.list(st, { d1: doc })[0];
  assert.equal(b.ideas, total); assert.equal(b.held, HELD.length - 1);
});

test('without its document on this device a source is drawn from its records alone and never binds by itself; a removed source is not listed', () => {
  const st = state();
  doc.ideas.forEach((it) => organic(st, it));
  const b = B.list(st, {})[0];
  assert.equal(b.partial, true); assert.equal(b.parts.length, 1); assert.equal(b.organic, doc.ideas.length); assert.equal(b.bound, false);
  delete st.mat.docs.d1;
  assert.equal(B.list(st, { d1: doc }).length, 0);
});
