// Moments exercise (PLAN §3; O1 A28): note one moment of the day in a line (Japanese welcome, always optional); later,
// recall a moment from its day and time before the note is shown, then say how much came back. The note's text is read
// from the store on this device only; trials carry the moment's id, never its text.
(function (M) { 'use strict';
  var CSS = [
    '.mo-card { display: flex; flex-direction: column; gap: 10px; }',
    '.mo-card p { margin: 0; line-height: 1.45; }',
    '.mo-cue { font-size: 22px; font-weight: 600; text-align: center; }',
    '.mo-input { width: 100%; min-height: var(--tap); font: inherit; font-size: 17px; padding: 8px 10px; border: 1.5px solid var(--ink); border-radius: var(--r); background: var(--paper); color: var(--ink); }',
    '.mo-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; }',
    '.mo-row .btn { min-height: 50px; }',
    '.mo-note { font-size: 19px; border-left: 3px solid var(--sepia); padding: 6px 0 6px 12px; overflow-wrap: anywhere; }',
    '.mo-rate { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }',
    '.mo-rate .btn { min-height: 50px; }',
    '.mo-small { font-size: 13px; color: var(--ink-3); }',
    '@media (orientation: landscape) and (max-height: 520px) { .mo-rate { grid-template-columns: repeat(4, minmax(0, 1fr)); } .mo-rate .btn, .mo-row .btn { min-height: var(--tap); font-size: 14px; } .mo-cue { font-size: 18px; } .mo-card { gap: 6px; } }'
  ].join('\n');
  if (M.exStyle && M.exStyle.more) M.exStyle.more('moment', CSS);
  var RATES = ['Nothing came back', 'The gist', 'Some details', 'Many details'];

  // one-line input that never submits while an IME is composing
  function lineInput(o) {
    var h = M.ui.h, composing = false, lastEnd = -1e9;
    var input = h('input.mo-input', { type: 'text', maxlength: String(o.max || 200), autocomplete: 'off', 'aria-label': o.label || 'Your moment', placeholder: o.placeholder || '' });
    input.addEventListener('compositionstart', function () { composing = true; });
    input.addEventListener('compositionend', function () { composing = false; lastEnd = performance.now(); });
    input.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter') return;
      ev.preventDefault();
      if (ev.isComposing || ev.keyCode === 229 || composing || performance.now() - lastEnd < 50) return;
      if (o.onEnter) o.onEnter();
    });
    return input;
  }
  function note(t, host) {
    var h = M.ui.h, U = M.exu, el = host.el;
    var top = h('div.ex-top.mo-card', { data: { moment: 'note' } }, h('p.ex-prac-tag.label', 'A moment of today'));
    if (t.first) {
      top.appendChild(h('p', 'Note one moment of today in a line: where you were, who was there, what happened. Japanese is welcome.'));
      top.appendChild(h('p.mo-small', 'Later Machi gives you its day and time and you bring it back before you see your note. One note in three is kept back as your own baseline. Notes stay on this device.'));
    } else top.appendChild(h('p', 'One line about a moment of today, if you like. Japanese welcome.'));
    el.appendChild(top);
    var input = lineInput({ max: t.maxLen, label: 'Your moment of today', placeholder: 'e.g. 駅で 友だちに 会った / met a friend at the station', onEnter: function () { save(); } });
    var save = function () { var v = input.value.trim(); if (!v) { M.ui.focus(input); return; } fin(v); };
    var fin = function (text) { if (host.isDone()) return; t.out = { text: text }; M.exMoment._cur = null; host.done({ correct: true, skipFeedback: true }); };
    el.appendChild(input);
    el.appendChild(h('div.mo-row', M.ui.button('Not today', function () { fin(''); }, { cls: 'quiet', data: { act: 'mo-skip' } }), M.ui.button('Save', save, { cls: 'primary', data: { act: 'mo-save' } })));
    U.focusSoon(input);
    M.exMoment._cur = { step: 'note' };
  }
  function recall(t, host) {
    var h = M.ui.h, U = M.exu, el = host.el, st = U.state(), m = st.game && st.game['moment:' + t.mid];
    if (!m || m.del) { t.out = {}; host.done({ correct: true, skipFeedback: true }); return; }
    var cue = t.when || {};
    var top = h('div.ex-top.mo-card', { data: { moment: t.step } }, h('p.ex-prac-tag.label', t.step === 'check' ? 'Moment check' : 'A moment of yours'));
    if (t.first) top.appendChild(U.caption('Bring back a moment you noted: think of it in as much detail as you can, then look at your note.'));
    top.appendChild(h('p.mo-cue', cue.when + ' · ' + cue.part));
    top.appendChild(h('p', 'What happened? Where were you, who was there? Take a few seconds before you look.'));
    el.appendChild(top);
    var go = M.ui.button('Show my note', function () { show(); }, { cls: 'primary big', data: { act: 'mo-show' } });
    el.appendChild(go);
    U.focusSoon(go);
    M.exMoment._cur = { step: t.step };
    function show() {
      el.removeChild(go);
      top.appendChild(h('p.mo-note', M.ui.txt(m.text)));
      var row = h('div.mo-rate', { role: 'group', 'aria-label': 'How much came back before you looked?' });
      RATES.forEach(function (label, i) { row.appendChild(M.ui.button(label, function () { done(i); }, { data: { rate: String(i) } })); });
      el.appendChild(h('p.ex-ask', 'Before you looked, how much came back?'));
      el.appendChild(row);
      U.focusSoon(row.firstChild);
      M.exMoment._cur = { step: t.step + '-rate' };
    }
    function done(rate) { if (host.isDone()) return; t.out = { rate: rate }; M.exMoment._cur = null; host.done({ correct: true, skipFeedback: true }); }
  }
  function render(t, host) { if (t.step === 'note') note(t, host); else recall(t, host); }
  M.exMoment = { render: render, lineInput: lineInput, RATES: RATES, _cur: null };
  M.ex.register('moment', { title: 'Moments', tag: 'retrieval practice applied to real life', render: render });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
