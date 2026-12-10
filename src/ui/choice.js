// Choice grid: 2, 4 or 6 options in fixed slots per layout (2 → one row on wide screens, a column on phones;
// 4 → 2×2; 6 → 2×3 on phones, 3×2 on wide or sideways screens). Number keys 1–6 pick on keyboards.
// "I don't know" (CONTRACTS-3 §2; R7 §7.3): with idk:true and onIdk, one quiet full-width button sits under the
// options, inside the same group (it spans every column), the same everywhere; key 0 taps it. It never looks like an
// option and never gets a mark.
(function (M) { 'use strict';
  function word(k, fallback) { var w = M.plain && M.plain.words; return (w && w[k]) || fallback; }
  // choice({ options: [text | { text, sub, ja }], onPick(index, ev), label, audio:{ index: key }, idk, onIdk(ev) })
  function choice(o) {
    var h = M.ui.h, opts = o.options || [], n = opts.length;
    var grid = h('div.choice.n' + n, { role: 'group', 'aria-label': o.label || 'Answer options' });
    var buttons = [], locked = false, idk = null;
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
    if (o.idk && typeof o.onIdk === 'function') {
      idk = h('button.btn.quiet.opt-idk', { type: 'button', data: { act: 'idk' }, 'aria-keyshortcuts': '0' },
        h('span.opt-key', { 'aria-hidden': 'true' }, '0'), h('span', word('idk', 'I don’t know')));
      idk.addEventListener('click', function (ev) { if (!locked && !idk.disabled) { locked = true; o.onIdk(ev); } });
      grid.appendChild(idk);
      grid.classList.add('has-idk');
    }
    var wasConnected = false;
    function onKey(ev) {
      if (!grid.isConnected) { if (wasConnected) document.removeEventListener('keydown', onKey); return; }
      wasConnected = true;
      if (locked || M.ui.typing() || ev.altKey || ev.ctrlKey || ev.metaKey) return;
      if (M.ui.dialog && M.ui.dialog.count()) return;
      if (ev.key === '0' && idk && !idk.disabled) { ev.preventDefault(); locked = true; o.onIdk(ev); return; }
      var k = parseInt(ev.key, 10);
      if (k >= 1 && k <= n && !buttons[k - 1].disabled) { ev.preventDefault(); o.onPick(k - 1, ev); }
    }
    document.addEventListener('keydown', onKey);
    var all = function () { return idk ? buttons.concat([idk]) : buttons; };
    return {
      el: grid, buttons: buttons, idk: idk,
      lock: function () { locked = true; grid.classList.add('is-locked'); all().forEach(function (b) { b.setAttribute('aria-disabled', 'true'); }); },
      unlock: function () { locked = false; grid.classList.remove('is-locked'); all().forEach(function (b) { b.removeAttribute('aria-disabled'); }); },
      // how: 'picked' | 'right' | 'wrong' | 'dim'
      mark: function (i, how) { if (buttons[i]) buttons[i].classList.add('is-' + how); },
      clearMarks: function () { buttons.forEach(function (b) { b.className = b.className.replace(/\bis-\w+/g, '').trim(); }); },
      disable: function (i) { if (buttons[i]) buttons[i].disabled = true; },
      destroy: function () { document.removeEventListener('keydown', onKey); }
    };
  }
  // The same button outside a choice grid (typed answers, sound buttons): idkButton({ onIdk(ev) }) → { el, btn, lock,
  // destroy }. Key 0 taps it unless focus is in a text field (a typed answer may contain 0).
  function idkButton(o) {
    var h = M.ui.h, locked = false, wasConnected = false;
    var b = h('button.btn.quiet.opt-idk', { type: 'button', data: { act: 'idk' }, 'aria-keyshortcuts': '0' },
      h('span.opt-key', { 'aria-hidden': 'true' }, '0'), h('span', word('idk', 'I don’t know')));
    var row = h('div.opt-idk-row', b);
    function fire(ev) { if (locked || b.disabled) return; locked = true; b.setAttribute('aria-disabled', 'true'); row.classList.add('is-locked'); o.onIdk(ev); }
    b.addEventListener('click', fire);
    function onKey(ev) {
      if (!row.isConnected) { if (wasConnected) document.removeEventListener('keydown', onKey); return; }
      wasConnected = true;
      if (locked || ev.key !== '0' || M.ui.typing() || ev.altKey || ev.ctrlKey || ev.metaKey) return;
      if (M.ui.dialog && M.ui.dialog.count()) return;
      ev.preventDefault(); fire(ev);
    }
    document.addEventListener('keydown', onKey);
    return { el: row, btn: b,
      lock: function () { locked = true; b.setAttribute('aria-disabled', 'true'); row.classList.add('is-locked'); },
      destroy: function () { document.removeEventListener('keydown', onKey); } };
  }
  // The result an exercise hands to host.done for "I don't know" (CONTRACTS-3 §2): never correct, no response time,
  // no given answer (so feedback never prints "Your answer:").
  function idkResult(extra) { return Object.assign({ correct: false, idk: true, rtMs: null, given: null }, extra || {}); }
  M.ui = M.ui || {};
  M.ui.choice = choice;
  M.ui.idkButton = idkButton;
  M.ui.idkResult = idkResult;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
