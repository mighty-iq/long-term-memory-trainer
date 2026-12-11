// Voices and packs (CONTRACTS-3 §7): every clip has a manifest row and a licence row; compact and web packs carry the
// same clips; gates and fallbacks are recorded; the single file's audio stays inside its budget.
for (const f of ['meta', 'audio-index', 'voices']) load('src/content/' + f + '.js');
const C = globalThis.M.content;
const manifest = readJSON('src/audio/manifest.json');
const man = readJSON('src/manifest.json');

// clips and base64 sizes of a list of pack files (each pack calls M.audioPack({ key: base64 }))
function packs(files) {
  const keys = new Set();
  let bytes = 0;
  const per = [];
  for (const f of files) {
    let n = 0;
    globalThis.M.audioPack = (o) => { for (const k of Object.keys(o)) { if (keys.has(k)) throw new Error('duplicate clip ' + k); keys.add(k); n += o[k].length + k.length + 6; } };
    load(f);
    bytes += n; per.push(n);
  }
  return { keys, bytes, per };
}

test('audio: every clip in the index has a manifest row, and every row a clip', () => {
  const ix = Object.keys(C.audioIndex);
  assert.ok(ix.length > 4000, 'clips in the index: ' + ix.length);
  assert.deepEqual(ix.filter((k) => !manifest[k]), []);
  assert.deepEqual(Object.keys(manifest).filter((k) => !C.audioIndex[k]), []);
});
test('audio: every voice used has a credit and a licence row on the Sources screen', () => {
  const used = new Set(Object.values(manifest).map((r) => r.v));
  const ids = new Set(C.voices.voices.map((v) => v.id));
  for (const v of used) assert.ok(ids.has(v), 'voice ' + v + ' missing in M.content.voices');
  const creditIds = new Set(C.voices.credits.map((c) => c.id));
  for (const v of C.voices.voices) assert.ok(creditIds.has(v.credit), 'no credit for ' + v.id);
  const names = C.meta.licences.map((l) => l.name.toLowerCase()).join(' | ');
  if ([...used].some((v) => v.startsWith('st'))) { assert.ok(names.includes('supertonic'), 'Supertonic licence row'); assert.ok(C.voices.credits.some((c) => /machine-generated/.test(c.text))); }
  if ([...used].some((v) => v.startsWith('f01'))) assert.ok(names.includes('tohoku'), 'Tohoku licence row');
  if (used.has('mei')) assert.ok(names.includes('mei'), 'Mei licence row');
});
test('audio: gates recorded; neural clips that stayed neural passed, fallbacks are accent-exact voices', () => {
  const rows = Object.values(manifest);
  for (const r of rows) {
    if (r.e === 'neural') { assert.ok(typeof r.cer === 'number' && r.cer <= 0.2, 'neural clip over the round-trip bar'); assert.ok(!r.fb); }
    if (r.fb) { assert.equal(r.e, 'hts'); assert.ok(['round trip', 'accent'].includes(r.fb)); }
  }
});
test('audio: words, kana, Ear pairs and probe words never use a neural voice', () => {
  for (const [k, r] of Object.entries(manifest)) if (/^(k:|w:|ea:|p:)/.test(k)) assert.equal(r.e, 'hts', k);
});
test('audio: web and compact packs carry the same clips; the compact set is what the single file inlines', () => {
  const web = packs([...man.audio, ...man.audioLazy]).keys;
  const compact = packs(man.audioCompact).keys;
  // echo story lines (family ec) are web-only: the single file shows their text without audio
  const echo = Object.keys(manifest).filter((k) => manifest[k].f === 'ec');
  assert.ok(echo.length > 0);
  assert.equal(web.size - echo.length, compact.size);
  for (const k of web) assert.ok(compact.has(k) || manifest[k].f === 'ec', 'compact is missing ' + k);
  assert.equal(web.size, Object.keys(C.audioIndex).length);
});
test('audio: compact packs fit the single file (audio at most 24.5 MiB of JS) and each pack stays near 1 MB', () => {
  const r = packs(man.audioCompact);
  for (const n of r.per) assert.ok(n < 1_100_000, 'pack of ' + n + ' bytes');
  assert.ok(r.bytes <= 24.5 * 1048576, 'compact audio ' + (r.bytes / 1048576).toFixed(2) + ' MiB');
});
test('audio: the single file\'s index lists exactly the compact clips (echo lines are text-only there)', () => {
  assert.ok(man.audioIndexCompact);
  load(man.audioIndexCompact);
  const ix = Object.keys(globalThis.M.content.audioIndex);
  const compact = packs(man.audioCompact).keys;
  assert.equal(ix.length, compact.size);
  assert.deepEqual(ix.filter((k) => !compact.has(k)), []);
});
