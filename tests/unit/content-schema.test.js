// Content data (CONTRACTS §2): schema, ids, cross-references. Generated files only; no fixtures.
const FILES = ['meta', 'kana', 'words', 'kanji', 'sents', 'world', 'pseudo', 'audio-index'];
for (const f of FILES) load('src/content/' + f + '.js');
const C = globalThis.M.content;
const isStr = (s) => typeof s === 'string' && s.length > 0;
const isKanji = (ch) => /[一-鿿々]/.test(ch);
const hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const wordIdx = new Map(C.words.map((w, i) => [w.id, i]));
const sentById = new Map(C.sents.map((s) => [s.id, s]));
const kanaById = new Map(C.kana.map((k) => [k.id, k]));
const kanjiByCh = new Map(C.kanji.map((k) => [k.ch, k]));
const unique = (arr, what) => { assert.equal(new Set(arr).size, arr.length, 'duplicate ' + what); };

test('meta: version, UTC date, counts match, licences', () => {
  const m = C.meta;
  assert.ok(isStr(m.version));
  assert.match(m.built, /^\d{4}-\d{2}-\d{2}$/);
  for (const [k, arr] of [['kana', C.kana], ['words', C.words], ['kanji', C.kanji], ['sents', C.sents],
    ['places', C.places], ['people', C.people], ['pseudo', C.pseudo]]) assert.equal(m.counts[k], arr.length, k);
  assert.ok(m.licences.length >= 6);
  for (const l of m.licences) for (const f of ['name', 'licence', 'url', 'attribution']) assert.ok(isStr(l[f]), f);
  assert.ok(m.licences.every((l) => /^https:\/\//.test(l.url)));
});

test('kana: ids, fields, strokes, twins, audio by sound', () => {
  unique(C.kana.map((k) => k.id), 'kana id');
  const kinds = new Set(['basic', 'dakuten', 'handakuten', 'youon', 'small', 'ext']);
  for (const k of C.kana) {
    assert.equal(k.id, 'k:' + k.script + ':' + k.ch);
    assert.ok(k.script === 'h' || k.script === 'k');
    assert.ok(kinds.has(k.kind), k.id);
    assert.ok(isStr(k.romaji) && isStr(k.row), k.id);
    assert.ok(Array.isArray(k.strokes) && k.strokes.length > 0 && k.strokes.every((p) => /^M[-\d.]/.test(p)), k.id);
    if (k.audio !== null) assert.ok(C.audioIndex[k.audio], 'audio key in index: ' + k.audio);
    else assert.ok(k.kind === 'small', 'only っ/ッ/ー have no clip: ' + k.id);
    assert.ok(k.twins.length <= 4);
    for (const t of k.twins) {
      const o = kanaById.get(t);
      assert.ok(o, 'twin exists ' + t);
      assert.notEqual(t, k.id);
      assert.equal(o.script, k.script, 'twin in the same script');
      assert.notEqual(o.audio, k.audio, 'twin never sounds the same');
    }
  }
  const h = C.kana.filter((k) => k.script === 'h' && k.kind !== 'small').length;
  const kk = C.kana.filter((k) => k.script === 'k' && ['basic', 'dakuten', 'handakuten', 'youon'].includes(k.kind)).length;
  assert.equal(h, 104);
  assert.equal(kk, 104);
  // both scripts share one clip per sound
  assert.equal(kanaById.get('k:k:ア').audio, kanaById.get('k:h:あ').audio);
  assert.equal(kanaById.get('k:h:を').audio, kanaById.get('k:h:お').audio);
});

test('words: ids in order, fields, accents only with agreement, twins, audio, two sentences', () => {
  C.words.forEach((w, i) => assert.equal(w.id, 'w:' + String(i + 1).padStart(4, '0')));
  unique(C.words.map((w) => w.lemma + '|' + w.kana), 'word');
  const pos = new Set(['noun', 'pron', 'verb', 'i-adj', 'na-adj', 'adv', 'adn', 'interj', 'conj', 'num', 'counter', 'expr']);
  for (const w of C.words) {
    for (const f of ['lemma', 'kana', 'romaji', 'set']) assert.ok(isStr(w[f]), w.id + ' ' + f);
    assert.ok(Array.isArray(w.gloss) && w.gloss.length >= 1 && w.gloss.every(isStr), w.id);
    assert.ok(pos.has(w.pos), w.id + ' pos ' + w.pos);
    assert.ok(Number.isInteger(w.rank) && w.rank > 0, w.id);
    assert.ok(Number.isInteger(w.band) && w.band >= 1, w.id);
    assert.equal(typeof w.uk, 'boolean');
    assert.equal(typeof w.loan, 'boolean');
    if (w.accent !== null) {
      assert.ok(w.accent.agree === 2 || w.accent.agree === 3, w.id + ' accent needs two sources');
      assert.ok(Number.isInteger(w.accent.n) && w.accent.n >= 0, w.id);
    }
    assert.deepEqual(w.kanji, [...w.lemma].filter((c) => isKanji(c) && c !== '々'), w.id + ' kanji');
    for (const k of w.kanji) assert.ok(kanjiByCh.has(k), 'kanji entry for ' + k);
    if (w.uk) assert.ok(!w.lemma.split('').some(isKanji), w.id + ' uk words are shown in kana');
    assert.ok(w.twins.length <= 3);
    for (const t of w.twins) { assert.ok(wordIdx.has(t), 'twin exists ' + t); assert.notEqual(t, w.id); }
    assert.equal(w.audio, w.id);
    assert.ok(C.audioIndex[w.audio], 'audio ' + w.audio);
    if (w.band === 1) assert.ok(C.audioIndex[w.audio + '@hi'], 'audio ' + w.audio + '@hi');
    else assert.equal(C.audioIndex[w.audio + '@hi'], undefined, w.id + ' @hi clips exist for band 1 only (check M.audio.has)');
    assert.ok(w.sents.length >= (wordIdx.get(w.id) < 250 ? 2 : 1), w.id + ' needs its sentences (two for words 1–250, an anchor after)');
    for (const s of w.sents) assert.ok(sentById.has(s), 'sentence exists ' + s);
    assert.equal(sentById.get(w.sents[0]).target, w.id, w.id + ' anchor first');
  }
});

test('kanji: fields and links', () => {
  unique(C.kanji.map((k) => k.ch), 'kanji');
  for (const k of C.kanji) {
    assert.ok(isKanji(k.ch));
    assert.ok(Array.isArray(k.meanings) && k.meanings.length >= 1, k.ch);
    assert.ok(Array.isArray(k.on) && Array.isArray(k.kun) && (k.on.length + k.kun.length) >= 1, k.ch);
    assert.ok(Array.isArray(k.comps));
    assert.ok(k.strokes.length >= 1 && k.strokes.every((p) => /^M/.test(p)), k.ch);
    assert.ok(k.words.length >= 1);
    for (const id of k.words) assert.ok(C.words[wordIdx.get(id)].lemma.includes(k.ch), k.ch + ' in ' + id);
    for (const t of k.twins) { assert.ok(kanjiByCh.has(t), 'twin ' + t); assert.notEqual(t, k.ch); }
  }
});
