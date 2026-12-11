// Home panels and result lines for progression (never inside a block): Your experiments (running, result ready, the
// reveal with the player's own numbers, then everything moves to the better arm), the welcome back after a break (what
// should still be there, never a pile), and the sleep bridge (evening suggestion, morning relearn, an exploratory
// readout of the player's own first relearns).
(function (M) { 'use strict';
  var DAY = 86400000;
  function tz() { return new Date().getTimezoneOffset(); }
  function hour() { return new Date().getHours(); }
  function on() { return M.store.settings().experiments !== false; }

  // Predicted share of the last (up to) 100 words that should still come back now (Σ R).
  function kept(state, now) {
    var rows = [];
    Object.keys(state.items || {}).forEach(function (k) { var r = state.items[k]; if (/^w:.*#mean$/.test(k) && r && r.fsrs) rows.push(r); });
    rows.sort(function (a, b) { return (b.first || 0) - (a.first || 0); });
    rows = rows.slice(0, 100);
    if (rows.length < 10) return null;
    var sum = 0;
    rows.forEach(function (r) { sum += M.fsrs.R(Math.max(0, (now - r.fsrs.last) / DAY), r.fsrs.S); });
    return { n: rows.length, kept: Math.round(sum) };
  }
  function awayDays(state, now) { return M.plan && M.plan.awayDays ? M.plan.awayDays(state, now) : null; }
  function isBreak(state, now) { var a = awayDays(state, now); return a != null && a >= (M.plan.params.breakDays || 4); }

  function revealBox(id, st) {
    var h = M.ui.h;
    return h('div.xp-result', { data: { xp: id } },
      h('p', h('b', id === 'sp' ? 'Your spacing experiment: ' : 'Your scene experiment: '), M.experiments.text(id, st)),
      M.app.chimera.invite('Compare your result with others in the Chimera community on Discord'));
  }
  function doReveal(id) {
    var st = M.experiments.reveal(M.store.state, id, Date.now(), tz());
    if (st) M.store.save('xp-reveal');
    return st;
  }

  M.app.home.panel('experiments', { order: 20, render: function (el) {
    if (!M.experiments || !on()) return;
    var h = M.ui.h, s = M.store.state, now = Date.now(), all = M.experiments.status(s, now, tz());
    var ids = ['sp', 'sc'].filter(function (id) { return all[id].phase !== 'off'; });
    if (!ids.length) return;
    ids.forEach(function (id) {
      var st = all[id];
      if (st.phase === 'ready') {
        var box = h('div.xp-ready', h('p', h('b', 'An experiment result is ready. '), id === 'sp' ? 'Crammed or spaced: which of your words kept better?' : 'Changing scenes or one steady scene: which words came back in a brand-new scene?'));
        var b = M.ui.button('Show my result', function () { var r = doReveal(id); M.ui.clear(box); if (r) box.appendChild(revealBox(id, r)); }, { cls: 'small primary', data: { act: 'xp-' + id } });
        box.appendChild(b);
        el.appendChild(box);
      } else if (st.phase === 'revealed' && st.revealedAt && now - st.revealedAt < 7 * DAY) el.appendChild(revealBox(id, st));
    });
    var running = ids.filter(function (id) { return all[id].phase === 'running' || all[id].phase === 'waiting'; });
    if (running.length) {
      var days = Math.max.apply(null, running.map(function (id) { return all[id].daysLeft || 0; }));
      el.appendChild(h('p', h('b', 'Your experiments are running. '),
        (running.indexOf('sp') >= 0 ? 'Some new words are practised three times in one go and then rest for a week; others come back on the usual schedule. ' : '') +
        (running.indexOf('sc') >= 0 ? 'Half of your new words keep one scene, half get changing scenes. ' : '') +
        (days > 0 ? 'First result in about ' + days + (days === 1 ? ' day.' : ' days.') : 'First results come a week after the words are learned.')));
    }
  } });

  M.app.home.panel('welcome-back', { order: 10, render: function (el) {
    var s = M.store.state, now = Date.now();
    if (!isBreak(s, now)) return;
    var h = M.ui.h, k = kept(s, now);
    el.appendChild(h('p', h('b', 'Welcome back. '), k ? 'Of your last ' + k.n + ' words, about ' + k.kept + ' should still come back. ' : '',
      'The next session starts with what you most likely kept, then catches up on the rest, a little at a time.'));
  } });

  M.app.home.panel('sleep-bridge', { order: 60, render: function (el) { // a note: after the action cards on Today
    var s = M.store.state, now = Date.now(), hr = hour(), h = M.ui.h;
    if (!Object.keys(s.items || {}).length || isBreak(s, now)) return;
    var today = M.util.dayIndex(now, tz());
    if (hr >= 5 && hr < 12) {
      var n = 0;
      Object.keys(s.items).forEach(function (k) { var r = s.items[k]; if (r && r.lh >= 18 && r.fsrs && r.fsrs.reps === 1 && today - M.util.dayIndex(r.first, tz()) === 1) n++; });
      if (n) el.appendChild(h('p', h('b', 'Morning relearn. '), n + (n === 1 ? ' word' : ' words') + ' from last night come first today: relearning after a night’s sleep is when new words settle best.'));
    } else if (hr >= 18 && hr < 23) {
      el.appendChild(h('p', h('b', 'Evening session? '), 'New words learned tonight get a morning relearn tomorrow. Sleep in between helps them settle: in one study, recall six months later was more than twice as high.'));
    }
    var sl = M.experiments ? M.experiments.sleep(s) : null;
    if (sl && sl.ready) el.appendChild(h('p.label', 'Your sleep bridge so far (exploratory): words learned in the evening and relearned the next morning came back ' + sl.bridge.ok + ' of ' + sl.bridge.n + ' times at their first relearn; other words ' + sl.other.ok + ' of ' + sl.other.n + '.'));
  } });

  // Results: a ready experiment result is revealed at the end of a session (a natural high point).
  M.app.results.extras.push(function (sheet, r) {
    if (!M.experiments || !on() || !r || !r.answers) return;
    var all = M.experiments.status(M.store.state, Date.now(), tz());
    ['sp', 'sc'].forEach(function (id) {
      if (all[id].phase !== 'ready') return;
      var st = doReveal(id);
      if (st) sheet.appendChild(revealBox(id, st));
    });
  });

  M.app.progress = { kept: kept, isBreak: isBreak };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
