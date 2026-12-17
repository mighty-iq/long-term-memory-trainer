// v2.0 memory checks (CONTRACTS-5 §2–§3): which checks apply by followed district (a Japanese-only save keeps the v1.1
// five in their order), the Story check and the Line span (forms, scoring, no run-in, first until their baseline is in),
// the opener running both end to end without keeping any typed text, and the plan opening with a check when Japanese rests.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/actr.js', 'src/engine/glyphs.js', 'src/engine/lures.js', 'src/content/wfw-lex.js', 'src/engine/wfw-score.js',
  'src/content/probe-wr.js', 'src/engine/probe-tasks.js', 'src/engine/probes.js', 'src/engine/probe-seg.js']) load(f);
for (const c of ['meta', 'kana', 'words', 'probe']) load('src/content/' + c + '.js');
const P = M.probes, T = M.probeTasks, DAY = 86400000, T0 = Date.UTC(2026, 2, 2, 18, 0, 0);
const tracks = (...ids) => { const o = {}; ids.forEach((id, i) => { o[id] = { id, added: T0 + i, active: true }; }); return o; };
function useTracks() { M.track = { followed: (s) => { const t = s.profile && s.profile.tracks; return t ? Object.keys(t).filter((k) => t[k].active).sort((a, b) => t[a].added - t[b].added) : ['ja']; } }; }
useTracks();

test('checks by district: Japanese alone keeps the v1.1 five in their order; Word for word adds wr and sp; the Shelf alone has no n2 or sp', () => {
  const ja = { profile: { id: 'q1' } }, both = { profile: { id: 'q1', tracks: tracks('ja', 'wfw') } }, mat = { profile: { id: 'q1', tracks: tracks('mat') } };
  assert.deepEqual(P.typesFor(ja), P.TYPES);
  assert.deepEqual(P.order(ja), P.order({ profile: { id: 'q1', tracks: tracks('ja') } }));
  assert.equal(P.order(ja).length, 5);
  assert.deepEqual(P.typesFor(both), P.TYPES.concat(['wr', 'sp']));
  assert.deepEqual(P.typesFor(mat).sort(), ['f1', 'f2', 'm1', 'm2', 'wr']);
});

test('the Story forms are matched: 6 sentences, 98–104 words, 20 units in the text, no shared unit words, similar word length, common words', () => {
  const S = M.content.probeWr.stories, lex = new Set(M.wfwScore.decodeLex ? M.wfwScore.lexOf({}) : []);
  assert.ok(S.length >= 4);
  const seen = {}, lens = [];
  for (const st of S) {
    const words = st.text.split(/\s+/), sents = st.text.split(/[.!?]/).filter((x) => x.trim());
    assert.equal(sents.length, 6, st.id); assert.ok(words.length >= 98 && words.length <= 104, st.id + ' ' + words.length);
    assert.equal(st.units.length, 20, st.id);
    const low = st.text.toLowerCase();
    for (const u of st.units) { assert.ok(low.indexOf(u[0]) >= 0, st.id + ' ' + u[0]); for (const a of u) { assert.ok(!seen[a] || seen[a] === st.id, 'shared ' + a); seen[a] = st.id; } }
    const clean = words.map((w) => w.toLowerCase().replace(/[^a-z]/g, '')).filter(Boolean);
    lens.push(clean.reduce((a, w) => a + w.length, 0) / clean.length);
    if (lex.size) { const common = clean.filter((w) => lex.has(w)).length / clean.length; assert.ok(common >= 0.85, st.id + ' common ' + common.toFixed(2)); }
  }
  const m = lens.reduce((a, x) => a + x, 0) / lens.length;
  lens.forEach((x, i) => assert.ok(Math.abs(x - m) <= 0.35, S[i].id + ' word length ' + x.toFixed(2)));
});

test('Story scoring: the whole story scores 1 and 1, nothing scores 0, a gist retelling keeps units but few exact words', () => {
  const st = T.wr.form(M.content, 2);
  const all = T.wr.score(st, st.text), none = T.wr.score(st, ''), gist = T.wr.score(st, 'Omar was at a station on a rainy Friday waiting for the train to the coast; his phone was empty so a nurse lent him her charger in the cafe.');
  assert.equal(all.gist, 1); assert.equal(all.verb, 1); assert.equal(none.gist, 0); assert.equal(none.verb, 0);
  assert.ok(gist.gist >= 0.4 && gist.verb < gist.gist, JSON.stringify(gist));
});

test('Line span: five lines of exactly 6–14 words for many seeds, scored with the span and the share of exact words', () => {
  for (let s = 0; s < 40; s++) {
    const f = T.sp.form(M.rng.make('sp' + s), M.content);
    assert.deepEqual(f.lines.map((l) => l.text.replace(/\.$/, '').split(' ').length), [6, 8, 10, 12, 14]);
  }
  const f = T.sp.form(M.rng.make('x'), M.content), sc = T.sp.score(f.lines, f.lines.map((l, i) => [i, i < 2 ? l.text : 'nothing like it', 2000]));
  assert.equal(sc.perfect, 2); assert.equal(sc.span, 8); assert.ok(sc.share > 0 && sc.share < 0.5);
});

// play one opener now with simulated answers; returns the steps seen
function opener(state, now, typed) {
  const seg = M.probeSeg.create({ state, content: M.content, now, tz: 0, rng: M.rng.make('o' + now), fixed: null }, 180000);
  if (!seg) return [];
  const seen = [];
  let n = 0;
  for (let t; (t = seg.next(now)); ) {
    t.id = 'o' + now + '-' + (++n); seen.push(t.step);
    if (t.step === 'intro') t.out = { exp: 3 };
    else if (t.step === 'wr-read') t.out = { ms: 40000, done: 1 };
    else if (t.step === 'wr-fill') t.out = { r: t.sums.map((x, i) => [i, x.answerIdx, 900]) };
    else if (t.step === 'wr-recall') t.out = { text: typed, ms: 60000 };
    else if (t.step === 'sp-run') t.out = { r: t.lines.map((l, i) => [i, i < 3 ? l.text : typed, 3000]) };
    else t.out = {};
    seg.record({ id: t.id, at: now });
  }
  return seen;
}

test('a player who adds Word for word gets its two checks first, baseline from their first run, and no typed text is kept', () => {
  const st = { profile: { id: 'q2', tracks: tracks('ja', 'wfw') }, sessions: [{ start: T0 - 3 * DAY, end: T0 - 3 * DAY + 600000 }], probes: {}, items: {}, log: [] };
  for (const p of P.TYPES) for (let n = 1; n <= 3; n++) { const parts = { main: { done: T0 - (10 - n) * DAY } }; P.PARTS[p].slice(1).forEach((x) => { parts[x] = { missed: T0 - DAY }; }); st.probes[p + ':' + n] = { p, n, ph: n === 1 ? 'runin' : 'base', day: M.util.dayIndex(T0 - (10 - n) * DAY, 0), form: { seed: 'x', set: n }, parts, done: 1 }; }
  const secret = 'zebrapancake';
  const id1 = P.due(st, T0, 0, M.content);
  assert.ok(id1 === 'probe-wr' || id1 === 'probe-sp', id1);
  const s1 = opener(st, T0, secret);
  const s2 = opener(st, T0 + DAY, secret);
  assert.ok(s1.concat(s2).indexOf('wr-recall') >= 0 && s1.concat(s2).indexOf('sp-run') >= 0, JSON.stringify([s1, s2]));
  const wr1 = st.probes['wr:1'], sp1 = st.probes['sp:1'];
  assert.equal(wr1.ph, 'base'); assert.equal(sp1.ph, 'base');
  assert.ok(wr1.parts.main.sc && typeof wr1.parts.main.sc.gist === 'number' && typeof wr1.parts.main.sc.verb === 'number');
  assert.ok(sp1.parts.main.sc && sp1.parts.main.sc.n === 5);
  assert.ok(JSON.stringify(st.probes).indexOf(secret) < 0, 'typed text kept');
  assert.equal(P.status(st, T0 + DAY, 0).per.wr.base, 1);
  // a week on, the story's delayed part is due
  const pend = P.pending(st, T0 + 7 * DAY + 3600000);
  assert.ok(pend.some((x) => x.p === 'wr' && x.part === 't7'));
});

test('the plan opens with a check when Japanese rests and another district is followed', () => {
  load('src/engine/plan.js');
  // registered again now that M.plan exists (probe-seg registers its segments at load)
  load('src/engine/probe-seg.js');
  M.track = Object.assign({}, M.track, {
    segOf: (id) => (id === 'wfwT' ? 'wfw' : 'ja'), lastPlayed: () => null, contentOf: () => ({}),
    followed: (s) => { const t = s.profile.tracks; return Object.keys(t).filter((k) => t[k].active); }
  });
  M.plan.register('wfwT', { role: 'district', track: 'wfw', modes: { guided: 1, calm: 1 }, minMs: 60000, maxMs: 600000, create: () => ({ next: () => null }) });
  const st = { profile: { id: 'q3', tracks: { ja: { id: 'ja', added: T0, active: false }, wfw: { id: 'wfw', added: T0, active: true } }, settings: {} }, sessions: [{ start: T0 - 2 * DAY, end: T0 - 2 * DAY + 600000 }], probes: {}, items: {}, log: [] };
  const plan = M.plan.create(st, M.content, T0, M.rng.make('pl'), { minutes: 10, mode: 'guided' });
  const steps = plan.summary().steps;
  assert.ok(/^opener:probe-/.test(steps[0]), JSON.stringify(steps));
  assert.ok(steps.indexOf('district:wfwT') > 0, JSON.stringify(steps));
  // Calm never opens with a check
  const calm = M.plan.create(st, M.content, T0, M.rng.make('pl2'), { minutes: 10, mode: 'calm' }).summary().steps;
  assert.ok(!calm.some((x) => /probe-/.test(x)), JSON.stringify(calm));
});

test('T1: lists of guessed days, colours, numbers or everyday nouns, and the cue alone, score about 0; told-back stories keep their units', () => {
  const lists = ['monday tuesday wednesday thursday friday saturday sunday red blue green yellow white black grey brown pink orange purple silver gold one two three four five six seven eight nine ten eleven twelve twenty thirty forty fifty sixty hundred',
    'bread key phone train garden coat dog car book door table chair cup water house tree street shop bag ticket bus window box letter lamp bed money hat shoe road',
    'Monday, Wednesday, Friday, red, green, white, two, ten, twenty, bread, phone, door, chair, cup, water, house, tree, money, shoe'];
  let sum = 0, n = 0;
  for (const st of M.content.probeWr.stories) {
    for (const l of lists) { const g = T.wr.score(st, l).gist; assert.ok(g <= 0.05, st.id + ' list gist ' + g); sum += g; n++; }
    assert.equal(T.wr.score(st, st.cue).gist, 0, st.id + ' cue alone');
    const cueWords = st.cue.split(/\s+/);
    assert.ok(T.wr.units(st).every((u) => !u.some((a) => cueWords.indexOf(a) >= 0)), st.id + ' cue units left out');
    assert.ok(T.wr.units(st).length >= 18, st.id + ' units left ' + T.wr.units(st).length);
    assert.equal(T.wr.score(st, st.text).gist, 1);
  }
  assert.ok(sum / n < 0.02, 'mean list gist ' + (sum / n));
  const wr1 = T.wr.form(M.content, 1), told = T.wr.score(wr1, 'On a windy Tuesday Ada went to the bakery on Mill Street for bread for her grandmother. Her bike key was gone; she searched her red coat and found two coins and a bus ticket. A boy with newspapers had seen it by the fountain, next to a blue bench.');
  assert.ok(told.gist >= 0.8, JSON.stringify(told));
  const para = T.wr.score(T.wr.form(M.content, 2), 'A man missed his ride home in the rain, his mobile died, and a kind lady at the coffee shop let him plug in.');
  assert.ok(para.gist > 0 && para.gist < 0.3, JSON.stringify(para));
});

test('S15: after every story has run, the one with the longest gap comes back, marked as a repeat and left out of the meter', () => {
  const st = { profile: { id: 'q9', tracks: tracks('ja', 'wfw') }, sessions: [{ start: T0 - DAY }], probes: {}, items: {}, log: [] };
  const sets = [];
  for (let n = 1; n <= 8; n++) { const r = P.begin(st, 'wr', T0 + n * DAY, 0, { ph: 'base', k: 0 }, M.content); r.parts.main = { done: T0 + n * DAY + 1000 }; sets.push([r.form.set, r.form.rep]); }
  const first6 = sets.slice(0, 6).map((x) => x[0]);
  assert.equal(new Set(first6).size, 6, 'six different stories first');
  assert.deepEqual(sets[6], [first6[0], 1]); assert.deepEqual(sets[7], [first6[1], 1]);
  assert.ok(sets.slice(0, 6).every((x) => x[1] === 0));
  load('src/engine/meters-stats.js'); load('src/engine/meters.js');
  const run = { form: { set: 1, rep: 1 }, parts: { t7: { done: 1, sc: { gist: 0.5, verb: 0.2 } } } };
  assert.equal(M.meters.probeValue('wrg', run), null);
  assert.equal(M.meters.probeValue('wrg', Object.assign({}, run, { form: { set: 1, rep: 0 } })), 0.5);
});

test('plan: Free play passes the picked district segment its part (ctx.wfwPart) and says so (M.plan.parts)', () => {
  load('src/engine/plan.js');
  let seen = null;
  M.track = Object.assign({}, M.track, { segOf: (id) => (id === 'wfwP' ? 'wfw' : 'ja'), lastPlayed: () => null, contentOf: () => ({}), followed: () => ['ja', 'wfw'] });
  M.plan.register('wfwP', { role: 'district', track: 'wfw', modes: { free: 1 }, minMs: 60000, maxMs: 600000, create: (ctx) => { seen = ctx.wfwPart; return { next: () => null }; } });
  const st = { profile: { id: 'q4', settings: {} }, sessions: [], probes: {}, items: {}, log: [] };
  M.plan.create(st, M.content, T0, M.rng.make('pp'), { minutes: 5, mode: 'free', pick: 'wfwP', part: 'quick' }).next(T0, 0);
  assert.equal(seen, 'quick'); assert.equal(M.plan.parts, true);
  seen = 'x'; M.plan.create(st, M.content, T0, M.rng.make('pq'), { minutes: 5, mode: 'free', pick: 'wfwP' }).next(T0, 0);
  assert.equal(seen, undefined);
});
