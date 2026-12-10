// Micro-stories (CONTRACTS-2 §8): series, cast, lines, coverage at the story's band, targets, details, predict.
for (const f of ['meta', 'words', 'world', 'grammar', 'stories', 'audio-index']) load('src/content/' + f + '.js');
const C = globalThis.M.content;
const wordIdx = new Map(C.words.map((w, i) => [w.id, i]));
const bandEnd = {};
C.words.forEach((w, i) => { bandEnd[w.band] = i; });
const people = new Map(C.people.map((p) => [p.id, p]));
const places = new Map(C.places.map((p) => [p.id, p]));
const gStage = new Map(C.grammar.map((g) => [g.id, g.stage]));
const STAGE_BY_BAND = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 5, 6: 5 };
const isKanji = (ch) => /[一-鿿々]/.test(ch);
const text = (l) => l.parts.map((p) => p.t).join('');
const TYPES = new Set(['speaker', 'place', 'order', 'word', 'object', 'number', 'time', 'weather', 'colour', 'feeling',
  'destination', 'food', 'drink', 'price', 'companion', 'day', 'animal', 'direction', 'transport', 'action', 'position',
  'description', 'person', 'name', 'language', 'duration', 'frequency', 'trait', 'means', 'plan', 'view', 'season', 'body', 'reason']);

test('stories: at least ten per band present, three series with recurring cast, ids and fields', () => {
  const bands = {};
  for (const s of C.stories) (bands[s.band] = bands[s.band] || []).push(s);
  assert.ok((bands[1] || []).length >= 10, 'band 1 has ' + (bands[1] || []).length);
  for (const b of Object.keys(bands)) assert.ok(bands[b].length >= 10, 'band ' + b + ' has ' + bands[b].length);
  const series = {};
  for (const s of C.stories) (series[s.series] = series[s.series] || []).push(s);
  assert.ok(Object.keys(series).length >= 3, 'series');
  for (const [k, ss] of Object.entries(series)) {
    if (ss.length < 2) continue;
    const casts = ss.map((s) => new Set(s.who));
    assert.ok(ss.slice(1).every((s) => s.who.some((p) => casts[0].has(p))), 'series ' + k + ' keeps a character');
  }
  assert.equal(new Set(C.stories.map((s) => s.id)).size, C.stories.length);
  for (const s of C.stories) {
    assert.equal(s.id, 'st:' + s.series + '-' + String(s.ep).padStart(2, '0'));
    assert.ok(places.has(s.place), s.id + ' place');
    assert.ok(s.who.length >= 1 && s.who.every((p) => people.has(p)), s.id + ' cast');
    assert.ok(s.title && s.title.jp && s.title.en && s.title.parts, s.id + ' title');
    // echo stories (v1.1, tools/content/echo.py): short scenes, 3–6 lines; main stories 4–8
    if (s.echo) assert.ok(s.echo === 1 && s.lines.length >= 3 && s.lines.length <= 6, s.id + ' echo: 3–6 lines');
    else assert.ok(s.lines.length >= 4 && s.lines.length <= 8, s.id + ' 4–8 lines');
  }
  assert.equal(C.meta.counts.stories, C.stories.length);
});

test('story lines: parts, furigana, every word known at the story band, grammar within the band stage, audio', () => {
  for (const s of C.stories) {
    s.lines.forEach((l, i) => {
      assert.equal(l.id, 'sl:' + s.series + '-' + String(s.ep).padStart(2, '0') + '-' + (i + 1));
      assert.ok(l.who === null || s.who.includes(l.who), l.id + ' speaker in the cast');
      assert.ok(/^["A-Z(]/.test(l.en) && /[.?!]"?$/.test(l.en), l.id + ' English');
      for (const p of l.parts) {
        assert.equal([...p.t].some(isKanji), typeof p.r === 'string', l.id + ' furigana exactly on kanji parts');
        if (p.r) assert.ok(p.w, l.id + ' every kanji belongs to a listed word: ' + p.t);
        if (p.w) assert.ok(wordIdx.get(p.w) <= bandEnd[s.band], l.id + ' ' + p.w + ' is known at band ' + s.band);
        if (p.g) assert.ok(gStage.get(p.g) <= STAGE_BY_BAND[s.band], l.id + ' grammar ' + p.g + ' within the stage');
      }
      assert.deepEqual(l.words, [...new Set(l.parts.filter((p) => p.w).map((p) => p.w))], l.id + ' words');
      assert.equal(l.audio, l.id);
      assert.ok(C.audioIndex[l.audio], l.id + ' audio');
    });
  }
});

test('stories: at most three targets, all in the story; words listed; words[].lines point back', () => {
  const back = new Map();
  for (const s of C.stories) {
    const inStory = [...new Set(s.lines.flatMap((l) => l.words))];
    assert.deepEqual(s.words, inStory, s.id + ' words in order of first use');
    assert.ok(s.targets.length >= 1 && s.targets.length <= 3, s.id + ' targets');
    for (const t of s.targets) assert.ok(inStory.includes(t), s.id + ' target ' + t + ' in the story');
    for (const l of s.lines) for (const w of l.words) (back.get(w) || back.set(w, []).get(w)).push(l.id);
  }
  for (const w of C.words) assert.deepEqual(w.lines, back.get(w.id) || [], w.id + ' lines');
});

test('details: at least six per story (three in an echo story), known types, three foils of the same kind, answers present in the story', () => {
  const types = new Set();
  for (const s of C.stories) {
    assert.ok(s.details.length >= (s.echo ? 3 : 6), s.id + ' details');
    const lineIx = new Map(s.lines.map((l, i) => [l.id, i]));
    s.details.forEach((d, i) => {
      assert.equal(d.id, 'sd:' + s.series + '-' + String(s.ep).padStart(2, '0') + '-' + (i + 1));
      assert.ok(TYPES.has(d.type), d.id + ' type ' + d.type);
      types.add(d.type);
      assert.ok(d.q && d.answer, d.id);
      assert.equal(d.foils.length, 3, d.id + ' three foils');
      assert.equal(new Set(d.foils.concat([d.answer])).size, 4, d.id + ' foils differ from each other and the answer');
      assert.ok(lineIx.has(d.line), d.id + ' line');
      const l = s.lines[lineIx.get(d.line)];
      if (d.type === 'order') {
        assert.equal(d.ref, d.line);
        for (const f of d.foilRefs) assert.ok(lineIx.get(f) > lineIx.get(d.line), d.id + ' the answer happens first');
      } else if (people.has(d.ref)) assert.ok(l.who === d.ref || text(l).includes(people.get(d.ref).jp), d.id + ' person in line');
      else if (places.has(d.ref)) assert.ok(s.place === d.ref || text(l).includes(places.get(d.ref).jp), d.id + ' place');
      else {
        assert.ok(l.words.includes(d.ref), d.id + ' word ' + d.ref + ' in the line');
        if (d.lang === 'ja') {
          const w = C.words[wordIdx.get(d.ref)];
          assert.equal(d.answer, w.lemma, d.id + ' answer is the word');
          for (const f of d.foils) {
            const fw = C.words.find((x) => x.lemma === f);
            assert.ok(fw && fw.pos === w.pos && wordIdx.get(fw.id) <= bandEnd[s.band], d.id + ' foil ' + f + ' is a known ' + w.pos);
          }
        }
      }
    });
    const pr = s.predict;
    if (!pr && s.echo) continue; // an echo story's prediction is optional
    assert.equal(pr.options.length, 3, s.id + ' predict options');
    assert.ok(pr.options.includes(pr.answer) && new Set(pr.options).size === 3, s.id + ' predict answer among options');
    assert.ok(lineIx.has(pr.after) && lineIx.get(pr.after) < s.lines.length - 1, s.id + ' predict before the last line');
  }
  assert.ok(types.size >= 24, 'detail types across the bank: ' + types.size);
});

test('details: option length gives the answer away no more than chance (longest and shortest about a quarter each)', () => {
  // speaker questions redraw their options at run time; every other detail shows its answer and its three foils
  const share = (vals) => { const m = Math.max(...vals), n = vals.filter((v) => v === m).length; return vals[0] === m ? 1 / n : 0; };
  let L = 0, S = 0, n = 0;
  const by = {};
  for (const s of C.stories) for (const d of s.details) {
    if (d.type === 'speaker') continue;
    const len = [d.answer].concat(d.foils).map((x) => [...x].length);
    const l = share(len), sh = share(len.map((x) => -x));
    L += l; S += sh; n++;
    const b = by[d.type] || (by[d.type] = { n: 0, l: 0, s: 0 });
    b.n++; b.l += l; b.s += sh;
  }
  assert.ok(L / n <= 0.32 && S / n <= 0.32, 'answer longest ' + (L / n).toFixed(3) + ', shortest ' + (S / n).toFixed(3));
  for (const [t, b] of Object.entries(by)) {
    if (b.n >= 5) assert.ok(b.l / b.n <= 0.45 && b.s / b.n <= 0.45, t + ': longest ' + (b.l / b.n).toFixed(2) + ', shortest ' + (b.s / b.n).toFixed(2));
  }
});

// Re-encounters (docs/dev/CONTENT.md, PLAN-v1.1 §1G): a story unlocks at the teaching position of its latest word and
// counts for a word at position p when the word is in it and p ≤ unlock ≤ p + 250 (about ten days at 25 new words a
// day). v1 reached three or more such stories for 27 of 1,500 words; the echo stories aim at half of bands 1–3.
test('echo stories: series 11–15, unlock in their own band, and at least half of each of bands 1–3 meet three stories', () => {
  const echoes = C.stories.filter((s) => s.echo);
  if (!echoes.length) return; // before the content build that adds them
  const unlock = (s) => Math.max(...s.words.map((w) => wordIdx.get(w)));
  for (const s of echoes) {
    assert.ok(['11', '12', '13', '14', '15'].includes(s.series), s.id + ' echo series');
    assert.equal(C.words[unlock(s)].band, s.band, s.id + ' unlocks in its own band');
  }
  const cnt = new Array(C.words.length).fill(0);
  for (const s of C.stories) {
    const u = unlock(s);
    for (const w of s.words) { const p = wordIdx.get(w); if (p <= u && u <= p + 250) cnt[p]++; }
  }
  for (const b of [1, 2, 3]) {
    const ix = C.words.map((w, i) => i).filter((i) => C.words[i].band === b);
    const share = ix.filter((i) => cnt[i] >= 3).length / ix.length;
    assert.ok(share >= 0.5, 'band ' + b + ': ' + share.toFixed(3) + ' of words meet three or more stories within 250 words');
  }
});
