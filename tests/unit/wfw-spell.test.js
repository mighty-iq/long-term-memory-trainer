// Word for word v2.1: spelling is not wording, a figure is right by value (src/engine/wfw-spell.js in wfw-score.js), and
// the fields of a passage (src/engine/wfw-packs.js). Every check runs over every committed line; the number words, the
// American spellings and the spoken forms used here are written independently of the scorer's own tables.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/content/wfw-lex.js', 'src/engine/wfw-spell.js', 'src/engine/wfw-score.js', 'src/content/wfw-lines.js', 'src/content/words.js', 'src/content/sents.js', 'src/content/stories.js',
  'src/engine/wfw-packs.js', 'src/engine/wfw-station.js', 'src/engine/wfw.js']) load(f);
const PACKS = readJSON('src/manifest.d/packs21.json').content;
PACKS.forEach((f) => load(f));
const W = M.wfw, S = M.wfwScore, K = M.wfwPacks, C = M.content, ix = W.index(C);
Object.keys(ix.packs).forEach((k) => { if (k !== 'jsent') ix.packs[k].lines; }); // a field's lines are made when first asked for
const EN = Object.values(ix.byId).filter((p) => p.lang === 'en' && p.kind !== 'recital'), JA = Object.values(ix.byId).filter((p) => p.lang === 'ja');
const U = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TT = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const two = (n) => (n < 20 ? U[n] : TT[Math.floor(n / 10)] + (n % 10 ? '-' + U[n % 10] : ''));
const three = (n) => (n < 100 ? two(n) : U[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + two(n % 100) : ''));
const words = (n) => (n < 1000 ? three(n) : three(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? (n % 1000 < 100 ? ' and ' : ' ') + three(n % 1000) : ''));
const year = (n) => (n % 100 === 0 ? two(n / 100) + ' hundred' : n % 100 < 10 ? two(Math.floor(n / 100)) + ' oh ' + U[n % 100] : two(Math.floor(n / 100)) + ' ' + two(n % 100));
const N = {}; for (let i = 0; i < 100; i++) N[two(i)] = i;
const full = (p, a, o) => { const r = S.score(p, a, o); return r.exact === r.total && W.right(p, r, { mode: 'type', prompts: [] }) ? r : null; };
const why = (p, a, o) => { const r = S.score(p, a, o); return p.local + ': ' + a + ' → ' + r.exact + '/' + r.total + ' ' + JSON.stringify(r.ops.filter((x) => x.k !== 'exact')); };

test('every line: itself is right, without a flag; so is its spoken form', () => {
  assert.ok(EN.length > 600, 'lines ' + EN.length);
  let said = 0;
  for (const p of EN) { const r = full(p, p.text); assert.ok(r && !r.spell && !r.extra, why(p, p.text)); }
  for (const p of EN) if (p.say) { said++; assert.ok(full(p, p.say), why(p, p.say)); assert.ok(full(p, p.say, { heard: true }), why(p, p.say)); }
  assert.ok(said >= 60, 'spoken forms ' + said);
});
test('figures: digits as words (cardinal, year, with and without "and", with a comma) and words as digits are right by value', () => {
  let n = 0, m = 0;
  const styles = [words, (x) => (x >= 1000 && x < 2100 && x % 1000 ? year(x) : words(x)), (x) => (x >= 1000 ? String(x).replace(/(\d)(\d{3})$/, '$1,$2') : String(x)), (x) => words(x).replace(/ and /g, ' '), (x) => words(x).replace(/-/g, ' ')];
  const toDigits = (t) => t.replace(/\b(a|one|two|three|four|five|six|seven|eight|nine) (hundred|thousand|million|billion)\b/gi, (_, a, b) => String((a.toLowerCase() === 'a' ? 1 : N[a.toLowerCase()]) * { hundred: 100, thousand: 1000, million: 1e6, billion: 1e9 }[b.toLowerCase()]))
    .replace(/\b((?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:-(?:one|two|three|four|five|six|seven|eight|nine))?|zero|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen)\b/gi, (x) => String(N[x.toLowerCase()]));
  for (const p of EN) {
    if (/\d/.test(p.text)) for (const f of styles) { const a = p.text.replace(/99\.8/, 'ninety-nine point eight').replace(/\d+/g, (x) => f(+x)); n++; assert.ok(full(p, a), why(p, a)); }
    const b = toDigits(p.text); if (b !== p.text) { m++; assert.ok(full(p, b), why(p, b)); }
  }
  assert.ok(n > 250 && m > 150, n + ' / ' + m);
  for (const [t, a] of [['by at most four per cent', 'by at most 4%'], ['two-thirds of those', '2/3 of those'], ['at 230 degrees', 'at 230°'], ['on 29 May 1953', 'on the twenty-ninth of May nineteen fifty-three'], ['gale force 988 rising', 'gale force nine eight eight rising'], ['a 32-bit clock', 'a thirty-two bit clock'], ['any carbon-14 decays', 'any carbon fourteen decays']]) assert.ok(full(Object.assign(W.enPassage('t', t), { hardToks: [] }), a), t + ' | ' + a);
});
test('a wrong figure is a miss: never near, never spelling, and the line is not right', () => {
  let n = 0;
  for (const p of EN) p.words.forEach((w, d) => {
    const m = /\d+/.exec(w), b = w.toLowerCase().replace(/[^a-z-]/g, ''), old = m ? m[0] : N[b] != null && b !== 'one' ? b : null;
    if (!old) return;
    const v = m ? +m[0] : N[b], near = [d - 1, d + 1].map((i) => (p.words[i] || '').toLowerCase().replace(/[^a-z0-9-]/g, '')), big = near.some((x) => /^(hundred|thousand|million|billion|\d+)/.test(x) || N[x] != null) || /^point$/i.test(p.words[d - 1] || ''); // ("point 900" is "point nine")
    // (five hundred for five, twenty one for twenty: the line's own words with one more is another figure, too)
    for (const v2 of [v + 1, v + 10, v >= 10 ? +String(v).split('').reverse().join('') : v + 2, big ? v : v * 100, big ? v : v * 1000]) if (v2 !== v && v2 < 1e6) for (const f of [String, v2 >= 1000 && v2 < 2100 ? year : words, (x) => words(x).replace(/-/g, ' ')]) {
      const a = p.words.map((x, i) => (i === d ? x.replace(new RegExp(old, 'i'), f(v2)) : x)).join(' '), r = S.score(p, a), ops = r.ops.filter((o) => o.t >= 0 && p.toks[o.t].d === d);
      n++;
      assert.ok(!W.right(p, r, { mode: 'type' }) && r.ops.some((o) => o.k === 'miss' && Math.abs(p.toks[o.t].d - d) <= 3) && !ops.some((o) => o.k === 'near' || o.k === 'spell'), why(p, a));
    }
  });
  assert.ok(n > 1000, 'wrong figures tried ' + n);
});
test('American spellings are shown as spelling and count as exact', () => {
  const US = { alphabetised: 'alphabetized', cancelled: 'canceled', centimetres: 'centimeters', centre: 'center', colour: 'color', colouring: 'coloring', colours: 'colors', fibre: 'fiber', fibres: 'fibers', harbour: 'harbor', honour: 'honor', kilometre: 'kilometer', kilometres: 'kilometers', litre: 'liter', litres: 'liters',
    metre: 'meter', metres: 'meters', millilitres: 'milliliters', millimetre: 'millimeter', neighbours: 'neighbors', practising: 'practicing', sceptic: 'skeptic', tyres: 'tires' };
  let n = 0;
  for (const p of EN) {
    let hit = 0;
    const a = p.words.map((w) => { const m = /^([^A-Za-z]*)([A-Za-z]+)([^A-Za-z]*)$/.exec(w), u = m && US[m[2].toLowerCase()]; if (!u) return w; hit++; return m[1] + u + m[3]; }).join(' ');
    if (!hit) continue;
    n++; const r = full(p, a); assert.ok(r && r.spell === hit, why(p, a));
  }
  assert.ok(n >= 40, 'lines with British spellings ' + n);
  // the other direction, and words that only look alike stay apart
  assert.ok(full(Object.assign(W.enPassage('t', 'The gray harbor theater'), { hardToks: [] }), 'the grey harbour theatre'));
  for (const [t, a] of [['they filled the box', 'they filed the box'], ['the rolling hills', 'the roling hills'], ['one long prise', 'one long price']]) { const r = S.score(t, a); assert.ok(r.exact < r.total || r.spell === 1 && /roling/.test(a), t + ' | ' + a); }
});
test('a slip of one letter that makes no other word is spelling; another real word is a miss; two letters in a long word are near', () => {
  const rng = M.rng.make('slip'), lex = S.lexOf({}); let n = 0;
  for (const p of EN) {
    const i = rng.int(p.words.length), w = p.words[i], b = w.replace(/[^A-Za-z]/g, '');
    if (b.length < 5 || /\d|-|’/.test(w) || /cannot/i.test(b)) continue;
    const c = 1 + rng.int(b.length - 2), x = b.slice(0, c) + 'q' + b.slice(c + 1);
    if (lex.has(x.toLowerCase())) continue;
    const a = p.words.map((y, j) => (j === i ? y.replace(b, x) : y)).join(' '), r = S.score(p, a);
    n++; assert.ok(r.exact === r.total && r.spell === 1, why(p, a));
  }
  assert.ok(n > 200, 'slips ' + n);
  const r = S.score('The boat came back late.', 'The boat cafe back lite.'); assert.equal(r.exact, 3); assert.equal(r.spell, 0);
  assert.equal(S.score('a permanent stopgap', 'a permenant stopgap').near, 1);
});
test('first line review E1: names without their accent, and oe, ue, ae for ö, ü, ä', () => {
  const by = (x) => ix.byId['wfw/' + x], fold = (t) => t.replace(/ö/g, 'o').replace(/é/g, 'e'), oe = (t) => t.replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ä/g, 'ae');
  for (const id of ['math26', 'med14', 'math30', 'med12', 'phil08']) { const p = by(id), r = full(p, fold(p.text)); assert.ok(/[öé]/.test(p.text) && r && !r.spell, why(p, fold(p.text))); }
  for (const id of ['math26', 'med14', 'math30']) { const p = by(id), r = full(p, oe(p.text)); assert.ok(r && r.spell === 1, why(p, oe(p.text))); }
  assert.ok(EN.every((p) => p.toks.every((t) => /^[a-z0-9'-]+$/.test(t.n))), 'an accent never cuts a word in two');
});
test('first line review E2: "carbon 14" and "carbon fourteen" for "carbon-14"', () => {
  const p = ix.byId['wfw/phys14'];
  for (const a of ['carbon 14', 'carbon fourteen', 'carbon14']) assert.ok(full(p, p.text.replace('carbon-14', a)), why(p, p.text.replace('carbon-14', a)));
});
test('first line review E3: an ordinal has the value of its number; "May 29" keeps the figure and leaves the order flagged', () => {
  for (const [id, a, b] of [['hist20', '29 May', ['the 29th of May', 'the twenty-ninth of May', '29th May']], ['hist28', '14 December', ['the 14th of December', 'the fourteenth of December']]]) {
    const p = ix.byId['wfw/' + id];
    for (const x of b) assert.ok(full(p, p.text.replace(a, x)), why(p, p.text.replace(a, x)));
    const sw = p.text.replace(a, a.split(' ').reverse().join(' ')), r = S.score(p, sw);
    assert.equal(r.exact, r.total - 1, why(p, sw)); assert.equal(r.ops.filter((o) => o.why === 'order').length, 1);
  }
  const p = ix.byId['wfw/hist20'], r = S.score(p, p.text.replace('29 May', 'the 28th of May')); assert.ok(!W.right(p, r, {}), 'another day is a miss');
});
test('first line review E4: thousands separators and signs, in the answer and in the line', () => {
  const by = (x) => ix.byId['wfw/' + x];
  for (const [id, a, b] of [['hist17', '5000', '5,000'], ['hist11', '2800', '2,800'], ['phys14', '5700', '5,700'], ['hist17', '5000', '5 000'], ['phys12', 'thirty thousand', '30,000'], ['phys09', '99.8 per cent', '99.8%'], ['law12', 'four per cent', '4%']]) {
    const p = by(id), t = p.text.replace(a, b); assert.notEqual(t, p.text, id); assert.ok(full(p, t), why(p, t));
  }
  const q = W.enPassage('t', 'It weighs 5,000 grams'); assert.equal(q.toks.length, 4); assert.equal(S.score(q, 'it weighs 5000 grams').exact, 4); assert.equal(S.score(q, 'it weighs five thousand grams').exact, 4);
});
test('homophones are spelling in a heard line only; apostrophes and missing apostrophes always', () => {
  const t = 'The tide turns at two by the old pier.', a = 'The tied terns at too buy the old peer.';
  assert.deepEqual([S.score(t, a, { heard: true }).exact, S.score(t, a, { heard: true }).spell], [9, 5]);
  assert.deepEqual([S.score(t, a).exact, S.score(t, a).spell], [4, 0]);
  assert.equal(S.score('within thirty days of the keys’ return', "within thirty days of the key's return").spell, 1);
  assert.equal(S.score('I don’t know', 'I dont know').exact, 4);
  assert.equal(S.score('its cable', "it's cable").spell, 1);
  assert.equal(S.score('Gödel proved it', 'Godel proved it').exact, 3);
});
test('the memory checks keep the rule of v2.0 (M.wfw.score)', () => {
  const r = M.wfw.score('The bread from the bakery', 'The bred from the bakey'), n = S.score('The bread from the bakery', 'The bred from the bakey');
  assert.equal(r.near, 1); assert.equal(r.exact, 3); assert.equal(r.spell, 0); assert.equal(n.spell, 1); assert.equal(n.exact, 4);
});
const line = (id) => ix.byId['wfw/' + id], said = (id, a, b) => { const p = line(id); assert.ok(p.text.indexOf(a) >= 0, id + ' has "' + a + '"'); return p.text.replace(a, b); };
const good = (id, a, b) => { const p = line(id), x = said(id, a, b), r = full(p, x); assert.ok(r && !r.extra, why(p, x)); return r; };
const bad = (id, a, b) => { const p = line(id), x = said(id, a, b), r = S.score(p, x); assert.ok(r.exact < r.total, why(p, x)); return r; };
test('second line review E5: a word with hyphens typed apart, also in three parts, with a part that stands elsewhere in the line, or with "ed" for ’d', () => {
  for (const b of ['Yo ho ho', 'yo ho-ho', 'Yohoho']) good('old06', 'Yo-ho-ho', b);
  for (const b of ['off by one', 'off by 1', 'off-by one']) good('code03', 'off-by-one', b);
  for (const b of ['south west', 'south-west']) good('sea01', 'southwest', b);
  for (const b of ['cloud capped', 'cloud-capped', 'cloud capp’d', 'cloudcapped']) good('revels.5', 'cloud-capp’d', b);
  for (const b of ['o’er brimmed', 'o’er brimm’d', 'oer-brimmed']) good('autumn.11', 'o’er-brimm’d', b);
  // a part that the line needs elsewhere is not taken away, and words that only touch stay two words
  assert.equal(bad('sea01', 'backing south', 'backing').exact, line('sea01').toks.length - 1); assert.equal(bad('sea01', 'southwest', 'south').exact, line('sea01').toks.length - 1);
  assert.equal(S.score('put it a way off and far away', 'put it a way off and far').exact, 7); assert.equal(S.score('he may be late', 'he maybe late').exact, 4, 'v2.0 took "maybe" apart already');
  // every word with a hyphen in every line, typed apart
  let n = 0; for (const p of EN) for (const w of p.words) if (/[A-Za-z0-9’]-[A-Za-z0-9]/.test(w)) { n++; const a = p.text.replace(w, w.replace(/-/g, ' ')); assert.ok(full(p, a), why(p, a)); }
  assert.ok(n >= 25, 'words with hyphens ' + n);
});
test('second line review E6: a decimal is right by value, in digits or in words; another one is a miss', () => {
  for (const b of ['5.2 metres', '5 point 2 metres', '5.2 m', '5.20 metres']) good('sea09', 'five point two metres', b);
  const d = EN.find((p) => /99\.8/.test(p.text)); for (const b of ['ninety-nine point eight', 'ninety nine point 8', '99 point 8']) assert.ok(full(d, d.text.replace('99.8', b)), why(d, d.text.replace('99.8', b)));
  for (const b of ['5.3 metres', '5.02 metres', '52 metres', '2.5 metres', 'five metres']) assert.ok(!W.right(line('sea09'), bad('sea09', 'five point two metres', b), { mode: 'type' }), b);
  for (const b of ['99.7', '98.8', '99.08', '9.98', '99']) { const r = S.score(d, d.text.replace('99.8', b)); assert.ok(!W.right(d, r, { mode: 'type' }) && r.exact < r.total, why(d, d.text.replace('99.8', b))); }
  const t = Object.assign(W.enPassage('t', 'It weighs 3.05 grams.'), { hardToks: [2, 3] }); assert.ok(full(t, 'it weighs three point oh five grams') && full(t, 'It weighs 3.05 g')); assert.ok(!full(t, 'it weighs 3.5 grams') && !full(t, 'it weighs three point five grams'));
});
test('second line review E7: 1st, 2nd, 3rd for first, second, third, in both directions; another place is a miss', () => {
  good('sea28', 'first Monday', '1st Monday'); good('odd25', 'second floor', '2nd floor'); good('odd19', 'third pigeon', '3rd pigeon');
  for (const [id, a, b] of [['sea28', 'first Monday', '2nd Monday'], ['odd25', 'second floor', '3rd floor'], ['odd19', 'third pigeon', '4th pigeon']]) assert.ok(bad(id, a, b).ops.some((o) => o.k === 'miss'));
  const O = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth', 'twenty-first', 'twenty-second', 'twenty-third', 'twenty-fourth', 'twenty-fifth', 'twenty-sixth', 'twenty-seventh', 'twenty-eighth', 'twenty-ninth', 'thirtieth', 'thirty-first'];
  O.forEach((w, i) => { const k = i + 1, d = k + (k % 10 === 1 && k !== 11 ? 'st' : k % 10 === 2 && k !== 12 ? 'nd' : k % 10 === 3 && k !== 13 ? 'rd' : 'th'); assert.equal(S.score('on the ' + w + ' of May', 'on the ' + d + ' of May').exact, 5, d); assert.equal(S.score('on the ' + d + ' of May', 'on the ' + w + ' of May').exact, 5, w); assert.equal(S.score('on the ' + w + ' of May', 'on the ' + (k + 1) + 'th of May').exact, 4); });
});
test('second line review E8: fractions in digits have the words of the line', () => {
  good('code09', 'one tenth', '1/10'); good('craft19', 'twelve and a sixteenth', '12 1/16'); assert.ok(!full(line('code09'), said('code09', 'one tenth', '1/100'))); bad('craft19', 'twelve and a sixteenth', '12 1/6');
  for (const [t, a] of [['a tenth of it', '1/10 of it'], ['an eighth of it', '1/8 of it'], ['half a cup', '1/2 a cup'], ['two thirds of it', '2/3 of it'], ['three quarters of it', '¾ of it'], ['two and a half cups', '2½ cups'], ['two-thirds of it', '2/3 of it']]) { const r = S.score(t, a); assert.equal(r.exact + '/' + r.total + '/' + r.extra, r.total + '/' + r.total + '/0', t + ' | ' + a); }
});
test('second line review E9: units may be typed short, with or without a space', () => {
  for (const b of ['9 cm', '9cm', 'nine cm']) assert.equal(good('wild01', 'nine centimetres', b).spell, 1); for (const b of ['500 g', '500g']) good('craft08', '500 grams', b); for (const b of ['300 ml', '300ml']) good('craft25', '300 millilitres', b); for (const b of ['3 m', '3m']) good('sea34', 'three metres', b); for (const b of ['10 ms', '10ms']) good('code29', 'ten milliseconds', b);
  for (const [id, a, b] of [['wild01', 'nine centimetres', '9 mm'], ['craft08', '500 grams', '500 kg'], ['sea34', 'three metres', '3 km']]) bad(id, a, b);
});
test('second line review E10: Spot the original never shows a copy that the scorer counts as the line itself', () => {
  let n = 0; for (const p of EN) { const sp = W.spotSets(p); if (!sp) continue; sp.sets.forEach((x) => x.texts.slice(1).forEach((t) => { n++; const r = S.score(p, t); assert.ok(r.exact < r.total || r.extra, p.local + ': ' + t); })); }
  assert.ok(n > 3000, 'copies ' + n);
  // the three of the review, as they were marked: such an alternative is left out, and the line keeps its other sets
  let kept = 0;
  for (const [id, mk] of [['w16', 'Big {dragonflies|damselflies^} {hunt|feed^} [under water|underwater^] / for {a couple of|two or three^} years / as {wingless|flightless^} larvae.'], ['o14', 'There are {more|other^} things / than are [dreamt|dreamed^] of / in {your|any^} {philosophy|learning^}.'], ['m06', 'Add the odd numbers / from one [upward|upwards^] / and {every|each^} {running|partial^} {total|sum^} is a square.']]) {
    const p = W.enPassage(id, mk), sw = p.swaps.find((x) => /^(underwater|dreamed|upwards)$/.test(x.alts[1])), copy = S.score(p, W.applySwaps(p, [{ sw, alt: sw.alts[1] }])); assert.equal(copy.exact, copy.total, 'the scorer takes it as the line');
    const sp = W.spotSets(p); if (sp) { kept++; sp.sets.forEach((x) => x.texts.slice(1).forEach((t) => { const r = S.score(p, t); assert.ok((r.exact < r.total || r.extra) && !new RegExp('\\b' + sw.alts[1] + '\\b').test(t), t); })); }
  }
  assert.ok(kept >= 1, 'lines that keep their sets ' + kept);
});
test('Japanese review G2: kanji for a word that the line has in kana is spelling (下さい for ください); another word is not', () => {
  let n = 0; for (const p of JA) if (p.parts.some((x) => x.k)) p.parts.forEach((x, i) => String(x.k || '').split('|').filter(Boolean).forEach((k) => { n++; const a = p.parts.map((y, j) => (j === i ? k : y.t)).join(''), r = full(p, a, { heard: false }); assert.ok(r && r.spell === 1 && !r.extra, why(p, a)); }));
  assert.ok(n >= 25, 'kanji for kana ' + n); const p = ix.byId['wfw/jtrip04'], r = S.score(p, p.text.replace('ください', '下がい')); assert.ok(r.exact < r.total);
  assert.ok(S.score(p, p.text).spell === 0 && S.jaTokens(p.parts).some((t) => t.kanji) && S.score(p, p.text.replace('ください', '下さい'), { classic: true }).exact < r.total, 'the memory checks keep their rule');
});
test('Japanese review G6 and spoken forms: a heard classic may be written as it is spoken today, whole or word by word; read, its own spelling counts', () => {
  const L = JA.filter((p) => p.say && p.from === 'pack'); assert.ok(L.length >= 10); let some = 0;
  for (const p of L) { assert.ok(p.src && !/^(pack|sent|story)$/.test(p.src), p.local + ' names its author and work'); const r = full(p, p.say, { heard: true }); assert.ok(r && !r.extra, why(p, p.say)); assert.ok(full(p, p.text, { heard: true }) && !full(p, p.text, { heard: true }).spell); if (S.score(p, p.say).exact < r.total) some++; }
  assert.ok(some >= 6, 'only when heard ' + some); const p = ix.byId['wfw/jold01'], a = p.text.replace('飛びちがひたる', '飛びちがいたる').replace('なほ', 'なお'); assert.ok(full(p, a, { heard: true }), why(p, a)); assert.equal(ix.byId['wfw/jtrip01'].src, null);
});
test('Japanese review G5: 一番, 一人, 二人, 一つ are no figures; quantities are', () => {
  const hard = new Set(), plain = new Set(); JA.concat(W.jaIndex(C).list).forEach((p) => p.toks.forEach((t, i) => (p.hardToks.indexOf(i) >= 0 ? hard : plain).add(t.surf)));
  for (const x of ['一番', '一人', '二人', '一つ', '一緒']) assert.ok(plain.has(x) && !hard.has(x), x); for (const x of ['二つ', '十二時', '五分', '三千', '一日', '二度']) assert.ok(hard.has(x) && !plain.has(x), x);
});
test('Japanese: every line as written, in kana, with particles as they sound, and with figures in digits', () => {
  assert.ok(JA.length >= 96);
  const snd = { は: 'わ', を: 'お', へ: 'え' };
  for (const p of JA) {
    assert.ok(full(p, p.text), why(p, p.text));
    assert.ok(full(p, p.toks.map((t) => t.kana).join('')));
    const heard = p.toks.map((t) => (t.g && snd[t.surf]) || t.kana).join(''), k = p.toks.filter((t) => t.g && snd[t.surf]).length, r = full(p, heard);
    assert.ok(r && r.spell === k, why(p, heard));
  }
  const q = ix.byId['wfw/jtrip09']; assert.ok(full(q, q.text.replace('五時半', '5時半')));
  assert.equal(S.jaNumber(3776), '三千七百七十六');
  // another particle is a miss, not spelling
  const s = ix.byId['wfw/jtrip03'], x = S.score(s, s.text.replace('に', 'で')); assert.equal(x.exact, x.total - 1); assert.equal(x.spell, 0);
});
test('passages: field, topic, meaning, hard words with every figure, size and weight marks', () => {
  assert.equal(Object.keys(ix.packs).filter((k) => ix.packs[k].lang === 'en').length, 13);
  for (const k in ix.packs) if (k !== 'jsent') for (const p of ix.packs[k].lines) {
    assert.equal(p.pack, k); assert.ok(p.topic, p.id); assert.ok(ix.byId[p.id] === p && p.track === 'wfw', p.id);
    if (k !== 'town') assert.ok(p.gist, p.id);
    assert.equal(p.size, p.nWords + (p.heart ? 0 : Math.max(0, p.hard.length - 2)));
    assert.equal(p.marks, p.size > 20 ? 4 : p.size > 15 ? 3 : p.size > 10 ? 2 : 1);
    const N2 = p.lang === 'ja' ? p.toks.length : p.words.length;
    assert.ok(p.hard.every((i) => i >= 0 && i < N2) && new Set(p.hard).size === p.hard.length);
    if (p.lang === 'en') p.words.forEach((w, i) => { if (/\d/.test(w)) assert.ok(p.hard.indexOf(i) >= 0, p.id + ' ' + w); });
  }
  const p = ix.byId['wfw/law08']; assert.ok(p.hard.map((i) => p.words[i]).indexOf('thirty') >= 0);
  assert.equal(W.passage(C, 'wfw/jtrip01').lang, 'ja'); assert.ok(W.passage(C, 's:00301').topic);
  assert.ok(ix.pieces.length >= 11 && ix.pieces.some((x) => x.kind === 'prose'));
});
test('hard words from blind readers replace the fallback; lines known by heart weigh their length', () => {
  const H = { hard: { law01: [3] }, byHeart: { old14: 1 }, field: {} }, a = W.enPassage('law01', 'A piece / once {touched|handled^} / must be moved.'), b = W.enPassage('old14', 'There are {more|other^} things in {heaven|air^} and {earth|sea^}, {Horatio|friend^}');
  K.enrich(a, { pack: 'law', topic: 'x' }, H); K.enrich(b, { pack: 'old', topic: 'y' }, H);
  assert.deepEqual(a.hard, [3]); assert.equal(b.size, b.nWords); assert.ok(b.hard.length >= 3);
});
test('likeness: neighbours of a Piece, one topic, one opening or shared content words keep two lines apart; most pairs are free', () => {
  const by = (x) => ix.byId['wfw/' + x];
  assert.ok(K.alike(by('law08'), by('law12')), 'both leases');
  assert.ok(K.alike(by('e203'), by('sea25')), 'night, train');
  assert.ok(K.alike(ix.pieces[0].lines[0], ix.pieces[0].lines[3]));
  assert.ok(!K.alike(by('law08'), by('sea25')));
  const all = Object.keys(ix.packs).filter((k) => ix.packs[k].lang === 'en').flatMap((k) => ix.packs[k].lines); let hit = 0, n = 0;
  for (let i = 0; i < all.length; i += 3) for (let j = i + 1; j < all.length; j += 2) if (all[i].pack !== all[j].pack) { n++; if (K.alike(all[i], all[j])) hit++; }
  assert.ok(hit / n < 0.01, 'alike across fields ' + (hit / n).toFixed(4));
});
