// M.audio.defer (review round 1, S6): on a right answer the pop and its note sound first; the answer's clip waits for the
// window. A fake Web Audio context and a fake trial element stand in for the browser.
let started = [];
globalThis.window = globalThis;
globalThis.atob = (s) => Buffer.from(s, 'base64').toString('binary');
let trialEl = { isConnected: true };
globalThis.document = { querySelector: (sel) => (sel === '.trial' ? trialEl : null) };
function FakeCtx() {
  this.state = 'running'; this.destination = {};
  this.createBuffer = () => ({}); this.resume = () => Promise.resolve();
  this.decodeAudioData = (ab, ok) => { const b = { duration: 0.05 }; Promise.resolve().then(() => ok(b)); return undefined; };
  this.createBufferSource = () => { const s = { playbackRate: { value: 1 }, connect() {}, stop() {}, start() { setTimeout(() => s.onended && s.onended(), 40); } }; return s; };
}
globalThis.AudioContext = FakeCtx;
load('src/ui/audio.js');
const A = globalThis.M.audio;
globalThis.M.audioData = { k1: 'AAAA', k2: 'AAAA', k3: 'AAAA' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = () => Date.now();
A.onState((st, key) => { if (st === 'start') started.push([key, Date.now()]); });

test('a clip asked for inside the window waits for its end; busy() stays false meanwhile', async () => {
  started = []; trialEl = { isConnected: true };
  const a = t0(); A.defer(80);
  const p = A.play('k1');
  assert.equal(A.busy(), false); assert.equal(A.deferring(), true);
  await wait(30); assert.equal(started.length, 0, 'not yet');
  assert.equal(await p, true);
  assert.equal(started.length, 1); assert.ok(started[0][1] - a >= 70, 'started after the window: ' + Math.round(started[0][1] - a));
});
test('a clip playing when the window opens ends there; the latest request in the window wins; an extension moves the end', async () => {
  started = []; trialEl = { isConnected: true };
  const p0 = A.play('k1'); assert.equal(A.busy(), true);
  const a = t0(); A.defer(50); assert.equal(A.busy(), false, 'the prompt clip ended');
  const p1 = A.play('k2'), p2 = A.play('k3');
  A.defer(120);
  assert.equal(await p1, false, 'replaced'); assert.equal(await p2, true);
  assert.deepEqual(started.map((x) => x[0]), ['k1', 'k3']); assert.ok(started[1][1] - a >= 110, 'extended: ' + Math.round(started[1][1] - a));
  await p0;
});
test('the window belongs to its trial: when the trial has left, the waiting clip is dropped and a new clip plays at once', async () => {
  started = []; trialEl = { isConnected: true };
  A.defer(80);
  const p = A.play('k1');
  trialEl.isConnected = false; trialEl = { isConnected: true }; // the player moved on: a new trial is on screen
  const q = A.play('k2');
  assert.equal(A.busy(), true, 'the new trial’s clip plays at once');
  assert.equal(await p, false); assert.equal(await q, true);
  assert.deepEqual(started.map((x) => x[0]), ['k2']);
  // no new clip: the waiting one is dropped at the window's end
  started = []; const old = trialEl; A.defer(40); const r = A.play('k3'); old.isConnected = false; trialEl = { isConnected: true };
  assert.equal(await r, false); await wait(20); assert.equal(started.length, 0);
});
test('stop() drops the waiting clip', async () => {
  started = []; trialEl = { isConnected: true };
  A.defer(60); const p = A.play('k1'); A.stop();
  assert.equal(await p, false); await wait(80); assert.equal(started.length, 0);
  assert.equal(A.deferring(), false);
});
test('a window left over from the trial before ends when the next trial opens its own; the next replay waits as it should', async () => {
  started = []; trialEl = { isConnected: true };
  A.defer(150); const pa = A.play('k1');                          // trial A: its replay waits
  trialEl.isConnected = false; trialEl = { isConnected: true };   // the player moved on quickly: trial B is on screen
  A.defer(80);                                                     // B's right answer opens B's window
  assert.equal(await pa, false, 'A’s replay is dropped with A’s window');
  const pb = A.play('k2');
  assert.equal(A.busy(), false, 'B’s replay waits for B’s window');
  assert.equal(await pb, true); assert.deepEqual(started.map((x) => x[0]), ['k2']);
});
test('release() ends the window at once: the waiting clip plays now', async () => {
  started = []; trialEl = { isConnected: true };
  const a = Date.now(); A.defer(300); const p = A.play('k1');
  await wait(10); A.release();
  assert.equal(A.deferring(), false);
  assert.equal(await p, true); assert.ok(started[0][1] - a < 150, 'played early: ' + (started[0][1] - a));
});
