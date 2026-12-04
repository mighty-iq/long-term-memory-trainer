// One helper for every file the app hands to the player (backups, reports).
// Order: the claude.ai artifact `downloads` capability when it resolves; a Blob link elsewhere (not in an opaque,
// sandboxed frame or an in-app browser, where downloads are dropped); Copy as the fallback; a manual-copy text
// box as the last resort (the caller shows it when the result says how:'manual').
(function (M) { 'use strict';
  var dl = null;          // resolved downloads namespace, or null
  var asked = false;

  // Ask the artifact runtime early: claude.use() resolves later (null after ~10 s when nothing answers).
  function prepare() {
    if (asked) return;
    asked = true;
    try {
      var c = typeof window !== 'undefined' ? window.claude : null;
      if (c && typeof c.use === 'function') {
        Promise.resolve(c.use('downloads')).then(function (ns) { dl = ns || null; }, function () { dl = null; });
      }
    } catch (e) { dl = null; }
  }

  function opaqueFrame() {
    try { if (window.origin === 'null' || window.location.protocol === 'about:') return true; } catch (e) { return true; }
    try { return window.self !== window.top && !window.top.location.href; } catch (e) { return true; }
  }

  function inAppBrowser() {
    var ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    return /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|TikTok|musical_ly|BytedanceWebview|Snapchat|LinkedInApp|Pinterest/i.test(ua);
  }

  function copy(text) {
    return new Promise(function (resolve) {
      var done = false;
      function fallback() {
        if (done) return;
        done = true;
        try {
          var ta = document.createElement('textarea');
          ta.value = text; ta.setAttribute('readonly', '');
          ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select();
          var ok = document.execCommand && document.execCommand('copy');
          document.body.removeChild(ta);
          resolve(!!ok);
        } catch (e) { resolve(false); }
      }
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { done = true; resolve(true); }, fallback);
          return;
        }
      } catch (e) { /* fall through */ }
      fallback();
    });
  }

  function blobSave(name, text, mime) {
    try {
      var blob = new Blob([text], { type: mime || 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name; a.rel = 'noopener'; a.style.display = 'none';
      document.body.appendChild(a); a.click();
      setTimeout(function () { try { URL.revokeObjectURL(url); a.remove(); } catch (e) { /* ignore */ } }, 4000);
      return true;
    } catch (e) { return false; }
  }

  // Returns Promise<{ ok, how:'downloads'|'blob'|'copy'|'manual', why? }>. Never rejects.
  function file(name, text, opts) {
    opts = opts || {};
    prepare();
    var viaCopy = function (why) {
      return copy(text).then(function (ok) { return ok ? { ok: true, how: 'copy', why: why } : { ok: false, how: 'manual', why: why }; });
    };
    if (dl && typeof dl.save === 'function') {
      return Promise.resolve().then(function () { return dl.save({ filename: name, data: text }); }).then(
        function () { return { ok: true, how: 'downloads' }; },
        function (err) {
          var code = err && err.code;
          if (code === 'declined') return { ok: false, how: 'downloads', why: 'declined' };
          return viaCopy(code || 'unavailable');
        });
    }
    if (!opts.noBlob && !opaqueFrame() && !inAppBrowser() && blobSave(name, text, opts.mime)) {
      return Promise.resolve({ ok: true, how: 'blob' });
    }
    return viaCopy('no-download');
  }

  // Export filters (CONTRACTS-2 §6): fn(copy, kind) with kind 'backup' | 'pool' strips private fields from a deep copy
  // before it leaves the device; it may return a replacement object. Built in: Moments text leaves only in backups and
  // only when the player switched "include my Moments notes in backups" on (settings.momentsInBackup).
  var filters = [];
  function addFilter(fn) { if (typeof fn === 'function' && filters.indexOf(fn) < 0) filters.push(fn); return fn; }
  function applyFilters(copy, kind) {
    var out = copy;
    for (var i = 0; i < filters.length; i++) {
      try { var r = filters[i](out, kind); if (r && typeof r === 'object') out = r; }
      catch (e) { if (M.errors) M.errors.add('save.filter', e.message); }
    }
    return out;
  }
  function momentsText(o, kind) {
    var keep = kind === 'backup' && !!(o && o.profile && o.profile.settings && o.profile.settings.momentsInBackup);
    if (keep || !o) return o;
    var strip = function (m) { if (m && typeof m === 'object' && 'text' in m) { var c = {}; for (var k in m) if (k !== 'text') c[k] = m[k]; return c; } return m; };
    if (Array.isArray(o.moments)) o.moments = o.moments.map(strip);
    if (o.moments && typeof o.moments === 'object' && !Array.isArray(o.moments)) for (var id in o.moments) o.moments[id] = strip(o.moments[id]);
    if (o.game) for (var gk in o.game) if (gk.indexOf('moment:') === 0) o.game[gk] = strip(o.game[gk]);
    return o;
  }
  addFilter(momentsText);

  M.save = { prepare: prepare, file: file, copy: copy, inAppBrowser: inAppBrowser, opaqueFrame: opaqueFrame, addFilter: addFilter, applyFilters: applyFilters, filters: filters };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
