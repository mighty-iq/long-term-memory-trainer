// Sentences, scenes, pseudowords, audio packs and the manifest (CONTRACTS §2).
for (const f of ['meta', 'kana', 'words', 'kanji', 'sents', 'world', 'pseudo', 'audio-index']) load('src/content/' + f + '.js');
const C = globalThis.M.content;
const isKanji = (ch) => /[一-鿿々]/.test(ch);
const hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const wordIdx = new Map(C.words.map((w, i) => [w.id, i]));
const placeIds = new Set(C.places.map((p) => p.id));
const personIds = new Set(C.people.map((p) => p.id));

test('sentences: ids, parts rebuild the sentence, furigana on kanji parts, target linked', () => {
  C.sents.forEach((s, i) => assert.equal(s.id, 's:' + String(i + 1).padStart(5, '0')));
  for (const s of C.sents) {
    assert.ok(Array.isArray(s.parts) && s.parts.length >= 2, s.id);
    const text = s.parts.map((p) => p.t).join('');
    assert.ok(text.length >= 2 && /[。？！]$/.test(text), s.id + ' ends with punctuation');
    for (const p of s.parts) {
      assert.ok(typeof p.t === 'string' && p.t.length > 0, s.id);
      const hasK = [...p.t].some(isKanji);
      assert.equal(hasK, typeof p.r === 'string', s.id + ' furigana exactly on kanji parts: ' + p.t);
      if (p.r) assert.ok(/^[ぁ-ゖー]+$/.test(p.r), s.id + ' reading in hiragana: ' + p.r);
      if (p.w !== undefined) assert.ok(wordIdx.has(p.w), s.id + ' link ' + p.w);
    }
    const linked = [...new Set(s.parts.filter((p) => p.w).map((p) => p.w))];
    assert.deepEqual(s.words, linked, s.id + ' words = linked words in order');
    if (s.target !== null) assert.ok(s.words.includes(s.target), s.id + ' contains its target');
    assert.ok(typeof s.en === 'string' && /^[A-Z"].*[.?!]"?$/.test(s.en), s.id + ' English sentence');
    assert.ok(placeIds.has(s.place), s.id + ' place');
    assert.ok(personIds.has(s.who), s.id + ' person');
    assert.ok(Number.isInteger(s.level) && s.level >= 1 && s.level <= 5, s.id + ' level');
    assert.equal(s.audio, s.id);
    assert.ok(C.audioIndex[s.audio], s.id + ' audio');
    const band = s.target === null ? 1 : C.words[wordIdx.get(s.target)].band;
    assert.ok(text.replace(/[。、？！「」]/g, '').length <= (band === 1 && s.target !== null ? 20 : 26), s.id + ' short');
  }
});

test('sentences use only words taught at or before their target (no target: band-1 words only)', () => {
  const band1End = Math.max(...C.words.filter((w) => w.band === 1).map((w) => wordIdx.get(w.id)));
  for (const s of C.sents) {
    const t = s.target === null ? band1End : wordIdx.get(s.target);
    for (const w of s.words) assert.ok(wordIdx.get(w) <= t, s.id + ' uses ' + w + ' before it is taught');
  }
});

test('every half-1 word: anchor and alternate differ in place and person; every kanji in a sentence is taught', () => {
  for (const w of C.words.slice(0, 250)) {
    const [a, b] = w.sents.map((id) => C.sents[Number(id.slice(2)) - 1]);
    assert.equal(a.target, w.id);
    assert.equal(b.target, w.id);
    assert.notEqual(a.place, b.place, w.id + ' place');
    assert.notEqual(a.who, b.who, w.id + ' person');
  }
  for (const s of C.sents) for (const p of s.parts) if (p.r) assert.ok(p.w, s.id + ' kanji part belongs to a taught word: ' + p.t);
});

test('places and people', () => {
  assert.ok(C.places.length >= 10 && C.places.length <= 14);
  assert.ok(C.people.length >= 8 && C.people.length <= 12);
  assert.equal(new Set(C.places.map((p) => p.id)).size, C.places.length);
  assert.equal(new Set(C.people.map((p) => p.id)).size, C.people.length);
  for (const p of C.places) for (const f of ['id', 'jp', 'kana', 'en']) assert.ok(typeof p[f] === 'string' && p[f]);
  for (const p of C.people) {
    assert.ok(/^[ァ-ヺー]+$/.test(p.jp), p.id + ' name in katakana');
    assert.ok(Number.isInteger(p.hue) && p.hue >= 0 && p.hue < 360);
    // a name may sound like a word written in kanji (ユキ / 雪) but is never written like a taught word
    assert.ok(!C.words.some((w) => w.lemma === p.jp || (w.lemma === w.kana && hira(w.kana) === hira(p.jp))), p.id + ' name is not a taught word');
  }
});

test('pseudowords: hiragana of 3–5 kana, unique, legal, disjoint from (and not one edit from) taught words', () => {
  const words = C.words.map((w) => hira(w.kana));
  const edit1 = (a, b) => {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    if (a.length === b.length) { let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++; return d === 1; }
    const [s, l] = a.length < b.length ? [a, b] : [b, a];
    for (let i = 0; i < l.length; i++) if (l.slice(0, i) + l.slice(i + 1) === s) return true;
    return false;
  };
  assert.ok(C.pseudo.length >= 150, 'at least 150 pseudowords');
  assert.equal(new Set(C.pseudo).size, C.pseudo.length);
  for (const p of C.pseudo) {
    assert.ok(/^[ぁ-ん]+$/.test(p), p);
    assert.ok(p.length >= 3 && p.length <= 5, p + ' length (the placement test shows 3–5 kana)');
    assert.ok(!/^[んっゃゅょ]/.test(p) && !/っ$/.test(p), p + ' legal start/end');
    assert.ok(!/[ゃゅょ]/.test(p.replace(/[きしちにひみりぎじぢびぴ][ゃゅょ]/g, '')), p + ' small kana only after an i-row kana');
    for (const w of words) assert.ok(!edit1(p, w), p + ' too close to ' + w);
  }
});

// An independent check that pseudowords cannot be told from words by form: character n-gram models fitted on one half
// of the native words (never on the pseudowords) score the other half's placement-range words against the pseudowords.
test('pseudowords: n-gram models fitted on half the words cannot tell them from words (AUC ≤ 0.65)', () => {
  const native = C.words.filter((w) => !w.loan && /^[ぁ-ゖ]+$/.test(w.kana)).map((w) => w.kana);
  const shown = (s) => s.length >= 3 && s.length <= 5;
  const model = (train, n, k) => {
    const cnt = new Map(), ctx = new Map(), alpha = new Set(['$']);
    const pad = (s) => Array(n - 1).fill('^').concat(Array.from(s), ['$']);
    for (const s of train) {
      const a = pad(s);
      for (const c of s) alpha.add(c);
      for (let i = n - 1; i < a.length; i++) {
        const h = a.slice(i - n + 1, i).join('');
        cnt.set(h + '|' + a[i], (cnt.get(h + '|' + a[i]) || 0) + 1);
        ctx.set(h, (ctx.get(h) || 0) + 1);
      }
    }
    const V = alpha.size;
    return (s) => {
      const a = pad(s);
      let l = 0;
      for (let i = n - 1; i < a.length; i++) {
        const h = a.slice(i - n + 1, i).join('');
        l += Math.log(((cnt.get(h + '|' + a[i]) || 0) + k) / ((ctx.get(h) || 0) + k * V));
      }
      return l / (a.length - n + 1);
    };
  };
  const auc = (pos, neg) => {
    let w = 0;
    for (const x of pos) for (const y of neg) w += x > y ? 1 : x === y ? 0.5 : 0;
    return w / (pos.length * neg.length);
  };
  const rows = [];
  for (const [n, k] of [[2, 0.5], [3, 0.1]]) {
    for (const half of [0, 1]) {
      const train = native.filter((_, i) => i % 2 === half), test = native.filter((s, i) => i % 2 !== half && shown(s));
      const f = model(train, n, k);
      const a = auc(test.map(f), C.pseudo.map(f));
      rows.push((n === 2 ? 'bigram' : 'trigram') + ' half ' + half + ' ' + a.toFixed(3));
      assert.ok(a <= 0.65, 'AUC ' + a.toFixed(3) + ' (' + rows[rows.length - 1] + ')');
    }
  }
  console.log('  [pseudowords] word vs pseudoword AUC: ' + rows.join(', '));
});

test('audio: index points at packs that hold every key; manifest lists the content and audio files', () => {
  const got = {};
  globalThis.M.audioPack = (o) => Object.assign(got, o);
  const packs = [...new Set(Object.values(C.audioIndex))].sort();
  for (const p of packs) { assert.match(p, /^pack-\d{2}$/); load('src/audio/' + p + '.js'); }
  for (const [k, p] of Object.entries(C.audioIndex)) {
    assert.ok(typeof got[k] === 'string' && got[k].length > 100, 'clip for ' + k);
    // first frame header: sync, MPEG-2 Layer III, 32 kbps, 22.05 kHz, mono (no ID3 tag)
    const h = Buffer.from(got[k].slice(0, 8), 'base64');
    assert.equal(h[0], 0xff, 'frame sync for ' + k);
    assert.equal(h[1] & 0xfe, 0xf2, 'MPEG-2 Layer III for ' + k);
    // 32 kbps everywhere, except grammar examples, sentences of bands 2–6 and story lines: 24 kbps (MPEG-2 index 3)
    const lowOk = /^(s|sl):/.test(k);
    assert.ok((h[2] >> 4) === 4 || (lowOk && (h[2] >> 4) === 3), 'bitrate for ' + k);
    assert.equal((h[2] >> 2) & 3, 0, '22.05 kHz for ' + k);
    assert.equal(h[3] >> 6, 3, 'mono for ' + k);
  }
  assert.equal(Object.keys(got).length, Object.keys(C.audioIndex).length, 'no stray clips');
  const man = readJSON('src/manifest.json');
  for (const f of ['meta', 'kana', 'words', 'kanji', 'sents', 'world', 'pseudo', 'audio-index'])
    assert.ok(man.content.includes('src/content/' + f + '.js'), 'manifest content: ' + f);
  for (const p of packs) assert.ok(man.audio.concat(man.audioLazy || []).includes('src/audio/' + p + '.js'), 'manifest audio: ' + p);
});

test('romaji of every word converts back to its kana with the engine converter (when present)', () => {
  try { load('src/core/util.js'); load('src/engine/match.js'); } catch (e) { return; }
  const m = globalThis.M.match;
  if (!m || typeof m.romajiToKana !== 'function') return;
  for (const w of C.words) {
    const kat = w.loan;
    const back = m.romajiToKana(w.romaji, { katakana: kat });
    // Hepburn writes づ/ぢ as zu/ji; the matcher accepts an item's own label (opts.label), so compare without them
    const dz = (s) => s.replace(/づ/g, 'ず').replace(/ぢ/g, 'じ').replace(/ヅ/g, 'ズ').replace(/ヂ/g, 'ジ')
      .replace(/ティ/g, 'チ').replace(/ディ/g, 'ジ').replace(/ヂ/g, 'ジ');  // ti/di labels (loanwords) type as チ/ヂ
    assert.equal(dz(kat ? back : hira(back)), dz(kat ? w.kana : hira(w.kana).replace(/は$/, w.pos === 'interj' ? 'わ' : 'は')),
      w.id + ' ' + w.romaji);
  }
});
