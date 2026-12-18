// You (v1.1; CONTRACTS-3 §5; R6 §3.1, §3.4): settings and community, one level deep. The hub lists Districts (v2.0,
// src/app/districts.js), Training, Look and sound, Backup and import, Your experiments, Moments, Cues, Pooling, Sources and licences, each with a one-line
// summary, then the permanent Chimera link and the version. Pages: 'look' (theme, town look, effects volume, melody,
// vibration, captions), 'backup' (export, import, reset) and 'experiments' (the switch, results, and lines other owners
// add through M.app.you.experiments.push(fn(page))). Training is the 'settings' screen (src/app/settings.js).
(function (M) { 'use strict';
  var you = M.app.you = M.app.you || {};
  you.experiments = you.experiments || [];
  function head(title, back) {
    var h = M.ui.h;
    return h('header.page-head', back ? M.app.link(back[0], '← ' + back[1], 'btn quiet small back') : null, h('h1', title));
  }
  function row(go, title, summary) {
    var h = M.ui.h;
    return h('li', h('a.you-row', { href: '#' + go, data: { go: go } }, h('span.you-t', h('b', title), summary ? h('span.muted', summary) : null), h('span.you-chev', { 'aria-hidden': 'true' }, '›')));
  }
  function sw(id, checked, label, onChange) {
    var h = M.ui.h, i = h('input#' + id, { type: 'checkbox', checked: !!checked });
    i.addEventListener('change', function () { onChange(i.checked); });
    return h('label.switch', i, h('span', label));
  }
  function xpSummary() {
    if (M.store.settings().experiments === false) return 'Off';
    if (!M.experiments) return null;
    try {
      var all = M.experiments.status(M.store.state, Date.now(), new Date().getTimezoneOffset());
      // all three tests behind the one switch: spacing, scenes and the celebration test (review S11)
      var ph = ['sp', 'sc', 'wx'].map(function (id) { return all[id] && all[id].phase; });
      if (ph.indexOf('ready') >= 0) return 'A result is ready';
      if (ph.indexOf('running') >= 0 || ph.indexOf('waiting') >= 0) return 'Running on your own words';
      if (ph.indexOf('revealed') >= 0) return 'Results in';
    } catch (e) { return null; }
    return 'Three tests on your own words';
  }

  M.app.screens.you = {
    render: function (root) {
      var h = M.ui.h, s = M.store.settings(), B = window.MACHI_BUILD || {}, tabs = M.app.tabs && M.app.tabs.visible();
      var mode = M.modes ? M.modes.info(s.mode) : { name: 'Guided' };
      var page = h('div.page.you');
      page.appendChild(head('You', tabs ? null : ['home', 'Today']));
      var theme = { night: 'Night', day: 'Day', system: 'Matches your device' }[s.theme] || 'Night';
      var list = h('ul.you-list',
        M.app.screens.districts && M.app.districts ? row('districts', 'Districts', M.app.districts.summary()) : null,
        M.app.screens.ai && M.app.ai ? row('ai', 'AI helper', M.app.ai.summary()) : null,
        row('settings', 'Training', mode.name + ' · ' + s.minutes + ' min · keep ' + Math.round(s.retention * 100) + '%'),
        row('look', 'Look and sound', theme + ' · effects ' + (s.sfx === 0 ? 'off' : Math.round((s.sfx == null ? 0.6 : s.sfx) * 100) + '%')),
        row('backup', 'Backup and import', 'Your progress lives only on this device'),
        M.app.screens.app && M.pwa ? row('app', 'Machi as an app', M.pwa.summary()) : null,
        row('experiments', 'Your experiments', xpSummary()),
        M.app.screens.moments ? row('moments', 'Moments', 'Your one-line notes and their replays') : null,
        M.app.screens.cues ? row('cues', 'Cues and pop-ups', 'Everyday cues and the words that came to mind') : null,
        M.app.screens.pool ? row('pool', 'Pooling', 'Compare exports with other players') : null,
        row('sources', 'Sources and licences', 'Where the words, sounds and fonts come from'));
      page.appendChild(h('nav.you-nav', { 'aria-label': 'Settings and more' }, list));
      page.appendChild(h('section.you-chimera', { 'aria-label': 'Chimera community' },
        h('p', 'Machi was built by the Chimera community on Discord. Questions, ideas and results are welcome there.'), M.app.chimera.linkBtn('Join the Chimera Discord')));
      if (M.app.playtest.on()) page.appendChild(h('div.row', M.app.playtest.button()));
      page.appendChild(h('p.label.ver', 'Machi ' + (B.version || '') + (B.test ? ' · test build' : '') + ' · storage: ' + (M.store.mode === 'local' ? 'on this device' : 'not saved (' + (M.store.reason || '') + ')')));
      root.appendChild(page);
      return null;
    }
  };

  M.app.screens.look = {
    render: function (root) {
      var h = M.ui.h, s = M.store.settings(), U = M.app.settingsUI;
      var put = function (k) { return function (v) { var p = {}; p[k] = v; M.store.setSettings(p); if (k === 'theme' && M.app.applyTheme) M.app.applyTheme(v); }; };
      var page = h('div.page.look');
      page.appendChild(head('Look and sound', ['you', 'You']));
      page.appendChild(U.field('Theme', 'Night is the default; Day is lighter; Match my device follows your phone or computer.',
        U.seg('theme', 'Theme', [{ v: 'night', l: 'Night' }, { v: 'day', l: 'Day' }, { v: 'system', l: 'Match my device' }], s.theme, put('theme'))));
      if (M.ui.level && typeof M.ui.level.looks === 'function') {
        var lk = h('div.look-town');
        try { M.ui.level.looks(lk); } catch (e) { if (M.errors) M.errors.add('you.looks', e.message); }
        if (lk.childNodes.length) page.appendChild(U.field('Town look', 'Lantern colours, skies and roofs you unlock as your level grows.', lk));
      }
      var vol = h('input#sfx-vol.range', { type: 'range', min: '0', max: '100', step: '10', value: String(Math.round((s.sfx == null ? 0.6 : s.sfx) * 100)), 'aria-label': 'Effects volume' });
      var volOut = h('output.label', { for: 'sfx-vol' }, vol.value + '%');
      vol.addEventListener('input', function () { volOut.textContent = vol.value + '%'; });
      vol.addEventListener('change', function () { M.store.setSettings({ sfx: Math.max(0, Math.min(1, Number(vol.value) / 100)) }); });
      page.appendChild(U.field('Sound effects', 'Short notes on right answers and between blocks; never over a spoken clip.', h('div.vol-row', vol, volOut)));
      page.appendChild(U.field('Melody', 'Each right answer plays the next note of a short tune; a miss plays nothing and never resets it.',
        sw('melody-switch', s.melody !== false, 'Play the block melody', function (v) { M.store.setSettings({ melody: v }); })));
      page.appendChild(U.field('Vibration', 'A short tap on right answers, where your phone supports it.',
        sw('haptics-switch', s.haptics !== false, 'Vibrate on right answers', function (v) { M.store.setSettings({ haptics: v }); })));
      page.appendChild(U.field('Captions', 'Shows what each clip says, for when you cannot listen. Listening questions then become reading questions.',
        sw('captions-switch', !!s.captions, 'Show captions', function (v) { M.store.setSettings({ captions: v }); })));
      // Disclosure the Supertonic 3 licence asks for (OpenRAIL-M, Attachment A (e)); DATA-LICENSES.md and the guide say it too
      page.appendChild(h('p.label.voices-note', 'Every voice in Machi, Japanese and English, is machine-generated: computer speech, not a recording of a person. Credits are under Sources and licences.'));
      root.appendChild(page);
      return null;
    },
    onBack: function () { M.app.go('you', null, { fromPop: true }); }
  };

  M.app.screens.backup = {
    render: function (root) {
      var h = M.ui.h, s = M.store.settings(), BK = M.app.backup;
      var page = h('div.page.backup');
      page.appendChild(head('Backup and import', ['you', 'You']));
      var msg = h('p.label.msg', { role: 'status' });
      var file = h('input.hidden', { type: 'file', accept: '.json,application/json,text/plain', 'aria-label': 'Choose a backup file' });
      file.addEventListener('change', function () {
        var f = file.files && file.files[0];
        if (!f) return;
        var rd = new FileReader();
        rd.onload = function () { BK.importText(String(rd.result || ''), msg); };
        rd.onerror = function () { msg.textContent = 'That file could not be read.'; };
        rd.readAsText(f);
        file.value = '';
      });
      var paste = h('textarea.pt-text', { rows: 3, 'aria-label': 'Paste backup text', placeholder: 'Paste backup text here' });
      var backup = h('div.field', h('p', 'Your progress lives only on this device. A backup moves it to another device or keeps it safe; importing merges, it never wipes.'),
        h('div.row', M.ui.button('Export backup', function () { BK.exportBackup(msg); }, { cls: 'small primary', data: { act: 'export' } }),
          M.ui.button('Import backup', function () { file.click(); }, { cls: 'small', data: { act: 'import' } })),
        file, msg,
        h('details.paste', h('summary', 'Paste a backup instead'), paste, M.ui.button('Import pasted text', function () { BK.importText(paste.value, msg); }, { cls: 'small' })));
      if (M.moments) backup.appendChild(sw('moments-switch', !!s.momentsInBackup, 'Include my Moments notes in backups (they never go into shared exports)', function (v) { M.store.setSettings({ momentsInBackup: v }); }));
      page.appendChild(backup);
      var danger = h('div.field.danger', h('h3', 'Reset'));
      var step2 = h('div.confirm.hidden', h('p', 'This deletes all progress on this device. Export a backup first if you might want it back.'),
        h('div.row', M.ui.button('Cancel', function () { step2.classList.add('hidden'); step1.classList.remove('hidden'); }, { cls: 'small' }),
          M.ui.button('Delete everything', function () { M.store.reset(); if (M.app.applyTheme) M.app.applyTheme(M.store.settings().theme); M.app.go('home'); }, { cls: 'small primary', data: { act: 'reset-confirm' } })));
      var step1 = M.ui.button('Reset progress…', function () { step1.classList.add('hidden'); step2.classList.remove('hidden'); }, { cls: 'small', data: { act: 'reset' } });
      danger.appendChild(step1); danger.appendChild(step2);
      page.appendChild(danger);
      root.appendChild(page);
      return null;
    },
    onBack: function () { M.app.go('you', null, { fromPop: true }); }
  };

  M.app.screens.experiments = {
    render: function (root) {
      var h = M.ui.h, s = M.store.settings();
      var page = h('div.page.experiments');
      page.appendChild(head('Your experiments', ['you', 'You']));
      page.appendChild(M.app.settingsUI.field('Three tests on your own words', 'Machi tests three ideas on your own words. In your first weeks: spaced against crammed practice, and changing scenes against one steady scene. As you play: whether a celebration or a quiet pause of the same length at the end of a block brings more of the block\u2019s words and kana back on a later day. You see your own numbers. Machi keeps its usual way unless the other way works clearly better for you.',
        sw('xp-switch', s.experiments !== false, 'Run my experiments', function (v) { M.store.setSettings({ experiments: v }); M.app.go('experiments', null, { replace: true, keepFocus: true }); })));
      var st = M.app.home.renderPanels(M.app.home.ctx(), { only: ['experiments'], label: 'Experiment status' });
      page.appendChild(st || h('p.muted', s.experiments === false ? 'Experiments are off.' : 'Nothing to show yet: the first result comes about a week after your first new words.'));
      (you.experiments || []).forEach(function (fn) { try { fn(page); } catch (e) { if (M.errors) M.errors.add('you.experiments', e.message); } });
      root.appendChild(page);
      return null;
    },
    onBack: function () { M.app.go('you', null, { fromPop: true }); }
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
