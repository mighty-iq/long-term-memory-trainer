// Stories: tokens and coverage, choice by coverage / series order / re-encounters / re-reads, the reading trial, the
// check right after a story (open detail types only), history, and the Weekly Cup's fixed story.
load('tests/unit/organic-helpers.js');
const { DAY, T0, C, blank, know, ctx, drive } = M.orgT, S = M.stories;

test('tokens: one per word run, grammar-only parts, names; punctuation is not a token', () => {
  const st = C.stories[0], t = S.tokens(st);
  assert.ok(t.length >= 30);
  assert.ok(t.every((x) => x.w || x.g || x.n));
  assert.ok(t.some((x) => x.n === 'ユキ'));
  // 行 + き + ました share w:0032 → one token in the first line
  const l1 = []; let prev = null;
  for (const p of st.lines[0].parts) { if (p.w) { if (p.w !== prev) l1.push(p.w); prev = p.w; } else prev = null; }
  assert.equal(l1.filter((w) => w === 'w:0032').length, 1);
});

test('coverage: unknown non-target words and untaught grammar count; targets and names do not', () => {
  const st = C.stories[0], s = blank();
  let c = S.coverage(st, S.known(s));
  assert.ok(c.cov < 0.5, 'nothing known: low coverage ' + c.cov);
  know(s, 250, T0, { stage: 2 });
  c = S.coverage(st, S.known(s));
  assert.equal(c.cov, 1); assert.deepEqual(c.unkW, []); assert.deepEqual(c.unkG, []);
  // forget one target: coverage stays 1 (targets may be new), but it is listed as a new target
  delete s.items[st.targets[0] + '#mean'];
  c = S.coverage(st, S.known(s));
  assert.equal(c.cov, 1); assert.deepEqual(c.newTargets, [st.targets[0]]);
  // an untaught particle lowers coverage
  const s2 = know(blank(), 250, T0, { stage: 1 });
  assert.ok(S.coverage(st, S.known(s2)).cov < 0.98, 'stage-2 grammar untaught');
});

test('choice: first episodes only, in series order; coverage ≥ 98 %; the next episode after a finished one', () => {
  const s = know(blank(), 250, T0, { stage: 2 }), now = T0 + 3 * DAY;
  let c = S.candidates(s, C, now).filter((x) => !x.story.echo);
  const series = new Set(C.stories.filter((x) => x.band === 1 && !x.echo).map((x) => x.series));
  assert.equal(c.length, series.size, 'one candidate per band-1 series');
  assert.ok(c.every((x) => x.story.ep === 1 && x.kind === 'new' && x.cov >= 0.98));
  const first = c[0].story;
  S.noteRead(s, first, { seen: first.lines.length, done: true }, now);
  c = S.candidates(s, C, now + 1000);
  assert.ok(c.some((x) => x.story.series === first.series && x.story.ep === 2), 'episode 2 offered');
  assert.ok(!c.some((x) => x.story.id === first.id), 'a story just read is not offered again the same day');
  // an abandoned story is offered again; nothing past it in the series
  const s3 = know(blank(), 250, T0, { stage: 2 });
  S.noteRead(s3, first, { seen: 3, done: false }, now);
  c = S.candidates(s3, C, now + 1000);
  assert.ok(c.some((x) => x.story.id === first.id));
  assert.ok(!c.some((x) => x.story.series === first.series && x.story.ep > 1));
  // a beginner gets nothing
  assert.equal(S.candidates(know(blank(), 60, T0, { stage: 2 }), C, now).length, 0);
});

test('re-reads after widening gaps (1, 3, 7 … days), scored below new stories', () => {
  const s = know(blank(), 250, T0, { stage: 2 }), st = C.stories[0];
  let at = T0 + DAY;
  S.noteRead(s, st, { seen: 8, done: true }, at);
  const offered = (t) => S.candidates(s, C, t).find((x) => x.story.id === st.id);
  assert.ok(!offered(at + 0.5 * DAY)); assert.ok(offered(at + 1.01 * DAY));
  at += 1.01 * DAY; S.noteRead(s, st, { seen: 8, done: true }, at);
  assert.ok(!offered(at + 2.9 * DAY)); assert.ok(offered(at + 3.01 * DAY));
  const c = offered(at + 3.01 * DAY);
  assert.equal(c.kind, 'reread'); assert.ok(c.score < S.params.wNew + S.params.wDue * c.due + S.params.wYoung * c.young);
});

test('re-encounters: a story with more words near their review date scores higher', () => {
  const now = T0 + 20 * DAY, s = know(blank(), 250, T0, { stage: 2, S: 40, last: now - DAY });
  const base = S.candidates(s, C, now).map((x) => [x.story.id, x.score]);
  const target = base[base.length - 1][0], st = C.stories.find((x) => x.id === target);
  st.words.forEach((w) => { const r = s.items[w + '#mean']; if (r) r.fsrs = { S: 5, D: 5, last: now - 4 * DAY, reps: 3, lapses: 0 }; });
  const after = S.candidates(s, C, now);
  assert.equal(after[0].story.id, target, 'the story full of near-due words comes first');
  assert.ok(after[0].due >= 5);
});

test('segment: one reading trial, then the check (≤ 2 target words, 1 detail of an open type) only after reading to the end', () => {
  const now = T0 + 5 * DAY, s = know(blank(), 250, T0, { stage: 2 });
  const seg = S.createSegment(ctx(s, now, 'seg1'));
  const ts = drive(seg, now, (t) => (t.step === 'read' ? { out: { seen: 99, done: true, pred: { i: t.pred ? t.pred.answerIdx : 0, ok: true }, gl: 2 } } : { correct: t.answerIdx === 0 }));
  assert.equal(ts[0].step, 'read'); assert.equal(ts[0].fmt, 'study');
  const checks = ts.slice(1);
  assert.ok(checks.length >= 2 && checks.length <= 3, 'checks ' + checks.length);
  assert.ok(checks.filter((t) => t.ck === 'word').length <= 2 && checks.filter((t) => t.ck === 'detail').length <= 1);
  const open = M.sparks.OPEN0;
  checks.forEach((t) => {
    assert.ok(t.options.length >= 3 && t.answerIdx >= 0 && t.options[t.answerIdx] === t.answer);
    assert.equal(new Set(t.options).size, t.options.length, 'distinct options');
    if (t.ck === 'detail') assert.ok(open.indexOf(t.dtype) >= 0, 'detail type is open: ' + t.dtype);
  });
  const st = C.stories.find((x) => x.id === ts[0].story), h = S.hist(s, st.id);
  assert.equal(h.done, 1); assert.equal(h.seen, st.lines.length); assert.equal(h.gl, 2); assert.ok(h.fin);
  assert.equal(h.ck.length, checks.length);
  // the detail type asked in the check is now marked as asked (it is no longer first-ask material)
  const dt = checks.find((t) => t.ck === 'detail');
  if (dt) assert.ok(s.game['sparkT:' + dt.dtype] && s.game['sparkT:' + dt.dtype].first);
  // abandoned: no check, history shows the lines seen
  const s2 = know(blank(), 250, T0, { stage: 2 });
  const ts2 = drive(S.createSegment(ctx(s2, now, 'seg1')), now, () => ({ out: { seen: 3, done: false } }));
  assert.equal(ts2.length, 1);
  assert.equal(S.hist(s2, ts2[0].story).seen, 3); assert.equal(S.hist(s2, ts2[0].story).done, 0);
});

test('reading trial: multiple-choice glosses for unknown targets only; the prediction keeps its answer', () => {
  const s = know(blank(), 250, T0, { stage: 2 }), st = C.stories[0];
  delete s.items[st.targets[1] + '#mean'];
  const t = S.readTrial(st, S.known(s), C, M.rng.make('r'), 'new');
  assert.deepEqual(Object.keys(t.mc), [st.targets[1]]);
  const mc = t.mc[st.targets[1]];
  assert.equal(mc.options.length, 3); assert.equal(mc.options[mc.answerIdx], mc.answer);
  assert.equal(t.pred.options[t.pred.answerIdx], st.predict.answer);
  assert.deepEqual(t.pred.options.slice().sort(), st.predict.options.slice().sort());
});

test('meaning options: distinct glosses, never the word\'s own set or twins, answer slot varies', () => {
  const slots = [0, 0, 0, 0];
  C.words.slice(0, 250).forEach((w, i) => {
    const o = S.meaningOptions(w, C, M.rng.make('m' + i), 4);
    assert.equal(o.options.length, 4); assert.equal(o.options[o.answerIdx], w.gloss[0]);
    assert.equal(new Set(o.options).size, 4);
    slots[o.answerIdx]++;
  });
  slots.forEach((n) => assert.ok(n > 35 && n < 95, 'slot spread ' + slots));
});

test('Weekly Cup: the same story for everyone at a tier, nothing written', () => {
  const fx = { seed: 'cup-2026-01', tier: 1, week: 1 };
  const a = S.fixedStory(C, fx), b = S.fixedStory(C, Object.assign({}, fx));
  assert.ok(a && a.id === b.id && a.band <= 1);
  const s = know(blank(), 40, T0, { stage: 1 }), now = T0 + DAY;
  const seg = S.createSegment(ctx(s, now, 'any', { fixed: fx }));
  const ts = drive(seg, now, (t) => (t.step === 'read' ? { out: { seen: 99, done: true } } : { correct: true }));
  assert.equal(ts[0].story, a.id);
  assert.ok(ts.length >= 2);
  assert.ok(!Object.keys(s.game).some((k) => k.indexOf('story:') === 0 || k.indexOf('sparkT:') === 0), 'no history written');
  ts.filter((t) => t.ck === 'detail').forEach((t) => assert.ok(M.sparks.OPEN0.indexOf(t.dtype) >= 0));
  // the cup's story comes with two sparks of open types; the same on another device (same seed)
  const sp = ts.filter((t) => t.ex === 'spark');
  assert.equal(sp.length, 2); sp.forEach((t) => { assert.ok(t.cup && M.sparks.OPEN0.indexOf(t.type) >= 0); assert.equal(t.options[t.answerIdx], t.answer); });
  const ts2 = drive(S.createSegment(ctx(know(blank(), 200, T0, { stage: 2 }), now, 'other', { fixed: fx })), now, (t) => (t.step === 'read' ? { out: { seen: 99, done: true } } : {}));
  assert.equal(ts2[0].story, a.id);
  assert.deepEqual(ts2.map((t) => t.qid || t.did || t.word || t.step), ts.map((t) => t.qid || t.did || t.word || t.step));
  assert.deepEqual(ts2.filter((t) => t.ex === 'spark').map((t) => t.options), sp.map((t) => t.options));
  // tiers 1 and 2 read band 1, tier 3 up to band 2
  assert.ok(S.fixedStory(C, { seed: 'x', tier: 2 }).band === 1 && S.fixedStory(C, { seed: 'y', tier: 3 }).band <= 2);
  assert.ok(M.plan.segments.story.cup);
});

test('plan registration: module segment with Stories-first weight, eligible only with a readable story', () => {
  const d = M.plan.segments.story;
  assert.equal(d.role, 'module'); assert.ok(d.modes.stories > d.modes.guided); assert.ok(d.modes.free > 0);
  assert.equal(d.eligible(ctx(know(blank(), 30, T0), T0 + DAY)), 0);
  assert.ok(d.eligible(ctx(know(blank(), 250, T0, { stage: 2 }), T0 + DAY)) > 0);
  const keys = d.audio(ctx(know(blank(), 250, T0, { stage: 2 }), T0 + DAY));
  assert.ok(keys.length >= 8 && keys.every((k) => /^sl:/.test(k)));
});
