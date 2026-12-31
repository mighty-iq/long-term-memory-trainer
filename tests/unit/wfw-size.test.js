// Word for word v2.1: his line (src/engine/wfw-size.js), the change for a week when it stands still (wfw-plateau.js), his
// settings and the field cards (wfw-set.js), and the choice of lines (wfw-pick.js).
load('tests/sim/rehearsal-player.js');
M.wfwPlayer.FILES.forEach((f) => load(f)); readJSON('src/manifest.d/packs21.json').content.forEach((f) => load(f));
const W = M.wfw, Z = M.wfwSize, K = M.wfwPick, C = M.content, DAY = 86400000, T0 = Date.UTC(2027, 0, 4, 9);
const fresh = () => ({ items: {}, log: [], sessions: [], profile: { id: 'p1', settings: {} }, game: {} });
const feed = (st, key, rows) => { let e; rows.forEach((r, i) => { e = Z.feed(st, key, [T0 + i * DAY].concat(r)); }); return e; };

test('his line: right answers raise it, misses lower it, the band narrows; nothing is written by reading', () => {
  const st = fresh(), before = JSON.stringify(st); let l = W.line(st, 'en'); assert.deepEqual([l.n, l.ready, l.heard], [0, false, null]); assert.ok(l.lo < l.words && l.words < l.hi); assert.equal(JSON.stringify(st), before);
  const a = feed(st, 'en/letters', [[9, 1, 1, 9, 3], [10, 1, 1, 9, 3], [10, 1, 1, 9, 3]]); assert.ok(a.L > 11);
  const b = feed(st, 'en/letters', [[14, 0, 0.6, 12, 4], [13, 0, 0.7, 11, 4], [12, 0, 0.8, 10, 4]]); assert.ok(b.L < a.L && b.sd < a.sd);
  l = W.line(st, 'en'); assert.equal(l.way, 'letters'); assert.equal(l.n, 6); assert.ok(!l.ready);
  feed(st, 'en/letters', Array.from({ length: 6 }, () => [11, 1, 1, 9, 3])); assert.ok(W.line(st, 'en').ready);
  const x = st.profile.wfw.size['en/letters']; assert.equal(x.n, 12); assert.equal(x.m, 3); assert.equal(x.h.length, 12);
});
test('the series are apart: ways of answering, read and heard; a new way starts from the other one; 40 lines are kept', () => {
  const st = fresh(); feed(st, 'en/letters', Array.from({ length: 50 }, (_, i) => [16, i % 5 ? 1 : 0, i % 5 ? 1 : 0.7, 13, 5])); const x = st.profile.wfw.size['en/letters']; assert.equal(x.h.length, 40); assert.equal(x.n, 50); assert.ok(Math.abs(x.L - 16) < 2.5, 'L ' + x.L);
  assert.ok(Math.abs(Z.read(st, 'en/type').L - x.L) < 0.01, 'typing starts where first letters are'); assert.equal(Z.read(st, 'en/letters/heard').L, Z.params.startHeard.en);
  Z.feed(st, 'en/letters/heard', [T0 + 60 * DAY, 10, 1, 1, 9, 3]); assert.ok(W.line(st, 'en').heard.n === 1); assert.equal(st.profile.wfw.size['en/letters'].n, 50);
});
test('the start for a player of v2.0 comes from his length band', () => {
  for (const [len, lo, hi] of [[1, 6, 10], [2, 10, 14], [3, 14, 18]]) { const st = fresh(); st.profile.wfw = { v: 1, upd: 1, dims: { en: { len } }, rounds: { en: [{ at: 1 }] } }; const L = Z.target(st, 'en/type').aim; assert.ok(L >= lo && L <= hi, len + ': ' + L); }
});
test('the size looked for never jumps more than a step above the longest line that was right', () => {
  const st = fresh(); feed(st, 'en/type', [[9, 1, 1, 8, 3], [10, 1, 1, 9, 3], [9, 1, 1, 8, 3]]); assert.ok(Z.target(st, 'en/type').aim <= 10 + Z.params.stride.en);
  const s2 = fresh(); feed(s2, 'en/type', Array.from({ length: 12 }, () => [6, 0, 0.3, 6, 2])); assert.ok(Z.target(s2, 'en/type').aim >= Z.params.min && Z.target(s2, 'en/type').aim < 7);
});
test('two devices: the union of both histories gives one estimate again', () => {
  const a = fresh(), b = fresh(); feed(a, 'en/type', [[12, 1, 1, 10, 4], [13, 1, 1, 10, 4], [14, 1, 1, 11, 4]]); feed(b, 'en/type', [[12, 0, 0.5, 10, 4]]);
  const x = a.profile.wfw.size['en/type'], y = Object.assign({}, x, { h: x.h.concat(b.profile.wfw.size['en/type'].h) }), z = Z.refresh(y); assert.ok(z.L < x.L && z.L > 4); assert.equal(z.h.length, 4);
});
test('in words: a line of size 16 has fewer words, because hard words weigh; never more words than size', () => {
  let last = 0; for (let s = 6; s <= 28; s++) { const w = Z.toWords(s, 'en'); assert.ok(w <= s && w >= last - 1 && w >= 5, s + ' ' + w); last = w; }
  assert.ok(Z.toWords(20, 'en') < 20); assert.equal(Z.toWords(7, 'ja'), 7);
});

// ---------- standing still ----------
const grown = (from, to, n, gapDays, o) => { const st = fresh(); st.profile.wfw = { v: 2, mode: { en: (o && o.way) || 'letters' } }; const rng = M.rng.make('pl' + from); for (let i = 0; i < n; i++) { const L = from + ((to - from) * i) / (n - 1), size = Math.round(L + rng.next() * 2 - 1), ok = rng.next() < 0.8 ? 1 : 0; Z.feed(st, 'en/' + ((o && o.way) || 'letters'), [T0 + i * gapDays * DAY, size, ok, ok ? 1 : 0.7, 12, 4]); } return st; };
test('plateau: his line without growth over 15 lines and three weeks changes one thing for a week and says why; the next time another', () => {
  const st = grown(14, 12.5, 40, 1), now = T0 + 41 * DAY, o = { lang: 'en', way: 'letters', content: C, set: W.setOf(st) }, e = M.wfwPlateau.check(st, now, o);
  assert.equal(e.kind, 'plateau'); assert.ok(/words for (three weeks|a month), and /.test(e.reason) && e.label && !/%|threshold|plateau/i.test(e.label + e.reason), e.label + ': ' + e.reason);
  assert.equal(st.profile.wfw.pl.until, now + 7 * DAY); assert.equal(M.wfwPlateau.check(st, now + DAY, o), null, 'one change at a time');
});
test('plateau: growth is no plateau; too few lines or days are none, nor is time away; all four changes come in turn', () => {
  assert.equal(M.wfwPlateau.check(grown(14, 12.5, 40, 1), T0 + 57 * DAY, { lang: 'en', way: 'letters', content: C, set: W.setOf({}) }), null, 'seventeen days away');
  assert.equal(M.wfwPlateau.check(grown(9, 18, 40, 1), T0 + 41 * DAY, { lang: 'en', way: 'letters', content: C, set: W.setOf({}) }), null);
  assert.equal(M.wfwPlateau.check(grown(13, 13, 12, 3), T0 + 41 * DAY, { lang: 'en', way: 'letters', content: C, set: W.setOf({}) }), null, 'twelve lines');
  assert.equal(M.wfwPlateau.check(grown(13, 13, 30, 0.3), T0 + 10 * DAY, { lang: 'en', way: 'letters', content: C, set: W.setOf({}) }), null, 'ten days');
  const acts = new Set(); let texts = [];
  for (let n = 0; n < 4; n++) { const st = grown(14, 11, 40, 1), now = T0 + 41 * DAY; st.profile.wfw.pl = { at: T0 - 30 * DAY, until: T0 - 23 * DAY, act: 'x', n }; const e = M.wfwPlateau.check(st, now, { lang: 'en', way: 'letters', content: C, set: W.setOf(st) }); assert.ok(e, 'change ' + n); acts.add(e.act); texts.push(e.label); if (e.act === 'field') assert.ok(st.profile.wfw.pl.field); }
  assert.deepEqual(Array.from(acts).sort(), ['field', 'look2', 'smaller', 'type']); assert.equal(new Set(texts).size, 4);
});
test('plateau: clearly fewer lines right after a week than before gives shorter lines', () => {
  const st = grown(9, 18, 40, 1); for (let i = 0; i < 16; i++) st.log.push({ ex: 'wfw', key: 'wfw/law01#vb', at: T0 + (20 + i) * DAY, x: { st: 'week', gp: 600000, ok: i < 8 ? 1 : i % 2 } });
  const e = M.wfwPlateau.check(st, T0 + 41 * DAY, { lang: 'en', way: 'letters', content: C, set: W.setOf(st) }); assert.equal(e.act, 'smaller'); assert.ok(/Fewer lines came back whole after a week/.test(e.reason));
});

// ---------- settings and fields ----------
test('settings: defaults without a save, setters stamp their own time, the fields page reads without writing', () => {
  const st = fresh(), s = W.setOf(st); assert.deepEqual(JSON.parse(JSON.stringify(s)), { upd: 0, fields: { en: [], ja: [] }, langs: { en: true, ja: null }, by: { en: 'read', ja: 'read' }, cards: 'choose', asked: { fields: 0, sound: 0 } });
  const f = W.fieldsOf(st, 'en', C); assert.equal(st.profile.wfw, undefined); assert.equal(f.length, 13); f.forEach((x) => { assert.ok(x.id && x.name && x.blurb && x.n >= 40 && x.on && x.marks[0] >= 1 && x.marks[1] <= 4 && x.sample && x.used === false, x.id); assert.equal(x.met, 0); });
  W.setFields(st, 'en', ['law', 'sea', 'law'], T0); W.setBy(st, 'en', 'mixed', T0 + 5); W.setCards(st, 'auto', T0 + 6); W.setLangs(st, { ja: false }, T0 + 7); const t = W.setOf(st);
  assert.deepEqual([t.fields.en.join(), t.by.en, t.cards, t.langs.ja, t.upd], ['law,sea', 'mixed', 'auto', false, T0 + 7]); assert.deepEqual(W.fieldsOf(st, 'en', C).filter((x) => x.on).map((x) => x.id), ['law', 'sea']);
  assert.equal(W.fieldsOf(st, 'ja', C).filter((x) => x.id !== 'jsent').length, 6); W.setBy(st, 'en', 'loud', T0 + 9); assert.equal(W.setOf(st).by.en, 'mixed');
});
test('lines: two of different fields at his size, unlike what is out; only his fields but for one in five; Town life while his line is short or picked', () => {
  const st = fresh(), set = W.setOf(st), known = new Set(); let other = 0, n = 0, heavy = 0;
  W.setFields(st, 'en', ['law', 'med', 'sea'], T0); const mine = W.setOf(st);
  for (let k = 0; k < 300; k++) {
    const aim = 9 + (k % 12), out = [W.passage(C, 'wfw/law0' + (1 + (k % 9)))], x = K.pair(st, C, { lang: 'en', aim, L: aim, away: out, set: mine, known, rng: M.rng.make('pp' + k), heavy: k % 3 === 0 });
    assert.ok(x.a && x.b); assert.notEqual(x.a.pack, x.b.pack); assert.ok(!M.wfwPacks.alike(x.a, x.b) && !out.some((q) => M.wfwPacks.alike(q, x.a) || M.wfwPacks.alike(q, x.b)));
    assert.ok(Math.abs(x.a.size - aim) <= 3.01, x.a.size + ' for ' + aim); if (x.heavy) { heavy++; assert.ok(x.b.size >= aim + 3 && x.b.size <= aim + 6.01); }
    n++; if (['law', 'med', 'sea'].indexOf(x.a.pack) < 0) other++;
    if (aim >= 10) assert.notEqual(x.a.pack, 'town');
  }
  assert.ok(other / n > 0.1 && other / n < 0.35, 'from elsewhere ' + (other / n).toFixed(2)); assert.ok(heavy > 60);
  let town = 0; for (let k = 0; k < 100; k++) if (K.pair(st, C, { lang: 'en', aim: 6, L: 6, away: [], set, known, rng: M.rng.make('t' + k), one: true }).a.pack === 'town') town++; assert.ok(town > 80, 'short lines come from Town life: ' + town);
});
test('a field with nothing left at his size: the choice widens, and the field counts as used', () => {
  const st = fresh(); W.setFields(st, 'en', ['law'], T0); W.index(C).packs.law.lines.forEach((p) => { if (p.size <= 18) W.newLine(st, p, T0, { tz: 0 }); });
  assert.deepEqual(K.usedFields(st, C, 'en', W.setOf(st), 12), ['law']); assert.equal(W.fieldsOf(st, 'en', C).find((x) => x.id === 'law').used, true);
  const x = K.pair(st, C, { lang: 'en', aim: 12, L: 12, away: [], set: W.setOf(st), known: new Set(), rng: M.rng.make('w'), one: true }); assert.ok(x.a && x.a.pack !== 'law');
  // only lines far above him are left: the shortest of them comes, never a random one
  Object.keys(W.index(C).packs).forEach((id) => { if (id !== 'jsent') W.index(C).packs[id].lines.forEach((p) => { if (p.size < 17 && !st.items[p.id + '#vb']) W.newLine(st, p, T0, { tz: 0 }); }); });
  const y = K.pair(st, C, { lang: 'en', aim: 8, L: 8, away: [], set: W.setOf(st), known: new Set(), rng: M.rng.make('w2') }); assert.ok(y.a && y.a.size <= 18, 'size ' + (y.a && y.a.size)); assert.ok(!y.b || y.heavy || y.b.size <= 12);
  // everything met: nothing left, and no error
  Object.keys(W.index(C).packs).forEach((id) => { if (id !== 'jsent') W.index(C).packs[id].lines.forEach((p) => { if (!st.items[p.id + '#vb']) W.newLine(st, p, T0, { tz: 0 }); }); });
  assert.equal(K.pair(st, C, { lang: 'en', aim: 12, L: 12, away: [], set: W.setOf(st), known: new Set(), rng: M.rng.make('w') }).a, null);
});
test('Japanese lines come from words he has met, at most one in five others, with a gloss; the sentences need enough words', () => {
  const st = fresh(), set = W.setOf(st); let known = K.knownWords(st); assert.deepEqual(K.langsOn(st, set, known), ['en']);
  C.words.forEach((w) => { st.items[w.id + '#mean'] = { fsrs: { S: 5, D: 5, last: T0 - DAY, reps: 3, lapses: 0 } }; }); known = K.knownWords(st); assert.deepEqual(K.langsOn(st, set, known), ['en', 'ja']);
  const pool = K.pool(st, C, 'ja', set, 6, known).all; assert.ok(pool.length > 500);
  pool.map((p) => p._p || p).forEach((p) => { const g = K.jaGloss(p, C, known); assert.ok(g); if (p.pack !== 'jsent') assert.ok((p.fresh || []).filter((x) => !(p.gloss || []).some((y) => y[0].indexOf(x) >= 0)).length / p.toks.length <= 0.2); (p.fresh || []).length && assert.ok(g.length >= 1, p.id); });
  const x = K.pair(st, C, { lang: 'ja', aim: 6, L: 6, away: [], set, known, rng: M.rng.make('ja') }); assert.equal(x.a.lang, 'ja'); assert.ok(x.b);
});
const met = (n) => { const st = fresh(); C.words.slice(0, n).forEach((w) => { st.items[w.id + '#mean'] = { fsrs: { S: 5, D: 5, last: T0 - DAY, reps: 3, lapses: 0 } }; }); return st; };
test('Japanese review G1: the classics come only when he picked them himself', () => {
  for (const n of [80, 150, 1500]) { const st = met(n), known = K.knownWords(st); for (let k = 0; k < 120; k++) { const x = K.pair(st, C, { lang: 'ja', aim: 5 + (k % 9), L: 5 + (k % 9), away: [], set: W.setOf(st), known, rng: M.rng.make('g1' + k), heavy: k % 2 === 0 }); for (const p of [x.a, x.b]) assert.ok(!p || p.level !== 'read', n + ' words: ' + (p && p.id)); } }
  const st = met(150); W.setFields(st, 'ja', ['jold'], T0); let old = 0; for (let k = 0; k < 40; k++) { const x = K.pair(st, C, { lang: 'ja', aim: 10, L: 10, away: [], set: W.setOf(st), known: K.knownWords(st), rng: M.rng.make('g1b' + k) }); if (x.a && x.a.level === 'read') old++; } assert.ok(old > 20, 'picked: ' + old);
  // another field picked: the one line in five from elsewhere is no classic either
  W.setFields(st, 'ja', ['jtrip'], T0 + 1); for (let k = 0; k < 60; k++) { const x = K.pair(st, C, { lang: 'ja', aim: 8, L: 8, away: [], set: W.setOf(st), known: K.knownWords(st), rng: M.rng.make('g1c' + k) }); assert.ok(!x.a || x.a.level !== 'read'); }
});
test('Japanese review G3 and G4: up to three meanings of a word he has not met, the line\u2019s own explanation first; words it explains do not count', () => {
  const P = (id) => W.passage(C, 'wfw/' + id), all = new Set(C.words.map((w) => w.id)), without = (id, lemma) => { const w = C.words.find((x) => (P(id).words || []).indexOf(x.id) >= 0 && (x.lemma === lemma || x.kana === lemma)), k = new Set(all); assert.ok(w, id + ' ' + lemma); k.delete(w.id); return K.jaGloss(P(id), C, k); };
  assert.deepEqual(without('jbasic06', '昼'), [['昼', 'noon, daytime']]); assert.ok(/degrees/.test(without('jkit07', '度').find((g) => g[0] === '度')[1])); assert.deepEqual(without('jtrip03', '番'), [['番線', 'platform (number)']], 'the line explains it'); assert.deepEqual(without('jkit07', '上げる'), [['揚げる', 'to deep-fry']]);
  const packs = Object.keys(W.index(C).packs).filter((k) => /^j/.test(k) && k !== 'jsent').flatMap((k) => W.index(C).packs[k].lines); packs.forEach((p) => assert.ok(K.jaGloss(p, C, all), p.local + ' can be offered'));
  packs.forEach((p) => (p.words || []).forEach((id) => { const k = new Set(all); k.delete(id); if (p.toks.length >= 5) assert.ok(K.jaGloss(p, C, k), p.local + ' with one word missing'); })); assert.ok(packs.some((p) => !K.jaGloss(p, C, new Set())), 'a beginner still gets no line full of new words');
});
