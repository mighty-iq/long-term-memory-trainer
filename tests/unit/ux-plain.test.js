load('src/app/plain.js');
const P = M.plain;
test('adaptive-change lines become plain sentences', () => {
  assert.equal(P.change('Changed: 100% right is above 85%: closer lookalikes'), 'Next time: more similar pairs, because you got all of these right.');
  assert.match(P.change('success 90% is above 80%: more distant contexts'), /^Next time: the word in more different settings, because you got 90% of these right\.$/);
  assert.match(P.change('Changed: 88% right at 2.00 x your median: a tighter clock (1.80 x)'), /^Next time: a little less time per answer, because you got 88% of these right\.$/);
  assert.match(P.change('Changed: 50% right is below 60%: back to easier lookalikes'), /^Next time: easier pairs, because only 50% of these were right\.$/);
  for (const t of ['Changed: 100% right is above 85%: closer lookalikes', 'Changed: 88% right at 2.00 x your median: a tighter clock (1.80 x)', 'success 90% is above 80%: more distant contexts'])
    assert.ok(!/x\)|lookalike|calibration|context|clock|above \d/.test(P.change(t)), t);
  assert.equal(P.line('7 of 8 lookalike calls right'), '7 of 8 pair answers right');
});
test('an unfinished memory check is explained, never "No check today"', () => {
  const s = P.line('No check today');
  assert.ok(/not finished|unfinished|not finished/.test(s) && !/No check today/.test(s) && /another day/.test(s));
});
