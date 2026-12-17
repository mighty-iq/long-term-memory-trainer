// The Shelf's documents (CONTRACTS-4 §3, v2.0): the text a player pastes or opens, cut into sections and ideas, kept in
// IndexedDB (database 'machi-docs', store 'docs', one record per source). The save (state.mat.docs) keeps metadata
// only; item scheduling records stay in state.items under 'mat/…' ids. Every document of this device is also held in
// memory once init() has run, so a session reads it synchronously (peek). Where IndexedDB is missing or blocked (a
// sandboxed preview, private modes, blocked storage) the store runs from memory and notice() says documents will not
// be kept; a write the browser refuses (storage full) keeps the document for this visit and says so. Tabs tell each
// other about changes (BroadcastChannel) and reload what changed. Backups gather documents (gather) and imports put them
// back (restore); pooled exports and share cards never read this store.
// doc = { text, sections: [{ id, title, text }], ideas: [{ id, section, text, kind, forms: {…} }], … } (more fields
// travel unchanged). A source's text may hold up to maxBytes (UTF-8); estimate() warns past warnBytes overall.
// v2.0 (CONTRACTS-5 §3): every record '<docId>~<name>' is a sidecar of its document — the AI helper's questions
// ('<docId>~ai' = { items: { <ideaId>: [item] }, gen: { <sectionId>: {…} } }), a series' waiting parts ('~series'), any
// other: list() skips them, del(docId) removes them all, a backup's gather() carries them, restore() puts them back
// ('~ai' merged item by item); pooled exports never read this store.
(function (M) { 'use strict';
  var DB = 'machi-docs', STORE = 'docs', VERSION = 1, CHANNEL = 'machi-docs';
  var params = { maxBytes: 2 * 1048576, warnBytes: 50 * 1048576, warnShare: 0.8, openMs: 4000 };
  var rt = { mode: 'pending', reason: null, db: null, cache: {}, sizes: {}, ready: null, chan: null, failed: {}, subs: [] };

  function bytes(s) {
    s = String(s == null ? '' : s);
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s).length;
    var n = 0, i, c;
    for (i = 0; i < s.length; i++) { c = s.charCodeAt(i); n += c < 0x80 ? 1 : c < 0x800 ? 2 : c >= 0xd800 && c < 0xdc00 ? (i++, 4) : 3; }
    return n;
  }
  var okId = function (id) { return typeof id === 'string' && id.length > 0 && id.length <= 64 && id !== '__proto__' && id !== 'constructor' && id !== 'prototype'; };
  function clone(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  var SIDES = ['ai', 'series']; // the AI helper's questions (a2); a series' waiting parts (w3)
  var isSide = function (id) { return typeof id === 'string' && id.indexOf('~') > 0; };
  var sideId = function (docId, kind) { return docId + '~' + (kind || 'ai'); };
  // every sidecar of a document: the ones held in memory ('<docId>~<any name>') and the known names
  function sidesOf(docId) {
    var out = SIDES.map(function (k) { return sideId(docId, k); }).filter(okId);
    Object.keys(rt.cache).forEach(function (id) { if (id.indexOf(docId + '~') === 0 && out.indexOf(id) < 0) out.push(id); });
    return out;
  }
  function emit(ev) { rt.subs.slice().forEach(function (fn) { try { fn(ev); } catch (e) { if (M.errors) M.errors.add('docstore-listener', e.message); } }); }
  function fail(why) { if (M.errors) M.errors.add('docstore', why); }

  // ---- IndexedDB, promise-wrapped ----
  // run(mode, fn(store) → request|undefined) → Promise of the request's result, once the transaction has completed
  function run(mode, fn) {
    return new Promise(function (ok, ko) {
      var t, r;
      try { t = rt.db.transaction(STORE, mode); r = fn(t.objectStore(STORE)); } catch (e) { ko(e); return; }
      t.oncomplete = function () { ok(r ? r.result : undefined); };
      t.onerror = function () { ko(t.error || (r && r.error) || new Error('idb')); };
      t.onabort = function () { ko(t.error || new Error('aborted')); };
    });
  }
  function open(idb) {
    return new Promise(function (ok, ko) {
      var done = false, timer = setTimeout(function () { if (!done) { done = true; ko(new Error('timeout')); } }, params.openMs);
      var r;
      try { r = idb.open(DB, VERSION); } catch (e) { done = true; clearTimeout(timer); ko(e); return; }
      r.onupgradeneeded = function () { var db = r.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' }); };
      r.onsuccess = function () { if (done) { try { r.result.close(); } catch (e) { /* ignore */ } return; } done = true; clearTimeout(timer); ok(r.result); };
      r.onerror = function () { if (done) return; done = true; clearTimeout(timer); ko(r.error || new Error('open')); };
      r.onblocked = function () { if (done) return; done = true; clearTimeout(timer); ko(new Error('blocked')); };
    });
  }
  function memory(reason) { rt.mode = 'memory'; rt.reason = reason; rt.db = null; emit({ type: 'mode', mode: 'memory', reason: reason }); }
  function hold(id, rec) { rt.cache[id] = rec.doc; rt.sizes[id] = rec.bytes || bytes(JSON.stringify(rec.doc)); }

  // init(opts) → Promise<{ mode, reason }>: opens the database and holds every document in memory (a document put while
  // it opens is kept). opts.idb: an IndexedDB factory (tests; null = none); opts.channel false: deaf to other tabs.
  function init(opts) {
    opts = opts || {};
    if (rt.ready && !opts.again) return rt.ready;
    if (opts.again) { rt.cache = {}; rt.sizes = {}; rt.failed = {}; if (rt.chan) { try { rt.chan.close(); } catch (e) { /* ignore */ } rt.chan = null; } }
    rt.mode = 'pending'; rt.reason = null;
    var idb = 'idb' in opts ? opts.idb : (function () { try { return globalThis.indexedDB || null; } catch (e) { return null; } })();
    rt.ready = (!idb ? Promise.reject(new Error('missing')) : open(idb)).then(function (db) {
      rt.db = db;
      try { db.onversionchange = function () { try { db.close(); } catch (e) { /* ignore */ } memory('closed'); }; } catch (e) { /* ignore */ }
      return run('readonly', function (s) { return s.getAll(); });
    }).then(function (all) {
      (all || []).forEach(function (rec) { if (rec && okId(rec.id) && rec.doc && !(rec.id in rt.cache)) hold(rec.id, rec); });
      rt.mode = 'idb'; listen(opts); emit({ type: 'mode', mode: 'idb' });
      return { mode: 'idb', reason: null };
    }, function (e) {
      memory(e && e.message === 'missing' ? 'missing' : e && e.message === 'timeout' ? 'timeout' : 'blocked');
      return { mode: 'memory', reason: rt.reason };
    });
    return rt.ready;
  }
  function ready() { return rt.ready || init(); }
  // other tabs: a change there reloads (or drops) the document here
  function listen(opts) {
    if (opts.channel === false || rt.chan) return;
    try {
      if (typeof BroadcastChannel === 'undefined') return;
      rt.chan = new BroadcastChannel(CHANNEL);
      rt.chan.onmessage = function (ev) {
        var m = ev && ev.data;
        if (!m || !okId(m.id)) return;
        if (m.type === 'del') { delete rt.cache[m.id]; delete rt.sizes[m.id]; emit({ type: 'del', id: m.id, from: 'tab' }); }
        else if (m.type === 'put') load(m.id).then(function () { emit({ type: 'put', id: m.id, from: 'tab' }); });
      };
    } catch (e) { rt.chan = null; }
  }
  function tell(type, id) { if (rt.chan) { try { rt.chan.postMessage({ type: type, id: id }); } catch (e) { /* ignore */ } } }
  // read one document from the database into memory (null when it is not there)
  function load(id) {
    if (rt.mode !== 'idb') return Promise.resolve(peek(id));
    return run('readonly', function (s) { return s.get(id); }).then(function (rec) {
      if (rec && rec.doc) hold(id, rec); else { delete rt.cache[id]; delete rt.sizes[id]; }
      return rec && rec.doc ? rec.doc : null;
    }, function () { return peek(id); });
  }
  // documents named in the save but not held yet (another tab added them): → Promise<number loaded>
  function refresh(ids) {
    var want = [];
    (Array.isArray(ids) ? ids : []).forEach(function (id) { if (!okId(id)) return; if (!(id in rt.cache)) want.push(id); if (!isSide(id)) SIDES.forEach(function (k) { var sd = sideId(id, k); if (okId(sd) && !(sd in rt.cache)) want.push(sd); }); });
    return ready().then(function () { return Promise.all(want.map(load)); }).then(function (r) { return r.filter(Boolean).length; });
  }

  // ---- the API ----
  // put(docId, doc) → Promise<{ id, bytes, kept: 'device'|'visit' }>; rejects with 'too-big' (text over maxBytes) or 'bad'
  function put(id, doc) {
    if (!okId(id) || !doc || typeof doc !== 'object' || Array.isArray(doc)) return Promise.reject(new Error('bad'));
    if (bytes(doc.text) > params.maxBytes) return Promise.reject(new Error('too-big'));
    var copy = clone(doc), rec = { id: id, v: 1, doc: copy, bytes: bytes(JSON.stringify(copy)) };
    hold(id, rec); delete rt.failed[id];
    return ready().then(function () {
      if (rt.mode !== 'idb') return { id: id, bytes: rec.bytes, kept: 'visit' };
      return run('readwrite', function (s) { return s.put(rec); }).then(function () { tell('put', id); emit({ type: 'put', id: id }); return { id: id, bytes: rec.bytes, kept: 'device' }; },
        function (e) { rt.failed[id] = (e && e.name) || 'error'; fail('put ' + ((e && e.name) || e)); emit({ type: 'failed', id: id }); return { id: id, bytes: rec.bytes, kept: 'visit' }; });
    });
  }
  // get(docId) → Promise<doc|null> (a copy); peek(docId) → doc|null now, from memory (do not change it)
  function get(id) {
    if (!okId(id)) return Promise.resolve(null);
    return ready().then(function () { return id in rt.cache ? rt.cache[id] : load(id); }).then(clone);
  }
  function peek(id) { return okId(id) && Object.prototype.hasOwnProperty.call(rt.cache, id) ? rt.cache[id] : null; }
  function del(id) {
    if (!okId(id)) return Promise.resolve(false);
    var ids = [id].concat(isSide(id) ? [] : sidesOf(id));
    ids.forEach(function (x) { delete rt.cache[x]; delete rt.sizes[x]; delete rt.failed[x]; });
    return ready().then(function () {
      if (rt.mode !== 'idb') return true;
      return run('readwrite', function (s) { ids.forEach(function (x) { s.delete(x); }); return null; }).then(function () { ids.forEach(function (x) { tell('del', x); emit({ type: 'del', id: x }); }); return true; }, function (e) { fail('del ' + ((e && e.name) || e)); return false; });
    });
  }
  // list() → [{ id, bytes, kept }] of the documents this device holds (sidecars are not documents)
  function list() { return Object.keys(rt.cache).filter(function (id) { return !isSide(id); }).sort().map(function (id) { return { id: id, bytes: rt.sizes[id] || 0, kept: rt.mode === 'idb' && !rt.failed[id] ? 'device' : 'visit' }; }); }
  // estimate() → Promise<{ docs, bytes, usage, quota, warn }>: warn past warnBytes or when the origin's storage is warnShare full
  function estimate() {
    var used = 0, n = 0;
    for (var id in rt.sizes) { used += rt.sizes[id]; n++; }
    var base = { docs: n, bytes: used, usage: null, quota: null, warn: used > params.warnBytes };
    var est = null;
    try { est = globalThis.navigator && navigator.storage && navigator.storage.estimate ? navigator.storage.estimate() : null; } catch (e) { est = null; }
    if (!est || typeof est.then !== 'function') return Promise.resolve(base);
    return est.then(function (e) {
      base.usage = e && typeof e.usage === 'number' ? e.usage : null; base.quota = e && typeof e.quota === 'number' ? e.quota : null;
      if (base.usage != null && base.quota > 0 && base.usage / base.quota > params.warnShare) base.warn = true;
      return base;
    }, function () { return base; });
  }
  // A backup's documents: { <docId>: doc } for the ids given (default: every document held)
  function gather(ids) {
    var out = {};
    return ready().then(function () {
      var want = Array.isArray(ids) ? ids.filter(okId) : Object.keys(rt.cache);
      want = want.concat.apply(want, want.filter(function (id) { return !isSide(id); }).map(function (id) { return sidesOf(id).filter(function (sd) { return sd in rt.cache && want.indexOf(sd) < 0; }); }));
      return Promise.all(want.map(function (id) { return get(id).then(function (d) { if (d) out[id] = d; }); }));
    }).then(function () { return out; });
  }
  // Two sidecar records as one: items by id within each idea (a flag on either side stays; the newer copy otherwise), the
  // newer generation note per section.
  function mergeSide(a, b) {
    a = a || {}; b = b || {};
    var out = { items: {}, gen: Object.assign({}, a.gen || {}) };
    Object.keys(b.gen || {}).forEach(function (k) { var x = b.gen[k], y = out.gen[k]; if (!y || ((x && x.at) || 0) > ((y && y.at) || 0)) out.gen[k] = x; });
    [a.items || {}, b.items || {}].forEach(function (src) {
      Object.keys(src).forEach(function (idea) {
        var list = out.items[idea] = out.items[idea] || [];
        (Array.isArray(src[idea]) ? src[idea] : []).forEach(function (it) {
          if (!it || typeof it.id !== 'string') return;
          var k = list.findIndex(function (x) { return x.id === it.id; });
          if (k < 0) { list.push(clone(it)); return; }
          var keep = (it.made || 0) > (list[k].made || 0) ? clone(it) : list[k];
          if (it.flagged || list[k].flagged) keep.flagged = true;
          list[k] = keep;
        });
      });
    });
    Object.keys(a).concat(Object.keys(b)).forEach(function (k) { if (k !== 'items' && k !== 'gen' && !(k in out)) out[k] = k in b ? clone(b[k]) : clone(a[k]); });
    return out;
  }
  // Put a backup's documents back: → Promise<{ restored, skipped: [ids] }> (a document over the cap or malformed is skipped)
  function restore(map) {
    var out = { restored: 0, skipped: [] };
    if (!map || typeof map !== 'object' || Array.isArray(map)) return Promise.resolve(out);
    var ids = Object.keys(map).filter(function (id) { if (okId(id) && map[id] && typeof map[id] === 'object' && !Array.isArray(map[id])) return true; out.skipped.push(id); return false; });
    return ids.reduce(function (p, id) {
      return p.then(function () { var d = /~ai$/.test(id) && rt.cache[id] ? mergeSide(rt.cache[id], map[id]) : map[id]; return put(id, d).then(function () { out.restored++; }, function () { out.skipped.push(id); }); });
    }, Promise.resolve()).then(function () { return out; });
  }
  // What the Shelf says about keeping documents (null when they are kept on this device).
  function notice() {
    if (rt.mode === 'memory') return 'Documents you add are kept only while this page is open: this browser does not let Machi store them.';
    for (var id in rt.failed) return 'Some documents are kept only for this visit: the browser\'s storage is full.';
    return null;
  }

  // in a browser the store opens at once, so documents are in memory before a session needs them
  if (typeof window !== 'undefined' && typeof document !== 'undefined') { try { init(); } catch (e) { fail('init ' + e.message); } }
  M.docstore = { params: params, init: init, ready: ready, put: put, get: get, peek: peek, del: del, refresh: refresh, list: list, estimate: estimate, gather: gather, restore: restore,
    notice: notice, bytes: bytes, on: function (fn) { rt.subs.push(fn); }, isSide: isSide, sideId: sideId, sidesOf: sidesOf, mergeSide: mergeSide,
    get mode() { return rt.mode; }, get reason() { return rt.reason; }, _rt: rt };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
