// Plateau detection (PLAN §7, R3 Q4) on three levels, run once after each session (never inside a block):
// • item: leeches (≥ 4 lapses once stable for a day, or ≥ 8 in all) get a new anchor episode and a contrast round, and
//   rest for two weeks at 8+ lapses; accurate-but-slow items (≥ 5 spaced successes, still slow) get more context variety;
// • skill: no ladder step and no ability gain beyond its standard error at one level: the per-session ability estimates
//   of the last 10–16 sessions at the level (≥ 50 answers) show a fitted gain ≤ 0, at two checks in a row (PLAN asks for
//   ≥ 3 sessions; simulated learners needed ≥ 10 to keep false alarms under 10%, tests/sim/plateau.mjs);
// • learner: items reaching 21-day stability per active hour (and retained knowledge K = Σ R) over the last 8 sessions
//   or 14 days against the 8 before, by Theil–Sen slopes, confirmed by a two-piece over one-piece fit (AICc).
// Before calling a stall: rule out a ceiling (nothing left to learn, or success > 95% at the top), a recent change
// (< 50 answers since the last intervention; a dip right after a change is normal) and a scale artifact (counts pinned
// at their maximum). Each finding names its cause and the change; the change is applied to the state and logged.
// State: state.game.plateau = { v, hist:[…], skills:{…}, last:{at,n}, log:[…], intake:{factor,until}, wide:{until}, upd }. Pure.
// Districts (v2.0, CONTRACTS-4): these are Japanese's plateau rules: they read Japanese records and rows only (never Word
// for word's passages, facet vb, nor the Shelf, which has its own rules), and a session's time and answers count by the
// Japanese share of its rows.
(function (M) { 'use strict';
  const DAY = 86400000, HOUR = 3600000;
  const params = { leechLapses: 4, leechTotal: 8, parkLapses: 8, parkDays: 14, slowSucc: 5, slowFactor: 1.5, slowDefault: 4000,
    skillTrials: 50, skillMinSessions: 10, skillMaxSessions: 16, skillZ: 0, skillConfirm: 2, win: 8, minDays: 14, ratio: 0.3, confQ: 0.8, aiccGap: 2, minRate: 0.5,
    waitTrials: 50, ceilingAcc: 0.95, overloadAcc: 0.7, histMax: 60, ctxGap: 0.2, ctxMinNov: 10, fatigueOf: 4, fatigueNeed: 3,
    intakeDays: 7, wideDays: 7, logMax: 20 };

  const median = (a) => { if (!a.length) return NaN; const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  const quantile = (a, q) => { if (!a.length) return NaN; const b = a.slice().sort((x, y) => x - y), p = (b.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p); return b[lo] + (b[hi] - b[lo]) * (p - lo); };
  // Theil–Sen: the median of all pairwise slopes, and the slopes themselves (for a one-sided confidence check)
  function theilSen(xs, ys) {
    const sl = [];
    for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) if (xs[j] - xs[i] > 1e-9) sl.push((ys[j] - ys[i]) / (xs[j] - xs[i]));
    return { slope: median(sl), slopes: sl };
  }
  function rss(xs, ys) {
    const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
    let sxx = 0, sxy = 0; for (let i = 0; i < n; i++) { sxx += (xs[i] - mx) * (xs[i] - mx); sxy += (xs[i] - mx) * (ys[i] - my); }
    const b = sxx > 0 ? sxy / sxx : 0, a = my - b * mx;
    let r = 0; for (let i = 0; i < n; i++) { const e = ys[i] - a - b * xs[i]; r += e * e; }
    return r;
  }
  const aicc = (n, r, k) => n * Math.log(Math.max(r, 1e-9) / n) + 2 * k + (2 * k * (k + 1)) / Math.max(1, n - k - 1);
  // A two-piece line beats one line by at least `gap` AICc points (Donner & Hardy 2015 used AICc for pieces).
  function twoPiece(xs, ys, gap) {
    const n = xs.length; if (n < 8) return false;
    const one = aicc(n, rss(xs, ys), 3);
    let best = Infinity;
    for (let b = 3; b <= n - 3; b++) best = Math.min(best, aicc(n, rss(xs.slice(0, b), ys.slice(0, b)) + rss(xs.slice(b), ys.slice(b)), 6));
    return best + gap < one;
  }

  // a Japanese record or log row (no key: Japanese, as in v1.1)
  const jaKey = (k) => typeof k !== 'string' || (M.track && M.track.rowOf ? M.track.rowOf(k) === 'ja' : true);
  const jaRow = (e) => !!e && jaKey(e.key) && !(e.seg && M.track && M.track.segOf && M.track.segOf(e.seg) !== 'ja');
  // the Japanese share of a session's log rows (1 when it has none or only Japanese ones)
  function jaShare(state, sid) {
    if (!sid) return 1;
    let all = 0, ja = 0;
    for (const e of state.log || []) { if (String((e && e.id) || '').indexOf(sid + '-') !== 0) continue; all++; if (jaRow(e)) ja++; }
    return all ? ja / all : 1;
  }
  function pstate(state) {
    state.game = state.game || {};
    const g = state.game.plateau = state.game.plateau || { v: 1, hist: [], skills: {}, last: null, log: [], upd: 0 };
    g.hist = g.hist || []; g.skills = g.skills || {}; g.log = g.log || [];
    return g;
  }
  const organicCheck = (rec, key) => (M.organic ? M.organic.check(rec, { type: /#(form|read)$/.test(key) ? 'recall' : 'tap' }).organic : false);

  // One row per session: cumulative active hours and answers, items at S ≥ 21 days, organic, K = Σ R, accuracy, due,
  // and the within-session halves for the fatigue signature.
  function snapshot(state, s, now, tz) {
    const g = pstate(state), prev = g.hist[g.hist.length - 1];
    let s21 = 0, org = 0, K = 0, due = 0, items = 0;
    const ret = (state.profile && state.profile.settings && state.profile.settings.retention) || 0.85;
    for (const k of Object.keys(state.items || {})) {
      const r = state.items[k], f = r && r.fsrs;
      if (!f || !jaKey(k)) continue;
      items++;
      if (f.S >= 21) s21++;
      const R = M.fsrs.R(Math.max(0, (now - f.last) / DAY), f.S); K += R; if (R < ret) due++;
      if (organicCheck(r, k)) org++;
    }
    const mine = (state.log || []).filter((e) => s.sid && String(e.id || '').indexOf(s.sid + '-') === 0 && e.fmt !== 'study' && !e.ns && !e.seg);
    const half = mine.length >> 1, early = mine.slice(0, half), late = mine.slice(half);
    const rt = (a) => median(a.filter((e) => e.correct && e.rtMs > 0).map((e) => e.rtMs));
    const err = (a) => (a.length ? a.filter((e) => !e.correct).length / a.length : 0);
    const share = jaShare(state, s.sid); // other districts' turns in the session are not Japanese practice time
    const row = { sid: s.sid || null, at: now, h: (prev ? prev.h : 0) + (s.activeMs || 0) * share / HOUR, n: (prev ? prev.n : 0) + (share === 1 ? s.n || 0 : Math.round((s.n || 0) * share)), s21, org, K: Math.round(K * 10) / 10,
      items, due, acc: mine.length ? Math.round((1 - err(mine)) * 100) / 100 : null, fat: mine.length >= 20 ? [rt(early), rt(late), err(early), err(late)] : null };
    g.hist.push(row);
    if (g.hist.length > params.histMax) g.hist.splice(0, g.hist.length - params.histMax);
    return row;
  }

  // Learner level: is growth per hour stalled? Returns { stall, why, rates } or null (not enough data).
  function learnerCheck(hist, opt) {
    opt = opt || {};
    // the last 8 sessions against the 8 before (when 8 sessions span more than 14 days, the window is those 14 days, ≥ 5)
    const W = params.win;
    if (hist.length < 2 * W) return null;
    let k = W;
    const lastAt = hist[hist.length - 1].at;
    while (k > 5 && lastAt - hist[hist.length - k].at > params.minDays * DAY) k--;
    const recent = hist.slice(-k), prev = hist.slice(-k - W, -k);
    if (prev.length < W) return null;
    const xs = (a) => a.map((r) => r.h), ys = (a, f) => a.map((r) => r[f]);
    const rPrev = theilSen(xs(prev), ys(prev, 's21')).slope, rNow = theilSen(xs(recent), ys(recent, 's21'));
    const kPrev = theilSen(xs(prev), ys(prev, 'K')).slope, kNow = theilSen(xs(recent), ys(recent, 'K')).slope;
    const rates = { prev: rPrev, now: rNow.slope, kPrev, kNow };
    if (!(rPrev >= params.minRate)) return { stall: false, why: 'growth has not started', rates };
    const slow = rNow.slope <= params.ratio * rPrev && quantile(rNow.slopes, params.confQ) < rPrev;
    const kFlat = !(kNow > params.ratio * Math.max(kPrev, 0) + 1e-9) || kPrev <= 0;
    if (!slow || !kFlat) return { stall: false, why: 'still growing', rates };
    const all = prev.concat(recent);
    if (!twoPiece(xs(all), ys(all, 's21'), params.aiccGap)) return { stall: false, why: 'no change point', rates };
    return { stall: true, why: 'items reaching 21-day stability per hour fell from ' + rPrev.toFixed(1) + ' to ' + Math.max(0, rNow.slope).toFixed(1), rates };
  }
  // Skill level from per-session rows of one skill: [{ lvl, th, n, at }] (cumulative n). The window holds the last
  // sessions at the current ladder level (up to 12; at least 6 sessions and 50 answers). A stall: the fitted gain of the
  // session abilities over the window is within skillZ standard errors of zero. Returns { stall, gain, se, … } or null.
  function skillCheck(rows) {
    if (!rows || rows.length < params.skillMinSessions) return null;
    const last = rows[rows.length - 1];
    let i = rows.length - 1;
    while (i > 0 && rows[i - 1].lvl === last.lvl && rows.length - i < params.skillMaxSessions) i--;
    const w = rows.slice(i), k = w.length, trials = last.n - w[0].n;
    if (k < params.skillMinSessions || trials < params.skillTrials) return null;
    const xs = w.map((r) => r.n), ys = w.map((r) => r.th), mx = xs.reduce((a, b) => a + b, 0) / k, my = ys.reduce((a, b) => a + b, 0) / k;
    let sxx = 0, sxy = 0; for (let j = 0; j < k; j++) { sxx += (xs[j] - mx) ** 2; sxy += (xs[j] - mx) * (ys[j] - my); }
    if (sxx <= 0) return null;
    const b1 = sxy / sxx; let r2 = 0; for (let j = 0; j < k; j++) r2 += (ys[j] - my - b1 * (xs[j] - mx)) ** 2;
    const sigma = Math.sqrt(r2 / Math.max(1, k - 2)), range = xs[k - 1] - xs[0], gain = b1 * range, se = sigma * range / Math.sqrt(sxx);
    return { stall: gain <= params.skillZ * se, gain, se, trials, sessions: k, lvl: last.lvl };
  }
  // Item level: leeches and accurate-but-slow items.
  function itemCheck(state, now) {
    const out = { leech: [], park: [], slow: [] };
    for (const k of Object.keys(state.items || {})) {
      const r = state.items[k], f = r && r.fsrs;
      if (!f || r.park || !jaKey(k)) continue;
      if (f.lapses >= params.parkLapses) { out.park.push(k); continue; }
      // "after it first reached stability": it has had at least two more successes than lapses
      if ((f.lapses >= params.leechLapses && f.reps - f.lapses >= 2) || f.lapses >= params.leechTotal) { if (!r.reanchor && !(r.leechAt && f.lapses <= r.leechN)) out.leech.push(k); }
      const succ = r.succ || [];
      if (!r.slow && succ.filter((x) => x[1] >= 1).length >= params.slowSucc) {
        const lim = /#(form|read)$/.test(k) ? params.slowDefault : params.slowDefault * 0.625 * params.slowFactor;
        const last2 = succ.slice(-2);
        if (last2.length === 2 && last2.every((x) => x[3] != null && x[3] > lim)) out.slow.push(k);
      }
    }
    return out;
  }
  // Context-bound: familiar minus never-seen accuracy on mature items (log nov marks).
  function ctxGap(state) {
    const a = { f: [0, 0], n: [0, 0] };
    for (const e of (state.log || []).filter(jaRow).slice(-600)) { if (e.nov == null || e.fmt === 'study') continue; const g = e.nov ? a.n : a.f; g[0]++; if (e.correct) g[1]++; }
    if (a.n[0] < params.ctxMinNov || a.f[0] < params.ctxMinNov) return null;
    return a.f[1] / a.f[0] - a.n[1] / a.n[0];
  }
  function fatigue(hist) {
    const rows = hist.slice(-params.fatigueOf).filter((r) => r.fat);
    if (rows.length < params.fatigueNeed) return false;
    return rows.filter((r) => (r.fat[3] - r.fat[2] > 0.1) || (r.fat[0] > 0 && r.fat[1] > 1.25 * r.fat[0])).length >= params.fatigueNeed;
  }
  function contentLeft(state, content) {
    const met = new Set(Object.keys(state.items || {}).map((k) => k.slice(0, k.lastIndexOf('#'))));
    return ((content && content.words) || []).filter((w) => !met.has(w.id)).length;
  }

  // Skill rows, one per session in which the skill was practised: that session's ability on the Elo scale (maximum
  // likelihood from its own trials and the items' difficulties; the profile's Elo step shrinks with answers, so its θ
  // freezes on long-practised skills), the skill's answers so far and its ladder level (format:context).
  const skillOf = (e) => { if (!e.key || !e.fac) return null; if (e.fac === 'kana') return 'kana:' + (e.key.indexOf('k:k:') === 0 ? 'k' : 'h'); return e.fac + (e.key.indexOf('g:') === 0 ? ':grammar' : ':word'); };
  function sessionAbility(trials, items) {
    let th = 0;
    for (let it = 0; it < 10; it++) {
      let score = 0, info = 0;
      for (const e of trials) {
        const k = M.ladder.nOptions(e.fmt) || 1, g = k > 1 ? 1 / k : 0, d = (items[e.key] && items[e.key].d) || 0;
        const sg = 1 / (1 + Math.exp(-(th - d))), p = Math.min(0.999, Math.max(0.001, g + (1 - g) * sg)), dp = (1 - g) * sg * (1 - sg);
        score += ((e.correct ? 1 : 0) - p) * dp / (p * (1 - p)); info += (dp * dp) / (p * (1 - p));
      }
      if (info <= 1e-9) break;
      const step = Math.max(-1, Math.min(1, score / info));
      th = Math.max(-5, Math.min(5, th + step));
      if (Math.abs(step) < 1e-4) break;
    }
    return th;
  }
  function skillRows(state, now, sid) {
    const g = pstate(state), lad = (state.profile && state.profile.ladder) || {}, by = {};
    for (const e of state.log || []) {
      if (!sid || String(e.id || '').indexOf(sid + '-') !== 0 || e.fmt === 'study' || e.ns || (e.seg && e.seg !== 'core')) continue;
      const sk = skillOf(e); if (sk) (by[sk] = by[sk] || []).push(e);
    }
    for (const sk of Object.keys(by)) {
      const rows = g.skills[sk] = g.skills[sk] || [], last = rows[rows.length - 1], L = lad[sk];
      rows.push({ lvl: L ? L.fmt + ':' + L.ctx : '-', th: Math.round(sessionAbility(by[sk], state.items || {}) * 1000) / 1000, n: (last ? last.n : 0) + by[sk].length, at: now });
      if (rows.length > 30) rows.splice(0, rows.length - 30);
    }
  }
  const stepUp = (L, dim) => { const max = dim === 'fmt' ? L.fmts.length - 1 : M.ladder.params.ctxMax; if (L[dim] >= max) return false; L[dim]++; L.win = []; return true; };

  // After a session: snapshot, checks, at most one learner/skill finding plus item marks. s = { sid, activeMs, n }.
  // Returns the new findings: [{ level, cause, change, text-ready fields }].
  function afterSession(state, s, now, tz, content) {
    const g = pstate(state), out = [];
    const row = snapshot(state, s || {}, now, tz);
    skillRows(state, now, (s || {}).sid);
    const sinceLast = g.last ? row.n - g.last.n : Infinity;
    // item level (always: these are per-item marks, not a stall call)
    const it = itemCheck(state, now);
    // a leech in any facet re-anchors the item itself (its meaning or kana record is studied again)
    it.leech.forEach((k) => {
      const r = state.items[k], id = k.slice(0, k.lastIndexOf('#')), base = state.items[id + (id.indexOf('k:') === 0 ? '#kana' : '#mean')] || r;
      base.reanchor = 1; base.upd = now; r.leechAt = now; r.leechN = r.fsrs.lapses; r.upd = now;
    });
    it.park.forEach((k) => { const r = state.items[k]; r.park = now + params.parkDays * DAY; r.upd = now; });
    it.slow.forEach((k) => { const r = state.items[k]; r.slow = 1; r.upd = now; });
    if (it.leech.length || it.park.length) out.push({ level: 'item', cause: 'leech', n: it.leech.length, parked: it.park.length, keys: it.leech.slice(0, 5) });
    if (it.slow.length) out.push({ level: 'item', cause: 'slow', n: it.slow.length });
    if (sinceLast < params.waitTrials) return log(g, out, now, row);   // a recent change: wait (78% of transitions dip first)
    // learner level
    const L = learnerCheck(g.hist);
    let found = null;
    if (L && L.stall) {
      if (content && contentLeft(state, content) === 0) found = { level: 'learner', cause: 'ceiling', why: 'every word in this version is met' };
      else if (row.items && row.s21 >= 0.95 * row.items) found = { level: 'learner', cause: 'ceiling', why: 'almost every item is past 21 days' };
      else if ((row.acc != null && row.acc < params.overloadAcc) || theilSen(g.hist.slice(-params.win).map((r) => r.h), g.hist.slice(-params.win).map((r) => r.due)).slope > 0) {
        found = { level: 'learner', cause: 'overload', why: L.why };
        g.intake = { factor: 0.5, until: now + params.intakeDays * DAY };
      } else if (fatigue(g.hist)) found = { level: 'learner', cause: 'fatigue', why: L.why };
      else {
        found = { level: 'learner', cause: 'stall', why: L.why };
        const lad = (state.profile && state.profile.ladder) || {};
        found.stepped = Object.keys(lad).filter((sk) => /:word$/.test(sk) && stepUp(lad[sk], 'ctx'));
      }
    }
    // skill level (only when the learner level found nothing)
    if (!found) {
      const lad = (state.profile && state.profile.ladder) || {};
      g.flags = g.flags || {};
      for (const sk of Object.keys(g.skills)) {
        const c = skillCheck(g.skills[sk]);
        g.flags[sk] = c && c.stall ? (g.flags[sk] || 0) + 1 : 0; // a stall must show at two checks in a row
        if (!c || g.flags[sk] < params.skillConfirm || !lad[sk]) continue;
        g.flags[sk] = 0;
        const gap = ctxGap(state), acc = row.acc;
        if (acc != null && acc > params.ceilingAcc && !stepUp(lad[sk], 'fmt') && !stepUp(lad[sk], 'ctx')) found = { level: 'skill', skill: sk, cause: 'ceiling', why: 'top of the ladder' };
        else if (gap != null && gap >= params.ctxGap && stepUp(lad[sk], 'ctx')) found = { level: 'skill', skill: sk, cause: 'context-bound', why: 'familiar scenes ' + Math.round(gap * 100) + ' points ahead of new ones' };
        else if (stepUp(lad[sk], 'fmt') || stepUp(lad[sk], 'ctx')) found = { level: 'skill', skill: sk, cause: 'stall', why: 'no gain in ' + c.trials + ' answers over ' + c.sessions + ' sessions at one level' };
        if (found) break;
      }
    }
    if (found) { g.last = { at: now, n: row.n }; out.push(found); }
    return log(g, out, now, row);
  }
  function log(g, out, now, row) {
    out.forEach((f) => { g.log.push(Object.assign({ at: now, n: row.n }, f, { keys: undefined, stepped: f.stepped ? f.stepped.length : undefined })); });
    if (g.log.length > params.logMax) g.log.splice(0, g.log.length - params.logMax);
    g.upd = now;
    return out;
  }
  // Intake factor the plan applies while an overload change is active.
  function intakeFactor(state, now) { const i = state.game && state.game.plateau && state.game.plateau.intake; return i && i.until > now ? i.factor : 1; }

  const SKILL = { 'mean:word': 'word meanings', 'form:word': 'saying words in Japanese', 'listen:word': 'listening', 'read:word': 'kanji readings', 'kana:h': 'hiragana', 'kana:k': 'katakana' };
  // The message: cause, then the change, in one or two sentences.
  function text(f) {
    const sk = f.skill ? SKILL[f.skill] || f.skill : null;
    switch (f.cause) {
      case 'leech': return (f.n ? f.n + (f.n === 1 ? ' word keeps' : ' words keep') + ' slipping away (four or more lapses). Change: each gets a new first meeting in a different scene and a round against the lookalike it is confused with. ' : '') +
        (f.parked ? f.parked + (f.parked === 1 ? ' word rests' : ' words rest') + ' for two weeks after eight lapses, then comes back fresh.' : '');
      case 'slow': return f.n + (f.n === 1 ? ' word is' : ' words are') + ' accurate but still slow after five spaced successes. Change: more varied scenes for them and a place in the short speed rounds.';
      case 'overload': return 'Cause: growth slowed while reviews piled up (' + f.why + '). Change: half as many new words for a week, so reviews can catch up.';
      case 'fatigue': return 'Cause: in your recent sessions answers get slower or less accurate toward the end. Change: try shorter sessions spread over the day, or Calm mode on tired days.';
      case 'ceiling': return f.level === 'learner' ? 'You have moved on through this version: ' + f.why + '. Reviews keep it all; new material arrives in later versions.' : 'Top of the ladder for ' + sk + '. Change: speed rounds take over the challenge here.';
      case 'context-bound': return 'Cause: ' + sk + ' come back better in familiar scenes than in new ones (' + f.why + '). Change: wider Scene shift, so they work anywhere.';
      case 'stall': return f.level === 'learner' ? 'Cause: ' + f.why + ' per hour of practice. Change: wider Scene shift on every word skill, to break the pattern.' : 'Cause: ' + sk + ': ' + f.why + '. Change: one step harder on its ladder.';
      default: return null;
    }
  }

  M.plateau = { params, theilSen, twoPiece, aicc, learnerCheck, skillCheck, itemCheck, ctxGap, fatigue, snapshot, afterSession, intakeFactor, text, sessionAbility, skillOf };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
