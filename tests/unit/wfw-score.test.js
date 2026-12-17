// Word for word scorer (src/engine/wfw-score.js): hand-scored English and Japanese cases, the typo rule (never another
// real word), and hedging responders that must not score well.
load('src/content/wfw-lex.js');
load('src/engine/wfw-score.js');
load('src/content/words.js');
load('src/content/stories.js');
load('src/content/sents.js');
const S = M.wfwScore;
const LINE = 'The baker gave Hana two warm rolls.';
const pick = (r) => ({ exact: r.exact, near: r.near, miss: r.miss, extra: r.extra, adj: r.adj });

test('english: exact answer ignores case and punctuation', () => {
  const r = S.score(LINE, 'the baker gave hana two warm rolls');
  assert.deepEqual(pick(r), { exact: 7, near: 0, miss: 0, extra: 0, adj: 7 });
  assert.equal(r.ei, 4);
  assert.equal(r.total, 7);
});
test('english: a spelling slip that is not a word is near; another real word is a miss', () => {
  const a = S.score(LINE, 'The bakr gave Hana two warm rolls');
  assert.deepEqual(pick(a), { exact: 6, near: 1, miss: 0, extra: 0, adj: 6 });
  assert.equal(a.ops.find((o) => o.k === 'near').why, 'typo');
  const b = S.score(LINE, 'The baker gave Hana two worm rolls');
  assert.deepEqual(pick(b), { exact: 6, near: 0, miss: 1, extra: 0, adj: 6 });
  assert.equal(b.ops.find((o) => o.k === 'miss').a, 'worm');
});
test('english: another ending of the same word is near (regular and irregular)', () => {
  const r = S.score(LINE, 'The baker gives Hana two warm roll');
  assert.deepEqual(pick(r), { exact: 5, near: 2, miss: 0, extra: 0, adj: 5 });
  assert.ok(r.ops.filter((o) => o.k === 'near').every((o) => o.why === 'ending'));
});
test('english: a missing word, an extra word, a swap of neighbours', () => {
  assert.deepEqual(pick(S.score(LINE, 'The baker gave two warm rolls')), { exact: 6, near: 0, miss: 1, extra: 0, adj: 6 });
  assert.deepEqual(pick(S.score(LINE, 'The baker gave Hana two very warm rolls')), { exact: 7, near: 0, miss: 0, extra: 1, adj: 6 });
  const sw = S.score(LINE, 'The baker gave Hana two rolls warm');
  assert.deepEqual(pick(sw), { exact: 5, near: 2, miss: 0, extra: 0, adj: 5 });
  assert.ok(sw.ops.filter((o) => o.k === 'near').every((o) => o.why === 'order'));
});
test('english: contractions, cannot, hyphens and small numbers are normalised on both sides', () => {
  assert.equal(S.score("I've heard it in the chillest land,", 'I have heard it in the chillest land').exact, 8);
  assert.equal(S.score('we can not dedicate this ground', 'We cannot dedicate this ground.').exact, 6);
  assert.equal(S.score('a great battle-field of that war', 'a great battle field of that war').exact, 6);
  assert.equal(S.score('two warm rolls', '2 warm rolls').exact, 3);
  assert.equal(S.score('It is fitting', "it's fitting").exact, 3);
});
test('english: chunks and meaning units', () => {
  const units = [['baker'], ['gave', 'handed'], ['Hana'], ['rolls', 'buns', 'bread'], ['bag']];
  const p = { text: 'The baker gave Hana two warm rolls and a small paper bag.', units, chunks: [[0, 2], [2, 4], [4, 7], [7, 12]] };
  const r = S.score(p, 'The baker handed Hana two warm buns and a little paper bag');
  assert.deepEqual({ kept: r.meaning.kept, of: r.meaning.of }, { kept: 5, of: 5 });
  assert.deepEqual(r.chunks.map((c) => [c.exact, c.of]), [[2, 2], [1, 2], [2, 3], [4, 5]]);
  assert.equal(r.ei, 3, 'meaning kept with near-synonyms');
  const g = S.score(p, 'The baker gave Hana a bag');
  assert.equal(g.meaning.kept, 4);
  assert.ok(g.ei <= 2);
});
test('typo rule: no one-edit real word is ever accepted as a slip', () => {
  const lex = S.lexOf({});
  const targets = new Set();
  ['The baker gave Hana two warm rolls and a small paper bag.', 'Every evening the lighthouse keeper writes one line about the sea.',
    'Hope is the thing with feathers that perches in the soul', 'Who has seen the wind? Neither I nor you.',
    'The brave men, living and dead, who struggled here, have consecrated it'].forEach((l) => S.enNorm(l).forEach((w) => targets.add(w)));
  const abc = 'abcdefghijklmnopqrstuvwxyz';
  let checked = 0, accepted = 0;
  for (const t of targets) {
    const vars = new Set();
    for (let i = 0; i <= t.length; i++) for (const c of abc) vars.add(t.slice(0, i) + c + t.slice(i));
    for (let i = 0; i < t.length; i++) { vars.add(t.slice(0, i) + t.slice(i + 1)); for (const c of abc) vars.add(t.slice(0, i) + c + t.slice(i + 1)); }
    for (let i = 0; i + 1 < t.length; i++) vars.add(t.slice(0, i) + t[i + 1] + t[i] + t.slice(i + 2));
    for (const v of vars) {
      if (v === t) continue;
      const why = S.enNear(t, v, lex);
      if (lex.has(v)) { checked++; assert.notEqual(why, 'typo', t + ' → ' + v + ' is a real word'); }
      else if (why === 'typo') accepted++;
    }
  }
  assert.ok(checked > 200, 'real-word variants checked: ' + checked);
  assert.ok(accepted > 500, 'non-word slips still accepted: ' + accepted);
});
test('hedging responders score low', () => {
  // every word followed by two guesses
  const h1 = S.score(LINE, 'The the a baker cook man gave handed passed Hana Hanna Anna two three some warm hot fresh rolls buns bread');
  assert.equal(h1.adj, 0); assert.ok(h1.wording < 0.1);
  // a bag of many common words
  const bag = 'the a baker gave give hana two warm rolls bread cake sea keeper line evening she he it and of to in';
  const h2 = S.score(LINE, bag + ' ' + bag);
  assert.equal(h2.adj, 0);
  assert.ok(h2.meaning.kept < h2.meaning.of, 'padding scales meaning down: ' + h2.meaning.kept);
  // content words only (no function words) keeps meaning but not wording
  const h3 = S.score(LINE, 'baker gave Hana two warm rolls');
  assert.equal(h3.exact, 6); assert.equal(h3.ei, 3);
});
// ---------- Japanese ----------
const line = (id) => { for (const s of M.content.stories) for (const l of s.lines) if (l.id === id) return l; return null; };
const sent = (id) => M.content.sents.find((s) => s.id === id);
test('japanese: tokens from parts (words with endings, particles, names)', () => {
  const T = S.jaTokens(line('sl:01-01-1').parts);
  assert.deepEqual(T.map((t) => t.surf), ['ユキ', 'は', '朝', 'カフェ', 'に', '行きました']);
  assert.deepEqual(T[5].alts.slice().sort(), ['いきました', '行きました'].sort());
  assert.deepEqual(T[5].stems.slice().sort(), ['いき', '行き'].sort());
  assert.equal(T[5].ending, 'ました');
  const T2 = S.jaTokens(sent('s:00301').parts);
  assert.deepEqual(T2.map((t) => t.surf), ['お金', 'が', 'ありません']);
  assert.equal(T2[2].ending, 'ません');
});
test('japanese: kana or kanji per word, particles exact, endings and kana slips near', () => {
  const p = { lang: 'ja', parts: line('sl:01-01-1').parts };
  assert.deepEqual(pick(S.score(p, 'ゆきはあさかふぇにいきました')), { exact: 6, near: 0, miss: 0, extra: 0, adj: 6 });
  assert.equal(S.score(p, 'ユキは朝カフェに行きました。').exact, 6);
  assert.equal(S.score(p, 'ゆきは朝かふぇにいきました').exact, 6);
  assert.deepEqual(pick(S.score(p, 'ゆきはあさかふぇでいきました')), { exact: 5, near: 0, miss: 1, extra: 0, adj: 5 });
  const e = S.score(p, 'ゆきはあさかふぇにいきます');
  assert.deepEqual(pick(e), { exact: 5, near: 1, miss: 0, extra: 0, adj: 5 });
  assert.equal(e.ops.find((o) => o.k === 'near').why, 'ending');
  assert.equal(S.score(p, 'ゆきはあさかふぇにいきまいた').near, 1);
  assert.deepEqual(pick(S.score(p, '')), { exact: 0, near: 0, miss: 6, extra: 0, adj: 0 });
  const r = S.score(p, 'ゆきはあさかふぇにいきました');
  assert.equal(r.meaning.of, 4); assert.equal(r.meaning.kept, 4);
});
test('japanese: a kana slip that makes another known word is a miss', () => {
  const p = { lang: 'ja', parts: [{ t: 'かばん', w: 'w:x' }, { t: 'を', g: 'g:x' }] };
  assert.equal(S.score(p, 'かぱんを', { jaLex: new Set() }).near, 1);
  assert.equal(S.score(p, 'かぱんを', { jaLex: new Set(['かぱん']) }).near, 0);
});
test('japanese: hedging (a doubled line, extra particles) does not pay', () => {
  const p = { lang: 'ja', parts: line('sl:01-01-1').parts };
  const d = S.score(p, 'ゆきはあさかふぇにいきましたゆきはあさかふぇにいきました');
  assert.equal(d.adj, 0);
  const g = S.score(p, 'ゆきはがあさかふぇにでいきました');
  assert.equal(g.exact, 6); assert.equal(g.extra, 2); assert.equal(g.adj, 4);
});

test('fix round 1, item 10: a real word outside the speller list is no slip of another word ("cafe" for "came", "lite" for "late")', () => {
  const lex = M.wfwScore.lexOf({});
  assert.ok(lex.has('cafe') && lex.has('lite'), 'common words from the frequency list');
  assert.ok(!lex.has('dont') && !lex.has('didnt'), 'contractions without their apostrophe stay slips');
  const r = S.score('The boat came back late.', 'The boat cafe back lite.');
  assert.deepEqual(pick(r), { exact: 3, near: 0, miss: 2, extra: 0, adj: 3 }, 'neither counts as close');
});
