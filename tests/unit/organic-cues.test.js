// Cues: feature choice and presence, the inline def (plant card, practice reminders, silent phase, hits / misses /
// late taps / false alarms, monitoring cost), weekly planting with matched controls, cue → word retrievals, the pop log.
load('tests/unit/organic-helpers.js');
const { DAY, T0, C, blank, know, sessions, ctx } = M.orgT, CU = M.cues;
const byLemma = {}; C.words.forEach((w) => { byLemma[w.lemma] = byLemma[w.lemma] || w; });

test('parts: a kanji\'s components three levels down; presence on the word shown', () => {
  assert.ok(CU.parts('時', C).has('日'));
  const it = { comp: 1, kind: 'comp', feat: '日' };
  assert.ok(CU.hasFeat(it, byLemma['時間'], C));
  assert.ok(!CU.hasFeat(it, byLemma['水'], C));
  const mark = CU.MARK;
  assert.ok(CU.hasFeat(mark, { ch: 'が' }, C)); assert.ok(!CU.hasFeat(mark, { ch: 'か' }, C));
  assert.ok(CU.hasFeat(mark, { lemma: 'テレビ', kana: 'てれび', kanji: [] }, C));
  assert.ok(!CU.hasFeat(mark, { lemma: '電話', kana: 'でんわ', kanji: ['電', '話'] }, C), 'kanji words: the mark is not on screen');
});

test('evaluable trials: word meaning/reading and kana shown as the cue; never study, listening or production', () => {
  const w = C.words[10], k = C.kana[0];
  assert.ok(CU.evaluable({ ex: 'recall', fmt: 'choice4', facet: 'mean', item: w }));
  assert.ok(!CU.evaluable({ ex: 'recall', fmt: 'choice4', facet: 'listen', item: w }));
  assert.ok(!CU.evaluable({ ex: 'recall', fmt: 'choice4', facet: 'form', item: w }));
  assert.ok(!CU.evaluable({ ex: 'meet', fmt: 'study', facet: 'mean', item: w }));
  assert.ok(CU.evaluable({ ex: 'kana', fmt: 'choice4', facet: 'kana', dir: 'see', item: k }));
  assert.ok(!CU.evaluable({ ex: 'kana', fmt: 'choice4', facet: 'kana', dir: 'hear', item: k }));
});

test('feature choice: a part in 8–35 % of the player\'s words; voicing marks for kana players; nothing for newcomers', () => {
  const s = know(blank(), 150, T0);
  const f = CU.chooseFeature(s, C, 0);
  assert.equal(f.kind, 'comp'); assert.ok(f.share >= 0.08 && f.share <= 0.35, 'share ' + f.share); assert.ok(f.examples.length === 3 && CU.COMPS[f.feat]);
  const f2 = CU.chooseFeature(s, C, 1, [f.feat]);
  assert.ok(f2 && f2.feat !== f.feat && f2.share < 0.08);
  const kp = know(blank(), 8, T0, { kana: true });
  C.kana.filter((k) => k.kind === 'dakuten').forEach((k) => { kp.items[k.id + '#kana'] = M.orgT.rec(T0, 6); });
  assert.equal(CU.chooseFeature(kp, C, 0).kind, 'mark');
  assert.equal(CU.chooseFeature(blank(), C, 0), null);
});

// Plays core trials through the inline def. spec(i) → trial; respond(t) → { tap, rt, correct }
function runCore(st, d, n, spec, respond, at0) {
  const out = []; let at = at0;
  for (let i = 0; i < n; i++) {
    const ins = d.insert(st, { n: i, t: i / n, phase: i < 2 ? 'warm' : 'review' });
    if (ins) { ins.id = 'i' + i; ins.seg = 'cues'; at += 3000; d.record({ id: ins.id, correct: true, at }, ins, st); out.push(ins); continue; }
    const t = spec(i); t.id = 'c' + i; d.decorate(t, st);
    const r = respond(t, i); at += 3000;
    d.record({ id: t.id, correct: r.correct !== false, rtMs: r.rt || 1500, cueTap: r.tap || undefined, at }, t, st);
    out.push(t);
  }
  return out;
}
const withPart = C.words.slice(0, 150).filter((w) => /[一-鿿]/.test(w.lemma));
test('inline def: plant card once, cue button on evaluable trials, practice reminders, then a silent phase', () => {
  const s = sessions(know(blank(), 150, T0), 3, T0), now = T0 + 5 * DAY, d = M.plan.inlines.cues;
  const st = d.prepare(ctx(s, now, 'cue1'));
  assert.ok(st.plantF, 'a cue is ready to plant');
  const feat = st.plantF.feat, hit = withPart.filter((w) => CU.hasFeat({ kind: 'comp', feat }, w, C)), miss = withPart.filter((w) => !CU.hasFeat({ kind: 'comp', feat }, w, C));
  const spec = (i) => ({ ex: 'recall', fmt: 'choice4', facet: 'mean', item: i % 4 === 0 ? hit[i % hit.length] : miss[i % miss.length] });
  // practice: miss the first two cue trials, tap the rest
  let cueSeen = 0;
  const out = runCore(st, d, 80, spec, (t) => { if (t.cue) { cueSeen++; return { tap: cueSeen > 2 }; } return {}; }, now);
  const plant = out.filter((t) => t.step === 'plant');
  assert.equal(plant.length, 1); assert.ok(out.indexOf(plant[0]) >= 2, 'not in the warm start');
  const rem = out.filter((t) => t.step === 'remind');
  assert.equal(rem.length, 2, 'a reminder after each practice miss');
  const it = CU.activeIntent(s);
  assert.equal(it.feat, feat); assert.equal(it.ph, 'silent'); assert.equal(it.prac, CU.params.pracN);
  assert.ok(it.hits > 0 && it.miss === 0);
  out.slice(out.indexOf(plant[0]) + 1).filter((t) => t.ex === 'recall').forEach((t) => assert.equal(!!t.cueBtn, true));
  out.slice(0, out.indexOf(plant[0])).forEach((t) => assert.ok(!t.cueBtn, 'no button before the card'));
  // a later session: no plant card, no reminders
  const st2 = d.prepare(ctx(s, now + DAY, 'cue2'));
  assert.equal(st2.plantF, null);
  const out2 = runCore(st2, d, 40, spec, () => ({}), now + DAY);
  assert.equal(out2.filter((t) => t.ex === 'cue').length, 0, 'never re-announced');
  assert.ok(CU.activeIntent(s).miss > 0);
});

test('scoring: hits, misses, false alarms, late taps; monitoring cost from cue-free RTs with vs without an intention', () => {
  const s = sessions(know(blank(), 150, T0), 3, T0), now = T0 + 5 * DAY, d = M.plan.inlines.cues;
  // baseline without an intention: a session before planting (prepare with no planting possible)
  const st0 = d.prepare(ctx(s, now, 'base')); st0.plantF = null;
  runCore(st0, d, 40, (i) => ({ ex: 'recall', fmt: 'choice4', facet: 'mean', item: withPart[i % withPart.length] }), () => ({ rt: 2000 }), now);
  assert.ok(s.game.cueRT.off.choice4.length >= 30);
  const it = CU.newIntent(s, CU.chooseFeature(s, C, 0), now);
  it.ph = 'silent';
  const st = d.prepare(ctx(s, now + DAY, 'on'));
  const feat = it.feat;
  let k = 0;
  runCore(st, d, 60, (i) => ({ ex: 'recall', fmt: 'choice4', facet: 'mean', item: withPart[i % withPart.length] }), (t) => {
    k++;
    if (t.cue) return { tap: k % 4 !== 0, rt: 2400 };
    return { tap: k % 15 === 0, rt: 2200 };
  }, now + DAY);
  const sc = CU.score(it);
  assert.ok(sc.hitRate > 0.6 && sc.hitRate < 0.9, 'hit rate ' + sc.hitRate);
  assert.ok(sc.faRate > 0 && sc.faRate < 0.15, 'fa ' + sc.faRate);
  const cost = CU.costOf(s, it);
  assert.ok(Math.abs(cost - 0.1) < 0.02, 'cost ≈ 10 % slower: ' + cost);
  // a tap between trials: late for an untapped cue trial, a false alarm otherwise
  const cueT = { ex: 'recall', fmt: 'choice4', facet: 'mean', item: withPart.find((w) => CU.hasFeat(it, w, C)), id: 'z1' };
  d.decorate(cueT, st); d.record({ id: 'z1', correct: true, rtMs: 1500, at: now + 2 * DAY }, cueT, st);
  const late0 = it.late || 0; d.tap(st, 'z1'); assert.equal(it.late, late0 + 1);
  d.tap(st, 'z1'); assert.equal(it.late, late0 + 1, 'one late tap per trial');
});

test('retirement after 40 silent cue encounters or 14 days; the next intention waits 3 days, a rarer part after a good run', () => {
  const s = sessions(know(blank(), 150, T0), 3, T0), now = T0 + 5 * DAY;
  const it = CU.newIntent(s, CU.chooseFeature(s, C, 0), now);
  it.ph = 'silent'; it.hits = 36; it.miss = 4;
  CU.retireIfDone(it, now + DAY);
  assert.equal(it.ph, 'done');
  assert.equal(CU.canPlant(s, C, now + 2 * DAY), null);
  const f = CU.canPlant(s, C, now + 4.5 * DAY);
  assert.ok(f && f.feat !== it.feat && f.share < 0.08, 'rarer part at level 2');
  const it2 = CU.newIntent(s, f, now + 5 * DAY);
  CU.retireIfDone(it2, now + 5 * DAY + 29 * DAY);
  assert.equal(it2.ph, 'done', 'a practice that never completes ends too');
});

test('weekly planting: three cues with known words, matched controls, at most 2 retrievals a session and 4 per cue a week', () => {
  const s = sessions(know(blank(), 200, T0), 4, T0), now = T0 + 9 * DAY;
  const off = CU.plantOffer(s, C, now, 0);
  assert.equal(off.cues.length, 3);
  off.cues.forEach((c) => { assert.ok(c.words.length >= 1); c.words.forEach((w) => assert.ok(s.items[w + '#mean'])); });
  assert.equal(new Set(off.cues.map((c) => c.words[0])).size, 3);
  const rec = CU.plant(s, C, now, 0, off.cues.map((c) => ({ c: c.c, w: c.words[0] })));
  assert.equal(rec.cues.length, 3); assert.equal(rec.ctrl.length, 3);
  rec.ctrl.forEach((id) => assert.ok(rec.cues.every((c) => c.w !== id) && s.items[id + '#mean']));
  rec.cues.forEach((c) => assert.ok(/^When .+, I think of .+: “.+”\.$/.test(c.s), c.s));
  assert.equal(CU.plantOffer(s, C, now + DAY, 0), null, 'once a week');
  const d = M.plan.inlines.cues;
  let total = 0;
  for (let sess = 0; sess < 8; sess++) {
    const st = d.prepare(ctx(s, now + sess * 0.5 * DAY, 'w' + sess)); st.plantF = null;
    const out = runCore(st, d, 40, (i) => ({ ex: 'recall', fmt: 'choice4', facet: 'listen', item: C.words[i] }), () => ({}), now + sess * 0.5 * DAY);
    const links = out.filter((t) => t.step === 'link');
    assert.ok(links.length <= 2);
    links.forEach((t) => { assert.equal(t.options[t.answerIdx], t.answer); assert.equal(new Set(t.optionIds).size, t.options.length); });
    total += links.length;
  }
  assert.ok(total >= 6 && total <= 12, 'retrievals in the week ' + total);
  // foils come first from words that fit the same everyday cue, so the link must be recalled, not inferred
  const s2 = sessions(know(blank(), 250, T0), 4, T0), rec2 = CU.plant(s2, C, now, 0, [{ c: 'rain', w: byLemma['傘'].id }, { c: 'fridge', w: byLemma['水'].id }, { c: 'train', w: byLemma['電車'].id }]);
  const lt = CU.linkTrial(rec2, 0, C, M.rng.make('lk'), s2);
  assert.equal(lt.answer, '傘');
  assert.ok(lt.optionIds.indexOf(byLemma['雨'].id) >= 0 && lt.optionIds.indexOf(byLemma['天気'].id) >= 0, 'rain and weather are among the options: ' + lt.options);
  rec.cues.forEach((c) => assert.ok(c.n <= 4));
});

test('pop log: counts since a time, planted and control words marked', () => {
  const s = sessions(know(blank(), 200, T0), 4, T0), now = T0 + 9 * DAY;
  const off = CU.plantOffer(s, C, now, 0), rec = CU.plant(s, C, now, 0, off.cues.map((c) => ({ c: c.c, w: c.words[0] })));
  CU.logPop(s, now + 1000, rec.cues[0].w, now, 0);
  CU.logPop(s, now + 2000, rec.ctrl[0], now, 0);
  CU.logPop(s, now + 3000, null, now, 0);
  assert.equal(CU.popCount(s, 0), 3); assert.equal(CU.popCount(s, now + 1500), 2);
  const p = CU.pops(s, 0);
  assert.equal(p[0].pl, 1); assert.equal(p[1].ct, 1); assert.equal(p[2].w, null);
});
