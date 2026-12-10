// Keep this word (src/engine/keep.js): the toggle, the queue, teach.nextWordBatch taking kept words first, and a real
// session that meets a kept word first as an ordinary First meeting (PLAN-v1.1 §1G).
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js',
  'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js',
  'src/engine/options.js', 'src/engine/trials.js', 'src/engine/session.js', 'src/engine/keep.js', 'src/engine/meters-log.js', 'tests/sim/fixture.js']) load(f);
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

test('kept words follow the rules of every new word: one per semantic set in a batch, maxPerSet, not the last set first, no twin; the others wait (review D1)', () => {
  const s = fresh(), a = content.words[100], b = content.words[112], c = content.words[101];
  assert.ok(a.set && a.set === b.set && c.set !== a.set, 'fixture: a and b share a set');
  K.set(s, a.id, true, T0); K.set(s, b.id, true, T0 + 1);
  let ids = batchIds(s, 4);
  assert.equal(ids[0], a.id); assert.ok(!ids.includes(b.id), 'one kept word of the set in a batch: ' + ids.join(','));
  // the other waits for a later batch, which it then opens (once the first is an item and the session's set count allows)
  s.items[a.id + '#mean'] = { fsrs: null };
  const next = (sess) => T.nextWordBatch(s, content, 4, Object.assign({ setCount: {}, lastSet: null }, sess), new Set()).map((w) => w.id);
  assert.equal(next({ setCount: { [a.set]: 1 } })[0], b.id);
  assert.ok(!next({ setCount: { [b.set]: T.params.maxPerSet } }).includes(b.id), 'the set is full this session');
  // the set the last batch ended on cannot open a batch: another kept word goes first and b waits
  K.set(s, c.id, true, T0 + 2);
  ids = next({ lastSet: b.set });
  assert.equal(ids[0], c.id); assert.ok(!ids.includes(b.id), 'b waits: ' + ids.join(','));
  // a twin of a word already in the batch waits too
  const tw = Object.assign({}, content, { words: content.words.map((w) => (w.id === c.id ? Object.assign({}, w, { twins: [content.words[103].id] }) : w)) });
  K.set(s, content.words[103].id, true, T0 + 3);
  ids = T.nextWordBatch(s, tw, 4, { setCount: {}, lastSet: b.set }, new Set()).map((w) => w.id);
  assert.equal(ids[0], c.id); assert.ok(!ids.includes(content.words[103].id), 'the twin waits: ' + ids.join(','));
});

test('near meter: a word kept from a story never enters the new-word measures (α, close re-test, next-day and fixed-delay first recall) (review N3)', () => {
  const H = 3600000, words = [40, 41, 42, 43].map((i) => content.words[i].id), kept = words[0];
  // one session that meets four new words; the kept one is answered right and fast everywhere, so it would lift every part
  const logOf = (ws) => {
    const log = []; let n = 0;
    ws.forEach((wid) => {
      const i = words.indexOf(wid), key = wid + '#mean', at = T0 + i * 60000, k = wid === kept;
      log.push({ id: 's1-' + n++, key, fmt: 'study', phase: 'new', correct: true, at });
      log.push({ id: 's1-' + n++, key, fmt: 'choice4', phase: 'new', correct: k || i !== 2, flc: 30, rtMs: k ? 700 : 2600, at: at + 30000 });
      log.push({ id: 's1-' + n++, key, fmt: 'choice4', phase: 'new', correct: true, rtMs: k ? 700 : 2400, at: at + 300000 });
      log.push({ id: 's1-' + n++, key, fmt: 'choice4', phase: 'close', correct: k || i !== 1, rtMs: k ? 700 : 2500, at: at + 900000 });
      log.push({ id: 's2-' + i, key, fmt: 'choice4', phase: 'review', correct: k || i !== 3, rtMs: 2000, at: at + 24 * H });
    });
    return log.sort((x, y) => x.at - y.at);
  };
  const n1 = (state) => M.metersLog.series(state, T0 + 2 * DAY, content).find((r) => r.sid === 's1').n1;
  const withKept = fresh(); withKept.log = logOf(words); K.set(withKept, kept, true, T0 - DAY, 'st:01-01');
  const without = fresh(); without.log = logOf(words.slice(1));
  const a = n1(withKept), b = n1(without);
  assert.equal(a.kn, 1); assert.equal(b.kn, 0); assert.equal(a.fresh, 3);
  const strip = (o) => { const x = Object.assign({}, o); delete x.kn; return x; };
  assert.deepEqual(strip(a), strip(b), 'the kept word leaves no trace in any part');
  // not kept (or un-kept before its first meeting): it counts like any new word
  const plain = fresh(); plain.log = logOf(words);
  const off = fresh(); off.log = logOf(words); K.set(off, kept, true, T0 - DAY); K.set(off, kept, false, T0 - DAY + 1);
  for (const st of [plain, off]) { const c = n1(st); assert.equal(c.fresh, 4); assert.equal(c.kn, 0); assert.notDeepEqual(strip(c), strip(b)); }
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
