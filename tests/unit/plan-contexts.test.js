// Scene shift details the plan relies on: the higher voice only where its clip exists; experiment and plateau context
// rules (steady anchor, never-seen test, re-anchor in another scene, slow items get more distance).
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/contexts.js', 'tests/sim/fixture.js', 'src/engine/match.js']) load(f);
const content = M.fixture.content({ words: 30, seed: 4 });
const w1 = content.words[0], w2 = content.words[1];
content.audioIndex = { [w1.audio]: 'pack-01', [w1.audio + '@hi']: 'pack-01', [w2.audio]: 'pack-02' };
const many = (rec, id, d, n) => { const rng = M.rng.make('c' + id + d), out = []; for (let i = 0; i < n; i++) out.push(M.contexts.pick(rec, content, rng, d, id)); return out; };
test('a word without a higher-voice clip never gets a higher-voice context', () => {
  const hist = { ctx: ['a', 'b', 'c', 'd', 'e', 'f'] };
  assert.ok(many(hist, w2.id, 2, 300).every((c) => !c.voice.hi));
  assert.ok(many(hist, w1.id, 2, 300).some((c) => c.voice.hi));
});
test('experiment and plateau rules: steady keeps the anchor scene, the test is never seen, a re-anchor moves scene', () => {
  const seen = { ctx: ['x1', 'x2', 'x3', 'x4', 'x5', 'x6'] };
  const steady = many(Object.assign({ _xm: 'steady' }, seen), w1.id, 3, 50);
  assert.ok(steady.every((c) => c.sent === w1.sents[0]), 'steady stays on the anchor sentence');
  const test1 = many(Object.assign({ _xm: 'test' }, seen), w1.id, 0, 30);
  assert.ok(test1.every((c) => c.nov && seen.ctx.indexOf(c.sid) < 0), 'test contexts are never seen');
  const re = many({ ctx: [], reanchor: 1 }, w1.id, 0, 30);
  assert.ok(re.every((c) => c.sent !== w1.sents[0]), 'a new first meeting in another scene');
});
