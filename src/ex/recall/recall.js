// Recall: every review trial by format (choice2/4/6, tiles, type, audio) and facet (mean, form, listen, read), with
// the prompt from recall/prompt.js (Scene shift). Typed answers go through the shell's romaji input and are checked by
// M.match.check, whose diagnosis feeds the feedback ("Long vowel: …"). Readings tapped in the sentence count as a
// hint. The first trial of each answer layout opens with a practice round (M.exTutor); after an error, the sentence
// comes back with the word marked and its English line, then the answer is entered once.
(function (M) { 'use strict';
  var R = function () { return M.exRecall; };

  function layout(t) {
    var kind = R().isChoice(t) ? 'choice' : t.fmt === 'tiles' ? 'tiles' : 'type';
    return 'rc-' + (t.facet || 'mean') + '-' + kind;
  }
  function check(v, t) {
    try { if (t.check && M.match && M.match.check) return M.match.check(v, t.check.target, t.check.kind, t.check.opts); } catch (e) { /* fall back */ }
    return { ok: String(v).trim().toLowerCase() === String(t.answer).trim().toLowerCase(), near: false, diag: null };
  }
  // controls(t, el, env, done): the answer controls for the trial's format.
  function controls(t, el, env, done) {
    // no IDK where an answer must be committed: Stakes (R7 §7.2), and the near meter's fixed-delay first recall of a new
    // word (t.flc), whose format stays as the meter's baseline knows it (review S1)
    var U = M.exu, it = t.item, finished = false, idkOn = !t.stake && !t.flc;
    function fin(res) { if (!finished) { finished = true; done(res); } }
    if (R().isChoice(t)) {
      var ch = M.ui.choice({ options: t.options, label: 'Answer options',
        onPick: function (i, ev) { ch.lock(); fin({ correct: i === t.answerIdx, idx: i, given: t.options[i], ev: ev, ctl: ch }); },
        idk: idkOn, onIdk: function (ev) { ch.lock(); fin(M.ui.idkResult({ idx: -1, ev: ev, ctl: ch })); } });
      U.longOpts(ch.el, t.options);
      el.appendChild(ch.el);
      return ch;
    }
    var ib = null;
    if (t.fmt === 'tiles') {
      var tl = M.ui.tiles({ answer: t.answer, tiles: env.tiles || t.tiles, content: env.content, rng: env.rng,
        onSubmit: function (v, ev) { tl.lock(); if (ib) ib.lock(); var r = check(v, t); fin({ correct: !!r.ok, near: !!r.near, diag: r.diag, given: v, ev: ev, ctl: tl }); } });
      el.appendChild(tl.el);
      if (idkOn) { ib = M.ui.idkButton({ onIdk: function (ev) { tl.lock(); fin(M.ui.idkResult({ ev: ev, ctl: tl })); } }); el.appendChild(ib.el); }
      return tl;
    }
    var meaning = R().typedKind(t) === 'meaning';
    var kata = !meaning && /[ァ-ヺ]/.test(String(it.kana || t.answer || ''));
    var rm = M.ui.romaji({ mode: meaning ? 'text' : 'kana', katakana: kata,
      placeholder: meaning ? 'type the meaning in English' : env.example ? 'type romaji, e.g. ' + env.example : 'type the reading in romaji',
      onSubmit: function (v, raw, ev) { rm.lock(); if (ib) ib.lock(); var r = check(meaning ? v : raw, t); fin({ correct: !!r.ok, near: !!r.near, diag: r.diag, given: v, ev: ev, ctl: rm }); } });
    el.appendChild(rm.el);
    if (idkOn) { ib = M.ui.idkButton({ onIdk: function (ev) { rm.lock(); fin(M.ui.idkResult({ ev: ev, ctl: rm })); } }); el.appendChild(ib.el); }
    U.focusSoon(rm.input);
    return rm;
  }

  // Practice round on another word (named answer, different slot); nothing is recorded.
  function practice(t, env, key) {
    var U = M.exu, it = t.item, content = env.content, rng = env.rng.fork ? env.rng.fork('prac') : env.rng;
    var clash = function (w) { return w.id === it.id || w.kana === it.kana || (w.gloss || []).some(function (g) { return (it.gloss || []).indexOf(g) >= 0; }); };
    var met = U.metWords(content, it.id).filter(function (w) { return !clash(w) && (w.gloss || []).length; });
    var all = (content.words || []).filter(function (w) { return !clash(w) && w.kana && (w.gloss || []).length; });
    var pw = U.shuffle(rng, met.length ? met : all.slice(0, 40))[0];
    if (!pw) return null;
    var fac = t.facet, meaningAns = fac === 'mean' || (fac === 'listen' && (R().isChoice(t) || R().typedKind(t) === 'meaning'));
    var t2 = { facet: fac, fmt: t.fmt, item: pw, itemId: pw.id, prompt: t.prompt, ctx: { font: 'gothic', voice: { rate: 1, hi: false } } };
    t2.check = meaningAns ? { kind: 'meaning', target: { gloss: pw.gloss, syn: pw.syn || [] } } : { kind: 'kana', target: { kana: pw.kana, lemma: pw.lemma } };
    var ans = meaningAns ? pw.gloss[0] : pw.kana;
    var spec = { key: key, answer: ans, answerIdx: null };
    if (R().isChoice(t)) {
      var n = t.options.length, foils = [], seen = {};
      seen[ans] = 1;
      U.shuffle(rng, all).forEach(function (w) { var x = meaningAns ? w.gloss[0] : w.kana; if (foils.length < n - 1 && w.id !== pw.id && !seen[x]) { seen[x] = 1; foils.push(x); } });
      var s = U.slot(rng, n, [t.answerIdx, M.exTutor.lastSlot]);
      t2.options = foils.slice(0, s).concat([ans], foils.slice(s));
      t2.answerIdx = s; t2.answer = ans;
      spec.answerIdx = s;
    } else if (t.fmt === 'tiles') {
      var us = M.ui.kanaUnits(pw.kana, content), extra = [];
      U.shuffle(rng, (content.kana || []).filter(function (k) { return k.script === 'h' && k.kind === 'basic' && us.indexOf(k.ch) < 0; })).forEach(function (k) { if (extra.length < 2) extra.push(k.ch); });
      t2.tiles = U.shuffle(rng, us.concat(extra)); t2.answer = pw.kana;
      spec.tiles = t2.tiles;
    } else { t2.answer = ans; spec.typed = meaningAns ? ans : pw.romaji; }
    var jp = pw.lemma && pw.lemma !== pw.kana ? pw.lemma + ' (' + pw.kana + ')' : pw.kana, en = '“' + pw.gloss[0] + '”';
    var enter = U.touch() ? 'then Check' : 'then press Enter';
    spec.caption = {
      'rc-mean-choice': 'Practice: ' + jp + ' means ' + en + '. Tap ' + en + '.',
      'rc-mean-type': 'Practice: ' + jp + ' means ' + en + '. Type ' + pw.gloss[0] + ', ' + enter + '.',
      'rc-form-choice': 'Practice: ' + en + ' is ' + pw.kana + '. Tap ' + pw.kana + '.',
      'rc-form-tiles': 'Practice: ' + en + ' is ' + pw.kana + '. Tap its kana in order, then Check.',
      'rc-form-type': 'Practice: ' + en + ' is ' + pw.kana + '. Type ' + pw.romaji + ' (the kana appear as you type), ' + enter + '.',
      'rc-listen-choice': 'Practice: you hear ' + pw.kana + ', which means ' + en + '. Tap ' + en + '.',
      'rc-listen-type': meaningAns ? 'Practice: you hear ' + pw.kana + ', which means ' + en + '. Type ' + pw.gloss[0] + ', ' + enter + '.' : 'Practice: you hear ' + pw.kana + '. Type ' + pw.romaji + ', ' + enter + '.',
      'rc-read-choice': 'Practice: ' + (pw.lemma || pw.kana) + ' is read ' + pw.kana + '. Tap ' + pw.kana + '.',
      'rc-read-tiles': 'Practice: ' + (pw.lemma || pw.kana) + ' is read ' + pw.kana + '. Tap its kana in order, then Check.',
      'rc-read-type': 'Practice: ' + (pw.lemma || pw.kana) + ' is read ' + pw.kana + '. Type ' + pw.romaji + ', ' + enter + '.'
    }[key] || 'Practice: the answer is “' + ans + '”.';
    spec.build = function (el, finish) {
      var envP = Object.assign({}, env, { tiles: t2.tiles || null, example: pw.romaji, hint: function () {} });
      var p = R().prompt(t2, envP);
      el.appendChild(p.top);
      el.appendChild(U.ask(p.ask));
      controls(t2, el, envP, function (res) {
        if (res.ctl && res.ctl.mark && res.idx != null) { if (!res.correct) res.ctl.mark(res.idx, 'wrong'); res.ctl.mark(t2.answerIdx, 'right'); }
        finish({ correct: res.correct, idk: !!res.idk });
      });
    };
    return spec;
  }

  function render(t, host) {
    if (t.kind === 'grammar' && M.exGrammar) { M.exGrammar.recall(t, host); return; }
    var gate = function (fn) { if (t.stake && M.exStakes) M.exStakes.gate(t, host, fn); else fn(); };
    gate(function () { renderTrial(t, host); });
  }
  function renderTrial(t, host) {
    var U = M.exu, it = t.item || {};
    // no example in the placeholder of a real trial: it would be this item's own answer
    var env = { content: host.content, rng: host.rng, play: function (k, v) { return U.play(host, k, v); }, hint: function () { host.hint(); } };
    var key = layout(t);
    M.exTutor.wrap(host, key, function () { return practice(t, env, key); }, function () {
      var p = R().prompt(t, env);
      host.el.appendChild(p.top);
      host.el.appendChild(U.ask(p.ask));
      controls(t, host.el, env, function (res) {
        // Stakes blocks (CONTRACTS-2 §3): the confidence comes after the answer and before anything is revealed
        var finish = function (conf) {
          host.el.classList.add('ex-answered');
          p.unmask();
          if (res.correct && p.scene) { p.scene.fill(); p.scene.reveal(); }
          var show = null;
          if (t.facet === 'listen' && R().typedKind(t) === 'kana' && !R().isChoice(t)) show = { answer: it.kana, sub: ((it.lemma !== it.kana ? it.lemma + ' · ' : '') + (it.gloss || []).slice(0, 2).join('; ')) || null };
          var out = res.idk ? M.ui.idkResult({ ev: res.ev, show: show }) : { correct: res.correct, near: res.near, diag: res.diag, given: res.given, ev: res.ev, show: show };
          if (conf != null) { out.conf = conf; out.show = Object.assign({}, show || {}, { sub: M.exStakes.sub(show && show.sub, conf, res.correct) }); }
          host.done(out);
          if (t.facet !== 'listen' && it.audio) U.play(host, it.audio, t.ctx && t.ctx.voice); // the word, in this context's voice
        };
        if (t.stake && M.exStakes) M.exStakes.ask(t, host, res, finish); else finish(null);
      });
    });
  }

  // After an error: the sentence again with the word marked and its English line (no backdrop), the word's sound,
  // then the shell's default "enter it once" step.
  function reproduce(t, env, done) {
    var U = M.exu, h = M.ui.h, el = env.el, it = t.item, s = U.sent(env.content, t.ctx && t.ctx.sent);
    var top = h('div.ex-top.rc-compact');
    if (s) top.appendChild(M.ui.scene({ ctx: t.ctx, content: env.content, sent: s, mark: it.id, furigana: 'show', en: true }).el);
    else top.appendChild(h('div.mt-word', U.word(it, { cls: 'mt-lemma' }), h('div.mt-gloss', (it.gloss || []).slice(0, 2).join('; '))));
    if (it.audio) top.appendChild(U.playBtn('▶', function () { M.audio.play(it.audio, {}); }, { cls: 'ex-play-ic', aria: 'Hear it again', data: { act: 'hear' } }));
    el.appendChild(top);
    if (it.audio) M.audio.play(it.audio, {});
    M.ex.reproduce(t, el, { content: env.content, rng: env.rng, touch: U.touch(), onDone: done });
    U.longOpts(el.querySelector('.repro .choice'), t.options);
  }

  M.exRecall = M.exRecall || {};
  M.exRecall.layout = layout; M.exRecall.check = check; M.exRecall.controls = controls;
  M.ex.register('recall', { title: 'Recall', tag: 'decontextualised retrieval (Scene shift)', render: render, reproduce: reproduce });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
