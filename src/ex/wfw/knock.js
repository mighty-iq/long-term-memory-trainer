// Word for word: a knock at the door. Somebody from the town asks one trivial question; three answers, no score. It fills
// the first minute of a line when nothing else can.
(function (M) { 'use strict';
  function h() { return M.ui.h.apply(null, arguments); }
  function sv() { return M.ui.svg.apply(null, arguments); }
  function T() { return M.exWfwCopy; }
  // The town's people, drawn like the companion (her own classes .cp-*): each keeps one head of hair and the colour of their
  // badge (M.content.people); Yuki is the companion herself; anybody else gets both from their name.
  var HAIR = {
    side: 'M13 34Q10 10 32 10Q54 10 51 34Q48 22 40 21Q26 24 13 34Z',
    crop: 'M14 30Q14 10 32 10Q50 10 50 30Q46 20 32 20Q18 20 14 30Z',
    bob: 'M11 46Q8 9 32 9Q56 9 53 46L48 44V28Q34 26 28 19Q20 26 16 28V44Z',
    messy: 'M14 31L13 20L20 21L20 12L28 15L34 7L38 14L47 12L45 20L51 22L50 31Q44 20 36 22L30 18L26 23Q19 22 14 31Z',
    bun: 'M14 31Q13 11 32 11Q51 11 50 31Q44 25 32 25Q20 25 14 31ZM32 11Q24 9 27 3Q32 0 37 3Q40 9 32 11Z',
    long: 'M10 58Q7 9 32 9Q57 9 54 58L47 57V30Q38 27 32 16Q26 27 17 30V57Z',
    tail: 'M14 31Q13 11 32 11Q51 11 50 31Q42 22 33 21Q22 23 14 31ZM49 18Q61 20 58 42Q54 36 49 34Z'
  };
  var WHO = { ken: 'messy', riku: 'crop', jun: 'side', sora: 'crop', nao: 'side', taku: 'messy', mika: 'bob', mari: 'bun', emi: 'long', hana: 'tail', aya: 'bob' }, NAMES = Object.keys(HAIR);
  function num(s) { var n = 7; for (var i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) % 9973; return n; }
  function door(who) {
    who = String(who || '');
    var n = num(who), known = ((M.content && M.content.people) || []).filter(function (x) { return x.id === who; })[0], hue = known && known.hue != null ? known.hue : (n * 47) % 360;
    var root = sv('svg', { viewBox: '0 0 120 116', class: 'wf-door', 'aria-hidden': 'true', style: { '--cp-hue': String(hue) } });
    root.appendChild(sv('path', { d: 'M22 114V34Q22 6 60 6T98 34V114Z', class: 'wf-door-in' }));
    if (who === 'yuki' && M.ui.companion) {
      var y = M.ui.companion.figure('smile'); y.setAttribute('x', 28); y.setAttribute('y', 50); y.setAttribute('width', 64); y.setAttribute('height', 64); root.appendChild(y);
    } else {
      var g = sv('g', { transform: 'translate(28 46)' }), hair = WHO[who] || NAMES[n % NAMES.length];
      g.appendChild(sv('path', { d: 'M12 68Q14 52 32 51Q50 52 52 68Z', class: 'cp-coat' }));
      g.appendChild(sv('path', { d: 'M21 53Q32 59 43 53L42 57Q32 62 22 57Z', class: 'cp-scarf' }));
      if (hair === 'long') g.appendChild(sv('path', { d: HAIR.long, class: 'cp-hair' }));
      g.appendChild(sv('ellipse', { cx: 32, cy: 35, rx: 17, ry: 17, class: 'cp-skin' }));
      g.appendChild(sv('path', { d: hair === 'long' ? 'M15 32Q15 12 32 12Q49 12 49 32Q40 27 32 17Q24 27 15 32Z' : HAIR[hair], class: 'cp-hair' }));
      [25, 39].forEach(function (x) { g.appendChild(sv('ellipse', { cx: x, cy: 35, rx: 2.1, ry: 2.6, class: 'cp-ink' })); });
      [21, 43].forEach(function (x) { g.appendChild(sv('ellipse', { cx: x, cy: 41, rx: 2.6, ry: 1.5, class: 'cp-cheek' })); });
      g.appendChild(sv('path', { d: 'M27 42Q32 46.5 37 42', class: 'cp-line' }));
      root.appendChild(g);
    }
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
