// Save-state schema, migrations, merge rules and derived totals (pure: no storage, no DOM; loads in Node).
// The runtime that reads and writes storage is src/core/store.js. Shapes: docs/dev/CONTRACTS.md §4; schema 3 (v2.0,
// districts): CONTRACTS-4 §3 — profile.tracks (the districts a player follows) and state.mat (the Shelf's document
// metadata; their text lives in IndexedDB, src/core/docstore.js). A v1.1 app refuses a schema-3 save (it runs from memory).
(function (M) { 'use strict';
  var SCHEMA = 3, LOG_MAX = 2000, SESS_MAX = 1000, ENC_MAX = 40, SUCC_MAX = 6, DAY = 86400000;
  // v1.1 (CONTRACTS-3 §4): theme night | day | system (legacy auto/dark/light are mapped by fixSetting); sound effects
  // volume, the block melody and vibration on success.
  var DEFAULT_SETTINGS = { minutes: 15, retention: 0.85, split: 'grows', mode: 'guided', theme: 'night', romaji: 'fade', playtest: false, captions: false, momentsInBackup: false, experiments: true,
    sfx: 0.6, melody: true, haptics: true };
  var OK_SETTINGS = {
    minutes: function (v) { return [5, 10, 15, 20].indexOf(v) >= 0; },
    retention: function (v) { return typeof v === 'number' && v >= 0.7 && v <= 0.97; },
    split: function (v) { return typeof v === 'string' && v.length < 20; },
    mode: function (v) { return ['guided', 'calm', 'stories', 'exam', 'free'].indexOf(v) >= 0; },
    theme: function (v) { return v === 'night' || v === 'day' || v === 'system'; },
    romaji: function (v) { return v === 'fade' || v === 'on' || v === 'off'; },
    playtest: function (v) { return typeof v === 'boolean'; },
    captions: function (v) { return typeof v === 'boolean'; },
    momentsInBackup: function (v) { return typeof v === 'boolean'; },
    experiments: function (v) { return typeof v === 'boolean'; },
    sfx: function (v) { return typeof v === 'number' && v >= 0 && v <= 1; },
    melody: function (v) { return typeof v === 'boolean'; },
    haptics: function (v) { return typeof v === 'boolean'; }
  };
  // Values earlier builds stored, mapped to their v1.1 meaning (v1's 'auto' was the untouched default: night).
  var LEGACY = { theme: { auto: 'night', dark: 'night', light: 'day' } };
  function fixSetting(k, v) { return LEGACY[k] && typeof v === 'string' && Object.prototype.hasOwnProperty.call(LEGACY[k], v) ? LEGACY[k][v] : v; }

  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function num(x, d) { return typeof x === 'number' && isFinite(x) ? x : d; }
  // Keys a crafted backup could use to reach an object's prototype: never copied into a state object.
  function okKey(k) { return typeof k === 'string' && k !== '__proto__' && k !== 'constructor' && k !== 'prototype'; }
  // A copy of a map without unsafe keys (game, probes, flags, runs, tombs, profile blocks).
  function safeMap(o) { var out = {}; if (isObj(o)) for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k) && okKey(k)) out[k] = o[k]; return out; }
  // An item record in the shapes the engines rely on (an import or a damaged part may hold anything): repairs what it
  // can, drops what it cannot; returns the number of repairs.
  function repairRec(r) {
    var n = 0, strs = function (a) { return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string'; }) : []; };
    if (r.fsrs != null && !(isObj(r.fsrs) && num(r.fsrs.S, -1) > 0 && num(r.fsrs.D, null) != null && num(r.fsrs.last, null) != null)) { delete r.fsrs; n++; }
    else if (r.fsrs) { r.fsrs.reps = Math.max(0, Math.floor(num(r.fsrs.reps, 1))); r.fsrs.lapses = Math.max(0, Math.floor(num(r.fsrs.lapses, 0))); }
    // a missing list or ACT-R state gets an empty one (the session pushes onto them); a malformed one counts as a repair.
    // Valid parts are left as they are (no copies on an ordinary load).
    ['ctx', 'ctxOk'].forEach(function (f) {
      if (Array.isArray(r[f]) && r[f].every(function (x) { return typeof x === 'string'; })) return;
      if (r[f] !== undefined) n++;
      r[f] = strs(r[f]);
    });
    var rowOk = function (x) { return Array.isArray(x) && num(x[0], null) != null && (x[1] == null || num(x[1], null) != null) && typeof x[2] === 'string' && (x[3] == null || num(x[3], null) != null); };
    if (!(Array.isArray(r.succ) && r.succ.every(rowOk))) {
      if (r.succ !== undefined) n++;
      r.succ = (Array.isArray(r.succ) ? r.succ : []).filter(function (x) { return Array.isArray(x) && num(x[0], null) != null && (x[1] == null || num(x[1], null) != null) && (x[3] == null || num(x[3], null) != null); })
        .map(function (x) { return [x[0], x[1] == null ? null : x[1], typeof x[2] === 'string' ? x[2] : '-', x[3] == null ? null : x[3], x[4] ? 1 : 0]; });
    }
    var a = r.actr, encOk = function (e) { return Array.isArray(e) && num(e[0], null) != null && num(e[1], null) != null; };
    if (!(isObj(a) && num(a.alpha, null) != null && Array.isArray(a.enc) && a.enc.every(encOk))) {
      if (a !== undefined) n++;
      var a0 = M.actr && M.actr.params && num(M.actr.params.alpha0, null) != null ? M.actr.params.alpha0 : 0.3;
      r.actr = { alpha: num(isObj(a) ? a.alpha : null, a0), enc: isObj(a) && Array.isArray(a.enc) ? a.enc.filter(encOk) : [] };
      if (isObj(a)) for (var k in a) if (k !== 'alpha' && k !== 'enc' && okKey(k)) r.actr[k] = a[k];
    }
    ['first', 'seen', 'upd'].forEach(function (f) { if (r[f] !== undefined && num(r[f], null) == null) { delete r[f]; n++; } });
    return n;
  }
  function cmpVer(a, b) {
    var pa = String(a || '0').split(/[.+-]/), pb = String(b || '0').split(/[.+-]/);
    for (var i = 0; i < 3; i++) {
      var x = parseInt(pa[i], 10) || 0, y = parseInt(pb[i], 10) || 0;
      if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }

  function blank(now, id, writer) {
    return {
      schema: SCHEMA, writer: writer || '0.0.0', rev: 0, created: now, updated: now,
      profile: { id: id || 'local', nickname: '', stage: 0, placement: {}, settings: Object.assign({}, DEFAULT_SETTINGS), upd: 0, settingsUpd: 0, tracks: jaTracks(now) },
      items: {}, sessions: [], log: [], game: {}, probes: {}, flags: {}, runs: {}
    };
  }
  // ---------- districts (schema 3, CONTRACTS-4 §3) ----------
  // profile.tracks: { <track id>: { id, added, active, upd } }; Japanese is followed from the save's creation.
  var TRACK_ID = /^[a-z][a-z0-9]{1,7}$/;
  function jaTracks(created) { return { ja: { id: 'ja', added: created, active: true, upd: 0 } }; }
  // A repaired copy of a tracks block (drops what is not a track entry; Japanese is always there). Fields a newer build
  // added to an entry travel unchanged.
  function normTracks(t, created, rep) {
    var out = {}, k;
    if (isObj(t)) for (k in t) {
      if (!Object.prototype.hasOwnProperty.call(t, k)) continue;
      var v = t[k];
      if (!okKey(k) || !TRACK_ID.test(k) || !isObj(v)) { if (rep) rep.dropped++; continue; }
      var e = { id: k, added: num(v.added, created), active: v.active === true || v.active === undefined, upd: num(v.upd, 0) };
      for (var f in v) if (!(f in e) && okKey(f)) e[f] = v[f];
      out[k] = e;
    }
    if (!out.ja) out.ja = jaTracks(created).ja;
    return out;
  }
  // By track id: the entry with the newer upd (tie: the first state's).
  function mergeTracks(a, b) {
    var out = {}, k;
    a = isObj(a) ? a : {}; b = isObj(b) ? b : {};
    for (k in a) if (okKey(k) && isObj(a[k])) out[k] = a[k];
    for (k in b) if (okKey(k) && isObj(b[k])) out[k] = !out[k] || num(b[k].upd, 0) > num(out[k].upd, 0) ? b[k] : out[k];
    return out;
  }
  // state.mat (the Shelf): { docs: { <docId>: { id, title, added, upd, sections, held: [idea ids], learnAll, src } } }:
  // metadata only. A repaired copy (null when there is nothing to keep); fields a newer build added travel unchanged.
  var MAT_SRC = { paste: 1, txt: 1, pdf: 1, docx: 1, starter: 1, md: 1, html: 1 };
  function normMat(m, rep) {
    if (!isObj(m)) return null;
    var out = {}, docs = isObj(m.docs) ? m.docs : {}, k;
    for (k in m) if (k !== 'docs' && okKey(k)) out[k] = m[k];
    out.docs = {};
    for (k in docs) {
      if (!Object.prototype.hasOwnProperty.call(docs, k)) continue;
      var d = docs[k];
      if (!okKey(k) || k.length > 64 || !isObj(d) || num(d.upd, null) == null) { if (rep) rep.dropped++; continue; }
      var e = { id: k, title: typeof d.title === 'string' ? d.title.slice(0, 200) : '', added: num(d.added, d.upd), upd: d.upd,
        sections: Math.max(0, Math.floor(num(d.sections, 0))), held: Array.isArray(d.held) ? d.held.filter(function (x) { return typeof x === 'string'; }) : [],
        learnAll: d.learnAll === true, src: typeof d.src === 'string' && MAT_SRC[d.src] === 1 ? d.src : 'paste' };
      for (var f in d) if (!(f in e) && okKey(f)) e[f] = d[f];
      out.docs[k] = e;
    }
    return out;
  }
  // Documents by id, the newer upd wins (tie: the first state's); other fields from the side with more documents' newest.
  function mergeMat(a, b) {
    if (!isObj(a) && !isObj(b)) return undefined;
    a = isObj(a) ? a : { docs: {} }; b = isObj(b) ? b : { docs: {} };
    var out = {}, k, da = isObj(a.docs) ? a.docs : {}, db = isObj(b.docs) ? b.docs : {};
    for (k in b) if (k !== 'docs' && okKey(k)) out[k] = b[k];
    for (k in a) if (k !== 'docs' && okKey(k)) out[k] = a[k];
    out.docs = {};
    for (k in da) if (okKey(k) && isObj(da[k])) out.docs[k] = da[k];
    for (k in db) if (okKey(k) && isObj(db[k])) out.docs[k] = !out.docs[k] || num(db[k].upd, 0) > num(out.docs[k].upd, 0) ? db[k] : out.docs[k];
    return out;
  }

  // Fill defaults and drop what cannot be used. Returns a new object in the canonical key order; counts drops.
  function normalise(s, now, report) {
    report = report || { dropped: 0 };
    var b = blank(num(s.created, now), null, typeof s.writer === 'string' ? s.writer : '0.0.0');
    b.rev = Math.max(0, Math.floor(num(s.rev, 0)));
    b.updated = num(s.updated, b.created);
    var p = isObj(s.profile) ? s.profile : {};
    b.profile.id = typeof p.id === 'string' && p.id ? p.id.slice(0, 40) : 'local';
    b.profile.nickname = typeof p.nickname === 'string' ? p.nickname.slice(0, 40) : '';
    b.profile.stage = Math.max(0, Math.floor(num(p.stage, 0)));
    b.profile.placement = isObj(p.placement) ? p.placement : {};
    var st = isObj(p.settings) ? p.settings : {};
    for (var k in DEFAULT_SETTINGS) { var sv = fixSetting(k, st[k]); if (sv !== undefined && OK_SETTINGS[k](sv)) b.profile.settings[k] = sv; }
    // settings a newer build added: kept, so an older build that saves does not drop them (plain values only)
    for (var uk in st) if (!(uk in DEFAULT_SETTINGS) && okKey(uk) && Object.prototype.hasOwnProperty.call(st, uk) && (st[uk] === null || typeof st[uk] !== 'object' && typeof st[uk] !== 'function')) b.profile.settings[uk] = st[uk];
    b.profile.upd = num(p.upd, 0); b.profile.settingsUpd = num(p.settingsUpd, 0);
    b.profile.tracks = normTracks(p.tracks, b.created, report);
    for (var pk in p) if (!(pk in b.profile) && okKey(pk)) b.profile[pk] = p[pk]; // engine fields (ladder, elo) survive
    var items = isObj(s.items) ? s.items : {};
    for (var key in items) {
      if (!Object.prototype.hasOwnProperty.call(items, key)) continue;
      var r = items[key];
      if (!isObj(r) || !okKey(key)) { report.dropped++; continue; }
      if (typeof r.upd !== 'number') r.upd = num(r.seen, num(r.first, 0));
      report.dropped += repairRec(r);
      b.items[key] = r;
    }
    var ses = Array.isArray(s.sessions) ? s.sessions : [];
    b.sessions = ses.filter(function (x) { var ok = isObj(x) && typeof x.id === 'string'; if (!ok) report.dropped++; return ok; }).slice(-SESS_MAX);
    var log = Array.isArray(s.log) ? s.log : [];
    b.log = trimLog(log.filter(function (x) { var ok = isObj(x) && typeof x.at === 'number'; if (!ok) report.dropped++; return ok; }));
    b.game = safeMap(s.game);
    if (b.game.v11 !== undefined) { var gv = normV11(b.game.v11, report); if (gv) b.game.v11 = gv; else { delete b.game.v11; report.dropped++; } }
    b.probes = safeMap(s.probes);
    b.flags = safeMap(s.flags);
    var runs = safeMap(s.runs);
    for (var rid in runs) if (isObj(runs[rid]) && typeof runs[rid].id === 'string') b.runs[rid] = runs[rid];
    if (s.tombs !== undefined) { var tb = safeMap(s.tombs); for (var tk in tb) if (num(tb[tk], null) == null || !/^[gpm]:/.test(tk)) delete tb[tk]; if (Object.keys(tb).length) b.tombs = tb; }
    if (s.mat !== undefined) { var mt = normMat(s.mat, report); if (mt) b.mat = mt; else report.dropped++; }
    for (var extra in s) if (!(extra in b) && extra !== 'by' && extra !== 'tombs' && extra !== 'mat' && okKey(extra)) b[extra] = s[extra]; // fields of other owners survive
    return b;
  }

  // Forward migrations: MIGRATIONS[n] turns schema n into n + 1. Schema 0 = an unversioned early save.
  var MIGRATIONS = {
    0: function (s) {
      var out = Object.assign({}, s);
      if (Array.isArray(s.items)) { out.items = {}; s.items.forEach(function (r) { if (isObj(r) && r.key) out.items[r.key] = r; }); }
      if (isObj(s.settings) && !isObj(s.profile)) out.profile = { settings: s.settings };
      delete out.settings; out.schema = 1;
      return out;
    },
    // 1 -> 2: the stored format splits into parts (src/core/store-codec.js); item records keep short context ids
    1: function (s) {
      var out = Object.assign({}, s), short = shortId;
      if (isObj(s.items)) {
        out.items = {};
        for (var k in s.items) {
          var r = s.items[k];
          if (isObj(r)) {
            r = Object.assign({}, r);
            if (Array.isArray(r.ctx)) r.ctx = r.ctx.map(short);
            if (Array.isArray(r.ctxOk)) { var seen = {}; r.ctxOk = r.ctxOk.map(short).filter(function (x) { if (seen[x]) return false; seen[x] = 1; return true; }); }
            if (Array.isArray(r.succ)) r.succ = r.succ.map(function (e) { return Array.isArray(e) ? e.map(function (x, i) { return i === 2 ? short(x) : x; }) : e; });
          }
          out.items[k] = r;
        }
      }
      out.schema = 2;
      return out;
    },
    // 2 -> 3 (v2.0, districts): the player follows Japanese from the save's creation; Japanese fields stay flat and
    // nothing else moves (Japanese ids keep their form, so no record changes)
    2: function (s) {
      var out = Object.assign({}, s), p = isObj(s.profile) ? s.profile : {};
      out.profile = Object.assign({}, p);
      if (!isObj(p.tracks)) out.profile.tracks = jaTracks(num(s.created, 0));
      out.schema = 3;
      return out;
    }
  };
  function shortId(id) {
    if (M.util && M.util.shortId) return M.util.shortId(id);
    if (typeof id !== 'string' || id.indexOf('|') < 0) return id;
    var h = 0x811c9dc5; for (var i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return ((h >>> 0) % 1679616).toString(36);
  }

  // Returns { state, from, newer, dropped }. Throws 'damaged' when the input is not a save.
  function migrate(raw, now) {
    if (!isObj(raw)) throw new Error('damaged');
    var from = raw.schema === undefined ? 0 : raw.schema;
    if (typeof from !== 'number' || from < 0 || Math.floor(from) !== from) throw new Error('damaged');
    if (from > SCHEMA) return { state: null, from: from, newer: true, dropped: 0 };
    var s = raw;
    for (var v = from; v < SCHEMA; v++) s = MIGRATIONS[v](s);
    var rep = { dropped: 0 };
    return { state: normalise(s, now, rep), from: from, newer: false, dropped: rep.dropped };
  }

  // ---------- merge rules (two tabs of one save; an imported backup joins by src/core/store-join.js) ----------
  function newerRec(a, b) {
    var ua = num(a && a.upd, 0), ub = num(b && b.upd, 0);
    if (ub !== ua) return ub > ua ? b : a;
    var ra = a && a.fsrs ? num(a.fsrs.reps, 0) : 0, rb = b && b.fsrs ? num(b.fsrs.reps, 0) : 0;
    return rb > ra ? b : a;
  }
  function mergeMap(a, b) {
    var out = {}, k;
    for (k in a) if (okKey(k)) out[k] = a[k];
    for (k in b) if (okKey(k)) out[k] = (k in out && isObj(out[k]) && isObj(b[k])) ? newerRec(out[k], b[k]) : (k in out ? out[k] : b[k]);
    return out;
  }
  // Tombstones for keys deleted from game and probes ('g:<key>' / 'p:<key>' → time) and for the Shelf's documents
  // ('m:<docId>', state.mat.docs): a positive time is a deletion, a negative one a revival (the key came back at -time).
  // The later event wins; a deletion removes the key from the merged map unless the value is a block with a newer upd (it
  // was changed after the deletion). src/core/store.js writes them.
  function mergeTombs(a, b) {
    var out = {}, k;
    for (k in a) if (okKey(k)) out[k] = a[k];
    for (k in b) if (okKey(k)) { var x = out[k], y = b[k]; if (x === undefined || Math.abs(y) > Math.abs(x) || (Math.abs(y) === Math.abs(x) && y > x)) out[k] = y; }
    return out;
  }
  // A deleted Shelf document takes its item records with it ('mat/<docId>.…' keys not changed after the deletion).
  function applyTombs(st) {
    var t = st.tombs;
    if (!isObj(t)) return st;
    for (var k in t) {
      if (!(t[k] > 0)) continue;
      var c = k.charAt(0), map = c === 'g' ? st.game : c === 'p' ? st.probes : c === 'm' ? (isObj(st.mat) && isObj(st.mat.docs) ? st.mat.docs : null) : null, key = k.slice(2);
      if (c === 'm' && isObj(st.items)) {
        var doc = map && key in map ? map[key] : null;
        if (!(isObj(doc) && typeof doc.upd === 'number' && doc.upd > t[k])) {
          var pre = 'mat/' + key + '.';
          for (var ik in st.items) if (ik.indexOf(pre) === 0 && !(isObj(st.items[ik]) && num(st.items[ik].upd, 0) > t[k])) delete st.items[ik];
        }
      }
      if (!map || !(key in map)) continue;
      var v = map[key];
      if (isObj(v) && typeof v.upd === 'number' && v.upd > t[k]) t[k] = -v.upd; else delete map[key];
    }
    return st;
  }
  function mergeSessions(a, b) {
    var by = {}, order = [];
    a.concat(b).forEach(function (x) {
      var o = by[x.id];
      if (!o) { by[x.id] = x; order.push(x.id); return; }
      if (num(x.n, 0) > num(o.n, 0) || (num(x.n, 0) === num(o.n, 0) && num(x.end, 0) > num(o.end, 0))) by[x.id] = x;
    });
    return order.map(function (id) { return by[id]; }).sort(function (x, y) { return num(x.start, 0) - num(y.start, 0); }).slice(-SESS_MAX);
  }
  // Trial ids from the session engine are '<session id>-<n>', unique across sessions.
  function logId(e) { return e.sid ? e.sid + '|' + e.id : e.id ? 'i|' + e.id : 'x|' + e.at + '|' + e.key; }
  function mergeLog(a, b) {
    var seen = {}, out = [];
    a.concat(b).forEach(function (e) { var id = logId(e); if (!seen[id]) { seen[id] = 1; out.push(e); } });
    out.sort(function (x, y) { return x.at - y.at; });
    return trimLog(out);
  }
  function mergeFlags(a, b) {
    var out = {}, k;
    for (k in a) out[k] = a[k];
    for (k in b) out[k] = (typeof out[k] === 'number' && typeof b[k] === 'number') ? Math.max(out[k], b[k]) : (k in out ? out[k] : b[k]);
    return out;
  }
  function mergeRuns(a, b) {
    var out = {}, k;
    for (k in a) out[k] = a[k];
    for (k in b) {
      var x = out[k], y = b[k];
      if (!x || (y.ended && !x.ended)) out[k] = y;
      else if (x.ended && !y.ended) continue;
      else out[k] = (num(y.last, 0) > num(x.last, 0) || (num(y.last, 0) === num(x.last, 0) && num(y.n, 0) > num(x.n, 0))) ? y : x;
    }
    return out;
  }
  function mergeElo(a, b) {
    var out = {}, k;
    for (k in a) out[k] = a[k];
    for (k in b) out[k] = (isObj(out[k]) && num(out[k].n, 0) >= num(b[k] && b[k].n, 0)) ? out[k] : b[k];
    return out;
  }
  // newerState: the profile of the state with the newer `updated` (engines change ladder/Elo without profile.upd).
  function mergeProfile(a, b, aFirst, newerState) {
    var base = num(b.upd, 0) > num(a.upd, 0) ? b : a;
    var sBase = num(b.settingsUpd, 0) > num(a.settingsUpd, 0) ? b : a;
    var out = { id: aFirst ? a.id : b.id, nickname: base.nickname, stage: base.stage, placement: base.placement,
      settings: Object.assign({}, sBase.settings), upd: Math.max(num(a.upd, 0), num(b.upd, 0)),
      settingsUpd: Math.max(num(a.settingsUpd, 0), num(b.settingsUpd, 0)) };
    if (isObj(a.elo) || isObj(b.elo)) out.elo = mergeElo(isObj(a.elo) ? a.elo : {}, isObj(b.elo) ? b.elo : {});
    if (isObj(a.tracks) || isObj(b.tracks)) out.tracks = mergeTracks(a.tracks, b.tracks);
    var other = newerState === a ? b : a, k;
    for (k in newerState) if (!(k in out)) out[k] = newerState[k];
    for (k in other) if (!(k in out)) out[k] = other[k];
    // blocks that carry their own upd (profile.twins, stakes, flow, ear …): the newer block wins, whichever state is newer
    for (k in out) {
      if (k === 'settings' || k === 'elo' || k === 'tracks') continue;
      var x = a[k], y = b[k];
      if (isObj(x) && isObj(y) && typeof x.upd === 'number' && typeof y.upd === 'number' && x.upd !== y.upd) out[k] = y.upd > x.upd ? y : x;
    }
    // Word for word's settings have an upd of their own (CONTRACTS-6 §3): fields picked in one tab stay when a round goes on
    // in the other; a question that was asked stays asked
    var p = isObj(a.wfw) && isObj(a.wfw.set) ? a.wfw.set : null, q = isObj(b.wfw) && isObj(b.wfw.set) ? b.wfw.set : null;
    if (isObj(out.wfw) && p && q && p !== q) {
      var w = num(q.upd, 0) > num(p.upd, 0) ? q : p, asked = Object.assign({}, p.asked, q.asked);
      for (k in asked) asked[k] = (p.asked && p.asked[k]) || (q.asked && q.asked[k]) ? 1 : 0;
      out.wfw = Object.assign({}, out.wfw, { set: Object.assign({}, w, { asked: asked }) });
    }
    return out;
  }

  // ---------- the game layer's block: state.game.v11 (CONTRACTS-3 §4; src/engine/game.js reads and writes it) ----------
  // { v, upd, pts: { <engine session id>|'v1'|'base': [points, at] }, got|tw|rare: { <item id | pair edge>: t },
  //   quests: { slots: [{ id, kind, target, from, acceptedAt, gap?, scope? }], done: [{ id, kind, at }], gone: { <id>: t } },
  //   cards: { revealed: { <item id>: t } }, wrapArm: { <block id>: 'wrap'|'pause' }, wrapKeys: { <block id>: [day, keys, how] },
  //   wrapOut: { <block id>: [n, ok, how] } (how: 't' ran to its end, 's' cut short, '' or 'x' unknown), wxStart: day|null,
  //   look: { lantern, sky, roof, upd }, seenTabs: t|null }; pts.base = [points, upTo, [folded session ids]]. Totals are
  //   never stored.
  var V11_KINDS = { back: 1, pair: 1, organic: 1, story: 1, meet: 1, carry: 1, hard: 1, open: 1 }, V11_SLOTS = 3, V11_DONE = 200;
  function v11Blank() {
    return { v: 1, upd: 0, pts: {}, got: {}, tw: {}, rare: {}, quests: { slots: [], done: [], gone: {} }, cards: { revealed: {} },
      wrapArm: {}, wrapKeys: {}, wrapOut: {}, wxStart: null, look: { lantern: 'amber', sky: 'plain', roof: 'flat', upd: 0 }, seenTabs: null };
  }
  function timeMap(o, rep) {
    var out = {};
    if (isObj(o)) for (var k in o) { if (!okKey(k) || !Object.prototype.hasOwnProperty.call(o, k)) continue; if (num(o[k], null) != null) out[k] = o[k]; else if (rep) rep.dropped++; }
    return out;
  }
  function okSlot(x) { return isObj(x) && typeof x.id === 'string' && !!x.id && !!V11_KINDS[x.kind] && num(x.target, 0) >= 1 && num(x.from, null) != null; }
  // A repaired copy of a stored block (an import or a damaged part may hold anything), or null when it is not one.
  function normV11(x, rep) {
    if (!isObj(x)) return null;
    var b = v11Blank(), k;
    b.upd = num(x.upd, 0);
    if (isObj(x.pts)) for (k in x.pts) {
      var r = x.pts[k];
      if (okKey(k) && Array.isArray(r) && num(r[0], null) != null && num(r[1], null) != null) { b.pts[k] = [r[0], r[1]]; if (k === 'base' && Array.isArray(r[2])) b.pts[k].push(r[2].filter(function (z) { return typeof z === 'string'; })); }
      else if (rep) rep.dropped++;
    }
    b.got = timeMap(x.got, rep); b.tw = timeMap(x.tw, rep); b.rare = timeMap(x.rare, rep);
    var q = isObj(x.quests) ? x.quests : {};
    b.quests.gone = timeMap(q.gone, rep);
    b.quests.done = (Array.isArray(q.done) ? q.done : []).filter(function (d) { return isObj(d) && typeof d.id === 'string' && num(d.at, null) != null; }).slice(-V11_DONE);
    b.quests.slots = (Array.isArray(q.slots) ? q.slots : []).filter(okSlot).slice(0, V11_SLOTS);
    b.cards.revealed = timeMap(isObj(x.cards) ? x.cards.revealed : null, rep);
    if (isObj(x.wrapArm)) for (k in x.wrapArm) if (okKey(k) && (x.wrapArm[k] === 'wrap' || x.wrapArm[k] === 'pause')) b.wrapArm[k] = x.wrapArm[k];
    if (isObj(x.wrapKeys)) for (k in x.wrapKeys) { var wk = x.wrapKeys[k]; if (okKey(k) && Array.isArray(wk) && num(wk[0], null) != null && Array.isArray(wk[1])) b.wrapKeys[k] = [wk[0], wk[1].filter(function (z) { return typeof z === 'string'; }), typeof wk[2] === 'string' ? wk[2] : '']; }
    if (isObj(x.wrapOut)) for (k in x.wrapOut) { var wo = x.wrapOut[k]; if (okKey(k) && Array.isArray(wo) && num(wo[0], null) != null && num(wo[1], null) != null) b.wrapOut[k] = [wo[0], wo[1], typeof wo[2] === 'string' ? wo[2] : 'x']; }
    b.wxStart = num(x.wxStart, null);
    if (isObj(x.look)) for (k in b.look) if (k === 'upd' ? num(x.look.upd, null) != null : typeof x.look[k] === 'string') b.look[k] = x.look[k];
    b.seenTabs = num(x.seenTabs, null);
    for (k in x) if (!(k in b) && okKey(k)) b[k] = x[k]; // fields a newer build added travel unchanged
    return b;
  }
  function unionBy(a, b, pick) { var out = {}, k; for (k in a) if (okKey(k)) out[k] = a[k]; for (k in b) if (okKey(k)) out[k] = k in out ? pick(out[k], b[k]) : b[k]; return out; }
  function mergeV11(x, y) {
    var a = normV11(x) || v11Blank(), b = normV11(y) || v11Blank(), out = v11Blank(), k;
    var newer = b.upd > a.upd ? b : a, older = newer === a ? b : a;
    out.upd = Math.max(a.upd, b.upd);
    out.pts = unionBy(a.pts, b.pts, function (p, q) { return p[0] >= q[0] ? p : q; });
    if (a.pts.base && b.pts.base) out.pts.base = (b.pts.base[1] > a.pts.base[1] || (b.pts.base[1] === a.pts.base[1] && b.pts.base[0] > a.pts.base[0])) ? b.pts.base : a.pts.base;
    // rows inside the fold leave the ledger: the folded session ids when the base lists them (a row the folding side never
    // held stays), else every row at or before the fold time (bases written before the list existed)
    var bs = out.pts.base, folded = {};
    if (bs && Array.isArray(bs[2])) bs[2].forEach(function (z) { folded[z] = 1; });
    if (bs) for (k in out.pts) if (k !== 'base' && k !== 'v1' && (Array.isArray(bs[2]) ? folded[k] : out.pts[k][1] <= bs[1])) delete out.pts[k];
    out.got = unionBy(a.got, b.got, Math.min); out.tw = unionBy(a.tw, b.tw, Math.min); out.rare = unionBy(a.rare, b.rare, Math.min);
    out.cards.revealed = unionBy(a.cards.revealed, b.cards.revealed, Math.min);
    // quests: a finished or swapped slot stays gone; two tabs that filled the same slot keep one quest per kind
    var gone = unionBy(a.quests.gone, b.quests.gone, Math.max), done = {}, dl = [];
    a.quests.done.concat(b.quests.done).forEach(function (d) { if (!done[d.id]) { done[d.id] = d; dl.push(d); } else if (d.at < done[d.id].at) { dl[dl.indexOf(done[d.id])] = d; done[d.id] = d; } });
    dl.sort(function (p, q) { return p.at - q.at; });
    out.quests.done = dl.slice(-V11_DONE);
    var slots = [], byId = {};
    a.quests.slots.concat(b.quests.slots).forEach(function (s) {
      if (gone[s.id] != null || done[s.id]) return;
      var o = byId[s.id];
      if (!o) { byId[s.id] = s; slots.push(s); } else if (o.acceptedAt == null && s.acceptedAt != null) { slots[slots.indexOf(o)] = s; byId[s.id] = s; }
    });
    slots.sort(function (p, q) { return (p.acceptedAt == null) - (q.acceptedAt == null) || p.from - q.from || (p.id < q.id ? -1 : p.id > q.id ? 1 : 0); });
    var kinds = {};
    slots.forEach(function (s) { if (!kinds[s.kind] && out.quests.slots.length < V11_SLOTS) { kinds[s.kind] = 1; out.quests.slots.push(s); } else gone[s.id] = Math.max(gone[s.id] || 0, out.upd); });
    out.quests.gone = gone;
    // arms come from a hash of the install id and the block id, so tabs agree; on a conflict (an import from another
    // install) the same arm wins in either order
    out.wrapArm = unionBy(a.wrapArm, b.wrapArm, function (p, q) { return p <= q ? p : q; });
    var known = function (h) { return h === 't' || h === 's'; };
    out.wrapOut = unionBy(a.wrapOut, b.wrapOut, function (p, q) { return q[0] > p[0] || (q[0] === p[0] && known(q[2]) && !known(p[2])) ? q : p; });
    var wk = unionBy(a.wrapKeys, b.wrapKeys, function (p, q) { return known(q[2]) && !known(p[2]) ? q : !known(q[2]) && known(p[2]) ? p : q[1].length > p[1].length ? q : p; });
    for (k in wk) if (!out.wrapOut[k]) out.wrapKeys[k] = wk[k];
    out.wxStart = a.wxStart == null ? b.wxStart : b.wxStart == null ? a.wxStart : Math.min(a.wxStart, b.wxStart);
    out.look = b.look.upd > a.look.upd ? b.look : a.look;
    out.seenTabs = a.seenTabs == null ? b.seenTabs : b.seenTabs == null ? a.seenTabs : Math.min(a.seenTabs, b.seenTabs);
    for (k in newer) if (!(k in out)) out[k] = newer[k];
    for (k in older) if (!(k in out)) out[k] = older[k];
    return out;
  }
  function mergeGame(a, b) {
    a = isObj(a) ? a : {}; b = isObj(b) ? b : {};
    var out = mergeMap(a, b);
    if (isObj(a.v11) && isObj(b.v11)) out.v11 = mergeV11(a.v11, b.v11);
    return out;
  }

  // One rule per top-level field; '*' covers fields added later by other owners (the newer `updated` wins). Two tabs only:
  // the rules of an import stand in src/core/store-join.js (RECORD, PROFILE, WFW, GAME, PROBES).
  var RULES = {
    schema: 'current schema (both sides are migrated first)', writer: 'higher version', rev: 'max + 1',
    created: 'min', updated: 'max', profile: 'newer profile.upd (settings: newer settingsUpd; id: older install; tracks: see profile.tracks)',
    'profile.elo': 'per skill, the entry with more answers (n)', 'profile.tracks': 'by track id, the entry with the newer upd (Japanese always present)', 'profile.*': 'other profile fields (ladder…): from the state with the newer updated; a block with its own numeric upd on both sides: the newer upd (Word for word\'s set: its own upd; what was asked stays asked)',
    items: 'by key, newest upd wins (tie: more reps)', sessions: 'union by id (same id: more answers)',
    log: 'union by session id + trial id, by time; each track keeps its last 2,000 (an "I don\'t know" answer: correct false, idk 1)', game: 'by key, newest upd wins (v11: its own rules, game.v11.*)',
    'game.v11.pts': 'by session id, the larger points; base (folded oldest rows): the later fold, rows at or before it dropped', 'game.v11.got|tw|rare|cards.revealed': 'union, the earlier time',
    'game.v11.quests': 'slots by id minus tombstones (gone) and done, one per kind, at most 3 (the rest tombstoned); done by id (union, last 200); gone: union, the later time',
    'game.v11.wrapArm': 'union by block id (a conflict keeps the same arm in either order)', 'game.v11.wrapOut': 'by block id, more outcomes (tie: the one with a known end)', 'game.v11.wrapKeys': 'union, minus blocks with an outcome (the one with a known end wins)', 'game.v11.wxStart': 'the earlier day',
    'game.v11.look': 'the newer upd', 'game.v11.seenTabs': 'the earlier time', 'game.v11.*': 'from the block with the newer upd',
    probes: 'by key, newest upd wins', tombs: 'by key, the later deletion or revival wins; a deletion removes the game, probes or Shelf document key unless its block has a newer upd',
    mat: 'Shelf document metadata: documents by id, the newer upd wins; deletions by tombstone (m:<docId>), which also drops the document\'s item records (mat/<docId>.…) not changed after it', flags: 'by key, max', runs: 'by id; an ended mark wins, else latest activity (tie: more answers); dropped once a session row has its id',
    by: 'stamped by the writing tab, never merged', '*': 'whole field from the state with the newer updated'
  };

  function merge(a, b) {
    var aFirst = num(a.created, 0) <= num(b.created, 0);
    var out = {
      schema: SCHEMA, writer: cmpVer(b.writer, a.writer) > 0 ? b.writer : a.writer,
      rev: Math.max(num(a.rev, 0), num(b.rev, 0)) + 1,
      created: Math.min(num(a.created, 0), num(b.created, 0)), updated: Math.max(num(a.updated, 0), num(b.updated, 0)),
      profile: mergeProfile(a.profile, b.profile, aFirst, num(b.updated, 0) > num(a.updated, 0) ? b.profile : a.profile),
      items: mergeMap(a.items, b.items), sessions: mergeSessions(a.sessions, b.sessions), log: mergeLog(a.log, b.log),
      game: mergeGame(a.game, b.game), probes: mergeMap(a.probes, b.probes), flags: mergeFlags(a.flags, b.flags),
      runs: mergeRuns(a.runs, b.runs)
    };
    var mat = mergeMat(a.mat, b.mat);
    if (mat) out.mat = mat;
    if (isObj(a.tombs) || isObj(b.tombs)) { out.tombs = mergeTombs(isObj(a.tombs) ? a.tombs : {}, isObj(b.tombs) ? b.tombs : {}); applyTombs(out); }
    // A finished run has a session row (or an `ended` mark): a stale copy from another tab must not bring it back.
    out.sessions.forEach(function (x) { delete out.runs[x.id]; });
    var newer = num(b.updated, 0) > num(a.updated, 0) ? b : a, k;
    for (k in a) if (!(k in out) && k !== 'by' && k !== 'tombs' && okKey(k)) out[k] = (k in newer ? newer : a)[k];
    for (k in b) if (!(k in out) && k !== 'by' && k !== 'tombs' && okKey(k)) out[k] = (k in newer ? newer : b)[k];
    return out;
  }

  // ---------- import marks (flags 'import:<length>.<hash>' = time) ----------
  // An imported backup is another history, not another tab: it joins by src/core/store-join.js. Its mark tells the tabs of
  // this browser apart that have met it: two states with the same marks merge as two tabs (merge above), else they join.
  var MARK = 'import:';
  // The mark one backup leaves in the flags: from its text, so two different exports never share one.
  function importMark(text) {
    var s = String(text || '').trim(), h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return MARK + s.length.toString(36) + '.' + (h >>> 0).toString(36);
  }
  function importMarks(st) { return Object.keys((st && st.flags) || {}).filter(function (k) { return k.indexOf(MARK) === 0; }).sort(); }
  // Have both states met the same imports? Only then are they two tabs of one history.
  function sameImports(a, b) { return importMarks(a).join('|') === importMarks(b).join('|'); }

  // ---------- derived totals (always rebuilt from rows, never stored or added) ----------
  function itemOf(key) {
    try { if (M.facets && typeof M.facets.parse === 'function') { var p = M.facets.parse(key); if (p && p.itemId) return p.itemId; } } catch (e) { /* fall back */ }
    var i = Math.max(key.lastIndexOf('|'), key.lastIndexOf('#'), key.lastIndexOf('>'));
    return i > 0 ? key.slice(0, i) : key;
  }
  function dayOf(t, tz) { return Math.floor((t - (tz || 0) * 60000) / DAY); }

  // ---------- tracks (districts, CONTRACTS-4 §2-3) ----------
  // The track of an item id, facet key or log key: '<track>/…' for the other districts, 'ja' without a prefix. Uses the
  // registry (src/engine/track.js) when it is loaded; the handed-out codes are known without it.
  var TRACK_CODES = { wfw: 1, mat: 1 };
  function trackOf(id) {
    if (M.track && typeof M.track.of === 'function') return M.track.of(id);
    if (typeof id !== 'string') return 'ja';
    var i = id.indexOf('/');
    return i > 0 && TRACK_CODES[id.slice(0, i)] === 1 ? id.slice(0, i) : 'ja';
  }
  // The district of a log row or record: trackOf, except Word for word's Japanese passages (facet vb on a Japanese id),
  // which are Word for word's (src/engine/track.js rowOf)
  function rowTrack(key) {
    if (M.track && typeof M.track.rowOf === 'function') return M.track.rowOf(key);
    var t = trackOf(key);
    return t === 'ja' && typeof key === 'string' && key.slice(-3) === '#vb' ? 'wfw' : t;
  }
  function logCap(t) { return M.track && typeof M.track.logMax === 'function' ? M.track.logMax(t) : LOG_MAX; }
  // The log keeps its last entries per track (Japanese 2,000, as in v1.1): drops the oldest entries of a track over its
  // cap, in place, keeping the order. A log of one track is trimmed exactly like v1.1's slice(-2000). keep scales caps.
  function trimLog(log, keep) {
    if (!Array.isArray(log)) return log;
    var cnt = {}, over = false, t, i;
    for (i = 0; i < log.length; i++) { t = rowTrack(log[i] && log[i].key); cnt[t] = (cnt[t] || 0) + 1; }
    var cap = function (x) { return keep != null ? Math.min(keep, logCap(x)) : logCap(x); };
    for (t in cnt) if (cnt[t] > cap(t)) over = true;
    if (!over) return log;
    var drop = {};
    for (t in cnt) drop[t] = Math.max(0, cnt[t] - cap(t));
    var w = 0;
    for (i = 0; i < log.length; i++) { t = rowTrack(log[i] && log[i].key); if (drop[t] > 0) { drop[t]--; continue; } log[w++] = log[i]; }
    log.length = w;
    return log;
  }
  // "Secured": successes on >= 3 later days (PLAN §4), read from the success history.
  function isSecured(rec, tz) {
    if (!rec || !Array.isArray(rec.succ) || typeof rec.first !== 'number') return false;
    var d0 = dayOf(rec.first, tz), days = {};
    rec.succ.forEach(function (s) { if (Array.isArray(s) && typeof s[0] === 'number') { var d = dayOf(s[0], tz); if (d > d0) days[d] = 1; } });
    return Object.keys(days).length >= 3;
  }
  function recall(rec, now) {
    var f = rec && rec.fsrs;
    if (!f || !(f.S > 0) || typeof f.last !== 'number') return null;
    var t = Math.max(0, (now - f.last) / DAY);
    if (M.fsrs && typeof M.fsrs.R === 'function') return M.fsrs.R(t, f.S);
    return Math.pow(1 + (Math.pow(0.9, -1 / 0.1542) - 1) * t / f.S, -0.1542); // FSRS-6 default decay
  }
  // The one rule for "comes back by itself" (results, Town, the windows, the finale, cards): an item counts when any of
  // its facets passes M.organic.check (recall type for form and read, tap otherwise), or its district's own rule when the
  // track defines organic(rec, key). → { <item id>: 1 } (one district's records: opts.track, default Japanese)
  function organicOf(rec, key, opts) {
    if (!isObj(rec)) return false;
    // another district with its own rule (the Shelf: hint-free in three forms, the last after 7+ days, one never seen)
    var trk = trackOf(key), def = trk !== 'ja' && M.track && M.track.get ? M.track.get(trk) : null;
    if (def && typeof def.organic === 'function') { try { return !!def.organic(rec, key); } catch (e) { return false; } }
    if (!M.organic || typeof M.organic.check !== 'function') return false;
    var facet = key.slice(key.lastIndexOf('#') + 1);
    var cfg = Object.assign({ type: facet === 'form' || facet === 'read' ? 'recall' : 'tap' }, (opts && opts.organicCfg) || {});
    try { return !!M.organic.check(rec, cfg).organic; } catch (e) { return false; } // engine absent or record too new
  }
  // Which records a total counts (opts.track: a district's id, '*' for every one; default Japanese, which leaves out Word
  // for word's passages, facet vb, so its totals stay words, kana and grammar).
  function inTrack(key, opts) {
    var t = (opts && opts.track) || 'ja';
    return t === '*' || rowTrack(key) === t;
  }
  function organicIds(state, opts) {
    var out = {}, items = (state && state.items) || {};
    for (var key in items) { if (!inTrack(key, opts)) continue; var it = itemOf(key); if (!out[it] && organicOf(items[key], key, opts)) out[it] = 1; }
    return out;
  }
  function derive(state, now, opts) {
    opts = opts || {};
    var target = num(opts.retention, num(state.profile && state.profile.settings && state.profile.settings.retention, 0.85));
    var met = {}, secured = {}, organic = {}, due = 0, facets = 0;
    var items = state.items || {};
    for (var key in items) {
      var rec = items[key];
      if (!isObj(rec) || !inTrack(key, opts)) continue;
      var it = itemOf(key);
      facets++;
      met[it] = 1;
      if (isSecured(rec, opts.tz)) secured[it] = 1;
      if (!organic[it] && organicOf(rec, key, opts)) organic[it] = 1;
      var r = recall(rec, now);
      // due as the session sees it: predicted recall under the target, or learned once on an earlier day
      if (r != null && (r < target || (rec.fsrs.reps === 1 && dayOf(rec.fsrs.last, opts.tz) < dayOf(now, opts.tz)))) due++;
    }
    var answers = 0;
    (state.sessions || []).forEach(function (s) { answers += num(s.n, 0); });
    return { met: Object.keys(met).length, secured: Object.keys(secured).length, organic: Object.keys(organic).length,
      due: due, facets: facets, sessions: (state.sessions || []).length, answers: answers };
  }

  // Shrink records when storage runs short (level 1 early, level 2 when a write fails).
  function compact(state, level) {
    var logKeep = level >= 2 ? 300 : 1000, encKeep = level >= 2 ? 20 : ENC_MAX;
    if (state.log.length > logKeep) trimLog(state.log, logKeep); // per track: each keeps its newest logKeep entries
    if (level >= 2 && state.sessions.length > 300) state.sessions.splice(0, state.sessions.length - 300);
    for (var k in state.items) {
      var r = state.items[k];
      if (r && r.actr && Array.isArray(r.actr.enc) && r.actr.enc.length > encKeep) r.actr.enc = r.actr.enc.slice(-encKeep);
      if (r && Array.isArray(r.succ) && r.succ.length > SUCC_MAX) r.succ = r.succ.slice(-SUCC_MAX);
    }
    return state;
  }

  // Backup copy: everything stored, minus per-tab runs. Private free text (Moments) is stripped by the export filters
  // (M.save.applyFilters, src/core/save.js), which see the player's "include my Moments notes" switch.
  // The Shelf's document text is never part of the save: a backup with documents carries them as matDocs, added by
  // M.store.exportFull from the document store (src/core/docstore.js).
  function exportable(state) {
    var o = JSON.parse(JSON.stringify(state));
    delete o.runs; delete o.by; delete o.matDocs;
    return o;
  }

  // Validate a backup text. Returns { ok, state?, why?, dropped?, docs? }: docs are the backup's Shelf documents
  // ({ <docId>: doc }) for the document store, taken out of the state so that their text never enters the save.
  function parseImport(text, now) {
    var raw;
    try { raw = JSON.parse(String(text || '').trim()); } catch (e) { return { ok: false, why: 'not-json' }; }
    if (!isObj(raw)) return { ok: false, why: 'not-machi' };
    var docs = isObj(raw.matDocs) ? raw.matDocs : null;
    if ('matDocs' in raw) { raw = Object.assign({}, raw); delete raw.matDocs; }
    if (!isObj(raw.items) && !Array.isArray(raw.items) && !isObj(raw.profile)) return { ok: false, why: 'not-machi' };
    var m;
    try { m = migrate(raw, now); } catch (e) { return { ok: false, why: 'damaged' }; }
    if (m.newer) return { ok: false, why: 'newer' };
    return { ok: true, state: m.state, dropped: m.dropped, from: m.from, docs: docs };
  }

  M.storeSchema = { SCHEMA: SCHEMA, LOG_MAX: LOG_MAX, DEFAULT_SETTINGS: DEFAULT_SETTINGS, OK_SETTINGS: OK_SETTINGS, RULES: RULES, okKey: okKey, repairRec: repairRec, applyTombs: applyTombs,
    fixSetting: fixSetting, v11Blank: v11Blank, normV11: normV11, mergeV11: mergeV11, mergeGame: mergeGame, organicIds: organicIds, organicOf: organicOf,
    MIGRATIONS: MIGRATIONS, blank: blank, normalise: normalise, migrate: migrate, merge: merge, derive: derive, compact: compact,
    exportable: exportable, parseImport: parseImport, importMark: importMark, importMarks: importMarks, sameImports: sameImports, cmpVer: cmpVer, itemOf: itemOf, isSecured: isSecured, logId: logId, isObj: isObj,
    trackOf: trackOf, rowTrack: rowTrack, trimLog: trimLog, inTrack: inTrack, normTracks: normTracks, mergeTracks: mergeTracks, normMat: normMat, mergeMat: mergeMat, jaTracks: jaTracks };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
