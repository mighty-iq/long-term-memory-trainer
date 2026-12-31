// The town's quarters for the other districts (src/engine/town.js quarters, v2.0): the Recital Hall's windows are the
// lines met, lit once known cold (durable), with a banner per Piece; the Workshop holds one book per source; a district
// the player rests shows quietly with every light it earned; one never added is neither on nor resting.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/organic.js', 'src/engine/track.js',
  'src/core/store-schema.js', 'src/engine/shelf-forms.js', 'src/engine/shelf.js', 'src/engine/game.js', 'src/engine/books.js', 'src/engine/town.js']) load(f);
if (!M.track.get('wfw')) M.track.register({ id: 'wfw', kind: 'practice', title: 'Word for word', content: () => ({}), index: () => ({ byId: {} }), teach: { nextBatch: () => [] }, facets: { of: () => ['vb'], canOpen: () => true }, build: () => null, check: () => ({ ok: true }) });
const DAY = 86400000, T0 = Date.UTC(2026, 11, 1, 9);
function st(follow) {
  const s = { items: {}, log: [], flags: {}, game: { v11: { got: {} } }, profile: { tracks: {} }, mat: { docs: {} } };
  follow.forEach((id, i) => { s.profile.tracks[id] = { id, added: T0 + i, active: true, upd: 0 }; });
  return s;
}

test('the Recital Hall: lines in the order met, lit when known cold (and stay lit), Pieces as banners', () => {
  const s = st(['ja', 'wfw']);
  s.items['wfw/b#vb'] = { first: T0 + DAY, cold: [] };
  s.items['wfw/a#vb'] = { first: T0, known: T0 + 10 * DAY, cold: [] };
  s.items['s:x1#vb'] = { first: T0 + 2 * DAY, cold: [] };
  s.items['w:0001#mean'] = { first: T0 };
  s.game.v11.got['wfw/b#vb'] = T0 + 12 * DAY; // known cold before (an older copy of the record): stays lit
  s.profile.wfw = { pieces: { p1: { at: T0 }, p2: { at: T0 + DAY, done: T0 + 30 * DAY } } };
  const q = M.town.quarters(s, {}, T0 + 40 * DAY).wfw;
  assert.deepEqual(q.lines.map((x) => x.id), ['wfw/a#vb', 'wfw/b#vb', 's:x1#vb']);
  assert.deepEqual(q.lines.map((x) => x.lit), [true, true, false]);
  assert.equal(q.met, 3); assert.equal(q.lit, 2);
  assert.deepEqual(q.pieces.map((p) => [p.id, p.done]), [['p1', false], ['p2', true]]);
  assert.equal(q.on, true); assert.equal(q.rest, false);
});

test('the Workshop: a book per source; resting shows quietly; a district never added is neither on nor resting', () => {
  const s = st(['ja', 'mat']);
  s.mat.docs.d1 = { id: 'd1', title: 'Cells', added: T0, upd: T0, sections: 1, held: [], learnAll: false, src: 'paste' };
  s.items['mat/d1.i1#cz'] = M.shelf.newRec(T0);
  let q = M.town.quarters(s, {}, T0 + DAY, { docs: {} });
  assert.equal(q.mat.books.length, 1); assert.equal(q.mat.met, 1); assert.equal(q.mat.on, true);
  assert.equal(q.wfw.on, false); assert.equal(q.wfw.rest, false, 'Word for word was never added');
  s.profile.tracks.mat.active = false;
  q = M.town.quarters(s, {}, T0 + DAY, { docs: {} });
  assert.equal(q.mat.on, false); assert.equal(q.mat.rest, true); assert.equal(q.mat.books.length, 1, 'its books stay');
});

test('the hall with more lines than windows: every lit line keeps its place, then the newest of the others, in the order they were met', () => {
  M.ui = M.ui || {}; load('src/ui/town.js');
  const l = Array.from({ length: 300 }, (_, i) => ({ id: 'l' + i, lit: i % 10 === 0 })), k = M.ui.town.hallLines(l, 216);
  assert.equal(k.length, 216); assert.equal(k.filter((x) => x.lit).length, 30); assert.equal(k[k.length - 1].id, 'l299');
  assert.deepEqual(k.map((x) => +x.id.slice(1)), k.map((x) => +x.id.slice(1)).sort((a, b) => a - b)); assert.equal(M.ui.town.hallLines(l.slice(0, 50), 216).length, 50);
});
