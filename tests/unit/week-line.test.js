// The line of the week (src/engine/week-line.js): one line for everyone by ISO week, taken by the player, asked for by the round.
load('tests/sim/rehearsal-player.js');
M.wfwPlayer.FILES.forEach((f) => load(f)); readJSON('src/manifest.d/packs21.json').content.forEach((f) => load(f));
load('src/engine/cup.js'); load('src/engine/week-line.js');
const K = M.wfwWeek, W = M.wfw, C = M.content, DAY = 86400000, T0 = Date.UTC(2027, 0, 4, 9);

test('52 different heavy lines from the twelve fields, two neighbours never from one field', () => {
  assert.equal(new Set(K.IDS).size, 52);
  const ps = K.IDS.map((i) => W.passage(C, 'wfw/' + i));
  ps.forEach((p, i) => { assert.ok(p, K.IDS[i]); assert.ok(p.nWords >= 14 && p.lang === 'en', K.IDS[i] + ': ' + p.nWords); if (i) assert.notEqual(p.pack, ps[i - 1].pack); });
  assert.equal(new Set(ps.map((p) => p.pack)).size, 12);
});
test('the same line all week, another one the next, in every one of 60 weeks; week 53 has one too', () => {
  for (let k = 0; k < 60; k++) {
    const t = T0 + k * 7 * DAY, id = K.idOf(K.weekOf(t));
    assert.equal(K.idOf(K.weekOf(t + 6 * DAY)), id); assert.ok(W.passage(C, id));
    if (!/W5[23]$/.test(K.weekOf(t))) assert.notEqual(K.idOf(K.weekOf(t + 7 * DAY)), id);
  }
  assert.ok(W.passage(C, K.idOf('2026-W53')));
});
test('looking changes nothing; taken it is wanted until it is met; then its record says how far it came', () => {
  const st = { items: {}, log: [], profile: { id: 'p' } }, was = JSON.stringify(st);
  assert.equal(K.of(st, C, T0).taken, false); assert.equal(K.wanted(st), null); assert.equal(JSON.stringify(st), was);
  assert.equal(K.take(st, T0), true); const id = K.wanted(st);
  assert.equal(id, K.of(st, C, T0).id); assert.equal(K.of(st, C, T0).taken, true); assert.equal(K.wanted(st), id, 'also after its week');
  st.items[id + '#vb'] = { first: T0, st: 3, best: 3, h: [] };
  assert.equal(K.wanted(st), null); assert.equal(K.of(st, C, T0).met, true); assert.equal(K.of(st, C, T0).best, 3); assert.equal(K.take(st, T0), false);
});
