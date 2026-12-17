// Share cards (src/app/share.js): every kind carries the Chimera link, numbers and Machi's own titles only, never pasted
// text or answers, no name except a nickname the player typed; empty data gives no card.
load('src/app/share.js');
const S = M.share;

test('every kind has the Chimera link and nothing else of the player but a typed nickname', () => {
  M.store = { state: { profile: {} } };
  const cards = { 'known-by-heart': { title: 'The Tyger', by: 'William Blake', lines: 4 }, holdout: { day: 7, trained: [9, 12], held: [5, 12] }, 'longest-line': { words: 14 } };
  assert.deepEqual(Object.keys(cards).sort(), S.KINDS.slice().sort(), 'the test covers every kind');
  for (const k of S.KINDS) {
    const t = S.text(k, cards[k]);
    assert.ok(t && t.indexOf('https://discord.gg/chmr') >= 0, k);
    assert.ok(t.split('\n').length <= 3, k + ': a few lines');
  }
  assert.ok(S.text('holdout', cards.holdout).indexOf('9 of 12 (75%)') >= 0);
  assert.ok(S.text('known-by-heart', cards['known-by-heart']).indexOf('“The Tyger” by William Blake · 4 lines') >= 0);
  M.store.state.profile.nickname = '  Kit   Fox ';
  assert.ok(S.text('longest-line', { words: 14 }).split('\n')[0].endsWith('· Kit Fox'));
});

test('a card without its numbers is not made; a hold-out card never carries a title', () => {
  M.store = { state: { profile: {} } };
  assert.equal(S.text('holdout', { trained: [0, 0], held: [1, 2] }), null);
  assert.equal(S.text('longest-line', {}), null);
  assert.equal(S.text('known-by-heart', {}), null);
  assert.equal(S.text('nope', {}), null);
  const t = S.text('holdout', { day: 7, trained: [3, 4], held: [1, 4], title: 'My secret notes' });
  assert.ok(t.indexOf('secret') < 0, 'data beyond the numbers never reaches the card');
});
