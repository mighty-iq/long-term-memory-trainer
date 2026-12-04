// "Organic" item state (O1 Q5): reachable directly, from varied contexts, without a hint, and fast.
// rec.succ = [[at, gapDays, ctxId, rtMs, hint], ...]: one entry per day whose first attempt succeeded (last 6), gapDays = time
// since the item-facet was last practised before that attempt; rec.miss = time of the latest miss (session.js).
(function (M) { 'use strict';
  const defaults = { gapDays: 7, contexts: 3, hintFree: 3, rtFactor: 1.5, rtDefault: { tap: 2500, recall: 4000 }, minForMedian: 20 };
  // cfg also takes: type 'tap'|'recall', medianRt (running median of correct RTs on organic items of that type), nOrganic.
  function threshold(cfg) {
    const type = cfg.type === 'recall' ? 'recall' : 'tap';
    if (cfg.medianRt > 0 && (cfg.nOrganic || 0) >= cfg.minForMedian) return cfg.rtFactor * cfg.medianRt;
    return cfg.rtDefault[type];
  }
  function check(rec, cfg) {
    cfg = Object.assign({}, defaults, cfg || {});
    cfg.rtDefault = Object.assign({}, defaults.rtDefault, (cfg && cfg.rtDefault) || {});
    const why = [];
    const succ = (rec && rec.succ) || [];
    if (!succ.length) return { organic: false, why: ['no success yet'] };
    const last = succ[succ.length - 1];
    // a miss newer than the latest success row (session.js sets rec.miss) means the item is not reachable right now
    if (rec && typeof rec.miss === 'number' && rec.miss > last[0]) why.push('missed since its last success');
    if (!(last[1] >= cfg.gapDays)) why.push('last success after a gap of ' + (Math.round(last[1] * 10) / 10) + ' days (< ' + cfg.gapDays + ')');
    const ctxs = new Set(succ.map((s) => s[2]).concat((rec && rec.ctxOk) || []));
    if (ctxs.size < cfg.contexts) why.push('correct in ' + ctxs.size + ' contexts (< ' + cfg.contexts + ')');
    const lastN = succ.slice(-cfg.hintFree);
    if (lastN.length < cfg.hintFree || lastN.some((s) => s[4])) why.push('last ' + cfg.hintFree + ' successes not all hint-free');
    const lim = threshold(cfg), lastTwo = succ.slice(-2);
    if (lastTwo.length < 2 || lastTwo.some((s) => !(s[3] != null && s[3] <= lim))) why.push('last 2 correct RTs not under ' + Math.round(lim) + ' ms');
    return { organic: why.length === 0, why };
  }
  // Running median RT over organic items (for the fluency threshold); items: save items map, keys: optional filter.
  function stats(items, type, cfg) {
    const rts = []; let n = 0;
    for (const k of Object.keys(items)) {
      const r = items[k];
      if (!r.succ || !r.succ.length) continue;
      if (check(r, Object.assign({}, cfg, { type })).organic) { n++; rts.push(r.succ[r.succ.length - 1][3]); }
    }
    rts.sort((a, b) => a - b);
    return { nOrganic: n, medianRt: rts.length ? rts[rts.length >> 1] : null };
  }
  M.organic = { check, stats, defaults };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
