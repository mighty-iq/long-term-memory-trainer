// Overheard lines (exercise wfw-over; PLAN-v2 §3, a new bet: incidental verbatim memory, R9 A4). Once in a while a Word
// for word round holds a moment to listen: a townsperson's line is heard once, in passing, with nothing to do. Days later,
// without warning, the round asks what was said; that first ask is the only one ever scored (a second would be practice).
// Hearing earns nothing. Records in profile.wfw.over: { h: { id: heard at }, a: { id: [asked at, % of words exact,
// meaning units kept, of] }, last (the last moment), told (the moment explained once), toldAsk }. Pure.
(function (M) { 'use strict';
  const DAY = 86400000;
  const params = { everyDays: 2, askMinDays: 2, askMaxDays: 21, minLines: 4 };
  function store(w) { w.over = w.over || {}; w.over.h = w.over.h || {}; w.over.a = w.over.a || {}; return w.over; }
  // the next line to overhear: in order, never heard; at most one moment every everyDays, once a few lines are met
  function nextHear(w, ix, now, metLines) {
    const o = store(w);
    if ((metLines || 0) < params.minLines) return null;
    if (typeof o.last === 'number' && now - o.last < params.everyDays * DAY) return null;
    return ((ix && ix.over) || []).find((p) => o.h[p.id] == null) || null;
  }
  // the next ask: a line heard askMinDays to askMaxDays ago and never asked, the earliest heard first
  function nextAsk(w, ix, now) {
    const o = store(w);
    let best = null;
    for (const p of (ix && ix.over) || []) {
      const t = o.h[p.id];
      if (typeof t !== 'number' || o.a[p.id]) continue;
      const d = (now - t) / DAY;
      if (d >= params.askMinDays && d <= params.askMaxDays && (!best || t < o.h[best.id])) best = p;
    }
    return best;
  }
  function heard(w, id, at) { const o = store(w); if (o.h[id] != null) return false; o.h[id] = at; o.last = at; if (!o.told) o.told = at; w.upd = at; return true; }
  // the one scored ask (a second call changes nothing)
  function asked(w, id, at, share, mk, mo) {
    const o = store(w);
    if (o.a[id] || o.h[id] == null) return false;
    o.a[id] = [at, Math.round(Math.max(0, Math.min(1, share || 0)) * 100), mk || 0, mo || 0];
    if (!o.toldAsk) o.toldAsk = at;
    w.upd = at;
    return true;
  }
  M.wfwOver = { params, store, nextHear, nextAsk, heard, asked };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
