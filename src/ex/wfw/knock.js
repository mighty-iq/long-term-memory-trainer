// Word for word: a knock at the door. Somebody from the town asks one trivial question; three answers, no score. It fills
// the first minute of a line when nothing else can.
(function (M) { 'use strict';
  function h() { return M.ui.h.apply(null, arguments); }
  function sv() { return M.ui.svg.apply(null, arguments); }
  function T() { return M.exWfwCopy; }
  // hair of the town's people by a number made from their name (drawn with the companion's own colours: .cp-*)
  var HAIR = ['M13 34Q10 10 32 10Q54 10 51 34Q48 22 40 21Q26 24 13 34Z', 'M14 30Q14 10 32 10Q50 10 50 30Q46 20 32 20Q18 20 14 30Z', 'M11 46Q8 9 32 9Q56 9 53 46L48 44V28Q34 26 28 19Q20 26 16 28V44Z', 'M15 27Q18 8 34 10Q52 9 50 28Q44 18 36 19L30 15L26 21Q19 20 15 27Z', 'M14 31Q13 11 32 11Q51 11 50 31Q44 25 32 25Q20 25 14 31ZM32 11Q24 9 27 3Q32 0 37 3Q40 9 32 11Z'];
  function num(s) { var n = 7; for (var i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) % 9973; return n; }
  function door(who) {
    var n = num(String(who || '')), root = sv('svg', { viewBox: '0 0 120 116', class: 'wf-door', 'aria-hidden': 'true', style: { '--cp-hue': String((n * 47) % 360) } });
    root.appendChild(sv('path', { d: 'M22 114V34Q22 6 60 6T98 34V114Z', class: 'wf-door-in' }));
    var g = sv('g', { transform: 'translate(28 46)' });
    g.appendChild(sv('path', { d: 'M12 68Q14 52 32 51Q50 52 52 68Z', class: 'cp-coat' }));
    g.appendChild(sv('ellipse', { cx: 32, cy: 35, rx: 17, ry: 17, class: 'cp-skin' }));
    g.appendChild(sv('path', { d: HAIR[n % HAIR.length], class: 'cp-hair' }));
    [25, 39].forEach(function (x) { g.appendChild(sv('ellipse', { cx: x, cy: 35, rx: 2.1, ry: 2.6, class: 'cp-ink' })); });
    g.appendChild(sv('path', { d: 'M27 42Q32 46.5 37 42', class: 'cp-line' }));
    root.appendChild(g);
    root.appendChild(sv('path', { d: 'M22 114V34Q22 6 60 6T98 34V114M12 114H108', class: 'wf-door-out' }));
    root.appendChild(sv('path', { d: 'M108 18V26M103 26H113V38H103Z', class: 'wf-door-lamp' }));
    return root;
  }
  function knock(F, t, host, o, onEnd) {
    var q = t.q || {}, name = T().nameOf(q.who), ok = null, say = h('p.wf-say', q.text || '');
    var ch = M.ui.choice({ options: q.options || [], label: q.text || '', onPick: function (i) {
      if (ok != null) return;
      ok = i === q.answer; ch.lock(); ch.mark(q.answer, 'right'); if (!ok) ch.mark(i, 'picked');
      say.textContent = ok ? T().knockYes : T().knockNo((q.options || [])[q.answer]); say.setAttribute('role', 'status');
      ui.main.disabled = false; ui.main.textContent = T().next; ui.main.style.visibility = ''; M.ui.focus(ui.main);
    } });
    ch.el.classList.add('wf-knock-opts');
    var ui = F.show({ step: 'knock', cls: 's-knock', note: M.exWfwFrame.note(t), body: [h('div.wf-doorway', door(q.who), h('div.wf-talk', h('p.label', T().knock(name)), say)), ch.el],
      main: { label: T().next, act: 'next', disabled: true, onClick: function () { ch.destroy(); onEnd({ ok: !!ok }); } }, focus: ch.buttons[0] });
    ui.main.style.visibility = 'hidden';
  }
  M.exWfwKnock = { knock: knock, door: door };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
