// Identity (CONTRACTS-4 §2, c2): a save that follows only Japanese deals exactly the session picks of the v1.1 build.
// Fixture: tests/unit/fixtures/identity-picks.json, recorded by tests/unit/track-identity-gen.mjs on the v1.1 build from the
// saved states tests/unit/fixtures/v11-save-<fresh|d10|d40>.json (20 seeded sessions each, every mode that composes a plan).
// The engines and content load as in the app: src/manifest.json plus the owners' fragments in name order.
const man = readJSON('src/manifest.json');
// src/manifest.d in name order (tools/build.mjs sorts them); a new owner's fragment is added here
const FRAGS = ['a11', 'c11', 'c2', 'g11', 's11', 's2', 'v1', 'v2', 'v3', 'v4', 'w2'];
for (const f of FRAGS) {
  let j = null;
  try { j = readJSON('src/manifest.d/' + f + '.json'); } catch (e) { continue; }
  for (const g in j) if (Array.isArray(j[g])) man[g] = (man[g] || []).concat(j[g]);
}
const loadErrors = [];
for (const f of ['core', 'engine', 'content'].flatMap((g) => man[g] || []).concat(['tests/unit/track-identity-harness.js'])) {
  try { load(f); } catch (e) { loadErrors.push(f + ': ' + e.message); }
}
if (loadErrors.length) console.log('  [identity] files that did not load: ' + loadErrors.join('; '));
const P = readJSON('tests/unit/fixtures/identity-picks.json');
const KINDS = ['fresh', 'd10', 'd40'];
function saved(kind) {
  const st = M.store.create({ storage: M.identity.storage(readJSON('tests/unit/fixtures/v11-save-' + kind + '.json')), session: null, version: '0.1.0',
    listen: false, tab: 'load', now: () => Date.UTC(2027, 0, 1) });
  assert.equal(st.mode, 'local', kind + ': the saved state loads');
  return st.state;
}
// The first difference between a recorded and a dealt session, or null.
function diff(want, got) {
  for (const f of ['seed', 'mode', 'minutes', 'at']) if (want[f] !== got[f]) return f + ': ' + want[f] + ' → ' + got[f];
  if (want.steps.join('>') !== got.steps.join('>')) return 'steps: ' + want.steps.join('>') + ' → ' + got.steps.join('>');
  for (let i = 0; i < Math.max(want.head.length, got.head.length); i++) if (want.head[i] !== got.head[i]) return 'trial ' + (i + 1) + ':\n      ' + want.head[i] + '\n    → ' + got.head[i];
  if (want.n !== got.n) return 'trials: ' + want.n + ' → ' + got.n;
  if (want.all !== got.all) return 'a trial after the first ' + want.head.length + ' differs';
  if (want.digest !== got.digest) return 'the state after the session differs (items, log, sessions, game, probes or profile)';
  return null;
}
function check(kind, state, label) {
  const got = M.identity.dealAll(state, M.content, kind), want = P.states[kind], bad = [];
  assert.equal(got.length, want.length);
  for (let i = 0; i < want.length; i++) { const d = diff(want[i], got[i]); if (d) bad.push(kind + ' seed ' + want[i].seed + ' (' + want[i].mode + (want[i].pick ? ':' + want[i].pick : '') + ', ' + want[i].minutes + ' min): ' + d); }
  assert.deepEqual(bad.slice(0, 3), [], label + ': ' + bad.length + ' of ' + want.length + ' sessions differ');
}

test('identity: the fixture covers 20 seeded sessions on each of three saved states, in every composing mode', () => {
  for (const k of KINDS) {
    assert.equal(P.states[k].length, M.identity.SPECS.length);
    assert.equal(M.identity.SPECS.length, 20);
  }
  const modes = new Set(P.states.d40.map((r) => r.mode));
  for (const m of ['guided', 'stories', 'calm', 'free']) assert.ok(modes.has(m), m);
  assert.ok(P.states.d40.some((r) => r.steps.some((s) => s.indexOf('module:') === 0)) && P.states.d10.some((r) => r.steps.some((s) => s.indexOf('opener:probe-') === 0)));
});
test('identity: v1.1 saves (loaded and migrated by this build) deal the v1.1 session picks', () => {
  for (const k of KINDS) check(k, saved(k), 'as loaded');
});
test('identity: a v1.1 state object without profile.tracks deals the same picks', () => {
  for (const k of KINDS) { const s = saved(k); if (s.profile) delete s.profile.tracks; check(k, s, 'no tracks'); }
});
test('identity: districts that are added but rested change nothing', () => {
  const s = saved('d40');
  s.profile.tracks = { ja: { id: 'ja', added: s.created, active: true, upd: 0 }, wfw: { id: 'wfw', added: s.created + 1, active: false, upd: 1 }, mat: { id: 'mat', added: s.created + 2, active: false, upd: 2 } };
  check('d40', s, 'rested districts');
});
