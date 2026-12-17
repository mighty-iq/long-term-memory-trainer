// Fix round 1 (review C1-C4, C10): "Delete everything" (the store's reset event) empties the document store (texts and
// sidecars, memory and IndexedDB) and makes the AI helper forget its keys, preferences and count; restoring a backup
// merges what the player wrote (own questions, Bridge lines) instead of wiping newer local work, survives a hostile
// sidecar, keeps going past a document that fails, and says what happened in plain words.
const realm = Buffer.constructor('return this')();
globalThis.AbortController = realm.AbortController;
globalThis.crypto = realm.crypto;
const ls = {};
globalThis.localStorage = { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); }, removeItem: (k) => { delete ls[k]; },
  key: (i) => Object.keys(ls)[i] || null, get length() { return Object.keys(ls).length; } };
// a store that only does events, loaded first so the modules can listen to its reset
const subs = {};
globalThis.M = { store: { on: (ev, fn) => { (subs[ev] = subs[ev] || []).push(fn); }, emit: (ev, d) => (subs[ev] || []).forEach((fn) => fn(d)) } };
const clone = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
function fakeIDB(opts) {
  opts = opts || {};
  const dbs = {};
  function tx(db, name) {
    const t = {}, st = db.stores[name], reqs = [];
    const mk = (fn) => { const r = {}; reqs.push(() => { r.result = fn(); }); return r; };
    t.objectStore = () => ({ get: (k) => mk(() => clone(st.map.get(k))), getAll: () => mk(() => Array.from(st.map.values()).map(clone)),
      put: (v) => mk(() => { if (opts.quota && v.id === opts.quota) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } st.map.set(v[st.key], clone(v)); return v[st.key]; }),
      delete: (k) => mk(() => { st.map.delete(k); }), clear: () => mk(() => { st.map.clear(); }) });
    setTimeout(() => {
      try { for (const f of reqs) f(); } catch (e) { t.error = e; if (t.onerror) t.onerror(); return; }
      if (t.oncomplete) t.oncomplete();
    }, 0);
    return t;
  }
  return { _dbs: dbs, open(name) { const r = {}; setTimeout(() => { let db = dbs[name]; const fresh = !db; if (!db) db = dbs[name] = { stores: {} };
    r.result = { objectStoreNames: { contains: (n) => n in db.stores }, createObjectStore(n, o) { db.stores[n] = { key: o.keyPath, map: new Map() }; }, transaction: (n) => tx(db, n), close() {} };
    if (fresh && r.onupgradeneeded) r.onupgradeneeded(); if (r.onsuccess) r.onsuccess(); }, 0); return r; } };
}
load('src/core/docstore.js');
load('src/engine/shelf-forms.js');
load('src/ai/validators.js'); load('src/ai/prompts.js'); load('src/ai/keys.js'); load('src/ai/routes.js'); load('src/ai/tasks.js'); load('src/ai/core.js'); load('src/ai/shelf.js');
const D = M.docstore, tick = () => new Promise((ok) => setTimeout(ok, 5));
const doc = (n, extra) => Object.assign({ text: 'Text ' + n + ' about bees.', sections: [{ id: 's1', title: null, text: 'Text ' + n }], ideas: [{ id: 'i1', section: 's1', text: 'Bees make honey.', kind: 'fact', forms: { terms: [], ak: [] } }] }, extra || {});

test('Delete everything: texts and sidecars leave memory and IndexedDB; keys, preferences, count and queue are gone', async () => {
  const idb = fakeIDB();
  await D.init({ idb, channel: false, again: true });
  await D.put('d1', doc(1)); await D.put('d1~ai', { items: { i1: [{ id: 'a1', q: 'Q', key: 'k' }] }, gen: {} }); await D.put('d2', doc(2)); await D.put('d2~series', { text: '', parts: [] });
  M.ai.turnOn('anthropic'); M.aiKeys.set('anthropic', 'sk-ant-api03-RESETTEST-0123456789abcdef');
  await M.aiKeys.remember('anthropic', 'a long passphrase');
  M.ai._rt.used.calls = 7;
  M.shelfAI._rt.jobs.push({ docId: 'd1', sec: 's1' }); M.shelfAI._rt.status.d1 = { state: 'queued' };
  assert.equal(idb._dbs['machi-docs'].stores.docs.map.size, 4);
  M.store.emit('change', { from: 'reset' });
  await tick(); await tick();
  assert.deepEqual(D.list(), []); assert.equal(D.peek('d1~ai'), null); assert.equal(D.peek('d2~series'), null);
  assert.equal(idb._dbs['machi-docs'].stores.docs.map.size, 0, 'IndexedDB is empty');
  assert.equal(M.aiKeys.has('anthropic'), false); assert.equal(M.aiKeys.remembered('anthropic'), false);
  assert.ok(!Object.keys(ls).some((k) => k.indexOf('machi:ai:') === 0), 'no helper record left in storage');
  assert.equal(M.ai.status().on, false); assert.equal(M.ai.usage().calls, 0);
  assert.equal(M.shelfAI._rt.jobs.length, 0); assert.equal(M.shelfAI.status('d1'), null);
});

test('restore merges what the player wrote: own questions join, a missing Bridge line comes in, newer local work stays', async () => {
  await D.init({ idb: fakeIDB(), channel: false, again: true });
  const local = doc(3); local.ideas[0].forms.ak = [{ q: 'Why honey?', a: 'local answer', at: 200 }]; local.ideas[0].forms.br = 'my newer note';
  await D.put('d3', local);
  const back = doc(3); back.ideas[0].forms.ak = [{ q: 'why  honey?', a: 'old answer', at: 100 }, { q: 'Who makes it?', a: 'bees', at: 50 }]; back.ideas[0].forms.br = 'older note';
  const fresh = doc(4); fresh.ideas[0].forms.br = 'only in the backup';
  const r = await D.restore({ d3: back, d4: fresh });
  assert.equal(r.restored, 2); assert.equal(r.merged, 1); assert.deepEqual(r.skipped, []);
  const m = D.peek('d3').ideas[0].forms;
  assert.deepEqual(m.ak.map((x) => x.q + '/' + x.a), ['Why honey?/local answer', 'Who makes it?/bees']);
  assert.equal(m.br, 'my newer note', 'the device\'s line is never wiped');
  assert.equal(D.peek('d4').ideas[0].forms.br, 'only in the backup');
  const timed = doc(3); timed.ideas[0].forms.br = 'a later line'; timed.ideas[0].forms.brAt = 999;
  await D.restore({ d3: timed });
  assert.equal(D.peek('d3').ideas[0].forms.br, 'a later line', 'with times on both sides the newer line wins');
});

test('restore: a hostile sidecar changes nothing it should not, one failing document never stops the others, the note says why', async () => {
  const idb = fakeIDB({ quota: 'd7' });
  await D.init({ idb, channel: false, again: true });
  await D.put('d5~ai', { items: { i1: [{ id: 'a1', q: 'Q', key: 'k', made: 1 }] }, gen: {} });
  const hostile = JSON.parse('{"items":{"__proto__":[{"id":"x"}],"constructor":[{"id":"y"}],"i1":[{"id":"__proto__"},{"id":"a2","q":"Q2","key":"k2","made":2}]},"gen":{"__proto__":{"at":1}}}');
  const big = doc(6, { text: 'x'.repeat(D.params.maxBytes + 1) });
  const r = await D.restore({ 'd5~ai': hostile, d6: big, d7: doc(7), d8: doc(8), bad: 'x', d9: { text: 'no ideas' } });
  assert.equal(({}).polluted, undefined); assert.equal(Object.prototype.id, undefined);
  const side = D.peek('d5~ai');
  assert.deepEqual(Object.keys(side.items), ['i1']); assert.deepEqual(side.items.i1.map((x) => x.id), ['a1', 'a2']);
  assert.ok(D.peek('d8'), 'a document after a failing one is still restored');
  assert.deepEqual(r.skipped.sort(), ['bad', 'd6', 'd9']); assert.equal(r.why.d6, 'too-big'); assert.equal(r.why.d9, 'bad');
  assert.equal(r.restored, 2); assert.equal(r.sides, 1); assert.equal(r.visit, 1, 'the document the storage refused is kept for this visit');
  const note = D.restoreNote(r);
  assert.match(note, /^2 texts of your Shelf restored\./); assert.match(note, /1 is kept only until you close Machi/);
  assert.match(note, /1 text was too big/); assert.match(note, /2 entries were damaged/);
  assert.equal(D.restoreNote({ restored: 0, skipped: [] }), null);
});
