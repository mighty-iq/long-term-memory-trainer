// Regression tests for the science review (rows S1-S4, S13 of the review notes).
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js',
  'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js',
  'src/engine/options.js', 'src/engine/trials.js', 'src/engine/session.js', 'tests/sim/fixture.js']) load(f);
const DAY = 86400000, T0 = Date.UTC(2026, 0, 5, 18, 0, 0);

// One simulated player: a core session per day; responder(trial, firstAttemptToday, day) → correct.
function player(words) {
  const content = M.fixture.content({ words, seed: 2 });
  const state = { items: {}, profile: { stage: 1, placement: { kana: true }, settings: { retention: 0.85, minutes: 15 } }, log: [] };
  const seen = {};
  function play(day, responder) {
    let now = T0 + day * DAY; const rng = M.rng.make('p' + day);
    const s = M.session.create(state, content, now, rng, { minutes: 15 });
    const first = {};
    for (let tr, i = 0; (tr = s.next(now)) && i < 400; i++) {
      const isFirst = tr.fmt !== 'study' && !first[tr.key];
      if (tr.fmt !== 'study') first[tr.key] = 1;
      const ok = tr.fmt === 'study' ? true : responder(tr, isFirst, day);
      now += 1500 + 1200;
      s.record({ id: tr.id, key: tr.key, correct: ok, near: false, diag: null, rtMs: 1500, hint: false, ctxId: tr.ctx.id, at: now });
      if (tr.fmt !== 'study') (seen[day] = seen[day] || {})[tr.key] = (seen[day][tr.key] || 0) + 1;
    }
  }
  const organic = () => Object.keys(state.items).filter((k) => M.organic.check(state.items[k], { type: 'tap' }).organic);
  return { content, state, play, organic, seen };
}

test('S1: a success after a same-day miss writes no success row; the next row bridges the time since that practice', () => {
  const P = player(40);
  for (let d = 0; d < 12; d++) P.play(d, () => true);
  const day = 12, dn = M.util.dayIndex(T0 + day * DAY, 0);
  const before = {};
  for (const k of Object.keys(P.state.items)) before[k] = P.state.items[k].succ.length;
  P.play(day, (tr, first) => !first); // the first attempt of the day fails, every retry succeeds
  const missed = Object.keys(P.seen[day] || {}).filter((k) => P.seen[day][k] >= 2);
  assert.ok(missed.length >= 5, 'retries happened: ' + missed.length);
  for (const k of missed) {
    const r = P.state.items[k];
    assert.ok(!r.succ.some((s) => M.util.dayIndex(s[0], 0) === dn), k + ': no success row on the day of the miss');
    assert.ok(!r.succ.length || r.miss > r.succ[r.succ.length - 1][0], k + ': the miss is newer than the last success row');
    assert.equal(M.organic.check(r, { type: 'tap' }).organic, false, k + ': not organic after a miss');
  }
  P.play(day + 1, () => true);
  const dn1 = dn + 1;
  for (const k of missed) {
    const r = P.state.items[k], row = r.succ.find((s) => M.util.dayIndex(s[0], 0) === dn1);
    if (row) assert.ok(row[1] < 1.1, k + ': the day-after success bridges about one day (' + row[1] + '), not the time since the old success');
  }
});

test('S1: only the first attempt of the day sets the row; later successes that day never replace its gap or RT', () => {
  const P = player(60);
  for (let d = 0; d < 2; d++) P.play(d, () => true);
  const day = 2, dn = M.util.dayIndex(T0 + day * DAY, 0);
  P.play(day, () => true);
  const twice = Object.keys(P.seen[day] || {}).filter((k) => P.seen[day][k] >= 2);
  assert.ok(twice.length >= 1, 'some item-facet came back twice in one day');
  for (const k of twice) {
    const rows = P.state.items[k].succ.filter((s) => M.util.dayIndex(s[0], 0) === dn);
    assert.equal(rows.length, 1, k + ': one row per day');
    const firstLog = P.state.log.find((e) => e.key === k && e.fmt !== 'study' && M.util.dayIndex(e.at, 0) === dn);
    assert.equal(rows[0][0], firstLog.at, k + ': the row is the first attempt of the day');
  }
});

test('S1: a learner whose first attempt of each day always fails writes no success rows and gains no organic items', () => {
  // The review harness let warm-phase first attempts succeed; those are real first-attempt recalls (after the fix 176 → 268
  // organic, before 271). Failing every first attempt isolates the retry path: before the fix 176 → 212, after it no change.
  const P = player(120);
  for (let d = 0; d < 25; d++) P.play(d, () => true);
  const o1 = P.organic().length, t2 = T0 + 25 * DAY;
  for (let d = 25; d < 40; d++) P.play(d, (tr, first) => !first);
  const o2 = P.organic(), rows = [];
  for (const k of Object.keys(P.state.items)) for (const r of P.state.items[k].succ) if (r[0] >= t2) rows.push(k);
  console.log('  [S1] organic after 25 perfect days', o1, '→ after 15 days of failed first attempts', o2.length);
  assert.deepEqual(rows, [], 'no success row is dated in the fail-first phase');
  assert.ok(o2.length <= o1, 'organic must not grow: ' + o1 + ' → ' + o2.length);
  assert.ok(o2.every((k) => !(P.state.items[k].miss >= t2)), 'no item missed in that phase counts as organic');
});

// ---- S2 and S3: sentence frames from read story lines; scenes that never contradict their sentence ----
const SC = {
  places: [{ id: 'station', jp: '駅', en: 'station' }, { id: 'cafe', jp: 'カフェ', en: 'café' }, { id: 'park', jp: '公園', en: 'park' }, { id: 'school', jp: '学校', en: 'school' }],
  people: [{ id: 'ken', jp: 'ケン', en: 'Ken' }, { id: 'yuki', jp: 'ユキ', en: 'Yuki' }, { id: 'mika', jp: 'ミカ', en: 'Mika' }, { id: 'aya', jp: 'アヤ', en: 'Aya' }],
  words: [
    { id: 'w:1', audio: 'w:1', sents: ['s:1'], lines: ['sl:01-01-1', 'sl:01-02-2'] },
    { id: 'w:2', audio: 'w:2', sents: ['s:2'] },
    { id: 'w:3', audio: 'w:3', sents: ['s:3'] },
    { id: 'w:4', audio: 'w:4', sents: ['s:4'] }],
  sents: [
    { id: 's:1', parts: [{ t: 'これは' }, { t: 'みず', w: 'w:1' }, { t: 'です。' }], en: 'This is water.', place: 'cafe', who: 'yuki' },
    { id: 's:2', parts: [{ t: '駅' }, { t: 'は' }, { t: 'とおい', w: 'w:2' }, { t: 'です。' }], en: 'The station is far.', place: 'station', who: 'ken' },
    { id: 's:3', parts: [{ t: 'ケン' }, { t: 'さん、' }, { t: 'ありがとう', w: 'w:3' }], en: 'Thank you, Ken.', place: 'park', who: 'yuki' },
    { id: 's:4', parts: [{ t: 'あつい', w: 'w:4' }, { t: 'です。' }], en: 'It is hot.', place: 'park', who: 'mika' }],
  stories: [
    { id: 'st:01-01', place: 'cafe', lines: [{ id: 'sl:01-01-1', parts: [{ t: 'みず', w: 'w:1' }, { t: 'をください。' }], en: 'Water, please.', who: 'ken', audio: 'sl:01-01-1', words: ['w:1'] }] },
    { id: 'st:01-02', place: 'park', lines: [{ id: 'sl:01-02-1', parts: [{ t: 'いいてんき' }], en: 'Nice weather.', who: null, words: [] },
      { id: 'sl:01-02-2', parts: [{ t: 'みず', w: 'w:1' }, { t: 'がない。' }], en: 'There is no water.', who: null, audio: 'sl:01-02-2', words: ['w:1'] }] }]
};
const SEEN = { ctx: ['x1', 'x2', 'x3', 'x4', 'x5', 'x6'] };
const picks = (rec, id, d, n, opts, seed) => { const rng = M.rng.make('s2' + id + d + (seed || '')), out = []; for (let i = 0; i < n; i++) out.push(M.contexts.pick(rec, SC, rng, d, id, opts)); return out; };

test('S2: story lines become sentence frames only from stories read to the end, each in its own scene', () => {
  M.contexts.allow(SC, []);
  assert.ok(picks(SEEN, 'w:1', 2, 200).every((c) => !c.line && c.sent === 's:1'), 'nothing read: the one sentence only');
  M.contexts.allow(SC, ['st:01-01']);
  const a = picks(SEEN, 'w:1', 2, 300);
  const l1 = a.filter((c) => c.sent === 'sl:01-01-1');
  assert.ok(l1.length > 100, 'the read story line is the other sentence at distance 2 (' + l1.length + ')');
  assert.ok(l1.every((c) => c.line && c.place === 'cafe' && c.who === 'ken'), 'in its story place, said by its speaker');
  assert.ok(!a.some((c) => c.sent === 'sl:01-02-2'), 'never a line of an unread story');
  M.contexts.allow(SC, ['st:01-01', 'st:01-02']);
  const b = picks(SEEN, 'w:1', 2, 300), l2 = b.filter((c) => c.sent === 'sl:01-02-2');
  assert.ok(l2.length > 50 && l2.every((c) => c.place === 'park' && c.who === null), 'a narrated line has no speaker');
  assert.equal(M.contexts.pick({ ctx: [] }, SC, M.rng.make('a'), 2, 'w:1').sent, 's:1', 'the anchor sentence comes first');
  const anchorIds = new Set(picks(SEEN, 'w:1', 1, 200).map((c) => c.sid));
  assert.ok(l1.concat(l2).every((c) => !anchorIds.has(c.sid)), 'a line frame is a context of its own (own id)');
  assert.ok(picks(SEEN, 'w:1', 2, 200, { lines: false }).every((c) => !c.line), 'First meetings (lines:false) never get a line');
  assert.ok(picks(Object.assign({ _xm: 'test' }, SEEN), 'w:1', 0, 100).every((c) => !c.line), 'a line (read in its story) is never a designed never-seen context');
  const s = M.contexts.sentence(SC, 'sl:01-01-1');
  assert.ok(s && s.parts[0].w === 'w:1' && s.place === 'cafe' && s.who === 'ken' && s.en === 'Water, please.', 'sentence() resolves a line id');
  assert.equal(M.contexts.sentence(SC, 's:2').en, 'The station is far.');
  M.contexts.allow(SC, []);
});

test('S3: a never-seen scene keeps the place or speaker its sentence names, and varies only what it leaves open', () => {
  const pl = (id) => new Set(picks(SEEN, id, 3, 200, null, 'p').map((c) => c.place)), wh = (id) => new Set(picks(SEEN, id, 3, 200, null, 'p').map((c) => c.who));
  assert.deepEqual([...pl('w:2')], ['station'], 'names the station: always the station');
  assert.ok(wh('w:2').size >= 3, 'its speaker may vary');
  assert.deepEqual([...wh('w:3')], ['yuki'], 'names Ken: always its own speaker, never Ken');
  assert.ok(pl('w:3').size >= 3, 'its place may vary');
  assert.ok(pl('w:4').size >= 3 && wh('w:4').size >= 3, 'names neither: both vary');
  assert.ok(M.contexts.names(SC.sents[1], SC).place && !M.contexts.names(SC.sents[1], SC).who);
});

test('S2: session.create registers the stories the player has read; the frames reach real trials', () => {
  load('src/engine/stories.js');
  const content = M.fixture.content({ words: 30, seed: 7 }), w = content.words[0];
  content.stories = [{ id: 'st:09-01', place: 'park', lines: [{ id: 'sl:09-01-1', parts: [{ t: w.kana, w: w.id }, { t: 'だ。' }], en: 'It is the ' + w.gloss[0] + '.', who: 'ken', audio: 'sl:09-01-1', words: [w.id] }] }];
  w.lines = ['sl:09-01-1'];
  const state = { items: {}, profile: { stage: 1, placement: { kana: true }, settings: { minutes: 15 } }, log: [], game: {} };
  M.session.create(state, content, T0, M.rng.make('r1'), { minutes: 5 });
  const rec = { ctx: ['a', 'b', 'c', 'd', 'e', 'f'] };
  const fr = (n) => { const rng = M.rng.make('r2'), out = []; for (let i = 0; i < n; i++) out.push(M.contexts.pick(rec, content, rng, 2, w.id)); return out; };
  assert.ok(!fr(100).some((c) => c.line), 'story not read: no line frames');
  state.game['story:st:09-01'] = { n: 1, done: 1, seen: 1 };
  M.session.create(state, content, T0 + DAY, M.rng.make('r3'), { minutes: 5 });
  assert.ok(M.stories.completed(state, 'st:09-01'));
  assert.ok(fr(100).some((c) => c.line && c.sent === 'sl:09-01-1' && c.place === 'park'), 'read: the line is a frame');
});
