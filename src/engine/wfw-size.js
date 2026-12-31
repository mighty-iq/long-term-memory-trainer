// Word for word, v2.1: his line, the size of a line the player carries over a minute (CONTRACTS-6 §1, §3, §6; PLAN-v2.1
// §3.6). Skeleton: the estimator follows; the interface stays.
(function (M) { 'use strict';
  const params = { start: 9, startHeard: 10, aim: 0.8, ready: 10, keep: 40 };
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const sizes = (state) => { const w = state && state.profile && state.profile.wfw; return isObj(w) && isObj(w.size) ? w.size : {}; };
  const keyOf = (lang, way, by) => lang + '/' + way + (by === 'heard' ? '/heard' : '');
  // line(state, lang) → { way, words, lo, hi, n, ready, heard: { words, lo, hi, n, ready }|null }
  function line(state, lang) {
    const s = sizes(state), way = lang === 'ja' ? (s['ja/type'] ? 'type' : 'tiles') : (s['en/letters'] && s['en/letters'].n || 0) > (s['en/type'] && s['en/type'].n || 0) ? 'letters' : 'type';
    const read = (k, d) => { const x = s[k], L = x && typeof x.L === 'number' ? x.L : d, n = (x && x.n) || 0, sd = (x && x.sd) || 3; return { words: Math.round(L), lo: Math.max(4, Math.round(L - sd)), hi: Math.round(L + sd), n, ready: n >= params.ready }; };
    const h = s[keyOf(lang, way, 'heard')];
    return Object.assign({ way }, read(keyOf(lang, way), params.start), { heard: h && h.n ? read(keyOf(lang, way, 'heard'), params.startHeard) : null });
  }
  M.wfwSize = { params, keyOf, line };
  M.wfw = Object.assign(M.wfw || {}, { line });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
