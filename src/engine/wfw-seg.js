// Word for word: the plan segment 'wfw' and the track 'wfw' (CONTRACTS-4 §4, §6; CONTRACTS-6 §5). A round of this district is
// a rehearsal (src/engine/wfw-round.js), a Quick lines block when Play asks for it, or the Weekly Cup's fixed round. Trials
// carry what the exercise needs; the exercise writes its outcome to t.out (src/ex/wfw/*) and record() reads it. Also here:
// the Shelf's word-for-word ideas (passageTrial, recordAttempt: the rules of v2.0), the clips a round may play, and what
// comes next in words. Pure apart from the guarded M.game.event calls.
(function (M) { 'use strict';
  const DAY = 86400000;
  const params = { minMs: 120000, maxMs: 450000, aloneMaxMs: 900000, split: { first: 0.62, fromMs: 240000 }, grace: 60000, pieceAfter: 6, forcePart: null, cupN: 5, cupMax: 12 };
  const W = () => M.wfw, Q = () => M.wfwQuick;

  function knownWords(state) {
    const out = new Set();
    for (const k in state.items || {}) if (/^w:\d+#mean$/.test(k) && state.items[k] && state.items[k].fsrs) out.add(k.slice(0, -5));
    return out;
  }
  // Word for word's own passages (lines of every field, Pieces, Japanese sentences); the Shelf's word-for-word ideas (track
  // mat) are dealt by the Shelf's segment
  function vbRecords(state) {
    const out = [];
    for (const k in state.items || {}) if (k.slice(-3) === '#vb' && k.indexOf('mat/') !== 0) out.push({ id: k.slice(0, -3), r: state.items[k] });
    return out;
  }
  // The next line of the Piece in progress, for a screen that names it (reads only): { p, pc, prev } or null
  function pieceNext(state, ix, w, now, tz) {
    const items = state.items || {};
    for (const pc of ix.pieces) {
      const pr = w && w.pieces && w.pieces[pc.id];
      if (!pr || pr.done) continue;
      const k = pc.lines.findIndex((l) => !items[l.id + '#vb']);
      if (k < 0) continue;
      const prev = k > 0 ? items[pc.lines[k - 1].id + '#vb'] : null;
      if (prev && W().dayOf(prev.first, tz) >= W().dayOf(now, tz)) return null; // one new line of a Piece a day
      return { p: pc.lines[k], pc, prev: k > 0 ? pc.lines[k - 1] : null };
    }
    return null;
  }

  // ---------- the Weekly Cup's round (CONTRACTS-5 §3): the same lines for everyone for a seed ----------
  // ctx.fixed is the Cup ({ seed, part: { id: 'wfw', fixed: { seed, n } } }; a seed or n on ctx.fixed itself also works).
  // The lines are made from the Quick-lines vocabulary with the seed alone, never taken from the training lines (a Cup
  // round must not touch the player's records or the held-out protocol), read once at the player's own pace and told back
  // with first letters, the same answer mode on every device, without audio. Marks per line for the share grid: 1 every
  // word right on its first letter, 0 otherwise, 2 "I don't know".
  function cupSpec(ctx) {
    const f = ctx.fixed || {}, pf = (f.part && f.part.fixed) || {};
    return { seed: String(pf.seed || f.seed || 'cup'), n: Math.max(1, Math.min(params.cupMax, pf.n || f.n || params.cupN)) };
  }
  function cupLines(content, seed, n) {
    const ix = W().index(content), Qv = ix.quick;
    if (!Qv) return [];
    const rng = M.rng.make(seed + '/wfw'), used = new Set(), out = [];
    for (let g = 0; out.length < n && g < n * 12; g++) { const s = Q().line(rng, Qv, used); if (out.indexOf(s) < 0) out.push(s); }
    return out.map((s, i) => W().enPassage('cup.' + (i + 1), s, { band: 1, who: null, kind: 'cup' }));
  }
  function cupSegment(ctx) {
    const sp = cupSpec(ctx), ps = cupLines(ctx.content, sp.seed, sp.n), rng = M.rng.make(sp.seed + '/wfw/frame');
    const trials = ps.map((p, i) => ({ ex: 'wfw', fmt: 'wfw', key: null, pid: p.id, passage: p, track: 'wfw', lang: 'en', step: 'cup', cue: 4, exp: 1, delayMs: 0, mod: 0, rate: 1,
      force: 'letters', arm: 'pl', softCapMs: W().softCapMs(p), frame: { listener: W().params.listeners[rng.int(W().params.listeners.length)], speaker: null, place: null, cue: null },
      fresh: false, cup: { k: i + 1, of: ps.length } }));
    let k = 0;
    const marks = [], tally = { lines: 0, ok: 0, words: 0, exact: 0 };
    return {
      next() { return k < trials.length ? trials[k++] : null; },
      record(res) {
        const t = trials.find((x) => x.id === res.id && !x.done) || trials[k - 1];
        if (!t || t.done) return null;
        t.done = true;
        const o = t.out || {}, f = o.first || { share: 0, exact: 0, total: 0 };
        tally.lines++; tally.words += f.total || 0; tally.exact += o.idk ? 0 : f.exact || 0;
        const right = !o.idk && f.share === 1;
        if (right) tally.ok++;
        marks.push(o.idk ? 2 : right ? 1 : 0);
        return null;
      },
      summary() {
        return { title: 'Word for word', lines: tally.lines ? [tally.ok + ' of ' + tally.lines + (tally.lines === 1 ? ' line' : ' lines') + ' word for word · ' + tally.exact + ' of ' + tally.words + ' words'] : [],
          n: tally.lines, correct: tally.ok, marks: marks.slice(), of: trials.length };
      },
      cup: true, _trials: trials
    };
  }

  // ---------- a Quick lines block (Play only since v2.1) ----------
  function quickSegment(ctx) {
    const st = ctx.state, rng = ctx.rng, now = ctx.now, w = W().prof(st), ix = W().index(ctx.content), issued = [], queue = [], stats = { quick: 0, words: 0, exact: 0 }, profileId = (st.profile && st.profile.id) || 'local';
      const open = Q().recallOpen(w, now);
    if (open) queue.push({ ex: 'wfw-quick', fmt: 'quick', key: null, step: 'recall', qb: open.id, ago: Math.max(1, Math.round((now - open.at) / DAY)), force: 'type' });
    const qid = 'q' + W().hash(profileId + '/' + now).toString(36);
    const pl = Q().plan(rng.fork('quick'), ix.quick);
    // the answer mode of a block: first letters on touch screens, typing elsewhere (the exercise decides when the plan
    // does not say; the block keeps the mode of its first line)
    const touchMode = ctx.touch == null ? null : ctx.touch ? 'letters' : 'type';
    queue.push({ ex: 'wfw-quick', fmt: 'study', key: null, step: 'intro', qb: qid, n: pl.seq.length, skipFeedback: true });
    pl.seq.forEach((li, i) => queue.push({ ex: 'wfw-quick', fmt: 'quick', key: null, step: 'line', qb: qid, qi: i, text: pl.lines[li], readMs: Q().readMs(pl.lines[li]), mode: touchMode, rep: pl.rep.indexOf(li) >= 0 ? 1 : 0 }));
    queue.push({ ex: 'wfw-quick', fmt: 'study', key: null, step: 'end', qb: qid, skipFeedback: true });
    let begun = false;
    return {
      next(nowMs, segMs) {
        if (!queue.length) return null;
        const t = queue.shift();
        if (t.step === 'intro' && !begun) { begun = true; Q().begin(w, qid, nowMs, pl, touchMode); }
        if (t.step === 'end') t.block = Q().store(w).blocks.find((b) => b.id === qid) || null;
        issued.push(t); return t;
      },
      record(res) {
        const t = issued.find((x) => x.id === res.id) || issued.find((x) => !x.done); if (!t) return null;
        t.done = true;
        const o = t.out || {}, at = res.at || now;
        if (t.step === 'line') {
          stats.quick++; stats.words += o.total || 0; stats.exact += o.exact || 0;
          const b = Q().note(w, qid, t.qi, o.share || 0, at);
          if (b && !b.mode && o.mode) b.mode = o.mode;
        }
        if (t.step === 'recall') { const b = Q().store(w).blocks.find((x) => x.id === t.qb); if (b) Q().recallSave(w, b, o.match || null, at); }
        return null;
      },
      summary() {
        const b = Q().store(w).blocks.find((x) => x.id === qid), lines = [];
        if (stats.quick) lines.push(stats.quick + ' quick lines · ' + stats.exact + ' of ' + stats.words + ' words exact');
        if (b && b.slope) lines.push('Hidden repeats: ' + (b.slope.slope >= 0 ? '+' : '') + Math.round(b.slope.slope * 100) + ' points per repeat (revealed next time)');
        return { title: 'Quick lines', lines, n: stats.quick, correct: stats.exact };
      },
      _queue: queue, _w: w, quick: true
    };
  }

  function createSegment(ctx, budgetMs) {
    if (ctx && ctx.fixed) return cupSegment(ctx);
    if ((ctx.wfwPart || params.forcePart) === 'quick') return quickSegment(ctx);
    return M.wfwRound.create(ctx, budgetMs, { split: ctx.split || null });
  }
  function eligible() { return 1; }
  // Clips a round may play, so that their packs load before it (about a megabyte each): the round is played through on a
  // copy of the state, once taking every first card and once every second, and the lines it shows or asks are listed. A
  // line that comes otherwise is read. None in the Cup or a Quick lines block.
  function audio(ctx) {
    if (!ctx || ctx.fixed || (ctx.wfwPart || params.forcePart) === 'quick' || !M.wfwRound || typeof ctx.now !== 'number') return [];
    const out = new Set(), C = ctx.content;
    for (const side of [0, 1]) {
      const st = Object.assign({}, ctx.state, { items: copyVb(ctx.state.items), profile: Object.assign({}, ctx.state.profile, { wfw: ctx.state.profile && ctx.state.profile.wfw ? JSON.parse(JSON.stringify(ctx.state.profile.wfw)) : undefined }) });
      if (!st.profile.wfw) delete st.profile.wfw;
      const min = (ctx.minutes || 8) * 60000, budget = Math.min(min, params.aloneMaxMs), seg = M.wfwRound.create(Object.assign({}, ctx, { state: st, rng: M.rng.make('clips'), has: null, dry: true }), budget, null);
      let ms = 0;
      for (let k = 0; k < 80; k++) {
        const t = seg.next(ctx.now + ms, ms); if (!t) break;
        t.id = 'dry' + k;
        const p = t.pid ? W().passage(C, t.pid) : null, N = p ? p.toks.length : 1;
        (t.cards || []).forEach((c) => { const a = M.wfwRound.clipOf(W().passage(C, c.pid)); if (a) out.add(a); });
        if (t.audio) out.add(t.audio);
        t.out = t.step === 'cards' ? { pick: t.cards[side].pid } : t.step === 'pocket' ? { pid: null } : t.step === 'setup' ? { sound: true } : t.step === 'look' ? { by: t.by } : { mode: 'letters', right: true, first: { exact: N, total: N }, prompts: [], slips: [] };
        ms += t.step === 'look' ? 25000 : t.step === 'cards' ? 5000 : 25000;
        seg.record({ id: t.id, at: ctx.now + ms, correct: true });
      }
    }
    return Array.from(out);
  }
  const copyVb = (items) => { const o = {}; for (const k in items || {}) o[k] = k.slice(-3) === '#vb' && items[k] ? JSON.parse(JSON.stringify(items[k])) : items[k]; return o; };

  // ---------- passages another segment deals (the Shelf's word-for-word ideas, track mat): Word for word's own rules ----------
  // passageTrial(state, p, step, { rng, part }) → a trial for the 'wfw' exercise (the passage travels with it): 'look' (a
  // first reading), 'later' (its first recall, after other items), 'new' (both in one, when nothing else can come between),
  // 'review', 'cold'. The dealer creates the record when it issues a new one (W().newRec, t.fresh) and records every trial
  // with recordAttempt.
  function passageTrial(st, p, step, o) {
    o = o || {};
    const r = (st.items || {})[p.id + '#vb'] || null, cold = step === 'cold', look = step === 'look', rng = o.rng || M.rng.make('pt/' + p.id);
    const t = { ex: 'wfw', fmt: look ? 'study' : 'wfw', key: p.id + '#vb', pid: p.id, passage: p, track: p.track, lang: p.lang, step, v1: true, strip: [], tut: null,
      cue: 4, exp: step === 'new' ? 2 : 0, delayMs: 0, mod: 0, rate: 1, ask: cold ? 'type' : 'own', force: cold ? 'type' : null, arm: 'pl', softCapMs: W().softCapMs(p), audio: null, play: false, lastFirst: false,
      frame: { listener: W().listenerFor(r, rng, cold, null), speaker: null, place: null, cue: null, mat: { title: p.title || '', part: o.part || null, first: p.words.slice(0, 2).join(' ') } },
      fresh: step === 'new' || look };
    return look ? Object.assign(t, { by: 'read', looks: 1, habit: null, gist: false, gloss: [], prev: null }) : t;
  }
  // recordAttempt(state, t, res, { now, tz }) → W().apply's outcome; writes the row's fields (res.x, as for the rehearsal)
  // with the schedule's stability before the attempt, and tells the game when the passage became known cold
  function recordAttempt(st, t, res, o) {
    o = o || {};
    const out = t.out || {}, first = out.first || { share: 0, exact: 0, total: 0, extra: 0 }, at = (res && res.at) || o.now;
    const r0 = (st.items || {})[t.key], sec = typeof out.ms === 'number' ? Math.round(out.ms / 100) / 10 : null;
    if (t.step === 'look') {
      if (r0) { r0.lastExp = at; r0.seen = at; r0.upd = at; }
      if (res && typeof res === 'object') res.x = { st: 'look', by: 'read', sc: sec, lg: t.lang, sz: t.passage ? t.passage.size : null, cr: null, n: 1 };
      return null;
    }
    if (res && typeof res === 'object' && M.wfwRound && M.wfwRound.row) res.x = M.wfwRound.row(t, out, t.passage, { gap: r0 && r0.lastExp != null ? Math.max(0, Math.round((at - (out.ms || 0) - r0.lastExp) / 1000)) : null, sec, S: r0 && r0.vb && typeof r0.vb.S === 'number' ? Math.round(r0.vb.S * 100) / 100 : null });
    const a = W().apply(st, t.pid, { v1: true, at, tz: o.tz || 0, step: t.step, mode: out.mode || 'type', cue: out.cue != null ? out.cue : t.cue, share: out.idk ? 0 : first.share,
      exact: first.exact, total: first.total, extra: first.extra, hints: out.hints || 0, sugg: !!out.sugg, idk: !!out.idk, exposed: !!out.exposed, ctx: out.ctx || (t.frame && t.frame.listener) || '' });
    if (a && a.known && M.game && typeof M.game.event === 'function') { try { M.game.event({ type: 'vb-cold', track: t.track, id: t.pid }); } catch (e) { /* the game layer reports its own */ } }
    return a;
  }

  // a district segment (CONTRACTS-4 §2, CONTRACTS-6 §5): never drawn as a Japanese module; its step opens and closes the
  // session when other steps share it and it has four minutes or more
  if (M.plan && M.plan.register) M.plan.register('wfw', { role: 'district', track: 'wfw', title: 'Word for word', blurb: 'Lines you carry past a minute, past a night, past a week, word for word.',
    ex: ['wfw', 'wfw-quick', 'wfw-spot', 'wfw-over'], modes: { guided: 1, stories: 1, calm: 1, free: 1 }, minMs: params.minMs, maxMs: params.maxMs, aloneMaxMs: params.aloneMaxMs, split: params.split, grace: params.grace, eligible, audio, create: createSegment });

  // What comes next in this district, one line in words for Today and Play (never a count; held-out checks stay
  // unannounced). Reads the save without changing it.
  function nextLine(state, now, tz) {
    const n = W().nextUp(state, now, tz || 0, M.content);
    if (n.kind === 'open' && n.topic) return 'First the line you took along: ' + n.topic + '.';
    if (n.kind === 'due' && n.topic) return 'A line comes back: ' + n.topic + '.';
    return vbRecords(state).length ? 'New lines to carry past a minute, then past a night.' : 'Your first lines: read them, then tell them back after a minute.';
  }
  // The track (CONTRACTS-4 §2): practice lines in English and Pieces, practised through the segment only.
  function registerTrack() {
    if (!M.track || typeof M.track.register !== 'function' || (M.track.get && M.track.get('wfw'))) return false;
    try {
      M.track.register({ id: 'wfw', kind: 'practice', title: 'Word for word', blurb: 'Tell lines back exactly, then again days later until you know them cold.', lang: 'en',
        content: () => M.content, index: (content) => ({ byId: W().index(content).byId }),
        teach: { nextBatch: () => [] }, facets: { of: () => ['vb'], canOpen: (f) => f === 'vb' },
        build: () => null,
        check: (input, target, kind, opts) => { const r = M.wfwScore.score(target, input, opts); return { ok: r.exact === r.total && !r.extra, near: r.near > 0, diag: null, score: r }; },
        segments: ['wfw'], next: nextLine });
      return true;
    } catch (e) { if (M.errors && M.errors.add) M.errors.add('wfw.track', e.message); return false; }
  }
  registerTrack();
  M.wfwSeg = { params, knownWords, vbRecords, pieceNext, createSegment, eligible, audio, registerTrack, cupSpec, cupLines, cupSegment, quickSegment, passageTrial, recordAttempt, nextLine };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
