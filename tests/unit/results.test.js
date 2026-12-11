// Session results (review S12): "came back by themselves for the first time" counts the game's record of first
// comebacks since the session began (state.game.v11.got: item → time), the set the finale reveals, not the net change
// in items that come back by themselves now; a save without that record keeps v1's net change.
globalThis.M = globalThis.M || {}; M.app = M.app || { screens: {} };
const DAY = 86400000, start = Date.UTC(2026, 5, 10, 12), st = { log: [], items: {}, sessions: [], game: {} };
M.store = { state: st };
load('src/app/results.js');
// one word met yesterday and recalled today, so the headline is about retention and the sub-line can show
st.items['w:9|mean:word'] = { first: start - DAY };
st.log.push({ id: 's1-1', key: 'w:9|mean:word', fmt: 'choice4', correct: true });
const run = { id: 'r1', start, eng: ['s1'], n: 12 }, sum = { events: [], segs: [] };

test('results: first comebacks since the start, from v11.got; a regained item or a loss elsewhere does not move it', () => {
  // two first comebacks in this session, one from an earlier day; the totals' net change is 0 (one lost elsewhere,
  // one regained)
  st.game = { v11: { got: { 'w:1': start - 3 * DAY, 'w:2': start + 60000, 'k:3': start + 120000 } } };
  const r = M.app.results.compute(run, sum, { organic: 10, met: 60 }, { organic: 10, met: 60 }, {});
  assert.equal(r.organic, 2);
  assert.match(r.head, /Yesterday/);
  assert.match(r.sub, /^2 words came back by themselves for the first time$/);
  // none new this session: no "first time" line, though the net change is +1 (an item regained the status)
  st.game = { v11: { got: { 'w:1': start - 3 * DAY } } };
  const q = M.app.results.compute(run, sum, { organic: 10, met: 60 }, { organic: 11, met: 60 }, {});
  assert.equal(q.organic, 0);
  assert.equal(q.sub, null);
  assert.equal(q.organicTotal, 11);
});
test('results: a save without the game record counts the net change, as in v1', () => {
  st.game = {};
  const r = M.app.results.compute(run, sum, { organic: 10, met: 60 }, { organic: 13, met: 60 }, {});
  assert.equal(r.organic, 3);
  assert.match(r.sub, /^3 words came back by themselves for the first time$/);
});
