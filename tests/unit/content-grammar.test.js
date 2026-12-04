// Grammar points (CONTRACTS-2 §8): schema, stages, examples, and the g tags on sentence parts.
for (const f of ['meta', 'words', 'sents', 'grammar', 'stories']) load('src/content/' + f + '.js');
const C = globalThis.M.content;
const byId = new Map(C.grammar.map((g) => [g.id, g]));
const sentById = new Map(C.sents.map((s) => [s.id, s]));
const wordById = new Map(C.words.map((w) => [w.id, w]));
const lineById = new Map();
for (const st of (C.stories || [])) for (const l of st.lines) lineById.set(l.id, Object.assign({ band: st.band }, l));

test('grammar: about 40 points in five stages, ids in order, fields', () => {
  assert.ok(C.grammar.length >= 36 && C.grammar.length <= 50, 'count ' + C.grammar.length);
  C.grammar.forEach((g, i) => {
    assert.equal(g.id, 'g:' + String(i + 1).padStart(2, '0'));
    assert.equal(g.rank, i + 1);
    assert.ok(Number.isInteger(g.stage) && g.stage >= 1 && g.stage <= 5, g.id);
    assert.ok(['particle', 'form', 'pattern'].includes(g.kind), g.id);
    for (const f of ['name', 'en']) assert.ok(typeof g[f] === 'string' && g[f].length > 0, g.id + ' ' + f);
    if (i) assert.ok(g.stage >= C.grammar[i - 1].stage, 'stages in order at ' + g.id);
  });
  for (let s = 1; s <= 5; s++) assert.ok(C.grammar.some((g) => g.stage === s), 'stage ' + s);
  assert.equal(C.meta.counts.grammar, C.grammar.length);
});

test('grammar: every point has at least five examples, each realising the point in a tagged part', () => {
  for (const g of C.grammar) {
    assert.ok(g.examples.length >= 5, g.id + ' ' + g.name + ' has ' + g.examples.length + ' examples');
    assert.equal(new Set(g.examples).size, g.examples.length, g.id + ' unique examples');
    for (const id of g.examples) {
      const rec = id.startsWith('s:') ? sentById.get(id) : lineById.get(id);
      assert.ok(rec, g.id + ' example exists ' + id);
      assert.ok(rec.parts.some((p) => p.g === g.id), g.id + ' tagged in ' + id);
    }
  }
});

test('grammar: stage-1 points are realised with band-1 words; tags are known; level = highest stage', () => {
  for (const g of C.grammar.filter((x) => x.stage === 1)) {
    const ok = g.examples.filter((id) => id.startsWith('s:')).some((id) => sentById.get(id).words.every((w) => wordById.get(w).band === 1));
    assert.ok(ok, g.id + ' realised with band-1 words');
  }
  for (const s of C.sents) {
    const tags = s.parts.filter((p) => p.g).map((p) => p.g);
    for (const t of tags) assert.ok(byId.has(t), s.id + ' unknown tag ' + t);
    const lv = Math.max(1, ...tags.map((t) => byId.get(t).stage));
    assert.equal(s.level, lv, s.id + ' level is the highest grammar stage');
  }
});

test('grammar: verb endings are their own tagged parts (行[い] + き + ます)', () => {
  const s = C.sents.find((x) => x.parts.map((p) => p.t).join('') === '駅に行きます。');
  assert.ok(s, 'example sentence present');
  const end = s.parts.find((p) => p.t === 'ます');
  assert.ok(end && end.w === 'w:0032' && end.g === 'g:09');
  const te = C.sents.find((x) => x.parts.some((p) => p.g === 'g:28'));
  assert.ok(te.parts.some((p) => p.t === 'ください' && p.g === 'g:28' && p.w), 'てください tags ください too');
});
