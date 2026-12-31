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

// ---------- v2.1: the lines of a rehearsal ----------
const L = G.params.line, DAYS = 86400;
// one answer of a rehearsal the way the plan logs it; o: st step, md way, gp gap in seconds, of words, sz size, ok …
function told(st, at, o, sid) {
  const x = Object.assign({ st: 'over', md: 'type', cu: 4, ok: 1, sh: 100, of: 10, hw: 0, ht: 0, pr: 0, gp: DAYS, sg: 0, sz: 10 }, o);
  return wfwRow(st, at, x, !!x.ok, o.known ? () => { st.items[VKEY].known = at; } : null, sid || 'r' + at);
}
const pay = (st, words, w, half) => Math.round(L.scale * L.ten[st] * words / 10 * (w || 1) * (half ? L.part : 1));

test('a line pays words × distance × weight, once for each station, and the ledger agrees with every answer', () => {
  const st = fresh(), M10 = 600000; let sum = 0, at = T0;
  const step = (o, want, msg) => { const a = told(st, at, o); assert.equal(a.pts, want, msg); sum += a.pts; assert.equal(sumLedger(st), sum, 'the ledger after: ' + msg); return a; };
  step({ st: 'minute', gp: 60 }, pay(1, 10), 'a minute'); at += M10;
  step({ st: 'last', gp: 400 }, pay(2, 10), 'five minutes'); at += DAY;
  step({ st: 'over', gp: DAYS }, pay(3, 10), 'overnight'); at += 3 * DAY;
  step({ st: 'three', gp: 3 * DAYS, ok: 0 }, 0, 'a miss costs nothing'); at += DAY;
  step({ st: 'over', gp: DAYS }, 0, 'overnight again pays nothing: once for each station'); at += 3 * DAY;
  step({ st: 'three', gp: 3 * DAYS }, pay(4, 10), 'three days'); at += 7 * DAY;
  assert.equal(step({ st: 'week', gp: 7 * DAYS }, pay(5, 10), 'a week').tier, 2); at += 7 * DAY;
  const c = told(st, at, { st: 'cold', gp: 7 * DAYS, known: true }); assert.equal(c.pts, pay(6, 10) + G.params.organicPts, 'known cold, and the first time it comes back by itself'); assert.equal(c.tier, 4); at += 21 * DAY;
  assert.equal(told(st, at, { st: 'far', gp: 21 * DAYS }).tier, 3); at += 42 * DAY;
  assert.equal(told(st, at, { st: 'far', gp: 42 * DAYS }).pts, 0, 'the longest station pays once too');
  assert.equal(sumLedger(st), [1, 2, 3, 4, 5, 6, 7].reduce((a, k) => a + pay(k, 10), 0));
});
test('staying away longer pays the planned station; the weight is one to four marks; steep in distance', () => {
  assert.equal(told(fresh(), T0, { st: 'over', gp: 30 * DAYS }).pts, pay(3, 10), 'asked for overnight, away for a month');
  assert.equal(told(fresh(), T0, { st: 'open', gp: 30 * DAYS }).pts, pay(3, 10), 'the line taken along: its next station');
  const s = fresh(); told(s, T0, { st: 'over' }); told(s, T0 + 3 * DAY, { st: 'three', gp: 3 * DAYS }); assert.equal(told(s, T0 + 20 * DAY, { st: 'twin7', gp: 17 * DAYS }).pts, pay(5, 10));
  assert.deepEqual([10, 11, 16, 21].map((sz) => told(fresh(), T0, { sz, of: 14 }).pts), [1, 1.25, 1.5, 2].map((w) => pay(3, 14, w)));
  for (let k = 1; k < L.ten.length - 1; k++) assert.ok(L.ten[k + 1] > L.ten[k]);
});
test('a check by himself and tiles pay half and never more than three days; first letters up to a week; suggestions, prompts and held-out lines', () => {
  for (const md of ['quick', 'tiles']) { assert.equal(told(fresh(), T0, { st: 'three', gp: 3 * DAYS, md }).pts, pay(4, 10, 1, true)); assert.equal(told(fresh(), T0, { st: 'week', gp: 7 * DAYS, md }).pts, pay(4, 10, 1, true)); }
  assert.equal(told(fresh(), T0, { st: 'week', gp: 7 * DAYS, md: 'letters' }).pts, pay(5, 10)); assert.equal(told(fresh(), T0, { st: 'far', gp: 21 * DAYS, md: 'letters' }).pts, pay(5, 10));
  assert.equal(told(fresh(), T0, { st: 'week', gp: 7 * DAYS, sg: 1 }).pts, pay(4, 10, 1, true), 'words the keyboard filled in are no proof');
  assert.equal(told(fresh(), T0, { ok: 0, pr: 1 }).pts, 0, 'a given word: not right, nothing lost');
  for (const x of ['held', 'held7']) assert.equal(told(fresh(), T0, { st: x, gp: 60 }).pts, 0, 'a memory check pays nothing');
  const st = fresh(); told(st, T0, {}); const e = Object.assign({}, st.log[0], { fixed: 1 }); assert.equal(G.linePay(e, {}, { paid: {}, top: 0 }), null, 'nor does the Cup');
});
test('one session of the log gives the same points alone as with the others (a station paid in an earlier session)', () => {
  const st = fresh(); told(st, T0, { st: 'over' }, 'a1'); told(st, T0 + 2 * DAY, { st: 'over' }, 'a2'); told(st, T0 + 5 * DAY, { st: 'three', gp: 3 * DAYS }, 'a3');
  assert.deepEqual(['a1', 'a2', 'a3'].map((s) => G.sessionPoints(st, s)), [pay(3, 10), 0, pay(4, 10)]);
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

// ---------- quests and cards across districts ----------
if (!M.track.get('wfw')) M.track.register({ id: 'wfw', kind: 'practice', title: 'Word for word', content: () => ({}), index: () => ({ byId: {} }), teach: { nextBatch: () => [] },
  facets: { of: () => ['vb'], canOpen: () => true }, build: () => null, check: () => ({ ok: true }) });
const Q = G.quests;
// a save with Japanese words met, Word for word lines and a Shelf source, following the given districts
function multi(follow) {
  const st = fresh(), now = T0 + 20 * DAY;
  st.profile.tracks = {};
  for (const id of follow) st.profile.tracks[id] = { id, added: T0 + follow.indexOf(id), active: true, upd: 0 };
  for (let i = 0; i < 8; i++) st.items['w:00' + i + '#mean'] = { first: T0, seen: T0 + 2 * DAY, fsrs: { S: 2, D: 5, last: T0 + 2 * DAY, reps: 2 }, succ: [[T0 + DAY, 1, 'a'], [T0 + 2 * DAY, 1, 'b']], ctxOk: ['a', 'b'] };
  for (let i = 0; i < 4; i++) st.items['wfw/l' + i + '#vb'] = { first: T0 + i * DAY, seen: T0 + 10 * DAY, cue: 3, h: [[T0 + i * DAY, 80, 'type', 3, 'yuki', 0, 'new']], cold: i === 0 ? [[T0 + 9 * DAY, 'ken']] : [], lastExp: T0 + 10 * DAY };
  st.mat.docs.d1 = { id: 'd1', title: 'Cells', added: T0, upd: T0, sections: 2, held: [], learnAll: false, src: 'paste' };
  for (let i = 0; i < 6; i++) st.items['mat/d1.i' + i + '#cz'] = Object.assign(S.newRec(T0), { seen: T0 + 3 * DAY, succ: [[T0 + DAY, 1, 'cz', 3000, 0], [T0 + 3 * DAY, 2, 'rv', 3000, 0]], ctxOk: ['cz', 'rv'], fsrs: { S: 3, D: 5, last: T0 + 3 * DAY, reps: 2 } });
  return { st, now };
}

test('quests: a save that follows Japanese alone gets exactly the offers it got before districts', () => {
  const { st, now } = multi(['ja']);
  const withTracks = Q.needs(st, {}, now, []);
  delete st.profile.tracks;
  assert.deepEqual(Q.needs(st, {}, now, []), withTracks);
  assert.ok(Object.keys(withTracks).every((k) => ['words', 'kana', undefined].indexOf(withTracks[k].scope) >= 0), 'Japanese scopes only');
});

test('quests: every followed district offers quests, the board spreads its kinds over districts, and a resting district\'s quest stays', () => {
  const { st, now } = multi(['ja', 'wfw', 'mat']);
  const dn = Q.districtNeeds(st, now);
  assert.ok(dn.wfw.organic && dn.wfw.carry && !dn.wfw.back && !dn.wfw.meet, 'a save of v2.0 is offered lines known cold and the last call; telling back and learning lines are what a rehearsal is');
  assert.ok(!dn.wfw.open && !dn.wfw.hard, 'the pocket and the hard words come after the first rehearsal');
  const s2 = JSON.parse(JSON.stringify(st)); Object.assign(s2.items['wfw/l1#vb'], { st: 2, h: [[now, 100, 'type', 4, 'last', 0, 'last', 1]] });
  assert.ok(Q.districtNeeds(s2, now).wfw.open && Q.districtNeeds(s2, now).wfw.hard);
  assert.ok(dn.mat.back && dn.mat.organic && dn.mat.meet, 'the Shelf offers all three kinds');
  const added = Q.fill(st, {}, now);
  const tracks = new Set(added.map((q) => Q.trackOf(q)));
  assert.equal(added.length, G.params.slots); assert.ok(tracks.size >= 2, 'the board holds quests from more than one district: ' + [...tracks]);
  const kinds = added.map((q) => q.kind); assert.equal(new Set(kinds).size, kinds.length, 'one quest per kind (the save merge keeps one per kind)');
  // rest Word for word: its quest stays on the board and says so; no new Word for word quest is offered
  st.profile.tracks.wfw.active = false;
  const l = Q.list(st);
  assert.equal(l.length, G.params.slots, 'quests never expire');
  l.forEach((q) => assert.equal(q.resting, q.track === 'wfw'));
  assert.ok(!Object.keys(Q.districtNeeds(st, now).wfw).length);
  l.forEach((q) => assert.ok(q.text && q.why, 'every quest has words and a reason'));
});

test('quests: district progress comes from durable records (lines told back, lines known cold, ideas recalled and organic, new lines and ideas)', () => {
  const { st, now } = multi(['ja', 'wfw', 'mat']);
  const at = now + DAY, from = now;
  const q = (kind, scope, extra) => Object.assign({ id: kind + scope, kind, scope, target: 3, from, acceptedAt: from }, extra || {});
  // a line told back exactly, typed with no cue, two days after its previous attempt; a tiles attempt does not count
  st.items['wfw/l1#vb'].h.push([at, 100, 'type', 4, 'mika', 0, 'review']);
  st.items['wfw/l2#vb'].h.push([at, 100, 'tiles', 1, 'mika', 0, 'review']);
  assert.equal(Q.progress(st, q('back', 'lines', { gap: 1 })), 1);
  st.items['wfw/l9#vb'] = { first: at, seen: at, cue: 3, h: [], cold: [] };
  assert.equal(Q.progress(st, q('meet', 'lines')), 1);
  G.block(st).got['wfw/l0#vb'] = at;
  assert.equal(Q.progress(st, q('organic', 'lines')), 1);
  // an idea recalled after 3+ days without a hint; one with a hint does not count
  st.items['mat/d1.i0#cz'].succ.push([at, 4, 'nx', 3000, 0]);
  st.items['mat/d1.i1#cz'].succ.push([at, 4, 'nx', 3000, 1]);
  assert.equal(Q.progress(st, q('back', 'ideas', { gap: 3 })), 1);
  G.block(st).got['mat/d1.i2'] = at;
  assert.equal(Q.progress(st, q('organic', 'ideas')), 1);
  st.items['mat/d1.i9#cz'] = S.newRec(at);
  assert.equal(Q.progress(st, q('meet', 'ideas')), 1);
});

test('quests of a rehearsal: two lines to the last call, every hard word in one line, the line taken along', () => {
  const { st, now } = multi(['wfw']), at = now + 1000;
  const q = (kind, target) => ({ id: kind, kind, scope: 'lines', target: target || 1, from: now, acceptedAt: now });
  const h = (i, step, ok, md) => st.items['wfw/l' + i + '#vb'].h.push([at, ok ? 100 : 80, md || 'letters', 4, step, 0, step, ok]);
  h(0, 'last', 1); h(0, 'last', 1); h(1, 'last', 0); h(2, 'minute', 1);
  assert.equal(Q.progress(st, q('carry', 2)), 1, 'a line counts once; a miss and an earlier recall do not count');
  h(3, 'last', 1, 'quick'); assert.equal(Q.progress(st, q('carry', 2)), 2);
  assert.equal(Q.progress(st, q('open')), 0); h(1, 'open', 0); assert.equal(Q.progress(st, q('open')), 0); h(2, 'open', 1); assert.equal(Q.progress(st, q('open')), 1);
  const row = (x, t) => st.log.push({ id: 'r-' + (++n), ex: 'wfw', seg: 'wfw', key: 'wfw/l0#vb', at: t || at, fmt: 'wfw', x: Object.assign({ st: 'over', md: 'type', gp: 9e4, ht: 3, hw: 3, pr: 0, sg: 0 }, x) });
  row({ hw: 2 }); row({ pr: 1 }); row({ sg: 1 }); row({ md: 'quick' }); row({ ht: 1, hw: 1 }); row({}, now - 5);
  assert.equal(Q.progress(st, q('hard')), 0, 'a word missed or given, a suggestion, a check by himself, a line with one hard word, an older answer: none counts');
  row({}); assert.equal(Q.progress(st, q('hard')), 1);
  for (const k of ['carry', 'hard', 'open']) { const x = q(k, k === 'carry' ? 2 : 1); assert.ok(Q.text(x) && Q.whyOf(x) && !/\d+ (due|days in a row)|streak/.test(Q.text(x) + Q.whyOf(x)), k); }
});

test('cards: a line card per passage known cold, a gold Piece card per Piece known by heart, an idea card per Shelf idea; the finale reveals words only', () => {
  const { st } = multi(['ja', 'wfw', 'mat']);
  const v = G.block(st);
  v.got['w:000'] = T0 + 5 * DAY; v.got['wfw/l0#vb'] = T0 + 6 * DAY; v.got['wfw/piece:p1'] = T0 + 7 * DAY; v.got['mat/d1.i0'] = T0 + 8 * DAY; v.got['mat/gone.i0'] = T0 + 9 * DAY;
  const list = G.cards.list(st, { words: [{ id: 'w:000', lemma: '本', kana: 'ほん', gloss: ['book'] }], sents: [] }, { ideaText: (d, i) => (d === 'd1' ? 'Cells divide.' : null) });
  const by = {}; list.forEach((c) => { by[c.kind] = (by[c.kind] || []).concat([c]); });
  assert.deepEqual(Object.keys(by).sort(), ['idea', 'line', 'piece', 'word']);
  assert.equal(by.piece[0].finish, 'gold'); assert.equal(by.line[0].scenes, 1, 'told cold to one listener');
  const idea = by.idea.find((c) => c.doc === 'd1'), gone = by.idea.find((c) => c.doc === 'gone');
  assert.equal(idea.text, 'Cells divide.'); assert.equal(idea.title, 'Cells');
  assert.ok(gone && gone.gone && gone.text === null, 'a card from a removed source stays (never lost), without its text');
  const rv = G.cards.toReveal(st, { words: [], sents: [] }, 0, 5);
  assert.ok(rv.length >= 1 && rv.every((c) => c.kind === 'word'));
});

test('a Shelf idea learned word for word counts for the Shelf: an idea card, an idea quest, never a Word for word line', () => {
  const { st } = multi(['ja', 'wfw', 'mat']);
  st.items['mat/d1.i7#vb'] = { first: T0, known: T0 + 12 * DAY, cold: [[T0 + 12 * DAY, 'ken']] };
  const r = G.sync(st, T0 + 13 * DAY, {});
  assert.deepEqual(r.got, ['mat/d1.i7#vb']);
  const c = G.cards.list(st, { words: [], sents: [] }).find((x) => x.id === 'mat/d1.i7#vb');
  assert.equal(c.kind, 'idea'); assert.equal(c.exact, true); assert.equal(c.title, 'Cells');
  assert.equal(G.firsts(st, T0).mat.ideas, 1); assert.equal(G.firsts(st, T0).wfw.lines, 0);
  const q = (kind, scope) => ({ id: kind + scope, kind, scope, target: 3, from: T0, acceptedAt: T0 });
  assert.equal(Q.progress(st, q('organic', 'ideas')), 1); assert.equal(Q.progress(st, q('organic', 'lines')), 0);
});

test('the noun of a block follows its district (block wraps and moments): words, kana, ideas, lines', () => {
  assert.deepEqual(G.nounOf(['w:0001#mean', 'w:0002#form', 'k:h:あ#kana']), ['word', 'words']);
  assert.deepEqual(G.nounOf(['k:h:あ#kana']), ['kana', 'kana']);
  assert.deepEqual(G.nounOf(['mat/d1.i1#cz', 'mat/d1.i2#rv']), ['idea', 'ideas']);
  assert.deepEqual(G.nounOf(['wfw/l1#vb', 's:x#vb']), ['line', 'lines']);
  assert.deepEqual(G.nounOf([]), ['word', 'words']);
  const st = fresh();
  st.items['wfw/l1#vb'] = { first: T0, known: T0 + 9 * DAY };
  assert.equal(G.organicNow(st, 'wfw/l1#vb'), true); assert.equal(G.organicNow(st, 'mat/x.y#cz'), false);
});
