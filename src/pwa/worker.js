// Machi's service worker (v2.0.1), the source of the root file sw.js: tools/build.mjs puts the file lists in front of
// this text. Only the linked build (GitHub Pages, over https) registers it, through src/app/pwa.js; the single offline
// file, file:// pages, frames and test browsers never do.
//
// One cache per version holds the app shell (everything index.html loads) and, once saved, the files that load on
// demand (sound packs, the Shelf's import libraries). Every file is checked against the hash the build wrote, so a
// version is put together from one deploy only: GitHub Pages can serve an older copy for a few minutes after a deploy,
// and a mismatch makes the install fail and retry later instead of mixing versions. A new version waits until no page
// uses the old one (the next launch) or until the player taps "Update now" between sessions, never during one.
// Expects FILES = { version, shell: [[path, hash, bytes]], lazy: [[path, hash, bytes]] } defined above this text.
'use strict';
var PREFIX = 'machi-';
var CACHE = PREFIX + FILES.version;
var SCOPE = new URL(self.registration.scope);
var SHELL = {}, LAZY = {};
FILES.shell.forEach(function (f) { SHELL[f[0]] = f; });
FILES.lazy.forEach(function (f) { LAZY[f[0]] = f; });
function abs(p) { return new URL(p, SCOPE).href; }
function hex16(buf) {
  return crypto.subtle.digest('SHA-256', buf).then(function (d) {
    return Array.prototype.map.call(new Uint8Array(d).slice(0, 8), function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
  });
}
// fetch one listed file past the HTTP cache, check it, and keep it with its hash in a header
function fetchChecked(f) {
  return fetch(abs(f[0]), { cache: 'no-cache', credentials: 'same-origin' }).then(function (res) {
    if (!res.ok) throw new Error(f[0] + ': ' + res.status);
    return res.arrayBuffer().then(function (buf) {
      return hex16(buf).then(function (h) {
        if (h !== f[1]) throw new Error(f[0] + ': not this version yet');
        // the body is already decoded, so only the type travels with it (no length or encoding headers)
        var headers = new Headers({ 'content-type': res.headers.get('content-type') || 'application/octet-stream', 'x-machi-hash': f[1] });
        return new Response(buf, { status: 200, statusText: 'OK', headers: headers });
      });
    });
  });
}
function keep(cache, f) {
  return fetchChecked(f).then(function (res) { return cache.put(abs(f[0]), res.clone()).then(function () { return res; }); });
}

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (cache) {
    // files saved by an older version carry over when their content is the same, so an update does not download them again
    return caches.keys().then(function (keys) {
      var old = keys.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; });
      var all = FILES.shell.concat(FILES.lazy);
      return old.reduce(function (p, k) {
        return p.then(function () {
          return caches.open(k).then(function (oc) {
            return Promise.all(all.map(function (f) {
              return oc.match(abs(f[0])).then(function (r) {
                if (r && r.headers.get('x-machi-hash') === f[1]) return cache.match(abs(f[0])).then(function (have) { return have ? null : cache.put(abs(f[0]), r); });
                return null;
              });
            }));
          });
        });
      }, Promise.resolve());
    }).then(function () {
      // the shell in small batches; any failure fails the install, and the browser tries again on a later visit
      var todo = FILES.shell.slice();
      function next() {
        var batch = todo.splice(0, 6);
        if (!batch.length) return Promise.resolve();
        return Promise.all(batch.map(function (f) {
          return cache.match(abs(f[0])).then(function (have) { return have ? null : keep(cache, f); });
        })).then(next);
      }
      return next();
    });
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function keyOf(req) {
  var url = new URL(req.url);
  if (url.origin !== SCOPE.origin || url.pathname.indexOf(SCOPE.pathname) !== 0) return null;
  var p = decodeURIComponent(url.pathname.slice(SCOPE.pathname.length));
  if (req.mode === 'navigate') return p === '' || p === 'index.html' ? 'index.html' : null;
  return SHELL[p] || LAZY[p] ? p : null;
}

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var key = keyOf(e.request);
  if (!key) return; // not one of Machi's files (the guide, other pages, the AI helper's servers): the network as usual
  var f = SHELL[key] || LAZY[key];
  e.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(abs(key)).then(function (hit) {
      if (hit) return hit;
      // not saved yet (a sound pack on first use): fetch it, check it, keep it; if that fails, the plain network answer
      return keep(cache, f).catch(function () { return fetch(e.request); });
    });
  }));
});

function post(client, msg) { if (client && client.postMessage) client.postMessage(msg); }
function status() {
  return caches.open(CACHE).then(function (cache) {
    return Promise.all(FILES.lazy.map(function (f) { return cache.match(abs(f[0])).then(function (r) { return r ? f[2] : -f[2]; }); }));
  }).then(function (got) {
    var saved = got.filter(function (n) { return n > 0; });
    return { type: 'status', version: FILES.version, lazyFiles: FILES.lazy.length, lazySaved: saved.length,
      lazyBytes: got.reduce(function (a, n) { return a + Math.abs(n); }, 0), savedBytes: saved.reduce(function (a, n) { return a + n; }, 0) };
  });
}
var saving = null;
function saveAll(client) {
  if (saving) return saving;
  saving = caches.open(CACHE).then(function (cache) {
    var todo = FILES.lazy.slice(), done = 0, failed = 0;
    function next() {
      var f = todo.shift();
      if (!f) return null;
      return cache.match(abs(f[0])).then(function (have) { return have ? null : keep(cache, f); })
        .catch(function () { failed++; })
        .then(function () { done++; post(client, { type: 'saving', done: done, total: FILES.lazy.length }); return next(); });
    }
    return next().then(function () { return failed; });
  }).then(function (failed) {
    saving = null;
    return status().then(function (s) { s.type = 'saved'; s.failed = failed; post(client, s); });
  }, function () { saving = null; post(client, { type: 'saved', failed: -1 }); });
  return saving;
}

self.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.type === 'activate') self.skipWaiting();
  else if (d.type === 'status') e.waitUntil(status().then(function (s) { post(e.source, s); }));
  else if (d.type === 'saveAll') e.waitUntil(saveAll(e.source));
});
