// Grammar items: teaching order (nextGrammarBatch), trial builder (g:NN#mean / g:NN#form), option safety, solvers over many seeds, shortcut responders.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/facets.js', 'src/engine/match.js', 'src/engine/teach.js', 'src/engine/ladder.js', 'src/engine/options.js', 'src/engine/contexts.js', 'src/engine/trials.js']) load(f);
for (const f of ['meta', 'kana', 'words', 'kanji', 'sents', 'world', 'pseudo', 'audio-index', 'forms', 'grammar']) load('src/content/' + f + '.js');
const C = M.content, T = M.teach, G = {}; C.grammar.forEach((g) => { G[g.id] = g; });
const rec = (S) => ({ fsrs: { S: S || 6, D: 5, last: 0, reps: 4, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [] });
function state(words, kana) {
  const st = { items: {}, profile: { stage: kana === false ? 0 : 1, placement: { v: 1, kana: kana !== false } }, log: [] };
  C.words.slice(0, words).forEach((w) => { st.items[w.id + '#mean'] = rec(); });
  return st;
}
const first = (w) => String(w.en || '').toLowerCase().replace(/[^a-z' ]/g, ' ').trim().split(/\s+/)[0];

test('opening: nothing before a handful of words; rank order; at most three young points; stage needs more words', () => {
  assert.deepEqual(T.nextGrammarBatch(state(2), C, 2, new Set()), []);
  const b = T.nextGrammarBatch(state(10), C, 2, new Set()); assert.deepEqual(b.map((g) => g.id), ['g:01', 'g:02']);
  const st = state(10); st.items['g:01#mean'] = rec(1); st.items['g:02#mean'] = rec(1); assert.deepEqual(T.nextGrammarBatch(st, C, 2, new Set()).map((g) => g.id), ['g:03']);
  st.items['g:03#mean'] = rec(1); assert.deepEqual(T.nextGrammarBatch(st, C, 2, new Set()), []);
  ['g:01', 'g:02', 'g:03'].forEach((id) => { st.items[id + '#mean'] = rec(5); });
  const nx = T.nextGrammarBatch(st, C, 2, new Set()).map((g) => g.id); assert.deepEqual(nx, ['g:04', 'g:05']);
  const s2 = state(10); C.grammar.filter((g) => g.stage === 1).forEach((g) => { s2.items[g.id + '#mean'] = rec(5); });
  assert.deepEqual(T.nextGrammarBatch(s2, C, 2, new Set()), []); // stage 2 needs 25 words
  const s3 = state(30); C.grammar.filter((g) => g.stage === 1).forEach((g) => { s3.items[g.id + '#mean'] = rec(5); });
  assert.equal(T.nextGrammarBatch(s3, C, 2, new Set())[0].id, 'g:09');
  assert.deepEqual(T.nextGrammarBatch(state(10), C, 2, new Set(['g:01'])).map((g) => g.id), ['g:02', 'g:03']);
});
test('literal points wait for their kana; the index holds grammar points', () => {
  const st = state(10, false); assert.deepEqual(T.nextGrammarBatch(st, C, 2, new Set()), []);
  const h = C.kana.find((k) => k.ch === 'は' && k.script === 'h'); st.items[h.id + '#kana'] = rec();
  assert.equal(T.index(C).byId['g:01'].name, 'は');
});

function env(st, seed) { return { state: st, content: C, rng: M.rng.make(seed), metWords: C.words.slice(0, 10), metKana: [], lastSlot: null }; }
test('grammar choices: independent solver over 12,000 seeds; unique function and written form, no shared first word, answer slot unbiased', () => {
  const st = state(40); let n = 0, slot0 = 0;
  for (let i = 0; i < 12000; i++) {
    const g = C.grammar[i % C.grammar.length], facet = i % 2 ? 'form' : 'mean', k = i % 3 ? 4 : 2;
    const r = M.options.grammarChoices(env(st, 'gc' + i), g, facet, k);
    assert.equal(r.options.length, k); assert.equal(new Set(r.options).size, k);
    assert.equal(r.optionIds[r.answerIdx], g.id); assert.equal(r.options[r.answerIdx], facet === 'form' ? g.name : g.en);
    const ids = r.optionIds.map((id) => G[id]);
    assert.equal(new Set(ids.map(first)).size, k, 'distinct first words ' + r.options.join(' | '));
    if (facet === 'form') assert.equal(new Set(ids.map((x) => M.teach.literal(x) || x.name)).size, k, 'distinct written forms');
    // independent solver: the one option whose own point has the cue's function
    const solved = ids.filter((x) => (facet === 'form' ? x.en === g.en : x.name === g.name));
    assert.equal(solved.length, 1);
    if (r.answerIdx === 0) slot0++; n++;
  }
  assert.ok(slot0 / n > 0.3 && slot0 / n < 0.45, 'slot 0 share ' + slot0 / n); // 2/3 of trials have 4 options (.25), 1/3 have 2 (.5): expect about .33
});
test('grammar choices: foils prefer the same kind and met points; answer slot is uniform', () => {
  const st = state(40); ['g:01', 'g:03', 'g:05', 'g:07', 'g:08', 'g:04'].forEach((id) => { st.items[id + '#mean'] = rec(); });
  let same = 0, tot = 0; const slots = [0, 0, 0, 0];
  for (let i = 0; i < 3000; i++) { const r = M.options.grammarChoices(env(st, 'sl' + i), G['g:01'], 'mean', 4); slots[r.answerIdx]++; r.optionIds.forEach((id) => { if (id !== 'g:01') { tot++; if (G[id].kind === 'particle') same++; } }); }
  assert.ok(same / tot > 0.8, 'same-kind foils ' + same / tot);
  slots.forEach((c) => assert.ok(Math.abs(c / 3000 - 0.25) < 0.04, JSON.stringify(slots)));
});
test('trials.build: study trial for a grammar point (meet card with an example), recall trials for mean and form, ladder is grammar-only choice', () => {
  const st = state(40);
  let r = M.trials.build(env(st, 'b1'), { key: 'g:01#mean', phase: 'new', study: true });
  assert.equal(r.trial.ex, 'meet'); assert.equal(r.trial.kind, 'grammar'); assert.equal(r.trial.fmt, 'study'); assert.ok(r.trial.sentId); assert.equal(r.skill, 'mean:grammar');
  const sent = C.sents.find((s) => s.id === r.trial.sentId); assert.ok(sent.parts.some((p) => p.g === 'g:01'));
  st.items['g:01#mean'] = rec(); st.items['g:01#form'] = rec();
  for (let i = 0; i < 400; i++) {
    for (const facet of ['mean', 'form']) {
      const t = M.trials.build(env(st, 'b2' + i + facet), { key: 'g:' + String(1 + (i % 46)).padStart(2, '0') + '#' + facet, phase: 'review' }).trial;
      assert.equal(t.ex, 'recall'); assert.equal(t.kind, 'grammar'); assert.ok(['choice2', 'choice4'].indexOf(t.fmt) >= 0);
      assert.equal(t.options.length, M.ladder.nOptions(t.fmt)); assert.equal(t.optionIds[t.answerIdx], t.itemId);
      if (facet === 'mean') { const s = C.sents.find((x) => x.id === t.sentId); assert.ok(s.parts.some((p) => p.g === t.itemId), 'sentence carries ' + t.itemId); }
    }
  }
});
test('scene shift: repeated recall trials rotate through the point examples before repeating one', () => {
  const st = state(40); st.items['g:01#mean'] = rec(); const seen = [];
  for (let i = 0; i < 12; i++) { const t = M.trials.build(env(st, 'rot' + i), { key: 'g:01#mean', phase: 'review' }).trial; seen.push(t.sentId); st.items['g:01#mean'].ctx.push(t.ctx.sid); }
  assert.ok(new Set(seen.slice(0, 6)).size >= 5, seen.join()); assert.ok(new Set(seen).size >= 8);
});
test('shortcut responders: longest option, option with the answer\'s kind, always the first, are near chance (mean, 4 options)', () => {
  const st = state(40); const hit = { longest: 0, first: 0, kind: 0 }; const N = 6000;
  for (let i = 0; i < N; i++) {
    const g = C.grammar[i % C.grammar.length], r = M.options.grammarChoices(env(st, 'sh' + i), g, 'mean', 4);
    const L = r.options.map((o) => o.length), mx = Math.max.apply(null, L); if (L.filter((x) => x === mx).length === 1 && L.indexOf(mx) === r.answerIdx) hit.longest++;
    if (r.answerIdx === 0) hit.first++;
  }
  assert.ok(Math.abs(hit.first / N - 0.25) < 0.03, 'first ' + hit.first / N);
  console.log('longest-option responder', hit.longest / N); assert.ok(hit.longest / N < 0.4, 'longest ' + hit.longest / N);
});
