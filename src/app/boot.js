// Boot: version stamp, theme, storage check and load, audio unlock on the first tap, the router, recovery of an
// interrupted session (once), Home, the Chimera pop-up, and the one-time in-app-browser notice.
(function (M) { 'use strict';
  var B = window.MACHI_BUILD || { name: 'Machi', version: '0.0.0', test: false };
  var root = document.documentElement;
  root.setAttribute('data-version', B.version || '');
  if (B.test) root.classList.add('test-build');

  function applyTheme(t) {
    // v1.1 themes: 'night' (default), 'day', 'system' (follows the device); legacy values are mapped by the store
    root.setAttribute('data-theme', t || 'night');
  }
  M.app.applyTheme = applyTheme;

  function inAppNotice() {
    var ua = navigator.userAgent || '';
    if (!M.save.inAppBrowser() || /Claude/i.test(ua) || M.store.hasFlag('inapp')) return;
    M.app.notice('inapp', { cls: 'warn', text: 'You are in an in-app browser: progress and backups may not be saved here. For the best experience, open Machi in your phone’s browser.',
      onClose: function () { M.store.flag('inapp'); } });
  }

  function boot() {
    try {
      M.store.init({ version: B.version || '0.0.0' });
      applyTheme(M.store.settings().theme);
      M.save.prepare();
      M.audio.installUnlock();
      M.app.startRouter();
      M.store.on('change', function (e) { if (e && e.from === 'tab' && M.app.current() === 'home') M.app.go('home', null, { keepFocus: true }); });
      M.store.on('settings', function (s) { applyTheme(s.theme); });
      M.app.runner.recover();
      if (M.store.damaged) M.app.notice('damaged', { cls: 'warn', text: 'Saved progress on this device could not be read, so Machi started fresh. A copy of the old data was kept.' });
      M.app.playtest.init();
      M.app.go('home', null, { keepFocus: true });
      inAppNotice();
      M.app.chimera.onOpen();
      if (M.pwa) M.pwa.init(); // v2.0.1: the app install and offline use (src/app/pwa.js)
      root.setAttribute('data-ready', '1');
    } catch (e) {
      if (M.errors) M.errors.add('boot', e.message, e.stack ? String(e.stack).split('\n')[1] : '');
      var app = document.getElementById('app');
      if (app) { app.textContent = ''; var p = document.createElement('p'); p.className = 'boot-fail'; p.textContent = 'Machi could not start: ' + e.message; app.appendChild(p); }
      root.setAttribute('data-ready', 'failed');
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
