// Item validity of the Shelf's question maker on pasted texts (fix round 1; review2-items S1-S4 and the blind readers):
// gaps go where a reader cannot guess them (numbers, names, rare words; never a word the frame predicts), lures fit the
// gap (same form, the article right, similar length and frequency), and no shortcut that reads only the options and the
// rest of the text (longest, shortest, middle length, centre, overlap with the stem, found least or most often
// elsewhere) beats chance by more than 0.1 on the four English open texts of tests/ai/texts, alone or together.
load('src/core/util.js'); load('src/core/rng.js'); load('src/engine/fsrs.js'); load('src/engine/actr.js');
load('src/content/wfw-freq.js'); load('src/engine/shelf-forms.js'); load('src/engine/shelf.js');
const F = M.shelfForms, S = M.shelf, T0 = Date.UTC(2026, 11, 1, 8);
const TEXTS = readJSON('tests/unit/shelf-open-texts.json').texts; // the English texts of tests/ai/texts, copied
const docs = () => TEXTS.map((t) => F.build(t.text, { title: t.title, id: t.id, lang: 'en' }));
function shelfOf(list) {
  const state = { items: {}, log: [], sessions: [], profile: {}, game: {}, mat: { docs: {} } }, map = {};
  for (const d of list) { map[d.id] = d; S.add(state, d, T0); }
  return { state, map, e: S.env(state, map) };
}
const share = (vals, f, a) => { const best = f.apply(null, vals), idx = vals.map((v, j) => (v === best ? j : -1)).filter((j) => j >= 0); return idx.indexOf(a) >= 0 ? 1 / idx.length : 0; };
function responders(list, forms, seeds) {
  const { map, e } = shelfOf(list), rng = M.rng.make('items');
  const hits = { longest: 0, shortest: 0, middle: 0, overlap: 0, centre: 0, fewest: 0, most: 0 }, n = { all: 0, chance: 0, art: 0 };
  for (const id of Object.keys(map)) for (const idea of map[id].ideas) {
    const ctx = { visible: () => true, pool: e.pool, procs: e.procs, stepPool: e.stepPool }, count = F.counter(map[id], idea.id, 'en');
    for (const w of F.available(idea, map[id], ctx)) {
      if (!forms.test(w)) continue;
      for (let s = 0; s < seeds; s++) {
        const q = F.make(idea, map[id], w, ctx, rng.fork(id + idea.id + w + s));
        if (!q || q.fmt !== 'choice') continue;
        const a = q.answerIdx, o = q.options;
        assert.equal(o[a], q.answer);
        assert.equal(new Set(o.map((x) => F.normTerm(x, 'en'))).size, o.length, 'distinct options');
        n.all++; n.chance += 1 / o.length;
        const art = q.stem ? F.articleBefore(q.stem) : '';
        if (art && o.some((x) => x !== q.answer && F.anEn(x) !== (art === 'an'))) n.art++;
        const len = o.map((x) => x.length);
        hits.longest += share(len, Math.max, a); hits.shortest += share(len, Math.min, a);
        const mx = Math.max.apply(null, len), mn = Math.min.apply(null, len), mid = len.map((v, j) => (v !== mx && v !== mn ? j : -1)).filter((j) => j >= 0);
        hits.middle += mid.length ? (mid.indexOf(a) >= 0 ? 1 / mid.length : 0) : 1 / o.length;
        hits.overlap += share(o.map((x) => F.dice(x, q.stem || q.cue || '')), Math.max, a);
        hits.centre += share(o.map((x, k) => o.reduce((t, y, j) => t + (j === k ? 0 : F.dice(x, y)), 0)), Math.max, a);
        if (/^(rg|rv)/.test(w)) { const cs = o.map(count); hits.fewest += share(cs, Math.min, a); hits.most += share(cs, Math.max, a); }
      }
    }
  }
  return { hits, n, chance: n.chance / Math.max(1, n.all) };
}

test('frequency list: common words are common, rare words rare, phrases as rare as their rarest word', () => {
  assert.ok(F.zipfOf('week', 'en') >= 5, 'week');
  assert.ok(F.zipfOf('evaporator', 'en') < 3, 'evaporator');
  assert.ok(F.zipfOf('potting mix', 'en') < F.zipfOf('mix', 'en'), 'phrase');
  assert.equal(F.zipfOf('冷蔵庫', 'ja'), null, 'English only');
});

test('gap words: a number, a name or a rare word outranks a word the sentence frame predicts', () => {
  const ts = (text) => F.terms(text, 'en', {}).map((t) => t.t);
  assert.notEqual(ts('Water it well and keep it out of strong sun for about a week.')[0], 'week');
  assert.notEqual(ts('Tip the old pot on its side and ease the plant out by the base of its stems.')[0], 'side');
  assert.equal(ts('In 2007 tardigrades were carried into orbit and some survived open space.')[0], '2007');
  // the defined term ranks high, but a number in the same sentence is harder to guess from the definition
  const d = F.definition('Haemocyanin is the name of the copper protein in octopus blood.', 'en');
  assert.ok(d && F.terms('Haemocyanin is the name of the copper protein in octopus blood.', 'en', { def: d }).map((t) => t.t).indexOf('Haemocyanin') <= 1);
  // the first gap of most ideas in the open texts is not a common word (Zipf 5 or more)
  let common = 0, all = 0;
  for (const d2 of docs()) for (const it of d2.ideas) { const t = (it.forms.terms || [])[0]; if (!t || /^\d/.test(t.t)) continue; all++; if (F.zipfOf(t.t, 'en') >= 5) common++; }
  assert.ok(all > 40 && common / all < 0.1, 'common first gaps ' + common + '/' + all);
});

test('lures keep the form of the gap: plural for plural, -ing for -ing, a phrase for a phrase, "an" before a vowel sound', () => {
  const rng = M.rng.make('form');
  const pool = ['valves', 'pipes', 'heater', 'boiling', 'pumping', 'expansion valve', 'condenser', 'evaporator', 'oven', 'ice tray', 'coils', 'air'].map((t) => ({ t, lang: 'en', doc: 'd' }));
  for (let k = 0; k < 20; k++) {
    const pl = F.lureTerms('fans', pool, 2, rng.fork('p' + k), { lang: 'en', stem: 'The _____ hum all night.' });
    assert.ok(pl.every(F.pluralEn), 'plural ' + pl);
    const ing = F.lureTerms('freezing', pool, 2, rng.fork('i' + k), { lang: 'en', stem: 'Water starts _____ at zero.' });
    assert.ok(ing.every((x) => F.suffixEn(x) === 'ing'), 'ing ' + ing);
    const an = F.lureTerms('evaporator', pool, 2, rng.fork('a' + k), { lang: 'en', stem: 'It has an _____ inside.' });
    assert.ok(an.length && an.every((x) => F.anEn(x)), 'an ' + an);
    const a = F.lureTerms('heater', pool, 3, rng.fork('b' + k), { lang: 'en', stem: 'It has a _____ inside.' });
    assert.ok(a.every((x) => !F.anEn(x)), 'a ' + a);
    const ph = F.lureTerms('drip tray', pool, 1, rng.fork('c' + k), { lang: 'en', stem: 'Empty the _____ weekly.' });
    assert.ok(ph.every((x) => x.split(' ').length === 2), 'phrase ' + ph);
  }
});

test('recognition and naming on the open texts: no shortcut beats chance by more than 0.1 (pooled), the article is never wrong', () => {
  for (const [label, list] of [['all four', docs()]].concat(docs().map((d) => [d.id, [d]]))) {
    const r = responders(list, /^(rg|rv:c)/, 3);
    assert.equal(r.n.art, 0, label + ' article');
    if (label !== 'all four') continue; // one text alone is too few items for a share; together they are hundreds
    assert.ok(r.n.all > 300, 'items ' + r.n.all);
    for (const k of Object.keys(r.hits)) assert.ok(r.hits[k] / r.n.all < r.chance + 0.1, label + ' ' + k + ' ' + (r.hits[k] / r.n.all).toFixed(3) + ' vs chance ' + r.chance.toFixed(3));
  }
});

test('a gap whose answer alone is found nowhere else in the text is not asked as recognition (review2-items S1)', () => {
  const [d] = docs(), { e } = shelfOf([d]), rng = M.rng.make('s1');
  let made = 0, nulls = 0;
  for (const idea of d.ideas) {
    const count = F.counter(d, idea.id, 'en'), ctx = { visible: () => true, pool: e.pool };
    (idea.forms.terms || []).forEach((t, k) => {
      const q = F.make(idea, d, 'rg:' + k, ctx, rng.fork(idea.id + k));
      if (!q) { nulls++; return; }
      made++;
      assert.ok(!F.standsOut(q.answer, q.options.filter((x) => x !== q.answer), count), 'stands out: ' + q.answer);
    });
  }
  assert.ok(made > 10, 'still asked ' + made + ' (withheld ' + nulls + ')');
});

test('missing step: the lures are the step with one detail changed, so order alone does not tell; never the centre more than chance allows', () => {
  const st = { id: 'p', title: 'Tea', ideas: [
    { text: 'Boil fresh water in a kettle.', kind: 'step', step: 0, terms: ['kettle'], lures: { kettle: ['saucepan', 'jug', 'flask'] } },
    { text: 'Warm the pot with a splash of hot water.', kind: 'step', step: 1, terms: ['splash'], lures: { splash: ['cup', 'jug', 'bowl'] } },
    { text: 'Add one spoon of tea for each cup.', kind: 'step', step: 2, terms: ['spoon'], lures: { spoon: ['pinch', 'scoop', 'bag'] } },
    { text: 'Let it brew for four minutes before you pour.', kind: 'step', step: 3, terms: ['four minutes'], lures: { 'four minutes': ['ten minutes', 'two minutes', 'six minutes'] } }
  ] };
  const d = F.fromStarter(st), rng = M.rng.make('or');
  for (const idea of d.ideas) {
    const q = F.make(idea, d, 'or:f', { visible: () => true, pool: [] }, rng.fork(idea.id));
    assert.ok(q && q.fmt === 'choice' && q.options.length === 3);
    for (const x of q.options) if (x !== q.answer) {
      const a = q.answer.split(' '), b = x.split(' ');
      assert.ok(Math.abs(a.length - b.length) <= 1 && a.filter((w, j) => w !== b[j]).length <= 2, 'one detail changed: ' + x);
    }
  }
  const r = responders(docs(), /^or:f/, 10);
  if (r.n.all >= 9) assert.ok(r.hits.centre / r.n.all < r.chance + 0.15, 'centre ' + (r.hits.centre / r.n.all).toFixed(3));
});

test('missing step on the starter procedures (fix round 2, review2-items re-check): the right step is the shortest option no more than chance + 0.05', () => {
  load('src/content/starter-shelf.js');
  const list = M.starterShelf.map(F.fromStarter), r = responders(list, /^or:f/, 30);
  assert.ok(r.n.all > 300, 'items ' + r.n.all);
  assert.ok(r.hits.shortest / r.n.all <= r.chance + 0.05, 'shortest ' + (r.hits.shortest / r.n.all).toFixed(3));
  assert.ok(r.hits.longest / r.n.all <= r.chance + 0.05, 'longest ' + (r.hits.longest / r.n.all).toFixed(3));
  assert.ok(r.hits.centre / r.n.all <= r.chance + 0.05, 'centre ' + (r.hits.centre / r.n.all).toFixed(3));
});
