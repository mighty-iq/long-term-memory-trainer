// The Shelf, memory side (src/engine/shelf.js): the hold-out, rotation of forms (no repeat in the first five, about 10 %
// never seen later), the organic rule, honest rewards (self-grades write no success row, flags retire one wording),
// set-aside ideas never shown before their checks, memory checks at 7 and 28 days, the plateau step, and a long run of
// the segment over the starter shelf. Counts come from the content and the params, never from literals.
load('src/core/util.js'); load('src/core/rng.js'); load('src/engine/fsrs.js'); load('src/engine/actr.js');
load('src/engine/shelf-forms.js'); load('src/engine/shelf.js'); load('src/content/starter-shelf.js');
const F = M.shelfForms, S = M.shelf, DAY = 86400000, T0 = Date.UTC(2026, 11, 1, 8);
const docs = () => M.starterShelf.map(F.fromStarter);
function fresh(list) {
  const state = { items: {}, log: [], sessions: [], profile: {}, game: {}, mat: { docs: {} } }, map = {};
  for (const d of list) { map[d.id] = d; S.add(state, d, T0); }
  return { state, map };
}
// A simple responder: right with probability p (choice a bit more often), ticks half the list, says "yes" to itself.
function play(state, map, now, rng, p, log) {
  const seg = S.createSegment({ state, now, tz: 0, rng: M.rng.make('seg' + now), retention: 0.85, shelfDocs: map }, 600000);
  if (!seg) return [];
  const out = [];
  let ms = 0;
  for (let k = 0; k < 200; k++) {
    const t = seg.next(now + ms, ms);
    if (!t) break;
    t.id = 's' + now + '-' + k;
    const right = rng.next() < (t.fmt === 'choice' ? p + 0.1 : p);
    if (t.step === 'tick') t.out = { got: t.ideas.filter((x, j) => j % 2 === 0).map((x) => x.id) };
    if (t.fmt === 'recall') t.out = { found: t.ideas.slice(0, 1).map((x) => x.id), ticked: t.ideas.map((x) => x.id) };
    if (t.fmt === 'self') t.out = { self: 'yes' };
    if (t.step === 'guess') t.out = { ok: right };
    const res = { id: t.id, at: now + ms, correct: t.fmt === 'study' ? true : right, rtMs: 5000 };
    seg.record(res);
    if (log) state.log.push({ id: t.id, ex: t.ex, fmt: t.fmt, key: t.key, fac: t.facet, correct: res.correct, at: res.at, ns: t.fmt === 'study' || t.skipFeedback ? 1 : undefined });
    out.push(t);
    ms += t.fmt === 'study' ? 30000 : 12000;
  }
  state.sessions.push({ id: 'x' + now, end: now + ms });
  return out;
}

test('hold-out: one in four fact or definition ideas with two gap words, fixed by the document; twins by the same rule (S8)', () => {
  for (const d of docs()) {
    const s = S.sample(d), cand = d.ideas.filter((x) => (x.kind === 'fact' || x.kind === 'definition') && x.forms.terms.length >= 2);
    assert.equal(s.held.length, cand.length >= S.params.holdEvery ? Math.round(cand.length / S.params.holdEvery) : 0, d.id);
    assert.ok(s.held.every((id) => d.ideas.find((x) => x.id === id).kind !== 'step'), 'never a step');
    assert.ok(s.held.every((id) => d.ideas.find((x) => x.id === id).forms.terms.length >= 2), 'held: two gap words, as twins');
    assert.equal(s.twins.length, Math.min(s.held.length, cand.filter((x) => s.held.indexOf(x.id) < 0).length));
    assert.ok(s.twins.every((id) => s.held.indexOf(id) < 0 && d.ideas.find((x) => x.id === id).forms.terms.length >= 2));
    assert.deepEqual(S.sample(F.fromStarter(M.starterShelf.find((x) => x.id === d.id))), s, 'the same sample every time');
  }
});

test('rotation: no wording repeats in an idea’s first five reviews; three forms early; the kept-back form stays unseen', () => {
  const d = docs().find((x) => x.id === 'st-sky'), rng = M.rng.make('rot');
  for (const idea of d.ideas) {
    const av = F.available(idea, d, {});
    if (av.length < S.params.firstFive + 1) continue;
    const rec = S.newRec(T0), res = S.reserveForm(idea, av);
    for (let k = 0; k < S.params.firstFive; k++) {
      const p = S.pick(rec, idea, av, rng.fork(idea.id + k), 1.5);
      assert.ok(rec.wd ? rec.wd.indexOf(p.wid) < 0 : true, 'repeat ' + p.wid);
      assert.notEqual(F.formOf(p.wid), res, 'kept-back form used early');
      rec.wd = (rec.wd || []).concat([p.wid]); rec.fs = Array.from(new Set((rec.fs ? rec.fs.split(' ') : []).concat([F.formOf(p.wid)]))).join(' ');
    }
    assert.ok(new Set(rec.wd.map(F.formOf)).size >= Math.min(3, new Set(av.filter((w) => F.formOf(w) !== res && F.formOf(w) !== 'rc').map(F.formOf)).size), idea.id + ' forms ' + rec.wd);
  }
});

test('rotation: about one review in ten after the first five meets a form never seen', () => {
  const d = docs().find((x) => x.id === 'st-sky'), idea = d.ideas[2], av = F.available(idea, d, {}), rng = M.rng.make('nov');
  const rec = S.newRec(T0);
  const cr = av.filter((w) => /^(cz|rg)/.test(w));
  rec.wd = cr.concat(cr).slice(0, S.params.firstFive + 1); rec.fs = 'cz rg';
  let nov = 0;
  const N = 4000;
  for (let k = 0; k < N; k++) if (S.pick(rec, idea, av, rng.fork('n' + k), 1.5).novel) nov++;
  assert.ok(Math.abs(nov / N - S.params.novelShare) < 0.02, 'share ' + nov / N);
});

test('organic: hint-free in three forms, the last after a week, one form never seen before, no miss since', () => {
  const ok = { succ: [[T0, 1, 'rg', null, 0], [T0 + 3 * DAY, 3, 'cz', null, 0], [T0 + 12 * DAY, 9, 'nx*', null, 0]], ctxOk: ['rg', 'cz', 'nx'] };
  assert.equal(S.organic(ok).organic, true);
  assert.equal(S.organic(Object.assign({}, ok, { miss: T0 + 13 * DAY })).organic, false);
  assert.equal(S.organic({ succ: ok.succ.map((s) => s.slice(0, 2).concat([s[2].replace('*', ''), null, 0])), ctxOk: ok.ctxOk }).organic, false, 'needs a never-seen form');
  assert.equal(S.organic({ succ: [ok.succ[0], ok.succ[1], [T0 + 12 * DAY, 9, 'cz*', null, 1]], ctxOk: ok.ctxOk }).organic, false, 'a hint spoils it');
  assert.equal(S.organic({ succ: [ok.succ[0], ok.succ[1], [T0 + 6 * DAY, 3, 'nx*', null, 0]], ctxOk: ok.ctxOk }).organic, false, 'the last gap must be a week');
  assert.equal(S.organic({ succ: [ok.succ[0], [T0 + 12 * DAY, 9, 'rg*', null, 0], ok.succ[2]], ctxOk: ['rg', 'nx'] }).organic, false, 'three forms');
});

test('honest rewards: a self-grade moves the schedule but writes no success row; flags are free and reversible', () => {
  const rec = S.newRec(T0);
  S.selfGraded(rec, 'yes', 'ak:0', 'ak', T0 + DAY, 0);
  assert.ok(rec.fsrs && rec.fsrs.reps === 1);
  assert.equal(rec.succ.length, 0);
  S.overt(rec, { form: 'cz', wid: 'cz:0' }, { correct: true, rtMs: 3000 }, T0 + 3 * DAY, 0);
  assert.equal(rec.succ.length, 1, 'an overt answer confirms it');
  const { state, map } = fresh(docs());
  const d = map['st-fridge'], k = S.key(d.id, d.ideas[0]);
  state.items[k] = S.newRec(T0);
  const before = JSON.stringify(state.game);
  assert.equal(S.flag(state, k, 'cz:0', true, T0), true);
  assert.equal(S.flagged(state, k, 'cz:0'), true);
  const e = S.env(state, map);
  const ctx = { visible: (x) => e.visible(d, x), flagged: new Set(state.items[k].fl) };
  assert.equal(F.available(d.ideas[0], d, ctx).indexOf('cz:0'), -1);
  assert.ok(F.available(d.ideas[0], d, ctx).length > 0, 'the idea stays');
  S.flag(state, k, 'cz:0', false, T0 + 1);
  assert.equal(S.flagged(state, k, 'cz:0'), false);
  assert.equal(JSON.stringify(state.game), before, 'no points either way');
});

test('set-aside ideas: never guessed, ticked, quoted, used as cues, answers or lures before their checks', () => {
  const { state, map } = fresh(docs());
  const d = map['st-tardigrade'], held = S.sample(d).held;
  assert.ok(held.length > 0);
  const heldTexts = d.ideas.filter((x) => held.indexOf(x.id) >= 0).map((x) => x.text);
  const heldTerms = d.ideas.filter((x) => held.indexOf(x.id) >= 0).flatMap((x) => x.forms.terms.map((t) => t.t));
  const rng = M.rng.make('held');
  const trials = [];
  for (let day = 0; day < 6; day++) trials.push(...play(state, { [d.id]: d }, T0 + day * DAY, rng.fork('d' + day), 0.8));
  assert.ok(trials.some((t) => t.step === 'read'));
  for (const t of trials) {
    if (t.step === 'read') continue; // the section itself is read once, set-aside ideas included
    const blob = JSON.stringify([t.stem, t.cue, t.options, t.quote, t.ideas, t.steps, t.text, t.answer]);
    for (const x of heldTexts) assert.ok(blob.indexOf(x) < 0, (t.step || t.wid) + ' shows a set-aside idea');
    if (t.options) for (const o of t.options) assert.ok(heldTerms.indexOf(o) < 0 || t.answer === o, 'lure from a set-aside idea: ' + o);
    if (t.key) assert.ok(held.indexOf(S.parse(t.key).ideaId) < 0, 'a set-aside idea was reviewed');
  }
  assert.ok(S.visibleText(state, d, 's1').indexOf(heldTexts[0]) < 0);
});

test('memory checks at 7 and 28 days with the kept gap; twins never train on it; set-aside ideas join training after day 28', () => {
  const { state, map } = fresh(docs());
  const d = map['st-roads'], s = S.sample(d), rng = M.rng.make('chk');
  const all = [];
  for (let day = 0; day <= 30; day++) all.push(...play(state, { [d.id]: d }, T0 + day * DAY, rng.fork('d' + day), 0.8).map((t) => Object.assign(t, { day })));
  const probes = all.filter((t) => t.probe);
  const ids = (dd) => probes.filter((t) => t.probe === dd).map((t) => S.parse(t.key).ideaId).sort();
  assert.deepEqual(ids(7), s.held.concat(s.twins).sort());
  assert.deepEqual(ids(28), s.held.concat(s.twins).sort());
  assert.ok(probes.every((t) => t.wid === 'cz:0' && t.noHint && t.fmt === 'type'));
  assert.ok(probes.filter((t) => t.probe === 7).every((t) => t.day >= 7 && t.day < 28));
  for (const t of all) if (!t.probe && t.key && s.twins.indexOf(S.parse(t.key).ideaId) >= 0 && t.day < 28) assert.ok(!/^(cz|rg):0$/.test(t.wid), 'twin trained on its kept gap: ' + t.wid);
  for (const id of s.held) {
    const r = state.items[S.key(d.id, d.ideas.find((x) => x.id === id))];
    assert.ok(r.ho.p7 && r.ho.p28 && r.fsrs, id + ' joined training');
  }
  const b = S.book(state, d, T0 + 30 * DAY, 0);
  assert.equal(b.checks[7].h[1], s.held.length);
  assert.equal(b.checks[7].t[1], s.twins.length);
});

test('learn all of this one: nothing is set aside, no checks', () => {
  const { state, map } = fresh(docs());
  const d = map['st-octopus'];
  S.setLearnAll(state, d.id, true, T0);
  const trials = [];
  for (let day = 0; day <= 8; day++) trials.push(...play(state, { [d.id]: d }, T0 + day * DAY, M.rng.make('la' + day), 0.8));
  const tick = trials.find((t) => t.step === 'tick');
  assert.equal(tick.ideas.length, d.ideas.filter((x) => x.kind !== 'exact').length);
  assert.equal(trials.filter((t) => t.probe).length, 0);
});

test('plateau: an idea missed in two kinds of question gets its part of the text first, with the reason', () => {
  const { state, map } = fresh(docs());
  const d = map['st-sky'], idea = d.ideas[1], k = S.key(d.id, idea);
  const rec = state.items[k] = S.newRec(T0);
  rec.fsrs = M.fsrs.review(null, 3, T0);
  S.recordTrial(state, S.env(state, map), { key: k, form: 'cz', wid: 'cz:0', fmt: 'type' }, { correct: false }, {}, T0 + DAY, 0, { tally: { n: 0, ok: 0 }, relearn: [], n: 0 });
  assert.ok(!rec.pl);
  S.recordTrial(state, S.env(state, map), { key: k, form: 'rg', wid: 'rg:1', fmt: 'choice' }, { correct: false }, {}, T0 + DAY + 60000, 0, { tally: { n: 0, ok: 0 }, relearn: [], n: 0 });
  assert.equal(rec.pl.act, 'reread');
  const ts = S.reviewTrials(state, S.env(state, map), { key: k, doc: d, idea, rec }, M.rng.make('pl'), 'review');
  assert.equal(ts[0].step, 'reread');
  assert.equal(ts[0].why, S.PLATEAU.reread);
  assert.ok(ts[1] && ts[1].form);
});

test('a long run over the starter shelf: shapes, no repeats in the first five, never-seen forms later, ideas that stay', () => {
  const { state, map } = fresh(docs());
  const rng = M.rng.make('long');
  const all = [];
  for (let day = 0; day < 75; day++) all.push(...play(state, map, T0 + day * DAY, rng.fork('d' + day), 0.82, true).map((t) => Object.assign(t, { day })));
  const reviews = all.filter((t) => t.ex === 'shelf' && t.wid && !t.probe);
  assert.ok(reviews.length > 150, 'reviews ' + reviews.length);
  for (const t of reviews) {
    if (t.fmt === 'choice') { assert.equal(t.options[t.answerIdx], t.answer); assert.equal(new Set(t.options.map((o) => F.normTerm(o, 'en'))).size, t.options.length); }
    if (t.fmt === 'type') assert.ok(t.stem || t.cue);
    if (t.fmt === 'order') assert.equal(t.steps.length, t.shown.length);
    if (t.fmt === 'recall') assert.ok(t.ideas.length >= 2);
  }
  // records: no wording repeats in the first five, when the idea had at least six wordings during its first reviews
  // (set-aside neighbours hidden, a twin's kept term reserved)
  let checked = 0;
  for (const k of Object.keys(state.items)) {
    const r = state.items[k], hit = S.env(state, map).byKey[k];
    if (!r.wd || r.wd.length < S.params.firstFive || !hit || (r.nw || 0) > r.wd.length) continue; // rec.wd keeps the last 12 only
    const first = r.wd.slice(0, S.params.firstFive).filter((w) => !/^rc/.test(w));
    const smp = S.sample(hit.doc), av = F.available(hit.idea, hit.doc, { visible: (x) => smp.held.indexOf(x.id) < 0, reserved: smp.twins.indexOf(hit.idea.id) >= 0 ? 0 : null });
    if (av.length > S.params.firstFive) { assert.equal(new Set(first).size, first.length, k + ' ' + r.wd); checked++; }
  }
  assert.ok(checked >= 10, "checked " + checked);
  const later = reviews.filter((t) => t.stage === 'review');
  const nov = later.filter((t) => t.novel).length;
  assert.ok(nov > 0 && nov / later.length < 0.2, 'never-seen share ' + nov + '/' + later.length);
  const organic = Object.keys(state.items).filter((k) => S.organic(state.items[k]).organic).length;
  assert.ok(organic > 0, 'some ideas come back by themselves');
  const met = Object.keys(map).every((id) => !S.nextSection(state, map[id]));
  assert.ok(met, 'every starter text was read');
});

test('starter shelf: every choice has one right answer; shortcuts (longest, shortest, middle length, overlap, centre, found least or most often elsewhere in the text) stay near chance; lures fit the gap', () => {
  // fix round 1 (review2-items S1-S4, blind readers): hand lures for every gap word; a responder that knows only the
  // options and the text's word counts must not beat chance by more than 0.1
  const { state, map } = fresh(docs());
  const e = S.env(state, map), rng = M.rng.make('starter');
  const hits = { longest: 0, shortest: 0, middle: 0, overlap: 0, centre: 0, fewest: 0, most: 0 }, n = { all: 0, chance: 0 };
  const share = (vals, f, a) => { const best = f.apply(null, vals), idx = vals.map((v, j) => (v === best ? j : -1)).filter((j) => j >= 0); return idx.indexOf(a) >= 0 ? 1 / idx.length : 0; };
  for (const id of Object.keys(map)) for (const idea of map[id].ideas) {
    const ctx = { visible: () => true, pool: e.pool, procs: e.procs, stepPool: e.stepPool }, count = F.counter(map[id], idea.id, 'en');
    for (const t of idea.forms.terms) assert.ok(idea.forms.lures && (idea.forms.lures[t.t] || []).length >= 3, 'hand lures for ' + id + ' ' + t.t);
    for (const w of F.available(idea, map[id], ctx)) {
      if (!/^(rg|rv:c)/.test(w)) continue;
      for (let s = 0; s < 3; s++) {
        const q = F.make(idea, map[id], w, ctx, rng.fork(id + idea.id + w + s));
        assert.ok(q && q.fmt === 'choice', 'made ' + id + ' ' + w);
        n.all++; n.chance += 1 / q.options.length;
        const a = q.answerIdx, o = q.options;
        assert.equal(o.indexOf(q.answer), a);
        assert.equal(new Set(o.map((x) => F.normTerm(x, 'en'))).size, o.length);
        // lures fit the gap: as many words as the answer, the article before the gap still right, never in the stem
        for (const x of o) assert.equal(x.trim().split(/\s+/).length, q.answer.trim().split(/\s+/).length, 'words ' + id + ' ' + q.answer + ' / ' + x);
        const art = q.stem ? F.articleBefore(q.stem) : '';
        if (art) for (const x of o) assert.equal(F.anEn(x), art === 'an', 'article ' + id + ' ' + art + ' ' + x);
        if (q.stem) for (const x of o) if (x !== q.answer) assert.ok((' ' + F.norm(q.stem) + ' ').indexOf(' ' + F.normTerm(x, 'en') + ' ') < 0, 'lure in stem ' + x);
        const len = o.map((x) => x.length);
        hits.longest += share(len, Math.max, a); hits.shortest += share(len, Math.min, a);
        const mx = Math.max.apply(null, len), mn = Math.min.apply(null, len), mid = len.map((v, j) => (v !== mx && v !== mn ? j : -1)).filter((j) => j >= 0);
        hits.middle += mid.length ? (mid.indexOf(a) >= 0 ? 1 / mid.length : 0) : 1 / o.length;
        hits.overlap += share(o.map((x) => F.dice(x, q.stem || q.cue || '')), Math.max, a);
        hits.centre += share(o.map((x, k) => o.reduce((t, y, j) => t + (j === k ? 0 : F.dice(x, y)), 0)), Math.max, a);
        const cs = o.map(count); hits.fewest += share(cs, Math.min, a); hits.most += share(cs, Math.max, a);
      }
    }
  }
  assert.ok(n.all > 300, 'choice items ' + n.all);
  const chance = n.chance / n.all;
  for (const k of Object.keys(hits)) assert.ok(hits[k] / n.all < chance + 0.1, k + ' ' + (hits[k] / n.all).toFixed(3) + ' vs chance ' + chance.toFixed(3));
});
