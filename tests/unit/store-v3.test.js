// Save schema 3 (CONTRACTS-4 §3, v2.0 districts): the migration of real v1.1 saves (tests/unit/fixtures/v11-save-*.json,
// written by the v1.1 store) keeps every record byte-equal; the v1.1 app (its store frozen in tests/unit/fixtures/v11/,
// byte-identical to the release) refuses a schema-3 save; profile.tracks and state.mat normalise and merge; deleted Shelf
// documents leave tombstones; totals count one district; the log keeps its last 2,000 rows per track.
load('src/core/util.js');
load('src/core/store-codec.js');
load('src/core/store-schema.js');
load('src/core/store-join.js');
load('src/core/store.js');
const NEW = M.store, SC = M.storeSchema, CODEC = M.storeCodec;
const KINDS = ['fresh', 'd10', 'd40'];
const T0 = Date.UTC(2027, 0, 4, 9, 0, 0);
let clock = T0;
function storage(init) {
  const d = Object.assign({}, init || {});
  return { getItem: (k) => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); }, removeItem: (k) => { delete d[k]; },
    key: (i) => Object.keys(d)[i] || null, get length() { return Object.keys(d).length; }, _d: d };
}
const dump = (k) => readJSON('tests/unit/fixtures/v11-save-' + k + '.json');
const inst = (S, fs, tab, version) => S.create({ storage: fs, session: null, version: version || '0.1.0', listen: false, tab: tab || 't', now: () => clock });
// the v1.1 store, frozen: loaded after this build's store, it replaces M.store; NEW keeps this build's (store.js reads
// its schema module once at load; the codec is unchanged since v1.1, tested below)
load('tests/unit/fixtures/v11/store-codec.js');
load('tests/unit/fixtures/v11/store-schema.js');
load('tests/unit/fixtures/v11/store.js');
const OLD = M.store, CODEC11 = M.storeCodec;

test('schema 3: the frozen v1.1 store is the release\'s, and the codec has not changed since', () => {
  assert.equal(OLD.SCHEMA, 2);
  assert.equal(NEW.SCHEMA, 3);
  assert.equal(SC.SCHEMA, NEW.SCHEMA);
  assert.notEqual(CODEC, CODEC11);
  for (const k of Object.keys(CODEC11)) assert.equal(String(CODEC[k]), String(CODEC11[k]), 'store-codec.js ' + k + ' as in v1.1');
});
test('schema 3: v1.1 saves migrate with every record byte-equal (load, export, and the parts a save writes)', () => {
  for (const k of KINDS) {
    const d = dump(k), a = inst(OLD, storage(d)), b = inst(NEW, storage(d));
    assert.equal(a.mode, 'local'); assert.equal(b.mode, 'local');
    assert.equal(b.state.schema, 3);
    assert.deepEqual(b.state.profile.tracks, { ja: { id: 'ja', added: a.state.created, active: true, upd: 0 } }, k + ': Japanese followed from the save\'s creation');
    const ea = JSON.parse(a.exportText()), eb = JSON.parse(b.exportText());
    for (const f of ['items', 'log', 'sessions', 'game', 'probes', 'flags']) assert.equal(JSON.stringify(eb[f]), JSON.stringify(ea[f]), k + ': ' + f + ' byte-equal after migrate and export');
    const pa = Object.assign({}, ea.profile), pb = Object.assign({}, eb.profile);
    delete pb.tracks;
    assert.equal(JSON.stringify(pb), JSON.stringify(pa), k + ': the profile gains tracks and nothing else');
    assert.deepEqual(Object.keys(eb).filter((x) => !(x in ea)), [], k + ': no new top-level field');
    // a save by this build rewrites only the head: every part keeps its bytes
    const fs = storage(d), c = inst(NEW, fs, 'w');
    clock += 1000; assert.equal(c.save('migrated'), true);
    for (const key of Object.keys(d)) if (key !== 'machi:v1') assert.equal(fs._d[key], d[key], k + ': ' + key + ' unchanged');
    assert.deepEqual(Object.keys(fs._d).sort(), Object.keys(d).sort(), k + ': no part added or removed');
    const head = JSON.parse(fs._d['machi:v1']);
    assert.equal(head.schema, 3);
    assert.deepEqual(head.profile.tracks.ja.active, true);
  }
});
test('schema 3: the v1.1 app refuses a schema-3 save: it runs from memory, never writes, refuses the backup', () => {
  const fs = storage(dump('d10')), n = inst(NEW, fs, 'new', '0.2.0');
  n.state.mat = { docs: { d1: { id: 'd1', title: 'Notes', added: clock, upd: clock, sections: 2, held: [], learnAll: false, src: 'paste' } } };
  clock += 1000; assert.equal(n.save('x'), true);
  const before = JSON.stringify(fs._d);
  const o = inst(OLD, fs, 'old', '0.1.0');
  assert.equal(o.mode, 'memory');
  assert.equal(o.reason, 'newer');
  o.state.items['w:0001#mean'] = { upd: clock, fsrs: { S: 1, D: 5, last: clock, reps: 1, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [] };
  assert.equal(o.save('x'), false);
  assert.equal(JSON.stringify(fs._d), before, 'nothing written');
  const r = o.importText(n.exportText());
  assert.equal(r.ok, false); assert.equal(r.why, 'newer');
  // a v1.1 tab that was open when the v3 tab wrote stops writing at the storage event
  const fs2 = storage(dump('d10')), old2 = inst(OLD, fs2, 'old2', '0.1.0');
  assert.equal(old2.mode, 'local');
  const n2 = inst(NEW, fs2, 'new2', '0.2.0'); clock += 1000; n2.save('x');
  old2.onStorage({ key: 'machi:v1', newValue: fs2.getItem('machi:v1') });
  assert.equal(old2.mode, 'memory');
});
test('schema 3: tracks normalise (Japanese always there, broken entries dropped, newer fields kept)', () => {
  const rep = { dropped: 0 };
  const t = SC.normTracks({ ja: { id: 'ja', added: 5, active: true, upd: 0 }, wfw: { added: 9, active: false, upd: 3, x: 1 }, 'Bad!': { added: 1 }, mat: 'no', __proto__x: 1 }, 1, rep);
  assert.deepEqual(Object.keys(t).sort(), ['ja', 'wfw']);
  assert.deepEqual(t.wfw, { id: 'wfw', added: 9, active: false, upd: 3, x: 1 });
  assert.equal(rep.dropped, 3);
  assert.deepEqual(SC.normTracks(undefined, 7), { ja: { id: 'ja', added: 7, active: true, upd: 0 } });
  const m = SC.migrate({ schema: 3, created: 11, profile: { tracks: { mat: { added: 20, active: true, upd: 20 } } } }, T0);
  assert.deepEqual(Object.keys(m.state.profile.tracks).sort(), ['ja', 'mat']);
  assert.equal(SC.blank(T0, 'x', '1').profile.tracks.ja.added, T0, 'a new save follows Japanese');
});
test('schema 3: Shelf metadata normalises; text never enters the save shape', () => {
  const rep = { dropped: 0 };
  const m = SC.normMat({ docs: { d1: { title: 'A', added: 1, upd: 2, sections: 3.7, held: ['i1', 5, 'i2'], learnAll: 'yes', src: 'pdf', extra: 1 }, d2: { title: 'no upd' }, d3: 'x' }, v: 2 }, rep);
  assert.deepEqual(m.docs.d1, { id: 'd1', title: 'A', added: 1, upd: 2, sections: 3, held: ['i1', 'i2'], learnAll: false, src: 'pdf', extra: 1 });
  assert.equal(m.v, 2);
  assert.equal(rep.dropped, 2);
  assert.equal(SC.normMat('x'), null);
  const s = SC.migrate({ schema: 3, created: 1, profile: {}, mat: { docs: { d1: { title: 'A', upd: 2, src: 'weird' } } } }, T0).state;
  assert.equal(s.mat.docs.d1.src, 'paste');
  assert.equal(s.mat.docs.d1.added, 2);
  assert.ok(!('mat' in SC.migrate({ schema: 2, created: 1, profile: {} }, T0).state), 'a save without Shelf documents has no mat field');
});
test('schema 3: merge: tracks by id (newer upd), documents by id (newer upd), deletions stay deleted', () => {
  const a = SC.blank(T0, 'p', '0.2.0'), b = SC.blank(T0 + 5, 'p', '0.2.0');
  a.profile.tracks.wfw = { id: 'wfw', added: T0 + 10, active: true, upd: T0 + 10 };
  b.profile.tracks.wfw = { id: 'wfw', added: T0 + 10, active: false, upd: T0 + 20 };
  b.profile.tracks.mat = { id: 'mat', added: T0 + 15, active: true, upd: T0 + 15 };
  a.mat = { docs: { d1: { id: 'd1', title: 'one', upd: T0 + 1 }, d2: { id: 'd2', title: 'two (old)', upd: T0 + 2 } } };
  b.mat = { docs: { d2: { id: 'd2', title: 'two (new)', upd: T0 + 9 }, d3: { id: 'd3', title: 'three', upd: T0 + 3 } } };
  const m = SC.merge(a, b);
  assert.deepEqual(Object.keys(m.profile.tracks).sort(), ['ja', 'mat', 'wfw']);
  assert.equal(m.profile.tracks.wfw.active, false, 'the newer change wins');
  assert.deepEqual(Object.keys(m.mat.docs).sort(), ['d1', 'd2', 'd3']);
  assert.equal(m.mat.docs.d2.title, 'two (new)');
  assert.equal(JSON.stringify(SC.merge(b, a).mat.docs.d2), JSON.stringify(m.mat.docs.d2), 'either order');
  const t = Object.assign(SC.blank(T0, 'p', '0.2.0'), { mat: { docs: { d1: { id: 'd1', upd: T0 + 1 }, d4: { id: 'd4', upd: T0 + 50 } } }, tombs: { 'm:d1': T0 + 30, 'm:d4': T0 + 30 } });
  const u = SC.merge(t, a);
  assert.ok(!u.mat.docs.d1, 'a deleted document does not come back from a tab that still holds it');
  assert.ok(u.mat.docs.d4, 'a document changed after the deletion stays');
  assert.equal(u.tombs['m:d4'], -(T0 + 50), 'its tombstone turns into a revival');
  assert.ok(u.mat.docs.d2);
  assert.ok(SC.RULES.mat && SC.RULES['profile.tracks']);
});
test('schema 3: two tabs add Shelf documents and districts; a deletion in one tab survives the other tab\'s save', () => {
  const fs = storage(dump('d10'));
  const A = inst(NEW, fs, 'aaa', '0.2.0'), B = inst(NEW, fs, 'bbb', '0.2.0');
  clock += 1000;
  A.state.mat = { docs: { d1: { id: 'd1', title: 'Biology notes', added: clock, upd: clock, sections: 4, held: ['d1.i3'], learnAll: false, src: 'paste' } } };
  A.state.profile.tracks.mat = { id: 'mat', added: clock, active: true, upd: clock };
  A.state.items['mat/d1.i1#cz'] = { upd: clock, fsrs: { S: 1, D: 5, last: clock, reps: 1, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [], first: clock, seen: clock };
  assert.equal(A.save('a'), true);
  clock += 1000;
  B.state.mat = { docs: { d2: { id: 'd2', title: 'Recipe', added: clock, upd: clock, sections: 1, held: [], learnAll: true, src: 'txt' } } };
  B.state.profile.tracks.wfw = { id: 'wfw', added: clock, active: true, upd: clock };
  assert.equal(B.save('b'), true, 'B missed A\'s event: its save merges what A stored first');
  const s1 = NEW.readFrom(fs);
  assert.deepEqual(Object.keys(s1.mat.docs).sort(), ['d1', 'd2']);
  assert.deepEqual(Object.keys(s1.profile.tracks).sort(), ['ja', 'mat', 'wfw']);
  assert.ok(s1.items['mat/d1.i1#cz']);
  // A deletes d1 (after merging B), B still holds d1 and saves again
  A.onStorage({ key: 'machi:v1', newValue: fs.getItem('machi:v1') });
  assert.ok(A.state.mat.docs.d2 && A.state.profile.tracks.wfw);
  clock += 1000; delete A.state.mat.docs.d1; assert.equal(A.save('del'), true);
  B.onStorage({ key: 'machi:v1', newValue: fs.getItem('machi:v1') });
  clock += 1000; B.state.mat.docs.d2.upd = clock; B.state.mat.docs.d2.title = 'Recipe (edited)'; assert.equal(B.save('edit'), true);
  const s2 = NEW.readFrom(fs);
  assert.deepEqual(Object.keys(s2.mat.docs), ['d2']);
  assert.equal(s2.mat.docs.d2.title, 'Recipe (edited)');
  assert.ok(s2.tombs['m:d1'] > 0);
  // a fresh tab reads the same
  const C = inst(NEW, fs, 'ccc', '0.2.0');
  assert.deepEqual(Object.keys(C.state.mat.docs), ['d2']);
  assert.ok(C.state.profile.tracks.mat.active && C.state.profile.tracks.wfw.active);
});
test('schema 3: totals count one district (Japanese by default, without Word for word passages)', () => {
  const s = SC.blank(T0, 'p', '0.2.0');
  const r = (S) => ({ upd: T0, fsrs: { S, D: 5, last: T0 - 86400000, reps: 2, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [], first: T0 - 3 * 86400000 });
  s.items['w:0001#mean'] = r(5); s.items['w:0001#form'] = r(5); s.items['k:h:あ#kana'] = r(5);
  s.items['s:00001#vb'] = { upd: T0, vb: { cue: 2 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [] };
  s.items['mat/d1.i1#cz'] = r(0.2); s.items['mat/d1.i2#cz'] = r(5); s.items['wfw/l1#vb'] = { upd: T0, vb: {}, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [] };
  assert.equal(SC.derive(s, T0, {}).met, 2);
  assert.equal(SC.derive(s, T0, {}).facets, 3);
  assert.equal(SC.derive(s, T0, { track: 'mat' }).met, 2);
  assert.equal(SC.derive(s, T0, { track: 'mat' }).due, 1);
  assert.equal(SC.derive(s, T0, { track: 'wfw' }).met, 2, 'Word for word holds its line and the Japanese passage');
  assert.equal(SC.derive(s, T0, { track: '*' }).met, 6);
  assert.equal(SC.inTrack('s:00001#vb', {}), false);
  assert.equal(SC.inTrack('s:00001#vb', { track: '*' }), true);
});
test('schema 3: the log keeps its last 2,000 rows per track through normalise, merge and compaction', () => {
  const rows = (pre, n, t0) => Array.from({ length: n }, (_, i) => ({ id: pre + i, key: pre === 'm' ? 'mat/d1.i' + (i % 9) + '#cz' : 'w:000' + (i % 9) + '#mean', at: t0 + i * 10, correct: true }));
  const s = SC.blank(T0, 'p', '0.2.0');
  s.log = rows('m', 300, T0).concat(rows('j', 2100, T0 + 5)).sort((x, y) => x.at - y.at);
  const n = SC.normalise(s, T0);
  assert.equal(n.log.filter((e) => SC.trackOf(e.key) === 'ja').length, 2000);
  assert.equal(n.log.filter((e) => SC.trackOf(e.key) === 'mat').length, 300);
  assert.equal(n.log[n.log.length - 1].id, 'j2099', 'the newest stay');
  const a = SC.blank(T0, 'p', '0.2.0'), b = SC.blank(T0, 'p', '0.2.0');
  a.log = rows('j', 1500, T0); b.log = rows('j', 1500, T0 + 20000).map((e) => Object.assign(e, { id: 'k' + e.id })).concat(rows('m', 50, T0));
  const m = SC.merge(a, b);
  assert.equal(m.log.filter((e) => SC.trackOf(e.key) === 'ja').length, 2000);
  assert.equal(m.log.filter((e) => SC.trackOf(e.key) === 'mat').length, 50);
  const c = SC.blank(T0, 'p', '0.2.0'); c.log = rows('j', 1500, T0).concat(rows('m', 1200, T0 + 1)).sort((x, y) => x.at - y.at);
  SC.compact(c, 1);
  assert.equal(c.log.filter((e) => SC.trackOf(e.key) === 'ja').length, 1000);
  assert.equal(c.log.filter((e) => SC.trackOf(e.key) === 'mat').length, 1000);
  const one = rows('j', 2050, T0), sl = one.slice(-2000);
  SC.trimLog(one);
  assert.deepEqual(one, sl, 'one track: exactly v1.1\'s slice');
});
test('schema 3: a backup carries Shelf documents beside the save; an import restores them and keeps them out of the save', async () => {
  const held = { d1: { text: 'Cells divide.', sections: [], ideas: [] } }, restored = [];
  M.docstore = { gather: (ids) => Promise.resolve(Object.fromEntries(ids.filter((id) => held[id]).map((id) => [id, held[id]]))),
    restore: (map) => { restored.push(map); return Promise.resolve({ restored: Object.keys(map).length, skipped: [] }); } };
  const fs = storage(), A = inst(NEW, fs, 'a', '0.2.0');
  A.state.mat = { docs: { d1: { id: 'd1', title: 'Biology', added: clock, upd: clock, sections: 1, held: [], learnAll: false, src: 'paste' } } };
  clock += 1000; A.save('x');
  const plain = JSON.parse(A.exportText()), full = JSON.parse(await A.exportFull());
  assert.ok(!('matDocs' in plain), 'the plain backup has no document text');
  assert.deepEqual(full.matDocs, held);
  const B = inst(NEW, storage(), 'b', '0.2.0');
  const r = B.importText(JSON.stringify(full));
  assert.equal(r.ok, true); assert.equal(r.docsN, 1);
  assert.deepEqual(await r.docs, { restored: 1, skipped: [] });
  assert.deepEqual(restored[0], held);
  assert.ok(B.state.mat.docs.d1);
  assert.ok(!('matDocs' in B.state), 'document text never enters the save');
  assert.ok(!JSON.stringify(NEW.readFrom(B._rt.storage)).includes('Cells divide'));
  delete M.docstore;
});
test('schema 3: deleting a Shelf document drops its records in every tab; a district\'s own organic rule counts', () => {
  const fs = storage(), A = inst(NEW, fs, 'a1', '0.2.0'), B = inst(NEW, fs, 'b1', '0.2.0');
  const r = (t) => ({ upd: t, fsrs: { S: 2, D: 5, last: t, reps: 1, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [], first: t, seen: t });
  clock += 1000;
  A.state.mat = { docs: { d1: { id: 'd1', title: 'A', added: clock, upd: clock, sections: 1, held: [], learnAll: false, src: 'paste' }, d2: { id: 'd2', title: 'B', added: clock, upd: clock, sections: 1, held: [], learnAll: false, src: 'paste' } } };
  A.state.items['mat/d1.i1#cz'] = r(clock); A.state.items['mat/d1.i2#rv'] = r(clock); A.state.items['mat/d2.i1#cz'] = r(clock); A.state.items['mat/d10.i1#cz'] = r(clock);
  A.save('a');
  B.onStorage({ key: 'machi:v1', newValue: fs.getItem('machi:v1') });
  assert.ok(B.state.items['mat/d1.i1#cz']);
  clock += 1000;
  delete A.state.mat.docs.d1; delete A.state.items['mat/d1.i1#cz']; delete A.state.items['mat/d1.i2#rv'];
  A.save('del');
  // B still holds d1 and its records, and writes without having seen A's change
  clock += 1000; B.state.items['mat/d2.i1#cz'].upd = clock; B.save('b');
  const s = NEW.readFrom(fs);
  assert.deepEqual(Object.keys(s.mat.docs), ['d2']);
  assert.deepEqual(Object.keys(s.items).filter((k) => k.indexOf('mat/') === 0).sort(), ['mat/d10.i1#cz', 'mat/d2.i1#cz'], 'd1\'s records stay deleted; d10 is another document');
  assert.ok(!B.state.items['mat/d1.i1#cz'] && !B.state.mat.docs.d1, 'the live state of the tab that held them drops them too');
  A.onStorage({ key: 'machi:v1', newValue: fs.getItem('machi:v1') });
  assert.ok(!A.state.items['mat/d1.i1#cz']);
  // a record changed after the deletion stays
  const st = SC.blank(T0, 'p', '0.2.0');
  st.items['mat/d5.i1#cz'] = r(T0 + 50); st.items['mat/d5.i2#cz'] = r(T0 + 5); st.tombs = { 'm:d5': T0 + 30 };
  SC.applyTombs(st);
  assert.deepEqual(Object.keys(st.items), ['mat/d5.i1#cz']);
  // organic: the track's own rule
  M.track = { of: (k) => (k.indexOf('mat/') === 0 ? 'mat' : 'ja'), get: (t) => (t === 'mat' ? { organic: (rec) => rec.ok === 1 } : null), logMax: () => 2000 };
  const o = SC.blank(T0, 'p', '0.2.0');
  o.items['mat/d1.i1#cz'] = Object.assign(r(T0), { ok: 1 }); o.items['mat/d1.i2#cz'] = r(T0);
  assert.deepEqual(SC.organicIds(o, { track: 'mat' }), { 'mat/d1.i1': 1 });
  assert.equal(SC.derive(o, T0, { track: 'mat' }).organic, 1);
  delete M.track;
});
