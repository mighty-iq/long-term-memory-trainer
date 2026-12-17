// Weekly Cup, v2.0 (src/engine/cup.js; CONTRACTS-5 §2-§3): a player who follows Word for word gets a Word for word round
// in the same run, seeded from the week alone (the same lines for everyone); the Japanese parts and their seed stay as
// they were; a save that follows Japanese alone gets exactly the v1.1 Cup; the share grid gains a Word for word line.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js', 'src/engine/session.js', 'src/engine/plan.js', 'src/engine/track.js', 'src/engine/cup.js', 'tests/sim/fixture.js']) load(f);
const DAY = 86400000, C = M.cup;
const content = M.fixture.content({ words: 900, seed: 21 });
const T = Date.UTC(2026, 11, 4, 10, 0, 0);
// a stand-in Word for word segment and track (the real ones live in src/engine/wfw-seg.js)
if (!M.plan.segments.wfw) M.plan.register('wfw', { role: 'district', track: 'wfw', title: 'Word for word', ex: ['wfw'], modes: { guided: 1 }, minMs: 60000, maxMs: 300000, eligible: () => 1, create: () => null });
if (!M.track.get('wfw')) M.track.register({ id: 'wfw', kind: 'practice', title: 'Word for word', content: () => ({}), index: () => ({ byId: {} }), teach: { nextBatch: () => [] }, facets: { of: () => ['vb'], canOpen: () => true }, build: () => null, check: () => ({ ok: true }) });
const player = (nWords, follow) => {
  const st = { items: {}, log: [], sessions: [{ id: 'a', end: T - DAY }], profile: { id: 'p' + nWords, settings: {} }, game: {}, created: T - 30 * DAY };
  if (follow) { st.profile.tracks = {}; follow.forEach((id, i) => { st.profile.tracks[id] = { id, added: T - 30 * DAY + i, active: true, upd: 0 }; }); }
  content.words.slice(0, nWords).forEach((w) => { st.items[w.id + '#mean'] = { fsrs: { S: 3, D: 5, last: T - DAY, reps: 2, lapses: 0 }, succ: [], upd: 1 }; });
  return st;
};

test('a save that follows Japanese alone gets the v1.1 Cup: no Word for word round, the same seed and parts', () => {
  const a = C.spec(player(60), content, T), b = C.spec(player(60, ['ja']), content, T);
  assert.deepEqual(a, b);
  assert.ok(!a.parts.some((p) => p.id === 'wfw'));
  assert.equal(a.seed, 'cup/' + a.week + '/' + ((content.meta && content.meta.version) || '0') + '/' + a.tier);
});

test('following Word for word adds one round seeded from the week alone; the Japanese parts and seed do not move', () => {
  const ja = C.spec(player(60, ['ja']), content, T), both = C.spec(player(60, ['ja', 'wfw']), content, T), big = C.spec(player(800, ['ja', 'wfw']), content, T + 2 * DAY);
  assert.equal(both.seed, ja.seed); assert.deepEqual(both.parts.slice(0, ja.parts.length), ja.parts);
  const w = both.parts[both.parts.length - 1];
  assert.equal(w.id, 'wfw'); assert.deepEqual(w.fixed, { seed: 'cup/' + both.week + '/wfw', n: C.params.wfwLines });
  assert.deepEqual(big.parts.find((p) => p.id === 'wfw').fixed, w.fixed, 'the same lines for every group and day of the week');
  assert.notDeepEqual(C.spec(player(60, ['ja', 'wfw']), content, T + 7 * DAY).parts.find((p) => p.id === 'wfw').fixed, w.fixed, 'a new week, new lines');
  const wfwOnly = C.spec(player(60, ['wfw']), content, T);
  assert.deepEqual(wfwOnly.parts.map((p) => p.id), ['wfw'], 'a player resting Japanese plays the Word for word round alone');
});

test('complete and save: the week rests on the fresh words when they are in the run, else on the round; the share grid shows the round', () => {
  const sp = C.spec(player(60, ['ja', 'wfw']), content, T);
  const words = { id: 'cup-words', n: 6, of: 6, correct: 5, marks: [1, 1, 1, 0, 1, 1] }, wfw = { id: 'wfw', n: 5, of: 5, correct: 4, marks: [1, 1, 2, 1, 1] };
  assert.equal(C.complete({ segs: [words, { id: 'wfw', n: 2, of: 5, correct: 2, marks: [1, 1] }] }), true, 'fresh words done: the week is played');
  assert.equal(C.complete({ segs: [{ id: 'twins', n: 10 }] }), false, 'ended before the fresh words');
  assert.equal(C.complete({ segs: [{ id: 'wfw', n: 5, of: 5 }] }), true); assert.equal(C.complete({ segs: [{ id: 'wfw', n: 3, of: 5 }] }), false);
  const st = player(60, ['ja', 'wfw']);
  const r = C.save(st, sp, { segs: [words, wfw] }, T);
  assert.deepEqual(r.parts.wfw, { n: 5, ok: 4, marks: [1, 1, 2, 1, 1] });
  const text = C.share(st, sp.week);
  assert.ok(text.indexOf('Word for word \u25CF\u25CF\u25A1\u25CF\u25CF 4/5') >= 0, text);
  assert.ok(text.indexOf('https://discord.gg/chmr') >= 0);
  assert.ok(text.split('\n').findIndex((l) => l.indexOf('Fresh words') === 0) < text.split('\n').findIndex((l) => l.indexOf('Word for word') === 0));
});
