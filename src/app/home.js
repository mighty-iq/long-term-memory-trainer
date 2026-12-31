// Today (v1.1; CONTRACTS-3 §5; R6 §3): what to do now. A greeting line, the level chip and a glimpse of the town
// (g11's components, each guarded), one Start button with its minutes (or "Continue" when a session was cut off), then
// at most three cards: M.app.home.panel registrations and the quest card, ranked. Panels that report progress live
// elsewhere: the meters and calibration on Town, experiments on You. The screen keeps its v1 name 'home' ('today' is
// an alias). Start goes through M.app.onboard(start) when placement registers it. v2.0: on the first screen, quiet
// doors to Word for word and the Shelf under Start (firstDoors; the first Word for word round lasts about 4 minutes and the session bar
// says so, as Districts' try rounds do: fix round 1, fp2-wfw). v2.0 second half (CONTRACTS-5 §4 g2): a player who
// follows more than Japanese sees each followed district's next step under Start, in words, never as a count of what is
// due (districtNext; Play uses it for its review rows).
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
    if (M.plan && M.plan.segments && M.plan.segments.wfw) row.appendChild(M.ui.button('Word for word (English, 4 minutes)', function () { M.app.runner.start({ mode: 'free', pick: 'wfw', minutes: 5 }); }, { cls: 'quiet', data: { act: 'door-wfw' } }));
    if (M.app.screens.shelf) row.appendChild(M.ui.button('Learn your own text', function () { M.app.go('shelf'); }, { cls: 'quiet', data: { act: 'door-shelf' } }));
    // every district on one page (the tabs, and You with it, open only after the first session)
    if (row.childNodes.length && M.app.screens.districts) row.appendChild(M.app.link('districts', 'See all districts', 'btn quiet small today-all'));
    return row.childNodes.length ? row : null;
  }
  // v2: what each followed district does next, in words: [{ id, title, next, ready (something waits to come back),
  // pick (its Free play segment, null for Japanese) }]. A district may say it itself (def.next(state, now, tz) → text).
  function guarded(f, d) { try { return f(); } catch (e) { if (M.errors) M.errors.add('today.next', e.message); return d; } }
  function quote(t) { t = String(t || '').replace(/\s+/g, ' ').trim(); return '\u201c' + (t.length > 40 ? t.slice(0, 39) + '\u2026' : t) + '\u201d'; }
  function jaNext(st, now, tz) {
    var d = guarded(function () { return M.storeSchema.derive(st, now, { tz: tz }); }, { due: 0, met: 0 });
    return { ready: d.due > 0, next: d.due > 0 ? 'Words and kana from earlier days come back first, then new ones.' : d.met ? 'New words, and the ones you know in new places.' : 'Your first kana and words.' };
  }
  function wfwNext(st, now, tz) {
    var W = M.wfw, items = st.items || {}, cold = false, due = false, any = false;
    if (!W) return null;
    Object.keys(items).forEach(function (k) {
      if (k.slice(-3) !== '#vb' || (M.track && M.track.rowOf(k) !== 'wfw')) return;
      var r = items[k]; any = true;
      if (guarded(function () { return W.coldDue(r, now); }, false)) cold = true;
      else if (guarded(function () { return W.isDue(r, now, tz); }, false)) due = true;
    });
    var w = st.profile && st.profile.wfw && st.profile.wfw.pieces ? st.profile.wfw : null; // read only: no profile is made here
    var pc = w ? guarded(function () { return M.wfwSeg && M.wfwSeg.pieceNext ? M.wfwSeg.pieceNext(st, W.index(M.content), w, now, tz) : null; }, null) : null;
    if (cold) return { ready: true, next: 'A line from a week ago, told back without a cue: can you say it cold?' };
    if (due) return { ready: true, next: 'Lines from earlier days come back first, then a new one.' };
    if (pc && pc.pc) return { ready: false, next: pc.recital ? 'The whole of ' + quote(pc.pc.title) + ', told back in one go.' : 'The next line of ' + quote(pc.pc.title) + '.' };
    return { ready: false, next: any ? 'A new line to learn word for word.' : 'Your first short line to tell back exactly.' };
  }
  function matNext(st, now, tz) {
    var S = M.shelf;
    if (!S) return null;
    var docs = guarded(function () { return S.docsFor(st); }, {}) || {}, ids = Object.keys(docs);
    if (!ids.length) return { ready: false, next: 'Add a text, or start with one from the starter shelf.' };
    var e = guarded(function () { return S.env(st, docs); }, null), ret = (st.profile && st.profile.settings && st.profile.settings.retention) || 0.85;
    var probes = e ? guarded(function () { return S.probesDue(st, e, now); }, []) : [], due = e ? guarded(function () { return S.due(st, e, now, tz, ret); }, []) : [];
    if (probes.length) return { ready: true, next: 'A memory check on one of your texts: the ideas you trained against the ones set aside.' };
    if (due.length) return { ready: true, next: 'Ideas from your texts come back first, in new kinds of questions.' };
    for (var i = 0; i < ids.length; i++) {
      var doc = docs[ids[i]], m = st.mat && st.mat.docs ? st.mat.docs[ids[i]] : null;
      var sec = m && !m.rest ? guarded(function () { return S.nextSection(st, doc); }, null) : null;
      if (sec) return { ready: false, next: 'Part ' + (doc.sections.indexOf(sec) + 1) + ' of ' + quote(doc.title) + '.' };
    }
    return { ready: false, next: 'Your texts rest until their ideas are ready to come back.' };
  }
  var NEXT = { ja: jaNext, wfw: wfwNext, mat: matNext }, PICK = { wfw: 'wfw', mat: 'shelf' };
  function districtNext(st, now, tz) {
    st = st || M.store.state; now = now || Date.now(); tz = tz == null ? new Date().getTimezoneOffset() : tz;
    var fol = M.track && M.track.followed ? M.track.followed(st) : ['ja'], out = [];
    fol.forEach(function (id) {
      // the district's own words when it has them (def.next), with whether something is ready to come back from here
      var def = M.track.get(id), own = def && typeof def.next === 'function' ? guarded(function () { return def.next(st, now, tz); }, null) : null;
      var x = NEXT[id] ? NEXT[id](st, now, tz) : null;
      if (own) x = Object.assign({ ready: false }, x || {}, typeof own === 'string' ? { next: own } : own);
      if (!x || !x.next) return;
      var pick = PICK[id] && M.plan && M.plan.segments && M.plan.segments[PICK[id]] ? PICK[id] : null;
      out.push({ id: id, title: def ? def.title : id, next: x.next, ready: !!x.ready, pick: pick });
    });
    return out;
  }
  // fix round 1 (fp2-shelf): each row is a way in: the Shelf opens its own page, Word for word plays a round of it,
  // Japanese opens Play (its exercises are there; Start already begins with it)
  function rowGo(x) {
    if (x.id === 'mat' && M.app.screens.shelf) return function () { M.app.go('shelf'); };
    // a round with its own length and, on the district's first round today, one line on what it is (M.app.round, Play)
    if (x.pick && M.plan && M.plan.canRun && M.plan.canRun(M.store.state, M.content, Date.now(), new Date().getTimezoneOffset(), x.pick, 'free')) return function () { if (M.app.round) M.app.round(x.pick); else M.app.runner.start({ mode: 'free', pick: x.pick }); };
    return function () { M.app.go('free'); };
  }
  function nextList(st, now, tz) {
    var h = M.ui.h, list = districtNext(st, now, tz);
    if (list.length < 2 && !(list.length === 1 && list[0].id !== 'ja')) return null; // Japanese alone: Today as in v1.1
    // fix round 3 (fp3-ret: a veteran read the split as Japanese being cut): with several districts, one plain line on
    // how the minutes are shared and how to change that
    var n = M.track && M.track.followed ? M.track.followed(st).length : list.length, mins = M.store.settings().minutes;
    var share = n > 1 ? h('div.today-share', { data: { share: String(n) } },
      h('p.label', 'Your ' + mins + '-minute sessions are shared by your ' + n + ' districts. For more time in each, make sessions longer or rest a district:'),
      h('div.today-share-links', M.app.link('settings', 'Longer sessions: You \u203a Training', 'tap-link'), M.app.link('districts', 'Rest a district: Districts', 'tap-link'))) : null;
    return h('section.today-next', { 'aria-label': 'Next in your sessions' }, h('h2.today-next-h', 'Next in your sessions'),
      h('ul.today-next-list', list.map(function (x) {
        var b = M.ui.button(h('span.today-next-t', h('b', x.title), h('span', x.next)), rowGo(x), { cls: 'today-next-row', data: { act: 'next-' + x.id }, aria: x.title + ': ' + x.next });
        b.appendChild(h('span.today-next-go', { 'aria-hidden': 'true' }, '\u203a'));
        return h('li', { data: { district: x.id } }, b);
      })), share);
  }
  M.app.home = Object.assign(M.app.home || {}, { panel: panel, panels: panels, start: startFromHome, renderPanels: renderPanels, ctx: ctxNow, districtNext: districtNext });

  function youLink() {
    var a = M.app.link('you', 'You \u00b7 settings', 'today-you');
    a.setAttribute('aria-label', 'You: settings, backup, your data and the AI helper');
    return a;
  }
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
        // fix round 3 (fp3-ai: no way to settings, backup or Delete everything before the tabs appear): until they do, a
        // small link to You where the level chip will sit
        tabs ? part(M.ui.level && M.ui.level.chip, 'today-chip') : youLink()));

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
      // v2: each followed district's next step (a player who follows more than Japanese), never a count
      if (!first && !intr) { var nx = nextList(st, now, tz); if (nx) page.appendChild(nx); }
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
