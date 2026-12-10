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
(function (M) { 'use strict';
  const DAY = 86400000;
  const params = { minGapDays: 0.25, perDoubling: 10, organicPts: 50, pairPts: 15, tier2: 7, tier3: 21, rareDays: 60,
    lvA: 100, lvB: 8, slots: 3, doneKeep: 200, ledgerMax: 1200, ledgerFold: 400, matchMs: 1500 };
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
    const id = key ? itemOf(key) : null, v = state.game && state.game.v11;
    const b = { key, item: id, st: state, items, ref: rec, seen: rec ? num(rec.seen, null) : null,
      lastSucc: rec && Array.isArray(rec.succ) && rec.succ.length ? rec.succ[rec.succ.length - 1][0] : null,
      org: rec ? organicOf(rec, key) : false, got: !!(v && isObj(v.got) && id && v.got[id] != null) };
    if (t.edge && (t.ex === 'twins' || t.seg === 'twins')) {
      const pr = state.profile && state.profile.twins;
      b.edge = t.edge; b.prof = pr || null; b.miss = pr && isObj(pr.miss) ? num(pr.miss[t.edge], 0) : 0;
      b.twDone = !!(v && isObj(v.tw) && v.tw[t.edge] != null);
    }
    return b;
  }
  const quietRes = (t, res) => !res || !res.correct || res.idk || !t || t.fmt === 'study' || t.fixed || t.ex === 'probe' || t.ex === 'spark';
  // detect(t, res, before) → { gap, gapPts, organic, pair, pts }: the memory events this answer made (after record()).
  function detect(t, res, before) {
    const out = { gap: null, gapPts: 0, organic: false, pair: false, pts: 0 };
    if (!before || quietRes(t, res)) return out;
    const rec = before.ref || (before.key ? before.items[before.key] : null);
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
    const at = num(res && res.at, 0), v = block(before.st);
    let ch = false;
    if (ev.organic && v.got[before.item] == null) { v.got[before.item] = at; ch = true; }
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
  // { sid: { pts, at } } for every session the log holds (pass only to recompute one).
  function logPoints(state, only) {
    const items = state.items || {}, prev = {}, out = {};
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
      if (!r || !Array.isArray(r.succ) || !r.succ.length) continue;
      if (v.got[id] == null && organicOf(r, k)) { const last = r.succ[r.succ.length - 1][0]; v.got[id] = Math.min(now, num(last, now)); newGot.push(id); changed = true; }
      if (isWord(id) && v.rare[id] == null) for (const s of r.succ) if (Array.isArray(s) && num(s[1], 0) >= params.rareDays) { v.rare[id] = s[0]; changed = true; break; }
    }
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
    const got = count(v.got), tw = count(v.tw);
    let words = 0; for (const id in v.got) if (isWord(id)) words++;
    const pts = ledger + live + got * params.organicPts + tw * params.pairPts, L = levelFor(pts);
    return { points: pts, level: L.level, base: L.base, next: L.next, into: pts - L.base, need: L.next - L.base, got, words, tw, ledger, live };
  }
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
    sidOf, rowGap, logPoints, sessionPoints, ledgerSum, sync, levelBase, levelFor, totals, unlocked, nextUnlock, look, setLook, itemOf, isWord, isKana });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
