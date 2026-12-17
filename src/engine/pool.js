// Poolable export and the pooling maths (PLAN §8; R3 5c "poolable export"). M.pool.record(state, opts) builds one
// schema-versioned JSON per player: a random install ID (one-way from the profile id), the nickname only if the player
// typed one, day offsets instead of dates (dates, time zone, locale and user agent only when switched on), Moments as
// counts only, sessions, exercise counts with their transfer tags, every finished probe run with its form, phase, day,
// expectation rating and scores, the N1 rows and the meter readings. M.pool.merge(records) pools many exports: norms per
// meter part (between- and within-person SD, test–retest r between the two baseline runs, practice means by run),
// group change from baseline to each burst (mean, SD, d_z), reading counts, and expectation against change. Pure.
// v2 (PLAN-v2 §7–§8; CONTRACTS-5 §4): every row carries its district (trk) and a release label (rel: the release that
// wrote it when the row knows it; the export's own release at the top), exercises are counted per district with their
// transfer bets (Word for word, Quick lines, Spot the original, the Shelf by form), both readouts per district come as
// numbers, the Shelf's hold-out as counts per source under a one-way id; Word for word's meaning-first arm per passage
// row (arm, first later-day outcome; no ids); never any text, title or typed answer. Exports of version 1 still import
// and pool.
(function (M) { 'use strict';
  const SCHEMA = 'machi-pool', V = 2, DAY = 86400000;
  // the transfer bet each exercise is tagged with (PLAN §3)
  const TAG = { kana: 'decontextualised retrieval', recall: 'decontextualised retrieval', meet: 'deep incidental encoding + context binding',
    story: 'contextual diversity + incidental acquisition', spark: 'encoding stance', twins: 'keeping similar memories apart', ear: 'high-variability perception',
    flow: 'automatization', cue: 'spontaneous retrieval + bridging', drift: 'relaxed and spontaneous retrieval', moment: 'retrieval practice applied to real life',
    stakes: 'calibration', forecast: 'calibration', wayfind: 'spatial exploration', probe: 'measurement (untrained)',
    // v2.0 (PLAN-v2 §9)
    wfw: 'language chunks through sentence repetition + meaning-first reproduction (randomised)', 'wfw-quick': 'hidden repeats (new bet)',
    'wfw-spot': 'rejecting near-misses (new bet)', 'wfw-over': 'incidental verbatim memory (new bet)', shelf: 'varied retrieval with the answer held constant',
    'shelf-first': 'prequestions and a first encounter' };
  // the Shelf by form: the bet each form carries (exercise key 'shelf:<form>')
  const TAG_FORM = { cz: 'varied retrieval with the answer held constant', rv: 'varied retrieval with the answer held constant', rg: 'varied retrieval with the answer held constant',
    rc: 'free recall of a section', nx: 'worked examples and which method fits', or: 'worked examples and which method fits', ak: 'generating your own questions',
    ap: 'applying ideas to new cases (AI-made)', br: 'explicit bridging to the player\u2019s life (under-tested)' };
  const trackOf = (key) => (typeof key === 'string' && M.track && M.track.rowOf ? M.track.rowOf(key) : typeof key === 'string' && key.indexOf('mat/') === 0 ? 'mat' : typeof key === 'string' && (key.indexOf('wfw/') === 0 || /#vb$/.test(key)) ? 'wfw' : 'ja');
  const oneWay = (s) => hex(M.util.hash('pool|' + s)) + hex(M.util.hash(s + '|pool'));
  const hex = (n) => ('00000000' + (n >>> 0).toString(16)).slice(-8);
  function installId(state) { const id = String((state.profile && state.profile.id) || 'player'); return hex(M.util.hash(id + '|pool|a')) + hex(M.util.hash('b|' + id + '|pool')); }
  // A per-install salt that never leaves the device (from the private profile id, never exported, by another rule than
  // the install id): a source's export id is salted with it, so whoever holds a candidate text cannot confirm that this
  // player studied it, and two players with the same text get different ids (review C5).
  function salt(state) { const id = String((state.profile && state.profile.id) || 'player'); return hex(M.util.hash('src-salt|' + id)) + hex(M.util.hash(id + '|src-salt|2')); }
  const r3 = (x) => (x == null || !isFinite(x) ? null : Math.round(x * 1000) / 1000);
  function firstStart(state) { let t = null; for (const s of state.sessions || []) if (s && typeof s.start === 'number' && (t == null || s.start < t)) t = s.start; return t; }
  // opts = { now, tz, dates, tz, locale, ua, appVersion, meters (precomputed), envLocale, envUa }
  function record(state, opts) {
    opts = opts || {};
    const now = opts.now || 0, t0 = firstStart(state), dOf = (t) => (t0 == null || typeof t !== 'number' ? null : Math.floor((t - t0) / DAY));
    const prof = state.profile || {}, nick = String(prof.nickname || '').trim().slice(0, 40);
    const out = { schema: SCHEMA, v: V, app: opts.appVersion || null, release: opts.release || opts.appVersion || null, content: (M.content && M.content.meta && M.content.meta.version) || null, id: installId(state) };
    if (nick) out.nick = nick;
    out.opt = { dates: !!opts.dates, tz: !!opts.withTz, locale: !!opts.locale, ua: !!opts.ua };
    if (opts.dates && t0 != null) out.firstDate = new Date(t0).toISOString().slice(0, 10);
    if (opts.withTz && opts.tz != null) out.tzOffsetMin = opts.tz;
    if (opts.locale && opts.envLocale) out.locale = String(opts.envLocale).slice(0, 20);
    if (opts.ua && opts.envUa) out.ua = String(opts.envUa).slice(0, 200);
    out.days = t0 == null ? 0 : dOf(now);
    const pl = prof.placement || {};
    out.start = { stage: prof.stage || 0, kana: pl.kana === true, level: pl.level ? pl.level.id : null, claims: pl.claims || (pl.h ? { h: pl.h, k: pl.k, words: pl.words } : null),
      vocab: pl.vocab ? { est: pl.vocab.est, lo: pl.vocab.lo, hi: pl.vocab.hi, reliable: !!pl.vocab.reliable, form: pl.vocab.form, f: pl.vocab.f, verified: pl.vocab.verified } : null,
      listen: pl.listen || null, kanji: pl.kanji ? { n: pl.kanji.n, ok: pl.kanji.ok, band: pl.kanji.band } : null };
    out.settings = { minutes: prof.settings && prof.settings.minutes, retention: prof.settings && prof.settings.retention, mode: prof.settings && prof.settings.mode };
    // districts followed, with the day each was added (no dates)
    const tr = (prof.tracks && typeof prof.tracks === 'object') ? prof.tracks : null;
    out.tracks = tr ? Object.keys(tr).filter((k) => tr[k] && typeof tr[k] === 'object').map((k) => ({ trk: k, on: tr[k].active === true ? 1 : 0, d: dOf(tr[k].added) })) : [{ trk: 'ja', on: 1, d: 0 }];
    // a session's districts: the districts of its log rows (rows inside its time span)
    const rowsByTime = (state.log || []).filter((e) => e && typeof e.at === 'number' && typeof e.key === 'string').map((e) => [e.at, trackOf(e.key)]);
    const trksOf = (s) => { const set = {}; for (const x of rowsByTime) if (x[0] >= s.start && x[0] <= (s.end || s.start) + 60000) set[x[1]] = 1; return Object.keys(set).sort(); };
    out.sessions = (state.sessions || []).filter((s) => s && typeof s.start === 'number').sort((a, b) => a.start - b.start).map((s) => ({ d: dOf(s.start), min: r3((s.activeMs || 0) / 60000), n: s.n || 0, ok: s.correct || 0, nw: s.newN || 0, trk: trksOf(s), rel: s.rel || null }));
    const ex = {};
    for (const e of state.log || []) {
      const t = typeof e.key === 'string' ? trackOf(e.key) : 'ja', base = e.ex || 'core', k = base === 'shelf' && e.fac ? 'shelf:' + e.fac : base, key = t + '|' + k;
      const row = ex[key] = ex[key] || { trk: t, ex: k, n: 0, ok: 0, tag: TAG[k] || (base === 'shelf' && TAG_FORM[e.fac]) || TAG[base] || null };
      row.n++; if (e.correct && e.fmt !== 'study') row.ok++;
    }
    out.exercises = ex;
    // α distribution per material (ACT-R rate of forgetting, from item records)
    const al = { kana: [], word: [], grammar: [] };
    for (const k in state.items || {}) { const r = state.items[k]; if (!r || !r.actr || r.actr.alpha == null) continue; const m = k.indexOf('k:') === 0 ? 'kana' : k.indexOf('g:') === 0 ? 'grammar' : 'word'; al[m].push(r.actr.alpha); }
    out.alpha = {}; for (const m in al) out.alpha[m] = al[m].length ? { n: al[m].length, mean: r3(M.util.mean(al[m])), sd: r3(M.util.sd(al[m])) } : null;
    // probe runs (no item text; forms as set or a hash of the seed)
    out.probes = [];
    for (const k in state.probes || {}) {
      const r = state.probes[k];
      if (!r || !r.p || typeof r.n !== 'number' || k !== r.p + ':' + r.n) continue;
      const parts = {};
      for (const pn in r.parts || {}) {
        const x = r.parts[pn] || {}, y = { done: x.done ? 1 : 0, missed: x.missed ? 1 : 0 };
        if (x.delayH != null) y.delayH = x.delayH;
        if (x.sc) y.sc = x.sc;
        if (x.recall) y.recall = x.recall;
        if (x.recog) y.recog = x.recog;
        if (x.trG) y.trG = x.trG;
        if (x.trR) y.trR = x.trR.map((t) => [t[0], t[1], t[2], t[3]]); // [word, ok, intrusion, rt] — never the typed text
        if (x.tr && r.p !== 'm1') y.tr = x.tr;
        if (x.maps) y.maps = x.maps;
        parts[pn] = y;
      }
      out.probes.push({ p: r.p, trk: M.probes && M.probes.FOR && M.probes.FOR[r.p] ? M.probes.FOR[r.p].join('+') : '*', rel: r.rel || null, n: r.n, ph: r.ph, k: r.k || 0, form: r.form && r.form.set != null ? { set: r.form.set } : { h: hex(M.util.hash(String(r.form && r.form.seed))) },
        day: t0 == null ? null : r.day - Math.floor((t0 - (opts.tz || 0) * 60000) / DAY), exp: r.exp || {}, parts, void: r.void ? 1 : 0, why: r.why || null, tut: r.tut ? 1 : 0 });
    }
    out.probes.sort((a, b) => (a.p < b.p ? -1 : a.p > b.p ? 1 : a.n - b.n));
    // N1 rows and readings
    try {
      const rows = M.metersLog ? M.metersLog.series(JSON.parse(JSON.stringify(state)), now) : [];
      out.n1 = rows.map((r) => ({ d: dOf(r.at), a: r.n1 && r.n1.a, c: r.n1 && r.n1.c, nd: r.n1 && r.n1.nd, nn: r.n1 && r.n1.nn, org: r.org ? { lat: r.org.lat, cv: r.org.cv, n: r.org.n } : null, orgN: r.orgN == null ? null : r.orgN, cti: r.cti || null }));
    } catch (e) { out.n1 = []; }
    const m = opts.meters || (M.meters ? M.meters.compute(JSON.parse(JSON.stringify(state)), now, opts.tz || 0) : null);
    if (m) {
      const pick = (x) => (x ? { read: x.read, diff: r3(x.diff), lo: r3(x.lo), hi: r3(x.hi), base: r3(x.base), value: r3(x.value), n: x.n, nCur: x.nCur } : null);
      out.meters = { near: pick(m.near), mid: pick(m.mid), far: pick(m.far), organic: Object.assign(pick(m.organic) || {}, { count: m.organic && m.organic.count }), cti: pick(m.cti), parts: {} };
      for (const id in m.parts) out.meters.parts[id] = pick(m.parts[id]);
    }
    if (M.moments && M.moments.counts) { try { const c = M.moments.counts(state, now, opts.tz || 0); out.moments = { notes: c.notes, replayed: c.replayed, held: c.held, reps: c.reps, checks: c.checks }; } catch (e) { /* counts only or nothing */ } }
    if (M.sparks && M.sparks.firstAsk) { try { const f = M.sparks.firstAsk(state); out.sparks = { n: f.n, correct: f.correct, chance: r3(f.chance), repeat: f.repeat, creep: r3(f.creep), bursts: (f.bursts || []).map((b) => ({ k: b.k, n: b.n, correct: b.correct, rn: b.rn, rc: b.rc, days: b.days })) }; } catch (e) { /* none */ } }
    if (M.cues && M.cues.popCount) { try { out.pops = M.cues.popCount(state, 0); } catch (e) { /* none */ } }
    // both readouts per district (numbers only) and the Shelf's hold-out per source under a one-way id
    if (M.measure && M.measure.district) {
      out.districts = {};
      let fol = ['ja']; try { if (M.track && M.track.followed) fol = M.track.followed(state); } catch (e) { fol = ['ja']; }
      const copy = JSON.parse(JSON.stringify(state)), data = {};
      const num = (x) => (x ? { status: x.status, read: x.read, diff: r3(x.diff != null ? x.diff : x.value), lo: r3(x.lo), hi: r3(x.hi), trained: r3(x.trained), held: r3(x.held), p0: r3(x.p0), pts: x.pts == null ? null : x.pts, n: x.n == null ? null : x.n } : null);
      for (const t of fol.concat(fol.length > 1 ? ['*'] : [])) {
        try { const d = M.measure.district(copy, t, now, { tz: opts.tz || 0, data }); out.districts[t] = { kept: num(d.kept), keeping: num(d.keeping) }; } catch (e) { out.districts[t] = null; }
      }
      // Word for word's meaning-first experiment: one row per passage with its arm and first later-day outcome (no ids)
      try { const x = M.measure.experiment ? M.measure.experiment(copy, now, opts.tz || 0, data.wfw) : null; if (x && x.rows.length) out.wfwArms = x.rows; } catch (e) { /* rows or nothing */ }
      out.holdout = [];
      const ids = Object.keys((state.mat && state.mat.docs) || {}).sort(), sl = salt(state);
      let mat = null; try { mat = ids.length ? M.measure.extData(copy, 'mat', now, opts.tz || 0) : null; } catch (e) { mat = null; }
      for (const id of ids) {
        try { const h = M.measure.holdout(copy, id, now, { tz: opts.tz || 0, data: mat || undefined }); if (h.d7.h[1] || h.d7.t[1] || h.d28.h[1] || h.d28.t[1]) out.holdout.push({ src: oneWay(sl + '|' + String(id)), d7: { t: h.d7.t, h: h.d7.h }, d28: { t: h.d28.t, h: h.d28.h } }); } catch (e) { /* counts only or nothing */ }
      }
    }
    out.made = out.days;
    return out;
  }
  function valid(r) { return !!r && r.schema === SCHEMA && typeof r.v === 'number' && r.v >= 1 && r.v <= V && typeof r.id === 'string' && Array.isArray(r.probes); }
  // parse text that holds one export, a JSON array of them, or several pasted one after another
  function parse(text) {
    const out = [], s = String(text || '').trim();
    if (!s) return out;
    try { const j = JSON.parse(s); (Array.isArray(j) ? j : [j]).forEach((x) => { if (valid(x)) out.push(x); }); return out; } catch (e) { /* split below */ }
    let depth = 0, start = -1, str = false, esc = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') str = false; continue; }
      if (c === '"') str = true; else if (c === '{') { if (!depth) start = i; depth++; } else if (c === '}') { depth--; if (!depth && start >= 0) { try { const x = JSON.parse(s.slice(start, i + 1)); if (valid(x)) out.push(x); } catch (e) { /* skip */ } start = -1; } }
    }
    return out;
  }
  const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null), sd = (a) => (a.length > 1 ? M.util.sd(a) : null);
  function corr(x, y) { if (x.length < 3) return null; const mx = mean(x), my = mean(y); let a = 0, b = 0, c = 0; for (let i = 0; i < x.length; i++) { a += (x[i] - mx) * (y[i] - my); b += (x[i] - mx) ** 2; c += (y[i] - my) ** 2; } return b && c ? a / Math.sqrt(b * c) : null; }
  // merge(records) → group statistics per meter part
  function merge(records) {
    const by = {};
    for (const r of records || []) if (valid(r) && (!by[r.id] || (r.made || 0) >= (by[r.id].made || 0))) by[r.id] = r;
    const players = Object.values(by), parts = {}, DEF = (M.meters && M.meters.DEF) || {};
    for (const id in DEF) {
      if (!DEF[id].probe) continue;
      const per = [];
      for (const pr of players) {
        const runs = pr.probes.filter((x) => x.p === DEF[id].probe && !x.void && x.ph !== 'try').sort((a, b) => a.n - b.n);
        const val = (x) => (M.meters ? M.meters.probeValue(id, { parts: Object.fromEntries(Object.entries(x.parts).map(([k, v]) => [k, Object.assign({}, v, { done: v.done ? 1 : 0 })])) }) : null);
        const ri = runs.filter((x) => x.ph === 'runin').map(val).filter((v) => v != null), b = runs.filter((x) => x.ph === 'base').map(val);
        const bursts = {}; runs.filter((x) => x.ph === 'burst').forEach((x) => { const v = val(x); if (v != null) (bursts[x.k] = bursts[x.k] || []).push(v); });
        per.push({ ri: ri[0], b1: b[0], b2: b[1], bursts, exp: runs.map((x) => (x.exp && x.exp.main) || null).filter((v) => v != null) });
      }
      const both = per.filter((p) => p.b1 != null && p.b2 != null), bm = both.map((p) => (p.b1 + p.b2) / 2);
      const sdW = both.length ? Math.sqrt(mean(both.map((p) => ((p.b1 - p.b2) ** 2) / 2))) : null;
      const change = {};
      for (const k of [1, 2, 3, 4, 5, 6]) {
        const d = both.filter((p) => p.bursts[k] && p.bursts[k].length).map((p) => (DEF[id].better || 1) * (mean(p.bursts[k]) - (p.b1 + p.b2) / 2));
        if (d.length) change[k] = { n: d.length, mean: r3(mean(d)), sd: r3(sd(d)), dz: d.length > 1 && sd(d) ? r3(mean(d) / sd(d)) : null };
      }
      const practice = [mean(per.map((p) => p.ri).filter((v) => v != null)), mean(per.map((p) => p.b1).filter((v) => v != null)), mean(per.map((p) => p.b2).filter((v) => v != null))].map(r3);
      parts[id] = { n: both.length, mean: r3(mean(bm)), sdBetween: r3(sd(bm)), sdWithin: r3(sdW), r12: r3(corr(both.map((p) => p.b1), both.map((p) => p.b2))), practice, change,
        pe: both.length ? r3((DEF[id].better || 1) * mean(both.map((p) => p.b2 - p.b1))) : null };
    }
    // N1 parts: person means of the first 8 sessions (between SD), session-to-session SD, change first 8 → last 8
    for (const [id, key] of [['n1a', 'a'], ['n1c', 'c'], ['n1d', 'nd']]) {
      const pm = [], wsd = [], ch = [];
      for (const pr of players) {
        const v = (pr.n1 || []).map((x) => x[key]).filter((x) => x != null);
        if (v.length >= 8) { pm.push(mean(v.slice(0, 8))); wsd.push(sd(v.slice(0, 8))); }
        if (v.length >= 16) ch.push((DEF[id] ? DEF[id].better : 1) * (mean(v.slice(-8)) - mean(v.slice(0, 8))));
      }
      parts[id] = { n: pm.length, mean: r3(mean(pm)), sdBetween: r3(sd(pm)), sdWithin: r3(mean(wsd.filter((x) => x != null))), change: ch.length ? { all: { n: ch.length, mean: r3(mean(ch)), sd: r3(sd(ch)), dz: ch.length > 1 && sd(ch) ? r3(mean(ch) / sd(ch)) : null } } : {} };
    }
    const reads = {};
    for (const k of ['near', 'mid', 'far', 'organic', 'cti']) { const c = { up: 0, flat: 0, down: 0, unclear: 0 }; players.forEach((p) => { const x = p.meters && p.meters[k]; if (x && c[x.read] != null) c[x.read]++; }); reads[k] = c; }
    // v2: both readouts per district across players (version-1 exports have none and are left out here)
    const dist = {};
    for (const pr of players) for (const t of Object.keys(pr.districts || {})) {
      const d = pr.districts[t]; if (!d) continue;
      const g = dist[t] = dist[t] || { players: 0, kept: { up: 0, flat: 0, down: 0, unclear: 0, diffs: [] }, keeping: { up: 0, flat: 0, down: 0, unclear: 0, diffs: [] } };
      g.players++;
      // kept: the trained-minus-held gap in points; keeping: the change in points at the player's own base rate
      for (const k of ['kept', 'keeping']) { const x = d[k]; if (!x || x.status !== 'ready') continue; if (g[k][x.read] != null) g[k][x.read]++; const v = k === 'kept' ? (x.diff == null ? null : x.diff * 100) : x.pts; if (v != null) g[k].diffs.push(v); }
    }
    for (const t in dist) for (const k of ['kept', 'keeping']) { const a = dist[t][k].diffs; dist[t][k].mean = r3(mean(a)); dist[t][k].sd = r3(sd(a)); dist[t][k].n = a.length; delete dist[t][k].diffs; }
    // the meaning-first experiment across players: passages with a first later-day outcome, held-out and forced left out
    const arms = { mf: { n: 0, ok: 0, players: 0 }, pl: { n: 0, ok: 0, players: 0 } };
    for (const pr of players) {
      const seen = {};
      for (const r of pr.wfwArms || []) { if (!r || r.held || r.forced || r.first == null || !arms[r.arm]) continue; arms[r.arm].n++; if (r.first >= 1) arms[r.arm].ok++; seen[r.arm] = 1; }
      for (const a in seen) arms[a].players++;
    }
    return { n: players.length, ids: players.map((p) => p.id), days: { median: players.length ? M.util.median(players.map((p) => p.days || 0)) : null }, parts, reads, districts: dist, arms, versions: players.reduce((o, p) => { o[p.v] = (o[p.v] || 0) + 1; return o; }, {}) };
  }
  // Norms a player can adopt for their own meters (pooling screen): prior SD, practice effect, smallest meaningful change
  function norms(pooled, minN) {
    const out = { parts: {}, n: pooled.n };
    for (const id in pooled.parts) {
      const x = pooled.parts[id];
      if (!(x.n >= (minN || 10)) || !(x.sdWithin > 0)) continue;
      out.parts[id] = { s: x.sdWithin, pe: x.pe != null ? Math.max(0, x.pe) : 0, smc: x.sdBetween > 0 ? r3(Math.max(0.3, Math.min(2, (0.4 * x.sdBetween) / x.sdWithin))) : undefined };
    }
    return out;
  }
  M.pool = { SCHEMA, V, TAG, TAG_FORM, installId, record, valid, parse, merge, norms, trackOf };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
