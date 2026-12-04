// Held-out probe words (CONTRACTS-2 §8): never a training word, never written in any sentence, story line,
// Ear pair, sign or form; twelve alternate sets of equal size and mix; one clip each.
for (const f of ['meta', 'words', 'sents', 'ear', 'signs', 'forms', 'probe', 'audio-index']) load('src/content/' + f + '.js');
try { load('src/content/stories.js'); } catch (e) { /* stories arrive later in half 2 */ }
const C = globalThis.M.content;
const hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

test('probe words: at least 120, ids, fields, twelve equal sets with the same category mix, audio', () => {
  const P = C.probeWords;
  assert.ok(P.length >= 120, 'count ' + P.length);
  P.forEach((p, i) => assert.equal(p.id, 'p:' + String(i + 1).padStart(3, '0')));
  const sets = {};
  for (const p of P) {
    for (const f of ['jp', 'kana', 'gloss', 'audio']) assert.ok(typeof p[f] === 'string' && p[f].length > 0, p.id + ' ' + f);
    assert.match(p.kana, /^[ぁ-ゖー]+$/, p.id + ' kana');
    assert.ok(Number.isInteger(p.set) && p.set >= 1 && p.set <= 12, p.id + ' set');
    assert.ok(C.audioIndex[p.audio], p.id + ' audio');
    assert.ok(p.rank >= 2000, p.id + ' rank beyond the training range');
    (sets[p.set] = sets[p.set] || []).push(p);
  }
  const sizes = Object.values(sets).map((s) => s.length);
  assert.equal(Object.keys(sets).length, 12);
  assert.equal(Math.min(...sizes), Math.max(...sizes), 'equal set sizes');
  const mix = (s) => JSON.stringify(Object.entries(s.reduce((a, p) => { a[p.cat] = (a[p.cat] || 0) + 1; return a; }, {})).sort());
  for (const s of Object.values(sets)) assert.equal(mix(s), mix(sets[1]), 'same category mix in every set');
  assert.equal(new Set(P.map((p) => p.jp)).size, P.length);
  assert.equal(new Set(P.map((p) => p.kana)).size, P.length);
  assert.equal(C.meta.counts.probeWords, P.length);
});

test('probe words are held out of every training text', () => {
  const texts = [];
  for (const w of C.words) texts.push(w.lemma);
  for (const s of C.sents) texts.push(s.parts.map((p) => p.t).join(''));
  for (const e of C.ear) texts.push(e.a.jp, e.b.jp);
  for (const s of C.signs) texts.push(s.jp);
  for (const rec of Object.values(C.forms)) for (const f of Object.values(rec)) texts.push(f.jp);
  for (const st of (C.stories || [])) {
    texts.push(st.title.jp);
    for (const l of st.lines) texts.push(l.parts.map((p) => p.t).join(''));
  }
  const kanaOfWords = new Set(C.words.map((w) => hira(w.kana)));
  for (const p of C.probeWords) {
    assert.ok(!kanaOfWords.has(p.kana), p.id + ' ' + p.jp + ' sounds like a training word');
    const hit = texts.find((t) => t.includes(p.jp));
    assert.equal(hit, undefined, p.id + ' ' + p.jp + ' appears in ' + hit);
  }
});

test('probe glosses never equal a training word gloss (no English answer is shared with a trained word)', () => {
  const norm = (g) => String(g).toLowerCase().replace(/\(.*?\)/g, '').trim().replace(/^(to|a|an|the) /, '').trim();
  const trained = new Map();
  for (const w of C.words) for (const g of w.gloss || []) for (const part of g.split(/[;,/]/)) {
    const k = norm(part);
    if (k) trained.set(k, w.lemma);
  }
  for (const p of C.probeWords) {
    const k = norm(p.gloss);
    assert.ok(k, p.id + ' gloss');
    assert.ok(!trained.has(k), p.id + ' ' + p.jp + ' "' + p.gloss + '" is also the gloss of ' + trained.get(k));
  }
});
