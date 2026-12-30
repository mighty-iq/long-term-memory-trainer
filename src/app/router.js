// App frame and router. Routing lives in memory; the hash is only a guarded mirror (#today, #training, …), because in a
// sandboxed preview history calls throw and an <a href="#…"> would navigate the frame away. One click listener
// handles every in-app link (a[data-go]). Back (v2.1): history holds Today's entry and one entry for every step from it to
// where the player is, so a press of Back is one step: a sheet closes, a page goes to its parent, a tab to Today, a
// running session pauses, a paused one ends with its results; Back on Today leaves. src/app/back.js adds and leaves the
// entries (only after a tap, which browsers ask for); trail() below says which steps there are.
// v1.1 (CONTRACTS-3 §5; R6 §3.1): four tabs, Today, Town, Play and You, in a bar at the bottom of phones and a rail on
// the left from 900 px; hidden inside a session, placement and results, and until the first session is finished (day
// one has no navigation to learn). Screen names stay v1's (home = Today, free = Play, settings = You > Training) so
// links and tests keep working; today, play and training are aliases, and current() returns the screen's own name.
(function (M) { 'use strict';
  var screens = {}, cur = null, curName = null, curParams = null, cleanup = null, listeners = [], frame = null, lastTab = 'today';
  var hist = null; // the history keeper (src/app/back.js)
  var ALIAS = { today: 'home', play: 'free', training: 'settings', prefs: 'settings' };
  var HASH = { home: 'today', free: 'play', settings: 'training', you: 'you', town: 'town', sources: 'sources', session: 'session', results: 'results' };
  var NO_TABS = { session: 1, placement: 1, results: 1 };
  // the tab each screen belongs to; a screen reached from several tabs (cues, moments) keeps the tab it was opened from
  var TAB_OF = { ai: 'you', app: 'you', home: 'today', town: 'town', meters: 'town', free: 'play', you: 'you', settings: 'you', look: 'you', backup: 'you', experiments: 'you', pool: 'you', sources: 'you' };
  // Districts opens from Today, Town and You: like cues and moments it belongs to the tab it was opened from (fp2-ret)
  var ICON = {
    today: ['M3 19h18', 'M7.5 19a4.5 4.5 0 0 1 9 0', 'M12 5v2.5', 'M5.2 9.2l1.7 1.7', 'M18.8 9.2l-1.7 1.7'],
    town: ['M2.5 20h19', 'M4 20v-8.5l4.5-3.5 4.5 3.5V20', 'M13 20v-6l4-3 4 3v6', 'M7.5 20v-4h2v4'],
    play: ['M8 5.5v13l10.5-6.5z'],
    you: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4.5 20.5c1.4-3.6 4.2-5.5 7.5-5.5s6.1 1.9 7.5 5.5']
  };
  var TABS = [{ id: 'today', go: 'home', label: 'Today' }, { id: 'town', go: 'town', label: 'Town' }, { id: 'play', go: 'free', label: 'Play' }, { id: 'you', go: 'you', label: 'You' }];
  function resolve(name) { return ALIAS[name] || name; }

  function ensureFrame() {
    if (frame) return frame;
    var h = M.ui.h, app = document.getElementById('app') || document.body.appendChild(h('div#app'));
    M.ui.clear(app);
    var banners = h('div.banners#banners', { role: 'region', 'aria-label': 'Notices' });
    var main = h('main.screen#screen', { tabindex: '-1' });
    var tabs = h('nav.tabs#tabs', { 'aria-label': 'Main' }, TABS.map(function (t) {
      return h('a.tab', { href: '#' + (HASH[t.go] || t.go), data: { go: t.go, tab: t.id } },
        M.ui.svg('svg', { class: 'tab-ic', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, ICON[t.id].map(function (d) { return M.ui.svg('path', { d: d }); })),
        h('span.tab-l', t.label));
    }));
    app.appendChild(banners); app.appendChild(main); app.appendChild(tabs);
    frame = { app: app, banners: banners, main: main, tabs: tabs };
    return frame;
  }

  // ---- tabs ----
  // Day one has no tabs: they appear once a session is finished (or were shown before on this record).
  function tabsUnlocked() {
    var st = M.store && M.store.state;
    if (!st) return false;
    if ((st.sessions || []).length) return true;
    var v = st.game && st.game.v11;
    return !!(v && v.seenTabs);
  }
  function renderTabs() {
    var f = ensureFrame(), on = !!curName && !NO_TABS[curName] && tabsUnlocked();
    var tab = TAB_OF[curName] || lastTab;
    if (TAB_OF[curName]) lastTab = TAB_OF[curName];
    f.tabs.hidden = !on;
    document.documentElement.classList.toggle('has-tabs', on);
    Array.prototype.forEach.call(f.tabs.children, function (a) {
      if (a.getAttribute('data-tab') === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    // the first time the tabs show, remember it (state.game.v11.seenTabs, CONTRACTS-3 §4)
    if (on) {
      var st = M.store && M.store.state, v = st && st.game && st.game.v11;
      if (v && !v.seenTabs) { v.seenTabs = Date.now(); try { M.store.save('tabs'); } catch (e) { /* not saved: fine */ } }
    }
  }

  // go(name, params, { force, keepFocus }); history follows by itself, whoever asked for the screen
  function go(name, params, o) {
    o = o || {};
    name = resolve(name);
    var s = screens[name];
    if (!s) { M.errors && M.errors.add('router', 'unknown screen ' + name); name = 'home'; s = screens.home; }
    if (cur && cur.canLeave && !o.force && cur.canLeave(name) === false) return false;
    // a sheet belongs to the screen it was opened on (a link inside one left it lying over the next screen)
    if (cur && name !== curName && curName !== 'session' && M.ui.dialog.count()) M.ui.dialog.closeAll();
    var f = ensureFrame();
    if (cleanup) { try { cleanup(); } catch (e) { M.errors && M.errors.add('screen-cleanup', e.message); } }
    cleanup = null;
    var from = curName;
    cur = s; curName = name; curParams = params || null;
    M.ui.clear(f.main);
    f.main.setAttribute('data-screen', name);
    f.app.setAttribute('data-screen', name);
    document.documentElement.setAttribute('data-screen', name);
    if (hist) hist.changed();
    try { cleanup = s.render(f.main, params || {}) || null; }
    catch (e) {
      M.errors && M.errors.add('screen-render', name + ': ' + e.message);
      f.main.appendChild(M.ui.h('div.panel', M.ui.h('h2', 'Something went wrong'), M.ui.h('p', 'This screen could not be shown.'),
        M.ui.h('a.btn', { href: '#home', data: { go: 'home' } }, 'Back to the town')));
    }
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
    if (!o.keepFocus) M.ui.focus(f.main);
    renderTabs();
    listeners.forEach(function (fn) { try { fn(name, from); } catch (e) { /* ignore */ } });
    renderBanners();
    return true;
  }

  // ---- Back ----
  // Back's step up for a screen without its own: a page under a tab goes to the tab's root (Training and Sources to You,
  // as their on-screen back links say), a tab's root to Today, a session's results and placement to Today, and a page
  // opened from several tabs (cues, moments, the Shelf) to the tab it was opened from. The screens that name their own
  // parent (onBack) say the same as here: trail() counts the steps with it.
  var BACK_HOME = { results: 1, session: 1, placement: 1 };
  function parent(name) {
    if (name === 'pool') return 'meters';
    if ((name === 'ai' || name === 'districts') && !tabsUnlocked()) return 'home'; // day one has no tabs to go back to
    var t = TAB_OF[name] || (BACK_HOME[name] ? 'today' : lastTab), r = (ROOT[t] || ROOT.today)[0];
    return r === name ? 'home' : r;
  }
  // sheets Back can close, outside a session (a session's own sheet is one of its steps)
  function sheets() { var D = M.ui.dialog, top = D && D.top ? D.top() : null; return top && top.dismiss ? D.count() : 0; }
  // The steps from Today to where the player is: [{ n: screen, p: its parameters }]. A session says its own (running:
  // results, paused, running); a view inside a screen (a book on the Shelf) is one step above the screen.
  function trail() {
    var up = [], n = curName, p = curParams, i, k;
    if (cur && cur.trail) up = cur.trail().map(function (x) { return { n: x }; });
    else {
      for (i = 0; n && n !== 'home' && i < 8; i++) { up.unshift({ n: n, p: p }); if (!(p && p.view)) n = parent(n); p = null; }
      for (k = sheets(); k > 0; k--) up.push({ n: curName, sheet: true });
    }
    return [{ n: 'home' }].concat(up);
  }
  // The player went back; `to` is the depth of the entry they landed on (one lower, or several after a long press).
  function onBack(to) {
    if (curName === 'session') { cur.onBack(); return; } // always one step: a long press or a browser that steps over entries must not end a running session
    var t = trail(), n = t.length - 1, keep = t.filter(function (x) { return !x.sheet; }).length - 1;
    if (!n) return;
    to = Math.min(to, n - 1);
    if (to >= keep) { for (; n > to; n--) { var d = M.ui.dialog.top(); if (d) d.close(null); } return; }
    if (M.ui.dialog.count()) M.ui.dialog.closeAll();
    if (to === keep - 1 && cur.onBack && t[to].n !== curName) cur.onBack(); else go(t[to].n, t[to].p);
  }
  // The player went forward again: a page opens again, a paused session goes on; what cannot come back (results, an ended
  // session) changes nothing, and the entry is left again.
  function onForward(name) {
    if (curName === 'session') { if (cur.onForward) cur.onForward(); return; }
    if (name !== curName && screens[name] && !BACK_HOME[name] && !M.ui.dialog.count()) go(name);
  }
  function startBack() {
    if (!M.back) return;
    var ua = navigator.userActivation, seen = function (ev) { if (M.back.counts(ev, ua ? ua.isActive : undefined)) hist.acted(ev.type === 'click'); };
    hist = M.back.create({ history: window.history, trail: function () { return trail().map(function (x) { return x.n; }); }, back: onBack, forward: onForward,
      hash: function (n) { return HASH[n] || n; }, now: function () { return Date.now(); }, hidden: function () { return document.visibilityState === 'hidden'; },
      soon: function (fn) { Promise.resolve().then(fn).catch(function (e) { if (M.errors) M.errors.add('back', e.message); }); },
      later: function (fn, ms) { return setTimeout(fn, ms); }, cancel: function (id) { clearTimeout(id); }, onePerTap: /Gecko\/\d/.test(navigator.userAgent || '') });
    hist.start();
    try { history.scrollRestoration = 'manual'; } catch (e) { /* every screen starts at its top anyway */ }
    window.addEventListener('popstate', function (ev) { hist.popped(ev.state); });
    window.addEventListener('pageshow', function (ev) { if (ev.persisted) { hist.start(); hist.changed(); } });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) hist.changed(); });
    ['pointerdown', 'pointerup', 'mousedown', 'touchend', 'keydown', 'click'].forEach(function (t) { window.addEventListener(t, seen, { capture: true, passive: true }); });
    M.ui.dialog.onChange(function () { hist.changed(); });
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
      var close = M.ui.button(n.closeLabel || 'OK', function () { notice(id, null); if (n.onClose) n.onClose(); }, { cls: 'small', aria: 'Dismiss notice' });
      // a notice may carry one action of its own (v2.0.1: Install, Update now) before its dismiss button
      f.banners.appendChild(h('div.banner.' + (n.cls || 'info'), { role: 'status', data: { notice: id } }, h('span.banner-text', n.text), n.act ? n.act() : null, close));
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
    try { startBack(); } catch (e) { if (M.errors) M.errors.add('back', e.message); }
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
  // Back's state: changed() after a change of steps the router cannot see (a session pauses or goes on)
  M.app.back = { changed: function () { if (hist) hist.changed(); }, trail: trail, keeper: function () { return hist; } };
  M.app.tabs = { unlocked: tabsUnlocked, refresh: renderTabs, visible: function () { return !!frame && !frame.tabs.hidden; }, of: function (n) { return TAB_OF[resolve(n)] || null; } };
  M.app.resolve = resolve;
  // A back link for a screen reached from several tabs (cues, moments): to the root of the tab it was opened from.
  var ROOT = { today: ['home', 'Today'], town: ['town', 'Town'], play: ['free', 'Play'], you: ['you', 'You'] };
  M.app.backTarget = function () { return (ROOT[lastTab] || ROOT.today)[0]; };
  M.app.backLink = function (cls) { var r = ROOT[lastTab] || ROOT.today; return M.app.link(r[0], '\u2190 ' + r[1], cls || 'btn quiet small back'); };
  // In-app link: <a href="#training" data-go="settings">
  M.app.link = function (name, label, cls) { var n = resolve(name); return M.ui.h('a' + M.ui.cls(cls), { href: '#' + (HASH[n] || n), data: { go: n } }, label); };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
