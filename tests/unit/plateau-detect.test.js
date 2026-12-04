// Plateau detection (PLAN §7): bounds on simulated learners, item marks, findings that name their cause and change,
// waiting after a change, ceilings that are not stalls, and the core reading the marks.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js', 'src/engine/session.js', 'src/engine/plan.js', 'src/engine/plateau.js', 'tests/sim/plateau-gen.js', 'tests/sim/fixture.js']) load(f);
const P = M.plateau, DAY = 86400000, T0 = Date.UTC(2026, 5, 1, 18, 0, 0);
const content = M.fixture.content({ words: 150, seed: 8 });

test('simulated learners (seeded, 150): stalls found within 800 answers in >= 90%, steady learners flagged in <= 10%', () => {
  const r = M.simPlateau.run(150, 60);
  assert.ok(r.learner.detected >= 0.9 && r.learner.falseAlarms <= 0.1, 'learner ' + JSON.stringify(r.learner));
  assert.ok(r.skill.detected >= 0.9 && r.skill.falseAlarms <= 0.1, 'skill ' + JSON.stringify(r.skill));
});
test('learner level: no call before growth starts; Theil-Sen and the two-piece fit agree on a planted stall', () => {
  const rng = M.rng.make('x1');
  const early = M.simPlateau.learnerSeries(rng, { stallAt: null, sessions: 16 }).map((r) => Object.assign({}, r, { s21: 0 }));
  const c0 = P.learnerCheck(early); assert.ok(c0 && !c0.stall && /not started/.test(c0.why));
  const h = M.simPlateau.learnerSeries(M.rng.make('x2'), { stallAt: 20, sessions: 32 });
  const c = P.learnerCheck(h);
  assert.ok(c.stall, JSON.stringify(c)); assert.ok(/fell from/.test(c.why));
  assert.equal(P.twoPiece([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 2), false);
  assert.equal(P.twoPiece([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [1, 2, 3, 4, 5, 6, 6, 6, 6, 6], 2), true);
});
// A clear stall: 16 sessions of steady growth, then 12 flat ones (15-minute sessions, 100 answers each, one a day).
function stallRows(o) {
  const out = []; let s21 = 0, K = 0;
  for (let i = 0; i < 28; i++) { if (i < 16) { s21 += 3 + (i % 3); K += 12; } else K += i % 2 ? 0.5 : -0.5; out.push(Object.assign({ h: (i + 1) * 0.25, n: (i + 1) * 100, s21, K, at: T0 + i * DAY, items: 3000, due: 40, acc: 0.82, fat: null }, o || {})); }
  return out;
}
function rec(o) { return Object.assign({ fsrs: { S: 2, D: 6, last: T0, reps: 6, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [], first: T0 - 30 * DAY, seen: T0, upd: T0 }, o); }
test('item level: leeches get a new anchor (on the item itself), 8+ lapses rest two weeks, slow-but-accurate get variety', () => {
  const st = { items: {}, log: [], profile: {}, game: {}, sessions: [] };
  st.items['w:0001#mean'] = rec({});
  st.items['w:0001#form'] = rec({ fsrs: { S: 1.5, D: 8, last: T0, reps: 7, lapses: 4 } });
  st.items['w:0002#mean'] = rec({ fsrs: { S: 0.4, D: 9, last: T0, reps: 9, lapses: 8 } });
  st.items['w:0003#mean'] = rec({ succ: [1, 2, 3, 4, 5].map((i) => [T0 - (10 - i) * DAY, 3, 'c' + i, 5200, 0]) });
  const f = P.afterSession(st, { sid: 'none', activeMs: 600000, n: 0 }, T0, 0, content);
  assert.equal(st.items['w:0001#mean'].reanchor, 1, 'the item is re-anchored');
  assert.ok(st.items['w:0002#mean'].park > T0 + 13 * DAY);
  assert.equal(st.items['w:0003#mean'].slow, 1);
  const leech = f.find((x) => x.cause === 'leech'), slow = f.find((x) => x.cause === 'slow');
  assert.ok(/new first meeting/.test(P.text(leech)) && /rest/.test(P.text(leech)));
  assert.ok(/more varied scenes/.test(P.text(slow)));
  // the core: a parked leech stays out until its date, a re-anchored item comes back as a first meeting in another scene
  const s = M.session.create(st, content, T0 + DAY, M.rng.make('c'), { minutes: 5 });
  const seen = []; for (let tr, t = T0 + DAY; (tr = s.next(t, t - T0 - DAY)); ) { seen.push(tr); t += 4000; s.record({ id: tr.id, key: tr.key, correct: true, near: false, rtMs: 1500, hint: false, ctxId: tr.ctx.id, at: t }); }
  assert.ok(!seen.some((t) => t.key === 'w:0002#mean'), 'parked item stays out');
  const re = seen.find((t) => t.key === 'w:0001#mean');
  assert.ok(re && re.fmt === 'study' && re.reanchor, 'a new first meeting');
  assert.notEqual(re.ctx.sent, content.words[0].sents[0], 'in another scene than the anchor');
  assert.ok(!st.items['w:0001#mean'].reanchor, 'mark cleared once met again');
});
test('findings name a cause and a change; overload halves intake for a week; a recent change waits 50 answers', () => {
  const st = { items: {}, log: [], profile: { ladder: {} }, game: { plateau: { v: 1, hist: [], skills: {}, log: [] } }, sessions: [] };
  const rows = stallRows({ acc: 0.6 }), now = rows[rows.length - 1].at;
  st.game.plateau.hist = rows.slice(0, -1);
  // the session's own snapshot matches the series: 63 items past 21 days, and 60% of its answers right
  for (let i = 0; i < 120; i++) st.items['w:' + String(i + 1).padStart(4, '0') + '#mean'] = rec({ fsrs: { S: i < 63 ? 30 : 5, D: 5, last: now - DAY, reps: 3, lapses: 0 } });
  for (let i = 0; i < 40; i++) st.log.push({ id: 'z-' + (i + 1), key: 'w:0001#mean', fac: 'mean', fmt: 'choice4', correct: i % 5 < 3, rtMs: 1500, at: now - 1000 + i });
  const f = P.afterSession(st, { sid: 'z', activeMs: 900000, n: 100 }, now, 0, content);
  const o = f.find((x) => x.level === 'learner');
  assert.ok(o && o.cause === 'overload', JSON.stringify(f));
  assert.ok(/Cause:/.test(P.text(o)) && /Change: half as many new words for a week/.test(P.text(o)));
  assert.equal(P.intakeFactor(st, now + 2 * DAY), 0.5);
  assert.equal(P.intakeFactor(st, now + 9 * DAY), 1);
  const again = P.afterSession(st, { sid: 'z2', activeMs: 900000, n: 30 }, now + DAY, 0, content);
  assert.ok(!again.some((x) => x.level === 'learner'), 'waits after a change');
  const p = M.plan.create(st, content, now + 2 * DAY, M.rng.make('pl'), { minutes: 15 });
  p.next(now + 2 * DAY, 0);
  assert.ok(p.summary().quota <= M.intake.target(M.intake.stats(st, 0.85), { minutes: 15 }), 'intake lowered');
});
test('a ceiling is not a stall: every word met means "moved on", not a plateau change', () => {
  const st = { items: {}, log: [], profile: { ladder: {} }, game: { plateau: { v: 1, hist: stallRows().slice(0, -1), skills: {}, log: [] } }, sessions: [] };
  const now = T0 + 27 * DAY;
  content.words.forEach((w, i) => { st.items[w.id + '#mean'] = rec({ fsrs: { S: i < 63 ? 30 : 5, D: 5, last: now - DAY, reps: 3, lapses: 0 } }); });
  const f = P.afterSession(st, { sid: 'q', activeMs: 900000, n: 100 }, now, 0, content);
  const c = f.find((x) => x.level === 'learner');
  assert.ok(c && c.cause === 'ceiling' && /moved on/.test(P.text(c)) && !/mastered/.test(P.text(c)), JSON.stringify(f));
});
test('every message is plain and names its change; none mentions streaks', () => {
  const causes = [{ cause: 'leech', n: 2, parked: 1 }, { cause: 'slow', n: 3 }, { cause: 'overload', why: 'x' }, { cause: 'fatigue' }, { cause: 'ceiling', level: 'skill', skill: 'mean:word' },
    { cause: 'context-bound', skill: 'mean:word', why: 'y' }, { cause: 'stall', level: 'skill', skill: 'kana:h', why: 'z' }, { cause: 'stall', level: 'learner', why: 'w' }];
  for (const c of causes) { const t = P.text(c); assert.ok(t && /Change|rest|moved on|speed rounds/.test(t), c.cause + ': ' + t); assert.ok(!/streak|in a row|don't break/i.test(t)); }
});
