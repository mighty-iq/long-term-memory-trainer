// The Shelf's document store (CONTRACTS-4 §3; src/core/docstore.js) against a small in-memory IndexedDB stand-in: put,
// get, peek, list, delete, persistence across a reload, the per-source cap, memory mode with its notice when IndexedDB is
// missing, blocked or hangs, a full storage, backup gather and restore, documents another tab added.
load('src/core/docstore.js');
const D = M.docstore;
const clone = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
// enough of IndexedDB for docstore.js: open (+ upgrade), one object store with a key path, get/getAll/put/delete in
// transactions that complete on a later turn; opts.fail: open fails; opts.hang: open never answers; opts.quota: writes fail
function fakeIDB(opts) {
  opts = opts || {};
  const dbs = {};
  function tx(db, name, mode) {
    const t = {}, st = db.stores[name], reqs = [];
    const mk = (fn) => { const r = {}; reqs.push(() => { r.result = fn(); }); return r; };
    t.objectStore = () => ({
      get: (k) => mk(() => clone(st.map.get(k))),
      getAll: () => mk(() => Array.from(st.map.values()).map(clone)),
      put: (v) => mk(() => { if (opts.quota) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } st.map.set(v[st.key], clone(v)); return v[st.key]; }),
      delete: (k) => mk(() => { st.map.delete(k); })
    });
    setTimeout(() => {
      try { for (const f of reqs) f(); } catch (e) { t.error = e; if (t.onerror) t.onerror(); if (t.onabort) t.onabort(); return; }
      if (mode !== 'readwrite' && mode !== 'readonly') throw new Error('mode');
      if (t.oncomplete) t.oncomplete();
    }, 0);
    return t;
  }
  return {
    _dbs: dbs,
    open(name) {
      const r = {};
      if (opts.hang) return r;
      setTimeout(() => {
        if (opts.fail) { r.error = new Error('denied'); if (r.onerror) r.onerror(); return; }
        let db = dbs[name];
        const fresh = !db;
        if (!db) db = dbs[name] = { stores: {} };
        r.result = { objectStoreNames: { contains: (n) => n in db.stores }, createObjectStore(n, o) { db.stores[n] = { key: o.keyPath, map: new Map() }; },
          transaction: (n, mode) => tx(db, n, mode), close() {} };
        if (fresh && r.onupgradeneeded) r.onupgradeneeded();
        if (r.onsuccess) r.onsuccess();
      }, 0);
      return r;
    }
  };
}
const doc = (n, text) => ({ text: text || 'Cells divide. Mitosis has four phases.', sections: [{ id: 's1', title: 'One', text: 'Cells divide.' }],
  ideas: [{ id: 'i' + n, section: 's1', text: 'Cells divide.', kind: 'fact', forms: { cz: ['Cells ___.'] } }] });

test('docstore: put, peek, get (a copy), list, delete; documents survive a reload', async () => {
  const idb = fakeIDB();
  const r = await D.init({ idb, channel: false, again: true });
  assert.deepEqual(r, { mode: 'idb', reason: null });
  const p = await D.put('d1', doc(1));
  assert.equal(p.kept, 'device');
  assert.ok(p.bytes > 50);
  assert.equal(D.peek('d1').ideas[0].id, 'i1');
  const g = await D.get('d1');
  g.ideas = [];
  assert.equal(D.peek('d1').ideas.length, 1, 'get returns a copy');
  await D.put('d2', doc(2));
  assert.deepEqual(D.list().map((x) => [x.id, x.kept]), [['d1', 'device'], ['d2', 'device']]);
  assert.equal(await D.del('d1'), true);
  assert.equal(D.peek('d1'), null);
  assert.equal(await D.get('d1'), null);
  // a reload: a fresh start over the same database holds d2 at once
  await D.init({ idb, channel: false, again: true });
  assert.equal(D.peek('d2').text, doc(2).text);
  assert.equal(D.peek('d1'), null);
  assert.equal(D.notice(), null);
});
test('docstore: a source over the cap is refused and nothing is stored', async () => {
  await D.init({ idb: fakeIDB(), channel: false, again: true });
  const big = 'é'.repeat(Math.floor(D.params.maxBytes / 2) + 1); // two bytes each in UTF-8
  await assert.rejects(D.put('big', doc(9, big)), /too-big/);
  assert.equal(D.peek('big'), null);
  await D.put('ok', doc(9, 'a'.repeat(1000)));
  await assert.rejects(D.put('', doc(1)), /bad/);
  await assert.rejects(D.put('x', 'text'), /bad/);
  assert.equal(D.bytes('é'), 2);
  assert.equal(D.bytes('漢'), 3);
});
test('docstore: memory mode when IndexedDB is missing, refused or hangs, with the notice', async () => {
  for (const [idb, why] of [[null, 'missing'], [fakeIDB({ fail: true }), 'blocked'], [fakeIDB({ hang: true }), 'timeout']]) {
    const t0 = D.params.openMs; D.params.openMs = 30;
    const r = await D.init({ idb, channel: false, again: true });
    D.params.openMs = t0;
    assert.deepEqual(r, { mode: 'memory', reason: why });
    assert.equal(D.mode, 'memory');
    const p = await D.put('d1', doc(1));
    assert.equal(p.kept, 'visit');
    assert.equal(D.peek('d1').ideas.length, 1, 'still usable for this visit');
    assert.ok(/kept only while this page is open/.test(D.notice()));
  }
});
test('docstore: a write the browser refuses keeps the document for this visit and says so', async () => {
  await D.init({ idb: fakeIDB({ quota: true }), channel: false, again: true });
  const p = await D.put('d1', doc(1));
  assert.equal(p.kept, 'visit');
  assert.ok(D.peek('d1'));
  assert.ok(/storage is full/.test(D.notice()));
  assert.equal(D.list()[0].kept, 'visit');
});
test('docstore: backups gather documents and restore them (malformed and oversized ones skipped)', async () => {
  const idb = fakeIDB();
  await D.init({ idb, channel: false, again: true });
  await D.put('d1', doc(1)); await D.put('d2', doc(2)); await D.put('d3', doc(3));
  const all = await D.gather(), two = await D.gather(['d1', 'd3', 'nope']);
  assert.deepEqual(Object.keys(all).sort(), ['d1', 'd2', 'd3']);
  assert.deepEqual(Object.keys(two).sort(), ['d1', 'd3']);
  await D.init({ idb: fakeIDB(), channel: false, again: true }); // another device
  const r = await D.restore(Object.assign({}, two, { bad: 'x', big: doc(4, 'x'.repeat(D.params.maxBytes + 1)) }));
  assert.equal(r.restored, 2);
  assert.deepEqual(r.skipped.sort(), ['bad', 'big']);
  assert.equal(D.peek('d3').ideas[0].id, 'i3');
  assert.deepEqual(await D.restore(null), { restored: 0, skipped: [] });
});
test('docstore: documents another tab added are read on refresh; estimate counts and warns', async () => {
  const idb = fakeIDB();
  await D.init({ idb, channel: false, again: true });
  await D.put('d1', doc(1));
  idb._dbs['machi-docs'].stores.docs.map.set('d9', { id: 'd9', v: 1, doc: doc(9), bytes: 100 }); // written by another tab
  assert.equal(D.peek('d9'), null);
  assert.equal(await D.refresh(['d1', 'd9', 'gone']), 1);
  assert.equal(D.peek('d9').ideas[0].id, 'i9');
  const e = await D.estimate();
  assert.equal(e.docs, 2);
  assert.ok(e.bytes > 100 && e.warn === false);
  const w = D.params.warnBytes; D.params.warnBytes = 10;
  assert.equal((await D.estimate()).warn, true);
  D.params.warnBytes = w;
});
