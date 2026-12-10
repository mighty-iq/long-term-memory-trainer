// Keep this word (src/engine/keep.js): the toggle, the queue, teach.nextWordBatch taking kept words first, and a real
// session that meets a kept word first as an ordinary First meeting (PLAN-v1.1 §1G).
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js',
  'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js',
  'src/engine/options.js', 'src/engine/trials.js', 'src/engine/session.js', 'src/engine/keep.js', 'tests/sim/fixture.js']) load(f);
const DAY = 86400000, T0 = Date.UTC(2026, 0, 5, 18, 0, 0);
const content = M.fixture.content({ words: 120, seed: 3 });
const K = M.keep, T = M.teach;
// a player who reads both scripts (placement), so every word may be introduced
const fresh = () => ({ items: {}, game: {}, profile: { stage: 1, placement: { kana: true }, settings: { retention: 0.85, minutes: 10 } }, log: [] });
const batchIds = (state, n) => T.nextWordBatch(state, content, n || 4, { setCount: {}, lastSet: null }, new Set()).map((w) => w.id);

test('toggle: keep, un-keep, keep again; the record merges by upd and keeps the story and the first time', () => {
  const s = fresh(), wid = content.words[60].id;
  assert.equal(K.isKept(s, wid), false);
  assert.equal(K.toggle(s, wid, T0, 'st:01-01'), true);
  assert.deepEqual(s.game['keep:' + wid], { at: T0, st: 'st:01-01', upd: T0 });
  assert.equal(K.toggle(s, wid, T0 + 5, 'st:01-01'), false);
  assert.equal(s.game['keep:' + wid].off, 1); assert.equal(s.game['keep:' + wid].upd, T0 + 5);
  assert.equal(K.toggle(s, wid, T0 + 9, 'st:01-02'), true);
  assert.deepEqual(s.game['keep:' + wid], { at: T0 + 9, st: 'st:01-02', upd: T0 + 9 });
});

test('only words that are not items yet can be kept; kana, grammar and unknown ids cannot', () => {
  const s = fresh(), wid = content.words[10].id;
  s.items[wid + '#mean'] = { fsrs: null };
  assert.equal(K.canKeep(s, wid), false); assert.equal(K.toggle(s, wid, T0), false); assert.equal(s.game['keep:' + wid], undefined);
  assert.equal(K.canKeep(s, 'k:h:あ'), false); assert.equal(K.canKeep(s, 'g:01'), false); assert.equal(K.canKeep(s, ''), false);
});

test('queue: kept words without an item record, the earliest kept first; un-kept and learned words drop out', () => {
  const s = fresh(), a = content.words[90].id, b = content.words[70].id, c = content.words[80].id;
  K.set(s, a, true, T0 + 2); K.set(s, b, true, T0 + 1); K.set(s, c, true, T0 + 3);
  assert.deepEqual(K.queue(s, content).map((w) => w.id), [b, a, c]);
  K.set(s, a, false, T0 + 4);
  s.items[c + '#mean'] = { fsrs: null };
  assert.deepEqual(K.queue(s, content).map((w) => w.id), [b]);
});

test('teach.nextWordBatch takes kept words first, then teaching order; without kept words it is unchanged', () => {
  const s = fresh(), plain = batchIds(s, 4);
  assert.deepEqual(plain, (() => { const k = M.keep; delete M.keep; const r = batchIds(s, 4); M.keep = k; return r; })(), 'no kept words: the same batch with or without keep.js');
  const far = content.words[100].id, far2 = content.words[110].id;
  K.set(s, far, true, T0); K.set(s, far2, true, T0 + 1);
  const b = batchIds(s, 4);
  assert.deepEqual(b.slice(0, 2), [far, far2]);
  assert.equal(b.length, 4); assert.equal(new Set(b).size, 4, 'no word twice');
  assert.ok(b.slice(2).every((id) => plain.includes(id)), 'the rest from teaching order');
  // excluded (already planned this session) kept words are skipped; a batch of 1 is the first kept word only
  assert.deepEqual(T.nextWordBatch(s, content, 4, { setCount: {}, lastSet: null }, new Set([far])).slice(0, 1).map((w) => w.id), [far2]);
  assert.deepEqual(batchIds(s, 1), [far]);
  // kept words still wait for their kana
  const s2 = fresh(); s2.profile = { stage: 0, placement: {}, settings: {} };
  K.set(s2, far, true, T0);
  assert.ok(!batchIds(s2, 4).includes(far) || T.canIntroduceWord(s2, content, content.words[100]));
});

test('session: a kept word comes as the first new word, as a First meeting, and counts against the quota', () => {
  const s = fresh(), far = content.words[115].id;
  K.set(s, far, true, T0 - DAY, 'st:01-01');
  const sess = M.session.create(s, content, T0, M.rng.make('keep'), { minutes: 10 });
  let now = T0, firstNew = null;
  for (let tr, i = 0; (tr = sess.next(now)) && i < 300; i++) {
    if (!firstNew && tr.itemId && tr.itemId.indexOf('w:') === 0 && tr.fmt === 'study') firstNew = tr;
    now += 3000;
    sess.record({ id: tr.id, key: tr.key, correct: true, near: false, diag: null, rtMs: 2500, hint: false, ctxId: tr.ctx.id, at: now });
  }
  assert.ok(firstNew, 'a word was introduced');
  assert.equal(firstNew.itemId, far, 'the kept word first');
  assert.ok(s.items[far + '#mean'], 'it became an item');
  assert.deepEqual(K.queue(s, content), [], 'and left the queue');
});
