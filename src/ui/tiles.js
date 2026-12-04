// Kana tile keyboard (phones): the answer's kana units plus distractor kana (twins first), each tile used once.
// No slot count is shown, so the tiles do not give away the answer's length.
(function (M) { 'use strict';
  var SMALL = 'ゃゅょャュョぁぃぅぇぉァィゥェォ';
  function scriptOf(c) { return /[ァ-ヺー]/.test(c) ? 'k' : /[ぁ-ゖ]/.test(c) ? 'h' : null; }
  // Units of a kana string: digraphs (きょ) are one unit when the content lists them.
  function units(str, content) {
    if (M.teach && M.teach.units && content && content.kana) {
      var u = M.teach.units(str, content).map(function (k) { return k.ch; });
      if (u.join('') === str) return u;
    }
    var chars = Array.from(String(str || '')), out = [], have = {};
    ((content && content.kana) || []).forEach(function (k) { have[k.ch] = 1; });
    for (var i = 0; i < chars.length; i++) {
      var c = chars[i], n = chars[i + 1];
      if (n && SMALL.indexOf(n) >= 0 && have[c + n]) { out.push(c + n); i++; } else out.push(c);
    }
    return out;
  }
  function pickDistractors(us, content, rng, count) {
    var byCh = {}, kana = (content && content.kana) || [], out = [];
    kana.forEach(function (k) { byCh[k.script + ':' + k.ch] = k; });
    var rand = rng ? function (n) { return rng.int(n); } : function (n) { return Math.floor(Math.random() * n); };
    us.forEach(function (u) {
      var k = byCh[(scriptOf(u[0]) || 'h') + ':' + u];
      ((k && k.twins) || []).forEach(function (tid) {
        var t = kana.filter(function (x) { return x.id === tid; })[0];
        if (t && us.indexOf(t.ch) < 0 && out.indexOf(t.ch) < 0) out.push(t.ch);
      });
    });
    var script = scriptOf(us[0] ? us[0][0] : 'あ') || 'h';
    var pool = kana.filter(function (k) { return k.script === script && k.ch.length === 1 && us.indexOf(k.ch) < 0 && out.indexOf(k.ch) < 0; }).map(function (k) { return k.ch; });
    if (!pool.length) pool = (script === 'k' ? 'アイウエオカキクケコサシスセソタチツテトナニヌネノ' : 'あいうえおかきくけこさしすせそたちつてとなにぬねの').split('').filter(function (c) { return us.indexOf(c) < 0; });
    while (out.length < count && pool.length) out.push(pool.splice(rand(pool.length), 1)[0]);
    return out.slice(0, count);
  }
  function shuffle(arr, rng) {
    var a = arr.slice(), rand = rng ? function (n) { return rng.int(n); } : function (n) { return Math.floor(Math.random() * n); };
    for (var i = a.length - 1; i > 0; i--) { var j = rand(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // tiles({ answer, tiles?, content, rng, onSubmit(text, ev), onInput(text), label })
  function tiles(o) {
    var h = M.ui.h;
    var list = Array.isArray(o.tiles) && o.tiles.length ? o.tiles.slice() : null;
    if (!list) {
      var us = units(o.answer, o.content);
      list = shuffle(us.concat(pickDistractors(us, o.content, o.rng, us.length > 3 ? 3 : 2)), o.rng);
    }
    var used = [], locked = false, line = h('div.tile-line', { lang: 'ja', 'aria-live': 'off', role: 'textbox', 'aria-readonly': 'true', 'aria-label': 'Your answer' });
    var grid = h('div.tile-grid', { role: 'group', 'aria-label': o.label || 'Kana tiles' });
    var btns = list.map(function (ch, i) {
      var b = h('button.tile', { type: 'button', lang: 'ja', data: { i: i } }, ch);
      b.addEventListener('click', function () { if (!b.disabled && !locked) { used.push(i); b.disabled = true; render(); if (o.onInput) o.onInput(text()); } });
      grid.appendChild(b);
      return b;
    });
    var back = M.ui.button('⌫', function () { if (locked || !used.length) return; btns[used.pop()].disabled = false; render(); if (o.onInput) o.onInput(text()); }, { cls: 'tile-ctl', aria: 'Remove last kana' });
    var ok = M.ui.button('Check', function (ev) { if (!locked && used.length) o.onSubmit(text(), ev); }, { cls: 'primary tile-ok' });
    var el = h('div.tiles', line, grid, h('div.tile-ctls', back, ok));
    function text() { return used.map(function (i) { return list[i]; }).join(''); }
    function render() {
      line.textContent = text() || ' ';
      line.classList.toggle('empty', !used.length);
      ok.disabled = !used.length;
    }
    render();
    return {
      el: el, text: text,
      lock: function () { locked = true; btns.forEach(function (b) { b.disabled = true; }); ok.disabled = true; back.disabled = true; },
      clear: function () { used.forEach(function (i) { btns[i].disabled = false; }); used = []; render(); },
      tiles: list
    };
  }
  M.ui = M.ui || {};
  M.ui.tiles = tiles;
  M.ui.kanaUnits = units;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
