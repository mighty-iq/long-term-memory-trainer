// Facets of an item and the rules that tie them together.
// Item records are keyed '<itemId>#<facet>'. Words: mean, form, listen, read. Kana: kana only.
(function (M) { 'use strict';
  const FACETS = ['mean', 'form', 'listen', 'read', 'kana'];
  const WORD_FACETS = ['mean', 'form', 'listen', 'read'];
  const key = (itemId, facet) => itemId + '#' + facet;
  function parse(k) { const i = k.lastIndexOf('#'); return { itemId: k.slice(0, i), facet: k.slice(i + 1) }; }
  function kindOf(itemId) { return itemId.indexOf('k:') === 0 ? 'kana' : 'word'; }
  function allFacets(itemId) { return kindOf(itemId) === 'kana' ? ['kana'] : WORD_FACETS; }
  // Sibling keys: the other facets of the same item.
  function siblings(k) {
    const p = parse(k);
    return allFacets(p.itemId).filter((f) => f !== p.facet).map((f) => key(p.itemId, f));
  }
  const params = { formOpensAtS: 3, listenOpensAtS: 1, readOpensAtS: 1, siblingGap: 5, creditShare: 0.3 };
  // May this facet of the item start being practised? Production (form) waits for a stable meaning.
  function canOpen(facet, items, itemId) {
    if (facet === 'mean' || facet === 'kana') return true;
    const m = items[key(itemId, 'mean')];
    const S = m && m.fsrs ? m.fsrs.S : 0;
    if (facet === 'form') return S >= params.formOpensAtS;
    if (facet === 'listen') return S >= params.listenOpensAtS;
    if (facet === 'read') return S >= params.readOpensAtS;
    return false;
  }
  // Siblings never within the same block of 5 trials. recent: keys of previous trials, newest last.
  function siblingOk(recent, k) {
    const p = parse(k), n = params.siblingGap - 1;
    for (let i = Math.max(0, recent.length - n); i < recent.length; i++) {
      const q = parse(recent[i]);
      if (q.itemId === p.itemId && q.facet !== p.facet) return false;
    }
    return true;
  }
  // A pass on form gives capped credit to mean: a share of the elapsed time since its last review is forgiven.
  function credit(items, itemId, nowMs) {
    const m = items[key(itemId, 'mean')];
    if (!m || !m.fsrs) return false;
    m.fsrs.last = m.fsrs.last + params.creditShare * Math.max(0, nowMs - m.fsrs.last);
    return true;
  }
  M.facets = { FACETS, WORD_FACETS, key, parse, kindOf, allFacets, siblings, canOpen, siblingOk, credit, params };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
