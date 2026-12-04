// Stored format 2: compact records and log entries round-trip, parts join back into the state, saves write only the
// parts that changed, old saves convert, and 1,500 words × facets with a full log stay well under the storage quota.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js', 'src/engine/session.js', 'tests/sim/fixture.js', 'src/core/store-codec.js', 'src/core/store-schema.js', 'src/core/store.js']) load(f);
const C = M.storeCodec, S = M.store, DAY = 86400000, T0 = Date.UTC(2026, 2, 2, 18, 0, 0);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, what + ': ' + a + ' vs ' + b);
function fakeStorage(limit) {
  const d = {}; let writes = [];
  const size = () => Object.keys(d).reduce((n, k) => n + k.length + d[k].length, 0);
  return { getItem: (k) => (k in d ? d[k] : null), removeItem: (k) => { delete d[k]; },
    setItem: (k, v) => { v = String(v); if (limit && size() - (d[k] || '').length + v.length > limit) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } d[k] = v; writes.push(k); },
    _d: d, writes: () => writes, clear: () => { writes = []; }, size };
}
// Real records from the engine: a learner plays 14 days.
function played(days) {
  const content = M.fixture.content({ words: 150, seed: 9 });
  const st = { items: {}, profile: { stage: 1, placement: { kana: true }, settings: { retention: 0.85, minutes: 10 } }, log: [] };
  for (let d = 0; d < days; d++) {
    let now = T0 + d * DAY; const rr = M.rng.make('r' + d);
    const s = M.session.create(st, content, now, M.rng.make('s' + d), { minutes: 10 });
    for (let tr; (tr = s.next(now)); ) { const rt = 1500 + rr.int(2000); now += rt + 1000; s.record({ id: tr.id, key: tr.key, correct: rr.next() < 0.85, near: false, diag: null, rtMs: rt, hint: rr.next() < 0.05, ctxId: tr.ctx.id, at: now }); }
  }
  return st;
}
const P = played(14);

test('item records round-trip within the stated rounding; unknown fields travel unchanged', () => {
  let n = 0;
  for (const k in P.items) {
    const r = P.items[k]; r.extra = { tag: k.length }; const back = C.decRec(JSON.parse(JSON.stringify(C.encRec(r)))); delete r.extra;
    assert.deepEqual(back.extra, { tag: k.length });
    if (r.fsrs) { near(back.fsrs.S, r.fsrs.S, 5e-4, 'S'); near(back.fsrs.D, r.fsrs.D, 5e-4, 'D'); near(back.fsrs.last, r.fsrs.last, 500, 'last'); assert.equal(back.fsrs.reps, r.fsrs.reps); assert.equal(back.fsrs.lapses, r.fsrs.lapses); }
    const enc = r.actr.enc.slice(-C.ENC_KEEP);
    assert.equal(back.actr.enc.length, enc.length); near(back.actr.alpha, r.actr.alpha, 5e-4, 'alpha');
    enc.forEach((e, i) => { near(back.actr.enc[i][0], e[0], 0.5, 'enc t'); near(back.actr.enc[i][1], e[1], 5e-4, 'enc d'); });
    assert.deepEqual(back.ctx, r.ctx); assert.deepEqual(back.ctxOk, r.ctxOk);
    const su = r.succ.slice(-C.SUCC_KEEP);
    assert.equal(back.succ.length, su.length);
    su.forEach((x, i) => { near(back.succ[i][0], x[0], 500, 'succ at'); near(back.succ[i][1], x[1], 0.05, 'gap'); assert.equal(back.succ[i][2], x[2]); assert.equal(back.succ[i][3], x[3] == null ? null : Math.round(x[3])); assert.equal(!!back.succ[i][4], !!x[4]); });
    near(back.first, r.first, 500, 'first'); near(back.seen, r.seen, 500, 'seen'); assert.equal(back.upd, Math.round(r.upd));
    n++;
  }
  assert.ok(n > 50, 'records ' + n);
});
test('the organic check and the due list read the same after a round trip', () => {
  const back = {}; for (const k in P.items) back[k] = C.decRec(JSON.parse(JSON.stringify(C.encRec(P.items[k]))));
  for (const k in P.items) {
    const a = M.organic.check(P.items[k], { type: 'tap' }), b = M.organic.check(back[k], { type: 'tap' });
    assert.equal(a.organic, b.organic, k);
    if (P.items[k].fsrs) near(M.fsrs.R(3, back[k].fsrs.S), M.fsrs.R(3, P.items[k].fsrs.S), 1e-3, 'R ' + k);
  }
});
test('odd shapes survive whole: object encounters, short success rows, extra FSRS fields, ids with spaces', () => {
  const r = { fsrs: { S: 2, D: 5, last: T0, reps: 1, lapses: 0, w: [1] }, actr: { alpha: 0.3, enc: [{ t: 5, d: 0.4 }] }, ctx: ['a b'], ctxOk: ['x'], succ: [[T0, 1, 'c']], first: T0, seen: T0, upd: T0, park: true };
  assert.deepEqual(C.decRec(JSON.parse(JSON.stringify(C.encRec(r)))), r);
});
test('log entries round-trip exactly (core, segment, foreign ids); defaults come back on core entries', () => {
  const log = P.log.slice(-60).concat([
    { id: 'abc123-7', ex: 'twins', seg: 'twins', phase: 'module', key: null, fac: null, fmt: 'choice2', correct: false, near: true, rtMs: null, hint: false, at: T0 + 5, conf: 0.9, ns: 1 },
    { id: 'old-1', at: T0 + 6, key: 'k', correct: true, near: false, hint: false, rtMs: 1200, sid: 's' }]);
  const out = [];
  for (const p of C.groupLog(log).order) {
    const list = C.groupLog(log).by[p];
    out.push(...C.decLog(JSON.parse(JSON.stringify(C.encLog(list, p))), p));
  }
  out.sort((a, b) => a.at - b.at);
  const want = log.slice().sort((a, b) => a.at - b.at);
  assert.deepEqual(out, want);
});
test('split and join give the state back (items within rounding, everything else exact)', () => {
  const st = M.storeSchema.blank(T0, 'id9', '0.1.0');
  st.items = P.items; st.log = P.log.slice(); st.sessions = [{ id: 'a', start: T0, end: T0 + 9, activeMs: 9, n: 3, correct: 2, newN: 1 }];
  st.game = { 'meet:w:0001': { g: 1, upd: 3 }, 'cup:2026-W10': { s: [1, 2], upd: 4 } }; st.probes = { 'n2:1': { ok: 3, upd: 1 } }; st.moments = [{ id: 'm', text: 'x' }];
  const sp = C.split(st), parts = JSON.parse(JSON.stringify(sp.parts));
  const back = C.join(JSON.parse(JSON.stringify(sp.head)), (name) => parts[name] || null);
  assert.deepEqual(Object.keys(back.items).sort(), Object.keys(st.items).sort());
  assert.deepEqual(back.log, st.log.slice().sort((a, b) => a.at - b.at));
  for (const k of ['sessions', 'game', 'probes', 'moments', 'profile', 'flags', 'created']) assert.deepEqual(back[k], st[k], k);
  assert.ok(!('fmt' in back) && !('logParts' in back));
});
test('a save writes only what changed: one answer = its item bucket, its log part and the head', () => {
  const fs = fakeStorage(), A = S.create({ storage: fs, session: null, version: '0.2.0', now: () => T0, listen: false, tab: 'aaa' });
  Object.assign(A.state.items, JSON.parse(JSON.stringify(P.items))); A.state.log.push(...P.log.slice(-200)); A.state.game['meet:w:0001'] = { g: 1, upd: 1 };
  assert.ok(A.save('full'));
  const full = fs.writes().length; fs.clear();
  const k = Object.keys(A.state.items)[7]; A.state.items[k].upd = T0 + 1000; A.state.items[k].fsrs.reps++;
  const lastAt = A.state.log[A.state.log.length - 1].at;
  A.state.log.push({ id: P.log[P.log.length - 1].id.replace(/-\d+$/, '-999'), key: k, fac: k.split('#')[1], at: lastAt + 1000, correct: true, near: false, hint: false, rtMs: 900 });
  assert.ok(A.save('answer'));
  const w = fs.writes();
  assert.ok(full > 10, 'first save wrote ' + full);
  assert.deepEqual(w.slice().sort(), [C.partKey('i:' + C.bucket('i', k)), C.partKey('l:' + C.logPart(A.state.log[A.state.log.length - 1])), S.KEY].sort());
  assert.equal(w[w.length - 1], S.KEY, 'the head goes last');
  fs.clear(); A.save('nothing'); assert.deepEqual(fs.writes(), [S.KEY]);
  // a reload primes the cache: nothing but the head is rewritten
  const B = S.create({ storage: fs, session: null, version: '0.2.0', now: () => T0 + 5, listen: false, tab: 'bbb' });
  assert.equal(Object.keys(B.state.items).length, Object.keys(A.state.items).length);
  fs.clear(); B.save('again'); assert.deepEqual(fs.writes(), [S.KEY]);
});
test('a save from format 1 converts: short context ids, parts written, the old whole-state key replaced by a head', () => {
  const fs = fakeStorage();
  const old = M.storeSchema.blank(T0, 'old', '0.1.0'); old.schema = 1;
  old.items['w:0001#mean'] = { fsrs: { S: 3, D: 5, last: T0, reps: 2, lapses: 0 }, actr: { alpha: 0.3, enc: [[T0 / 1000, 0.4]] }, ctx: ['s:00001|g|n|station|yuki', 's:00002|m|s|park|ken'], ctxOk: ['s:00001|g|n|station|yuki'], succ: [[T0, 1, 's:00001|g|n|station|yuki', 1500, 0]], first: T0, seen: T0, upd: T0 };
  old.log.push({ id: 'abcdef-1', key: 'w:0001#mean', at: T0, correct: true });
  fs.setItem(S.KEY, JSON.stringify(old));
  const A = S.create({ storage: fs, session: null, version: '0.2.0', now: () => T0, listen: false, tab: 'aaa' });
  const r = A.state.items['w:0001#mean'];
  assert.deepEqual(r.ctx, ['s:00001|g|n|station|yuki', 's:00002|m|s|park|ken'].map(M.util.shortId));
  assert.equal(r.succ[0][2], M.util.shortId('s:00001|g|n|station|yuki'));
  assert.ok(r.ctx[0].length <= 4);
  A.save('x');
  const head = JSON.parse(fs.getItem(S.KEY));
  assert.equal(head.fmt, 2); assert.equal(head.schema, M.storeSchema.SCHEMA); assert.ok(!('items' in head));
  assert.ok(S.readFrom(fs).items['w:0001#mean'].fsrs.reps === 2);
});
test('reset removes every part; a damaged part loses only its bucket and is reported', () => {
  const fs = fakeStorage(), A = S.create({ storage: fs, session: null, version: '0.2.0', now: () => T0, listen: false, tab: 'aaa' });
  Object.assign(A.state.items, JSON.parse(JSON.stringify(P.items))); A.state.log.push(...P.log.slice(-50)); A.save('x');
  const bad = Object.keys(fs._d).find((k) => k.indexOf(S.KEY + ':i:') === 0);
  fs._d[bad] = '{"w:0001#mean":[tr';
  const B = S.create({ storage: fs, session: null, version: '0.2.0', now: () => T0, listen: false, tab: 'bbb' });
  assert.ok(B.damaged); assert.deepEqual(B._rt.lostParts, [bad.slice(S.KEY.length + 1)]);
  assert.ok(Object.keys(B.state.items).length > 0 && Object.keys(B.state.items).length < Object.keys(A.state.items).length);
  B.reset();
  assert.deepEqual(Object.keys(fs._d).filter((k) => k.indexOf(S.KEY) === 0).filter((k) => k !== S.KEY), []);
});
// A long-time player: 1,500 words with all four facets (meaning, form, listening, reading), kana and grammar, every
// record at the history caps memory keeps, a full log, 1,000 sessions and a game entry per word.
function bigState(facets) {
  const st = M.storeSchema.blank(T0, 'big', '0.2.0'), rr = M.rng.make('big');
  const mk = (age) => {
    const n = Math.min(30, 6 + age), enc = []; let t = T0 / 1000 - age * 86400;
    for (let i = 0; i < n; i++) { t += 30 + rr.int(age > 3 ? 400000 : 600); enc.push([t, 0.2 + rr.next() * 0.3]); }
    const ids = Array.from({ length: 12 }, () => M.util.shortId('s:' + rr.int(99999) + '|g|n|p|w'));
    return { fsrs: { S: 0.5 + rr.next() * 200, D: 1 + rr.next() * 9, last: T0 - rr.int(30) * DAY - rr.int(DAY), reps: 1 + rr.int(25), lapses: rr.int(6) },
      actr: { alpha: 0.1 + rr.next() * 0.4, enc }, ctx: ids, ctxOk: ids.slice(0, 8),
      succ: Array.from({ length: 6 }, (_, i) => [T0 - (6 - i) * 9 * DAY + rr.int(DAY), 1 + rr.next() * 40, ids[i], 900 + rr.int(4000), 0]),
      first: T0 - age * DAY, seen: T0 - rr.int(DAY), upd: T0 - rr.int(DAY), d: rr.next() * 2 - 1 };
  };
  for (let w = 1; w <= 1500; w++) for (const f of facets) st.items['w:' + String(w).padStart(4, '0') + '#' + f] = mk(150 - Math.floor(w / 10));
  for (let k = 0; k < 233; k++) st.items['k:h:' + String.fromCharCode(0x3041 + k) + '#kana'] = mk(160);
  for (let g = 1; g <= 46; g++) for (const f of ['mean', 'form']) st.items['g:' + String(g).padStart(2, '0') + '#' + f] = mk(100);
  for (let i = 0; i < 2000; i++) st.log.push({ id: 'sess' + Math.floor(i / 100) + 'abcdefgh-' + (i % 100 + 1), key: 'w:0' + (100 + (i % 900)) + '#mean', fac: 'mean', ex: 'recall', phase: 'review', fmt: 'choice4', dist: 1 + (i % 3), correct: i % 5 > 0, near: false, diag: null, rtMs: 1500 + i, hint: false, ctxId: M.util.shortId('s:1|g|n|p|' + i), at: T0 + i * 4000, g: 3, nov: i % 9 ? 0 : 1 });
  for (let i = 0; i < 1000; i++) st.sessions.push({ id: 's' + i + 'abcdefghij', start: T0 + i * DAY, end: T0 + i * DAY + 900000, activeMs: 880000, n: 120, correct: 101, newN: 10 });
  for (let w = 1; w <= 1500; w++) st.game['meet:w:' + String(w).padStart(4, '0')] = { g: 1, gi: 2, gn: 4, p: 0, q: 3, a: 1, at: T0, upd: T0 };
  return st;
}
const storedChars = (st) => { const fs = fakeStorage(), A = S.create({ storage: fs, session: null, version: '0.2.0', now: () => T0, listen: false, tab: 'aaa' }); Object.assign(A.state, st); A.save('x'); return { chars: fs.size(), store: A }; };
test('1,500 words × 4 facets with a full log, 1,000 sessions and game entries: < 1.5M characters, no warning; meaning + form: < 0.9M', () => {
  const all = storedChars(bigState(['mean', 'form', 'listen', 'read'])), two = storedChars(bigState(['mean', 'form']));
  assert.ok(all.chars < 1.5e6, 'all facets ' + all.chars);
  assert.ok(two.chars < 0.9e6, 'meaning + form ' + two.chars);
  assert.equal(all.store.warn, null);
  assert.equal(two.store.warn, null);
});
test("other owners' top-level fields get their own parts, empty ones included; the head stays small", () => {
  const fs = fakeStorage(), A = S.create({ storage: fs, session: null, version: '0.2.0', now: () => T0, listen: false, tab: 'aaa' });
  A.state.moments = []; A.state.cues = { week: 3, list: Array.from({ length: 200 }, (_, i) => 'cue ' + i) };
  A.save('x');
  const head = JSON.parse(fs.getItem(S.KEY));
  assert.deepEqual(head.fields.sort(), ['cues', 'moments']); assert.ok(!('cues' in head) && fs.getItem(S.KEY).length < 2000);
  const B = S.create({ storage: fs, session: null, version: '0.2.0', now: () => T0, listen: false, tab: 'bbb' });
  assert.deepEqual(B.state.moments, []); assert.deepEqual(B.state.cues, A.state.cues);
  fs.clear(); A.state.cues.week = 4; A.save('y');
  assert.deepEqual(fs.writes().sort(), [S.KEY + ':f:cues', S.KEY].sort());
  delete A.state.cues; A.save('z');
  assert.equal(fs.getItem(S.KEY + ':f:cues'), null);
});
