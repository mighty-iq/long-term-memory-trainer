// Playtest mode (on in test builds; a Settings switch otherwise, off by default): three taps after each exercise
// (fun, clarity, difficulty), a Note button on every screen, and "Copy playtest report" with the facts behind it:
// device, frame timings per screen, errors, performance, active time, screens visited, where the player quit.
// The report goes to the owner, so it keeps every device fact. Saved to the artifact database when one exists.
(function (M) { 'use strict';
  var on = false, data = null, cur = null, curStart = 0, raf = null, lastT = 0, noteBtn = null, db = null, saveTimer = null;

  function enabled() {
    return !!(typeof window !== 'undefined' && window.MACHI_BUILD && window.MACHI_BUILD.test) ||
      !!(M.store && M.store.state && M.store.settings().playtest);
  }
  function blankData() { return { v: 1, since: Date.now(), visits: [], ratings: [], notes: [], screens: {}, frames: {}, quit: null }; }
  function persist(now) {
    if (!data) return;
    if (now) { clearTimeout(saveTimer); saveTimer = null; M.store.side.set('pt', data); return; }
    if (!saveTimer) saveTimer = setTimeout(function () { saveTimer = null; M.store.side.set('pt', data); }, 1500);
  }
  function visit() { return data.visits[data.visits.length - 1]; }

  function closeScreen(t) {
    if (!cur) return;
    var s = data.screens[cur] = data.screens[cur] || { n: 0, ms: 0 };
    s.n++; s.ms += Math.max(0, t - curStart);
  }
  function track(name) {
    var t = Date.now();
    closeScreen(t);
    cur = name; curStart = t;
    var v = visit();
    if (v) { v.trail.push([name, t]); if (v.trail.length > 60) v.trail.shift(); }
    persist();
  }
  // Frame intervals per screen: count, sum, max, and a 1-ms histogram to 100 ms (+ overflow) for percentiles.
  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (document.hidden) { lastT = 0; return; }
    if (lastT && cur) {
      var dt = t - lastT, f = data.frames[cur] = data.frames[cur] || { n: 0, sum: 0, max: 0, hist: [] };
      f.n++; f.sum += dt; if (dt > f.max) f.max = dt;
      var b = Math.min(100, Math.floor(dt));
      f.hist[b] = (f.hist[b] || 0) + 1;
    }
    lastT = t;
  }
  function pct(f, q) {
    var need = f.n * q, acc = 0;
    for (var i = 0; i <= 100; i++) { acc += f.hist[i] || 0; if (acc >= need) return i; }
    return 100;
  }
  function markQuit() {
    if (!data) return;
    var r = M.app.runner && M.app.runner.where ? M.app.runner.where() : null;
    data.quit = { screen: cur, at: Date.now(), trial: r };
    var v = visit(); if (v) v.end = Date.now();
    closeScreen(Date.now()); curStart = Date.now();
    persist(true);
  }

  function start() {
    if (on) return;
    on = true;
    document.documentElement.classList.add('pt');
    data = M.store.side.get('pt') || blankData();
    if (!data.frames) data.frames = {};
    data.visits.push({ start: Date.now(), end: null, trail: [] });
    if (data.visits.length > 30) data.visits.shift();
    M.app.onScreen(track);
    if (M.app.current()) track(M.app.current());
    raf = requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', function () { if (document.hidden) markQuit(); });
    window.addEventListener('pagehide', markQuit);
    noteBtn = M.ui.button('Note', function () { note(); }, { cls: 'small pt-note', aria: 'Leave a playtest note about this screen' });
    noteBtn.setAttribute('data-rt-ignore', '1');
    document.body.appendChild(noteBtn);
    try {
      if (window.claude && typeof window.claude.use === 'function') Promise.resolve(window.claude.use('db')).then(function (d) { db = d || null; }, function () { db = null; });
    } catch (e) { db = null; }
    persist();
  }

  function note() {
    var h = M.ui.h, ta = h('textarea.pt-text', { rows: 4, maxlength: 1000, 'aria-label': 'Your note', placeholder: 'What did you notice on this screen?' });
    var screenName = cur || 'unknown';
    M.ui.dialog({ title: 'Note about this screen', cls: 'pt-dlg', focus: 'textarea',
      body: function (b) { b.appendChild(h('p.label', 'Screen: ' + screenName)); b.appendChild(ta); },
      actions: [{ label: 'Cancel', kind: 'quiet' }, { label: 'Save note', kind: 'primary', id: 'pt-save-note', onClick: function () {
        var t = ta.value.trim();
        if (t) { data.notes.push({ screen: screenName, at: Date.now(), text: t, trial: M.app.runner && M.app.runner.where ? M.app.runner.where() : null }); persist(true); M.ui.announce('Note saved'); }
      } }] });
  }

  // Three taps: fun, clarity, difficulty (1–5). cb(rating|null) after save or skip.
  function rate(exId, title, cb) {
    if (!on) { if (cb) cb(null); return null; }
    var h = M.ui.h, pick = {};
    var rows = [['fun', 'Fun', 'dull', 'fun'], ['clarity', 'Clarity', 'confusing', 'clear'], ['diff', 'Difficulty', 'too easy', 'too hard']];
    return M.ui.dialog({ title: 'Rate ' + (title || exId), cls: 'pt-dlg pt-rate', sheet: true, dismiss: false,
      body: function (b) {
        rows.forEach(function (r) {
          var group = h('div.pt-scale', { role: 'radiogroup', 'aria-label': r[1] });
          for (var v = 1; v <= 5; v++) (function (v) {
            var btn = h('button.pt-pt', { type: 'button', role: 'radio', 'aria-checked': 'false', data: { k: r[0], v: v } }, String(v));
            btn.addEventListener('click', function () {
              pick[r[0]] = v;
              Array.prototype.forEach.call(group.children, function (c) { var sel = +c.getAttribute('data-v') === v; c.setAttribute('aria-checked', sel ? 'true' : 'false'); c.classList.toggle('is-picked', sel); });
            });
            group.appendChild(btn);
          })(v);
          b.appendChild(h('div.pt-row', h('div.pt-lab', h('b', r[1]), h('span.label', '1 ' + r[2] + ' → 5 ' + r[3])), group));
        });
      },
      actions: [{ label: 'Skip', kind: 'quiet', onClick: function () { if (cb) cb(null); } },
        { label: 'Save', kind: 'primary', id: 'pt-save-rating', onClick: function () {
          var rec = { ex: exId, fun: pick.fun || null, clarity: pick.clarity || null, diff: pick.diff || null, at: Date.now() };
          data.ratings.push(rec); persist(true); if (cb) cb(rec);
        } }] });
  }

  function device() {
    var n = navigator, mm = function (q) { try { return matchMedia(q).matches; } catch (e) { return null; } };
    var tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { /* ignore */ }
    return { screen: screen.width + 'x' + screen.height, viewport: innerWidth + 'x' + innerHeight, dpr: devicePixelRatio,
      touch: n.maxTouchPoints || 0, coarse: mm('(pointer: coarse)'), hover: mm('(hover: hover)'), ua: n.userAgent,
      platform: (n.userAgentData && n.userAgentData.platform) || n.platform || '', lang: n.language, langs: (n.languages || []).join(','),
      tz: tz, tzOffsetMin: new Date().getTimezoneOffset(), memoryGB: n.deviceMemory || null, cores: n.hardwareConcurrency || null,
      dark: mm('(prefers-color-scheme: dark)'), reducedMotion: mm('(prefers-reduced-motion: reduce)'),
      standalone: mm('(display-mode: standalone)'), frame: window.self !== window.top, storage: M.store.mode + (M.store.reason ? ' (' + M.store.reason + ')' : ''),
      audio: M.audio ? M.audio.state() : null };
  }
  function perf() {
    var log = (M.store.state.log || []).filter(function (e) { return e.at >= (data.since || 0) && e.fmt !== 'study'; });
    var groups = {};
    log.forEach(function (e) {
      var k = (e.ex || '?') + '/' + (e.fmt || '?'), g = groups[k] = groups[k] || { n: 0, ok: 0, rts: [] };
      g.n++; if (e.correct) g.ok++; if (e.correct && e.rtMs != null) g.rts.push(e.rtMs);
    });
    var med = function (a) { if (!a.length) return null; var b = a.slice().sort(function (x, y) { return x - y; }); return b[b.length >> 1]; };
    var all = log.length, ok = log.filter(function (e) { return e.correct; }).length;
    return { trials: all, accuracy: all ? Math.round(ok / all * 100) : null,
      by: Object.keys(groups).sort().map(function (k) { var g = groups[k]; return k + ' n' + g.n + ' ' + Math.round(g.ok / g.n * 100) + '% rt' + (med(g.rts) != null ? (med(g.rts) / 1000).toFixed(2) + 's' : '-'); }) };
  }
  // Seconds per item in the districts by answer mode or question form (PLAN-v2 §12 M6): the time from one answer to the next
  // in the same session (reading, answering and feedback), capped at five minutes, because Word for word passages log no
  // response time of their own.
  function districtTimes() {
    var log = (M.store.state.log || []).filter(function (e) { return e && e.at >= (data.since || 0); });
    var groups = {}, prev = null, sid = function (e) { return String(e.id || '').replace(/-\d+$/, ''); };
    log.forEach(function (e) {
      var ex = e.ex || '', x = e.x || {};
      if (prev && /^(wfw|shelf|probe-wr|probe-sp)/.test(ex) && sid(e) === sid(prev) && e.at > prev.at && e.at - prev.at <= 300000) {
        var k = ex + '/' + (x.md || x.form || e.fmt || '?');
        (groups[k] = groups[k] || []).push(e.at - prev.at);
      }
      prev = e;
    });
    return Object.keys(groups).sort().map(function (k) {
      var a = groups[k].slice().sort(function (p, q) { return p - q; });
      return k + ' n' + a.length + ' median ' + (a[a.length >> 1] / 1000).toFixed(1) + 's';
    });
  }
  function iso(t) { try { return new Date(t).toISOString().replace('T', ' ').slice(0, 16) + ' UTC'; } catch (e) { return String(t); } }

  function report() {
    if (!data) data = M.store.side.get('pt') || blankData();
    closeScreen(Date.now()); curStart = Date.now();
    var B = window.MACHI_BUILD || {}, d = device(), p = perf(), L = [];
    var act = 0; (M.store.state.sessions || []).forEach(function (s) { act += s.activeMs || 0; });
    var run = M.app.runner && M.app.runner.activeMs ? M.app.runner.activeMs() : 0;
    L.push('Machi playtest report · ' + (B.version || '?') + (B.test ? ' test build' : '') + ' · ' + iso(Date.now()));
    L.push('Device: screen ' + d.screen + ' · viewport ' + d.viewport + ' · DPR ' + d.dpr + ' · touch ' + d.touch + (d.coarse ? ' (coarse)' : '') + ' · ' + d.platform +
      ' · lang ' + d.lang + ' · tz ' + d.tz + ' (' + d.tzOffsetMin + ') · memory ' + (d.memoryGB || '?') + ' GB · cores ' + (d.cores || '?'));
    L.push('Display: dark ' + d.dark + ' · reduced motion ' + d.reducedMotion + ' · standalone ' + d.standalone + ' · in frame ' + d.frame + ' · storage ' + d.storage +
      ' · audio ' + (d.audio ? d.audio.state + ', ' + d.audio.clips + ' clips' : 'none'));
    L.push('UA: ' + d.ua);
    L.push('Active time: ' + M.ui.fmtMs(act + run) + ' over ' + (M.store.state.sessions || []).length + ' sessions (+ current ' + M.ui.fmtMs(run) + ') · visits ' + data.visits.length);
    if (data.quit) L.push('Last quit: ' + (data.quit.screen || '?') + (data.quit.trial ? ' at trial ' + data.quit.trial.n + ' (' + data.quit.trial.ex + '/' + data.quit.trial.fmt + ')' : '') + ' · ' + iso(data.quit.at));
    L.push('Performance: ' + p.trials + ' trials · ' + (p.accuracy == null ? '-' : p.accuracy + '%') + ' correct' + (p.by.length ? ' · ' + p.by.join(' · ') : ''));
    var dt = districtTimes();
    L.push('District items (seconds per item by mode or form): ' + (dt.length ? dt.join(' · ') : 'none yet'));
    L.push('Ratings (fun/clarity/difficulty, 1-5): ' + (data.ratings.length ? data.ratings.map(function (r) { return r.ex + ' ' + (r.fun || '-') + '/' + (r.clarity || '-') + '/' + (r.diff || '-'); }).join(' · ') : 'none'));
    L.push('Notes: ' + (data.notes.length ? '' : 'none'));
    data.notes.forEach(function (n) { L.push('  [' + n.screen + (n.trial ? ' #' + n.trial.n : '') + '] ' + n.text.replace(/\s+/g, ' ')); });
    L.push('Screens (visits, time): ' + Object.keys(data.screens).map(function (k) { var s = data.screens[k]; return k + ' ' + s.n + 'x ' + M.ui.fmtMs(s.ms); }).join(' · '));
    L.push('Frames (n, median, p95, max, >50ms): ' + Object.keys(data.frames).map(function (k) { var f = data.frames[k]; var over = 0; for (var i = 50; i <= 100; i++) over += f.hist[i] || 0; return k + ' ' + f.n + ' ' + pct(f, 0.5) + '/' + pct(f, 0.95) + '/' + Math.round(f.max) + 'ms ' + over; }).join(' · '));
    var v = visit();
    if (v) L.push('This visit: ' + v.trail.map(function (x) { return x[0]; }).join(' > '));
    var errs = (M.errors && M.errors.list) || [];
    L.push('Errors: ' + (errs.length ? errs.length : 'none'));
    errs.slice(-12).forEach(function (e) { L.push('  ' + e.kind + ': ' + e.msg + (e.where ? ' @' + e.where : '')); });
    return L.join('\n');
  }

  // In a claude.ai artifact with a database, the report is also stored there (never blocks the UI).
  function saveDb(text) {
    try { if (db && M.store.state) db.doc('playtest/' + M.store.state.profile.id).set({ text: text || report(), at: Date.now() }).catch(function () {}); } catch (e) { /* no database here */ }
  }
  function copyReport() {
    var text = report();
    saveDb(text);
    return M.save.copy(text).then(function (ok) {
      if (ok) { M.ui.announce('Playtest report copied'); return true; }
      var h = M.ui.h, ta = h('textarea.pt-text', { rows: 10, readonly: true, 'aria-label': 'Playtest report' });
      ta.value = text;
      M.ui.dialog({ title: 'Copy this report', cls: 'pt-dlg', body: function (b) { b.appendChild(h('p.label', 'Copying is blocked here: select the text and copy it.')); b.appendChild(ta); setTimeout(function () { ta.select(); }, 30); },
        actions: [{ label: 'Done', kind: 'primary' }] });
      return false;
    });
  }
  function button() {
    var b = M.ui.button('Copy playtest report', function () { copyReport(); }, { cls: 'small pt-copy' });
    b.setAttribute('data-pt', 'copy');
    return b;
  }

  function init() {
    if (enabled()) start();
    if (M.store && M.store.on) M.store.on('settings', function () { if (!on && enabled()) start(); });
  }
  M.app = M.app || {};
  M.app.playtest = { init: init, on: function () { return on; }, rate: rate, note: note, report: report, copyReport: copyReport, saveDb: saveDb, button: button, markQuit: markQuit };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
