// The Shelf's first session with a new text (fix round 2; fresh players: two scored answers and the end after a minute).
// After the first reading: one retrieval of every trained idea of the part (never a held idea, never the wording of its
// guess), then, when the round would end with time left, an offer of the next part, another text or done.
load('src/core/util.js'); load('src/core/rng.js'); load('src/engine/fsrs.js'); load('src/engine/actr.js');
load('src/engine/shelf-forms.js'); load('src/engine/shelf.js'); load('src/content/starter-shelf.js');
const F = M.shelfForms, S = M.shelf, DAY = 86400000, T0 = Date.UTC(2026, 11, 1, 8);
const para = (k, n) => Array.from({ length: n }, (_, i) => 'The ' + ['lighthouse', 'harbour', 'ferry', 'island', 'beacon', 'pier'][i % 6] + ' number ' + (k * 10 + i + 3) +
  ' was painted ' + ['red', 'blue', 'white', 'green', 'yellow', 'grey'][(i + k) % 6] + ' in ' + (1900 + k * 17 + i * 3) + ' by the keeper Arno' + (i + k) + '.').join(' ');
const TWO = '# The coast\n\n' + para(1, 6) + '\n\n# The beacons\n\n' + para(2, 6);
function run(state, map, now, picks) {
  const seg = S.createSegment({ state, now, tz: 0, rng: M.rng.make('first' + now), retention: 0.85, shelfDocs: map }, 900000);
  const out = [];
  let ms = 0;
  for (let k = 0; k < 120; k++) {
    const t = seg && seg.next(now + ms, ms);
    if (!t) break;
    t.id = 'f' + k;
    if (t.step === 'tick') t.out = { got: t.ideas.map((x) => x.id) };
    if (t.step === 'guess') t.out = { ok: true };
    if (t.step === 'more') t.out = { pick: picks.shift() || 'done' };
    seg.record({ id: t.id, at: now + ms, correct: true, rtMs: 4000 });
    out.push(t);
    ms += 15000;
  }
  return out;
}
test('first session: one retrieval of every trained idea right after reading, never a held one, then the next step is offered', () => {
  const doc = F.build(TWO, { id: 'coast', title: 'The coast', lang: 'en' });
  assert.ok(doc.sections.length >= 2, 'two parts');
  const state = { items: {}, log: [], sessions: [], profile: {}, game: {}, mat: { docs: {} } }, map = { coast: doc };
  S.add(state, doc, T0);
  const ts = run(state, map, T0, ['next', 'done']);
  const sec1 = doc.sections[0].id, held = S.sampleFor(state, doc).held;
  const read = ts.findIndex((t) => t.step === 'read'), more = ts.findIndex((t) => t.step === 'more');
  assert.ok(read >= 0 && more > read, 'read, then the offer');
  const round = ts.slice(read, more).filter((t) => t.ex === 'shelf' && t.stage === 'new');
  const trained = doc.ideas.filter((x) => x.section === sec1 && held.indexOf(x.id) < 0 && x.kind !== 'exact');
  assert.equal(round.length, Math.min(trained.length, S.params.firstRoundMax), 'each trained idea once: ' + round.length + ' of ' + trained.length);
  assert.equal(new Set(round.map((t) => t.key)).size, round.length, 'no idea twice');
  assert.ok(round.every((t) => held.indexOf(S.parse(t.key).ideaId) < 0), 'never a held idea');
  const guessW = ts.filter((t) => t.step === 'guess').map((t) => t.idea + '|' + t.wid);
  assert.ok(round.every((t) => guessW.indexOf(S.parse(t.key).ideaId + '|' + t.wid) < 0), 'never the wording of its guess');
  // the offer names the next part, and picking it reads that part in the same round
  const offer = ts[more];
  assert.ok(offer.options.some((o) => o.pick === 'next') && offer.options.some((o) => o.pick === 'done'));
  const read2 = ts.findIndex((t, i) => i > more && t.step === 'read');
  assert.ok(read2 > more && ts[read2].section === doc.sections[1].id, 'the next part is read');
  // the spacing that follows is the usual one: every idea of the first part has its schedule from today
  for (const x of trained) { const r = state.items[S.key(doc.id, x)]; assert.ok(r && r.fsrs && r.fsrs.reps >= 1, 'scheduled ' + x.id); }
});
test('first session: a single-part text with no other text left ends after its round (no empty offer); Calm never offers', () => {
  const st = M.starterShelf.find((x) => x.id === 'st-octopus'), doc = F.fromStarter(st);
  const state = { items: {}, log: [], sessions: [], profile: {}, game: {}, mat: { docs: {} } }, map = { [doc.id]: doc };
  S.add(state, doc, T0);
  const ts = run(state, map, T0, []);
  assert.ok(!ts.some((t) => t.step === 'more'), 'nothing to offer');
  assert.ok(ts.filter((t) => t.ex === 'shelf' && t.stage === 'new').length >= 4, 'a real round after reading');
  // another text waiting: offered
  const doc2 = F.fromStarter(M.starterShelf.find((x) => x.id === 'st-sky'));
  const state2 = { items: {}, log: [], sessions: [], profile: {}, game: {}, mat: { docs: {} } }, map2 = { [doc.id]: doc, [doc2.id]: doc2 };
  S.add(state2, doc, T0); S.add(state2, doc2, T0 + 1000);
  const ts2 = run(state2, map2, T0 + 2000, ['other']);
  const o = ts2.find((t) => t.step === 'more');
  assert.ok(o && o.options.some((x) => x.pick === 'other'), 'another text offered');
  assert.equal(ts2.filter((t) => t.step === 'read').length, 2, 'and read in the same round');
});
test('after a first session: the shelf knows when the next ideas come back (the next day for ideas met once)', () => {
  const st = M.starterShelf.find((x) => x.id === 'st-roads'), doc = F.fromStarter(st);
  const state = { items: {}, log: [], sessions: [], profile: {}, game: {}, mat: { docs: {} } }, map = { [doc.id]: doc };
  S.add(state, doc, T0);
  assert.equal(S.nextBack(state, T0, 0), null, 'nothing scheduled before reading');
  run(state, map, T0, []);
  const at = S.nextBack(state, T0 + 3600000, 0);
  assert.ok(at != null && Math.floor(at / DAY) === Math.floor(T0 / DAY) + 1, 'tomorrow: ' + new Date(at).toISOString());
  assert.equal(S.nextBack(state, T0 + 3600000, 0, 'other-doc'), null, 'one source at a time');
});
// Release candidate (ex_shelf texts: the README's first part was a single held-back line, and its first session scored
// nothing): a part with nothing to practise leads straight into the next part, and an idea whose wordings all fail
// their gates is still asked once, as a typed gap on its least predictable word (the form that always exists).
const newState = () => ({ items: {}, log: [], sessions: [], profile: {}, game: {}, mat: { docs: {} } });
test('first session: a part with nothing to practise (every idea held back) leads straight into the next part, no offer between', () => {
  const doc = F.build(TWO, { id: 'coast', title: 'The coast', lang: 'en' }), sec1 = doc.sections[0].id;
  const state = newState(), map = { coast: doc };
  S.add(state, doc, T0);
  state.mat.docs[doc.id].held = doc.ideas.filter((x) => x.section === sec1).map((x) => x.id); // the stored held list wins
  const ts = run(state, map, T0, ['done']);
  const reads = ts.map((t, i) => (t.step === 'read' ? i : -1)).filter((i) => i >= 0);
  assert.ok(reads.length >= 2 && ts[reads[0]].section === sec1 && ts[reads[1]].section === doc.sections[1].id, 'part 1 then part 2');
  assert.ok(!ts.slice(reads[0], reads[1]).some((t) => t.step === 'more' || t.ex === 'shelf'), 'nothing in between');
  const more = ts.findIndex((t) => t.step === 'more'), scored = ts.slice(0, more < 0 ? ts.length : more).filter((t) => t.ex === 'shelf');
  assert.ok(scored.length >= 1, 'scored answers in the first session: ' + scored.length);
  const held = state.mat.docs[doc.id].held;
  assert.ok(scored.every((t) => held.indexOf(S.parse(t.key).ideaId) < 0), 'never a held idea');
});
test('first session: an idea whose wordings all fail their gates is asked once as a typed gap on its least predictable word', () => {
  const doc = F.build(TWO, { id: 'coast', title: 'The coast', lang: 'en' }), sec1 = doc.sections[0].id;
  // control: with the gates passing, the fallback is never used
  const s0 = newState(); S.add(s0, doc, T0);
  assert.ok(!run(s0, { coast: doc }, T0, ['done']).some((t) => t.fallback || t.wid === 'cz:x'), 'no fallback when a wording can be made');
  const real = M.shelfForms.available;
  M.shelfForms.available = (x, d, ctx) => (x.section === sec1 ? [] : real(x, d, ctx));
  try {
    const state = newState(); S.add(state, doc, T0);
    const ts = run(state, { coast: doc }, T0, ['done']);
    const read = ts.findIndex((t) => t.step === 'read'), more = ts.findIndex((t) => t.step === 'more');
    const round = ts.slice(read, more < 0 ? ts.length : more).filter((t) => t.ex === 'shelf');
    const held = S.sampleFor(state, doc).held, trained = doc.ideas.filter((x) => x.section === sec1 && held.indexOf(x.id) < 0 && x.kind !== 'exact');
    assert.equal(round.length, Math.min(trained.length, S.params.firstRoundMax), 'each trained idea once: ' + round.length);
    for (const t of round) {
      const idea = doc.ideas.find((x) => x.id === S.parse(t.key).ideaId);
      assert.ok(t.fallback && t.wid === 'cz:x' && t.fmt === 'type' && t.form === 'cz', 'typed gap ' + t.wid);
      assert.ok(t.stem.indexOf(F.BLANK) >= 0 && idea.text.indexOf(t.answer) >= 0, 'a gap on a word of the idea: ' + t.answer);
      assert.ok(!/^(the|a|an|of|in|by|was|and)$/i.test(t.answer), 'not a common little word: ' + t.answer);
    }
    // the answer is recorded like any typed gap: every idea of the part is on its schedule from today
    for (const x of trained) { const r = state.items[S.key(doc.id, x)]; assert.ok(r && r.fsrs && r.fsrs.reps >= 1, 'scheduled ' + x.id); }
    // a twin's term kept for its memory checks is never the gap (nor a word of it), in either part
    M.shelfForms.available = () => [];
    const s2 = newState(); S.add(s2, doc, T0);
    const twins = S.sampleFor(s2, doc).twins, all = run(s2, { coast: doc }, T0, ['next', 'done']).filter((t) => t.ex === 'shelf' && twins.indexOf(S.parse(t.key).ideaId) >= 0);
    assert.ok(all.length >= 1, 'a twin was asked');
    for (const t of all) {
      const idea = doc.ideas.find((x) => x.id === S.parse(t.key).ideaId), kept = F.normTerm(idea.forms.terms[0].t, 'en'), a = F.normTerm(t.answer, 'en');
      assert.ok(a !== kept && (' ' + kept + ' ').indexOf(' ' + a + ' ') < 0, 'twin ' + idea.id + ': gap ' + a + ' is not its kept term ' + kept);
    }
    // a review whose wordings all fail is asked the same way the next day (never skipped for good)
    const e2 = S.env(s2, { coast: doc }), due = S.due(s2, e2, T0 + 2 * DAY, 0, 0.85);
    assert.ok(due.length >= 1, 'ideas due two days on');
    const rts = S.reviewTrials(s2, e2, due[0], M.rng.make('rv'), 'review');
    assert.ok(rts.some((t) => t.fallback && t.wid === 'cz:x'), 'review falls back');
  } finally { M.shelfForms.available = real; }
});
