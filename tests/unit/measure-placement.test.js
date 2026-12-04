// Full placement (PLAN §6; R3 Q3): simulated players of known vocabulary size, honest and over-claiming; parallel pools
// A and B; independent solvers for the four-option items; a pseudoword is never given away by script or length.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/placement.js']) load(f);
for (const c of ['meta', 'kana', 'words', 'kanji', 'pseudo']) load('src/content/' + c + '.js');
const P = M.placement, C = M.content, idx = {}; C.words.forEach((w, i) => { idx[w.id] = i; });
const R = (s) => M.rng.make(String(s));
// a player who knows words up to V (a soft edge of ±40 in teaching order), says yes to made-up words at rate fa and,
// when over-claiming, to a share oc of real words they do not know; meaning checks right when known, else a guess
function sim(V, fa, seed, o) {
  o = o || {};
  const r = R(seed), claim = o.claim || (V < 100 ? 'lt100' : V < 500 ? '100-500' : '500+'), run = P.create(C, r, { claim, form: o.form });
  const knows = (id) => r.next() < 1 / (1 + Math.exp((idx[id] - V) / 40));
  const kn = {};
  let it, n = 0;
  while ((it = run.next())) { n++; let y; if (it.kind === 'pseudo') y = r.next() < fa; else { kn[it.id] = knows(it.id); y = kn[it.id] || r.next() < (o.oc || 0); } run.record(it, y); }
  let res = run.result();
  const st = run.state(); let yes = []; for (const b in st.bands) yes = yes.concat(st.bands[b].yesIds);
  const items = P.verifyItems(C, r, yes, P.params.verify);
  const ok = items.filter((x) => (kn[x.id] ? true : r.next() < 0.25)).length;
  res = P.rescale(res, { n: items.length, ok });
  return { n, res };
}
test('accuracy: estimates within about a third of a band of the true size, intervals cover it ≥ 85 % from 150 to 1,150 words', () => {
  for (const V of [150, 300, 500, 900, 1150]) {
    const err = [], cov = [];
    for (let s = 0; s < 150; s++) { const x = sim(V, 0.05, 'a' + V + s, { form: s % 2 ? 'B' : 'A' }); err.push(x.res.est - V); cov.push(x.res.lo <= V && V <= x.res.hi); }
    const mae = M.util.mean(err.map(Math.abs)), c = cov.filter(Boolean).length / cov.length;
    assert.ok(mae < 90, V + ': mean error ' + mae.toFixed(0));
    assert.ok(c >= 0.85, V + ': coverage ' + c.toFixed(2));
  }
});
test('the careful start (lower bound) over-places fewer than 10 % of players', () => {
  let over = 0, n = 0;
  for (const V of [150, 400, 800, 1100]) for (let s = 0; s < 100; s++) { const x = sim(V, 0.05, 'c' + V + s); n++; if (P.startAt(x.res) > V + 20) over++; }
  assert.ok(over / n < 0.1, 'over-placed ' + over / n);
});
test('a wrong self-report is corrected: claiming "more" while knowing 150 words still lands near 150', () => {
  const e = []; for (let s = 0; s < 100; s++) e.push(sim(150, 0.05, 'w' + s, { claim: '500+' }).res.est);
  assert.ok(Math.abs(M.util.median(e) - 150) < 90, 'median ' + M.util.median(e));
});
test('reliability: false alarms above 0.25 flag the run unreliable; over-claimers are pulled back by the meaning checks', () => {
  // the true flag rate is about 87 % (1,000 seeds); 300 runs with a cut at 80 % sit 3.5 SD below it, so the test
  // fails when the reliability check weakens, not by sampling chance
  let flagged = 0; const runs = 300; for (let s = 0; s < runs; s++) if (!sim(400, 0.45, 'f' + s).res.reliable) flagged++;
  assert.ok(flagged >= 0.8 * runs, 'flagged ' + flagged + ' of ' + runs);
  const honest = [], oc = [];
  for (let s = 0; s < 120; s++) { honest.push(sim(300, 0.02, 'h' + s).res.est); oc.push(sim(300, 0.02, 'o' + s, { oc: 0.5 }).res.est); }
  assert.ok(M.util.median(oc) < 300 * 1.6, 'over-claimers after the checks ' + M.util.median(oc));
});
test('about 40 answers, never more than 7 blocks of 8', () => {
  const ns = []; for (const V of [150, 600, 1100]) for (let s = 0; s < 50; s++) ns.push(sim(V, 0.05, 'n' + V + s).n);
  assert.ok(Math.max(...ns) <= 56 && M.util.mean(ns) >= 32, 'answers ' + M.util.mean(ns) + ' max ' + Math.max(...ns));
});
test('parallel pools: A and B never share an item and match in band, length and frequency', () => {
  const pl = P.pools(C);
  for (const b of pl.bands) {
    const A = pl.by[b].A, B = pl.by[b].B;
    assert.ok(A.length >= 30 && B.length >= 30, 'band ' + b + ' ' + A.length + '/' + B.length);
    assert.ok(!A.some((w) => B.indexOf(w) >= 0));
    const mr = (a) => M.util.mean(a.map((w) => idx[w.id])), ml = (a) => M.util.mean(a.map((w) => Array.from(w.kana).length));
    assert.ok(Math.abs(mr(A) - mr(B)) < 30, 'band ' + b + ' rank ' + mr(A) + ' vs ' + mr(B));
    assert.ok(Math.abs(ml(A) - ml(B)) < 0.3, 'band ' + b + ' length');
  }
  assert.ok(!pl.pseudo.A.some((p) => pl.pseudo.B.indexOf(p) >= 0) && pl.pseudo.A.length >= 40 && pl.pseudo.B.length >= 40);
});
test('shortcuts: script, length and small-kana responders cannot tell words from made-up words (≤ 0.6 balanced accuracy)', () => {
  const words = [], pseudo = [];
  for (let s = 0; s < 400; s++) { const run = P.create(C, R('s' + s), { claim: '500+', form: s % 2 ? 'B' : 'A' }); let it; while ((it = run.next())) { (it.kind === 'word' ? words : pseudo).push(it.kana); run.record(it, it.kind === 'word'); } }
  assert.ok(words.concat(pseudo).every((k) => /^[ぁ-ゖー]+$/.test(k)), 'hiragana only');
  const len = (k) => Array.from(k).length, ba = (f) => (words.filter(f).length / words.length + pseudo.filter((k) => !f(k)).length / pseudo.length) / 2;
  for (const L of [3, 4, 5]) { const b = ba((k) => len(k) === L); assert.ok(b > 0.4 && b < 0.6, 'length ' + L + ': ' + b.toFixed(3)); }
  const sm = ba((k) => /[ゃゅょっ]/.test(k)); assert.ok(sm > 0.4 && sm < 0.6, 'small kana ' + sm.toFixed(3));
});
// independent solver for listen-and-fill: put each option into the blank; exactly one gives the word
test('listen-and-fill: 10,000 items, exactly one option rebuilds the word, no option makes another real word, no two sound alike', () => {
  const real = new Set(C.words.map((w) => w.kana).concat(C.pseudo)), byId = {}; C.words.forEach((w) => { byId[w.id] = w; });
  const alike = [['じ', 'ぢ'], ['ず', 'づ'], ['お', 'を']];
  let bad = 0, n = 0;
  for (let s = 0; n < 10000; s++) {
    for (const it of P.listenItems(C, R('l' + s), 5)) {
      n++;
      const w = byId[it.id], fills = it.options.map((o) => it.shown.replace('□', o));
      if (fills.filter((f) => f === w.kana).length !== 1 || fills[it.answerIdx] !== w.kana) bad++;
      if (fills.some((f) => f !== w.kana && real.has(f))) bad++;
      if (alike.some(([a, b]) => it.options.indexOf(a) >= 0 && it.options.indexOf(b) >= 0)) bad++;
      if (new Set(it.options).size !== 4) bad++;
    }
  }
  assert.equal(bad, 0);
});
test('meaning and kanji checks: one option is the word\'s or kanji\'s own meaning, the others are not, 10,000 items each', () => {
  const byId = {}; C.words.forEach((w) => { byId[w.id] = w; });
  const ids = C.words.filter((w) => w.band <= 3 && !w.loan).map((w) => w.id);
  let bad = 0, n = 0;
  for (let s = 0; n < 10000; s++) for (const it of P.verifyItems(C, R('v' + s), ids, 10)) {
    n++; const g = byId[it.id].gloss.map((x) => x.toLowerCase());
    if (it.options.filter((o) => g.indexOf(o.toLowerCase()) >= 0).length !== 1 || g.indexOf(it.options[it.answerIdx].toLowerCase()) < 0 || new Set(it.options).size !== 4) bad++;
  }
  const kj = {}; C.kanji.forEach((k) => { kj[k.ch] = k; });
  let m = 0;
  for (let s = 0; m < 10000; s++) for (const it of P.kanjiItems(C, R('k' + s), 1 + (s % 5), 6)) {
    m++; const g = kj[it.ch].meanings.map((x) => x.toLowerCase());
    if (it.options.filter((o) => g.indexOf(o.toLowerCase()) >= 0).length !== 1 || g.indexOf(it.options[it.answerIdx].toLowerCase()) < 0) bad++;
  }
  assert.equal(bad, 0);
});
test('levels: our own names, never an exam level', () => {
  assert.equal(P.level(0, false).id, 'first-steps');
  assert.equal(P.level(50, true).id, 'street-signs');
  assert.equal(P.level(650, true).id, 'market-day');
  assert.ok(P.LEVELS.every((l) => !/JLPT|N[1-5]\b/.test(l.name + l.what)));
});
