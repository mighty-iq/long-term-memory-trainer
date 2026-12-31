// Share cards (src/app/share.js): every kind carries the Chimera link, numbers and Machi's own titles only, never pasted
// text or answers, no name except a nickname the player typed; empty data gives no card.
load('src/app/share.js');
const S = M.share;

test('every kind has the Chimera link and nothing else of the player but a typed nickname', () => {
  M.store = { state: { profile: {} } };
  const cards = { 'known-by-heart': { title: 'The Tyger', by: 'William Blake', lines: 4 }, holdout: { day: 7, trained: [9, 12], held: [5, 12] }, 'line-best': { words: 14, code: 'week', field: 'Law and rules', topic: 'the club’s quorum' }, 'week-line': { week: '2027-W01', words: 16, code: 'over', field: 'Law and rules', topic: 'fingers on a piece' } };
  assert.deepEqual(Object.keys(cards).sort(), S.KINDS.slice().sort(), 'the test covers every kind');
  for (const k of S.KINDS) {
    const t = S.text(k, cards[k]);
    assert.ok(t && t.indexOf('https://discord.gg/chmr') >= 0, k);
    assert.ok(t.split('\n').length <= 3, k + ': a few lines');
  }
  assert.ok(S.text('holdout', cards.holdout).indexOf('9 of 12 (75%)') >= 0);
  assert.ok(S.text('known-by-heart', cards['known-by-heart']).indexOf('“The Tyger” by William Blake · 4 lines') >= 0);
  M.store.state.profile.nickname = '  Kit   Fox ';
  assert.ok(S.text('line-best', cards['line-best']).split('\n')[0].endsWith('· Kit Fox'));
});

test('a card without its numbers is not made; a hold-out card never carries a title', () => {
  M.store = { state: { profile: {} } };
  assert.equal(S.text('holdout', { trained: [0, 0], held: [1, 2] }), null);
  assert.equal(S.text('line-best', {}), null); assert.equal(S.text('line-best', { words: 14 }), null); assert.equal(S.text('line-best', { words: 14, code: 'minute' }), null, 'nothing under a night');
  assert.equal(S.text('known-by-heart', {}), null);
  assert.equal(S.text('nope', {}), null);
  const t = S.text('holdout', { day: 7, trained: [3, 4], held: [1, 4], title: 'My secret notes' });
  assert.ok(t.indexOf('secret') < 0, 'data beyond the numbers never reaches the card');
});

test('the line of the week: its week, its words, how far', () => {
  M.store = { state: { profile: {} } };
  const t = S.text('week-line', { week: '2027-W01', words: 16, code: 'week', field: 'Law and rules', topic: 'a lease' });
  assert.ok(t.indexOf('line of the week 2027-W01\n16 words, a week later, word for word. Law and rules: a lease.') > 0); assert.equal(S.text('week-line', { words: 16, code: 'week' }), null);
});

test('a new best says how many words and how far, with field and topic', () => {
  M.store = { state: { profile: {} } };
  const t = S.text('line-best', { words: 14, code: 'week', field: 'Law and rules', topic: 'the club’s quorum', text: 'No vote of the club binds it' });
  assert.equal(t.split('\n')[1], '14 words, a week later, word for word. Law and rules: the club’s quorum.');
  assert.ok(t.indexOf('No vote') < 0, 'never the line itself');
  assert.equal(S.text('line-best', { words: 1, code: 'over' }).split('\n')[1], '1 word, overnight, word for word.');
});
