// Sound options: 2, 4 or 6 buttons that each play a sound. A tap (or number key) plays it and selects it; Check
// answers with the selection. Used when the romaji help is off: kana shown → pick its sound by ear.
(function (M) { 'use strict';
  // sounds({ keys:[audio key per option], play(key), onPick(index, ev), label, marked }) → { el, buttons, lock, mark, pick }
  function sounds(o) {
    var h = M.ui.h, n = o.keys.length, sel = -1, locked = false;
    var grid = h('div.aopts.n' + n, { role: 'radiogroup', 'aria-label': o.label || 'Sounds: tap to hear, then Check' });
    var btns = o.keys.map(function (k, i) {
      var b = h('button.aopt', { type: 'button', role: 'radio', 'aria-checked': 'false', 'aria-label': 'Sound ' + (i + 1), data: { i: i } },
        h('span.aopt-ic', { 'aria-hidden': 'true' }, '▶'), h('span.aopt-n', String(i + 1)));
      b.addEventListener('click', function () { pick(i); });
      grid.appendChild(b);
      return b;
    });
    if (o.marked != null && btns[o.marked]) btns[o.marked].classList.add('is-right');
    var check = M.ui.button('Check', function (ev) { if (!locked && sel >= 0) o.onPick(sel, ev); }, { cls: 'primary big aopt-check', data: { act: 'check' } });
    check.disabled = true;
    var el = h('div.aopt-wrap', grid, h('div.aopt-row', check));
    function pick(i) {
      if (locked) return;
      sel = i;
      btns.forEach(function (b, j) { b.classList.toggle('is-picked', j === i); b.setAttribute('aria-checked', j === i ? 'true' : 'false'); });
      check.disabled = false;
      o.play(o.keys[i]);
    }
    var wasConnected = false;
    function onKey(ev) {
      if (!el.isConnected) { if (wasConnected) document.removeEventListener('keydown', onKey); return; }
      wasConnected = true;
      if (locked || M.ui.typing() || ev.altKey || ev.ctrlKey || ev.metaKey) return;
      if (M.ui.dialog && M.ui.dialog.count()) return;
      var k = parseInt(ev.key, 10);
      if (k >= 1 && k <= n) { ev.preventDefault(); pick(k - 1); M.ui.focus(check); }
    }
    document.addEventListener('keydown', onKey);
    return {
      el: el, buttons: btns, check: check, picked: function () { return sel; }, pick: pick,
      lock: function () { locked = true; check.disabled = true; btns.forEach(function (b) { b.setAttribute('aria-disabled', 'true'); }); },
      mark: function (i, how) { if (btns[i]) btns[i].classList.add('is-' + how); },
      destroy: function () { document.removeEventListener('keydown', onKey); }
    };
  }
  M.exu = M.exu || {};
  M.exu.sounds = sounds;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
