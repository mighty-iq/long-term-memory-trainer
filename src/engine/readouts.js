// Readouts, not payments (PLAN §9, R5: informational feedback helps, d +0.33; rewards for showing up hurt, d −0.36 to
// −0.40). Counters that never reset, kept in state.game.readouts and advanced once per finished session from that
// session's own answers: deep recalls (a success after a gap of 21+ days), 30-day survivors (distinct items recalled
// after 30+ days), depth gained (each success adds log2(1 + gap days) × (1 + difficulty above average), so spacing and
// hard items feel rewarding), and personal bests. Rates read from the records and the log: organic, secured, forgetting
// (1 − next-day recall), context transfer (never-seen against familiar accuracy), calibration and words that popped up
// in daily life when those modules exist. Milestones fire once each. Pure.
// Districts (v2.0, first half): Japanese rows and records only (never Word for word's passages, facet vb, nor the
// Shelf), so other districts never inflate Japanese milestones and depth; district-aware readouts come with M5.
(function (M) { 'use strict';
  const DAY = 86400000;
  const jaRow = (e) => !!e && (typeof e.key !== 'string' || (M.track && M.track.rowOf ? M.track.rowOf(e.key) === 'ja' : true));
  const params = { deepDays: 21, survivorDays: 30, s30Max: 3000 };
  function rstate(state) {
    state.game = state.game || {};
    const g = state.game.readouts = state.game.readouts || { v: 1, deep: 0, depth: 0, s30: [], best: {}, upd: 0 };
    g.s30 = g.s30 || []; g.best = g.best || {};
    return g;
  }
  // The gap (days) a success bridged: the record's success entry written for that answer.
  function gapOf(rec, at) {
    const succ = (rec && rec.succ) || [];
    for (let i = succ.length - 1; i >= 0; i--) if (Math.abs(succ[i][0] - at) < 1500) return succ[i][1] || 0;
    return null;
  }
  // After a finished session (sid = its plan id): advance the counters; returns { deep, survivors, depth, bests:[…] }.
  function afterSession(state, sid, now) {
    const g = rstate(state), items = state.items || {}, s30 = new Set(g.s30);
    let deep = 0, depth = 0, surv = 0, longest = 0;
    for (const e of state.log || []) {
      if (!sid || String(e.id || '').indexOf(sid + '-') !== 0 || !e.correct || e.fmt === 'study' || e.ns || (e.seg && e.seg !== 'core') || !jaRow(e)) continue;
      const rec = items[e.key], gap = gapOf(rec, e.at);
      if (gap == null || gap < 1) continue;
      depth += Math.log2(1 + gap) * (1 + Math.max(0, (rec && rec.d) || 0) / 2);
      if (gap >= params.deepDays) deep++;
      longest = Math.max(longest, gap);
      const id = e.key.slice(0, e.key.lastIndexOf('#'));
      if (gap >= params.survivorDays && !s30.has(id)) { s30.add(id); surv++; }
    }
    g.deep += deep; g.depth = Math.round((g.depth + depth) * 10) / 10;
    g.s30 = Array.from(s30).slice(-params.s30Max);
    const bests = [];
    const pb = (k, v, label) => { if (v > 0 && v > (g.best[k] || 0)) { const had = g.best[k] || 0; g.best[k] = Math.round(v * 10) / 10; if (had > 0) bests.push({ k, v: g.best[k], was: had, label }); } };
    pb('longest', longest, 'Longest gap a memory survived');
    pb('deepSession', deep, 'Most long-gap recalls in one session');
    g.upd = now;
    return { deep, survivors: surv, depth: Math.round(depth * 10) / 10, bests };
  }
  // compute(state, now, tz) → the readouts for Home: never-resetting counters plus current rates.
  function compute(state, now, tz) {
    const g = (state.game && state.game.readouts) || { deep: 0, depth: 0, s30: [], best: {} };
    const tot = M.storeSchema && M.storeSchema.derive ? M.storeSchema.derive(state, now, { tz }) : { organic: 0, secured: 0 };
    const own = (state.log || []).every(jaRow), log = own ? state.log || [] : state.log.filter(jaRow);
    const nd = M.intake && M.intake.nextDayRecall ? M.intake.nextDayRecall(own ? state : { items: state.items || {}, log }) : { recall: null, n: 0 };
    let fam = [0, 0], nov = [0, 0];
    for (const e of log.slice(-800)) { if (e.nov == null || e.fmt === 'study') continue; const a = e.nov ? nov : fam; a[0]++; if (e.correct) a[1]++; }
    const transfer = nov[0] >= 10 && fam[0] >= 10 && fam[1] > 0 ? (nov[1] / nov[0]) / (fam[1] / fam[0]) : null;
    let calibration = null;
    try { if (M.stakes && typeof M.stakes.calibration === 'function') calibration = M.stakes.calibration(state); } catch (e) { calibration = null; }
    let popped = null;
    try { if (M.cues && typeof M.cues.popCount === 'function') popped = M.cues.popCount(state, 0); } catch (e) { popped = null; }
    return { organic: tot.organic, secured: tot.secured, deep: g.deep || 0, survivors: (g.s30 || []).length, depth: g.depth || 0,
      forgetting: nd.recall != null && nd.n >= 10 ? 1 - nd.recall : null, transfer, calibration, popped, best: Object.assign({}, g.best || {}) };
  }
  // Milestones that fire once (PLAN §9): first 100 secured, first building to take root, first organic district, first
  // deep recall; plus personal bests and newly surveyed districts from the session. Returns [{ id, text, invite }].
  function milestones(state, ctx) {
    state.game = state.game || {};
    const m = state.game.milestones = state.game.milestones || { upd: 0 }, out = [], now = ctx.now;
    const once = (id, text, invite) => { if (m[id]) return; m[id] = now; m.upd = now; out.push({ id, text, invite: !!invite }); };
    // the first run marks the districts already surveyed without announcing them (older records, the first session)
    if (!m.init) { (ctx.surveyed || []).forEach((d) => { m['district:' + d.id] = now; }); m.init = now; m.upd = now; }
    if (ctx.secured >= 100) once('secured-100', 'First 100 items kept: each recalled on three later days.', true);
    // the words follow the town's rule (review R3): every item met, at least rootShare of them coming back by themselves
    const in10 = Math.round(((M.town && M.town.params && M.town.params.rootShare) || 0.8) * 10) + ' in 10';
    if (ctx.rooted >= 1) once('first-root', 'Your first building took root: at least ' + in10 + ' of its items come back by themselves.', true);
    if (ctx.districtRooted) once('first-district', 'A whole district took root: in each of its buildings, at least ' + in10 + ' items come back by themselves.', true);
    if (ctx.deep >= 1) once('first-deep', 'Your first long-gap recall: something you learned came back after three weeks or more.', true);
    (ctx.bests || []).forEach((b) => out.push({ id: 'pb:' + b.k, text: 'Personal best — ' + b.label.toLowerCase() + ': ' + b.v + (b.k === 'longest' ? ' days' : '') + ' (before: ' + b.was + ').', invite: true }));
    (ctx.surveyed || []).forEach((d) => once('district:' + d.id, 'New district visited: ' + d.name + '.', false));
    return out;
  }
  M.readouts = { params, afterSession, compute, milestones, gapOf };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
