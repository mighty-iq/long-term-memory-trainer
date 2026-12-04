// Options (REQUESTS closure): reading options are readings; kana foils never share a clip; one foil per semantic set.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/facets.js', 'src/engine/match.js', 'src/engine/teach.js', 'src/engine/options.js']) load(f);
for (const f of ['meta', 'kana', 'words', 'kanji', 'sents', 'world', 'pseudo', 'audio-index']) load('src/content/' + f + '.js');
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
