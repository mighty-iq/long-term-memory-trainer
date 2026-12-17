// The player's own API keys (PLAN-v2 §6; CONTRACTS-5 §3; R11 §3.1–3.2b). A key lives in memory, in this tab, until the
// page closes. "Remember on this device" keeps only an encrypted record, outside the save: the passphrase goes through
// PBKDF2-SHA-256 (600,000 iterations, a random 16-byte salt) to an AES-GCM key that encrypts the API key with a random
// 12-byte IV; the passphrase is never stored. This protects a shared or lost device and casual inspection; it cannot
// protect a key while the page itself is compromised (R11 §3.2b). Keys never enter the save, exports, playtest reports,
// logs or error texts: core.js scrubs every message with all() and the key shapes in validators.js. "Forget" clears the
// memory and the record. Records sit in localStorage under 'machi:ai:key:<route>' (so "Delete everything" removes them).
(function (M) { 'use strict';
  var params = { iterations: 600000, minPass: 8, prefix: 'machi:ai:key:' };
  var mem = {}, subs = [];
  function storage() { try { return typeof localStorage !== 'undefined' ? localStorage : (globalThis.localStorage || null); } catch (e) { return null; } }
  function subtle() { try { var c = globalThis.crypto; return c && c.subtle && typeof c.getRandomValues === 'function' ? c : null; } catch (e) { return null; } }
  function emit(route) { subs.slice().forEach(function (fn) { try { fn(route); } catch (e) { /* a listener never breaks keys */ } }); }
  var okRoute = function (r) { return typeof r === 'string' && /^[a-z]{2,16}$/.test(r); };

  function set(route, key) {
    if (!okRoute(route)) return false;
    var k = String(key == null ? '' : key).replace(/\s+/g, '');
    if (k) mem[route] = k; else delete mem[route];
    emit(route);
    return !!k;
  }
  function get(route) { return okRoute(route) && Object.prototype.hasOwnProperty.call(mem, route) ? mem[route] : null; }
  function has(route) { return !!get(route); }
  function all() { return Object.keys(mem).map(function (r) { return mem[r]; }); }
  // a short, safe hint for the screen: the last 4 characters of a key of 12 or more, nothing for a shorter one (review C9)
  function hint(route) { var k = get(route); return k && k.length >= 12 ? k.slice(-4) : ''; }

  // ---- base64 without btoa (also runs in test sandboxes) ----
  var B = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64(u8) {
    var s = '', i;
    for (i = 0; i + 2 < u8.length; i += 3) { var n = (u8[i] << 16) | (u8[i + 1] << 8) | u8[i + 2]; s += B[n >> 18 & 63] + B[n >> 12 & 63] + B[n >> 6 & 63] + B[n & 63]; }
    if (i < u8.length) { var m = u8[i] << 16 | ((i + 1 < u8.length ? u8[i + 1] : 0) << 8); s += B[m >> 18 & 63] + B[m >> 12 & 63] + (i + 1 < u8.length ? B[m >> 6 & 63] : '=') + '='; }
    return s;
  }
  function unb64(s) {
    var clean = String(s || '').replace(/[^A-Za-z0-9+/]/g, ''), out = [], buf = 0, bits = 0;
    for (var i = 0; i < clean.length; i++) { buf = (buf << 6) | B.indexOf(clean[i]); bits += 6; if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255); } }
    return new Uint8Array(out);
  }
  var enc = function (s) { return new TextEncoder().encode(s); };
  var dec = function (u8) { return new TextDecoder().decode(u8); };

  function derive(c, pass, salt, iter) {
    return c.subtle.importKey('raw', enc(pass), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return c.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function read(route) {
    var st = storage();
    if (!st || !okRoute(route)) return null;
    try { var r = JSON.parse(st.getItem(params.prefix + route) || 'null'); return r && r.v === 1 && r.ct && r.iv && r.salt ? r : null; } catch (e) { return null; }
  }
  function remembered(route) { return !!read(route); }
  function canRemember() { return !!(subtle() && storage()); }
  // remember(route, passphrase) → Promise<{ ok, why? }>: why 'no-key' | 'short' | 'unsupported' | 'failed'
  function remember(route, pass) {
    var key = get(route), c = subtle(), st = storage();
    if (!key) return Promise.resolve({ ok: false, why: 'no-key' });
    if (String(pass || '').length < params.minPass) return Promise.resolve({ ok: false, why: 'short' });
    if (!c || !st) return Promise.resolve({ ok: false, why: 'unsupported' });
    var salt = c.getRandomValues(new Uint8Array(16)), iv = c.getRandomValues(new Uint8Array(12));
    return derive(c, String(pass), salt, params.iterations).then(function (k) {
      return c.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, enc(key));
    }).then(function (ct) {
      st.setItem(params.prefix + route, JSON.stringify({ v: 1, kdf: 'PBKDF2-SHA-256', iter: params.iterations, cipher: 'AES-GCM', salt: b64(salt), iv: b64(iv), ct: b64(new Uint8Array(ct)) }));
      emit(route);
      return { ok: true };
    }).catch(function () { return { ok: false, why: 'failed' }; });
  }
  // unlock(route, passphrase) → Promise<{ ok, why? }>: why 'none' | 'wrong' | 'unsupported'
  function unlock(route, pass) {
    var r = read(route), c = subtle();
    if (!r) return Promise.resolve({ ok: false, why: 'none' });
    if (!c) return Promise.resolve({ ok: false, why: 'unsupported' });
    return derive(c, String(pass || ''), unb64(r.salt), r.iter | 0 || params.iterations).then(function (k) {
      return c.subtle.decrypt({ name: 'AES-GCM', iv: unb64(r.iv) }, k, unb64(r.ct));
    }).then(function (pt) { set(route, dec(new Uint8Array(pt))); return { ok: true }; }, function () { return { ok: false, why: 'wrong' }; });
  }
  // forget(route): the key leaves memory and the device (no route: every route)
  function forget(route) {
    var st = storage(), list = route ? [route] : Object.keys(mem).concat(['claude', 'anthropic', 'openrouter', 'gemini', 'openai']);
    list.forEach(function (r) { if (!okRoute(r)) return; delete mem[r]; if (st) { try { st.removeItem(params.prefix + r); } catch (e) { /* ignore */ } } });
    emit(route || '*');
  }

  M.aiKeys = { params: params, set: set, get: get, has: has, all: all, hint: hint, remember: remember, unlock: unlock, forget: forget, remembered: remembered,
    canRemember: canRemember, on: function (fn) { subs.push(fn); }, _b64: b64, _unb64: unb64 };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
