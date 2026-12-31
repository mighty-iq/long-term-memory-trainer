// Save state runtime: the only file that touches localStorage / sessionStorage (CONTRACTS §0, §4).
// Guarded load, forward migration, two-tab merge (storage events + revision counter + writer-tab stamp),
// newer-writer guard, quota handling with a lasting "not saved" state, run-from-memory when storage is blocked,
// a sessionStorage mirror of the running session, and side keys for small extras (playtest data).
// Stored format 2 (src/core/store-codec.js): a head key plus parts; a save writes only the parts that changed (item
// buckets by a cheap per-record fingerprint, game/probe buckets and log parts by content) and the head last.
(function (M) { 'use strict';
  var SC = M.storeSchema;
  var KEY = 'machi:v1', MIRROR = 'machi:run', SIDE = 'machi:side:', APP = 'machi:', BIG = 2500000, STALE_RUN_MS = 30 * 60000, TOMB_DAYS = 90;
  function C() { return M.storeCodec; }
  var PARTED = { items: 1, log: 1, sessions: 1, game: 1, probes: 1 };
  // A cheap fingerprint of an item record: every engine change bumps upd (merges depend on it); the rest guards slips.
  function fp(r) {
    if (!r || typeof r !== 'object') return String(r);
    var f = r.fsrs, a = r.actr, n = 0;
    for (var k in r) n++;
    return r.upd + '|' + (f ? f.reps + ':' + f.last + ':' + f.S : '') + '|' + (a && a.enc ? a.enc.length + ':' + a.alpha : '') + '|' +
      (r.succ ? r.succ.length : '') + '|' + (r.ctx ? r.ctx.length + ':' + r.ctx[r.ctx.length - 1] : '') + '|' + (r.park ? 1 : 0) + '|' + n;
  }

  function rid() {
    var s = '', a = 'abcdefghijkmnpqrstuvwxyz23456789';
    try {
      var b = new Uint8Array(12); (globalThis.crypto || window.crypto).getRandomValues(b);
      for (var i = 0; i < b.length; i++) s += a[b[i] % a.length];
      return s;
    } catch (e) { for (var j = 0; j < 12; j++) s += a[Math.floor(Math.random() * a.length)]; return s; }
  }
  function probe(name) {
    try { var s = globalThis[name]; if (!s) return null; s.setItem('machi:probe', '1'); s.removeItem('machi:probe'); return s; } catch (e) { return null; }
  }
  // Every key a storage object holds (localStorage: length/key(); a plain object in tests: its own keys).
  function storageKeys(st) {
    var out = [], i, k;
    try {
      if (typeof st.key === 'function' && typeof st.length === 'number') { for (i = 0; i < st.length; i++) { k = st.key(i); if (k != null) out.push(k); } }
      else for (k in st) if (typeof st[k] === 'string') out.push(k);
    } catch (e) { /* enumeration blocked: nothing to sweep */ }
    return out;
  }
  function isQuota(e) {
    return !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
  }
  // Reads rev and writer tab from the head of a stored text without parsing all of it.
  function peek(raw) {
    var m = /^\{"schema":\d+,"writer":"[^"]*","rev":(\d+),"by":"([a-z0-9]*)"/.exec(String(raw).slice(0, 200));
    return m ? { rev: +m[1], by: m[2] } : null;
  }
  function serialize(st, by) {
    var o = { schema: st.schema, writer: st.writer, rev: st.rev, by: by }, k;
    for (k in st) if (!(k in o)) o[k] = st[k];
    return JSON.stringify(o);
  }
  // The head of format 2: schema, writer, rev, by first (peek reads them), then every unparted field.
  function serializeHead(head, by) {
    var o = { schema: head.schema, writer: head.writer, rev: head.rev, by: by }, k;
    for (k in head) if (!(k in o)) o[k] = head[k];
    return JSON.stringify(o);
  }
  // Replace the contents of a live object/array, keeping its identity (engines may hold references).
  function assignInPlace(target, src) {
    if (Array.isArray(target)) { target.length = 0; Array.prototype.push.apply(target, src); return target; }
    for (var k in target) if (!(k in src)) delete target[k];
    for (var j in src) target[j] = src[j];
    return target;
  }

  function create(opts) {
    var rt = { state: null, mode: 'local', reason: null, warn: null, storage: null, session: null, version: '0.0.0',
      now: Date.now, tab: rid(), seen: null, subs: {}, damaged: false, recovered: null, w: null, size: 0, lostParts: [], known: { g: {}, p: {}, m: {} } };
    // write cache: what this tab last wrote (or read) per part, and the fingerprint of each item record
    // parts: the JSON last written per part (compared before packing); sizes: stored (packed) lengths; fresh: the cache
    // does not know what storage holds (after a merge or a reset), so an empty part is checked against storage
    function freshCache() { rt.w = { parts: {}, sizes: {}, fp: {}, bkt: {}, n: -1, logSig: {}, sesSig: null, head: null, fresh: true }; }
    freshCache();
    // The log part signature diff() compares (entries added, trimmed or patched near the end change it).
    function logSigOf(list) { return list.length + '|' + list[0].id + '|' + JSON.stringify(list.slice(-3)); }
    // Deleted game and probes keys and Shelf documents (state.mat.docs) become tombstones (state.tombs, merged by
    // store-schema.js), so a merge with a tab that still holds the key does not bring it back; a key that returns marks a
    // revival. Called before every merge and save.
    function matDocs(st) { return st && st.mat && typeof st.mat === 'object' && st.mat.docs && typeof st.mat.docs === 'object' ? st.mat.docs : {}; }
    function noteDeletions(st) {
      if (!st) return;
      var t = rt.now(), tombs = st.tombs || {};
      [['g', st.game || {}], ['p', st.probes || {}], ['m', matDocs(st)]].forEach(function (x) {
        var kn = rt.known[x[0]], k;
        for (k in kn) if (!(k in x[1])) tombs[x[0] + ':' + k] = t;
        for (k in x[1]) if (tombs[x[0] + ':' + k] > 0) tombs[x[0] + ':' + k] = -t;
      });
      for (var k2 in tombs) if (t - Math.abs(tombs[k2]) > TOMB_DAYS * 86400000) delete tombs[k2];
      if (Object.keys(tombs).length) st.tombs = tombs; else if (st.tombs) delete st.tombs;
      knowKeys(st);
    }
    function knowKeys(st) {
      var g = {}, p = {}, m = {}, k;
      for (k in (st && st.game) || {}) g[k] = 1;
      for (k in (st && st.probes) || {}) p[k] = 1;
      for (k in matDocs(st)) m[k] = 1;
      rt.known = { g: g, p: p, m: m };
    }

    function emit(ev, data) { (rt.subs[ev] || []).slice().forEach(function (fn) { try { fn(data); } catch (e) { M.errors && M.errors.add('store-listener', e.message); } }); }
    function setMode(mode, reason) { rt.mode = mode; rt.reason = reason; emit('mode', { mode: mode, reason: reason }); }
    function blankState() { return SC.blank(rt.now(), rid(), rt.version); }

    // Merge another state into the live one in place, so references held by a running session stay valid.
    // origins: the other side has a history of its own (a backup, or a state that has not met the same imports as this
    // one), so the longer history leads (src/core/store-join.js); else two tabs of one save, where the newer write wins.
    function mergeInto(other, origins) {
      noteDeletions(rt.state); // deletions made since the last save count before the other side's keys come in
      var live = rt.state, m = origins ? SC.mergeOrigins(live, other) : SC.merge(live, other), k, rev = Math.max(live.rev || 0, other.rev || 0), n = { added: 0, joined: 0 };
      for (k in m.items) {
        if (live.items[k] === m.items[k]) continue;
        if (live.items[k]) { n.joined++; assignInPlace(live.items[k], m.items[k]); } else { n.added++; live.items[k] = m.items[k]; }
      }
      // records a merge drops (a deleted Shelf document's, by its tombstone) leave the live state too
      for (k in live.items) if (!(k in m.items)) delete live.items[k];
      assignInPlace(live.sessions, m.sessions); assignInPlace(live.log, m.log);
      assignInPlace(live.profile, m.profile);
      for (k in m) if (k !== 'items' && k !== 'sessions' && k !== 'log' && k !== 'profile') live[k] = m[k];
      if (!m.tombs) delete live.tombs;
      live.rev = rev; // the + 1 comes with the next write
      knowKeys(live);
      return n;
    }

    function read() { try { return rt.storage.getItem(KEY); } catch (e) { return undefined; } }
    function readPart(name) { try { return rt.storage.getItem(C().partKey(name)); } catch (e) { return null; } }
    // The whole stored state, joined from its parts (format 2) or read whole (format 1). Throws when the head is damaged.
    // Returns { raw, obj, texts: { part: text }, bad: [part] } or null when nothing is stored.
    function readAll(raw) {
      if (raw == null) return null;
      var head = JSON.parse(raw);
      if (!head || typeof head !== 'object' || head.fmt !== 2) return { raw: raw, obj: head, texts: null, bad: [] };
      var texts = {}, sizes = {}, bad = [];
      var obj = C().join(head, function (name) {
        var t = readPart(name);
        if (t == null) return null;
        try { var j = C().unwrap(t), v = JSON.parse(j); texts[name] = j; sizes[name] = t.length; return v; } catch (e) { bad.push(name); return null; }
      });
      return { raw: raw, obj: obj, texts: texts, sizes: sizes, bad: bad, head: head };
    }
    // After a load of format 2, the cache knows what storage holds, so the first save writes only what changed.
    function prime(r) {
      freshCache();
      if (!r || !r.texts) return;
      rt.w.parts = r.texts; rt.w.sizes = r.sizes || {}; rt.w.head = r.raw; rt.w.fresh = false;
      var items = rt.state.items, k, n = 0;
      for (k in items) { rt.w.fp[k] = fp(items[k]); n++; }
      rt.w.n = n;
      // the log parts storage holds: a part that later falls out of the log is then deleted, not left behind
      var gl = C().groupLog(rt.state.log || []);
      gl.order.forEach(function (p) { rt.w.logSig[p] = logSigOf(gl.by[p]); });
    }
    // Log parts in storage that no head lists (left by an older build or an interrupted write) and whose entries are all
    // older than the oldest entry the log keeps: removed at load. A part another tab is writing right now holds recent
    // entries, so it is never taken.
    function sweep(head) {
      var listed = {}, pre = KEY + ':l:', log = rt.state.log || [], oldest = log.length ? log[0].at : null;
      ((head && head.logParts) || []).forEach(function (p) { listed[p] = 1; });
      storageKeys(rt.storage).forEach(function (key) {
        if (key.indexOf(pre) !== 0 || listed[key.slice(pre.length)]) return;
        var t = readPart('l:' + key.slice(pre.length)), last = null;
        try { var es = C().decLog(JSON.parse(C().unwrap(t)), key.slice(pre.length)); es.forEach(function (e) { if (typeof e.at === 'number') last = Math.max(last == null ? e.at : last, e.at); }); } catch (e) { last = -1; }
        if (last === -1 || (oldest != null && last != null && last < oldest)) { try { rt.storage.removeItem(key); } catch (e) { /* ignore */ } }
      });
    }
    function load() {
      var raw = read();
      if (raw === undefined) { rt.state = blankState(); setMode('memory', 'blocked'); return; }
      if (raw === null) { rt.state = blankState(); return; }
      var r = null, m;
      try { r = readAll(raw); m = SC.migrate(r.obj, rt.now()); } catch (e) { m = null; }
      if (!m) {
        rt.damaged = true;
        try { rt.storage.setItem(KEY + ':damaged', raw); } catch (e) { /* no room for the copy: keep going */ }
        rt.state = blankState(); setMode('local', 'damaged');
        return;
      }
      if (m.newer) { rt.state = blankState(); setMode('memory', 'newer'); return; }
      rt.state = m.state;
      SC.applyTombs(rt.state); // a stale copy of a deleted key left in a part stays deleted
      rt.seen = peek(raw);
      if (r.bad.length) { rt.damaged = true; rt.lostParts = r.bad.slice(); }
      if (r.texts && m.from === SC.SCHEMA) prime(r);
      knowKeys(rt.state);
      if (SC.cmpVer(m.state.writer, rt.version) > 0) { setMode('memory', 'newer'); return; }
      if (r.head) sweep(r.head);
    }
    // What to write: every part whose text differs from what this tab last wrote. force = rebuild every part.
    // stored: the head storage holds now (parsed), so parts it lists that the new head drops are deleted too
    function diff(st, force, stored) {
      var Cd = C(), out = [], k, b, dirty = {}, n = 0, empties = [];
      if (force) freshCache();
      var w = rt.w;
      // a part that was never stored and is empty needs no key (join reads a missing part as empty); when the cache is
      // fresh, storage may still hold an older, non-empty copy of it: that key is removed
      var put = function (nm, t) {
        if (w.parts[nm] === t) return;
        if (!(nm in w.parts) && nm.indexOf('f:') !== 0 && (t === '{}' || t === '[]')) { if (w.fresh && readPart(nm) != null) empties.push(nm); w.parts[nm] = t; return; }
        out.push([nm, t]);
      };
      // items: buckets whose records changed
      for (k in st.items) {
        n++;
        var f = fp(st.items[k]);
        if (w.fp[k] !== f) { w.fp[k] = f; b = w.bkt[k]; if (b == null) b = w.bkt[k] = Cd.bucket('i', k); dirty[b] = 1; }
      }
      if (n !== w.n || force) { for (k in w.fp) if (!(k in st.items)) { dirty[w.bkt[k] != null ? w.bkt[k] : Cd.bucket('i', k)] = 1; delete w.fp[k]; } }
      w.n = n;
      if (force) for (b = 0; b < Cd.NB.i; b++) dirty[b] = 1;
      var groups = {};
      for (b in dirty) groups[b] = {};
      for (k in st.items) { b = w.bkt[k]; if (b == null) b = w.bkt[k] = Cd.bucket('i', k); if (groups[b]) groups[b][k] = Cd.encRec(st.items[k]); }
      for (b in groups) put('i:' + b, JSON.stringify(groups[b]));
      // game and probes: small entries, compared by content
      [['g', st.game], ['p', st.probes]].forEach(function (x) {
        var g = {};
        for (b = 0; b < Cd.NB[x[0]]; b++) g[b] = {};
        for (k in x[1] || {}) g[Cd.bucket(x[0], k)][k] = x[1][k];
        for (b = 0; b < Cd.NB[x[0]]; b++) put(x[0] + ':' + b, JSON.stringify(g[b]));
      });
      // sessions: rows change at the end of a session (or in a merge)
      var ses = st.sessions || [], last = ses[ses.length - 1];
      var sig = ses.length + '|' + (last ? last.id + ':' + last.n + ':' + last.end : '');
      if (force || sig !== w.sesSig) { w.sesSig = sig; put('s', JSON.stringify(ses)); }
      // log: one part per session; a part changes when entries are added, trimmed or patched near its end
      var gl = Cd.groupLog(st.log || []), keep = {};
      gl.order.forEach(function (p) {
        var list = gl.by[p], ls = logSigOf(list);
        keep[p] = 1;
        if (!force && w.logSig[p] === ls) return;
        w.logSig[p] = ls;
        put('l:' + p, JSON.stringify(Cd.encLog(list, p)));
      });
      var gone = empties.slice();
      for (k in w.logSig) if (!keep[k]) { gone.push('l:' + k); delete w.logSig[k]; }
      ((stored && stored.logParts) || []).forEach(function (p) { if (!keep[p] && gone.indexOf('l:' + p) < 0) gone.push('l:' + p); });
      // other owners' top-level fields: one packed part each, written when it changes; the head stays small
      var head = { schema: st.schema, writer: st.writer, rev: st.rev }, fields = [];
      for (k in st) {
        if (k in head || k in PARTED) continue;
        if (Cd.ownPart(k)) { fields.push(k); put('f:' + k, JSON.stringify(st[k] === undefined ? null : st[k])); } else head[k] = st[k];
      }
      for (k in w.parts) if (k.indexOf('f:') === 0 && fields.indexOf(k.slice(2)) < 0) gone.push(k);
      ((stored && stored.fields) || []).forEach(function (f) { if (fields.indexOf(f) < 0 && gone.indexOf('f:' + f) < 0) gone.push('f:' + f); });
      head.fmt = 2; head.logParts = gl.order; head.fields = fields;
      return { writes: out, gone: gone, head: head, logNames: keep };
    }
    function storedSize() { var t = 0; for (var k in rt.w.sizes) t += rt.w.sizes[k]; return t + (rt.w.head ? rt.w.head.length : 0); }
    // Pack the parts to write; the projected stored size after the write.
    function pack(plan) {
      var t = storedSize();
      plan.packed = plan.writes.map(function (x) { var p = C().wrap(x[1]); t += p.length - (rt.w.sizes[x[0]] || 0); return p; });
      plan.gone.forEach(function (nm) { t -= rt.w.sizes[nm] || 0; });
      plan.size = t;
      return plan;
    }
    // Write the parts, then the head (its rev marks a finished save). Throws what setItem throws; `written` collects the
    // parts this attempt wrote. In a quota retry the parts to drop go first, to make room.
    function writeAll(plan, written, dropFirst) {
      if (!plan.packed) pack(plan);
      var drop = function (nm) { try { rt.storage.removeItem(C().partKey(nm)); } catch (e) { /* ignore */ } delete rt.w.parts[nm]; delete rt.w.sizes[nm]; };
      if (dropFirst) { plan.gone.forEach(drop); plan.gone = []; }
      plan.writes.forEach(function (x, i) { rt.storage.setItem(C().partKey(x[0]), plan.packed[i]); if (written) written.push(x[0]); rt.w.parts[x[0]] = x[1]; rt.w.sizes[x[0]] = plan.packed[i].length; });
      var text = serializeHead(plan.head, rt.tab);
      rt.storage.setItem(KEY, text);
      rt.w.head = text;
      plan.gone.forEach(drop);
      rt.w.fresh = false;
      return text;
    }

    // Merge what another tab (or an older writer) stored. Returns false when a newer version wrote it.
    function absorbStored(raw) {
      var other = null;
      try { var r = readAll(raw); var mm = SC.migrate(r.obj, rt.now()); if (mm.newer) { setMode('memory', 'newer'); return false; } other = mm.state; } catch (e) { other = null; }
      if (other) {
        if (SC.cmpVer(other.writer, rt.version) > 0) { setMode('memory', 'newer'); return false; }
        mergeInto(other, !SC.sameImports(rt.state, other)); // the other tab imported a backup, or this one did
      }
      freshCache(); // storage now holds another tab's parts: the next write rebuilds every part from the merged state
      return true;
    }
    // Returns true when the state reached storage.
    function save(why) {
      if (rt.mode !== 'local' || !rt.state) return false;
      var st = rt.state, raw = read();
      if (raw === undefined) { setMode('memory', 'blocked'); return false; }
      noteDeletions(st);
      var head = raw ? peek(raw) : null, force = false, stored = null;
      try { stored = raw ? JSON.parse(raw) : null; } catch (e) { stored = null; }
      if (raw && (!head || !rt.seen || head.rev !== rt.seen.rev || head.by !== rt.seen.by)) {
        if (!absorbStored(raw)) return false;
        force = true;
      }
      st.rev = Math.max(st.rev, head ? head.rev : 0) + 1;
      st.writer = rt.version; st.updated = rt.now();
      var plan = pack(diff(st, force || (rt.w.n < 0 && !rt.w.head), stored));
      if (plan.size > BIG) {
        SC.compact(st, 1); plan = pack(diff(st, true, stored)); rt.warn = 'big'; emit('mode', { mode: rt.mode, reason: rt.reason, warn: 'big' });
      }
      var text, written = [];
      try { text = writeAll(plan, written); }
      catch (e) {
        if (!isQuota(e)) { setMode('memory', 'blocked'); return false; }
        // full storage: shrink histories, then drop every log part the smaller state no longer has (including any this
        // attempt wrote) before writing again
        var oldHead = {};
        try { oldHead = JSON.parse(raw || '{}') || {}; } catch (x) { oldHead = {}; }
        var known = Object.keys(rt.w.parts).concat(written, (oldHead.logParts || []).map(function (p) { return 'l:' + p; }));
        SC.compact(st, 2);
        var retry = diff(st, true, stored);
        retry.gone = known.filter(function (nm, i) { return nm.indexOf('l:') === 0 && !retry.logNames[nm.slice(2)] && known.indexOf(nm) === i; });
        try { text = writeAll(pack(retry), null, true); } catch (e2) { setMode('memory', 'quota'); return false; }
        rt.warn = 'big';
      }
      rt.seen = { rev: st.rev, by: rt.tab };
      rt.size = storedSize();
      emit('saved', { why: why, size: rt.size, parts: plan.writes.length, head: text.length });
      return true;
    }

    // Another tab wrote: merge its state into ours (no write here; our next save carries the union).
    // Only the head matters: another tab writes it last, after its parts.
    function onStorage(ev) {
      if (!ev || !rt.state) return;
      if (ev.key !== null && ev.key !== KEY) return;
      if (ev.key === null || ev.newValue == null) { if (rt.mode === 'local') setMode('memory', 'reset-elsewhere'); return; }
      var head = peek(ev.newValue);
      if (head && rt.seen && head.rev === rt.seen.rev && head.by === rt.seen.by) return;
      try { var hd = JSON.parse(ev.newValue); if (hd && typeof hd.schema === 'number' && hd.schema > SC.SCHEMA) { setMode('memory', 'newer'); return; } } catch (e) { return; }
      if (!absorbStored(ev.newValue)) return;
      if (head) rt.seen = head;
      emit('change', { from: 'tab' });
    }

    var api = {
      init: function (o) {
        o = o || {};
        rt.version = o.version || '0.0.0';
        if (o.now) rt.now = o.now;
        rt.storage = 'storage' in o ? o.storage : probe('localStorage');
        rt.session = 'session' in o ? o.session : probe('sessionStorage');
        if (o.tab) rt.tab = o.tab;
        if (!rt.storage) { rt.state = blankState(); setMode('memory', 'blocked'); }
        else load();
        if (o.listen !== false && typeof window !== 'undefined' && window.addEventListener) window.addEventListener('storage', onStorage);
        return { mode: rt.mode, reason: rt.reason };
      },
      save: save,
      onStorage: onStorage,
      on: function (ev, fn) { (rt.subs[ev] = rt.subs[ev] || []).push(fn); },
      totals: function (now, o) {
        var tz = (o && o.tz != null) ? o.tz : (typeof Date !== 'undefined' ? new Date(now || rt.now()).getTimezoneOffset() : 0);
        return SC.derive(rt.state, now || rt.now(), Object.assign({ tz: tz }, o || {}));
      },
      settings: function () { return rt.state.profile.settings; },
      setSettings: function (patch) {
        var s = rt.state.profile.settings, changed = false;
        for (var k in patch) { var v = SC.fixSetting ? SC.fixSetting(k, patch[k]) : patch[k]; if (SC.OK_SETTINGS[k] && SC.OK_SETTINGS[k](v) && s[k] !== v) { s[k] = v; changed = true; } }
        if (changed) { rt.state.profile.settingsUpd = rt.now(); save('settings'); emit('settings', s); }
        return changed;
      },
      setProfile: function (patch) {
        var p = rt.state.profile;
        ['nickname', 'stage', 'placement'].forEach(function (k) { if (k in patch) p[k] = patch[k]; });
        p.upd = rt.now(); save('profile');
      },
      flag: function (name, keep) { rt.state.flags[name] = rt.now(); if (!keep) save('flag'); },
      hasFlag: function (name) { return typeof rt.state.flags[name] === 'number'; },
      logAnswer: function (entry) {
        var log = rt.state.log;
        log.push(entry);
        if (log.length > SC.LOG_MAX + 100) SC.trimLog(log); // each track keeps its last 2,000 (CONTRACTS-4 §3)
      },
      // Running sessions: state.runs[id]; finalize turns one into a sessions[] row (only with >= 1 answer).
      runPut: function (run) { rt.state.runs[run.id] = run; },
      finalizeRun: function (id) {
        var r = rt.state.runs[id];
        if (!r) return null;
        if (r.ended) return null;
        delete rt.state.runs[id];
        var row = null, now = rt.now();
        if (r.n >= 1) {
          row = { id: r.id, start: r.start, end: r.last || r.start, activeMs: r.activeMs || 0, n: r.n, correct: r.correct || 0, newN: r.newN || 0 };
          // the release that wrote the row (pooled export v2 tells releases apart; the content version stays 0.1.0 for the Cup's seeds)
          var B = typeof window !== 'undefined' ? window.MACHI_BUILD : null;
          if (B && typeof B.release === 'string') row.rel = B.release;
          // a row written earlier for this run (another tab closed it as stale while this tab was paused) takes the
          // run's later counts: more answers, or the same answers with later activity
          var ex = null;
          rt.state.sessions.forEach(function (s) { if (s.id === r.id) ex = s; });
          if (!ex) rt.state.sessions.push(row);
          else if (row.n > (ex.n || 0) || (row.n === (ex.n || 0) && row.end > (ex.end || 0))) {
            row.start = Math.min(ex.start || row.start, row.start); row.activeMs = Math.max(ex.activeMs || 0, row.activeMs);
            assignInPlace(ex, row); row = ex;
          } else row = ex;
        } else rt.state.runs[id] = { id: id, ended: now, last: now, n: 0 }; // tombstone so another tab cannot revive it
        for (var k in rt.state.runs) { var t = rt.state.runs[k]; if (t.ended && now - t.ended > 2 * 86400000) delete rt.state.runs[k]; }
        return row;
      },
      staleRuns: function (now, mineId) {
        var out = [];
        for (var id in rt.state.runs) { var r = rt.state.runs[id]; if (!r.ended && id !== mineId && (now - (r.last || r.start || 0)) > STALE_RUN_MS) out.push(id); }
        return out;
      },
      // sessionStorage mirror of this tab's running session: the run plus the records it touched, and the imports they have met.
      mirror: function (run, keys) {
        if (!rt.session) return false;
        var items = {};
        (keys || []).forEach(function (k) { if (rt.state.items[k]) items[k] = rt.state.items[k]; });
        try { rt.session.setItem(MIRROR, JSON.stringify({ run: run, items: items, imports: SC.importMarks(rt.state) })); return true; } catch (e) { return false; }
      },
      mirrorGet: function () {
        if (!rt.session) return null;
        try { var o = JSON.parse(rt.session.getItem(MIRROR) || 'null'); return o && o.run && typeof o.run.id === 'string' ? o : null; } catch (e) { return null; }
      },
      mirrorClear: function () { if (rt.session) try { rt.session.removeItem(MIRROR); } catch (e) { /* ignore */ } },
      // Fold a mirror back in (records newer than the stored ones win; the run is restored).
      absorb: function (mir) {
        if (!mir || !mir.run) return;
        var part = SC.blank(rt.state.created, rt.state.profile.id, rt.state.writer);
        part.items = mir.items || {}; part.runs = {}; part.runs[mir.run.id] = mir.run;
        part.profile = rt.state.profile; part.updated = 0;
        // written before this device met an import (or after one that never reached storage): its records join instead
        mergeInto(part, SC.importMarks(rt.state).join('|') !== (Array.isArray(mir.imports) ? mir.imports : []).join('|'));
      },
      exportText: function () {
        var o = SC.exportable(rt.state);
        if (M.save && M.save.applyFilters) o = M.save.applyFilters(o, 'backup');
        return JSON.stringify(o);
      },
      // The backup with the Shelf's documents (their text, from the document store; CONTRACTS-4 §3): → Promise<string>.
      // exportText stays the save alone (no document text).
      exportFull: function () {
        var o = SC.exportable(rt.state);
        if (M.save && M.save.applyFilters) o = M.save.applyFilters(o, 'backup');
        var ids = o.mat && o.mat.docs ? Object.keys(o.mat.docs) : [];
        if (!ids.length || !M.docstore || !M.docstore.gather) return Promise.resolve(JSON.stringify(o));
        return M.docstore.gather(ids).then(function (docs) { if (docs && Object.keys(docs).length) o.matDocs = docs; return JSON.stringify(o); },
          function () { return JSON.stringify(o); });
      },
      // A backup joins this state (src/core/store-join.js) and leaves its mark in the flags; the same one again changes
      // nothing (again: true). added: records that are new here; items: the ids of the words, lines and other things that
      // are; joined: records both sides had where the backup's history went in; sessions: sessions that came in.
      importText: function (text) {
        var r = SC.parseImport(text, rt.now());
        if (!r.ok) return r;
        var st = rt.state, mark = SC.importMark(text), again = typeof st.flags[mark] === 'number', n = { added: 0, joined: 0 }, had = {}, items = {}, k, s0 = st.sessions.length, saved = rt.mode === 'local';
        if (!again) {
          for (k in st.items) had[SC.itemOf(k)] = 1;
          n = mergeInto(r.state, true);
          st.flags[mark] = rt.now();
          for (k in st.items) if (!had[SC.itemOf(k)]) items[SC.itemOf(k)] = 1;
          saved = save('import');
          emit('change', { from: 'import' });
        }
        var out = { ok: true, again: again, added: n.added, items: Object.keys(items), joined: n.joined, sessions: Math.max(0, st.sessions.length - s0), dropped: r.dropped, saved: saved };
        // a backup's Shelf documents go back to the document store (async: out.docs resolves to { restored, skipped })
        if (r.docs && M.docstore && M.docstore.restore) { out.docsN = Object.keys(r.docs).length; out.docs = M.docstore.restore(r.docs); }
        return out;
      },
      // Delete everything: every key with the app's prefix (head, parts, orphans, the damaged copy, side keys), then a
      // blank state.
      reset: function () {
        if (rt.storage) {
          var hd = null;
          try { hd = JSON.parse(rt.storage.getItem(KEY) || 'null'); } catch (e) { hd = null; }
          C().allParts(hd).forEach(function (nm) { try { rt.storage.removeItem(C().partKey(nm)); } catch (e) { /* ignore */ } });
          storageKeys(rt.storage).forEach(function (k) { if (k.indexOf(APP) === 0) { try { rt.storage.removeItem(k); } catch (e) { /* ignore */ } } });
          try { rt.storage.removeItem(KEY); } catch (e) { /* ignore */ }
        }
        freshCache();
        api.mirrorClear();
        rt.sideMem = {}; rt.damaged = false; rt.lostParts = [];
        rt.state = blankState(); rt.seen = null; rt.warn = null; knowKeys(rt.state);
        if (rt.storage && rt.mode === 'memory' && rt.reason !== 'blocked') setMode('local', null);
        save('reset'); emit('change', { from: 'reset' });
      },
      side: {
        get: function (name) {
          try { if (rt.storage) return JSON.parse(rt.storage.getItem(SIDE + name) || 'null'); } catch (e) { /* fall through */ }
          return rt.sideMem ? rt.sideMem[name] || null : null;
        },
        set: function (name, value) {
          rt.sideMem = rt.sideMem || {}; rt.sideMem[name] = value;
          try { if (rt.storage) { rt.storage.setItem(SIDE + name, JSON.stringify(value)); return true; } } catch (e) { /* memory only */ }
          return false;
        }
      },
      tab: function () { return rt.tab; },
      size: function () { return rt.size || storedSize(); },
      // The logical state as stored (tests and diagnostics): parts joined, not migrated.
      readStored: function () { var raw = read(); if (raw == null) return null; try { return readAll(raw).obj; } catch (e) { return null; } },
      _rt: rt
    };
    Object.defineProperty(api, 'state', { get: function () { return rt.state; }, enumerable: true });
    Object.defineProperty(api, 'mode', { get: function () { return rt.mode; }, enumerable: true });
    Object.defineProperty(api, 'reason', { get: function () { return rt.reason; }, enumerable: true });
    Object.defineProperty(api, 'warn', { get: function () { return rt.warn; }, enumerable: true });
    Object.defineProperty(api, 'damaged', { get: function () { return rt.damaged; }, enumerable: true });
    if (opts) api.init(opts);
    return api;
  }

  // The logical state stored in a storage object (parts joined, not migrated), or null.
  function readFrom(storage) {
    var raw = null;
    try { raw = storage.getItem(KEY); } catch (e) { return null; }
    if (raw == null) return null;
    try {
      var head = JSON.parse(raw);
      if (!head || head.fmt !== 2) return head;
      return M.storeCodec.join(head, function (name) { var t = storage.getItem(M.storeCodec.partKey(name)); return t == null ? null : JSON.parse(M.storeCodec.unwrap(t)); });
    } catch (e) { return null; }
  }

  var store = create(null);
  store.create = create; store.KEY = KEY; store.MIRROR = MIRROR; store.STALE_RUN_MS = STALE_RUN_MS; store.peek = peek; store.readFrom = readFrom;
  for (var k in SC) if (!(k in store)) store[k] = SC[k];
  M.store = store;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
