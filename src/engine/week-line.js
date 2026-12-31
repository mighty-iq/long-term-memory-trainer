// The line of the week (v2.1; PLAN-v2.1 §7): one heavy line, the same for everyone in an ISO week, from a fixed list of 52,
// no server. The player takes it on Play (state.profile.wfw.week = { wk, id, at }); the next rehearsal shows it (the round
// asks wanted(state)), and from then on it is a line like any other: its record says how far it came. Pure.
(function (M) { 'use strict';
  // twelve fields in turn, 15 to 19 words, three weight marks or more; the order never changes (a week keeps its line)
  const IDS = ('law01 med06 phys08 math01 phil02 hist07 wild02 sea02 craft01 code04 old07 odd06 law06 med09 phys10 math08 phil06 hist09 wild04 sea07 craft05 code06 old11 odd10 law10 med11 ' +
    'phys12 math10 phil09 hist11 wild07 sea09 craft08 code08 old13 odd12 law12 med13 phys14 math12 phil11 hist13 wild09 sea11 craft10 code10 old15 odd15 law14 med15 phys16 math16').split(' ');
  const weekOf = (now) => M.cup.week(now);
  const idOf = (wk) => 'wfw/' + IDS[(Number(String(wk).slice(-2)) - 1) % IDS.length];
  const rec = (state, id) => (state && state.items && state.items[id + '#vb']) || null;
  // of(state, content, now) → { wk, id, p, taken, met, best } or null when the line is not in this build
  function of(state, content, now) {
    const wk = weekOf(now), id = idOf(wk), p = M.wfw.passage(content, id), w = state && state.profile && state.profile.wfw, r = rec(state, id);
    if (!p) return null;
    return { wk, id, p, taken: !r && !!(w && w.week && w.week.id === id), met: !!r, best: r ? M.wfw.bestOf(r, 0) : 0 };
  }
  function take(state, now) {
    const wk = weekOf(now), id = idOf(wk), w = M.wfw.prof2(state);
    if (rec(state, id)) return false;
    w.week = { wk, id, at: now }; w.upd = Math.max(w.upd || 0, now);
    return true;
  }
  // the line a round should show first, or null (taken and not met yet; it waits past its week)
  function wanted(state) { const w = state && state.profile && state.profile.wfw, x = w && w.week; return x && x.id && !rec(state, x.id) ? x.id : null; }
  M.wfwWeek = { IDS, weekOf, idOf, of, take, wanted };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
