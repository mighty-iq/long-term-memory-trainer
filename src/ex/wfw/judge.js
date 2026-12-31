// Word for word: from an answer to its result. Typed lines go through the scorer; first letters are put together word by
// word (an ordinary word by its first letter, a hard word by the scorer on what was typed); a quick check by what the
// player marked. The outcome handed to the engine is CONTRACTS-6 §4; the rules (right, broken phrases, distances) are the
// engine's (M.wfw.right, broken, preview). Nothing is written here and the player's text never leaves the screen.
(function (M) { 'use strict';
  function P() { return M.exWfwParts; }
  // Every counting field of a score from its ops (one op per scoring word, plus extras).
  function tally(p, ops) {
    var ex = 0, nr = 0, xt = 0, sp = 0, N = p.toks.length;
    ops.forEach(function (o) { if (o.k === 'exact') ex++; else if (o.k === 'spell') { ex++; sp++; } else if (o.k === 'near') nr++; else if (o.k === 'extra') xt++; });
    var adj = Math.max(0, ex - xt);
    return { lang: p.lang, ops: ops, total: N, exact: ex, near: nr, miss: N - ex - nr, extra: xt, spell: sp, adj: adj, share: N ? adj / N : 0,
      wording: N ? Math.max(0, (ex + 0.5 * nr - xt) / N) : 0, meaning: { kept: 0, of: 0 }, ei: N && ex === N && !xt ? 4 : 0,
      chunks: (p.chunks || []).map(function (c) { var e = 0; ops.forEach(function (o) { if (o.t >= c[0] && o.t < c[1] && (o.k === 'exact' || o.k === 'spell')) e++; }); return { s: c[0], e: c[1], exact: e, near: 0, of: c[1] - c[0], ok: e === c[1] - c[0] }; }) };
  }
  function toksOf(p, d) { var out = []; p.toks.forEach(function (t, i) { if (t.d === d) out.push(i); }); return out; }
  // Was this line taken in by ear? Then words that sound the same are spelling (the trial says it, else the line's record).
  function heardOf(t, p) {
    if (t.by) return t.by === 'heard';
    try { var r = M.wfw.rec(M.store.state, p.id); return !!(r && r.by === 'heard'); } catch (e) { return false; }
  }
  function typed(p, text, heard) { return M.wfwScore.score(p, text, { lang: p.lang, heard: !!heard }); }
  // r: the result of lettersBox
  function letters(p, r, heard) {
    var ops = [], extra = 0;
    p.words.forEach(function (w, d) {
      var ts = toksOf(p, d), how = r.byWord[d];
      if (!ts.length) return;
      if (how === 'typed') {
        var sub = { lang: 'en', text: w, words: [w], toks: ts.map(function (i) { return { n: p.toks[i].n, d: 0 }; }), chunks: [[0, ts.length]], units: [] };
        M.wfwScore.score(sub, r.typed[d], { lang: 'en', heard: !!heard }).ops.forEach(function (o) { if (o.t >= 0) ops.push(Object.assign({}, o, { t: ts[o.t] })); else extra++; });
      } else ts.forEach(function (i) { ops.push(how === 'ok' ? { k: 'exact', t: i, a: p.toks[i].n } : how === 'near' ? { k: 'near', t: i, a: null, why: 'second' } : { k: 'miss', t: i, a: null }); });
    });
    for (; extra > 0; extra--) ops.push({ k: 'extra', t: -1, a: '' });
    return tally(p, ops);
  }
  // missed: { display unit index: 1 }
  function marked(p, missed) {
    var ops = [];
    P().unitsOf(p).forEach(function (u, i) { u.toks.forEach(function (k) { ops.push(missed[i] ? { k: 'miss', t: k, a: null } : { k: 'exact', t: k, a: p.toks[k].n || p.toks[k].surf }); }); });
    return tally(p, ops);
  }
  // The outcome of a tell. a: { mode, score, prompts: [token], idk, sugg, ms, pause, marked, gistSeen, cue, ctx }
  function outcome(p, a) {
    var idk = !!a.idk, prompts = a.prompts || [], vs = P().verdicts(p, a.score, prompts), hard = p.hard || [];
    var ok = hard.filter(function (i) { var v = vs[i]; return v && (v.how === 'ok' || v.how === 'spell'); }).length;
    var slips = [];
    (a.score.ops || []).forEach(function (o) { if (o.t >= 0 && typeof o.a === 'string' && o.a && (o.k === 'miss' || o.k === 'near') && o.why !== 'order') slips.push([o.t, o.a]); });
    var right = !idk && !!M.wfw.right(p, a.score, { mode: a.mode, prompts: prompts });
    return { mode: a.mode, first: a.score, hard: { ok: ok, of: hard.length }, right: right, prompts: prompts.slice(), idk: idk, sugg: !!a.sugg, ms: a.ms, pause: a.pause == null ? null : a.pause,
      slips: idk ? [] : slips, repaired: [], marked: a.marked || [], gistSeen: !!a.gistSeen,
      // read by the v2.0 path of the engine (the Shelf, recitals, the Cup)
      cue: 4, hints: prompts.length, exposed: a.mode === 'quick', ctx: a.ctx || '' };
  }
  M.exWfwJudge = { heardOf: heardOf, typed: typed, letters: letters, marked: marked, outcome: outcome, tally: tally };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
