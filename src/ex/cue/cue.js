// Cue exercise (PLAN §3; O1 A6): the card that plants a focal in-game intention, the short reminder after a missed cue or
// a false alarm while it is being practised, and the cue → word retrieval of the week's planted everyday cues.
// The ◇ button itself belongs to the session bar (runner); this file never mentions the intention once it is silent.
(function (M) { 'use strict';
  var CSS = [
    '.cu-card { display: flex; flex-direction: column; gap: 10px; }',
    '.cu-card p { margin: 0; line-height: 1.45; }',
    '.cu-feat { display: flex; align-items: center; justify-content: center; gap: 14px; }',
    '.cu-glyph { font-size: 54px; line-height: 1; font-weight: 600; border: 1.5px solid var(--ink); border-radius: var(--r); padding: 8px 14px; }',
    '.cu-en { font-size: 18px; font-weight: 600; }',
    '.cu-ex { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; font-size: 22px; }',
    '.cu-ex span { border-bottom: 1px solid var(--rule); padding: 0 4px; }',
    '.cu-btn-demo { display: inline-flex; align-items: center; justify-content: center; min-width: 30px; height: 26px; border: 1.5px solid var(--ink); border-radius: 6px; font-size: 16px; margin: 0 2px; vertical-align: middle; }',
    '.cu-note { font-size: 14px; color: var(--ink-2); }',
    '.cu-life { margin: 0; text-align: center; font-size: 20px; font-weight: 600; }',
    '.cu-when { margin: 0; text-align: center; color: var(--ink-2); }',
    '@media (orientation: landscape) and (max-height: 520px) { .cu-glyph { font-size: 40px; padding: 4px 10px; } .cu-ex { font-size: 18px; } .cu-card { gap: 6px; } .cu-card p { font-size: 14px; } }'
  ].join('\n');
  if (M.exStyle && M.exStyle.more) M.exStyle.more('cue', CSS);

  function featView(t) {
    var h = M.ui.h;
    return h('div.cu-feat', h('span.cu-glyph', { lang: 'ja' }, t.feat), h('span.cu-en', t.kind === 'mark' ? 'the voicing marks ゛ and ゜' : 'the part “' + t.en + '”'));
  }
  function plant(t, host) {
    var h = M.ui.h, U = M.exu, el = host.el;
    var what = t.kind === 'mark' ? 'a kana with the marks ゛ or ゜ (が, ぱ …)' : 'a kanji with ' + t.feat + ' in it';
    var top = h('div.ex-top.cu-card', { data: { cue: 'plant' } },
      h('p.ex-prac-tag.label', 'A cue to carry'),
      featView(t),
      t.examples && t.examples.length ? h('div.cu-ex', { lang: 'ja' }, t.examples.map(function (x) { return h('span', x); })) : null);
    el.appendChild(top);
    el.appendChild(h('div.cu-card',
      h('p', 'From now on, when the word you are asked about has ' + what + ', tap ', h('span.cu-btn-demo', { 'aria-hidden': 'true' }, '◇'), ' at the top right, then answer as usual.'),
      h('p.cu-note', 'Machi reminds you during the first few. After that it stays quiet: the cue is yours to notice. Practising it in action is what makes an intention fire by itself.')));
    var go = M.ui.button('Got it', function () { if (host.isDone()) return; host.done({ correct: true, skipFeedback: true }); }, { cls: 'primary big', data: { act: 'cue-go' } });
    el.appendChild(go);
    U.focusSoon(go);
  }
  function remind(t, host) {
    var h = M.ui.h, U = M.exu, el = host.el;
    var text = t.why === 'miss'
      ? ['That one, ', h('b', { lang: 'ja' }, t.word), ', had ', h('b', { lang: 'ja' }, t.feat), ' in it: tap ', h('span.cu-btn-demo', { 'aria-hidden': 'true' }, '◇'), ' when you spot it.']
      : ['No ', h('b', { lang: 'ja' }, t.feat), ' in ', h('b', { lang: 'ja' }, t.word), '. The cue is ', t.kind === 'mark' ? 'the voicing marks ゛ ゜.' : 'the part “' + t.en + '”.'];
    el.appendChild(h('div.ex-top.cu-card', { data: { cue: 'remind' } }, h('p.ex-prac-tag.label', 'Cue practice'), featView(t), h('p', text)));
    var go = M.ui.button('OK', function () { if (host.isDone()) return; host.done({ correct: true, skipFeedback: true }); }, { cls: 'primary big', data: { act: 'cue-ok' } });
    el.appendChild(go);
    U.focusSoon(go);
  }
  function link(t, host) {
    var h = M.ui.h, U = M.exu, el = host.el;
    el.appendChild(h('div.ex-top', h('p.sp-lead', 'This week\'s cue'), h('p.cu-life', t.lifeEn.charAt(0).toUpperCase() + t.lifeEn.slice(1)), h('p.cu-when', 'Which word did you link to it?')));
    var ch = M.ui.choice({ options: t.options, label: 'Linked word', onPick: function (i, ev) {
      if (host.isDone()) return;
      ch.lock(); ch.mark(i, 'picked'); ch.destroy();
      host.done({ correct: i === t.answerIdx, ev: ev, given: t.options[i], show: { answer: t.answer, sub: null, detail: t.sentence } });
    }, idk: true, onIdk: function (ev) {
      if (host.isDone()) return;
      ch.lock(); ch.destroy();
      host.done(M.ui.idkResult({ ev: ev, show: { answer: t.answer, sub: null, detail: t.sentence } }));
    } });
    ch.el.classList.add('ex-ja');
    el.appendChild(ch.el);
    M.exCue._cur = { step: 'link', answerIdx: t.answerIdx };
  }
  function render(t, host) {
    M.exCue._cur = { step: t.step };
    if (t.step === 'plant') plant(t, host);
    else if (t.step === 'remind') remind(t, host);
    else link(t, host);
  }
  M.exCue = { render: render, _cur: null };
  M.ex.register('cue', { title: 'Cues', tag: 'spontaneous retrieval + bridging to daily life — new bet', render: render });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
