// Free play (PLAN §5): the player picks what to play. Reviews that are due come first, then a full planned session,
// then every exercise segment registered for Free play with its title and one line (M.plan.list('free')).
(function (M) { 'use strict';
  function card(title, blurb, label, onGo, data, notYet) {
    var h = M.ui.h;
    var b = M.ui.button(label, onGo, { cls: 'small primary', data: data || null });
    if (notYet) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
    return h('li.free-card' + (notYet ? '.not-yet' : ''), h('div.free-t', h('b', title), blurb ? h('span.muted', blurb) : null,
      notYet ? h('span.label', 'Not yet: it opens as you meet more words, or when something to practise is due.') : null), b);
  }
  M.app.screens.free = {
    render: function (root) {
      var h = M.ui.h, page = h('div.page.free');
      page.appendChild(h('header.page-head', M.app.link('home', '← Town', 'btn quiet small back'), h('h1', 'Free play')));
      page.appendChild(h('p.muted', 'Pick what to play. Due reviews come first, because recalling them now is what keeps them.'));
      var list = h('ul.free-list');
      var due = M.store.totals(Date.now()).due;
      var go = function (pick, mode) { return function () { M.app.runner.start({ mode: mode || 'free', pick: pick }); }; };
      if (due > 0) list.appendChild(card('Due reviews', due + (due === 1 ? ' item is' : ' items are') + ' ready for a deep recall. Nothing new.', 'Recall them', go('review'), { pick: 'review' }));
      list.appendChild(card('A planned session', 'Reviews, new words and one memory module, as Guided plans it.', 'Start', go(null, 'guided'), { pick: 'guided' }));
      var segs = M.plan && M.plan.listFor ? M.plan.listFor(M.store.state, M.content, Date.now(), new Date().getTimezoneOffset(), 'free') : (M.plan && M.plan.list ? M.plan.list('free') : []);
      segs.forEach(function (s) { list.appendChild(card(s.title, s.blurb, 'Play', go(s.id), { pick: s.id }, s.ok === false)); });
      page.appendChild(list);
      if (!segs.length) page.appendChild(h('p.label', 'More exercises appear here as Machi grows.'));
      page.appendChild(h('footer.page-foot', h('nav.links', M.app.link('settings', 'Change mode'), M.app.chimera.link('Chimera Discord'))));
      root.appendChild(page);
      return null;
    }
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
