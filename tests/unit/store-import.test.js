// Importing a backup into a device that has a history of its own (src/core/store-join.js, store.js), with the real session
// plan, content and store: the small version of tests/sim/import.mjs (two weeks, two evenings on a new device). Also:
// every field a played save holds has a rule for the join, and which rule the store takes when.
const man = readJSON('src/manifest.json');
// src/manifest.d in name order (tools/build.mjs sorts them); a new owner's fragment with core, engine or content files is added here
for (const f of ['a11', 'a2', 'b-shell', 'c11', 'c2', 'e21', 'g11', 'g2', 'm2', 'packs21', 'pwa', 's11', 's2', 's21', 'v1', 'v2', 'v21', 'v3', 'v4', 'w2', 'w3']) {
  let j = null;
  try { j = readJSON('src/manifest.d/' + f + '.json'); } catch (e) { continue; }
  for (const g in j) if (Array.isArray(j[g])) man[g] = (man[g] || []).concat(j[g]);
}
for (const f of ['core', 'engine', 'content'].flatMap((g) => man[g] || []).concat(['tests/sim/two-devices.js'])) { try { load(f); } catch (e) { console.log('  [store-import] ' + f + ' did not load: ' + e.message); } }
const D = M.twoDevices, SC = M.storeSchema, C = M.content, SMALL = { days: 14, evenings: 2, minutes: 12, newMinutes: 8, reads: false };
const bad = (r) => r.checks.filter((c) => c.lost.length).map((c) => c.name + ': ' + c.lost.slice(0, 4).join('; ') + (c.lost.length > 4 ? ' … (' + c.lost.length + ')' : ''));
let played = null;

test('import: two weeks and two evenings meet in every way, and nothing the player had goes down', () => {
  played = D.run(C, SMALL);
  assert.deepEqual(bad(played), []);
  assert.equal(played.checks.length, 15);
  const i = played.info;
  assert.ok(i.both >= 12 && i.joined >= i.both && i.long.items > 100 && i.long.secured > 0 && i.short.items >= 12 && i.long.points > 0 && i.long.checks > 0, JSON.stringify(i));
});
test('import: the two-tab rule in its place loses the weeks (these checks can fail)', () => {
  const f = SC.mergeOrigins;
  SC.mergeOrigins = SC.merge;
  try { const b = bad(D.run(C, SMALL)); assert.ok(b.length >= 4 && b.some((x) => x.indexOf('nothing of it lost') > 0) && b.some((x) => x.indexOf('new device\'s backup into the old one') > 0), b.join('\n')); } finally { SC.mergeOrigins = f; }
});
test('import: every field a played save holds has a rule of its own (src/core/store-join.js: RECORD, PROFILE, WFW, GAME, PROBES)', () => {
  const R = SC.JOIN, miss = {}, states = [played.old.store.state, played.fresh.store.state];
  for (const k of ['d10', 'd40']) states.push(M.store.create({ storage: M.twoDevices.stored(readJSON('tests/unit/fixtures/v11-save-' + k + '.json')), session: null, version: '0.2.0', listen: false, tab: 'x', now: () => Date.UTC(2027, 0, 1) }).state);
  const need = (table, key, where) => { if (!(key in table)) miss[where + ' ' + key] = 1; };
  for (const st of states) {
    for (const k in st.items) for (const f in st.items[k]) need(R.RECORD, f, 'record field');
    for (const k in st.profile) need(R.PROFILE, k, 'profile block');
    for (const k in st.profile.wfw || {}) need(R.WFW, k, 'Word for word profile field');
    for (const k in st.game) need(R.GAME, k in R.GAME ? k : R.prefixOf(k), 'game key');
    for (const k in st.probes) need(R.PROBES, k in R.PROBES ? k : /^\w+:\d+$/.test(k) ? '*:' : R.prefixOf(k), 'probes key');
    for (const k in st) if (!(k in SC.RULES)) miss['top-level field ' + k] = 1;
  }
  assert.deepEqual(Object.keys(miss), [], 'give each of these a rule for two devices');
});

// ---------- which rule the store takes ----------
const T0 = Date.UTC(2026, 11, 28, 18), KEY = 'w:0001#mean', clone = (x) => JSON.parse(JSON.stringify(x));
const rec = (S, reps, t, o) => Object.assign({ fsrs: { S, D: 5, last: t, reps, lapses: 0 }, actr: { alpha: 0.3, enc: [[t / 1000, 0.3]] }, ctx: [], ctxOk: [], succ: [], first: t - 60000, seen: t, upd: t }, o || {});
function spied(fn) {
  const calls = [], a = SC.merge, b = SC.mergeOrigins; let inside = false;
  SC.merge = (x, y) => { if (!inside) calls.push('tabs'); return a(x, y); }; // the join uses merge() for what both rules share
  SC.mergeOrigins = (x, y) => { calls.push('origins'); inside = true; try { return b(x, y); } finally { inside = false; } };
  try { fn(calls); } finally { SC.merge = a; SC.mergeOrigins = b; }
}
const dev = (name, storage, t, o) => D.device(name, storage, { t }, o), ev = (d) => ({ key: M.store.KEY, newValue: d.storage.getItem(M.store.KEY) });
test('store: a backup joins, tabs that have met the same imports merge as before, a tab that has not joins once', () => {
  spied((calls) => {
    const old = dev('old', null, T0 - 40 * D.DAY), a = dev('a', null, T0);
    old.store.state.items[KEY] = rec(60, 8, T0 - 10 * D.DAY); old.store.save('x');
    a.store.state.items[KEY] = rec(2, 1, T0); a.store.save('x');
    const b = dev('b', a.storage, T0), text = old.store.exportText(), r = a.store.importText(text);
    assert.deepEqual(calls, ['origins']); assert.equal(r.again, false); assert.equal(r.joined, 1); assert.equal(r.saved, true); assert.equal(a.store.state.items[KEY].fsrs.S, 60);
    assert.equal(SC.importMarks(a.store.state).length, 1);
    b.store.onStorage(ev(a));
    assert.deepEqual(calls, ['origins', 'origins'], 'the other tab has not met it'); assert.equal(b.store.state.items[KEY].fsrs.S, 60);
    b.store.state.items['w:0002#mean'] = rec(2, 1, T0 + 5000); b.clock.t += 5000; b.store.save('x'); a.store.onStorage(ev(b));
    assert.deepEqual(calls.slice(2), ['tabs'], 'now both have'); assert.ok(a.store.state.items['w:0002#mean']);
    // the same text again: no merge at all; its mark is the only one
    const before = D.whole(a.store.state), again = a.store.importText('\n' + text + ' ');
    assert.equal(calls.length, 3); assert.equal(again.again, true); assert.equal(again.saved, true); assert.equal(D.whole(a.store.state), before);
    // a newer backup of the same device is another one
    old.store.state.items['w:0003#mean'] = rec(3, 1, T0); old.clock.t = T0 + D.DAY; old.store.save('x');
    const next = a.store.importText(old.store.exportText()); assert.equal(next.again, false); assert.equal(next.added, 1); assert.deepEqual(clone(next.items), ['w:0003']); assert.equal(next.sessions, 0); assert.equal(SC.importMarks(a.store.state).length, 2);
  });
});
test('store: a running session mirrored before an import joins it; an import that never reached storage can be made again', () => {
  const session = D.storage(), a = dev('a', null, T0, { session }), old = dev('old', null, T0 - 40 * D.DAY);
  old.store.state.items[KEY] = rec(60, 8, T0 - 10 * D.DAY); old.store.save('x');
  a.store.state.items[KEY] = rec(2, 2, T0); a.store.save('x');
  const b = dev('b', a.storage, T0); // the import happens in another tab while this one's session runs
  a.store.state.items[KEY] = rec(2.5, 2, T0 + 9000); a.store.mirror({ id: 'r1', start: T0, last: T0 + 9000, n: 3 }, [KEY]);
  b.store.importText(old.store.exportText());
  const again = dev('again', a.storage, T0 + 20000, { session }); again.store.absorb(again.store.mirrorGet());
  let r = again.store.state.items[KEY]; assert.equal(r.fsrs.S, 60); assert.equal(r.seen, T0 + 9000); assert.ok(again.store.state.runs.r1);
  // a mirror of the version before this one says nothing about imports: without any here it is one tab's own, as before
  const s2 = D.storage(); s2.setItem(M.store.MIRROR, JSON.stringify({ run: { id: 'r2', start: T0, last: T0, n: 1 }, items: { [KEY]: rec(1, 9, T0 + 30000) } }));
  const c = dev('c', null, T0, { session: s2 }); c.store.state.items[KEY] = rec(50, 40, T0); c.store.absorb(c.store.mirrorGet());
  assert.equal(c.store.state.items[KEY].fsrs.S, 1, 'the newer write of the same tab');
  // written after the import by the same tab: it has met it, so its own newer write counts as before
  spied((calls) => {
    const s4 = D.storage(), f = dev('f', null, T0, { session: s4 }); f.store.importText(old.store.exportText()); f.store.mirror({ id: 'r4', start: T0, last: T0, n: 1 }, [KEY]);
    const g = dev('g', f.storage, T0, { session: s4 }); calls.length = 0; g.store.absorb(g.store.mirrorGet()); assert.deepEqual(calls, ['tabs']);
  });
  // the mirror's marks never count as this device's own: its save may have failed
  const s3 = D.storage(), d = dev('d', null, T0, { session: s3 }); d.store.importText(old.store.exportText()); d.store.mirror({ id: 'r3', start: T0, last: T0, n: 1 }, [KEY]);
  const e = dev('e', D.storage(), T0, { session: s3 }); e.store.absorb(e.store.mirrorGet());
  assert.deepEqual(SC.importMarks(e.store.state), []); assert.equal(e.store.importText(old.store.exportText()).again, false);
});

test('the message after an import says in plain words what came in', () => {
  M.app = M.app || { screens: {} }; M.app.screens = M.app.screens || {};
  load('src/app/settings.js');
  const note = M.app.backup.importNote, ok = (o) => Object.assign({ ok: true, again: false, added: 0, items: [], joined: 0, sessions: 0, dropped: 0, saved: true }, o);
  assert.equal(note(ok({ added: 9, items: ['k:h:あ', 'k:h:い', 'w:0001', 'g:03', 'wfw/e101', 's:00012', 'mat/d1.i1'], joined: 2, sessions: 3 })), 'Backup added. New here: 2 kana, 1 word, 1 grammar point, 2 lines and 1 idea from your Shelf. What you had in both places keeps its longer history.');
  assert.equal(note(ok({ added: 1, items: ['w:0001'] })), 'Backup added. New here: 1 word.');
  assert.equal(note(ok({ joined: 4, sessions: 2, dropped: 1 })), 'Backup added. What you had in both places keeps its longer history. 1 damaged part was left out.');
  assert.equal(note(ok({})), 'Everything in this backup is already here. Nothing changed.');
  assert.equal(note(ok({ again: true })), 'This backup is already in here. Nothing changed.');
  assert.equal(note(ok({ added: 1, items: ['w:0001'], saved: false })), 'Backup added. New here: 1 word. This browser does not let Machi save, so it lasts only until you close this page.');
  assert.equal(note({ ok: false, why: 'newer' }), 'That backup comes from a newer version of Machi. Update first, then import it.');
});
