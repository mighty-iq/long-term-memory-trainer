// Weekly Cup: UTC ISO weeks, one set per tier and week for everyone, no item records, the three-day recall, share text.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js', 'src/engine/session.js', 'src/engine/plan.js', 'src/engine/cup.js', 'tests/sim/fixture.js']) load(f);
const DAY = 86400000, C = M.cup;
const content = M.fixture.content({ words: 900, seed: 21 });
const T = Date.UTC(2026, 11, 4, 10, 0, 0);
const player = (nWords) => { const st = { items: {}, log: [], sessions: [{ id: 'a', end: T - DAY }], profile: { id: 'p' + nWords, settings: {} }, game: {} }; content.words.slice(0, nWords).forEach((w) => { st.items[w.id + '#mean'] = { fsrs: { S: 3, D: 5, last: T - DAY, reps: 2, lapses: 0 }, succ: [], upd: 1 }; }); return st; };

test('ISO weeks in UTC', () => {
  assert.equal(C.week(Date.UTC(2026, 0, 1, 12)), '2026-W01');
  assert.equal(C.week(Date.UTC(2026, 11, 4, 23, 59)), '2026-W49');
  assert.equal(C.week(Date.UTC(2027, 0, 1, 0, 1)), '2026-W53');
  assert.equal(C.week(Date.UTC(2027, 0, 4, 0, 0)), '2027-W01');
  assert.equal(C.week(Date.UTC(2026, 11, 7)), '2026-W50');
});
test('tiers by words known; the same seed for every player of a tier and week; the tier holds once played', () => {
  assert.deepEqual([10, 60, 300, 800].map((n) => C.tierOf(player(n), content)), [1, 2, 3, 4]);
  const a = C.spec(player(60), content, T), b = C.spec(player(120), content, T + 2 * DAY); // Friday and Sunday of one week
  assert.equal(a.seed, b.seed); assert.equal(a.tier, 2);
  assert.notEqual(C.spec(player(60), content, T + 7 * DAY).seed, a.seed);
  const st = player(60); st.game['cup:' + a.week] = { tier: 2, parts: {}, playedAt: T };
  content.words.slice(60, 300).forEach((w) => { st.items[w.id + '#mean'] = { fsrs: { S: 1, D: 5, last: T, reps: 1, lapses: 0 } }; });
  assert.equal(C.spec(st, content, T + DAY).tier, 2, 'tier fixed for the week once played');
});
test('fresh words: six distinct words of the band past the tier, four distinct options with the answer once', () => {
  const sp = C.spec(player(60), content, T), set = C.words(content, sp.seed, sp.tier);
  assert.equal(set.items.length, 6); assert.equal(new Set(set.items.map((w) => w.id)).size, 6);
  assert.ok(set.items.every((w) => w.band === 2));
  const seg = M.plan.segments['cup-words'].create({ content, fixed: Object.assign({}, sp, { part: { id: 'cup-words', phase: 'learn' } }) });
  const tr = []; for (let t; (t = seg.next()); ) { tr.push(t); seg.record({ correct: true }); }
  assert.equal(tr.filter((t) => t.fmt === 'study').length, 6); assert.equal(tr.filter((t) => t.ex === 'cup-test').length, 6);
  for (const t of tr.filter((x) => x.ex === 'cup-test')) { assert.equal(t.options.length, 4); assert.equal(new Set(t.options).size, 4); assert.equal(t.options.filter((o) => o === t.answer).length, 1); assert.equal(t.options[t.answerIdx], t.answer); }
});
test('the plan in Cup mode: identical trials for different players, no core, no item records, logs marked fixed', () => {
  const run = (st) => { const sp = C.spec(st, content, T); const p = M.plan.create(st, content, T, M.rng.make('any' + Object.keys(st.items).length), { mode: 'cup', cup: sp, minutes: 6 });
    const out = []; let now = T; for (let t; (t = p.next(now, now - T)); ) { out.push([t.seg, t.ex, t.key, (t.options || []).join('|')].join(' ')); now += 3000; p.record({ id: t.id, key: t.key, correct: true, near: false, rtMs: 1000, hint: false, at: now }); }
    return { out, sum: p.summary(), sp }; };
  const A = player(60), B = player(140), before = JSON.stringify(B.items);
  const a = run(A), b = run(B);
  assert.deepEqual(a.out, b.out); assert.ok(a.out.length >= 12);
  assert.ok(a.out.every((x) => x.indexOf('core ') !== 0));
  assert.equal(JSON.stringify(B.items), before);
  assert.ok(B.log.length > 0 && B.log.every((e) => e.fixed === 1));
  const r = C.save(B, b.sp, b.sum, T);
  assert.equal(r.parts.words.n, 6); assert.equal(r.parts.words.ok, 6); assert.equal(r.tier, 2);
});
test('three days on: the recall opens on day 3, closes after it is done or after day 8; share text has no answers', () => {
  const st = player(60), sp = C.spec(st, content, T);
  st.game['cup:' + sp.week] = { week: sp.week, tier: 2, parts: { words: { n: 6, ok: 5, marks: [1, 1, 0, 1, 1, 1] } }, playedAt: T, upd: T };
  assert.equal(C.retestDue(st, T + 2 * DAY), null);
  assert.equal(C.retestDue(st, T + 3 * DAY), sp.week);
  assert.equal(C.retestDue(st, T + 9 * DAY), null);
  const rs = C.retestSpec(st, content, T + 3 * DAY);
  assert.deepEqual(rs.parts.map((p) => p.phase), ['test3']);
  st.game['cup:' + sp.week].parts.words3 = { n: 6, ok: 4 }; st.game['cup:' + sp.week].retestAt = T + 3 * DAY;
  assert.equal(C.retestDue(st, T + 4 * DAY), null);
  const text = C.share(st, sp.week);
  assert.ok(text.indexOf(sp.week) >= 0 && /group 2/.test(text) && text.indexOf('https://discord.gg/chmr') >= 0);
  assert.ok(/●●○●●● 5\/6/.test(text) && /●●●●○○ 4\/6/.test(text), text);
  for (const w of C.words(content, sp.seed, 2).items) { assert.ok(text.indexOf(w.gloss[0]) < 0 && text.indexOf(w.kana) < 0, 'no answers in the card'); }
});

test('fresh-words options: every option is a studied word\'s gloss, never another sense of the answer (review I4)', () => {
  const C = (typeof content !== 'undefined' && content) || M.content;
  let n = 0, seenAnswer = 0;
  for (let k = 0; k < 40; k++) {
    for (const tier of [1, 2, 3, 4]) {
      const seg = M.plan.segments['cup-words'].create({ content: C, fixed: { seed: 'rv-' + k, tier, part: { phase: 'learn' } } }, 240000);
      const studied = [];
      for (let t; (t = seg.next()); ) {
        if (t.fmt === 'study') { studied.push(t.item); continue; }
        n++;
        assert.equal(t.options.length, 4, 'four options');
        const studiedGloss = new Set(studied.map((w) => w.gloss[0]));
        for (const o of t.options) assert.ok(studiedGloss.has(o), 'option ' + o + ' was studied');
        const mine = new Set(t.item.gloss.map((g) => g.toLowerCase().trim()));
        for (const o of t.options) if (o !== t.answer) assert.ok(!mine.has(o.toLowerCase().trim()), 'foil ' + o + ' is a sense of the answer');
        if (t.options.indexOf(t.answer) >= 0) seenAnswer++;
      }
    }
  }
  assert.ok(n > 500 && seenAnswer === n, 'answers present: ' + seenAnswer + '/' + n);
});

// Code review C1, P2: an early quit leaves the week open; a finished run stores the marks in answer order.
test('code review C1, P2: a run ended early stores nothing and the Cup stays playable; a full run keeps per-question marks', () => {
  const run = (st, quitAfter, answer) => { const sp = C.spec(st, content, T); const p = M.plan.create(st, content, T, M.rng.make('c1'), { mode: 'cup', cup: sp, minutes: 6 });
    let now = T, k = 0; for (let t; (t = p.next(now, now - T)) && k < quitAfter; k++) { now += 3000; p.record({ id: t.id, key: t.key, correct: t.fmt === 'study' ? true : answer(k), near: false, rtMs: 1000, hint: false, ctxId: 'x', at: now }); }
    return { sum: p.summary(), sp }; };
  const st = player(60), early = run(st, 4, () => true);
  assert.equal(C.complete(early.sum), false);
  assert.equal(C.save(st, early.sp, early.sum, T), null, 'nothing stored');
  assert.equal(C.record(st, early.sp.week), null, 'the week is still open: Play the Cup returns');
  assert.equal(C.retestDue(st, T + 3 * DAY), null);
  const sw = early.sum.segs.find((s) => s.id === 'cup-words');
  assert.ok(!sw || sw.n < 6);
  let i = 0; const full = run(st, 999, () => (i++ % 3) !== 1);
  assert.ok(C.complete(full.sum));
  const r = C.save(st, full.sp, full.sum, T);
  assert.ok(r && r.playedAt === T && r.parts.words.n === 6);
  const w = full.sum.segs.find((s) => s.id === 'cup-words');
  assert.deepEqual(r.parts.words.marks, w.marks, 'marks pass through the plan summary');
  assert.equal(r.parts.words.marks.length, 6);
  assert.ok(r.parts.words.marks.some((m, j) => j > 0 && m > r.parts.words.marks[j - 1]), 'answer order, not sorted: ' + r.parts.words.marks.join(''));
  const grid = C.share(st, full.sp.week).split('\n').find((l) => /^Fresh words/.test(l));
  assert.ok(grid.indexOf(r.parts.words.marks.map((m) => (m ? '●' : '○')).join('')) > 0, grid);
  // the retest: ended early it stays due; finished, it closes
  const due = C.retestDue(st, T + 3 * DAY), rs = C.retestSpec(st, content, T + 3 * DAY);
  assert.equal(due, full.sp.week); rs.week = due; // as the Home panel does
  const p3 = M.plan.create(st, content, T + 3 * DAY, M.rng.make('c3'), { mode: 'cup', cup: rs, minutes: 3 });
  let now = T + 3 * DAY; for (let t, k = 0; (t = p3.next(now, now - T - 3 * DAY)) && k < 2; k++) { now += 3000; p3.record({ id: t.id, key: t.key, correct: true, near: false, rtMs: 900, hint: false, ctxId: 'x', at: now }); }
  assert.equal(C.save(st, rs, p3.summary(), now), null);
  assert.equal(C.retestDue(st, T + 3 * DAY + 3600000), due, 'the three-day recall is still open');
});
