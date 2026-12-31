// Word for word, v2.1: when his line stands still (PLAN-v2.1 §6). A stall is his line without growth over at least 15
// lines and three weeks, or clearly fewer lines right after a week than before. Then one thing really changes for a week,
// with its reason: a second look, full typing instead of first letters, one field, or shorter lines that are first asked
// at the last call. Never "keep trying". Pure; writes only profile.wfw.pl = { at, until, act, n, field? }.
(function (M) { 'use strict';
  const DAY = 86400000;
  const params = { lines: 15, days: 21, met: 6, idle: 5 * DAY, gain: 0.5, week: 8, drop: 0.25, lasts: 7 * DAY, rest: 21 * DAY };
  const Z = () => M.wfwSize;
  // Growth of a series over the last three weeks (or more, until 15 lines are in): null while there is too little, and
  // after days away (time without practice is no stall)
  function growth(state, key, now, since) {
    const w = state && state.profile && state.profile.wfw, x = w && w.size && w.size[key], h = x && Array.isArray(x.h) ? x.h : [];
    if (!x || x.n < Z().params.ready + 5) return null;
    const cut = now - params.days * DAY;
    let i = -1;
    for (let k = 0; k < h.length; k++) if (h[k][0] <= cut && h.length - 1 - k >= params.lines) i = k;
    if (i < 5 || h[i][0] < (since || 0) || now - h[h.length - 1][0] > params.idle || new Set(h.slice(i + 1).map((r) => Math.floor(r[0] / DAY))).size < params.met) return null;
    const p0 = Array.isArray(x.p0) ? x.p0 : Z().priorOf(state, key);
    return { from: Z().estimate(h.slice(0, i + 1), p0).L, to: x.L, days: Math.round((now - h[i][0]) / DAY), lines: h.length - 1 - i };
  }
  // The share right after a week, the last eight checks against the eight before; null while there are fewer
  function weeks(state, now, since) {
    const r = [];
    for (const e of (state && state.log) || []) if (e && e.ex === 'wfw' && e.x && (e.x.st === 'week' || e.x.st === 'twin7') && e.x.gp != null && e.at <= now && e.at > (since || 0)) r.push(e.x.ok ? 1 : 0);
    if (r.length < 2 * params.week) return null;
    const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    return { before: mean(r.slice(-2 * params.week, -params.week)), now: mean(r.slice(-params.week)) };
  }
  // check(state, now, { lang, way, content, set }) → the event of a new change, or null
  function check(state, now, o) {
    const w = state.profile && state.profile.wfw;
    if (!w) return null;
    const pl = w.pl || null, since = pl ? pl.at : 0;
    if (pl && now - pl.at < params.rest) return null;
    const key = Z().keyOf(o.lang, o.way), g = growth(state, key, now, since), f = weeks(state, now, since);
    const stuck = !!g && g.to - g.from < params.gain, fell = !!f && f.before - f.now >= params.drop;
    if (!stuck && !fell) return null;
    const words = g ? Z().toWords(g.to, o.lang) : null, why = 'Your line has stayed at about ' + words + ' words for ' + (g && g.days >= 27 ? 'a month' : 'three weeks');
    const field = fell && !stuck ? null : bestField(state, o);
    const acts = fell && !stuck ? ['smaller', 'look2'] : ['look2'].concat(o.way === 'letters' ? ['type'] : [], field ? ['field'] : [], ['smaller']);
    const n = (pl && pl.n) || 0, act = acts[n % acts.length];
    const TEXT = {
      look2: ['A second look for a week', why + ', and a second look shows what the first one missed.'],
      type: ['Every word typed for a week', why + ', and writing the line in full shows which words slip.'],
      field: ['One field for a week: ' + (field ? field.name : ''), why + ', and lines of one field lend each other their words.'],
      smaller: ['Shorter lines and a longer wait for a week', (fell && !stuck ? 'Fewer lines came back whole after a week than before' : why) + ', so new lines are a little shorter and wait for the last call.']
    }[act];
    if (fell && !stuck && act === 'look2') TEXT[1] = 'Fewer lines came back whole after a week than before, and a second look makes the first memory firmer.';
    w.pl = Object.assign({ at: now, until: now + params.lasts, act, n: n + 1 }, act === 'field' ? { field: field.id } : {});
    w.upd = Math.max(w.upd || 0, now);
    return { kind: 'plateau', act, label: TEXT[0], reason: TEXT[1] };
  }
  // The field (of his) with the most unmet lines near his size
  function bestField(state, o) {
    const C = o.content, ix = C ? M.wfw.index(C) : null, L = Z().read(state, Z().keyOf(o.lang, o.way)).L, pick = o.set ? o.set.fields[o.lang] : [];
    let best = null;
    if (ix) for (const id in ix.packs) {
      if (ix.packs[id].lang !== o.lang || id === 'jsent' || id === 'town' || (pick.length && pick.indexOf(id) < 0)) continue;
      const n = ix.packs[id].lines.filter((p) => !(state.items || {})[p.id + '#vb'] && Math.abs(p.size - L) <= 3).length;
      if (n >= 8 && (!best || n > best.n)) best = { id, name: ix.packs[id].name, n };
    }
    return best;
  }
  M.wfwPlateau = { params, growth, weeks, check };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
