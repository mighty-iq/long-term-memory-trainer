// Conjugated forms (CONTRACTS-2 §8): one record per verb, i-adjective and na-adjective; spelled-out irregulars.
for (const f of ['meta', 'words', 'forms']) load('src/content/' + f + '.js');
const C = globalThis.M.content;
const SETS = {
  verb: ['dict', 'masu', 'masen', 'mashita', 'masendeshita', 'te', 'ta', 'nai', 'nakatta', 'tai', 'mashou', 'teiru'],
  'i-adj': ['dict', 'kunai', 'katta', 'kunakatta', 'kute', 'desu'],
  'na-adj': ['da', 'desu', 'janai', 'datta', 'na', 'de'],
};
// forms left out on purpose (docs/dev/CONTENT.md): non-volitional verbs take no たい/ましょう; ある/いる no ている; 本当 no な/で
const OMIT = { 'ある': ['teiru'], 'いる': ['teiru'], '本当': ['na', 'de'] };
const NONVOL = ['ある', '分かる', 'できる', '見える', '聞こえる', '要る', '似合う', '違う', '足りる', '困る'];
for (const l of NONVOL) OMIT[l] = (OMIT[l] || []).concat(['tai', 'mashou']);
const hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const byLemma = (l) => C.words.find((w) => w.lemma === l);

test('forms: every verb and adjective has its form set; nothing else has forms', () => {
  for (const w of C.words) {
    const set = SETS[w.pos];
    const rec = C.forms[w.id];
    if (!set) { assert.equal(rec, undefined, w.id + ' has no forms'); continue; }
    assert.ok(rec, w.id + ' ' + w.lemma + ' has forms');
    const want = set.filter((f) => !(OMIT[w.lemma] || []).includes(f));
    assert.deepEqual(Object.keys(rec).sort(), want.slice().sort(), w.id + ' ' + w.lemma + ' form ids');
    for (const [fid, f] of Object.entries(rec)) {
      assert.ok(typeof f.jp === 'string' && f.jp.length > 0 && typeof f.kana === 'string' && f.kana.length > 0, w.id + ' ' + fid);
      assert.match(f.kana, /^[ぁ-ゖー]+$/, w.id + ' ' + fid + ' kana in hiragana');
      // kana-only tails agree between the written form and its reading
      const tail = f.jp.match(/[ぁ-ゖー]+$/);
      if (tail) assert.ok(f.kana.endsWith(tail[0]), w.id + ' ' + fid + ' tail ' + f.jp + ' / ' + f.kana);
    }
    if (w.pos === 'verb') assert.equal(rec.dict.jp, w.lemma);
    if (w.pos === 'i-adj') assert.equal(rec.dict.jp, w.lemma);
  }
  assert.equal(Object.keys(C.forms).length, C.meta.counts.forms);
});

test('forms: irregular verbs and いい are spelled out', () => {
  const f = (l, id) => C.forms[byLemma(l).id][id];
  assert.equal(f('する', 'masu').jp, 'します'); assert.equal(f('する', 'nai').jp, 'しない'); assert.equal(f('する', 'te').jp, 'して');
  assert.equal(f('来る', 'nai').kana, 'こない'); assert.equal(f('来る', 'masu').kana, 'きます'); assert.equal(f('来る', 'te').kana, 'きて');
  assert.equal(f('行く', 'te').jp, '行って'); assert.equal(f('行く', 'ta').jp, '行った');
  assert.equal(f('ある', 'nai').jp, 'ない'); assert.equal(f('ある', 'nakatta').jp, 'なかった');
  assert.equal(f('いい', 'kunai').jp, 'よくない'); assert.equal(f('いい', 'katta').jp, 'よかった'); assert.equal(f('いい', 'kute').jp, 'よくて');
  assert.equal(f('飲む', 'te').jp, '飲んで'); assert.equal(f('書く', 'ta').jp, '書いた'); assert.equal(f('話す', 'te').jp, '話して');
  assert.equal(f('待つ', 'te').jp, '待って'); assert.equal(f('遊ぶ', 'nai').jp, '遊ばない'); assert.equal(f('会う', 'nai').jp, '会わない');
  assert.equal(f('食べる', 'teiru').jp, '食べている'); assert.equal(f('静か', 'na').jp, '静かな'); assert.equal(f('静か', 'janai').jp, '静かじゃない');
});

test('forms: readings follow the word (kana of the stem + ending)', () => {
  for (const w of C.words) {
    const rec = C.forms[w.id];
    if (!rec) continue;
    const k = hira(w.kana);
    for (const [fid, f] of Object.entries(rec)) {
      if (w.lemma === 'いい' && /^(kunai|katta|kunakatta|kute)$/.test(fid)) { assert.ok(f.kana.startsWith('よ')); continue; }
      if (w.lemma === '来る' || w.lemma === 'する' || (w.lemma === 'ある' && /^na/.test(fid))) continue;
      const stem = w.pos === 'na-adj' ? k : k.slice(0, -1);
      assert.ok(f.kana.startsWith(stem), w.id + ' ' + fid + ' ' + f.kana + ' starts with ' + stem);
    }
  }
});
