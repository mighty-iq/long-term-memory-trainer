// A returning player's history for the fresh-player driver (tests/e2e/fp_driver.py serve --veteran N): weeks of near-daily
// sessions played by a simulated learner (tests/sim/learner.js) through the app's own session core on the real content,
// so the success rows, contexts, schedule, log and session rows are the ones a real returner's save holds, and Town, the
// level, the meters and the cards read them as they would. Test setup only; the player never sees how it was made.
// Classic script: needs M.session, M.rng, M.util, M.content and M.sim.learner (load tests/sim/learner.js first).
// M.fpVeteran.history(state, content, opt) plays the days on `state` in place and returns what it did.
//   opt: { words: words met by the last session (200), minutes: session length (10), restDays: days from the last
//          session to now (6), now (ms), tz (Date#getTimezoneOffset), seed, rho: the learner's forgetting rate (1),
//          layout(trial) → the practice-round key of a trial's layout or null (the page passes the exercises' own; the
//          history returns the keys it met so the driver can mark them seen, as a real returner's save has them) }
// Every day is seeded by its place in the run (not its date), so a dry run on a copy finds how many days the learner
// needs for `words`, and the real run starts that many days before the last session and ends on it.
(function (M) { 'use strict';
  const DAY = 86400000, HOUR = 3600000, MAX_DAYS = 400;
  const isWord = (k) => k.indexOf('w:') === 0 && k.slice(-5) === '#mean';
  const count = (state, f) => Object.keys(state.items).filter(f).length;
  // play(state, C, first, last, opt, layouts) → the place of the day on which `opt.words` were met (or of the last day)
  function play(state, C, first, last, opt, layouts) {
    const tz = opt.tz || 0, seed = opt.seed || 1, target = opt.words == null ? 200 : opt.words;
    const L = M.sim.learner(opt.rho || 1, 'veteran/' + seed, { idk: 0.5, slip: true });
    let rel = 0;
    for (let d = first; d <= last; d++) {
      rel = d - first;
      if (count(state, isWord) >= target) return rel - 1;
      if (rel % 7 === 6 && d < last) continue; // one day off a week
      const rr = M.rng.make('veteran/day/' + seed + '/' + rel);
      const t0 = d * DAY + tz * 60000 + (8 + rr.int(14)) * HOUR + rr.int(50) * 60000;
      const s = M.session.create(state, C, t0, M.rng.make('veteran/' + seed + '/' + rel), { minutes: opt.minutes || 10, retention: 0.85, tz });
      let at = t0;
      for (let tr, n = 0; (tr = s.next(at)) && n < 600; n++) {
        if (layouts && opt.layout && tr.fmt !== 'study') { try { const k = opt.layout(tr); if (k) layouts[k] = 1; } catch (e) { /* a layout it cannot name */ } }
        const r = L.respond(tr, at, tz);
        s.record(r.result);
        at = r.result.at + 2500 + rr.int(3000);
      }
      const sum = s.summary();
      if (!(sum.n >= 1)) continue;
      state.sessions.push({ id: sum.id, start: t0, end: at, activeMs: at - t0, n: sum.n, correct: sum.correct, newN: sum.newN || 0 });
      // First meetings of the session's new words (the meet card writes these in the app)
      for (const k of sum.newKeys || []) {
        if (!isWord(k)) continue;
        const id = k.slice(0, -5), r = state.items[k], when = (r && r.first) || t0;
        if (!state.game['meet:' + id]) state.game['meet:' + id] = { g: 1, at: when, upd: when };
      }
    }
    return rel;
  }
  function history(state, C, opt) {
    opt = opt || {};
    const tz = opt.tz || 0, restDays = opt.restDays == null ? 6 : opt.restDays;
    state.items = state.items || {}; state.log = state.log || []; state.sessions = state.sessions || []; state.game = state.game || {};
    const last = M.util.dayIndex(opt.now, tz) - restDays;
    // the dry run: how many days this learner needs
    const need = play(JSON.parse(JSON.stringify(state)), C, last - MAX_DAYS, last, opt, null);
    const layouts = {};
    play(state, C, last - need, last, opt, layouts);
    const n = state.sessions.length;
    return { days: need + 1, sessions: n, words: count(state, isWord), kana: count(state, (k) => k.slice(-5) === '#kana'), items: Object.keys(state.items).length,
      lastSession: n ? state.sessions[n - 1].end : null, layouts: Object.keys(layouts).sort() };
  }
  // seed(opt) in the app's page, on the open save: a beginner's placement, the history (20-minute sessions by default: a
  // keen learner reaches 200 words in about a month), and what such a save also holds (the practice rounds of the
  // layouts it met, the rule, the first session's end, the v1.1 modules' intros, hints already seen). Saves; the next
  // load derives points, cards and quests from the records. → history's result
  function seed(opt) {
    opt = opt || {};
    const st = M.store.state, now = Date.now(), tz = new Date().getTimezoneOffset();
    M.store.setProfile({ stage: 0, placement: { v: 1, kana: false, test: true } });
    M.store.flag('placement', true);
    const layout = (t) => (t.ex === 'kana' && M.exKana ? M.exKana.layout(t) : t.ex === 'recall' && M.exRecall ? M.exRecall.layout(t) : null);
    const out = history(st, M.content, { words: opt.words, minutes: opt.minutes || 20, restDays: opt.restDays, now, tz, seed: opt.seed || 1, layout });
    if (st.sessions.length) st.created = Math.min(st.created || now, st.sessions[0].start - 60000);
    if (st.profile.tracks && st.profile.tracks.ja) st.profile.tracks.ja.added = Math.min(st.profile.tracks.ja.added || now, st.created);
    out.layouts.forEach((k) => M.store.flag('ex:lay:' + k, true));
    ['rule', 'first-end', 'twins-intro', 'wayfind-intro', 'flow-intro', 'ear-intro', 'story-tut'].forEach((n) => M.store.flag('ex:' + n, true));
    ['tabs-hint', 'jz:hello'].forEach((f) => M.store.flag(f, true));
    // points: the history older than the log counts once (drop the empty start the first load wrote); memory cards
    // earned during the history were shown then (at each session's end or in Town), so none reads "New" on return
    if (st.game.v11 && st.game.v11.pts) delete st.game.v11.pts.v1;
    if (M.game && M.game.sync) {
      M.game.sync(st, now, { tz });
      if (M.game.cards && out.lastSession) M.game.cards.markRevealed(st, M.game.cards.list(st, M.content).filter((c) => c.got && c.got <= out.lastSession).map((c) => c.id), out.lastSession);
    }
    M.store.save('fp-veteran');
    return out;
  }
  M.fpVeteran = { history, seed };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
