// The probe screens (exercise 'probe'): one trial per step of a memory check. Shared steps live here — the intro with
// the one-line expectation rating (R1 F5) and "Not now", the instructions (each probe's tutorial on its first run, then
// a one-line reminder), and the closing card; the blocks themselves are in blocks-*.js (M.pbBlocks[step]).
(function (M) { 'use strict';
  var D = function () { return M.pbDraw; };
  var RATE = ['poorly', '', 'as usual', '', 'very well'];
  var WHY = 'Memory checks use material you never train, so they show whether training carries over. No scores during the check.';

  function intro(t, host) {
    var h = M.ui.h, el = host.el, U = M.exu;
    var top = h('div.ex-top.pb-intro',
      h('p.label.pb-tag', 'Memory check' + (t.partName ? ' · ' + t.partName : '')),
      h('h2.pb-title', t.title),
      h('p.pb-blurb', t.delayed ? 'Words or signs from an earlier check, not reviewed since: what do you still have?' : t.blurb),
      t.first ? h('p.label.pb-why', WHY) : null);
    el.appendChild(top);
    var box = h('div.pb-rate', { role: 'group', 'aria-label': 'How well do you expect to do?' });
    box.appendChild(h('p.pb-q', 'How well do you expect to do on this one?'));
    var row = h('div.pb-rate-row');
    var pick = function (k, ev) { off(); D().finish(t, host, { exp: k }, ev); };
    RATE.forEach(function (lab, i) {
      var b = D().btn(h('span', h('b', String(i + 1)), h('span.pb-rl', lab || '\u00a0')), function (ev) { pick(i + 1, ev); }, 'pb-rate-b', { rate: i + 1 });
      b.setAttribute('aria-label', (i + 1) + ' of 5' + (lab ? ', ' + lab : ''));
      row.appendChild(b);
    });
    box.appendChild(row);
    var off = D().keys({ 1: function (e) { pick(1, e); }, 2: function (e) { pick(2, e); }, 3: function (e) { pick(3, e); }, 4: function (e) { pick(4, e); }, 5: function (e) { pick(5, e); } });
    if (t.first) box.appendChild(M.ui.button('Not now', function (ev) { off(); D().finish(t, host, { later: 1 }, ev); }, { cls: 'quiet small pb-later', data: { act: 'later' } }));
    el.appendChild(box); // no focus on a rating button: focus must never look like a choice (keys 1–5 work)
  }

  // instructions: the tutorial on a probe's first run, a short reminder after that
  function inst(t, host) {
    var T = M.pbTutor && M.pbTutor[t.pk];
    if (t.tut && T && T.full) return T.full(t, host);
    var h = M.ui.h, el = host.el;
    var top = h('div.ex-top', h('p.label.pb-tag', 'How it works'), h('p.pb-inst', (T && T.short) ? T.short(t) : ''));
    el.appendChild(top);
    var go = D().btn('Start', function (ev) { D().finish(t, host, {}, ev); }, 'primary big', { act: 'go' });
    el.appendChild(h('div.pb-go', go));
    M.exu.focusSoon(go);
  }

  function end(t, host) {
    var h = M.ui.h, el = host.el;
    el.appendChild(h('div.ex-top', h('p.label.pb-tag', 'Check done'), h('h2.pb-title', 'Thanks: on to today’s session'),
      h('ul.pb-done', (t.lines || []).map(function (x) { return h('li', x); })),
      h('p.label', 'Results appear in Meters once a full round is in, so nothing here nudges the next check.')));
    var go = D().btn('Continue', function (ev) { D().finish(t, host, {}, ev); }, 'primary big', { act: 'go' });
    el.appendChild(h('div.pb-go', go));
    M.exu.focusSoon(go);
  }

  M.pbBlocks = M.pbBlocks || {};
  M.pbBlocks.intro = intro; M.pbBlocks.inst = inst; M.pbBlocks.end = end;
  M.ex.register('probe', {
    title: 'Memory check',
    render: function (t, host) {
      host.el.classList.add('pb', 'pb-' + (t.step || ''));
      var f = M.pbBlocks[t.step];
      if (!f) { D().finish(t, host, { missing: t.step }); return; }
      f(t, host);
    }
  });
  M.pbProbe = { RATE: RATE };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
