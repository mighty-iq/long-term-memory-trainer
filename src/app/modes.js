// Modes in Settings (PLAN §5): one card per mode with what it changes and when it is the right one, the Exam set-up
// (a date and the material to prepare), and the retention choice with projected review minutes per day from the
// player's own items (M.modes.workload). Used by src/app/settings.js.
(function (M) { 'use strict';
  function localDayOf(dateStr) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
    if (!m) return null;
    var t = new Date(+m[1], +m[2] - 1, +m[3]).getTime();
    return M.util.dayIndex(t, new Date(t).getTimezoneOffset());
  }
  function isoOf(dayIdx) {
    var t = dayIdx * 86400000, d = new Date(t + new Date(t).getTimezoneOffset() * 60000);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function today() { var now = Date.now(); return M.util.dayIndex(now, new Date(now).getTimezoneOffset()); }

  // The mode cards: a radio group; onPick(id) after the setting is stored.
  function modeField(onPick) {
    var h = M.ui.h, cur = M.store.settings().mode || 'guided';
    var group = h('div.modes', { role: 'radiogroup', 'aria-label': 'How to train' });
    M.modes.list().forEach(function (m) {
      var stories = m.id === 'stories' && !(M.plan && M.plan.segments && M.plan.segments.story);
      var b = h('button.mode-card', { type: 'button', role: 'radio', 'aria-checked': m.id === cur ? 'true' : 'false', data: { mode: m.id } },
        h('span.mode-name', m.name), h('span.mode-when', m.when),
        m.cost ? h('span.mode-cost', m.cost) : null,
        stories ? h('span.mode-cost', 'Stories arrive in a later build; until then this mode runs the other modules.') : null);
      if (m.id === cur) b.classList.add('is-picked');
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(group.children, function (c) { var on = c === b; c.setAttribute('aria-checked', on ? 'true' : 'false'); c.classList.toggle('is-picked', on); });
        M.store.setSettings({ mode: m.id });
        if (onPick) onPick(m.id);
      });
      group.appendChild(b);
    });
    return group;
  }

  // Exam set-up: date and material; shows the plan's status once saved.
  function examPanel() {
    var h = M.ui.h, st = M.store.state, now = Date.now(), tz = new Date(now).getTimezoneOffset();
    var box = h('div.exam-box', { data: { exam: '1' } });
    var ex = st.game && st.game.exam && Array.isArray(st.game.exam.ids) ? st.game.exam : null, status = M.modes.examStatus(st, now, tz);
    if (status && !status.over) {
      box.appendChild(h('p', h('b', 'Exam in ' + status.left + (status.left === 1 ? ' day' : ' days')), ' · ' + status.total + ' items · ' + status.met + ' learned · ' + status.secured + ' relearned on three later days'));
    } else if (status && status.over) {
      box.appendChild(h('p', 'Your exam date has passed. Guided mode runs until you set a new one.'));
    } else box.appendChild(h('p.label', 'Pick the date and what to prepare. Until then only that set is reviewed; each item comes back after about a fifth of the days left.'));
    var met = {}; Object.keys(st.items || {}).forEach(function (k) { met[k.slice(0, k.lastIndexOf('#'))] = 1; });
    var nMet = Object.keys(met).length;
    var date = h('input.exam-date', { type: 'date', 'aria-label': 'Exam date', min: isoOf(today() + 2) });
    date.value = ex && ex.day > today() ? isoOf(ex.day) : isoOf(today() + 21);
    var extra = ex ? ex.extra || 0 : 25, pick = h('div.seg', { role: 'radiogroup', 'aria-label': 'What to prepare' });
    [[0, 'What I have met (' + nMet + ')'], [25, '+ 25 new words'], [50, '+ 50'], [100, '+ 100']].forEach(function (o) {
      var b = h('button.seg-b', { type: 'button', role: 'radio', 'aria-checked': o[0] === extra ? 'true' : 'false', data: { v: String(o[0]) } }, o[1]);
      if (o[0] === extra) b.classList.add('is-picked');
      b.addEventListener('click', function () { extra = o[0]; Array.prototype.forEach.call(pick.children, function (c) { var on = c === b; c.setAttribute('aria-checked', on ? 'true' : 'false'); c.classList.toggle('is-picked', on); }); });
      pick.appendChild(b);
    });
    var msg = h('p.label.msg', { role: 'status' });
    var save = M.ui.button(ex ? 'Update the exam plan' : 'Save the exam plan', function () {
      var day = localDayOf(date.value);
      if (day == null || day <= today() + 1) { msg.textContent = 'Pick a date at least two days ahead.'; return; }
      st.game = st.game || {};
      st.game.exam = M.modes.examSet(st, M.content, { day: day, extra: extra, now: Date.now(), tz: tz });
      if (M.store.settings().mode !== 'exam') M.store.setSettings({ mode: 'exam' });
      M.store.save('exam');
      msg.textContent = 'Saved: ' + st.game.exam.ids.length + ' items, ' + (day - today()) + ' days. Sessions now relearn this set at ' + Math.round(st.game.exam.retention * 100) + '%.';
    }, { cls: 'small primary', data: { act: 'exam-save' } });
    box.appendChild(h('label.exam-l', h('span', 'Date'), date));
    box.appendChild(pick);
    // clearing leaves a newer tombstone, so a merge with another tab cannot bring the old plan back
    var live = ex && Array.isArray(ex.ids);
    box.appendChild(h('div.row', save, live ? M.ui.button('Clear it', function () { st.game.exam = { cleared: true, upd: Date.now() }; M.store.save('exam'); M.store.setSettings({ mode: 'guided' }); M.app.go('settings', null, { replace: true }); }, { cls: 'small quiet' }) : null));
    box.appendChild(msg);
    return box;
  }

  // Retention choices with the projected review minutes per day for each (from the player's own items).
  function retentionOptions() {
    var w = [];
    try { w = M.modes.workload(M.store.state, { now: Date.now() }); } catch (e) { if (M.errors) M.errors.add('modes.workload', e.message); }
    var names = { 0.8: 'Light', 0.85: 'Default', 0.9: 'Thorough', 0.95: 'Exam' };
    return [0.8, 0.85, 0.9, 0.95].map(function (r) {
      var x = w.filter(function (y) { return y.r === r; })[0], h = M.ui.h;
      var mins = x ? (x.minutes < 1 ? '< 1 min' : '~' + Math.round(x.minutes) + ' min') + ' a day' : '';
      return { v: r, l: h('span.ret-o', h('span', names[r] + ' ' + Math.round(r * 100) + '%'), mins ? h('span.ret-min', mins) : null) };
    });
  }

  M.app.modesUI = { modeField: modeField, examPanel: examPanel, retentionOptions: retentionOptions, localDayOf: localDayOf, isoOf: isoOf };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
