// Your experiments (PLAN §3 features): two within-person tests, revealed with the player's own numbers.
// • Spacing (R2 1.3, weeks 1–2): 16 new words alternate between crammed (three extra retrievals in the learning
//   session, then nothing until day 7) and spaced (the normal schedule). Outcome: recall at the first retrieval 7+ days
//   after learning.
// • Scene shift (O1 Q7 bet 1, weeks 1–3): every new word alternates between shifting scenes (the normal Scene shift) and
//   one steady scene (same sentence, place and person; font and voice may vary). Outcome: recall at the first retrieval
//   7+ days after learning, shown in a never-seen context for both arms.
// After the reveal everything moves to the better arm. The research default (spacing, shifting scenes) stays unless the
// other arm wins clearly (≥ 8 outcomes per arm and ≥ 20 points better): with 8 words a side chance can flip a result.
// Item records carry rec.xp = { s:'m'|'p', c:'s'|'v', o:0|1 (outcome), at }. State: state.game.xp. Pure.
(function (M) { 'use strict';
  const DAY = 86400000;
  const params = { spacingDays: 14, spacingN: 16, sceneDays: 21, testDays: 7, massReps: 3, minReveal: 6, clearN: 8, clearGap: 0.2 };
  const xpState = (state) => {
    state.game = state.game || {};
    const g = state.game.xp = state.game.xp || { v: 1, start: null, seed: null, sp: { m: 0, p: 0 }, sc: { s: 0, v: 0 }, revealed: {}, winner: {}, upd: 0 };
    g.sp = g.sp || { m: 0, p: 0 }; g.sc = g.sc || { s: 0, v: 0 }; g.revealed = g.revealed || {}; g.winner = g.winner || {};
    return g;
  };
  const isWord = (itemId) => itemId.indexOf('w:') === 0;
  // Alternate within each experiment so the arms stay balanced; the first arm comes from the install id.
  function alt(counts, a, b, seed) { const n = counts[a] + counts[b]; return ((n + seed) % 2 === 0) ? a : b; }

  // At a word's first meeting: its arms, or null outside the windows. Mutates state.game.xp (counts).
  function assign(state, itemId, at, tz) {
    if (!isWord(itemId)) return null;
    if (state.profile && state.profile.settings && state.profile.settings.experiments === false) return null;
    const g = xpState(state), day = M.util.dayIndex(at, tz || 0);
    if (g.start == null) { g.start = day; g.seed = M.util.hash(String((state.profile && state.profile.id) || 'x')) & 1; }
    const age = day - g.start, out = {};
    if (age < params.spacingDays && g.sp.m + g.sp.p < params.spacingN && !g.revealed.sp) { out.s = alt(g.sp, 'm', 'p', g.seed); g.sp[out.s]++; }
    if (age < params.sceneDays && !g.revealed.sc) { out.c = alt(g.sc, 's', 'v', g.seed ^ 1); g.sc[out.c]++; }
    if (!out.s && !out.c) return null;
    out.at = at; g.upd = at;
    return out;
  }
  const pending = (xp) => !!xp && xp.o == null;
  // The due rule for a record: 'hold' (crammed, before its test day), 'test' (the outcome trial is due), or null.
  function dueRule(rec, now, tz) {
    const xp = rec && rec.xp;
    if (!pending(xp)) return null;
    const age = (M.util.dayIndex(now, tz || 0) - M.util.dayIndex(xp.at, tz || 0));
    if (age >= params.testDays) return 'test';
    if (xp.s === 'm' && age >= 1) return 'hold';
    return null;
  }
  // Context mode for contexts.pick: 'test' (never-seen), 'steady' (anchor scene) or null.
  function ctxMode(rec, state) {
    const xp = rec && rec.xp;
    if (!xp) return null;
    if (rec._xt) return 'test';
    const g = state && state.game && state.game.xp;
    if (xp.c === 's' && (pending(xp) || (g && g.winner && g.winner.sc === 's'))) return 'steady';
    if (g && g.winner && g.winner.sc === 's') return 'steady';
    return null;
  }
  // Extra in-session retrievals for a crammed word in its learning session (after a reveal favouring cramming: all words).
  function massReps(rec, state) {
    const g = state && state.game && state.game.xp;
    if (rec && rec.xp && rec.xp.s === 'm' && pending(rec.xp)) return params.massReps;
    if (g && g.winner && g.winner.sp === 'm') return params.massReps - 1;
    return 0;
  }
  // Record the outcome of the test trial.
  function observe(rec, correct, at) {
    if (!pending(rec && rec.xp)) return false;
    rec.xp.o = correct ? 1 : 0; rec.xp.oAt = at;
    return true;
  }

  function tally(state) {
    const t = { sp: { m: { n: 0, ok: 0, wait: 0 }, p: { n: 0, ok: 0, wait: 0 } }, sc: { s: { n: 0, ok: 0, wait: 0 }, v: { n: 0, ok: 0, wait: 0 } } };
    for (const k of Object.keys(state.items || {})) {
      const xp = state.items[k] && state.items[k].xp;
      if (!xp) continue;
      if (xp.s && t.sp[xp.s]) { const a = t.sp[xp.s]; if (xp.o == null) a.wait++; else { a.n++; a.ok += xp.o; } }
      if (xp.c && t.sc[xp.c]) { const a = t.sc[xp.c]; if (xp.o == null) a.wait++; else { a.n++; a.ok += xp.o; } }
    }
    return t;
  }
  // Winner: the default arm unless the other is clearly better; null while too few outcomes.
  function decide(def, other, a) {
    const A = a[def], B = a[other];
    if (A.n < params.minReveal || B.n < params.minReveal) return null;
    const pa = A.ok / A.n, pb = B.ok / B.n;
    const clear = A.n >= params.clearN && B.n >= params.clearN && pb - pa >= params.clearGap;
    return { winner: clear ? other : def, clear: clear || pa - pb >= params.clearGap, pDef: pa, pOther: pb };
  }
  // status(state, now, tz) → { sp: {...}, sc: {...} } each { phase:'off'|'running'|'waiting'|'ready'|'revealed', arms, result, daysLeft }
  function status(state, now, tz) {
    const g = (state.game && state.game.xp) || null, t = tally(state), day = M.util.dayIndex(now, tz || 0);
    const one = (id, def, other, windowDays) => {
      const arms = t[id], assigned = arms[def].n + arms[def].wait + arms[other].n + arms[other].wait;
      if (!g || g.start == null || !assigned) return { phase: 'off', arms };
      const res = decide(def, other, arms);
      const open = day - g.start < windowDays && !(id === 'sp' && g.sp.m + g.sp.p >= params.spacingN);
      let phase = g.revealed[id] ? 'revealed' : res && (!open || arms[def].wait + arms[other].wait === 0) ? 'ready' : open ? 'running' : 'waiting';
      // the last item's test day bounds the wait
      let lastTest = null;
      for (const k of Object.keys(state.items || {})) { const xp = state.items[k].xp; if (xp && xp[id === 'sp' ? 's' : 'c'] && xp.o == null) lastTest = Math.max(lastTest || 0, M.util.dayIndex(xp.at, tz || 0) + params.testDays); }
      if (phase === 'waiting' && res && lastTest == null) phase = 'ready';
      return { phase, arms, result: res, winner: g.winner[id] || null, revealedAt: g.revealed[id] || null, daysLeft: lastTest == null ? 0 : Math.max(0, lastTest - day) };
    };
    return { sp: one('sp', 'p', 'm', params.spacingDays), sc: one('sc', 'v', 's', params.sceneDays) };
  }
  // Mark an experiment revealed and move everything to the better arm. Returns the status entry.
  function reveal(state, id, now, tz) {
    const st = status(state, now, tz)[id];
    if (!st || st.phase !== 'ready' || !st.result) return null;
    const g = xpState(state);
    g.revealed[id] = now; g.winner[id] = st.result.winner; g.upd = now;
    return Object.assign({}, st, { phase: 'revealed', winner: st.result.winner, revealedAt: now });
  }
  // The reveal in words, from the same numbers the decision used.
  function text(id, st) {
    if (!st || !st.result) return null;
    const a = st.arms, pc = (x) => x.ok + ' of ' + x.n;
    if (id === 'sp') {
      const lead = 'Spaced words came back ' + pc(a.p) + ' times a week later; crammed words ' + pc(a.m) + '.';
      if (st.result.winner === 'm') return lead + ' In your data cramming won clearly, so new words now also get extra practice in their first session (the reviews stay spaced).';
      return lead + (st.result.pDef > st.result.pOther ? ' Spacing wins for you, as it does in nearly every study. Every word stays spaced.' : ' Too close to call with this many words, so Machi keeps spacing, the research default.');
    }
    const lead = 'In a brand-new scene, words practised in changing scenes came back ' + pc(a.v) + ' times; words kept in one scene ' + pc(a.s) + '.';
    if (st.result.winner === 's') return lead + ' In your data one steady scene won clearly, so new words now keep their own scene longer.';
    return lead + (st.result.pDef > st.result.pOther ? ' Changing scenes win for you: memories that work anywhere. Every word now gets changing scenes.' : ' Too close to call with this many words, so every word now gets changing scenes, the research default.');
  }

  // Sleep bridge readout (R1 2.10, exploratory): first relearns of words learned in the evening (18:00 or later) and
  // relearned within 16 hours, against all other first relearns, from the log (fr:1 entries carry gh and lh).
  function sleep(state) {
    const out = { bridge: { n: 0, ok: 0 }, other: { n: 0, ok: 0 } };
    for (const e of state.log || []) {
      if (e.fr !== 1 || e.lh == null) continue;
      const g = e.lh >= 18 && e.gh <= 16 ? out.bridge : out.other;
      g.n++; if (e.correct) g.ok++;
    }
    out.ready = out.bridge.n >= 20 && out.other.n >= 20;
    return out;
  }

  M.experiments = { params, assign, dueRule, ctxMode, massReps, observe, tally, status, reveal, text, decide, sleep };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
