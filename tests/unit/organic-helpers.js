// Shared set-up for the organic-family unit tests (tests/unit/organic-*.test.js): the pure core, the real content and the
// five engines, plus builders for simulated players. Loaded with load('tests/unit/organic-helpers.js').
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/core/store-schema.js', 'src/engine/fsrs.js', 'src/engine/match.js', 'src/engine/plan.js',
  'src/content/meta.js', 'src/content/kana.js', 'src/content/words.js', 'src/content/kanji.js', 'src/content/sents.js', 'src/content/world.js',
  'src/content/grammar.js', 'src/content/stories.js',
  'src/engine/stories.js', 'src/engine/sparks.js', 'src/engine/cues.js', 'src/engine/drift.js', 'src/engine/moments.js']) load(f);
(function (M) {
  const DAY = 86400000, T0 = Date.UTC(2026, 0, 5, 9, 0, 0);
  const C = M.content;
  function blank(id) { return { items: {}, sessions: [], log: [], game: {}, profile: { id: id || 'p1', settings: {} }, flags: {} }; }
  function rec(at, S, opt) {
    opt = opt || {};
    return { fsrs: S == null ? null : { S, D: 5, last: opt.last != null ? opt.last : at, reps: opt.reps || 3, lapses: opt.lapses || 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: opt.succ || [], first: at, seen: at, upd: at };
  }
  // A player who met the first n words (meaning facet) and every grammar point up to a stage, all first met at `at`.
  function know(state, n, at, opt) {
    opt = opt || {};
    C.words.slice(0, n).forEach((w, i) => { state.items[w.id + '#mean'] = rec(at + i, opt.S != null ? opt.S : 8, { last: opt.last }); if (opt.meet) state.game['meet:' + w.id] = { g: 1, at: at + i, upd: at + i }; });
    (C.grammar || []).filter((g) => g.stage <= (opt.stage || 2)).forEach((g) => { state.items[g.id + '#mean'] = rec(at, 6); });
    if (opt.kana) C.kana.filter((k) => k.kind === 'basic').forEach((k) => { state.items[k.id + '#kana'] = rec(at, 10); });
    return state;
  }
  function sessions(state, n, from) { for (let i = 0; i < n; i++) state.sessions.push({ id: 's' + i, start: from + i * DAY, end: from + i * DAY + 600000, n: 40 }); return state; }
  function ctx(state, now, seed, extra) {
    return Object.assign({ state, content: C, now, tz: 0, rng: M.rng.make(seed || 'c'), mode: 'guided', minutes: 15, retention: 0.85,
      known: { kana: 0, words: 0, kanji: 0, grammar: 0 }, sessions: state.sessions.length, day: M.util.dayIndex(now, 0), hour: 9, fixed: null }, extra || {});
  }
  // Drives a segment to its end: answer(t) → { res extras, out }.
  function drive(seg, now, answer, max) {
    const seen = [];
    let t, n = 0, at = now;
    while ((t = seg.next(at, n * 5000)) && n < (max || 60)) {
      t.id = 'x-' + (++n); at += 4000;
      const a = answer ? answer(t) || {} : {};
      if (a.out) t.out = a.out;
      seg.record(Object.assign({ id: t.id, correct: !!a.correct, near: false, rtMs: 2000, hint: false, at }, a.res || {}));
      seen.push(t);
    }
    return seen;
  }
  M.orgT = { DAY, T0, C, blank, rec, know, sessions, ctx, drive };
})(globalThis.M);
