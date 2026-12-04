// Kanji twins (curated lookalikes, checked) and Wayfinding signs (CONTRACTS-2 §8).
for (const f of ['meta', 'words', 'kanji', 'signs']) load('src/content/' + f + '.js');
const C = globalThis.M.content;
const kanjiByCh = new Map(C.kanji.map((k) => [k.ch, k]));
const wordById = new Map(C.words.map((w) => [w.id, w]));

test('kanji twins: curated pairs only, kanji in use, at most three, never itself', () => {
  const data = readJSON('tools/content/data/kanji_twins.json');
  const groups = data.groups.concat(data.sure || []).map((g) => g.split(/\s+/));
  const curated = new Set();
  for (const g of groups) for (const a of g) for (const b of g) if (a !== b) curated.add(a + b);
  let n = 0;
  for (const k of C.kanji) {
    assert.ok(k.twins.length <= 3, k.ch);
    for (const t of k.twins) {
      assert.ok(kanjiByCh.has(t), k.ch + ' twin in use ' + t);
      assert.notEqual(t, k.ch);
      assert.ok(curated.has(k.ch + t), k.ch + t + ' is a curated pair');
      n++;
    }
  }
  assert.ok(n >= 100, 'twin links ' + n);
  assert.ok(C.kanji.filter((k) => k.twins.length).length >= C.kanji.length * 0.4, 'share of kanji with a twin');
});

test('signs: kinds, fields, unique, links to listed words', () => {
  assert.ok(C.signs.length >= 40, 'signs ' + C.signs.length);
  const kinds = { place: 0, direction: 0, exit: 0, facility: 0 };
  C.signs.forEach((s, i) => {
    assert.equal(s.id, 'sg:' + String(i + 1).padStart(2, '0'));
    assert.ok(s.kind in kinds, s.id);
    kinds[s.kind]++;
    for (const f of ['jp', 'kana', 'en']) assert.ok(typeof s[f] === 'string' && s[f].length > 0, s.id + ' ' + f);
    assert.match(s.kana, /^[ぁ-ゖー]+$/, s.id + ' kana in hiragana');
    if (s.w) assert.equal(wordById.get(s.w).lemma, s.jp, s.id + ' link');
  });
  for (const [k, n] of Object.entries(kinds)) assert.ok(n >= 4, 'kind ' + k + ' ' + n);
  assert.equal(new Set(C.signs.map((s) => s.jp)).size, C.signs.length);
  assert.equal(C.meta.counts.signs, C.signs.length);
});
