// The game layer's engine (v1.1; CONTRACTS-3 §3–§4; R7 §2–§4). Pure: no DOM, no clock, no Math.random; every function
// takes the state and the time it needs. The game pays only for memory events, never for trials, minutes or visits (R7 P6):
//  • a recall after a gap: a day's first-attempt success (its success row, src/engine/session.js) that bridged at least
//    6 hours, worth round(10 · log2(1 + gap in days)): 10 after a day, 30 after a week, 45 after three weeks;
//  • an item (word, kana, grammar point) coming back by itself for the first time (src/engine/organic.js): 50;
//  • a similar pair told apart (Twins: a pair the player had mixed up whose miss weight is cleared): 15.
// Sparks, probes, placement and the Weekly Cup pay nothing (measurement stays clean, R7 P13). A recall's points depend on
// its gap only, so the block wraps, the finale and a recomputation from the log always agree.
// Durable records live in state.game.v11 (merge rules in src/core/store-schema.js): pts (recall points per finished
// session, recomputed from the log and kept after the log moves on; 'v1' = older history), got (first time an item came
// back by itself), tw (similar pairs told apart), rare (cards with a recall across 60+ days), quests, cards.revealed,
// wrapArm/wrapKeys/wrapOut (src/engine/experiments.js), look (unlocked town style in use), seenTabs. Totals (points,
// level, cards) are derived on demand, never stored.
// v2.0 districts (CONTRACTS-5 §2, §0): one ledger and one level for every district, the same rules everywhere:
//  • a recall after a gap pays round(10 · log2(1 + gap)) in every district: the Shelf's app-scored success on the day's
//    first attempt without a hint (its success row; a self-graded answer writes none, so it earns nothing until an
//    overt answer confirms the idea), and a Word for word line told back exactly on the first try, typed or by first
//    letters (never tiles or the say-aloud self-check, never a keyboard suggestion), 6 hours or more after the line's
//    previous exposure;
//  • the first time something comes back by itself pays 50 in every district (state.game.v11.got): a word, kana or
//    grammar point; a Shelf idea by the Shelf's rule ('idea-organic'); a Word for word passage known cold ('vb-cold',
//    the passage's organic criterion; its got key is the record key '<id>#vb'); a Piece known by heart ('piece-known',
//    got key 'wfw/piece:<piece id>', on top of its recital known cold);
//  • memory checks pay nothing: hold-out checks (the Shelf's 7- and 28-day checks, Word for word's held-out lines),
//    probes, the Cup (rows marked fixed); the hold-out result is a celebrated moment, never points (R7 P13);
//  • flags pay nothing and change nothing here ("this question is wrong" writes no success row).
// v2.1 (PLAN-v2.1 §7): a line of a rehearsal pays by how far it came back, words × distance × weight, once for each
// station (params.line; linePay below), from the log rows with a gap (x.gp); the rows of v2.0 and recitals keep the rule
// above. tests/sim/points.mjs keeps it within a factor of 1.3 of Japanese for equal minutes.
// M.game.event(e) is a notification hook (juice, moments, invitations), never a source of points.
(function (M) { 'use strict';
  const DAY = 86400000;
  const params = { minGapDays: 0.25, perDoubling: 10, organicPts: 50, pairPts: 15, tier2: 7, tier3: 21, rareDays: 60,
    // v2.1, a line's points for ten words by station (a minute, five minutes, overnight, three days, a week, known cold, a
    // month), the factor for one to four weight marks, the share a checked-by-himself or tiled answer pays, and the
    // factor that keeps Word for word level with Japanese for equal minutes (tests/sim/points.mjs)
    line: { ten: [0, 1, 1.5, 4, 6, 12, 20, 25], weight: [1, 1.25, 1.5, 2], marks: [10, 15, 20], part: 0.5, scale: 7 },
    lvA: 100, lvB: 8, slots: 3, doneKeep: 200, ledgerMax: 1200, ledgerFold: 400, matchMs: 1500, eventKeep: 40 };
  // Levels unlock town looks only: nothing in the learning plan is gated (CONTRACTS-3 §4). The first entry of each kind is
  // the free default.
  const LOOKS = {
    lantern: [{ id: 'amber', name: 'Amber lanterns', level: 1 }, { id: 'teal', name: 'Teal lanterns', level: 2 }, { id: 'coral', name: 'Coral lanterns', level: 7 }, { id: 'gold', name: 'Gold lanterns', level: 20 }],
    sky: [{ id: 'plain', name: 'Clear evening', level: 1 }, { id: 'stars', name: 'Starry sky', level: 3 }, { id: 'snow', name: 'Snowy night', level: 10 }, { id: 'moon', name: 'Harvest moon', level: 16 }, { id: 'dawn', name: 'First light', level: 25 }],
    roof: [{ id: 'flat', name: 'Flat roofs', level: 1 }, { id: 'tile', name: 'Tiled roofs', level: 5 }, { id: 'gable', name: 'Gabled roofs', level: 13 }, { id: 'tower', name: 'Watchtowers', level: 30 }]
  };
  const UNLOCKS = [];
  Object.keys(LOOKS).forEach((kind) => LOOKS[kind].forEach((x) => { if (x.level > 1) UNLOCKS.push({ level: x.level, kind, id: x.id, name: x.name }); }));
  UNLOCKS.sort((a, b) => a.level - b.level);

  const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d);
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const itemOf = (key) => { const i = typeof key === 'string' ? key.lastIndexOf('#') : -1; return i > 0 ? key.slice(0, i) : key; };
  const facetOf = (key) => { const i = typeof key === 'string' ? key.lastIndexOf('#') : -1; return i > 0 ? key.slice(i + 1) : ''; };
  const isWord = (id) => typeof id === 'string' && id.indexOf('w:') === 0;
  const isKana = (id) => typeof id === 'string' && id.indexOf('k:') === 0;
  const count = (o) => { let n = 0; for (const k in o) if (Object.prototype.hasOwnProperty.call(o, k)) n++; return n; };
  // v2: the district of a key (records, log rows, got keys): Japanese unless the track registry says otherwise
  const rowOf = (k) => (M.track && typeof M.track.rowOf === 'function' ? M.track.rowOf(k) : 'ja');
  const isVb = (key) => facetOf(key) === 'vb';
  // the got key of a first time: a passage's record key (so it never meets a Japanese item id), else the item id
  const gotKey = (key) => (isVb(key) ? key : itemOf(key));
  const pieceKey = (id) => 'wfw/piece:' + id;
  const HELD = { held: 1, held7: 1, held7spot: 1 };

  // ---------- the v11 block ----------
  function emptyBlock() {
    return { v: 1, upd: 0, pts: {}, got: {}, tw: {}, rare: {}, quests: { slots: [], done: [], gone: {} }, cards: { revealed: {} },
      wrapArm: {}, wrapKeys: {}, wrapOut: {}, wxStart: null, look: { lantern: 'amber', sky: 'plain', roof: 'flat', upd: 0 }, seenTabs: null };
  }
  // The block, created or completed in place (mutates state.game).
  function block(state) {
    state.game = state.game || {};
    let v = state.game.v11;
    if (!isObj(v)) v = state.game.v11 = emptyBlock();
    const e = emptyBlock();
    for (const k in e) if (!(k in v) || (isObj(e[k]) && !isObj(v[k]))) v[k] = e[k];
    if (!Array.isArray(v.quests.slots)) v.quests.slots = [];
    if (!Array.isArray(v.quests.done)) v.quests.done = [];
    if (!isObj(v.quests.gone)) v.quests.gone = {};
    if (!isObj(v.cards.revealed)) v.cards.revealed = {};
    return v;
  }
  // Read-only view (no state change): the stored block or an empty one.
  function view(state) { const v = state && state.game && state.game.v11; return isObj(v) ? Object.assign(emptyBlock(), v) : emptyBlock(); }

  // ---------- memory events ----------
  function gapPoints(gap) {
    const g = num(gap, 0);
    if (!(g >= params.minGapDays)) return 0;
    return Math.max(1, Math.round(params.perDoubling * Math.log2(1 + g)));
  }
  // One rule everywhere (M.storeSchema.organicOf: recall type for form and read, tap otherwise); the copy below is for
  // Node tests that load the engine without the store.
  function organicOf(rec, key) {
    if (M.storeSchema && typeof M.storeSchema.organicOf === 'function') return M.storeSchema.organicOf(rec, key);
    if (!rec || !M.organic || typeof M.organic.check !== 'function') return false;
    const f = facetOf(key);
    try { return !!M.organic.check(rec, { type: f === 'form' || f === 'read' ? 'recall' : 'tap' }).organic; } catch (e) { return false; }
  }
  // snapshot(t, state, tz) → what the event grading needs, taken just before the engine records the answer. The live record
  // is kept by reference (the engines change records in place), so tier() and commit() read the state after the answer.
  function snapshot(t, state) {
    state = state || (M.store && M.store.state);
    if (!t || !state) return null;
    const key = typeof t.key === 'string' ? t.key : null, items = state.items || {}, rec = key ? items[key] || null : null;
    const id = key ? itemOf(key) : null, v = state.game && state.game.v11, gk = key ? gotKey(key) : null, vb = !!key && isVb(key);
    const b = { key, item: id, gk, st: state, items, ref: rec, seen: rec ? num(rec.seen, null) : null,
      lastSucc: rec && Array.isArray(rec.succ) && rec.succ.length ? rec.succ[rec.succ.length - 1][0] : null,
      org: rec && !vb ? organicOf(rec, key) : false, got: !!(v && isObj(v.got) && gk && v.got[gk] != null), trk: key ? rowOf(key) : 'ja' };
    if (vb) b.known = !!rec && typeof rec.known === 'number';
    if (t.edge && (t.ex === 'twins' || t.seg === 'twins')) {
      const pr = state.profile && state.profile.twins;
      b.edge = t.edge; b.prof = pr || null; b.miss = pr && isObj(pr.miss) ? num(pr.miss[t.edge], 0) : 0;
      b.twDone = !!(v && isObj(v.tw) && v.tw[t.edge] != null);
    }
    return b;
  }
  const quietRes = (t, res) => !res || !res.correct || res.idk || !t || t.fmt === 'study' || t.ex === 'probe' || t.ex === 'spark';
  // detect(t, res, before) → { gap, gapPts, organic, pair, pts }: the memory events this answer made (after record()).
  function detect(t, res, before) {
    const out = { gap: null, gapPts: 0, organic: false, pair: false, pts: 0 };
    if (!before || quietRes(t, res)) return out;
    const rec = before.ref || (before.key ? before.items[before.key] : null);
    if (before.trk && before.trk !== 'ja') {
      // another district: the same rule as its ledger rows (the answer's log row, written by the plan in record())
      const g = typeof res.at === 'number' ? answerPay(before.st, before.key, res.at) : null;
      if (g) { out.gap = g.gap; out.gapPts = g.pts; }
      if (rec && before.gk && !before.got && (isVb(before.key) ? !before.known && typeof rec.known === 'number' : !before.org && organicOf(rec, before.key))) out.organic = true;
      out.pts = out.gapPts + (out.organic ? params.organicPts : 0);
      return out;
    }
    if (rec && Array.isArray(rec.succ) && rec.succ.length && typeof res.at === 'number') {
      const last = rec.succ[rec.succ.length - 1];
      if (Math.abs(last[0] - res.at) < params.matchMs && last[0] !== before.lastSucc) { out.gap = num(last[1], 0); out.gapPts = gapPoints(out.gap); }
    }
    if (rec && before.item && !before.got && !before.org && organicOf(rec, before.key)) out.organic = true;
    if (before.edge && before.miss > 0 && !before.twDone) {
      const m = before.prof && isObj(before.prof.miss) ? before.prof.miss : null;
      if (!m || !(num(m[before.edge], 0) > 0)) out.pair = true;
    }
    out.pts = out.gapPts + (out.organic ? params.organicPts : 0) + (out.pair ? params.pairPts : 0);
    return out;
  }
  // tier(t, res, before) → 0 not right; 1 right; 2 right after a gap ≥ 7 days; 3 after ≥ 21 days; 4 came back by itself
  // for the first time. Pure.
  function tier(t, res, before) {
    // v2: a district's self-graded answer (the Shelf's "say it, then tick") is not an app-scored success: no tier
    if (before && before.trk && before.trk !== 'ja' && t && t.fmt === 'self') return 0;
    if (quietRes(t, res)) return res && res.correct && !res.idk && t && t.fmt !== 'study' ? 1 : 0;
    const ev = detect(t, res, before);
    if (ev.organic) return 4;
    if (ev.gap != null && ev.gap >= params.tier3) return 3;
    if (ev.gap != null && ev.gap >= params.tier2) return 2;
    return 1;
  }
  // commit(t, res, before) → this answer's points; writes the events that have no other durable trace (first time an item
  // came back by itself, a similar pair told apart, a card's rare finish) into state.game.v11.
  function commit(t, res, before) {
    const ev = detect(t, res, before);
    if (!before || !before.st || !(ev.organic || ev.pair || ev.gap != null)) return ev.pts;
    const at = num(res && res.at, 0), v = block(before.st), gk = before.gk || before.item;
    let ch = false;
    if (ev.organic && v.got[gk] == null) { v.got[gk] = at; ch = true; }
    if (ev.pair && v.tw[before.edge] == null) { v.tw[before.edge] = at; ch = true; }
    if (ev.gap != null && ev.gap >= params.rareDays && isWord(before.item) && v.rare[before.item] == null) { v.rare[before.item] = at; ch = true; }
    if (ch) v.upd = Math.max(num(v.upd, 0), at);
    return ev.pts;
  }
  const points = (t, res, before) => detect(t, res, before).pts;

  // ---------- recall points from the log (the ledger) ----------
  const sidOf = (e) => { const m = e && typeof e.id === 'string' ? /^(.+)-(\d+)$/.exec(e.id) : null; return m ? m[1] : null; };
  const isCore = (e) => !!e && e.fac != null && (!e.seg || e.seg === 'core');
  // The gap a logged answer bridged: its success row (same time); when that row has moved on (six newer successes), the
  // previous practice of the same item in the log, for the day's graded first attempt. null = no recall event.
  function rowGap(e, items, prevAt) {
    if (!isCore(e) || !e.correct || e.fmt === 'study' || e.ns || e.fixed || e.idk || typeof e.key !== 'string' || typeof e.at !== 'number') return null;
    const rec = items[e.key];
    if (rec && Array.isArray(rec.succ)) for (let i = rec.succ.length - 1; i >= 0; i--) { const s = rec.succ[i]; if (Array.isArray(s) && Math.abs(s[0] - e.at) < params.matchMs) return num(s[1], 0); }
    if (e.g != null && prevAt != null && prevAt < e.at) { const first = rec && Array.isArray(rec.succ) && rec.succ.length ? rec.succ[0][0] : null; if (first == null || e.at < first) return (e.at - prevAt) / DAY; }
    return null;
  }
  // v2: a district row (another district's segment row) and the gap it bridged for the recall rule, or null.
  //  • the Shelf: an app-scored success matched to its success row (the day's first attempt), no hint, not self-graded
  //    (ns), not a memory check (x.pr) and not the Cup (fixed);
  //  • Word for word: the line told back exactly on the first try, typed (cue level 3 or 4) or by first letters, no
  //    keyboard suggestion, not a held-out line or its check, not the Cup; the gap from the line's previous row (any
  //    exposure: a meeting, a retry, Spot the original).
  const isDistrictRow = (e) => !!e && !!e.seg && e.seg !== 'core' && typeof e.key === 'string' && rowOf(e.key) !== 'ja';
  function districtRow(e, items, prevAt) {
    if (!e || !e.correct || e.idk || e.fixed || e.fmt === 'study' || typeof e.key !== 'string' || typeof e.at !== 'number') return null;
    const trk = rowOf(e.key), x = isObj(e.x) ? e.x : null;
    if (trk === 'mat') {
      if (e.ns || (x && (x.pr || x.self))) return null;
      const rec = items[e.key];
      if (!rec || !Array.isArray(rec.succ)) return null;
      for (let i = rec.succ.length - 1; i >= 0; i--) { const s = rec.succ[i]; if (Array.isArray(s) && Math.abs(s[0] - e.at) < params.matchMs) return s[4] ? null : num(s[1], 0); }
      return null;
    }
    if (trk === 'wfw') {
      if (e.ex !== 'wfw' || !x || x.sg || HELD[x.st] || !(x.md === 'letters' || (x.md === 'type' && num(x.cu, 0) >= 3))) return null;
      if (prevAt == null || !(prevAt < e.at)) return null;
      return (e.at - prevAt) / DAY;
    }
    return null;
  }
  // ---- v2.1: a line of a rehearsal ----
  const isLineRow = (e) => !!e && e.ex === 'wfw' && isObj(e.x) && typeof e.x.gp === 'number' && typeof e.key === 'string' && rowOf(e.key) === 'wfw';
  const LINE_CAP = { type: 7, letters: 5 }, PLANNED = { over: 3, three: 4, week: 5, cold: 5, far: 7 }, SAME_DAY = { minute: 1, last: 1, again: 1 };
  const EARLY = 0.25; // days: the engine counts a gap as met up to six hours early
  // linePay(e, items, seen) → { st: station, pts }, or null when the row pays nothing. seen: what the earlier rows of this
  // line in the log paid and reached ({ paid: { station: 1 }, top }), changed here. The station is the planned one: a line
  // asked for overnight that stayed away a week pays overnight. Right answers only; held-out lines are a memory check.
  function linePay(e, items, seen) {
    const x = e.x, L = params.line;
    if (x.ok !== 1 || e.idk || e.fixed || e.fmt === 'study' || HELD[x.st]) return null;
    const cap = x.sg ? 4 : LINE_CAP[x.md] || 4, days = x.gp / 86400, rec = items[e.key];
    let st;
    if (SAME_DAY[x.st]) st = x.gp >= 240 ? 2 : 1;
    else {
      const real = days + EARLY >= 21 ? 7 : days + EARLY >= 7 ? 5 : days + EARLY >= 3 ? 4 : 3;
      st = Math.min(real, PLANNED[x.st] || Math.min(5, Math.max(3, seen.top + 1)));
      if (rec && typeof rec.known === 'number' && Math.abs(rec.known - e.at) < params.matchMs) st = 6;
    }
    st = Math.min(st, cap);
    seen.top = Math.max(seen.top, st);
    if (seen.paid[st]) return null;
    seen.paid[st] = 1;
    const size = num(x.sz, 0), w = L.weight[L.marks.filter((m) => size > m).length];
    return { st, pts: Math.max(1, Math.round(L.scale * L.ten[st] * num(x.of, 0) / 10 * w * (LINE_CAP[x.md] && !x.sg ? 1 : L.part))) };
  }
  const TIER_DAYS = [null, null, null, 1, 3, 7, 7, 21];
  const newSeen = () => ({ paid: {}, top: 0 });
  // What an answer at `at` on this key pays in another district, from its log row: { gap (days, null within a day), pts }
  function answerPay(state, key, at) {
    const log = (state && state.log) || [], items = (state && state.items) || {}, seen = newSeen();
    let i = log.length - 1;
    for (; i >= 0; i--) { const e = log[i]; if (e && e.key === key && e.at === at) break; if (e && typeof e.at === 'number' && e.at < at - params.matchMs) { i = -1; break; } }
    if (i < 0) return null;
    if (!isLineRow(log[i])) { const g = answerGap(state, key, at); return g == null ? null : { gap: g, pts: gapPoints(g) }; }
    for (let j = 0; j < i; j++) if (log[j] && log[j].key === key && isLineRow(log[j])) linePay(log[j], items, seen);
    const p = linePay(log[i], items, seen);
    return p ? { gap: TIER_DAYS[p.st], pts: p.pts } : null;
  }
  // The gap an answer at `at` on this key bridged, from its log row (null when none or not a recall by the rule above).
  function answerGap(state, key, at) {
    const log = (state && state.log) || [];
    let i = log.length - 1;
    for (; i >= 0; i--) { const e = log[i]; if (e && e.key === key && e.at === at) break; if (e && typeof e.at === 'number' && e.at < at - params.matchMs) { i = -1; break; } }
    if (i < 0) return null;
    let prevAt = null;
    for (let j = i - 1; j >= 0; j--) { const e = log[j]; if (e && e.key === key && typeof e.at === 'number' && isDistrictRow(e)) { prevAt = e.at; break; } }
    return districtRow(log[i], (state && state.items) || {}, prevAt);
  }
  // { sid: { pts, at } } for every session the log holds (pass only to recompute one).
  function logPoints(state, only) {
    const items = state.items || {}, prev = {}, out = {}, dprev = {}, lines = {};
    for (const e of state.log || []) {
      if (!e || typeof e.at !== 'number') continue;
      const sid = sidOf(e);
      if (isCore(e)) {
        if (sid && (!only || sid === only)) {
          const g = rowGap(e, items, prev[e.key]);
          const o = out[sid] || (out[sid] = { pts: 0, at: e.at });
          if (g != null) o.pts += gapPoints(g);
          o.at = Math.max(o.at, e.at);
        }
        if (typeof e.key === 'string') prev[e.key] = e.at;
      } else if (isDistrictRow(e)) {
        let p = 0;
        if (isLineRow(e)) { const l = linePay(e, items, lines[e.key] || (lines[e.key] = newSeen())); p = l ? l.pts : 0; } // every row, whatever the session asked for: a station pays once
        else if (sid && (!only || sid === only)) { const g = districtRow(e, items, dprev[e.key]); p = g != null ? gapPoints(g) : 0; }
        if (sid && (!only || sid === only)) {
          if (p > 0) { const o = out[sid] || (out[sid] = { pts: 0, at: e.at }); o.pts += p; o.at = Math.max(o.at, e.at); }
        }
        dprev[e.key] = e.at;
      }
    }
    return out;
  }
  function sessionPoints(state, sid) { const r = logPoints(state, sid)[sid]; return r ? r.pts : 0; }
  function ledgerSum(v) {
    let s = 0;
    for (const k in v.pts) { const r = v.pts[k]; if (Array.isArray(r) && num(r[0], null) != null) s += r[0]; }
    return s;
  }
  // sync(state, now, o) — after a load, a merge or a session (o.tz: Date#getTimezoneOffset, o.running: the session in
  // progress): recall points of every session in the log except o.running
  // (max with what is stored), the older history once ('v1': success rows older than the log), items that came back by
  // themselves (got) and rare finishes from the records. Returns { changed, got: [new item ids] }.
  function sync(state, now, o) {
    o = o || {};
    const v = block(state), items = state.items || {}, log = state.log || [];
    let changed = false;
    const newGot = [];
    if (!Array.isArray(v.pts.v1)) {
      const oldest = log.length && typeof log[0].at === 'number' ? log[0].at : Infinity;
      let p = 0;
      for (const k in items) { const r = items[k]; if (r && Array.isArray(r.succ)) for (const s of r.succ) if (Array.isArray(s) && s[0] < oldest) p += gapPoints(s[1]); }
      v.pts.v1 = [p, now]; changed = true;
    }
    const base = Array.isArray(v.pts.base) ? num(v.pts.base[1], 0) : 0, foldedIds = {};
    if (Array.isArray(v.pts.base) && Array.isArray(v.pts.base[2])) v.pts.base[2].forEach((z) => { foldedIds[z] = 1; });
    const inFold = (sid, at) => (Array.isArray(v.pts.base) && Array.isArray(v.pts.base[2]) ? !!foldedIds[sid] : at <= base);
    const lp = logPoints(state);
    for (const sid in lp) {
      if (sid === o.running || sid === 'v1' || sid === 'base' || !(lp[sid].pts > 0) || inFold(sid, lp[sid].at)) continue;
      const cur = v.pts[sid];
      if (!Array.isArray(cur) || num(cur[0], 0) < lp[sid].pts) { v.pts[sid] = [lp[sid].pts, lp[sid].at]; changed = true; }
    }
    // fold the oldest rows once the ledger grows long (rows at or before the fold time count inside 'base')
    const rows = Object.keys(v.pts).filter((k) => k !== 'v1' && k !== 'base' && Array.isArray(v.pts[k]));
    if (rows.length > params.ledgerMax) {
      rows.sort((a, b) => num(v.pts[a][1], 0) - num(v.pts[b][1], 0));
      const fold = rows.slice(0, params.ledgerFold), upTo = Math.max(base, num(v.pts[fold[fold.length - 1]][1], 0));
      let s = Array.isArray(v.pts.base) ? num(v.pts.base[0], 0) : 0;
      const ids = Array.isArray(v.pts.base) && Array.isArray(v.pts.base[2]) ? v.pts.base[2].slice() : [];
      fold.forEach((k) => { s += num(v.pts[k][0], 0); ids.push(k); delete v.pts[k]; });
      v.pts.base = [s, upTo, ids]; changed = true;
    }
    for (const k in items) {
      const r = items[k], id = itemOf(k);
      // v2: a Word for word passage known cold (its record key; the passage's organic criterion)
      if (r && isVb(k)) { if (typeof r.known === 'number' && v.got[k] == null) { v.got[k] = Math.min(now, r.known); newGot.push(k); changed = true; } continue; }
      if (!r || !Array.isArray(r.succ) || !r.succ.length) continue;
      if (v.got[id] == null && organicOf(r, k)) { const last = r.succ[r.succ.length - 1][0]; v.got[id] = Math.min(now, num(last, now)); newGot.push(id); changed = true; }
      if (isWord(id) && v.rare[id] == null) for (const s of r.succ) if (Array.isArray(s) && num(s[1], 0) >= params.rareDays) { v.rare[id] = s[0]; changed = true; break; }
    }
    // v2: Pieces known by heart (state.profile.wfw.pieces[id].done, written by Word for word)
    const pcs = state.profile && isObj(state.profile.wfw) && isObj(state.profile.wfw.pieces) ? state.profile.wfw.pieces : null;
    if (pcs) for (const pid in pcs) { const p = pcs[pid], pk = pieceKey(pid); if (isObj(p) && typeof p.done === 'number' && v.got[pk] == null) { v.got[pk] = Math.min(now, p.done); newGot.push(pk); changed = true; } }
    // the block-wrap experiment's outcomes whose three-day window has closed (src/engine/experiments.js)
    if (M.experiments && typeof M.experiments.harvestWrap === 'function') { try { if (M.experiments.harvestWrap(state, now, o.tz || 0)) changed = true; } catch (e) { /* the experiment never blocks a sync */ } }
    if (changed) v.upd = Math.max(num(v.upd, 0), now);
    return { changed, got: newGot };
  }

  // ---------- totals, levels, looks ----------
  // Points needed for level L: 100·(L−1)² + 8·(L−1)³. Calibrated on simulated daily 10-minute players (real content, the
  // session engine, 85% right): level 2 with the first recalls on day two, 4 after a week, 9 after three weeks, 18 after
  // two months, about 30 after five months.
  const levelBase = (L) => { const x = Math.max(0, L - 1); return params.lvA * x * x + params.lvB * x * x * x; };
  function levelFor(pts) {
    const p = Math.max(0, num(pts, 0));
    let L = 1;
    while (L < 999 && levelBase(L + 1) <= p) L++;
    return { level: L, base: levelBase(L), next: levelBase(L + 1) };
  }
  // totals(state, o) → { points, level, base, next, into, need, got, words, tw, ledger, live } (o.running: the session in
  // progress, counted from the log until its ledger row exists).
  function totals(state, o) {
    o = o || {};
    const v = view(state), ledger = ledgerSum(v);
    const live = o.running && !Array.isArray(v.pts[o.running]) ? sessionPoints(state, o.running) : 0;
    const got = count(v.got), tw = count(v.tw), byTrack = {};
    let words = 0; for (const id in v.got) { if (isWord(id)) words++; const t = rowOf(id); byTrack[t] = (byTrack[t] || 0) + 1; }
    const pts = ledger + live + got * params.organicPts + tw * params.pairPts, L = levelFor(pts);
    return { points: pts, level: L.level, base: L.base, next: L.next, into: pts - L.base, need: L.next - L.base, got, words, tw, ledger, live, byTrack };
  }
  // v2: the first times since `since` (or all), by district and kind, for wording: { total, ja: { words, kana, other },
  // wfw: { lines, pieces }, mat: { ideas }, keys: [got keys] }
  function firsts(state, since) {
    const v = view(state), s = num(since, -Infinity), out = { total: 0, ja: { words: 0, kana: 0, other: 0 }, wfw: { lines: 0, pieces: 0 }, mat: { ideas: 0 }, keys: [] };
    for (const k in v.got) {
      if (!(num(v.got[k], -Infinity) >= s)) continue;
      out.total++; out.keys.push(k);
      const t = rowOf(k);
      if (t === 'wfw') { if (k.indexOf('wfw/piece:') === 0) out.wfw.pieces++; else out.wfw.lines++; }
      else if (t === 'mat') out.mat.ideas++;
      else if (isWord(k)) out.ja.words++; else if (isKana(k)) out.ja.kana++; else out.ja.other++;
    }
    return out;
  }

  // v2: the noun for a set of record keys (block wraps, moments): the kind most of them are — [one, many]
  const NOUNS = { word: ['word', 'words'], kana: ['kana', 'kana'], idea: ['idea', 'ideas'], line: ['line', 'lines'], item: ['item', 'items'] };
  function kindOfKey(k) {
    const t = rowOf(k);
    if (t === 'mat') return 'idea';
    if (t === 'wfw') return 'line';
    const id = itemOf(k);
    return isWord(id) ? 'word' : isKana(id) ? 'kana' : 'item';
  }
  function nounOf(keys) {
    const n = {};
    let best = null;
    (keys || []).forEach((k) => { if (typeof k !== 'string') return; const x = kindOfKey(k); n[x] = (n[x] || 0) + 1; if (!best || n[x] > n[best]) best = x; });
    return NOUNS[best || 'word'];
  }
  // v2: does this record come back by itself now, by its own district's rule (a passage: known cold)?
  function organicNow(state, key) {
    const r = state && state.items ? state.items[key] : null;
    if (!r) return false;
    return isVb(key) ? typeof r.known === 'number' : organicOf(r, key);
  }

  // ---------- notifications (v2; CONTRACTS-5 §2) ----------
  // event(e) — owners call it, guarded, when a memory event happens ({ type, track, id, … }: 'vb-cold', 'idea-organic',
  // 'piece-known', 'holdout-ready', 'district-added'). It pays nothing: points stay derived from the records. Listeners
  // (src/ui/game-ui.js) keep the event for the moment after the block or the session; a listener's error never reaches
  // the caller. on(fn) → a function that stops listening. recent() → the last events (newest last).
  const listeners = [], recentEv = [];
  function event(e) {
    if (!isObj(e) || typeof e.type !== 'string' || !e.type) return false;
    const ev = Object.assign({}, e);
    recentEv.push(ev);
    if (recentEv.length > params.eventKeep) recentEv.splice(0, recentEv.length - params.eventKeep);
    for (const fn of listeners.slice()) { try { fn(ev); } catch (x) { if (M.errors && M.errors.add) M.errors.add('game.event', (x && x.message) || String(x)); } }
    return true;
  }
  function on(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.push(fn);
    return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
  }
  const recent = () => recentEv.slice();
  const unlocked = (level) => UNLOCKS.filter((u) => u.level <= level);
  const nextUnlock = (level) => UNLOCKS.find((u) => u.level > level) || null;
  // The town look in use, limited to what the level allows (a merge or an import never shows a locked look).
  function look(state, level) {
    const v = view(state), out = {};
    for (const kind in LOOKS) {
      const want = v.look && v.look[kind], opt = LOOKS[kind].find((x) => x.id === want);
      out[kind] = opt && opt.level <= level ? opt.id : LOOKS[kind][0].id;
    }
    return out;
  }
  function setLook(state, kind, id, level, now) {
    const opt = LOOKS[kind] && LOOKS[kind].find((x) => x.id === id);
    if (!opt || opt.level > level) return false;
    const v = block(state);
    v.look = Object.assign({}, v.look, { [kind]: id, upd: now });
    v.upd = Math.max(num(v.upd, 0), now);
    return true;
  }

  M.game = Object.assign(M.game || {}, { params, LOOKS, UNLOCKS, emptyBlock, block, view, gapPoints, organicOf, snapshot, detect, tier, commit, points,
    sidOf, rowGap, logPoints, sessionPoints, ledgerSum, sync, levelBase, levelFor, totals, unlocked, nextUnlock, look, setLook, itemOf, isWord, isKana,
    rowOf, isVb, gotKey, pieceKey, districtRow, answerGap, isLineRow, linePay, answerPay, firsts, event, on, recent, nounOf, kindOfKey, organicNow });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
