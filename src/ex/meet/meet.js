// First meeting: the anchor episode for a new word (PLAN §3, O1 Q2). One study trial in four steps:
//   (a) guess first: the word (reading as furigana) and 3–4 meanings, or, when its kanji have parts the player
//       knows, which meaning fits those parts. Nothing reveals the answer before the guess.
//   (b) reveal in the scene card: place, person, the anchor sentence with furigana and the word marked, the English
//       line; the word's audio, then the sentence's. It waits for the player; nothing decorative moves.
//   (c) say it aloud: one tap when done.
//   (d) "true for you?": one tap from a template that fits the word; logged with the guess (M.exu.logMeet).
// The engine schedules the early checks (Recall); this only renders. The first meeting carries one-line captions.
(function (M) { 'use strict';
  var norm = function (s) { return String(s || '').toLowerCase().replace(/\([^)]*\)/g, '').replace(/[^a-z]/g, ''); };

  // Kanji parts the player already knows: components that are kanji of a word they have met.
  function knownParts(it, content) {
    var U = M.exu, out = [], items = U.state().items || {};
    (it.kanji || []).forEach(function (ch) {
      var k = U.kanji(content, ch);
      ((k && k.comps) || []).forEach(function (c) {
        var ck = U.kanji(content, c);
        if (!ck || c === ch || !(ck.meanings || []).length || out.some(function (x) { return x.ch === c; })) return;
        if ((ck.words || []).some(function (wid) { return wid !== it.id && items[wid + '#mean']; })) out.push({ ch: c, en: ck.meanings[0] });
      });
    });
    return out;
  }

  // Meanings to guess among: the word's own and foils from other words (same part of speech first, never its set
  // or twins, no overlapping glosses); 3 options while the player has met fewer than 10 words, then 4.
  function guessOptions(it, content, rng) {
    var U = M.exu, n = U.metWords(content, it.id).length < 10 ? 3 : 4, seen = {};
    var gl = (it.gloss || []).map(norm);
    gl.forEach(function (g) { seen[g] = 1; });
    var pool = (content.words || []).filter(function (w) {
      return w.id !== it.id && w.set !== it.set && (it.twins || []).indexOf(w.id) < 0 && (w.gloss || []).length && !(w.gloss || []).some(function (g) { return seen[norm(g)]; });
    });
    var order = U.shuffle(rng, pool.filter(function (w) { return w.pos === it.pos; })).concat(U.shuffle(rng, pool.filter(function (w) { return w.pos !== it.pos; })));
    var foils = [], sets = {};
    // one foil per semantic set, so no two foils pair up against the answer (near / far)
    order.forEach(function (w) { var g = norm(w.gloss[0]); if (foils.length < n - 1 && !seen[g] && !sets[w.set]) { seen[g] = 1; sets[w.set] = 1; foils.push(w); } });
    order.forEach(function (w) { var g = norm(w.gloss[0]); if (foils.length < n - 1 && !seen[g]) { seen[g] = 1; foils.push(w); } });
    var s = rng.int(foils.length + 1);
    var all = foils.slice(0, s).concat([it], foils.slice(s));
    return { options: all.map(function (w) { return w.gloss[0]; }), answerIdx: s };
  }

  function render(t, host) {
    var U = M.exu, it = t.item || {};
    if (t.kind === 'grammar' && M.exGrammar) { M.exGrammar.meet(t, host); return; }
    if (!it.kana || !(it.gloss || []).length) { host.done({ correct: true }); return; }
    var first = !U.seen('meet-example');
    var rng = host.rng && host.rng.fork ? host.rng.fork('meet') : host.rng;
    guess(t, host, first, rng);
  }

  // (a) Guess first.
  function guess(t, host, first, rng) {
    var U = M.exu, h = M.ui.h, el = host.el, it = t.item, content = host.content;
    var parts = U.hasKanji(it) ? knownParts(it, content) : [];
    var g = guessOptions(it, content, rng);
    M.ui.clear(el);
    if (first) el.appendChild(U.caption('A new word. Guess its meaning first: nobody expects you to know it, and a guess helps it stick.'));
    var top = h('div.ex-top', h('div.mt-word', U.word(it, { cls: 'mt-lemma' })));
    if (parts.length) top.appendChild(h('p.mt-parts', h('span.label', 'Parts you know:'), parts.map(function (p) { return h('span.mt-part', h('b', { lang: 'ja' }, p.ch), p.en); })));
    top.appendChild(h('div.ex-plays', U.playBtn('▶ Hear it', function () { U.play(host, it.audio, null); }, { data: { act: 'hear' } })));
    el.appendChild(top);
    el.appendChild(U.ask(parts.length ? 'Which meaning fits the parts? Guess.' : 'Guess: what might it mean?'));
    var ch = M.ui.choice({ options: g.options, label: 'Possible meanings', onPick: function (i) {
      ch.lock(); ch.destroy();
      reveal(t, host, first, { idx: i, correct: i === g.answerIdx, text: g.options[i], parts: parts.length ? 1 : 0, n: g.options.length });
    } });
    el.appendChild(ch.el);
    M.exMeet._cur = { step: 'guess', answerIdx: g.answerIdx, options: g.options };
  }

  // (b) + (c) Reveal in the scene, then say it aloud.
  function reveal(t, host, first, gs) {
    var U = M.exu, h = M.ui.h, el = host.el, it = t.item, ctx = t.ctx || {}, content = host.content;
    var s = U.sent(content, ctx.sent), voice = ctx.voice || null;
    M.ui.clear(el);
    if (first) el.appendChild(U.caption('Here it is in a scene. Listen, read along, then say it aloud.'));
    var top = h('div.ex-top', h('div.mt-word', U.word(it, { cls: 'mt-lemma' }), h('div.mt-gloss', (it.gloss || []).slice(0, 2).join('; '))));
    if (s) top.appendChild(M.ui.scene({ ctx: ctx, content: content, sent: s, mark: it.id, furigana: 'show', en: true }).el);
    el.appendChild(top);
    var seq = 0;
    function playBoth() {
      var my = ++seq;
      U.play(host, it.audio, voice).then(function () {
        if (my !== seq || host.isDone() || !s) return;
        setTimeout(function () { if (my === seq && !host.isDone()) U.play(host, s.audio, voice); }, 250);
      });
    }
    var plays = h('div.ex-plays',
      U.playBtn('▶ Word', function () { seq++; U.play(host, it.audio, voice); }, { data: { act: 'word' } }),
      s ? U.playBtn('▶ Sentence', function () { seq++; U.play(host, s.audio, voice); }, { data: { act: 'sentence' } }) : null);
    var said = M.ui.button(h('span', 'I said it'), function () { seq++; selfLink(t, host, first, gs); }, { cls: 'primary big mt-say-btn', data: { act: 'said' } });
    el.appendChild(h('div.mt-act',
      h('p.mt-guessline', gs.correct ? '✓ Your guess was right.' : 'You guessed “' + gs.text + '”.'),
      h('p.mt-say', 'Say it aloud: ', M.ui.ja(it.kana)),
      plays, said));
    playBoth();
    U.focusSoon(said);
    M.exMeet._cur = { step: 'reveal' };
  }

  // (d) True for you? One tap, logged; then the trial is done.
  function selfLink(t, host, first, gs) {
    var U = M.exu, h = M.ui.h, el = host.el, it = t.item;
    var tpl = M.exSelf.pick(it);
    M.ui.clear(el);
    if (first) el.appendChild(U.caption('One more tap, for a reason: when you tie a new word to your own life, it stays in memory better. There is no right answer.'));
    el.appendChild(h('div.ex-top', h('div.mt-small', U.word(it, { cls: 'mt-small-ja' }), h('span.mt-small-en', (it.gloss || [])[0] || ''))));
    el.appendChild(h('p.mt-self-q', tpl.q));
    // why the question is asked, every time (fix round 3: "When did you last …?" puzzled a new player)
    if (!first) el.appendChild(h('p.label.mt-self-why', 'Asked because a word tied to your own life stays better. Any answer is fine.'));
    var done = false;
    function finish(i, ev) {
      if (done) return;
      done = true;
      U.logMeet(it.id, { g: gs.correct ? 1 : 0, gi: gs.idx, gn: gs.n, p: gs.parts, q: tpl.id, a: i });
      U.mark('meet-example');
      M.exMeet._cur = null;
      host.done({ correct: true, ev: ev, given: tpl.a[i] });
    }
    if (tpl.a.length === 1) {
      var b = M.ui.button(tpl.a[0], function (ev) { finish(0, ev); }, { cls: 'primary big', data: { act: 'self' } });
      el.appendChild(b);
      U.focusSoon(b);
    } else {
      var ch = M.ui.choice({ options: tpl.a, label: 'True for you?', onPick: function (i, ev) { ch.lock(); ch.mark(i, 'picked'); ch.destroy(); finish(i, ev); } });
      el.appendChild(ch.el);
    }
    M.exMeet._cur = { step: 'self', n: tpl.a.length };
  }

  M.exMeet = { knownParts: knownParts, guessOptions: guessOptions, _cur: null };
  M.ex.register('meet', { title: 'First meeting', tag: 'deep incidental encoding + context binding', render: render });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
