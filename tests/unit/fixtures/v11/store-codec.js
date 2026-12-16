// Stored format 2: the logical save state (CONTRACTS §4) split into parts so that a save writes only what changed, with
// item records and log entries in a compact positional form. src/core/store.js reads and writes the parts; this file is
// pure (no storage, no DOM) and loads in Node.
// Keys: head 'machi:v1' (every top-level field except the parted ones, plus fmt:2 and the list of log parts; written
// last, so its rev marks a finished save); items 'machi:v1:i:<0-63>' (bucket by item id, so every facet of an item
// shares one); game 'machi:v1:g:<0-15>' and probes 'machi:v1:p:<0-7>' (bucket by key); sessions 'machi:v1:s'; log
// 'machi:v1:l:<session id>' (one part per session: entries are appended, old sessions only shrink from the front);
// any other top-level field (added by other owners) 'machi:v1:f:<name>'. The head keeps the small core fields.
// Rounding: S, D, alpha and difficulty to 3 decimals, times to seconds (upd and log times stay in ms), success gaps to 1e-4 day (9 s: a gap 7 s short of the organic 7-day threshold must stay short).
// Storage keeps an item's last 16 ACT-R encounters (memory keeps up to actr.params.maxEnc) and its last 6 successes.
// Fields the codec does not know travel unchanged in a trailing object.
(function (M) { 'use strict';
  var BASE = Date.UTC(2026, 0, 1), BASE_S = BASE / 1000;
  var NB = { i: 64, g: 16, p: 8 }, ENC_KEEP = 16, SUCC_KEEP = 6;
  var PREFIX = 'machi:v1';
  function hash(s) { var h = 0x811c9dc5; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
  function r3(x) { return typeof x === 'number' && isFinite(x) ? Math.round(x * 1e3) / 1e3 : x; }
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function num(x) { return typeof x === 'number' && isFinite(x); }
  function itemIdOf(key) { var i = key.lastIndexOf('#'); return i > 0 ? key.slice(0, i) : key; }
  function bucket(kind, key) { return hash(kind === 'i' ? itemIdOf(key) : key) % NB[kind]; }
  function partKey(name) { return PREFIX + ':' + name; }

  // ---- item records: [fsrs, actr, ctx, ctxOk, succ, first, seen, upd, d, rest] ----
  var REC = { fsrs: 1, actr: 1, ctx: 1, ctxOk: 1, succ: 1, first: 1, seen: 1, upd: 1, d: 1 };
  var FS_KEYS = { S: 1, D: 1, last: 1, reps: 1, lapses: 1 }, AC_KEYS = { alpha: 1, enc: 1 };
  var sec = function (ms) { return num(ms) ? Math.round(ms / 1000 - BASE_S) : null; };
  var unsec = function (s) { return num(s) ? (s + BASE_S) * 1000 : undefined; };
  var onlyKeys = function (o, ks) { for (var k in o) if (!ks[k]) return false; return true; };
  var strList = function (a) { return Array.isArray(a) && a.every(function (x) { return typeof x === 'string' && x && x.indexOf(' ') < 0; }); };
  function encRec(r) {
    var rest = null, put = function (k, v) { (rest = rest || {})[k] = v; };
    Object.keys(r).sort().forEach(function (k) { if (!REC[k]) put(k, r[k]); });
    var f = 0, a = 0, cx = 0, ok = 0, su = 0;
    if (isObj(r.fsrs) && onlyKeys(r.fsrs, FS_KEYS) && num(r.fsrs.S) && num(r.fsrs.last)) f = [r3(r.fsrs.S), r3(r.fsrs.D), sec(r.fsrs.last), r.fsrs.reps | 0, r.fsrs.lapses | 0];
    else if (r.fsrs != null) put('fsrs', r.fsrs);
    if (isObj(r.actr) && onlyKeys(r.actr, AC_KEYS) && Array.isArray(r.actr.enc) && r.actr.enc.every(function (e) { return Array.isArray(e) && num(e[0]) && num(e[1]); })) {
      a = [r3(r.actr.alpha)];
      var prev = null;
      r.actr.enc.slice(-ENC_KEEP).forEach(function (e) { var ts = Math.round(e[0] - BASE_S); a.push(prev == null ? ts : ts - prev, Math.round(e[1] * 1000)); prev = ts; });
    } else if (r.actr != null) put('actr', r.actr);
    if (r.ctx != null) { if (strList(r.ctx)) cx = r.ctx.join(' '); else put('ctx', r.ctx); }
    if (r.ctxOk != null) { if (strList(r.ctxOk)) ok = r.ctxOk.join(' '); else put('ctxOk', r.ctxOk); }
    if (r.succ != null) {
      if (Array.isArray(r.succ) && r.succ.every(function (s) { return Array.isArray(s) && s.length === 5 && num(s[0]) && typeof s[2] === 'string' && s[2].indexOf(' ') < 0; })) {
        su = [];
        r.succ.slice(-SUCC_KEEP).forEach(function (s) { su.push(sec(s[0]), num(s[1]) ? Math.round(s[1] * 1e4) : null, s[2], num(s[3]) ? Math.round(s[3]) : null, s[4] ? 1 : 0); });
      } else put('succ', r.succ);
    }
    // upd keeps its milliseconds: merges pick the newer record by it
    var out = [f, a, cx, ok, su, num(r.first) ? sec(r.first) : null, num(r.seen) ? sec(r.seen) : null, num(r.upd) ? Math.round(r.upd - BASE) : null, num(r.d) ? r3(r.d) : null];
    if (r.first != null && !num(r.first)) put('first', r.first);
    if (r.seen != null && !num(r.seen)) put('seen', r.seen);
    if (r.d != null && !num(r.d)) put('d', r.d);
    if (rest) out.push(sorted(rest));
    return out;
  }
  function sorted(o) { var c = {}; Object.keys(o).sort().forEach(function (k) { c[k] = o[k]; }); return c; }
  function decRec(a) {
    if (!Array.isArray(a)) return isObj(a) ? a : null;
    var r = {}, i;
    if (Array.isArray(a[0])) r.fsrs = { S: a[0][0], D: a[0][1], last: unsec(a[0][2]), reps: a[0][3], lapses: a[0][4] };
    if (Array.isArray(a[1])) {
      var enc = [], t = null;
      for (i = 1; i + 1 < a[1].length; i += 2) { t = t == null ? a[1][i] : t + a[1][i]; enc.push([t + BASE_S, a[1][i + 1] / 1000]); }
      r.actr = { alpha: a[1][0], enc: enc };
    }
    if (typeof a[2] === 'string') r.ctx = a[2] ? a[2].split(' ') : [];
    if (typeof a[3] === 'string') r.ctxOk = a[3] ? a[3].split(' ') : [];
    if (Array.isArray(a[4])) { r.succ = []; for (i = 0; i + 4 < a[4].length; i += 5) r.succ.push([unsec(a[4][i]), a[4][i + 1] == null ? null : a[4][i + 1] / 1e4, a[4][i + 2], a[4][i + 3], a[4][i + 4]]); }
    if (num(a[5])) r.first = unsec(a[5]);
    if (num(a[6])) r.seen = unsec(a[6]);
    if (num(a[7])) r.upd = a[7] + BASE;
    if (num(a[8])) r.d = a[8];
    if (isObj(a[9])) for (var k in a[9]) r[k] = a[9][k];
    return r;
  }

  // ---- log entries: [n|id, dt (ms from the part's first entry), key, ex, phase, fmt, flags, rtMs, rest] ----
  var LOG = { id: 1, at: 1, key: 1, ex: 1, phase: 1, fmt: 1, correct: 1, near: 1, hint: 1, rtMs: 1, fac: 1 };
  // core entries (they carry fac) get these back when absent; the codec drops them when they hold the default
  var LOG_DEF = { dist: 0, diag: null, g: null };
  function sidOf(e) { var m = e && typeof e.id === 'string' ? /^(.+)-(\d+)$/.exec(e.id) : null; return m ? m[1] : null; }
  function logPart(e) { var s = sidOf(e); return s && /^[a-z0-9]{1,40}$/i.test(s) ? s : 'x'; }
  function facOf(key) { var i = typeof key === 'string' ? key.lastIndexOf('#') : -1; return i >= 0 ? key.slice(i + 1) : undefined; }
  function encLog(list, part) {
    var t0 = list.length && num(list[0].at) ? list[0].at : 0, rows = [];
    list.forEach(function (e) {
      var rest = null, put = function (k, v) { (rest = rest || {})[k] = v; };
      var core = e.fac !== undefined && e.fac !== null;
      Object.keys(e).sort().forEach(function (k) { if (!LOG[k] && !(core && k in LOG_DEF && e[k] === LOG_DEF[k])) put(k, e[k]); });
      if (e.fac !== undefined && e.fac !== facOf(e.key)) put('fac', e.fac);
      ['id', 'key', 'ex', 'phase', 'fmt'].forEach(function (f) { if (e[f] === null) put(f, null); }); // a null travels, an absent field stays absent
      var m = part !== 'x' && sidOf(e) === part ? /-(\d+)$/.exec(e.id) : null;
      var flags = (e.correct ? 1 : 0) | (e.near ? 2 : 0) | (e.hint ? 4 : 0);
      ['correct', 'near', 'hint'].forEach(function (b) { if (e[b] != null && typeof e[b] !== 'boolean') put(b, e[b]); });
      var row = [m ? +m[1] : e.id === undefined ? null : e.id, num(e.at) ? e.at - t0 : null, e.key === undefined ? null : e.key, e.ex === undefined ? null : e.ex,
        e.phase === undefined ? null : e.phase, e.fmt === undefined ? null : e.fmt, flags, num(e.rtMs) ? e.rtMs : null];
      if (!num(e.at) && e.at !== undefined) put('at', e.at);
      if (e.rtMs !== undefined && e.rtMs !== null && !num(e.rtMs)) put('rtMs', e.rtMs);
      if (rest) row.push(sorted(rest));
      rows.push(row);
    });
    return { t0: t0, rows: rows };
  }
  function decLog(obj, part) {
    var out = [];
    if (!obj || !Array.isArray(obj.rows)) return out;
    obj.rows.forEach(function (r) {
      if (!Array.isArray(r)) return;
      var e = {};
      if (typeof r[0] === 'number' && part !== 'x') e.id = part + '-' + r[0]; else if (r[0] != null) e.id = r[0];
      if (num(r[1])) e.at = obj.t0 + r[1];
      if (r[2] != null) e.key = r[2];
      var f = facOf(r[2]); if (f !== undefined) e.fac = f;
      if (r[3] != null) e.ex = r[3];
      if (r[4] != null) e.phase = r[4];
      if (r[5] != null) e.fmt = r[5];
      e.correct = !!(r[6] & 1); e.near = !!(r[6] & 2); e.hint = !!(r[6] & 4);
      e.rtMs = num(r[7]) ? r[7] : null;
      if (e.fac !== undefined && e.fac !== null) for (var dk in LOG_DEF) e[dk] = LOG_DEF[dk];
      if (isObj(r[8])) for (var k in r[8]) e[k] = r[8][k];
      out.push(e);
    });
    return out;
  }

  // ---- packing: LZW over UTF-8 bytes, 15-bit codes stored one per UTF-16 unit (code + 32: no control characters and
  // no surrogates, so any storage keeps them); about 3x fewer characters on this data. Parts over 512 characters are
  // stored as '~' + packed text; the head stays plain JSON.
  var LZ_RESET = 256, LZ_FIRST = 257, LZ_MAX = 32767, LZ_OFF = 32;
  function utf8(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    var out = [], i, c;
    for (i = 0; i < str.length; i++) {
      c = str.charCodeAt(i);
      if (c >= 0xd800 && c < 0xdc00 && i + 1 < str.length) { var d = str.charCodeAt(i + 1); if (d >= 0xdc00 && d < 0xe000) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; } }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }
  function fromUtf8(b, n) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(b.subarray ? b.subarray(0, n) : new Uint8Array(b.slice(0, n)));
    var s = '', i = 0, c;
    while (i < n) {
      c = b[i++];
      if (c >= 0xf0) c = ((c & 7) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
      else if (c >= 0xe0) c = ((c & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
      else if (c >= 0xc0) c = ((c & 31) << 6) | (b[i++] & 63);
      s += String.fromCodePoint ? String.fromCodePoint(c) : String.fromCharCode(c);
    }
    return s;
  }
  function chars(codes) { var s = '', i; for (i = 0; i < codes.length; i += 4096) s += String.fromCharCode.apply(null, codes.slice(i, i + 4096)); return s; }
  function pack(str) {
    var b = utf8(str), out = [], dict = new Map(), next = LZ_FIRST, w = -1, i, c, k, code;
    for (i = 0; i < b.length; i++) {
      c = b[i];
      if (w < 0) { w = c; continue; }
      k = w * 256 + c; code = dict.get(k);
      if (code !== undefined) { w = code; continue; }
      out.push(w + LZ_OFF);
      if (next < LZ_MAX) dict.set(k, next++); else { out.push(LZ_RESET + LZ_OFF); dict.clear(); next = LZ_FIRST; }
      w = c;
    }
    if (w >= 0) out.push(w + LZ_OFF);
    return chars(out);
  }
  function unpack(text) {
    var pre = new Int32Array(LZ_MAX + 1), suf = new Uint8Array(LZ_MAX + 1), len = new Int32Array(LZ_MAX + 1);
    var cap = Math.max(1024, text.length * 4), out = new Uint8Array(cap), n = 0, next = LZ_FIRST, prev = -1, i, code, l, j, x, first;
    var grow = function (need) { if (n + need <= cap) return; while (n + need > cap) cap *= 2; var o = new Uint8Array(cap); o.set(out.subarray(0, n)); out = o; };
    for (i = 0; i < text.length; i++) {
      code = text.charCodeAt(i) - LZ_OFF;
      if (code === LZ_RESET) { next = LZ_FIRST; prev = -1; continue; }
      if (code < 0 || code > LZ_MAX) throw new Error('bad packed text');
      var kwk = code >= 256 && code === next && !(len[code] > 0 && code < next);
      if (code >= 256 && code > next) throw new Error('bad packed text');
      if (kwk && prev < 0) throw new Error('bad packed text');
      // write the phrase for code (or prev + first(prev) in the KwKwK case)
      var base = kwk ? prev : code;
      l = base < 256 ? 1 : len[base];
      grow(l + 1);
      x = base; j = n + l - 1;
      while (x >= 256) { out[j--] = suf[x]; x = pre[x]; }
      out[j] = x; first = x;
      n += l;
      if (kwk) { out[n++] = first; }
      if (prev >= 0 && next < LZ_MAX) { pre[next] = prev; suf[next] = first; len[next] = (prev < 256 ? 1 : len[prev]) + 1; next++; }
      prev = code;
    }
    return fromUtf8(out, n);
  }
  function wrap(json) { return json.length > 512 ? '~' + pack(json) : json; }
  function unwrap(text) { return typeof text === 'string' && text.charCodeAt(0) === 126 ? unpack(text.slice(1)) : text; }

  // ---- whole state <-> parts ----
  var PARTED = { items: 1, log: 1, sessions: 1, game: 1, probes: 1 };
  var HEAD = { schema: 1, writer: 1, rev: 1, by: 1, created: 1, updated: 1, profile: 1, flags: 1, runs: 1 };
  var FIELD = /^[A-Za-z0-9_$]{1,40}$/;
  // other top-level fields get their own part when their name is a plain identifier
  function ownPart(k) { return !PARTED[k] && !HEAD[k] && FIELD.test(k); }
  // split(state) -> { head: {...}, parts: { name: value } } (values are plain JSON-able; the head lists the log parts)
  function split(state) {
    var head = {}, parts = {}, k, b, fields = [];
    ['schema', 'writer', 'rev'].forEach(function (x) { head[x] = state[x]; });
    for (k in state) {
      if (PARTED[k] || k in head) continue;
      if (ownPart(k)) { fields.push(k); parts['f:' + k] = state[k]; } else head[k] = state[k];
    }
    for (b = 0; b < NB.i; b++) parts['i:' + b] = {};
    for (k in state.items || {}) parts['i:' + bucket('i', k)][k] = encRec(state.items[k]);
    ['g', 'p'].forEach(function (kind) {
      var src = kind === 'g' ? state.game : state.probes;
      for (b = 0; b < NB[kind]; b++) parts[kind + ':' + b] = {};
      for (k in src || {}) parts[kind + ':' + bucket(kind, k)][k] = src[k];
    });
    parts.s = state.sessions || [];
    var groups = groupLog(state.log || []);
    head.fmt = 2; head.logParts = groups.order; head.fields = fields;
    groups.order.forEach(function (p) { parts['l:' + p] = encLog(groups.by[p], p); });
    return { head: head, parts: parts };
  }
  function groupLog(log) {
    var by = {}, order = [];
    log.forEach(function (e) { var p = logPart(e); if (!by[p]) { by[p] = []; order.push(p); } by[p].push(e); });
    return { by: by, order: order };
  }
  // join(head, getPart(name) -> parsed value | null) -> logical state (raw: run it through migrate/normalise after)
  function join(head, getPart) {
    var st = {}, k, b, v;
    for (k in head) if (k !== 'fmt' && k !== 'logParts' && k !== 'fields') st[k] = head[k];
    (Array.isArray(head.fields) ? head.fields : []).forEach(function (f) { if (FIELD.test(f)) { var x = getPart('f:' + f); if (x !== null) st[f] = x; } });
    st.items = {}; st.game = {}; st.probes = {};
    for (b = 0; b < NB.i; b++) { v = getPart('i:' + b); if (isObj(v)) for (k in v) { var r = decRec(v[k]); if (r) st.items[k] = r; } }
    for (b = 0; b < NB.g; b++) { v = getPart('g:' + b); if (isObj(v)) for (k in v) st.game[k] = v[k]; }
    for (b = 0; b < NB.p; b++) { v = getPart('p:' + b); if (isObj(v)) for (k in v) st.probes[k] = v[k]; }
    v = getPart('s'); st.sessions = Array.isArray(v) ? v : [];
    var log = [];
    (Array.isArray(head.logParts) ? head.logParts : []).forEach(function (p) { log = log.concat(decLog(getPart('l:' + p), p)); });
    log.sort(function (x, y) { return (x.at || 0) - (y.at || 0); });
    st.log = log;
    return st;
  }
  // Every part name a head may own (for reset and cleanup).
  function allParts(head) {
    var out = ['s'], b;
    ['i', 'g', 'p'].forEach(function (kind) { for (b = 0; b < NB[kind]; b++) out.push(kind + ':' + b); });
    ((head && head.logParts) || []).forEach(function (p) { out.push('l:' + p); });
    ((head && head.fields) || []).forEach(function (f) { out.push('f:' + f); });
    return out;
  }

  M.storeCodec = { BASE: BASE, NB: NB, ENC_KEEP: ENC_KEEP, SUCC_KEEP: SUCC_KEEP, PREFIX: PREFIX, hash: hash, bucket: bucket, partKey: partKey, encRec: encRec, decRec: decRec,
    encLog: encLog, decLog: decLog, ownPart: ownPart, HEAD: HEAD, pack: pack, unpack: unpack, wrap: wrap, unwrap: unwrap, logPart: logPart, groupLog: groupLog, split: split, join: join, allParts: allParts, itemIdOf: itemIdOf };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
