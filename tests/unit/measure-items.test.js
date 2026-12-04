// Probe items (PLAN §8): every generator is checked by an independent solver (exactly one right answer, ≥ 10,000 seeds),
// shortcut responders stay near chance, and alternate forms are equated (simulated observers vary no more across forms
// than across repeated runs of one form). The solvers below share no code with src/engine/{glyphs,lures,probe-tasks}.js.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/actr.js', 'src/engine/glyphs.js', 'src/engine/lures.js', 'src/engine/probe-tasks.js']) load(f);
for (const c of ['meta', 'kana', 'words', 'probe']) load('src/content/' + c + '.js');
const G = M.glyphs, L = M.lures, T = M.probeTasks, R = (s) => M.rng.make(String(s));
const SEEDS = 10000;

// ---- independent glyph solver: edges from the key, lattice by hand ----
const LAT = []; for (let i = 0; i < 9; i++) LAT.push([i % 3, Math.floor(i / 3)]);
const EDGE = []; for (let a = 0; a < 9; a++) for (let b = a + 1; b < 9; b++) if (Math.max(Math.abs(LAT[a][0] - LAT[b][0]), Math.abs(LAT[a][1] - LAT[b][1])) === 1) EDGE.push([a, b]);
function gParse(k) { const [e, r] = k.split('|'); return { e: e.split('.').map(Number), r: +r }; }
function gCheck(k) {
  const g = gParse(k), pts = new Set();
  g.e.forEach((i) => { pts.add(EDGE[i][0]); pts.add(EDGE[i][1]); });
  const adj = {}; g.e.forEach((i) => { const [a, b] = EDGE[i]; (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a); });
  const start = [...pts][0], seen = new Set([start]), st = [start];
  while (st.length) { const p = st.pop(); for (const q of adj[p] || []) if (!seen.has(q)) { seen.add(q); st.push(q); } }
  const dirs = new Set(g.e.map((i) => { const [a, b] = EDGE[i]; return LAT[a][0] === LAT[b][0] ? 'v' : LAT[a][1] === LAT[b][1] ? 'h' : 'd'; }));
  return g.e.length >= 3 && g.e.length <= 5 && new Set(g.e).size === g.e.length && seen.size === pts.size && pts.has(g.r) && dirs.has('d') && (dirs.has('h') || dirs.has('v'));
}
function gDist(a, b) { const A = gParse(a), B = gParse(b); let d = A.r === B.r ? 0 : 1; for (const x of A.e) if (B.e.indexOf(x) < 0) d++; for (const x of B.e) if (A.e.indexOf(x) < 0) d++; return d; }
const SYMS = [(x, y) => [x, y], (x, y) => [2 - y, x], (x, y) => [2 - x, 2 - y], (x, y) => [y, 2 - x], (x, y) => [2 - x, y], (x, y) => [x, 2 - y], (x, y) => [y, x], (x, y) => [2 - y, 2 - x]];
function gMap(k, f) {
  const g = gParse(k), mp = (p) => { const q = f(LAT[p][0], LAT[p][1]); return q[1] * 3 + q[0]; };
  const e = g.e.map((i) => { const a = mp(EDGE[i][0]), b = mp(EDGE[i][1]); return EDGE.findIndex((x) => (x[0] === Math.min(a, b) && x[1] === Math.max(a, b))); }).sort((x, y) => x - y);
  return e.join('.') + '|' + mp(g.r);
}
const gSymDist = (a, b) => Math.min(...SYMS.map((f) => gDist(a, gMap(b, f))));

test('glyphs: 10,000 seeds give valid ring-and-dot figures (never a script: one ring node each)', () => {
  let bad = 0;
  for (let s = 0; s < SEEDS; s++) { const k = G.key(G.make(R('g' + s))); if (!gCheck(k)) bad++; }
  assert.equal(bad, 0);
});
test('glyph sets (M1 forms): six glyphs, pairwise distance ≥ 3 and no rotation or mirror twins, 10,000 seeds', () => {
  let bad = 0;
  for (let s = 0; s < SEEDS; s++) {
    const ks = G.set(R('set' + s), 6).map(G.key);
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) if (gDist(ks[i], ks[j]) < 3 || gSymDist(ks[i], ks[j]) < 2) bad++;
  }
  assert.equal(bad, 0);
});

// ---- independent M2 solver: the answer from the images alone ----
const WT = { b: 3, pt: 3, h: 3, c: 2, s: 2, hd: 2, o: 2, e: 2, a: 1, pn: 1, tl: 1, m: 1 };
const oDist = (a, b) => Object.keys(WT).reduce((s, k) => s + (a[k] === b[k] ? 0 : WT[k]), 0);
function m2Solve(objs) {
  return objs.map((d, i) => {
    const prev = objs.slice(0, i), ds = prev.map((x) => oDist(d, x));
    // every earlier object is either the same image, a near one (≤ 8: at most one), or far (≥ 11); nothing in between
    const mid = ds.some((x) => x > 8 && x < 11), near = ds.filter((x) => x > 0 && x <= 8);
    if (ds.some((x) => x === 0)) return { ans: 'old', amb: mid || near.length > 0 };
    if (near.length) return { ans: 'lure', lv: near[0] <= 1 ? 1 : near[0] <= 2 ? 2 : near[0] <= 4 ? 3 : near[0] <= 6 ? 4 : 5, amb: mid || near.length > 1 };
    return { ans: 'new', amb: mid };
  });
}
test('M2 forms: 10,000 seeds, each trial has exactly one right answer (old / similar / new) and the stated lure level', () => {
  let bad = 0, amb = 0, drawSame = 0;
  for (let s = 0; s < SEEDS; s++) {
    const f = L.m2Form(R('m2' + s)), sol = m2Solve(f.map((t) => t.d));
    f.forEach((t, i) => {
      if (sol[i].ans !== t.type || (t.type === 'lure' && sol[i].lv !== t.lv)) bad++;
      if (sol[i].amb) amb++;
      if (t.type === 'lure' && s < 500 && L.sig(t.d) === L.sig(f.find((x) => x.base === t.base && x.type === 'new').d)) drawSame++;
    });
  }
  assert.equal(bad, 0, 'wrong answers'); assert.equal(amb, 0, 'ambiguous trials'); assert.equal(drawSame, 0, 'lures drawn like their base');
});
test('M2 structure: 30 new, 10 old, 20 lures (4 per level), lags 4/9/17, never the same arrangement twice in 200 forms', () => {
  const seen = new Set();
  for (let s = 0; s < 200; s++) {
    const tpl = L.m2Template(s), c = { new: 0, old: 0, lure: 0 }, lv = [0, 0, 0, 0, 0, 0];
    tpl.forEach((x) => { c[x.type]++; if (x.type === 'lure') lv[x.lv]++; assert.ok([4, 9, 17].includes(x.lag)); });
    assert.deepEqual(c, { new: 30, old: 10, lure: 20 }); assert.deepEqual(lv.slice(1), [4, 4, 4, 4, 4]);
    seen.add(tpl.map((x) => x.type[0] + (x.lv || '')).join(''));
  }
  assert.ok(seen.size >= 195);
});
// memoryless responders: LDI and REC stay at 0 whatever they do (they cannot tell lures from new images)
test('M2 shortcuts: memoryless responders (constant, random, by features of the current image, by position) score LDI ≈ 0', () => {
  const forms = []; for (let s = 0; s < 300; s++) forms.push(L.m2Form(R('sc' + s)));
  // a feature-frequency responder trained on half the forms: P(type | features of this image alone)
  const tab = {};
  forms.slice(0, 150).forEach((f) => f.forEach((t) => { for (const k of ['b', 'pt', 'h', 'c', 's']) { const key = k + t.d[k]; (tab[key] = tab[key] || { old: 0, lure: 0, new: 0 })[t.type]++; } }));
  const byFeat = (t) => { const sc = { old: 0, lure: 0, new: 0 }; for (const k of ['b', 'pt', 'h', 'c', 's']) { const x = tab[k + t.d[k]]; for (const y in sc) sc[y] += Math.log((x[y] + 1) / (x.old + x.lure + x.new + 3)); } return sc.lure > sc.new ? 1 : sc.old > sc.new ? 0 : 2; };
  const rs = { const: () => 1, random: (t, i, r) => r.int(3), feat: byFeat, pos: (t, i) => (i < 4 ? 2 : i % 3) };
  for (const name in rs) {
    const ld = [];
    forms.slice(150).forEach((f, j) => { const r = R('resp' + j), sc = T.m2.score({ trials: f }, f.map((t, i) => [i, rs[name](t, i, r), 900])); ld.push(sc.ldi); });
    const m = M.util.mean(ld);
    assert.ok(Math.abs(m) < 0.04, name + ' LDI ' + m.toFixed(3));
  }
});
test('M2 forms are equated: a noisy feature-memory observer varies no more across forms than across repeats of one form', () => {
  // observer: keeps each seen image with each feature remembered at p = .8; calls old if all remembered features match,
  // similar if ≥ 70 % match, else new
  function observe(f, r) {
    const mem = [];
    return f.map((t, i) => {
      let best = 0, exact = false;
      for (const m of mem) { let k = 0, same = 0; for (const key in WT) { if (m[key] === undefined) continue; k++; if (m[key] === t.d[key]) same++; } const sim = k ? same / k : 0; if (sim === 1) exact = true; best = Math.max(best, sim); }
      const rem = {}; for (const key in WT) if (r.next() < 0.8) rem[key] = t.d[key];
      mem.push(rem);
      return [i, exact ? 0 : best >= 0.7 ? 1 : 2, 900];
    });
  }
  const across = [], within = [], f0 = L.m2Form(R('eq0'));
  for (let s = 0; s < 200; s++) { const f = L.m2Form(R('eq' + (s + 1))); across.push(T.m2.score({ trials: f }, observe(f, R('o' + s))).ldi); within.push(T.m2.score({ trials: f0 }, observe(f0, R('w' + s))).ldi); }
  const sa = M.util.sd(across), sw = M.util.sd(within);
  assert.ok(Math.abs(M.util.mean(across) - M.util.mean(within)) < 0.05, 'means ' + M.util.mean(across) + ' vs ' + M.util.mean(within));
  assert.ok(sa < sw * 1.35, 'across-form SD ' + sa.toFixed(3) + ' vs within-form ' + sw.toFixed(3));
});

// ---- N2 ----
const sets = [...new Set(M.content.probeWords.map((w) => w.set))];
test('N2: every set has 12 words whose glosses never accept one another in typed recall (scored against the whole set)', () => {
  for (const s of sets) {
    const f = T.n2.form(M.content, s), gl = f.words.map((w) => w.gloss);
    assert.equal(f.words.length, 12);
    for (const a of f.words) for (const b of f.words) assert.equal(T.checkRecall(a.gloss, b.gloss, gl).ok, a === b ? 1 : 0, a.gloss + ' / ' + b.gloss);
  }
});
test('N2: 10,000 seeds, recognition items have one option equal to the word\'s gloss, answer slots balanced; study runs three passes', () => {
  let bad = 0; const slotN = [0, 0, 0, 0];
  for (let s = 0; s < SEEDS; s++) {
    const f = T.n2.form(M.content, sets[s % sets.length]), t = T.n2.test(f, R('n2' + s)), gl = f.words.map((w) => w.gloss);
    for (const it of t.recog) {
      const hits = it.options.filter((o) => o === gl[it.w]).length;
      if (hits !== 1 || new Set(it.options).size !== 4 || it.options[it.answerIdx] !== gl[it.w] || it.options.some((o) => gl.indexOf(o) < 0)) bad++;
      slotN[it.answerIdx]++;
    }
    if (s < 2000) { const seq = T.n2.studySeq(f, R('st' + s)); if (seq.length !== 36 || seq.some((x, i) => i && x === seq[i - 1])) bad++; }
  }
  assert.equal(bad, 0);
  slotN.forEach((n) => assert.equal(n, SEEDS * 3));
});
test('typed recall: close spellings and the head noun count, other words do not', () => {
  assert.ok(T.matches('turtel', 'turtle')); assert.ok(T.matches('Crackers', 'rice cracker')); assert.ok(T.matches('wolves', 'wolf'));
  assert.ok(!T.matches('rice', 'rice cracker')); assert.ok(!T.matches('cat', 'hat'));
  assert.deepEqual(T.checkRecall('comb', 'broom', ['turtle', 'comb', 'broom']), { ok: 0, intrusion: 1 });
  assert.deepEqual(T.checkRecall('snail', 'nail', ['nail', 'snail', 'frost']), { ok: 0, intrusion: 1 });
  assert.equal(T.checkRecall('nial', 'nail', ['nail', 'snail', 'frost']).ok, 1);
});

// ---- M1 ----
test('M1: 10,000 forms, six distinct glyphs paired with six distinct nouns that are not glosses of training or probe words', () => {
  const nouns = T.nouns(M.content), gl = new Set();
  M.content.words.forEach((w) => w.gloss.forEach((g) => gl.add(g.toLowerCase())));
  M.content.probeWords.forEach((w) => gl.add(w.gloss.toLowerCase()));
  assert.ok(nouns.length >= 120, nouns.length + ' nouns');
  nouns.forEach((n) => assert.ok(!gl.has(n), n));
  let bad = 0;
  for (let s = 0; s < SEEDS; s++) {
    const f = T.m1.form(R('m1' + s), M.content, 1 + (s % 20), nouns), ks = f.pairs.map((p) => p.g), ms = f.pairs.map((p) => p.m);
    if (new Set(ms).size !== 6 || ks.some((k, i) => ks.some((k2, j) => j > i && gDist(k, k2) < 3))) bad++;
    if (s < 2000) for (const it of T.m1.test(f, R('t' + s))) if (it.options.filter((o) => o === ms[it.w]).length !== 1 || it.options[it.answerIdx] !== ms[it.w]) bad++;
  }
  assert.equal(bad, 0);
});
test('M1 learning: α from the latency schedule orders simulated learners by their true forgetting rate', () => {
  const nouns = T.nouns(M.content), est = {};
  for (const rho of [0.2, 0.35, 0.5]) {
    const al = [];
    for (let s = 0; s < 30; s++) {
      const r = R('lr' + rho + s), f = T.m1.form(r, M.content, 1, nouns), Lr = T.m1.learner(f, r), mem = f.pairs.map(() => []), tr = [];
      for (let t = 0; t < 100;) {
        const x = Lr.next(t); let ok = true, rt = null;
        if (x.kind === 'test') { const a = mem[x.i].reduce((q, tt) => q + Math.pow(Math.max(0.5, t - tt), -rho), 0), m = Math.log(a), p = 1 / (1 + Math.exp((-0.8 - m) / 0.3)); ok = r.next() < p + (1 - p) * 0.25; rt = 1.0 + Math.exp(-m) * 0.9 + r.next() * 0.4; }
        mem[x.i].push(t); Lr.record(x.i, x.kind, ok, rt, t); tr.push([x.i, x.kind === 'test' ? 1 : 0, ok ? 1 : 0, rt == null ? null : rt * 1000, t * 1000]);
        t += x.kind === 'study' ? 3.2 : rt + 0.4;
      }
      const a = T.m1.alpha(f, tr).alpha; if (a != null) al.push(a);
    }
    est[rho] = M.util.mean(al);
  }
  assert.ok(est[0.2] < est[0.35] && est[0.35] < est[0.5], JSON.stringify(est));
});

// ---- choice shortcuts (N2 recognition, M1 test, F1 retrospective check) ----
// (no feedback is shown inside a probe block, so a player cannot count right answers per slot; own-pick habits are
// constant responders)
test('choice items: middle, first, last, longest, shortest and odd-one-out responders stay near chance', () => {
  const items = [];
  for (let s = 0; s < 3000; s++) {
    const f = T.n2.form(M.content, sets[s % sets.length]); T.n2.test(f, R('cs' + s)).recog.forEach((x) => items.push(x));
    const g = T.m1.form(R('cm' + s), M.content, 1 + (s % 20)); T.m1.test(g, R('ct' + s)).forEach((x) => items.push(x));
  }
  const rs = {
    middle: () => 1, first: () => 0, last: () => 3,
    longest: (it) => it.options.reduce((b, o, i) => (o.length > it.options[b].length ? i : b), 0),
    shortest: (it) => it.options.reduce((b, o, i) => (o.length < it.options[b].length ? i : b), 0),
    oddOne: (it) => { const sc = it.options.map((o) => it.options.reduce((s, p) => s + (p === o ? 0 : T.edit(o, p)), 0)); return sc.indexOf(Math.max(...sc)); }
  };
  for (const name in rs) {
    let ok = 0;
    for (const it of items) if (rs[name](it) === it.answerIdx) ok++;
    const acc = ok / items.length;
    assert.ok(acc > 0.2 && acc < 0.31, name + ' ' + acc.toFixed(3));
  }
});

// ---- F1 ----
test('F1: 10,000 forms, same/different and cue presence agree with a solver; 4 cues in the watched block, spaced; retro has one cue', () => {
  let bad = 0;
  for (let s = 0; s < SEEDS; s++) {
    const f = T.f1.form(R('f1' + s));
    const chk = (pairs, cues) => pairs.forEach((p, i) => {
      const same = p.a === p.b, isCue = p.a === f.cue || p.b === f.cue;
      if ((same ? 1 : 0) !== p.same || (isCue ? 1 : 0) !== p.cue) bad++;
      if (!isCue && (gDist(p.a, f.cue) < 3 || gDist(p.b, f.cue) < 3)) bad++;
      if (!same && gDist(p.a, p.b) < 2) bad++;
      if (isCue) cues.push(i);
    });
    const c0 = [], c1 = [];
    chk(f.base, c0); chk(f.pm, c1);
    if (c0.length || c1.length !== 4 || c1[0] < 4 || c1.some((x, i) => i && x - c1[i - 1] < 3)) bad++;
    if (f.retro.options.filter((o) => o === f.cue).length !== 1 || f.retro.options[f.retro.answerIdx] !== f.cue) bad++;
    if (Math.abs(f.pm.filter((p) => p.same).length - 12) > 2) bad++;
  }
  assert.equal(bad, 0);
});
test('F1 scoring: taps during a cue trial are hits, early taps on the next trial are late hits, other taps are false alarms', () => {
  const f = T.f1.form(R('fs')), cues = f.pm.map((p, i) => (p.cue ? i : -1)).filter((i) => i >= 0);
  const base = f.base.map((p, i) => [i, p.same ? 0 : 1, 800]), pm = f.pm.map((p, i) => [i, p.same ? 0 : 1, 900]);
  const taps = [[cues[0], 400], [cues[1] + 1, 600], [0, 300]];
  const sc = T.f1.score(f, base, pm, taps, f.retro.answerIdx);
  assert.equal(sc.hits, 1); assert.equal(sc.late, 1); assert.equal(sc.fa, 1); assert.equal(sc.hit, 0.5); assert.equal(sc.retro, 1); assert.equal(sc.cost, 100);
  const all = T.f1.score(f, base, pm, f.pm.map((p, i) => [i, 200]), null);
  assert.equal(all.hit, 1); assert.ok(all.fa >= 15, 'tap-always responder gets caught by false alarms');
});

// ---- F2 ----
test('F2: 10,000 forms, four distinct cells and four clearly different objects per map; memoryless responders score at chance', () => {
  let bad = 0; const errs = { random: [], center: [] };
  for (let s = 0; s < SEEDS; s++) {
    const f = T.f2.form(R('f2' + s));
    for (const mp of f.maps) {
      if (new Set(mp.cells).size !== 4 || mp.cells.some((c) => c < 0 || c > 24)) bad++;
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (oDist(mp.objs[i], mp.objs[j]) < 11) bad++;
      if (new Set(mp.ask).size !== 4) bad++;
    }
    if (s < 2000) {
      const r = R('rr' + s);
      errs.random.push(T.f2.score(f, f.maps.map((mp) => mp.ask.map((o) => [o, r.int(25), 1000]))).hit);
      errs.center.push(T.f2.score(f, f.maps.map((mp) => mp.ask.map((o) => [o, 12, 1000]))).hit);
    }
  }
  assert.equal(bad, 0);
  for (const k in errs) assert.ok(Math.abs(M.util.mean(errs[k]) - 1 / 25) < 0.012, k + ' ' + M.util.mean(errs[k]));
});
