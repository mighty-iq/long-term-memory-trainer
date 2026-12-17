// The Shelf's importer (src/ui/import.js), the parts that need no browser: a text over the importer's word limit comes as
// a series of parts, each within the limit, cut at headings and paragraphs, nothing lost or repeated; a text that fits
// comes whole. Limits come from M.importer.params.
load('src/ui/import.js');
const I = M.importer, MAX = I.params.maxWords;
function para(k, n) { const w = []; for (let i = 0; i < n; i++) w.push('word' + ((k * 7 + i) % 97)); return w.join(' ') + '.'; }

test('volumes: a text that fits comes whole', () => {
  assert.equal(I.volumes('# A title\n\n' + para(1, 300)), null);
});

test('volumes: a long text comes as parts within the limit, at headings and paragraphs, nothing lost', () => {
  const chapters = [];
  for (let c = 0; c < 9; c++) { const ps = []; for (let p = 0; p < 20; p++) ps.push(para(c * 100 + p, 260)); chapters.push('# Chapter ' + (c + 1) + '\n\n' + ps.join('\n\n')); }
  const text = chapters.join('\n\n'), total = I.countWords(text);
  assert.ok(total > MAX * 2, 'long enough: ' + total);
  const v = I.volumes(text);
  assert.ok(v && v.parts.length >= 3, 'parts: ' + (v && v.parts.length));
  assert.equal(v.words, total); assert.equal(v.cut, false);
  v.parts.forEach((p, k) => {
    assert.ok(p.words <= MAX, 'part ' + k + ' within the limit: ' + p.words);
    assert.ok(/^# Chapter \d+/.test(p.text), 'part ' + k + ' starts at a heading');
    assert.ok(p.title && /^Chapter \d+$/.test(p.title));
    assert.ok(p.first.split(' ').length <= 12);
  });
  assert.equal(v.parts.map((p) => p.text).join('\n\n'), text, 'every paragraph once, in order');
});

test('volumes: one huge paragraph is cut at sentence ends', () => {
  const sents = [];
  for (let i = 0; i < 2600; i++) sents.push('Sentence number ' + i + ' says a little more about the river.');
  const text = sents.join(' '), v = I.volumes(text);
  assert.ok(v && v.parts.length >= 2);
  v.parts.forEach((p) => { assert.ok(p.words <= MAX); assert.ok(/\.$/.test(p.text.trim())); });
  assert.equal(v.parts.reduce((s, p) => s + p.words, 0), I.countWords(text));
});
