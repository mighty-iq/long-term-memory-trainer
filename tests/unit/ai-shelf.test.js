// The AI helper on the Shelf (CONTRACTS-5 §1–§3 a2): sidecar records in the document store (not listed, deleted with
// their document, carried by backups, merged item by item on restore); the AI-made form `ap` (from the sidecar or ctx.ai,
// never for a set-aside idea, never on a twin's reserved term, gone once flagged, at most one review in three per idea);
// over 45 simulated days with AI items on every idea: ap never in memory checks or first checks, never two in a row of
// three reviews, and an idea answered only through ap never counts as coming back by itself.
load('src/core/util.js'); load('src/core/rng.js'); load('src/engine/fsrs.js'); load('src/engine/actr.js');
load('src/engine/shelf-forms.js'); load('src/engine/shelf.js'); load('src/content/starter-shelf.js');
const F = M.shelfForms, S = M.shelf, DAY = 86400000, T0 = Date.UTC(2026, 11, 1, 8);
const clone = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));

// ---- the document store with a small IndexedDB stand-in (as in track-docstore.test.js) ----
function fakeIDB() {
  const dbs = {};
  function tx(db, name) {
    const t = {}, st = db.stores[name], reqs = [];
    const mk = (fn) => { const r = {}; reqs.push(() => { r.result = fn(); }); return r; };
    t.objectStore = () => ({ get: (k) => mk(() => clone(st.map.get(k))), getAll: () => mk(() => Array.from(st.map.values()).map(clone)),
      put: (v) => mk(() => { st.map.set(v[st.key], clone(v)); return v[st.key]; }), delete: (k) => mk(() => { st.map.delete(k); }) });
    setTimeout(() => { for (const f of reqs) f(); if (t.oncomplete) t.oncomplete(); }, 0);
    return t;
  }
  return { open(name) { const r = {}; setTimeout(() => { let db = dbs[name]; const fresh = !db; if (!db) db = dbs[name] = { stores: {} };
    r.result = { objectStoreNames: { contains: (n) => n in db.stores }, createObjectStore(n, o) { db.stores[n] = { key: o.keyPath, map: new Map() }; }, transaction: (n) => tx(db, n), close() {} };
    if (fresh && r.onupgradeneeded) r.onupgradeneeded(); if (r.onsuccess) r.onsuccess(); }, 0); return r; } };
}
load('src/core/docstore.js');
const D = M.docstore;

test('sidecars: beside their document, never listed, deleted with it, carried by a backup, merged on restore', async () => {
  await D.init({ idb: fakeIDB(), again: true, channel: false });
  await D.put('d1', { text: 'Bees make honey.', sections: [], ideas: [] });
  await D.put('d1~ai', { items: { i1: [{ id: 'a1', kind: 'short', q: 'Q?', key: 'honey', quote: 'Bees make honey.', made: 1 }] }, gen: { s1: { at: 1 } } });
  assert.deepEqual(D.list().map((x) => x.id), ['d1']);
  assert.equal(D.peek('d1~ai').items.i1[0].id, 'a1');
  assert.equal(D.isSide('d1~ai'), true); assert.equal(D.sideId('d1'), 'd1~ai');
  const g = await D.gather(['d1']);
  assert.deepEqual(Object.keys(g).sort(), ['d1', 'd1~ai'], 'the backup carries the sidecar');
  // restore: a backup's older copy with a flag merges into the newer local one
  const back = { 'd1~ai': { items: { i1: [{ id: 'a1', kind: 'short', q: 'Q?', key: 'honey', quote: 'Bees make honey.', made: 0, flagged: true }, { id: 'a2', kind: 'short', q: 'Q2?', key: 'bees', quote: 'Bees make honey.', made: 2 }] }, gen: { s1: { at: 0 }, s2: { at: 5 } } } };
  const r = await D.restore(back);
  assert.equal(r.sides, 1); assert.equal(r.restored, 0, 'a sidecar is not a text');
  const m = D.peek('d1~ai');
  assert.deepEqual(m.items.i1.map((x) => x.id).sort(), ['a1', 'a2']);
  assert.equal(m.items.i1.find((x) => x.id === 'a1').flagged, true, 'a flag on either side stays');
  assert.equal(m.items.i1.find((x) => x.id === 'a1').made, 1, 'the newer copy otherwise');
  assert.deepEqual(Object.keys(m.gen).sort(), ['s1', 's2']); assert.equal(m.gen.s1.at, 1);
  await D.put('d1~notes', { text: '', any: 1 });
  assert.deepEqual(D.list().map((x) => x.id), ['d1'], 'any ~name is a sidecar');
  assert.ok(Object.keys(await D.gather(['d1'])).indexOf('d1~notes') >= 0, 'and travels in the backup');
  await D.del('d1');
  assert.equal(D.peek('d1'), null); assert.equal(D.peek('d1~ai'), null, 'the sidecar leaves with its document');
  assert.equal(D.peek('d1~notes'), null, 'every sidecar leaves with it');
  await D.init({ idb: fakeIDB(), again: true, channel: false });
});

// ---- the ap form ----
const doc = F.fromStarter(M.starterShelf[0]);
const idea = doc.ideas.find((x) => x.kind !== 'step' && x.forms.terms.length >= 2) || doc.ideas[0];
const items = [
  { id: 'ap1', kind: 'mc', q: 'A new case: which idea fits?', options: ['right', 'wrong a', 'wrong b', 'wrong c'], key: 'right', quote: idea.text, made: 1, model: 'm', route: 'anthropic' },
  { id: 'ap2', kind: 'short', q: 'Name it in this new case.', options: [], key: idea.forms.terms[0].t, quote: idea.text, made: 1 },
  { id: 'ap3', kind: 'mc', q: 'Flagged one?', options: ['x', 'y', 'z'], key: 'x', quote: idea.text, flagged: true },
  { id: 'ap4', kind: 'mc', q: 'Broken: key not an option', options: ['x', 'y', 'z'], key: 'q', quote: idea.text }
];
const aps = (list) => list.filter((w) => F.formOf(w) === 'ap');

test('ap: listed from ctx.ai or the sidecar; flagged and broken items never; one review in three; never for a set-aside idea or on a reserved term', () => {
  assert.deepEqual(aps(F.available(idea, doc, { ai: items })), ['ap:ap1', 'ap:ap2']);
  M.docstore = { peek: (id) => (id === doc.id + '~ai' ? { items: { [idea.id]: items } } : null) };
  assert.deepEqual(aps(F.available(idea, doc, {})), ['ap:ap1', 'ap:ap2'], 'read from the sidecar in memory');
  assert.deepEqual(aps(F.available(idea, doc, { wd: ['cz:0', 'ap:ap1'] })), [], 'not right after an ap');
  assert.deepEqual(aps(F.available(idea, doc, { wd: ['ap:ap1', 'cz:0'] })), [], 'not within three');
  assert.deepEqual(aps(F.available(idea, doc, { wd: ['ap:ap1', 'cz:0', 'rg:1'] })), ['ap:ap1', 'ap:ap2'], 'again on the third review after');
  assert.deepEqual(aps(F.available(idea, doc, { visible: () => false })), [], 'never for a set-aside idea');
  assert.deepEqual(aps(F.available(idea, doc, { reserved: 0 })), ['ap:ap1'], 'never asks the reserved term');
  assert.deepEqual(aps(F.available(idea, doc, { flagged: new Set(['ap:ap1']) })), ['ap:ap2'], 'a flagged wording leaves');
  const rng = M.rng.make('ap');
  const mc = F.make(idea, doc, 'ap:ap1', {}, rng);
  assert.equal(mc.fmt, 'choice'); assert.equal(mc.form, 'ap'); assert.equal(mc.cue, items[0].q); assert.equal(mc.options[mc.answerIdx], 'right'); assert.equal(mc.ai.id, 'ap1');
  const sh = F.make(idea, doc, 'ap:ap2', {}, rng);
  assert.equal(sh.fmt, 'type'); assert.equal(sh.answer, items[1].key); assert.equal(sh.quote, idea.text);
  assert.equal(F.make(idea, doc, 'ap:ap3', {}, rng), null, 'a flagged item makes nothing');
  assert.equal(F.FORMS.indexOf('ap') >= 0 && F.LEVEL.ap != null, true);
});

// ---- a long run with AI items on every trained idea ----
function play(state, map, now, rng, p) {
  const seg = S.createSegment({ state, now, tz: 0, rng: M.rng.make('seg' + now), retention: 0.85, shelfDocs: map }, 600000);
  if (!seg) return [];
  const out = [];
  let ms = 0;
  for (let k = 0; k < 200; k++) {
    const t = seg.next(now + ms, ms);
    if (!t) break;
    t.id = 's' + now + '-' + k;
    const right = rng.next() < p;
    if (t.step === 'tick') t.out = { got: t.ideas.map((x) => x.id) };
    if (t.fmt === 'recall') t.out = { found: [], ticked: t.ideas.map((x) => x.id) };
    if (t.fmt === 'self') t.out = { self: 'yes' };
    if (t.step === 'guess') t.out = { ok: right };
    seg.record({ id: t.id, at: now + ms, correct: t.fmt === 'study' ? true : right, rtMs: 5000 });
    out.push(t);
    ms += t.fmt === 'study' ? 30000 : 12000;
  }
  state.sessions.push({ id: 'x' + now, end: now + ms });
  return out;
}

test('45 days with AI items everywhere: ap is dealt, never in checks, never twice within three reviews of an idea', () => {
  const list = M.starterShelf.slice(0, 3).map(F.fromStarter), map = {}, side = {};
  const state = { items: {}, log: [], sessions: [], profile: {}, game: {}, mat: { docs: {} } };
  for (const d of list) {
    map[d.id] = d; S.add(state, d, T0);
    const its = {};
    d.ideas.forEach((x) => { its[x.id] = [{ id: 'q' + x.id, kind: 'mc', q: 'Apply ' + x.id + ' to a new case: which fits?', options: ['fits', 'no a', 'no b', 'no c'], key: 'fits', quote: x.text, made: 1 }]; });
    side[d.id + '~ai'] = { items: its };
  }
  M.docstore = { peek: (id) => side[id] || null };
  const rng = M.rng.make('long'), seq = {};
  let apN = 0, probeAp = 0, newAp = 0;
  for (let day = 0; day < 45; day++) {
    for (const t of play(state, map, T0 + day * DAY, rng, 0.8)) {
      if (!t.key || t.fmt === 'study') continue;
      if (t.form === 'ap') apN++;
      if (t.form === 'ap' && (t.probe || t.pr)) probeAp++;
      if (t.form === 'ap' && t.stage === 'new') newAp++;
      if (t.stage === 'review' || t.stage === 'relearn') (seq[t.key] = seq[t.key] || []).push(t.form);
    }
  }
  assert.ok(apN > 10, 'AI-made questions are dealt (' + apN + ')');
  assert.equal(probeAp, 0, 'never in a memory check'); assert.equal(newAp, 0, 'never in the first checks');
  for (const k of Object.keys(seq)) {
    const s = seq[k];
    for (let i = 0; i + 2 < s.length; i++) assert.ok(s.slice(i, i + 3).filter((f) => f === 'ap').length <= 1, k + ': ' + s.join(' '));
  }
});

test('an idea answered only through ap (and its first-day self-check) never comes back by itself', () => {
  const rec = S.newRec(T0);
  for (let d = 1; d <= 40; d += 8) S.overt(rec, { form: 'ap', wid: 'ap:x' + d, novel: d > 2 }, { correct: true, rtMs: 3000 }, T0 + d * DAY, 0);
  const o = S.organic(rec);
  assert.equal(o.organic, false); assert.ok(o.why.some((w) => /forms/.test(w)), o.why.join('; '));
});
