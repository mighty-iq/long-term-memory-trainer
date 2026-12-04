// Save state runtime: the only file that touches localStorage / sessionStorage (CONTRACTS §0, §4).
// Guarded load, forward migration, two-tab merge (storage events + revision counter + writer-tab stamp),
// newer-writer guard, quota handling with a lasting "not saved" state, run-from-memory when storage is blocked,
// a sessionStorage mirror of the running session, and side keys for small extras (playtest data).
(function (M) { 'use strict';
  var SC = M.storeSchema;
  var KEY = 'machi:v1', MIRROR = 'machi:run', SIDE = 'machi:side:', BIG = 2500000, STALE_RUN_MS = 30 * 60000;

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
  // Replace the contents of a live object/array, keeping its identity (engines may hold references).
  function assignInPlace(target, src) {
    if (Array.isArray(target)) { target.length = 0; Array.prototype.push.apply(target, src); return target; }
    for (var k in target) if (!(k in src)) delete target[k];
    for (var j in src) target[j] = src[j];
    return target;
  }

  function create(opts) {
    var rt = { state: null, mode: 'local', reason: null, warn: null, storage: null, session: null, version: '0.0.0',
      now: Date.now, tab: rid(), seen: null, subs: {}, damaged: false, recovered: null };

    function emit(ev, data) { (rt.subs[ev] || []).slice().forEach(function (fn) { try { fn(data); } catch (e) { M.errors && M.errors.add('store-listener', e.message); } }); }
    function setMode(mode, reason) { rt.mode = mode; rt.reason = reason; emit('mode', { mode: mode, reason: reason }); }
    function blankState() { return SC.blank(rt.now(), rid(), rt.version); }

    // Merge another state into the live one in place, so references held by a running session stay valid.
    function mergeInto(other) {
      var live = rt.state, m = SC.merge(live, other), k, rev = Math.max(live.rev || 0, other.rev || 0);
      for (k in m.items) {
        if (live.items[k] === m.items[k]) continue;
        if (live.items[k]) assignInPlace(live.items[k], m.items[k]); else live.items[k] = m.items[k];
      }
      assignInPlace(live.sessions, m.sessions); assignInPlace(live.log, m.log);
      assignInPlace(live.profile, m.profile);
      for (k in m) if (k !== 'items' && k !== 'sessions' && k !== 'log' && k !== 'profile') live[k] = m[k];
      live.rev = rev; // the + 1 comes with the next write
    }

    function read() { try { return rt.storage.getItem(KEY); } catch (e) { return undefined; } }

    function load() {
      var raw = read();
      if (raw === undefined) { rt.state = blankState(); setMode('memory', 'blocked'); return; }
      if (raw === null) { rt.state = blankState(); return; }
      var obj, m;
      try { obj = JSON.parse(raw); m = SC.migrate(obj, rt.now()); } catch (e) { m = null; }
      if (!m) {
        rt.damaged = true;
        try { rt.storage.setItem(KEY + ':damaged', raw); } catch (e) { /* no room for the copy: keep going */ }
        rt.state = blankState(); setMode('local', 'damaged');
        return;
      }
      if (m.newer) { rt.state = blankState(); setMode('memory', 'newer'); return; }
      rt.state = m.state;
      rt.seen = peek(raw);
      if (SC.cmpVer(m.state.writer, rt.version) > 0) setMode('memory', 'newer');
    }

    // Returns true when the state reached storage.
    function save(why) {
      if (rt.mode !== 'local' || !rt.state) return false;
      var st = rt.state, raw = read();
      if (raw === undefined) { setMode('memory', 'blocked'); return false; }
      var head = raw ? peek(raw) : null;
      if (raw && (!head || !rt.seen || head.rev !== rt.seen.rev || head.by !== rt.seen.by)) {
        var other = null;
        try { var mm = SC.migrate(JSON.parse(raw), rt.now()); if (mm.newer) { setMode('memory', 'newer'); return false; } other = mm.state; } catch (e) { other = null; }
        if (other) {
          if (SC.cmpVer(other.writer, rt.version) > 0) { setMode('memory', 'newer'); return false; }
          mergeInto(other);
        }
      }
      st.rev = Math.max(st.rev, head ? head.rev : 0) + 1;
      st.writer = rt.version; st.updated = rt.now();
      var text = serialize(st, rt.tab);
      if (text.length > BIG) { SC.compact(st, 1); text = serialize(st, rt.tab); rt.warn = 'big'; emit('mode', { mode: rt.mode, reason: rt.reason, warn: 'big' }); }
      try { rt.storage.setItem(KEY, text); }
      catch (e) {
        if (!isQuota(e)) { setMode('memory', 'blocked'); return false; }
        SC.compact(st, 2); text = serialize(st, rt.tab);
        try { rt.storage.setItem(KEY, text); } catch (e2) { setMode('memory', 'quota'); return false; }
        rt.warn = 'big';
      }
      rt.seen = { rev: st.rev, by: rt.tab };
      emit('saved', { why: why, size: text.length });
      return true;
    }

    // Another tab wrote: merge its state into ours (no write here; our next save carries the union).
    function onStorage(ev) {
      if (!ev || !rt.state) return;
      if (ev.key !== null && ev.key !== KEY) return;
      if (ev.key === null || ev.newValue == null) { if (rt.mode === 'local') setMode('memory', 'reset-elsewhere'); return; }
      var head = peek(ev.newValue);
      if (head && rt.seen && head.rev === rt.seen.rev && head.by === rt.seen.by) return;
      var other;
      try { var m = SC.migrate(JSON.parse(ev.newValue), rt.now()); if (m.newer) { setMode('memory', 'newer'); return; } other = m.state; }
      catch (e) { return; }
      if (SC.cmpVer(other.writer, rt.version) > 0) { setMode('memory', 'newer'); return; }
      mergeInto(other);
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
        for (var k in patch) if (SC.OK_SETTINGS[k] && SC.OK_SETTINGS[k](patch[k]) && s[k] !== patch[k]) { s[k] = patch[k]; changed = true; }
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
        if (log.length > SC.LOG_MAX + 100) log.splice(0, log.length - SC.LOG_MAX);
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
          if (!rt.state.sessions.some(function (s) { return s.id === r.id; })) rt.state.sessions.push(row);
        } else rt.state.runs[id] = { id: id, ended: now, last: now, n: 0 }; // tombstone so another tab cannot revive it
        for (var k in rt.state.runs) { var t = rt.state.runs[k]; if (t.ended && now - t.ended > 2 * 86400000) delete rt.state.runs[k]; }
        return row;
      },
      staleRuns: function (now, mineId) {
        var out = [];
        for (var id in rt.state.runs) { var r = rt.state.runs[id]; if (!r.ended && id !== mineId && (now - (r.last || r.start || 0)) > STALE_RUN_MS) out.push(id); }
        return out;
      },
      // sessionStorage mirror of this tab's running session: the run plus the records it touched.
      mirror: function (run, keys) {
        if (!rt.session) return false;
        var items = {};
        (keys || []).forEach(function (k) { if (rt.state.items[k]) items[k] = rt.state.items[k]; });
        try { rt.session.setItem(MIRROR, JSON.stringify({ run: run, items: items })); return true; } catch (e) { return false; }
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
        mergeInto(part);
      },
      exportText: function () {
        var o = SC.exportable(rt.state);
        if (M.save && M.save.applyFilters) o = M.save.applyFilters(o, 'backup');
        return JSON.stringify(o);
      },
      importText: function (text) {
        var r = SC.parseImport(text, rt.now());
        if (!r.ok) return r;
        var before = Object.keys(rt.state.items).length;
        mergeInto(r.state);
        var saved = save('import');
        emit('change', { from: 'import' });
        return { ok: true, added: Object.keys(rt.state.items).length - before, dropped: r.dropped, saved: saved };
      },
      reset: function () {
        if (rt.storage) try { rt.storage.removeItem(KEY); } catch (e) { /* ignore */ }
        api.mirrorClear();
        rt.state = blankState(); rt.seen = null; rt.warn = null;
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

  var store = create(null);
  store.create = create; store.KEY = KEY; store.MIRROR = MIRROR; store.STALE_RUN_MS = STALE_RUN_MS; store.peek = peek;
  for (var k in SC) if (!(k in store)) store[k] = SC[k];
  M.store = store;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
