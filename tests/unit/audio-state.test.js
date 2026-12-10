// M.audio.context / busy / onState (CONTRACTS-3 §7) with a fake Web Audio context.
let ended = [];
globalThis.window = globalThis;
globalThis.atob = (s) => Buffer.from(s, 'base64').toString('binary');
function FakeCtx() {
  this.state = 'running'; this.destination = {};
  this.createBuffer = () => ({}); this.resume = () => Promise.resolve();
  this.decodeAudioData = (ab, ok) => { const b = { duration: 0.05 }; Promise.resolve().then(() => ok(b)); return undefined; };
  this.createBufferSource = () => { const s = { playbackRate: { value: 1 }, connect() {}, stop() {}, start() { setTimeout(() => s.onended && s.onended(), 5); } }; ended.push(s); return s; };
}
globalThis.AudioContext = FakeCtx;
load('src/ui/audio.js');
const A = globalThis.M.audio;
globalThis.M.audioData = { k1: 'AAAA', k2: 'AAAA' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('audio: context() returns one shared context; busy() false at rest', () => {
  assert.equal(A.busy(), false);
  const c = A.context();
  assert.ok(c); assert.equal(A.context(), c);
});
test('audio: onState reports start and end around a clip, busy() in between', async () => {
  const seen = [];
  const off = A.onState((st, key) => seen.push(st + ':' + key));
  const p = A.play('k1');
  assert.equal(A.busy(), true);
  assert.equal(await p, true);
  assert.equal(A.busy(), false);
  assert.deepEqual(seen, ['start:k1', 'end:k1']);
  off(); seen.length = 0;
  await A.play('k1');
  assert.equal(seen.length, 0);
});
test('audio: stop() and a missing clip end the state; a new clip replaces the old one', async () => {
  const seen = [];
  A.onState((st) => seen.push(st));
  const p = A.play('k2'); A.stop();
  assert.equal(A.busy(), false);
  await p; await wait(10);
  assert.deepEqual(seen, ['start', 'end']);
  seen.length = 0;
  assert.equal(await A.play('missing'), false);
  assert.equal(A.busy(), false); assert.equal(seen.length, 0);
});
test('audio: a throwing listener does not break playback', async () => {
  A.onState(() => { throw new Error('x'); });
  assert.equal(await A.play('k1'), true);
});
