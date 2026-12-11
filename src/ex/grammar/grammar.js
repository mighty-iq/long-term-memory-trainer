// Grammar items on screen (engine: M.teach.nextGrammarBatch, M.trials grammar branch, M.options.grammarChoices).
//   meet(t, host): the first meeting with a grammar point. Guess first (what does the underlined part do?), then the reveal:
//                  name, pattern, function, the example with audio, say it aloud. Called from the First meeting exercise.
//   recall(t, host): g:NN#mean  the example with the point underlined -> what it does (English function, 2 or 4 options)
//                    g:NN#form  the function -> the form (2 or 4 options)
// Both show a different example sentence each time (the scene shift for grammar). Nothing moves while the player decides.
(function (M) { 'use strict';
  var MORE = ['.gr-sent { font-size: clamp(20px, 5.6vw, 28px); line-height: 1.9; text-align: center; margin: 0; }',
    '.gr-sent .gr-hl { font-weight: 700; text-decoration: underline; text-decoration-thickness: 3px; text-underline-offset: 6px; text-decoration-color: var(--tide-ink); }',
    '.gr-en { margin: 0; text-align: center; font-size: 15px; color: var(--ink-2); }',
    '.gr-fn { margin: 0; text-align: center; font-size: clamp(20px, 5.6vw, 28px); font-weight: 600; line-height: 1.4; }',
    '.gr-name { margin: 0; text-align: center; font-size: clamp(30px, 9vw, 44px); font-weight: 600; line-height: 1.3; }',
    '.gr-pat { margin: 0; text-align: center; font-size: 16px; color: var(--ink-2); }',
    '.gr-tag { margin: 0; text-align: center; font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--tide-ink); }',
    '@media (orientation: landscape) and (max-height: 520px) { .gr-sent { font-size: 20px; line-height: 1.6; } .gr-name { font-size: 28px; } .gr-fn { font-size: 18px; } .gr-tag { display: none; } .gr-en, .gr-pat { font-size: 14px; } }'].join('\n');
  if (M.exStyle && M.exStyle.more) M.exStyle.more('grammar', MORE);

  var plain = function (s) { return s.parts.map(function (p) { return p.t; }).join(''); };
  // The sentence with every part tagged `gid` underlined (bold too: not by colour alone).
  function sentNode(s, gid) {
    var h = M.ui.h, box = h('p.gr-sent', { lang: 'ja' });
    s.parts.forEach(function (p) {
      var n = p.r && p.t ? h('ruby', p.t, h('rp', '('), h('rt', p.r), h('rp', ')')) : document.createTextNode(p.t);
      if (gid && p.g === gid) { var w = h('span.gr-hl', {}, n); box.appendChild(w); } else box.appendChild(n);
    });
    return box;
  }
  function env(host) { return { state: M.exu.state(), content: host.content, rng: host.rng }; }
  function sentOf(t, host) { return M.exu.sent(host.content, t.sentId || (t.ctx && t.ctx.sent)); }
  function playSent(host, s) { if (s && s.audio) return M.exu.play(host, s.audio, null); return Promise.resolve(false); }
  function pattern(g) { return g.form ? 'Pattern: ' + g.form : ''; }

  // ---- first meeting
  function meet(t, host) {
    var U = M.exu, h = M.ui.h, el = host.el, g = t.item, s = sentOf(t, host), first = !U.seen('grammar-meet');
    if (!s) { host.done({ correct: true }); return; }
    var opts = M.options.grammarChoices(env(host), g, 'mean', 3);
    M.ui.clear(el);
    if (first) el.appendChild(U.caption('A new grammar point. Guess first: nobody expects you to know it, and a guess helps it stick.'));
    var top = h('div.ex-top', h('p.gr-tag', 'New grammar'), sentNode(s, g.id), h('p.gr-en', s.en),
      h('div.ex-plays', U.playBtn('▶ Hear it', function () { playSent(host, s); }, { data: { act: 'hear' } })));
    el.appendChild(top);
    el.appendChild(U.ask('What does the underlined part do?'));
    var ch = M.ui.choice({ options: opts.options, label: 'What it does', onPick: function (i) {
      ch.lock(); ch.destroy();
      reveal(t, host, s, { idx: i, correct: i === opts.answerIdx, text: opts.options[i] }, first);
    } });
    el.appendChild(ch.el);
    playSent(host, s);
    M.exGrammar._cur = { step: 'guess', answerIdx: opts.answerIdx };
  }
  function reveal(t, host, s, gs, first) {
    var U = M.exu, h = M.ui.h, el = host.el, g = t.item;
    M.ui.clear(el);
    if (first) el.appendChild(U.caption('Here it is in a sentence. Listen, read along, then say the sentence aloud.'));
    el.appendChild(h('div.ex-top', h('p.gr-name', { lang: 'ja' }, g.name), h('p.gr-fn', g.en), h('p.gr-pat', { lang: 'ja' }, pattern(g)),
      sentNode(s, g.id), h('p.gr-en', s.en)));
    var plays = h('div.ex-plays', U.playBtn('▶ Sentence', function () { playSent(host, s); }, { data: { act: 'sentence' } }));
    var said = M.ui.button('I said it', function () {
      U.mark('grammar-meet'); M.exGrammar._cur = null;
      host.done({ correct: true, given: gs.correct ? 'guessed right' : 'guessed ' + gs.text });
    }, { cls: 'primary big', data: { act: 'said' } });
    el.appendChild(h('div.mt-act', h('p.mt-guessline', gs.correct ? '✓ Your guess was right.' : 'You guessed “' + gs.text + '”.'), plays, said));
    playSent(host, s); U.focusSoon(said);
    M.exGrammar._cur = { step: 'reveal' };
  }

  // ---- recall
  function recall(t, host) {
    var gate = function (fn) { if (t.stake && M.exStakes) M.exStakes.gate(t, host, fn); else fn(); };
    gate(function () { recallTrial(t, host); });
  }
  function recallTrial(t, host) {
    var U = M.exu, h = M.ui.h, el = host.el, g = t.item, s = sentOf(t, host), isMean = t.facet === 'mean' && s, fin = false;
    if (!U.seen('grammar-recall')) el.appendChild(U.caption(isMean ? 'A grammar point you met. Tap what the underlined part does.' : 'A grammar point you met. Tap the form that does this.'));
    var top = h('div.ex-top');
    if (isMean) { top.appendChild(h('p.gr-tag', 'Grammar')); top.appendChild(sentNode(s, g.id)); top.appendChild(h('div.ex-plays', U.playBtn('▶ Hear it', function () { playSent(host, s); }, { data: { act: 'hear' } }))); }
    else { top.appendChild(h('p.gr-tag', 'Grammar')); top.appendChild(h('p.gr-fn', g.en)); }
    el.appendChild(top);
    el.appendChild(U.ask(isMean ? 'What does the underlined part do?' : 'Which form is this?'));
    var ch = M.ui.choice({ options: t.options, label: 'Answer options', onPick: function (i, ev) {
      if (fin) return; fin = true; ch.lock();
      var res = { correct: i === t.answerIdx, idx: i, given: t.options[i], ev: ev };
      answered(res);
    }, idk: !t.stake && !t.flc, onIdk: function (ev) { if (fin) return; fin = true; ch.lock(); answered(M.ui.idkResult({ idx: -1, ev: ev })); } });
    function answered(res) {
      var finish = function (conf) {
        el.classList.add('ex-answered');
        var sub = g.name + (g.form ? ' · ' + g.form : '');
        var show = { answer: t.answer, sub: sub, detail: s ? plain(s) + ' — ' + s.en : null };
        var out = res.idk ? M.ui.idkResult({ ev: res.ev, show: show }) : { correct: res.correct, given: res.given, ev: res.ev, show: show };
        if (conf != null) { out.conf = conf; out.show = Object.assign({}, out.show, { sub: M.exStakes.sub(sub, conf, res.correct) }); }
        U.mark('grammar-recall');
        host.done(out);
        playSent(host, s);
      };
      if (t.stake && M.exStakes) M.exStakes.ask(t, host, res, finish); else finish(null);
    }
    M.exu.longOpts(ch.el, t.options);
    el.appendChild(ch.el);
    if (isMean) playSent(host, s);
  }
  M.exGrammar = { meet: meet, recall: recall, sentNode: sentNode, _cur: null };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
