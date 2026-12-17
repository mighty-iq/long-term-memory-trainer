// Keys (src/ai/keys.js; CONTRACTS-5 §3; R11 §3.2b): in memory by default; "remember" stores only a record encrypted with
// a passphrase (PBKDF2-SHA-256, at least 310,000 iterations, AES-GCM, random salt and IV), outside the save; a wrong
// passphrase unlocks nothing; forget clears memory and the record. Also the validators' key scrubber.
const realm = Buffer.constructor('return this')();
globalThis.crypto = realm.crypto;
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; },
  key: (i) => Object.keys(store)[i] || null, get length() { return Object.keys(store).length; } };
load('src/ai/validators.js');
load('src/ai/keys.js');
const K = M.aiKeys, KEY = 'sk-ant-api03-REMEMBERME-0123456789abcdefABCDEF';

test('memory: set, get, has, hint; forget clears', () => {
  K.forget();
  assert.equal(K.has('anthropic'), false);
  K.set('anthropic', '  ' + KEY + '\n');
  assert.equal(K.get('anthropic'), KEY, 'spaces and new lines from a paste are dropped');
  assert.equal(K.hint('anthropic'), 'CDEF', 'the last 4 characters only');
  K.set('openai', 'short-key'); assert.equal(K.hint('openai'), '', 'a short key shows nothing of itself'); K.forget('openai');
  assert.deepEqual(K.all(), [KEY]);
  K.forget('anthropic');
  assert.equal(K.get('anthropic'), null);
  assert.equal(K.set('../x', 'k'), false, 'odd route names are refused');
});

test('remember: an encrypted record outside the save; the key itself never stored', async () => {
  K.forget(); K.set('anthropic', KEY);
  assert.deepEqual(await K.remember('anthropic', 'short'), { ok: false, why: 'short' });
  assert.deepEqual(await K.remember('openai', 'long enough pass'), { ok: false, why: 'no-key' });
  const r = await K.remember('anthropic', 'correct horse battery');
  assert.equal(r.ok, true);
  const raw = store['machi:ai:key:anthropic'];
  assert.ok(raw, 'stored under machi:ai:key:<route>');
  const rec = JSON.parse(raw);
  assert.equal(rec.v, 1); assert.equal(rec.kdf, 'PBKDF2-SHA-256'); assert.equal(rec.cipher, 'AES-GCM');
  assert.ok(rec.iter >= 310000, 'iterations ' + rec.iter);
  assert.equal(K._unb64(rec.salt).length, 16); assert.equal(K._unb64(rec.iv).length, 12);
  for (let i = 0; i + 8 <= KEY.length; i++) assert.ok(raw.indexOf(KEY.slice(i, i + 8)) < 0, 'no 8-character piece of the key in the record');
  assert.ok(raw.indexOf('correct horse') < 0, 'the passphrase is never stored');
  assert.equal(K.remembered('anthropic'), true);
  const first = rec.ct;
  await K.remember('anthropic', 'correct horse battery');
  const rec2 = JSON.parse(store['machi:ai:key:anthropic']);
  assert.notEqual(rec2.ct, first); assert.notEqual(rec2.salt, rec.salt); assert.notEqual(rec2.iv, rec.iv);
});

test('unlock: the right passphrase brings the key back, a wrong one nothing; forget removes the record', async () => {
  K.set('anthropic', '');
  assert.equal(K.has('anthropic'), false);
  assert.deepEqual(await K.unlock('anthropic', 'wrong passphrase'), { ok: false, why: 'wrong' });
  assert.equal(K.has('anthropic'), false);
  assert.deepEqual(await K.unlock('anthropic', 'correct horse battery'), { ok: true });
  assert.equal(K.get('anthropic'), KEY);
  K.forget('anthropic');
  assert.equal(K.remembered('anthropic'), false);
  assert.equal(store['machi:ai:key:anthropic'], undefined);
  assert.deepEqual(await K.unlock('anthropic', 'correct horse battery'), { ok: false, why: 'none' });
});

test('base64 round trip; the scrubber removes key shapes and exact keys', () => {
  const bytes = new Uint8Array(257); for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 37 + 11) & 255;
  for (const n of [0, 1, 2, 3, 16, 255, 256, 257]) assert.deepEqual(Array.from(K._unb64(K._b64(bytes.slice(0, n)))), Array.from(bytes.slice(0, n)));
  assert.equal(Buffer.from(bytes.slice(0, 20)).toString('base64'), K._b64(bytes.slice(0, 20)));
  const S = M.aiCheck.scrub;
  for (const k of [KEY, 'sk-or-v1-abcdef0123456789abcdef', 'sk-proj-ABCDEFGHIJKLMNOPQRST', 'AIzaSyA-0123456789abcdefghijklmnop', 'sk-0123456789abcdefghij']) {
    const out = S('Incorrect API key provided: ' + k + '. Bearer ' + k);
    assert.ok(out.indexOf(k) < 0 && out.indexOf(k.slice(4, 14)) < 0, out);
  }
  assert.equal(S('my odd key is plainsecret123 ok', ['plainsecret123']), 'my odd key is [key] ok');
});
