// Word for word: the plan segment 'wfw' and the track 'wfw' (CONTRACTS-4 §4, §6). One segment serves the whole district:
// passages (new lines with a later retry in the same session, reviews on an expanding schedule, cold checks a week after
// the last exposure, Spot the original, held-out checks, Pieces line by line and their recitals; Japanese passages from
// sentences and story lines once the player knows enough words) or, every few days, a Quick lines block. Trials carry what
// the exercise needs; the exercise writes its outcome to t.out (src/ex/wfw/*) and record() reads it. Pure apart from the
// guarded M.game.event call for a passage known cold.
(function (M) { 'use strict';
  const DAY = 86400000;
  const params = { minMs: 120000, maxMs: 360000, grace: 60000, endSlackMs: 25000, newMax: 2, reviewMax: 6, coldMax: 2, laterGap: 2,
    est: { new: 55000, later: 30000, review: 35000, cold: 35000, spot: 15000, held: 40000, held7: 35000, recital: 90000 }, pieceAfter: 6, firstNew: 2, forcePart: null,
    cupN: 5, cupMax: 12, breakDays: 4, welcomePile: 8 };
  const W = () => M.wfw, Q = () => M.wfwQuick;

  function knownWords(state) {
    const out = new Set();
    for (const k in state.items || {}) if (/^w:\d+#mean$/.test(k) && state.items[k] && state.items[k].fsrs) out.add(k.slice(0, -5));
    return out;
  }
  // Word for word's own passages (English lines, Pieces, Japanese passages); the Shelf's word-for-word ideas (track mat)
  // are dealt by the Shelf's segment
  function vbRecords(state) {
    const out = [];
    for (const k in state.items || {}) if (k.slice(-3) === '#vb' && k.indexOf('mat/') !== 0) out.push({ id: k.slice(0, -3), r: state.items[k] });
    return out;
  }
  // Days since the district's last attempt (when the plan does not say: the newest passage record), null before any
  function awayOf(recs, now) {
    let last = null;
    for (const x of recs) if (x.r && typeof x.r.seen === 'number' && (last == null || x.r.seen > last)) last = x.r.seen;
    return last == null ? null : Math.max(0, (now - last) / DAY);
  }
  // Japanese passages the player can meet now: at most 20 % unknown words, short enough for the length dimension,
  // lines of stories already read first.
  function jaNext(state, content, w, known, exclude) {
    if (known.size < W().params.jaWordsMin) return [];
    const done = (id) => !!(M.stories && M.stories.completed && M.stories.completed(state, id));
    const maxBand = w.dims.ja.len, out = [];
    for (const p of W().jaIndex(content).list) {
      // at least three phrase groups (a one-piece line is not a line to tell back), short enough for the length dimension
      if (p.band > maxBand || p.chunks.length < 3 || exclude.has(p.id) || (state.items || {})[p.id + '#vb']) continue;
      const ws = p.words || [], unk = ws.filter((x) => !known.has(x)).length;
      if (!ws.length || unk / ws.length > W().params.jaUnknownMax) continue;
      out.push({ p, pri: (p.src === 'story' && p.story && done(p.story) ? 0 : 1) * 10 + (unk ? 1 : 0) });
    }
    out.sort((a, b) => a.pri - b.pri || a.p.band - b.p.band || (a.p.id < b.p.id ? -1 : 1));
    return out.map((x) => x.p);
  }
  // The next English line: unmet lines of the current length band first, then shorter ones.
  function enNext(state, ix, w, exclude) {
    const band = w.dims.en.len, items = state.items || {};
    const free = ix.lines.filter((p) => !items[p.id + '#vb'] && !exclude.has(p.id));
    for (let b = band; b >= 1; b--) { const l = free.filter((p) => p.band === b); if (l.length) return l; }
    return free.filter((p) => p.band <= band + 1);
  }
  // A Piece in progress: its next line once the line before was met on an earlier day; a recital once its lines are
  // known with few cues.
  function pieceNext(state, ix, w, now, tz) {
    const items = state.items || {};
    for (const pc of ix.pieces) {
      const pr = w.pieces[pc.id];
      if (!pr || pr.done) continue;
      for (const r of pc.recite) {
        if (items[r.id + '#vb']) continue;
        const lines = pc.lines.slice(r.piece.from, r.piece.to);
        if (lines.every((l) => { const x = items[l.id + '#vb']; return x && x.cue >= 3 && x.vb && x.vb.reps >= 2; })) return { p: r, recital: true, pc };
      }
      const k = pc.lines.findIndex((l) => !items[l.id + '#vb']);
      if (k < 0) continue;
      const prev = k > 0 ? items[pc.lines[k - 1].id + '#vb'] : null;
      if (prev && W().dayOf(prev.first, tz) >= W().dayOf(now, tz)) return null; // one new line of a Piece a day
      return { p: pc.lines[k], pc, prev: k > 0 ? pc.lines[k - 1] : null };
    }
    return null;
  }
  // Start the next Piece (in order) once the player has met enough lines and none is in progress.
  function pieceStart(state, ix, w, now) {
    if (ix.pieces.some((pc) => w.pieces[pc.id] && !w.pieces[pc.id].done)) return null;
    const met = ix.lines.filter((p) => (state.items || {})[p.id + '#vb']).length;
    if (met < params.pieceAfter) return null;
    const pc = ix.pieces.find((x) => !w.pieces[x.id]);
    if (!pc) return null;
    w.pieces[pc.id] = { at: now }; w.upd = now;
    return pc;
  }

  function frameFor(p, r, rng, cold, ix) {
    const listener = W().listenerFor(r, rng, cold, p.who);
    const f = { listener, speaker: p.who || null, place: p.place || null, cue: p.cue || null };
    if (p.piece) {
      const pc = ix.pieces.find((x) => x.id === p.piece.id);
      f.piece = { id: p.piece.id, title: pc ? pc.title : '', by: pc ? pc.by : '', line: p.piece.line, n: p.piece.n, recital: p.kind === 'recital', from: p.piece.from, to: p.piece.to };
      if (p.kind === 'piece' && p.piece.line > 0 && pc) f.prev = pc.lines[p.piece.line - 1].text;
    }
    return f;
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

  function createSegment(ctx, budgetMs) {
    if (ctx && ctx.fixed) return cupSegment(ctx);
    // v2.1: every round except Quick lines and the Cup is a rehearsal (src/engine/wfw-round.js)
    if (M.wfwRound && M.wfwRound.on() && ctx.wfwPart !== 'quick') return M.wfwRound.create(ctx, budgetMs, { split: ctx.split || null });
    const st = ctx.state, C = ctx.content, rng = ctx.rng, now = ctx.now, tz = ctx.tz || 0;
    const w = W().prof(st), ix = W().index(C), issued = [], queue = [], stats = { n: 0, words: 0, exact: 0, lines: 0, cold: 0, known: 0, spot: 0, spotOk: 0, quick: 0 };
    const events = [];
    const profileId = (st.profile && st.profile.id) || 'local';
    const known = knownWords(st);
    const metLines = ix.lines.filter((p) => (st.items || {})[p.id + '#vb']).length;
    let twist = null;
    if (w.ev.length && (!w.evSeen || w.ev[w.ev.length - 1].at > w.evSeen)) twist = w.ev[w.ev.length - 1];
    const trialBase = (p, step, extra) => {
      const r = (st.items || {})[p.id + '#vb'] || null, cold = step === 'cold' || step === 'held7' || step === 'twin7';
      const lang = p.lang, dims = w.dims[lang] || {};
      // English lines with clips: the voice dimension picks another voice than the speaker's own (rotating with each
      // attempt), mod hides the text, rate speeds the clip; a held-out line always has the fixed protocol (text, the home
      // voice, normal speed), so its check compares like with like
      const ea = lang === 'en' ? W().enAudio(p) : null, held = step === 'held';
      const voiceKey = ea ? (dims.voice && !held && ea.others.length ? ea.others[(r ? (r.h || []).length : 0) % ea.others.length] : ea.home) : null;
      const t = Object.assign({ ex: 'wfw', fmt: 'wfw', key: p.id + '#vb', pid: p.id, track: p.track, lang, step,
        cue: step === 'new' || step === 'held' ? 4 : cold ? 4 : r ? r.cue : W().params.cueStart,
        exp: step === 'held' ? 1 : step === 'new' ? (dims.exp ? 1 : 2) : 0, delayMs: step === 'new' ? W().params.delays[dims.delay || 0] : 0,
        mod: lang === 'ja' ? dims.mod || 0 : ea && !held ? dims.mod || 0 : 0, rate: lang === 'ja' || (ea && !held) ? W().params.rates[dims.rate || 0] : 1,
        audio: voiceKey, voice: voiceKey && voiceKey !== (ea && ea.home) ? voiceKey.split('@')[1] : null,
        force: cold || step === 'held' ? 'type' : null, arm: r ? r.arm : W().armOf(profileId, p.id, w, now, step === 'held').arm, softCapMs: W().softCapMs(p),
        frame: frameFor(p, r, rng.fork('f' + p.id + step), cold, ix), fresh: step === 'new' || step === 'held' }, extra || {});
      if (step === 'new' && t.delayMs === 0) t.span = true;
      return t;
    };
    // what is waiting: held-out checks, cold checks (a week after the last exposure, whether or not the schedule asks,
    // for lines practised down to few cues), reviews the schedule asks for
    const recs = vbRecords(st), firstRound = !recs.length;
    const held7 = recs.filter((x) => W().heldDue(x.r, now)).map((x) => ({ p: W().passage(C, x.id), r: x.r })).filter((x) => x.p);
    // twins' week checks (S2): the trained arm of "kept"; the check stands in for that day's review or cold check
    const twinSet = W().twins(st, tz);
    const twin7 = recs.filter((x) => twinSet.has(x.id) && W().twinDue(x.r, now)).map((x) => ({ p: W().passage(C, x.id), r: x.r })).filter((x) => x.p);
    const twinIds = new Set(twin7.map((x) => x.p.id));
    const due = recs.filter((x) => !(x.r.ho && !x.r.ho.done) && !twinIds.has(x.id) && W().isDue(x.r, now, tz))
      .map((x) => ({ p: W().passage(C, x.id), r: x.r, R: W().recall(x.r, now) })).filter((x) => x.p)
      .sort((a, b) => (a.R == null ? -1 : a.R) - (b.R == null ? -1 : b.R) || (a.p.id < b.p.id ? -1 : 1));
    const cold = recs.filter((x) => W().coldDue(x.r, now) && x.r.cue >= 3 && !twinIds.has(x.id)).map((x) => ({ p: W().passage(C, x.id), r: x.r })).filter((x) => x.p)
      .sort((a, b) => a.r.lastExp - b.r.lastExp || (a.p.id < b.p.id ? -1 : 1));
    const coldIds = new Set(cold.map((x) => x.p.id)), reviews = due.filter((x) => !coldIds.has(x.p.id));
    // welcome back after the district's own break (R5 2.5, as Japanese does it): passages most likely kept first (the
    // highest stability), no new line on top of a long wait, no Quick lines block; no counts anywhere
    const away = typeof ctx.away === 'number' ? ctx.away : awayOf(recs, now), waiting = held7.length + twin7.length + cold.length + reviews.length;
    const welcome = !firstRound && away != null && away >= params.breakDays && waiting > 0;
    if (welcome) {
      const S = (x) => (x.r && x.r.vb && x.r.vb.S) || 0;
      const byKept = (a, b) => S(b) - S(a) || (a.p.id < b.p.id ? -1 : 1);
      reviews.sort(byKept); cold.sort(byKept);
    }
    // a Quick lines block every few days, on a day with little waiting (or when picked)
    const part = ctx.wfwPart || params.forcePart;
    const quickMode = part === 'quick' || (part !== 'passages' && !welcome && Q().due(w, now, metLines) && waiting <= 2);
    // ---------- a Quick lines block ----------
    if (quickMode) {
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
    // ---------- passages ----------
    const est = params.est, used = new Set();
    let planned = 0;
    const room = (ms) => planned + ms <= budgetMs + params.grace;
    const add = (t, ms) => { queue.push(t); used.add(t.pid); planned += ms; };
    // new passages: a Piece line, an English line (one in six held out), a Japanese passage
    const news = [];
    let pn = pieceNext(st, ix, w, now, tz);
    if (!pn && pieceStart(st, ix, w, now)) pn = pieceNext(st, ix, w, now, tz);
    if (pn) news.push({ p: pn.p, step: pn.recital ? 'recital' : 'new' });
    const jaList = jaNext(st, C, w, known, used), enList = enNext(st, ix, w, used);
    const jaFirst = jaList.length && (metLines + recs.length) % 2 === 1;
    const pushEn = () => { const p = enList.shift(); if (p) news.push({ p, step: !firstRound && W().isHeld(profileId, p.id) ? 'held' : 'new' }); };
    const pushJa = () => { const p = jaList.shift(); if (p) news.push({ p, step: 'new' }); };
    while (news.length < params.newMax + 1 && (enList.length || jaList.length)) { if (jaFirst) { pushJa(); pushEn(); } else { pushEn(); pushJa(); } }
    // order: a warm review, the first new line, reviews and checks between, each new line's retry two or more trials later
    // the very first round is short (two band-1 lines, about a minute after the practice); a quiet day (nothing to review)
    // takes one more new line, so each retry still has two trials before it
    const nNew = firstRound ? params.firstNew : welcome ? (waiting > params.welcomePile ? 0 : 1) : budgetMs < 180000 ? 1 : params.newMax + (reviews.length || cold.length ? 0 : 1);
    const laters = [];
    const takeReview = () => { const x = reviews.shift(); if (x && !used.has(x.p.id) && room(est.review)) { add(trialBase(x.p, 'review'), est.review); return true; } return false; };
    const takeCold = () => { const x = cold.shift(); if (x && !used.has(x.p.id) && room(est.cold)) { add(trialBase(x.p, 'cold'), est.cold); return true; } return false; };
    // the held line's week check is the typed attempt alone: a Spot the original right after it would follow the line
    // shown in full (review2-science S4), so the check completes the hold-out by itself (held7spot is no longer dealt)
    const takeHeld7 = () => {
      const x = held7.shift(); if (!x || used.has(x.p.id) || !room(est.held7)) return false;
      add(trialBase(x.p, 'held7'), est.held7);
      return true;
    };
    const takeTwin7 = () => { const x = twin7.shift(); if (!x || used.has(x.p.id) || !room(est.held7)) return false; add(trialBase(x.p, 'twin7'), est.held7); return true; };
    const takeNew = () => {
      const x = news.shift(); if (!x || used.has(x.p.id)) return false;
      const ms = x.step === 'recital' ? est.recital : x.step === 'held' ? est.held : est.new + est.later;
      if (!room(ms) && queue.length) return false;
      const t = trialBase(x.p, x.step === 'recital' ? 'review' : x.step);
      if (x.step === 'recital') { t.recital = true; t.fresh = true; t.cue = 3; t.exp = 0; }
      add(t, ms);
      if (x.step === 'new') laters.push({ p: x.p, at: queue.length });
      return true;
    };
    // a retry needs two other trials since its line; one that cannot get them waits for tomorrow's review
    const flushLater = () => {
      for (let i = 0; i < laters.length; i++) {
        const l = laters[i];
        if (queue.length - l.at >= params.laterGap) { queue.push(trialBase(l.p, 'later')); laters.splice(i, 1); i--; }
      }
    };
    if (welcome) { takeReview() || takeCold(); takeCold() || takeReview(); } // a likely-kept start
    else takeReview();
    let nn = 0;
    for (let guard = 0; guard < 40; guard++) {
      let did = false;
      if (nn < nNew && takeNew()) { nn++; did = true; }
      flushLater();
      if (takeHeld7()) did = true;
      if (takeTwin7()) did = true;
      if (takeCold()) did = true;
      if (takeReview()) did = true;
      flushLater();
      if (!did) break;
    }
    flushLater();
    // Spot the original: one passage met before today whose paraphrases make a balanced set (W.spotSets)
    // (a line also told back today gets its spot after that attempt, never before it)
    const spotPool = recs.filter((x) => !(x.r.ho && !x.r.ho.done) && W().dayOf(x.r.first, tz) < W().dayOf(now, tz))
      .map((x) => W().passage(C, x.id)).filter((p) => p && p.lang === 'en' && W().spotSets(p));
    if (spotPool.length) {
      const sp = spotPool[rng.int(spotPool.length)], ls = W().lureSet(sp, rng.fork('spot'));
      let at = -1; queue.forEach((t, i) => { if (t.pid === sp.id) at = i; });
      if (ls) queue.splice(at >= 0 ? at + 1 : Math.min(queue.length, 2), 0, { ex: 'wfw-spot', fmt: 'spot', key: sp.id + '#vb', pid: sp.id, step: 'spot', options: ls.options, answerIdx: ls.answerIdx, pivot: ls.pivot, frame: frameFor(sp, null, rng.fork('sf'), false, ix) });
    }
    // meaning first (randomised per passage; a plateau can turn it on for a week) and the first trial's twist note
    const pool = ix.lines;
    for (const t of queue) {
      if (t.ex !== 'wfw') continue;
      if (t.arm === 'mf' && t.step === 'new') {
        const p = W().passage(C, t.pid);
        const g = W().gistFor(p, p.lang === 'ja' ? W().jaIndex(C).list.slice(0, 400) : pool, rng.fork('g' + t.pid));
        if (g) t.gist = g;
      }
    }
    if (twist && queue.length) { queue[0].twist = W().notice ? W().notice(twist) : { label: twist.label, reason: twist.reason }; w.evSeen = twist.at; }
    if (welcome && queue.length) queue[0].welcome = { days: Math.round(away) };
    // Overheard lines (wfw-over): days after a line was heard in passing, the round asks what was said (after its first
    // step, never first); otherwise, now and then, a moment to just listen between two steps. Never in the first round
    // or a welcome-back round. Their rows carry the line's id without a facet, so no schedule ever counts them.
    const OV = M.wfwOver;
    if (OV && !firstRound && !welcome && queue.length >= 2) {
      const ask = OV.nextAsk(w, ix, now), ov = OV.store(w);
      if (ask) queue.splice(1, 0, { ex: 'wfw-over', fmt: 'wfw', key: ask.id, pid: ask.id, passage: ask, track: 'wfw', lang: 'en', step: 'ask', cue: 4, force: 'type',
        ago: Math.max(1, Math.round((now - ov.h[ask.id]) / DAY)), first: !ov.toldAsk, audio: (W().enAudio(ask) || {}).home || null,
        frame: { speaker: ask.who, place: ask.place, cue: ask.cue, listener: null } });
      else {
        const hp = OV.nextHear(w, ix, now, metLines), ea = hp && W().enAudio(hp);
        if (hp && ea) queue.splice(Math.min(2, queue.length), 0, { ex: 'wfw-over', fmt: 'study', key: hp.id, pid: hp.id, passage: hp, track: 'wfw', lang: 'en', step: 'hear',
          audio: ea.home, first: !ov.told, frame: { speaker: hp.who, place: hp.place, cue: hp.cue, listener: null }, skipFeedback: true });
      }
    }
    // a Piece known by heart: done (profile.wfw.pieces[id].done, which the game reads) and 'piece-known' once per Piece
    // (CONTRACTS-5 §2), at the first of its whole recital known cold or every line known cold
    function pieceDone(id, at) {
      const pc = ix.pieces.find((x) => x.id === id), pr = w.pieces[id];
      if (!pc || !pr || pr.known) return;
      pr.known = at; if (!pr.done) pr.done = at; w.upd = at;
      if (M.game && typeof M.game.event === 'function') { try { M.game.event({ type: 'piece-known', track: 'wfw', id }); } catch (e) { /* the game layer reports its own */ } }
      events.push({ kind: 'piece', id, label: 'Known by heart', reason: '“' + pc.title + '”, told back word for word a week after you last saw it.' });
    }
    function pieceKnown(id, at) {
      const pc = ix.pieces.find((x) => x.id === id);
      if (pc && pc.lines.every((l) => { const x = (st.items || {})[l.id + '#vb']; return x && x.known; })) pieceDone(id, at);
    }
    let closed = false;
    function close(at) {
      if (closed) return; closed = true;
      for (const lang of ['en', 'ja']) { const ev = W().closeRound(w, lang, at); if (ev) events.push(ev); }
    }
    return {
      next(nowMs, segMs) {
        if (!queue.length || (segMs != null && segMs >= budgetMs - params.endSlackMs && !(queue[0] && queue[0].step === 'later'))) { close(nowMs); return null; }
        const t = queue.shift();
        if (t.fresh && !(st.items || {})[t.pid + '#vb']) W().newRec(st, t.pid, nowMs, W().armOf(profileId, t.pid, w, now, t.step === 'held'), w, t.step === 'held');
        issued.push(t); return t;
      },
      record(res) {
        const t = issued.find((x) => x.id === res.id) || issued.find((x) => !x.done); if (!t) return null;
        t.done = true;
        const o = t.out || {}, at = res.at || now;
        if (t.ex === 'wfw-over') {
          if (t.step === 'hear' && o.heard) M.wfwOver.heard(w, t.pid, at);
          if (t.step === 'ask' && o.first && M.wfwOver.asked(w, t.pid, at, o.idk ? 0 : o.first.share, o.first.mk, o.first.mo)) {
            stats.over = { exact: o.idk ? 0 : o.first.exact || 0, total: o.first.total || 0, days: t.ago };
          }
          return null;
        }
        if (t.ex === 'wfw-spot') {
          stats.spot++; if (res.correct) stats.spotOk++;
          const r = (st.items || {})[t.key];
          if (r) {
            r.spot = r.spot || [0, 0]; r.spot[0]++; if (res.correct) r.spot[1]++;
            if (t.step === 'held7spot') W().apply(st, t.pid, { at, tz, step: 'held7spot', mode: 'spot', cue: 4, share: res.correct ? 1 : 0, exact: 0, total: 0 });
            else { r.lastExp = at; r.upd = at; }
          }
          return null;
        }
        const first = o.first || { share: 0, exact: 0, total: 0, extra: 0 };
        // the schedule's stability just before this attempt goes into the log row (measurement reads it, CONTRACTS-5 §3)
        const r0 = (st.items || {})[t.key];
        if (res && typeof res === 'object') { res.x = res.x || {}; res.x.S = r0 && r0.vb && typeof r0.vb.S === 'number' ? Math.round(r0.vb.S * 100) / 100 : null; }
        const a = W().apply(st, t.pid, { at, tz, step: t.step, mode: o.mode || 'type', cue: o.cue != null ? o.cue : t.cue, share: o.idk ? 0 : first.share,
          exact: first.exact, total: first.total, extra: first.extra, hints: o.hints || 0, sugg: !!o.sugg, idk: !!o.idk, exposed: !!o.exposed, ctx: o.ctx || (t.frame && t.frame.listener) || '' });
        stats.n++; stats.lines++; stats.words += first.total || 0; stats.exact += o.idk ? 0 : first.exact || 0;
        // the difficulty window: first tries with the words to produce (not tiles, not a recital)
        if (!t.recital && (o.mode || 'type') !== 'tiles' && t.step !== 'held7' && t.step !== 'twin7') { w.win[t.lang] = w.win[t.lang] || []; w.win[t.lang].push(o.idk ? 0 : first.share || 0); }
        // the verbatim span: immediate recall of a new line (working memory, never long-term memory)
        if (t.span && !o.idk && o.mode === 'type') {
          const sp = w.span[t.lang] = w.span[t.lang] || { best: 0, n: 0 };
          sp.n++; if ((first.share || 0) >= 0.9 && (first.total || 0) > sp.best) { sp.best = first.total; sp.at = at; }
        }
        if (a && a.cold) stats.cold++;
        if (a && a.known) {
          stats.known++;
          if (M.game && typeof M.game.event === 'function') { try { M.game.event({ type: 'vb-cold', track: t.track, id: t.pid }); } catch (e) { /* the game layer reports its own */ } }
          const pp = W().passage(C, t.pid);
          if (pp && pp.kind === 'piece') pieceKnown(pp.piece.id, at);
        }
        // a Piece is done (known by heart) when its whole-piece recital is known cold, or when every line of it is
        if (t.recital && a && a.known) { const p = W().passage(C, t.pid); if (p && p.piece && p.piece.to === p.piece.n && p.piece.from === 0) pieceDone(p.piece.id, at); }
        w.upd = at;
        if (w.win[t.lang] && w.win[t.lang].length >= W().params.roundMax) { const ev = W().closeRound(w, t.lang, at); if (ev) { events.push(ev); return { event: ev }; } }
        return a && a.known ? { event: { kind: 'known', id: t.pid } } : null;
      },
      summary() {
        const lines = [];
        if (stats.lines) lines.push(stats.lines + (stats.lines === 1 ? ' line' : ' lines') + ' told back · ' + stats.exact + ' of ' + stats.words + ' words exact on the first try');
        if (stats.spot) lines.push('Spot the original: ' + stats.spotOk + ' of ' + stats.spot);
        if (stats.known) lines.push('Known cold: ' + stats.known + (stats.known === 1 ? ' line' : ' lines') + ' you can now say exactly, a week or more later');
        if (welcome) lines.unshift('Welcome back: this round started with the lines you most likely kept.');
        if (stats.over) lines.push('Overheard: ' + stats.over.exact + ' of ' + stats.over.total + ' words kept from a line you heard once, ' + stats.over.days + (stats.over.days === 1 ? ' day' : ' days') + ' ago, without trying');
        events.forEach((e) => lines.push((e.kind === 'plateau' ? 'Changed: ' : e.label + ': ') + e.reason));
        return { title: 'Word for word', lines, n: stats.lines + stats.spot, correct: stats.exact };
      },
      _queue: queue, _w: w, welcome
    };
  }
  function eligible() { return 1; }
  // Clips the segment may play: Japanese passages due or next (lazy packs load before the set); none in the Cup.
  function audio(ctx) {
    if (ctx && ctx.fixed) return [];
    const st = ctx.state, C = ctx.content, out = [], now = ctx.now, tz = ctx.tz || 0;
    // English clips load by pack (about a megabyte each), so only what this session may play: passages waiting today
    // (their final view can play the line), the next new lines and the next line of the Piece in progress
    const en = (p) => { const a = W().enAudio(p); if (a) { out.push(a.home); a.others.forEach((k) => out.push(k)); } };
    const waiting = (r) => typeof now !== 'number' || W().isDue(r, now, tz) || (W().coldDue(r, now) && r.cue >= 3) || W().heldDue(r, now);
    for (const x of vbRecords(st)) { const p = W().passage(C, x.id); if (p && p.audioKey) out.push(p.audioKey); else if (p && waiting(x.r)) en(p); }
    const w = W().prof(st), ix = W().index(C);
    jaNext(st, C, w, knownWords(st), new Set()).slice(0, 4).forEach((p) => { if (p.audioKey) out.push(p.audioKey); });
    enNext(st, ix, w, new Set()).slice(0, 4).forEach(en);
    const items = st.items || {}, prog = ix.pieces.find((pc) => w.pieces[pc.id] && !w.pieces[pc.id].done);
    const metN = ix.lines.filter((p) => items[p.id + '#vb']).length;
    const pc = prog || (metN >= params.pieceAfter ? ix.pieces.find((x) => !w.pieces[x.id]) : null);
    if (pc) { const k = pc.lines.findIndex((l) => !items[l.id + '#vb']); if (k >= 0) en(pc.lines[k]); }
    // Overheard lines: the next one to hear, and the one an ask may replay
    if (M.wfwOver && typeof now === 'number') {
      const hp = M.wfwOver.nextHear(w, ix, now, metN), ap = M.wfwOver.nextAsk(w, ix, now);
      [hp, ap].forEach((p) => { const a = p && W().enAudio(p); if (a) out.push(a.home); });
    }
    return out;
  }
  // ---------- passages another segment deals (the Shelf's word-for-word ideas, track mat): Word for word's own rules ----------
  // passageTrial(state, p, step, { rng, part }) → a trial for the 'wfw' exercise (the passage travels with it); the
  // dealer creates the record when it issues a new one (W().newRec) and records attempts with recordAttempt.
  function passageTrial(st, p, step, o) {
    o = o || {};
    const r = (st.items || {})[p.id + '#vb'] || null, cold = step === 'cold', rng = o.rng || M.rng.make('pt/' + p.id);
    return { ex: 'wfw', fmt: 'wfw', key: p.id + '#vb', pid: p.id, passage: p, track: p.track, lang: p.lang, step,
      cue: step === 'new' || cold ? 4 : r ? r.cue : W().params.cueStart, exp: step === 'new' ? 2 : 0, delayMs: 0, mod: 0, rate: 1,
      force: cold ? 'type' : null, arm: 'pl', softCapMs: W().softCapMs(p),
      frame: { listener: W().listenerFor(r, rng, cold, null), speaker: null, place: null, cue: null, mat: { title: p.title || '', part: o.part || null, first: p.words.slice(0, 2).join(' ') } },
      fresh: step === 'new' };
  }
  // recordAttempt(state, t, res, { now, tz }) → W().apply's outcome; logs the schedule's stability before the attempt
  // (res.x.S) and tells the game when the passage became known cold
  function recordAttempt(st, t, res, o) {
    o = o || {};
    const out = t.out || {}, first = out.first || { share: 0, exact: 0, total: 0, extra: 0 }, at = (res && res.at) || o.now;
    const r0 = (st.items || {})[t.key];
    if (res && typeof res === 'object') { res.x = res.x || {}; res.x.S = r0 && r0.vb && typeof r0.vb.S === 'number' ? Math.round(r0.vb.S * 100) / 100 : null; }
    const a = W().apply(st, t.pid, { at, tz: o.tz || 0, step: t.step, mode: out.mode || 'type', cue: out.cue != null ? out.cue : t.cue, share: out.idk ? 0 : first.share,
      exact: first.exact, total: first.total, extra: first.extra, hints: out.hints || 0, sugg: !!out.sugg, idk: !!out.idk, exposed: !!out.exposed, ctx: out.ctx || (t.frame && t.frame.listener) || '' });
    if (a && a.known && M.game && typeof M.game.event === 'function') { try { M.game.event({ type: 'vb-cold', track: t.track, id: t.pid }); } catch (e) { /* the game layer reports its own */ } }
    return a;
  }

  // a district segment (CONTRACTS-4 §2): never drawn as a Japanese module; one step of its own when the district is followed
  if (M.plan && M.plan.register) M.plan.register('wfw', { role: 'district', track: 'wfw', title: 'Word for word', blurb: 'Read a line, then tell it back exactly. It comes back over days until you can say it cold.',
    ex: ['wfw', 'wfw-quick', 'wfw-spot', 'wfw-over'], modes: { guided: 1, stories: 1, calm: 1, free: 1 }, minMs: params.minMs, maxMs: params.maxMs, grace: params.grace, eligible, audio, create: createSegment });

  // What comes next in this district, one line in words for Today and Play (never a count; held-out checks stay
  // unannounced). Reads the save without changing it.
  function nextLine(state, now, tz) {
    const recs = vbRecords(state), C = M.content;
    if (recs.some((x) => W().coldDue(x.r, now) && x.r.cue >= 3)) return 'A line from a week or more ago, told back with no help.';
    if (recs.some((x) => !(x.r.ho && !x.r.ho.done) && W().isDue(x.r, now, tz))) return 'Lines from your last days come back with fewer hints.';
    const ix = C ? W().index(C) : null, wp = state && state.profile && state.profile.wfw;
    if (ix && wp && wp.pieces) for (const pc of ix.pieces) {
      const pr = wp.pieces[pc.id];
      if (pr && !pr.done && pc.lines.some((l) => !(state.items || {})[l.id + '#vb'])) return 'The next line of “' + pc.title + '”.';
    }
    return recs.length ? 'A new line to tell back exactly.' : 'Your first lines: read one, hide it, tell it back exactly.';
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
  M.wfwSeg = { params, knownWords, vbRecords, jaNext, enNext, pieceNext, pieceStart, createSegment, eligible, audio, registerTrack, cupSpec, cupLines, cupSegment, passageTrial, recordAttempt, nextLine };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
