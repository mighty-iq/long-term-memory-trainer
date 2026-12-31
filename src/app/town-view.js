// Town (v1.1; CONTRACTS-3 §5; R6 §3.1): where I stand. The whole town (g11's Lantern Town, districts open a sheet),
// four headline numbers with a line each, the meters strip that opens Meters, the quest board and the memory cards
// (g11), personal bests and the longer readouts, how sure you were (Stakes), and the town card to share. Before the
// first item is met: one card that says what will grow here (R6 §2 #3). Every g11 call is guarded.
// v2.0: the town has a quarter for each other district the player follows or rests (the Recital Hall for Word for word,
// the Workshop for the Shelf; src/ui/town.js); tapping one opens its sheet. A district never added shows as a quiet line
// under the town, never as an empty plot.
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

  // v2: a quarter's sheet (Word for word, the Shelf): what lights it, its Pieces or books, one way in
  function quarterSheet(d) {
    var h = M.ui.h, q = d.quarter, acts = [{ label: 'Close', kind: q.on ? '' : 'primary' }];
    if (q.on && q.id === 'wfw' && M.plan && M.plan.segments && M.plan.segments.wfw) acts.unshift({ label: 'Play Word for word', kind: 'primary', keep: true, onClick: function (close) { close(); if (M.app.round) M.app.round('wfw'); else M.app.runner.start({ mode: 'free', pick: 'wfw' }); } });
    if (q.on && q.id === 'mat' && M.app.screens.shelf) acts.unshift({ label: 'Open the Shelf', kind: 'primary', keep: true, onClick: function (close) { close(); M.app.go('shelf'); } });
    M.ui.dialog({ title: d.name, cls: 'district-sheet quarter-sheet', sheet: true, dismiss: true,
      body: function (b) {
        if (q.rest) b.appendChild(h('p', h('b', 'Resting. '), 'Every light it earned stays lit. ', M.app.link('districts', 'Follow it again in Districts', 'tap-link')));
        if (q.id === 'wfw') {
          // v2.1: what the lines have come to (src/app/hall.js): words told back on a later day, bests, fields with their windows
          var H = M.app.hall, st = M.store.state, line = H && H.sentence(st);
          b.appendChild(line ? h('p', h('b', line)) : h('p.muted', q.met ? q.met + (q.met === 1 ? ' line' : ' lines') + ' met · ' + q.lit + ' known cold.' : 'No lines yet.'));
          b.appendChild(h('p', 'Each window is a line. It lights when the line is known cold: typed in full, without help, a week after the last look, and once more a week later.'));
          if (H) { [H.bestsEl(st), H.fieldsEl(st)].forEach(function (x) { if (x) b.appendChild(x); }); }
          if (q.pieces.length) b.appendChild(h('ul.ds-list', q.pieces.map(function (p) { return h('li', h('b', '\u201c' + p.title + '\u201d'), h('span.muted', (p.by ? ' by ' + p.by : '') + ' · ' + (p.done ? 'known by heart' : 'in progress'))); })));
        } else {
          b.appendChild(h('p.muted', q.books.length ? q.books.length + (q.books.length === 1 ? ' book' : ' books') + ' · ' + q.lit + (q.lit === 1 ? ' idea comes back by itself' : ' ideas come back by themselves') + (q.bound ? ' · ' + q.bound + ' complete' : '') + '.' : 'No books yet: add a text on the Shelf.'));
          if (q.books.length && M.ui.books) { var r = h('div.qs-books'); M.ui.books.row(r, q.books); b.appendChild(r); }
          b.appendChild(h('p', 'One book for each text. Its spine fills with gold as its ideas come back by themselves; once 80 % of the ideas it trains do, with every part read, the book is complete.'));
        }
      },
      actions: acts });
  }
  // A district's sheet: its buildings in teaching order.
  function districtSheet(d) {
    var h = M.ui.h;
    if (d && d.quarter) return quarterSheet(d);
    M.ui.dialog({ title: d.name + (d.jp ? ' ' : ''), cls: 'district-sheet', sheet: true, dismiss: true,
      body: function (b) {
        if (d.jp) b.appendChild(h('p.ds-jp', { lang: 'ja' }, d.jp));
        b.appendChild(h('p.muted', d.surveyed ? d.met + ' of ' + d.total + ' items met in ' + (d.buildings || []).length + ' houses.' : 'Not visited yet: it opens when you meet its first item.'));
        b.appendChild(h('ul.ds-list', (d.buildings || []).map(function (x) {
          var bits = [x.met + '/' + x.total + ' met'];
          if (x.met) bits.push(x.floors + (x.floors === 1 ? ' floor' : ' floors') + ' (kept about ' + DAYS[Math.max(0, Math.min(7, x.floors | 0))] + '+ days)');
          if (x.organic) bits.push(x.organic + ' come back by themselves');
          // v2: no due counts anywhere (PLAN-v2 §2): what waits for a recall is the plan's business, not a number here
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
    // v2: the other quarters in numbers (never a title or a line of the player's own texts)
    var more = [];
    try {
      var qs = M.ui.town && M.ui.town.quarters ? M.ui.town.quarters({}) : {};
      if (qs.wfw && (qs.wfw.on || qs.wfw.rest) && qs.wfw.met) more.push(qs.wfw.lit + (qs.wfw.lit === 1 ? ' line' : ' lines') + ' known cold');
      if (qs.mat && (qs.mat.on || qs.mat.rest) && qs.mat.books.length) more.push(qs.mat.lit + (qs.mat.lit === 1 ? ' idea' : ' ideas') + ' from my shelf come back by themselves');
    } catch (e) { more = []; }
    return ['Machi · my memory town' + (nick ? ' · ' + nick : ''),
      t.met + ' met · ' + t.organic + ' come back by themselves · ' + (r.deep || 0) + ' long-gap recalls' + (lvl ? ' · level ' + lvl : ''),
      more.length ? more.join(' · ') : null,
      'Built by the Chimera community: ' + M.app.chimera.URL].filter(Boolean).join('\n');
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
      // v2: anything met in any district opens the town
      var anyMet = t.met;
      if (!anyMet) { try { anyMet = M.storeSchema.derive(st, now, { track: '*', tz: tz }).met; } catch (e) { anyMet = 0; } }
      if (!anyMet) {
        page.appendChild(h('section.town-first', h('p', h('b', 'Your town grows as you learn. '), 'Every word you meet becomes a window here, and the windows light up when words start coming back by themselves.'),
          M.app.link('home', 'Start your first session', 'btn primary')));
        page.appendChild(h('p.label', 'Your numbers, meters and memory cards appear here after your first session.'));
        root.appendChild(page);
        return null;
      }
      // fix round 1 (fp2-wfw): a player who has not started Japanese sees their own quarters first, Japanese as a quarter
      // that can open, and their quarters' numbers instead of Japanese zeros
      var jaOn = !M.ui.town || !M.ui.town.jaStarted || M.ui.town.jaStarted(st), qs = null;
      if (!jaOn) { try { qs = M.ui.town.quarters({ now: now }); } catch (e) { qs = null; } }
      var mine = !jaOn && qs && ((qs.wfw && (qs.wfw.on || qs.wfw.rest)) || (qs.mat && (qs.mat.on || qs.mat.rest)));
      page.appendChild(h('p.label.tv-key', mine ? 'Every line and every idea has its window or its book here. Lit ones come back by themselves; tap a quarter to look inside.'
        : 'Every word is a window. Lit windows are words that come back by themselves; tap a district to see its houses.'));
      // v2: districts not added yet, as one quiet line (never an empty plot), above the map so it is seen (fp2-ret)
      var notYet = [];
      try { if (M.track && M.track.list) M.track.list().forEach(function (d) { if ((d.id === 'ja' && mine) || (d.id !== 'ja' && !M.track.block(st, d.id))) notYet.push(d.title); }); } catch (e) { notYet = []; }
      if (notYet.length && M.app.screens.districts) page.appendChild(h('p.label.tv-more', 'More quarters can open in your town: ' + notYet.join(', ') + '. ', M.app.link('districts', 'See districts', 'tap-link')));
      var town = h('div.tv-town');
      if (!guard(M.ui.town && M.ui.town.full, town, 'full', { onDistrict: districtSheet }) && typeof M.ui.town === 'function') {
        var model = null;
        try { if (M.town && M.content && M.content.words) model = M.town.build(st, M.content, now, { retention: set.retention }); } catch (e) { if (M.errors) M.errors.add('town', e.message); }
        town.appendChild(M.ui.town(model || t, { onDistrict: districtSheet }));
      }
      page.appendChild(h('section.tv-plan', { 'aria-label': 'Your memory town' }, town));
      if (mine) {
        // the quarters' own numbers (never the player's text): lines met and known cold, ideas met and coming back
        var qn = [];
        if (qs.wfw && (qs.wfw.on || qs.wfw.rest)) qn.push(['wfw-met', qs.wfw.met, 'lines met', 'Word for word: lines you have told back.'], ['wfw-lit', qs.wfw.lit, 'known cold', 'Typed in full, without help, a week after the last look, and again a week later.']);
        if (qs.mat && (qs.mat.on || qs.mat.rest)) qn.push(['mat-met', qs.mat.met, 'ideas met', 'The Shelf: ideas from your texts you have read.'], ['mat-lit', qs.mat.lit, 'come back by themselves', 'Answered without a hint in new kinds of questions a week or more later.']);
        page.appendChild(h('section.tv-nums', { 'aria-label': 'Your numbers' }, qn.map(function (n) {
          return h('div.ro', { data: { k: n[0] } }, h('span.ro-num.num', String(n[1])), h('span.ro-lab', n[2]), h('span.tv-help', n[3]));
        })));
      } else {
        var vals = { met: t.met, secured: t.secured, organic: t.organic, deep: r.deep || 0 };
        page.appendChild(h('section.tv-nums', { 'aria-label': 'Your numbers' }, NUMS.map(function (n) {
          return h('div.ro', { data: { k: n[0] } }, h('span.ro-num.num', String(vals[n[0]])), h('span.ro-lab', n[1]), h('span.tv-help', n[2]));
        })));
      }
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
  M.app.townView = { districtSheet: districtSheet, quarterSheet: quarterSheet, shareText: shareText, shareCopy: shareCopy };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
