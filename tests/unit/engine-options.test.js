// Options (REQUESTS closure): reading options are readings; kana foils never share a clip; one foil per semantic set.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/facets.js', 'src/engine/match.js', 'src/engine/teach.js', 'src/engine/options.js']) load(f);
for (const f of ['meta', 'kana', 'words', 'kanji', 'sents', 'world', 'pseudo', 'audio-index', 'grammar']) load('src/content/' + f + '.js');
const C = M.content;
const sound = (k) => k.audio || k.romaji;
const kById = {}; C.kana.forEach((k) => { kById[k.id] = k; });
const wById = {}; C.words.forEach((w) => { wById[w.id] = w; });

test('read options are readings of other words; the answer is the target reading', () => {
  const W = C.words.filter((w) => w.kanji && w.kanji.length);
  for (let i = 0; i < 600; i++) {
    const rng = M.rng.make('read' + i), t = W[i % W.length], k = [2, 4, 6][i % 3];
    const met = rng.shuffle(C.words.slice(0, 80 + (i % 120)));
    const r = M.options.choices({ rng, content: C, metWords: met, metKana: [] }, t, 'read', k, {});
    assert.equal(r.options.length, k); assert.equal(r.options[r.answerIdx], t.kana); assert.equal(r.answer, t.kana);
    assert.equal(new Set(r.options).size, k, 'duplicate reading');
    r.optionIds.forEach((id) => { assert.ok(wById[id]); assert.equal(r.options[r.optionIds.indexOf(id)], wById[id].kana); });
  }
});
test('kana options: no two share a clip or a romaji; を/ぢ/づ cases included', () => {
  const forced = C.kana.filter((k) => 'をおぢじづずヲオヂジヅズ'.indexOf(k.ch) >= 0);
  const K = C.kana.filter((k) => k.audio && k.kind !== 'small');
  for (let i = 0; i < 4000; i++) {
    const rng = M.rng.make('ks' + i), t = i % 3 === 0 ? rng.pick(forced) : rng.pick(K);
    const met = rng.shuffle(K.filter((k) => k.script === t.script)).slice(0, 8 + rng.int(30)).concat(forced.filter((k) => k.script === t.script));
    const dir = i % 2 ? 'hear' : 'see', k = [2, 4, 6][i % 3];
    const r = M.options.choices({ rng, content: C, metKana: met, metWords: [] }, t, 'kana', k, { exposures: 3, dir });
    const ks = r.optionIds.map((id) => kById[id]);
    assert.equal(ks.length, k);
    assert.equal(new Set(ks.map(sound)).size, k, t.ch + ' ' + r.options.join());
    assert.equal(new Set(ks.map((x) => x.romaji)).size, k);
    assert.equal(ks[r.answerIdx].id, t.id);
  }
});
test('meaning options: one foil per semantic set, no gloss overlap with the answer or each other', () => {
  const en = M.match.normEn, hits = { many: 0 };
  for (let i = 0; i < 1500; i++) {
    const rng = M.rng.make('mean' + i), t = C.words[(i * 7) % C.words.length], k = [2, 4, 6][i % 3];
    const met = rng.shuffle(C.words.slice(0, 60 + (i % 190)));
    const r = M.options.choices({ rng, content: C, metWords: met, metKana: [] }, t, 'mean', k, { exposures: i % 5 });
    const foils = r.optionIds.map((id, j) => ({ w: wById[id], j })).filter((x) => x.j !== r.answerIdx);
    const sets = foils.map((x) => x.w.set).filter(Boolean);
    if (r.options.length === k) {
      assert.equal(new Set(sets).size, sets.length, 'two foils share a set for ' + t.id + ': ' + r.options.join(' | '));
      const all = r.options.map(en); assert.equal(new Set(all).size, all.length, 'near-identical options ' + r.options.join(' | '));
      for (let a = 0; a < all.length; a++) for (let b = 0; b < all.length; b++) if (a !== b) assert.ok(all[a].indexOf(all[b] + ' ') !== 0, 'one option extends another: ' + r.options.join(' | '));
      foils.forEach((x) => assert.ok(!x.w.gloss.some((g) => t.gloss.indexOf(g) >= 0)));
      if ((i % 5) < 3 && t.set) foils.forEach((x) => assert.notEqual(x.w.set, t.set));
    } else hits.many++;
  }
  assert.ok(hits.many < 60, 'too many short option sets: ' + hits.many);
});

// ---- item review regressions (I2, I3, I6, I7)
const kanaSim = (a, b) => (a.length === b.length ? 2 : 0) + (a[0] === b[0] ? 2 : 0) + Array.from(a).filter((c) => b.indexOf(c) >= 0).length * 0.5;
test('I3: reading options have no central option: "most similar to the others" stays near chance at k=4 and k=6', () => {
  for (const facet of ['form', 'read']) for (const k of [4, 6]) {
    const W = C.words.filter((w) => facet === 'form' || (w.kanji && w.kanji.length)); let hit = 0, n = 0;
    for (let i = 0; i < 1500; i++) {
      const rng = M.rng.make('md' + facet + k + i), t = W[(i * 11) % W.length], met = C.words.slice(0, 400);
      const r = M.options.choices({ rng, content: C, metWords: met, metKana: [] }, t, facet, k, {});
      const cen = r.options.map((a, x) => r.options.reduce((q, b, y) => q + (x === y ? 0 : kanaSim(a, b)), 0)), mx = Math.max.apply(null, cen), tops = cen.map((c, x) => (c === mx ? x : -1)).filter((x) => x >= 0);
      hit += tops.indexOf(r.answerIdx) >= 0 ? 1 / tops.length : 0; n++;
    }
    assert.ok(hit / n < 1 / k + 0.07, facet + ' k=' + k + ' medoid responder ' + hit / n);
  }
});
test('I2: grammar options never hold two conflicting particles (に/へ, に/で, と/や ...)', () => {
  load('src/engine/flow.js');
  const G = {}; C.grammar.forEach((g) => { G[g.id] = g; }); let n = 0;
  const st = { items: {}, profile: {} };
  for (let i = 0; i < 4000; i++) {
    const g = C.grammar[i % C.grammar.length], facet = i % 2 ? 'form' : 'mean';
    const r = M.options.grammarChoices({ state: st, content: C, rng: M.rng.make('cf' + i) }, g, facet, 4);
    const names = r.optionIds.map((id) => M.teach.literal(G[id]) || G[id].name);
    for (const a of names) for (const b of names) if (a !== b) assert.ok((M.flow.CONFLICT[a] || []).indexOf(b) < 0, a + '/' + b + ' in one set for ' + g.id);
    n++;
  }
  assert.equal(n, 4000);
});
test('I6: arguable near-synonym pairs never share an option set', () => {
  const byKana = {}; C.words.forEach((w) => { byKana[w.kana] = w; });
  const pairs = [['げんき', 'だいじょうぶ'], ['たのしい', 'おもしろい'], ['わかる', 'しる'], ['みち', 'とおり']].filter((p) => byKana[p[0]] && byKana[p[1]]);
  assert.ok(pairs.length >= 3, 'the pairs exist in the content');
  for (const [a, b] of pairs) for (let i = 0; i < 400; i++) {
    const rng = M.rng.make('cl' + a + i), met = C.words.slice(0, 500), r = M.options.choices({ rng, content: C, metWords: met, metKana: [] }, byKana[a], 'mean', 6, { exposures: 5 });
    assert.ok(r.options.indexOf(byKana[b].gloss[0]) < 0, a + ' with ' + b);
  }
});
test('I7: the newest word is not the answer by default (foils match the answer\'s recency)', () => {
  const state = { items: {}, profile: {} }, met = C.words.slice(0, 300);
  met.forEach((w, i) => { state.items[w.id + '#mean'] = { first: 1000 + i, fsrs: { S: 3 } }; });
  let hit = 0, n = 0;
  for (let i = 0; i < 3000; i++) {
    const rng = M.rng.make('rc' + i), t = met[225 + (i % 75)]; // targets from the newest quarter
    const r = M.options.choices({ rng, content: C, metWords: met, metKana: [], state }, t, 'mean', 4, { exposures: 3 });
    const ageOf = (id) => met.findIndex((w) => w.id === id), newest = Math.max.apply(null, r.optionIds.map(ageOf));
    hit += ageOf(r.optionIds[r.answerIdx]) === newest ? 1 : 0; n++;
  }
  assert.ok(hit / n < 0.4, 'newest-option responder ' + hit / n);
});
