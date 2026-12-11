// Moments screen ('moments'): today's note (if none yet), the list of notes with how often each came back, the ones kept
// back as a baseline, and a two-step delete. Home panel: today's moment and the counts. Everything here stays on the
// device; exports carry counts only unless the player switches "include my Moments notes in backups" on (Settings).
(function (M) { 'use strict';
  var CSS = [
    '.mo-page .mo-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }',
    '.mo-li { border: 1px solid var(--rule); border-radius: var(--r); padding: 8px 12px; display: flex; flex-direction: column; gap: 4px; }',
    '.mo-li p { margin: 0; }',
    '.mo-li-t { overflow-wrap: anywhere; font-size: 17px; }',
    '.mo-li-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }',
    '.mo-li-row .btn { min-height: var(--tap); }',
    '.mo-compose { display: flex; flex-direction: column; gap: 8px; border: 1.5px solid var(--ink); border-radius: var(--r); padding: 10px 12px; }',
    '.mo-compose p { margin: 0; }',
    '.mo-compose .row { display: flex; gap: 8px; }',
    '.mo-compose .btn { min-height: var(--tap); }'
  ].join('\n');
  if (M.exStyle && M.exStyle.more) M.exStyle.more('moment-screen', CSS);
  var DAY = 86400000;
  function tz() { return new Date().getTimezoneOffset(); }
  function dateLabel(m) {
    var d = new Date(m.at);
    var wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()], mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
    return wd + ' ' + d.getDate() + ' ' + mo + ' · ' + M.moments.partOf(m.h);
  }
  function compose(onSaved) {
    var h = M.ui.h, box = h('div.mo-compose', { data: { moment: 'compose' } });
    var msg = h('p.label', { role: 'status' });
    var input = M.exMoment.lineInput({ max: M.moments.params.maxLen, label: 'Your moment of today', placeholder: 'e.g. 駅で 友だちに 会った / met a friend at the station', onEnter: function () { save(); } });
    function save() {
      var v = input.value.trim();
      if (!v) { M.ui.focus(input); return; }
      M.moments.add(M.store.state, v, Date.now(), tz());
      M.store.save('moment');
      if (onSaved) onSaved();
    }
    box.appendChild(h('p', h('b', 'A moment of today. '), 'One line: where you were, who was there, what happened. Writing it in Japanese is welcome; English is fine too.'));
    box.appendChild(input);
    box.appendChild(h('div.row', M.ui.button('Save', save, { cls: 'primary', data: { act: 'mo-compose-save' } })));
    box.appendChild(msg);
    return box;
  }
  function render(root, params) {
    var h = M.ui.h, st = M.store.state, now = Date.now(), MO = M.moments;
    var page = h('div.page.mo-page');
    page.appendChild(h('header.page-head', M.app.backLink ? M.app.backLink() : M.app.link('home', '← Today', 'btn quiet small back'), h('h1', 'Moments')));
    page.appendChild(h('p.muted', 'Moments you noted. Machi asks you to recall most of them, again after longer and longer gaps, before it shows them to you. About one in three is never replayed: later, Machi compares how well you remember moments that were replayed with moments that were not. They stay on this device.'));
    if (!MO.today(st, now, tz())) page.appendChild(compose(function () { M.app.go('moments', null, { replace: true }); }));
    var list = MO.list(st).slice().reverse();
    if (!list.length) page.appendChild(h('p', 'No moments yet.'));
    else page.appendChild(h('ul.mo-list', list.map(function (m) {
      var li = h('li.mo-li', { data: { mid: m.id } });
      var status = m.held ? (m.chk ? 'Not replayed, kept for comparison · checked' : 'Not replayed, kept for comparison') : 'Recalled ' + (m.reps || []).length + (m.reps && m.reps.length === 1 ? ' time' : ' times') + (m.next ? '' : ' · done');
      var del = M.ui.button('Delete', function () {
        M.ui.clear(row2);
        row2.appendChild(h('span.label', 'Delete this note for good?'));
        row2.appendChild(M.ui.button('Yes, delete', function () { MO.remove(st, m.id, Date.now()); M.store.save('moment-del'); li.parentNode.removeChild(li); }, { cls: 'small', data: { act: 'mo-del-yes' } }));
        row2.appendChild(M.ui.button('Keep', function () { M.app.go('moments', null, { replace: true }); }, { cls: 'small quiet', data: { act: 'mo-del-no' } }));
      }, { cls: 'small quiet', data: { act: 'mo-del' } });
      var row2 = h('div.mo-li-row', h('span.label', status), del);
      li.appendChild(h('p.label', dateLabel(m)));
      li.appendChild(h('p.mo-li-t', M.ui.txt(m.text || '')));
      li.appendChild(row2);
      return li;
    })));
    var c = MO.counts(st, now, tz());
    if (c.checks.held.n && c.checks.rep.n) page.appendChild(h('p', 'Checks so far: recalled ' + c.checks.rep.mean.toFixed(1) + ' of 3 for replayed moments vs ' + c.checks.held.mean.toFixed(1) + ' for moments kept back (' + (c.checks.rep.n + c.checks.held.n) + ' checks).'));
    page.appendChild(h('footer.page-foot', h('nav.links', M.app.link('backup', 'Backups and the Moments switch'), M.app.chimera.link('Chimera Discord'))));
    root.appendChild(page);
    if (params && params.compose) { var inp = page.querySelector('.mo-input'); if (inp) setTimeout(function () { M.ui.focus(inp); }, 0); }
    return null;
  }
  M.app.screens.moments = { render: render };

  function panel(el, ctx) {
    var h = M.ui.h, st = ctx.state, MO = M.moments, c = MO.counts(st, ctx.now, ctx.tz);
    if (!(st.sessions || []).length && !c.notes) return;
    el.appendChild(h('p.label', 'Moments'));
    if (!c.today) el.appendChild(h('p', 'Note one moment of today in a line; later you recall it before you see it.'));
    else el.appendChild(h('p', 'Today\'s moment is noted.'));
    if (c.notes) el.appendChild(h('p.muted', c.notes + (c.notes === 1 ? ' moment' : ' moments') + ' · ' + c.reps + (c.reps === 1 ? ' recall' : ' recalls') + (c.due ? ' · ' + c.due + ' ready to recall' : '')));
    el.appendChild(M.app.link('moments', c.today ? 'Your moments' : 'Note today\'s moment', 'btn small' + (c.today ? '' : ' primary')));
  }
  try { if (M.app && M.app.home && M.app.home.panel) M.app.home.panel('moments', { order: 47, render: panel }); }
  catch (e) { if (M.errors) M.errors.add('moments.hooks', e.message); }
  M.exMomentScreen = { render: render, panel: panel, dateLabel: dateLabel };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
