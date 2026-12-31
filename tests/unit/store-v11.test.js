// v1.1 save fields (CONTRACTS-3 §4): settings and legacy theme values, the game block state.game.v11 (repair, merge rules
// with tombstones and unions), the codec round trip, two tabs through the store runtime, and totals derived after merges.
for (const f of ['src/core/util.js', 'src/core/store-codec.js', 'src/core/store-schema.js', 'src/core/store-join.js', 'src/core/store.js', 'src/engine/fsrs.js', 'src/engine/organic.js', 'src/engine/game.js', 'src/engine/game-board.js']) load(f);
const S = M.store, SC = M.storeSchema, C = M.storeCodec, G = M.game, DAY = 86400000;
const T0 = Date.UTC(2026, 11, 10, 9, 0, 0);
let clock = T0;
const now = () => clock;
function fakeStorage() {
  const d = {};
  return { getItem: (k) => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); }, removeItem: (k) => { delete d[k]; }, _d: d };
}
const inst = (fs, tab) => S.create({ storage: fs, session: null, version: '0.1.0', now, listen: false, tab });
const event = (fs) => ({ key: S.KEY, newValue: fs.getItem(S.KEY) });
const slot = (id, kind, from, extra) => Object.assign({ id, kind, target: 3, from, acceptedAt: from, gap: 7, scope: 'words' }, extra || {});
function v11(extra) {
  return Object.assign(SC.v11Blank(), {
    upd: T0, pts: { v1: [40, T0 - 9 * DAY], s1: [120, T0 - DAY] }, got: { 'w:0001': T0 - 3 * DAY }, tw: { 'k:h:ぬ~k:h:め': T0 - 2 * DAY },
    rare: {}, quests: { slots: [slot('back-1', 'back', T0 - DAY), slot('pair-1', 'pair', T0 - DAY)], done: [{ id: 'meet-0', kind: 'meet', at: T0 - 5 * DAY }], gone: { 'meet-0': T0 - 5 * DAY } },
    cards: { revealed: { 'w:0001': T0 - 3 * DAY } }, wrapArm: { 'b1': 'wrap' }, wrapKeys: { 'b1': [20431, ['w:0001#mean'], ''] }, wrapOut: {}, wxStart: 20431, seenTabs: T0 - DAY
  }, extra || {});
}

test('settings: v1.1 defaults; legacy theme values map to night/day; bad values fall back', () => {
  const b = SC.blank(T0, 'x', '0.1.0').profile.settings;
  assert.equal(b.theme, 'night'); assert.equal(b.sfx, 0.6); assert.equal(b.melody, true); assert.equal(b.haptics, true);
  const map = { auto: 'night', dark: 'night', light: 'day', day: 'day', night: 'night', system: 'system', neon: 'night' };
  for (const k in map) {
    const s = SC.blank(T0, 'x', '0.1.0'); s.profile.settings.theme = k;
    assert.equal(SC.migrate(JSON.parse(JSON.stringify(s)), T0).state.profile.settings.theme, map[k], k);
  }
  const s = SC.blank(T0, 'x', '0.1.0'); Object.assign(s.profile.settings, { sfx: 1.5, melody: 'yes', haptics: false });
  const st = SC.migrate(JSON.parse(JSON.stringify(s)), T0).state.profile.settings;
  assert.equal(st.sfx, 0.6); assert.equal(st.melody, true); assert.equal(st.haptics, false);
  const fs = fakeStorage(), A = inst(fs, 'aaa');
  assert.equal(A.setSettings({ theme: 'light' }), true); assert.equal(A.settings().theme, 'day');
  assert.equal(A.setSettings({ theme: 'dark', sfx: 0.2 }), true); assert.equal(A.settings().theme, 'night'); assert.equal(A.settings().sfx, 0.2);
  assert.equal(A.setSettings({ sfx: -1, melody: 3 }), false);
});

test('a v1 save loads unchanged: no game block is invented by the store, records and logs stay as they were', () => {
  const s = SC.blank(T0, 'old', '0.1.0');
  s.items['w:0001#mean'] = { fsrs: { S: 3, D: 5, last: T0, reps: 2, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: ['a'], ctxOk: ['a'], succ: [[T0, 1.2, 'a', 1500, 0]], first: T0 - DAY, seen: T0, upd: T0 };
  s.log.push({ id: 'r1-1', key: 'w:0001#mean', fac: 'mean', at: T0, correct: true });
  s.game.readouts = { v: 1, deep: 1, depth: 3.2, s30: [], best: {}, upd: T0 };
  const m = SC.migrate(JSON.parse(JSON.stringify(s)), T0 + 1).state;
  assert.equal(m.game.v11, undefined);
  assert.deepEqual(m.items, s.items); assert.deepEqual(m.log, s.log); assert.deepEqual(m.game.readouts, s.game.readouts);
});

test('repair: a damaged game block keeps what is valid, drops and counts the rest; unknown fields travel', () => {
  const bad = v11({ got: { 'w:0001': T0, 'w:0002': 'x' }, pts: { s1: [10, T0], s2: 'bad' }, quests: { slots: [slot('a', 'back', T0), { id: 'b', kind: 'nope', target: 1, from: T0 }, null], done: [{ id: 'd', at: T0 }, 5], gone: {} }, future: { x: 1 } });
  const rep = { dropped: 0 };
  const n = SC.normV11(JSON.parse(JSON.stringify(bad)), rep);
  assert.deepEqual(Object.keys(n.got), ['w:0001']); assert.deepEqual(Object.keys(n.pts), ['s1']);
  assert.deepEqual(n.quests.slots.map((x) => x.id), ['a']); assert.deepEqual(n.quests.done.map((x) => x.id), ['d']);
  assert.ok(rep.dropped >= 2); assert.deepEqual(n.future, { x: 1 });
  assert.equal(SC.normV11('nope'), null);
  // through migrate: a block that is not an object is dropped
  const s = SC.blank(T0, 'x', '0.1.0'); s.game.v11 = 7;
  assert.equal(SC.migrate(s, T0).state.game.v11, undefined);
  // the engine's empty block and the schema's blank have the same fields
  assert.deepEqual(Object.keys(G.emptyBlock()).sort(), Object.keys(SC.v11Blank()).sort());
});

test('codec round trip: the game block survives split, pack and join unchanged', () => {
  const s = SC.blank(T0, 'x', '0.1.0');
  s.game.v11 = v11();
  for (let i = 0; i < 400; i++) s.game.v11.got['w:' + String(i).padStart(4, '0')] = T0 - i * 1000;
  const parts = C.split(s), packed = {};
  for (const k in parts.parts) packed[k] = C.wrap(JSON.stringify(parts.parts[k]));
  const back = C.join(JSON.parse(JSON.stringify(parts.head)), (nm) => (nm in packed ? JSON.parse(C.unwrap(packed[nm])) : null));
  const m = SC.migrate(back, T0).state;
  assert.deepEqual(m.game.v11, SC.normV11(s.game.v11));
  assert.deepEqual(m.game.v11, s.game.v11);
});

test('merge: unions, max ledger rows, tombstoned and finished slots stay gone, one quest per kind, at most three', () => {
  const a = v11(), b = v11();
  a.got['w:0002'] = T0; b.got['w:0003'] = T0 + 5; b.got['w:0001'] = T0 - 9 * DAY; // b saw w:0001 earlier
  a.pts.s2 = [30, T0]; b.pts.s1 = [150, T0]; b.pts.s3 = [10, T0 + 9];
  a.quests.gone['pair-1'] = T0 + 1; a.quests.slots = a.quests.slots.filter((x) => x.id !== 'pair-1'); a.quests.slots.push(slot('story-2', 'story', T0 + 1, { target: 1 }));
  b.quests.slots.push(slot('back-9', 'back', T0 + 2)); // the same kind filled in another tab
  b.quests.done.push({ id: 'back-1', kind: 'back', at: T0 + 3 }); b.quests.gone['back-1'] = T0 + 3; b.quests.slots = b.quests.slots.filter((x) => x.id !== 'back-1');
  b.quests.slots.push(slot('organic-3', 'organic', T0 + 4, { target: 1 }));
  b.cards.revealed['w:0003'] = T0 + 6; b.wrapOut.b1 = [3, 2, 't']; b.look = { lantern: 'teal', sky: 'plain', roof: 'flat', upd: T0 + 7 }; b.upd = T0 + 7;
  const m = SC.mergeV11(a, b), m2 = SC.mergeV11(b, a);
  assert.deepEqual(Object.keys(m.got).sort(), ['w:0001', 'w:0002', 'w:0003']); assert.equal(m.got['w:0001'], T0 - 9 * DAY);
  assert.deepEqual(m.pts.s1, [150, T0]); assert.deepEqual(m.pts.s2, [30, T0]); assert.deepEqual(m.pts.s3, [10, T0 + 9]);
  const ids = m.quests.slots.map((x) => x.id);
  assert.ok(ids.indexOf('pair-1') < 0, 'swapped in a, stays gone'); assert.ok(ids.indexOf('back-1') < 0, 'done in b, stays gone');
  assert.ok(m.quests.slots.length <= 3); assert.equal(new Set(m.quests.slots.map((x) => x.kind)).size, m.quests.slots.length);
  assert.deepEqual(m.quests.slots.map((x) => x.id).sort(), m2.quests.slots.map((x) => x.id).sort(), 'order-independent');
  assert.ok(m.quests.done.some((d) => d.id === 'back-1')); assert.ok(m.quests.done.some((d) => d.id === 'meet-0'));
  assert.equal(m.cards.revealed['w:0003'], T0 + 6); assert.equal(m.look.lantern, 'teal');
  assert.deepEqual(m.wrapOut.b1, [3, 2, 't']); assert.equal(m.wrapKeys.b1, undefined, 'an outcome ends the pending entry');
  assert.equal(m.seenTabs, T0 - DAY);
  // totals rebuilt from the merged block, the same either way, never added twice
  const tot = (blk) => G.totals({ game: { v11: blk } }).points;
  assert.equal(tot(m), tot(m2));
  assert.equal(tot(m), 40 + 150 + 30 + 10 + 3 * 50 + 1 * 15);
  // merging a state with itself changes nothing in the totals
  assert.equal(tot(SC.mergeV11(m, m)), tot(m));
  // a fold: rows at or before the fold time leave the ledger (they count inside base)
  const f = v11(); f.pts = { v1: [5, T0], base: [500, T0 - DAY], s9: [20, T0 - 2 * DAY], s10: [20, T0] };
  const g = v11(); g.pts = { v1: [5, T0], s9: [20, T0 - 2 * DAY], s8: [7, T0 - 3 * DAY] };
  const fm = SC.mergeV11(g, f);
  assert.deepEqual(Object.keys(fm.pts).sort(), ['base', 's10', 'v1']);
  // a base that lists its folded sessions keeps a row the folding side never held (review C4)
  const f2 = v11(); f2.pts = { v1: [5, T0], base: [500, T0 - DAY, ['s7', 's9']], s10: [20, T0] };
  const g2 = v11(); g2.pts = { v1: [5, T0], s9: [20, T0 - 2 * DAY], s8: [7, T0 - 3 * DAY] };
  const fm2 = SC.mergeV11(g2, f2), fm3 = SC.mergeV11(f2, g2);
  assert.deepEqual(Object.keys(fm2.pts).sort(), ['base', 's10', 's8', 'v1']); assert.deepEqual(fm2.pts, fm3.pts);
  assert.equal(G.totals({ game: { v11: fm2 } }).points, 5 + 500 + 20 + 7 + 50 * 1 + 15 * 1);
  // a conflicting arm (an import from another install) keeps the same arm in either order (C3); wxStart: the earlier (C5)
  const x1 = v11(), x2 = v11(); x1.wrapArm.k = 'wrap'; x2.wrapArm.k = 'pause'; x1.wxStart = 20440; x2.wxStart = 20435;
  assert.equal(SC.mergeV11(x1, x2).wrapArm.k, SC.mergeV11(x2, x1).wrapArm.k);
  assert.equal(SC.mergeV11(x1, x2).wxStart, 20435); assert.equal(SC.mergeV11(x2, x1).wxStart, 20435);
  // an end mark wins over a pending entry without one
  const e1 = v11(), e2 = v11(); e1.wrapKeys.b1 = [20431, ['w:0001#mean'], '']; e2.wrapKeys.b1 = [20431, ['w:0001#mean'], 's'];
  assert.equal(SC.mergeV11(e1, e2).wrapKeys.b1[2], 's'); assert.equal(SC.mergeV11(e2, e1).wrapKeys.b1[2], 's');
});

test('two tabs through the store: game fields merge by their rules after storage events and saves', () => {
  const fs = fakeStorage(), A = inst(fs, 'aaa'), B = inst(fs, 'bbb');
  clock = T0 + 1; G.block(A.state); A.state.game.v11.got['w:0010'] = clock; A.state.game.v11.pts.sA = [60, clock]; A.save('x');
  B.onStorage(event(fs));
  assert.equal(B.state.game.v11.got['w:0010'], T0 + 1);
  clock = T0 + 2; B.state.game.v11.got['w:0020'] = clock; B.state.game.v11.tw['e1'] = clock;
  G.quests.fill(B.state, { stories: [] }, clock); // nothing needed yet: no slots, no crash
  B.save('x');
  // A misses the event and writes again: its save merges B's fields first
  clock = T0 + 3; A.state.game.v11.got['w:0030'] = clock; A.save('x');
  const final = S.readFrom(fs), gv = SC.migrate(final, clock).state.game.v11;
  assert.deepEqual(Object.keys(gv.got).sort(), ['w:0010', 'w:0020', 'w:0030']);
  assert.equal(gv.tw.e1, T0 + 2); assert.deepEqual(gv.pts.sA, [60, T0 + 1]);
  assert.equal(G.totals(A.state).points, 60 + 3 * 50 + 15);
  // an import of an older backup cannot take the union back
  const old = JSON.parse(A.exportText()); delete old.game.v11.got['w:0030'];
  A.importText(JSON.stringify(old));
  assert.ok(A.state.game.v11.got['w:0030'] != null);
});
