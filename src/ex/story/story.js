// Story exercise (PLAN §3; O2): the reading step (src/ex/story/reader.js: read while listening, glosses on tap, one
// prediction before the ending), the words of the story defined after reading, then the quick check right after it
// (a target word in its line, one story detail). The first story is narrated: one-line captions at each step.
// The reading step writes what happened into trial.out for the engine ({ seen, done, pred, gl, en, mc }).
(function (M) { 'use strict';
  var CSS = [
    '.trial.srd { height: calc(var(--vh) - 96px); max-height: 780px; min-height: 0; display: flex; flex-direction: column; gap: 8px; }',
    '.sr-top { gap: 6px; flex: none; }',
    '.sr-head { display: flex; flex-direction: column; gap: 0; }',
    '.sr-head p, .sr-head h2 { margin: 0; }',
    '.sr-title { font-size: 21px; font-weight: 600; line-height: 1.5; }',
    '.sr-title ruby rt { font-size: 0.45em; font-weight: 400; }',
    '.sr-title-en { font-size: 14px; color: var(--ink-2); }',
    '.sr-ctl { display: flex; gap: 8px; }',
    '.sr-ctl .btn { min-height: var(--tap); }',
    '.sr-playall { min-width: 112px; }',
    '.sr-enbtn[aria-pressed="true"] { background: var(--ink); color: var(--paper); }',
    '.sr-gloss { min-height: 48px; border-left: 3px solid var(--tide); padding: 2px 0 2px 10px; display: flex; flex-direction: column; justify-content: center; gap: 6px; }',
    '.sr-gloss p { margin: 0; font-size: 15px; line-height: 1.4; }',
    '.sr-tip { color: var(--ink-2); }',
    '.sr-gl { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }',
    '.sr-gl .btn.ex-play { min-width: var(--tap); min-height: var(--tap); padding: 0 8px; }',
    '.sr-gw { font-size: 19px; font-weight: 600; }',
    '.sr-gw ruby rt { font-size: 0.5em; }',
    '.sr-gm { font-weight: 600; }',
    '.choice.sr-mc { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }',
    '.choice.sr-mc .opt { min-height: var(--tap); font-size: 14px; padding: 4px 6px; }',
    '.choice.sr-mc .opt-key { display: none; }',
    '.sr-lines { flex: 1 1 auto; min-height: 96px; overflow-y: auto; overscroll-behavior: contain; border-top: 1px solid var(--rule); border-bottom: 1px solid var(--rule); padding: 4px 0; display: flex; flex-direction: column; gap: 2px; }',
    '.sr-line { display: flex; align-items: flex-start; gap: 8px; padding: 4px 4px 4px 0; border-left: 3px solid transparent; }',
    '.sr-line[hidden] { display: none; }',
    '.sr-line.is-cur { border-left-color: var(--tide); background: var(--tide-wash); }',
    '.btn.sr-play { min-width: var(--tap); min-height: var(--tap); padding: 0; flex: none; border-color: var(--rule); color: var(--ink-2); }',
    '.sr-line.no-clip { padding-left: 10px; }',
    '.sr-body { display: flex; flex-direction: column; gap: 2px; min-width: 0; padding-top: 4px; }',
    '.sr-body p { margin: 0; }',
    // night is the default theme (light text on dark); Day, and Match my device on a light device, get the dark text
    '.sr-who { font-size: 12px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: hsl(var(--hue), 55%, 72%); }',
    ':root[data-theme="day"] .sr-who, :root[data-theme="light"] .sr-who { color: hsl(var(--hue), 45%, 30%); }',
    '@media (prefers-color-scheme: light) { :root[data-theme="system"] .sr-who { color: hsl(var(--hue), 45%, 30%); } }',
    '.sr-jp { font-size: 19px; line-height: 1.75; word-break: normal; overflow-wrap: anywhere; }',
    '.sr-jp ruby rt { font-size: 0.5em; color: var(--ink-2); }',
    '.sr-w { cursor: pointer; border-radius: 3px; }',
    '.sr-w.is-target { text-decoration: underline dotted var(--sepia); text-decoration-thickness: 2px; text-underline-offset: 5px; }',
    '.sr-w.is-on { background: var(--tide-wash); box-shadow: 0 0 0 1px var(--tide); }',
    '.sr-w:focus-visible { outline: 2px solid var(--tide-ink); outline-offset: 1px; }',
    '.sr-en { font-size: 14px; color: var(--ink-2); }',
    '.sr-hide .sr-jp, .sr-hide .sr-en { visibility: hidden; height: 0; overflow: hidden; }',
    '.sr-foot { flex: none; display: flex; flex-direction: column; gap: 8px; }',
    '.sr-foot p { margin: 0; }',
    '.sr-pred { display: flex; flex-direction: column; gap: 6px; }',
    '.sr-pred-q { font-weight: 600; }',
    '.sr-pred .choice { grid-template-columns: minmax(0, 1fr); gap: 6px; }',
    '.sr-pred .choice .opt { min-height: var(--tap); padding: 6px 10px; }',
    '.sr-guess { font-size: 15px; color: var(--ink-2); }',
    '.sr-defs { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; list-style: none; }',
    '.sr-def { display: flex; align-items: center; gap: 10px; border-bottom: 1px solid var(--grid); padding: 4px 0; }',
    '.sr-def .btn.ex-play { min-width: var(--tap); min-height: var(--tap); padding: 0 8px; }',
    '.sr-def-new { font-size: 11px; font-weight: 600; text-transform: uppercase; color: var(--verm-ink); }',
    // keep this word: a quiet toggle at the end of a new word's row (wraps under it on a narrow phone)
    '.sr-defs .sr-def { flex-wrap: wrap; }',
    '.sr-def .btn.sr-keep { margin-left: auto; flex: none; min-width: 72px; min-height: var(--tap); padding: 0 12px; }',
    '.sr-def .btn.sr-keep.is-on { background: var(--tide-wash); border-color: var(--tide); color: var(--tide-ink); }',
    '.sr-keep-hint { margin: 0; font-size: 13px; color: var(--ink-2); }',
    '.sr-ckline { font-size: 20px; line-height: 1.8; margin: 0; text-align: center; }',
    '.sr-ckline ruby rt { font-size: 0.5em; }',
    '.sr-ckline .mark { border-bottom: 3px solid var(--verm); }',
    '.sr-cklead { margin: 0; font-size: 13px; color: var(--ink-3); text-align: center; text-transform: uppercase; letter-spacing: 0.05em; }',
    '.sr-ckq { margin: 0; text-align: center; font-weight: 600; font-size: 18px; }',
    '@media (orientation: landscape) and (max-height: 520px) {',
    '  .trial.srd { height: calc(var(--vh) - 64px); display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); grid-template-rows: minmax(0, 1fr) auto; gap: 6px 14px; align-items: stretch; }',
    '  .trial.srd > .sr-top { grid-column: 1; grid-row: 1 / span 2; overflow: hidden; }',
    '  .trial.srd > .sr-lines { grid-column: 2; grid-row: 1; min-height: 0; }',
    '  .trial.srd > .sr-foot { grid-column: 2; grid-row: 2; }',
    '  .sr-title { font-size: 17px; } .sr-title-en { font-size: 12px; } .sr-jp { font-size: 17px; line-height: 1.6; }',
    '  .sr-pred .choice { grid-template-columns: repeat(3, minmax(0, 1fr)); } .sr-pred .choice .opt { font-size: 13px; padding: 4px; }',
    '  .sr-foot .btn.big { min-height: var(--tap); padding-top: 4px; padding-bottom: 4px; }',
    '  .sr-ckline { font-size: 18px; }',
    '}'
  ].join('\n');
  if (M.exStyle && M.exStyle.more) M.exStyle.more('story', CSS);

  function storyOf(content, id) { return M.stories && M.stories.index ? M.stories.index(content).stories[id] : (content.stories || []).find(function (s) { return s.id === id; }); }
  function castLabel(st, content) {
    var ppl = {}; (content.people || []).forEach(function (p) { ppl[p.id] = p.en; });
    var who = (st.who || []).map(function (id) { return ppl[id] || id; }).join(' & ');
    return (who ? who + ' · ' : '') + 'episode ' + (st.ep || 1);
  }

  // ---- reading ----
  function renderRead(t, host) {
    var U = M.exu, st = storyOf(host.content, t.story);
    if (!st) { t.out = { seen: 0, done: false }; host.done({ correct: true, skipFeedback: true }); return; }
    var tut = !U.seen('story-tut');
    M.exStoryReader.mount(host.el, { story: st, content: host.content, host: host, trial: t, mc: t.mc, pred: t.pred, tut: tut, seriesLabel: castLabel(st, host.content),
      onEnd: function (out) { t.out = out; if (!out.done) { finish(t, host); return; } defs(t, host, st, tut); } });
    M.exStory._cur = { step: 'read' };
  }
  // the story's target words, defined after reading (definitions after reading beat before: O2 W18)
  function defs(t, host, st, tut) {
    var h = M.ui.h, U = M.exu, el = host.el, wix = {};
    (host.content.words || []).forEach(function (w) { wix[w.id] = w; });
    var list = (t.targets || []).map(function (x) { return { w: wix[x.id], known: x.known }; }).filter(function (x) { return x.w; });
    if (!list.length) { finish(t, host); return; }
    M.ui.clear(el); el.classList.remove('srd', 'srd-radio');
    var top = h('div.ex-top', h('p.ex-prac-tag.label', 'Words from the story'));
    if (tut) top.appendChild(U.caption('These words carried the story. Next, a quick check while it is fresh.'));
    var kept = 0;
    top.appendChild(h('ul.sr-defs', list.map(function (x) {
      var kb = x.known ? null : keepBtn(x.w, t, st);
      if (kb) kept++;
      return h('li.sr-def', U.playBtn('▶', function () { host.audio.play(x.w.audio); }, { aria: 'Play ' + (x.w.gloss || [''])[0], data: { act: 'def-audio' } }),
        U.word(x.w, { cls: 'sr-gw' }), h('span.sr-gm', (x.w.gloss || []).slice(0, 2).join('; ')), x.known ? null : h('span.sr-def-new', 'new'), kb);
    })));
    el.appendChild(top);
    // under the list on a phone; beside it, above Continue, on a short landscape screen (the trial grid's second column)
    if (kept) el.appendChild(h('p.sr-keep-hint', 'Keep a new word, and it comes first in your next new words.'));
    var go = M.ui.button('Continue', function () { finish(t, host); }, { cls: 'primary big', data: { act: 'defs-done' } });
    el.appendChild(go);
    U.focusSoon(go);
    M.exStory._cur = { step: 'defs' };
  }
  // Keep this word (src/engine/keep.js; PLAN-v1.1 §1G): a toggle on a word first met in this story. Kept, it comes first
  // in the next new-word batch (a normal First meeting). Not in the Weekly Cup, which writes nothing.
  function keepBtn(w, t, st) {
    var S = M.store && M.store.state;
    if (!M.keep || !S || t.kind === 'cup' || !M.keep.canKeep(S, w.id)) return null;
    var b = M.ui.button('Keep', function () {
      paint(M.keep.toggle(M.store.state, w.id, Date.now(), st.id));
      try { M.store.save('keep'); } catch (e) { /* storage blocked: the choice lives in memory for this visit */ }
    }, { cls: 'sr-keep', aria: 'Keep ' + ((w.gloss || [''])[0]) + ' for your next new words', data: { act: 'keep', w: w.id } });
    function paint(on) { b.textContent = on ? 'Kept' : 'Keep'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.classList.toggle('is-on', on); }
    paint(M.keep.isKept(S, w.id));
    return b;
  }
  function finish(t, host) {
    if (host.isDone()) return;
    M.exu.mark('story-tut');
    M.exStory._cur = null;
    host.done({ correct: true, skipFeedback: true });
  }

  // ---- the check right after the story ----
  function lineEl(st, lineId, wid) {
    var h = M.ui.h, l = (st.lines || []).find(function (x) { return x.id === lineId; });
    if (!l) return null;
    var p = h('p.sr-ckline', { lang: 'ja' });
    (l.parts || []).forEach(function (pt) {
      var node = pt.r && M.exu.readMode(pt.w) !== 'hide' ? h('ruby', pt.t, h('rp', '('), h('rt', pt.r), h('rp', ')')) : document.createTextNode(pt.t);
      if (pt.w && pt.w === wid) node = h('span.mark', node);
      p.appendChild(node);
    });
    return p;
  }
  function renderCheck(t, host) {
    var h = M.ui.h, U = M.exu, el = host.el, st = storyOf(host.content, t.story);
    var top = h('div.ex-top');
    if (!U.seen('story-check')) top.appendChild(U.caption('Quick check, right after the story: it helps the story stay with you until tomorrow.'));
    top.appendChild(h('p.sr-cklead', 'Quick check · ' + ((st && st.title && st.title.en) || 'the story')));
    var show;
    if (t.ck === 'word' && st) {
      var le = lineEl(st, t.line, t.word);
      if (le) top.appendChild(le);
      var w = (host.content.words || []).find(function (x) { return x.id === t.word; }) || {};
      show = { answer: t.answer, sub: (w.lemma || '') + (w.kana && w.kana !== w.lemma ? ' · ' + w.kana : '') };
    } else show = { answer: t.answer };
    top.appendChild(h('p.sr-ckq', t.q));
    el.appendChild(top);
    var ch = M.ui.choice({ options: t.options, label: 'Answers', onPick: function (i, ev) {
      if (host.isDone()) return;
      ch.lock(); ch.mark(i, 'picked'); ch.destroy();
      U.mark('story-check');
      host.done({ correct: i === t.answerIdx, ev: ev, given: t.options[i], show: show });
    }, idk: true, onIdk: function (ev) {
      if (host.isDone()) return;
      ch.lock(); ch.destroy();
      U.mark('story-check');
      host.done(M.ui.idkResult({ ev: ev, show: show }));
    } });
    if (t.ja) ch.el.classList.add('ex-ja');
    U.longOpts(ch.el, t.options);
    el.appendChild(ch.el);
    M.exStory._cur = { step: 'check', answerIdx: t.answerIdx };
  }

  function render(t, host) {
    if (t.step === 'check') renderCheck(t, host); else renderRead(t, host);
  }
  M.exStory = { render: render, castLabel: castLabel, _cur: null };
  M.ex.register('story', { title: 'Story', tag: 'contextual diversity + incidental acquisition (read while listening)', render: render });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
