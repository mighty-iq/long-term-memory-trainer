// Session injection (CONTRACTS-4 §2): M.session.create(..., { track }) deals another track's records with that track's
// teaching order, facets and trial builder, and leaves Japanese records alone; Japanese sessions ignore other tracks.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/core/store-schema.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js',
  'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js',
  'src/engine/session.js', 'src/engine/plan.js', 'src/engine/track.js', 'tests/sim/fixture.js']) load(f);
const DAY = 86400000, T0 = Date.UTC(2026, 0, 5, 18, 0, 0);
const JA = M.fixture.content({ words: 120, seed: 7 });
M.content = JA;
// A test track: items 'tq/i01' … with two facets (a first, b once a holds a day); bare trials from build().
function tqContent(n) {
  const items = [];
  for (let i = 1; i <= n; i++) items.push({ id: 'tq/i' + String(i).padStart(2, '0'), q: 'question ' + i, a: 'answer ' + i, set: 's' + (i % 3) });
  return { items };
}
const TQ = tqContent(24), cache = new WeakMap(), calls = { build: 0, batch: 0 };
M.track.register({ id: 'tq', kind: 'practice', title: 'Test track', content: () => TQ,
  index(c) { let ix = cache.get(c); if (!ix) { ix = { byId: {} }; for (const it of c.items) ix.byId[it.id] = it; cache.set(c, ix); } return ix; },
  teach: { nextBatch(state, c, size, sess, exclude) { calls.batch++; return c.items.filter((it) => !state.items[it.id + '#a'] && !(exclude && exclude.has(it.id))).slice(0, size); } },
  facets: { of: () => ['a', 'b'], canOpen: (f, items, id) => f === 'a' || !!(items[id + '#a'] && items[id + '#a'].fsrs && items[id + '#a'].fsrs.S >= 1) },
  build(env, sp) {
    calls.build++;
    const it = M.track.get('tq').index(env.content).byId[M.facets.parse(sp.key).itemId];
    if (it.id === 'tq/i24') return null; // a builder that cannot build an item: the session moves on
    if (sp.study) return { ex: 'tq-meet', answer: it.a };
    return { ex: 'tq-ask', fmt: 'choice2', options: [it.a, 'other'], answer: it.a, answerIdx: 0, ctx: { id: 'tq|' + it.id } };
  },
  check: (input, target) => ({ ok: input === target })
});
const freshState = () => ({ created: T0 - DAY, items: {}, profile: { stage: 1, placement: { kana: true }, settings: { retention: 0.85, minutes: 10 } }, log: [], sessions: [], game: {} });
function play(state, content, day, seed, opts, ok) {
  let now = T0 + day * DAY; const start = now, rr = M.rng.make('r' + seed);
  const s = M.session.create(state, content, now, M.rng.make('s' + seed), Object.assign({ minutes: 5 }, opts || {}));
  const trials = [];
  for (let tr, i = 0; (tr = s.next(now, now - start)) && i < 600; i++) {
    now += 2500;
    s.record({ id: tr.id, key: tr.key, correct: ok ? ok(tr, rr) : rr.next() < 0.85, near: false, rtMs: 1800, hint: false, at: now });
    trials.push(tr);
  }
  return { trials, sum: s.summary() };
}

test('track session: deals only the track\'s items, met through their first facet, then reviewed', () => {
  const st = freshState();
  play(st, JA, 0, 1, {}); // some Japanese records first
  const ja0 = JSON.stringify(Object.keys(st.items).filter((k) => M.track.of(k) === 'ja').map((k) => [k, st.items[k]]));
  const { trials, sum } = play(st, TQ, 0, 2, { track: 'tq' });
  assert.ok(trials.length > 10);
  assert.ok(trials.every((t) => M.track.of(t.key) === 'tq'), 'only the track\'s keys');
  assert.ok(trials.every((t) => t.track === 'tq' && t.itemId && t.item && t.facet));
  const studies = trials.filter((t) => t.fmt === 'study');
  assert.ok(studies.length >= 3 && studies.every((t) => /#a$/.test(t.key) && t.ex === 'tq-meet' && t.isNew), 'new items are met through facet a');
  assert.ok(trials.some((t) => t.fmt === 'choice2'), 'retrievals of the new items in the same session');
  assert.equal(sum.track, 'tq');
  assert.equal(sum.newItems, studies.length);
  assert.equal(sum.newWords + sum.newKana + sum.newGrammar, 0, 'no Japanese counts');
  assert.equal(JSON.stringify(Object.keys(st.items).filter((k) => M.track.of(k) === 'ja').map((k) => [k, st.items[k]])), ja0, 'Japanese records untouched');
  assert.ok(Object.keys(st.items).some((k) => /^tq\/i\d\d#a$/.test(k) && st.items[k].fsrs));
  assert.ok(st.log.filter((e) => M.track.of(e.key) === 'tq').length === trials.length, 'one log row per trial');
});
test('track session: later facets open by the track\'s rule; a Japanese session ignores the track\'s records', () => {
  const st = freshState();
  for (let d = 0; d < 6; d++) play(st, TQ, d, 10 + d, { track: 'tq' }, () => true);
  assert.ok(Object.keys(st.items).some((k) => /#b$/.test(k)), 'facet b opened once a held');
  const before = JSON.stringify(Object.keys(st.items).filter((k) => M.track.of(k) === 'tq').sort().map((k) => [k, st.items[k]]));
  const { trials } = play(st, JA, 6, 30, {});
  assert.ok(trials.length > 5 && trials.every((t) => M.track.of(t.key) === 'ja'));
  assert.equal(JSON.stringify(Object.keys(st.items).filter((k) => M.track.of(k) === 'tq').sort().map((k) => [k, st.items[k]])), before);
});
test('track session: options: plan ids, segment stamp, unknown track, a builder that returns null', () => {
  const st = freshState();
  let n = 0;
  const { trials } = play(st, TQ, 0, 3, { track: 'tq', sid: 'abc', nextId: () => 'abc-' + (++n), seg: 'tqseg' });
  assert.deepEqual(trials.map((t) => t.id), trials.map((t, i) => 'abc-' + (i + 1)));
  assert.ok(st.log.every((e) => e.seg === 'tqseg'));
  assert.throws(() => M.session.create(st, TQ, T0, M.rng.make('x'), { track: 'nope' }), /unknown track/);
  const st2 = freshState();
  for (let d = 0; d < 8; d++) play(st2, TQ, d, 40 + d, { track: 'tq', minutes: 20 }, () => true);
  assert.ok(!Object.keys(st2.items).some((k) => k.indexOf('tq/i24') === 0), 'the item its builder cannot build is never recorded');
});
test('track session: the intake reads the session\'s own track', () => {
  // a Japanese history with poor next-day recall lowers Japanese intake; the other track starts from its own (empty) history
  const st = freshState();
  for (let d = 0; d < 3; d++) play(st, JA, d, 50 + d, {}, (t) => t.isNew || false);
  const ja = M.session.create(st, JA, T0 + 4 * DAY, M.rng.make('q1'), { minutes: 10 }).summary().quota;
  const tq = M.session.create(st, TQ, T0 + 4 * DAY, M.rng.make('q2'), { minutes: 10, track: 'tq' }).summary().quota;
  const alone = M.session.create(freshState(), TQ, T0 + 4 * DAY, M.rng.make('q3'), { minutes: 10, track: 'tq' }).summary().quota;
  assert.equal(tq, alone, 'Japanese history does not change the other track\'s intake');
  assert.ok(ja < tq, 'Japanese intake follows its own recall (' + ja + ' < ' + tq + ')');
});
test('track session: Japanese leaves out Word for word passages (facet vb) and keeps its log rows', () => {
  const st = freshState();
  play(st, JA, 0, 60, {});
  const w = Object.keys(st.items).find((k) => /^w:.*#mean$/.test(k)).replace('#mean', '');
  st.items[w + '#vb'] = { vb: { cue: 2 }, ctx: [], ctxOk: [], succ: [], first: T0, seen: T0, upd: T0, actr: { alpha: 0.3, enc: [] } };
  st.items['s:00001#vb'] = { vb: { cue: 1 }, ctx: [], ctxOk: [], succ: [], first: T0, seen: T0, upd: T0, actr: { alpha: 0.3, enc: [] } };
  const { trials } = play(st, JA, 1, 61, {});
  assert.ok(trials.length > 5 && !trials.some((t) => /#vb$/.test(t.key)));
});
test('track session: each track keeps its own last 2,000 log rows', () => {
  const st = freshState();
  for (let i = 0; i < 300; i++) st.log.push({ id: 'old-' + i, key: 'tq/i01#a', fac: 'a', at: T0 - DAY + i, correct: true });
  for (let i = 0; i < 1990; i++) st.log.push({ id: 'ja-' + i, key: 'w:0001#mean', fac: 'mean', at: T0 - DAY + 1000 + i, correct: true });
  play(st, JA, 0, 70, { minutes: 10 });
  const ja = st.log.filter((e) => M.track.of(e.key) === 'ja').length, tq = st.log.filter((e) => M.track.of(e.key) === 'tq').length;
  assert.equal(ja, 2000);
  assert.equal(tq, 300, 'the other track\'s rows stay');
  assert.ok(st.log.every((e, i) => i === 0 || e.at >= st.log[i - 1].at), 'order kept');
});
