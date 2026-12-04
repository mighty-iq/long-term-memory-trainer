// Your experiments, the sleep bridge and the welcome-back round in the core.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js', 'src/engine/session.js', 'src/engine/plan.js', 'src/engine/experiments.js', 'tests/sim/fixture.js', 'tests/sim/learner.js']) load(f);
const DAY = 86400000, T0 = Date.UTC(2026, 4, 4, 19, 0, 0), X = M.experiments;
const content = M.fixture.content({ words: 400, seed: 6 });
const fresh = () => ({ items: {}, profile: { id: 'p1', stage: 1, placement: { kana: true }, settings: { retention: 0.85, minutes: 10 } }, log: [], sessions: [], game: {} });
// Plays `days` daily sessions with a simulated learner; returns per-trial records { day, key, phase, ctx, xpTest, fmt }.
function run(st, days, o) {
  o = o || {};
  const L = M.sim.learner(1, 'xp'), seen = [];
  for (let d = 0; d < days; d++) {
    if (o.skip && o.skip(d)) continue;
    let now = T0 + d * DAY + (o.hour != null ? (o.hour(d) - 19) * 3600000 : 0);
    const s = M.session.create(st, content, now, M.rng.make('x' + d), Object.assign({ minutes: 10 }, o.opts ? o.opts(d) : {}));
    for (let tr; (tr = s.next(now)); ) { const r = L.respond(tr, now, 0); s.record(r.result); seen.push({ day: d, key: tr.key, phase: tr.phase, ctx: tr.ctx, xpTest: !!tr.xpTest, fmt: tr.fmt, at: r.result.at }); now = r.result.at + 1500; }
    st.sessions.push({ id: 's' + d, start: T0 + d * DAY, end: now, n: 1 });
  }
  return seen;
}
const st = fresh(), trials = run(st, 26);
const recs = () => Object.keys(st.items).filter((k) => st.items[k].xp).map((k) => ({ key: k, r: st.items[k] }));

test('assignment: words only, at first meeting; 16 in the spacing test (8 + 8); the scene test alternates through week 3', () => {
  const R = recs();
  assert.ok(R.every((x) => x.key.indexOf('w:') === 0 && /#mean$/.test(x.key)));
  const sp = R.filter((x) => x.r.xp.s), sc = R.filter((x) => x.r.xp.c);
  assert.equal(sp.length, 16); assert.equal(sp.filter((x) => x.r.xp.s === 'm').length, 8);
  assert.ok(Math.abs(sc.filter((x) => x.r.xp.c === 's').length - sc.filter((x) => x.r.xp.c === 'v').length) <= 1);
  const start = st.game.xp.start;
  assert.ok(sc.every((x) => M.util.dayIndex(x.r.xp.at, 0) - start < 21) && sp.every((x) => M.util.dayIndex(x.r.xp.at, 0) - start < 14));
  const late = Object.keys(st.items).filter((k) => /^w:.*#mean$/.test(k) && M.util.dayIndex(st.items[k].first, 0) - start >= 21);
  assert.ok(late.length > 0 && late.every((k) => !st.items[k].xp), 'words met after week 3 have no arm');
});
test('crammed words: three extra retrievals in their learning session, nothing on days 1–6, one test at 7+ days', () => {
  for (const x of recs().filter((y) => y.r.xp.s === 'm')) {
    const d0 = M.util.dayIndex(x.r.xp.at, 0) - M.util.dayIndex(T0, 0), mine = trials.filter((t) => t.key === x.key);
    const first = mine.filter((t) => t.day === d0 && t.fmt !== 'study').length;
    assert.ok(first >= 3, x.key + ' learning-session retrievals ' + first);
    assert.ok(mine.every((t) => t.day === d0 || t.day >= d0 + 7), x.key + ' reviewed during the hold: ' + mine.map((t) => t.day).join(','));
    if (d0 + 7 < 26) assert.equal(mine.filter((t) => t.xpTest).length, 1, x.key + ' tests');
  }
});
test('the outcome trial: the first retrieval 7+ days on, in a never-seen context, logged with xo:1 and stored on the record', () => {
  let n = 0;
  for (const x of recs()) {
    const d0 = M.util.dayIndex(x.r.xp.at, 0) - M.util.dayIndex(T0, 0);
    if (d0 + 7 >= 26) continue;
    const mine = trials.filter((t) => t.key === x.key), test = mine.find((t) => t.xpTest);
    assert.ok(test, x.key + ' has a test'); n++;
    assert.ok(test.day >= d0 + 7 && !mine.some((t) => t.day >= d0 + 7 && t.at < test.at), x.key + ' test is the first retrieval 7+ days on');
    const before = mine.filter((t) => t.at < test.at).map((t) => M.util.shortId(t.ctx.id));
    assert.ok(before.indexOf(M.util.shortId(test.ctx.id)) < 0, x.key + ' test context was seen before');
    assert.ok(x.r.xp.o === 0 || x.r.xp.o === 1);
  }
  assert.ok(n >= 20, 'tests ' + n);
  const from = st.log[0].at, kept = recs().filter((x) => x.r.xp.oAt >= from).length; // the log keeps its last 2,000 entries
  assert.equal(st.log.filter((e) => e.xo === 1).length, kept);
});
test('steady words keep their anchor scene before the test; shifting words see other sentences or scenes', () => {
  let steady = 0, shifting = 0;
  for (const x of recs()) {
    const pre = trials.filter((t) => t.key === x.key && !t.xpTest && t.fmt !== 'study' && (!x.r.xp.oAt || t.at < x.r.xp.oAt));
    const scenes = new Set(pre.map((t) => [t.ctx.sent, t.ctx.place, t.ctx.who].join('|')));
    if (x.r.xp.c === 's') { assert.ok(scenes.size <= 1, x.key + ' steady saw ' + [...scenes].join(' / ')); steady++; }
    else if (pre.length >= 5) { if (scenes.size > 1) shifting++; }
  }
  assert.ok(steady > 10 && shifting > 5, steady + ' steady, ' + shifting + ' shifting');
});
test('status, reveal and words: numbers from one tally, default arm kept unless the other wins clearly', () => {
  const s = X.status(st, T0 + 26 * DAY, 0);
  assert.ok(['ready', 'waiting'].indexOf(s.sp.phase) >= 0, s.sp.phase);
  const t = X.tally(st);
  assert.equal(s.sp.arms.m.ok, t.sp.m.ok);
  const fake = (o) => ({ arms: o, result: X.decide('p', 'm', o) });
  const close = fake({ p: { n: 8, ok: 5 }, m: { n: 8, ok: 6 } });
  assert.equal(close.result.winner, 'p'); assert.ok(/Cramming came out ahead, but .*at least 20 words a side.*stays spaced, the research default/.test(X.text('sp', close)), X.text('sp', close));
  // science review S4: 3 of 8 against 7 of 8 used to switch (≥ 8 a side, ≥ 20 points); 8 a side never can now
  const was = fake({ p: { n: 8, ok: 3 }, m: { n: 8, ok: 7 } });
  assert.equal(was.result.winner, 'p'); assert.ok(/Cramming came out ahead/.test(X.text('sp', was)) && /stays spaced/.test(X.text('sp', was)));
  const clear = fake({ p: { n: 20, ok: 8 }, m: { n: 20, ok: 17 } });
  assert.equal(clear.result.winner, 'm'); assert.ok(/cramming won clearly/.test(X.text('sp', clear)));
  const notYet = fake({ p: { n: 22, ok: 12 }, m: { n: 22, ok: 15 } });
  assert.equal(notYet.result.winner, 'p'); assert.ok(/could still be chance/.test(X.text('sp', notYet)));
  const win = fake({ p: { n: 8, ok: 7 }, m: { n: 8, ok: 3 } });
  assert.ok(/7 of 8/.test(X.text('sp', win)) && /3 of 8/.test(X.text('sp', win)) && /Spacing came out ahead/.test(X.text('sp', win)));
  assert.ok(/Spacing wins for you/.test(X.text('sp', fake({ p: { n: 20, ok: 17 }, m: { n: 20, ok: 8 } }))));
  assert.ok(/Too close to call/.test(X.text('sp', fake({ p: { n: 8, ok: 5 }, m: { n: 8, ok: 5 } }))));
  const sc = { arms: { v: { n: 30, ok: 18 }, s: { n: 30, ok: 21 } } }; sc.result = X.decide('v', 's', sc.arms);
  assert.ok(sc.result.winner === 'v' && /One steady scene came out ahead, but a gap this size could still be chance, so every word now gets changing scenes/.test(X.text('sc', sc)));
  const st2 = JSON.parse(JSON.stringify(st));
  const r = X.reveal(st2, T0 + 40 * DAY, 0, 'sp') || X.reveal(st2, 'sp', T0 + 40 * DAY, 0);
  assert.ok(r && r.phase === 'revealed' && st2.game.xp.winner.sp, 'revealed');
  assert.equal(X.status(st2, T0 + 41 * DAY, 0).sp.phase, 'revealed');
});
test('sleep bridge: learning hour on records; the first relearn logs fr, gh and lh; morning sessions put last evening first', () => {
  const k = Object.keys(st.items).find((x) => /#mean$/.test(x));
  assert.equal(st.items[k].lh, 19);
  const fr = st.log.filter((e) => e.fr === 1);
  assert.ok(fr.length > 30 && fr.every((e) => e.gh >= 12 && e.lh === 19), 'first relearns ' + fr.length);
  const s2 = fresh();
  run(s2, 3, { hour: (d) => (d === 2 ? 21 : 10) }); // two morning sessions, then an evening one
  const morning = T0 + 3 * DAY - 11 * 3600000; // day 3, 08:00
  const due = M.session.create(s2, content, morning, M.rng.make('b'), { minutes: 10, bridgeFirst: true })._debug.due().filter((d) => !d.fresh);
  const nb = due.filter((d) => d.bridge).length;
  assert.ok(nb >= 3, 'evening words due ' + nb);
  assert.ok(due.slice(0, nb).every((d) => d.bridge), 'last evening\'s words come first');
  assert.ok(due.slice(0, nb).every((d) => s2.items[d.key].lh === 21));
});
test('welcome back: after a 10-day break the session opens with a longer warm-up of likely-kept items', () => {
  const s3 = fresh(); run(s3, 8);
  const now = T0 + 18 * DAY;
  const plain = M.session.create(JSON.parse(JSON.stringify(s3)), content, now, M.rng.make('w'), { minutes: 10 });
  const back = M.session.create(s3, content, now, M.rng.make('w'), { minutes: 10, welcome: true });
  const phases = (s) => { const out = []; let t = now; for (let tr, i = 0; (tr = s.next(t, t - now)) && i < 40; i++) { out.push(tr.phase); t += 5000; s.record({ id: tr.id, key: tr.key, correct: true, near: false, rtMs: 2000, hint: false, ctxId: tr.ctx.id, at: t }); } return out; };
  const a = phases(plain).filter((p) => p === 'warm').length, b = phases(back).filter((p) => p === 'warm').length;
  assert.ok(b >= 8 && b > a, 'warm-up ' + a + ' → ' + b);
});

test('science review S4: with equal arms the experiments almost never leave the research default', () => {
  assert.ok(Math.abs(X.fisher(3, 8, 7, 8) - 476 / 8008) < 1e-9, 'Fisher tail by hand: 476/8008');
  const rng = M.rng.make('null'), arm = (n, p) => { let k = 0; for (let i = 0; i < n; i++) if (rng.next() < p) k++; return { n, ok: k }; };
  for (const n of [8, 20, 40]) {
    let sw = 0, old = 0; const N = 3000;
    for (let i = 0; i < N; i++) {
      const a = { p: arm(n, 0.7), m: arm(n, 0.7) };
      if (X.decide('p', 'm', a).winner === 'm') sw++;
      if (n >= 8 && a.m.ok / n - a.p.ok / n >= 0.2) old++;
    }
    console.log('  [S4] null, ' + n + ' a side: switches ' + (sw / N).toFixed(3) + ' (old rule ' + (old / N).toFixed(3) + ')');
    assert.ok(sw / N < 0.05, n + ' a side: false switches ' + sw / N);
    if (n === 8) assert.equal(sw, 0, '8 a side never switches');
  }
});
