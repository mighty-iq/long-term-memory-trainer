// Wayfinding (exercise 'wayfind'): learn a route on the north-up map (its turns drawn, its signs at the corners), an
// optional wait with odd/even numbers, then walk it from memory: you see only the corner you stand at (its sign, your
// heading up); at each signed corner on the way pick left, straight or right. A miss names the way the route went and
// the walk goes on; the end card shows the whole route again.
// The end card names the signs on the route (reading and meaning). One guided 3-turn route is the tutorial.
// Buttons act on release (click); keys ← ↑ → or 1 2 3. M.wfUI.cur describes the visible decision (tests).
(function (M) { 'use strict';
  var D = function () { return M.pbDraw; }, MAP = function () { return M.wfMap; };
  var U = M.wfUI = { cur: null };
  var NAMES = { L: 'left', S: 'straight on', R: 'right' };
  function signText(id) { var s = MAP().signById(id); return s ? s.jp : ''; }
  // learn: the route on the map for studyMs of unpaused time ("Ready" from half way)
  function learn(t, host) {
    var h = M.ui.h, el = host.el, r = t.route, bar = h('span.pb-bar-fill'), ready = null;
    var top = h('div.ex-top.wf-top', MAP().draw(r, { route: true, goal: true, label: 'Map with the route to learn' }));
    el.appendChild(top);
    el.appendChild(h('div.wf-side', h('p.label.pb-tag', 'Wayfinding · learn the route'), h('p.wf-q', 'From ● to ⚑', h('span', { lang: 'ja' }, signText(r.goal)), ': where it turns and the signs on the way.'),
      h('div.pb-bar', { role: 'progressbar', 'aria-label': 'Time to learn' }, bar), h('p.label.wf-study', { role: 'status' }, 'Study the route, then tap Ready to walk. The button appears halfway through the time.'), h('p.label', r.decisions.filter(function (d) { return d.kind === 'turn'; }).length + ' turns · ' + r.decisions.length + ' signed corners on the way')));
    U.cur = { step: 'learn' };
    var tk = D().ticker(function (ms) {
      bar.style.setProperty('--p', String(Math.min(1, ms / t.studyMs)));
      if (!ready && ms >= t.studyMs / 2) { ready = D().btn('Ready to walk', function (ev) { tk.stop(); D().finish(t, host, { ms: Math.round(tk.ms()), early: 1 }, ev); }, 'primary', { act: 'ready' }); el.querySelector('.wf-side').appendChild(ready); }
      if (ms >= t.studyMs) { tk.stop(); D().finish(t, host, { ms: Math.round(ms) }); }
    }, 100);
  }
  // the wait before walking: odd/even numbers until delayS of unpaused time has passed
  function delay(t, host) {
    var h = M.ui.h, el = host.el, rng = M.rng.make('wfd' + t.seed), num = h('p.pb-num.num'), n = 0;
    el.appendChild(h('div.ex-top', h('p.label.pb-tag', 'A short wait'), h('p.wf-q', 'Hold the route in mind. Meanwhile: odd or even?'), num));
    var row = h('div.pb-sd');
    [['Odd', 1], ['Even', 0]].forEach(function (x) { row.appendChild(D().btn(x[0], function () { show(); }, 'pb-sd-b', { i: x[1] })); });
    el.appendChild(row);
    function show() { n++; num.textContent = String(11 + rng.int(88)); U.cur = { step: 'delay', n: n }; }
    show();
    var tk = D().ticker(function (ms) { if (ms >= t.delayS * 1000) { tk.stop(); D().finish(t, host, { n: n }); } }, 100);
  }
  // the walk (o.guided: hints and no score — the tutorial)
  function walk(t, host, o) {
    o = o || {};
    var h = M.ui.h, el = host.el, r = t.route, j = 0, at = r.path[0], dir = r.dir0, walked = [r.path[0]], ans = [], busy = false, hintT = null, ended = false;
    var tk = D().ticker(function () {}, 200), ck = D().clock(tk);
    var mapBox = h('div.ex-top.wf-top'), prompt = h('p.wf-q'), status = h('p.wf-status', { role: 'status' }), row = h('div.wf-turns', { role: 'group', 'aria-label': 'Which way?' });
    var side = h('div.wf-side', h('p.label.pb-tag', o.guided ? 'Practice walk · does not count' : 'Wayfinding · walk it from memory'), prompt, row, status);
    el.appendChild(mapBox); el.appendChild(side);
    var bs = {};
    [['L', '← Left'], ['S', '↑ Straight'], ['R', '→ Right']].forEach(function (x) { bs[x[0]] = D().btn(x[1], function (ev) { pick(x[0], ev); }, 'wf-turn-b', { dir: x[0] }); row.appendChild(bs[x[0]]); });
    var off = D().keys({ ArrowLeft: function (e) { pick('L', e); }, ArrowUp: function (e) { pick('S', e); }, ArrowRight: function (e) { pick('R', e); }, 1: function (e) { pick('L', e); }, 2: function (e) { pick('S', e); }, 3: function (e) { pick('R', e); } });
    function render(sign) { M.ui.clear(mapBox); mapBox.appendChild(MAP().corner(sign, { trail: j > 0 })); mapBox.appendChild(M.ui.h('p.label.wf-count', 'Corner ' + (j + 1) + ' of ' + r.decisions.length)); }
    function goTo(idx) { for (var k = r.path.indexOf(at) + 1; k <= idx; k++) walked.push(r.path[k]); at = r.path[idx]; dir = r.dirs[idx - 1]; }
    function show() {
      if (j >= r.decisions.length) return end();
      var d = r.decisions[j];
      goTo(d.i);
      render(d.sign);
      prompt.textContent = ''; prompt.appendChild(document.createTextNode('At ')); prompt.appendChild(h('b', { lang: 'ja' }, signText(d.sign))); prompt.appendChild(document.createTextNode(': which way?'));
      status.textContent = '';
      Object.keys(bs).forEach(function (k) { bs[k].disabled = false; bs[k].classList.remove('is-right', 'is-wrong', 'is-hint'); });
      // input is ignored until the new corner has been drawn on screen (the stamp below is that frame), so a quick tap
      // can never answer a corner the player has not seen
      busy = true; Object.keys(bs).forEach(function (k) { bs[k].disabled = true; });
      var jj = j;
      M.ui.onset(mapBox, function () { if (jj !== j || ended) return; busy = false; Object.keys(bs).forEach(function (k) { bs[k].disabled = false; }); });
      U.cur = { step: o.guided ? 'tut-walk' : 'walk', j: j, ans: d.ans };
      if (o.guided) { el.setAttribute('data-prac-ans', d.ans); hintT = setTimeout(function () { if (!busy) bs[d.ans].classList.add('is-hint'); }, 1500); }
      ck.stamp(mapBox);
    }
    function pick(c, ev) {
      if (busy || j >= r.decisions.length) return;
      busy = true; clearTimeout(hintT);
      var d = r.decisions[j], ok = c === d.ans;
      ans.push([j, c, ok ? 1 : 0, ck.rt(ev)]);
      Object.keys(bs).forEach(function (k) { bs[k].disabled = true; });
      bs[d.ans].classList.add('is-right'); if (!ok) bs[c].classList.add('is-wrong');
      status.textContent = ok ? '✓ Right: ' + NAMES[d.ans] + '.' : 'The route went ' + NAMES[d.ans] + ' at ' + signText(d.sign) + '.';
      U.cur = null;
      setTimeout(function () { j++; show(); }, ok ? (o.guided ? 1100 : 600) : 1500);
    }
    function end() {
      ended = true; off(); tk.stop(); clearTimeout(hintT); U.cur = null; el.removeAttribute('data-prac-ans');
      goTo(r.path.length - 1);
      var ok = ans.filter(function (a) { return a[2]; }).length, score = ans.length ? ok / ans.length : 0;
      M.ui.clear(el);
      var signs = r.decisions.map(function (d) { return MAP().signById(d.sign); }).concat([MAP().signById(r.goal)]).filter(Boolean);
      var seen = {}; signs = signs.filter(function (s) { if (seen[s.id]) return false; seen[s.id] = 1; return true; });
      var change = null;
      if (!o.guided && M.store && M.store.state) { try { var dry = { game: { wayfind: JSON.parse(JSON.stringify(M.wayfind.get(M.store.state))) } }; change = M.wayfind.changeText(M.wayfind.adapt(dry, score, Date.now())); } catch (e) { change = null; } }
      el.appendChild(h('div.ex-top.wf-top', MAP().draw(r, { route: true, goal: true, label: 'The route you walked' })));
      el.appendChild(h('div.wf-side', h('p.label.pb-tag', o.guided ? 'Practice done' : 'Arrived'),
        h('p.wf-q', h('span', { lang: 'ja' }, signText(r.goal)), ' reached: ' + ok + ' of ' + ans.length + ' corners right.'),
        change ? h('p.label', change) : null,
        h('details.wf-signs', h('summary', 'Signs on this route'), h('ul', signs.map(function (s) { return h('li', h('b', { lang: 'ja' }, s.jp), ' ', h('span', { lang: 'ja' }, s.kana), ' · ' + s.en); }))),
        D().btn(o.guided ? 'Start the first route' : 'Next', function (ev) { if (o.onEnd) o.onEnd(ans); else D().finish(t, host, { r: ans }, ev); }, 'primary big', { act: 'go', prac: o.guided ? 'continue' : null })));
      if (!o.guided) { host.el.querySelector('[data-act="go"]').focus && M.exu.focusSoon(host.el.querySelector('[data-act="go"]')); }
    }
    show();
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  // tutorial: two cards, a guided 3-turn route, then the rule
  function tut(t, host) {
    var h = M.ui.h, el = host.el, r = t.route;
    el.classList.add('is-prac');
    function card(map, tag, text, label, next) {
      M.ui.clear(el);
      el.appendChild(h('div.ex-top.wf-top', map));
      var b = D().btn(label, next, 'primary big', { prac: 'continue' });
      el.appendChild(h('div.wf-side', h('p.label.pb-tag', tag), h('p.wf-q', text), b));
      M.exu.focusSoon(b);
    }
    card(MAP().draw(r, { route: true, goal: true }), 'Wayfinding · how it works · 1 of 2', 'A route through a Japanese town: from ● to the flag. Learn where it turns and the signs at those corners; the time bar shows how long the map stays.' + (M.plain && M.plain.span && M.plain.span('wayfind') ? ' A walk takes ' + M.plain.span('wayfind') + '.' : ''), 'Next', function () {
      card(MAP().draw(r, { trackUp: true, at: r.start, dir: r.dir0 }), 'Wayfinding · how it works · 2 of 2', 'Then you walk it from memory. The map turns so you always face up (the arrow). At each signed corner on the way pick ← left, ↑ straight or → right. Try this one; a hint lights up if you wait.', 'Try it', function () {
        M.ui.clear(el);
        walk(t, host, { guided: true, onEnd: function (ans) {
          M.ui.clear(el);
          el.appendChild(h('div.ex-top', h('p.label.pb-tag', 'Ready'), h('p.wf-q', 'From here routes count: the share of corners you get right. Routes that go well get one step harder (more turns, more signs, a longer route or a wait before you walk), and Machi says which.')));
          var b = D().btn('Start', function (ev) { el.classList.remove('is-prac'); if (M.exu && M.exu.mark) M.exu.mark('wayfind-intro'); D().finish(t, host, { prac: ans.map(function (a) { return a[2]; }) }, ev); }, 'primary big', { act: 'go', prac: 'continue' });
          el.appendChild(h('div.pb-go', b)); M.exu.focusSoon(b);
        } });
      });
    });
  }
  M.ex.register('wayfind', {
    title: 'Wayfinding',
    render: function (t, host) {
      host.el.classList.add('wf');
      if (t.step === 'learn' && t.intro) return tut(t, host);
      if (t.step === 'learn') return learn(t, host);
      if (t.step === 'delay') return delay(t, host);
      if (t.step === 'walk') return walk(t, host);
      D().finish(t, host, {});
    }
  });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
