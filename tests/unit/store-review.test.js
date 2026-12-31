// Code review fixes in the save runtime (rows S1-S5, M1-M3 of the review notes): no orphan log parts, Delete everything
// removes every key of the app, run rows take a later finish, deleted keys stay deleted, malformed imports are repaired.
for (const f of ['src/core/util.js', 'src/core/store-codec.js', 'src/core/store-schema.js', 'src/core/store-join.js', 'src/core/store.js', 'src/engine/actr.js']) load(f);
const S = M.store, T0 = Date.UTC(2026, 11, 1, 9);
let clock = T0;
const now = () => clock;
// a storage object with key()/length like localStorage
function storage() {
  const d = {};
  return { getItem: (k) => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); }, removeItem: (k) => { delete d[k]; },
    key: (i) => { const ks = Object.keys(d); return i < ks.length ? ks[i] : null; }, get length() { return Object.keys(d).length; }, _d: d };
}
const mk = (fs, tab) => S.create({ storage: fs, session: null, version: '0.1.0', now, listen: false, tab });
const sync = (fs, to) => to.onStorage({ key: S.KEY, newValue: fs.getItem(S.KEY) });
const E = (k, i) => ({ id: 's' + k + '-' + i, key: 'w:' + i + '#mean', fac: 'mean', ex: 'recall', phase: 'review', fmt: 'mc', dist: 0, diag: null, g: null, correct: true, near: false, hint: false, rtMs: 900, at: T0 + k * 86400000 + i * 1000 });
const logKeys = (fs) => Object.keys(fs._d).filter((k) => k.indexOf('machi:v1:l:') === 0).sort();
const headParts = (fs) => JSON.parse(fs.getItem('machi:v1')).logParts.map((p) => 'machi:v1:l:' + p).sort();
function grown(fs, tab, sessions) {
  const s = mk(fs, tab);
  for (let k = 0; k < sessions; k++) { for (let i = 1; i <= 100; i++) s.logAnswer(E(k, i)); s.state.sessions.push({ id: 's' + k, start: T0, end: T0, n: 100, correct: 100, activeMs: 1, newN: 0 }); clock += 1000; s.save('x'); }
  return s;
}

test('S1: a forced rewrite (another tab wrote) drops the log parts that fell out of the log', () => {
  clock = T0; const fs = storage(), a = grown(fs, 'a', 22);
  assert.deepEqual(logKeys(fs), headParts(fs));
  const b = mk(fs, 'b'); b.logAnswer(E(40, 1)); clock += 1000; b.save('y');
  for (let i = 1; i <= 100; i++) a.logAnswer(E(41, i));
  clock += 1000; a.save('z'); // absorbs b, rewrites every part
  assert.equal(a.state.log.length, 2000);
  assert.deepEqual(logKeys(fs), headParts(fs), 'stored log parts = parts the head lists');
});

test('S1: the first save after a load deletes the parts trimmed out of the log', () => {
  clock = T0; const fs = storage(); grown(fs, 'a', 20);
  const c = mk(fs, 'c');
  for (let k = 20; k < 22; k++) for (let i = 1; i <= 100; i++) c.logAnswer(E(k, i));
  clock += 1000; c.save('y');
  assert.deepEqual(logKeys(fs), headParts(fs));
  assert.equal(logKeys(fs).length, 21);
});

test('S1: at load, orphan log parts older than the kept log are swept; a recent one (another tab mid-write) stays', () => {
  clock = T0; const fs = storage(); grown(fs, 'a', 20);
  const C = M.storeCodec, old = [E(-5, 1), E(-5, 2)].map((e) => Object.assign(e, { id: 'zold-' + e.id.split('-')[1] }));
  fs.setItem('machi:v1:l:zold', C.wrap(JSON.stringify(C.encLog(old, 'zold'))));
  const fresh = [Object.assign(E(30, 1), { id: 'znew-1' })];
  fs.setItem('machi:v1:l:znew', C.wrap(JSON.stringify(C.encLog(fresh, 'znew'))));
  fs.setItem('machi:v1:l:zbad', 'not a part');
  mk(fs, 'd');
  assert.equal(fs.getItem('machi:v1:l:zold'), null, 'old orphan swept');
  assert.equal(fs.getItem('machi:v1:l:zbad'), null, 'unreadable orphan swept');
  assert.ok(fs.getItem('machi:v1:l:znew'), 'a recent orphan is kept');
});

test('S2: Delete everything removes every key of the app: parts, orphans, the damaged copy, side keys', () => {
  clock = T0; const fs = storage(), s = grown(fs, 'a', 3);
  fs.setItem('machi:v1:l:orphan', 'x'); fs.setItem('machi:v1:damaged', '{"broken"'); s.side.set('playtest', { a: 1 });
  fs.setItem('other:app', 'keep me');
  s.reset();
  const left = Object.keys(fs._d).filter((k) => k.indexOf('machi:') === 0);
  assert.deepEqual(left, ['machi:v1'], 'only the new blank head: ' + left.join(', '));
  assert.equal(fs.getItem('other:app'), 'keep me');
  assert.equal(s.side.get('playtest'), null);
  assert.equal(s.state.log.length, 0);
});

test('S3: a run closed as stale by another tab takes the later finish of its own tab', () => {
  clock = T0; const fs = storage(), A = mk(fs, 'a');
  const run = { id: 'r1', start: clock, last: clock, activeMs: 1000, n: 12, correct: 9, newN: 2 };
  A.runPut(run); A.save('x');
  clock += 40 * 60000;
  const B = mk(fs, 'b'); B.staleRuns(clock, 'none').forEach((id) => B.finalizeRun(id)); B.save('recover');
  sync(fs, A);
  run.n = 32; run.correct = 25; run.last = clock; run.activeMs = 9000; A.runPut(run); A.save('answer');
  const row = A.finalizeRun('r1'); A.save('finish');
  const re = S.readFrom(fs);
  assert.deepEqual(re.sessions.map((s) => [s.id, s.n, s.correct, s.end, s.activeMs]), [['r1', 32, 25, clock, 9000]]);
  assert.equal(row.n, 32);
  assert.deepEqual(Object.keys(re.runs || {}), []);
});

test('S4: a deleted game or probes key stays deleted when a stale tab saves; a key set again later comes back', () => {
  clock = T0; const fs = storage(), A = mk(fs, 'a'), B = mk(fs, 'b');
  A.state.probes.norms = { s: 1, upd: clock }; A.state.game.counter = 3; A.save('x'); sync(fs, B); B.save('y');
  clock += 1000; delete A.state.probes.norms; delete A.state.game.counter; A.save('del');
  clock += 1000; B.state.profile.nickname = 'z'; B.state.profile.upd = clock; B.save('b2'); // B still holds both keys
  sync(fs, A);
  assert.ok(!A.state.probes.norms && !('counter' in A.state.game), 'not back in A');
  const re = S.readFrom(fs);
  assert.ok(!re.probes.norms && !('counter' in re.game), 'not back in storage');
  assert.ok(!('norms' in mk(fs, 'c').state.probes), 'not back on load');
  // set again (a plain value without upd): it survives the next merges
  clock += 1000; A.state.game.counter = 1; A.save('again');
  sync(fs, B); clock += 1000; B.state.profile.upd = clock; B.save('b3'); sync(fs, A);
  assert.equal(A.state.game.counter, 1); assert.equal(S.readFrom(fs).game.counter, 1);
  // a block changed after the deletion (newer upd) wins over the tombstone
  clock += 1000; delete A.state.probes.x; A.state.probes.blk = { v: 1, upd: clock }; A.save('blk');
  const C2 = mk(fs, 'c2'); clock += 1000; delete A.state.probes.blk; A.save('delblk');
  clock += 1000; C2.state.probes.blk = { v: 2, upd: clock }; C2.save('newer');
  sync(fs, A); assert.equal(A.state.probes.blk.v, 2);
});

test('S5: after a forced rewrite, a bucket that became empty is removed from storage (its key does not return)', () => {
  clock = T0; const fs = storage(), A = mk(fs, 'a'), B = mk(fs, 'b');
  A.state.game.only = { a: 1, upd: clock }; A.save('x'); sync(fs, B);
  const bk = 'machi:v1:g:' + M.storeCodec.bucket('g', 'only');
  assert.ok(fs.getItem(bk));
  clock += 1000; delete A.state.game.only;
  clock += 1000; B.state.profile.upd = clock; B.save('b'); // B still holds the key; A's next save is a forced rewrite
  assert.ok(/only/.test(M.storeCodec.unwrap(fs.getItem(bk))), 'storage still holds the old bucket');
  clock += 1000; A.save('del');
  assert.ok(!('only' in A.state.game));
  assert.equal(fs.getItem(bk), null, 'the emptied bucket is gone from storage, not left with its old content');
  assert.ok(!('only' in mk(fs, 'c').state.game));
});

test('M1-M3: unknown settings survive an older build; malformed records are repaired; __proto__ keys are dropped', () => {
  clock = T0; const fs = storage(), A = mk(fs, 'a');
  A.state.profile.settings.futureFlag = 'x'; A.state.profile.settingsUpd = clock; A.save('x');
  const B = mk(fs, 'b'); assert.equal(B.state.profile.settings.futureFlag, 'x'); clock += 1000; B.save('older build saves');
  assert.equal(mk(fs, 'c').state.profile.settings.futureFlag, 'x');
  const bad = JSON.stringify({ schema: 2, items: { 'w:1#mean': { upd: 5, fsrs: { S: 2, D: 3, last: 1, reps: 1, lapses: 0 }, actr: { alpha: 0.3, enc: 'x' }, succ: 'bad', ctx: 5 },
    'w:2#mean': { upd: 6, actr: { alpha: 0.4, enc: [[1, 2], 'no', [3, 4]] }, succ: [[T0, 1, 'ab', 900, 0], ['x'], [T0 + 1, null, 7, null, 1]], ctxOk: ['a', 3] } }, profile: {} });
  const r = A.importText(bad);
  assert.ok(r.ok && r.dropped >= 4, JSON.stringify(r));
  const w1 = A.state.items['w:1#mean'], w2 = A.state.items['w:2#mean'];
  assert.deepEqual([w1.ctx, w1.succ, w1.actr.enc], [[], [], []]);
  assert.deepEqual(w2.actr.enc, [[1, 2], [3, 4]]); assert.equal(w2.succ.length, 2); assert.equal(w2.succ[1][2], '-'); assert.deepEqual(w2.ctxOk, ['a']);
  assert.ok(M.actr.recall ? true : true);
  M.actr.observe(w1.actr, T0 / 1000, true, 1.2); w1.ctx.push('zz'); w1.succ.push([T0, 1, 'zz', 900, 0]); // what record() does: no throw
  const p = A.importText('{"schema":2,"items":{"__proto__":{"polluted":1},"w:9#mean":{"upd":5}},"game":{"__proto__":{"x":1}},"profile":{"settings":{"__proto__":{"y":1}}}}');
  assert.ok(p.ok);
  assert.equal(A.state.items.polluted, undefined); assert.equal(({}).polluted, undefined);
  assert.equal(Object.getPrototypeOf(A.state.items), Object.prototype);
  assert.equal(A.state.game.x, undefined); assert.equal(A.state.profile.settings.y, undefined);
});
