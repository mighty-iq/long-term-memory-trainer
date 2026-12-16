// Today (v1.1; CONTRACTS-3 §5; R6 §3): what to do now. A greeting line, the level chip and a glimpse of the town
// (g11's components, each guarded), one Start button with its minutes (or "Continue" when a session was cut off), then
// at most three cards: M.app.home.panel registrations and the quest card, ranked. Panels that report progress live
// elsewhere: the meters and calibration on Town, experiments on You. The screen keeps its v1 name 'home' ('today' is
// an alias). Start goes through M.app.onboard(start) when placement registers it. v2.0: on the first screen, quiet
// doors to Word for word and the Shelf under Start (firstDoors).
(function (M) { 'use strict';
  var panels = {};
  // panels shown elsewhere: the welcome back under the greeting (a note, not a card), meters and calibration on Town,
  // experiments on You
  var ELSEWHERE = { 'welcome-back': 'head', meters: 'town', stakes: 'town', experiments: 'you' };
  var MAX_CARDS = 3;
  // panel(id, { order, render(el, ctx) }) — ctx = { state, totals, now, tz, settings }; an empty panel is not shown
  function panel(id, def) { if (!id || !def || typeof def.render !== 'function') throw new Error('M.app.home.panel needs an id and render(el, ctx)'); panels[id] = Object.assign({ id: id, order: 50 }, def); return panels[id]; }
  function ctxNow() { var now = Date.now(); return { state: M.store.state, totals: M.store.totals(now), now: now, tz: new Date().getTimezoneOffset(), settings: M.store.settings() }; }
  // renderPanels(ctx, { only: [ids], where: 'today'|'town'|'you'|'head', max, extra: [{ el, order }] }) → a section of
  // non-empty panels (and extra cards ranked with them), or null.
  // With max (Today's three cards; R6's "try today": the Cup, plant cues or note a moment, log a pop-up word), a card
  // that asks for something now (a primary button: play the Cup, plant the cues, note today's moment) comes first, then
  // a tool with a button of its own (the pop log), then one that only reports (cues planted, a moment noted); within
  // each kind, by order.
  function rankOf(el) { return el.querySelector('.btn.primary, .primary') ? 0 : el.querySelector('button.btn') ? 1 : 2; }
  function renderPanels(ctx, o) {
    o = o || {};
    var h = M.ui.h, box = h('section.home-panels', { 'aria-label': o.label || 'Try today' }), where = o.where || 'today', cards = [];
    Object.keys(panels).map(function (k) { return panels[k]; }).sort(function (a, b) { return a.order - b.order || (a.id < b.id ? -1 : 1); }).forEach(function (p) {
      if (o.only ? o.only.indexOf(p.id) < 0 : (ELSEWHERE[p.id] || 'today') !== where) return;
      var el = h('div.hpanel', { data: { panel: p.id } });
      try { p.render(el, ctx || ctxNow()); } catch (e) { if (M.errors) M.errors.add('home.panel', p.id + ': ' + e.message); return; }
      if (el.childNodes.length) cards.push({ el: el, rank: rankOf(el), order: p.order, i: cards.length });
    });
    (o.extra || []).forEach(function (x) { if (x && x.el) cards.push({ el: x.el, rank: rankOf(x.el), order: x.order == null ? 50 : x.order, i: cards.length }); });
    if (o.max) cards = cards.slice().sort(function (a, b) { return a.rank - b.rank || a.order - b.order || a.i - b.i; }).slice(0, o.max);
    cards.forEach(function (c) { box.appendChild(c.el); });
    return box.childNodes.length ? box : null;
  }
  // Start from Today: through the onboarding hook (placement) when one is registered.
  function startFromHome() {
    var go = M.store.settings().mode === 'free' ? function () { M.app.go('free'); } : function () { M.app.runner.start(); };
    if (typeof M.app.onboard === 'function') { try { M.app.onboard(go); return; } catch (e) { if (M.errors) M.errors.add('onboard', e.message); } }
    go();
  }
  // g11's components: rendered into their own element, guarded; a plain placeholder until they land
  function part(fn, cls, placeholder) {
    var h = M.ui.h, el = h('div.' + cls);
    try { if (typeof fn === 'function') fn(el); } catch (e) { if (M.errors) M.errors.add('today.' + cls, e.message); }
    if (!el.childNodes.length && placeholder) el.appendChild(placeholder);
    return el.childNodes.length ? el : null;
  }
  function greeting(hr) { return hr >= 5 && hr < 12 ? 'Good morning' : hr >= 12 && hr < 18 ? 'Good afternoon' : hr >= 18 && hr < 23 ? 'Good evening' : 'Hello'; }
  function trainedToday(st, now, tz) {
    var d = M.util && M.util.dayIndex ? M.util.dayIndex(now, tz) : null;
    return d != null && (st.sessions || []).some(function (s) { return s && typeof s.end === 'number' && M.util.dayIndex(s.end, tz) === d; });
  }
  // v2.0 first-run doors (CONTRACTS-4 §1, lead 2026-12-16): under Start, two quiet ways in to the other districts, each
  // shown once its exercise or screen exists: a short Word for word round in English, and the Shelf's first screen; then
  // a link to every district (c2: the Districts page is otherwise under You, which day one does not show)
  function firstDoors() {
    var h = M.ui.h, row = h('div.today-doors', { role: 'group', 'aria-label': 'Other ways to start' });
    if (M.plan && M.plan.segments && M.plan.segments.wfw) row.appendChild(M.ui.button('Word for word (English, 1 minute)', function () { M.app.runner.start({ mode: 'free', pick: 'wfw' }); }, { cls: 'quiet', data: { act: 'door-wfw' } }));
    if (M.app.screens.shelf) row.appendChild(M.ui.button('Learn your own text', function () { M.app.go('shelf'); }, { cls: 'quiet', data: { act: 'door-shelf' } }));
    // every district on one page (the tabs, and You with it, open only after the first session)
    if (row.childNodes.length && M.app.screens.districts) row.appendChild(M.app.link('districts', 'See all districts', 'btn quiet small today-all'));
    return row.childNodes.length ? row : null;
  }
  M.app.home = Object.assign(M.app.home || {}, { panel: panel, panels: panels, start: startFromHome, renderPanels: renderPanels, ctx: ctxNow });

  M.app.screens.home = {
    render: function (root) {
      var h = M.ui.h, set = M.store.settings(), now = Date.now(), tz = new Date().getTimezoneOffset(), st = M.store.state;
      var t = M.store.totals(now), first = !t.met && !(st.sessions || []).length, tabs = M.app.tabs && M.app.tabs.unlocked();
      var page = h('div.home.today' + (first ? '.is-first' : ''));
      // greeting and the level chip
      var line = first ? 'Machi teaches Japanese one small step at a time and brings each word back just before it fades.'
        : trainedToday(st, now, tz) ? 'You trained today. Another session is fine, and so is tomorrow.'
          : 'One session, about ' + set.minutes + ' minutes. Machi plans what comes back.';
      page.appendChild(h('header.today-head',
        h('div.today-hi', h('p.brand-row', h('span.brand-name', 'Machi'), h('span.brand-ja', { lang: 'ja' }, '町')),
          h('h1.today-greet', greeting(new Date(now).getHours()) + '.'), h('p.today-line', line)),
        tabs ? part(M.ui.level && M.ui.level.chip, 'today-chip') : null));

      // the town: a glimpse of the neighbourhood; on day one a single card instead of an empty plan (R6 §2 #3)
      if (first) page.appendChild(h('section.today-town.town-first', h('p', h('b', 'Your town grows as you learn. '), 'Every word you meet becomes a window in it, and the windows light up when words start coming back by themselves.')));
      else page.appendChild(part(M.ui.town && M.ui.town.mini, 'today-town', h('p.muted', t.met + ' items met so far.')));
      // the one main action, in the middle band of a phone
      var act = h('section.today-act');
      var intr = M.app.runner.interrupted();
      if (intr) {
        act.appendChild(h('div.resume-card', h('p', h('b', 'Session interrupted'), h('span.muted', ' · ' + intr.n + (intr.n === 1 ? ' answer' : ' answers') + ', ' + M.ui.fmtMs(intr.activeMs) + ' practised')),
          h('div.row', M.ui.button('Continue session', function () { M.app.runner.start({ resume: intr }); }, { cls: 'primary big', data: { act: 'continue' } }),
            M.ui.button('End it', function () { M.app.runner.endInterrupted(); M.app.go('home', null, { replace: true }); }, { cls: 'quiet' }))));
      } else {
        var mode = M.modes ? M.modes.info(set.mode) : { id: 'guided', name: 'Guided' };
        var startBtn = M.ui.button(h('span', mode.id === 'free' ? 'Choose what to play' : 'Start session'), startFromHome, { cls: 'primary big start' });
        startBtn.appendChild(h('span.start-min', (mode.id !== 'guided' ? mode.name + ' · ' : '') + set.minutes + ' min'));
        startBtn.id = 'start';
        act.appendChild(startBtn);
        var ex = st.game && st.game.exam;
        if (mode.id === 'exam' && !(ex && Array.isArray(ex.ids))) act.appendChild(h('p.label.note', 'Exam mode needs a date: ', M.app.link('settings', 'set it in Training'), '. Until then sessions run as Guided.'));
        if (!M.app.runner.ready()) act.appendChild(h('p.label.note', 'Content not built yet: this build has no Japanese content to practise.'));
        else if (first) act.appendChild(h('p.label.note', 'No test first: the first items are taught as you go.'));
        if (first) { var doors = firstDoors(); if (doors) act.appendChild(doors); }
      }
      page.appendChild(act);
      // the welcome back after a break: under Start, so Start stays in view on a sideways phone
      var note = first ? null : renderPanels({ state: st, totals: t, now: now, tz: tz, settings: set }, { where: 'head', label: 'Welcome back' });
      if (note) { note.classList.add('today-note'); page.appendChild(note); }
      // at most three cards in all (R6 §3.1; review S15): once the tabs are open the quest card competes for them as a
      // tool after the pop log (the quest board stays on Town), so a waiting action or the pop log is never pushed off
      if (!first) {
        var q = tabs ? part(M.ui.quests && M.ui.quests.card, 'today-quest') : null;
        var cards = renderPanels({ state: st, totals: t, now: now, tz: tz, settings: set }, { where: 'today', max: MAX_CARDS, extra: q ? [{ el: q, order: 50 }] : null });
        if (cards) page.appendChild(cards);
      }
      // once, when the tabs first appear: where everything went
      if (tabs && !M.store.hasFlag('tabs-hint')) {
        page.appendChild(h('p.label.today-hint', { role: 'note' }, 'Your town, every exercise and your settings are in the bar ', h('span.hint-where', 'below'), '.'));
        M.store.flag('tabs-hint');
      }
      page.appendChild(h('footer.today-foot', M.app.chimera.link('Built by the Chimera community · join us on Discord'),
        M.app.playtest.on() ? h('div.row', M.app.playtest.button()) : null));
      root.appendChild(page);
      return null;
    }
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
