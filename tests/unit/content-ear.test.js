// Ear minimal pairs (CONTRACTS-2 §8): types, contrasts, links, audio for both members (and slow variants).
for (const f of ['meta', 'words', 'ear', 'audio-index']) load('src/content/' + f + '.js');
const C = globalThis.M.content;
const wordById = new Map(C.words.map((w) => [w.id, w]));
const hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const VOW = { a: 'あかさたなはまやらわがざだばぱゃ', i: 'いきしちにひみりぎじぢびぴ', u: 'うくすつぬふむゆるぐずづぶぷゅ', e: 'えけせてねへめれげぜでべぺ', o: 'おこそとのほもよろをごぞどぼぽょ' };
const vowelOf = (c) => Object.keys(VOW).find((v) => VOW[v].includes(c));
const KANA_V = { a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お' };
function shorten(k) {  // every long vowel shortened: ー, a repeated vowel, おう, えい
  const out = [];
  for (const ch of hira(k)) {
    const v = out.length ? vowelOf(out[out.length - 1]) : null;
    if (v && (ch === 'ー' || KANA_V[v] === ch || (ch === 'う' && v === 'o') || (ch === 'い' && v === 'e'))) continue;
    out.push(ch);
  }
  return out.join('');
}
const contrast = {
  long: (a, b) => a !== b && shorten(a) === shorten(b),
  sokuon: (a, b) => a !== b && a.replace(/っ/g, '') === b.replace(/っ/g, ''),
  n: (a, b) => a !== b && a.replace(/ん/g, '') === b.replace(/ん/g, ''),
  pitch: (a, b) => a === b,
};

test('ear: at least 60 pairs over four contrasts; ids in order; members complete', () => {
  assert.ok(C.ear.length >= 60, 'pairs ' + C.ear.length);
  const types = new Set(C.ear.map((e) => e.type));
  for (const t of ['long', 'sokuon', 'n', 'pitch']) assert.ok(types.has(t), 'type ' + t);
  C.ear.forEach((e, i) => assert.equal(e.id, 'ea:' + String(i + 1).padStart(2, '0')));
  const seen = new Set();
  for (const e of C.ear) {
    for (const m of [e.a, e.b]) {
      for (const f of ['jp', 'kana', 'en', 'audio']) assert.ok(typeof m[f] === 'string' && m[f].length > 0, e.id + ' ' + f);
      assert.match(m.kana, /^[ぁ-ゖァ-ヺー]+$/, e.id + ' kana');
      assert.ok(C.audioIndex[m.audio], e.id + ' audio ' + m.audio);
      assert.ok(C.audioIndex[m.audio + '@slow'], e.id + ' slow audio ' + m.audio);
      if (m.w) {
        const w = wordById.get(m.w);
        assert.ok(w && w.lemma === m.jp && hira(w.kana) === hira(m.kana), e.id + ' link ' + m.w);
        assert.equal(m.audio, w.audio, e.id + ' a listed word reuses its clip');
      } else assert.ok(m.audio.startsWith(e.id + ':'), e.id + ' own clip key');
    }
    assert.ok(contrast[e.type](hira(e.a.kana), hira(e.b.kana)), e.id + ' ' + e.a.kana + '/' + e.b.kana + ' is a ' + e.type + ' pair');
    if (e.type === 'pitch') assert.notEqual(e.a.jp, e.b.jp);
    const key = [e.a.jp, e.b.jp].sort().join('|');
    assert.ok(!seen.has(key), 'duplicate pair ' + key);
    seen.add(key);
    const band = Math.max(1, ...[e.a, e.b].filter((m) => m.w).map((m) => wordById.get(m.w).band));
    assert.equal(e.band, band, e.id + ' band');
  }
  assert.equal(C.meta.counts.ear, C.ear.length);
});
