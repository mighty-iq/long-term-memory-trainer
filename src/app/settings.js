// Settings: how to train (modes, with the Exam set-up), session length, retention target with projected minutes per
// day, theme, romaji crutch, playtest switch, backup export/import (and the Moments switch once Moments exist), and
// reset with a two-step in-app confirmation. Also M.app.exportBackup (used by the "not saved" banner).
(function (M) { 'use strict';
  function seg(name, label, opts, value, onPick) {
    var h = M.ui.h, group = h('div.seg', { role: 'radiogroup', 'aria-label': label, data: { name: name } });
    opts.forEach(function (o) {
      var b = h('button.seg-b', { type: 'button', role: 'radio', 'aria-checked': o.v === value ? 'true' : 'false', data: { v: String(o.v) } }, o.l);
      if (o.v === value) b.classList.add('is-picked');
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(group.children, function (c) { var sel = c === b; c.setAttribute('aria-checked', sel ? 'true' : 'false'); c.classList.toggle('is-picked', sel); });
        onPick(o.v);
      });
      group.appendChild(b);
    });
    return group;
  }
  function field(title, help, control) {
    var h = M.ui.h;
    return h('div.field', h('h3', title), help ? h('p.label', help) : null, control);
  }
  function localDate() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  function exportBackup(msgEl) {
    var text = M.store.exportText();
    return M.save.file('machi-backup-' + localDate() + '.json', text).then(function (r) {
      var msg = r.how === 'downloads' || r.how === 'blob' ? 'Backup saved as a file.' : r.how === 'copy' ? 'Copied to the clipboard. Downloads are blocked here, so paste it into a file (a text file or a note) and keep it.' : r.why === 'declined' ? 'Backup not saved.' : null;
      if (!msg) { showText(text); msg = 'Copying is blocked here: select the text in the box and save it yourself.'; }
      if (msgEl) { M.ui.clear(msgEl); msgEl.appendChild(M.ui.h('span', msg + ' ')); if (r.ok) msgEl.appendChild(M.app.chimera.invite('Comparing notes? Join the Chimera community on Discord')); }
      else M.ui.announce(msg);
      if (msgEl && msgEl.scrollIntoView) { try { msgEl.scrollIntoView({ block: 'nearest' }); } catch (e) { /* no scrolling */ } }
      return r;
    });
  }
  function showText(text) {
    var h = M.ui.h, ta = h('textarea.pt-text', { rows: 8, readonly: true, 'aria-label': 'Backup text' });
    ta.value = text;
    M.ui.dialog({ title: 'Your backup', body: function (b) { b.appendChild(h('p.label', 'Select all of this text and keep it in a file.')); b.appendChild(ta); setTimeout(function () { ta.select(); }, 30); },
      actions: [{ label: 'Done', kind: 'primary' }] });
  }
  function importText(text, msgEl) {
    var r = M.store.importText(text);
    var why = { 'not-json': 'That is not a Machi backup (not readable as JSON).', 'not-machi': 'That file is not a Machi backup.', damaged: 'That backup is damaged and could not be read.', newer: 'That backup comes from a newer version of Machi. Update first, then import it.' };
    var msg = r.ok ? 'Backup merged: ' + r.added + ' new ' + (r.added === 1 ? 'record' : 'records') + (r.dropped ? ', ' + r.dropped + ' damaged parts skipped' : '') + (r.saved ? '.' : ' (not saved: storage unavailable).') : why[r.why] || 'Import failed.';
    if (msgEl) msgEl.textContent = msg;
    M.ui.announce(msg);
    return r;
  }

  M.app.exportBackup = exportBackup;
  // M.app.settings.extras.push(fn(page)): other owners add fields before the Reset zone (CONTRACTS-2 §6)
  M.app.settings = Object.assign(M.app.settings || {}, { extras: (M.app.settings && M.app.settings.extras) || [] });
  M.app.screens.settings = {
    render: function (root) {
      var h = M.ui.h, s = M.store.settings(), B = window.MACHI_BUILD || {};
      var put = function (k) { return function (v) { var p = {}; p[k] = v; M.store.setSettings(p); if (k === 'theme') M.app.applyTheme(v); }; };
      var page = h('div.page.settings');
      page.appendChild(h('header.page-head', M.app.link('home', '← Town', 'btn quiet small back'), h('h1', 'Settings')));
      var examSlot = h('div.exam-slot');
      var showExam = function (mode) { M.ui.clear(examSlot); if (mode === 'exam') examSlot.appendChild(M.app.modesUI.examPanel()); };
      page.appendChild(field('How to train', 'One record, five ways to use it. You can switch at any time.', h('div', M.app.modesUI.modeField(showExam), examSlot)));
      showExam(s.mode);
      page.appendChild(field('Session length', 'Short sessions on most days beat one long one.',
        seg('minutes', 'Session length', [{ v: 5, l: '5 min' }, { v: 10, l: '10 min' }, { v: 15, l: '15 min' }, { v: 20, l: '20 min' }], s.minutes, put('minutes'))));
      var retNow = h('p.label.ret-now', { role: 'status', data: { ret: 'now' } });
      function nowLine(v) {
        var w = []; try { w = M.modes.workload(M.store.state, { now: Date.now() }); } catch (e) { w = []; }
        var x = w.filter(function (y) { return y.r === v; })[0];
        retNow.textContent = x ? 'At ' + Math.round(v * 100) + '%, your own items need about ' + (x.minutes < 1 ? 'less than a minute' : Math.round(x.minutes) + ' min') + ' of reviews a day.' : 'At ' + Math.round(v * 100) + '%: the minutes appear once you have met some items.';
      }
      page.appendChild(field('How much to keep', 'The share of items you should still recall when each review comes due. Higher keeps more and asks for more reviews: the minutes are the reviews your own items will need a day over the next month, at your pace.',
        h('div', seg('retention', 'Retention target', M.app.modesUI.retentionOptions(), s.retention, function (v) { put('retention')(v); nowLine(v); }), retNow)));
      nowLine(s.retention);
      page.appendChild(field('Look', null, seg('theme', 'Theme', [{ v: 'auto', l: 'Auto' }, { v: 'light', l: 'Day sheet' }, { v: 'dark', l: 'Night survey' }], s.theme, put('theme'))));
      page.appendChild(field('Romaji help', 'Romaji under new kana during your first week, then it fades. You can keep it or switch it off.',
        seg('romaji', 'Romaji help', [{ v: 'fade', l: 'Fade out' }, { v: 'on', l: 'Always' }, { v: 'off', l: 'Never' }], s.romaji, put('romaji'))));
      var xs = h('input#xp-switch', { type: 'checkbox', checked: s.experiments !== false });
      xs.addEventListener('change', function () { M.store.setSettings({ experiments: xs.checked }); });
      page.appendChild(field('Your experiments', 'In your first weeks Machi tests two ideas on your own words: spaced against crammed practice, and changing scenes against one steady scene. You see your own numbers, then everything moves to what worked better.',
        h('label.switch', xs, h('span', 'Run my experiments'))));
      var pt = h('input#pt-switch', { type: 'checkbox', checked: !!(s.playtest || B.test), disabled: !!B.test });
      pt.addEventListener('change', function () { M.store.setSettings({ playtest: pt.checked }); M.app.go('settings', null, { replace: true }); });
      page.appendChild(field('Playtest mode', B.test ? 'On in this test build.' : 'Ratings after each exercise, a note button on every screen and a report to copy. Off by default.',
        h('label.switch', pt, h('span', 'Playtest mode'))));
      if (M.app.playtest.on()) page.appendChild(h('div.row', M.app.playtest.button()));

      var msg = h('p.label.msg', { role: 'status' });
      var file = h('input.hidden', { type: 'file', accept: '.json,application/json,text/plain', 'aria-label': 'Choose a backup file' });
      file.addEventListener('change', function () {
        var f = file.files && file.files[0];
        if (!f) return;
        var rd = new FileReader();
        rd.onload = function () { importText(String(rd.result || ''), msg); };
        rd.onerror = function () { msg.textContent = 'That file could not be read.'; };
        rd.readAsText(f);
        file.value = '';
      });
      var paste = h('textarea.pt-text', { rows: 3, 'aria-label': 'Paste backup text', placeholder: 'Paste backup text here' });
      var backup = h('div.field', h('h3', 'Backup'), h('p.label', 'Your progress lives only on this device. A backup moves it to another device or keeps it safe; importing merges, it never wipes.'),
        h('div.row', M.ui.button('Export backup', function () { exportBackup(msg); }, { cls: 'small', data: { act: 'export' } }),
          M.ui.button('Import backup', function () { file.click(); }, { cls: 'small', data: { act: 'import' } })),
        file, msg,
        h('details.paste', h('summary', 'Paste a backup instead'), paste, M.ui.button('Import pasted text', function () { importText(paste.value, msg); }, { cls: 'small' })));
      if (M.moments) {
        var mo = h('input#moments-switch', { type: 'checkbox', checked: !!s.momentsInBackup });
        mo.addEventListener('change', function () { M.store.setSettings({ momentsInBackup: mo.checked }); });
        backup.appendChild(h('label.switch', mo, h('span', 'Include my Moments notes in backups (they never go into shared exports)')));
      }
      page.appendChild(backup);

      var danger = h('div.field.danger', h('h3', 'Reset'));
      var step2 = h('div.confirm.hidden', h('p', 'This deletes all progress on this device. Export a backup first if you might want it back.'),
        h('div.row', M.ui.button('Cancel', function () { step2.classList.add('hidden'); step1.classList.remove('hidden'); }, { cls: 'small' }),
          M.ui.button('Delete everything', function () { M.store.reset(); M.app.applyTheme('auto'); M.app.go('home'); }, { cls: 'small primary', data: { act: 'reset-confirm' } })));
      var step1 = M.ui.button('Reset progress…', function () { step1.classList.add('hidden'); step2.classList.remove('hidden'); }, { cls: 'small', data: { act: 'reset' } });
      danger.appendChild(step1); danger.appendChild(step2);
      (M.app.settings.extras || []).forEach(function (fn) { try { fn(page); } catch (e) { if (M.errors) M.errors.add('settings.extra', e.message); } });
      page.appendChild(danger);

      page.appendChild(h('footer.page-foot', h('nav.links', M.app.link('sources', 'Sources and licences'), M.app.chimera.link('Chimera Discord')),
        h('p.label', 'Machi ' + (B.version || '') + (B.test ? ' · test build' : '') + ' · storage: ' + (M.store.mode === 'local' ? 'on this device' : 'not saved (' + (M.store.reason || '') + ')'))));
      root.appendChild(page);
      return null;
    }
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
