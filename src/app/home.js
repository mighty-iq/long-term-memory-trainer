// Home: the survey sheet of the player's memory town. Title block with the readouts (met, secured, organic,
// due now), one big Start button, panels other owners register (M.app.home.panel, CONTRACTS-2 §6), and links to
// Settings, Sources and the Chimera Discord. Start goes through M.app.onboard(start) when placement registers it.
(function (M) { 'use strict';
  var panels = {};
  // panel(id, { order, render(el, ctx) }) — ctx = { state, totals, now, tz, settings }; an empty panel is not shown
  function panel(id, def) { if (!id || !def || typeof def.render !== 'function') throw new Error('M.app.home.panel needs an id and render(el, ctx)'); panels[id] = Object.assign({ id: id, order: 50 }, def); return panels[id]; }
  function renderPanels(ctx) {
    var h = M.ui.h, box = h('section.home-panels', { 'aria-label': 'Notes for today' });
    Object.keys(panels).map(function (k) { return panels[k]; }).sort(function (a, b) { return a.order - b.order || (a.id < b.id ? -1 : 1); }).forEach(function (p) {
      var el = h('div.hpanel', { data: { panel: p.id } });
      try { p.render(el, ctx); } catch (e) { if (M.errors) M.errors.add('home.panel', p.id + ': ' + e.message); return; }
      if (el.childNodes.length) box.appendChild(el);
    });
    return box.childNodes.length ? box : null;
  }
  // Start from Home: through the onboarding hook (placement) when one is registered.
  function startFromHome() {
    var go = M.store.settings().mode === 'free' ? function () { M.app.go('free'); } : function () { M.app.runner.start(); };
    if (typeof M.app.onboard === 'function') { try { M.app.onboard(go); return; } catch (e) { if (M.errors) M.errors.add('onboard', e.message); } }
    go();
  }
  M.app.home = Object.assign(M.app.home || {}, { panel: panel, panels: panels, start: startFromHome });
  var HELP = {
    met: 'Kana and words you have met.',
    secured: 'Recalled on three later days.',
    organic: 'Come back by themselves: hint-free, quick, in three or more contexts, after a gap of a week or more.',
    due: 'Ready for a deep recall: a little faded, so recalling them now makes them last.'
  };

  function readout(key, value, label) {
    var h = M.ui.h;
    return h('div.ro', { data: { k: key } }, h('span.ro-num.num', String(value)), h('span.ro-lab', label), h('span.ro-help', HELP[key]));
  }

  M.app.screens.home = {
    render: function (root) {
      var h = M.ui.h, set = M.store.settings();
      var t = M.store.totals(Date.now());
      var head = h('header.home-head',
        h('div.brand', h('h1', 'Machi'), h('span.brand-ja', { lang: 'ja' }, '町')),
        h('p.tagline', 'Memories that come back by themselves, trained through Japanese.'));
      var plan = h('section.plan', { 'aria-label': 'Your memory town' },
        h('div.plan-sheet', M.ui.town(t)),
        h('p.plan-key.label',
          h('span.k.k-met', { 'aria-hidden': 'true' }), ' met ',
          h('span.k.k-sec', { 'aria-hidden': 'true' }), ' secured ',
          h('span.k.k-org', { 'aria-hidden': 'true' }), ' organic ',
          h('span.k.k-tide', { 'aria-hidden': 'true' }), ' tide line: forgetting'));
      var block = h('section.titleblock', { 'aria-label': 'Readouts' },
        h('div.ro-grid', readout('met', t.met, 'met'), readout('secured', t.secured, 'secured'), readout('organic', t.organic, 'organic'),
          // after a break no pile is shown (R5 2.5): the welcome-back round takes care of it
          M.app.progress && M.app.progress.isBreak(M.store.state, Date.now()) ? readout('due', '·', 'ready when you are') : readout('due', t.due, 'due now')));
      var act = h('section.home-act');
      var intr = M.app.runner.interrupted();
      if (intr) {
        act.appendChild(h('div.resume-card', h('p', h('b', 'Session interrupted'), h('span.muted', ' · ' + intr.n + (intr.n === 1 ? ' answer' : ' answers') + ', ' + M.ui.fmtMs(intr.activeMs) + ' practised')),
          h('div.row', M.ui.button('Continue session', function () { M.app.runner.start({ resume: intr }); }, { cls: 'primary big' }),
            M.ui.button('End it', function () { M.app.runner.endInterrupted(); M.app.go('home', null, { replace: true }); }, { cls: 'quiet' }))));
      } else {
        var mode = M.modes ? M.modes.info(set.mode) : { id: 'guided', name: 'Guided' };
        var startBtn = M.ui.button(h('span', mode.id === 'free' ? 'Choose what to play' : 'Start session'), startFromHome, { cls: 'primary big start' });
        startBtn.appendChild(h('span.start-min', (mode.id !== 'guided' ? mode.name + ' · ' : '') + set.minutes + ' min'));
        startBtn.id = 'start';
        act.appendChild(startBtn);
        var ex = M.store.state.game && M.store.state.game.exam;
        if (mode.id === 'exam' && !(ex && Array.isArray(ex.ids))) act.appendChild(h('p.label.note', 'Exam mode needs a date: ', M.app.link('settings', 'set it in Settings'), '. Until then sessions run as Guided.'));
        if (!M.app.runner.ready()) act.appendChild(h('p.label.note', 'Content not built yet: this build has no Japanese content to practise.'));
        else if (!t.met) act.appendChild(h('p.label.note', 'New here? Start: the first items are taught as you go, no test first.'));
      }
      var pn = renderPanels({ state: M.store.state, totals: t, now: Date.now(), tz: new Date().getTimezoneOffset(), settings: set });
      if (pn) act.appendChild(pn);
      var foot = h('footer.home-foot',
        h('nav.links', { 'aria-label': 'More' }, M.app.link('free', 'Free play'), M.app.link('settings', 'Settings'), M.app.link('sources', 'Sources'), M.app.chimera.link('Chimera Discord')),
        M.app.playtest.on() ? h('div.row', M.app.playtest.button()) : null,
        h('p.label.ver', 'Machi ' + ((window.MACHI_BUILD && window.MACHI_BUILD.version) || '') + (window.MACHI_BUILD && window.MACHI_BUILD.test ? ' · test build' : '') +
          (M.store.mode === 'memory' ? ' · not saved' : '')));
      root.appendChild(h('div.home', head, plan, block, act, foot));
      return null;
    }
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
