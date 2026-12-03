// Seeded random numbers: xmur3 string hash seeding sfc32. Deterministic across platforms.
(function (M) { 'use strict';
  function xmur3(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return (h ^= h >>> 16) >>> 0;
    };
  }
  function sfc32(a, b, c, d) {
    return function () {
      a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
      let t = (a + b) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      d = (d + 1) | 0;
      t = (t + d) | 0;
      c = (c + t) | 0;
      return (t >>> 0) / 4294967296;
    };
  }
  function make(seed) {
    const label = String(seed);
    const g = xmur3(label);
    const raw = sfc32(g(), g(), g(), g());
    for (let i = 0; i < 15; i++) raw();
    const r = {
      seed: label,
      next: raw,
      int(n) { return Math.floor(raw() * n); },
      pick(arr) { return arr[Math.floor(raw() * arr.length)]; },
      shuffle(arr) {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(raw() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
        return a;
      },
      fork(name) { return make(label + '/' + name); }
    };
    return r;
  }
  M.rng = { make };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
