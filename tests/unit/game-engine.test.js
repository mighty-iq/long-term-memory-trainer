// The game layer's engine (src/engine/game.js, game-board.js): points only from memory events, tiers, the durable ledger,
// levels and looks, quests and memory cards. Sessions are played through the real session engine on fixture content.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js', 'src/engine/session.js', 'tests/sim/fixture.js', 'src/engine/game.js', 'src/engine/game-board.js']) load(f);
const DAY = 86400000, T0 = Date.UTC(2026, 0, 5, 18, 0, 0);
const content = M.fixture.content({ words: 120, seed: 2 });
const fresh = () => ({ items: {}, profile: { id: 'p1', stage: 0, placement: {}, settings: { retention: 0.85, minutes: 10 } }, log: [], game: {}, sessions: [] });
const G = M.game;
// Plays one session through the hooks as the runner calls them; returns { pts (sum of commit), tiers, end, sid }.
function play(state, day, seed, opt) {
  opt = opt || {};
  let now = T0 + day * DAY + (opt.hour || 0) * 3600000;
  const rr = M.rng.make('r' + seed), s = M.session.create(state, content, now, M.rng.make('p' + seed), { minutes: opt.minutes || 10 });
  let pts = 0; const tiers = [0, 0, 0, 0, 0];
  for (let tr, i = 0; (tr = s.next(now)) && i < 400; i++) {
    const ok = opt.responder ? opt.responder(tr, rr) : rr.next() < 0.85, rt = 1500 + Math.floor(rr.next() * 800);
    now += rt + 1200;
    const res = { id: tr.id, key: tr.key, correct: ok, near: false, diag: null, rtMs: rt, hint: false, ctxId: tr.ctx.id, at: now };
    const before = G.snapshot(tr, state);
    s.record(res);
    const t = G.tier(tr, res, before); tiers[t]++;
    pts += G.commit(tr, res, before);
    // optional segment answers between core trials (a Twins pair told apart, with its segment log row)
    if (opt.seg && i % 7 === 3 && tr.key) {
      const edge = tr.key + '~x' + i, pr = (state.profile.twins = state.profile.twins || {});
      pr.miss = pr.miss || {}; pr.miss[edge] = 1;
      const t2 = { id: s.id + '-' + (5000 + i), ex: 'twins', seg: 'twins', key: tr.key, edge, fmt: 'choice2' }, r2 = { id: t2.id, correct: true, at: now + 1 };
      const b2 = G.snapshot(t2, state); delete pr.miss[edge];
      state.log.push({ id: t2.id, ex: 'twins', seg: 'twins', key: tr.key, fac: 'mean', fmt: 'choice2', correct: true, at: now + 1 });
      pts += G.commit(t2, r2, b2);
    }
  }
  return { pts, tiers, end: now, sid: s.id };
}

test('gap points: 10 per doubling of the gap in days, nothing under 6 hours', () => {
  assert.equal(G.gapPoints(1), 10); assert.equal(G.gapPoints(7), 30); assert.equal(G.gapPoints(21), 45); assert.equal(G.gapPoints(3), 20);
  assert.equal(G.gapPoints(0.2), 0); assert.equal(G.gapPoints(0), 0); assert.equal(G.gapPoints(null), 0); assert.equal(G.gapPoints(0.25), 3);
});

test('points cannot come from trials, minutes or visits: one day of many sessions and answers earns nothing', () => {
  const st = fresh();
  let p = 0;
  for (let k = 0; k < 6; k++) p += play(st, 0, 'v' + k, { hour: k * 0.8, minutes: 20, responder: () => true }).pts;
  assert.ok(st.log.length > 150, 'many answers: ' + st.log.length);
  assert.equal(p, 0, 'no gap, no memory event');
  G.sync(st, T0 + DAY);
  assert.equal(G.totals(st).points, 0);
  // more visits and more minutes on the same day still earn nothing (sessions from 18:00 to about 23:00)
  play(st, 0, 'v9', { hour: 4.8, minutes: 20, responder: () => true });
  G.sync(st, T0 + DAY); assert.equal(G.totals(st).points, 0);
});

test('memory events across days: live points equal the ledger; totals derive; the ledger keeps points after the log moves on', () => {
  const st = fresh(), live = [];
  for (let d = 0; d < 12; d++) { const r = play(st, d === 0 ? 0 : d * 2, 'm' + d, { responder: (tr, rr) => rr.next() < 0.9 }); live.push(r); G.sync(st, r.end + 60000); }
  const tot = G.totals(st), sumLive = live.reduce((a, r) => a + r.pts, 0), v = st.game.v11;
  assert.ok(sumLive > 0, 'gaps across days earn points');
  // every session in the log has its ledger row; live points = ledger + organic bonus (+ pairs: none here)
  assert.equal(tot.points, sumLive, 'live sum ' + sumLive + ' vs total ' + tot.points);
  assert.equal(tot.points, G.ledgerSum(G.view(st)) + 50 * tot.got + 15 * tot.tw);
  const before = tot.points;
  // the log keeps the last 2,000 rows: drop the oldest half, sync again, the total stays
  st.log.splice(0, Math.floor(st.log.length / 2));
  G.sync(st, T0 + 40 * DAY);
  assert.equal(G.totals(st).points, before);
  // a running session counts from the log until its row exists, without double counting
  const r = play(st, 30, 'run', { responder: () => true });
  const withRun = G.totals(st, { running: r.sid });
  assert.equal(withRun.points, before + G.sessionPoints(st, r.sid) + 50 * (G.totals(st).got - tot.got));
  G.sync(st, r.end + 1000);
  assert.equal(G.totals(st, { running: r.sid }).points, G.totals(st).points);
  assert.ok(Object.keys(v.pts).length >= 2 && Array.isArray(v.pts.v1));
});

test('a v1 save gets points from its own history: legacy success rows older than the log, plus every session in the log', () => {
  const st = fresh();
  for (let d = 0; d < 8; d++) play(st, d * 3, 'h' + d, { responder: (tr, rr) => rr.next() < 0.9 });
  const ref = JSON.parse(JSON.stringify(st));
  G.sync(ref, T0 + 30 * DAY);
  const full = G.totals(ref).points;
  // the same history with the oldest third of the log gone before the first v1.1 load
  const cut = JSON.parse(JSON.stringify(st));
  cut.log.splice(0, Math.floor(cut.log.length / 3));
  G.sync(cut, T0 + 30 * DAY);
  const p = G.totals(cut).points;
  assert.ok(cut.game.v11.pts.v1[0] > 0, 'older success rows count');
  assert.ok(p <= full && p >= full * 0.8, 'close to the full history: ' + p + ' of ' + full);
});

test('tiers: 0 for a miss or IDK; 1 for a right answer; 2 after 7+ days; 3 after 21+ days; 4 the first time an item comes back by itself', () => {
  const st = fresh(), key = 'w:0001#mean', at = T0 + 40 * DAY;
  const rec = { fsrs: { S: 30, D: 5, last: at - 22 * DAY, reps: 4, lapses: 0 }, succ: [], ctxOk: [], ctx: [], seen: at - 22 * DAY, first: at - 60 * DAY, upd: 0 };
  st.items[key] = rec;
  const t = { key, ex: 'recall', fmt: 'choice4' };
  const answer = (gap, ok, extra) => {
    const b = G.snapshot(t, st);
    if (ok) rec.succ.push([at, gap, 'c' + rec.succ.length, 1200, 0]);
    return G.tier(t, Object.assign({ correct: ok, at }, extra || {}), b);
  };
  assert.equal(answer(22, false), 0);
  assert.equal(G.tier(t, { correct: false, idk: true, at }, G.snapshot(t, st)), 0);
  rec.succ = []; assert.equal(answer(0.5, true), 1);
  rec.succ = []; assert.equal(answer(8, true), 2);
  rec.succ = []; assert.equal(answer(22, true), 3);
  // organic: three hint-free fast successes in three contexts, the last after 7+ days
  rec.succ = [[at - 20 * DAY, 3, 'a', 1000, 0], [at - 10 * DAY, 9, 'b', 1000, 0]]; rec.ctxOk = ['a', 'b'];
  const b = G.snapshot(t, st); rec.succ.push([at, 10, 'c', 1000, 0]);
  assert.equal(G.tier(t, { correct: true, at }, b), 4);
  assert.equal(G.commit(t, { correct: true, at }, b), G.gapPoints(10) + 50);
  assert.equal(st.game.v11.got['w:0001'], at);
  // the second time it comes back by itself is no longer a first: tier by gap
  const b2 = G.snapshot(t, st); rec.succ.push([at + 9 * DAY, 9, 'd', 1000, 0]);
  assert.equal(G.tier(t, { correct: true, at: at + 9 * DAY }, b2), 2);
  // study cards, probes, sparks and the Cup are never graded as memory events
  assert.equal(G.tier({ key, fmt: 'study' }, { correct: true, at }, b2), 0);
  assert.equal(G.points({ key, ex: 'spark' }, { correct: true, at }, b2), 0);
});

test('a similar pair told apart: once per pair, only when its miss weight clears; a rare finish after 60+ days', () => {
  const st = fresh(); st.profile.twins = { miss: { 'k:h:ぬ~k:h:め': 1 } };
  const t = { ex: 'twins', seg: 'twins', edge: 'k:h:ぬ~k:h:め', key: 'k:h:ぬ#kana' };
  let b = G.snapshot(t, st); delete st.profile.twins.miss[t.edge];
  assert.equal(G.commit(t, { correct: true, at: T0 }, b), 15);
  assert.equal(st.game.v11.tw[t.edge], T0);
  st.profile.twins.miss[t.edge] = 1; b = G.snapshot(t, st); delete st.profile.twins.miss[t.edge];
  assert.equal(G.commit(t, { correct: true, at: T0 + DAY }, b), 0, 'once per pair');
  // a pair never mixed up earns nothing
  const t2 = { ex: 'twins', seg: 'twins', edge: 'k:h:あ~k:h:お' }; b = G.snapshot(t2, st);
  assert.equal(G.commit(t2, { correct: true, at: T0 }, b), 0);
  const key = 'w:0002#mean'; st.items[key] = { fsrs: { S: 90, D: 4, last: T0, reps: 6, lapses: 0 }, succ: [], ctxOk: [], ctx: [], seen: T0 };
  const tw = { key, ex: 'recall', fmt: 'choice4' }; b = G.snapshot(tw, st); st.items[key].succ.push([T0 + 61 * DAY, 61, 'x', 2000, 0]);
  G.commit(tw, { correct: true, at: T0 + 61 * DAY }, b);
  assert.equal(st.game.v11.rare['w:0002'], T0 + 61 * DAY);
});

test('levels: 100·(L−1)² + 8·(L−1)³ points; looks unlock only cosmetic options, limited by the level', () => {
  assert.deepEqual([0, 107, 108, 463, 464, 1115, 1116, 2112].map((p) => G.levelFor(p).level), [1, 1, 2, 2, 3, 3, 4, 5]);
  assert.equal(G.levelFor(G.levelBase(10)).level, 10); assert.equal(G.levelFor(G.levelBase(10) - 1).level, 9);
  assert.equal(G.levelBase(30), 100 * 29 * 29 + 8 * 29 * 29 * 29);
  assert.ok(G.UNLOCKS.every((u) => ['lantern', 'sky', 'roof'].indexOf(u.kind) >= 0 && u.level >= 2));
  const st = fresh();
  assert.equal(G.setLook(st, 'sky', 'snow', 5, T0), false, 'locked at level 5');
  assert.equal(G.setLook(st, 'sky', 'stars', 5, T0), true);
  assert.equal(G.look(st, 5).sky, 'stars');
  assert.equal(G.look(st, 2).sky, 'plain', 'an import cannot show a look above the level');
  assert.equal(G.nextUnlock(1).level, 2);
});

test('quests: up to three different kinds from the plan’s needs; progress only after the quest appeared; done refills; swap; never expire', () => {
  const st = fresh();
  for (let d = 0; d < 6; d++) { play(st, d * 4, 'q' + d, { responder: (tr, rr) => rr.next() < 0.88 }); }
  const now = T0 + 30 * DAY;
  const nd = G.quests.needs(st, content, now);
  assert.ok(nd.back, 'items ready after a gap');
  const added = G.quests.fill(st, content, now);
  const slots = st.game.v11.quests.slots;
  assert.ok(added.length >= 1 && slots.length <= 3);
  assert.equal(new Set(slots.map((s) => s.kind)).size, slots.length, 'different kinds');
  const back = slots.find((s) => s.kind === 'back');
  assert.equal(G.quests.progress(st, back), 0, 'earlier recalls do not count');
  assert.ok(/^Bring back \d+ more (words|kana) after at least (a day|\d+ days|a week|three weeks)$/.test(G.quests.text(back)), G.quests.text(back));
  // every quest counts from the moment it appears, and its words say so (fresh-player run: "Meet 5 new kana 0/5" right after 7 were met)
  assert.deepEqual([{ kind: 'meet', scope: 'kana', target: 5 }, { kind: 'meet', scope: 'words', target: 1 }, { kind: 'organic', scope: 'kana', target: 1 }, { kind: 'organic', scope: 'words', target: 2 }, { kind: 'pair', target: 3 }, { kind: 'back', scope: 'words', gap: 21, target: 4 }].map(G.quests.text),
    ['Meet 5 more new kana', 'Meet 1 more new word', '1 more kana comes back by itself', '2 more words come back by themselves', 'Tell apart 3 more similar pairs you mixed up', 'Bring back 4 more words after at least three weeks']);
  // never expire: much later, the same slots are still there
  G.quests.check(st, content, now + 60 * DAY);
  assert.ok(st.game.v11.quests.slots.some((s) => s.id === back.id));
  // recalls after the quest appeared complete it
  const ids = []; for (const k in st.items) { const id = G.itemOf(k); if (ids.indexOf(id) < 0 && (back.scope === 'words' ? G.isWord(id) : G.isKana(id))) ids.push(id); }
  ids.slice(0, back.target).forEach((id, i) => { const r = st.items[id + (back.scope === 'kana' ? '#kana' : '#mean')]; r.succ.push([now + 1000 + i, back.gap + 1, 'z' + i, 1500, 0]); });
  const fin = G.quests.check(st, content, now + 2 * DAY);
  assert.ok(fin.some((d) => d.id === back.id));
  assert.ok(st.game.v11.quests.done.some((d) => d.id === back.id) && st.game.v11.quests.gone[back.id] > 0);
  assert.ok(!st.game.v11.quests.slots.some((s) => s.id === back.id));
  // swap: the slot is tombstoned and a different kind takes its place (when the plan has one)
  const s0 = st.game.v11.quests.slots[0];
  if (s0) { const n = G.quests.swap(st, content, s0.id, now + 3 * DAY); assert.ok(st.game.v11.quests.gone[s0.id] > 0); if (n) assert.notEqual(n.kind, s0.kind); }
  // a beginner on day one: a "meet" quest, never a gap quest
  const b = fresh(); const nb = G.quests.needs(b, content, T0);
  assert.ok(nb.meet && !nb.back && nb.meet.scope === 'kana');
});

test('cards: one per word that came back by itself; stable finish; rare finish after 60+ days; reveal once', () => {
  const st = fresh();
  for (let d = 0; d < 16; d++) { const r = play(st, d * 3, 'c' + d, { responder: () => true }); G.sync(st, r.end + 1000); }
  const c = G.cards.list(st, content);
  const gotWords = Object.keys(st.game.v11.got).filter((id) => id.indexOf('w:') === 0);
  assert.equal(c.length, gotWords.length);
  assert.ok(c.length > 0, 'some words came back by themselves over 45 days');
  assert.ok(c.every((x) => G.cards.FINISH.indexOf(x.finish) >= 0 && x.jp && x.met != null && x.scenes >= 1));
  assert.equal(G.cards.finishOf('w:0007', false), G.cards.finishOf('w:0007', false));
  st.game.v11.rare[c[0].id] = T0;
  assert.ok(G.cards.RARE.indexOf(G.cards.list(st, content)[0].finish) >= 0 && G.cards.list(st, content)[0].rare);
  const rv = G.cards.toReveal(st, content, 0, 1);
  assert.equal(rv.length, 1);
  G.cards.markRevealed(st, rv.map((x) => x.id), T0 + 99 * DAY);
  assert.ok(G.cards.list(st, content).find((x) => x.id === rv[0].id).revealed);
  assert.ok(!G.cards.toReveal(st, content, 0, 5).some((x) => x.id === rv[0].id));
});

test('the wraps’ points equal the ledger: per session, the sum of commit() is its ledger row plus the first-time bonuses (review C7)', () => {
  const st = fresh();
  let checked = 0;
  for (let d = 0; d < 12; d++) {
    const v0 = G.view(st), got0 = Object.keys(v0.got).length, tw0 = Object.keys(v0.tw).length;
    const r = play(st, d * 2, 'c7' + d, { responder: (tr, rr) => rr.next() < 0.88, seg: true });
    const v1 = G.view(st), dGot = Object.keys(v1.got).length - got0, dTw = Object.keys(v1.tw).length - tw0;
    assert.equal(r.pts, G.sessionPoints(st, r.sid) + 50 * dGot + 15 * dTw, 'session ' + d);
    G.sync(st, r.end + 1000);
    const row = st.game.v11.pts[r.sid];
    assert.equal(row ? row[0] : 0, G.sessionPoints(st, r.sid), 'ledger row of session ' + d);
    if (G.sessionPoints(st, r.sid) > 0 && dTw > 0) checked++;
  }
  assert.ok(checked >= 5, 'sessions with recall points and pairs told apart: ' + checked);
});
