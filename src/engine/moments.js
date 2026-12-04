// Moments (PLAN §3, §8; O1 A28): retrieval practice applied to the player's own day. At most one note a day (closer
// 'moment-note': one line, Japanese welcome, always optional); later the app cues the moment by its day and time and
// the player recalls it before seeing the note (opener 'moment-replay', expanding gaps 1, 3, 7, 14, 28, 49 days,
// at most three a session). One in three moments (exactly one per block of three, seeded) is held out as a personal
// baseline and never replayed; from three weeks on, a check pairs a held-out moment with a replayed one of similar age
// and asks how much comes back before either note is shown. Spaced re-cueing of one's own recorded moments raised recalled
// detail by 56–84 % and held about three months, in every participant (A28); the benefit to expect is for the noted
// moments themselves.
// Privacy: the text lives only in state.game['moment:<id>'].text on this device; the export filter strips it from every
// backup unless the player switched "include my Moments notes in backups" on, and from pool exports always.
// counts(state) gives numbers only. Pure.
(function (M) { 'use strict';
  const DAY = 86400000;
  const params = { gaps: [1, 3, 7, 14, 28, 49], perSession: 3, heldEvery: 3, checkAfter: 21, maxLen: 200, skipBackoff: [1, 2, 4, 7], minPairAge: 14 };
  const PARTS = [[5, 12, 'morning'], [12, 17, 'afternoon'], [17, 22, 'evening'], [22, 29, 'night']];
  const g = (state) => (state.game = state.game || {});
  const hourOf = (t, tz) => Math.floor(((((t - (tz || 0) * 60000) % DAY) + DAY) % DAY) / 3600000);
  function partOf(h) { const x = h < 5 ? h + 24 : h; for (const p of PARTS) if (x >= p[0] && x < p[1]) return p[2]; return 'night'; }

  function list(state) {
    const out = [];
    for (const k in (state && state.game) || {}) if (k.indexOf('moment:') === 0 && state.game[k] && !state.game[k].del) out.push(state.game[k]);
    return out.sort((a, b) => a.at - b.at);
  }
  // Held out: exactly one per block of three notes, at a position seeded by the install id and the block number.
  function heldFor(state, index) {
    const seed = String((state.profile && state.profile.id) || 'player'), block = Math.floor(index / params.heldEvery);
    return M.util.hash(seed + '|moments|' + block) % params.heldEvery === index % params.heldEvery ? 1 : 0;
  }
  function today(state, now, tz) { const d = M.util.dayIndex(now, tz || 0); return list(state).find((m) => m.day === d) || null; }
  function prefs(state) { return (state.game && state.game.momentPrefs) || { skips: 0, last: null }; }
  // Should the closer offer a note now? Not when today has one, not twice on a day the player skipped, and after
  // several skips in a row only every few days (it is optional).
  function wantNote(state, now, tz) {
    if (today(state, now, tz)) return false;
    const p = prefs(state), d = M.util.dayIndex(now, tz || 0);
    if (p.last == null) return true;
    const lastDay = M.util.dayIndex(p.last, tz || 0);
    if (p.skips > 0 && lastDay === d) return false;
    const wait = params.skipBackoff[Math.min(Math.max(p.skips - 1, 0), params.skipBackoff.length - 1)];
    return p.skips === 0 || d - lastDay >= wait;
  }
  function noteSkip(state, at) { const p = Object.assign({ skips: 0 }, prefs(state)); p.skips++; p.last = at; p.upd = at; g(state).momentPrefs = p; }
  // Adds a note (text trimmed to maxLen). → the record
  function add(state, text, at, tz) {
    const t = String(text || '').replace(/\s+/g, ' ').trim().slice(0, params.maxLen);
    if (!t) return null;
    const idx = Object.keys(state.game || {}).filter((k) => k.indexOf('moment:') === 0).length;
    const id = at.toString(36);
    const held = heldFor(state, idx);
    const r = { id, text: t, at, day: M.util.dayIndex(at, tz || 0), h: hourOf(at, tz), held, reps: [], next: held ? null : at + params.gaps[0] * DAY, chk: null, upd: at };
    g(state)['moment:' + id] = r;
    const p = Object.assign({}, prefs(state)); p.skips = 0; p.last = at; p.upd = at; g(state).momentPrefs = p;
    return r;
  }
  function remove(state, id, at) { const r = state.game && state.game['moment:' + id]; if (!r) return false; state.game['moment:' + id] = { id, del: 1, at: r.at, held: r.held, upd: at }; return true; }
  // The cue shown before recall: its day and part of the day.
  function cue(m, now, tz) {
    const days = M.util.dayIndex(now, tz || 0) - m.day;
    const when = days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 14 ? days + ' days ago' : Math.round(days / 7) + ' weeks ago';
    return { when, part: partOf(m.h), days };
  }
  function dueReplays(state, now) { return list(state).filter((m) => !m.held && m.text && typeof m.next === 'number' && m.next <= now && m.reps.length < params.gaps.length).sort((a, b) => a.next - b.next); }
  // A check pairs the oldest unchecked held-out moment (≥ 21 days) with the replayed moment closest in age.
  function duePair(state, now) {
    const all = list(state).filter((m) => m.text && !m.chk && now - m.at >= params.checkAfter * DAY);
    const held = all.filter((m) => m.held).sort((a, b) => a.at - b.at)[0];
    if (!held) return null;
    const rep = all.filter((m) => !m.held && m.reps.length >= 2).sort((a, b) => Math.abs(a.at - held.at) - Math.abs(b.at - held.at))[0];
    return rep && Math.abs(rep.at - held.at) <= params.minPairAge * DAY ? [held, rep] : null;
  }
  // rate: 0 nothing came back, 1 the gist, 2 some details, 3 many details
  function noteReplay(state, id, rate, at) {
    const m = state.game && state.game['moment:' + id];
    if (!m || m.del) return null;
    m.reps = (m.reps || []).concat([[at, rate]]);
    m.next = m.reps.length < params.gaps.length ? at + params.gaps[m.reps.length] * DAY : null;
    m.upd = at;
    return m;
  }
  function noteCheck(state, id, rate, at) { const m = state.game && state.game['moment:' + id]; if (!m || m.del) return null; m.chk = [at, rate]; m.upd = at; return m; }
  // Numbers only (meters, Home): never the text.
  function counts(state, now, tz) {
    const all = list(state), held = all.filter((m) => m.held), rep = all.filter((m) => !m.held);
    const ck = (a) => { const c = a.filter((m) => m.chk); return { n: c.length, mean: c.length ? c.reduce((s, m) => s + m.chk[1], 0) / c.length : null }; };
    return { notes: all.length, replayed: rep.length, held: held.length, reps: rep.reduce((s, m) => s + (m.reps || []).length, 0),
      due: now != null ? dueReplays(state, now).length : null, today: now != null ? !!today(state, now, tz) : null,
      checks: { rep: ck(rep), held: ck(held) } };
  }
  // Export filter (CONTRACTS-2 §6): Moments text leaves only in backups with the player's switch on; never in pool exports.
  function filter(copy, kind) {
    const keep = kind === 'backup' && !!(copy && copy.profile && copy.profile.settings && copy.profile.settings.momentsInBackup);
    if (keep || !copy || !copy.game) return copy;
    for (const k in copy.game) {
      if (k.indexOf('moment:') !== 0 || !copy.game[k] || typeof copy.game[k] !== 'object') continue;
      const c = {};
      for (const f in copy.game[k]) if (f !== 'text') c[f] = copy.game[k][f];
      copy.game[k] = c;
    }
    return copy;
  }
  if (M.save && M.save.addFilter) M.save.addFilter(filter);

  // ---- segments ----
  function createNote(ctx) {
    if (ctx.fixed) return null;
    const state = ctx.state, first = !list(state).length && prefs(state).last == null;
    let issued = null, saved = null;
    return {
      next() { if (issued) return null; issued = { ex: 'moment', fmt: 'study', step: 'note', first, maxLen: params.maxLen, skipFeedback: true }; return issued; },
      record(res) {
        if (!issued || res.id !== issued.id) return null;
        const out = issued.out || {};
        if (out.text) saved = add(state, out.text, res.at || ctx.now, ctx.tz); else noteSkip(state, res.at || ctx.now);
        return null;
      },
      summary() { return { title: 'Moment', lines: saved ? ['One moment noted (it stays on this device)'] : [], n: 0, correct: 0 }; }
    };
  }
  function createReplay(ctx) {
    if (ctx.fixed) return null;
    const state = ctx.state, now = ctx.now, tz = ctx.tz;
    const queue = [], pair = duePair(state, now);
    if (pair) ctx.rng.fork('pair').shuffle(pair).forEach((m) => queue.push({ ex: 'moment', fmt: 'study', step: 'check', mid: m.id, when: cue(m, now, tz), skipFeedback: true }));
    dueReplays(state, now).slice(0, Math.max(0, params.perSession - queue.length)).forEach((m) => queue.push({ ex: 'moment', fmt: 'study', step: 'replay', mid: m.id, when: cue(m, now, tz), skipFeedback: true }));
    if (!queue.length) return null;
    const firstReplay = !list(state).some((m) => (m.reps || []).length);
    if (queue[0]) queue[0].first = firstReplay;
    const issued = [], tally = { n: 0, sum: 0 };
    return {
      next() { const t = queue.shift() || null; if (t) issued.push(t); return t; },
      record(res) {
        const t = res && issued.find((x) => x.id === res.id && !x.rec);
        if (!t) return null;
        t.rec = 1;
        const rate = t.out && typeof t.out.rate === 'number' ? Math.max(0, Math.min(3, t.out.rate)) : null;
        if (rate == null) return null;
        tally.n++; tally.sum += rate;
        if (t.step === 'check') noteCheck(state, t.mid, rate, res.at || now); else noteReplay(state, t.mid, rate, res.at || now);
        return null;
      },
      summary() { return { title: 'Moments', lines: tally.n ? [tally.n + (tally.n === 1 ? ' moment' : ' moments') + ' recalled before seeing the note'] : [], n: 0, correct: 0 }; }
    };
  }
  if (M.plan && M.plan.register) {
    M.plan.register('moment-note', { role: 'closer', title: 'Moment', blurb: 'Note one moment of your day in a line.', ex: ['moment'],
      modes: { guided: 1, stories: 1, calm: 1 }, minMs: 15000, maxMs: 75000, grace: 60000,
      // not in the very first session: that one stays the two-minute start
      eligible(ctx) { return !ctx.fixed && (ctx.sessions || 0) >= 1 && wantNote(ctx.state, ctx.now, ctx.tz) ? 1 : 0; }, create: createNote });
    M.plan.register('moment-replay', { role: 'opener', title: 'Moments', blurb: 'Recall a moment of your own before you see your note.', ex: ['moment'],
      modes: { guided: 1, stories: 1, calm: 1 }, minMs: 20000, maxMs: 120000, grace: 30000,
      eligible(ctx) { return !ctx.fixed && (dueReplays(ctx.state, ctx.now).length || duePair(ctx.state, ctx.now)) ? 1 : 0; }, create: createReplay });
  }

  M.moments = { params, list, heldFor, today, wantNote, noteSkip, add, remove, cue, partOf, dueReplays, duePair, noteReplay, noteCheck, counts, filter, createNote, createReplay };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
