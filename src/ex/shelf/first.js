// First encounter of a part of a Shelf text (exercise 'shelf-first'; PLAN-v2 §4; R10 A29): two tap guesses before
// reading (wrong guesses are expected and help), the part read once at the player's pace (a procedure shows its steps
// as a numbered list), then "say it aloud or think it, then tick the ideas you remembered", with the text quoted back.
// Nothing here is scored: the ticks set when each idea comes back, and the quick checks after it are ordinary
// Shelf questions. Steps arrive as separate trials (t.step: guess, read, tick) from the shelf segment.
(function (M) { 'use strict';
  var C = function () { return M.shelfCopy || {}; };
  function txt(text, lang) { return M.ui.h('span', lang && lang !== 'en' ? { lang: lang } : null, String(text == null ? '' : text)); }
  function tagLine(t, text) { return M.ui.h('p.sh-tagline.label', text + (t.title && t.title !== text ? ' · ' + t.title : '')); }
  // the stem with its gap drawn as a box (screen readers hear "blank")
  function stem(text, lang) {
    var h = M.ui.h, parts = String(text).split(M.shelfForms.BLANK), out = h('p.sh-stem', lang && lang !== 'en' ? { lang: lang } : null);
    parts.forEach(function (p, k) { out.appendChild(document.createTextNode(p)); if (k < parts.length - 1) out.appendChild(h('span.sh-gap', { 'aria-label': 'blank' }, '   ')); });
    return out;
  }
  // a part's text in its own order: sentences as paragraphs, numbered lines as a numbered list, "•" lines as a list
  var ITEM = /^(?:(\d{1,2})\.|•)\s+/;
  function paragraphs(text, lang) {
    var h = M.ui.h, box = h('div.sh-text', lang && lang !== 'en' ? { lang: lang } : null), list = null;
    String(text || '').split('\n').filter(function (x) { return x.trim(); }).forEach(function (line) {
      var m = ITEM.exec(line);
      if (!m) { list = null; box.appendChild(h('p', line)); return; }
      if (!list || (m[1] ? list.tagName !== 'OL' : list.tagName !== 'UL')) { list = h(m[1] ? 'ol.sh-list' : 'ul.sh-list'); box.appendChild(list); }
      list.appendChild(h('li', line.replace(ITEM, '')));
    });
    return box;
  }

  function guess(t, host) {
    var h = M.ui.h, el = host.el, fin = false;
    el.classList.add('sh-ex');
    var top = h('div.ex-top', tagLine(t, C().guessTag(t.k)), stem(t.stem, t.lang));
    el.appendChild(top);
    el.appendChild(M.exu.ask(C().guessAsk));
    if (t.k === 1) el.appendChild(M.exu.caption(C().guessNote));
    var box = h('div.sh-after', { role: 'status' });
    var ch = M.ui.choice({ options: t.options, label: C().guessAsk, onPick: function (i) {
      if (fin) return; fin = true; ch.lock(); ch.mark(i, i === t.answerIdx ? 'right' : 'picked'); ch.mark(t.answerIdx, 'right');
      t.out = { ok: i === t.answerIdx };
      box.appendChild(h('p', i === t.answerIdx ? C().guessRight : C().guessOther(t.answer)));
      var go = M.ui.button(C().cont, function () { host.done({ correct: true, skipFeedback: true }); }, { cls: 'primary big', data: { act: 'guess-next' } });
      box.appendChild(go); M.exu.focusSoon(go);
    } });
    M.exu.longOpts(ch.el, t.options);
    el.appendChild(ch.el);
    el.appendChild(box);
  }
  function read(t, host) {
    var h = M.ui.h, el = host.el;
    el.classList.add('sh-ex', 'sh-reading');
    el.appendChild(tagLine(t, C().readTag(t.partN, t.partOf)));
    if (t.part && t.part !== t.title) el.appendChild(h('h2.sh-part-h', t.part));
    el.appendChild(paragraphs(t.text, t.lang));
    if (t.heldN) el.appendChild(M.exu.caption(C().readHeld(t.heldN)));
    var go = M.ui.button(C().readDone, function () { host.done({ correct: true, skipFeedback: true }); }, { cls: 'primary big', data: { act: 'read-done' } });
    el.appendChild(h('div.sh-row', go));
  }
  function tick(t, host) {
    var h = M.ui.h, el = host.el, got = {};
    el.classList.add('sh-ex');
    el.appendChild(tagLine(t, t.part || t.title || ''));
    el.appendChild(M.exu.ask(C().tickAsk));
    var area = h('div.sh-tick');
    var show = M.ui.button(C().tickShow, function () {
      M.ui.clear(area);
      area.appendChild(h('p', h('b', C().tickPick)));
      var list = h('ul.sh-ticks');
      t.ideas.forEach(function (x) {
        var box = h('input', { type: 'checkbox', data: { idea: x.id } });
        box.addEventListener('change', function () { got[x.id] = box.checked; });
        list.appendChild(h('li', h('label.sh-tick-row', box, txt(x.text, t.lang))));
      });
      area.appendChild(list);
      area.appendChild(h('p.label', C().tickNote));
      var done = M.ui.button(C().tickDone, function () {
        t.out = { got: Object.keys(got).filter(function (k) { return got[k]; }) };
        host.done({ correct: true, skipFeedback: true });
      }, { cls: 'primary big', data: { act: 'tick-done' } });
      area.appendChild(h('div.sh-row', done));
    }, { cls: 'primary big', data: { act: 'tick-show' } });
    area.appendChild(h('div.sh-row', show));
    el.appendChild(area);
  }

  // a one-line note the segment gives a trial (the welcome-back round's first trial): above the reading, never over it
  function noteOn(t, el) { if (t && t.note && el) el.insertBefore(M.ui.h('p.sh-note.sh-role', { role: 'note' }, String(t.note)), el.firstChild); }
  M.ex.register('shelf-first', { title: 'The Shelf: first reading', tag: 'shelf', render: function (t, host) {
    var r = t.step === 'guess' ? guess(t, host) : t.step === 'tick' ? tick(t, host) : read(t, host);
    noteOn(t, host.el);
    return r;
  } });
  M.exShelf = Object.assign(M.exShelf || {}, { stem: stem, paragraphs: paragraphs, txt: txt, tagLine: tagLine, noteOn: noteOn });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
