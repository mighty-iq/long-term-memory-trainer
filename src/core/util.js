// Small pure helpers. No DOM, no Date, no Math.random.
(function (M) { 'use strict';
  const DAY = 86400000;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
  const median = (a) => {
    if (!a.length) return NaN;
    const b = a.slice().sort((x, y) => x - y), m = b.length >> 1;
    return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
  };
  const sd = (a) => {
    if (a.length < 2) return NaN;
    const m = mean(a);
    return Math.sqrt(a.reduce((s, x) => s + (x - m) * (x - m), 0) / (a.length - 1));
  };
  // FNV-1a, 32 bit.
  function hash(str) {
    let h = 0x811c9dc5;
    str = String(str);
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }
  function uid(rng) {
    let s = '';
    for (let i = 0; i < 12; i++) s += '0123456789abcdefghijklmnopqrstuvwxyz'[rng.int(36)];
    return s;
  }
  // Local day number. tzOffsetMin follows Date.getTimezoneOffset(): minutes UTC minus local (UTC+9 gives -540).
  function dayIndex(now, tzOffsetMin) { return Math.floor((now - (tzOffsetMin || 0) * 60000) / DAY); }
  const sigmoid = (x) => 1 / (1 + Math.exp(-x));
  function quantile(a, q) {
    if (!a.length) return NaN;
    const b = a.slice().sort((x, y) => x - y), p = (b.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p);
    return b[lo] + (b[hi] - b[lo]) * (p - lo);
  }
  // Short context id: a Scene-shift context id ('<sent>|<font>|<voice>|<place>|<who>') as a 4-character base-36 hash, the
  // form item records and the log keep; ids without '|' are already short and pass through. Two contexts of one item
  // share a short id with probability ~1e-4 (≤ 26 ids per record), which at worst merges two contexts in a count.
  const shortId = (id) => (typeof id === 'string' && id.indexOf('|') >= 0 ? (hash(id) % 1679616).toString(36) : id);
  M.util = { DAY, clamp, mean, median, sd, hash, uid, dayIndex, sigmoid, quantile, shortId };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
