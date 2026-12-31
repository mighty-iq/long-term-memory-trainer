// Joining two histories (pure: no storage, no DOM; loads in Node after store-schema.js): an imported backup, and a tab of
// this browser that has not met that import yet. merge() in store-schema.js is for two tabs of one save, where the newer
// write is the later state of the same history. Two devices (Safari and the installed app on an iPhone, an old and a new
// phone) have histories that went on side by side: the evening on the new one is newer and knows almost nothing.
//   1. What one side already holds changes nothing: a state whose sessions and answers are all in the other one, a record
//      whose version or last answer the other record has. So the same backup twice, an old backup into its own later
//      state, and a tab that has nothing to add all leave things as they are.
//   2. Else the longer history leads: per item the record with more spaced reviews; the newer one only when it has at least
//      half as many. For the profile the same, by the answers behind each block; settings follow the newer side.
//   3. What was reached stays reached: secured, comes back by itself, known cold, cards, milestones, Pieces, levels, points.
//      Only an answer that came later may lower something (a miss after the longer side's last review).
//   4. Things numbered on each device (checks, spark bursts, intentions) mean different runs under the same number: one
//      side's series stays whole.
// Rules by field: RECORD, PROFILE, GAME, PROBES below ('own' and 'fill' name the plain ones); tests/unit/store-join.test.js
// fails when a played save holds a field without a rule here. store.js decides when to join (import marks, store-schema.js).
(function (M) { 'use strict';
  var SC = M.storeSchema, DAY = 86400000, SEC = 1100, IM_MAX = 8; // stored times are rounded to the second
  var isObj = SC.isObj, okKey = SC.okKey;
  function num(x, d) { return typeof x === 'number' && isFinite(x) ? x : d; }
  function near(t, u) { return num(t, null) != null && num(u, null) != null && Math.abs(t - u) < SEC; }
  function copy(o) { return Object.assign({}, o); }
  function fill(x, y) { var out = copy(x), k; for (k in y) if (okKey(k) && out[k] === undefined) out[k] = y[k]; return out; }
  function maxOf(a, b) { a = num(a, null); b = num(b, null); return a == null ? (b == null ? undefined : b) : b == null ? a : Math.max(a, b); }
  function minOf(a, b) { a = num(a, null); b = num(b, null); return a == null ? (b == null ? undefined : b) : b == null ? a : Math.min(a, b); }
  // Two maps of numbers, key by key (pick: maxOf or minOf); a value that is no number: the first map's.
  function mapOf(x, y, pick) {
    var out = {}, k;
    for (k in x || {}) if (okKey(k)) out[k] = x[k];
    for (k in y || {}) if (okKey(k)) { var v = pick(out[k], y[k]); out[k] = v === undefined ? (out[k] === undefined ? y[k] : out[k]) : v; }
    return out;
  }
  function byKey(x, y, pick) { var out = {}, k; for (k in x || {}) if (okKey(k)) out[k] = x[k]; for (k in y || {}) if (okKey(k)) out[k] = out[k] === undefined ? y[k] : pick(out[k], y[k], k); return out; }
  // Rows [time, …] of both lists by time, a row both hold once; the last `cap`.
  function rowsOf(a, b, cap) {
    var out = (Array.isArray(a) ? a : []).slice();
    (Array.isArray(b) ? b : []).forEach(function (x) { if (!out.some(function (y) { return near(y[0], x[0]); })) out.push(x); });
    out.sort(function (p, q) { return p[0] - q[0]; });
    return cap ? out.slice(-cap) : out;
  }
  // A list of names that keeps its last `cap`: what only the other side has goes in front.
  function namesOf(l, o, cap) {
    l = Array.isArray(l) ? l : []; o = Array.isArray(o) ? o : [];
    var out = o.filter(function (x, i) { return l.indexOf(x) < 0 && o.indexOf(x) === i; }).concat(l);
    return cap ? out.slice(-Math.max(cap, l.length)) : out;
  }
  // The leader of two counted things: the newer one when it has at least half as many answers behind it, else the longer.
  function leader(x, y, nx, ny, tx, ty) {
    var yNew = ty > tx || (ty === tx && ny > nx);
    return yNew ? (ny * 2 >= nx ? y : x) : (nx * 2 >= ny ? x : y);
  }

  // ---------- item records ----------
  function reps(r) { return Math.max(isObj(r.fsrs) ? num(r.fsrs.reps, 0) : 0, isObj(r.vb) ? num(r.vb.reps, 0) : 0); }
  function lastRev(r) { return Math.max(isObj(r.fsrs) ? num(r.fsrs.last, 0) : 0, isObj(r.vb) ? num(r.vb.last, 0) : 0); }
  // The times of the answers a record still shows.
  function timesOf(r) {
    var t = [r.first, r.seen, r.miss, r.lastExp, r.fsrs && r.fsrs.last, r.vb && r.vb.last];
    if (r.actr && Array.isArray(r.actr.enc)) r.actr.enc.forEach(function (e) { t.push(e[0] * 1000); });
    [r.succ, r.h, r.cold].forEach(function (a) { if (Array.isArray(a)) a.forEach(function (e) { t.push(e[0]); }); });
    return t;
  }
  // Does m already hold everything r stands for: this very version, or its last answer in a history that went on? A record
  // that was joined itself (im) also stands for the other side it was made of. What moves without an answer has to be there
  // too: a line of Word for word seen again (lastExp), a review credited from another facet (fsrs.last).
  function holds(m, r) {
    if (m === r) return true;
    var um = num(m.upd, 0), ur = num(r.upd, 0), t = num(r.seen, num(r.first, null)), im = Array.isArray(m.im) ? m.im : [];
    if (im.indexOf(ur) >= 0) return true;
    if (um === ur) return reps(m) >= reps(r);
    if (um < ur || t == null || (Array.isArray(r.im) && r.im.some(function (v) { return im.indexOf(v) < 0; }))) return false;
    if (num(r.lastExp, 0) > num(m.lastExp, 0) + SEC || lastRev(r) > lastRev(m) + SEC) return false;
    return timesOf(m).some(function (x) { return near(x, t); });
  }
  // The last answer that failed outright, for each kind of schedule.
  function missOf(r, k) {
    if (k !== 'vb') return num(r.miss, null);
    var t = null;
    (Array.isArray(r.h) ? r.h : []).forEach(function (h) { if (Array.isArray(h) && (num(h[1], 100) < 50 || (h[5] & 4))) t = maxOf(t, h[0]); });
    return t == null ? null : t;
  }
  // A schedule (fsrs, or vb for Word for word) never falls below what either side had, unless the side that went on later
  // forgot it there after the other's last review: then the stronger one takes that one miss (FSRS's own rule).
  function joinSched(L, O, k) {
    var f = L[k], g = O[k];
    if (!isObj(g) || !(g.S > 0)) return f;
    if (!isObj(f) || !(f.S > 0)) return g;
    var T = g.S > f.S ? O : L, B = T === L ? O : L, t = T[k], b = B[k], out = copy(t), m = missOf(B, k), lost = false;
    out.last = Math.max(t.last, b.last); out.reps = Math.max(num(t.reps, 0), num(b.reps, 0)); out.lapses = Math.max(num(t.lapses, 0), num(b.lapses, 0));
    if (b.last > t.last && m != null && m > t.last + SEC) lost = (near(b.last, m) && num(b.reps, 0) > 1) || num(b.lapses, 0) > (near(L.first, O.first) ? num(t.lapses, 0) : 0);
    if (lost) {
      var s = M.fsrs && M.fsrs.next ? M.fsrs.next({ S: t.S, D: num(t.D, 5) }, 1, Math.max(0, (m - t.last) / DAY)) : { S: t.S * 0.3, D: t.D };
      out.S = Math.min(t.S, Math.max(s.S, b.S)); out.D = s.D; out.lapses = Math.max(num(t.lapses, 0) + 1, num(b.lapses, 0));
    }
    return out;
  }
  function organic(rec, key) { return !!SC.organicOf(rec, key, null); }
  // Success rows: both sides' by time. When that would hide that the item comes back by itself on one side (its last row
  // must bridge a week; an evening on a new device adds rows a day apart), that side's last three rows close the list, and
  // the other's fill the places before them, so a secured item stays secured too.
  function joinSucc(out, L, O, key) {
    if (!Array.isArray(L.succ) && !Array.isArray(O.succ)) return;
    out.succ = rowsOf(L.succ, O.succ, 6);
    if (organic(out, key)) return;
    var all = out.succ, s = [L, O].filter(function (r) { return organic(Object.assign({}, r, { miss: out.miss }), key); })[0];
    if (!s) return;
    var o = (s === L ? O : L).succ || [], last = s.succ.slice(-3), front = s.succ.slice(0, -3);
    var more = o.filter(function (x) { return !s.succ.some(function (y) { return near(y[0], x[0]); }); }), early = more.filter(function (x) { return x[0] < last[0][0]; });
    if (front.length < 3) front = !front.length && o.length >= 3 && early.length < 3 ? more.slice(-3) : early.concat(front).slice(-3);
    out.succ = front.concat(last);
    if (!organic(out, key)) out.succ = all;
  }
  // Word for word: a cold check that failed starts the count again (wfw.js), so only successes after the last such check count.
  function joinCold(L, O) {
    if (!Array.isArray(L.cold) && !Array.isArray(O.cold)) return undefined;
    var fail = 0;
    [L, O].forEach(function (r) {
      (Array.isArray(r.h) ? r.h : []).forEach(function (h) { if (Array.isArray(h) && h[6] === 'cold' && !(r.cold || []).some(function (c) { return near(c[0], h[0]); })) fail = Math.max(fail, num(h[0], 0)); });
    });
    return rowsOf(L.cold, O.cold, 6).filter(function (c) { return c[0] > fail; });
  }
  // How far a line has come (v2.1): its station, the next date and what belongs to them are one thing, from the side that is
  // further. When the other side saw the line later and missed it there (rl: earning its stations again), it is one lower,
  // as a miss here would leave it. A record of v2.0 has no station yet; the engine reads it as known cold 6, else 3.
  function joinStation(out, L, O) {
    if (num(L.best, null) != null || num(O.best, null) != null) { var w = (num(O.best, -1) > num(L.best, -1) ? O : L).bestWay; if (w !== undefined) out.bestWay = w; else delete out.bestWay; }
    if (typeof L.st !== 'number' && typeof O.st !== 'number') return;
    var at = function (r) { return typeof r.st === 'number' ? r.st : r.known ? 6 : 3; }, T = at(O) > at(L) ? O : L, B = T === L ? O : L;
    ['st', 'due', 'fg', 'rl', 'wk', 'low'].forEach(function (k) { if (T[k] !== undefined) out[k] = T[k]; else delete out[k]; });
    if (typeof T.st !== 'number') return;
    if (B.rl && num(B.lastExp, 0) > num(T.lastExp, 0) + SEC) { out.st = Math.max(num(B.st, 0), T.st - 1); out.rl = 1; out.due = B.due; delete out.fg; delete out.wk; } else if (num(B.due, 0) > num(T.due, 0)) out.due = B.due;
  }
  // Checks of set-aside things. Word for word { met, share, d7, done }: a finished one stays unless the line had been met
  // elsewhere before it; an open one is void once the line was met on the other side. The Shelf { p7, p28, early }: each check once.
  function joinHeld(L, O, key) {
    var a = L.ho, b = O.ho;
    if (!isObj(a) && !isObj(b)) return undefined;
    if (key.slice(-3) !== '#vb') return byKey(a, b, function (x, y) { return num(Array.isArray(y) ? y[0] : y, 0) < num(Array.isArray(x) ? x[0] : x, 0) ? y : x; });
    if (isObj(a) && isObj(b)) return !!a.done !== !!b.done ? (a.done ? a : b) : (a.done ? num(b.done, 0) < num(a.done, 0) : num(b.met, 0) < num(a.met, 0)) ? b : a;
    var h = isObj(a) ? a : b, other = isObj(a) ? O : L;
    return h.done && !(num(other.first, Infinity) < h.done) ? h : undefined;
  }
  function joinTwin(L, O) { var a = L.tw, b = O.tw; return isObj(a) && isObj(b) ? (num(b.at, Infinity) < num(a.at, Infinity) ? b : a) : a || b; }
  // A word's experiment arms belong to its first meeting; an outcome that is still open is void once the other side trained the word.
  function joinArms(L, O, k, key, E) {
    var a = L.xp, b = O.xp;
    if (isObj(a) && isObj(b) && near(a.at, b.at)) return a.o == null && b.o != null ? b : a;
    return isObj(E.xp) && E.xp.o != null ? E.xp : undefined;
  }
  function joinEnc(L, O) { var a = L.actr, b = O.actr; return isObj(a) && a.enc && a.enc.length ? a : isObj(b) && b.enc && b.enc.length ? b : a || b; }
  function list(cap) { return function (L, O, k) { return !Array.isArray(L[k]) && !Array.isArray(O[k]) ? undefined : namesOf(L[k], O[k], cap); }; }
  function rows(cap) { return function (L, O, k) { return !Array.isArray(L[k]) && !Array.isArray(O[k]) ? undefined : rowsOf(L[k], O[k], cap); }; }
  function words(L, O, k) { return typeof L[k] !== 'string' && typeof O[k] !== 'string' ? undefined : namesOf(String(L[k] || '').split(' ').filter(Boolean), String(O[k] || '').split(' ').filter(Boolean)).join(' '); }
  function more0(L, O, k) { var a = L[k], b = O[k]; return Array.isArray(a) && Array.isArray(b) ? (num(b[0], 0) > num(a[0], 0) ? b : a) : a || b; }
  // Field → rule. 'own': the leader's, and absent stays absent (marks of the moment); 'fill': the leader's, else the other's
  // (also every field without a rule); 'max' | 'min'; 'met': from the side that met it first; or a function (L, O, k, key, E).
  var RECORD = {
    first: 'min', seen: 'max', upd: 'later than both', im: 'the versions this record was made of', miss: 'max', d: 'fill', actr: joinEnc, fsrs: joinSched, vb: joinSched,
    ctx: list(12), ctxOk: list(8), succ: 'both by time, last 6 (joinSucc)', lh: 'met', xp: joinArms, arm: 'met', armForced: 'met',
    park: 'own', reanchor: 'own', leechAt: 'own', leechN: 'own', slow: 'own',
    cue: 'max', h: rows(8), cold: joinCold, lastExp: 'max', known: 'min', ho: function (L, O, k, key) { return joinHeld(L, O, key); }, tw: joinTwin, spot: more0,
    mx: 'own', mf: 'own', nv: 'max', nw: 'max', wd: list(12), fs: words, pl: 'own', sp: 'own', spNo: 'own', split: 'fill', br: 'max', ak: 'max', held: 'own', from: 'fill', fl: list(0),
    // Word for word v2.1 (CONTRACTS-6 §3): the course belongs to the first meeting; the best station and the time spent only grow
    cr: 'met', drawn: 'met', by: 'met', byDrawn: 'met', sz: 'met', out: 'met', best: 'max', bestWay: 'with best (joinStation)', sec: 'max', lk: 'max', look: 'max', ag: 'max', two: 'max', slips: 'fill',
    st: 'together from the side that is further (joinStation)', due: 'with st', fg: 'with st', rl: 'with st', wk: 'with st', low: 'with st'
  };
  function joinRec(a, b, key) {
    if (holds(a, b)) return holds(b, a) && reps(b) > reps(a) ? b : a;
    if (holds(b, a)) return b;
    var ua = num(a.upd, 0), ub = num(b.upd, 0), L = leader(a, b, reps(a), reps(b), ua, ub), O = L === a ? b : a;
    var E = num(O.first, Infinity) < num(L.first, Infinity) ? O : L, out = {}, k;
    var put = function (f) {
      var r = RECORD[f], v = r === 'max' ? maxOf(L[f], O[f]) : r === 'min' ? minOf(L[f], O[f]) : r === 'own' ? L[f] : r === 'met' ? E[f] : typeof r === 'function' ? r(L, O, f, key, E) : L[f] !== undefined ? L[f] : O[f];
      if (v !== undefined) out[f] = v;
    };
    for (k in L) if (okKey(k)) put(k);
    for (k in O) if (okKey(k) && !(k in L)) put(k);
    if (out.fsrs && out.held) delete out.held; // trained on one side: no longer set aside
    joinSucc(out, L, O, key);
    joinStation(out, L, O);
    out.upd = Math.max(ua, ub) + 1;
    // the versions this record stands for, itself included: whoever goes on from it carries them along
    out.im = [out.upd, ua, ub].concat(a.im || [], b.im || []).filter(function (x, i, l) { return l.indexOf(x) === i; }).sort(function (x, y) { return y - x; }).slice(0, IM_MAX);
    return out;
  }

  // ---------- one side of the join ----------
  // n: answers behind the state; at: its last answer; vb: Word for word reviews; docs: reviews by Shelf document.
  function side(st) {
    var s = { st: st, p: st.profile || {}, n: 0, at: 0, vb: 0, docs: {} }, k, i, d;
    (st.sessions || []).forEach(function (x) { s.n += num(x.n, 0); s.at = Math.max(s.at, num(x.end, num(x.start, 0))); });
    s.n = Math.max(s.n, (st.log || []).length);
    if (st.log && st.log.length) s.at = Math.max(s.at, num(st.log[st.log.length - 1].at, 0));
    for (k in st.items) {
      if (k.slice(-3) === '#vb') s.vb += reps(st.items[k]);
      if (k.indexOf('mat/') === 0 && (i = k.indexOf('.')) > 0) { d = k.slice(4, i); s.docs[d] = (s.docs[d] || 0) + reps(st.items[k]) + 0.01; }
    }
    return s;
  }
  // The rows (sessions, answers) of x that y shares and lacks. What y has trimmed away (rows older than its oldest, once it
  // is long enough to have been trimmed) is not asked for.
  var TRIM = 300; // store-schema.js compact(): the shortest history it leaves
  function rowsHeld(y, x) {
    var ys = {}, yl = {}, cnt = {}, old = {}, from = -Infinity, r = { shared: 0, missing: 0 };
    (y.sessions || []).forEach(function (s) { ys[s.id] = s; });
    if ((y.sessions || []).length >= TRIM) from = num(y.sessions[0].start, -Infinity);
    (y.log || []).forEach(function (e) { var t = SC.rowTrack(e.key); yl[SC.logId(e)] = 1; cnt[t] = (cnt[t] || 0) + 1; if (old[t] === undefined) old[t] = e.at; });
    (x.sessions || []).forEach(function (s) { var o = ys[s.id]; if (o && num(o.n, 0) >= num(s.n, 0)) r.shared++; else if (o || num(s.start, 0) >= from) r.missing++; });
    (x.log || []).forEach(function (e) { var t = SC.rowTrack(e.key); if (yl[SC.logId(e)]) r.shared++; else if (!(cnt[t] >= TRIM) || e.at > old[t]) r.missing++; });
    return r;
  }

  // ---------- the profile ----------
  // Levels never fall below either side: the leader's block with the other's higher levels, its window of answers empty then.
  function lift(out, other, dims, harder) {
    var up = false;
    dims.forEach(function (d) { var v = num(other[d], null); if (v != null && (num(out[d], null) == null || (harder ? harder(v, out[d]) : v > out[d]))) { out[d] = v; up = true; } });
    return up;
  }
  function stamp(out, x, y) { if (num(x.upd, null) != null || num(y.upd, null) != null) out.upd = Math.max(num(x.upd, 0), num(y.upd, 0)) + 1; return out; }
  function same(x, y) { return x === y || JSON.stringify(x) === JSON.stringify(y); }
  // A counted block { n, upd, … }: the leader's copy and the other one.
  function block(x, y, nx, ny) {
    var l = leader(x, y, nx != null ? nx : num(x.n, 0), ny != null ? ny : num(y.n, 0), num(x.upd, 0), num(y.upd, 0)), o = l === x ? y : x, out = fill(l, o);
    if (num(x.n, null) != null || num(y.n, null) != null) out.n = Math.max(num(x.n, 0), num(y.n, 0));
    return { out: stamp(out, x, y), l: l, o: o };
  }
  // Ability by skill: the entry with more answers behind it, as between two tabs.
  function joinElo(x, y) { return byKey(x, y, function (p, q) { return isObj(q) && (!isObj(p) || num(q.n, 0) > num(p.n, 0)) ? q : p; }); }
  // The answer format is a place in the skill's own list, so it is compared by its name.
  function joinLadder(x, y, A, B) {
    var ea = A.p.elo || {}, eb = B.p.elo || {};
    return byKey(x, y, function (p, q, k) {
      if (!isObj(p) || !isObj(q) || same(p, q)) return isObj(p) ? p : q;
      var l = leader(p, q, num(ea[k] && ea[k].n, 0), num(eb[k] && eb[k].n, 0), A.at, B.at), o = l === p ? q : p, out = copy(l), up = lift(out, o, ['ctx']);
      var f = Array.isArray(out.fmts) && Array.isArray(o.fmts) ? out.fmts.indexOf(o.fmts[o.fmt]) : -1;
      if (f > num(out.fmt, 0)) { out.fmt = f; up = true; }
      if (up) out.win = [];
      return out;
    });
  }
  function joinTwins(x, y) {
    var b = block(x, y);
    if (lift(b.out, b.o, ['sim', 'lag', 'spd'])) b.out.win = [];
    if (x.miss || y.miss) b.out.miss = mapOf(x.miss, y.miss, maxOf);
    return b.out;
  }
  function joinEar(x, y) {
    var b = block(x, y);
    if (lift(b.out, b.o, ['level'])) b.out.win = [];
    b.out.types = byKey(b.l.types, b.o.types, function (p, q) { return num(q.n, 0) > num(p.n, 0) ? q : p; });
    b.out.seen = mapOf(b.l.seen, b.o.seen, maxOf);
    if (isObj(b.l.say) && isObj(b.o.say)) b.out.say = num(b.o.say.n, 0) > num(b.l.say.n, 0) ? b.o.say : b.l.say;
    return b.out;
  }
  // Flow: per domain; a smaller multiplier is a shorter clock, the harder level.
  function joinFlow(x, y) {
    var out = fill(x, y);
    out.d = byKey(x.d, y.d, function (p, q) {
      if (!isObj(p) || !isObj(q) || same(p, q)) return isObj(p) ? p : q;
      var b = block(p, q);
      if (lift(b.out, b.o, ['mult'], function (v, w) { return v < w; })) b.out.win = [];
      b.out.rounds = Math.max(num(p.rounds, 0), num(q.rounds, 0));
      return b.out;
    });
    return stamp(out, x, y);
  }
  // Stakes: the longer record of stated confidence stays whole; forecasts by day.
  function joinStakes(x, y) {
    var l = num(y.n, 0) > num(x.n, 0) ? y : x, out = fill(l, l === x ? y : x);
    out.fc = byKey(x.fc, y.fc, function (p, q) { return num(q && q.upd, 0) > num(p && p.upd, 0) ? q : p; });
    return stamp(out, x, y);
  }
  // Word for word's own block (src/engine/wfw.js prof). For all its levels higher is harder. Its answers are the reviews of
  // the passages' records. e21: new fields get a line here; a field without one is filled in from the other side.
  var WFW = {
    dims: function (l, o) { return byKey(l, o, function (p, q) { return mapOf(p, q, maxOf); }); },
    span: function (l, o) { return byKey(l, o, function (p, q) { var b = num(q.best, 0) > num(p.best, 0) ? q : p, out = copy(b); out.n = Math.max(num(p.n, 0), num(q.n, 0)); return out; }); },
    pieces: function (l, o) { return byKey(l, o, function (p, q) { return isObj(p) && isObj(q) ? mapOf(p, q, minOf) : p || q; }); },
    arms: function (l, o) { return mapOf(l, o, maxOf); },
    quick: function (l, o) {
      var by = {}, all = [];
      (l.blocks || []).concat(o.blocks || []).forEach(function (b) { if (!isObj(b)) return; if (!by[b.id]) { by[b.id] = b; all.push(b); } else if (b.recall && !by[b.id].recall) { all[all.indexOf(by[b.id])] = b; by[b.id] = b; } });
      return Object.assign(fill(l, o), { blocks: all.sort(function (p, q) { return num(p.at, 0) - num(q.at, 0); }).slice(-12) });
    },
    over: function (l, o) {
      var out = fill(l, o);
      out.h = mapOf(l.h, o.h, minOf); out.a = byKey(l.a, o.a, function (p, q) { return num(q[0], Infinity) < num(p[0], Infinity) ? q : p; });
      if (l.last != null || o.last != null) out.last = maxOf(l.last, o.last);
      ['told', 'toldAsk'].forEach(function (k) { var v = minOf(l[k], o[k]); if (v !== undefined) out[k] = v; });
      return out;
    },
    evSeen: maxOf, rounds: 'language', win: 'fill', rot: 'fill', ev: 'fill', plateau: 'fill', mfUntil: 'own', v: maxOf, upd: maxOf,
    // v2.1 (CONTRACTS-6 §3): rehearsals and what was asked or shown never go back; the size of a line he manages per way of
    // answering from the side with more tells, its history from both; the player's choices from the newer ones
    reh: maxOf, habits: namesOf, pace: fill, pocket: 'fill', mode: fill,
    // when the last step was, today's pocket offer, a change for a week (wfw-plateau.js), knocks heard, fields that were used up,
    // lines read instead of heard in a row, a second look because the shortest lines slipped
    at: maxOf, pkd: maxOf, pl: function (l, o) { return num(o && o.at, 0) > num(l && l.at, 0) ? o : l; }, week: function (l, o) { return num(o && o.at, 0) > num(l && l.at, 0) ? o : l; }, kn: namesOf, used: function (l, o) { return mapOf(l, o, minOf); }, ri: 'own', low: 'own', pr: maxOf,
    size: function (l, o) { return byKey(l, o, function (p, q) { if (!isObj(p) || !isObj(q)) return isObj(p) ? p : q; var out = copy(num(q.n, 0) > num(p.n, 0) ? q : p); out.h = rowsOf(p.h, q.h, 40); out.top = maxOf(p.top, q.top); if (out.top === undefined) delete out.top; return M.wfwSize && M.wfwSize.refresh ? M.wfwSize.refresh(out) : out; }); },
    set: function (l, o) { var out = copy(num(o.upd, 0) > num(l.upd, 0) ? o : l); out.asked = byKey(l.asked, o.asked, function (p, q) { return p || q; }); return out; }
  };
  function joinWfw(x, y, A, B) {
    var b = block(x, y, A.vb, B.vb), l = b.l, o = b.o, out = b.out, k;
    for (k in WFW) {
      var r = WFW[k], p = l[k], q = o[k];
      if (r === 'own') { if (p === undefined) delete out[k]; continue; }
      if (r === 'fill' || p === undefined || q === undefined) continue; // block() has filled it in
      // by language: the leader's, or the other's where the leader never practised that language (a plain count: the larger)
      if (r === 'language') out[k] = isObj(p) && isObj(q) ? byKey(p, q, function (u, v) { return Array.isArray(u) && !u.length ? v : u; }) : typeof p === 'number' && typeof q === 'number' ? Math.max(p, q) : p;
      else { var v = r(p, q); if (v !== undefined) out[k] = v; }
    }
    // a level taken from the other side: the answers given at the old one do not count toward the next step
    if (isObj(out.win) && isObj(l.dims)) for (k in out.dims) if (l.dims[k] && !same(l.dims[k], out.dims[k])) out.win = Object.assign({}, out.win, (function (z) { z[k] = []; return z; })({}));
    return stamp(out, x, y);
  }
  // Placement: a test beats three taps; the longer side's when both have one. What it opened stays open.
  function joinPlacement(l, o) {
    var rank = function (p) { return !isObj(p) || !Object.keys(p).length ? 0 : p.skipped || !(p.vocab || p.gate) ? 1 : 2; };
    if (!rank(o)) return l || {};
    if (!rank(l)) return o;
    var out = copy(rank(o) > rank(l) ? o : l);
    if (l.kana === true || o.kana === true) out.kana = true;
    if (num(l.start, 0) > 0 || num(o.start, 0) > 0) out.start = Math.max(num(l.start, 0), num(o.start, 0));
    return out;
  }
  function joinTracks(l, o) {
    var out = SC.mergeTracks(l, o), k;
    for (k in out) if (isObj(l[k]) && isObj(o[k]) && l[k].added !== o[k].added) out[k] = Object.assign({}, out[k], { added: minOf(l[k].added, o[k].added) });
    return out;
  }
  // Block → rule: a function (x, y, X, Y) of the longer and the other side; the first group is settled in joinProfile.
  var PROFILE = { id: 'the longer side\'s', nickname: 'the newer that is not empty', stage: 'max', placement: 'joinPlacement', settings: 'the newer side\'s', upd: 'max', settingsUpd: 'max', tracks: 'joinTracks',
    elo: joinElo, ladder: joinLadder, twins: joinTwins, ear: joinEar, flow: joinFlow, stakes: joinStakes, wfw: joinWfw };
  // X: the longer side, Y: the other; held: X's history holds all of Y's (then its blocks stay as they are).
  function joinProfile(X, Y, held) {
    var x = X.p, y = Y.p, k;
    if (x === y) return x;
    var out = copy(x), nw = num(y.upd, 0) > num(x.upd, 0) ? y : x, sb = num(y.settingsUpd, 0) > num(x.settingsUpd, 0) ? y : x;
    if (!held) {
      out.nickname = nw.nickname || x.nickname || y.nickname || '';
      out.stage = Math.max(num(x.stage, 0), num(y.stage, 0));
      out.placement = joinPlacement(x.placement, y.placement);
    }
    out.settings = Object.assign({}, sb.settings);
    out.upd = Math.max(num(x.upd, 0), num(y.upd, 0)); out.settingsUpd = Math.max(num(x.settingsUpd, 0), num(y.settingsUpd, 0));
    out.tracks = held ? SC.mergeTracks(x.tracks, y.tracks) : joinTracks(x.tracks || {}, y.tracks || {});
    for (k in y) {
      if (!okKey(k) || typeof PROFILE[k] === 'string') continue;
      if (out[k] === undefined) { out[k] = y[k]; continue; }
      if (held || !isObj(x[k]) || !isObj(y[k]) || same(x[k], y[k])) continue;
      out[k] = PROFILE[k] ? PROFILE[k](x[k], y[k], X, Y) : block(x[k], y[k], num(x[k].n, X.n), num(y[k].n, Y.n)).out;
    }
    return out;
  }

  // ---------- the game map ----------
  function newer(x, y) { return isObj(x) && isObj(y) && num(y.upd, 0) > num(x.upd, 0) ? y : x; }
  function older(x, y) { return num(y.upd, 0) > num(x.upd, 0) ? x : y; }
  function numbers(out, x, y, ks, pick) { ks.forEach(function (k) { var v = pick(x[k], y[k]); if (v !== undefined) out[k] = v; }); return out; }
  // A story: read to the end stays read; counts and places never fall; first answers stay.
  function joinStory(x, y) {
    var e = num(y.first, Infinity) < num(x.first, Infinity) ? y : x, l = e === x ? y : x, out = fill(newer(x, y), older(x, y));
    numbers(out, x, y, ['n', 'done', 'seen', 'gl', 'en', 'last', 'lfin', 'radio', 'rlast', 'upd'], maxOf); numbers(out, x, y, ['first', 'fin'], minOf);
    if (x.pred && y.pred) out.pred = num(y.pred.at, Infinity) < num(x.pred.at, Infinity) ? y.pred : x.pred;
    if (x.mc || y.mc) out.mc = fill(e.mc || {}, l.mc || {});
    if (Array.isArray(x.ck) && Array.isArray(y.ck)) out.ck = x.ck.concat(y.ck.filter(function (r) { return !x.ck.some(function (q) { return near(q[2], r[2]) && q[0] === r[0]; }); })).sort(function (p, q) { return p[2] - q[2]; }).slice(-Math.max(x.ck.length, y.ck.length));
    if (Array.isArray(x.rs) && Array.isArray(y.rs)) out.rs = namesOf(x.rs, y.rs);
    return out;
  }
  // The answers of a word's First meeting: the earlier meeting's, gaps filled from the other.
  function joinMeet(x, y) { var e = num(y.at, Infinity) < num(x.at, Infinity) ? y : x, out = fill(e, e === x ? y : x); out.upd = Math.max(num(x.upd, 0), num(y.upd, 0)); return out; }
  function joinAsked(x, y) { var l = num(y.n, 0) > num(x.n, 0) ? y : x, out = fill(l, l === x ? y : x); numbers(out, x, y, ['last', 'upd'], maxOf); return numbers(out, x, y, ['first'], minOf); }
  // A week's Cup: the first run counts, parts it lacks come from the other.
  function joinCup(x, y) {
    var e = num(y.playedAt, Infinity) < num(x.playedAt, Infinity) ? y : x, o = e === x ? y : x, out = fill(e, o);
    out.parts = fill(e.parts || {}, o.parts || {}); out.upd = Math.max(num(x.upd, 0), num(y.upd, 0));
    return out;
  }
  // A moment: the newer version; its text may have been left out of the backup. A note the player deleted stays deleted.
  function joinMoment(x, y) {
    if (x.del || y.del) return x.del ? x : y;
    var n = newer(x, y), out = fill(n, n === x ? y : x);
    if (Array.isArray(x.reps) && Array.isArray(y.reps)) out.reps = rowsOf(x.reps, y.reps);
    return out;
  }
  function linksIn(r) { return (Array.isArray(r.cues) ? r.cues : []).reduce(function (s, c) { return s + num(c && c.n, 0); }, 0); }
  function joinWeek(x, y) { var a = linksIn(x), b = linksIn(y); return a !== b ? (b > a ? y : x) : num(y.at, Infinity) < num(x.at, Infinity) ? y : x; }
  function timesIn(r) { var s = 0, k; for (k in r.off || {}) s += (r.off[k] || []).length; return s; }
  function joinWayfind(x, y) { var b = block(x, y, (x.hist || []).length, (y.hist || []).length); b.out.lv = mapOf(b.l.lv, b.o.lv, maxOf); return b.out; }
  function histN(g) { var h = Array.isArray(g.hist) ? g.hist[g.hist.length - 1] : null; return num(h && h.n, 0); }
  // Your experiments: the run that began first goes on; a result once shown stays shown.
  function joinTrials(x, y) {
    var e = x.start == null || (y.start != null && y.start < x.start) ? y : x, o = e === x ? y : x, out = fill(e, o);
    out.sp = mapOf(x.sp, y.sp, maxOf); out.sc = mapOf(x.sc, y.sc, maxOf);
    out.revealed = mapOf(x.revealed, y.revealed, minOf);
    out.winner = byKey(e.winner, o.winner, function (p, q, k) { return num((o.revealed || {})[k], Infinity) < num((e.revealed || {})[k], Infinity) ? q : p; });
    return stamp(out, x, y);
  }
  function joinReadouts(x, y) {
    var out = fill(newer(x, y), older(x, y));
    numbers(out, x, y, ['deep', 'depth', 'upd'], maxOf);
    out.s30 = namesOf(x.s30, y.s30, 3000); out.best = mapOf(x.best, y.best, maxOf);
    return out;
  }
  function joinMilestones(x, y) { var out = mapOf(x, y, minOf); out.upd = Math.max(num(x.upd, 0), num(y.upd, 0)); return out; }
  // The game layer's block: mergeV11, but rows two devices have folded away on their own both count.
  function joinV11(x, y) {
    var a = SC.normV11(x) || SC.v11Blank(), b = SC.normV11(y) || SC.v11Blank(), p = a.pts.base, q = b.pts.base;
    if (p && q) {
      var ids = {}, apart = Array.isArray(p[2]) && Array.isArray(q[2]);
      if (apart) { p[2].forEach(function (z) { ids[z] = 1; }); apart = !q[2].some(function (z) { return ids[z]; }); }
      a.pts.base = b.pts.base = apart ? [p[0] + q[0], Math.max(p[1], q[1]), p[2].concat(q[2])] : q[0] > p[0] ? q : p;
    }
    var out = SC.mergeV11(a, b);
    out.upd = Math.max(num(x.upd, 0), num(y.upd, 0)) + 1;
    return out;
  }
  // Key or 'prefix:' → rule; 'newer' (also every key without a rule): the entry with the newer upd.
  var GAME = { 'story:': joinStory, 'meet:': joinMeet, 'spark:': joinAsked, 'sparkT:': joinAsked, 'cup:': joinCup, 'moment:': joinMoment, 'cueW:': joinWeek,
    'keep:': 'newer', 'pop:': 'newer', 'driftP:': 'newer', exam: 'newer', momentPrefs: 'newer', 'sparkB:': 'series', 'sparkP:': 'series', 'cueI:': 'series',
    cueRT: function (x, y) { return timesIn(y) > timesIn(x) ? y : x; }, drift: joinAsked, wayfind: joinWayfind, xp: joinTrials, readouts: joinReadouts, milestones: joinMilestones, v11: joinV11,
    plateau: function (x, y) { return leader(x, y, histN(x), histN(y), num(x.upd, 0), num(y.upd, 0)); } };
  function prefixOf(k) { var i = k.indexOf(':'); return i > 0 ? k.slice(0, i + 1) : k; }
  // Numbered series: start = when a run began, size = how much it holds; also = rows that go with a run by number.
  function sum(o, f) { var s = 0, k; for (k in o) s += f(o[k]); return s; }
  function rowsN(r) { return Array.isArray(r && r.rows) ? r.rows.length : 0; }
  var SERIES = [
    { main: 'sparkB:', also: 'sparkP:', start: 'open', size: rowsN },
    { main: 'cueI:', start: 'planted', size: function (r) { return num(r.prac, 0) + num(r.hits, 0) + num(r.miss, 0); } }
  ];
  function numbered(map, main) { var out = {}, k; for (k in map) if (k.indexOf(main) === 0 && isObj(map[k])) out[k.slice(main.length)] = map[k]; return out; }
  function joinSeries(out, x, y, sp) {
    var a = numbered(x, sp.main), b = numbered(y, sp.main), clash = false, k, S;
    for (k in a) if (b[k] && !near(a[k][sp.start], b[k][sp.start])) clash = true;
    S = clash ? (sum(b, sp.size) > sum(a, sp.size) ? b : a) : null;
    for (k in Object.assign({}, a, b)) {
      var v = a[k] && b[k] && near(a[k][sp.start], b[k][sp.start]) ? newer(a[k], b[k]) : S ? S[k] : a[k] || b[k];
      if (v) out[sp.main + k] = v; else delete out[sp.main + k];
    }
    if (!sp.also) return;
    var c = numbered(x, sp.also), d = numbered(y, sp.also);
    for (k in Object.assign({}, c, d)) { var w = S ? (S === a ? c : d)[k] : !c[k] || (d[k] && rowsN(d[k]) > rowsN(c[k])) ? d[k] : c[k]; if (w) out[sp.also + k] = w; else delete out[sp.also + k]; }
  }
  function joinGame(X, Y) {
    var x = X.st.game || {}, y = Y.st.game || {}, k;
    var out = byKey(x, y, function (p, q, key) { var r = GAME[key] || GAME[prefixOf(key)]; return !isObj(p) || !isObj(q) || same(p, q) ? p : typeof r === 'function' ? r(p, q) : newer(p, q); });
    SERIES.forEach(function (sp) { joinSeries(out, x, y, sp); });
    // a history from before v1.1 has no points yet: they are counted at the next sync, which a new device's "none before the
    // log" must not stand in for (a device whose own log was trimmed keeps it: its older rows are counted by session)
    [[X, Y], [Y, X]].forEach(function (z) {
      var v = out.v11, g = (z[0].st.game || {}).v11, h = (z[1].st.game || {}).v11, p = v && v.pts && v.pts.v1;
      if (g && z[1].n > 0 && !(h && h.pts && h.pts.v1) && Array.isArray(p) && p[0] === 0 && (z[0].st.log || []).length < TRIM) { v = out.v11 = copy(v); v.pts = copy(v.pts); delete v.pts.v1; }
    });
    return out;
  }
  // ---------- checks ----------
  // '<check>:<n>' runs are numbered on each device; 'ses:<session>' rows, the settings and the norms: the newer.
  var PROBES = { 'ses:': 'newer', cfg: 'newer', norms: 'newer', '*:': 'series' };
  function checkSeries(x, y) {
    var types = {}, k;
    [x, y].forEach(function (m) { for (k in m) { var i = k.lastIndexOf(':'); if (i > 0 && isObj(m[k]) && m[k].p === k.slice(0, i) && typeof m[k].n === 'number') types[k.slice(0, i + 1)] = 1; } });
    return Object.keys(types).map(function (t) { return { main: t, start: 'at', size: function (r) { return r.parts && r.parts.main && r.parts.main.done && !r.void ? 1 : 0.01; } }; });
  }
  function joinProbes(X, Y) {
    var x = X.st.probes || {}, y = Y.st.probes || {}, out = byKey(x, y, newer);
    checkSeries(x, y).forEach(function (sp) { joinSeries(out, x, y, sp); });
    return out;
  }
  // The map of the side that holds the other's history, with what it lacks; a series it has stays its own.
  function keep(x, y, series) {
    var out = fill(x, y);
    series.forEach(function (sp) {
      var of = function (k) { return k.indexOf(sp.main) === 0 || (sp.also && k.indexOf(sp.also) === 0); };
      if (Object.keys(x).some(of)) Object.keys(out).forEach(function (k) { if (of(k) && x[k] === undefined) delete out[k]; });
    });
    return out;
  }
  // ---------- the Shelf's documents ----------
  // By document: the side with the longer practice leads (its set-aside ideas belong to that practice); marks are kept from both.
  function joinDocs(X, Y) {
    var a = X.st.mat, b = Y.st.mat;
    if (!isObj(a) || !isObj(b)) return a || b;
    var out = fill(a, b);
    out.docs = byKey(a.docs, b.docs, function (p, q, id) {
      if (!isObj(p) || !isObj(q) || same(p, q)) return isObj(p) ? p : q;
      var z = block(p, q, X.docs[id] || 0, Y.docs[id] || 0).out;
      z.added = minOf(p.added, q.added);
      if (Array.isArray(p.vb) || Array.isArray(q.vb)) z.vb = namesOf(p.vb, q.vb);
      return z;
    });
    return out;
  }
  // Deletions. Of one history (rows shared): the later of deletion and return, as between two tabs. Of two histories: a
  // deletion was about that side's copy, so what the other side has comes back.
  function joinTombs(a, b, shared) {
    var ta = a.tombs || {}, tb = b.tombs || {}, out = {}, k;
    var alive = function (st, k) { var c = k.charAt(0), m = c === 'g' ? st.game : c === 'p' ? st.probes : c === 'm' ? st.mat && st.mat.docs : null; return !!m && m[k.slice(2)] !== undefined; };
    for (k in Object.assign({}, ta, tb)) {
      var x = num(ta[k], null), y = num(tb[k], null), t = x == null ? y : y == null ? x : Math.abs(y) > Math.abs(x) || (Math.abs(y) === Math.abs(x) && y > x) ? y : x;
      if (!shared && t > 0 && ((x > 0 && alive(b, k)) || (y > 0 && alive(a, k)))) t = -(t + 1);
      out[k] = t;
    }
    return out;
  }

  // ---------- the whole state ----------
  // held: the items of the side whose history holds the other's. Its records stay, unless one is older or shorter after all.
  function joinItems(a, b, held) {
    var stays = function (m, r) { return num(m.upd, 0) >= num(r.upd, 0) && reps(m) >= reps(r); };
    return byKey(a, b, function (x, y, k) {
      if (!isObj(x) || !isObj(y)) return isObj(x) ? x : y;
      return held === a && stays(x, y) ? x : held === b && stays(y, x) ? y : joinRec(x, y, k);
    });
  }
  // a, b: two states of the current schema. Nothing in them is changed; parts of them are shared with the result.
  function mergeOrigins(a, b) {
    var ha = rowsHeld(a, b), hb = rowsHeld(b, a), A = side(a), B = side(b);
    var held = ha.shared && !ha.missing ? A : hb.shared && !hb.missing ? B : null, shared = ha.shared > 0;
    var X = held || (B.n > A.n ? B : A), Y = X === A ? B : A, k;
    var out = SC.merge(a, b); // sessions, log, flags, runs, versions: the same rule for both
    out.items = joinItems(a.items, b.items, held && held.st.items);
    out.profile = joinProfile(X, Y, !!held);
    if (held) {
      out.game = keep(X.st.game || {}, Y.st.game || {}, SERIES); out.probes = keep(X.st.probes || {}, Y.st.probes || {}, checkSeries(X.st.probes || {}, Y.st.probes || {}));
      if (X.st.mat || Y.st.mat) out.mat = Object.assign(fill(X.st.mat || {}, Y.st.mat || {}), { docs: fill((X.st.mat || {}).docs || {}, (Y.st.mat || {}).docs || {}) });
    } else { out.game = joinGame(X, Y); out.probes = joinProbes(X, Y); var mat = joinDocs(X, Y); if (mat) out.mat = mat; else delete out.mat; }
    delete out.tombs;
    if (isObj(a.tombs) || isObj(b.tombs)) { out.tombs = joinTombs(a, b, shared); SC.applyTombs(out); }
    if (held) for (k in held.st) if (!(k in SC.RULES) && k in out) out[k] = held.st[k]; // fields of other owners
    return out;
  }

  Object.assign(SC, { mergeOrigins: mergeOrigins, joinRec: joinRec,
    JOIN: { RECORD: RECORD, PROFILE: PROFILE, WFW: WFW, GAME: GAME, PROBES: PROBES, prefixOf: prefixOf } });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
