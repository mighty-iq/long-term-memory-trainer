// How many new items this session. Beginners 5-8, others 8-12 (scaled to the session length); lowered when
// next-day recall < 70%, raised above 85%, capped by the projected daily review minutes.
(function (M) { 'use strict';
  const DAY = 86400000;
  const params = { beginner: [5, 8], normal: [8, 12], low: 0.70, high: 0.85, minN: 6, perItemDailyMin: 0.12, budgetShare: 0.5,
    secPerReview: 7, nextDayLoH: 12, nextDayHiH: 72, beginnerWords: 40 };
  function target(stats, settings) {
    stats = stats || {}; settings = settings || {};
    const minutes = settings.minutes || 15, sc = minutes / 15;
    const band = stats.beginner ? params.beginner : params.normal;
    const lo = Math.max(2, Math.round(band[0] * sc)), hi = Math.max(lo, Math.round(band[1] * sc));
    let n = Math.round((lo + hi) / 2);
    const r = stats.nextDayRecall;
    if (r != null && (stats.nextDayN || 0) >= params.minN) {
      if (r < params.low) n = r < 0.5 ? Math.max(1, Math.round(lo / 2)) : lo;
      else if (r > params.high) n = hi;
    }
    const budget = minutes * params.budgetShare;
    const cap = Math.floor(Math.max(0, budget - (stats.projMinPerDay || 0)) / params.perItemDailyMin);
    n = Math.min(n, cap);
    if (settings.maxNew != null) n = Math.min(n, settings.maxNew);
    return Math.max(0, n);
  }
  // Expected review minutes per day from the items' stabilities (one review per interval, at least a day apart).
  function projMinPerDay(items, retention) {
    let rev = 0;
    for (const k of Object.keys(items)) {
      const f = items[k].fsrs;
      if (!f) continue;
      rev += 1 / Math.max(1, M.fsrs.interval(f.S, retention));
    }
    return rev * params.secPerReview / 60;
  }
  // Next-day recall: first trial 12-72 h after an item's first exposure.
  function nextDayRecall(state) {
    const seen = new Set(); let ok = 0, n = 0;
    for (const e of state.log || []) {
      const rec = state.items[e.key];
      if (!rec || seen.has(e.key) || e.ex === 'meet') continue;
      const dt = (e.at - rec.first) / 3600000;
      if (dt >= params.nextDayLoH && dt <= params.nextDayHiH) { seen.add(e.key); n++; if (e.correct) ok++; }
    }
    return { recall: n ? ok / n : null, n };
  }
  function stats(state, retention) {
    const items = state.items || {};
    let words = 0;
    for (const k of Object.keys(items)) if (items[k].fsrs && k.indexOf('w:') === 0) words++;
    const nd = nextDayRecall(state);
    return { beginner: words < params.beginnerWords, nextDayRecall: nd.recall, nextDayN: nd.n, projMinPerDay: projMinPerDay(items, retention || 0.85) };
  }
  M.intake = { params, target, stats, projMinPerDay, nextDayRecall };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
