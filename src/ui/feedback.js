// Feedback panel after an answer, and the one live region that announces verdicts (never over a stimulus).
// Verdicts carry a word and a symbol, never colour alone.
(function (M) { 'use strict';
  var VERDICT = {
    right: { sym: '✓', word: 'Right' },
    near: { sym: '≈', word: 'Almost' },
    wrong: { sym: '✕', word: 'Not this time' },
    info: { sym: '→', word: '' }
  };
  var live = null;
  function liveRegion() {
    if (live && document.contains(live)) return live;
    live = document.getElementById('live');
    if (!live) { live = M.ui.h('div#live.sr', { 'aria-live': 'polite', 'aria-atomic': 'true' }); document.body.appendChild(live); }
    return live;
  }
  function announce(text) {
    var el = liveRegion();
    el.textContent = '';
    setTimeout(function () { el.textContent = String(text || ''); }, 30);
  }

  // feedback(container, { verdict, title, answer:{ text, sub, ja }, detail, next:{ label, onClick }, extra: Node })
  function feedback(container, o) {
    o = o || {};
    var h = M.ui.h, v = VERDICT[o.verdict] || VERDICT.info;
    var head = h('div.fb-head', h('span.fb-sym', { 'aria-hidden': 'true' }, v.sym), h('span.fb-word', o.title || v.word));
    var el = h('section.fb.fb-' + (o.verdict || 'info'), { 'aria-label': 'Feedback' }, head);
    if (o.answer && o.answer.text) {
      el.appendChild(h('div.fb-answer', M.ui.txt(o.answer.text, 'fb-ans-main'), o.answer.sub ? h('span.fb-ans-sub', M.ui.txt(o.answer.sub)) : null));
    }
    if (o.detail) el.appendChild(h('p.fb-detail', M.ui.txt(o.detail)));
    if (o.extra) el.appendChild(o.extra);
    var nextBtn = null;
    if (o.next) {
      nextBtn = M.ui.button(o.next.label || 'Next', function (ev) { o.next.onClick(ev); }, { cls: 'primary big fb-next' });
      el.appendChild(nextBtn);
    }
    container.appendChild(el);
    announce([o.title || v.word, o.answer && o.answer.text, o.detail].filter(Boolean).join('. '));
    return {
      el: el, next: nextBtn,
      focusNext: function () { M.ui.focus(nextBtn); },
      remove: function () { if (el.parentNode) el.parentNode.removeChild(el); }
    };
  }

  // A new item clears the last verdict, so it never reads as the answer to the next item (R6 §2 #12).
  // (never creates the region: it only exists once a verdict was announced)
  announce.clear = function () { var el = live && document.contains(live) ? live : document.getElementById('live'); if (el) el.textContent = ''; };
  M.ui = M.ui || {};
  M.ui.feedback = feedback;
  M.ui.announce = announce;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
