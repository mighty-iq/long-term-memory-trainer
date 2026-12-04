// Twins engine: graph, pair trials (independent solver, shortcut responders), streams (independent truth), controller, inline share.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/facets.js', 'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/contexts.js', 'src/engine/plan.js', 'src/engine/trials.js', 'src/engine/twins.js']) load(f);
for (const f of ['meta', 'kana', 'words', 'kanji', 'sents', 'world', 'pseudo', 'audio-index']) load('src/content/' + f + '.js');
const C = M.content, T = M.twins;
const allMet = () => { const st = { items: {}, profile: {}, log: [] }; C.kana.forEach((k) => { st.items[k.id + '#kana'] = { fsrs: null }; }); C.words.forEach((w) => { st.items[w.id + '#mean'] = { fsrs: null }; }); return st; };
const wById = {}; C.words.forEach((w) => { wById[w.id] = w; }); const kById = {}; C.kana.forEach((k) => { kById[k.id] = k; }); const jById = {}; C.kanji.forEach((k) => { jById[k.ch] = k; });

test('graph is symmetric; met filter and tier pick', () => {
  const ix = T.index(C);
  for (const kind of ['kana', 'word', 'kanji']) { const m = kind === 'kana' ? ix.kana : kind === 'kanji' ? ix.kanji : ix.word; for (const a in m) for (const b in m[a]) assert.ok(m[b] && m[b][a] != null, kind + ' ' + a + ' ' + b); }
  const st = { items: { 'k:h:シ#kana': {}, 'k:k:シ#kana': {}, 'k:k:ツ#kana': {} } };
  const tw = T.twinsOf(st, C, 'kana', 'k:k:シ');
  assert.ok(tw.length >= 1 && tw.every((x) => !!st.items[x.id + '#kana'])); assert.ok(T.twinsOf(st, C, 'kana', 'k:k:シ', { all: true }).length > tw.length);
  const l = [{ id: 'a', rank: 0 }, { id: 'b', rank: 1 }, { id: 'c', rank: 2 }, { id: 'd', rank: 3 }];
  assert.equal(T.tierPick(l, 0).id, 'd'); assert.equal(T.tierPick(l, 3).id, 'a'); assert.equal(T.tierPick([l[0]], 2).id, 'a');
});

// ---- independent solver: which option does the cue identify? (shares no code with twins.js) ----
function solve(t) {
  const hit = [];
  t.options.forEach((txt, i) => {
    const id = t.optionIds[i];
    if (t.kind === 'kana') { const k = kById[id]; if (t.cue.type === 'audio' ? k.audio === t.cue.audio : k.romaji === t.cue.text) hit.push(i); }
    else if (t.kind === 'kanji') { if (jById[id].meanings[0] === t.cue.text && jById[id].ch === txt) hit.push(i); }
    else {
      const w = wById[id];
      if (t.tfacet === 'form') { if (w.gloss[0] === t.cue.text && w.kana === txt) hit.push(i); }
      else if (t.cue.type === 'audio' ? w.audio === t.cue.audio : w.kana === t.cue.text) { if (w.gloss[0] === txt) hit.push(i); }
    }
  });
  return hit;
}
function gen(i, st) {
  const rng = M.rng.make('tw' + i), kind = ['kana', 'kanji', 'word'][i % 3];
  const facet = kind === 'word' ? ['mean', 'listen', 'form'][(i / 3 | 0) % 3] : null;
  const pr = T.pickPair(rng, st, C, kind, i % 4, { facet }); if (!pr) return null;
  return { a: pr.a, b: pr.b, kind, t: T.pair(rng, kind, pr.a, pr.b, { facet, cue: i % 2 ? 'audio' : 'romaji' }) };
}
test('pair: exactly one right answer for 12,000 generated trials, answer slot in range, twin is a real lookalike', () => {
  const st = allMet(); let n = 0; const byKind = {};
  for (let i = 0; i < 12000; i++) {
    const g = gen(i, st); if (!g) continue; n++; byKind[g.kind] = (byKind[g.kind] || 0) + 1;
    const hit = solve(g.t);
    assert.deepEqual(hit, [g.t.answerIdx], g.kind + ' ' + JSON.stringify(g.t.cue) + g.t.options);
    assert.equal(new Set(g.t.options).size, 2);
    assert.ok(T.twinsOf(st, C, g.kind, T.idOf(g.kind, g.a), { all: true }).some((x) => x.id === T.idOf(g.kind, g.b)));
  }
  assert.ok(n > 6000 && byKind.kana > 1000 && byKind.kanji > 500 && byKind.word > 500, JSON.stringify(byKind));
});
test('pair shortcuts: slot, "more lookalikes" and "most frequent past answer" stay near chance', () => {
  const st = allMet(), deg = (kind, id) => Object.keys(T.index(C)[kind][id] || {}).length;
  let n = 0, slot0 = 0, moreTw = 0, tieSkip = 0, freq = 0, freqN = 0; const past = {};
  for (let i = 0; i < 30000; i++) {
    const g = gen(i, st); if (!g || g.kind === 'word' && g.t.tfacet !== 'form') continue; n++;
    if (g.t.answerIdx === 0) slot0++;
    const d = g.t.optionIds.map((id) => deg(g.kind, id));
    if (d[0] === d[1]) tieSkip++; else { moreTw += (d[0] > d[1] ? 0 : 1) === g.t.answerIdx ? 1 : 0; }
    const c = g.t.optionIds.map((id) => past[id] || 0);
    if (c[0] !== c[1]) { freqN++; freq += (c[0] > c[1] ? 0 : 1) === g.t.answerIdx ? 1 : 0; }
    past[g.t.optionIds[g.t.answerIdx]] = (past[g.t.optionIds[g.t.answerIdx]] || 0) + 1;
  }
  assert.ok(Math.abs(slot0 / n - 0.5) < 0.02, 'slot ' + slot0 / n);
  const dn = n - tieSkip; assert.ok(dn > 1000 && Math.abs(moreTw / dn - 0.5) < 0.06, 'degree responder ' + moreTw / dn + ' over ' + dn);
  assert.ok(Math.abs(freq / freqN - 0.5) < 0.06, 'frequency responder ' + freq / freqN);
});

// ---- streams: truth replayed by a separate implementation ----
function truth(seq, adj) { const seen = new Set(), out = []; for (const e of seq) { out.push(seen.has(e.id) ? 'old' : (adj[e.id] || []).some((t) => seen.has(t)) ? 'similar' : 'new'); seen.add(e.id); } return out; }
test('stream: every declared kind equals the replayed truth; lags honoured; no immediate repeats (10,000 seeds)', () => {
  const st = allMet(); let total = 0, kinds = { old: 0, similar: 0, new: 0 }, lagOk = 0, lagN = 0;
  const pools = {};
  for (const kind of ['kana', 'kanji', 'word']) {
    const ids = (kind === 'kana' ? C.kana.filter((k) => k.kind !== 'small' && k.script === 'k') : kind === 'kanji' ? C.kanji : C.words.slice(0, 160)).map((x) => T.idOf(kind, x));
    const set = new Set(ids), adj = {};
    ids.forEach((id) => { adj[id] = T.twinsOf(st, C, kind, id, { all: true }).map((x) => x.id).filter((x) => set.has(x)); });
    pools[kind] = { ids: ids.filter((id) => adj[id].length), adj, set };
  }
  for (let i = 0; i < 10000; i++) {
    const kind = ['kana', 'kanji', 'word'][i % 3], P = pools[kind], rng = M.rng.make('st' + i), lag = 2 + (i % 8), sim = i % 4;
    const tier = (id) => { const l = P.adj[id].map((x) => ({ id: x, rank: (T.index(C)[kind === 'word' ? 'word' : kind][id] || {})[x] || 0 })).sort((a, b) => a.rank - b.rank); const p = T.tierPick(l, sim); return p ? p.id : null; };
    const seq = M.twins.stream(rng, P.ids, (id) => P.adj[id] || [], tier, 3 * (lag + 1) + 6, lag);
    if (seq.length < 8) continue;
    const tr = truth(seq, P.adj);
    seq.forEach((e, j) => {
      total++; kinds[e.kind]++;
      assert.equal(e.kind, tr[j], kind + ' seed ' + i + ' trial ' + j);
      if (j > 0) assert.notEqual(e.id, seq[j - 1].id);
      if (e.kind !== 'new') { lagN++; assert.ok(Math.abs(e.lag - lag) <= 1 && e.lag === j - 1 - e.refIdx); lagOk++; if (e.kind === 'similar') assert.ok(P.adj[e.id].indexOf(e.ref) >= 0); else assert.equal(e.ref, e.id); }
    });
  }
  assert.ok(total > 60000, 'too few trials ' + total);
  const s = total; assert.ok(kinds.new / s > 0.28 && kinds.similar / s > 0.18 && kinds.old / s > 0.18, JSON.stringify(kinds));
});
test('stream shortcut: "first time I see this item" and "always the middle button" stay below the task', () => {
  // responder that only knows whether the item itself has appeared (no twin knowledge) scores about 1/3 + 1/3 * 1/2 at best on items it has seen
  const st = allMet(), ids = C.kana.filter((k) => k.script === 'k' && k.kind !== 'small').map((k) => k.id), set = new Set(ids), adj = {};
  ids.forEach((id) => { adj[id] = T.twinsOf(st, C, 'kana', id, { all: true }).map((x) => x.id).filter((x) => set.has(x)); });
  const tier = (id) => { const l = T.twinsOf(st, C, 'kana', id, { all: true }).filter((x) => set.has(x.id)); const p = T.tierPick(l, 1); return p ? p.id : null; };
  let n = 0, seenOnly = 0, always = { old: 0, similar: 0, new: 0 };
  for (let i = 0; i < 400; i++) {
    const seq = T.stream(M.rng.make('sh' + i), ids, (id) => adj[id], tier, 21, 4), seen = new Set();
    seq.forEach((e) => { n++; const say = seen.has(e.id) ? 'old' : 'new'; if (say === e.kind) seenOnly++; always[e.kind]++; seen.add(e.id); });
  }
  const best = Math.max(always.old, always.similar, always.new) / n;
  assert.ok(best < 0.42, 'prior ' + best); assert.ok(seenOnly / n < 0.75, 'exact-memory-only ' + seenOnly / n);
});

test('adapt: raises one dimension at a time with a stated reason, speed only after sim and lag moved, steps back below 60%', () => {
  const s = T.newState(); const evs = [];
  for (let i = 0; i < 400; i++) { const e = T.adapt(s, true, i); if (e) evs.push(e); }
  assert.deepEqual(evs.slice(0, 3).map((e) => e.dim), ['sim', 'lag', 'sim']); assert.ok(evs.every((e) => /%/.test(e.reason) && e.dir === 1));
  assert.ok(evs.some((e) => e.dim === 'spd')); assert.equal(s.sim, 3); assert.equal(s.lag, 12); assert.equal(s.spd, 3);
  const before = JSON.stringify([s.sim, s.lag, s.spd]), top = s.stack[s.stack.length - 1]; let down = null;
  for (let i = 0; i < 8; i++) down = T.adapt(s, i % 2 === 0, i) || down;   // 50% < 60%
  assert.ok(down && down.dir === -1 && down.dim === top); assert.notEqual(JSON.stringify([s.sim, s.lag, s.spd]), before);
  const s2 = T.newState(); let any = null; for (let i = 0; i < 40; i++) any = T.adapt(s2, false, i) || any; assert.ok(s2.sim >= 0 && s2.lag >= 2);
  assert.equal(T.deadline(T.newState(), 2000), null); assert.equal(T.deadline({ spd: 2 }, 2000), 3000); assert.equal(T.deadline({ spd: 3 }, 900), 1800);
});

test('inline: 20-30% of eligible core recognition trials, answer one-of-two, ladder untouched', () => {
  const st = allMet(), cands = C.words.filter((w) => w.twins.length).concat(C.kana.filter((k) => k.kind === 'basic' && k.twins.length));
  const env = { state: st, content: C, rng: M.rng.make('inl'), lastSlot: null, metWords: C.words, metKana: C.kana };
  let n = 0, used = 0;
  for (let i = 0; i < 3000; i++) {
    const it = cands[i % cands.length], facet = it.id[0] === 'k' ? 'kana' : ['mean', 'listen', 'form'][i % 3];
    const f = T.inline(env, it, facet, 'choice4', 1); if (!(env.tw && env.tw.n > n)) continue; n = env.tw.n;
    if (f) { used++; assert.equal(f.options.length, 2); assert.equal(f.ex, 'twins'); assert.equal(f.fmt, 'choice2'); assert.equal(f.options[f.answerIdx], f.answer); }
  }
  assert.ok(n > 1500, 'eligible ' + n); const share = used / n; assert.ok(share >= 0.2 && share <= 0.31, 'share ' + share);
  assert.equal(T.inline(env, cands[0], 'mean', 'type', 1), null); assert.equal(T.inline(env, cands[0], 'read', 'choice4', 1), null);
});
test('trials.build: a core trial can turn into a Twins trial for the same key; ladder gets no frontier credit', () => {
  const st = allMet(); let twin = 0, tot = 0;
  const env = { state: st, content: C, rng: M.rng.make('tb'), lastSlot: null, metWords: C.words, metKana: C.kana };
  const ws = C.words.filter((w) => w.twins.length);
  for (let i = 0; i < 400; i++) {
    const w = ws[i % ws.length], b = M.trials.build(env, { key: w.id + '#mean', phase: 'review' });
    tot++; assert.equal(b.trial.key, w.id + '#mean');
    if (b.trial.ex === 'twins') { twin++; assert.equal(b.used.frontier, false); assert.equal(b.trial.fmt, 'choice2'); }
  }
  assert.ok(twin > 0 && twin < tot);
});

test('inline degree bias: "pick the option with more lookalikes" stays near chance on core-forced targets', () => {
  const st = allMet(), env = { state: st, content: C, rng: M.rng.make('deg'), lastSlot: null, metWords: C.words, metKana: C.kana };
  const deg = (kind, id) => Object.keys(T.index(C)[kind][id] || {}).length;
  const cands = C.words.filter((w) => w.twins.length).concat(C.kana.filter((k) => k.kind === 'basic' && k.twins.length));
  let n = 0, hit = 0;
  for (let i = 0; i < 20000 && n < 3000; i++) {
    const it = cands[i % cands.length], kana = it.id[0] === 'k', f = T.inline(env, it, kana ? 'kana' : 'mean', 'choice4', 1); if (!f) continue;
    const d = f.optionIds.map((id) => deg(f.kind, id)); if (d[0] === d[1]) continue; n++; if ((d[0] > d[1] ? 0 : 1) === f.answerIdx) hit++;
  }
  assert.ok(n > 800, 'n ' + n); assert.ok(Math.abs(hit / n - 0.5) < 0.08, 'degree responder on inline ' + hit / n);
});

function runSeg(ctx, budget, answer) {
  const seg = M.plan.segments.twins.create(ctx, budget), out = []; let t = 0;
  for (let i = 0, tr; (tr = seg.next(t, t)) && i < 300; i++) { tr.id = 'x-' + i; out.push(tr); seg.record({ id: tr.id, correct: answer(tr), at: t }); t += 3000; }
  return { seg, out };
}
test('segment registered; ineligible without met lookalikes, eligible with them', () => {
  assert.ok(M.plan.segments.twins && M.plan.segments.twins.role === 'module');
  assert.equal(M.plan.segments.twins.eligible({ state: { items: {}, profile: {} }, content: C }), 0);
  assert.equal(M.plan.segments.twins.eligible({ state: allMet(), content: C }), 1);
});
test('segment: blocks of pair and old/similar/new trials, every trial answerable, stops near the budget, adapts and says why', () => {
  const st = allMet(), ctx = { state: st, content: C, rng: M.rng.make('seg'), mode: 'guided' };
  const { seg, out } = runSeg(ctx, 240000, () => true);
  const kinds = new Set(out.map((t) => t.tw)); assert.ok(kinds.has('pair') && kinds.has('osn'));
  assert.ok(out.length >= 40 && out.length < 120, 'n ' + out.length);
  out.filter((t) => t.tw === 'pair').forEach((t) => { if (t.kind !== 'word' || t.tfacet === 'form') assert.deepEqual(solve(t), [t.answerIdx]); });
  out.filter((t) => t.tw === 'osn').forEach((t) => assert.ok(['old', 'similar', 'new'].indexOf(t.answer) >= 0 && t.label));
  const s = seg.summary(); assert.equal(s.n, out.length); assert.equal(s.correct, out.length); assert.ok(s.lines.some((l) => /^Changed: .*%/.test(l)), JSON.stringify(s.lines));
  assert.ok(st.profile.twins.sim >= 1 && st.profile.twins.n === out.length);
});
test('segment with fixed scope: identical for two devices, no player records written', () => {
  const fx = { seed: 's1', tier: 2, week: 7 };
  const a = runSeg({ state: allMet(), content: C, rng: M.rng.make('A'), fixed: fx }, 120000, () => false), stB = { items: {}, profile: {}, log: [] };
  const b = runSeg({ state: stB, content: C, rng: M.rng.make('B'), fixed: fx }, 120000, () => true);
  const sig = (o) => JSON.stringify(o.out.map((t) => [t.tw, t.kind, t.itemId, t.answer, t.options, t.cue || null]));
  assert.equal(sig(a), sig(b)); assert.ok(a.out.length > 20); assert.equal(stB.profile.twins, undefined);
  const c = runSeg({ state: stB, content: C, rng: M.rng.make('C'), fixed: { seed: 's2', tier: 2, week: 7 } }, 120000, () => true); assert.notEqual(sig(c), sig(a));
});
