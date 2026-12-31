// Word for word, v2.1: his line, the size of a line the player carries over a minute with four in five right (CONTRACTS-6
// §1, §3, §6; PLAN-v2.1 §3.6). A small Bayesian estimate over the last 40 first recalls: right or wrong (weight .7) and how
// many words were not exact (weight .3), a length slope of .3 logits a word, a scatter of 1 logit between lines, and a
// slow drift so that growth shows. Recomputed from the stored lines each time, so two devices merge by the union of their
// lines. Read lines and heard lines, typed answers, first letters and tiles have a series each. Pure.
//   state.profile.wfw.size = { '<lang>/<way>[/heard]': { L, n, m (misses), sd, at, h: [[at, size, right, share, words, hard]], top } }
(function (M) { 'use strict';
  const params = { slope: 0.3, scatter: 1, drift: 0.2, count: 0.3, keep: 40, ready: 10, gap: [40, 150], gapFirst: 20, lo: 3, step: 0.5, cells: 60,
    prior: { en: [11, 6], ja: [6, 4] }, priorHeard: { en: [10, 5], ja: [5, 3] }, band: [8, 12, 16], start: { en: 9, ja: 6 }, startHeard: { en: 10, ja: 5 }, boost: 1, boostLate: 0.3, calm: 1.3, stride: { en: 4, ja: 2.5 }, min: 5 };
  const LOGIT80 = Math.log(4);
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const sig = (x) => 1 / (1 + Math.exp(-x));
  const GH = [[-2.857, 0.01126], [-1.3556, 0.22208], [0, 0.53333], [1.3556, 0.22208], [2.857, 0.01126]]; // five-point normal quadrature

  // The error rate per word that makes a line of n words with h hard ones right with chance sigmoid(z) (right: every hard
  // word, nine in ten exact)
  const eTab = {};
  function errorRate(z, n, h) {
    const key = n + '/' + h;
    let t = eTab[key];
    if (!t) {
      const c = Math.min(n - h, Math.floor(0.1 * n + 1e-9)), m = n - h;
      const pr = (e) => { let p = Math.pow(1 - e, m), s = p; for (let k = 1; k <= c; k++) { p *= ((m - k + 1) / k) * (e / (1 - e)); s += p; } return s * Math.pow(1 - e, h); };
      t = eTab[key] = [];
      for (let i = 0; i <= 64; i++) { const want = sig(-8 + i * 0.25); let a = 1e-9, b = 1 - 1e-9; for (let q = 0; q < 34; q++) { const x = (a + b) / 2; if (pr(x) > want) a = x; else b = x; } t.push((a + b) / 2); }
    }
    const x = Math.max(0, Math.min(63.999, (z + 8) * 4)), i = Math.floor(x);
    return t[i] + (t[i + 1] - t[i]) * (x - i);
  }
  const binom = (k, n, e) => { let c = 1; for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i; return c * Math.pow(e, k) * Math.pow(1 - e, n - k); };
  const cache = new Map();
  // log-likelihood of one line for every size of the grid
  function likely(size, right, bad, n, h) {
    const key = [size, right ? 1 : 0, bad, n, h].join('/');
    let L = cache.get(key);
    if (L) return L;
    const P = params, k = Math.sqrt(1 + 0.346 * P.scatter * P.scatter);
    L = new Float64Array(P.cells);
    for (let i = 0; i < P.cells; i++) {
      const eta = k * (LOGIT80 - P.slope * (size - (P.lo + i * P.step)));
      let a = 0, b = 0;
      for (const [x, w] of GH) { const z = eta + P.scatter * x, s = sig(z); a += w * (right ? s : 1 - s); b += w * binom(bad, n, errorRate(z, n, h)); }
      L[i] = (1 - P.count) * Math.log(0.01 + 0.98 * a) + P.count * Math.log(0.003 + 0.99 * b);
    }
    if (cache.size > 3000) cache.clear();
    cache.set(key, L);
    return L;
  }
  // estimate(rows, [mean, sd]) → { L, sd }
  function estimate(rows, prior) {
    const P = params, N = P.cells, lp = new Float64Array(N), q = (P.drift * P.drift) / (2 * P.step * P.step), p = new Float64Array(N);
    for (let i = 0; i < N; i++) { const d = (P.lo + i * P.step - prior[0]) / prior[1]; lp[i] = -0.5 * d * d; }
    const norm = () => { let mx = -Infinity; for (let i = 0; i < N; i++) if (lp[i] > mx) mx = lp[i]; for (let i = 0; i < N; i++) p[i] = Math.exp(lp[i] - mx); };
    for (const r of rows) {
      const size = r[1], n = Math.max(3, Math.min(40, r[4] || Math.round(size * 0.85))), h = Math.max(0, Math.min(n, r[5] != null ? r[5] : Math.round(n / 3)));
      norm();
      for (let i = 0; i < N; i++) lp[i] = Math.log(p[i] * (1 - 2 * q) + q * (p[Math.max(0, i - 1)] + p[Math.min(N - 1, i + 1)]) + 1e-300);
      const L = likely(size, !!r[2], Math.max(0, Math.min(n, Math.round((1 - r[3]) * n))), n, h);
      for (let i = 0; i < N; i++) lp[i] += L[i];
    }
    norm();
    let s = 0, m = 0, v = 0;
    for (let i = 0; i < N; i++) { s += p[i]; m += p[i] * (P.lo + i * P.step); }
    m /= s;
    for (let i = 0; i < N; i++) { const d = P.lo + i * P.step - m; v += p[i] * d * d; }
    return { L: m, sd: Math.sqrt(v / s) };
  }

  // ---------- the player's series ----------
  const block = (state) => { const w = state && state.profile && state.profile.wfw; return isObj(w) ? w : null; };
  const sizes = (state) => { const w = block(state); return w && isObj(w.size) ? w.size : {}; };
  const keyOf = (lang, way, by) => lang + '/' + (way || 'type') + (by === 'heard' ? '/heard' : '');
  // Where a series starts: another way of answering the same language, the length band of v2.0, or the default
  function priorOf(state, key) {
    const f = key.split('/'), lang = f[0] === 'ja' ? 'ja' : 'en', heard = f[2] === 'heard', S = sizes(state), w = block(state);
    const other = Object.keys(S).filter((k) => k !== key && k.split('/')[0] === lang && (k.split('/')[2] === 'heard') === heard && isObj(S[k]) && S[k].n >= 5).sort((a, b) => S[b].n - S[a].n)[0];
    if (other) return [S[other].L, 3];
    if (heard) return params.priorHeard[lang];
    const d = w && isObj(w.dims) && isObj(w.dims[lang]) ? w.dims[lang].len : null, had = w && isObj(w.rounds) && Array.isArray(w.rounds[lang]) && w.rounds[lang].length;
    if (had && lang === 'en' && d >= 1 && d <= 3) return [params.band[d - 1], 4];
    return params.prior[lang];
  }
  const startOf = (state, key) => { const p = priorOf(state, key), f = key.split('/'), lang = f[0] === 'ja' ? 'ja' : 'en'; return p === params.prior[lang] ? params.start[lang] : p === params.priorHeard[lang] ? params.startHeard[lang] : p[0]; };
  function read(state, key) {
    const x = sizes(state)[key];
    if (isObj(x) && typeof x.L === 'number') return { L: x.L, sd: typeof x.sd === 'number' ? x.sd : 3, n: x.n || 0, fresh: false };
    return { L: startOf(state, key), sd: priorOf(state, key)[1], n: 0, fresh: true };
  }
  // One first recall: row [at, size, right, share, words, hard]. Returns { L, sd, n }.
  function feed(state, key, row) {
    const w = M.wfw.prof2(state), S = w.size, had = isObj(S[key]) ? S[key] : null, x = had || { L: 0, n: 0, m: 0, sd: 0, at: 0, h: [] };
    const prior = had && x.h.length >= params.keep ? [x.L, 3] : had && Array.isArray(x.p0) ? x.p0 : priorOf(state, key);
    if (!Array.isArray(x.p0)) x.p0 = prior.slice();
    x.h = (Array.isArray(x.h) ? x.h : []).concat([row]).slice(-params.keep);
    x.n = (x.n || 0) + 1; if (!row[2]) x.m = (x.m || 0) + 1;
    const e = estimate(x.h, prior);
    x.L = Math.round(e.L * 100) / 100; x.sd = Math.round(e.sd * 100) / 100; x.at = row[0];
    S[key] = x;
    return { L: x.L, sd: x.sd, n: x.n };
  }
  // After a merge of two histories (h is the union by time): the estimate again
  function refresh(x) {
    if (!isObj(x) || !Array.isArray(x.h) || !x.h.length) return x;
    const e = estimate(x.h, Array.isArray(x.p0) ? x.p0 : [x.L, 4]);
    return Object.assign({}, x, { L: Math.round(e.L * 100) / 100, sd: Math.round(e.sd * 100) / 100, at: x.h[x.h.length - 1][0] });
  }
  // The size the next line should have: his line, a little above it while it is still uncertain (that finds it sooner; from
  // the tenth line on hardly, so that four in five are right)
  function target(state, key) {
    const x = read(state, key), lang = key.split('/')[0] === 'ja' ? 'ja' : 'en';
    if (x.fresh) return { L: x.L, sd: x.sd, n: 0, aim: startOf(state, key) };
    // never more than a step above the longest line that was right (a player finds his size by climbing, not by falling)
    const h = sizes(state)[key].h || [], top = h.reduce((m, r) => (r[2] && r[1] > m ? r[1] : m), 0), cap = (top || params.start[lang]) + params.stride[lang];
    return { L: x.L, sd: x.sd, n: x.n, aim: Math.max(lang === 'ja' ? 3 : params.min, Math.min(cap, x.L + (x.n < params.ready ? params.boost : params.boostLate) * Math.max(0, x.sd - params.calm))) };
  }

  // ---------- in words ----------
  // Words of a typical line of this size (a line of size 16 has about 13 words and 5 hard ones), from the lines themselves
  let wordsAt = null, wordsSig = null;
  function toWords(size, lang) {
    if (lang === 'ja') return Math.round(size);
    const C = M.content, ix = C && C.wfw && M.wfw.index ? M.wfw.index(C) : null;
    if (!ix || !ix.packs) return Math.round(size);
    if (wordsSig !== ix) {
      const sum = {}, n = {};
      for (const id in ix.packs) if (ix.packs[id].lang === 'en') for (const p of ix.packs[id].lines) { const s = p.size; sum[s] = (sum[s] || 0) + p.nWords; n[s] = (n[s] || 0) + 1; }
      wordsAt = (x) => { let a = 0, b = 0; for (const s in sum) { const d = Math.abs(+s - x); if (d <= 2.01) { const k = 1 / (0.5 + d); a += (k * sum[s]); b += k * n[s]; } } return b ? a / b : x; };
      wordsSig = ix;
    }
    return Math.max(3, Math.round(Math.min(size, wordsAt(size))));
  }
  // line(state, lang) → { way, words, lo, hi, n, ready, heard: { words, lo, hi, n, ready }|null }; band: 80 % of the estimate
  const mainWay = (state, lang) => { const w = block(state), m = w && isObj(w.mode) ? w.mode[lang] : null; return m === 'type' || m === 'letters' || m === 'tiles' ? m : null; };
  function line(state, lang) {
    const S = sizes(state), ways = Object.keys(S).filter((k) => k.split('/')[0] === lang && !k.split('/')[2] && isObj(S[k])).sort((a, b) => (S[b].n || 0) - (S[a].n || 0));
    const m = mainWay(state, lang), way = m && S[keyOf(lang, m)] ? m : ways.length ? ways[0].split('/')[1] : m || (lang === 'ja' ? 'tiles' : 'type');
    const say = (key) => { const x = read(state, key); return { words: toWords(x.L, lang), lo: toWords(Math.max(3, x.L - 1.28 * x.sd), lang), hi: toWords(x.L + 1.28 * x.sd, lang), n: x.n, ready: x.n >= params.ready }; };
    const h = S[keyOf(lang, way, 'heard')];
    return Object.assign({ way }, say(keyOf(lang, way)), { heard: isObj(h) && h.n ? say(keyOf(lang, way, 'heard')) : null });
  }

  M.wfwSize = { params, estimate, errorRate, keyOf, read, feed, refresh, target, toWords, mainWay, priorOf };
  M.wfw = Object.assign(M.wfw || {}, { line });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
