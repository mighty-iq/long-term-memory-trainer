// Word for word's English clips (tools/content/wfw_audio.py → src/audio/wfw-*.js): the index lists a home voice and
// other voices for each line it covers (an overheard line: its speaker's voice only), every listed clip is in exactly one web pack and in a compact pack, the voices
// are the cast the voice test chose (same gender for a speaker's lines), the manifest fragment lists the packs, and the
// recogniser gate's rule is stated. Counts come from the content and the index, never from literals.
load('src/core/util.js');
load('src/core/rng.js');
load('src/engine/fsrs.js');
load('src/engine/plan.js');
load('src/content/wfw-lex.js');
load('src/engine/wfw-score.js');
load('src/content/wfw-lines.js');
load('src/engine/wfw.js');
globalThis.M.content.audioIndex = {};
load('src/audio/wfw-index.js');
const W = M.wfw, C = M.content, A = C.wfwAudio, frag = readJSON('src/manifest.d/w3.json');

test('index: every English line and Piece line has clips, home voice first, voices from the chosen cast', () => {
  const ix = W.index(C), all = ix.lines.concat(ix.over || [], ...ix.pieces.map((p) => p.lines));
  const voices = A.voices.f.concat(A.voices.m);
  assert.equal(new Set(voices).size, voices.length);
  const missing = all.filter((p) => !A.lines[p.local]);
  assert.ok(missing.length <= Math.ceil(all.length * 0.05), 'lines without any clip that passed the gate: ' + missing.map((p) => p.id).join(' '));
  for (const id of Object.keys(A.lines)) {
    const vs = A.lines[id];
    assert.ok(vs.length >= 1 && vs.every((v) => voices.indexOf(v) >= 0), id);
    const g = A.voices.f.indexOf(vs[0]) >= 0 ? 'f' : 'm';
    assert.ok(vs.every((v) => A.voices[g].indexOf(v) >= 0), id + ': one gender per line');
    assert.ok(all.some((p) => p.local === id), id + ' is a line of the content');
  }
  // an overheard line has its speaker's voice only
  (ix.over || []).forEach((p) => { if (A.lines[p.local]) assert.equal(A.lines[p.local].length, 1, p.id); });
  // speakers keep their voice across their lines (the home voice is the speaker's)
  const homeOf = {};
  ix.lines.concat(...ix.pieces.map((p) => p.lines)).forEach((p) => { const vs = A.lines[p.local]; if (!vs || !p.who || vs.length < A.voices.f.length) return; (homeOf[p.who] = homeOf[p.who] || new Set()).add(vs[0]); });
  for (const who of Object.keys(homeOf)) assert.equal(homeOf[who].size, 1, who + ' has one home voice');
  assert.ok(/word error rate 0/.test(A.rule), 'the gate rule is stated');
});

test('packs: every clip in exactly one web pack and in the compact packs; the fragment lists them', () => {
  const keys = [];
  for (const id of Object.keys(A.lines)) A.lines[id].forEach((v, i) => keys.push('en:' + id + (i ? '@' + v : '')));
  const web = {}, compact = {}, data = {};
  for (const f of frag.audioLazy) { globalThis.M.audioData = {}; load(f); for (const k of Object.keys(M.audioData)) { assert.ok(!web[k], k + ' twice'); web[k] = f; } }
  for (const f of frag.audioCompact) { globalThis.M.audioData = {}; load(f); for (const k of Object.keys(M.audioData)) { compact[k] = f; data[k] = M.audioData[k]; } }
  assert.deepEqual(Object.keys(web).sort(), keys.slice().sort(), 'web packs hold exactly the indexed clips');
  assert.deepEqual(Object.keys(compact).sort(), keys.slice().sort(), 'compact packs hold the same clips');
  for (const k of keys) assert.equal('src/audio/' + C.audioIndex[k] + '.js', web[k], k + ' indexed to its web pack');
  assert.ok(frag.content.indexOf('src/audio/wfw-index.js') >= 0);
  // a few clips decode as MP3 frames (an MPEG sync word at the start)
  for (const k of keys.slice(0, 5)) { const b = Buffer.from(data[k] || '', 'base64'); assert.ok(b.length > 1000 && (b[0] === 0xff || b.slice(0, 3).toString() === 'ID3'), k); }
});
