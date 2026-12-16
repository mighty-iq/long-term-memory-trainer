// Session series for the continuous meters (PLAN §8; R3 5c N1; O1 Q6 probes 1 and 4), from the training log: one row per
// plan session (log ids '<sid>-<n>', core trials only). N1 learning efficiency of that session's new items: α from
// replaying their encounters through ACT-R (Sense 2018: mean final α of items with ≥ 3 encounters; response times
// rescaled per answer format so a harder format does not read as faster forgetting), the re-test at the session's
// close (its new words only, not relearned reviews), and their first recall 12–72 h later (guessing removed per format). Organic latency (median rescaled RT of
// correct hint-free answers on items organic at the session's end) and its CV, captured when a session ends. Context
// transfer counts (nov 1 vs 0). 'lag' = mean log gap (s) between a new item's encounters, for the spacing adjustment of α.
// The fixed-delay first retrieval of each new word (log flc, session.js): 'fi' = per-item rows [correct with guessing
// removed, log of the format-rescaled RT when right, log delay, difficulty prior] that meters.js adjusts and averages. Rows older than four days are cached in state.probes['ses:<sid>'] (the log keeps only
// its last 2,000 answers per district). Pure.
// Districts (v2.0, CONTRACTS-4 §3): a row's district comes from its key (M.track.of); the meters read Japanese rows
// unless a track is named (another district's rows count whichever segment dealt them).
(function (M) { 'use strict';
  const HOUR = 3600000, DAY = 86400000;
  const params = { minEnc: 3, minItems: 2, minClose: 3, minNext: 3, ndLo: 12, ndHi: 72, cacheDays: 4, orgMin: 5 };
  const rowOf = (k) => (M.track && M.track.rowOf ? M.track.rowOf(k) : 'ja');
  const core = (e, t) => e && (t && t !== 'ja' ? true : !e.seg || e.seg === 'core') && !e.ns && !e.fixed && typeof e.at === 'number' && e.key && rowOf(e.key) === (t || 'ja');
  const sidOf = (e) => String(e.id || '').replace(/-\d+$/, '');
  function groups(log, t) {
    const by = new Map();
    for (const e of log || []) { if (!core(e, t)) continue; const s = sidOf(e); if (!s) continue; let g = by.get(s); if (!g) { g = { sid: s, t0: e.at, es: [] }; by.set(s, g); } g.es.push(e); if (e.at < g.t0) g.t0 = e.at; }
    return Array.from(by.values()).sort((a, b) => a.t0 - b.t0);
  }
  // the player's own median correct RT per answer format (rescaling target: the median over all formats)
  function fmtMedians(log, t) {
    const by = {}, all = [];
    for (const e of log || []) if (core(e, t) && e.correct && !e.hint && e.rtMs > 0 && e.fmt !== 'study') { (by[e.fmt] = by[e.fmt] || []).push(e.rtMs); all.push(e.rtMs); }
    const out = { _all: all.length ? M.util.median(all) : 2000 };
    for (const f in by) if (by[f].length >= 5) out[f] = M.util.median(by[f]);
    return out;
  }
  const scaleRt = (e, med) => (e.rtMs > 0 ? e.rtMs * (med._all / (med[e.fmt] || med._all)) : null);
  const guess = (fmt) => { const k = M.ladder && M.ladder.nOptions ? M.ladder.nOptions(fmt) : (/^choice(\d)/.exec(fmt || '') || [0, 0])[1]; return k ? 1 / k : 0; };
  // Formula scoring of one answer (R7 §7.2): right 1, wrong −1/(k−1) (v1's guessing correction), "I don't know" 0. A row
  // without idk scores exactly as in v1, so a player who starts tapping IDK does not read as forgetting (review S1).
  const scored = (e) => { if (e.idk) return 0; const gp = guess(e.fmt); return ((e.correct ? 1 : 0) - gp) / (1 - gp); };
  // N1 parts for one session (itemOf(key) → the content item, for the difficulty prior; optional). skip(key, at) → true for
  // a word left out of every new-word measure: a word the player kept from a story before meeting it was seen there and
  // chosen, so it is easier at its first meeting and would lift N1 without faster learning (review N3; series passes it)
  function n1(g, later, med, itemOf, skip) {
    const A = M.actr, P = A.params, byKey = {};
    for (const e of g.es) (byKey[e.key] = byKey[e.key] || []).push(e);
    const met = Object.keys(byKey).filter((k) => byKey[k].some((e) => e.fmt === 'study'));
    const fresh = met.filter((k) => !(skip && skip(k, byKey[k].find((e) => e.fmt === 'study').at)));
    const al = [], lags = [];
    for (const k of fresh) {
      const st = A.newState(P.alpha0, P); let n = 0, prev = null;
      for (const e of byKey[k].slice().sort((a, b) => a.at - b.at)) {
        const t = (e.at - g.t0) / 1000, study = e.fmt === 'study', rt = !study && e.correct && !e.hint ? scaleRt(e, med) : null;
        A.observe(st, t, study ? true : !!e.correct, rt == null ? null : rt / 1000, P); n++;
        if (prev != null) lags.push(Math.log(Math.max(1, t - prev)));
        prev = t;
      }
      if (n >= params.minEnc) al.push(st.alpha);
    }
    const freshSet = new Set(fresh), close = g.es.filter((e) => e.phase === 'close' && e.fmt !== 'study' && freshSet.has(e.key)); // this session's new words only
    // per close item: [correct with guessing removed, log s since the word's first meeting, difficulty prior]; the first
    // meeting moves later as the warm-up grows, so meters.js removes what that delay explains (never the trend)
    const ci = [];
    for (const e of close) {
      const st = byKey[e.key].find((x) => x.fmt === 'study'), it = itemOf ? itemOf(e.key) : null, d = it && M.elo ? M.elo.prior(it) : 0;
      ci.push([Math.round(scored(e) * 1000) / 1000, Math.round(Math.log(Math.max(1, (e.at - st.at) / 1000)) * 1000) / 1000, Math.round(d * 1000) / 1000]);
    }
    let nd = 0, nn = 0;
    for (const k of fresh) {
      const first = byKey[k].find((e) => e.fmt === 'study');
      const e = later.find((x) => x.key === k && (x.at - first.at) / HOUR >= params.ndLo && (x.at - first.at) / HOUR <= params.ndHi && x.fmt !== 'study');
      if (!e) continue;
      nd += scored(e); nn++;
    }
    // the fixed-delay first retrieval of each new word
    const fi = [];
    for (const e of g.es) {
      if (!e.flc || e.fmt === 'study' || (skip && skip(e.key, e.at))) continue;
      const c = scored(e), rt = e.correct && !e.hint ? scaleRt(e, med) : null;
      const it = itemOf ? itemOf(e.key) : null, d = it && M.elo ? M.elo.prior(it) : 0;
      fi.push([Math.round(c * 1000) / 1000, rt ? Math.round(Math.log(rt) * 1000) / 1000 : null, Math.round(Math.log(Math.max(1, e.flc)) * 1000) / 1000, Math.round(d * 1000) / 1000]);
    }
    return { a: al.length >= params.minItems ? Math.round(M.util.mean(al) * 10000) / 10000 : null, ai: al.length, lag: lags.length ? Math.round(M.util.mean(lags) * 1000) / 1000 : null, fi, ci,
      c: close.length >= params.minClose ? Math.round((close.filter((e) => e.correct).length / close.length) * 1000) / 1000 : null, cn: close.length,
      nd: nn >= params.minNext ? Math.round((nd / nn) * 1000) / 1000 : null, nn, fresh: fresh.length, kn: met.length - fresh.length };
  }
  function cti(g) {
    const f = [0, 0], v = [0, 0];
    for (const e of g.es) { if (e.nov == null || e.fmt === 'study') continue; const a = e.nov ? v : f; a[0]++; if (e.correct) a[1]++; }
    return { fam: f, nov: v };
  }
  // organic latency at a session's end: correct hint-free answers in that session on items organic now
  function organic(g, items, med) {
    const rts = [];
    for (const e of g.es) {
      if (!e.correct || e.hint || e.fmt === 'study' || !(e.rtMs > 0)) continue;
      const rec = items[e.key];
      if (!rec || !M.organic || !M.organic.check(rec).organic) continue;
      rts.push(scaleRt(e, med));
    }
    if (rts.length < params.orgMin) return null;
    const m = M.util.mean(rts), s = M.util.sd(rts);
    return { lat: Math.round(M.util.median(rts)), cv: m > 0 ? Math.round((s / m) * 1000) / 1000 : null, n: rts.length };
  }
  // Called once a session has ended (results): capture the organic reading of that session with the records as they are now.
  function capture(state, now) {
    const gs = groups(state.log), g = gs[gs.length - 1];
    if (!g) return null;
    const P = (state.probes = state.probes || {}), key = 'ses:' + g.sid, med = fmtMedians(state.log);
    const prev = P[key] || {};
    const org = organic(g, state.items || {}, med);
    const cnt = M.storeSchema && M.storeSchema.derive ? M.storeSchema.derive(state, now, {}).organic : null;
    P[key] = Object.assign({}, prev, { sid: g.sid, at: g.t0, org: org || prev.org || null, orgN: cnt, upd: now });
    return P[key];
  }
  // series(state, now, content) → rows sorted by time: { sid, at, n1, cti, org, orgN } (Japanese; the cached rows are
  // Japanese's)
  function series(state, now, content) {
    const gs = groups(state.log), med = fmtMedians(state.log), P = state.probes || {}, rows = new Map();
    content = content || (typeof M.content !== 'undefined' ? M.content : null);
    const byId = {}; if (content && content.words) for (const w of content.words) byId[w.id] = w;
    const itemOf = (key) => byId[String(key).slice(0, String(key).lastIndexOf('#'))] || null;
    // words kept from a story before their first meeting stay out of the new-word measures (review N3; src/engine/keep.js)
    const skip = (key, at) => !!(M.keep && M.keep.wasKept && M.keep.wasKept(state, String(key).slice(0, String(key).lastIndexOf('#')), at));
    for (const k in P) if (k.indexOf('ses:') === 0 && P[k] && P[k].sid) rows.set(P[k].sid, Object.assign({}, P[k]));
    gs.forEach((g, i) => {
      const later = [];
      for (let j = i + 1; j < gs.length && gs[j].t0 - g.t0 <= (params.ndHi + 24) * HOUR; j++) later.push(...gs[j].es);
      const r = rows.get(g.sid) || { sid: g.sid, at: g.t0 };
      // a cached row is final once it is old enough; otherwise recompute from the log
      if (!(r.n1 && r.fin)) { r.n1 = n1(g, later, med, itemOf, skip); r.cti = cti(g); }
      rows.set(g.sid, r);
      if (!r.fin && now - g.t0 > params.cacheDays * DAY && state.probes) {
        state.probes['ses:' + g.sid] = Object.assign({}, state.probes['ses:' + g.sid] || {}, { sid: g.sid, at: g.t0, n1: r.n1, cti: r.cti, fin: 1, upd: now });
        r.fin = 1;
      }
    });
    return Array.from(rows.values()).filter((r) => typeof r.at === 'number').sort((a, b) => a.at - b.at);
  }
  M.metersLog = { params, groups, fmtMedians, n1, cti, organic, capture, series, guess, scored };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
