// The core's review-only tail with other districts followed (fp2-ret item 3): a returner whose words are not due yet saw the
// same three new words cycle for minutes after a district step ended early. With districts the tail takes early reviews of
// known items (lowest predicted recall first) once nothing is due, and then ends; Japanese alone keeps v1.1's tail (the
// identity fixture deals it). The engines and content load as in the app: src/manifest.json plus the owners' fragments.
const man = readJSON('src/manifest.json');
for (const f of ['a11', 'a2', 'c11', 'c2', 'g11', 'g2', 'm2', 's11', 's2', 'v1', 'v2', 'v3', 'v4', 'w2', 'w3']) {
  let j = null;
  try { j = readJSON('src/manifest.d/' + f + '.json'); } catch (e) { continue; }
  for (const g in j) if (Array.isArray(j[g])) man[g] = (man[g] || []).concat(j[g]);
}
for (const f of ['core', 'engine', 'content'].flatMap((g) => man[g] || []).concat(['tests/sim/learner.js'])) { try { load(f); } catch (e) { /* a file the engines do not need here */ } }
const DAY = 86400000, NOW = Date.UTC(2026, 11, 17, 14);
// a returner: 200 words met a month ago and last practised 6 days ago (predicted recall about 0.92: not due), kana and
// grammar practised more recently; the learner knows them as the records say
function returner(districts) {
  const C = M.content, st = M.storeSchema.blank(NOW - 40 * DAY, 'tail');
  st.profile.placement = { v: 1, kana: true, test: true }; st.profile.stage = 1;
  const rec = (S, last) => ({ fsrs: { S, D: 5, last, reps: 4, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [], first: NOW - 30 * DAY, seen: last, upd: last });
  C.kana.forEach((k) => { if (k.kind !== 'small') st.items[k.id + '#kana'] = rec(10, NOW - 3 * DAY); });
  C.words.slice(0, 200).forEach((w) => { st.items[w.id + '#mean'] = rec(8, NOW - 6 * DAY); });
  (C.grammar || []).filter((g) => g.stage <= 3).forEach((g) => { st.items[g.id + '#mean'] = rec(6, NOW - 2 * DAY); });
  if (districts) { M.track.setFollow(st, 'wfw', true, NOW - 1000); M.track.setFollow(st, 'mat', true, NOW - 1000); }
  return st;
}
// the core as plan.js runs it in a three-district session: a short main step, a short close, then a 4-minute tail
function play(districts, seed) {
  const st = returner(districts), L = M.sim.learner(1, 'tail/' + seed), before = new Set(Object.keys(st.items));
  for (const k in st.items) { const f = st.items[k].fsrs; L.mem[k] = { S: f.S, last: f.last, n: 1, day: M.util.dayIndex(f.last, 0), enc: false }; }
  const core = M.session.create(st, M.content, NOW, M.rng.make('tail/' + seed), { minutes: 90000 / M.session.params.closeStart / 60000, retention: 0.85, tz: 0, holdClose: true });
  let now = NOW, ms = 0;
  const out = { main: [], close: [], tail: [], tailMs: 0, before };
  const run = (part) => { for (let tr, n = 0; (tr = core.next(now, ms)) && n < 300; n++) { const r = L.respond(tr, now, 0); core.record(r.result); const dt = r.result.at + 6000 - now; now += dt; ms += dt; out[part].push(tr); } };
  run('main');
  core.releaseClose(); core.setBudget(ms + 15000); run('close');
  const t0 = ms; core.reopen(); core.setBudget(ms + 240000); run('tail');
  out.tailMs = ms - t0;
  return out;
}
const itemOf = (k) => M.facets.parse(k).itemId;
// the longest stretch of consecutive trials drawn from at most k items
function longestRun(keys, k) {
  let best = 0, lo = 0; const cnt = new Map();
  for (let hi = 0; hi < keys.length; hi++) {
    cnt.set(keys[hi], (cnt.get(keys[hi]) || 0) + 1);
    while (cnt.size > k) { const x = keys[lo++]; cnt.set(x, cnt.get(x) - 1); if (!cnt.get(x)) cnt.delete(x); }
    best = Math.max(best, hi - lo + 1);
  }
  return best;
}

test('session tail: Japanese alone keeps the v1.1 tail (no early reviews; fp2-ret\'s cycle is reproduced there)', () => {
  const o = play(false, 1), keys = o.tail.map((t) => itemOf(t.key)), earlier = new Set(o.main.concat(o.close).map((t) => t.key));
  assert.ok(keys.length >= 4, 'the scenario reaches the tail: ' + keys.join(' '));
  for (const t of o.tail) assert.ok(!(o.before.has(t.key) && !earlier.has(t.key)), 'no early review in v1.1\'s tail: ' + t.key);
  assert.ok(longestRun(keys, 3) >= 4, 'the session\'s few new words cycle there (' + keys.join(' ') + ')');
});
test('session tail: with districts it reviews known items early once nothing is due, and no three words cycle', () => {
  for (const seed of [1, 2, 3]) {
    const o = play(true, seed), keys = o.tail.map((t) => itemOf(t.key));
    assert.ok(o.tailMs >= 200000, 'the tail fills its time (' + Math.round(o.tailMs / 1000) + ' s)');
    assert.ok(new Set(keys).size >= 12, 'many items: ' + keys.join(' '));
    assert.ok(longestRun(keys, 3) <= 5, 'no long run over three items (' + longestRun(keys, 3) + '): ' + keys.join(' '));
    // every early review is a record met before today, not reviewed today; one facet of a word per session
    const facetOf = {};
    for (const t of o.main.concat(o.close, o.tail)) {
      if (t.fmt === 'study') continue;
      const id = itemOf(t.key), fac = M.facets.parse(t.key).facet;
      assert.ok(!facetOf[id] || facetOf[id] === fac, 'one facet of ' + id + ' per session');
      facetOf[id] = fac;
    }
    for (const t of o.tail) assert.equal(t.phase, 'review');
    const early = o.tail.filter((t) => o.before.has(t.key));
    assert.ok(early.length >= 10, 'early reviews of known items: ' + early.length);
  }
});
test('session tail: an experiment\'s held item and a parked item are never reviewed early', () => {
  const st = returner(true), keys = Object.keys(st.items).filter((k) => k.indexOf('w:') === 0);
  const held = keys[0], parked = keys[1];
  st.items[parked].park = NOW + 5 * DAY;
  const XP = M.experiments, orig = XP && XP.dueRule;
  if (XP) XP.dueRule = (r, now, tz) => (r === st.items[held] ? 'hold' : orig.call(XP, r, now, tz));
  try {
    const core = M.session.create(st, M.content, NOW, M.rng.make('tail/held'), { minutes: 1, retention: 0.85, tz: 0, holdClose: true });
    core.reopen(); core.setBudget(600000);
    let now = NOW;
    for (let tr, n = 0; (tr = core.next(now, now - NOW)) && n < 120; n++) {
      assert.ok(tr.key !== held && tr.key !== parked, 'never ' + tr.key);
      core.record({ id: tr.id, key: tr.key, correct: true, near: false, rtMs: 1500, hint: false, at: now + 1500 });
      now += 5000;
    }
  } finally { if (XP) XP.dueRule = orig; }
});
