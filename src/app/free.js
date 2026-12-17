// Play (v1.1; CONTRACTS-3 §5; R6 §2 #5): the player picks what to play. One recommended row first (reviews that are
// due, else a full session) with the only filled button; then every exercise registered for Free play
// (M.plan.listFor), grouped by what it trains, with a plain name, one line, its length and the exercise's own name as a
// tag; then the Weekly Cup. An exercise that cannot run yet says why. The screen keeps its v1 name 'free' ('play' is
// an alias). v2.0 (CONTRACTS-5 §4 g2): a review row for every followed district with something ready to come back
// (Japanese reviews with nothing new; Word for word and the Shelf, their segments, which deal what is ready first), and
// no due count anywhere: the rows say what comes back, never how many.
(function (M) { 'use strict';
  function minLabel(ms) { var m = Math.max(1, Math.round(ms / 60000)); return 'about ' + m + ' min'; }
  function card(o) {
    var h = M.ui.h;
    var b = M.ui.button(o.label || 'Play', o.onGo, { cls: 'small' + (o.primary ? ' primary' : ''), data: { pick: o.id }, aria: (o.label || 'Play') + ': ' + o.title });
    if (o.notYet) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
    return h('li.free-card' + (o.notYet ? '.not-yet' : '') + (o.primary ? '.is-rec' : ''), { data: { card: o.id } },
      h('div.free-t', h('b', o.title, o.tag ? h('span.free-tag', o.tag) : null), o.line ? h('span.muted', o.line) : null,
        h('span.label.free-len', o.notYet ? (o.role === 'district' ? 'Not yet: add something to practise here first.' : 'Not yet: it opens as you meet more words, or when something to practise is due.') : o.len || '')), b);
  }
  M.app.screens.free = {
    render: function (root) {
      var h = M.ui.h, page = h('div.page.free'), now = Date.now(), set = M.store.settings();
      var P = (M.plain && M.plain.play) || {}, G = (M.plain && M.plain.playGroups) || [];
      page.appendChild(h('header.page-head', h('h1', 'Play')));
      page.appendChild(h('p.muted', 'Pick what to play. Reviews that are due come first: recalling them now is what keeps them.'));
      var due = M.store.totals(now).due;
      var go = function (pick, mode) { return function () { M.app.runner.start({ mode: mode || 'free', pick: pick }); }; };
      // v2: what the other followed districts have ready (in words, from Today's helper)
      var dn = M.app.home && M.app.home.districtNext ? M.app.home.districtNext(M.store.state, now) : [];
      var RV = { wfw: ['Review: Word for word', 'Lines that are ready to tell back come first.'], mat: ['Review: the Shelf', 'Ideas from your texts that are ready come first.'] };
      var segs = M.plan && M.plan.listFor ? M.plan.listFor(M.store.state, M.content, now, new Date().getTimezoneOffset(), 'free') : (M.plan && M.plan.list ? M.plan.list('free') : []);
      var byId = {}; segs.forEach(function (s) { byId[s.id] = s; });
      var rows = {
        review: due > 0 ? { id: 'review', title: (P.review || [])[0] || 'Due reviews', line: 'Japanese words and kana that are ready for a recall now. Nothing new.', len: minLabel(set.minutes * 60000), onGo: go('review'), label: 'Recall them' } : null,
        guided: { id: 'guided', title: (P.guided || [])[0] || 'A full session', line: (P.guided || [])[1] || 'Reviews, new words and one memory module, as Guided plans it.', len: set.minutes + ' min', onGo: go(null, 'guided'), label: 'Start' }
      };
      segs.forEach(function (s) {
        // the same length the exercise's intro names (its plan bounds), or the session's minutes when it can run longer
        var d = M.plan.segments && M.plan.segments[s.id], T = set.minutes * 60000, span = M.plain && M.plain.span ? M.plain.span(s.id) : null;
        var len = d && d.maxMs && d.maxMs < T && span ? span : minLabel(Math.min(T, (d && d.maxMs) || T));
        var plain = P[s.id];
        rows[s.id] = { id: s.id, title: plain ? plain[0] : s.title, tag: plain && plain[0] !== s.title ? s.title : null, line: plain ? plain[1] : s.blurb, len: len, onGo: go(s.id), notYet: s.ok === false, role: s.role || null };
      });
      // the recommended row: due reviews, else a full session; then a review row per other followed district that has
      // something ready (its own segment, which deals what is ready first)
      var rec = rows.review || rows.guided;
      rec.primary = true;
      var recs = [card(rec)];
      dn.forEach(function (x) {
        if (!x.ready || !x.pick || !RV[x.id] || !byId[x.pick] || byId[x.pick].ok === false) return;
        recs.push(card({ id: 'review-' + x.id, title: RV[x.id][0], line: RV[x.id][1], len: minLabel(Math.min(set.minutes * 60000, (M.plan.segments[x.pick] && M.plan.segments[x.pick].maxMs) || set.minutes * 60000)), onGo: go(x.pick), label: 'Review' }));
      });
      var top = h('section.free-rec', { 'aria-label': 'Recommended now' }, h('h2.free-h', 'Recommended now'), h('ul.free-list', recs));
      page.appendChild(top);
      var used = {}; used[rec.id] = 1;
      G.forEach(function (g) {
        var items = g[2].filter(function (id) { return rows[id] && !used[id]; });
        if (!items.length) return;
        items.forEach(function (id) { used[id] = 1; });
        page.appendChild(h('section.free-group', { data: { group: g[0] } }, h('h2.free-h', g[1]), h('ul.free-list', items.map(function (id) { return card(rows[id]); }))));
      });
      var more = Object.keys(rows).filter(function (id) { return rows[id] && !used[id]; });
      if (more.length) page.appendChild(h('section.free-group', { data: { group: 'more' } }, h('h2.free-h', 'More'), h('ul.free-list', more.map(function (id) { return card(rows[id]); }))));
      if (!segs.length) page.appendChild(h('p.label', 'More exercises appear here as Machi grows.'));
      // the Weekly Cup (its own card renders nothing before the first session)
      var cup = M.app.home.renderPanels(Object.assign(M.app.home.ctx(), { where: 'play' }), { only: ['cup'], label: 'Weekly Cup' });
      if (cup) page.appendChild(h('section.free-group.free-cup', { data: { group: 'cup' } }, h('h2.free-h', 'Weekly Cup'), cup));
      // the link on a line of its own: a 44 px target (review P2)
      page.appendChild(h('div.free-foot', h('p.label', 'Free play is also a mode: with it on, Start opens this page.'), M.app.link('settings', 'Set it in You › Training', 'tap-link')));
      root.appendChild(page);
      return null;
    }
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
