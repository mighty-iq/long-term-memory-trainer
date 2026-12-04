load('src/engine/match.js');
const R = (s, o) => M.match.romajiToKana(s, o);
const CASES = [
  ['a', 'あ'], ['ka', 'か'], ['shi', 'し'], ['si', 'し'], ['chi', 'ち'], ['ti', 'ち'], ['tsu', 'つ'], ['tu', 'つ'], ['fu', 'ふ'], ['hu', 'ふ'], ['ji', 'じ'], ['zi', 'じ'],
  ['di', 'ぢ'], ['du', 'づ'], ['dzu', 'づ'], ['wo', 'を'], ['o', 'お'], ['wa', 'わ'], ['ya', 'や'], ['yu', 'ゆ'], ['yo', 'よ'], ['ga', 'が'], ['za', 'ざ'], ['da', 'だ'], ['ba', 'ば'], ['pa', 'ぱ'],
  ['kya', 'きゃ'], ['kyu', 'きゅ'], ['kyo', 'きょ'], ['sha', 'しゃ'], ['sya', 'しゃ'], ['shu', 'しゅ'], ['sho', 'しょ'], ['cha', 'ちゃ'], ['tya', 'ちゃ'], ['cho', 'ちょ'], ['ja', 'じゃ'], ['jya', 'じゃ'], ['zya', 'じゃ'],
  ['nya', 'にゃ'], ['hya', 'ひゃ'], ['rya', 'りゃ'], ['gyo', 'ぎょ'], ['bya', 'びゃ'], ['pyo', 'ぴょ'], ['mya', 'みゃ'],
  ['kitte', 'きって'], ['gakkou', 'がっこう'], ['chotto', 'ちょっと'], ['tyotto', 'ちょっと'], ['matcha', 'まっちゃ'], ['zasshi', 'ざっし'], ['happa', 'はっぱ'], ['sapporo', 'さっぽろ'],
  ['n', 'ん'], ['nn', 'ん'], ['hon', 'ほん'], ['sensei', 'せんせい'], ['nihongo', 'にほんご'], ['konnichiha', 'こんにちは'], ['konnichiwa', 'こんにちわ'], ['kon\'nichiwa', 'こんにちわ'], ['konnnichiwa', 'こんにちわ'],
  ['onna', 'おんな'], ['on\'na', 'おんな'], ['onnna', 'おんな'], ['hon\'ya', 'ほんや'], ['honnya', 'ほんにゃ'], ['honya', 'ほにゃ'], ['kin\'en', 'きんえん'], ['denwa', 'でんわ'],
  ['shinbun', 'しんぶん'], ['shimbun', 'しんぶん'], ['sinbun', 'しんぶん'], ['kampai', 'かんぱい'], ['shimmai', 'しんまい'], ['tenmoku', 'てんもく'],
  ['ou', 'おう'], ['oo', 'おお'], ['toukyou', 'とうきょう'], ['tōkyō', 'とうきょう'], ['gakkō', 'がっこう'], ['kyou', 'きょう'], ['oneesan', 'おねえさん'], ['ookii', 'おおきい'], ['ā', 'ああ'], ['ū', 'うう'],
  ['tokyo', 'ときょ'], ['ka-do', 'かーど'], ['ti-mu', 'ちーむ'], ['kaado', 'かあど'],
  ['KAADO', 'カアド'], ['KA-DO', 'カード'], ['Kana', 'カな'], ['xtsu', 'っ'], ['ltu', 'っ'], ['xya', 'ゃ'], ['la', 'ぁ'], ['fairu', 'ふぁいる'], ['vu', 'ゔ'],
  ['', ''], ['abc', 'あbc'], ['ko re wa', 'こ れ わ'], ['ka.', 'か.']
];
test('romaji to kana table (' + CASES.length + ' cases)', () => {
  assert.ok(CASES.length >= 60);
  const bad = [];
  for (const [i, o] of CASES) { const got = R(i); if (got !== o) bad.push(`${i} -> ${got} (want ${o})`); }
  assert.deepEqual(bad, []);
});
test('katakana option forces katakana; toHira inverts', () => {
  assert.equal(R('tokyo', { katakana: true }), 'トキョ'); assert.equal(M.match.toHira('トーキョー'), 'とーきょー');
  assert.equal(M.match.toHira('カタカナ'), 'かたかな');
});
test('nn mode: nn is always ん', () => { assert.equal(R('konnichiwa', { nn: 'nn' }), 'こんいちわ'); assert.equal(R('honnya', { nn: 'nn' }), 'ほんや'); });
const C = (i, t, k, o) => M.match.check(i, t, k || 'kana', o);
test('check: correct spellings, any romanisation, kana input, katakana-vs-hiragana', () => {
  for (const i of ['gakkou', 'gakkō', 'gakkoo'.replace('oo', 'ou'), 'がっこう', 'ガッコウ']) assert.equal(C(i, 'がっこう').ok, true, i);
  assert.equal(C('shinbun', 'しんぶん').ok, true); assert.equal(C('sinbun', 'しんぶん').ok, true); assert.equal(C('shimbun', 'しんぶん').ok, true);
  assert.equal(C('tsukue', 'つくえ').ok, true); assert.equal(C('tukue', 'つくえ').ok, true);
  assert.equal(C('onna', 'おんな').ok, true); assert.equal(C("on'na", 'おんな').ok, true); assert.equal(C('honnya', 'ほんや').ok, true); assert.equal(C('honya', 'ほんや').ok, false);
  assert.equal(C('kaado', 'カード').ok, true); assert.equal(C('kado', 'カード').ok, false); assert.equal(C('ka-do', 'カード').ok, true);
  assert.equal(C('shi', 'し').ok, true); assert.equal(C('si', 'し').ok, true); assert.equal(C('chi', 'ち').ok, true);
});
test('check: macrons accept ou and oo spellings of the long vowel', () => {
  assert.equal(C('tōkyō', 'とうきょう').ok, true); assert.equal(C('ōkii', 'おおきい').ok, true); assert.equal(C('ōkii', 'おうきい').ok, true);
});
test('check diagnostics: long vowel', () => {
  for (const [i, t] of [['tokyo', 'とうきょう'], ['kyo', 'きょう'], ['obasan', 'おばあさん'], ['onesan', 'おねえさん']]) {
    const r = C(i, t); assert.equal(r.ok, false, i); assert.equal(r.diag, 'long-vowel', i); assert.equal(r.near, true);
  }
  assert.equal(C('oneesan', 'おねえさん').ok, true);
  assert.equal(C('ookii', 'おうきい').diag, 'long-vowel');
});
test('check diagnostics: sokuon (っ)', () => {
  assert.equal(C('gakou', 'がっこう').diag, 'sokuon'); assert.equal(C('kite', 'きって').diag, 'sokuon'); assert.equal(C('gakkkou', 'がっこう').ok, false);
  assert.equal(C('kitte', 'きて').diag, 'sokuon');
});
test('check diagnostics: ん', () => {
  assert.deepEqual([C('honya', 'ほんや').ok, C('honya', 'ほんや').diag], [false, null]); // ほにゃ is a different word than ほんや
  assert.equal(C('nihogo', 'にほんご').diag, 'n'); assert.equal(C('sensei', 'せんせい').ok, true); assert.equal(C('sesei', 'せんせい').diag, 'n');
  assert.equal(C('kana', 'かんな').diag, 'n'); assert.equal(C('kanna', 'かな').diag, 'n');
});
test('check diagnostics: dakuten', () => {
  assert.equal(C('kakkou', 'がっこう').diag, 'dakuten'); assert.equal(C('tomodachi', 'ともだち').ok, true); assert.equal(C('tomotachi', 'ともだち').diag, 'dakuten');
  assert.equal(C('hasi', 'ばし').diag, 'dakuten'); assert.equal(C('pan', 'ぱん').ok, true); assert.equal(C('han', 'ぱん').diag, 'dakuten');
});
test('check: particles は/わ, を/お, へ/え only at particle positions or a greeting', () => {
  const lit = C('ha', 'は', 'kana', { particle: true }); assert.deepEqual([lit.ok, lit.diag], [true, null]);
  const wa = C('wa', 'は', 'kana', { particle: true }); assert.deepEqual([wa.ok, wa.diag], [true, 'particle']);
  assert.equal(C('o', 'を', 'kana', { particle: true }).diag, 'particle'); assert.equal(C('wo', 'を', 'kana', { particle: true }).diag, null);
  assert.equal(C('e', 'へ', 'kana', { particle: true }).ok, true);
  assert.equal(C('watashi wa', 'わたし は').ok, true); assert.equal(C('watashiwa', 'わたし は').ok, true); assert.equal(C('watashi wa', 'わたし は').diag, 'particle');
  assert.equal(C('konnichiwa', 'こんにちは').ok, true); assert.equal(C('konnichiwa', 'こんにちは').diag, 'particle'); assert.equal(C('konnichiha', 'こんにちは').diag, null);
  assert.equal(C('konbanwa', 'こんばんは').ok, true);
  // inside an ordinary word the particle spellings are not accepted
  assert.equal(C('wawa', 'はは').ok, false); assert.equal(C('hawa', 'はは').ok, false); assert.equal(C('oto', 'をと').ok, false); assert.equal(C('eki', 'へき').ok, false);
  assert.equal(C('ha', 'わ', 'kana', { particle: true }).ok, false);
});
test('check: typos are near misses; unrelated is plain wrong', () => {
  const r = C('sakura', 'さくら'); assert.deepEqual([r.ok, r.near], [true, false]);
  const t = C('sakure', 'さくら'); assert.deepEqual([t.ok, t.near, t.diag], [false, true, 'typo']);
  const w = C('inu', 'ねこ'); assert.deepEqual([w.ok, w.near, w.diag], [false, false, null]);
  assert.equal(C('', 'ねこ').ok, false);
});
test('check: kanji lemma typed in an IME mode counts when it equals the lemma', () => {
  assert.equal(C('駅', { kana: 'えき', lemma: '駅' }).ok, true); assert.equal(C('eki', { kana: 'えき', lemma: '駅' }).ok, true); assert.equal(C('えき', { kana: 'えき', lemma: '駅' }).ok, true);
});
test('check meaning: case, articles, "to", brackets, plural, synonyms; near for typos', () => {
  const t = { gloss: ['station', 'stop (bus)'], syn: ['depot'] };
  for (const i of ['station', 'Station', ' the station ', 'a station', 'stations', 'depot', 'STOP']) assert.equal(C(i, t, 'meaning').ok, true, i);
  assert.equal(C('to eat', ['eat'], 'meaning').ok, true); assert.equal(C('eat', ['to eat'], 'meaning').ok, true);
  const n = C('staton', t, 'meaning'); assert.deepEqual([n.ok, n.near, n.diag], [false, true, 'typo']);
  assert.equal(C('river', t, 'meaning').ok, false); assert.equal(C('', t, 'meaning').ok, false);
  assert.equal(C('go', ['do'], 'meaning').near, false);
});

test('check: katakana long-vowel mark accepts a doubled vowel, never another word', () => {
  for (const [i, t] of [['koohii', 'コーヒー'], ['ko-hi-', 'コーヒー'], ['koohi-', 'コーヒー'], ['keeki', 'ケーキ'], ['suupaa', 'スーパー'], ['kōhī', 'コーヒー']]) assert.equal(C(i, t).ok, true, i);
  for (const [i, t] of [['keiki', 'ケーキ'], ['kohii', 'コーヒー'], ['kouhii', 'コーヒー'], ['kooki', 'ケーキ']]) assert.equal(C(i, t).ok, false, i);
  assert.equal(C('keiki', 'ケーキ').near, true);
  assert.equal(C('too', 'とお').ok, true); assert.equal(C('to-', 'とお').ok, false); // hiragana targets: no mark rule
});
test('check: an item label is accepted as typed (opts.label), for that item only', () => {
  for (const [lab, ch] of [['ji', 'ぢ'], ['zu', 'づ'], ['ji', 'ヂ'], ['zu', 'ヅ'], ['ti', 'ティ'], ['di', 'ディ'], ['tu', 'トゥ'], ['du', 'ドゥ'], ['dyu', 'デュ'], ['wo', 'ウォ'], ['ye', 'イェ']]) {
    assert.equal(C(lab, ch, 'kana', { label: lab }).ok, true, ch);
    assert.equal(C('ka', ch, 'kana', { label: lab }).ok, false, ch);
  }
  assert.equal(C('ji', 'ぢ').ok, false); // without the label the plain converter says じ
});

test('I13: parenthesised words in a typed answer are not ignored; the bare gloss and the full text still pass', () => {
  const t = { gloss: ['terrible (counter for flat things)', 'hat'] };
  assert.equal(M.match.check('terrible', t, 'meaning').ok, true);
  assert.equal(M.match.check('terrible (counter for flat things)', t, 'meaning').ok, true);
  assert.equal(M.match.check('terrible (anything)', t, 'meaning').ok, false);
  assert.equal(M.match.check('hat (cat)', t, 'meaning').ok, false);
  assert.equal(M.match.check('hat', t, 'meaning').ok, true);
});
