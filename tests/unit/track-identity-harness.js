// Identity harness for the districts work (CONTRACTS-4 §2, c2): plays seeded sessions through the real session plan with
// the real content and every registered segment, and reduces each dealt trial to a projection (segment, key, exercise,
// format, phase, context, answer, options …). The generator (tests/unit/track-identity-gen.mjs) recorded the picks of the
// v1.1 build in tests/unit/fixtures/identity-picks.json; tests/unit/track-identity.test.js deals them again and compares.
// Classic script: loads in the unit runner (load()) and in the generator's vm context. Pure apart from the state it plays on.
(function (M) { 'use strict';
  const DAY = 86400000, HOUR = 3600000;
  function hash(s) { let h = 0x811c9dc5; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); }
  // JSON with sorted keys (undefined and functions dropped, as JSON.stringify does)
  function canon(x) {
    if (x === null || typeof x !== 'object') return typeof x === 'function' || x === undefined ? 'null' : JSON.stringify(x);
    if (Array.isArray(x)) return '[' + x.map((v) => (v === undefined || typeof v === 'function' ? 'null' : canon(v))).join(',') + ']';
    return '{' + Object.keys(x).sort().filter((k) => x[k] !== undefined && typeof x[k] !== 'function').map((k) => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}';
  }
  const safe = (x) => { try { return canon(x === undefined ? null : x); } catch (e) { return '!'; } };
  // One dealt trial, reduced to what decides what the player sees and what gets recorded.
  function proj(tr) {
    return [tr.id || '', tr.seg || '', tr.key == null ? '' : String(tr.key), tr.ex || '', tr.fmt || '', tr.phase || '', tr.step || '',
      tr.ctx && tr.ctx.id != null ? String(tr.ctx.id) : '', hash(safe(tr.answer)), Array.isArray(tr.options) ? hash(safe(tr.options)) : '',
      tr.answerIdx == null ? '' : String(tr.answerIdx), tr.dist == null ? '' : String(tr.dist)].join('\t');
  }
  // What the engines keep (profile.tracks, added by save schema 3, is left out: a v1.1 save has none).
  function digest(state) {
    const pr = Object.assign({}, state.profile || {}); delete pr.tracks;
    return hash(canon({ items: state.items, log: state.log, sessions: state.sessions, game: state.game, probes: state.probes, profile: pr }));
  }
  // A storage object over a plain map (the store's localStorage stand-in).
  function storage(init) {
    const m = new Map(Object.entries(init || {}));
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); },
      key: (i) => Array.from(m.keys())[i] == null ? null : Array.from(m.keys())[i], get length() { return m.size; }, dump: () => Object.fromEntries(Array.from(m.entries()).sort((a, b) => (a[0] < b[0] ? -1 : 1))) };
  }
  // Generic deterministic answers: stories are read to the end; other trials are right 80 % of the time (a fifth of the
  // misses as "I don't know").
  function generic(C, rr) {
    const stories = {}; for (const s of (C && C.stories) || []) stories[s.id] = s;
    return function (tr, now) {
      if (tr.ex === 'story' && tr.step === 'read' && stories[tr.story]) {
        const st = stories[tr.story];
        tr.out = { seen: st.lines.length, done: true, pred: null, gl: 0, en: 0, mc: {} };
        return { id: tr.id, key: tr.key, correct: true, near: false, diag: null, rtMs: null, hint: false, at: now + 3500 * st.lines.length + 6000 };
      }
      const study = tr.fmt === 'study', rt = 900 + Math.floor(rr.next() * 3200), ok = study || rr.next() < 0.8;
      const res = { id: tr.id, key: tr.key, correct: ok, near: false, diag: null, rtMs: study ? null : rt, hint: false, ctxId: tr.ctx ? tr.ctx.id : null, at: now + rt };
      if (!ok && rr.next() < 0.2) { res.idk = true; res.rtMs = null; }
      return res;
    };
  }
  // Play one session of the plan; respond(tr, now) → result (result.at is when the answer lands).
  function play(state, C, start, seed, opts, respond) {
    const p = M.plan.create(state, C, start, M.rng.make('identity/' + seed), opts);
    let now = start;
    const trials = [];
    for (let tr, i = 0; (tr = p.next(now, now - start)) && i < 1500; i++) {
      trials.push(proj(tr));
      const r = respond(tr, now);
      now = r.at + 1200;
      p.record(r);
    }
    const sum = p.summary();
    state.sessions = state.sessions || [];
    state.sessions.push({ id: sum.id, start, end: now, activeMs: now - start, n: sum.nAll || 0, correct: sum.correctAll || 0, newN: sum.newN || 0 });
    return { trials, sum, end: now };
  }
  // The 20 sessions dealt from every saved state: mode, minutes, days after the state's last session, local hour, offset.
  const MODES = ['guided', 'guided', 'stories', 'guided', 'calm', 'guided', 'free:review', 'guided', 'stories', 'guided',
    'guided', 'calm', 'guided', 'free:twins', 'guided', 'stories', 'guided', 'guided', 'calm', 'guided'];
  const GAPS = [[0, 21], [1, 8], [1, 13], [2, 19], [6, 18], [0, 23], [3, 7]];
  const SPECS = MODES.map((m, i) => ({ seed: i + 1, mode: m.split(':')[0], pick: m.split(':')[1] || null, minutes: [15, 10, 5, 20][i % 4],
    days: GAPS[i % GAPS.length][0], hour: GAPS[i % GAPS.length][1], tz: i % 5 === 4 ? -60 : 0 }));
  // Session start for a spec: the given local hour, `days` after the local day of `end` (never before `end`).
  function startOf(end, sp) {
    const off = sp.tz * 60000, day = Math.floor((end - off) / DAY);
    let at = (day + sp.days) * DAY + sp.hour * HOUR + off;
    while (at <= end) at += DAY;
    return at;
  }
  function optsOf(sp) { const o = { minutes: sp.minutes, mode: sp.mode, tz: sp.tz }; if (sp.pick) o.pick = sp.pick; return o; }
  // The last session end of a state (its creation time when it has none).
  function endOf(state) { let e = state.created || 0; for (const s of state.sessions || []) if (typeof s.end === 'number' && s.end > e) e = s.end; return e; }
  // Errors the engines report while a session plays (segments that fail on the generic answers, …): informative only.
  let errs = null, hooked = false;
  function hook() { if (!hooked && M.errors && M.errors.on) { hooked = true; M.errors.on((e) => { if (errs && errs.length < 8 && errs.indexOf(e.kind + ': ' + e.msg) < 0) errs.push(e.kind + ': ' + e.msg); }); } }
  // Deal every spec from a copy of `state`; returns one record per spec.
  function dealAll(state, C, label, head) {
    head = head == null ? 30 : head;
    hook();
    return SPECS.map((sp) => {
      const st = JSON.parse(JSON.stringify(state)), at = startOf(endOf(st), sp);
      errs = [];
      const out = play(st, C, at, label + '/' + sp.seed, optsOf(sp), generic(C, M.rng.make('answers/' + label + '/' + sp.seed)));
      const e = errs; errs = null;
      return { seed: sp.seed, mode: sp.mode, pick: sp.pick, minutes: sp.minutes, at, n: out.trials.length, steps: out.sum.steps || [],
        head: out.trials.slice(0, head), all: hash(out.trials.join('\n')), digest: digest(st), errors: e };
    });
  }
  M.identity = { hash, canon, proj, digest, storage, generic, play, SPECS, startOf, optsOf, endOf, dealAll };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
