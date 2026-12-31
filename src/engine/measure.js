// Measurement in every district (PLAN-v2 §8; CONTRACTS-5 §3). Two readouts per district, in plain words:
//  • "Kept because you trained": trained items against held-out ones, checked the same way a week on. Japanese: words you
//    train, answered 6–14 days after their first meeting (formula-scored, so guessing gives nothing), against the Word
//    keeper's set-aside words a week after their one study (typed). Word for word: trained lines' cold checks (typed,
//    cue-free, a week or more after the last exposure) against held-out lines met once and checked unannounced a week
//    later. The Shelf: set-aside ideas against their trained twins at 7 days (holdout() also gives 28).
//  • "Getting better at keeping new things": every check with a delay of a day or more (PLAN-v2 §0.4: nothing shorter is
//    called long-term memory) pooled into one logit shift of the latest days against the first ones
//    (M.metersStats.logitShift): the first answer on a later day for newly met items, items met once and checked after a
//    day or a week (held-out items, the Word keeper), Overheard lines asked days after they were heard once, and reviews
//    against the schedule's own prediction where the district logs the schedule's stability. Track '*' pools every
//    followed district.
// Simulated before it was built (tests/sim/measure2.mjs): "kept" reads in weeks; a 0.4 SD gain in keeping new things moves
// one player's checks by about 1–3 points, far inside one player's interval, so that readout says "no change larger than
// X points so far" (X narrows as checks come in), how long until it can tell a change of 10 points, and that a gain of
// the size research expects needs the community's pooled exports. Readings say up or down only when the look without
// the latest day agrees. Data: Japanese from the log and the probe records; Word for word and the Shelf from w3's
// M.wfw.measureData and M.shelf.measureData. Pure: time comes in.
(function (M) { 'use strict';
  const DAY = 86400000, HOUR = 3600000;
  const S = () => M.metersStats;
  const params = { armN: 20, kinds: ['first', 'week', 'day', 'rev', 'over'], minGapH: 12, jaKeptDays: [6, 14], z: 2.33, keptZ: 2.326, keptSmc: 0.15, tenPts: 0.10, sdTarget: 0.4 };
  const TITLE = { ja: 'Japanese', wfw: 'Word for word', mat: 'The Shelf', '*': 'All districts' };
  const rowOf = (k) => (M.track && M.track.rowOf ? M.track.rowOf(k) : 'ja');
  const sg = (x) => 1 / (1 + Math.exp(-x));
  const lg = (p) => { const q = Math.min(1 - 1e-4, Math.max(1e-4, p)); return Math.log(q / (1 - q)); };
  const guess = (fmt) => (M.metersLog && M.metersLog.guess ? M.metersLog.guess(fmt) : 0);
  const pct = (v) => Math.round(v * 100);

  // ---------- data ----------
  // Japanese: first meetings (study rows of a new word or kana), each item's first answer on a later day, trained words
  // answered 6–14 days after meeting, and the Word keeper's set-aside words at a day and a week.
  function jaData(state, now, tz) {
    const log = state.log || [], met = {}, firsts = [], kept = [], done = {}, kdone = {}, recs = state.items || {};
    for (const e of log) {
      if (!e || typeof e.at !== 'number' || e.at > now || typeof e.key !== 'string' || e.ns || e.fixed || rowOf(e.key) !== 'ja') continue;
      if (e.seg && e.seg !== 'core') continue;
      const fac = e.key.slice(e.key.lastIndexOf('#') + 1);
      if (fac !== 'mean' && fac !== 'kana') continue;
      if (e.fmt === 'study') { if (met[e.key] == null) met[e.key] = (recs[e.key] && typeof recs[e.key].first === 'number') ? Math.min(recs[e.key].first, e.at) : e.at; continue; }
      const t0 = met[e.key];
      if (t0 == null) continue;
      const later = M.util.dayIndex(e.at, tz) > M.util.dayIndex(t0, tz) && e.at - t0 >= params.minGapH * HOUR;
      if (later && !done[e.key]) {
        done[e.key] = 1;
        const g = guess(e.fmt);
        firsts.push({ id: e.key, at: e.at, firstMet: t0, ok: e.correct && !e.idk ? 1 : 0, form: g > 0 ? 'c' + Math.round(1 / g) : 't', gap: (e.at - t0) / DAY });
      }
      const age = (e.at - t0) / DAY;
      if (fac === 'mean' && e.key.indexOf('w:') === 0 && age >= params.jaKeptDays[0] && age <= params.jaKeptDays[1] && !kdone[e.key]) {
        kdone[e.key] = 1;
        kept.push({ id: e.key, at: e.at, ok: M.metersLog ? M.metersLog.scored(e) : (e.correct ? 1 : 0) });
      }
    }
    // the Word keeper (probe n2): set-aside words, one study, typed recall a day and a week later
    const held = [], weeks = [];
    const runs = M.probes ? M.probes.recs(state, 'n2').filter((r) => !r.void && r.ph !== 'try' && r.parts && r.parts.main && r.parts.main.done) : [];
    for (const r of runs) for (const part of ['t1', 't7']) {
      const x = r.parts[part];
      if (!x || !x.done || x.done > now || !Array.isArray(x.trR)) continue;
      x.trR.forEach((t) => { const ok = Math.max(0, Math.min(1, +t[1] || 0)); weeks.push({ at: x.done, ok, k: part === 't1' ? 'day' : 'week', form: 'n2' }); if (part === 't7') held.push({ id: 'n2:' + r.n + ':' + t[0], at: x.done, ok }); });
    }
    return { track: 'ja', firsts, kept, held, weeks, reviews: [] };
  }
  // Word for word and the Shelf: w3's rows (CONTRACTS-5 §3), normalised to the same shape.
  function extData(state, track, now, tz) {
    const src = track === 'wfw' ? M.wfw : track === 'mat' ? M.shelf : null;
    let d = null;
    try { d = src && typeof src.measureData === 'function' ? src.measureData(state, now, { tz }) : null; } catch (e) { if (M.errors && M.errors.add) M.errors.add('measure.' + track, e.message); d = null; }
    if (!d) return { track, firsts: [], kept: [], held: [], weeks: [], reviews: [], items: [], over: [] };
    const items = (d.items || []).filter((it) => it && Array.isArray(it.checks));
    // a check counts when it was cue-free, or when it was "I don't know" (a miss, ok 0: review S1); spot checks stay out
    const counts = (c) => c && c.day === 7 && c.form !== 'spot' && typeof c.ok === 'number' && c.at <= now && (c.cueFree !== false || c.idk === true);
    const first7 = (it) => it.checks.filter(counts).sort((a, b) => a.at - b.at)[0] || null;
    // Word for word's trained arm (review S2): the trained lines first met alongside a held line, each checked a week after
    // its first meeting whatever its cue level (w3's kind 'twin'); cold checks of lines at cue level 3+ are a selected
    // sample and stay out of the contrast. The Shelf's twins are its own unselected sample.
    const trainedArm = (it) => !it.held && (track !== 'wfw' || it.kind === 'twin');
    const kept = [], held = [], weeks = [], extra = { t28: [0, 0], h28: [0, 0] };
    for (const it of items) {
      // second looks: the Shelf's 28-day checks (held lines' spot check is left out: it came seconds after the line was
      // shown again, review S4)
      for (const c of it.checks) {
        if (!(c && c.at <= now && typeof c.ok === 'number')) continue;
        if (c.day === 28) { const g = it.held ? extra.h28 : extra.t28; g[1]++; g[0] += c.idk ? 0 : c.ok ? 1 : 0; }
      }
      const c = first7(it);
      if (!c) continue;
      const ok = c.idk === true ? 0 : c.ok;
      if (it.held) { held.push({ id: it.id, at: c.at, ok, doc: it.doc }); weeks.push({ at: c.at, ok, k: 'week', form: c.form || null }); }
      else if (trainedArm(it)) kept.push({ id: it.id, at: c.at, ok, doc: it.doc });
    }
    const firsts = (d.firsts || []).filter((x) => x && x.cueFree !== false && typeof x.ok === 'number' && x.at <= now)
      .map((x) => ({ id: x.id, at: x.at, firstMet: x.firstMet, ok: x.ok, form: x.form || '-', gap: typeof x.firstMet === 'number' ? (x.at - x.firstMet) / DAY : 1, d: x.d }));
    const reviews = (d.reviews || []).filter((x) => x && x.cueFree !== false && typeof x.ok === 'number' && x.S > 0 && x.gap > 0 && x.at <= now)
      .map((x) => ({ id: x.id, at: x.at, ok: x.ok, gap: x.gap, S: x.S, form: x.form || '-' }));
    // Overheard lines (Word for word, stretch): heard once in passing, asked once 2–21 days later (share of words kept)
    const over = (d.over || []).filter((x) => x && typeof x.ok === 'number' && x.asked != null && x.asked <= now && x.gap > 0).map((x) => ({ id: x.id, at: x.asked, ok: x.ok, gap: x.gap }));
    // every scored first attempt on a later day, cue or not (the meaning-first experiment compares arms under one protocol)
    const firstsAll = (d.firsts || []).filter((x) => x && typeof x.ok === 'number' && x.at <= now).map((x) => ({ id: x.id, at: x.at, ok: x.ok, free: x.cueFree !== false }));
    return { track, firsts, kept, held, weeks, reviews, items, extra, over, firstsAll };
  }
  function dataOf(state, track, now, tz) { return track === 'ja' ? jaData(state, now, tz) : extData(state, track, now, tz); }
  function followed(state) { return M.track && M.track.followed ? M.track.followed(state) : ['ja']; }

  // ---------- "Kept because you trained" ----------
  // Two looks: the reading with every check and without the latest check day; up or down only when both agree.
  function keptReading(d, now, tz) {
    const day = (x) => M.util.dayIndex(x.at, tz), t = d.kept.map((x) => x.ok), h = d.held.map((x) => x.ok);
    const o = { z: params.keptZ, smc: params.keptSmc };
    const cur = S().contrast(t, h, o);
    const lastDay = Math.max(-Infinity, ...d.kept.concat(d.held).map(day));
    const prev = isFinite(lastDay) ? S().contrast(d.kept.filter((x) => day(x) < lastDay).map((x) => x.ok), d.held.filter((x) => day(x) < lastDay).map((x) => x.ok), o) : null;
    return settle(cur, prev);
  }
  function settle(cur, prev) {
    const r = Object.assign({}, cur), dir = r.read === 'up' || r.read === 'down' ? r.read : null;
    if (dir && (!prev || prev.read !== dir)) Object.assign(r, { read: 'unclear', lean: dir, why: 'confirm' });
    return r;
  }
  // Days until the next check of either arm can come in (held items, or the trained arm's twins, met but not checked
  // yet), or null.
  function nextHeldCheck(d, now) {
    let t = null;
    for (const it of d.items || []) {
      const arm = it.held || (d.track !== 'wfw' || it.kind === 'twin');
      if (!arm || typeof it.firstMet !== 'number' || it.checks.some((c) => c.day === 7)) continue;
      const at = it.firstMet + 7 * DAY;
      if (t == null || at < t) t = at;
    }
    return t == null ? null : Math.max(0, Math.ceil((t - now) / DAY));
  }
  // Japanese: days until the Word keeper's next week check (a run waiting for it, else the next round of checks)
  function nextKeeperCheck(state, now, tz) {
    if (!M.probes) return null;
    let t = null;
    for (const r of M.probes.recs(state, 'n2')) {
      if (r.void || r.ph === 'try' || !(r.parts && r.parts.main && r.parts.main.done)) continue;
      const x = r.parts.t7;
      if (x && (x.done || x.missed)) continue;
      const at = r.parts.main.done + M.probes.params.win.t7[0] * HOUR;
      if (t == null || at < t) t = at;
    }
    if (t != null) return Math.max(0, Math.ceil((t - now) / DAY));
    const st = M.probes.status(state, now, tz);
    return st && st.daysToBurst != null ? st.daysToBurst + 6 : null;
  }
  function keptOf(state, track, now, tz, d) {
    d = d || dataOf(state, track, now, tz);
    const r = keptReading(d, now, tz), out = { status: 'none', read: r.read, lean: r.lean || null, trained: r.trained, held: r.held, diff: r.diff, lo: r.lo, hi: r.hi, n: { trained: r.nT, held: r.nH }, eta: null, text: '' };
    const anyHeld = d.held.length || (d.items || []).some((it) => it.held) || (track === 'ja' && M.probes && M.probes.recs(state, 'n2').some((x) => !x.void && x.ph !== 'try'));
    if (!anyHeld && !d.kept.length) { out.text = COPY.keptNone[track] || COPY.keptNone.ja; return out; }
    if (r.diff == null) {
      out.status = 'waiting';
      const nxt = track === 'ja' ? nextKeeperCheck(state, now, tz) : nextHeldCheck(d, now);
      out.eta = nxt;
      out.text = COPY.keptWait(r, nxt);
      return out;
    }
    out.status = 'ready';
    out.eta = r.read === 'unclear' && r.eta != null ? r.eta : null;
    out.text = COPY.keptText(r) + COPY.keptMore(d.extra) + (track === 'ja' ? COPY.keptJa : '');
    if (d.extra) out.extra = d.extra;
    return out;
  }

  // ---------- "Getting better at keeping new things" ----------
  // One day = one session of the reading; the checks of a day are its observations (y, stratum, covariates, offset).
  function obsOf(d, track) {
    const out = [], use = (k) => params.kinds.indexOf(k) >= 0;
    if (use('first')) for (const x of d.firsts) out.push({ at: x.at, y: x.ok, k: track + ':first:' + x.form, x: { [track + ':first:lg']: Math.log(Math.max(0.5, x.gap || 1)), [track + ':first:d']: typeof x.d === 'number' ? x.d : 0 } });
    if (use('week') || use('day')) for (const x of d.weeks) if (use(x.k)) out.push({ at: x.at, y: x.ok, k: track + ':' + x.k + ':' + (x.form || '-') });
    if (use('over')) for (const x of d.over || []) out.push({ at: x.at, y: x.ok, k: track + ':over', x: { [track + ':over:lg']: Math.log(x.gap) } });
    if (use('rev') && M.fsrs && M.fsrs.R) for (const x of d.reviews) {
      const R = M.fsrs.R(x.gap, x.S);
      out.push({ at: x.at, y: x.ok, k: track + ':rev:' + x.form, off: lg(R), x: { [track + ':rev:lS']: Math.log(x.S) } });
    }
    return out;
  }
  function sessionsOf(obs, tz) {
    const by = new Map();
    for (const o of obs) { const k = M.util.dayIndex(o.at, tz); let s = by.get(k); if (!s) { s = { day: k, obs: [] }; by.set(k, s); } s.obs.push(o); }
    return Array.from(by.values()).sort((a, b) => a.day - b.day);
  }
  function shiftOpts() { return { z: params.z }; }
  // points at the player's base rate for a logit change
  const pts = (p0, dl) => (p0 == null || dl == null ? null : Math.round((sg(lg(p0) + dl) - p0) * 100));
  function keepingOf(state, track, now, tz, have) {
    const tracks = track === '*' ? followed(state) : [track];
    let obs = [];
    for (const t of tracks) obs = obs.concat(obsOf((have && have[t]) || dataOf(state, t, now, tz), t));
    const ses = sessionsOf(obs, tz), o = shiftOpts();
    const cur = S().logitShift(ses, o), prev = ses.length > 1 ? S().logitShift(ses.slice(0, -1), o) : null;
    const r = settle(cur, prev), rate = M.meters && M.meters.sessionsPerDay ? M.meters.sessionsPerDay(state, now) : 0.8;
    const out = { status: 'none', read: r.read, lean: r.lean || null, value: r.diff, lo: r.lo, hi: r.hi, p0: r.p0, n: r.n, eta: null, text: '', unit: 'logit' };
    if (!obs.length) { out.text = COPY.keepNone; return out; }
    if (r.building) { out.status = 'waiting'; out.eta = Math.ceil((r.sessionsToClear || 0) / Math.max(0.2, rate)); out.text = COPY.keepWait(r.sessionsToClear); return out; }
    out.status = 'ready';
    out.ptsLo = pts(r.p0, r.lo); out.ptsHi = pts(r.p0, r.hi); out.pts = pts(r.p0, r.diff);
    out.bound = Math.max(Math.abs(out.ptsLo || 0), Math.abs(out.ptsHi || 0));
    // the projected wait: days until it could tell a change of 10 points at this player's base rate
    const target = r.p0 == null ? null : Math.abs(lg(Math.min(0.97, r.p0 + params.tenPts)) - lg(r.p0));
    const toGo = target == null ? null : S().projectShift(Object.assign({}, r, { diff: r.diff }), r.n, Object.assign({}, S().shiftParams, o, { target }));
    out.sessionsTo10 = toGo; out.eta = toGo == null ? null : Math.ceil(toGo / Math.max(0.2, rate));
    out.text = COPY.keepText(out);
    return out;
  }

  // ---------- API ----------
  // opts = { tz, data: { <track>: dataOf(…) } } (data already read, to read each district once on a page)
  function district(state, track, now, opts) {
    const tz = (opts && opts.tz) || 0, have = (opts && opts.data) || {};
    if (track === '*') return { track, title: TITLE['*'], kept: null, keeping: keepingOf(state, '*', now, tz, have) };
    const d = have[track] || (have[track] = dataOf(state, track, now, tz));
    const out = { track, title: TITLE[track] || track, kept: keptOf(state, track, now, tz, d), keeping: keepingOf(state, track, now, tz, have) };
    if (track === 'wfw') out.experiment = experiment(state, now, tz, d);
    return out;
  }
  // One Shelf source's 7- and 28-day result: trained twins against set-aside ideas. → { doc, d7, d28, next, ready7, ready28 }
  function holdout(state, docId, now, opts) {
    const tz = (opts && opts.tz) || 0, d = (opts && opts.data) || extData(state, 'mat', now, tz);
    const out = { doc: docId, d7: { t: [0, 0], h: [0, 0] }, d28: { t: [0, 0], h: [0, 0] }, next: null, ready7: false, ready28: false };
    for (const it of d.items || []) {
      if (it.doc !== docId) continue;
      for (const c of it.checks) { const k = c.day === 28 ? 'd28' : c.day === 7 ? 'd7' : null; if (!k || c.at > now) continue; const g = it.held ? 'h' : 't'; out[k][g][0] += c.ok ? 1 : 0; out[k][g][1]++; }
      if (typeof it.firstMet === 'number' && !(it.held && it.learnAll)) for (const dd of [7, 28]) if (!it.checks.some((c) => c.day === dd)) { const at = it.firstMet + dd * DAY; if (out.next == null || at < out.next) out.next = at; break; }
    }
    out.ready7 = out.d7.h[1] > 0 && out.d7.t[1] > 0;
    out.ready28 = out.d28.h[1] > 0 && out.d28.t[1] > 0;
    // the same counts under the names other owners read (g2: d7.trained / d7.held, or [7])
    for (const k of ['d7', 'd28']) { out[k].trained = out[k].t; out[k].held = out[k].h; }
    out[7] = out.d7; out[28] = out.d28;
    return out;
  }
  // Newly ready hold-out results since the last call (marks kept in state.probes['hr:<track>:<id>:<d>']); emits the game
  // event 'holdout-ready' for each (guarded). → [{ track, id, d }]
  function events(state, now, opts) {
    const tz = (opts && opts.tz) || 0, out = [], P = (state.probes = state.probes || {});
    const mark = (track, id, d) => { const k = 'hr:' + track + ':' + id + ':' + d; if (P[k]) return; P[k] = { at: now, upd: now }; out.push({ track, id, d }); };
    if (followed(state).indexOf('mat') >= 0 || (state.mat && state.mat.docs && Object.keys(state.mat.docs).length)) {
      const docs = Object.keys((state.mat && state.mat.docs) || {}), data = extData(state, 'mat', now, tz);
      for (const id of docs) { const h = holdout(state, id, now, { tz, data }); if (h.ready7) mark('mat', id, 7); if (h.ready28) mark('mat', id, 28); }
    }
    for (const t of ['wfw', 'ja']) {
      if (followed(state).indexOf(t) < 0) continue;
      const k = keptOf(state, t, now, tz);
      if (k.status === 'ready' && k.read === 'up') mark(t, t, 7);
    }
    for (const e of out) if (M.game && M.game.event) { try { M.game.event(Object.assign({ type: 'holdout-ready', track: e.track, id: e.id, d: e.d }, e.track === 'mat' ? { docId: e.id } : null)); } catch (x) { /* a listener's error never reaches here */ } }
    return out;
  }
  // The district a session row belongs to (Word for word's Japanese passages count as Word for word, as everywhere).
  // headline(state, now, summary) → { text, track, parts: [{ track, title, text }] } for the results screen and the
  // finale: what this session did in each district. null for a session that touched Japanese only (the v1.1 headline
  // stays exactly as it was).
  function headline(state, now, summary) {
    const sid = summary && summary.id, ids = (summary && summary.eng) || (sid ? [sid] : []);
    if (!ids.length) return null;
    const rows = (state.log || []).filter((e) => e && e.id && ids.some((id) => String(e.id).indexOf(id + '-') === 0) && typeof e.key === 'string');
    const by = {};
    for (const e of rows) { if (e.ex === 'wfw-over') continue; const t = rowOf(e.key); (by[t] = by[t] || []).push(e); } // overheard lines are heard in passing: not counted
    const tracks = Object.keys(by);
    if (!tracks.length || (tracks.length === 1 && tracks[0] === 'ja')) return null;
    const parts = [], recs = state.items || {}, tz = (summary && summary.tz) || 0, today = M.util.dayIndex((summary && summary.start) || now, tz);
    // new things met: the finale's rule (records first met since the session started, one per item), so both say the
    // same number (fp2-shelf item 4)
    const t0 = typeof (summary && summary.start) === 'number' ? summary.start : now, met = metSince(state, t0);
    // a thing answered before this session counts as from an earlier day even when its record lacks a first meeting
    const before = new Set();
    for (const e of state.log || []) if (e && typeof e.key === 'string' && typeof e.at === 'number' && e.at < t0 && M.util.dayIndex(e.at, tz) < today) before.add(e.key);
    let backN = 0, backOk = 0;
    const order = ['ja', 'wfw', 'mat'].filter((t) => by[t]).concat(tracks.filter((t) => ['ja', 'wfw', 'mat'].indexOf(t) < 0));
    for (const t of order) {
      const seen = {}, n = { back: 0, ok: 0, fresh: 0, cold: 0 };
      for (const e of by[t]) {
        const r = recs[e.key], first = r && typeof r.first === 'number' ? r.first : null, older = (first != null && M.util.dayIndex(first, tz) < today) || (first == null && before.has(e.key));
        // a line's outcome is its share of exact words (Word for word logs its own loop as one unscored row)
        const share = e.x && typeof e.x.sh === 'number' ? e.x.sh / 100 : null, ok = share != null ? share >= 1 && !e.idk : !!e.correct && !e.idk;
        if (e.x && e.x.st === 'cold' && ok) n.cold++;
        if (seen[e.key]) continue;
        if (e.fmt === 'study' || (e.x && e.x.self) || (e.ns && share == null)) { if (!older && e.fmt === 'study') { seen[e.key] = 1; n.fresh++; } continue; }
        seen[e.key] = 1;
        if (older) { n.back++; if (ok) n.ok++; }
      }
      n.fresh = met.by[t] || 0;
      backN += n.back; backOk += n.ok;
      parts.push({ track: t, title: TITLE[t] || t, text: COPY.part(t, n), n });
    }
    const main = parts.slice().sort((a, b) => (b.n.back + b.n.fresh) - (a.n.back + a.n.fresh))[0];
    const text = backN ? COPY.headBack(backOk, backN) : COPY.headNew(met.total);
    return { text, track: main ? main.track : null, parts, met: met.total };
  }
  // New things met since a time, one per item (M.game.itemOf: a word's facets are one thing), by district: the rule the
  // session finale uses, shared so the results and the finale never disagree. → { total, by: { <track>: n } }
  function metSince(state, start) {
    const out = { total: 0, by: {} }, seen = {}, recs = state.items || {};
    const itemOf = (k) => (M.game && M.game.itemOf ? M.game.itemOf(k) : String(k).replace(/#[^#]*$/, ''));
    for (const k of Object.keys(recs)) {
      const r = recs[k];
      if (!r || typeof r.first !== 'number' || r.first < start) continue;
      const id = itemOf(k);
      if (seen[id]) continue;
      seen[id] = 1; out.total++;
      const t = rowOf(k); out.by[t] = (out.by[t] || 0) + 1;
    }
    return out;
  }
  // Baselines (PLAN-v2 §8): the district's own memory checks before its training counts. Japanese: the Word keeper's
  // baseline runs; Word for word: the story check and the sentence span; the Shelf: the story check. → { done, runs, need, probes }
  function baseline(state, track) {
    const need = M.probes && M.probes.params ? M.probes.params.base : 2, probes = BASE[track] || [];
    if (!probes.length || !M.probes) return { done: true, runs: 0, need: 0, probes };
    const runs = Math.min(...probes.map((p) => M.probes.valid(state, p).filter((r) => r.ph === 'base').length));
    return { done: runs >= need, runs, need, probes };
  }
  const BASE = { ja: ['n2'], wfw: ['wr', 'sp'], mat: ['wr'] };
  // Word for word's personal experiment (PLAN-v2 §3, review S5): meaning first or plain, randomised per passage (w3's
  // arm on the passage record; held-out lines and passages forced into meaning first during a plateau week are left
  // out). Outcome: every word right on the passage's first scored attempt on a later day. A result once each arm has
  // params.armN outcomes; a winner only by the rule the other experiments use (one-sided exact test, p < .05).
  // → { n: { mf, pl }, ok: { mf, pl }, ready, winner: 'mf'|'pl'|null, p, text, rows: [{ arm, forced, held, lang, first, free }] }
  function experiment(state, now, tz, d) {
    d = d || extData(state, 'wfw', now, tz);
    const recs = state.items || {}, firstOf = {}, rows = [], n = { mf: 0, pl: 0 }, ok = { mf: 0, pl: 0 };
    // the language comes from the passage, never from the id's prefix (Japanese pack lines are 'wfw/…' as well)
    const langOf = (id) => { let p = null; try { p = M.wfw && M.wfw.passage && M.content && M.content.wfw ? M.wfw.passage(M.content, id) : null; } catch (e) { p = null; } return p ? (p.lang === 'en' ? 'en' : 'other') : id.indexOf('wfw/') === 0 ? 'en' : 'other'; };
    for (const f of d.firstsAll || []) if (!firstOf[f.id] || f.at < firstOf[f.id].at) firstOf[f.id] = f;
    for (const k of Object.keys(recs).sort()) {
      const r = recs[k];
      if (k.slice(-3) !== '#vb' || !r || (r.arm !== 'mf' && r.arm !== 'pl')) continue;
      const id = k.slice(0, -3), f = firstOf[id] || null, held = !!r.ho, forced = !!r.armForced;
      rows.push({ arm: r.arm, forced: forced ? 1 : 0, held: held ? 1 : 0, lang: langOf(id), first: f ? Math.round(f.ok * 1000) / 1000 : null, free: f && f.free ? 1 : 0 });
      if (!f || held || forced) continue;
      n[r.arm]++; if (f.ok >= 1) ok[r.arm]++;
    }
    const ready = n.mf >= params.armN && n.pl >= params.armN;
    let winner = null, p = null;
    if (ready) {
      const pMf = fisher(ok.pl, n.pl, ok.mf, n.mf), pPl = fisher(ok.mf, n.mf, ok.pl, n.pl);
      if (pMf < 0.05) { winner = 'mf'; p = pMf; } else if (pPl < 0.05) { winner = 'pl'; p = pPl; } else p = Math.min(pMf, pPl);
    }
    const out = { n, ok, ready, winner, p, rows };
    out.text = COPY.armText(out);
    return out;
  }
  // one-sided exact test (Fisher): the chance, if both arms were equal, that arm B does at least this much better
  function fisher(okA, nA, okB, nB) {
    const lf = (k) => { let x = 0; for (let i = 2; i <= k; i++) x += Math.log(i); return x; };
    const lc = (a, b) => lf(a) - lf(b) - lf(a - b), K = okA + okB, N = nA + nB, base = lc(N, K);
    let pr = 0;
    for (let x = okB; x <= Math.min(K, nB); x++) if (K - x <= nA) pr += Math.exp(lc(nB, x) + lc(nA, K - x) - base);
    return Math.min(1, pr);
  }
  // The Line span (working memory, never long-term memory): baseline runs and the latest burst, as a growth line over
  // days (meters-stats trend, the probes' rule). → { runs, base, latest, span, read, text } or null without runs
  function span(state, now, tz) {
    if (!M.probes) return null;
    const runs = M.probes.runs(state, 'sp', tz || 0).filter((r) => r.parts.main && r.parts.main.sc && r.parts.main.sc.share != null);
    if (!runs.length) return null;
    const pts = runs.filter((r) => r.ph === 'base' || r.ph === 'burst').map((r) => ({ t: r.day, y: r.parts.main.sc.share, ph: r.ph }));
    const nB = pts.filter((x) => x.ph === 'base').length, last = runs[runs.length - 1].parts.main.sc;
    const r = S().trend(pts, nB, { better: 1, s0: 0.08 });
    const out = { runs: runs.length, base: r.base, latest: last.share, span: last.span, read: r.read, text: '' };
    out.text = COPY.spanText(out, r);
    return out;
  }

  // ---------- copy (plain words; numbers come from the readings) ----------
  // a wait said as a number only within the meters' caps (M.metersStats.params.waitMax, waitMaxDays)
  const shown = (n, unit) => { const P = S().params; return n != null && isFinite(n) && n >= 0 && n <= (unit === 'days' ? P.waitMaxDays : P.waitMax); };
  const COPY = {
    keptNone: { ja: 'Starts with the Word keeper: a few words studied once and never trained, checked a week later against words you train.',
      wfw: 'Starts with your first held-out line: one line in six is met once and checked a week later, against the lines met the same day and trained.',
      mat: 'Starts with your first text: one idea in four is set aside and checked at 7 and 28 days, against ideas you train.' },
    keptWait: (r, nxt) => (r.nH || r.nT ? 'Checks so far: ' + (r.nT || 0) + ' trained, ' + (r.nH || 0) + ' set aside (3 of each give a first reading). ' : '') + (nxt != null ? (nxt === 0 ? 'The next check can come today.' : 'The next check comes in about ' + nxt + (nxt === 1 ? ' day.' : ' days.')) : 'New checks come as you meet new things.'),
    keptText: (r) => {
      const a = 'Trained ' + pct(r.trained) + '%, set aside ' + pct(r.held) + '% after a week (' + r.nT + ' and ' + r.nH + ' checks). ';
      if (r.read === 'up') return a + 'Kept because you trained: the difference is beyond chance.';
      if (r.read === 'down') return a + 'The set-aside items did better so far.';
      if (r.lean) return a + 'Pointing ' + r.lean + ': it reads ' + r.lean + ' if the next check agrees.';
      const x = Math.max(Math.abs(pct(r.lo)), Math.abs(pct(r.hi)));
      return a + 'No difference larger than ' + x + ' points so far' + (shown(r.eta) ? '; about ' + r.eta + ' more set-aside checks can tell.' : '; each set-aside check sharpens it.');
    },
    // review S10: Japanese compares two different sets of words, unlike the other districts' set-aside items
    keptJa: ' The set-aside words are the Word keeper\u2019s: another set of words, studied once and checked by typing, while your trained words come in your usual formats.',
    keptMore: (x) => {
      if (!x) return '';
      let t = '';
      if (x.t28[1] || x.h28[1]) t += ' After 28 days: ' + [x.t28[1] ? 'trained ' + x.t28[0] + ' of ' + x.t28[1] : null, x.h28[1] ? 'set aside ' + x.h28[0] + ' of ' + x.h28[1] : null].filter(Boolean).join(', ') + '.';
      return t;
    },
    keepNone: 'Starts once you have answers from a day or more after meeting something new.',
    keepWait: (n) => (shown(n, 'days') ? 'Building your start line: about ' + n + ' more ' + (n === 1 ? 'day' : 'days') + ' of practice until a first reading.' : 'Building your start line: it reads once you have practised on enough days.'),
    keepText: (o) => {
      if (o.read === 'up') return 'Up: new things come back better than in your first days (' + (o.pts >= 0 ? '+' : '') + o.pts + ' points), beyond day-to-day ups and downs.';
      if (o.read === 'down') return 'Down: new things come back less well than in your first days (' + o.pts + ' points). A tired week can do this; it reads again every day.';
      if (o.lean) return 'Pointing ' + o.lean + ': it reads ' + o.lean + ' if the next day agrees.';
      const a = 'No change larger than ' + o.bound + ' points so far in what comes back a day or more later. ';
      // a wait beyond about four weeks is not said as a number (fix round 3): the readout made for one player instead
      const b = o.sessionsTo10 != null && shown(o.eta, 'days') ? 'It can tell a change of 10 points in about ' + o.eta + ' more days. ' : 'For one player, \u201cKept because you trained\u201d gives a reading sooner. ';
      return a + b + 'Smaller gains, the size research expects, show in many players\u2019 pooled exports.';
    },
    armText: (o) => {
      const head = 'Your experiment, meaning first or plain: ';
      if (!o.ready) return head + 'not enough yet (' + o.n.mf + ' and ' + o.n.pl + ' lines; it reads once each way has ' + params.armN + ').';
      const both = o.ok.mf + ' of ' + o.n.mf + ' meaning-first lines and ' + o.ok.pl + ' of ' + o.n.pl + ' plain ones had every word right on the first try a day or more later';
      if (o.winner === 'mf') return head + 'meaning first works better for you so far: ' + both + ' (a gap this big comes by chance less than 1 time in 20).';
      if (o.winner === 'pl') return head + 'plain works better for you so far: ' + both + ' (a gap this big comes by chance less than 1 time in 20).';
      return head + 'no clear winner yet: ' + both + '.';
    },
    spanText: (o, r) => 'Working memory, not long-term memory: the longest line told back word for word last time had ' + (o.span || 0) + ' words, and ' + pct(o.latest) + '% of all words came back.' +
      (r.read === 'up' ? ' Up against your first runs.' : r.read === 'down' ? ' Down against your first runs.' : o.runs < 4 ? ' A reading comes after the first round of checks.' : ''),
    headBack: (ok, n) => 'From earlier days: ' + ok + ' of ' + n + ' came back today',
    headNew: (n) => (n ? n + ' new ' + (n === 1 ? 'thing' : 'things') + ' met. Tomorrow shows what stayed' : 'Session saved'),
    part: (t, n) => {
      const bits = [];
      if (n.back) bits.push(n.ok + ' of ' + n.back + (t === 'wfw' ? ' lines from earlier days told back exactly' : ' from earlier days came back'));
      if (n.fresh) bits.push(n.fresh + ' new');
      if (n.cold) bits.push(n.cold + ' told back cold');
      return bits.join(', ') || 'practised';
    }
  };
  M.measure = { params, TITLE, COPY, BASE, jaData, extData, dataOf, keptOf, keepingOf, obsOf, sessionsOf, district, holdout, events, headline, baseline, span, experiment, fisher, metSince, pts };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
