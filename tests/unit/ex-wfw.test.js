// The rules of Word for word's screens that need no page (src/ex/wfw/judge.js, copy.js, feedback.js, parts.js): from an
// answer to its outcome (CONTRACTS-6 §4), distances in words, the badge, and what may never stand in a text.
load('src/core/util.js'); load('src/core/rng.js');
load('src/content/wfw-lex.js'); load('src/content/wfw-lines.js');
for (const f of ['law', 'med', 'sea', 'ja']) load('src/content/packs/' + f + '.js');
const E = readJSON('src/manifest.d/e21.json').engine;
for (const f of ['src/engine/fsrs.js', 'src/engine/wfw-score.js', 'src/engine/wfw.js'].concat(E)) load(f);
for (const f of ['copy', 'parts', 'inputs', 'judge', 'feedback']) load('src/ex/wfw/' + f + '.js');
const W = M.wfw, J = M.exWfwJudge, T = M.exWfwCopy, P = M.exWfwParts, F = M.exWfwFeedback;
const pass = (id) => W.passage(M.content, id);
const all = (ix) => Object.values(ix.packs).flatMap((p) => p.lines);

test('distances in words: seconds, minutes, hours, overnight, days, a week, weeks, months', () => {
  const D = 86400, want = [[8, '10 seconds'], [44, '45 seconds'], [45, 'a minute'], [70, 'a minute'], [100, '2 minutes'], [300, '5 minutes'], [2990, '50 minutes'], [3600, 'an hour'], [4 * 3600, '4 hours'],
    [9 * 3600, 'overnight'], [D, 'overnight'], [1.5 * D, 'overnight'], [2 * D, '2 days'], [3 * D, '3 days'], [7 * D, 'a week'], [9 * D, '9 days'], [14 * D, '2 weeks'], [21 * D, '3 weeks'], [42 * D, '6 weeks'], [84 * D, '3 months']];
  for (const [s, w] of want) assert.equal(T.gapWords(s), w, s + ' s');
  assert.equal(T.ago(300), ''); assert.equal(T.ago(D), 'Last seen yesterday.'); assert.equal(T.ago(7 * D), 'Last seen a week ago.');
  assert.equal(T.stationWords(3), 'overnight'); assert.equal(T.stationWords('week'), 'a week'); assert.equal(T.stationWords(0), 'looked at'); assert.equal(T.stationWords('far'), 'three weeks and more', 'earned after 21 days');
});

test('first letters: an op for every scoring word, in every line of the packs; all right is right', () => {
  const ix = W.index(M.content); let n = 0;
  for (const p of all(ix)) {
    if (p.lang !== 'en') continue;
    const hard = new Set(p.hard), typed = {}; p.words.forEach((w, d) => { if (hard.has(d)) typed[d] = w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); });
    const s = J.letters(p, { byWord: p.words.map((w, d) => (hard.has(d) ? 'typed' : 'ok')), typed, given: [] });
    assert.deepEqual(s.ops.map((o) => o.t).sort((a, b) => a - b), p.toks.map((_, i) => i), p.id + ': each token once');
    assert.equal(s.exact, s.total, p.id + ' "' + p.text + '": ' + JSON.stringify(s.ops.filter((o) => o.k !== 'exact')));
    const o = J.outcome(p, { mode: 'letters', score: s }); assert.ok(o.right, p.id); assert.deepEqual([o.hard.ok, o.hard.of], [p.hard.length, p.hard.length]); n++;
  }
  assert.ok(n > 150, n + ' lines');
});

test('a word with hyphens may be typed apart: a space ends it once its letters are there', () => {
  const on = M.exWfwIn.goesOn, go = [['two-thirds', 'two'], ['thirty-eight', 'thirty'], ['carbon-14', 'carbon'], ['32-bit', '32'], ['off-by-one', 'off'], ['off-by-one', 'off by'], ['yo-ho-ho', 'yo ho'], ['a-fishing', 'a'], ['cloud-capp’d', 'cloud']];
  const end = [['two-thirds', 'two thirds'], ['two-thirds', 'two-thirds'], ['two-thirds', 'twothirds'], ['two-thirds', '2/3'], ['two-thirds', 'two '], ['thirty-eight', '38'], ['thirty-eight', 'thirtyeigt'], ['carbon-14', 'carbon14'], ['carbon-14', 'carbon15'], ['32-bit', '32bit'], ['a-fishing', 'fishing'], ['tenant', 'ten'], ['1896,', '18'], ['notice', 'no']];
  for (const [w, t] of go) assert.equal(on(w, t), true, w + ' after "' + t + '"');
  for (const [w, t] of end) assert.equal(on(w, t), false, w + ' after "' + t + '"');
  // typed in full, together or apart, every such word of the packs ends with its last space and is exact
  let n = 0;
  for (const p of all(W.index(M.content))) p.words.forEach((w, d) => {
    if (p.lang !== 'en' || !/[\p{L}\p{N}]-[\p{L}\p{N}]/u.test(w)) return;
    const plain = w.replace(/[^\p{L}\p{N}’'-]+$/u, ''), ps = plain.split('-'); n++;
    ps.slice(1).forEach((x, i) => assert.equal(on(w, ps.slice(0, i + 1).join(' ')), true, w)); assert.equal(on(w, ps.join(' ')), false, w); assert.equal(on(w, plain), false, w); assert.equal(on(w, ps.join('')), false, w);
    for (const t of [plain, ps.join(' '), ps.join('')]) { const s = J.letters(p, { byWord: p.words.map((x, i) => (i === d ? 'typed' : 'ok')), typed: { [d]: t }, given: [] }); assert.equal(s.exact, s.total, w + ' typed "' + t + '"'); }
  });
  assert.ok(n > 5, n + ' words');
});

test('first letters: second try is near, given and left words are misses, a wrong whole word stands beside the right one', () => {
  const p = pass('wfw/law08'), h = p.hard[0], by = p.words.map((w, d) => (p.hard.indexOf(d) >= 0 ? 'typed' : 'ok')), typed = {};
  p.hard.forEach((d) => { typed[d] = p.words[d].replace(/[^\p{L}\p{N}’'-]/gu, ''); });
  const o0 = p.words.findIndex((w, d) => by[d] === 'ok'), o1 = p.words.findIndex((w, d) => by[d] === 'ok' && d > o0);
  by[o0] = 'near'; by[o1] = 'given'; typed[h] = 'zebra';
  const s = J.letters(p, { byWord: by, typed, given: [] }), out = J.outcome(p, { mode: 'letters', score: s });
  assert.equal(s.near, 1); assert.equal(s.miss, 2); assert.equal(out.right, false); assert.equal(out.hard.ok, out.hard.of - 1);
  assert.deepEqual(out.slips.map((x) => x[1]), ['zebra'], 'only what he typed himself is a slip');
  assert.equal(p.toks[out.slips[0][0]].d, h);
  const v = P.verdicts(p, s, []); assert.equal(v[h].wrote, 'zebra'); assert.equal(v[o1].how, 'miss'); assert.equal(v[o1].wrote, null);
  // a spelling slip in a whole word is no miss
  const long = p.hard.find((d) => typed[d].length > 5 && d !== h); typed[h] = p.words[h].replace(/[^\p{L}\p{N}’'-]/gu, '');
  if (long != null) { typed[long] = typed[long].slice(0, -2) + typed[long].slice(-1); const t = J.letters(p, { byWord: p.words.map((w, d) => (p.hard.indexOf(d) >= 0 ? 'typed' : 'ok')), typed, given: [] }); assert.equal(t.exact, t.total); assert.equal(t.spell, 1); }
});

test('a given word is never proof: right is false, the word is not counted, the call reads "some help"', () => {
  const p = pass('wfw/law08'), s = J.typed(p, p.text), ok = J.outcome(p, { mode: 'type', score: s }), helped = J.outcome(p, { mode: 'type', score: s, prompts: [2] });
  assert.ok(ok.right); assert.equal(ok.hints, 0); assert.equal(helped.right, false); assert.equal(helped.hints, 1); assert.deepEqual(helped.prompts, [2]);
  const v = P.verdicts(p, s, [2]); assert.equal(v.filter((x) => x.how === 'gave').length, 1); assert.equal(F.counts(v).ok, F.counts(v).of - 1);
  assert.equal(F.went(ok, P.verdicts(p, s, [])), 'every'); assert.equal(F.went(helped, v), 'help');
});

test('the badge: words and distance when right, words when not, and "Here it is" when he did not know it', () => {
  const p = pass('wfw/law08'), n = p.words.length, say = (text, prompts, idk, pre) => { const s = J.typed(p, text), o = J.outcome(p, { mode: 'type', score: s, prompts: prompts || [], idk }); const b = F.badge(o, P.verdicts(p, s, prompts || []), pre); return b.word + '|' + b.rest; };
  assert.equal(say(p.text, null, false, { gapS: 300 }), 'Right|' + n + ' words · 5 minutes');
  assert.equal(say(p.text, null, false, null), 'Right|' + n + ' words');
  assert.equal(say(p.text.replace('deposit', 'money'), null, false, { gapS: 300 }).split('|')[1].indexOf('minutes') < 0 || say(p.text.replace('deposit', 'money'), null, false, { gapS: 300 }) === 'Right|' + (n - 1) + ' of ' + n + ' words · 5 minutes', true);
  assert.equal(say(p.text, [0], false, { gapS: 300 }), 'Almost|' + (n - 1) + ' of ' + n);
  assert.equal(say(p.words.slice(0, 4).join(' '), null, false, { gapS: 300 }), 'Not yet|4 of ' + n);
  assert.equal(say('', null, true, { gapS: 300 }), 'Here it is|');
  assert.ok(!/%/.test(say(p.text.replace('days', 'weeks'), null, false, { gapS: 300 })), 'no percent');
});

test('quick check: marked words are misses, everything else exact', () => {
  const p = pass('wfw/law08'), s = J.marked(p, { 2: 1 }), o = J.outcome(p, { mode: 'quick', score: s, marked: [2] });
  assert.equal(s.miss, p.toks.filter((t) => t.d === 2).length); assert.equal(s.exact + s.miss, s.total); assert.equal(o.right, p.hard.indexOf(2) < 0 && s.exact / s.total >= 0.9); assert.deepEqual(o.slips, []);
  const j = pass('wfw/jtrip04'), sj = J.marked(j, {}); assert.equal(sj.exact, j.toks.length); assert.ok(J.outcome(j, { mode: 'quick', score: sj }).right);
});

test('his words stand beside the line only where the pairing is no guess', () => {
  const p = pass('wfw/law08');
  assert.ok(P.pairs(P.verdicts(p, J.typed(p, p.text.replace('deposit', 'money')), [])));
  assert.ok(!P.pairs(P.verdicts(p, J.typed(p, 'something quite different was said about rent'), [])));
  assert.ok(P.pairs(P.verdicts(p, J.typed(p, p.words.slice(0, 4).join(' ')), [])), 'a right beginning has nothing to pair');
});

test('a line taken in by ear: words that sound the same are spelling', () => {
  M.store = { state: { items: { 'wfw/law08#vb': { by: 'heard' }, 'wfw/law01#vb': { by: 'read' } } } };
  assert.equal(J.heardOf({}, pass('wfw/law08')), true); assert.equal(J.heardOf({}, pass('wfw/law01')), false); assert.equal(J.heardOf({ by: 'read' }, pass('wfw/law08')), false);
  const q = W.enPassage('x', 'Their boat / came in / by night.', {});
  assert.equal(J.typed(q, 'There boat came in by night', true).exact, q.toks.length); assert.ok(J.typed(q, 'There boat came in by night', false).exact < q.toks.length);
  M.store = null;
});

test('texts: plain words only, no code, no percent, no count of what waits', () => {
  const texts = [], walk = (v) => { if (typeof v === 'string') texts.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk(T);
  const f = { mat: { title: 'A text', part: 'One', first: 'The sky' }, piece: { title: 'A piece', by: 'Somebody', line: 1, n: 5 }, speaker: 'ken', place: 'station', cue: 'the rain' };
  texts.push(T.strip.out(3), T.words(1), T.words(4), T.weight(2), T.slot(3, 14, true), T.way('letters', 'type'), T.again('late', 'after'), T.extra(1), T.extra(3), T.gave(1), T.gave(2), T.callLine('every', 'slip'), T.knockNo('The river'), T.knock('Mari'), T.fieldsGo(0), T.fieldsGo(2),
    T.pieceOf(f), T.fromText(f), T.matStart(f), T.cup({ cup: { k: 2, of: 5 } }), T.resNext('open', 'Law, the lease'), T.resNext('due', null), T.resNext('new'), T.resNext('rest'), T.quickWhat(14), T.quickCount(14), T.quickAsk(1), T.quickSum(14, 93), T.quickSum(14, 100), T.overHear({ frame: f }), T.overAsk({ frame: f, ago: 3 }), T.overWho({ frame: f }), T.fixLabel('of the keys'), T.resMore(1), T.resMore(4), T.welcome(20), T.ofWords(5, 6));
  assert.ok(texts.length > 150);
  for (const t of texts) {
    assert.ok(!/\b(station|course|size|stationCode|undefined|null|NaN|streak|due|overdue|sched)\b/i.test(t.replace('at the station', '')), t);
    assert.ok(!/%/.test(t), t); assert.ok(!/ {2}/.test(t) && t === t.trim() || /[:…] $|[ ?]$|★/.test(t), JSON.stringify(t));
  }
  for (const k of Object.keys(T.tut)) for (const t of [].concat(typeof T.tut[k] === 'string' ? T.tut[k] : Object.values(T.tut[k]))) assert.ok(t.length <= 80, 'one short sentence: ' + t);
});
