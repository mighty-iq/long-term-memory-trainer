// You › Training (the v1 Settings screen, split in v1.1): how to train (modes, with the Exam set-up), session length,
// retention target with projected minutes per day, romaji crutch, memory checks (extras), playtest switch. Also the
// backup helpers (M.app.exportBackup, used by the "not saved" banner, and M.app.backup for You › Backup); v2.0: the
// backup carries the Shelf's documents (M.store.exportFull).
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

  // The backup: the save plus the Shelf's documents (M.store.exportFull, read from the document store); the save alone
  // when there are none or reading them fails, without waiting (a download keeps the tap that asked for it)
  function exportBackup(msgEl) {
    var st = M.store.state, docs = st && st.mat && st.mat.docs ? Object.keys(st.mat.docs).length : 0;
    if (!docs || typeof M.store.exportFull !== 'function') return saveBackup(M.store.exportText(), msgEl);
    return M.store.exportFull().then(null, function () { return M.store.exportText(); }).then(function (text) { return saveBackup(text, msgEl); });
  }
  function saveBackup(text, msgEl) {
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
  // What came in, by kind: '46 kana, 120 words and 12 lines' ('' when nothing is new here).
  function newHere(ids) {
    var KINDS = [['k:', 'kana', 'kana'], ['w:', 'word', 'words'], ['g:', 'grammar point', 'grammar points'], ['mat/', 'idea from your Shelf', 'ideas from your Shelf'], ['', 'line', 'lines']], n = {}, out = [];
    (ids || []).forEach(function (id) { for (var i = 0; i < KINDS.length; i++) if (String(id).indexOf(KINDS[i][0]) === 0) { n[i] = (n[i] || 0) + 1; return; } });
    [0, 1, 2, 4, 3].forEach(function (i) { if (n[i]) out.push(n[i] + ' ' + KINDS[i][n[i] === 1 ? 1 : 2]); });
    return out.length < 2 ? out.join('') : out.slice(0, -1).join(', ') + ' and ' + out[out.length - 1];
  }
  // What an import did, in plain words (r: M.store.importText)
  function importNote(r) {
    var why = { 'not-json': 'That is not a Machi backup.', 'not-machi': 'That file is not a Machi backup.', damaged: 'That backup is damaged and could not be read.', newer: 'That backup comes from a newer version of Machi. Update first, then import it.' };
    if (!r.ok) return why[r.why] || 'That backup could not be imported.';
    var list = newHere(r.items), msg = r.again ? 'This backup is already in here. Nothing changed.'
      : !r.added && !r.joined && !r.sessions ? 'Everything in this backup is already here. Nothing changed.'
      : 'Backup added.' + (list ? ' New here: ' + list + '.' : '') + (r.joined ? ' What you had in both places keeps its longer history.' : '');
    if (r.dropped) msg += ' ' + r.dropped + (r.dropped === 1 ? ' damaged part was' : ' damaged parts were') + ' left out.';
    if (!r.saved) msg += ' This browser does not let Machi save, so it lasts only until you close this page.';
    return msg;
  }
  function importText(text, msgEl) {
    var r = M.store.importText(text), msg = importNote(r);
    if (msgEl) msgEl.textContent = msg;
    M.ui.announce(msg);
    // the Shelf's texts restore after the merge (IndexedDB, async): say what came back and what was skipped (review C4)
    if (r.ok && r.docs && typeof r.docs.then === 'function' && M.docstore && M.docstore.restoreNote) r.docs.then(function (d) {
      var n = M.docstore.restoreNote(d); if (n) { msg += ' ' + n; if (msgEl) msgEl.textContent = msg; M.ui.announce(n); }
    }, function () { /* restore never rejects; nothing to add */ });
    return r;
  }

  M.app.exportBackup = exportBackup;
  M.app.backup = { exportBackup: exportBackup, importText: importText, importNote: importNote, showText: showText };
  M.app.settingsUI = { seg: seg, field: field };
  // M.app.settings.extras.push(fn(page)): other owners add fields at the end of Training (CONTRACTS-2 §6)
  M.app.settings = Object.assign(M.app.settings || {}, { extras: (M.app.settings && M.app.settings.extras) || [] });
  // You › Training (v1.1: Settings split one level deep, R6 §2 #7): how to train (modes with the Exam set-up), session
  // length, how much to keep, romaji help, memory checks (extras) and playtest mode. Look, sound, backup and experiments
  // have their own pages under You (src/app/you.js).
  M.app.screens.settings = {
    render: function (root) {
      var h = M.ui.h, s = M.store.settings(), B = window.MACHI_BUILD || {};
      var put = function (k) { return function (v) { var p = {}; p[k] = v; M.store.setSettings(p); }; };
      var page = h('div.page.settings');
      page.appendChild(h('header.page-head', M.app.link('you', '\u2190 You', 'btn quiet small back'), h('h1', 'Training')));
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
      page.appendChild(field('Romaji help', 'Romaji under new kana during your first week, then it fades. You can keep it or switch it off.',
        seg('romaji', 'Romaji help', [{ v: 'fade', l: 'Fade out' }, { v: 'on', l: 'Always' }, { v: 'off', l: 'Never' }], s.romaji, put('romaji'))));
      (M.app.settings.extras || []).forEach(function (fn) { try { fn(page); } catch (e) { if (M.errors) M.errors.add('settings.extra', e.message); } });
      var pt = h('input#pt-switch', { type: 'checkbox', checked: !!(s.playtest || B.test), disabled: !!B.test });
      pt.addEventListener('change', function () { M.store.setSettings({ playtest: pt.checked }); M.app.go('settings', null, { replace: true }); });
      page.appendChild(field('Playtest mode', B.test ? 'On in this test build.' : 'Ratings after each exercise, a note button on every screen and a report to copy. Off by default.',
        h('label.switch', pt, h('span', 'Playtest mode'))));
      if (M.app.playtest.on()) page.appendChild(h('div.row', M.app.playtest.button()));
      root.appendChild(page);
      return null;
    }
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
