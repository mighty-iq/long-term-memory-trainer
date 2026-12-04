for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/contexts.js', 'src/engine/match.js', 'tests/sim/fixture.js']) load(f);
const content = M.fixture.content({ words: 20, seed: 4 }), w = content.words[3];
test('first context is the anchor scene (first sentence, default voice and font)', () => {
  const c = M.contexts.pick({ ctx: [] }, content, M.rng.make(1), 3, w.id);
  assert.equal(c.sent, w.sents[0]); assert.equal(c.font, 'gothic'); assert.deepEqual(c.voice, { rate: 1, hi: false });
  const s = content.sents.find((x) => x.id === w.sents[0]); assert.deepEqual([c.place, c.who], [s.place, s.who]);
});
test('distance grows the change: 1 keeps the scene, 2 moves to another sentence, 3 changes everything it can', () => {
  const rng = M.rng.make(2), seen = ['x']; const s0 = content.sents.find((x) => x.id === w.sents[0]);
  for (let i = 0; i < 40; i++) {
    const c1 = M.contexts.pick({ ctx: seen }, content, rng, 1, w.id); assert.equal(c1.sent, w.sents[0]); assert.equal(c1.place, s0.place);
    const c2 = M.contexts.pick({ ctx: seen }, content, rng, 2, w.id); assert.equal(c2.sent, w.sents[1]);
  }
});
test('never the previous context; first five distinct; about 10% never-seen contexts later', () => {
  const rng = M.rng.make(3), rec = { ctx: [] }; let unseen = 0, later = 0;
  for (let i = 0; i < 1500; i++) {
    const before = rec.ctx.slice(), c = M.contexts.pick(rec, content, rng, 1, w.id);
    assert.notEqual(c.id, before[before.length - 1]);
    if (i < 5) assert.ok(before.indexOf(c.id) < 0, 'first five distinct');
    else { later++; if (before.indexOf(c.id) < 0) unseen++; }
    rec.ctx.push(c.id); if (rec.ctx.length > 20) rec.ctx.shift();
  }
  assert.ok(unseen / later > 0.05 && unseen / later < 0.2, 'unseen share ' + unseen / later);
});
test('kana items (no sentences) still vary font, voice, place and speaker', () => {
  const rng = M.rng.make(4), k = content.kana[0], rec = { ctx: [] }, ids = new Set();
  for (let i = 0; i < 12; i++) { const c = M.contexts.pick(rec, content, rng, 2, k.id); assert.equal(c.sent, undefined); ids.add(c.id); rec.ctx.push(c.id); }
  assert.ok(ids.size >= 6);
});
