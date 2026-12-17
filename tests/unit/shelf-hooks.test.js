// The Shelf's hooks for other owners (CONTRACTS-5 §3): events ('import', 'split') with listeners that can stop and can
// never break the caller, and the measurement rows m2 reads (the memory-check sample with its 7- and 28-day checks, the
// training rows with their gaps; self-grades and checks never count as training). Counts come from the content.
load('src/core/util.js'); load('src/core/rng.js'); load('src/engine/fsrs.js'); load('src/engine/actr.js');
load('src/engine/shelf-forms.js'); load('src/engine/shelf.js'); load('src/content/starter-shelf.js');
const F = M.shelfForms, S = M.shelf, DAY = 86400000, T0 = Date.UTC(2026, 11, 1, 8);

test('events: listeners hear their event, stop when asked, and a failing one never reaches the caller', () => {
  const heard = [], errs = [];
  M.errors = { add: (w, m) => errs.push(w) };
  const off = S.on('import', (e) => heard.push(['a', e.docId]));
  S.on('import', () => { throw new Error('boom'); });
  S.on('split', (e) => heard.push(['s', e.from, e.to.join(',')]));
  S.emit('import', { docId: 'd1' });
  S.emit('split', { docId: 'd1', from: 'i3', to: ['i3a', 'i3b'] });
  off();
  S.emit('import', { docId: 'd2' });
  assert.deepEqual(heard, [['a', 'd1'], ['s', 'i3', 'i3a,i3b']]);
  assert.deepEqual(errs, ['shelf.on.import', 'shelf.on.import']);
  assert.equal(typeof S.on('import', null), 'function');
  delete M.errors;
});

test('measureData: the sample’s rows with their checks, firsts and reviews, nothing self-graded or probed', () => {
  const doc = F.fromStarter(M.starterShelf[0]), state = { items: {}, log: [], sessions: [], profile: {}, game: {}, mat: { docs: {} } };
  S.add(state, doc, T0);
  const s = S.sample(doc);
  assert.ok(s.held.length >= 1 && s.twins.length >= 1, 'the first starter text has a sample');
  const map = { [doc.id]: doc };
  assert.deepEqual(S.measureData(state, T0, { docs: map }).items, [], 'nothing met yet');
  const hIdea = doc.ideas.find((x) => x.id === s.held[0]), tIdea = doc.ideas.find((x) => x.id === s.twins[0]);
  for (const it of doc.ideas) if (it.section === hIdea.section || it.section === tIdea.section) state.items[S.key(doc.id, it)] = S.newRec(T0, S.heldNow(state, doc, it) ? { held: 1 } : null);
  state.items[S.key(doc.id, hIdea)].ho = { p7: [T0 + 7 * DAY, 0] };
  state.items[S.key(doc.id, tIdea)].ho = { p7: [T0 + 7 * DAY, 1], p28: [T0 + 28 * DAY, 1] };
  const tk = S.key(doc.id, tIdea);
  state.log.push({ id: 'x-0', ex: 'shelf', fmt: 'type', key: tk, fac: 'cz', correct: true, at: T0 + 600000, x: { form: 'cz', S: null } });
  state.log.push({ id: 'x-1', ex: 'shelf', fmt: 'type', key: tk, fac: 'cz', correct: true, at: T0 + 2 * DAY, x: { form: 'cz', nov: 0, pr: 0, held: 0, self: 0, S: 1.5 } });
  state.log.push({ id: 'x-2', ex: 'shelf', fmt: 'self', key: tk, fac: 'ak', correct: true, at: T0 + 3 * DAY, ns: 1, x: { form: 'ak', self: 1 } });
  state.log.push({ id: 'x-3', ex: 'shelf', fmt: 'choice', key: tk, fac: 'rg', correct: false, hint: true, at: T0 + 5 * DAY, x: { form: 'rg', nov: 1, pr: 0, held: 0, self: 0, S: 4 } });
  state.log.push({ id: 'x-4', ex: 'shelf', fmt: 'type', key: tk, fac: 'cz', correct: true, at: T0 + 7 * DAY, x: { form: 'cz', pr: 7 } });
  const md = S.measureData(state, T0 + 30 * DAY, { docs: map, tz: 0 });
  assert.equal(md.track, 'mat');
  const h = md.items.find((x) => x.id === S.itemId(doc.id, hIdea.id)), t = md.items.find((x) => x.id === S.itemId(doc.id, tIdea.id));
  const want = doc.ideas.filter((it) => (s.held.indexOf(it.id) >= 0 || s.twins.indexOf(it.id) >= 0) && (it.section === hIdea.section || it.section === tIdea.section)).map((it) => S.itemId(doc.id, it.id)).sort();
  assert.deepEqual(md.items.map((x) => x.id).sort(), want, 'every sample idea of a read part, and only those');
  assert.equal(h.held, true); assert.equal(t.held, false); assert.equal(h.doc, doc.id); assert.equal(h.firstMet, T0);
  assert.deepEqual(h.checks.map((c) => [c.day, c.ok, c.form, c.cueFree]), [[7, 0, 'cz', true]]);
  assert.deepEqual(t.checks.map((c) => [c.day, c.ok]), [[7, 1], [28, 1]]);
  // S9: each check's real age since the part was read, and the 28-day check says it followed the 7-day one
  assert.deepEqual(t.checks.map((c) => [c.age, c.after]), [[7, undefined], [28, 7]]);
  // firsts: the first answer on a later day than the first reading, with the form's strength
  assert.deepEqual(md.firsts.map((f) => [f.id, f.at, f.ok, f.form, f.d]), [[S.itemId(doc.id, tIdea.id), T0 + 2 * DAY, 1, 'cz', F.LEVEL.cz]]);
  // reviews: app-scored, later day than the previous exposure (the self-graded one counts as an exposure), no checks
  assert.deepEqual(md.reviews.map((r) => [r.at, r.gap, r.S, r.ok, r.form, r.cueFree, r.novel]), [[T0 + 2 * DAY, Math.round(((2 * DAY - 600000) / DAY) * 1e4) / 1e4, 1.5, 1, 'cz', true, false], [T0 + 5 * DAY, 2, 4, 0, 'rg', false, true]]);
  assert.ok(md.items.concat(md.firsts, md.reviews).every((r) => r.track === 'mat'));
});

test('recordTrial logs the schedule’s stability before an overt answer (res.x.S)', () => {
  const doc = F.fromStarter(M.starterShelf[1]), state = { items: {}, log: [], sessions: [], profile: {}, game: {}, mat: { docs: {} } };
  S.add(state, doc, T0);
  const seg = S.createSegment({ state, now: T0, tz: 0, rng: M.rng.make('x'), retention: 0.85, shelfDocs: { [doc.id]: doc } }, 600000);
  let t, k = 0, seen = null;
  while ((t = seg.next(T0 + k * 1000, k * 1000)) && k < 40) {
    t.id = 'r' + k++;
    if (t.step === 'tick') t.out = { got: [] };
    const res = { id: t.id, at: T0 + k * 1000, correct: true, rtMs: 3000, x: { form: t.form || null } };
    seg.record(res);
    if (t.ex === 'shelf' && t.fmt !== 'study' && !t.probe && t.fmt !== 'self' && t.fmt !== 'recall') { seen = res; break; }
  }
  assert.ok(seen, 'an overt answer came');
  assert.ok('S' in seen.x);
  assert.ok(seen.x.S === null || seen.x.S > 0);
});

test('a stored held list wins and is never a twin (documents added before the S8 rule keep their set-aside ideas)', () => {
  const doc = F.fromStarter(M.starterShelf[1]), state = { items: {}, log: [], sessions: [], profile: {}, game: {}, mat: { docs: {} } };
  S.add(state, doc, T0);
  const s = S.sample(doc), old = s.twins.slice(0, 1).concat(doc.ideas.filter((x) => s.held.indexOf(x.id) < 0 && s.twins.indexOf(x.id) < 0 && x.kind === 'fact').slice(0, 1).map((x) => x.id));
  state.mat.docs[doc.id].held = old; // as an older rule stored it
  const sf = S.sampleFor(state, doc);
  assert.deepEqual(sf.held, old);
  assert.ok(sf.twins.every((id) => old.indexOf(id) < 0), 'no stored held idea is a twin');
  const hIdea = doc.ideas.find((x) => x.id === old[0]);
  assert.equal(S.reservedTerm(state, doc, hIdea), null, 'its term is not reserved as a twin');
});
