// Probe schedule and records (PLAN §8; R3 5c; O1 Q6). Five untrained probes open guided and stories sessions as segments
// 'probe-n2', 'probe-m1', 'probe-m2', 'probe-f1', 'probe-f2' (role opener; the plan asks M.probes.due for the id). Rules:
// day 1 is play only (no probe on the first practice day or in the first session); then one run per session: each probe
// once as a run-in (its first exposure, unscored, with its tutorial), then twice as the baseline, each on its own day;
// bursts every 21 days after the baseline is complete (2 runs of each probe on different days within a 14-day window).
// Delayed parts come first: N2 tests at 16–40 h and 6–9 days after study, M1 at 16–40 h; a missed window stays missed.
// One opener may chain short due parts within its budget. Records: state.probes['<p>:<n>'] (merge by upd); settings in
// state.probes.cfg. Probes never enter the scheduler, reuse no training content and show no scores until a burst ends.
// Pure: time comes in.
// v2.0 (CONTRACTS-5 §2–§3): two more checks, 'wr' (a short story read once, told back after a filled pause and a week
// later: gist and exact words) and 'sp' (sentence span: lines told back at once, reported as working memory). Checks run
// whichever districts a player follows: n2 only with Japanese, wr with Word for word or the Shelf, sp with Word for word,
// the other four for everyone. The v1.1 five keep their own rotation and burst days exactly (a Japanese-only save sees no
// change); the v2 pair has no run-in (its tutorial is the first exposure), runs ahead of the rest until its two baseline
// runs are in (a new district's baseline), then bursts on its own 21-day rhythm.
(function (M) { 'use strict';
  const DAY = 86400000, HOUR = 3600000;
  const TYPES = ['n2', 'm1', 'm2', 'f1', 'f2'], TYPES2 = ['wr', 'sp'], ALL = TYPES.concat(TYPES2);
  const PARTS = { n2: ['main', 't1', 't7'], m1: ['main', 't1'], m2: ['main'], f1: ['main'], f2: ['main'], wr: ['main', 't7'], sp: ['main'] };
  // the districts a check belongs to (others: every district)
  const FOR = { n2: ['ja'], wr: ['wfw', 'mat'], sp: ['wfw'] };
  const INFO = {
    n2: { title: 'Word keeper', blurb: 'Twelve Japanese words you will not see in training: study them once, then a check tomorrow and in a week.', dist: 'near' },
    m1: { title: 'New script', blurb: 'Six signs from a script nobody uses, each with a meaning: learn them now, a check tomorrow.', dist: 'mid' },
    m2: { title: 'Lookalikes', blurb: 'Objects pass one at a time: the same as before, only similar, or new?', dist: 'mid' },
    f1: { title: 'Sign watch', blurb: 'Match pairs of signs, and remember to tap ◇ when one particular sign turns up.', dist: 'far' },
    f2: { title: 'Map spots', blurb: 'A few objects on a town map: where was each one?', dist: 'far' },
    wr: { title: 'Story check', blurb: 'A short story, read once: tell it back after a short pause, and again in a week.', dist: 'far' },
    sp: { title: 'Line span', blurb: 'Lines of growing length, each told back word for word right away.', dist: 'near' }
  };
  const params = { runin: 1, runin2: 0, base: 2, perBurst: 2, burstEvery: 21, burstLen: 14,
    win: { t1: [16, 40], t7: [144, 216] }, staleMs: 2 * HOUR,
    est: { n2: { main: 125000, t1: 85000, t7: 85000 }, m1: { main: 112000, t1: 35000 }, m2: { main: 130000 }, f1: { main: 105000 }, f2: { main: 115000 }, wr: { main: 150000, t7: 70000 }, sp: { main: 110000 } },
    tutMs: 35000, minMs: 120000, maxMs: 180000, grace: 60000 };

  // The checks that apply to this player: by the districts followed (a save without districts follows Japanese).
  function followedOf(state) { return M.track && M.track.followed ? M.track.followed(state) : ['ja']; }
  function applies(state, p) { const f = FOR[p]; if (!f) return true; const fol = followedOf(state); return f.some((t) => fol.indexOf(t) >= 0); }
  function typesFor(state) { return ALL.filter((p) => applies(state, p)); }
  const groupOf = (p) => (TYPES2.indexOf(p) >= 0 ? TYPES2 : TYPES);
  const runinOf = (p) => (TYPES2.indexOf(p) >= 0 ? params.runin2 : params.runin);
  const P0 = (state) => (state.probes = state.probes || {});
  const cfg = (state) => (state.probes && state.probes.cfg) || {};
  function setCfg(state, patch, now) { const p = P0(state); p.cfg = Object.assign({}, p.cfg || {}, patch, { upd: now }); return p.cfg; }
  function recs(state, p) {
    const out = [];
    for (const k in (state && state.probes) || {}) { const r = state.probes[k]; if (r && r.p === p && typeof r.n === 'number' && k === p + ':' + r.n) out.push(r); }
    return out.sort((a, b) => a.n - b.n);
  }
  const mainDone = (r) => !!(r && !r.void && r.parts && r.parts.main && r.parts.main.done);
  const valid = (state, p) => recs(state, p).filter((r) => mainDone(r) && r.ph !== 'try');
  function firstDay(state, tz) {
    let t = null;
    for (const s of state.sessions || []) if (s && typeof s.start === 'number' && (t == null || s.start < t)) t = s.start;
    return t == null ? null : M.util.dayIndex(t, tz);
  }
  // rotation of the five probes, fixed per player (counterbalances order across the community)
  function order(state) {
    const id = String((state.profile && state.profile.id) || 'player');
    const by = (list) => list.slice().sort((a, b) => (M.util.hash(id + '|' + a) % 997) - (M.util.hash(id + '|' + b) % 997) || (a < b ? -1 : 1));
    return by(TYPES).concat(by(TYPES2)).filter((p) => applies(state, p));
  }
  // N2 word sets in a fixed per-player order (alternate forms); admin n uses set order[n-1]
  function setOrder(state, nSets, salt) {
    const id = String((state.profile && state.profile.id) || 'player'), a = [], k = salt ? '|' + salt + '|' : '|set|';
    for (let i = 1; i <= nSets; i++) a.push(i);
    return a.sort((x, y) => (M.util.hash(id + k + x) % 9973) - (M.util.hash(id + k + y) % 9973) || x - y);
  }
  const dayOfMain = (r, tz) => M.util.dayIndex(r.parts.main.done, tz);
  // D0: the day the last baseline run of a group finished (every check of the group that applies has its run-in and
  // baseline); null until then. group: TYPES (v1.1, the default) or TYPES2.
  function d0(state, tz, group) {
    let d = null;
    for (const p of group || TYPES) {
      if (!applies(state, p)) continue;
      const v = valid(state, p), need = runinOf(p) + params.base;
      if (v.length < need) { if (!(p === 'n2' && exhausted(state, p))) return null; else continue; }
      const day = dayOfMain(v[need - 1], tz);
      if (d == null || day > d) d = day;
    }
    return d;
  }
  function burstOf(day, D) { if (D == null) return 0; const k = Math.floor((day - D) / params.burstEvery); return k >= 1 && day - D - k * params.burstEvery < params.burstLen ? k : 0; }
  function phaseFor(state, p, day, tz) {
    const c = valid(state, p).length, ri = runinOf(p);
    if (c < ri) return { ph: 'runin', k: 0 };
    if (c < ri + params.base) return { ph: 'base', k: 0 };
    const k = burstOf(day, d0(state, tz, groupOf(p)));
    return k ? { ph: 'burst', k } : null;
  }
  function exhausted(state, p, content) {
    if (p !== 'n2') return false;
    const nSets = content && content.probeWords ? new Set(content.probeWords.map((w) => w.set)).size : 12;
    const last = recs(state, p).slice(-1)[0];
    return (last ? last.n : 0) >= nSets;
  }
  // delayed parts due now: [{ p, n, part, deadline }]
  function pending(state, now) {
    const out = [];
    for (const p of ALL) for (const r of recs(state, p)) {
      if (!mainDone(r)) continue;
      for (const part of PARTS[p].slice(1)) {
        const x = r.parts[part];
        if (x && (x.done || x.missed)) continue;
        const h = (now - r.parts.main.done) / HOUR, w = params.win[part];
        if (h >= w[0] && h <= w[1]) out.push({ p, n: r.n, part, deadline: r.parts.main.done + w[1] * HOUR });
      }
    }
    return out.sort((a, b) => a.deadline - b.deadline);
  }
  // the probe that should start a new run today, or null
  function newCandidate(state, now, tz, content) {
    const day = M.util.dayIndex(now, tz), cands = [];
    order(state).forEach((p, oi) => {
      if (exhausted(state, p, content)) return;
      if (recs(state, p).some((r) => !r.void && r.day === day)) return; // one run of a probe per day
      const ph = phaseFor(state, p, day, tz);
      if (!ph) return;
      if (ph.ph === 'burst' && valid(state, p).filter((r) => r.ph === 'burst' && r.k === ph.k).length >= params.perBurst) return;
      cands.push({ p, oi, c: valid(state, p).length, ph });
    });
    // a new district's own checks come first until their baseline is in (PLAN-v2 §8: baselines before its training counts)
    const first = (x) => (TYPES2.indexOf(x.p) >= 0 && x.ph.ph !== 'burst' ? 0 : 1);
    cands.sort((a, b) => first(a) - first(b) || a.c - b.c || a.oi - b.oi);
    return cands[0] || null;
  }
  // A one-shot override (tests, and "try a check" in playtest mode): the next opener runs probe p now. Its run is
  // marked ph 'try' and never counts in the meters.
  let forced = null;
  function force(p, o) { forced = p && PARTS[p] ? Object.assign({ p, part: 'main', tut: true }, o || {}) : null; return forced; }
  // due(state, now, tz) → segment id or null (the plan opens guided and stories sessions with it)
  function due(state, now, tz, content) {
    if (forced) return 'probe-' + forced.p;
    if (!state || !(state.sessions || []).length) return null;
    const c = cfg(state), today = M.util.dayIndex(now, tz), fd = firstDay(state, tz);
    if (c.off || c.defer === today || fd == null || today <= fd) return null;
    const pend = pending(state, now);
    if (pend.length) return 'probe-' + pend[0].p;
    const nc = newCandidate(state, now, tz, content);
    return nc ? 'probe-' + nc.p : null;
  }
  // the parts one opener runs: delayed parts by deadline, then a new run, while the estimates fit budget + grace
  function planParts(state, now, tz, budgetMs, content, peek) {
    if (forced) {
      const f = forced; if (!peek) forced = null;
      return [{ p: f.p, part: f.part, n: f.n == null ? undefined : f.n, isNew: f.part === 'main', ph: { ph: 'try', k: 0 }, est: params.est[f.p][f.part], tut: !!f.tut }];
    }
    const out = [], lim = (budgetMs || params.minMs) + params.grace;
    let used = 0;
    const est = (p, part, tut) => params.est[p][part] + (tut ? params.tutMs : 0);
    for (const x of pending(state, now)) { const e = est(x.p, x.part, false); if (out.length && used + e > lim) continue; out.push(Object.assign({ isNew: false, est: e }, x)); used += e; }
    const nc = newCandidate(state, now, tz, content);
    if (nc) { const e = est(nc.p, 'main', nc.c === 0); if (!out.length || used + e <= lim) out.push({ p: nc.p, part: 'main', isNew: true, ph: nc.ph, est: e, tut: nc.c === 0 }); }
    return out;
  }
  // Missed windows and abandoned runs: a delayed part past its window is missed; a part started and not finished
  // within staleMs voids the run (main) or misses the part (delayed). Returns how many records changed.
  function tidy(state, now) {
    let n = 0;
    for (const p of ALL) for (const r of recs(state, p)) {
      if (r.void) continue;
      let ch = false;
      for (const part of PARTS[p]) {
        const x = r.parts && r.parts[part];
        if (part === 'main') {
          if (x && x.st && !x.done && now - x.st > params.staleMs) { r.void = 1; r.why = 'interrupted'; ch = true; }
          continue;
        }
        if (!mainDone(r) || (x && (x.done || x.missed))) continue;
        const late = now > r.parts.main.done + params.win[part][1] * HOUR, stale = x && x.st && now - x.st > params.staleMs;
        if (late || stale) { r.parts[part] = Object.assign({}, x || {}, { missed: now }); ch = true; }
      }
      if (ch) { if (!r.void && PARTS[p].every((pt) => r.parts[pt] && (r.parts[pt].done || r.parts[pt].missed))) r.done = r.done || now; r.upd = now; n++; }
    }
    return n;
  }
  // A new run's record (n continues after void runs so keys stay unique; forms follow n)
  function begin(state, p, now, tz, ph, content) {
    const all = recs(state, p), n = (all.length ? all[all.length - 1].n : 0) + 1, pid = String((state.profile && state.profile.id) || 'player');
    const form = { seed: pid + ':' + p + ':' + n };
    if (p === 'n2') { const nSets = new Set(((content && content.probeWords) || []).map((w) => w.set)).size || 12; form.set = setOrder(state, nSets)[n - 1]; }
    // the Story check's forms: each story once, in a fixed per-player order; once all have run, the story with the longest
    // gap since its last run comes back, marked as a repeat (form.rep = its earlier runs; the meters leave repeats out and
    // the reading screen says so; review T1/S15)
    if (p === 'wr') {
      const nS = (M.probeTasks && M.probeTasks.wr ? M.probeTasks.wr.count(content) : 0) || 6, ord = setOrder(state, nS, 'wr'), last = {}, runs = {};
      for (const x of all) { const st = x.form && x.form.set; if (st == null) continue; last[st] = Math.max(last[st] || 0, x.at || 0); if (!x.void && x.ph !== 'try') runs[st] = (runs[st] || 0) + 1; }
      const fresh = ord.find((st) => last[st] == null);
      form.set = fresh != null ? fresh : ord.slice().sort((a, b) => last[a] - last[b] || ord.indexOf(a) - ord.indexOf(b))[0];
      form.rep = runs[form.set] || 0;
    }
    const r = { p, n, ph: ph.ph, k: ph.k || 0, form, day: M.util.dayIndex(now, tz), at: now, exp: {}, parts: {}, done: 0, void: 0, upd: now };
    P0(state)[p + ':' + n] = r;
    return r;
  }
  function rec(state, p, n) { return (state.probes || {})[p + ':' + n] || null; }
  // Everything the meters and the pooled export need, per probe: runs with phase, day offset and scores.
  function runs(state, p, tz) {
    const fd = firstDay(state, tz);
    return recs(state, p).filter((r) => !r.void && r.ph !== 'try' && mainDone(r)).map((r) => ({ p, n: r.n, ph: r.ph, k: r.k, day: fd == null ? null : r.day - fd, exp: r.exp, form: r.form, parts: r.parts, done: r.done }));
  }
  // Status for the meters screen: where the schedule stands.
  function status(state, now, tz, content) {
    const D = d0(state, tz), day = M.util.dayIndex(now, tz), per = {};
    for (const p of typesFor(state)) { const v = valid(state, p), ri = runinOf(p); per[p] = { runs: v.length, runin: Math.min(ri, v.length), runinNeed: ri, base: Math.max(0, Math.min(params.base, v.length - ri)), exhausted: exhausted(state, p, content) }; }
    const k = burstOf(day, D), next = D == null ? null : D + params.burstEvery * (Math.floor((day - D) / params.burstEvery) + (k ? 0 : 1));
    return { per, d0: D, burst: k, nextBurstDay: next, daysToBurst: next == null ? null : next - day, pending: pending(state, now), off: !!cfg(state).off };
  }
  M.probes = Object.assign(M.probes || {}, { TYPES, TYPES2, ALL, FOR, PARTS, INFO, params, cfg, setCfg, recs, valid, mainDone, firstDay, order, setOrder, d0, burstOf, phaseFor, exhausted, applies, typesFor, runinOf, groupOf,
    pending, newCandidate, due, planParts, tidy, begin, rec, runs, status, force, forced: () => forced });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
