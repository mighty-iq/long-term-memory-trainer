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
      ix = { byCh: {}, byId: {}, kana: content.kana || [], words: content.words || [], hira: [], kata: [] };
      for (const w of ix.words) ix.byId[w.id] = w;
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
    for (const w of ix.words) {
      if (out.length >= size) break;
      if (hasRec(state, w.id, 'mean') || (exclude && exclude.has(w.id))) continue;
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
  M.teach = { params, index, units, isMet, kanaWanted, hiraganaProgress, canIntroduceWord, nextKanaBatch, nextWordBatch };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
