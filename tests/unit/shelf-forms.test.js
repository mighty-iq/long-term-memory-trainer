// The Shelf, text side (src/engine/shelf-forms.js): splitting in English, Japanese and Russian, ideas and their kinds,
// gaps that never leak, typed answers, lures (never the answer, never in the stem, same type, not the centre).
load('src/core/util.js'); load('src/core/rng.js'); load('src/engine/shelf-forms.js');
const F = M.shelfForms;
const EN = '# Fridges\n\nA fridge does not make cold; it moves heat. Dr. Smith said the first home fridge was sold in 1913. ' +
  'The evaporator is the set of cold pipes inside the fridge. The liquid inside the pipes is called the refrigerant. Coolant means the same thing in cars.\n\n' +
  '# How to defrost a freezer\n\n1. Switch the freezer off at the wall.\n2. Take out the food and keep it in a cool box.\n3. Put towels on the floor to catch the water.\n4. Wait until the ice has melted.\n5. Dry the inside and switch it back on.';
const JA = '冷蔵庫の仕組み\n\n冷蔵庫は冷たさを作るのではなく、熱を運びます。冷媒という液体が壁の中の管を流れます。蒸発器とは、冷蔵庫の中で冷媒が沸騰する冷たい管のことです。圧縮機は蒸気を押し縮めます。';
const RU = 'Как работает холодильник\n\nХолодильник не делает холод, он переносит тепло. Хладагент — это жидкость, которая течёт по трубкам внутри стенок. ' +
  'В испарителе хладагент кипит при очень низкой температуре. Затем компрессор сжимает пар, и он становится горячим.';

test('language of a text', () => {
  assert.equal(F.langOf(EN), 'en'); assert.equal(F.langOf(JA), 'ja'); assert.equal(F.langOf(RU), 'ru');
  assert.equal(F.langOf('Le réfrigérateur déplace la chaleur.'), 'en'); // any Latin script follows the English rules
});

test('English: sentences keep abbreviations, headings start sections, a numbered list becomes steps', () => {
  const s = F.sentences('Dr. Smith came at 5 p.m. today. He left e.g. the key. Then he went home.', 'en');
  assert.ok(s.some((x) => x.indexOf('Dr. Smith') === 0), 'Dr. stays with its name');
  const d = F.build(EN, {});
  assert.equal(d.lang, 'en');
  assert.deepEqual(d.sections.map((x) => x.title), ['Fridges', 'How to defrost a freezer']);
  assert.equal(d.title, 'Fridges');
  const steps = d.ideas.filter((x) => x.kind === 'step');
  assert.equal(steps.length, 5);
  assert.deepEqual(steps.map((x) => x.forms.step), [0, 1, 2, 3, 4]);
  assert.ok(steps.every((x) => x.section === 's2'));
  const def = d.ideas.filter((x) => x.kind === 'definition');
  const terms = def.map((x) => x.forms.def.term);
  assert.ok(terms.indexOf('evaporator') >= 0, 'X is the Y');
  assert.ok(terms.indexOf('refrigerant') >= 0, 'Y is called X');
  assert.ok(terms.indexOf('Coolant') >= 0, 'X means Y');
  const smith = d.ideas.find((x) => /Smith/.test(x.text));
  assert.ok(smith.forms.terms.some((t) => t.t === '1913'), 'numbers are good gaps');
});

test('Japanese: split by the segmenter, kanji compounds as gaps, とは definitions', () => {
  const s = F.sentences('今日は晴れです。明日は雨でしょう！', 'ja');
  assert.deepEqual(s, ['今日は晴れです。', '明日は雨でしょう！']);
  const d = F.build(JA, {});
  assert.equal(d.lang, 'ja');
  assert.equal(d.title, '冷蔵庫の仕組み');
  assert.equal(d.ideas.length, 4);
  const def = d.ideas.find((x) => x.kind === 'definition');
  assert.equal(def.forms.def.term, '蒸発器');
  assert.ok(d.ideas[1].forms.terms.some((t) => t.t === '冷媒'));
  for (const it of d.ideas) for (const t of it.forms.terms) assert.ok(!/^[぀-ゟ]+$/.test(t.t), 'no kana-only gap: ' + t.t);
});

test('Russian: split by the segmenter, "X — это Y" definitions, verbs rank below nouns', () => {
  const d = F.build(RU, {});
  assert.equal(d.lang, 'ru');
  assert.equal(d.ideas.length, 4);
  const def = d.ideas.find((x) => x.kind === 'definition');
  assert.equal(def.forms.def.term, 'Хладагент');
  assert.ok(/^жидкость/.test(def.forms.def.body));
  const last = d.ideas[3].forms.terms.map((t) => t.t);
  assert.equal(last[0], 'компрессор');
  assert.ok(last.indexOf('Затем') < 0, 'sequence words are not gaps');
});

test('gaps never leak the answer, in every language', () => {
  for (const text of [EN, JA, RU]) {
    const d = F.build(text, {});
    const rng = M.rng.make('leak');
    for (const it of d.ideas) for (const w of F.available(it, d, {})) {
      const q = F.make(it, d, w, { pool: [] }, rng.fork(w));
      if (!q || !q.stem) continue;
      assert.ok(q.stem.indexOf(F.BLANK) >= 0, w + ' has a gap');
      const stem = F.norm(q.stem.split(F.BLANK).join(' '));
      if (d.lang === 'ja') assert.ok(stem.indexOf(F.normTerm(q.answer, 'ja')) < 0, 'leak: ' + q.stem);
      else assert.ok((' ' + stem + ' ').indexOf(' ' + F.normTerm(q.answer, d.lang) + ' ') < 0, 'leak: ' + q.stem + ' / ' + q.answer);
    }
  }
  // English plurals are blanked too
  assert.equal(F.blankOut('Pipes carry the pipe fluid.', 'pipe', 'en'), F.BLANK + ' carry the ' + F.BLANK + ' fluid.');
});

test('typed answers: case, articles, plurals, ё, kana; a slip is near; another word of the text never counts', () => {
  assert.deepEqual(F.check('The Evaporator', 'evaporator', 'en'), { ok: true, near: false });
  assert.deepEqual(F.check('evaporators', 'evaporator', 'en'), { ok: true, near: false });
  assert.deepEqual(F.check('evaparator', 'evaporator', 'en'), { ok: true, near: true });
  assert.deepEqual(F.check('evap', 'evaporator', 'en'), { ok: false, near: false });
  const vocab = new Set(['condenser', 'condensed']);
  assert.equal(F.check('condensed', 'condenser', 'en', { vocab }).ok, false, 'another word of the text is not a slip');
  assert.equal(F.check('condensor', 'condenser', 'en', { vocab }).near, true);
  assert.equal(F.check('1,913', '1913', 'en').ok, true);
  assert.equal(F.check('1912', '1913', 'en').ok, false, 'numbers take no slips');
  assert.equal(F.check('ёлка', 'елка', 'ru').ok, true);
  assert.equal(F.check('Хладагент', 'хладагент', 'ru').ok, true);
  assert.equal(F.check('レイゾウコ', 'れいぞうこ', 'ja').ok, true);
  assert.equal(F.check('', 'x', 'en').ok, false);
});

test('lures: same type, never the answer, never in the stem, no near twins; numbers get nearby numbers', () => {
  const rng = M.rng.make('lures');
  const pool = ['compressor', 'condenser', 'evaporator', 'Appian Way', 'Rome', '1913', '312', 'valve', 'valves', 'heat', 'refrigerants'].map((t) => ({ t, lang: 'en' }));
  for (let k = 0; k < 50; k++) {
    const l = F.lureTerms('refrigerant', pool, 3, rng.fork('a' + k), { lang: 'en', stem: 'The _____ moves heat through the valve.' });
    assert.ok(l.length >= 2);
    for (const x of l) {
      assert.notEqual(F.normTerm(x, 'en'), 'refrigerant');
      assert.ok(x !== 'refrigerants', 'no near twin of the answer');
      assert.ok(x !== 'valve' && x !== 'heat', 'never a word of the stem');
      assert.ok(/^[a-z]/.test(x), 'a word for a word');
    }
  }
  const n = F.lureTerms('1913', pool, 3, rng, { lang: 'en' });
  assert.equal(n.length, 3);
  assert.ok(n.every((x) => /^\d/.test(x) && x !== '1913'));
  const names = F.lureTerms('Rome', pool, 3, rng, { lang: 'en' });
  assert.ok(names.every((x) => /^[A-Z]/.test(x)));
});

test('lures: the right option is never the centre of its set', () => {
  assert.equal(F.notCentral('mitosis', ['meiosis', 'mitosis2', 'mitoses']), false);
  assert.equal(F.notCentral('valve', ['pressure', 'compressor', 'kitchen']), true);
});

test('free recall: an idea counts when one of its key terms is in what the player typed', () => {
  const list = [{ id: 'a', terms: ['evaporator'] }, { id: 'b', terms: ['compressor', 'vapour'] }, { id: 'c', terms: ['Appian Way'] }];
  assert.deepEqual(F.found('the evaparator boils and the vapours go round', list, 'en'), ['a', 'b']);
  assert.deepEqual(F.found('the appian way!', list, 'en'), ['c']);
  assert.deepEqual(F.found('', list, 'en'), []);
});

test('available wordings follow the idea: steps order, definitions reverse, own questions join', () => {
  const d = F.build(EN, {});
  const step = d.ideas.find((x) => x.kind === 'step' && x.forms.step === 2);
  const av = F.available(step, d, {});
  assert.ok(av.indexOf('or:w') >= 0 && av.indexOf('or:f') >= 0);
  const q = F.make(step, d, 'or:w', {}, M.rng.make('o'));
  assert.equal(q.fmt, 'order');
  assert.ok(q.steps.indexOf(step.text) >= 0);
  assert.notDeepEqual(q.shown, q.steps, 'never shown already in order');
  const def = d.ideas.find((x) => x.kind === 'definition' && x.forms.def.term === 'evaporator');
  assert.ok(F.available(def, d, {}).indexOf('rv:t') >= 0);
  def.forms.ak = [{ q: 'Where does the refrigerant boil?', a: 'In the evaporator' }];
  assert.ok(F.available(def, d, {}).indexOf('ak:0') >= 0);
  assert.equal(F.available(def, d, { flagged: new Set(['ak:0']) }).indexOf('ak:0'), -1, 'a flagged wording is retired');
  assert.deepEqual(F.available(Object.assign({}, def, { kind: 'exact' }), d, {}), [], 'word-for-word ideas leave the forms');
});
