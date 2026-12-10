// Teaching order: which kana and words may be introduced next.
// Hiragana by rows (blocked, <= 5 per set), katakana after >= 50% of hiragana has S >= 1 day (or at once for readers),
// words once all their kana have been met, never two members of the same `set` in a batch, <= 2 per set per session.
(function (M) { 'use strict';
  const F = () => M.facets;
  const params = { hiraganaShare: 0.5, hiraganaS: 1, maxPerSet: 2, rowMax: 5, small: 'ゃゅょャュョぁぃぅぇぉァィゥェォ' };
  const cache = new WeakMap();
  function index(content) {
    let ix = cache.get(content);
    if (!ix) {
      ix = { byCh: {}, byId: {}, kana: content.kana || [], words: content.words || [], grammar: content.grammar || [], hira: [], kata: [] };
      for (const w of ix.words) ix.byId[w.id] = w;
      for (const g of ix.grammar) ix.byId[g.id] = g;
      for (const k of ix.kana) { ix.byId[k.id] = k; ix.byCh[k.script + k.ch] = k; (k.script === 'h' ? ix.hira : ix.kata).push(k); }
      cache.set(content, ix);
    }
    return ix;
  }
  const scriptOf = (c) => (/[ァ-ヺ]/.test(c) ? 'k' : /[ぁ-ゖ]/.test(c) ? 'h' : null);
  // Kana items (ids) a reading is made of: digraphs count as one item when the content has them.
  function units(str, content) {
    const ix = index(content), out = [];
    const chars = Array.from(str);
    for (let i = 0; i < chars.length; i++) {
      const sc = scriptOf(chars[i]);
      if (!sc) continue;
      if (i + 1 < chars.length && params.small.indexOf(chars[i + 1]) >= 0 && ix.byCh[sc + chars[i] + chars[i + 1]]) { out.push(ix.byCh[sc + chars[i] + chars[i + 1]]); i++; continue; }
      const k = ix.byCh[sc + chars[i]];
      if (k) out.push(k);
    }
    return out;
  }
  const hasRec = (state, id, facet) => !!state.items[F().key(id, facet)];
  function isMet(state, k) {
    if (k.kind === 'small') return true; // っ, ッ, ー have no sound of their own: taught through words
    const pl = (state.profile && state.profile.placement) || {};
    if (pl.kana === true) return true;
    if (k.script === 'h' && ((state.profile && state.profile.stage) || 0) >= 1) return true;
    return hasRec(state, k.id, 'kana');
  }
  function hiraganaProgress(state, content) {
    const ix = index(content);
    if (!ix.hira.length) return 1;
    let n = 0;
    for (const k of ix.hira) { const r = state.items[F().key(k.id, 'kana')]; if (r && r.fsrs && r.fsrs.reps >= 2 && r.fsrs.S >= params.hiraganaS) n++; }
    return n / ix.hira.length;
  }
  // Which scripts are being taught now.
  function kanaWanted(state, content) {
    const pl = (state.profile && state.profile.placement) || {};
    if (pl.kana === true) return { h: false, k: false };
    const stage = (state.profile && state.profile.stage) || 0;
    return { h: stage === 0, k: stage >= 1 || hiraganaProgress(state, content) >= params.hiraganaShare };
  }
  function canIntroduceWord(state, content, w) {
    const us = units(w.kana, content);
    for (const k of us) if (!isMet(state, k)) return false;
    return true;
  }
  // Next set of kana from the current row of one script: unmet items of one row/kind, up to 5, in batches of 3-4.
  function nextKanaBatch(state, content, size, exclude, prefer) {
    const ix = index(content), w = kanaWanted(state, content);
    for (const sc of (prefer === 'k' ? ['k', 'h'] : ['h', 'k'])) {
      if (!w[sc]) continue;
      const list = sc === 'h' ? ix.hira : ix.kata;
      const open = list.filter((k) => k.kind !== 'small' && !hasRec(state, k.id, 'kana') && !(exclude && exclude.has(k.id)));
      if (!open.length) continue;
      const g = open[0], row = open.filter((k) => k.row === g.row && k.kind === g.kind).slice(0, params.rowMax);
      const take = row.length > 4 ? (row.length === 5 ? 3 : 4) : row.length;
      return row.slice(0, Math.min(take, size || 4));
    }
    return [];
  }
  // sess: { setCount:{set:n}, lastSet }
  function nextWordBatch(state, content, size, sess, exclude) {
    const ix = index(content), out = [], sets = new Set();
    // words the player kept from a story come first (src/engine/keep.js, PLAN-v1.1 §1G), under the rules every new word
    // follows: they wait for their kana, one word per semantic set in a batch, at most maxPerSet of a set in a session, not
    // the set the last batch ended on, no twin of a word already in the batch (review D1); the others wait for a later batch
    for (const w of (M.keep && M.keep.queue ? M.keep.queue(state, content) : [])) {
      if (out.length >= size) break;
      if (exclude && exclude.has(w.id)) continue;
      if (w.set) {
        if (sets.has(w.set) || (sess.setCount[w.set] || 0) >= params.maxPerSet) continue;
        if (!out.length && sess.lastSet === w.set) continue;
      }
      if (out.some((o) => o.twins && o.twins.indexOf(w.id) >= 0)) continue;
      if (canIntroduceWord(state, content, w)) { out.push(w); if (w.set) sets.add(w.set); }
    }
    for (const w of ix.words) {
      if (out.length >= size) break;
      if (hasRec(state, w.id, 'mean') || (exclude && exclude.has(w.id)) || out.some((o) => o.id === w.id)) continue;
      if (w.set) {
        if (sets.has(w.set) || (sess.setCount[w.set] || 0) >= params.maxPerSet) continue;
        if (!out.length && sess.lastSet === w.set) continue;
      }
      if (out.some((o) => o.twins && o.twins.indexOf(w.id) >= 0)) continue;
      if (!canIntroduceWord(state, content, w)) continue;
      out.push(w); if (w.set) sets.add(w.set);
    }
    return out;
  }
  // Placed players (profile.placement.start = a position in the teaching order): words before it come as quick recall checks, not
  // First meetings (right: a normal record; wrong: the session teaches it). Words that need unmet kana wait as usual.
  function nextCheckBatch(state, content, size, exclude) {
    const pl = (state.profile && state.profile.placement) || {}, start = pl.start | 0;
    if (!(start > 0)) return [];
    const ix = index(content), out = [];
    for (let i = 0; i < ix.words.length && i < start && out.length < size; i++) {
      const w = ix.words[i];
      if (hasRec(state, w.id, 'mean') || (exclude && exclude.has(w.id)) || !canIntroduceWord(state, content, w)) continue;
      out.push(w);
    }
    return out;
  }
  // Grammar points open by rank once enough words are known for their stage, never more than `young` points still new at once.
  // Literal points (は, ます …) also wait for the kana they are written with. size <= 2: a batch teaches one or two points.
  const gparams = { words: { 1: 6, 2: 25, 3: 60, 4: 110, 5: 170 }, young: 3, youngS: 2 };
  const literal = (g) => String(g.name || '').replace(/[〜~]/g, '').split(/[\s/（(]/)[0].replace(/[^぀-ヿ一-鿿]/g, '');
  function nextGrammarBatch(state, content, size, exclude) {
    const ix = index(content), items = state.items || {};
    let words = 0, young = 0;
    for (const k of Object.keys(items)) {
      const p = F().parse(k);
      if (p.facet !== 'mean') continue;
      if (p.itemId.indexOf('g:') === 0) { const r = items[k]; if (!r.fsrs || r.fsrs.S < gparams.youngS) young++; }
      else if (p.itemId.indexOf('w:') === 0) words++;
    }
    if (young >= gparams.young) return [];
    const out = [];
    for (const g of ix.grammar) {
      if (out.length >= Math.min(size || 2, 2)) break;
      if (hasRec(state, g.id, 'mean') || (exclude && exclude.has(g.id))) continue;
      if (words < (gparams.words[g.stage] || 999)) break; // later ranks need at least as many words
      const lit = literal(g), kana = lit.replace(/[^぀-ヿー]/g, '');
      if (kana && !units(kana, content).every((k) => isMet(state, k))) continue;
      if (!(g.examples || []).length) continue;
      if (young + out.length >= gparams.young) break;
      out.push(g);
    }
    return out;
  }
  M.teach = { gparams, literal, nextGrammarBatch, params, index, units, isMet, kanaWanted, hiraganaProgress, canIntroduceWord, nextKanaBatch, nextWordBatch, nextCheckBatch };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
