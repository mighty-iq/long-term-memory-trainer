// The town (districts, buildings, floors, roots, ready marks, residents), readouts that never reset, milestones once.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/organic.js', 'src/engine/intake.js', 'src/engine/town.js', 'src/engine/readouts.js', 'tests/sim/fixture.js', 'src/engine/match.js']) load(f);
const DAY = 86400000, T0 = Date.UTC(2026, 6, 1, 12, 0, 0);
const content = M.fixture.content({ words: 120, seed: 12 });
const organicRec = (S, last) => ({ fsrs: { S, D: 5, last, reps: 5, lapses: 0 }, succ: [[last - 20 * DAY, 8, 'a', 1200, 0], [last - 10 * DAY, 10, 'b', 1100, 0], [last, 9, 'c', 1000, 0]], ctxOk: ['a', 'b', 'c'], first: last - 40 * DAY, upd: last });
const plainRec = (S, last) => ({ fsrs: { S, D: 5, last, reps: 2, lapses: 0 }, succ: [[last, 1, 'a', 3000, 0]], ctxOk: ['a'], first: last - 2 * DAY, upd: last });

test('layout: every word and every sounding kana in exactly one building of at most 10; districts are the places', () => {
  const L = M.town.layout(content), seen = {};
  for (const d of L.districts) for (const b of d.buildings) { assert.ok(b.ids.length >= 1 && b.ids.length <= 10); for (const id of b.ids) { assert.ok(!seen[id], 'twice ' + id); seen[id] = 1; } }
  for (const w of content.words) assert.ok(seen[w.id], 'missing ' + w.id);
  for (const k of content.kana) if (k.audio) assert.ok(seen[k.id], 'missing ' + k.id);
  assert.equal(L.districts[0].id, 'kana');
  assert.ok(L.districts.slice(1).every((d) => d.id.indexOf('pl:') === 0 && content.places.some((p) => 'pl:' + p.id === d.id)));
});
test('build: floors from median stability, roots only when all met and 80% organic, ready below the target, surveyed, residents', () => {
  const L = M.town.layout(content), d = L.districts[1], b0 = d.buildings[0], b1 = d.buildings[1] || d.buildings[0];
  const st = { items: {} };
  b0.ids.forEach((id, i) => { st.items[id + '#mean'] = i < b0.ids.length - 1 || b0.ids.length === 1 ? organicRec(31, T0 - DAY) : organicRec(31, T0 - DAY); });
  st.items[b1.ids[0] + '#mean'] = plainRec(7, T0 - 30 * DAY); // long overdue: ready for a deep recall
  const t = M.town.build(st, content, T0, { retention: 0.85 });
  const D = t.districts.find((x) => x.id === d.id), B0 = D.buildings[0];
  assert.ok(D.surveyed); assert.equal(B0.met, b0.ids.length); assert.equal(B0.floors, 5); assert.ok(B0.rooted, 'all met and organic');
  if (b1 !== b0) { const B1 = D.buildings[1]; assert.equal(B1.met, 1); assert.equal(B1.floors, 3); assert.ok(!B1.rooted); assert.equal(B1.ready, 1); }
  assert.ok(t.districts.filter((x) => x.id !== d.id).every((x) => !x.surveyed || x.met > 0));
  assert.equal(t.totals.rooted, 1);
  const who = new Set(); for (const id of b0.ids.concat(b1.ids.slice(0, 1))) { const w = content.words.find((x) => x.id === id); for (const sid of w.sents.slice(0, 2)) who.add(content.sents.find((s) => s.id === sid).who); }
  assert.deepEqual(t.residents.filter((r) => r.met).map((r) => r.id).sort(), [...who].sort());
  st.items[b0.ids[0] + '#mean'] = plainRec(31, T0 - DAY);
  if (b0.ids.length >= 5) assert.ok(M.town.build(st, content, T0, {}).districts.find((x) => x.id === d.id).buildings[0].rooted === (b0.ids.length - 1 >= 0.8 * b0.ids.length));
});
test('readouts: deep recalls (21+ days), 30-day survivors (distinct), depth; counters only ever go up; bests and milestones once', () => {
  const st = { items: {}, log: [], game: {} };
  const mk = (n, gap, i) => { const key = 'w:' + String(i).padStart(4, '0') + '#mean', at = T0 + i * 1000; st.items[key] = { fsrs: { S: 40, D: 5, last: at, reps: 5, lapses: 0 }, succ: [[at, gap, 'c', 1500, 0]], d: 1 }; st.log.push({ id: n + '-' + i, key, fac: 'mean', fmt: 'choice4', correct: true, at }); };
  mk('s1', 25, 1); mk('s1', 35, 2); mk('s1', 3, 3); mk('s1', 0.5, 4);
  const a = M.readouts.afterSession(st, 's1', T0 + DAY);
  assert.equal(a.deep, 2); assert.equal(a.survivors, 1); assert.ok(a.depth > 0);
  const g1 = JSON.parse(JSON.stringify(st.game.readouts));
  st.log = []; mk('s2', 40, 2); mk('s2', 2, 5);
  const b = M.readouts.afterSession(st, 's2', T0 + 2 * DAY);
  assert.equal(b.survivors, 0, 'an item survives once');
  assert.ok(st.game.readouts.deep >= g1.deep && st.game.readouts.depth >= g1.depth && st.game.readouts.s30.length >= g1.s30.length);
  assert.ok(b.bests.some((x) => x.k === 'longest' && x.v === 40 && x.was === 35));
  const r = M.readouts.compute(st, T0 + 2 * DAY, 0);
  assert.equal(r.deep, 3); assert.equal(r.survivors, 1); assert.equal(r.best.longest, 40);
  const m1 = M.readouts.milestones(st, { now: T0, secured: 120, rooted: 1, deep: 3, bests: b.bests, surveyed: [{ id: 'pl:cafe', name: 'Cafe' }] });
  assert.deepEqual(m1.filter((x) => x.id.indexOf('pb:') < 0).map((x) => x.id).sort(), ['first-deep', 'first-root', 'secured-100']);
  assert.ok(m1.every((x) => x.id.indexOf('district:') < 0), 'districts surveyed before the first run are not announced');
  // review R3: the words match the rule (rootShare of the items, not every item)
  assert.equal(m1.find((x) => x.id === 'first-root').text, 'Your first building took root: at least ' + Math.round(M.town.params.rootShare * 10) + ' in 10 of its items come back by themselves.');
  assert.ok(/in each of its buildings, at least 8 in 10 items come back by themselves/.test(M.readouts.milestones({ game: {} }, { now: T0, districtRooted: true })[0].text));
  const m2 = M.readouts.milestones(st, { now: T0 + 1, secured: 130, rooted: 2, deep: 4, bests: [], surveyed: [{ id: 'pl:cafe', name: 'Cafe' }, { id: 'pl:park', name: 'Park' }] });
  assert.deepEqual(m2.map((x) => x.id), ['district:pl:park']);
  assert.ok(m1.filter((x) => x.invite).length >= 3 && !m2[0].invite);
});
test('windows (v1.1): lit when the item comes back by itself now, ember when it did before, dark once met, empty before', () => {
  const L = M.town.layout(content), d = L.districts[1], b = d.buildings[0];
  if (b.ids.length < 4) return;
  const st = { items: {}, game: { v11: { got: {} } } };
  st.items[b.ids[0] + '#mean'] = organicRec(31, T0 - DAY);
  st.items[b.ids[1] + '#mean'] = plainRec(7, T0 - DAY); st.game.v11.got[b.ids[1]] = T0 - 9 * DAY;
  st.items[b.ids[2] + '#mean'] = plainRec(7, T0 - DAY);
  const t = M.town.build(st, content, T0, {}), B = t.districts.find((x) => x.id === d.id).buildings[0];
  assert.equal(B.win.slice(0, 4), 'oem.');
  assert.equal(B.win.length, b.ids.length); assert.deepEqual(B.ids, b.ids);
  assert.equal(t.totals.lit, 1); assert.equal(t.totals.ember, 1);
  assert.equal(t.districts.find((x) => x.id === d.id).lit, 1);
});
