// Echo stories in the Stories engine (PLAN-v1.1 §1G; lead's rules of 2026-12-10): offered only while fresh (a stale one is
// passed over and never blocks its series), never re-read, no series bonus, never ranked above a new main episode, one
// story per segment, and never the Weekly Cup's story. Echoes here are copies of real band-1 stories marked echo: 1, so the
// test does not depend on the built content having echoes yet.
load('tests/unit/organic-helpers.js');
// the session core, for the plan test at the end (organic-helpers loads the plan and the organic engines only)
for (const f of ['src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js',
  'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js', 'src/engine/session.js']) load(f);
const { DAY, T0, C, blank, know, ctx, drive } = M.orgT, S = M.stories;
const main = C.stories.filter((s) => !s.echo);
const byId = (id) => main.find((s) => s.id === id);
const echoOf = (s, id, ep) => { const e = Object.assign({}, s, { id: 'st:' + id + '-' + String(ep).padStart(2, '0'), series: id, ep, echo: 1 }); delete e.predict; return e; };
// two echoes in series 11 (copies of 01-01 and 02-01) and one in series 12 (a copy of 03-01)
const E1 = echoOf(byId('st:01-01'), '11', 1), E2 = echoOf(byId('st:02-01'), '11', 2), E3 = echoOf(byId('st:03-01'), '12', 1);
const CE = Object.assign({}, C, { stories: main.concat([E1, E2, E3]) });
const C0 = Object.assign({}, C, { stories: main });   // the content without any echo (built content may hold real ones)
const now = T0 + 40 * DAY;
// a player who met band 1 long ago (nothing young), then optionally met some words again as new items recently
function player(youngIds) {
  const s = know(blank(), 250, now - 30 * DAY, { stage: 2 });
  for (const w of youngIds || []) { const r = s.items[w + '#mean']; r.first = now - 2 * DAY; r.seen = r.first; }
  return s;
}
const only = (st, ids) => (ids || []).filter((w) => !st.words.includes(w));
const echoes = (s, c) => S.candidates(s, c || CE, now).filter((x) => x.story.echo);

test('fresh only: an echo is offered while at least echoYoungMin of its words are young, not when they were met long ago', () => {
  assert.equal(echoes(player()).length, 0, 'all words met 30 days ago: no echo');
  const s = player(E1.words.slice(0, S.params.echoYoungMin));
  const e = echoes(s);
  assert.deepEqual(e.map((x) => x.story.id), ['st:11-01']);
  assert.equal(e[0].kind, 'echo');
  assert.equal(echoes(player(E1.words.slice(0, S.params.echoYoungMin - 1))).length, 0, 'one young word too few');
});

test('a stale echo is passed over and does not block the later echoes of its series', () => {
  const young = only(E1, E2.words).slice(0, 5);      // young words of the second echo that the first does not use
  assert.ok(young.length >= S.params.echoYoungMin);
  const e = echoes(player(young));
  assert.deepEqual(e.map((x) => x.story.id), ['st:11-02'], 'series 11: episode 1 is stale, episode 2 is offered');
});

test('echoes are never re-read', () => {
  const s = player(E1.words.slice(0, 6));
  S.noteRead(s, E1, { seen: E1.lines.length, done: true }, now - 20 * DAY);
  const later = S.candidates(s, CE, now + 40 * DAY).filter((x) => x.story.id === E1.id);
  assert.deepEqual(later, [], 'no reread of an echo, however long ago it was read');
  const m = byId('st:01-01');
  S.noteRead(s, m, { seen: m.lines.length, done: true }, now - 20 * DAY);
  assert.ok(S.candidates(s, CE, now).some((x) => x.story.id === m.id && x.kind === 'reread'), 'main stories still come back');
});

test('no series bonus for echo series: score = wNew + wDue·due + wYoung·young, also after an earlier echo was read', () => {
  const s = player(E2.words.slice(0, 8));
  S.noteRead(s, E1, { seen: E1.lines.length, done: true }, now - DAY);
  const e = echoes(s).find((x) => x.story.id === E2.id);
  assert.ok(e, 'the second echo is a candidate');
  const P = S.params;
  assert.ok(Math.abs(e.score - (P.wNew + P.wDue * e.due + P.wYoung * e.young)) < 1e-9, 'no wSeries in ' + e.score);
  // a main series that was begun does get the bonus
  const s2 = player();
  S.noteRead(s2, byId('st:01-01'), { seen: 8, done: true }, now - DAY);
  const m2 = S.candidates(s2, CE, now).find((x) => x.story.id === 'st:01-02');
  if (m2) assert.ok(Math.abs(m2.score - (P.wNew + P.wDue * m2.due + P.wYoung * m2.young + P.wSeries)) < 1e-9, 'main series bonus kept');
});

test('an echo never ranks above a new main episode, even with more young words; with no new main episode it may lead', () => {
  const s = player(E1.words.concat(E2.words, E3.words));   // every echo word young: echoes score high
  const c = S.candidates(s, CE, now);
  const firstEcho = c.findIndex((x) => x.kind === 'echo'), lastNew = c.map((x) => x.kind).lastIndexOf('new');
  assert.ok(lastNew >= 0 && firstEcho > lastNew, 'every new main episode first: ' + c.map((x) => x.kind).join(','));
  assert.equal(S.pick(s, CE, now).kind, 'new');
  // all main stories read (and not due again): an echo leads
  const s2 = player(E1.words.slice(0, 6));
  for (const m of main) S.noteRead(s2, m, { seen: m.lines.length, done: true }, now - 12 * 60 * 60 * 1000);
  const p = S.pick(s2, CE, now);
  assert.ok(p && p.kind === 'echo', 'the echo when no new main episode is readable (' + (p && p.kind) + ')');
  assert.equal(S.eligible(ctx(s2, now, 'e', { content: CE })), 0.6);
});

test('one story per segment: the story segment reads exactly one story (the main episode when there is one)', () => {
  const s = player(E1.words.concat(E2.words));
  const ts = drive(S.createSegment(ctx(s, now, 'seg', { content: CE })), now, (t) => (t.step === 'read' ? { out: { seen: 99, done: true } } : { correct: true }));
  const reads = ts.filter((t) => t.step === 'read');
  assert.equal(reads.length, 1);
  assert.ok(!CE.stories.find((x) => x.id === reads[0].story).echo, 'the main episode, not an echo');
});

test('the Weekly Cup never picks an echo', () => {
  const allEcho = Object.assign({}, C, { stories: main.concat([E1, E2, E3]) });
  for (let k = 0; k < 60; k++) for (const tier of [1, 2, 3, 4]) assert.ok(!S.fixedStory(allEcho, { seed: 'w' + k, tier }).echo);
});

// The echo closer (added after tests/sim/echo.mjs measured the player-level share): one fresh echo at the end of a Guided
// or Stories-first session, one quick word check, ≤ 1 min, in its own room so it never takes another closer's place.
test('echo closer: registered for Guided and Stories first, ≤ 1 min, only when a fresh echo exists', () => {
  const d = M.plan.segments.echo;
  assert.ok(d && d.role === 'closer' && d.extraCloser && d.maxMs <= 60000);
  assert.deepEqual(Object.keys(d.modes).sort(), ['guided', 'stories']);
  assert.equal(d.eligible(ctx(player(), now, 'e0', { content: CE })), 0, 'no fresh echo: not eligible');
  assert.equal(d.eligible(ctx(player(E1.words.slice(0, 6)), now, 'e1', { content: CE })), 1);
  assert.equal(d.eligible(ctx(player(E1.words.slice(0, 6)), now, 'e2', { content: CE, fixed: { seed: 1, tier: 2 } })), 0, 'never in the Cup');
});

test('echo closer: reads exactly one fresh echo (even when a main episode is waiting) with one word check and no detail', () => {
  const s = player(E1.words.slice(0, 6));
  const seg = M.plan.segments.echo.create(ctx(s, now, 'ec', { content: CE }), 60000);
  const ts = drive(seg, now, (t) => (t.step === 'read' ? { out: { seen: 99, done: true } } : { correct: true }));
  const reads = ts.filter((t) => t.step === 'read'), checks = ts.filter((t) => t.step === 'check');
  assert.equal(reads.length, 1); assert.equal(reads[0].story, E1.id); assert.equal(reads[0].kind, 'echo');
  assert.deepEqual(checks.map((t) => t.ck), ['word']);
  assert.equal(seg.summary().title, 'Short story');
  assert.ok(S.completed(s, E1.id) && !S.candidates(s, CE, now).some((x) => x.story.id === E1.id), 'read once, then gone');
});

test('session plan: the echo closer joins the closers without displacing any of them', () => {
  const s = player(E1.words.concat(E2.words));
  for (let i = 0; i < 3; i++) s.sessions.push({ id: 'p' + i, start: now - (i + 1) * DAY, end: now - (i + 1) * DAY + 600000, n: 40 });
  const steps = (content) => M.plan.create(JSON.parse(JSON.stringify(s)), content, now, M.rng.make('plan'), { mode: 'guided', minutes: 15 })._debug.steps
    .filter((x) => x.role === 'closer').map((x) => x.id);
  const without = steps(C0), withE = steps(CE);
  assert.ok(withE.includes('echo'), 'the closer is planned: ' + withE.join(','));
  assert.deepEqual(withE.filter((id) => id !== 'echo'), without, 'the other closers are unchanged');
  assert.equal(withE[withE.length - 1], 'echo', 'and it comes last');
});
