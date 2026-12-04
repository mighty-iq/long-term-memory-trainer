// Recall prompts by facet, with Scene shift (PLAN §3): the trial's context decides the carrier. The word alone or
// inside its context sentence or story line (target marked, or blanked for production; other words plain), Gothic or Mincho, the
// place backdrop and the person when the context has them, and the voice ('@hi' variant, rate) whenever audio plays.
//   mean: Japanese → meaning · form: meaning → Japanese · listen: audio → meaning (or what you hear) · read: kanji → reading
(function (M) { 'use strict';
  // The word as one large stimulus, its reading per the furigana mode ('show' | 'tap' | 'hide').
  function wordStim(it, mode, mincho, onReading) {
    var U = M.exu, h = M.ui.h;
    var w = U.word(it, { cls: 'stim-main', furigana: mode === 'hide' ? 'hide' : 'show' });
    if (mode === 'tap') Array.prototype.forEach.call(w.querySelectorAll('ruby'), function (r) {
      r.classList.add('rt-tap'); r.setAttribute('role', 'button'); r.setAttribute('tabindex', '0'); r.setAttribute('aria-label', 'Show reading');
      r.setAttribute('data-rt-ignore', '1');
      var show = function (ev) {
        if (ev.type === 'keydown' && ev.key !== 'Enter' && ev.key !== ' ') return;
        ev.preventDefault();
        if (!r.classList.contains('rt-on')) { r.classList.add('rt-on'); if (onReading) onReading(); }
      };
      r.addEventListener('click', show); r.addEventListener('keydown', show);
    });
    return h('div.stim.stim-l' + (mincho ? '.mincho' : ''), w);
  }
  function backdrop(ctx, content) {
    if (!ctx || !(ctx.place || ctx.who)) return null;
    return M.ui.scene({ ctx: ctx, content: content, noSentence: true }).el;
  }
  // The scene's place label would give the answer away when the target word names that place (駅 at the station):
  // hidden until the answer, except in reading trials (the label shows no reading).
  function placeIsTarget(ctx, content, it) {
    var pl = (content.places || []).filter(function (p) { return p.id === ctx.place; })[0];
    if (!pl || !it) return false;
    var en = M.match && M.match.normEn ? M.match.normEn : function (x) { return String(x).toLowerCase(); };
    return pl.jp === it.lemma || pl.kana === it.kana || (it.gloss || []).some(function (g) { return en(g) === en(pl.en); });
  }
  function mask(els, t, content) {
    var hidden = [];
    if (t.facet === 'read' || !placeIsTarget(t.ctx || {}, content, t.item)) return hidden;
    els.forEach(function (el) {
      var lab = el && el.querySelector && el.querySelector('.scene-place');
      if (lab) { lab.classList.add('hidden'); hidden.push(lab); }
    });
    return hidden;
  }
  function typedKind(t) { return t.check && t.check.kind === 'meaning' ? 'meaning' : 'kana'; }
  function isChoice(t) { return /^choice/.test(t.fmt) && Array.isArray(t.options) && t.options.length > 1; }

  // prompt(t, env) → { top, ask, scene }. env: { content, play(key, voice), hint(), autoplay }
  function prompt(t, env) {
    var U = M.exu, h = M.ui.h, it = t.item, ctx = t.ctx || {}, content = env.content;
    // ctx.sent is a sentence id or a story line id ('sl:…', a frame from a story the player has read: contexts.sentence)
    var s = U.sent(content, ctx.sent) || (M.contexts && M.contexts.sentence ? M.contexts.sentence(content, ctx.sent) : null), mincho = ctx.font === 'mincho', voice = ctx.voice || null;
    var top = h('div.ex-top'), sc = null, ask;
    var gloss = (it.gloss || [])[0] || '';
    if (t.facet === 'listen') {
      var b = M.ui.button('▶ Play', function () { env.play(it.audio, voice); }, { cls: 'kn-hearbtn', aria: 'Play the word again', data: { act: 'play' } });
      b.setAttribute('data-rt-ignore', '1');
      var box = h('div.rc-listen', b), bd = backdrop(ctx, content);
      if (bd) box.appendChild(bd);
      top.appendChild(box);
      ask = isChoice(t) || typedKind(t) === 'meaning' ? 'What does the word you hear mean?' : 'Type what you hear, in romaji.';
      if (env.autoplay !== false) env.play(it.audio, voice);
    } else if (t.facet === 'form') {
      if (s) {
        sc = M.ui.scene({ ctx: ctx, content: content, sent: s, blank: it.id, furigana: U.furigana(t), en: true, onReading: env.hint });
        top.appendChild(sc.el);
        ask = [isChoice(t) ? 'Which word fits the gap? ' : 'Fill the gap: ', h('b', '“' + gloss + '”')];
      } else {
        var bd2 = backdrop(ctx, content);
        if (bd2) top.appendChild(bd2);
        top.appendChild(h('p.rc-cue', gloss));
        ask = isChoice(t) ? 'Which is the Japanese?' : 'Say it in Japanese.';
      }
    } else {
      var fmode = t.facet === 'read' ? 'hide' : U.readMode(it.id);
      if (s) {
        sc = M.ui.scene({ ctx: ctx, content: content, sent: s, mark: it.id, furigana: U.furigana(t), en: false, onReading: env.hint });
        top.appendChild(sc.el);
      } else {
        var alone = h('div.rc-alone'), bd3 = backdrop(ctx, content);
        if (bd3) alone.appendChild(bd3);
        alone.appendChild(wordStim(it, fmode, mincho, env.hint));
        top.appendChild(alone);
      }
      if (t.facet === 'read') ask = s ? 'How is the marked word read?' : 'How is it read?';
      else ask = s ? 'What does the marked word mean?' : 'What does it mean?';
    }
    var masked = mask([top], t, content);
    return { top: top, ask: ask, scene: sc, sent: s, unmask: function () { masked.forEach(function (l) { l.classList.remove('hidden'); }); } };
  }

  M.exRecall = M.exRecall || {};
  M.exRecall.prompt = prompt;
  M.exRecall.wordStim = wordStim;
  M.exRecall.isChoice = isChoice;
  M.exRecall.typedKind = typedKind;
  M.exRecall.placeIsTarget = placeIsTarget;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
