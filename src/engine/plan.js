// Session plan (CONTRACTS-2 §2). A session is a list of steps: openers (a scheduled probe, a Moments replay) → the core
// (M.session: warm, review with Scene shift, new items; its close held back) → module segment(s) → the core's close →
// closers (sparks, forecasts, a Moments note). Modes change the list (PLAN §5): Calm runs a 'main' segment instead of
// the core, Stories-first halves intake and runs two module slots, Exam runs the core alone on a fixed set, Free play
// runs one picked segment, the Weekly Cup runs fixed parts. Segments and inline contributions register here (this file
// loads right after session.js and before every owner's fragment). Budgets come from the session length and are set
// when a step starts: time a step leaves unused passes to the next; a segment may overrun by its grace to finish a
// unit. One trial-id counter for everything; record() goes to the issuer; segment trials are logged here (core trials
// by the core). Pure: time and randomness come in.
// Districts (v2.0, CONTRACTS-4 §2): a player who follows other districts besides Japanese gets one step per district
// (its segment, role 'district', after Japanese's steps; see compose); segments of other districts are never drawn as
// Japanese openers, modules or closers; a player who follows Japanese alone gets the v1.1 plan exactly. Memory checks are
// person-level (CONTRACTS-5 §3): with Japanese resting, a due check opens the session before the district steps.
// A district may split its step (v2.1, CONTRACTS-6 §5; def.split = { first, fromMs }): part a opens the session, part b
// closes it, and the rest of the session is the long gap in between. Both parts are one source (src.wants(): what part b
// still needs; src.part('b', ms)) and one row of the summary; part b also runs when the middle took too long, and no review
// tail follows it.
(function (M) { 'use strict';
  const segments = {}, inlines = {};
  function register(id, def) {
    if (!id || !def || typeof def.create !== 'function') throw new Error('M.plan.register needs an id and create(ctx, budgetMs)');
    segments[id] = Object.assign({ id, role: 'module', modes: {}, minMs: 60000, maxMs: 300000, grace: 0, eligible: () => 1 }, def, { id });
    return segments[id];
  }
  function inline(id, def) {
    if (!id || !def) throw new Error('M.plan.inline needs an id and a definition');
    inlines[id] = Object.assign({ id, modes: {} }, def, { id });
    return inlines[id];
  }

  const MODES = ['guided', 'calm', 'stories', 'exam', 'free', 'cup'];
  const params = {
    moduleBase: 0.20, moduleGrow: 0.30, moduleFrom: 150, moduleSpan: 850, moduleMinKnown: 20, moduleMinSessions: 1,
    openerShare: 0.15, openersMax: 0.45, closerShare: 0.06, closersMax: 0.2, coreMinShare: 0.35, coreMinMs: 90000, closeMinMs: 30000,
    tailMinMs: 45000, hardGraceMs: 120000, closerLateMs: 30000, storiesIntake: 0.5, storiesSlots: 2, storiesShareMin: 0.25, calmIntake: 0.5,
    lpGain: 2, lpNovel: 0.25, lpMinTrials: 3, repeatDamp: 0.6, examRetention: 0.95, examGapShare: 0.2, logMax: 2000,
    breakDays: 4, breakPile: 60, morningFrom: 5, morningTo: 12, calmMinMs: 60000, partMinMs: 45000, xKeys: 20
  };
  // Days since the last finished session (null before the first): the welcome-back round starts at params.breakDays.
  function awayDays(state, now) {
    let last = null;
    for (const x of state.sessions || []) if (x && typeof x.end === 'number' && (last == null || x.end > last)) last = x.end;
    return last == null ? null : Math.max(0, (now - last) / DAY);
  }
  const DAY = 86400000;
  // Days since a district's last answer (its newest log row; null before the first): each district's own break.
  function awayTrack(state, now, t) {
    const last = M.track && M.track.lastPlayed ? M.track.lastPlayed(state, t) : null;
    return last == null ? null : Math.max(0, (now - last) / DAY);
  }
  const hourOf = (now, tz) => Math.floor(((((now - (tz || 0) * 60000) % DAY) + DAY) % DAY) / 3600000);
  // A segment's own code failing (create, prepare, insert, eligible …): reported to the error log, never thrown at the
  // player; the plan carries on without that segment. Returns d.
  const report = (where, e) => { if (M.errors && M.errors.add) M.errors.add('plan', where + ': ' + (e && e.message ? e.message : e)); };
  // Each track keeps its last 2,000 log rows (CONTRACTS-4 §3); a log of one track is trimmed as v1.1 trimmed it.
  const trimLog = (log) => { if (M.storeSchema && M.storeSchema.trimLog) M.storeSchema.trimLog(log); else log.splice(0, log.length - params.logMax); };
  // res.x → a plain object of at most params.xKeys scalar fields (numbers, booleans, null, strings of up to 40
  // characters) under plain names, or null
  function scalars(x) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
    const out = {};
    let n = 0;
    for (const k of Object.keys(x)) {
      const v = x[k];
      if (n >= params.xKeys || !/^[A-Za-z][A-Za-z0-9_]{0,23}$/.test(k)) continue;
      if (v === null || typeof v === 'boolean' || (typeof v === 'number' && isFinite(v)) || (typeof v === 'string' && v.length <= 40)) { out[k] = v; n++; }
    }
    return n ? out : null;
  }
  const guard = (fn, d, where, onErr) => { try { return fn(); } catch (e) { (onErr || report)(where, e); return d; } };

  // Items retrieved at least once (an FSRS record exists), by kind; kanji = distinct kanji in known words.
  function known(state, content) {
    const items = state.items || {}, k = { kana: 0, words: 0, kanji: 0, grammar: 0 }, kj = new Set();
    const byId = M.teach && M.teach.index && content ? M.teach.index(content).byId : {};
    for (const key in items) {
      const r = items[key];
      if (!r || !r.fsrs) continue;
      const i = key.lastIndexOf('#'), id = key.slice(0, i), fac = key.slice(i + 1);
      if (fac === 'kana') k.kana++;
      else if (id.indexOf('g:') === 0) { if (fac === 'mean') k.grammar++; }
      else if (fac === 'mean') { k.words++; const w = byId[id]; if (w && w.kanji) for (const c of w.kanji) kj.add(c); }
    }
    k.kanji = kj.size;
    return k;
  }
  // Module share of a guided session grows with words known (PLAN §5; the owner chose "grows with level").
  function moduleShare(k, sessions) {
    if ((sessions || 0) < params.moduleMinSessions || (k.kana + k.words + k.grammar) < params.moduleMinKnown) return 0;
    return params.moduleBase + params.moduleGrow * M.util.clamp((k.words - params.moduleFrom) / params.moduleSpan, 0, 1);
  }
  // Per-segment accuracy by session from the log, oldest first: { segId: [{ sid, n, ok }] }; last session's modules.
  function segHistory(state) {
    const out = {}, lastSeg = {};
    let lastSid = null;
    for (const e of state.log || []) {
      if (!e || !e.seg || e.seg === 'core' || e.fmt === 'study' || e.ns || e.fixed) continue;
      const sid = String(e.id || '').replace(/-\d+$/, '');
      const h = out[e.seg] = out[e.seg] || [];
      let b = h[h.length - 1];
      if (!b || b.sid !== sid) { b = { sid, n: 0, ok: 0 }; h.push(b); }
      b.n++; if (e.correct) b.ok++;
      if (sid !== lastSid) { lastSid = sid; for (const k in lastSeg) delete lastSeg[k]; }
      lastSeg[e.seg] = 1;
    }
    return { by: out, last: lastSeg };
  }
  // Learning progress: how much a module's accuracy moved between its last two sessions and the two before (ZPDES-like).
  function lpOf(hist, id) {
    const h = (hist.by[id] || []).filter((b) => b.n >= params.lpMinTrials);
    if (h.length < 2) return params.lpNovel;
    const acc = (a) => a.reduce((s, b) => s + b.ok, 0) / Math.max(1, a.reduce((s, b) => s + b.n, 0));
    const recent = h.slice(-2), older = h.slice(-4, -2);
    return older.length ? Math.abs(acc(recent) - acc(older)) : Math.abs(acc(h.slice(-1)) - acc(h.slice(-2, -1)));
  }
  function weightOf(def, mode, ctx) {
    const w = (def.modes && def.modes[mode]) || 0;
    if (!(w > 0)) return 0;
    const e = guard(() => (def.eligible ? Number(def.eligible(ctx)) : 1), 0, def.id + '.eligible');
    return e > 0 ? w * e : 0;
  }
  // The district (track) a segment belongs to (CONTRACTS-4 §2): def.track, or the track that lists it, else Japanese.
  const trackOfSeg = (d) => (d && typeof d.track === 'string' && d.track ? d.track : M.track && M.track.segOf ? M.track.segOf(d.id) : 'ja');
  // Japanese openers, modules, closers and main segments (another district's segment is never drawn as one of them)
  function candidates(role, mode, ctxFor) {
    return Object.keys(segments).sort().map((id) => segments[id]).filter((d) => d.role === role && trackOfSeg(d) === 'ja')
      .map((d) => ({ id: d.id, def: d, w: weightOf(d, mode, ctxFor('elig:' + d.id)) })).filter((c) => c.w > 0);
  }
  function pickWeighted(list, rng) {
    const tot = list.reduce((s, c) => s + c.w, 0);
    if (!(tot > 0)) return null;
    let x = rng.next() * tot;
    for (const c of list) { x -= c.w; if (x < 0) return c; }
    return list[list.length - 1];
  }
  const bound = (def, ms) => Math.min(def.maxMs, Math.max(def.minMs, ms));

  // District steps (CONTRACTS-4 §2, PLAN-v2 §2): Japanese keeps its own steps (below) first; each other followed district
  // gets one step with its segment (role 'district'; the heaviest by weight when a track has several), in follow order.
  // One shared minutes budget: every district in the session gets an equal share, bounded by its segment's minMs and maxMs,
  // and Japanese composes in what is left; when the minimums do not fit, the district played most recently waits for a
  // later session. Mixing stays inside a district. Free play, Exam and the Cup compose as in v1.1; so does a player who
  // follows Japanese alone. dist: [{ t, away, last, extra }] from create(). Returns the steps.
  function compose(mode, T, ctxFor, opts, rng, base, dist) {
    const own = (dist || []).filter((x) => x.t !== 'ja'), jaOn = !dist || dist.some((x) => x.t === 'ja');
    if (!own.length || mode === 'cup' || mode === 'free' || mode === 'exam') return composeOne(mode, T, ctxFor, opts, rng, base);
    const picked = [];
    for (const x of own) {
      const list = Object.keys(segments).sort().map((id) => segments[id]).filter((d) => d.role === 'district' && trackOfSeg(d) === x.t)
        .map((d) => ({ id: d.id, def: d, w: weightOf(d, mode, ctxFor('elig:' + d.id, x.extra)) })).filter((c) => c.w > 0);
      if (!list.length) continue;
      const c = list.length === 1 ? list[0] : pickWeighted(list, rng.fork('district:' + x.t));
      picked.push(Object.assign({ c }, x));
    }
    if (!picked.length) return composeOne(mode, T, ctxFor, opts, rng, base); // nothing else can run: never an empty session
    // memory checks are person-level (CONTRACTS-5 §3): with Japanese resting they open the session here (with Japanese
    // on, its own block opens with them, as in v1.1); never in Calm
    const pre = [];
    if (!jaOn && (mode === 'guided' || mode === 'stories')) {
      const pid = opts.probe || (M.probes && M.probes.due ? guard(() => M.probes.due(base.state, base.now, base.tz, base.content), null, 'probes.due') : null);
      if (pid && segments[pid]) { const ms = bound(segments[pid], T * params.openerShare); pre.push({ kind: 'seg', id: pid, role: 'opener', plan: ms, def: segments[pid] }); T = Math.max(0, T - ms); }
    }
    const jaMin = jaOn ? (mode === 'calm' ? params.calmMinMs : params.coreMinMs + params.closeMinMs) : 0;
    const fits = () => jaMin + picked.reduce((s, x) => s + x.c.def.minMs, 0) <= T;
    while (picked.length > (jaOn ? 0 : 1) && !fits()) {
      let k = 0;
      for (let i = 1; i < picked.length; i++) if ((picked[i].last == null ? -Infinity : picked[i].last) > (picked[k].last == null ? -Infinity : picked[k].last)) k = i;
      picked.splice(k, 1);
    }
    const share = T / (picked.length + (jaOn ? 1 : 0)), alone = picked.length === 1 && !jaOn;
    const step = (x, ms, more) => Object.assign({ kind: 'seg', id: x.c.id, role: 'district', plan: ms, def: x.c.def, track: x.t, extra: x.extra }, more || {});
    const steps = [], opens = [], closes = [];
    let used = 0;
    for (const x of picked) {
      const d = x.c.def, ms = alone && d.aloneMaxMs ? Math.min(d.aloneMaxMs, Math.max(d.minMs, T)) : bound(d, share);
      used += ms;
      if (!alone && d.split && ms >= d.split.fromMs) {
        const a = step(x, ms * d.split.first, { split: 'a' }), b = step(x, ms - a.plan, { split: 'b', of: a });
        a.bMs = b.plan; opens.push(a); closes.unshift(b);
      } else steps.push(step(x, ms, alone && d.aloneMaxMs ? { max: d.aloneMaxMs } : null));
    }
    const ja = jaOn ? composeOne(mode, Math.max(jaMin, T - used), ctxFor, opts, rng, base) : [];
    // a memory check comes first, then the first parts
    let k = 0;
    while (k < ja.length && ja[k].kind === 'seg' && ja[k].role === 'opener' && ja[k].id.indexOf('probe-') === 0) k++;
    return pre.concat(ja.slice(0, k), opens, ja.slice(k), steps, closes);
  }

  // The steps of one district-free session (v1.1): [{ kind:'seg'|'core', id, role, plan (ms), part }].
  function composeOne(mode, T, ctxFor, opts, rng, base) {
    const steps = [], seg = (id, role, ms, extra) => Object.assign({ kind: 'seg', id, role, plan: ms, def: segments[id] }, extra || {});
    if (mode === 'cup') {
      const parts = ((opts.cup && opts.cup.parts) || []).filter((p) => segments[p.id]);
      for (const p of parts) steps.push(seg(p.id, 'module', p.ms || bound(segments[p.id], T / parts.length), { part: p, fixed: true }));
      return steps;
    }
    if (mode === 'free' && opts.pick && segments[opts.pick]) {
      const d = segments[opts.pick];
      // a district's own block picked in Play (opts.part, e.g. Word for word's Quick lines) reaches its segment as ctx.wfwPart
      const max = d.aloneMaxMs || d.maxMs;
      steps.push(seg(opts.pick, d.role === 'opener' || d.role === 'closer' ? d.role : 'module', Math.min(T, max), Object.assign({ max }, typeof opts.part === 'string' && opts.part ? { wfwPart: opts.part } : null)));
      return steps;
    }
    let used = 0;
    const roomFor = (ms, cap) => used + ms <= cap * T;
    // openers: a probe only when due (never in Calm: no scores there), then other openers by weight
    if (mode === 'guided' || mode === 'stories' || mode === 'calm') {
      const pid = mode === 'calm' ? null : opts.probe || (M.probes && M.probes.due ? guard(() => M.probes.due(base.state, base.now, base.tz), null, 'probes.due') : null);
      if (pid && segments[pid]) { const ms = bound(segments[pid], T * params.openerShare); if (roomFor(ms, params.openersMax)) { steps.push(seg(pid, 'opener', ms)); used += ms; } }
      for (const c of candidates('opener', mode, ctxFor).filter((x) => x.id.indexOf('probe-') !== 0).sort((a, b) => b.w - a.w)) {
        const ms = bound(c.def, T * params.openerShare);
        if (roomFor(ms, params.openersMax)) { steps.push(seg(c.id, 'opener', ms)); used += ms; }
      }
    }
    // main: the core, or Calm's main segment
    let main = { kind: 'core', id: 'core', role: 'core', part: 'main', plan: 0 };
    if (mode === 'calm') { const m = candidates('main', mode, ctxFor).sort((a, b) => b.w - a.w)[0]; if (m) main = seg(m.id, 'main', 0); }
    const usesCore = main.kind === 'core';
    // modules
    const mods = [];
    if (mode === 'guided' || mode === 'stories') {
      const share0 = moduleShare(base.known, base.sessions);
      const slots = mode === 'stories' ? params.storiesSlots : 1, share = mode === 'stories' && share0 > 0 ? Math.max(params.storiesShareMin, share0) : share0;
      const hist = segHistory(base.state);
      const cands = candidates('module', mode, ctxFor).map((c) => Object.assign({}, c, { w: c.w * (1 + params.lpGain * lpOf(hist, c.id)) * (hist.last[c.id] ? params.repeatDamp : 1) }));
      for (let s = 0; s < slots && share > 0 && cands.length; s++) {
        const c = pickWeighted(cands, rng);
        if (!c) break;
        const ms = bound(c.def, T * share);
        if (T - used - ms < Math.max(params.coreMinMs, T * params.coreMinShare)) break;
        mods.push(seg(c.id, 'module', ms)); used += ms;
      }
    }
    // closers: every eligible one, heaviest first, within the closers' share
    const closers = [];
    if (mode === 'guided' || mode === 'stories' || mode === 'calm') {
      let cu = 0;
      for (const c of candidates('closer', mode, ctxFor).sort((a, b) => b.w - a.w || (a.id < b.id ? -1 : 1))) {
        const ms = bound(c.def, T * params.closerShare), own = !!c.def.extraCloser;   // the echo closer has its own room (≤ 1 min)
        if ((!own && cu + ms > T * params.closersMax) || T - used - ms < (usesCore ? params.coreMinMs : 0)) continue;
        closers.push(seg(c.id, 'closer', ms)); if (!own) cu += ms; used += ms;
      }
    }
    const rest = Math.max(0, T - used), closeShare = 1 - M.session.params.closeStart;
    if (usesCore) {
      main.plan = rest * (1 - closeShare);
      steps.push(main);
      mods.forEach((m) => steps.push(m));
      steps.push({ kind: 'core', id: 'core', role: 'core', part: 'close', plan: rest * closeShare });
    } else {
      main.plan = rest;
      steps.push(main);
    }
    closers.forEach((c) => steps.push(c));
    return steps;
  }

  // Exam settings (PLAN §5): a date and a fixed set → successive relearning toward the date at a high retention target.
  function examOpts(state, now, tz) {
    const ex = state.game && state.game.exam;
    if (!ex || !Array.isArray(ex.ids) || typeof ex.day !== 'number') return null;
    const left = ex.day - M.util.dayIndex(now, tz);
    if (left < 0) return null;
    const ids = new Set(ex.ids);
    let unmet = 0;
    for (const id of ex.ids) if (!(state.items || {})[id + (id.indexOf('k:') === 0 ? '#kana' : '#mean')]) unmet++;
    // the target follows the days left (Exam copy in modes.js): 92% while the date is over a month away, then 95%
    const MP = M.modes && M.modes.params, far = MP && left > MP.examFarDays;
    const retention = far ? MP.examFarRetention : MP ? MP.examRetention : ex.retention || params.examRetention;
    return { relearn: { ids, gapDays: Math.max(1, Math.round(left * params.examGapShare)) }, maxNew: unmet, retention, left };
  }

  // create(state, content, now, rng, opts) → { id, next(nowMs, activeMs), record(res, meta), summary(), cueActive() }
  // opts = { minutes, retention, tz, mode, pick, cup, probe, has, part }. activeMs counts from this plan's start. part: a
  // district's own block chosen in Play (Free play only), passed to the picked segment as ctx.wfwPart.
  function create(state, content, now, rng, opts) {
    opts = opts || {};
    const U = M.util;
    state.items = state.items || {}; state.log = state.log || []; state.profile = state.profile || {};
    const set = state.profile.settings || {};
    let mode = opts.mode || set.mode || 'guided';
    if (MODES.indexOf(mode) < 0) mode = 'guided';
    const minutes = opts.minutes || set.minutes || 15, T = minutes * 60000, tz = opts.tz || 0;
    let retention = opts.retention || set.retention || 0.85;
    const coreOpts = {};
    if (mode === 'exam') {
      const ex = examOpts(state, now, tz);
      if (ex) { retention = Math.max(retention, ex.retention); Object.assign(coreOpts, { relearn: ex.relearn, maxNew: ex.maxNew }); } else mode = 'guided';
    }
    if (mode === 'free' && !(opts.pick && segments[opts.pick])) { if (opts.pick === 'review') coreOpts.maxNew = 0; }
    if (mode === 'stories') coreOpts.intakeFactor = params.storiesIntake;
    // districts the player follows (CONTRACTS-4 §2; Japanese alone for a v1.1 save); with others, Japanese's break is
    // the time since its own last answer
    const fol = M.track && M.track.followed ? M.track.followed(state) : ['ja'];
    const multi = fol.some((t) => t !== 'ja');
    // welcome back after a break (R5 2.5): likely-kept items first, then a catch-up by priority, no new pile on top
    const away = multi ? awayTrack(state, now, 'ja') : awayDays(state, now), welcome = away != null && away >= params.breakDays && (mode === 'guided' || mode === 'stories' || mode === 'calm');
    if (welcome) {
      coreOpts.welcome = true;
      const dueNow = M.storeSchema && M.storeSchema.derive ? M.storeSchema.derive(state, now, { tz, retention }).due : 0;
      if (dueNow > params.breakPile) coreOpts.maxNew = 0; else coreOpts.intakeFactor = Math.min(coreOpts.intakeFactor || 1, 0.5);
    }
    // a plateau change (overload): half as many new words for a week
    if (M.plateau && M.plateau.intakeFactor(state, now) < 1) coreOpts.intakeFactor = (coreOpts.intakeFactor || 1) * M.plateau.intakeFactor(state, now);
    // a morning session puts last evening's new words first (sleep bridge, R1 2.10)
    const hour0 = hourOf(now, tz);
    if (hour0 >= params.morningFrom && hour0 < params.morningTo) coreOpts.bridgeFirst = true;
    const sid = U.uid(rng.fork('sid'));
    let n = 0;
    const nextId = () => sid + '-' + (++n);
    const base = { state, content, now, tz, mode, minutes, retention, known: known(state, content), sessions: (state.sessions || []).length,
      day: U.dayIndex(now, tz), hour: hourOf(now, tz), fixed: null, has: opts.has || null };
    const ctxFor = (label, extra) => Object.assign({}, base, { rng: rng.fork('seg:' + label) }, extra || {});
    // what a district's segment sees besides the base: its track, its content, its own break (days since its last answer,
    // null before the first), the session id and the one trial-id counter (for a segment that issues its own ids)
    const contents = {};
    const extraOf = (t) => ({ track: t, content: t in contents ? contents[t] : (contents[t] = M.track.contentOf(t, state)), away: awayTrack(state, now, t), sid, nextId });
    const dist = multi ? fol.map((t) => ({ t, last: t === 'ja' ? null : M.track.lastPlayed(state, t), extra: t === 'ja' ? null : extraOf(t) })) : null;
    const steps = compose(mode, T, ctxFor, opts, rng.fork('compose'), base, dist);
    const usesCore = steps.some((s) => s.kind === 'core');
    if (mode === 'calm' && usesCore) coreOpts.intakeFactor = params.calmIntake; // Calm without its Drift segment: a gentler core
    // a segment's error: in summary().errors and in the app's error log right away, once per distinct message (at most 20)
    const errors = [];
    const err = (where, e) => { const m = where + ': ' + (e && e.message ? e.message : e); if (errors.length < 20 && errors.indexOf(m) < 0) { errors.push(m); report(where, e); } };
    const inl = [];
    if (usesCore) for (const id of Object.keys(inlines).sort()) {
      const d = inlines[id];
      if (!(d.modes && d.modes[mode] > 0)) continue;
      const st = d.prepare ? guard(() => d.prepare(ctxFor('inline:' + id)), null, id + '.prepare', err) : {};
      if (st) inl.push({ id, def: d, st });
    }
    let core = null, coreMs = 0, coreN = 0, cur = 0, lastA = null, lastStep = null, lastTrial = null, lastAt = now, tailAdded = false, ended = false;
    const open = {}, tally = { n: 0, correct: 0 };
    const plannedAfter = (i) => steps.slice(i + 1).reduce((s, x) => s + (x.done ? 0 : x.plan), 0);

    function startStep(st, a, nowMs) {
      st.started = true; st.ms = 0;
      const avail = T - a - plannedAfter(cur);
      if (st.kind === 'core') {
        if (st.part === 'main') {
          const mainMs = Math.max(params.coreMinMs * M.session.params.closeStart, avail);
          const total = mainMs / M.session.params.closeStart;
          const closeStep = steps.find((x) => x.kind === 'core' && x.part === 'close');
          if (closeStep) closeStep.plan = total - mainMs;
          core = M.session.create(state, content, now, rng.fork('core'), Object.assign({ minutes: total / 60000, retention, tz, holdClose: !!closeStep, sid, nextId, has: base.has }, coreOpts));
          st.budget = mainMs;
        } else if (st.part === 'close') { st.budget = Math.max(params.closeMinMs, avail); core.releaseClose(); core.setBudget(coreMs + st.budget); }
        else { st.budget = Math.max(0, T - a - plannedAfter(cur)); core.reopen(); core.setBudget(coreMs + st.budget); }
        return true;
      }
      const d = st.def;
      if (st.split === 'b') { // the second part of a step that began earlier: at least its last calls, whatever the middle took
        st.src = st.of.src; st.grace = d.grace || 0;
        if (!st.src || typeof st.src.part !== 'function') return false;
        st.budget = Math.max(params.partMinMs, avail);
        guard(() => st.src.part('b', st.budget), null, st.id + '.part', err);
        return true;
      }
      st.budget = st.fixed ? st.plan : Math.min(st.max || d.maxMs, Math.max(st.plan, avail));
      if (!st.fixed && st.budget < d.minMs * 0.5 && st.role !== 'main') return false; // no room left: skip it
      st.grace = d.grace || 0;
      let extra = st.fixed ? { fixed: Object.assign({}, opts.cup, { part: st.part }) } : districtExtra(st, nowMs);
      if (st.wfwPart) extra = Object.assign({}, extra || {}, { wfwPart: st.wfwPart });
      if (st.split === 'a') extra = Object.assign({}, extra || {}, { split: { bMs: st.bMs } });
      st.src = guard(() => d.create(ctxFor(st.id + ':' + cur, extra), st.budget), null, st.id + '.create', err);
      return !!st.src;
    }
    // A district's step (or another district's segment picked in Free play): its extras, with the time the step starts.
    function districtExtra(st, nowMs) {
      const t = st.track || trackOfSeg(st.def);
      if (t === 'ja' || !M.track) return null;
      return Object.assign({}, st.extra || extraOf(t), typeof nowMs === 'number' ? { now: nowMs } : null);
    }
    function issue(tr, st, owner, x) {
      // a segment that issues its own ids from ctx.nextId (plan.trackSegment) keeps them
      if (owner !== 'core') { if (!(owner === 'seg' && st.src && st.src.ownIds && tr.id)) tr.id = nextId(); } else coreN++;
      tr.seg = owner === 'core' ? 'core' : owner === 'inline' ? x.id : st.id;
      if (owner === 'seg') tr.phase = st.role;
      else if (owner === 'inline' && !tr.phase) tr.phase = core && core.phase ? core.phase() : 'review';
      open[tr.id] = { tr, st, owner, x };
      lastStep = st; lastTrial = tr; st.dealt = (st.dealt || 0) + 1;
      return tr;
    }
    // a source that must not be cut now (Word for word's first rehearsal, the tutorial) says so
    const holds = (st) => !!(st && st.src && typeof st.src.hold === 'function' && guard(() => st.src.hold(), false, st.id + '.hold', err));
    // The first part of a split step is over: the second one keeps the time it still needs (src.wants(), 0: nothing is left
    // to do), and the rest of the session gets the difference.
    function settle(st) {
      const b = st.split === 'a' && st.src && typeof st.src.wants === 'function' ? steps.find((x) => x.of === st && !x.started) : null, ms = b ? guard(() => st.src.wants(), null, st.id + '.wants', err) : null;
      if (typeof ms !== 'number') return;
      if (ms <= 0) { b.plan = 0; b.done = true; } else b.plan = Math.min(b.plan, Math.max(params.partMinMs, ms));
    }
    function pull(st, nowMs) {
      if (st.kind === 'core') {
        if (st.part !== 'close') for (const x of inl) {
          if (!x.def.insert) continue;
          const tr = guard(() => x.def.insert(x.st, { n: coreN, t: core ? Math.min(1, coreMs / core.budget()) : 0, phase: core && core.phase ? core.phase() : 'warm' }), null, x.id + '.insert', err);
          if (tr) return issue(tr, st, 'inline', x);
        }
        let tr = null;
        try { tr = core.next(nowMs, coreMs); } catch (e) { err('core.next', e); }
        if (!tr) return null;
        for (const x of inl) if (x.def.decorate) { try { x.def.decorate(tr, x.st); } catch (e) { err(x.id + '.decorate', e); } }
        return issue(tr, st, 'core');
      }
      if (st.ms >= st.budget + (st.grace || 0) && st.split !== 'b' && !holds(st)) return null; // hard stop past the grace
      let tr = null;
      try { tr = st.src.next(nowMs, st.ms); } catch (e) { err(st.id + '.next', e); }
      return tr ? issue(tr, st, 'seg') : null;
    }
    function next(nowMs, activeMs) {
      if (ended) return null;
      const a = activeMs != null ? activeMs : nowMs - now;
      if (lastA != null && lastStep) { const dt = Math.max(0, a - lastA); lastStep.ms += dt; if (lastStep.kind === 'core') coreMs += dt; }
      lastA = a;
      if (a >= T + params.hardGraceMs && !holds(steps[cur])) { ended = true; return null; }
      for (let guard = 0; guard < 64; guard++) {
        if (cur >= steps.length) {
          // time left after every step: a review-only tail on the core, once
          if (!tailAdded && core && T - a >= params.tailMinMs && mode !== 'cup' && mode !== 'free' && !steps.some((x) => x.split === 'b' && x.dealt)) { tailAdded = true; steps.push({ kind: 'core', id: 'core', role: 'core', part: 'tail', plan: T - a }); continue; }
          ended = true; return null;
        }
        const st = steps[cur];
        if (st.done) { cur++; continue; }
        // the middle of the session ended early: the review tail comes before the part that closes the session, not after it
        if (st.split === 'b' && !st.started && !tailAdded && core && T - a - st.plan >= params.tailMinMs) { tailAdded = true; steps.splice(cur, 0, { kind: 'core', id: 'core', role: 'core', part: 'tail', plan: T - a - st.plan }); continue; }
        if (!st.started && !startStep(st, a, nowMs)) { st.done = true; cur++; continue; }
        if (st.kind !== 'core' && st.split !== 'b' && a >= T + (st.role === 'closer' ? params.closerLateMs : st.grace || 0) && !holds(st)) { st.done = true; cur++; settle(st); continue; }
        const tr = pull(st, nowMs);
        if (tr) return tr;
        st.done = true; cur++; settle(st);
      }
      ended = true; return null;
    }
    function logSeg(tr, res, meta, st) {
      const study = tr.fmt === 'study', ns = !study && !!(tr.skipFeedback || (meta && meta.skipFeedback));
      const e = { id: tr.id, ex: tr.ex || null, seg: tr.seg, phase: tr.phase, key: tr.key || null, fac: tr.facet || null, fmt: tr.fmt || null,
        correct: study ? true : !!res.correct, near: !!res.near, rtMs: res.rtMs == null ? null : res.rtMs, hint: !!res.hint, at: res.at };
      if (res.conf != null) e.conf = res.conf;
      if (res.cueTap) e.cueTap = 1;
      if (res.idk) e.idk = 1; // "I don't know" (CONTRACTS-3 §2)
      if (ns) e.ns = 1;
      if (st && st.fixed) e.fixed = 1;
      const x = scalars(res.x);
      if (x) e.x = x; // an exercise's own measurement fields (Word for word: exact share, answer mode, cue level …)
      state.log.push(e);
      if (state.log.length > params.logMax) trimLog(state.log);
      if (!study && !ns) { tally.n++; if (res.correct) tally.correct++; }
    }
    // a segment that logs its own rows (plan.trackSegment: the session engine writes them) is only counted here
    function countSeg(tr, res, meta) {
      const ns = tr.fmt !== 'study' && !!(tr.skipFeedback || (meta && meta.skipFeedback));
      if (tr.fmt !== 'study' && !ns) { tally.n++; if (res.correct) tally.correct++; }
    }
    function record(res, meta) {
      const o = res && open[res.id];
      if (!o) return null;
      delete open[res.id];
      if (typeof res.at === 'number') lastAt = res.at;
      if (o.owner === 'core') {
        const out = core.record(res);
        for (const x of inl) if (x.def.record) { try { x.def.record(res, o.tr, x.st); } catch (e) { err(x.id + '.record', e); } }
        return out;
      }
      let info = null;
      try { info = o.owner === 'inline' ? (o.x.def.record ? o.x.def.record(res, o.tr, o.x.st) : null) : (o.st.src.record ? o.st.src.record(res) : null); }
      catch (e) { err((o.owner === 'inline' ? o.x.id : o.st.id) + '.record', e); }
      if (o.owner === 'seg' && o.st.src && o.st.src.logs) countSeg(o.tr, res, meta); else logSeg(o.tr, res, meta, o.st);
      return { event: (info && info.event) || null, grade: null, info: info || null };
    }
    function summary() {
      const cs = core ? core.summary() : { n: 0, correct: 0, newN: 0, newKana: 0, newWords: 0, newGrammar: 0, phases: {}, retest: { n: 0, correct: 0 }, due0: 0, dueLeft: 0, quota: 0, events: [], newKeys: [] };
      const segs = [];
      for (const st of steps) {
        if (st.kind !== 'seg' || !st.src || st.split === 'b') continue; // both parts of a split step are one row
        const s = guard(() => (st.src.summary ? st.src.summary() : null), null, st.id + '.summary', err) || {};
        const row = { id: st.id, role: st.role, title: s.title || st.def.title || st.id, lines: Array.isArray(s.lines) ? s.lines.slice(0, 6) : [], n: s.n || 0, correct: s.correct || 0, ms: (st.ms || 0) + (st.split === 'a' ? steps.filter((x) => x.of === st).reduce((m, x) => m + (x.ms || 0), 0) : 0) };
        // per-answer marks (1 right, 0 wrong, 2 "I don't know", in order: the Weekly Cup's share grid) and the planned count, when given
        if (Array.isArray(s.marks)) row.marks = s.marks.slice(0, 200).map((m) => (m === 2 ? 2 : m ? 1 : 0));
        if (typeof s.of === 'number') row.of = s.of;
        if (s.phase) row.phase = s.phase;
        segs.push(row);
      }
      return Object.assign({}, cs, { id: sid, mode, start: now, end: lastAt, activeMs: lastAt - now, minutes, segs, nAll: cs.n + tally.n, correctAll: cs.correct + tally.correct,
        welcome: !!coreOpts.welcome, away: away == null ? null : Math.round(away),
        steps: steps.map((s) => (s.kind === 'core' ? 'core:' + s.part : s.role + ':' + s.id)), errors: errors.slice(), errorsReported: true });
    }
    function cueActive() {
      if (lastTrial && lastTrial.cueBtn) return true;
      for (const x of inl) if (x.def.active && guard(() => x.def.active(x.st), false, x.id + '.active', err)) return true;
      return false;
    }
    // Clips the planned segments may draw on (def.audio(ctx) → keys), so the runner can load lazy packs before the set.
    function audioKeys() {
      const out = [];
      for (const st of steps) {
        if (st.kind !== 'seg' || !st.def || typeof st.def.audio !== 'function' || st.split === 'b') continue;
        const k = guard(() => st.def.audio(ctxFor('audio:' + st.id, st.fixed ? { fixed: Object.assign({}, opts.cup, { part: st.part }) } : st.wfwPart ? { wfwPart: st.wfwPart } : null)), null, st.id + '.audio', err);
        if (Array.isArray(k)) k.forEach((x) => out.push(x));
      }
      return out;
    }
    // A cue tap that came between trials goes to the trial before it (inline defs with tap(st, id, trial) hear of it).
    function cueTap(id) {
      const e = state.log.slice(-40).reverse().find((x) => x.id === id);
      if (e) e.cueTap = 1;
      for (const x of inl) if (x.def.tap) { try { x.def.tap(x.st, id, lastTrial && lastTrial.id === id ? lastTrial : null); } catch (er) { err(x.id + '.tap', er); } }
    }
    return { id: sid, mode, next, record, summary, cueActive, cueTap, audioKeys, _debug: { steps, core: () => core, inl } };
  }

  // Free play: every segment that plays in Free mode, with its title and one line.
  function list(mode) {
    mode = mode || 'free';
    return Object.keys(segments).sort().map((id) => segments[id]).filter((d) => d.modes && d.modes[mode] > 0)
      .map((d) => ({ id: d.id, title: d.title || d.id, blurb: d.blurb || '', role: d.role, ex: d.ex || [], track: trackOfSeg(d) }));
  }

  // list(mode) with an `ok` flag per segment: whether its eligible() says it can run now (Free play shows the rest as "not yet").
  // Segments of districts the player does not follow are left out (Japanese's are always listed, as in v1.1).
  function listCtx(state, content, now, tz, mode) {
    return { state, content, now, tz: tz || 0, mode, minutes: 10, retention: 0.85, known: known(state, content), sessions: (state.sessions || []).length,
      day: M.util.dayIndex(now, tz || 0), hour: hourOf(now, tz || 0), fixed: null, has: null, rng: M.rng.make('plan-list/' + now) };
  }
  const ctxOfTrack = (base, state, now, t) => (t === 'ja' ? base : Object.assign({}, base, { track: t, content: M.track.contentOf(t, state), away: awayTrack(state, now, t) }));
  function listFor(state, content, now, tz, mode) {
    mode = mode || 'free';
    const base = listCtx(state, content, now, tz, mode);
    const fol = M.track && M.track.followed ? M.track.followed(state) : ['ja'];
    return list(mode).filter((x) => x.track === 'ja' || fol.indexOf(x.track) >= 0)
      .map((x) => Object.assign({}, x, { ok: guard(() => { const d = segments[x.id]; return !d.eligible || Number(d.eligible(ctxOfTrack(base, state, now, x.track))) > 0; }, false, x.id + '.eligible') }));
  }
  // Whether one segment can run now (its eligible() with its district's context), followed or not: the Districts page
  // offers a short round only then.
  function canRun(state, content, now, tz, segId, mode) {
    const d = segments[segId];
    if (!d) return false;
    const base = listCtx(state, content, now, tz, mode || 'free');
    return !!guard(() => !d.eligible || Number(d.eligible(ctxOfTrack(base, state, now, trackOfSeg(d)))) > 0, false, segId + '.eligible');
  }

  // A district segment backed by the shared session engine on another track (CONTRACTS-4 §2): warm-up, reviews by FSRS,
  // new items by the track's teaching order, the close re-test. It deals with the plan's trial-id counter and logs its own
  // rows (seg = its id). def: { id (default the track id), title, blurb, ex, modes, minMs, maxMs, grace, eligible(ctx),
  // session: extra options for M.session.create }.
  function trackSegment(track, def) {
    def = def || {};
    const id = def.id || track;
    return register(id, Object.assign({ role: 'district', title: id, modes: { guided: 1, stories: 1, calm: 1, free: 1 }, minMs: 90000, maxMs: 600000 }, def, {
      track,
      create(ctx, budget) {
        const s = M.session.create(ctx.state, ctx.content, ctx.now, ctx.rng,
          Object.assign({ minutes: budget / 60000, retention: ctx.retention, tz: ctx.tz, has: ctx.has }, def.session || {}, { track, seg: id, sid: ctx.sid, nextId: ctx.nextId }));
        return { ownIds: true, logs: true, session: s, next: (nowMs, ms) => s.next(nowMs, ms), record: (res) => s.record(res),
          summary: () => { const x = s.summary(); return { title: def.title || id, lines: [], n: x.n, correct: x.correct, newN: x.newN }; } };
      }
    }));
  }

  // parts: Free play passes a picked district segment its part (Play's "Start Quick lines" waits for this flag)
  M.plan = Object.assign(M.plan || {}, { register, inline, segments, inlines, create, list, listFor, params, MODES, known, moduleShare, segHistory, lpOf, examOpts, compose, composeOne, awayDays,
    awayTrack, trackSegment, trackOfSeg, scalars, canRun, parts: true });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
