// Active-time clock (src/core/clock.js; kept under the shell's store-* test prefix): pauses, idle cap, double pause.
load('src/core/clock.js');
let t = 0;
const mk = () => M.clock.create({ now: () => t, idleMs: 10000 });

test('runs only while started and not paused', () => {
  t = 0; const c = mk();
  t = 5000; assert.equal(c.read(), 0, 'not started');
  c.start(); t = 8000; c.input();
  assert.equal(c.read(), 3000);
  c.pause('user'); t = 20000;
  assert.equal(c.read(), 3000, 'paused');
  c.resume('user'); t = 21000;
  assert.equal(c.read(), 4000);
  c.stop(); t = 30000; assert.equal(c.read(), 4000);
});

test('a second pause while paused keeps the first pause start; all reasons must clear', () => {
  t = 0; const c = mk(); c.start();
  t = 1000; c.pause('modal');
  t = 4000; c.pause('hidden');
  assert.equal(c.pausedAt(), 1000);
  c.resume('modal'); t = 6000;
  assert.equal(c.read(), 1000, 'still paused for the hidden tab');
  c.resume('hidden'); t = 7000;
  assert.equal(c.read(), 2000);
  c.pause('user'); c.pause('user');
  assert.deepEqual(c.reasons(), ['user']);
});

test('reading is capped at the idle limit past the last input (timers fire late after sleep)', () => {
  t = 0; const c = mk(); c.start();
  t = 2000; c.input();
  t = 600000; // the device slept
  assert.equal(c.read(), 12000, 'last input + idle cap');
  c.input(); t = 603000;
  assert.equal(c.read(), 15000, 'a new segment starts at the next input');
});

test('resuming counts as input; restoring adds earlier active time', () => {
  t = 0; const c = mk(); c.start(); c.add(30000);
  c.pause('user'); t = 50000; c.resume('user'); t = 59000;
  assert.equal(c.read(), 39000);
});
