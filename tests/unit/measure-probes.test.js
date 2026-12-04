// Probe schedule (PLAN §8, R3 5c): simulated players over ten weeks. Day 1 is play only; run-in then two baseline runs
// per probe, each on its own day; delayed parts inside their windows; bursts every 21 days after the baseline (two runs
// per probe on different days); "Not now" waits for tomorrow; an interrupted run is voided and the next uses a new form.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/actr.js', 'src/engine/glyphs.js', 'src/engine/lures.js', 'src/engine/probe-tasks.js', 'src/engine/probes.js', 'src/engine/probe-seg.js']) load(f);
for (const c of ['meta', 'kana', 'words', 'probe']) load('src/content/' + c + '.js');
const P = M.probes, DAY = 86400000, HOUR = 3600000, T0 = Date.UTC(2026, 2, 2, 18, 0, 0);

function answers(t, rng) {
  switch (t.step) {
    case 'intro': return { exp: 3 };
    case 'n2-study': return { shown: t.seq.length, ms: 108000 };
    case 'n2-recall': return { r: t.order.map((i) => [i, rng.next() < 0.6 ? t.words[i].gloss : '', 3000]) };
    case 'n2-recog': return { r: t.items.map((it, k) => [k, rng.next() < 0.8 ? it.answerIdx : (it.answerIdx + 1) % 4, 1500]) };
    case 'm1-learn': {
      const Lr = M.probeTasks.m1.learner({ pairs: t.pairs }, M.rng.make(t.seed)), tr = [];
      for (let s = 0; s < 90;) { const x = Lr.next(s); const ok = x.kind === 'study' || rng.next() < 0.8; Lr.record(x.i, x.kind, ok, 1.6, s); tr.push([x.i, x.kind === 'study' ? 0 : 1, ok ? 1 : 0, x.kind === 'study' ? null : 1600, s * 1000]); s += 2.5; }
      return { tr };
    }
    case 'm1-test': return { r: t.items.map((it, k) => [k, it.answerIdx, 1500]) };
    case 'm2-run': return { r: t.ans.map((a, i) => [i, rng.next() < 0.7 ? a : 2, 900]) };
    case 'f1-base': return { r: t.pairs.map((p, i) => [i, p.same ? 0 : 1, 800]) };
    case 'f1-pm': return { r: t.pairs.map((p, i) => [i, p.same ? 0 : 1, 850]), taps: t.pairs.map((p, i) => (p.cue ? [i, 500] : null)).filter(Boolean) };
    case 'f1-retro': return { chosen: t.answerIdx };
    case 'f2-map': return { r: t.map.ask.map((o) => [o, t.map.cells[o], 1200]), fill: [] };
    default: return {};
  }
}
// One session at `now`: the opener (if the plan would get one) answered by a simulated player; returns what ran.
function session(state, now, o) {
  o = o || {};
  const id = P.due(state, now, 0, M.content), ran = [];
  if (id && !o.noProbe) {
    const seg = M.probeSeg.create({ state, content: M.content, now, tz: 0, rng: M.rng.make('s' + now), fixed: null }, o.budget || 135000);
    const rng = M.rng.make('a' + now);
    let n = 0, at = now;
    for (let t; (t = seg.next(at)); ) {
      t.id = 'x' + now + '-' + (++n);
      if (o.later && t.step === 'intro') t.out = { later: 1 };
      else if (o.cut && t.step !== 'intro' && t.step !== 'inst') break; // the page closes mid-run
      else t.out = answers(t, rng);
      at += 20000;
      seg.record({ id: t.id, at, correct: true });
      if (t.step === 'intro') ran.push(t.pk + ':' + t.part);
    }
  }
  state.sessions.push({ id: 'S' + now, start: now, end: now + 900000, activeMs: 900000, n: 50, correct: 40, newN: 8 });
  return { id, ran };
}
const fresh = (id) => ({ profile: { id: id || 'player-a' }, sessions: [], probes: {}, items: {}, log: [] });

test('day 1 is play only: no probe in the first session or on the first day', () => {
  const st = fresh();
  assert.equal(session(st, T0).id, null);
  assert.equal(session(st, T0 + 2 * HOUR).id, null, 'second session of day 1');
  assert.ok(session(st, T0 + DAY).id, 'day 2 opens with a probe');
});

test('daily player: run-in and baseline per probe on separate days, delayed parts in their windows, then bursts every 21 days', () => {
  const st = fresh('daily'), byDay = [];
  for (let d = 0; d < 75; d++) byDay.push(session(st, T0 + d * DAY + (d % 3) * HOUR).ran);
  // no probe on day 0
  assert.deepEqual(byDay[0], []);
  for (const p of P.TYPES) {
    const rs = P.recs(st, p).filter((r) => !r.void);
    const ph = rs.map((r) => r.ph);
    assert.deepEqual(ph.slice(0, 3), ['runin', 'base', 'base'], p + ' phases ' + ph.join(','));
    assert.equal(new Set(rs.map((r) => r.day)).size, rs.length, p + ': one run a day');
    for (const r of rs) {
      for (const part of P.PARTS[p].slice(1)) {
        const x = r.parts[part];
        if (!x || x.missed) continue;
        const h = (x.done - r.parts.main.done) / HOUR, w = P.params.win[part];
        assert.ok(h >= w[0] - 1 && h <= w[1] + 1, p + ' ' + part + ' at ' + h.toFixed(1) + ' h');
      }
    }
  }
  const D = P.d0(st, 0);
  assert.ok(D != null && D <= M.util.dayIndex(T0, 0) + 30, 'baseline done within a month of daily play (day ' + (D - M.util.dayIndex(T0, 0)) + ')');
  for (const p of P.TYPES) {
    const b = P.recs(st, p).filter((r) => r.ph === 'burst');
    const k1 = b.filter((r) => r.k === 1);
    assert.equal(k1.length, 2, p + ': two runs in burst 1');
    k1.forEach((r) => assert.ok(r.day >= D + 21 && r.day < D + 21 + 14, p + ' burst day ' + (r.day - D)));
    assert.equal(new Set(k1.map((r) => r.day)).size, 2);
  }
  // between the baseline and the first burst only delayed parts run
  for (let d = 0; d < 75; d++) {
    const day = M.util.dayIndex(T0, 0) + d;
    if (day > D + 1 && day < D + 21) for (const x of byDay[d]) assert.ok(!x.endsWith(':main'), 'new run between bursts on day ' + (day - D) + ': ' + x);
  }
  // nothing is ever scheduled twice for the same part
  for (const p of P.TYPES) for (const r of P.recs(st, p)) for (const part of P.PARTS[p]) assert.ok(!(r.parts[part] && r.parts[part].done && r.parts[part].missed));
});

test('a player who skips days misses windows; missed parts are recorded, not run late', () => {
  const st = fresh('gappy'), days = [0, 1, 4, 5, 13, 14, 15, 30, 31];
  for (const d of days) session(st, T0 + d * DAY);
  const n2 = P.recs(st, 'n2').filter((r) => P.mainDone(r));
  assert.ok(n2.length >= 1);
  const any = n2.some((r) => (r.parts.t1 && r.parts.t1.missed) || (r.parts.t7 && r.parts.t7.missed));
  assert.ok(any, 'some delayed part was missed and marked');
  for (const r of n2) for (const part of ['t1', 't7']) { const x = r.parts[part]; if (x && x.done) { const h = (x.done - r.parts.main.done) / HOUR; assert.ok(h <= P.params.win[part][1] + 1, part + ' run late at ' + h); } }
});

test('"Not now" skips probes for the rest of the day; an interrupted run is voided and the next run gets a new form', () => {
  const st = fresh('later');
  session(st, T0);
  const r1 = session(st, T0 + DAY, { later: true });
  assert.ok(r1.id);
  assert.equal(P.due(st, T0 + DAY + HOUR, 0), null, 'deferred today');
  assert.ok(P.due(st, T0 + 2 * DAY, 0), 'back tomorrow');
  const first = P.order(st)[0];
  session(st, T0 + 2 * DAY, { cut: true });
  const rec = P.recs(st, first)[0];
  assert.ok(rec && !P.mainDone(rec), 'started, not finished');
  P.tidy(st, T0 + 2 * DAY + 3 * HOUR);
  assert.equal(rec.void, 1, 'voided after two hours');
  session(st, T0 + 3 * DAY);
  const r2 = P.recs(st, first).filter((r) => !r.void)[0];
  assert.ok(r2 && r2.n === 2 && r2.form.seed !== rec.form.seed, 'new run, new form');
  assert.equal(r2.ph, 'runin', 'the void run did not count');
});

test('one opener chains a short delayed part with a new run when the budget allows, never beyond budget + grace', () => {
  const st = fresh('chain');
  for (let d = 0; d < 20; d++) {
    const now = T0 + d * DAY, parts = P.planParts(st, now, 0, 135000, M.content, true);
    const est = parts.reduce((s, q) => s + q.est, 0);
    if (parts.length > 1) assert.ok(est <= 135000 + P.params.grace, 'estimate ' + est);
    assert.ok(parts.filter((q) => q.isNew).length <= 1);
    session(st, now);
  }
});

test('N2 uses each word set once, in a per-player order; the opener lists the set\'s clips for the lazy packs', () => {
  const a = P.setOrder({ profile: { id: 'a' } }, 12), b = P.setOrder({ profile: { id: 'b' } }, 12);
  assert.deepEqual(a.slice().sort((x, y) => x - y), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.notDeepEqual(a, b);
  const st = fresh('aud');
  session(st, T0);
  P.force('n2');
  const keys = M.probeSeg.audio({ state: st, content: M.content, now: T0 + DAY, tz: 0 });
  assert.equal(keys.length, 12);
  P.force(null);
});

test('forced runs (tests, playtest) are marked try and never count in the schedule or the meters', () => {
  const st = fresh('try');
  session(st, T0);
  P.force('m2');
  session(st, T0 + DAY);
  const r = P.recs(st, 'm2')[0];
  assert.equal(r.ph, 'try');
  assert.equal(P.valid(st, 'm2').length, 0);
  assert.equal(P.runs(st, 'm2', 0).length, 0);
});
