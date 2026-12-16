// Track registry (CONTRACTS-4 §2): ids, the Japanese track wrapping today's functions, followed districts, segment owners.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js',
  'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js',
  'src/engine/session.js', 'src/engine/plan.js', 'src/engine/track.js', 'tests/sim/fixture.js']) load(f);
const T = M.track;
// a minimal track of another kind, for the registry rules (a test stand-in, not one of the handed-out codes' builders)
function stub(id, extra) {
  return Object.assign({ id, kind: 'practice', title: 'Stub ' + id, content: () => ({ items: [] }), index: () => ({ byId: {} }), teach: { nextBatch: () => [] },
    facets: { of: () => ['vb'], canOpen: () => true }, build: () => ({}), check: () => ({ ok: false }) }, extra || {});
}

test('track: the Japanese track is registered first and its ids keep their v1 form', () => {
  assert.equal(T.list()[0].id, 'ja');
  assert.equal(T.get('ja').kind, 'language');
  for (const id of ['w:0001', 'k:h:あ', 'g:003', 'sl:01-01-1', 'w:0001#mean', 'ea:01:a@slow', 'cup:w:0002', null, undefined, '']) assert.equal(T.of(id), 'ja', String(id));
  assert.equal(T.local('w:0001#form'), 'w:0001#form');
  assert.equal(T.scoped('ja', 'w:0001'), 'w:0001');
});
test('track: scoped ids for the handed-out codes, before and after their tracks register', () => {
  for (const code of T.CODES.filter((c) => c !== 'ja')) {
    assert.equal(T.of(code + '/x1#vb'), code);
    assert.equal(T.local(code + '/x1#vb'), 'x1#vb');
    assert.equal(T.scoped(code, 'x1'), code + '/x1');
  }
  assert.equal(T.of('zz/abc'), 'ja', 'an unknown prefix is not a track');
  assert.equal(T.of('/abc'), 'ja');
  T.register(stub('zz'));
  assert.equal(T.of('zz/abc'), 'zz');
  assert.equal(T.of('zz:abc'), 'ja');
});
test('track: kindOf strips the facet and the track prefix, then reads the kind prefix', () => {
  assert.equal(T.kindOf('w:0001'), 'w');
  assert.equal(T.kindOf('w:0001#listen'), 'w');
  assert.equal(T.kindOf('k:h:あ#kana'), 'k');
  assert.equal(T.kindOf('sl:01-01-1'), 'sl');
  assert.equal(T.kindOf('mat/d1.i2#cz'), '');
  assert.equal(T.kindOf('wfw/en:0003#vb'), 'en');
  assert.equal(T.kindOf(null), '');
});
test('track: register checks the definition', () => {
  assert.throws(() => T.register(null), /id/);
  assert.throws(() => T.register(stub('X')), /id/);
  assert.throws(() => T.register(stub('toolongid1')), /id/);
  assert.throws(() => T.register(stub('qq', { kind: 'game' })), /kind/);
  assert.throws(() => T.register(stub('qq', { title: '' })), /title/);
  assert.throws(() => T.register(stub('qq', { teach: {} })), /nextBatch/);
  assert.throws(() => T.register(stub('qq', { facets: { of: () => [] } })), /canOpen/);
  assert.throws(() => T.register(stub('qq', { check: null })), /check/);
  assert.equal(T.get('qq'), null);
  const n = T.list().length;
  T.register(stub('qq')); T.register(stub('qq', { title: 'Again' }));
  assert.equal(T.list().length, n + 1, 'registering twice replaces');
  assert.equal(T.get('qq').title, 'Again');
});
test('track: followed districts: Japanese alone for a v1.1 save, then by the order they were added', () => {
  assert.deepEqual(T.followed({ profile: {} }), ['ja']);
  assert.deepEqual(T.followed({}), ['ja']);
  T.register(stub('pp'));
  const s = { created: 1000, profile: { tracks: { pp: { id: 'pp', added: 3000, active: true, upd: 3000 }, ja: { id: 'ja', added: 1000, active: true, upd: 0 },
    zz: { id: 'zz', added: 2000, active: false, upd: 2000 }, ru: { id: 'ru', added: 1500, active: true, upd: 1500 } } } };
  assert.deepEqual(T.followed(s), ['ja', 'pp'], 'resting and unregistered districts are left out');
  assert.equal(T.follows(s, 'pp'), true);
  assert.equal(T.follows(s, 'zz'), false);
  s.profile.tracks.zz.active = true;
  assert.deepEqual(T.followed(s), ['ja', 'zz', 'pp']);
  s.profile.tracks.ja.active = false;
  assert.deepEqual(T.followed(s), ['zz', 'pp']);
});
test('track: setFollow adds a district (Japanese kept), rests and follows it again with a newer upd', () => {
  T.register(stub('ss'));
  const s = { created: 500, profile: {}, items: {}, log: [] };
  const b = T.setFollow(s, 'ss', true, 9000);
  assert.deepEqual(s.profile.tracks.ja, { id: 'ja', added: 500, active: true, upd: 0 });
  assert.deepEqual(b, { id: 'ss', added: 9000, active: true, upd: 9000 });
  assert.deepEqual(T.followed(s), ['ja', 'ss']);
  T.setFollow(s, 'ss', false, 9000);
  assert.equal(s.profile.tracks.ss.active, false);
  assert.ok(s.profile.tracks.ss.upd > 9000, 'a change in the same millisecond still gets a newer upd');
  assert.equal(s.profile.tracks.ss.added, 9000, 'added stays');
  T.setFollow(s, 'ja', false, 9500);
  assert.deepEqual(T.followed(s), []);
  assert.throws(() => T.setFollow(s, 'nope', true, 1), /unknown track/);
});
test('track: segment owners: def.track, else the track that lists it, else Japanese', () => {
  T.register(stub('sg', { segments: ['sg-seg'] }));
  M.plan.register('sg-seg', { role: 'district', create: () => null });
  M.plan.register('own-seg', { role: 'district', track: 'zz', create: () => null });
  M.plan.register('old-seg', { role: 'module', create: () => null });
  assert.equal(T.segOf('sg-seg'), 'sg');
  assert.equal(T.segOf('own-seg'), 'zz');
  assert.equal(T.segOf('old-seg'), 'ja');
  assert.equal(T.segOf('not-registered'), 'ja');
});
test('track: lastPlayed reads the newest log row of a track; logMax defaults to 2,000', () => {
  const s = { log: [{ at: 1, key: 'w:0001#mean' }, { at: 2, key: 'zz/a#vb' }, { at: 3, key: null }, { at: 4, key: 'w:0002#mean' }] };
  assert.equal(T.lastPlayed(s, 'ja'), 4);
  assert.equal(T.lastPlayed(s, 'zz'), 2);
  assert.equal(T.lastPlayed(s, 'pp'), null);
  assert.equal(T.logMax('ja'), 2000);
  assert.equal(T.logMax('zz'), 2000);
  T.register(stub('lm', { logMax: 500 }));
  assert.equal(T.logMax('lm'), 500);
});
test('track: the Japanese track wraps teach, facets, trials, match and elo without change', () => {
  const C = M.fixture.content({ words: 60, seed: 2 }), ja = T.get('ja');
  M.content = C;
  assert.equal(ja.content({}), C);
  assert.equal(ja.index(C), M.teach.index(C));
  const fresh = { items: {}, profile: { stage: 0, placement: {} }, log: [] };
  assert.deepEqual(ja.teach.nextBatch(fresh, C, 4, null, null).map((k) => k.id), M.teach.nextKanaBatch(fresh, C, 4, null).map((k) => k.id));
  const reader = { items: {}, profile: { stage: 1, placement: { kana: true } }, log: [] };
  const sess = { setCount: {}, lastSet: null };
  assert.deepEqual(ja.teach.nextBatch(reader, C, 4, sess, null).map((w) => w.id), M.teach.nextWordBatch(reader, C, 4, { setCount: {}, lastSet: null }, null).map((w) => w.id));
  assert.deepEqual(ja.facets.of('w:0001'), M.facets.allFacets('w:0001'));
  assert.deepEqual(ja.facets.of('k:h:あ'), ['kana']);
  assert.equal(ja.facets.canOpen('form', {}, 'w:0001'), false);
  const w = C.words[0];
  assert.deepEqual(ja.check(w.gloss[0], { gloss: w.gloss, syn: [] }, 'meaning'), M.match.check(w.gloss[0], { gloss: w.gloss, syn: [] }, 'meaning'));
  assert.equal(ja.prior(w), M.elo.prior(w));
  const env = () => ({ state: { items: {}, profile: { stage: 1, placement: { kana: true } }, log: [] }, content: C, rng: M.rng.make('b'), metWords: [], metKana: [], lastSlot: null });
  const a = ja.build(env(), { key: w.id + '#mean', phase: 'new', study: true }), b = M.trials.build(env(), { key: w.id + '#mean', phase: 'new', study: true });
  assert.equal(JSON.stringify(a.trial.answer), JSON.stringify(b.trial.answer));
  assert.equal(a.skill, b.skill);
  assert.equal(ja.ladderFor(env().state, 'mean', w).skill, 'mean:word');
});
