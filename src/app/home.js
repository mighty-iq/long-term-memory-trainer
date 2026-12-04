// Home: the survey sheet of the player's memory town (PLAN §9, §12). The town (districts to tap), its key and residents;
// readouts that never reset (met, secured, organic, deep recalls; the rest under "All readouts"); one big Start button
// (with the mode), panels other owners register (M.app.home.panel, CONTRACTS-2 §6), and links to Free play, Settings,
// Sources and the Chimera Discord. Start goes through M.app.onboard(start) when placement registers it.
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
    met: 'Kana, words and grammar points you have met.',
    secured: 'Recalled on three later days.',
    organic: 'Come back by themselves: hint-free, quick, in three or more contexts, after a gap of a week or more.',
    deep: 'Recalls after a gap of three weeks or more. This count never goes down.'
  };
  function readout(key, value, label) {
    var h = M.ui.h;
    return h('div.ro', { data: { k: key } }, h('span.ro-num.num', String(value)), h('span.ro-lab', label), h('span.ro-help', HELP[key] || ''));
  }
  var pct = function (x) { return Math.round(x * 100) + '%'; };
  // The longer list behind "All readouts": counters that never reset, then rates (each says what it measures).
  function allReadouts(r) {
    var h = M.ui.h, rows = [
      ['30-day survivors', String(r.survivors), 'Items recalled after a month or more without seeing them.'],
      ['Depth gained', String(Math.round(r.depth)), 'Grows with every recall, more for longer gaps and harder items.'],
      ['Forgetting by the next day', r.forgetting == null ? 'after 10 next-day recalls' : pct(r.forgetting), 'Share of new items not recalled at their first next-day review.'],
      ['Recall in new scenes', r.transfer == null ? 'after 10 recalls in new scenes' : pct(Math.min(1.5, r.transfer)), 'Recall in never-seen scenes, against familiar ones (100% = just as good).']
    ];
    if (r.calibration && r.calibration.n && M.stakes && M.stakes.line) { var ln = M.stakes.line(r.calibration); if (ln) rows.push(['How sure you were', r.calibration.score == null ? '' : String(r.calibration.score), ln]); }
    // the meters' own readings of context transfer and organic memories (against the player's baseline), with a link to the full screen
    var mt = null;
    try { mt = M.app.meters && M.app.meters.compute ? M.app.meters.compute() : null; } catch (e) { mt = null; }
    var rd = { up: 'reads up', flat: 'reads flat', down: 'reads down', unclear: 'unclear so far' };
    if (mt && mt.cti) rows.push(['New-scenes meter', rd[mt.cti.read] || '', 'Against your own baseline; the rate above is the raw share.']);
    if (mt && mt.organic) rows.push(['Organic meter', rd[mt.organic.read] || '', 'Organic memories per session against your own baseline.']);
    if (r.popped != null) rows.push(['Words that popped up', String(r.popped), 'Japanese words that came to mind by themselves in daily life (your pop log).']);
    if (r.best.longest) rows.push(['Longest gap survived', r.best.longest + ' days', 'Personal best.']);
    if (r.best.deepSession) rows.push(['Most deep recalls in one session', String(r.best.deepSession), 'Personal best.']);
    var list = h('dl.ro-list', rows.map(function (x) { return h('div', h('dt', x[0]), h('dd', h('b.num', x[1]), h('span.muted', ' ' + x[2]))); }));
    return h('div.ro-more', h('details.ro-all', h('summary', { 'aria-label': 'All readouts: show or hide the list' }, 'All readouts'), list),
      M.app.link ? M.app.link('meters', 'Open meters', 'btn small') : null);
  }
  // A district's sheet: its buildings in teaching order.
  function districtSheet(d) {
    var h = M.ui.h;
    M.ui.dialog({ title: d.name + (d.jp ? ' ' : ''), cls: 'district-sheet', sheet: true, dismiss: true,
      body: function (b) {
        if (d.jp) b.appendChild(h('p.ds-jp', { lang: 'ja' }, d.jp));
        b.appendChild(h('p.muted', d.surveyed ? d.met + ' of ' + d.total + ' items met in ' + d.buildings.length + ' buildings.' : 'Not surveyed yet: it opens when you meet its first item.'));
        var days = [0, 1, 3, 7, 15, 31, 63, 127];
        b.appendChild(h('ul.ds-list', d.buildings.map(function (x) {
          var bits = [x.met + '/' + x.total + ' met'];
          if (x.met) bits.push(x.floors + (x.floors === 1 ? ' floor' : ' floors') + ' (about ' + days[x.floors] + '+ days)');
          if (x.organic) bits.push(x.organic + ' organic');
          if (x.ready) bits.push(x.ready + ' ready for a deep recall');
          if (x.rooted) bits.push('took root');
          return h('li', { data: { b: x.id } }, h('b', x.name), h('span.muted', ' · ' + bits.join(' · ')));
        })));
      },
      actions: [{ label: 'Close', kind: 'primary' }] });
  }

  M.app.screens.home = {
    render: function (root) {
      var h = M.ui.h, set = M.store.settings(), now = Date.now(), tz = new Date().getTimezoneOffset(), st = M.store.state;
      var t = M.store.totals(now);
      var away = M.app.progress && M.app.progress.isBreak(st, now);
      var model = null;
      try { if (M.town && M.content && M.content.words) model = M.town.build(st, M.content, now, { retention: set.retention }); } catch (e) { if (M.errors) M.errors.add('town', e.message); }
      var head = h('header.home-head',
        h('div.brand', h('h1', 'Machi'), h('span.brand-ja', { lang: 'ja' }, '町')),
        h('p.tagline', 'Memories that come back by themselves, trained through Japanese.'));
      var plan = h('section.plan', { 'aria-label': 'Your memory town' },
        h('div.plan-sheet', M.ui.town(model || t, { onDistrict: districtSheet })),
        h('p.plan-key.label',
          h('span.kk', h('span.k.k-plan', { 'aria-hidden': 'true' }), ' planned'),
          h('span.kk', h('span.k.k-bld', { 'aria-hidden': 'true' }), ' met: more floors, steadier memory'),
          h('span.kk', h('span.k.k-org', { 'aria-hidden': 'true' }), ' took root: a building whose words mostly come back by themselves'),
          h('span.kk', h('span.k.k-ready', { 'aria-hidden': 'true' }), ' ready for a deep recall'),
          h('span.kk', h('span.k.k-tide', { 'aria-hidden': 'true' }), ' tide line: forgetting')));
      if (model && model.totals.met) {
        var who = model.residents.filter(function (r) { return r.met; });
        plan.appendChild(h('p.label.plan-cap', model.totals.surveyed + ' of ' + model.districts.length + ' districts surveyed · ' + model.totals.rooted + ' buildings rooted' +
          (!away && model.totals.ready ? ' · ' + model.totals.ready + ' ready for a deep recall' : '') + (who.length ? ' · residents: ' : ''),
          who.length ? h('span', { lang: 'en' }, who.map(function (r) { return r.name; }).join(', ')) : null));
      }
      var r = M.readouts ? M.readouts.compute(st, now, tz) : { deep: 0 };
      var block = h('section.titleblock', { 'aria-label': 'Readouts' },
        h('div.ro-grid', readout('met', t.met, 'met'), readout('secured', t.secured, 'secured'), readout('organic', t.organic, 'organic'), readout('deep', r.deep || 0, 'deep recalls')),
        M.readouts && t.met ? allReadouts(r) : null);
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
        var ex = st.game && st.game.exam;
        if (mode.id === 'exam' && !(ex && Array.isArray(ex.ids))) act.appendChild(h('p.label.note', 'Exam mode needs a date: ', M.app.link('settings', 'set it in Settings'), '. Until then sessions run as Guided.'));
        if (!M.app.runner.ready()) act.appendChild(h('p.label.note', 'Content not built yet: this build has no Japanese content to practise.'));
        else if (!t.met) act.appendChild(h('p.label.note', 'New here? Start: the first items are taught as you go, no test first.'));
      }
      var pn = renderPanels({ state: st, totals: t, now: now, tz: tz, settings: set });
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
