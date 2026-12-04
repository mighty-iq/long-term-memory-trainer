// App frame and router. Routing lives in memory; the hash is only a guarded mirror (#home, #prefs, …), because in a
// sandboxed preview history calls throw and an <a href="#…"> would navigate the frame away. One click listener
// handles every in-app link (a[data-go]). At most one history entry is pushed (leaving Home), so Back takes one tap.
(function (M) { 'use strict';
  var screens = {}, cur = null, curName = null, cleanup = null, listeners = [], pushed = false, frame = null;
  var HASH = { home: 'home', settings: 'prefs', sources: 'sources', session: 'session', results: 'results' };

  function mirror(name, push) {
    try {
      var url = '#' + (HASH[name] || name);
      if (push) { history.pushState({ machi: name }, '', url); pushed = true; }
      else history.replaceState({ machi: name }, '', url);
    } catch (e) { /* sandboxed preview: memory only */ }
  }

  function ensureFrame() {
    if (frame) return frame;
    var h = M.ui.h, app = document.getElementById('app') || document.body.appendChild(h('div#app'));
    M.ui.clear(app);
    var banners = h('div.banners#banners', { role: 'region', 'aria-label': 'Notices' });
    var main = h('main.screen#screen', { tabindex: '-1' });
    app.appendChild(banners); app.appendChild(main);
    frame = { app: app, banners: banners, main: main };
    return frame;
  }

  // go(name, params, { replace, fromPop })
  function go(name, params, o) {
    o = o || {};
    var s = screens[name];
    if (!s) { M.errors && M.errors.add('router', 'unknown screen ' + name); name = 'home'; s = screens.home; }
    if (cur && cur.canLeave && !o.force && cur.canLeave(name) === false) return false;
    var f = ensureFrame();
    if (cleanup) { try { cleanup(); } catch (e) { M.errors && M.errors.add('screen-cleanup', e.message); } }
    cleanup = null;
    var from = curName;
    cur = s; curName = name;
    M.ui.clear(f.main);
    f.main.setAttribute('data-screen', name);
    f.app.setAttribute('data-screen', name);
    document.documentElement.setAttribute('data-screen', name);
    if (!o.fromPop) mirror(name, name !== 'home' && from === 'home' && !pushed);
    if (name === 'home') pushed = false;
    try { cleanup = s.render(f.main, params || {}) || null; }
    catch (e) {
      M.errors && M.errors.add('screen-render', name + ': ' + e.message);
      f.main.appendChild(M.ui.h('div.panel', M.ui.h('h2', 'Something went wrong'), M.ui.h('p', 'This screen could not be shown.'),
        M.ui.h('a.btn', { href: '#home', data: { go: 'home' } }, 'Back to the town')));
    }
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
    if (!o.keepFocus) M.ui.focus(f.main);
    listeners.forEach(function (fn) { try { fn(name, from); } catch (e) { /* ignore */ } });
    renderBanners();
    return true;
  }

  function onPop() {
    if (curName === 'home') return;
    if (cur && cur.onBack) { cur.onBack(); return; }
    go('home', null, { fromPop: true });
    pushed = false;
  }

  // ---- lasting notices (storage modes, one-time notices) ----
  var notices = {};
  function notice(id, spec) { if (spec) notices[id] = spec; else delete notices[id]; renderBanners(); }
  function storageNotice() {
    var st = M.store, r = st.reason, out = null, h = M.ui.h;
    var exportBtn = function () { return M.ui.button('Export backup', function () { M.app.exportBackup(); }, { cls: 'small' }); };
    var reloadBtn = function () { return M.ui.button('Reload', function () { try { location.reload(); } catch (e) { /* ignore */ } }, { cls: 'small' }); };
    if (st.mode === 'memory') {
      if (r === 'blocked') out = { cls: 'warn', text: 'Not saved: this page cannot store progress here. It lasts until you close the page; export a backup to keep it.', act: exportBtn };
      else if (r === 'quota') out = { cls: 'warn', text: 'Not saved: storage is full. Export a backup to keep your progress.', act: exportBtn };
      else if (r === 'newer') out = { cls: 'warn', text: 'A newer version of Machi saved progress on this device. This tab will not overwrite it: reload to update.', act: reloadBtn };
      else if (r === 'reset-elsewhere') out = { cls: 'warn', text: 'Progress was reset in another tab. Reload this tab to continue.', act: reloadBtn };
    } else if (st.warn === 'big') out = { cls: 'info', text: 'Storage is getting full. Export a backup now and then.', act: exportBtn };
    if (!out) return null;
    return h('div.banner.' + out.cls, { role: 'status', data: { reason: r || st.warn || '' } }, h('span.banner-text', out.text), out.act());
  }
  var bannersLater = false;
  function renderBanners() {
    var f = ensureFrame(), h = M.ui.h;
    M.ui.clear(f.banners);
    var inSession = curName === 'session';
    var s = M.store && M.store.state ? storageNotice() : null;
    if (s) {
      if (inSession) f.banners.appendChild(h('div.banner.chip', { role: 'status' }, M.store.mode === 'memory' ? 'Not saved' : 'Storage nearly full'));
      else f.banners.appendChild(s);
    }
    if (inSession) return;
    Object.keys(notices).forEach(function (id) {
      var n = notices[id];
      var close = M.ui.button('OK', function () { notice(id, null); if (n.onClose) n.onClose(); }, { cls: 'small', aria: 'Dismiss notice' });
      f.banners.appendChild(h('div.banner.' + (n.cls || 'info'), { role: 'status', data: { notice: id } }, h('span.banner-text', n.text), close));
    });
  }

  function start() {
    ensureFrame();
    document.addEventListener('click', function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest('a[data-go]') : null;
      if (!a) return;
      ev.preventDefault();
      go(a.getAttribute('data-go'));
    });
    try { window.addEventListener('popstate', onPop); } catch (e) { /* ignore */ }
    // a storage notice that arrives while a trial is on screen waits for the feedback or a pause (no change mid-stimulus)
    if (M.store && M.store.on) M.store.on('mode', function () { if (M.app.runner && M.app.runner.inTrial && M.app.runner.inTrial()) bannersLater = true; else renderBanners(); });
  }

  M.app = M.app || {};
  M.app.screens = screens;
  M.app.go = go;
  M.app.current = function () { return curName; };
  M.app.onScreen = function (fn) { listeners.push(fn); };
  M.app.notice = notice;
  M.app.renderBanners = renderBanners;
  M.app.flushBanners = function () { if (bannersLater) { bannersLater = false; renderBanners(); } };
  M.app.frame = ensureFrame;
  M.app.startRouter = start;
  // In-app link: <a href="#prefs" data-go="settings">
  M.app.link = function (name, label, cls) { return M.ui.h('a' + M.ui.cls(cls), { href: '#' + (HASH[name] || name), data: { go: name } }, label); };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
