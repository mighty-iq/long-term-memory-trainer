// Save state: merge rules per field, derived totals rebuilt after a merge, canonical key order.
load('src/core/util.js');
load('src/core/store-codec.js');
load('src/core/store-schema.js');
load('src/core/store.js');
const S = M.store;
const DAY = 86400000;
const T0 = Date.UTC(2026, 11, 1, 9, 0, 0);

function rec(upd, extra) { return Object.assign({ fsrs: { S: 2, D: 5, last: upd, reps: 1, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], succ: [], first: T0, seen: upd, upd: upd }, extra || {}); }
function state(id, created) { const s = S.blank(created || T0, id, '0.1.0'); return s; }

test('blank state has every contract field in canonical order', () => {
  const s = state('p1');
  assert.deepEqual(Object.keys(s), ['schema', 'writer', 'rev', 'created', 'updated', 'profile', 'items', 'sessions', 'log', 'game', 'probes', 'flags', 'runs']);
  assert.deepEqual(Object.keys(s.profile.settings), ['minutes', 'retention', 'split', 'mode', 'theme', 'romaji', 'playtest', 'captions', 'momentsInBackup', 'experiments', 'sfx', 'melody', 'haptics']);
  assert.equal(s.profile.settings.retention, 0.85);
  assert.equal(s.profile.settings.playtest, false);
});

test('every top-level field has a merge rule', () => {
  const s = state('p1');
  for (const k of Object.keys(s)) assert.ok(S.RULES[k], 'no merge rule for ' + k);
  for (const k of Object.keys(s.profile)) assert.ok(S.RULES.profile.indexOf(k === 'settingsUpd' ? 'settings' : k === 'upd' ? 'profile.upd' : k) >= 0 || k === 'nickname' || k === 'stage' || k === 'placement', 'profile.' + k);
  assert.ok(S.RULES['profile.*'] && S.RULES['profile.elo']);
  assert.ok(S.RULES['*'], 'fallback rule for fields added later');
});

test('items: newest upd wins per key; tie goes to more reps; union of keys', () => {
  const a = state('p1'), b = state('p1');
  a.items['w:1#mean'] = rec(T0 + 10); b.items['w:1#mean'] = rec(T0 + 20, { tag: 'b' });
  a.items['w:2#mean'] = rec(T0 + 30, { tag: 'a' }); b.items['w:2#mean'] = rec(T0 + 5);
  a.items['w:3#mean'] = rec(T0 + 7); b.items['w:3#mean'] = rec(T0 + 7, { tag: 'more' }); b.items['w:3#mean'].fsrs.reps = 4;
  b.items['w:4#form'] = rec(T0);
  const m = S.merge(a, b);
  assert.equal(m.items['w:1#mean'].tag, 'b');
  assert.equal(m.items['w:2#mean'].tag, 'a');
  assert.equal(m.items['w:3#mean'].tag, 'more');
  assert.deepEqual(Object.keys(m.items).sort(), ['w:1#mean', 'w:2#mean', 'w:3#mean', 'w:4#form']);
});

test('sessions: union by id; the copy with more answers wins; sorted by start', () => {
  const a = state('p1'), b = state('p1');
  a.sessions = [{ id: 's1', start: 1, end: 5, n: 3 }, { id: 's3', start: 30, end: 40, n: 2 }];
  b.sessions = [{ id: 's1', start: 1, end: 9, n: 8 }, { id: 's2', start: 10, end: 20, n: 4 }];
  const m = S.merge(a, b);
  assert.deepEqual(m.sessions.map((x) => x.id), ['s1', 's2', 's3']);
  assert.equal(m.sessions[0].n, 8);
});

test('log: engine trial ids (<session>-<n>) are unique across sessions', () => {
  const a = state('p1'), b = state('p1');
  a.log = [{ id: 'abc-1', at: 1, key: 'k' }, { id: 'abc-2', at: 2, key: 'k' }];
  b.log = [{ id: 'abc-2', at: 2, key: 'k' }, { id: 'xyz-1', at: 3, key: 'k' }];
  assert.deepEqual(S.merge(a, b).log.map((e) => e.id), ['abc-1', 'abc-2', 'xyz-1']);
});

test('item ids come from the engine key format <itemId>#<facet>', () => {
  assert.equal(S.itemOf('w:0001#mean'), 'w:0001');
  assert.equal(S.itemOf('k:h:あ#kana'), 'k:h:あ');
});

test('log: union by session id + trial id, sorted by time, capped at 2,000', () => {
  const a = state('p1'), b = state('p1');
  a.log = [{ sid: 'x', id: 't1', at: 1, key: 'k' }, { sid: 'x', id: 't2', at: 3, key: 'k' }];
  b.log = [{ sid: 'x', id: 't2', at: 3, key: 'k' }, { sid: 'y', id: 't1', at: 2, key: 'k' }];
  let m = S.merge(a, b);
  assert.deepEqual(m.log.map((e) => e.sid + e.id), ['xt1', 'yt1', 'xt2']);
  a.log = []; b.log = [];
  for (let i = 0; i < 1500; i++) a.log.push({ sid: 'a', id: 't' + i, at: i * 2, key: 'k' });
  for (let i = 0; i < 1500; i++) b.log.push({ sid: 'b', id: 't' + i, at: i * 2 + 1, key: 'k' });
  m = S.merge(a, b);
  assert.equal(m.log.length, 2000);
  assert.equal(m.log[m.log.length - 1].at, 2999);
  for (let i = 1; i < m.log.length; i++) assert.ok(m.log[i].at >= m.log[i - 1].at);
});

test('profile and settings merge separately; install id from the older record; flags max; runs latest', () => {
  const a = state('old', T0), b = state('new', T0 + 1000);
  a.profile.nickname = 'A'; a.profile.upd = 50; a.profile.settings.minutes = 10; a.profile.settingsUpd = 90;
  b.profile.nickname = 'B'; b.profile.upd = 60; b.profile.settings.minutes = 20; b.profile.settingsUpd = 80;
  a.flags.welcome = 5; b.flags.welcome = 9; b.flags.inapp = 3;
  a.runs.r1 = { id: 'r1', last: 10, n: 1 }; b.runs.r1 = { id: 'r1', last: 20, n: 2 };
  const m = S.merge(a, b);
  assert.equal(m.profile.id, 'old');
  assert.equal(m.profile.nickname, 'B');
  assert.equal(m.profile.settings.minutes, 10);
  assert.deepEqual(m.flags, { welcome: 9, inapp: 3 });
  assert.equal(m.runs.r1.n, 2);
  assert.equal(m.rev, Math.max(a.rev, b.rev) + 1);
});

test('engine fields inside the profile survive normalise and merge (Elo per skill by n; ladder from the newer state)', () => {
  const a = state('p1'), b = state('p1');
  a.updated = T0 + 9; b.updated = T0 + 5;
  a.profile.elo = { 'mean:word': { theta: 0.5, n: 40 }, 'kana:h': { theta: 0.1, n: 3 } };
  b.profile.elo = { 'mean:word': { theta: 0.2, n: 41 }, 'form:word': { theta: -0.3, n: 7 } };
  a.profile.ladder = { 'mean:word': { fmt: 2, ctx: 1 } }; b.profile.ladder = { 'mean:word': { fmt: 0, ctx: 0 } };
  const m = S.merge(a, b);
  assert.equal(m.profile.elo['mean:word'].n, 41);
  assert.equal(m.profile.elo['kana:h'].n, 3);
  assert.equal(m.profile.elo['form:word'].n, 7);
  assert.equal(m.profile.ladder['mean:word'].fmt, 2, 'a is the newer state');
  const back = S.migrate(JSON.parse(JSON.stringify(m)), T0).state;
  assert.equal(back.profile.ladder['mean:word'].fmt, 2);
  assert.equal(back.profile.elo['form:word'].theta, -0.3);
});

test('fields added later by other owners survive a merge (newer state wins the whole field)', () => {
  const a = state('p1'), b = state('p1');
  a.ladder = { recall: { fmt: 1 } }; a.updated = T0 + 5;
  b.ladder = { recall: { fmt: 3 } }; b.updated = T0 + 9;
  b.elo = { theta: 0.2 };
  const m = S.merge(a, b);
  assert.equal(m.ladder.recall.fmt, 3);
  assert.equal(m.elo.theta, 0.2);
});

test('derived totals are rebuilt from merged rows, never added', () => {
  const a = state('p1'), b = state('p1');
  a.items['w:1#mean'] = rec(T0); a.items['w:1#form'] = rec(T0); a.items['w:2#mean'] = rec(T0);
  b.items['w:1#mean'] = rec(T0 + 1); b.items['w:3#mean'] = rec(T0);
  a.sessions = [{ id: 's1', n: 10 }]; b.sessions = [{ id: 's1', n: 10 }, { id: 's2', n: 5 }];
  const ta = S.derive(a, T0), tb = S.derive(b, T0), m = S.derive(S.merge(a, b), T0);
  assert.equal(ta.met + tb.met, 4);
  assert.equal(m.met, 3, 'w:1 counted once');
  assert.equal(m.facets, 4);
  assert.equal(m.sessions, 2);
  assert.equal(m.answers, 15);
});

test('due now counts facets whose predicted recall fell below the retention target', () => {
  const s = state('p1');
  s.items['w:1#mean'] = rec(T0); s.items['w:1#mean'].fsrs = { S: 1, D: 5, last: T0, reps: 1, lapses: 0 };
  s.items['w:2#mean'] = rec(T0); s.items['w:2#mean'].fsrs = { S: 100, D: 5, last: T0, reps: 3, lapses: 0 };
  s.items['w:3#mean'] = { upd: T0, first: T0 }; // met, never scheduled
  assert.equal(S.derive(s, T0 + 2 * DAY).due, 1);
  assert.equal(S.derive(s, T0 + 60).due, 0);
  s.items['w:4#mean'] = rec(T0); s.items['w:4#mean'].fsrs = { S: 30, D: 5, last: T0, reps: 1, lapses: 0 };
  assert.equal(S.derive(s, T0 + 60, { tz: 0 }).due, 0, 'learned today: not due yet');
  assert.equal(S.derive(s, T0 + DAY, { tz: 0 }).due, 2, 'learned once on an earlier day (w:1, w:4): due, as the session reviews them');
  assert.equal(S.derive(s, T0).met, 4);
});

test('secured needs successes on three later days', () => {
  const r = rec(T0); r.first = T0;
  r.succ = [[T0 + 3600e3, 0, 'c', 2000, false], [T0 + DAY, 1, 'c', 2000, false], [T0 + 2 * DAY, 1, 'c', 2000, false]];
  assert.equal(S.isSecured(r, 0), false);
  r.succ.push([T0 + 5 * DAY, 3, 'c', 2000, false]);
  assert.equal(S.isSecured(r, 0), true);
});

test('peek reads rev and writer tab from the head of a stored text', () => {
  const fs = fakeStorage();
  const A = S.create({ storage: fs, session: null, version: '0.1.0', now: () => T0, listen: false, tab: 'aaa' });
  A.save('t');
  assert.deepEqual(S.peek(fs.getItem(S.KEY)), { rev: 1, by: 'aaa' });
});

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
globalThis.fakeStorage = fakeStorage;
test('profile blocks with their own upd merge by that upd, whichever state is newer (V1: twins, stakes, flow, ear)', () => {
  const a = state('aaa', T0), b = state('bbb', T0 + 1);
  a.updated = T0 + 50; b.updated = T0 + 10;
  a.profile.ear = { level: 1, upd: T0 + 5 }; b.profile.ear = { level: 3, upd: T0 + 9 };
  a.profile.flow = { mult: 1.2, upd: T0 + 8 }; b.profile.flow = { mult: 0.9, upd: T0 + 2 };
  a.profile.ladder = { x: 1 }; b.profile.ladder = { x: 2 };
  const m = S.merge(a, b);
  assert.equal(m.profile.ear.level, 3); assert.equal(m.profile.flow.mult, 1.2); assert.deepEqual(m.profile.ladder, { x: 1 });
});
