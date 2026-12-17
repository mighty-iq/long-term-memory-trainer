// The game layer across districts (src/engine/game.js, v2.0; CONTRACTS-5 §0, §2): one ledger and one level; a recall
// after a gap pays in every district by the same rule; the first time something comes back by itself pays once
// (a Shelf idea, a Word for word passage known cold, a Piece known by heart); memory checks, the Cup, self-grades and
// flags pay nothing; the answer's points (wraps) equal its ledger row; events notify and never pay.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/organic.js', 'src/engine/track.js',
  'src/core/store-schema.js', 'src/engine/shelf-forms.js', 'src/engine/shelf.js', 'src/engine/game.js', 'src/engine/game-board.js']) load(f);
const G = M.game, S = M.shelf, DAY = 86400000, T0 = Date.UTC(2026, 11, 1, 9);
const fresh = () => ({ items: {}, log: [], sessions: [], profile: { id: 'p1', settings: { retention: 0.85 } }, game: {}, mat: { docs: {} } });
let n = 0;
// One answer the way the runner and the plan make it: snapshot, the engine's record (a function that writes the record),
// the plan's log row, then tier and commit. Returns { pts, tier }.
function answer(state, t, res, write, row) {
  const before = G.snapshot(t, state);
  write();
  state.log.push(Object.assign({ id: (t.sid || 'sA') + '-' + (++n), ex: t.ex, seg: t.seg, key: t.key, fac: t.facet || null, fmt: t.fmt || null,
    correct: !!res.correct, near: false, rtMs: res.rtMs == null ? null : res.rtMs, hint: !!res.hint, at: res.at }, row || {}));
  return { tier: G.tier(t, res, before), pts: G.commit(t, res, before) };
}
// a Shelf idea record answered overtly (the Shelf's own record function) or self-graded
const MKEY = 'mat/d1.i1#cz';
function shelfOvert(state, at, ok, hint, form, sid) {
  const t = { ex: 'shelf', seg: 'shelf', key: MKEY, fmt: 'choice', form: form || 'cz', wid: 'w' + at, sid };
  const res = { correct: ok, hint: !!hint, rtMs: 3000, at };
  return answer(state, t, res, () => { const r = state.items[MKEY] || (state.items[MKEY] = S.newRec(at)); S.overt(r, t, res, at, 0); }, { x: { form: t.form, pr: 0, self: 0 } });
}
function shelfSelf(state, at, sid) {
  const t = { ex: 'shelf', seg: 'shelf', key: MKEY, fmt: 'self', form: 'rc', wid: 'rc:s', sid, skipFeedback: true };
  const res = { correct: true, at, skipFeedback: true };
  return answer(state, t, res, () => { const r = state.items[MKEY] || (state.items[MKEY] = S.newRec(at)); S.selfGraded(r, 'yes', 'rc:s', 'rc', at, 0); }, { ns: 1, x: { self: 1 } });
}
// a Word for word row for passage key (the record is written by the caller's function)
const VKEY = 'wfw/l1#vb';
function wfwRow(state, at, x, ok, write, sid) {
  const t = { ex: 'wfw', seg: 'wfw', key: VKEY, fmt: 'wfw', sid, skipFeedback: true };
  const res = { correct: ok, at, skipFeedback: true, x };
  return answer(state, t, res, write || (() => { state.items[VKEY] = state.items[VKEY] || { first: at, seen: at, upd: at, cue: 3, h: [], cold: [] }; }), { ns: 1, x });
}
const sumLedger = (state) => { const lp = G.logPoints(state); let s = 0; for (const k in lp) s += lp[k].pts; return s; };

test('the Shelf: an app-scored recall after a gap pays like a Japanese one; a hint, a memory check or the Cup pays nothing', () => {
  const st = fresh();
  let a = shelfOvert(st, T0, true, false, 'cz', 's1');
  assert.equal(a.pts, 0, 'the first answer bridges no gap');
  a = shelfOvert(st, T0 + 3 * DAY, true, false, 'rv', 's2');
  assert.equal(a.pts, G.gapPoints(3)); assert.equal(sumLedger(st), G.gapPoints(3), 'the ledger row agrees with the answer');
  a = shelfOvert(st, T0 + 7 * DAY, true, true, 'nx', 's3');
  assert.equal(a.pts, 0, 'a success with a hint pays nothing'); assert.equal(sumLedger(st), G.gapPoints(3));
  // a memory check row (x.pr) and a Cup row (fixed) never pay, even when they match a success row
  const e = Object.assign({}, st.log[1], { x: { pr: 7 } }), f = Object.assign({}, st.log[1], { fixed: 1 });
  assert.equal(G.districtRow(e, st.items, T0), null); assert.equal(G.districtRow(f, st.items, T0), null);
});

test('the Shelf: a self-graded answer earns nothing until an overt answer confirms the idea', () => {
  const st = fresh();
  shelfOvert(st, T0, true, false, 'cz', 's1');
  const s = shelfSelf(st, T0 + 2 * DAY, 's2');
  assert.equal(s.pts, 0); assert.equal(s.tier, 0, 'no pop for a self-grade (the runner skips its feedback; the engine says 0 too)');
  assert.equal(sumLedger(st), 0, 'no ledger points for a self-grade');
  const o = shelfOvert(st, T0 + 5 * DAY, true, false, 'rv', 's3');
  assert.ok(o.pts > 0, 'the overt answer that confirms it pays'); assert.equal(sumLedger(st), o.pts);
});

test('the Shelf: an idea that comes back by itself pays 50 once, through the Shelf rule, and lands in got under its item id', () => {
  const st = fresh();
  const days = [0, 2, 5, 13, 21], forms = ['cz', 'rv', 'nx', 'rg', 'or'];
  let tiers = [];
  days.forEach((d, i) => { tiers.push(shelfOvert(st, T0 + d * DAY, true, false, forms[i], 's' + i).tier); });
  const id = 'mat/d1.i1', v = G.view(st);
  assert.ok(S.organic(st.items[MKEY]).organic, 'the fixture idea meets the Shelf rule');
  assert.ok(v.got[id] != null, 'got holds the idea'); assert.equal(tiers.filter((x) => x === 4).length, 1, 'one tier-4 pop, at the answer that made it');
  G.sync(st, T0 + 30 * DAY, {});
  const t = G.totals(st);
  assert.equal(t.byTrack.mat, 1); assert.equal(t.points, sumLedger(st) + G.params.organicPts, 'points = ledger + 50 for the first time');
  G.sync(st, T0 + 31 * DAY, {});
  assert.equal(G.totals(st).points, sumLedger(st) + G.params.organicPts, 'sync adds nothing twice');
});

test('flags pay nothing and are reversible: points are the same before, during and after a flag', () => {
  const st = fresh();
  [0, 3, 8].forEach((d, i) => shelfOvert(st, T0 + d * DAY, true, false, ['cz', 'rv', 'nx'][i], 'f' + i));
  G.sync(st, T0 + 9 * DAY, {});
  const p0 = G.totals(st).points;
  S.flag(st, MKEY, 'w' + T0, true, T0 + 9 * DAY);
  G.sync(st, T0 + 9 * DAY, {});
  assert.equal(G.totals(st).points, p0, 'a flag pays nothing');
  S.flag(st, MKEY, 'w' + T0, false, T0 + 9 * DAY);
  G.sync(st, T0 + 9 * DAY, {});
  assert.equal(G.totals(st).points, p0, 'taking it back changes nothing');
});

test('Word for word: a line told back exactly after a gap pays by the gap; tiles, saying aloud, suggestions, held-out lines and the Cup pay nothing', () => {
  const ok = { st: 'review', md: 'type', cu: 4, sg: 0, hn: 0, sh: 100 };
  const cases = [
    [{ md: 'type', cu: 4 }, true], [{ md: 'type', cu: 3 }, true], [{ md: 'letters', cu: 2 }, true],
    [{ md: 'type', cu: 2 }, false], [{ md: 'tiles', cu: 1 }, false], [{ md: 'say', cu: 4 }, false], [{ sg: 1 }, false],
    [{ st: 'held7' }, false], [{ st: 'held' }, false]
  ];
  for (const [patch, pays] of cases) {
    const st = fresh();
    wfwRow(st, T0, Object.assign({}, ok, { st: 'new' }), true, null, 'w0');
    const a = wfwRow(st, T0 + 2 * DAY, Object.assign({}, ok, patch), true, null, 'w1');
    assert.equal(a.pts, pays ? G.gapPoints(2) : 0, JSON.stringify(patch));
    assert.equal(sumLedger(st), a.pts, 'ledger agrees: ' + JSON.stringify(patch));
  }
  // not exact on the first try, or a second attempt the same day: nothing
  const st = fresh();
  wfwRow(st, T0, Object.assign({}, ok, { st: 'new' }), true, null, 'w0');
  assert.equal(wfwRow(st, T0 + DAY, ok, false, null, 'w1').pts, 0);
  assert.equal(wfwRow(st, T0 + DAY + 600000, ok, true, null, 'w1').pts, 0, 'ten minutes after the last exposure is no gap');
  // a Cup row (fixed) never pays
  const e = Object.assign({}, st.log[st.log.length - 1], { fixed: 1 });
  assert.equal(G.districtRow(e, st.items, T0), null);
});

test('Word for word: a passage known cold pays 50 once (its record key in got) with the biggest pop; a Piece known by heart adds 50', () => {
  const st = fresh(), ok = { st: 'cold', md: 'type', cu: 4, sg: 0, hn: 0, sh: 100 };
  wfwRow(st, T0, Object.assign({}, ok, { st: 'new' }), true, null, 'w0');
  const a = wfwRow(st, T0 + 9 * DAY, ok, true, () => { st.items[VKEY].known = T0 + 9 * DAY; }, 'w1');
  assert.equal(a.tier, 4); assert.equal(a.pts, G.gapPoints(9) + G.params.organicPts);
  assert.equal(G.view(st).got[VKEY], T0 + 9 * DAY);
  st.profile.wfw = { pieces: { p1: { at: T0, done: T0 + 20 * DAY }, p2: { at: T0 } } };
  const r = G.sync(st, T0 + 21 * DAY, {});
  assert.deepEqual(r.got, ['wfw/piece:p1'], 'the passage was already in got (commit), the Piece comes with sync');
  const t = G.totals(st);
  assert.equal(t.byTrack.wfw, 2); assert.equal(t.points, sumLedger(st) + 2 * G.params.organicPts);
  const f = G.firsts(st, T0 + 5 * DAY);
  assert.deepEqual([f.total, f.wfw.lines, f.wfw.pieces, f.mat.ideas], [2, 1, 1, 0]);
  // a passage known cold found by sync (another tab, an import) lands once too
  const st2 = fresh(); st2.items['s:x1#vb'] = { first: T0, known: T0 + 10 * DAY, cold: [] };
  assert.deepEqual(G.sync(st2, T0 + 11 * DAY, {}).got, ['s:x1#vb']);
  assert.equal(G.rowOf('s:x1#vb'), 'wfw', 'a Japanese passage counts for Word for word');
  assert.equal(G.sync(st2, T0 + 12 * DAY, {}).got.length, 0);
});

test('events notify listeners, never pay, and a listener error never reaches the caller', () => {
  const st = fresh(), seen = [];
  const off = G.on((e) => seen.push(e.type));
  G.on(() => { throw new Error('listener bug'); });
  assert.equal(G.event({ type: 'vb-cold', track: 'wfw', id: 'wfw/l1' }), true);
  assert.equal(G.event({ track: 'x' }), false, 'an event needs a type');
  off();
  G.event({ type: 'piece-known', track: 'wfw', id: 'p1' });
  assert.deepEqual(seen, ['vb-cold']);
  assert.equal(G.recent().slice(-1)[0].type, 'piece-known');
  assert.equal(G.totals(st).points, 0, 'events never add points');
  for (let i = 0; i < 60; i++) G.event({ type: 'idea-organic', id: 'x' + i });
  assert.equal(G.recent().length, G.params.eventKeep);
});
