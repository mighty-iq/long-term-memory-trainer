// Placement steps after the kana gate (PLAN §6): vocabulary yes/no over the bands (M.placement.create), meaning checks
// on "yes" words, listen-and-fill-one-kana (also the audio check) and kanji recognition. Each step renders into the
// placement page and calls back with its answers; "Skip the rest" ends placement with what is known so far.
// M.exPlacement._cur describes the visible item (tests).
(function (M) { 'use strict';
  var X = M.exPlcSteps = {};
  function cur(o) { if (M.exPlacement) M.exPlacement._cur = o; }
  function top(page, label, onSkip) {
    var h = M.ui.h;
    page.appendChild(h('div.plc-top', h('p.plc-prog.label', label), onSkip ? M.ui.button('Skip the rest', onSkip, { cls: 'quiet small', data: { act: 'skip-rest' } }) : null));
  }
  // yes/no: "Do you know this word?" for words and pseudowords alike
  X.vocab = function (page, o, done) {
    var h = M.ui.h, run = M.placement.create(M.content, o.rng, { claim: o.claim, form: o.form }), n = 0, it = null, busy = false;
    var label = h('p.plc-prog.label'), word = h('div.plc-word', { lang: 'ja' }), off = null;
    M.ui.clear(page); page.classList.add('plc-step');
    var head = h('div.plc-top', label, M.ui.button('Skip the rest', function () { finish(true); }, { cls: 'quiet small', data: { act: 'skip-rest' } }));
    page.appendChild(head);
    page.appendChild(h('p.plc-q', 'Do you know this word?'));
    page.appendChild(h('p.label', 'Some are made up, so a yes on those counts against you. Meanings come next.'));
    page.appendChild(h('div.plc-card', word));
    var row = h('div.plc-yn');
    var yes = M.ui.button('I know it', function () { answer(true); }, { cls: 'plc-ynb', data: { yn: 'yes' } });
    var no = M.ui.button('No', function () { answer(false); }, { cls: 'plc-ynb', data: { yn: 'no' } });
    row.appendChild(no); row.appendChild(yes); page.appendChild(row);
    function onKey(ev) { if (M.ui.typing() || ev.ctrlKey || ev.metaKey || ev.altKey) return; var k = ev.key.toLowerCase(); if (k === 'y' || k === '2' || k === 'arrowright') { ev.preventDefault(); answer(true); } else if (k === 'n' || k === '1' || k === 'arrowleft') { ev.preventDefault(); answer(false); } }
    document.addEventListener('keydown', onKey); off = function () { document.removeEventListener('keydown', onKey); };
    function show() {
      it = run.next();
      if (!it) return finish(false);
      n++; busy = false;
      label.textContent = 'Words · ' + n + ' of about ' + (M.placement.params.minBlocks * M.placement.params.block);
      word.textContent = it.kana;
      cur({ step: 'vocab', kind: it.kind, id: it.id || null, n: n });
    }
    function answer(y) { if (busy || !it) return; busy = true; run.record(it, y); show(); }
    function finish(skipped) { off(); cur(null); var st = run.state(), yesIds = []; for (var b in st.bands) yesIds = yesIds.concat(st.bands[b].yesIds); done({ res: run.result(), yesIds: yesIds, n: n, form: run.form, skipped: skipped }); }
    show();
    return { stop: function () { if (off) off(); } };
  };
  // four-option checks: verify (meaning of a yes word), listen (missing kana), kanji (meaning). Rows [k, picked, 1|0];
  // "I don't know" is [k, -1, 0] (counts in n, in neither right nor wrong: formula scoring, M.placement.formula).
  function choiceStep(page, o, done) {
    var h = M.ui.h, items = o.items, k = 0, r = [], ch = null;
    M.ui.clear(page); page.classList.add('plc-step');
    top(page, '', function () { if (ch) ch.destroy(); cur(null); done({ r: r, skipped: true }); });
    var label = page.querySelector('.plc-prog');
    page.appendChild(h('p.plc-q', o.ask));
    if (o.idkLine) page.appendChild(h('p.label.plc-idk', o.idkLine));
    var card = h('div.plc-card'), ans = h('div.plc-ans');
    page.appendChild(card); page.appendChild(ans);
    if (o.extra) page.appendChild(o.extra(function () { if (ch) ch.destroy(); cur(null); done({ r: r, skipped: true, noAudio: true }); }));
    function show() {
      if (ch) { ch.destroy(); ch = null; }
      if (k >= items.length) { cur(null); return done({ r: r }); }
      var it = items[k];
      label.textContent = o.label + ' · ' + (k + 1) + ' of ' + items.length;
      M.ui.clear(card); card.appendChild(o.stim(it));
      M.ui.clear(ans);
      ch = M.ui.choice({ options: it.options, label: o.ask, onPick: function (j) { ch.lock(); r.push([k, j, j === it.answerIdx ? 1 : 0]); k++; setTimeout(show, 0); },
        idk: true, onIdk: function () { ch.lock(); r.push([k, -1, 0]); k++; setTimeout(show, 0); } });
      ans.appendChild(M.exu.longOpts(ch.el, it.options));
      cur({ step: o.step, k: k, answerIdx: it.answerIdx });
      if (o.onShow) o.onShow(it);
    }
    show();
  }
  X.verify = function (page, o, done) {
    choiceStep(page, { step: 'verify', label: 'Meanings', ask: 'What does it mean?', items: o.items, idkLine: (M.plain && M.plain.words && M.plain.words.checkIdk) || null, stim: function (it) { return M.ui.h('div.plc-word', { lang: 'ja' }, it.kana); } }, done);
  };
  X.listen = function (page, o, done) {
    var h = M.ui.h, play = function (it) { if (it && M.audio && M.audio.has(it.audio)) M.audio.play(it.audio, {}).catch(function () {}); };
    var last = null;
    choiceStep(page, { step: 'listen', label: 'Listening', ask: 'Listen: which kana is missing?', items: o.items,
      stim: function (it) { last = it; var b = M.exu.playBtn('▶ Play again', function () { play(it); }, { cls: 'plc-play' }); return h('div.plc-listen', h('div.plc-word', { lang: 'ja' }, it.shown), b); },
      onShow: function (it) { play(it); },
      extra: function (skip) { return M.ui.button('I can’t hear anything', skip, { cls: 'quiet small', data: { act: 'no-audio' } }); } }, done);
  };
  X.kanji = function (page, o, done) {
    choiceStep(page, { step: 'kanji', label: 'Kanji', ask: 'What does this kanji mean?', items: o.items, stim: function (it) { return M.ui.h('div.plc-kanji', { lang: 'ja' }, it.ch); },
      extra: function (skip) { return M.ui.button('I don’t read kanji yet', skip, { cls: 'quiet small', data: { act: 'no-kanji' } }); } }, done);
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
