// Keep this word (PLAN-v1.1 §1G; O2 Q2: a word met first in a story is "offered to the scheduler with one tap"). A new word
// from a story can be kept; it then comes first in the next new-word batch: a normal First meeting, counted against the
// session's new-item quota like any other new word. Un-keeping before then takes it out again.
// State: state.game['keep:<wordId>'] = { at (first kept), st (story id), off (1 = un-kept), upd } — merges by key, newest
// upd wins (store-schema's rule for game keys); an entry stays after the word is learned (the queue skips it then).
// Pure: no DOM, the time comes in.
(function (M) { 'use strict';
  const K = 'keep:';
  const rec = (state, wid) => (state && state.game && state.game[K + wid]) || null;
  const hasItem = (state, wid) => !!(state && state.items && state.items[wid + '#mean']);
  function isKept(state, wid) { const r = rec(state, wid); return !!(r && !r.off); }
  // Kept at time t (a word's First meeting comes after it is kept; the toggle is gone once the word is an item): the word was
  // met in a story and chosen, so the near meter leaves it out of its new-word measures (review N3; src/engine/meters-log.js)
  function wasKept(state, wid, t) { const r = rec(state, wid); return !!(r && !r.off && (typeof r.at !== 'number' || t == null || r.at <= t)); }
  // A word can be kept while it is not yet one of the player's items.
  function canKeep(state, wid) { return !!wid && String(wid).indexOf('w:') === 0 && !hasItem(state, wid); }
  function set(state, wid, on, now, storyId) {
    if (!canKeep(state, wid)) return false;
    state.game = state.game || {};
    const r = Object.assign({}, rec(state, wid) || {});
    if (on) { if (r.at == null || r.off) r.at = now; delete r.off; if (storyId) r.st = storyId; }
    else r.off = 1;
    r.upd = now;
    state.game[K + wid] = r;
    return !r.off;
  }
  function toggle(state, wid, now, storyId) { return set(state, wid, !isKept(state, wid), now, storyId); }
  // Kept words that are not items yet, the earliest kept first (content word records).
  function queue(state, content) {
    const ix = {}, rows = [];
    for (const w of (content && content.words) || []) ix[w.id] = w;
    for (const k in (state && state.game) || {}) {
      if (k.indexOf(K) !== 0) continue;
      const r = state.game[k], wid = k.slice(K.length);
      if (!r || r.off || !ix[wid] || hasItem(state, wid)) continue;
      rows.push([typeof r.at === 'number' ? r.at : 0, wid]);
    }
    rows.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
    return rows.map((x) => ix[x[1]]);
  }
  // M.teach.nextWordBatch takes queue() first (kept words still wait for their kana like any word).
  M.keep = { isKept, wasKept, canKeep, set, toggle, queue };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
