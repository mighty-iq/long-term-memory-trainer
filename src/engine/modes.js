// Progression modes on one learner record (PLAN §5): what each mode changes and when it is the right one, the Exam set
// (a date and fixed material → successive relearning), and the projected review minutes per day for each retention
// target from the player's own items (R3 1g: show a workload per setting instead of one number). Pure.
(function (M) { 'use strict';
  const DAY = 86400000;
  const LIST = [
    { id: 'guided', name: 'Guided', changes: 'The app plans every session: reviews in changing scenes, new words, one memory module, a close.',
      when: 'Almost always. Start here.' },
    { id: 'calm', name: 'Calm', changes: 'Untimed and quiet: reviews of secure words with no scores, story radio, replays of your own moments.',
      when: 'Evenings, tired days, or when you want to practise remembering while relaxed.' },
    { id: 'stories', name: 'Stories first', changes: 'Two stories a session and half the new-word drills.',
      when: 'From about 300–500 known words, when reading and listening matter more to you than the speed of new words.',
      cost: 'Honest cost: reading alone keeps about 6–17% of new words a month later, against about 39% with deliberate study.' },
    { id: 'exam', name: 'Exam', changes: 'A date and a fixed set: until the date only that set is reviewed, each item coming back after about a fifth of the days left (more often as the date nears), at 95% retention (92% while the date is over a month away).',
      when: 'A known test or trip date with fixed material.',
      cost: 'Everything outside the set pauses until the date, then picks up again.' },
    { id: 'free', name: 'Free play', changes: 'You pick the exercise; reviews that are due are offered first.',
      when: 'Exploring, or a short break from the plan.' }
  ];
  const byId = {};
  LIST.forEach((m) => { byId[m.id] = m; });
  const params = { targets: [0.8, 0.85, 0.9, 0.95], days: 30, secDefault: 8, secMin: 5, secMax: 15, overheadSec: 4, examRetention: 0.95,
    examFarDays: 30, examFarRetention: 0.92, paceDays: 14, newDefault: 8, storiesFrom: 300 };

  function info(id) { return byId[id] || byId.guided; }
  function list() { return LIST.slice(); }

  // Exam set: everything met so far plus the next `extra` words in teaching order. day = local day index of the date.
  function examSet(state, content, o) {
    o = o || {};
    const met = new Set(), ids = [];
    for (const k of Object.keys(state.items || {})) met.add(k.slice(0, k.lastIndexOf('#')));
    met.forEach((id) => ids.push(id));
    let extra = Math.max(0, o.extra | 0);
    for (const w of (content && content.words) || []) { if (extra <= 0) break; if (!met.has(w.id)) { ids.push(w.id); extra--; } }
    const left = o.day - M.util.dayIndex(o.now, o.tz || 0);
    return { day: o.day, ids, extra: Math.max(0, o.extra | 0), retention: left > params.examFarDays ? params.examFarRetention : params.examRetention, made: o.now, upd: o.now };
  }
  // A readable status for the Exam set: days left, met, learned once, relearned in >= 3 later sessions.
  function examStatus(state, now, tz) {
    const ex = state.game && state.game.exam;
    if (!ex || !Array.isArray(ex.ids)) return null;
    const left = ex.day - M.util.dayIndex(now, tz || 0);
    let met = 0, secured = 0;
    for (const id of ex.ids) {
      const key = id + (id.indexOf('k:') === 0 ? '#kana' : '#mean'), r = (state.items || {})[key];
      if (!r) continue;
      met++;
      if (M.storeSchema && M.storeSchema.isSecured ? M.storeSchema.isSecured(r, tz) : (r.fsrs && r.fsrs.reps >= 4)) secured++;
    }
    return { left, total: ex.ids.length, met, secured, over: left < 0 };
  }

  // Seconds a review costs this player: median answer time from the log plus feedback and the next tap.
  function secPerReview(state) {
    const rts = [];
    for (const e of (state.log || []).slice(-400)) if (e.rtMs > 0 && e.fmt !== 'study') rts.push(e.rtMs);
    if (rts.length < 20) return params.secDefault;
    rts.sort((a, b) => a - b);
    return M.util.clamp(rts[rts.length >> 1] / 1000 + params.overheadSec, params.secMin, params.secMax);
  }
  // New items per day at the player's recent pace (items first met in the last two weeks).
  function pace(state, now) {
    let n = 0, oldest = now;
    for (const k of Object.keys(state.items || {})) { const r = state.items[k]; if (r && r.first > now - params.paceDays * DAY) n++; if (r && r.first < oldest) oldest = r.first; }
    const span = Math.min(params.paceDays, Math.max(1, (now - oldest) / DAY));
    return Object.keys(state.items || {}).length ? n / span : params.newDefault;
  }
  // Projected review minutes per day over the next `days` days for each retention target: every item reviewed when its
  // predicted recall falls to the target, recalled with that probability (a miss adds a relearning review), plus new
  // items at the player's pace. Returns [{ r, perDay, minutes }].
  function workload(state, o) {
    o = o || {};
    const F = M.fsrs, now = o.now || 0, days = o.days || params.days, sec = o.secPerReview || secPerReview(state);
    const newPerDay = o.newPerDay != null ? o.newPerDay : pace(state, now);
    const items = [];
    for (const k of Object.keys(state.items || {})) { const f = state.items[k] && state.items[k].fsrs; if (f && f.S > 0) items.push({ S: f.S, D: f.D, first: Math.max(0, F.interval(f.S, 0.85) - (now - f.last) / DAY) }); }
    const s0 = F.init(3);
    return (o.targets || params.targets).map((r) => {
      let reviews = 0;
      // reviews inside the window for one item whose next review falls on day t
      const walk = (S, D, t) => {
        for (let g = 0; g < 60 && t <= days; g++) {
          reviews += 1 + (1 - r);
          const iv = F.interval(S, r), nx = F.next({ S, D }, 3, iv);
          S = nx.S; D = nx.D;
          t += Math.max(1, F.interval(S, r));
        }
      };
      for (const it of items) walk(it.S, it.D, Math.max(0, it.first + (F.interval(it.S, r) - F.interval(it.S, 0.85))));
      for (let d = 0; d < days; d++) for (let i = 0; i < Math.round(newPerDay); i++) walk(s0.S, s0.D, d + 1);
      return { r, perDay: reviews / days, minutes: (reviews / days) * sec / 60 };
    });
  }

  M.modes = { LIST, params, info, list, examSet, examStatus, workload, secPerReview, pace };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
