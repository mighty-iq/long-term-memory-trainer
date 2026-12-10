// Your experiments (PLAN §3 features): two within-person tests, revealed with the player's own numbers.
// • Spacing (R2 1.3, weeks 1–2): 16 new words alternate between crammed (three extra retrievals in the learning
//   session, then nothing until day 7) and spaced (the normal schedule). Outcome: recall at the first retrieval 7+ days
//   after learning.
// • Scene shift (O1 Q7 bet 1, weeks 1–3): every new word alternates between shifting scenes (the normal Scene shift) and
//   one steady scene (same sentence, place and person; font and voice may vary). Outcome: recall at the first retrieval
//   7+ days after learning, shown in a never-seen context for both arms.
// After the reveal everything moves to the better arm. The research default (spacing, shifting scenes) stays unless the
// other arm wins clearly: at least 20 outcomes per arm and a one-sided exact test (Fisher) at p < .05. With 8 words a
// side a 20-point gap comes up by chance about 1 time in 5, so the spacing test (8 a side) shows its numbers and keeps
// spacing; the scene test (every new word for three weeks) can reach the bar.
// • Block wraps (v1.1; R7 D1–D3, the reward-as-consolidation bet; CONTRACTS-3 §3): about half the eligible blocks end with
//   a quiet pause of the same length instead of the celebration (no points shown, no lights, no sound); both then get the
//   same calm beat. The block is the unit: its outcome is the share of its items recalled at their first scored attempt
//   on a later day, up to three days on; an item that met blocks of both arms that day counts for neither. Arm: a hash of
//   the install id and the block id. Two analyses (review R2): the blocks that ran to their end, and every block as it
//   ended (cut short by a tap or key, or left during it, included). Ready with 20 blocks per arm that ran to their end;
//   a one-sided permutation test on block means (p < .05) in both analyses decides, the celebration staying unless the
//   pause wins clearly in both.
//   Stored in state.game.v11 (wrapArm, wrapKeys [day, keys, how], wrapOut [n, ok, how], wxStart).
// Item records carry rec.xp = { s:'m'|'p', c:'s'|'v', o:0|1 (outcome), at }. State: state.game.xp. Pure.
(function (M) { 'use strict';
  const DAY = 86400000;
  const params = { spacingDays: 14, spacingN: 16, sceneDays: 21, testDays: 7, massReps: 3, minReveal: 6, clearN: 20, clearP: 0.05, minRoom: 24, wxLag: 3, wxBlocks: 20, wxPerm: 2000 };
  const xpState = (state) => {
    state.game = state.game || {};
    const g = state.game.xp = state.game.xp || { v: 1, start: null, seed: null, sp: { m: 0, p: 0 }, sc: { s: 0, v: 0 }, revealed: {}, winner: {}, upd: 0 };
    g.sp = g.sp || { m: 0, p: 0 }; g.sc = g.sc || { s: 0, v: 0 }; g.revealed = g.revealed || {}; g.winner = g.winner || {};
    return g;
  };
  const isWord = (itemId) => itemId.indexOf('w:') === 0;
  // Alternate within each experiment so the arms stay balanced; the first arm comes from the install id.
  function alt(counts, a, b, seed) { const n = counts[a] + counts[b]; return ((n + seed) % 2 === 0) ? a : b; }

  // At a word's first meeting: its arms, or null outside the windows. Mutates state.game.xp (counts). o.room: the
  // word's never-seen scene combinations (M.contexts.room); a word with fewer than minRoom has no never-seen test scene.
  function assign(state, itemId, at, tz, o) {
    if (!isWord(itemId)) return null;
    if (o && o.room != null && o.room < params.minRoom) return null;
    if (state.profile && state.profile.settings && state.profile.settings.experiments === false) return null;
    const g = xpState(state), day = M.util.dayIndex(at, tz || 0);
    if (g.start == null) { g.start = day; g.seed = M.util.hash(String((state.profile && state.profile.id) || 'x')) & 1; }
    const age = day - g.start, out = {};
    if (age < params.spacingDays && g.sp.m + g.sp.p < params.spacingN && !g.revealed.sp) { out.s = alt(g.sp, 'm', 'p', g.seed); g.sp[out.s]++; }
    if (age < params.sceneDays && !g.revealed.sc) { out.c = alt(g.sc, 's', 'v', g.seed ^ 1); g.sc[out.c]++; }
    if (!out.s && !out.c) return null;
    out.at = at; g.upd = at;
    return out;
  }
  const pending = (xp) => !!xp && xp.o == null;
  // The due rule for a record: 'hold' (crammed, before its test day), 'test' (the outcome trial is due), or null.
  function dueRule(rec, now, tz) {
    const xp = rec && rec.xp;
    if (!pending(xp)) return null;
    const age = (M.util.dayIndex(now, tz || 0) - M.util.dayIndex(xp.at, tz || 0));
    if (age >= params.testDays) return 'test';
    if (xp.s === 'm' && age >= 1) return 'hold';
    return null;
  }
  // Context mode for contexts.pick: 'test' (never-seen), 'steady' (anchor scene) or null.
  function ctxMode(rec, state) {
    const xp = rec && rec.xp;
    if (!xp) return null;
    if (rec._xt) return 'test';
    const g = state && state.game && state.game.xp;
    if (xp.c === 's' && (pending(xp) || (g && g.winner && g.winner.sc === 's'))) return 'steady';
    if (g && g.winner && g.winner.sc === 's') return 'steady';
    return null;
  }
  // Extra in-session retrievals for a crammed word in its learning session (after a reveal favouring cramming: all words).
  function massReps(rec, state) {
    const g = state && state.game && state.game.xp;
    if (rec && rec.xp && rec.xp.s === 'm' && pending(rec.xp)) return params.massReps;
    if (g && g.winner && g.winner.sp === 'm') return params.massReps - 1;
    return 0;
  }
  // Record the outcome of the test trial.
  function observe(rec, correct, at) {
    if (!pending(rec && rec.xp)) return false;
    rec.xp.o = correct ? 1 : 0; rec.xp.oAt = at;
    return true;
  }

  function tally(state) {
    const t = { sp: { m: { n: 0, ok: 0, wait: 0 }, p: { n: 0, ok: 0, wait: 0 } }, sc: { s: { n: 0, ok: 0, wait: 0 }, v: { n: 0, ok: 0, wait: 0 } } };
    for (const k of Object.keys(state.items || {})) {
      const xp = state.items[k] && state.items[k].xp;
      if (!xp) continue;
      if (xp.s && t.sp[xp.s]) { const a = t.sp[xp.s]; if (xp.o == null) a.wait++; else { a.n++; a.ok += xp.o; } }
      if (xp.c && t.sc[xp.c]) { const a = t.sc[xp.c]; if (xp.o == null) a.wait++; else { a.n++; a.ok += xp.o; } }
    }
    return t;
  }
  // One-sided Fisher exact test: the chance, if both arms were equal, that arm B does at least this much better (the
  // hypergeometric tail of B's successes with the margins fixed).
  function fisher(okA, nA, okB, nB) {
    const lf = (n) => { let x = 0; for (let i = 2; i <= n; i++) x += Math.log(i); return x; };
    const lc = (n, k) => lf(n) - lf(k) - lf(n - k), K = okA + okB, N = nA + nB, base = lc(N, K);
    let p = 0;
    for (let x = okB; x <= Math.min(K, nB); x++) if (K - x <= nA) p += Math.exp(lc(nB, x) + lc(nA, K - x) - base);
    return Math.min(1, p);
  }
  // Winner: the default arm unless the other is clearly better (≥ clearN outcomes per arm and one-sided p < clearP);
  // null while too few outcomes to show. clear: the winner's lead passes that bar; enough: both arms reached clearN.
  function decide(def, other, a) {
    const A = a[def], B = a[other];
    if (A.n < params.minReveal || B.n < params.minReveal) return null;
    const pa = A.ok / A.n, pb = B.ok / B.n, enough = A.n >= params.clearN && B.n >= params.clearN;
    const pOther = fisher(A.ok, A.n, B.ok, B.n), pDefault = fisher(B.ok, B.n, A.ok, A.n);
    const sw = enough && pOther < params.clearP;
    return { winner: sw ? other : def, clear: enough && (sw || pDefault < params.clearP), enough, p: sw ? pOther : pDefault, pDef: pa, pOther: pb };
  }
  // status(state, now, tz) → { sp: {...}, sc: {...} } each { phase:'off'|'running'|'waiting'|'ready'|'revealed', arms, result, daysLeft }
  function status(state, now, tz) {
    const g = (state.game && state.game.xp) || null, t = tally(state), day = M.util.dayIndex(now, tz || 0);
    const one = (id, def, other, windowDays) => {
      const arms = t[id], assigned = arms[def].n + arms[def].wait + arms[other].n + arms[other].wait;
      if (!g || g.start == null || !assigned) return { phase: 'off', arms };
      const res = decide(def, other, arms);
      const open = day - g.start < windowDays && !(id === 'sp' && g.sp.m + g.sp.p >= params.spacingN);
      let phase = g.revealed[id] ? 'revealed' : res && (!open || arms[def].wait + arms[other].wait === 0) ? 'ready' : open ? 'running' : 'waiting';
      // the last item's test day bounds the wait
      let lastTest = null;
      for (const k of Object.keys(state.items || {})) { const xp = state.items[k].xp; if (xp && xp[id === 'sp' ? 's' : 'c'] && xp.o == null) lastTest = Math.max(lastTest || 0, M.util.dayIndex(xp.at, tz || 0) + params.testDays); }
      if (phase === 'waiting' && res && lastTest == null) phase = 'ready';
      return { phase, arms, result: res, winner: g.winner[id] || null, revealedAt: g.revealed[id] || null, daysLeft: lastTest == null ? 0 : Math.max(0, lastTest - day) };
    };
    return { sp: one('sp', 'p', 'm', params.spacingDays), sc: one('sc', 'v', 's', params.sceneDays), wx: wxStatus(state, g) };
  }
  // Mark an experiment revealed and move everything to the better arm. Returns the status entry.
  function reveal(state, id, now, tz) {
    const st = status(state, now, tz)[id];
    if (!st || st.phase !== 'ready' || !st.result) return null;
    const g = xpState(state);
    g.revealed[id] = now; g.winner[id] = st.result.winner; g.upd = now;
    return Object.assign({}, st, { phase: 'revealed', winner: st.result.winner, revealedAt: now });
  }
  // The reveal in words, from the same numbers the decision used. When the other arm comes out ahead without passing
  // the bar, the words say why the default stays.
  function text(id, st) {
    if (!st || !st.result) return null;
    const a = st.arms, r = st.result, pc = (x) => x.ok + ' of ' + x.n;
    const why = r.enough ? 'a gap this size could still be chance' : 'Machi switches only when at least ' + params.clearN + ' words a side show a gap that chance alone would give less than 1 time in ' + Math.round(1 / params.clearP);
    if (id === 'wx') {
      const pct = (x) => Math.round(x * 100) + '%', blocks = (n) => n + (n === 1 ? ' block' : ' blocks'), many = (n, one, more) => n + ' ' + (n === 1 ? one : more);
      const cw = r.cutDef | 0, cp = r.cutOther | 0, cut = cw + cp > 0, it = r.itt || {};
      // review R2: both analyses and how many blocks each arm had cut short are on screen
      const lead = (cut ? 'In the blocks that ran to their end, you recalled ' : 'On a later day (up to three days on) you recalled ') + pct(r.pDef) + ' of a block’s words and kana' + (cut ? ' on a later day (up to three days on)' : '') + ' after a celebration (' + blocks(r.nDef) + ') and ' + pct(r.pOther) + ' after a quiet pause (' + blocks(r.nOther) + ').'
        + (cut ? ' You cut short ' + many(cw, 'celebration', 'celebrations') + ' and ' + many(cp, 'pause', 'pauses') + '; counting those too, as they ended, gives ' + pct(it.pDef) + ' and ' + pct(it.pOther) + '.' : '');
      const both = cut ? ', with and without the blocks you cut short' : '', notBoth = 'not clearly once the blocks you cut short count too';
      const whyB = r.enough ? 'a gap this size could still be chance' : 'Machi switches only when at least ' + params.wxBlocks + ' blocks a side that ran to their end show a gap that chance alone would give less than 1 time in ' + Math.round(1 / params.clearP) + both;
      if (r.winner === 'pause') return lead + ' In your data the quiet pause came out ahead clearly' + both + ', so your blocks now end with a quiet pause. Your points still count and show at the end of each session.';
      if (r.pDef > r.pOther) return lead + (r.clear ? ' Celebrations came out ahead in your data' + both + ', so your blocks keep their celebrations.' : ' Celebrations came out ahead, though ' + (r.split === 'wrap' ? notBoth : 'a gap this size could still be chance') + '. Your blocks keep their celebrations.');
      if (r.pOther > r.pDef) return lead + ' The quiet pause came out ahead, but ' + (r.split === 'pause' ? notBoth : whyB) + ', so your blocks keep their celebrations.';
      return lead + ' Too close to call, so your blocks keep their celebrations.';
    }
    const sp = id === 'sp';
    const lead = sp ? 'Spaced words came back ' + pc(a.p) + ' times a week later; crammed words ' + pc(a.m) + '.'
      : 'In a brand-new scene, words practised in changing scenes came back ' + pc(a.v) + ' times; words kept in one scene ' + pc(a.s) + '.';
    const keep = sp ? 'every word stays spaced, the research default.' : 'every word now gets changing scenes, the research default.';
    if (sp && r.winner === 'm') return lead + ' In your data cramming won clearly, so new words now also get extra practice in their first session (the reviews stay spaced).';
    if (!sp && r.winner === 's') return lead + ' In your data one steady scene won clearly, so new words now keep their own scene longer.';
    if (r.pDef > r.pOther) {
      if (r.clear) return lead + (sp ? ' Spacing wins for you, as it does in nearly every study. Every word stays spaced.' : ' Changing scenes win for you: memories that work anywhere. Every word now gets changing scenes.');
      return lead + (sp ? ' Spacing came out ahead, as it does in nearly every study. Every word stays spaced.' : ' Changing scenes came out ahead. Every word now gets changing scenes.');
    }
    if (r.pOther > r.pDef) return lead + (sp ? ' Cramming came out ahead, but ' : ' One steady scene came out ahead, but ') + why + ', so ' + keep;
    return lead + ' Too close to call, so ' + keep;
  }

  // ---------- block wraps: celebration or a quiet pause of the same length ----------
  // The block is the unit (its arm is randomised). A block has an outcome when at least one of its items had a scored
  // attempt on a later day, up to three days on: the share of those items recalled. Two analyses: the blocks whose wrap
  // or pause and calm beat ran to their end (both arms rested alike), and every block as it ended (the arms as
  // randomised); a result counts as clear only when both agree (review R2). Ready once both arms have wxBlocks blocks that
  // ran to their end (never by elapsed days); arms keep being assigned until the result is revealed, then every block
  // takes the winner. Test: one-sided permutation test on the block means (wxPerm relabellings with a seed taken from the
  // data, so the same data always give the same answer), p < clearP.
  const wxBlock = (state) => (M.game && typeof M.game.block === 'function' ? M.game.block(state) : null);
  // wrapArm(state, blockId, summary, now, tz) → 'wrap' | 'pause'; assigns and records an eligible block (mutates
  // state.game.v11). After the reveal: the winner; with experiments off: the default.
  function wrapArm(state, id, sum, now, tz) {
    const xs = state.game && state.game.xp, won = xs && xs.revealed && xs.revealed.wx ? (xs.winner && xs.winner.wx) || 'wrap' : null;
    if (won) return won;
    if (state.profile && state.profile.settings && state.profile.settings.experiments === false) return 'wrap';
    const v = wxBlock(state);
    if (!v || !id) return 'wrap';
    if (v.wrapArm[id]) return v.wrapArm[id];
    const day = M.util.dayIndex(now, tz || 0);
    if (typeof v.wxStart !== 'number' || day < v.wxStart) v.wxStart = day;
    const arm = (M.util.hash(String((state.profile && state.profile.id) || 'x') + '|' + id) & 1) ? 'pause' : 'wrap';
    const keys = [];
    ((sum && sum.keys) || []).forEach((k) => { if (typeof k === 'string' && k && keys.indexOf(k) < 0) keys.push(k); });
    v.wrapArm[id] = arm; v.wrapKeys[id] = [day, keys, ''];
    v.upd = Math.max(v.upd || 0, now);
    return arm;
  }
  // wrapEnd(state, blockId, how, now): how the block's wrap or pause ended: 'time' (ran to its end), anything else (a tap
  // or a key cut it short). Kept with the block until its outcome is harvested.
  function wrapEnd(state, id, how, now) {
    const v = state.game && state.game.v11;
    if (!v || !id) return false;
    const h = how === 'time' ? 't' : 's';
    if (v.wrapKeys && v.wrapKeys[id]) v.wrapKeys[id][2] = h;
    else if (v.wrapOut && v.wrapOut[id] && !v.wrapOut[id][2]) v.wrapOut[id][2] = h;
    else return false;
    v.upd = Math.max(v.upd || 0, now || 0);
    return true;
  }
  // harvestWrap(state, now, tz) → blocks whose outcome was written: for the days whose three-day window has closed, each
  // item's first scored attempt on a later day within the window, from the log (moves wrapKeys to wrapOut [n, ok, how]);
  // an item that met blocks of both arms that day counts for neither.
  function harvestWrap(state, now, tz) {
    const v = state.game && state.game.v11;
    if (!v || !v.wrapKeys) return 0;
    const today = M.util.dayIndex(now, tz || 0), byDay = {};
    for (const id in v.wrapKeys) { const d = v.wrapKeys[id][0]; if (today > d + params.wxLag) (byDay[d] = byDay[d] || []).push(id); }
    const days = Object.keys(byDay);
    if (!days.length) return 0;
    const first = {};
    for (const e of state.log || []) {
      if (!e || e.fac == null || (e.seg && e.seg !== 'core') || e.fmt === 'study' || e.ns || e.fixed || typeof e.key !== 'string' || typeof e.at !== 'number') continue;
      const d = M.util.dayIndex(e.at, tz || 0), f = first[e.key] || (first[e.key] = {});
      if (!(d in f)) f[d] = e.correct && !e.idk ? 1 : 0;
    }
    let n = 0;
    for (const dk of days) {
      const d = +dk, ids = byDay[dk], arms = {}, last = {}, out = {};
      ids.forEach((id) => { out[id] = [0, 0, v.wrapKeys[id][2] || 'x']; (v.wrapKeys[id][1] || []).forEach((k) => { (arms[k] = arms[k] || {})[v.wrapArm[id] || 'wrap'] = 1; last[k] = id; }); });
      for (const k in arms) {
        if (Object.keys(arms[k]).length > 1) continue;
        const f = first[k] || {};
        let o = null;
        for (let dd = d + 1; dd <= d + params.wxLag && o == null; dd++) if (dd in f) o = f[dd];
        if (o == null) continue;
        out[last[k]][0]++; out[last[k]][1] += o;
      }
      ids.forEach((id) => { v.wrapOut[id] = out[id]; delete v.wrapKeys[id]; n++; });
    }
    if (n) v.upd = Math.max(v.upd || 0, now);
    return n;
  }
  // The blocks per arm: list (shares of the blocks that ran to their end: the per-protocol analysis), itt (shares of every
  // block with an outcome, however it ended: the intention-to-treat analysis; review R2), n, mean, nItt, meanItt, wait
  // (outcome still to come), skipped (cut short by a tap or key), unknown (no end recorded: left or closed during it),
  // cut (skipped + unknown, harvested blocks only), empty (ran to its end, but no item came back within the window).
  function wrapBlocks(state) {
    const v = state.game && state.game.v11, t = {};
    ['wrap', 'pause'].forEach((a) => { t[a] = { list: [], itt: [], n: 0, mean: null, nItt: 0, meanItt: null, wait: 0, skipped: 0, empty: 0, unknown: 0, cut: 0 }; });
    if (!v) return t;
    for (const id in v.wrapOut || {}) {
      const a = t[(v.wrapArm || {})[id]], o = v.wrapOut[id];
      if (!a || !Array.isArray(o)) continue;
      if (o[0] > 0) a.itt.push(o[1] / o[0]);
      if (o[2] === 's') a.skipped++; else if (o[2] !== 't') a.unknown++; else if (!(o[0] > 0)) a.empty++; else a.list.push(o[1] / o[0]);
    }
    for (const id in v.wrapKeys || {}) { const a = t[(v.wrapArm || {})[id]]; if (a) a.wait++; }
    const avg = (L) => (L.length ? L.reduce((x, y) => x + y, 0) / L.length : null);
    ['wrap', 'pause'].forEach((a) => { const x = t[a]; x.n = x.list.length; x.mean = avg(x.list); x.nItt = x.itt.length; x.meanItt = avg(x.itt); x.cut = x.skipped + x.unknown; });
    return t;
  }
  // wrapTally (kept for callers of the first version): item counts over the blocks that count.
  function wrapTally(state) {
    const v = state.game && state.game.v11, b = wrapBlocks(state), t = { wrap: { n: 0, ok: 0, wait: b.wrap.wait }, pause: { n: 0, ok: 0, wait: b.pause.wait } };
    if (!v) return t;
    for (const id in v.wrapOut || {}) { const a = t[(v.wrapArm || {})[id]], o = v.wrapOut[id]; if (a && Array.isArray(o) && o[2] === 't') { a.n += o[0]; a.ok += o[1]; } }
    return t;
  }
  const imul = Math.imul, floor = Math.floor; // local: a global lookup per draw is slow in a vm context (unit tests)
  function seeded(str) {
    let h = (M.util.hash(str) >>> 0) || 1;
    return () => { h = (h + 0x6D2B79F5) >>> 0; let x = h; x = imul(x ^ (x >>> 15), x | 1); x ^= x + imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  }
  const meanOf = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  // One-sided permutation test: the chance, with the arms' labels shuffled, that b's mean beats a's by at least as much.
  // Each relabelling draws the smaller group at random from the pooled values (a partial shuffle in place: every draw is a
  // uniform random split whatever order the pool was left in); the other group is the rest.
  function permTest(a, b, N, seed) {
    const x = a.concat(b), na = a.length, nb = b.length, len = x.length, m = Math.min(na, nb), obs = meanOf(b) - meanOf(a), rnd = seeded(seed);
    let tot = 0, ge = 0;
    for (let j = 0; j < len; j++) tot += x[j];
    for (let i = 0; i < N; i++) {
      let s = 0;
      for (let j = 0; j < m; j++) { const k = j + floor(rnd() * (len - j)), tmp = x[j]; x[j] = x[k]; x[k] = tmp; s += x[j]; }
      const sa = na <= nb ? s : tot - s, sb = tot - sa;
      if (sb / nb - sa / na >= obs - 1e-9) ge++;
    }
    return (ge + 1) / (N + 1);
  }
  const permCache = {};
  // Two analyses must agree (review R2): the blocks that ran to their end (A, B: both arms rested alike) and every block
  // with an outcome, counted as it ended (IA, IB: the arms as randomised, so skipping that depends on the arm cannot pick
  // calmer blocks for one side). Ready with wxBlocks blocks a side that ran to their end. The pause wins only when both
  // give p < clearP; celebrations "came out ahead clearly" likewise. p is the larger of the two.
  function decideBlocks(arms) {
    const A = arms.wrap.list, B = arms.pause.list;
    if (!A.length || !B.length) return null;
    const IA = arms.wrap.itt && arms.wrap.itt.length ? arms.wrap.itt : A, IB = arms.pause.itt && arms.pause.itt.length ? arms.pause.itt : B;
    const key = (L) => L.map((x) => x.toFixed(4)).join(',');
    const sig = key(A) + '|' + key(B), sigI = key(IA) + '|' + key(IB), ck = sig + '#' + sigI;
    if (permCache[ck]) return permCache[ck];
    const enough = A.length >= params.wxBlocks && B.length >= params.wxBlocks;
    const pp = { sw: permTest(A, B, params.wxPerm, 'wx>' + sig), def: permTest(B, A, params.wxPerm, 'wx<' + sig) };
    const it = sigI === sig ? pp : { sw: permTest(IA, IB, params.wxPerm, 'wxi>' + sigI), def: permTest(IB, IA, params.wxPerm, 'wxi<' + sigI) };
    const sw = enough && pp.sw < params.clearP && it.sw < params.clearP, defClear = enough && pp.def < params.clearP && it.def < params.clearP;
    const r = {
      winner: sw ? 'pause' : 'wrap', clear: sw || defClear, enough, p: sw ? Math.max(pp.sw, it.sw) : Math.max(pp.def, it.def),
      pDef: meanOf(A), pOther: meanOf(B), nDef: A.length, nOther: B.length,
      // one analysis alone passed the bar: 'pause' or 'wrap' (the readout says the other did not agree)
      split: enough && !sw && pp.sw < params.clearP ? 'pause' : enough && !defClear && pp.def < params.clearP ? 'wrap' : null,
      itt: { pDef: meanOf(IA), pOther: meanOf(IB), nDef: IA.length, nOther: IB.length, pSwitch: it.sw, pDefault: it.def },
      pSwitch: pp.sw, pDefault: pp.def, cutDef: arms.wrap.cut | 0, cutOther: arms.pause.cut | 0
    };
    const keys = Object.keys(permCache);
    if (keys.length > 50) delete permCache[keys[0]];
    permCache[ck] = r;
    return r;
  }
  function wxStatus(state, g) {
    const v = state.game && state.game.v11, arms = wrapBlocks(state);
    const any = ['wrap', 'pause'].some((a) => arms[a].n + arms[a].wait + arms[a].skipped + arms[a].empty + arms[a].unknown > 0);
    if (!v || typeof v.wxStart !== 'number' || !any) return { phase: 'off', arms, need: params.wxBlocks };
    const res = decideBlocks(arms), revealed = g && g.revealed && g.revealed.wx;
    const phase = revealed ? 'revealed' : res && res.enough ? 'ready' : 'running';
    return { phase, arms, result: res, winner: (g && g.winner && g.winner.wx) || null, revealedAt: revealed || null, daysLeft: 0, need: params.wxBlocks };
  }
  // Words for the "Your experiments" panel, one entry per experiment (the shell may loop over these).
  const LABELS = {
    sp: { name: 'Your spacing experiment', ready: 'Crammed or spaced: which of your words kept better?', running: 'Some new words are practised three times in one go and then rest for a week; others come back on the usual schedule.' },
    sc: { name: 'Your scene experiment', ready: 'Changing scenes or one steady scene: which words came back in a brand-new scene?', running: 'Half of your new words keep one scene, half get changing scenes.' },
    wx: { name: 'Your celebration experiment', ready: 'Celebration or quiet pause: after which did more of a block’s words and kana come back on a later day?', running: 'Some blocks end with a celebration, others with a quiet pause of the same length. Machi compares how many of each block’s words and kana you recall on a later day, up to three days on.' }
  };

  // Sleep bridge readout (R1 2.10, exploratory): first relearns of words learned in the evening (18:00 or later) and
  // relearned within 16 hours, against all other first relearns, from the log (fr:1 entries carry gh and lh).
  function sleep(state) {
    const out = { bridge: { n: 0, ok: 0 }, other: { n: 0, ok: 0 } };
    for (const e of state.log || []) {
      if (e.fr !== 1 || e.lh == null) continue;
      const g = e.lh >= 18 && e.gh <= 16 ? out.bridge : out.other;
      g.n++; if (e.correct) g.ok++;
    }
    out.ready = out.bridge.n >= 20 && out.other.n >= 20;
    return out;
  }

  M.experiments = { params, assign, dueRule, ctxMode, massReps, observe, tally, status, reveal, text, decide, fisher, sleep, wrapArm, wrapEnd, harvestWrap, wrapBlocks, wrapTally, decideBlocks, permTest, LABELS };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
