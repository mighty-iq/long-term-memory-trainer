// Word for word, v2.1: how far a line has come (CONTRACTS-6 §1, §3, §4). Pure: time comes in.
// A line climbs named stations by the real gap since it was last seen: a minute · five minutes · overnight · three days ·
// a week · known cold · three weeks, then twice as long each time. One rule moves it (move() below); preview() and apply()
// both use it, so the feedback on screen and the record never disagree. Also here: what "right" means, which phrases go
// into the repair, the word Line! gives, and the totals other screens read.
//  • A gap counts as met up to 6 hours early (a player who comes at eight instead of nine still has his "three days"), a
//    day ends at four in the night, and "overnight" needs a later day and at least 4 hours (a round across midnight is one
//    evening).
//  • A right answer never lowers a line. After a miss on a later day the line earns its stations again from the real gaps
//    (1, 3, 7, 7 days), which is the rule of CONTRACTS-6 §1 as written.
//  • A record without `st` is one of v2.0: it enters at 6 when known cold, else at 3, with its next attempt.
(function (M) { 'use strict';
  const MIN = 60000, HOUR = 3600000, DAY = 86400000;
  const W = () => M.wfw;
  const params = { right: 0.9, five: 4 * MIN, early: 6 * HOUR, night: 4 * HOUR, farDays: 21, slipsKeep: 4, histKeep: 8, heldDays: 11, twinMaxDays: 25, heldDaysV20: 7, rest: 3 };
  // number, code, gap that earns it (ms; null: a later local day)
  const STATIONS = [
    { n: 0, code: null, gap: 0 }, { n: 1, code: 'minute', gap: 0 }, { n: 2, code: 'five', gap: params.five }, { n: 3, code: 'over', gap: null },
    { n: 4, code: 'three', gap: 3 * DAY }, { n: 5, code: 'week', gap: 7 * DAY }, { n: 6, code: 'cold', gap: 7 * DAY }, { n: 7, code: 'far', gap: params.farDays * DAY }];
  // the highest station a way of answering can reach, and the best distance it can show
  const CAP = { type: 7, letters: 5, quick: 4, tiles: 4 };
  const capOf = (mode) => CAP[mode] || 4;
  const codeOf = (st) => (STATIONS[st] ? STATIONS[st].code : null);

  // ---------- time ----------
  let zone = 0; // the player's offset (Date.getTimezoneOffset) of the round that is running: preview() gets no tz
  const setZone = (tz) => { zone = tz || 0; };
  const tzOf = (o) => (o && typeof o.tz === 'number' ? o.tz : zone);
  // A player's day ends in the night, at four: what he does after midnight belongs to that evening, and the morning after it is
  // "the next day".
  const dayOf = (t, tz) => Math.floor((t - (tz || 0) * MIN - params.night) / DAY);
  const nextDay = (t, tz) => (dayOf(t, tz) + 1) * DAY + (tz || 0) * MIN + params.night;
  const laterDay = (last, at, tz) => last != null && dayOf(at, tz) > dayOf(last, tz) && at - last >= params.night;
  // The highest station whose gap the real gap meets: 5 at most for moving, 7 for the best distance.
  function earned(last, at, tz, far) {
    if (last == null) return 0;
    if (!laterDay(last, at, tz)) return at - last >= params.five ? 2 : 1;
    const g = at - last + params.early;
    return far && g >= params.farDays * DAY ? 7 : g >= 7 * DAY ? 5 : g >= 3 * DAY ? 4 : 3;
  }
  // When a line may be asked again after an answer given at `at` (it was shown in full then).
  function dueAfter(st, fg, at, tz) {
    if (st < 3) return nextDay(at, tz);
    if (st >= 7) return at + 2 * (fg || params.farDays) * DAY;
    return at + STATIONS[st + 1].gap;
  }

  // ---------- records ----------
  const isV20 = (r) => !!r && typeof r.st !== 'number';
  const stOf = (r) => (!r ? 0 : isV20(r) ? (r.known ? 6 : 3) : r.st);
  // The best distance of a record of v2.0, read from its history (the same rule for the gaps between its attempts).
  function bestV20(r, tz) {
    if (r.known) return { best: 6, way: 'type' };
    let best = 0, way = null, last = typeof r.first === 'number' ? r.first : null;
    for (const e of Array.isArray(r.h) ? r.h : []) {
      if (!Array.isArray(e) || typeof e[0] !== 'number') continue;
      const mode = e[2] === 'say' ? 'quick' : e[2];
      if (e[1] >= 100 * params.right && !(e[5] & 13) && mode !== 'spot') { const d = Math.min(earned(last, e[0], tz, true), capOf(mode)); if (d > best) { best = d; way = mode; } }
      last = e[0];
    }
    return { best, way };
  }
  const bestOf = (r, tz) => (!r ? 0 : typeof r.best === 'number' ? r.best : bestV20(r, tz).best);
  const isKey = (k) => k.slice(-3) === '#vb';
  const rec = (state, id) => (state && state.items && state.items[id + '#vb']) || null;
  // A new line's record (made when its first look is issued). o: { cr, drawn, by, byDrawn, sz, hold, warm }
  function newLine(state, p, now, o) {
    o = o || {};
    state.items = state.items || {};
    const r = { first: now, seen: now, upd: now, vb: null, cue: 4, arm: null, h: [], cold: [], lastExp: null, st: 0, best: 0, due: nextDay(now, tzOf(o)),
      cr: o.cr || 'l', by: o.by || 'read', sz: o.sz != null ? o.sz : p.size, sec: 0, slips: [] };
    if (o.drawn) r.drawn = 1;
    if (o.byDrawn) r.byDrawn = 1;
    if (o.hold) r.ho = { met: now };
    if (o.warm) r.out = 'warm';
    state.items[p.id + '#vb'] = r;
    return r;
  }
  // A finished look: the line was on screen (or heard) until `at`.
  function looked(state, id, o) {
    const r = rec(state, id);
    if (!r) return null;
    r.lastExp = o.at; r.seen = o.at; r.upd = o.at;
    r.lk = (r.lk || 0) + 1; r.look = o.at;
    if (o.again) r.ag = 1;         // heard more than once
    if (o.looks > 1) r.two = 1;    // two looks
    if (typeof o.sec === 'number') r.sec = Math.round(((r.sec || 0) + o.sec) * 10) / 10;
    if (o.by && r.by !== o.by && !r.h.length) { r.by = o.by; delete r.byDrawn; }
    if (o.knew) r.out = 'knew';
    return r;
  }

  // ---------- the one rule ----------
  // o: { at, from (when the recall began; at without it), tz, mode, right, prompts, sugg, idk, step, slips }
  // → { st, best, way, due, up, known, fresh best, wk, fg, rl, gap (ms), later, again }
  const nPrompts = (o) => (Array.isArray(o.prompts) ? o.prompts.length : o.prompts ? 1 : 0);
  function move(r, o) {
    const tz = tzOf(o), at = o.at, from = typeof o.from === 'number' ? Math.min(o.from, at) : at, last = r.lastExp != null ? r.lastExp : null;
    const st0 = stOf(r), mode = o.mode || 'type', cap = capOf(mode), right = !!o.right && !o.idk && !nPrompts(o), later = laterDay(last, from, tz), e = earned(last, from, tz);
    const b0 = bestOf(r, tz), clean = right && mode === 'type' && !o.sugg;
    let st = st0, fg = r.fg || 0, rl = r.rl ? 1 : 0, wk = r.wk || 0, known = false;
    if (right && !later) st = Math.max(st0, Math.min(e, cap));
    else if (right) {
      const climb = Math.max(3, Math.min(st0 + 1, e));
      st = rl ? climb : Math.max(st0, climb);
      if (!rl && st0 === 5 && e >= 5 && clean) { if (wk && dayOf(wk, tz) < dayOf(from, tz)) { st = 6; known = !r.known; } else wk = at; } // the week step, clean, twice
      else if (!rl && st0 === 6 && mode === 'type' && earned(last, from, tz, true) === 7) { st = 7; fg = params.farDays; }
      else if (!rl && st0 === 7 && mode === 'type' && from - last + params.early >= 2 * (fg || params.farDays) * DAY) fg = 2 * (fg || params.farDays);
      if (st > cap && st > st0) st = Math.max(Math.min(st0, st), Math.min(cap, st));
      if (st === 5 && st0 !== 5) wk = clean ? at : 0;
      rl = 0;
    } else if (later) { st = Math.max(0, st0 - 1); rl = 1; wk = 0; fg = 0; }
    // the same wrong word at the same place as before: named, and the line comes back the next day
    const again = [];
    for (const s of o.slips || []) if (Array.isArray(s) && (r.slips || []).some((x) => x[0] === s[0] && x[1] === s[1])) again.push([s[0], s[1]]);
    let best = b0, way = r.bestWay || (isV20(r) ? bestV20(r, tz).way : null) || null;
    if (right) {
      const d = Math.max(Math.min(earned(last, from, tz, true), cap), st === 6 && known ? 6 : 0);
      if (d > best) { best = d; way = mode; }
    }
    // missed again and again without any station to lose: it rests for some days (3, 6, 12 …), so that shorter lines get room
    const low = right ? 0 : (r.low || 0) + (later && !st0 ? 1 : 0), rests = low >= 2 ? params.rest * Math.pow(2, Math.min(4, low - 2)) * DAY : 0;
    const due = right && !again.length ? dueAfter(st, fg, at, tz) : nextDay(at, tz) + rests;
    return { st, st0, low, best, way, due, fg, rl, wk, known, gap: last == null ? null : Math.max(0, from - last), later, earned: e, again, right, up: right ? (st > st0 ? 1 : 0) : st < st0 ? -1 : 0, newBest: best > b0 };
  }

  // One attempt on a line of the rehearsal. o as move(), plus share, exact, total, sec, ctx.
  // Returns move()'s result with { grade }.
  function applyLine(state, id, o) {
    const r = rec(state, id);
    if (!r) return null;
    const tz = tzOf(o), at = o.at, m = move(r, Object.assign({}, o, { tz })), open = !!(r.ho && !r.ho.done), age = heldDays(r);
    const share = o.idk ? 0 : o.share || 0, hints = nPrompts(o), step = o.step || '';
    m.grade = W().grade({ idk: o.idk, share, hints, cue: 4, mode: o.mode || 'type' });
    // the older schedule runs on underneath (it orders the lines that wait): the day's first attempt moves it
    if (!open && step !== 'held' && (!r.vb || dayOf(r.vb.last, tz) !== dayOf(at, tz)) && (r.vb || m.later)) r.vb = M.fsrs.review(r.vb, m.grade, at);
    r.st = m.st; r.best = m.best; if (m.way) r.bestWay = m.way;
    r.due = open && step === 'held' ? r.ho.met + params.heldDays * DAY : m.due;
    if (m.fg) r.fg = m.fg; else delete r.fg;
    if (m.rl) r.rl = 1; else delete r.rl;
    if (m.wk) r.wk = m.wk; else delete r.wk;
    if (m.low) r.low = m.low; else delete r.low;
    r.cold = Array.isArray(r.cold) ? r.cold : [];
    if (m.known) { r.known = at; r.cold = [[r.wk || at, 'week'], [at, 'cold']]; }
    r.cue = 4;
    r.h = Array.isArray(r.h) ? r.h : [];
    r.h.push([at, Math.round(share * 100), o.mode || 'type', 4, o.ctx || step, (hints ? 1 : 0) | (o.sugg ? 2 : 0) | (o.idk ? 4 : 0), step, m.right ? 1 : 0]);
    if (r.h.length > params.histKeep) r.h.splice(0, r.h.length - params.histKeep);
    if (typeof o.sec === 'number') r.sec = Math.round(((r.sec || 0) + o.sec) * 10) / 10;
    // slips: [token, wrong word, times], the newest four
    r.slips = Array.isArray(r.slips) ? r.slips : [];
    for (const s of o.slips || []) {
      if (!Array.isArray(s) || typeof s[1] !== 'string') continue;
      const w = s[1].slice(0, 24), k = r.slips.findIndex((x) => x[0] === s[0] && x[1] === w);
      if (k >= 0) { const x = r.slips.splice(k, 1)[0]; r.slips.push([x[0], x[1], (x[2] || 1) + 1]); } else r.slips.push([s[0], w, 1]);
    }
    if (r.slips.length > params.slipsKeep) r.slips.splice(0, r.slips.length - params.slipsKeep);
    // held-out lines: one recall after a minute, then the unannounced check; their twins' check (typed, unaided)
    const check = () => Object.assign({ at, day: age, share: Math.round(share * 100), free: (o.mode || 'type') === 'type' && !hints && !o.sugg ? 1 : 0 }, o.idk ? { idk: 1 } : {});
    if (r.ho && step === 'held') r.ho.share = Math.round(share * 100);
    if (r.ho && step === 'held7') { r.ho.d7 = check(); r.ho.done = at; }
    if (!r.ho && step === 'twin7') { r.tw = check(); r.tw.done = at; }
    r.lastExp = at; r.seen = at; r.upd = at;
    return m;
  }
  // What the feedback shows before the record exists (CONTRACTS-6 §4): the same rule as applyLine(), nothing is written.
  function preview(state, pid, o) {
    const r = rec(state, pid) || { lastExp: null, st: 0, best: 0, h: [] }, cur = M.wfwRound && M.wfwRound.current ? M.wfwRound.current(pid) : null;
    const x = Object.assign({}, o, { tz: tzOf(o) });
    if (typeof x.from !== 'number' && cur) x.from = cur.from;
    const m = move(r, x);
    let back = m.right && !m.again.length ? (m.due <= nextDay(x.at, x.tz) ? 'tomorrow' : 'days') : m.due > nextDay(x.at, x.tz) ? 'days' : 'tomorrow';
    if (r.ho && !r.ho.done && x.step === 'held') back = null;
    else if (cur && cur.back) back = cur.back(m) || back;
    return { gapS: m.gap == null ? null : Math.round(m.gap / 1000), st: m.st, code: codeOf(m.st), up: m.up, best: m.newBest, known: m.known, again: m.again, back };
  }

  // ---------- right, the repair, Line! ----------
  const okOp = (k) => k === 'exact' || k === 'spell';
  function okToks(score) { const s = new Set(); for (const o of (score && score.ops) || []) if (o.t >= 0 && okOp(o.k)) s.add(o.t); return s; }
  // Right (CONTRACTS-6 §1): no prompt, every hard word and figure exact, nine words in ten exact. Spelling flags count as
  // exact; extra words do not count against it. o: { mode, prompts, idk }
  function right(p, score, o) {
    o = o || {};
    if (!p || !score || o.idk || nPrompts(o)) return false;
    const N = score.total || (p.toks && p.toks.length) || 0;
    if (!N || (score.exact || 0) / N < params.right - 1e-9) return false;
    if (!Array.isArray(score.ops) || !score.ops.length) return score.exact >= N;
    const ok = okToks(score);
    return (p.hardToks || []).every((i) => ok.has(i));
  }
  // The phrases for the repair: at most two token ranges [from, to) (the line's phrase groups, long ones cut to seven
  // words around the slip), those with the most broken hard words first, then the most broken words; in the line's order.
  function broken(p, score, prompts) {
    const bad = new Set((prompts || []).map(Number)), seen = new Set(), hard = new Set(p.hardToks || []);
    for (const o of (score && score.ops) || []) { if (o.t < 0) continue; seen.add(o.t); if (!okOp(o.k)) bad.add(o.t); }
    if (score && score.ops) p.toks.forEach((t, i) => { if (!seen.has(i)) bad.add(i); });
    const out = [];
    for (const c of (p.chunks && p.chunks.length ? p.chunks : [[0, p.toks.length]])) {
      const hit = []; for (let i = c[0]; i < c[1]; i++) if (bad.has(i)) hit.push(i);
      if (!hit.length) continue;
      let s = c[0], e = c[1];
      if (e - s > 7) { s = Math.max(c[0], hit[0] - 2); e = Math.min(c[1], Math.max(hit[hit.length - 1] + 1, s + 3), s + 7); }
      // a display word that is two scoring words ("landlord's not", "don't") is never cut in half
      if (p.lang !== 'ja') { while (s > c[0] && p.toks[s - 1].d === p.toks[s].d) s--; while (e < c[1] && p.toks[e].d === p.toks[e - 1].d) e++; }
      out.push({ s, e, w: hit.length + 2 * hit.filter((i) => hard.has(i)).length });
    }
    return out.sort((a, b) => b.w - a.w || a.s - b.s).slice(0, 2).sort((a, b) => a.s - b.s).map((x) => [x.s, x.e]);
  }
  // The next word for Line!: how far the typed text has come along the line, and the word after it.
  // → { tok, word (as the line shows it), cut: letters at the end of the typed text that belong to a started word } or null
  function promptAt(p, typed) {
    const T = p.toks, N = T.length, S = M.wfwScore, raw = String(typed == null ? '' : typed);
    if (p.lang === 'ja') {
      const A = Array.from(S.jaNorm(raw));
      let best = 0, bc = Infinity;
      for (let i = 0, kana = '', surf = ''; i <= N; i++) {
        const c = Math.min(S.osa(kana, A.join('')), S.osa(surf, A.join('')));
        if (c < bc || (c === bc && c < A.length)) { bc = c; best = i; }
        if (i < N) { kana += T[i].kana; surf += S.toHira(T[i].surf); }
      }
      return best < N ? { tok: best, word: T[best].surf, kana: T[best].kana, cut: 0 } : null;
    }
    const open = /[\p{L}\p{N}’']$/u.test(raw), words = S.enNorm(raw), last = open ? words[words.length - 1] : null;
    const reach = (A) => { // the prefix of the line closest to what was typed; the longest one among equals
      let row = T.map(() => 0); row.unshift(0); for (let j = 0; j <= N; j++) row[j] = j;
      for (const a of A) { const nx = [row[0] + 1]; for (let j = 1; j <= N; j++) nx[j] = Math.min(row[j] + 1, nx[j - 1] + 1, row[j - 1] + (T[j - 1].n === a ? 0 : S.sameWord(T[j - 1].n, a) || S.osa(T[j - 1].n, a) <= 1 ? 0.5 : 1)); row = nx; }
      let k = 0; for (let j = 0; j <= N; j++) if (row[j] <= row[k]) k = j;
      return A.length ? k : 0;
    };
    let k = reach(words), cut = 0;
    if (last && last.length < 12) {
      const k0 = reach(words.slice(0, -1)); // a word that was only started ("your dep"): the prompt completes it
      if (k0 < N && T[k0].n !== last && T[k0].n.indexOf(last) === 0) { k = k0; cut = (/[\p{L}\p{N}’'-]+$/u.exec(raw) || [''])[0].length; }
    }
    if (k >= N) return null;
    while (k > 0 && T[k - 1].d === T[k].d) k--; // the second half of "don't": the whole word
    return { tok: k, word: p.words[T[k].d], cut };
  }

  // ---------- what other screens read (nothing here changes the state) ----------
  // The lines told back on a later day, by the best distance they reached (these numbers only grow).
  function records(state) {
    const out = [];
    for (const k in (state && state.items) || {}) if (isKey(k) && k.indexOf('mat/') !== 0 && state.items[k]) out.push({ id: k.slice(0, -3), r: state.items[k] });
    return out;
  }
  const wordsOf = (id, content) => { const p = content ? W().passage(content, id) : null; return p ? p.nWords : 0; };
  function totals(state, content) {
    const C = content || M.content, by = {};
    for (const s of STATIONS.slice(3)) by[s.code] = { lines: 0, words: 0 };
    let words = 0, lines = 0;
    for (const x of records(state)) {
      const b = bestOf(x.r, zone);
      if (b < 3 || x.r.out === 'knew') continue;
      const n = wordsOf(x.id, C);
      if (!n) continue;
      lines++; words += n; by[codeOf(b)].lines++; by[codeOf(b)].words += n;
    }
    return { words, lines, by };
  }
  // The longest line carried to each station: { minute, five, over, three, week, cold, far } in words (0 = none yet)
  function bests(state, content) {
    const C = content || M.content, out = {};
    for (const s of STATIONS.slice(1)) out[s.code] = 0;
    for (const x of records(state)) {
      const b = bestOf(x.r, zone);
      if (b < 1 || x.r.out === 'knew') continue;
      const n = wordsOf(x.id, C);
      for (let k = 1; k <= b; k++) if ((k !== 6 || x.r.known) && n > out[codeOf(k)]) out[codeOf(k)] = n;
    }
    return out;
  }

  // ---------- what waits ----------
  const heldOpen = (r) => !!(r && r.ho && !r.ho.done);
  const heldDays = (r) => (isV20(r) ? params.heldDaysV20 : params.heldDays);
  const heldDue = (r, now) => heldOpen(r) && now - r.ho.met + params.early >= heldDays(r) * DAY;
  const twinOpen = (r, now) => !!r && !r.ho && !(r.tw && r.tw.done) && !r.out && typeof r.first === 'number' && now - r.first + params.early >= heldDays(r) * DAY &&
    now - r.first <= (isV20(r) ? W().params.twinMaxDays : params.twinMaxDays) * DAY;
  // May a line be asked now? A v2.0 record keeps its own due rule until its next attempt.
  function dueNow(r, now, tz) {
    if (!r || heldOpen(r)) return false;
    if (isV20(r)) return W().isDue(r, now, tz) || (W().coldDue(r, now) && !r.known);
    if (r.lastExp == null || r.out === 'knew') return false;
    if (typeof r.due !== 'number') return laterDay(r.lastExp, now, tz);
    return laterDay(r.lastExp, now, tz) && now + (r.st >= 3 ? params.early : 0) >= r.due;
  }
  // Which step an older line gets: by the station the answer can earn next
  function stepFor(r, now, tz) {
    const st = stOf(r), e = earned(r.lastExp, now, tz, true);
    if (isV20(r) && !r.known) return e >= 5 ? 'week' : e >= 4 ? 'three' : 'over';
    if (r.rl) return e >= 5 && st >= 4 ? 'week' : e >= 4 && st >= 3 ? 'three' : 'over';
    return st >= 6 ? 'far' : st === 5 ? 'cold' : st === 4 ? 'week' : st === 3 ? 'three' : 'over';
  }
  // The first thing the next visit holds: { kind: 'open'|'due'|'new'|'rest', topic, field }
  function nextUp(state, now, tz, content) {
    const C = content || M.content, w = state && state.profile && state.profile.wfw, info = (id) => { const p = id && C ? W().passage(C, id) : null; return p ? { topic: p.topic || p.cue || null, field: p.pack || null } : null; };
    const pk = w && w.pocket && w.pocket.id ? info(w.pocket.id) : null;
    if (pk && laterDay(w.pocket.at, now, tz || 0)) return Object.assign({ kind: 'open' }, pk);
    let best = null;
    for (const x of records(state)) if (dueNow(x.r, now, tz || 0)) { const R = W().recall(x.r, now); if (!best || (R == null ? 0 : R) < best.R) best = { R: R == null ? 0 : R, id: x.id }; }
    const d = best && info(best.id);
    if (d) return Object.assign({ kind: 'due' }, d);
    return { kind: 'new', topic: null, field: null };
  }

  M.wfw = Object.assign(M.wfw || {}, { STATIONS, stationParams: params, CAP, codeOf, stOf, bestOf, move, applyLine, preview, right, broken, promptAt, okToks, newLine, looked, earned, laterDay, nextDay, dayNo: dayOf, dueNow, stepFor, heldOpen,
    heldDueLine: heldDue, twinDueLine: twinOpen, records, totals, bests, nextUp, setZone, isV20 });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
