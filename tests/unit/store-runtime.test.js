// Save state runtime: migration, damaged data and imports, newer-writer guard, two tabs, quota, blocked storage,
// the sessionStorage mirror and interrupted-run recovery.
load('src/core/util.js');
load('src/core/store-codec.js');
load('src/core/store-schema.js');
load('src/core/store-join.js');
load('src/core/store.js');
const S = M.store;
const T0 = Date.UTC(2026, 11, 1, 9, 0, 0);
let clock = T0;
const now = () => clock;

function fakeStorage(limit) {
  const d = {};
  const size = () => Object.keys(d).reduce((n, k) => n + k.length + d[k].length, 0);
  return {
    getItem: (k) => (k in d ? d[k] : null),
    setItem: (k, v) => { v = String(v); const old = d[k] || ''; if (limit && size() - old.length + v.length > limit) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } d[k] = v; },
    removeItem: (k) => { delete d[k]; },
    _d: d
  };
}
function inst(fs, tab, version, ss) { return S.create({ storage: fs, session: ss || null, version: version || '0.1.0', now, listen: false, tab }); }
function rec(upd) { return { fsrs: { S: 3, D: 5, last: upd, reps: 1, lapses: 0 }, actr: { alpha: 0.3, enc: [[0, 0.5]] }, ctx: ['c1'], succ: [], first: upd, seen: upd, upd }; }
function event(fs) { return { key: S.KEY, newValue: fs.getItem(S.KEY) }; }

test('migration: an unversioned early save moves forward to the current schema', () => {
  const old = { items: [{ key: 'w:1#mean', upd: 5, fsrs: { S: 2, D: 5, last: 5, reps: 1, lapses: 0 } }], settings: { minutes: 10, theme: 'dark' } };
  const m = S.migrate(old, T0);
  assert.equal(m.from, 0);
  assert.equal(m.state.schema, S.SCHEMA);
  assert.ok(m.state.items['w:1#mean']);
  assert.equal(m.state.profile.settings.minutes, 10);
  assert.equal(m.state.profile.settings.theme, 'night', 'v1.1: a stored legacy dark theme is the night theme');
  assert.equal(m.state.profile.settings.retention, 0.85, 'missing settings get defaults');
  assert.deepEqual(m.state.log, []);
});

test('migration: bad setting values fall back to defaults; broken records are dropped and counted', () => {
  const s = S.blank(T0, 'p', '0.1.0');
  s.profile.settings = { minutes: 7, retention: 2, theme: 'neon', romaji: 'off', playtest: 'yes' };
  s.items = { ok: rec(T0), bad: 5, broken: { upd: 1, fsrs: { S: -1 } } };
  s.sessions = [{ id: 'a' }, null, 7]; s.log = [{ at: 1 }, { nope: 1 }];
  const m = S.migrate(JSON.parse(JSON.stringify(s)), T0);
  assert.equal(m.state.profile.settings.minutes, 15);
  assert.equal(m.state.profile.settings.retention, 0.85);
  assert.equal(m.state.profile.settings.theme, 'night');
  assert.equal(m.state.profile.settings.romaji, 'off');
  assert.equal(m.state.profile.settings.playtest, false);
  assert.deepEqual(Object.keys(m.state.items).sort(), ['broken', 'ok']);
  assert.equal(m.state.items.broken.fsrs, undefined);
  assert.equal(m.state.sessions.length, 1);
  assert.equal(m.state.log.length, 1);
  assert.equal(m.dropped, 5);
});

test('damaged import is refused with a reason and changes nothing', () => {
  const fs = fakeStorage(); const A = inst(fs, 'aaa');
  A.state.items.k1 = rec(T0); A.save('x');
  const before = fs.getItem(S.KEY);
  for (const [text, why] of [['{not json', 'not-json'], ['[1,2]', 'not-machi'], ['{"hello":1}', 'not-machi'], ['{"schema":"x","items":{}}', 'damaged'], ['{"schema":99,"items":{}}', 'newer']]) {
    const r = A.importText(text);
    assert.equal(r.ok, false); assert.equal(r.why, why, text);
  }
  assert.equal(fs.getItem(S.KEY), before);
  assert.deepEqual(Object.keys(A.state.items), ['k1']);
});

test('import merges a backup (records newer by upd win) and saves; export round-trips without runs', () => {
  const fs1 = fakeStorage(), fs2 = fakeStorage();
  const A = inst(fs1, 'aaa'), B = inst(fs2, 'bbb');
  A.state.items.k1 = rec(T0); A.state.items.k2 = rec(T0); A.state.runs.r = { id: 'r', last: T0, n: 2 }; A.save('x');
  B.state.items.k2 = rec(T0 + 50); B.state.items.k2.tag = 'b'; B.state.items.k3 = rec(T0);
  const text = A.exportText();
  assert.equal(JSON.parse(text).runs, undefined);
  const r = B.importText(text);
  assert.equal(r.ok, true); assert.equal(r.added, 1); assert.equal(r.saved, true);
  assert.deepEqual(Object.keys(B.state.items).sort(), ['k1', 'k2', 'k3']);
  assert.equal(B.state.items.k2.tag, 'b');
  assert.ok(S.readFrom(fs2).items.k1);
});

test('damaged stored data: a copy is kept, the app starts fresh and says so', () => {
  const fs = fakeStorage(); fs.setItem(S.KEY, '{"schema":1,"items":{trunc');
  const A = inst(fs, 'aaa');
  assert.equal(A.mode, 'local'); assert.equal(A.reason, 'damaged'); assert.equal(A.damaged, true);
  assert.equal(fs.getItem(S.KEY + ':damaged'), '{"schema":1,"items":{trunc');
  assert.equal(A.save('x'), true);
});

test('newer writer: an old version runs from memory and never overwrites newer data', () => {
  const fs = fakeStorage();
  const N = inst(fs, 'new', '0.2.0'); N.state.items.k1 = rec(T0); N.save('x');
  const stored = fs.getItem(S.KEY);
  const O = inst(fs, 'old', '0.1.0');
  assert.equal(O.mode, 'memory'); assert.equal(O.reason, 'newer');
  O.state.items.k2 = rec(T0);
  assert.equal(O.save('x'), false);
  assert.equal(fs.getItem(S.KEY), stored);
  fs.setItem(S.KEY, JSON.stringify(Object.assign(JSON.parse(stored), { schema: 7 })));
  const O2 = inst(fs, 'old2', '0.1.0');
  assert.equal(O2.mode, 'memory'); assert.equal(O2.reason, 'newer');
});

test('newer writer appearing in another tab mid-run stops this tab from writing', () => {
  const fs = fakeStorage();
  const O = inst(fs, 'old', '0.1.0'); O.state.items.k1 = rec(T0); assert.equal(O.save('x'), true);
  const N = inst(fs, 'new', '0.2.0'); N.state.items.k2 = rec(T0 + 1); N.save('x');
  const stored = fs.getItem(S.KEY);
  O.onStorage(event(fs));
  assert.equal(O.mode, 'memory');
  O.state.items.k3 = rec(T0 + 2);
  assert.equal(O.save('x'), false);
  assert.equal(fs.getItem(S.KEY), stored);
  const O3 = inst(fs, 'old3', '0.1.0'); // even a fresh old tab that missed the event refuses to write
  assert.equal(O3.save('x'), false);
});

test('two tabs: writes merge by key and rev rises; no update is lost even when an event is missed', () => {
  const fs = fakeStorage();
  const A = inst(fs, 'aaa'), B = inst(fs, 'bbb');
  clock = T0 + 1; A.state.items.a1 = rec(clock); A.save('x');
  B.onStorage(event(fs));
  assert.ok(B.state.items.a1, 'B merged A via the storage event');
  clock = T0 + 2; B.state.items.b1 = rec(clock); B.save('x');
  // A misses B's event and writes again: the read-merge-write in save() must keep B's record.
  clock = T0 + 3; A.state.items.a2 = rec(clock); A.save('x');
  const final = S.readFrom(fs);
  assert.deepEqual(Object.keys(final.items).sort(), ['a1', 'a2', 'b1']);
  assert.equal(final.rev, 3);
  // Same rev written by two tabs (simultaneous writes): the writer-tab stamp still tells them apart.
  const C = inst(fs, 'ccc'), D = inst(fs, 'ddd');
  clock = T0 + 4; C.state.items.c1 = rec(clock); D.state.items.d1 = rec(clock);
  C._rt.seen = D._rt.seen = S.peek(fs.getItem(S.KEY));
  C.save('x');
  D.save('x'); // D saw a different (rev, by) than its last read → merges C first
  const fin = S.readFrom(fs);
  assert.ok(fin.items.c1 && fin.items.d1);
});

test('merge into a live state keeps record identity (a running session keeps its references)', () => {
  const fs = fakeStorage();
  const A = inst(fs, 'aaa'), B = inst(fs, 'bbb');
  A.state.items.k = rec(T0); A.save('x');
  B.onStorage(event(fs));
  const held = B.state.items.k, heldLog = B.state.log;
  A.state.items.k = rec(T0 + 100); A.state.items.k.tag = 'new'; A.state.log.push({ sid: 's', id: 't', at: T0 + 100, key: 'k' }); A.save('x');
  B.onStorage(event(fs));
  assert.equal(B.state.items.k, held); assert.equal(held.tag, 'new');
  assert.equal(B.state.log, heldLog); assert.equal(heldLog.length, 1);
});

test('reset in another tab: this tab stops writing until reloaded', () => {
  const fs = fakeStorage();
  const A = inst(fs, 'aaa'), B = inst(fs, 'bbb');
  A.save('x'); B.onStorage(event(fs));
  A.reset();
  B.onStorage({ key: S.KEY, newValue: null });
  assert.equal(B.mode, 'memory'); assert.equal(B.reason, 'reset-elsewhere');
});

test('quota: early compaction, then a lasting not-saved state when a write still fails', () => {
  // varied entries (stored parts are packed, so repetitive data would hardly use any room)
  let x = 7; const r = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648;
  const entry = (i) => ({ id: 's' + Math.floor(i / 97) + '-' + i, at: T0 + i * 3000 + Math.floor(r() * 2000), key: 'w:' + Math.floor(r() * 9999) + '#mean', fac: 'mean', ex: 'recall', phase: 'review', fmt: ['choice4', 'tiles', 'type'][Math.floor(r() * 3)], correct: r() < 0.8, near: false, hint: false, rtMs: 800 + Math.floor(r() * 6000), ctxId: Math.floor(r() * 1679616).toString(36) });
  const probe = []; for (let i = 0; i < 1500; i++) probe.push(entry(i));
  const packed = M.storeCodec.groupLog(probe).order.reduce((n, p) => n + M.storeCodec.wrap(JSON.stringify(M.storeCodec.encLog(M.storeCodec.groupLog(probe).by[p], p))).length, 0);
  const fs = fakeStorage(Math.round(packed * 0.6));
  const A = inst(fs, 'aaa');
  probe.forEach((e) => A.logAnswer(e));
  assert.equal(A.save('x'), true, 'compaction made room');
  assert.ok(A.state.log.length <= 300);
  for (let i = 0; i < 1500; i++) { const q = rec(T0 + i); q.ctx = [String(r())]; A.state.items['w:' + i + '#mean'] = q; }
  assert.equal(A.save('x'), false);
  assert.equal(A.mode, 'memory'); assert.equal(A.reason, 'quota');
  assert.equal(A.save('x'), false, 'stays not-saved');
});

test('blocked storage: runs from memory and says why', () => {
  const blocked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() {} };
  const A = inst(blocked, 'aaa');
  assert.equal(A.mode, 'memory'); assert.equal(A.reason, 'blocked');
  const B = S.create({ storage: null, session: null, version: '0.1.0', now, listen: false });
  assert.equal(B.mode, 'memory'); assert.equal(B.reason, 'blocked');
  B.state.items.k = rec(T0);
  assert.equal(B.save('x'), false);
  assert.equal(B.totals(T0).met, 1);
  assert.equal(B.side.set('pt', { a: 1 }), false); assert.deepEqual(B.side.get('pt'), { a: 1 });
});

test('running session: mirror in sessionStorage, recovery folds newer records back, finalize counts once', () => {
  const fs = fakeStorage(), ss = fakeStorage();
  const A = inst(fs, 'aaa', '0.1.0', ss);
  const run = { id: 'run1', start: T0, last: T0 + 60000, activeMs: 50000, n: 3, correct: 2, newN: 1 };
  A.runPut(run); A.state.items.k = rec(T0); A.save('x');
  A.state.items.k = rec(T0 + 60000); A.state.items.k.tag = 'mirrored';
  run.n = 4; A.mirror(run, ['k']); // the last localStorage write was lost; the mirror has it
  const B = inst(fs, 'bbb', '0.1.0', ss); // reload of the same tab
  const mir = B.mirrorGet();
  assert.equal(mir.run.id, 'run1');
  B.absorb(mir);
  assert.equal(B.state.items.k.tag, 'mirrored');
  assert.equal(B.state.runs.run1.n, 4);
  const row = B.finalizeRun('run1');
  assert.equal(row.n, 4); assert.equal(B.state.sessions.length, 1);
  assert.equal(B.finalizeRun('run1'), null);
  B.runPut({ id: 'run2', start: T0, last: T0, n: 0 });
  assert.equal(B.finalizeRun('run2'), null, 'a run with no answer is not a session');
  assert.equal(B.state.sessions.length, 1);
  B.runPut({ id: 'old', start: T0, last: T0, n: 2 }); B.runPut({ id: 'fresh', start: T0, last: T0 + 29 * 60000, n: 2 });
  assert.deepEqual(B.staleRuns(T0 + 31 * 60000, 'fresh'), ['old']);
});

test('a finished session never comes back from a stale copy of its run in another tab', () => {
  const fs = fakeStorage();
  const A = inst(fs, 'aaa'), B = inst(fs, 'bbb');
  A.runPut({ id: 'ra', start: T0, last: T0 + 10, n: 3, activeMs: 1 }); A.save('x');
  B.onStorage(event(fs)); // B now holds a copy of A's running session
  assert.ok(B.state.runs.ra);
  A.finalizeRun('ra'); A.save('x');
  B.runPut({ id: 'rb', start: T0, last: T0 + 20, n: 0 }); B.save('x'); // B writes with its stale copy in memory
  A.runPut({ id: 'rz', start: T0, last: T0, n: 0 }); A.finalizeRun('rz'); A.save('x');
  B.state.runs.rz = { id: 'rz', start: T0, last: T0 + 99, n: 0 }; B.save('x'); // a stale live copy of a run that ended with no answer
  const fin = S.readFrom(fs);
  assert.equal(fin.runs.ra, undefined, 'finished run stays finished');
  assert.equal(fin.sessions.length, 1);
  assert.ok(fin.runs.rz.ended, 'the tombstone wins over a later live copy');
  assert.deepEqual(B.staleRuns(T0 + 3600e3, null), ['rb']);
});

test('settings: only valid values are stored, with their own timestamp', () => {
  const fs = fakeStorage(); const A = inst(fs, 'aaa');
  clock = T0 + 500;
  assert.equal(A.setSettings({ minutes: 20, theme: 'nope', retention: 0.9 }), true);
  assert.equal(A.settings().minutes, 20); assert.equal(A.settings().theme, 'night'); assert.equal(A.settings().retention, 0.9);
  assert.equal(A.state.profile.settingsUpd, T0 + 500);
  assert.equal(S.readFrom(fs).profile.settings.minutes, 20);
});
