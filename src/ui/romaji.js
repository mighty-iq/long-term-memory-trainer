// Typed answers. Kana mode: the player types romaji and sees the kana live above the field (our converter,
// M.match.romajiToKana; plain text until the engine is loaded); a system Japanese keyboard also works, since kana
// pass through. Text mode: English meanings. Enter submits, but never while an IME is composing (R4 §4.1).
(function (M) { 'use strict';
  // romaji({ mode:'kana'|'text', katakana, placeholder, onSubmit(value, raw, ev), onInput(value), label })
  function romaji(o) {
    o = o || {};
    var h = M.ui.h, kana = o.mode !== 'text';
    var composing = false, lastCompEnd = -1e9, locked = false;
    var preview = kana ? h('div.rmj-preview', { lang: 'ja', 'aria-hidden': 'true' }, ' ') : null;
    var input = h('input.rmj-input', {
      type: 'text', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false',
      enterkeyhint: 'done', inputmode: 'text',
      'aria-label': o.label || (kana ? 'Type the answer in romaji' : 'Type the meaning in English'),
      placeholder: o.placeholder || (kana ? 'type romaji, e.g. eki' : 'type the meaning')
    });
    var ok = M.ui.button('Check', function (ev) { submit(ev); }, { cls: 'primary rmj-ok' });
    var el = h('div.rmj' + (kana ? '.kana' : '.text'), preview, h('div.rmj-row', input, ok));

    function value() {
      var raw = input.value;
      if (!kana) return raw.trim();
      var conv = (M.match && typeof M.match.romajiToKana === 'function') ? M.match.romajiToKana(raw.trim(), { katakana: !!o.katakana }) : raw.trim();
      return conv;
    }
    function render() {
      if (preview) { var v = value(); preview.textContent = v || ' '; preview.classList.toggle('empty', !v); }
      ok.disabled = !input.value.trim();
    }
    function submit(ev) {
      if (locked || !input.value.trim()) return;
      o.onSubmit(value(), input.value, ev);
    }
    input.addEventListener('compositionstart', function () { composing = true; });
    input.addEventListener('compositionend', function () { composing = false; lastCompEnd = performance.now(); render(); });
    input.addEventListener('input', function () { render(); if (o.onInput) o.onInput(value()); });
    input.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter') return;
      ev.preventDefault();
      if (ev.isComposing || ev.keyCode === 229 || composing) return;
      if (performance.now() - lastCompEnd < 50) return; // Safari sends compositionend before the confirming keydown
      submit(ev);
    });
    render();
    return {
      el: el, input: input, value: value,
      focus: function () { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } },
      lock: function () { locked = true; input.readOnly = true; ok.disabled = true; },
      clear: function () { input.value = ''; render(); }
    };
  }
  M.ui = M.ui || {};
  M.ui.romaji = romaji;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
