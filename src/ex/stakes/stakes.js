// Stakes screens: the confidence step inside Recall and Kana trials marked stake:true (M.exStakes.ask), the one-time
// card (M.exStakes.card), the forecast exercise, the calibration panel on Home and the session line on the results sheet.
// The confidence comes after the answer and before the feedback; the right answer is not shown until it is given.
(function (M) { 'use strict';
  var MORE = ['.stk-ask { display: flex; flex-direction: column; gap: 8px; }',
    '.stk-given { margin: 0; text-align: center; font-size: 15px; color: var(--ink-2); }',
    '.stk-given b { color: var(--ink); font-weight: 600; }',
    '.stk-q { margin: 0; text-align: center; font-weight: 600; }',
    '.stk-tag { margin: 0; text-align: center; font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--tide-ink); }',
    '.stk-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }',
    '.stk-row .btn { min-height: 56px; font-size: 19px; font-weight: 600; border: 1.5px solid var(--ink); background: var(--paper); color: var(--ink); }',
    '.stk-hint { margin: 0; text-align: center; font-size: 13px; color: var(--ink-3); }',
    '.stk-more summary { cursor: pointer; min-height: var(--tap); display: flex; align-items: center; color: var(--ink-2); font-size: 14px; }',

    '.stk-card { display: flex; flex-direction: column; gap: 10px; }',
    '.stk-card p { margin: 0; }', '.stk-text, .stk-side { display: flex; flex-direction: column; gap: 10px; }', '.stk-small { font-size: 14px; color: var(--ink-2); }',
    '.stk-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }',
    '.stk-tbl th, .stk-tbl td { border: 1px solid var(--rule); padding: 4px 6px; text-align: center; }',
    '.stk-tbl th { font-weight: 600; background: var(--paper-2); }',
    '.stk-fc { display: grid; gap: 8px; grid-template-columns: minmax(0, 1fr); }',
    '.stk-fc .btn { min-height: 48px; font-size: 17px; font-weight: 600; border: 1.5px solid var(--ink); background: var(--paper); color: var(--ink); }',
    '.stk-prev { margin: 0; font-size: 14px; color: var(--ink-2); border-left: 3px solid var(--tide); padding-left: 10px; }',
    '.stk-bins { display: grid; gap: 6px; margin: 6px 0 0; padding: 0; list-style: none; }',
    '.stk-bin { display: grid; grid-template-columns: 44px 1fr 74px; gap: 8px; align-items: center; font-size: 13px; }',
    '.stk-bar { position: relative; height: 10px; border: 1px solid var(--ink); background: var(--paper); }',
    '.stk-bar i { position: absolute; left: 0; top: 0; bottom: 0; background: var(--tide); }',
    '.stk-bar b { position: absolute; top: -3px; bottom: -3px; width: 2px; background: var(--verm); }',
    '@media (orientation: landscape) and (max-height: 520px) { .stk-hint, .stk-card .stk-small { display: none; } .stk-row .btn { min-height: 44px; font-size: 17px; } .stk-fc { grid-template-columns: repeat(2, minmax(0, 1fr)); } .stk-fc .btn { min-height: 44px; font-size: 15px; } .trial > .stk-card { grid-column: 1 / -1; } .stk-card { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 14px; row-gap: 4px; } .stk-card .ex-prac-tag { grid-column: 1 / -1; } .stk-card p { font-size: 13px; line-height: 1.35; } .stk-text, .stk-side { gap: 6px; } .stk-card .stk-tbl { font-size: 11px; } .stk-card .stk-tbl th, .stk-card .stk-tbl td { padding: 2px 2px; } .stk-small { display: none; } .stk-card .btn.big { min-height: 44px; padding-top: 6px; padding-bottom: 6px; } }'].join('\n');
  if (M.exStyle && M.exStyle.more) M.exStyle.more('stakes', MORE);

  var pct = function (c) { return Math.round(c * 100); };
  function sub(existing, conf, correct) {
    var s = 'You said ' + pct(conf) + '%: confidence score ' + M.stakes.score(conf, correct).toFixed(2);
    return existing ? existing + ' · ' + s : s;
  }

  // ask(t, host, res, finish): the answer is in (res = controls' result); hide the controls, ask how sure, then finish(conf).
  function ask(t, host, res, finish) {
    var h = M.ui.h, ctl = res.ctl, el = host.el, done = false, keyOff = null;
    if (ctl && ctl.el) ctl.el.style.display = 'none';
    var row = h('div.stk-row', { role: 'group', 'aria-label': 'How sure are you?' });
    var box = h('div.stk-ask', { data: { stake: '1' } },
      el.querySelector('.stk-ahead') ? null : h('p.stk-tag', 'Stakes · ' + (t.stakeN || 1) + ' of ' + (t.stakeOf || 6)),
      h('p.stk-given', 'Your answer: ', h('b', String(res.given == null ? '' : res.given))),
      h('p.stk-q', 'How sure are you?'), row,
      h('p.stk-hint', 'First button: just guessing. Saying what you really feel scores best.'));
    function pick(c) {
      if (done) return; done = true;
      if (keyOff) document.removeEventListener('keydown', keyOff);
      if (box.parentNode) box.parentNode.removeChild(box);
      // the header stays, without the step it announced
      var ah = el.querySelector('.stk-ahead'); if (ah) ah.textContent = 'Stakes \u00b7 ' + (t.stakeN || 1) + ' of ' + (t.stakeOf || 6);
      if (ctl && ctl.el) ctl.el.style.display = '';
      finish(c);
    }
    var lv = M.stakes.levels(M.stakes.chanceOf(t));
    row.style.gridTemplateColumns = 'repeat(' + lv.length + ', minmax(0, 1fr))';
    lv.forEach(function (c, i) {
      var b = M.ui.button(pct(c) + '%', function () { pick(c); }, { data: { conf: String(pct(c)) } });
      b.setAttribute('data-rt-ignore', '1'); b.setAttribute('aria-label', (i === 0 ? 'Just guessing, ' : '') + pct(c) + ' percent sure, key ' + (i + 1));
      row.appendChild(b);
    });
    keyOff = function (ev) {
      if (done || M.ui.typing() || ev.altKey || ev.ctrlKey || ev.metaKey) return;
      var k = parseInt(ev.key, 10);
      if (k >= 1 && k <= lv.length) { ev.preventDefault(); pick(lv[k - 1]); }
    };
    document.addEventListener('keydown', keyOff);
    el.appendChild(box);
    return box;
  }

  // card(host, onDone): the Stakes card, once (flag ex:stakes-card), before the first stake trial.
  function card(host, onDone) {
    var h = M.ui.h, U = M.exu, el = host.el, S = M.stakes;
    M.ui.clear(el); el.classList.add('is-prac');
    var rowHead = h('tr', h('th', 'You say'), S.CONF.map(function (c) { return h('th', pct(c) + '%'); }));
    var rowR = h('tr', h('th', 'Right'), S.CONF.map(function (c) { return h('td', S.score(c, true).toFixed(2)); }));
    var rowW = h('tr', h('th', 'Wrong'), S.CONF.map(function (c) { return h('td', S.score(c, false).toFixed(2)); }));
    var go = M.ui.button('Start the block', function () { U.mark('stakes-card'); el.classList.remove('is-prac'); onDone(); }, { cls: 'primary big', data: { prac: 'continue' } });
    el.appendChild(h('div.stk-card',
      h('p.ex-prac-tag.label', 'Stakes · how it works'),
      h('div.stk-text',
        h('p', 'Some reviews come in a block of 6 to 10 answers. After each of those you say how sure you are; a new word or a first recall in between has no such step, and the line at the top says which is which. The first button means just guessing (the chance of picking at random, for example 25% with four options); above that it is 50, 70, 90 or 99%. The answer and its verdict come after.'),
        h('p', 'Each answer earns a confidence score from 0 to 1: sure and right is near 1, sure and wrong near 0. Saying what you really feel scores best.')),
      h('div.stk-side',
        h('details.stk-more', h('summary', 'See the scores'), h('table.stk-tbl', h('tbody', rowHead, rowR, rowW))),
        h('p.stk-small', 'Machi charts how often you were right at each level, to see whether knowing what you know grows.'),
        go)));
    U.focusSoon(go);
  }
  // the host wrapper for recall and kana: card first when it is new, then the exercise's own render
  function gate(t, host, render) {
    if (t.stake && !M.exu.seen('stakes-card')) { card(host, function () { M.ui.clear(host.el); render(); host.restamp(); }); return; }
    render();
  }
  // The block's header line (R6 §2 #15; fix round 3): every trial of a Stakes run carries the same line at the top of
  // its stimulus block (a sideways phone keeps it in the left column), from the first stake answer to the last. A stake
  // trial announces the confidence step before the answer; a trial in between (a new word, a first recall) says it has
  // none. run: the session's run state, kept by the runner, which calls this when the trial's own screen is drawn
  // (never over a practice round); core: the plan step is the core, where the run's trials come from.
  function header(t, el, run, core) {
    if (!el || !run) return;
    var text = null;
    if (t.stake && t.stakeOf) { run.n = t.stakeN || 1; run.of = t.stakeOf; text = 'Stakes \u00b7 ' + run.n + ' of ' + run.of + ' \u00b7 answer, then say how sure you are'; }
    else if (run.of && run.n < run.of) { if (core) text = 'Stakes \u00b7 ' + run.n + ' of ' + run.of + ' so far \u00b7 no \u201chow sure\u201d on this one'; }
    else run.n = run.of = 0;
    var old = el.querySelector('.stk-ahead');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    if (!text) return;
    var top = el.querySelector(':scope > .ex-top') || el;
    top.insertBefore(M.ui.h('p.stk-tag.stk-ahead', text), top.firstChild);
  }

  // ---- forecast exercise ----
  var LABEL = { 0: 'Almost none', 25: 'About a quarter', 50: 'About half', 75: 'About three quarters', 100: 'Nearly all' };
  function renderForecast(t, host) {
    var h = M.ui.h, el = host.el, fin = false;
    var top = h('div.ex-top');
    top.appendChild(h('p.stk-tag', 'Forecast'));
    top.appendChild(h('p.mt-gloss', { style: 'text-align:center' }, 'You met ' + t.n + ' new ' + (t.n === 1 ? 'item' : 'items') + ' today.'));
    if (t.prev && t.prev.text) top.appendChild(h('p.stk-prev', t.prev.text));
    el.appendChild(top);
    el.appendChild(M.exu.ask('How many will you recall tomorrow, at their first review?'));
    var list = h('div.stk-fc', { role: 'group', 'aria-label': 'Your forecast' });
    t.options.forEach(function (p, i) {
      var b = M.ui.button(LABEL[p] || p + '%', function (ev) { if (fin) return; fin = true; host.done({ correct: true, conf: p / 100, given: p + '%', ev: ev, skipFeedback: true }); }, { data: { pct: String(p), i: String(i) } });
      list.appendChild(b);
    });
    el.appendChild(list);
    el.appendChild(h('p.stk-hint', 'Machi shows how it went after your next review. Nothing here is graded as right or wrong.'));
  }

  // ---- Home panel and results line ----
  function bars(cal) {
    var h = M.ui.h;
    return h('ul.stk-bins', cal.bins.filter(function (b) { return b.n > 0; }).map(function (b) {
      var bar = h('div.stk-bar', { 'aria-hidden': 'true' }, h('i', { style: 'width:' + Math.round((b.rate || 0) * 100) + '%' }), h('b', { style: 'left:' + b.conf + '%' }));
      return h('li.stk-bin', h('span', 'Said ' + b.conf + '%'), bar, h('span', Math.round((b.rate || 0) * b.n) + ' of ' + b.n + ' right'));
    }));
  }
  function homePanel(el, ctx) {
    var h = M.ui.h, S = M.stakes, st = ctx.state || M.store.state;
    var fr = S.forecastResult(st, ctx.now, ctx.tz != null ? ctx.tz : new Date().getTimezoneOffset());
    if (fr && S.forecastLine && (ctx.now - (fr.day + 1) * 86400000) < 7 * 86400000) el.appendChild(h('p', { data: { stk: 'forecast' } }, S.forecastLine(fr)));
    var cal = S.calibration(st);
    if (cal.n >= S.params.minForSummary) {
      el.appendChild(h('p.label', 'How sure you were · ' + cal.n + ' stake answers'));
      el.appendChild(h('p', S.line(cal)));
      el.appendChild(bars(cal));
      el.appendChild(h('p.stk-hint', 'Bar: how often you were right. Red mark: what you said.'));
    }
  }
  function resultLine(sheet, r) {
    var h = M.ui.h, S = M.stakes, cal = S.calibration(M.store.state, { since: r && r.run ? r.run.start : 0 });
    if (cal.n < 4) return;
    var back = sheet.querySelector('.res-back');
    var node = h('div.stk-res', { data: { stk: 'res' } }, h('h2.res-sub', 'Stakes'),
      h('p', cal.n + ' stake answers, mean confidence score ' + cal.score.toFixed(2) + (cal.gap != null ? '; you said ' + Math.round(cal.meanConf * 100) + '% on average and were right ' + Math.round(cal.acc * 100) + '%.' : '.')), bars(cal));
    sheet.insertBefore(node, back || null);
  }
  try {
    if (M.app && M.app.home && M.app.home.panel) M.app.home.panel('stakes', { order: 70, render: homePanel });
    if (M.app && M.app.results && M.app.results.extras) M.app.results.extras.push(resultLine);
  } catch (e) { if (M.errors) M.errors.add('stakes.hooks', e.message); }

  M.ex.register('forecast', { title: 'Forecast', tag: 'calibration: predict tomorrow\'s recall', render: renderForecast });
  M.exStakes = { ask: ask, card: card, gate: gate, header: header, sub: sub, homePanel: homePanel, resultLine: resultLine };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
