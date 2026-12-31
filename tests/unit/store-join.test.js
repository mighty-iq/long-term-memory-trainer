// Joining two histories (src/core/store-join.js): the rules for one item record, held against random histories on two
// devices (apart from the start, or apart after a common start), and the rules of the other parts of a save one by one.
// The whole story with the real session engine is tests/unit/store-import.test.js and tests/sim/import.mjs.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/core/store-codec.js', 'src/core/store-schema.js', 'src/core/store-join.js', 'src/engine/fsrs.js', 'src/engine/organic.js']) load(f);
const SC = M.storeSchema, CD = M.storeCodec, J = SC.joinRec, DAY = 86400000, T0 = Date.UTC(2026, 9, 5, 18), KEY = 'w:0001#mean';
const S = M.storeSchema, dayOf = (t) => Math.floor(t / DAY), clone = (x) => JSON.parse(JSON.stringify(x));
const fresh = (t) => ({ fsrs: null, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [], first: t, seen: t, upd: t, d: 0 });
// one answer, written as src/engine/session.js writes it
function answer(r, t, ok, ctx, rt) {
  const prev = r.seen, first = !r.fsrs || dayOf(r.fsrs.last) < dayOf(t), last = r.succ[r.succ.length - 1];
  r.seen = r.upd = t; r.actr.enc = r.actr.enc.concat([[t / 1000, 0.3]]).slice(-30); r.ctx = r.ctx.concat([ctx]).slice(-12);
  if (!r.fsrs || (r.fsrs.reps === 1 && dayOf(r.fsrs.last) === dayOf(t))) r.fsrs = M.fsrs.review(null, ok ? 3 : 1, t); else if (first) r.fsrs = M.fsrs.review(r.fsrs, ok ? 3 : 1, t);
  if (!ok) { r.miss = t; r.graded = first && r.fsrs.reps > 1 ? t : r.graded; return r; }
  if (first && !(last && dayOf(last[0]) === dayOf(t))) r.succ = r.succ.concat([[t, Math.round(((t - prev) / DAY) * 1e4) / 1e4, ctx, rt, 0]]).slice(-6);
  if (r.ctxOk.indexOf(ctx) < 0) r.ctxOk = r.ctxOk.concat([ctx]).slice(-8);
  return r;
}
// n evenings with this item from time t on: gaps grow, now and then a miss
function practise(r, rng, t, n, miss) {
  let gap = 1;
  for (let i = 0; i < n; i++) { const ok = rng.next() >= miss; answer(r, t, ok, 'c' + rng.int(9), 900 + rng.int(1200)); if (!ok) answer(r, t + 60000, true, 'c' + rng.int(9), 1500); gap = ok ? gap * (1.6 + rng.next()) : 1; t += Math.round(gap * DAY + rng.int(3600000)); }
  return t;
}
const org = (r) => M.organic.check(r, { type: 'tap' }).organic, sec = (r) => SC.isSecured(r, 0);
const strip = (r) => { const c = clone(r); delete c.graded; return c; };
function pairs(n, fn) {
  const rng = M.rng.make('join'), seen = { apart: 0, common: 0, organic: 0, lapse: 0, sorted: 0 };
  for (let i = 0; i < n; i++) {
    let x, y;
    if (rng.next() < 0.5) { // two devices from the start
      seen.apart++;
      x = fresh(T0 + rng.int(40) * DAY + rng.int(3600000)); practise(x, rng, x.first + 60000, rng.int(9), 0.15);
      y = fresh(T0 + rng.int(60) * DAY + rng.int(3600000)); practise(y, rng, y.first + 60000, rng.int(9), 0.25);
    } else { // one history that went on in two places
      seen.common++;
      x = fresh(T0 + rng.int(40) * DAY); const t = practise(x, rng, x.first + 60000, 1 + rng.int(6), 0.15);
      y = clone(x); practise(x, rng, t + rng.int(5) * 3600000, rng.int(4), 0.25); practise(y, rng, t + DAY + rng.int(5) * 3600000, rng.int(4), 0.25);
    }
    fn(x, y, rng, seen, i);
  }
  return seen;
}

test('records: what was reached stays, on either side, whatever the order; only a later miss lowers an item', () => {
  const seen = pairs(6000, (x, y, rng, n, i) => {
    const gx = x.graded, gy = y.graded, a = strip(x), b = strip(y), m = J(a, b, KEY), why = 'pair ' + i + ': ' + JSON.stringify(a) + ' + ' + JSON.stringify(b) + ' = ' + JSON.stringify(m);
    if (a.upd !== b.upd) assert.equal(JSON.stringify(SC.normalise({ items: { [KEY]: clone(J(b, a, KEY)) } }, T0).items), JSON.stringify(SC.normalise({ items: { [KEY]: clone(m) } }, T0).items), 'order matters in ' + why);
    if (!a.fsrs || !b.fsrs) { if (a.fsrs || b.fsrs) assert.ok(m.fsrs, why); return; }
    const top = Math.max(a.fsrs.S, b.fsrs.S), T = a.fsrs.S >= b.fsrs.S ? a : b, o = T === a ? b : a, g = T === a ? gy : gx, lost = g != null && g > T.fsrs.last;
    if (lost) { n.lapse++; assert.ok(m.fsrs.S >= o.fsrs.S - 1e-9, why); } else assert.ok(m.fsrs.S >= top - 1e-9 || (o.miss > T.fsrs.last && o.fsrs.lapses > 0), 'stability fell in ' + why);
    assert.ok(m.fsrs.last >= Math.max(a.fsrs.last, b.fsrs.last) && m.seen === Math.max(a.seen, b.seen) && m.first === Math.min(a.first, b.first), why);
    if (sec(a) || sec(b)) assert.ok(sec(m), 'secured lost in ' + why);
    for (const [p, q] of [[a, b], [b, a]]) if (org(p) && !(q.miss > p.succ[p.succ.length - 1][0]) && !(q.upd > p.upd && q.actr.enc.some((e) => Math.abs(e[0] * 1000 - p.seen) < 1))) { n.organic++; assert.ok(org(m), 'coming back by itself lost in ' + why); }
    assert.ok(m.succ.length <= 6 && m.ctxOk.length <= 8 && m.ctx.length <= 12, why);
  });
  assert.ok(seen.apart > 2000 && seen.common > 2000 && seen.organic > 300 && seen.lapse > 300, JSON.stringify(seen));
});
test('records: a side met again changes nothing, before and after storage rounds the times; the joined record goes on as one', () => {
  pairs(3000, (x, y, rng, n, i) => {
    const a = strip(x), b = strip(y), m = J(a, b, KEY), store = (r) => CD.decRec(JSON.parse(JSON.stringify(CD.encRec(r)))), why = 'pair ' + i, text = (r) => JSON.stringify(CD.encRec(r));
    for (const [p, q] of [[m, a], [m, b], [m, m]]) { assert.equal(text(J(p, q, KEY)), text(p), why + ' again'); assert.equal(text(J(q, p, KEY)), text(p), why + ' again'); }
    const ms = store(m), as = store(a), bs = store(b);
    for (const q of [as, bs, a, b]) { assert.equal(text(J(ms, q, KEY)), text(ms), why + ' stored'); assert.equal(text(J(q, ms, KEY)), text(ms), why + ' stored'); }
    // the joined record is practised on: both sides are still in it
    const on = clone(ms); practise(on, rng, on.seen + DAY, 1 + rng.int(3), 0.3); delete on.graded;
    for (const q of [as, bs, ms]) assert.ok(J(on, q, KEY) === on, why + ' went on');
    // one side goes on without having met the join: its new answers and the other side's history both count
    const on2 = clone(as), t = Math.max(a.seen, b.seen) + DAY; answer(on2, t, true, 'new', 1000); delete on2.graded;
    const z = J(on2, ms, KEY);
    assert.equal(z.seen, t, why); if (ms.fsrs) assert.ok(z.fsrs.S >= ms.fsrs.S - 1e-9 && z.fsrs.last === t, why); if (sec(ms)) assert.ok(sec(z), why);
    assert.ok(J(z, ms, KEY) === z && J(z, on2, KEY) === z, why + ' joined later');
  });
});
test('records: an old version of a record is held by the later one, a mark without an answer still counts', () => {
  const r = fresh(T0), rng = M.rng.make('old'); practise(r, rng, T0 + 60000, 5, 0); const old = strip(r);
  const late = clone(old); answer(late, old.seen + 20 * DAY, false, 'x', 1500); delete late.graded;
  assert.equal(J(old, late, KEY), late); assert.equal(J(late, old, KEY), late); // the miss lowered it: the old backup does not bring the old schedule back
  assert.ok(late.fsrs.S < old.fsrs.S);
  const marked = Object.assign(clone(old), { park: old.upd + 9 * DAY, upd: old.upd + 5 });
  assert.equal(J(old, marked, KEY), marked);
  // a review credited from another facet moves the schedule without an answer: it is not lost
  const credited = clone(old); credited.fsrs.last += 3 * DAY; credited.upd += DAY;
  const other = Object.assign(clone(old), { slow: 1, upd: old.upd + 2 * DAY });
  assert.equal(J(credited, other, KEY).fsrs.last, credited.fsrs.last);
});
test('records: marks of the moment go with the leader, the first meeting with whoever met it first', () => {
  const rng = M.rng.make('marks'), long = fresh(T0), short = fresh(T0 + 40 * DAY);
  practise(long, rng, T0 + 60000, 7, 0); practise(short, rng, short.first + 60000, 1, 0);
  Object.assign(long, { lh: 8, xp: { s: 'm', at: T0, o: 1 }, leechAt: 5 }); Object.assign(short, { lh: 21, xp: { s: 'p', at: short.first }, park: 9e12, slow: 1 });
  const m = J(strip(long), strip(short), KEY);
  assert.deepEqual([m.lh, m.xp, m.leechAt, m.park, m.slow], [8, { s: 'm', at: T0, o: 1 }, 5, undefined, undefined]);
  // an experiment whose outcome is open is void once the word was trained elsewhere; the same one on both sides stays
  const open = Object.assign(strip(long), { xp: { s: 'm', at: T0 } });
  assert.equal(J(open, strip(short), KEY).xp, undefined);
  const twin = clone(open); answer(twin, open.seen + 9 * DAY, true, 'q', 900); const on = clone(open); answer(on, open.seen + 8 * DAY, true, 'q', 900); on.xp = { s: 'm', at: T0, o: 1 }; delete twin.graded; delete on.graded;
  assert.deepEqual(J(twin, on, KEY).xp, { s: 'm', at: T0, o: 1 });
});
test('records: a field without a rule is never dropped', () => {
  const a = Object.assign(fresh(T0), { later: { a: 1 } }), b = Object.assign(fresh(T0 + DAY), { other: 2 });
  answer(a, T0 + 1000, true, 'c', 900); answer(b, T0 + DAY + 1000, true, 'c', 900);
  const m = J(a, b, KEY); assert.deepEqual(m.later, { a: 1 }); assert.equal(m.other, 2);
});

// ---------- Word for word and the Shelf ----------
const line = (t, o) => Object.assign({ first: t, seen: t, upd: t, vb: null, cue: 3, arm: 'pl', h: [], cold: [], lastExp: t }, o || {});
const VB = 'wfw/e101#vb';
test('word for word: known cold stays, cold checks count from both sides, a failed one starts the count again', () => {
  const a = line(T0, { seen: T0 + 30 * DAY, upd: T0 + 30 * DAY, lastExp: T0 + 30 * DAY, vb: { S: 40, D: 5, last: T0 + 30 * DAY, reps: 6, lapses: 0 }, cue: 4, known: T0 + 30 * DAY, cold: [[T0 + 20 * DAY, 'mika'], [T0 + 30 * DAY, 'ken']] });
  const b = line(T0 + 40 * DAY, { seen: T0 + 41 * DAY, upd: T0 + 41 * DAY, lastExp: T0 + 41 * DAY, vb: { S: 2.3, D: 5, last: T0 + 41 * DAY, reps: 2, lapses: 0 }, arm: 'mf' });
  const m = J(a, b, VB);
  assert.equal(m.known, a.known); assert.equal(m.vb.S, 40); assert.equal(m.vb.last, b.vb.last); assert.equal(m.cue, 4); assert.equal(m.arm, 'pl'); assert.equal(m.lastExp, b.lastExp); assert.equal(m.first, T0);
  const c = line(T0, { seen: T0 + 8 * DAY, upd: T0 + 8 * DAY, vb: { S: 5, D: 5, last: T0 + 8 * DAY, reps: 3, lapses: 0 }, cold: [[T0 + 8 * DAY, 'mika']], h: [[T0 + 8 * DAY, 100, 'type', 4, 'mika', 0, 'cold']] });
  const d = line(T0 + DAY, { seen: T0 + 12 * DAY, upd: T0 + 12 * DAY, vb: { S: 5, D: 5, last: T0 + 12 * DAY, reps: 3, lapses: 0 }, cold: [], h: [[T0 + 12 * DAY, 60, 'type', 4, 'ken', 0, 'cold']] });
  assert.deepEqual(J(c, d, VB).cold, [], 'the later failure clears the earlier success');
  const e = line(T0 + DAY, { seen: T0 + 17 * DAY, upd: T0 + 17 * DAY, vb: d.vb, cold: [[T0 + 17 * DAY, 'yuki']], h: [[T0 + 17 * DAY, 100, 'type', 4, 'yuki', 0, 'cold']] });
  assert.deepEqual(J(c, e, VB).cold.map((x) => x[1]), ['mika', 'yuki']);
  // a line forgotten on the new device (under half of the words) lowers it here too, not below what it has there
  const f = line(T0 + 40 * DAY, { seen: T0 + 43 * DAY, upd: T0 + 43 * DAY, vb: { S: 0.9, D: 6, last: T0 + 43 * DAY, reps: 3, lapses: 1 }, h: [[T0 + 43 * DAY, 20, 'type', 3, 'ken', 0, '']] });
  const g = J(a, f, VB); assert.ok(g.vb.S < 40 && g.vb.S >= 0.9 && g.vb.lapses === 1, JSON.stringify(g.vb)); assert.equal(g.known, a.known);
});
test('word for word: a finished hold-out check stays, an open one is void once the line was met elsewhere', () => {
  const held = line(T0, { ho: { met: T0, share: 80, d7: { at: T0 + 7 * DAY, share: 70, free: 1 }, done: T0 + 7 * DAY } }), later = line(T0 + 20 * DAY, { vb: { S: 2, D: 5, last: T0 + 21 * DAY, reps: 2, lapses: 0 }, seen: T0 + 21 * DAY, upd: T0 + 21 * DAY });
  assert.deepEqual(J(held, later, VB).ho, held.ho);
  const open = line(T0, { ho: { met: T0, share: 80 } });
  assert.equal(J(open, later, VB).ho, undefined);
  const before = line(T0 + 2 * DAY, { vb: later.vb, seen: later.seen, upd: later.upd });
  assert.equal(J(held, before, VB).ho, undefined, 'met elsewhere before the check: it says nothing');
  assert.deepEqual(J(open, line(T0 + DAY, { ho: held.ho }), VB).ho, held.ho);
});
test('shelf: forms, wordings and checks of both sides; an idea trained on one side is no longer set aside', () => {
  const a = Object.assign(fresh(T0), { fs: 'cz rv', wd: ['cz1', 'rv1'], nw: 2, nv: T0 + 5, ho: { p7: [T0 + 7 * DAY, 1] }, fl: ['x'], held: 1 }), b = Object.assign(fresh(T0 + 9 * DAY), { fs: 'cz or', wd: ['cz1', 'or1', 'cz2'], nw: 5, ho: { p7: [T0 + 16 * DAY, 0], p28: [T0 + 37 * DAY, 1] }, fl: ['y'] });
  answer(b, b.first + 1000, true, 'cz', 900);
  const m = J(a, b, 'mat/d1.i1#cz');
  assert.deepEqual([m.fs.split(' ').sort().join(' '), m.nw, m.nv, m.ho, m.held], ['cz or rv', 5, T0 + 5, { p7: [T0 + 7 * DAY, 1], p28: [T0 + 37 * DAY, 1] }, undefined]);
  assert.deepEqual(m.fl.slice().sort(), ['x', 'y']); assert.ok(['cz1', 'rv1', 'or1', 'cz2'].every((w) => m.wd.indexOf(w) >= 0));
});

// ---------- the other parts ----------
const state = (o) => Object.assign(SC.blank(T0, 'a', '0.1.0'), o || {});
const ses = (id, d, n) => ({ id, start: T0 + d * DAY, end: T0 + d * DAY + 600000, n, correct: n });
const long = (o) => state(Object.assign({ sessions: [0, 1, 2, 3, 4, 5].map((d) => ses('L' + d, d, 100)) }, o || {}));
const brief = (o) => Object.assign(state(o), { created: T0 + 40 * DAY, sessions: [ses('N0', 40, 30)], profile: Object.assign(SC.blank(T0 + 40 * DAY, 'b', '0.1.0').profile, (o || {}).profile || {}) });
const join = (a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b), m = SC.mergeOrigins(a, b); assert.equal(JSON.stringify(a), x, 'the first state is untouched'); assert.equal(JSON.stringify(b), y, 'the second state is untouched'); return m; };
test('profile: the longer side leads by answers, no level falls, settings follow the newer side', () => {
  const L = long(), N = brief();
  Object.assign(L.profile, { nickname: 'Ume', stage: 0, placement: { v: 2, vocab: { form: 'A' }, gate: {}, start: 120, kana: true, at: T0 }, upd: T0, settings: Object.assign({}, L.profile.settings, { minutes: 20 }), settingsUpd: T0 + DAY,
    elo: { 'mean:word': { theta: 2, n: 500 } }, ladder: { 'mean:word': { facet: 'mean', fmts: ['choice2', 'choice4', 'choice6', 'type'], fmt: 3, ctx: 2, win: [1, 1], turn: 'ctx', stack: [], ev: [] }, 'kana:h': { facet: 'kana', fmts: ['choice2', 'choice4'], fmt: 1, ctx: 0, win: [], turn: 'ctx', stack: [], ev: [] } },
    twins: { v: 1, sim: 3, lag: 8, spd: 0, win: [1], turn: 0, stack: [], ev: [], n: 200, upd: T0 + 5 * DAY, miss: { ab: 2 } }, ear: { v: 1, level: 2, win: [], types: { long: { n: 40, win: [1] } }, n: 40, say: { n: 9, ok: 8 }, ev: [], seen: { p1: 3 }, upd: T0 + 5 * DAY },
    flow: { v: 1, d: { kana: { n: 90, win: [], rts: [900], mult: 1.3, rounds: 7, upd: T0 + 5 * DAY } }, upd: T0 + 5 * DAY }, stakes: { v: 1, bins: { 90: [50, 44] }, n: 50, sum: 40, fc: { 20000: { day: 20000, upd: 1 } }, upd: T0 + 5 * DAY } });
  Object.assign(N.profile, { nickname: '', stage: 1, placement: { v: 2, skipped: true, at: T0 + 40 * DAY }, upd: T0 + 40 * DAY, settings: Object.assign({}, N.profile.settings, { minutes: 5 }), settingsUpd: T0 + 40 * DAY,
    elo: { 'mean:word': { theta: 0.2, n: 12 } }, ladder: { 'mean:word': { facet: 'mean', fmts: ['choice2', 'choice4', 'choice6', 'type'], fmt: 0, ctx: 3, win: [1, 0, 1], turn: 'fmt', stack: [], ev: [] } },
    twins: { v: 1, sim: 0, lag: 3, spd: 1, win: [], turn: 0, stack: [], ev: [], n: 8, upd: T0 + 40 * DAY, miss: { cd: 1 } }, ear: { v: 1, level: 0, win: [], types: { n: { n: 5, win: [] } }, n: 5, say: { n: 1, ok: 1 }, ev: [], seen: { p1: 1, p2: 2 }, upd: T0 + 40 * DAY },
    flow: { v: 1, d: { kana: { n: 6, win: [], rts: [], mult: 2, rounds: 1, upd: T0 + 40 * DAY }, form: { n: 3, win: [], rts: [], mult: 2, rounds: 1, upd: T0 + 40 * DAY } }, upd: T0 + 40 * DAY }, stakes: { v: 1, bins: {}, n: 2, sum: 1, fc: { 20040: { day: 20040, upd: 2 } }, upd: T0 + 40 * DAY } });
  for (const m of [join(L, N), join(N, L)]) {
    const p = m.profile;
    assert.equal(p.id, 'a'); assert.equal(p.nickname, 'Ume'); assert.equal(p.stage, 1); assert.equal(p.placement.start, 120); assert.equal(p.placement.kana, true); assert.equal(p.placement.skipped, undefined); assert.equal(p.settings.minutes, 5);
    assert.deepEqual(p.elo['mean:word'], { theta: 2, n: 500 }); assert.deepEqual([p.ladder['mean:word'].fmt, p.ladder['mean:word'].ctx, p.ladder['mean:word'].win], [3, 3, []]); assert.equal(p.ladder['kana:h'].fmt, 1);
    assert.deepEqual([p.twins.sim, p.twins.lag, p.twins.spd, p.twins.n, p.twins.miss], [3, 8, 1, 200, { ab: 2, cd: 1 }]); assert.ok(p.twins.upd > T0 + 40 * DAY, 'newer than both, so other tabs take it');
    assert.deepEqual([p.ear.level, p.ear.n, p.ear.types.long.n, p.ear.types.n.n, p.ear.seen, p.ear.say.n], [2, 40, 40, 5, { p1: 3, p2: 2 }, 9]);
    assert.deepEqual([p.flow.d.kana.mult, p.flow.d.kana.rounds, p.flow.d.form.n], [1.3, 7, 3]); assert.equal(p.stakes.n, 50); assert.deepEqual(Object.keys(p.stakes.fc), ['20000', '20040']);
    assert.equal(m.created, T0);
  }
});
test('profile: a level only the shorter side reached counts too; a placement test beats three taps on either side', () => {
  const L = long(), N = brief(), lad = (fmts, fmt) => ({ facet: 'listen', fmts, fmt, ctx: 0, win: [1], turn: 'ctx', stack: [], ev: [] });
  Object.assign(L.profile, { elo: { l: { theta: 1, n: 90 } }, ladder: { l: lad(['choice4', 'choice6', 'audio'], 0) }, ear: { v: 1, level: 1, win: [1], types: {}, n: 60, say: { n: 1, ok: 1 }, ev: [], seen: {}, upd: T0 }, placement: { v: 2, skipped: true, at: T0 }, upd: T0 });
  Object.assign(N.profile, { elo: { l: { theta: 2, n: 5 } }, ladder: { l: lad(['choice2', 'choice4', 'choice6', 'audio'], 2) }, ear: { v: 1, level: 3, win: [], types: {}, n: 4, say: { n: 0, ok: 0 }, ev: [], seen: {}, upd: T0 + 40 * DAY }, placement: { v: 2, vocab: { form: 'B' }, start: 60, kana: true, at: T0 + 40 * DAY }, upd: T0 + 40 * DAY });
  for (const m of [join(L, N), join(N, L)]) {
    assert.deepEqual([m.profile.ladder.l.fmt, m.profile.ladder.l.fmts.length, m.profile.ladder.l.win], [1, 3, []], 'six choices are the second step of the longer side\'s list');
    assert.deepEqual([m.profile.ear.level, m.profile.ear.win, m.profile.ear.n], [3, [], 60]); assert.deepEqual(m.profile.placement, N.profile.placement);
  }
  // both tested: the longer side's, and what the other test opened stays open
  L.profile.placement = { v: 2, vocab: { form: 'A' }, start: 20, kana: false, at: T0 };
  const p = join(L, N).profile.placement; assert.deepEqual([p.vocab.form, p.start, p.kana], ['A', 60, true]);
});
test('a device without a session yet is no part of the other history: what its player typed there stays', () => {
  const L = long(), N = SC.blank(T0 + 40 * DAY, 'b', '0.1.0');
  L.profile.nickname = 'old'; L.profile.upd = T0; Object.assign(N.profile, { nickname: 'Nao', stage: 1, upd: T0 + 40 * DAY });
  for (const m of [join(L, N), join(N, L)]) assert.deepEqual([m.profile.nickname, m.profile.stage, m.profile.id, m.sessions.length], ['Nao', 1, 'a', 6]);
});
test('word for word: a station comes with its dates from the side that is further, one lower after a miss on the other; the best distance never falls', () => {
  const st = (t, o) => line(t, Object.assign({ st: 0, best: 0, due: t + DAY, cr: 'l', by: 'read', sz: 9, sec: 20, slips: [], lk: 1, arm: null, cue: 4 }, o));
  const far = st(T0, { seen: T0 + 30 * DAY, upd: T0 + 30 * DAY, lastExp: T0 + 30 * DAY, vb: { S: 30, D: 5, last: T0 + 30 * DAY, reps: 6, lapses: 0 }, st: 5, best: 7, bestWay: 'type', due: T0 + 37 * DAY, wk: T0 + 30 * DAY, cr: 'm', sec: 200, lk: 2 });
  const near = st(T0 + 40 * DAY, { seen: T0 + 41 * DAY, upd: T0 + 41 * DAY, lastExp: T0 + 41 * DAY, vb: { S: 2, D: 5, last: T0 + 41 * DAY, reps: 1, lapses: 0 }, st: 3, best: 3, bestWay: 'letters', due: T0 + 44 * DAY, out: 'warm', by: 'heard' });
  for (const m of [J(far, near, VB), J(near, far, VB)]) assert.deepEqual([m.st, m.best, m.bestWay, m.due, m.wk, m.cr, m.by, m.out, m.sec, m.lk, m.rl], [5, 7, 'type', T0 + 44 * DAY, T0 + 30 * DAY, 'm', 'read', undefined, 200, 2, undefined]);
  const missed = Object.assign({}, near, { rl: 1, st: 2, due: T0 + 42 * DAY });
  for (const m of [J(far, missed, VB), J(missed, far, VB)]) assert.deepEqual([m.st, m.rl, m.due, m.wk, m.best], [4, 1, T0 + 42 * DAY, undefined, 7]);
  // the newer side leads with enough reviews behind it, but the line stays where the other side had brought it
  const lead = Object.assign({}, near, { vb: { S: 12, D: 5, last: T0 + 41 * DAY, reps: 4, lapses: 0 }, slips: [[1, 'a', 1]] });
  for (const m of [J(far, lead, VB), J(lead, far, VB)]) assert.deepEqual([m.slips, m.st, m.best, m.bestWay, m.vb.S, m.wk], [[[1, 'a', 1]], 5, 7, 'type', 30, T0 + 30 * DAY]);
  // a record of v2.0 that is known cold: no station is made up for it, the engine reads it at the next attempt
  const v20 = line(T0, { known: T0 + 20 * DAY, seen: far.seen, upd: far.upd, vb: far.vb, cue: 4 });
  const m = J(v20, near, VB); assert.deepEqual([m.st, m.due, m.known, m.best], [undefined, undefined, T0 + 20 * DAY, 3]);
});
test('word for word\'s profile: rehearsals, sizes, choices and what was asked (v2.1)', () => {
  const L = long({ items: { [VB]: line(T0, { vb: { S: 9, D: 5, last: T0, reps: 8, lapses: 0 } }) } }), N = brief();
  L.profile.wfw = { v: 2, upd: T0 + 5 * DAY, reh: 30, habits: ['sayback'], size: { 'en/type': { L: 14, n: 40, h: [[T0, 12, 1, 1], [T0 + DAY, 14, 1, 1]] }, 'en/letters': { L: 9, n: 1, h: [[T0, 9, 0, 0.5]] } }, pocket: null, pace: { look: 0.5 }, set: { upd: T0, fields: { en: ['med'], ja: [] }, langs: { en: true, ja: true }, by: { en: 'read' }, cards: 'choose', asked: { fields: true, sound: false } } };
  N.profile.wfw = { v: 2, upd: T0 + 40 * DAY, reh: 1, habits: ['name'], size: { 'en/type': { L: 6, n: 3, h: [[T0 + 40 * DAY, 6, 1, 1]] }, 'en/letters': { L: 11, n: 5, h: [[T0 + 40 * DAY, 11, 1, 1]] } }, pocket: { id: 'x', at: T0 + 40 * DAY }, pace: { look: 0.9, type: 2 }, set: { upd: T0 + 40 * DAY, fields: { en: ['law'], ja: [] }, langs: { en: true, ja: false }, by: { en: 'read' }, cards: 'auto', asked: { fields: false, sound: true } } };
  for (const m of [join(L, N), join(N, L)]) {
    const w = m.profile.wfw;
    assert.deepEqual([w.reh, w.habits.slice().sort(), w.size['en/type'].L, w.size['en/type'].h.length, w.size['en/letters'].L, w.size['en/letters'].h.length], [30, ['name', 'sayback'], 14, 3, 11, 2]);
    assert.deepEqual(w.pace, { look: 0.5, type: 2 }, 'the longer practice leads');
    assert.deepEqual([w.set.fields.en, w.set.langs.ja, w.set.cards, w.set.asked], [['law'], false, 'auto', { fields: true, sound: true }]);
  }
});
test('word for word\'s profile: no level, span, Piece, overheard line or quick block is lost; the longer practice leads', () => {
  const items = (n, t) => ({ 'wfw/e101#vb': line(t, { vb: { S: 9, D: 5, last: t, reps: n, lapses: 0 }, upd: t }) });
  const L = long({ items: items(8, T0 + DAY) }), N = brief({ items: items(1, T0 + 40 * DAY) });
  L.profile.wfw = { v: 1, upd: T0 + 5 * DAY, dims: { en: { len: 3, exp: 1 }, ja: { len: 0 } }, rot: { en: 2 }, win: { en: [0.9], ja: [] }, rounds: { en: [{ at: 1 }], ja: [] }, ev: [{ at: 5 }], evSeen: 5, span: { en: { best: 12, n: 30, at: 5 } }, pieces: { fog: { at: 10, done: 50, known: 50 } }, arms: { mf: 9, pl: 8 }, quick: { blocks: [{ id: 'q1', at: 1 }] }, over: { h: { x: 5 }, a: { x: [9, 80, 1, 2] }, last: 9, told: 5 }, plateau: { n: 2, act: 2 }, mfUntil: 77 };
  N.profile.wfw = { v: 1, upd: T0 + 40 * DAY, dims: { en: { len: 0, exp: 2 }, ja: { len: 1 } }, rot: { en: 0 }, win: { en: [0.2], ja: [0.5] }, rounds: { en: [], ja: [{ at: 7 }] }, ev: [], span: { en: { best: 8, n: 2, at: 90 }, ja: { best: 6, n: 1, at: 91 } }, pieces: { fog: { at: 90 }, cat: { at: 95 } }, arms: { mf: 1, pl: 0 }, quick: { blocks: [{ id: 'q9', at: 99 }] }, over: { h: { x: 95, y: 96 }, a: {}, last: 96, told: 95 }, plateau: { n: 0, act: 0 }, fields: { en: ['med'] } };
  for (const m of [join(L, N), join(N, L)]) {
    const w = m.profile.wfw;
    assert.deepEqual(w.dims, { en: { len: 3, exp: 2 }, ja: { len: 1 } }); assert.deepEqual(w.win.en, [], 'answers at the old levels do not count on'); assert.equal(w.span.en.best, 12); assert.equal(w.span.ja.best, 6);
    assert.deepEqual(w.pieces, { fog: { at: 10, done: 50, known: 50 }, cat: { at: 95 } }); assert.deepEqual(w.quick.blocks.map((b) => b.id), ['q1', 'q9']); assert.deepEqual(w.over.h, { x: 5, y: 96 }); assert.deepEqual(w.over.a, { x: [9, 80, 1, 2] }); assert.equal(w.over.last, 96);
    assert.equal(w.rounds.en.length, 1); assert.equal(w.rounds.ja.length, 1); assert.equal(w.mfUntil, 77); assert.deepEqual(w.fields, { en: ['med'] }, 'a field without a rule comes along');
  }
});
test('game: counts, first times and what was shown stay; numbered runs stay one side\'s; the points of both count', () => {
  const v11 = (o) => Object.assign(SC.v11Blank(), o), g = (o) => ({ game: o });
  const L = long(g({ 'story:a': { n: 3, done: 2, first: 10, fin: 20, last: 90, seen: 9, upd: 90, mc: { w1: 0 }, rs: ['l1'] }, 'meet:w1': { at: 10, link: 'cat', upd: 10 }, 'sparkB:1': { k: 1, open: T0, rows: [1, 2, 3], upd: 60 }, 'sparkB:2': { k: 2, open: T0 + 30 * DAY, rows: [1], upd: 160 }, 'sparkP:0': { rows: [1, 2], upd: 40 }, 'cueI:1': { n: 1, planted: T0 + 3 * DAY, prac: 2, hits: 0, miss: 0, ph: 'prac', upd: 30 }, 'cup:9': { week: 9, tier: 2, parts: { words: { n: 8, ok: 7 } }, playedAt: 100, upd: 100 },
    xp: { v: 1, start: 5, sp: { m: 8, p: 8 }, sc: { s: 1, v: 1 }, revealed: { sp: 99 }, winner: { sp: 'p' }, upd: 99 }, readouts: { v: 1, deep: 12, depth: 90, s30: ['w1'], best: { longest: 40 }, upd: 99 }, milestones: { init: 1, 'secured-100': 50, upd: 50 }, plateau: { v: 1, hist: [{ n: 600, h: 5 }], log: [{ at: 1 }], upd: 99 }, wayfind: { lv: { turns: 3, extra: 0 }, hist: [[1, 1], [1, 2], [1, 3]], upd: 9 },
    'moment:m1': { id: 'm1', text: 'snow', at: 3, reps: [[4, 2]], upd: 4 }, drift: { n: 4, upd: 9 }, v11: v11({ upd: 99, pts: { v1: [40, 1], s1: [100, 5], base: [500, 4, ['z1', 'z2']] }, got: { w1: 9 }, cards: { revealed: { w1: 9 } } }) }));
  const N = brief(g({ 'story:a': { n: 1, done: 0, first: 900, last: 900, seen: 2, upd: 900, mc: { w1: 1, w2: 1 }, rs: ['l2'] }, 'meet:w1': { at: 900, scene: 's', upd: 900 }, 'sparkB:1': { k: 1, open: T0 + 40 * DAY, rows: [1], upd: 960 }, 'sparkB:2': { k: 2, open: T0 + 41 * DAY, rows: [], upd: 960 }, 'sparkB:3': { k: 3, open: T0 + 42 * DAY, rows: [], upd: 960 },
    'cueI:1': { n: 1, planted: T0 + 40 * DAY, prac: 9, hits: 5, miss: 1, ph: 'done', upd: 940 }, 'cueI:2': { n: 2, planted: T0 + 42 * DAY, prac: 3, hits: 0, miss: 0, ph: 'silent', upd: 950 }, 'sparkP:0': { rows: [1], upd: 940 }, 'cup:9': { week: 9, tier: 1, parts: { words: { n: 8, ok: 8 }, sorts: { n: 4, ok: 4 } }, playedAt: 900, upd: 900 },
    xp: { v: 1, start: 45, sp: { m: 1, p: 0 }, sc: { s: 0, v: 1 }, revealed: {}, winner: {}, upd: 900 }, readouts: { v: 1, deep: 0, depth: 1, s30: ['w9'], best: { longest: 1, deepSession: 1 }, upd: 900 }, milestones: { init: 900, upd: 900 }, plateau: { v: 1, hist: [{ n: 30, h: 1 }], log: [], upd: 900 }, wayfind: { lv: { turns: 0, extra: 1 }, hist: [[1, 9]], upd: 900 },
    'moment:m1': { id: 'm1', at: 3, reps: [[4, 2]], upd: 5 }, drift: { n: 1, upd: 900 }, v11: v11({ upd: 900, pts: { v1: [0, 900], n1: [20, 901], base: [70, 3, ['q1']] }, got: { w1: 905, w9: 906 }, cards: { revealed: { w9: 907 } } }) }));
  for (const m of [join(L, N), join(N, L)]) {
    const x = m.game, s = x['story:a'];
    assert.deepEqual([s.n, s.done, s.first, s.fin, s.last, s.seen, s.mc, s.rs.slice().sort()], [3, 2, 10, 20, 900, 9, { w1: 0, w2: 1 }, ['l1', 'l2']]);
    assert.deepEqual([x['meet:w1'].at, x['meet:w1'].link, x['meet:w1'].scene], [10, 'cat', 's']); assert.equal(x['sparkB:1'].open, T0); assert.equal(x['sparkB:2'].open, T0 + 30 * DAY); assert.equal(x['sparkP:0'].rows.length, 2);
    assert.equal(x['sparkB:3'], undefined, 'a run of the other series does not go on this one'); assert.deepEqual([x['cueI:1'].planted, x['cueI:2'].planted], [T0 + 40 * DAY, T0 + 42 * DAY], 'the series with more in it, whole');
    assert.deepEqual([x['cup:9'].tier, x['cup:9'].parts.words.ok, x['cup:9'].parts.sorts.ok, x['cup:9'].playedAt], [2, 7, 4, 100]);
    assert.deepEqual([x.xp.start, x.xp.sp.m, x.xp.revealed, x.xp.winner], [5, 8, { sp: 99 }, { sp: 'p' }]); assert.deepEqual([x.readouts.deep, x.readouts.depth, x.readouts.s30.slice().sort(), x.readouts.best], [12, 90, ['w1', 'w9'], { longest: 40, deepSession: 1 }]);
    assert.deepEqual([x.milestones.init, x.milestones['secured-100']], [1, 50]); assert.equal(x.plateau.hist[0].n, 600); assert.deepEqual(x.wayfind.lv, { turns: 3, extra: 1 }); assert.equal(x['moment:m1'].text, 'snow'); assert.equal(x.drift.n, 4);
    assert.deepEqual(x.v11.pts, { v1: [40, 1], s1: [100, 5], n1: [20, 901], base: [570, 4, x.v11.pts.base[2]] }); assert.deepEqual(x.v11.pts.base[2].slice().sort(), ['q1', 'z1', 'z2']); assert.deepEqual(x.v11.got, { w1: 9, w9: 906 }); assert.deepEqual(Object.keys(x.v11.cards.revealed).sort(), ['w1', 'w9']);
    // and again: nothing is counted twice
    assert.deepEqual(clone(SC.mergeOrigins(m, N).game), clone(x)); assert.deepEqual(clone(SC.mergeOrigins(L, m).game), clone(x));
  }
});
test('checks, documents and deletions: one side\'s runs, the practised copy of a text, what one device deleted comes back from the other', () => {
  const run = (p, n, at) => ({ p, n, at, day: 1, parts: { main: { done: at } }, void: 0, upd: at });
  const doc = (o) => Object.assign({ id: 'd1', title: 'Notes', added: 10, upd: 10, sections: 2, held: ['i1'], learnAll: false, src: 'paste' }, o);
  const L = long({ probes: { 'n2:1': run('n2', 1, T0), 'n2:2': run('n2', 2, T0 + DAY), 'ses:L1': { sid: 'L1', upd: 5 }, cfg: { a: 1, upd: 1 } }, mat: { docs: { d1: doc({ vb: ['i3'] }), d2: doc({ id: 'd2' }) } }, items: { 'mat/d1.i2#cz': Object.assign(fresh(T0), { fsrs: { S: 20, D: 5, last: T0 + 9 * DAY, reps: 6, lapses: 0 }, upd: T0 + 9 * DAY }) } });
  const N = brief({ probes: { 'n2:1': run('n2', 1, T0 + 40 * DAY), 'f1:1': run('f1', 1, T0 + 41 * DAY), 'ses:N1': { sid: 'N1', upd: 900 }, cfg: { a: 2, upd: 900 } }, mat: { docs: { d1: doc({ added: 900, upd: 900, held: ['i2'], vb: ['i4'], rest: true }) } }, tombs: { 'm:d2': T0 + 41 * DAY, 'g:x': 5 }, game: {} });
  for (const m of [join(L, N), join(N, L)]) {
    assert.deepEqual([m.probes['n2:1'].at, m.probes['n2:2'].at, m.probes['f1:1'].at, m.probes['ses:L1'].sid, m.probes['ses:N1'].sid, m.probes.cfg.a], [T0, T0 + DAY, T0 + 41 * DAY, 'L1', 'N1', 2]);
    assert.deepEqual([m.mat.docs.d1.held, m.mat.docs.d1.added, m.mat.docs.d1.vb.slice().sort()], [['i1'], 10, ['i3', 'i4']]); assert.ok(m.mat.docs.d1.upd > 900);
    assert.ok(m.mat.docs.d2, 'the text the other device still practises comes back'); assert.ok(m.tombs['m:d2'] < 0); assert.equal(m.tombs['g:x'], 5);
    assert.equal(m.items['mat/d1.i2#cz'].fsrs.S, 20);
  }
  // within one history a deletion stands: the old backup does not bring the text back
  const later = clone(L); delete later.mat.docs.d2; later.tombs = { 'm:d2': T0 + 41 * DAY }; later.sessions.push(ses('L9', 41, 10));
  const m = join(later, L); assert.equal(m.mat.docs.d2, undefined); assert.equal(m.tombs['m:d2'], T0 + 41 * DAY);
  // a check run dropped at the first join stays dropped when the same device's state comes by again
  const j = join(L, N); assert.deepEqual(Object.keys(join(j, N).probes).sort(), Object.keys(j.probes).sort());
});
test('a state that holds the other changes nothing but what it lacks', () => {
  const L = long({ items: { [KEY]: Object.assign(fresh(T0), { fsrs: { S: 3, D: 5, last: T0 + 5 * DAY, reps: 4, lapses: 2 }, upd: T0 + 5 * DAY }) }, game: { drift: { n: 2, upd: 5 } } }); L.profile.twins = { sim: 1, lag: 3, spd: 0, n: 90, upd: T0 + 5 * DAY };
  const old = clone(L); old.sessions = old.sessions.slice(0, 3); old.profile.twins = { sim: 3, lag: 9, spd: 0, n: 50, upd: T0 + 2 * DAY }; old.items[KEY].fsrs = { S: 30, D: 5, last: T0 + 2 * DAY, reps: 3, lapses: 0 }; old.items[KEY].upd = T0 + 2 * DAY; old.items['w:0002#mean'] = fresh(T0); old.game['keep:w:0003'] = { at: 5, upd: 5 };
  const m = join(L, old); // levels went down since the backup, and one record was lost
  assert.deepEqual(m.items[KEY], L.items[KEY]); assert.deepEqual(m.profile.twins, L.profile.twins); assert.ok(m.items['w:0002#mean']); assert.ok(m.game['keep:w:0003']);
  assert.deepEqual(clone(join(old, L).items[KEY]), clone(L.items[KEY]));
});
