// Home: the survey sheet of the player's memory town. Title block with the readouts (met, secured, organic,
// due now), one big Start button, and links to Settings, Sources and the Chimera Discord.
(function (M) { 'use strict';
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
        h('div.ro-grid', readout('met', t.met, 'met'), readout('secured', t.secured, 'secured'), readout('organic', t.organic, 'organic'), readout('due', t.due, 'due now')));
      var act = h('section.home-act');
      var intr = M.app.runner.interrupted();
      if (intr) {
        act.appendChild(h('div.resume-card', h('p', h('b', 'Session interrupted'), h('span.muted', ' · ' + intr.n + (intr.n === 1 ? ' answer' : ' answers') + ', ' + M.ui.fmtMs(intr.activeMs) + ' practised')),
          h('div.row', M.ui.button('Continue session', function () { M.app.runner.start({ resume: intr }); }, { cls: 'primary big' }),
            M.ui.button('End it', function () { M.app.runner.endInterrupted(); M.app.go('home', null, { replace: true }); }, { cls: 'quiet' }))));
      } else {
        var startBtn = M.ui.button(h('span', 'Start session'), function () { M.app.runner.start(); }, { cls: 'primary big start' });
        startBtn.appendChild(h('span.start-min', set.minutes + ' min'));
        startBtn.id = 'start';
        act.appendChild(startBtn);
        if (!M.app.runner.ready()) act.appendChild(h('p.label.note', 'Content not built yet: this build has no Japanese content to practise.'));
        else if (!t.met) act.appendChild(h('p.label.note', 'New here? Start: the first items are taught as you go, no test first.'));
      }
      var foot = h('footer.home-foot',
        h('nav.links', { 'aria-label': 'More' }, M.app.link('settings', 'Settings'), M.app.link('sources', 'Sources'), M.app.chimera.link('Chimera Discord')),
        M.app.playtest.on() ? h('div.row', M.app.playtest.button()) : null,
        h('p.label.ver', 'Machi ' + ((window.MACHI_BUILD && window.MACHI_BUILD.version) || '') + (window.MACHI_BUILD && window.MACHI_BUILD.test ? ' · test build' : '') +
          (M.store.mode === 'memory' ? ' · not saved' : '')));
      root.appendChild(h('div.home', head, plan, block, act, foot));
      return null;
    }
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
