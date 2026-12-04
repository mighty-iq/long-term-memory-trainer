// Choice grid: 2, 4 or 6 options in fixed slots per layout (2 → one row on wide screens, a column on phones;
// 4 → 2×2; 6 → 2×3 on phones, 3×2 on wide or sideways screens). Number keys 1–6 pick on keyboards.
(function (M) { 'use strict';
  // choice({ options: [text | { text, sub, ja }], onPick(index, ev), label, audio:{ index: key } })
  function choice(o) {
    var h = M.ui.h, opts = o.options || [], n = opts.length;
    var grid = h('div.choice.n' + n, { role: 'group', 'aria-label': o.label || 'Answer options' });
    var buttons = [], locked = false;
    opts.forEach(function (op, i) {
      var text = typeof op === 'object' && op ? op.text : op;
      var sub = typeof op === 'object' && op ? op.sub : null;
      var b = h('button.opt', { type: 'button', data: { i: i } },
        h('span.opt-key', { 'aria-hidden': 'true' }, String(i + 1)),
        h('span.opt-text', M.ui.txt(text)),
        sub ? h('span.opt-sub', M.ui.txt(sub)) : null);
      if (M.ui.isJa(text)) b.classList.add('ja');
      b.addEventListener('click', function (ev) { if (!locked && !b.disabled) o.onPick(i, ev); });
      buttons.push(b);
      grid.appendChild(b);
    });
    var wasConnected = false;
    function onKey(ev) {
      if (!grid.isConnected) { if (wasConnected) document.removeEventListener('keydown', onKey); return; }
      wasConnected = true;
      if (locked || M.ui.typing() || ev.altKey || ev.ctrlKey || ev.metaKey) return;
      if (M.ui.dialog && M.ui.dialog.count()) return;
      var k = parseInt(ev.key, 10);
      if (k >= 1 && k <= n && !buttons[k - 1].disabled) { ev.preventDefault(); o.onPick(k - 1, ev); }
    }
    document.addEventListener('keydown', onKey);
    return {
      el: grid, buttons: buttons,
      lock: function () { locked = true; buttons.forEach(function (b) { b.setAttribute('aria-disabled', 'true'); }); },
      unlock: function () { locked = false; buttons.forEach(function (b) { b.removeAttribute('aria-disabled'); }); },
      // how: 'picked' | 'right' | 'wrong' | 'dim'
      mark: function (i, how) { if (buttons[i]) buttons[i].classList.add('is-' + how); },
      clearMarks: function () { buttons.forEach(function (b) { b.className = b.className.replace(/\bis-\w+/g, '').trim(); }); },
      disable: function (i) { if (buttons[i]) buttons[i].disabled = true; },
      destroy: function () { document.removeEventListener('keydown', onKey); }
    };
  }
  M.ui = M.ui || {};
  M.ui.choice = choice;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
