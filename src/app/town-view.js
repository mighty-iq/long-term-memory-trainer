// Town (v1.1; CONTRACTS-3 §5; R6 §3.1): where I stand. The whole town (g11's Lantern Town, districts open a sheet),
// four headline numbers with a line each, the meters strip that opens Meters, the quest board and the memory cards
// (g11), personal bests and the longer readouts, how sure you were (Stakes), and the town card to share. Before the
// first item is met: one card that says what will grow here (R6 §2 #3). Every g11 call is guarded.
(function (M) { 'use strict';
  var DAYS = [0, 1, 3, 7, 15, 31, 63, 127];
  var NUMS = [
    ['met', 'met', 'Kana, words and grammar points you have met.'],
    ['secured', 'kept', 'Recalled on three later days.'],
    ['organic', 'come back by themselves', 'Without a hint, quickly, in three or more scenes, after a week or more.'],
    ['deep', 'long-gap recalls', 'Recalled after three weeks or more. This count never goes down.']
  ];
  var pct = function (x) { return Math.round(x * 100) + '%'; };
  // a g11 component into el, if it is loaded (nothing logged when it is not); el, or null when it rendered nothing
  function guard(fn, el, where, opt) {
    try { if (typeof fn === 'function') fn(el, opt); } catch (e) { if (M.errors) M.errors.add('town.' + where, e.message); }
    return el.childNodes.length ? el : null;
  }

  // A district's sheet: its buildings in teaching order.
  function districtSheet(d) {
    var h = M.ui.h;
    M.ui.dialog({ title: d.name + (d.jp ? ' ' : ''), cls: 'district-sheet', sheet: true, dismiss: true,
      body: function (b) {
        if (d.jp) b.appendChild(h('p.ds-jp', { lang: 'ja' }, d.jp));
        b.appendChild(h('p.muted', d.surveyed ? d.met + ' of ' + d.total + ' items met in ' + (d.buildings || []).length + ' houses.' : 'Not visited yet: it opens when you meet its first item.'));
        b.appendChild(h('ul.ds-list', (d.buildings || []).map(function (x) {
          var bits = [x.met + '/' + x.total + ' met'];
          if (x.met) bits.push(x.floors + (x.floors === 1 ? ' floor' : ' floors') + ' (kept about ' + DAYS[Math.max(0, Math.min(7, x.floors | 0))] + '+ days)');
          if (x.organic) bits.push(x.organic + ' come back by themselves');
          if (x.ready) bits.push(x.ready + ' ready for a long-gap recall');
          if (x.rooted) bits.push('took root');
          return h('li', { data: { b: x.id } }, h('b', x.name), h('span.muted', ' · ' + bits.join(' · ')));
        })));
      },
      actions: [{ label: 'Close', kind: 'primary' }] });
  }

  function depthRow() {
    var pts = null;
    try { pts = M.game && M.game.totals ? M.game.totals(M.store.state).points : null; } catch (e) { pts = null; }
    return pts == null ? null : ['Depth points', String(pts), 'Points for memories: a word back after a gap (more for longer gaps), a word that comes back by itself, a similar pair told apart.'];
  }
  // Personal bests and the longer readouts (moved from v1's Home, behind one disclosure).
  function readouts(r) {
    var h = M.ui.h, rows = [
      ['Recalled after a month away', String(r.survivors), 'Items you recalled after a month or more without seeing them.'],
      // one depth number on screen: the game's depth points (g11), the same total as the wraps, the finale and the level chip
      depthRow(),
      ['Forgotten by the next day', r.forgetting == null ? 'after 10 next-day recalls' : pct(r.forgetting), 'Share of new items not recalled at their first next-day review.'],
      ['Recall in new scenes', r.transfer == null ? 'after 10 recalls in new scenes' : pct(Math.min(1.5, r.transfer)), 'Recall in never-seen scenes against familiar ones (100% = just as good).']
    ];
    var mt = null;
    try { mt = M.app.meters && M.app.meters.compute ? M.app.meters.compute() : null; } catch (e) { mt = null; }
    var rd = { up: 'reads up', flat: 'reads flat', down: 'reads down', unclear: 'not enough data yet' };
    if (mt && mt.cti) rows.push(['New-scenes meter', rd[mt.cti.read] || '', 'Against your own baseline; the rate above is the raw share.']);
    // what the meter reads (meters.js 'organic' = orgL + orgV): the speed and steadiness of those recalls, not a count
    if (mt && mt.organic) rows.push(['Came-back-by-itself meter', rd[mt.organic.read] || '', 'How fast and steady your recalls of words that come back by themselves are, against your own baseline.']);
    if (r.popped != null) rows.push(['Words that popped up', String(r.popped), 'Japanese words that came to mind by themselves in daily life (your pop-up log).']);
    var bests = [];
    if (r.best && r.best.longest) bests.push(['Longest gap survived', r.best.longest + ' days']);
    if (r.best && r.best.deepSession) bests.push(['Most long-gap recalls in one session', String(r.best.deepSession)]);
    var box = h('section.tv-bests', { 'aria-label': 'Personal bests' }, h('h2', 'Personal bests'));
    if (bests.length) box.appendChild(h('dl.tv-best', bests.map(function (b) { return h('div', h('dt', b[0]), h('dd.num', b[1])); })));
    else box.appendChild(h('p.muted', 'Your bests appear after your first long gaps: the longest gap a word survived, the most long-gap recalls in one session.'));
    box.appendChild(h('details.ro-all', h('summary', { 'aria-label': 'All readouts: show or hide the list' }, 'All readouts'),
      h('dl.ro-list', rows.filter(Boolean).map(function (x) { return h('div', h('dt', x[0]), h('dd', h('b.num', x[1]), h('span.muted', ' ' + x[2]))); }))));
    return box;
  }

  // The town card to share: numbers only, the nickname if the player typed one, and the Chimera link (fixed rule).
  function shareText() {
    var st = M.store.state, now = Date.now(), t = M.store.totals(now), r = M.readouts ? M.readouts.compute(st, now, new Date().getTimezoneOffset()) : { deep: 0 };
    var lvl = null; try { lvl = M.game && M.game.totals ? M.game.totals(st).level : null; } catch (e) { lvl = null; }
    var nick = st.profile && st.profile.nickname ? String(st.profile.nickname).slice(0, 40) : '';
    return ['Machi · my memory town' + (nick ? ' · ' + nick : ''),
      t.met + ' met · ' + t.organic + ' come back by themselves · ' + (r.deep || 0) + ' long-gap recalls' + (lvl ? ' · level ' + lvl : ''),
      'Built by the Chimera community: ' + M.app.chimera.URL].join('\n');
  }
  function shareCopy(text, msg) {
    var h = M.ui.h;
    return M.save.copy(text).then(function (ok) {
      if (!msg) return ok;
      M.ui.clear(msg);
      if (ok) { msg.appendChild(h('span', 'Copied. Paste it in the Chimera Discord: ')); msg.appendChild(M.app.chimera.link('discord.gg/chmr')); }
      else { msg.appendChild(h('span', 'Copying is blocked here; select the card below.')); msg.appendChild(h('textarea.pt-text', { rows: 4, readonly: true, 'aria-label': 'Town card' }, text)); }
      return ok;
    });
  }
  function shareBox() {
    var h = M.ui.h, msg = h('p.label.msg', { role: 'status' });
    return h('section.tv-share', { 'aria-label': 'Share your town' }, h('h2', 'Share your town'),
      h('p.muted', 'A card with your numbers and the Chimera link, nothing else.'),
      M.ui.button('Copy my town card', function () { shareCopy(shareText(), msg); }, { cls: 'small', data: { act: 'town-share' } }), msg);
  }

  M.app.screens.town = {
    render: function (root) {
      var h = M.ui.h, st = M.store.state, now = Date.now(), tz = new Date().getTimezoneOffset(), set = M.store.settings();
      var t = M.store.totals(now), r = M.readouts ? M.readouts.compute(st, now, tz) : { deep: 0, best: {} };
      var page = h('div.page.townv');
      page.appendChild(h('header.page-head', h('h1', 'Your town')));
      if (!t.met) {
        page.appendChild(h('section.town-first', h('p', h('b', 'Your town grows as you learn. '), 'Every word you meet becomes a window here, and the windows light up when words start coming back by themselves.'),
          M.app.link('home', 'Start your first session', 'btn primary')));
        page.appendChild(h('p.label', 'Your numbers, meters and memory cards appear here after your first session.'));
        root.appendChild(page);
        return null;
      }
      page.appendChild(h('p.label.tv-key', 'Every word is a window. Lit windows are words that come back by themselves; tap a district to see its houses.'));
      var town = h('div.tv-town');
      if (!guard(M.ui.town && M.ui.town.full, town, 'full', { onDistrict: districtSheet }) && typeof M.ui.town === 'function') {
        var model = null;
        try { if (M.town && M.content && M.content.words) model = M.town.build(st, M.content, now, { retention: set.retention }); } catch (e) { if (M.errors) M.errors.add('town', e.message); }
        town.appendChild(M.ui.town(model || t, { onDistrict: districtSheet }));
      }
      page.appendChild(h('section.tv-plan', { 'aria-label': 'Your memory town' }, town));
      var vals = { met: t.met, secured: t.secured, organic: t.organic, deep: r.deep || 0 };
      page.appendChild(h('section.tv-nums', { 'aria-label': 'Your numbers' }, NUMS.map(function (n) {
        return h('div.ro', { data: { k: n[0] } }, h('span.ro-num.num', String(vals[n[0]])), h('span.ro-lab', n[1]), h('span.tv-help', n[2]));
      })));
      // the meters strip: one tap to the Meters page
      var ctx = M.app.home.ctx();
      var meters = M.app.home.renderPanels(ctx, { only: ['meters'], label: 'Meters' });
      page.appendChild(meters ? h('section.tv-meters', meters) : h('section.tv-meters.hpanel', h('p.label', 'Meters'),
        h('p.muted', 'Not enough data yet: the meters read after a few sessions.'), M.app.link('meters', 'How the meters work', 'btn small quiet')));
      var quests = h('section.tv-quests', { 'aria-label': 'Quests' });
      if (guard(M.ui.quests && M.ui.quests.board, quests, 'quests')) page.appendChild(quests);
      var cards = h('section.tv-cards', { 'aria-label': 'Memory cards' });
      if (guard(M.ui.cards && M.ui.cards.grid, cards, 'cards')) page.appendChild(cards);
      page.appendChild(readouts(r));
      var cal = M.app.home.renderPanels(ctx, { only: ['stakes'], label: 'How sure you were' });
      if (cal) page.appendChild(cal);
      page.appendChild(shareBox());
      root.appendChild(page);
      return null;
    }
  };
  M.app.townView = { districtSheet: districtSheet, shareText: shareText, shareCopy: shareCopy };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
