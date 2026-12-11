// Ear exercise screen (engine: src/engine/ear.js). Two step kinds:
//   identify: a clip plays; tap which of two it was (kana, or the meaning for pitch pairs). The clip is played in one of several
//             voices/speeds on purpose (variability is what makes this kind of training carry over).
//   say: no microphone. The word is shown with a replay button; say it aloud, then tell Machi whether it sounded like the clip.
// A first-time card and two unscored practice trials come first (flag ex:ear-intro). Nothing moves while a clip plays.
(function (M) { 'use strict';
  var MORE = ['.ea-play { display: flex; justify-content: center; margin: 4px 0; }',
    '.ea-play button { min-width: 140px; min-height: 64px; font-size: 22px; }',
    '.ea-word { font-size: clamp(30px, 9vw, 44px); text-align: center; margin: 0; font-weight: 600; line-height: 1.3; }',
    '.ea-en { margin: 0; text-align: center; font-size: 15px; color: var(--ink-2); }',
    '.ea-tag { margin: 0; text-align: center; font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--tide-ink); }',
    '.ea-tip { margin: 0; text-align: center; font-size: 15px; color: var(--ink-2); }',
    '.ea-say { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }',
    '.ea-card { display: flex; flex-direction: column; gap: 10px; }',
    '.ea-card p { margin: 0; }',
    '@media (orientation: landscape) and (max-height: 520px) { .ea-word { font-size: 28px; } .ea-play button { min-height: 48px; } .ea-tag, .ea-tip { display: none; } .ea-card p { font-size: 14px; } .trial > .ea-card { grid-column: 1 / -1; } }'].join('\n');
  if (M.exStyle && M.exStyle.more) M.exStyle.more('ear', MORE);

  function playClip(host, t) { return host.audio.play(t.key, { rate: t.rate && t.rate !== 1 ? t.rate : 1 }); }

  function drawIdentify(t, el, host, done) {
    var h = M.ui.h, fin = false, U = M.exu;
    var top = h('div.ex-top');
    top.appendChild(h('p.ea-tag', M.ear.TYPE_NAME[t.type]));
    var pb = U.playBtn('▶ Hear it', function () { playClip(host, t); }, { cls: 'big', data: { act: 'hear' }, aria: 'Hear the clip again' });
    top.appendChild(h('div.ea-play', pb));
    el.appendChild(top);
    el.appendChild(U.ask(t.type === 'pitch' ? 'Which word did you hear?' : 'Which did you hear?'));
    var ch = M.ui.choice({ options: t.options, label: 'Answer options', onPick: function (i, ev) {
      if (fin) return; fin = true; ch.lock();
      done({ correct: i === t.answerIdx, idx: i, given: t.options[i], ev: ev, ctl: ch });
    }, idk: true, onIdk: function (ev) { if (fin) return; fin = true; ch.lock(); done(M.ui.idkResult({ idx: -1, ev: ev, ctl: ch })); } });
    M.exu.longOpts(ch.el, t.options);
    el.appendChild(ch.el);
    setTimeout(function () { if (!host.isDone || !host.isDone()) playClip(host, t); }, 120);
    return ch;
  }

  // The hint must describe the target's own member of the contrast: the short member gets a short-member hint.
  function count(s, re) { return (String(s || '').match(re) || []).length; }
  function tipFor(t) {
    var a = (t.heard && t.heard.kana) || '', b = (t.other && t.other.kana) || '', T = M.ear.TIP;
    if (t.type === 'long') {
      var longer = Array.from(a).length > Array.from(b).length;
      return Array.from(a).length === Array.from(b).length ? T.long : longer ? T.long : 'This one is short: one beat, no stretch. The other word holds its vowel for two beats.';
    }
    if (t.type === 'sokuon') {
      var hasA = count(a, /[っッ]/g) > count(b, /[っッ]/g);
      return count(a, /[っッ]/g) === count(b, /[っッ]/g) ? T.sokuon : hasA ? T.sokuon : 'No silent beat here: the consonant follows straight on. The other word has a small っ.';
    }
    if (t.type === 'n') {
      var na = count(a, /[んン]/g), nb = count(b, /[んン]/g);
      return na === nb ? T.n : na > nb ? T.n : 'No extra ん beat here. The other word has one.';
    }
    return t.tip;
  }

  function drawSay(t, el, host, done) {
    var h = M.ui.h, U = M.exu, fin = false;
    var top = h('div.ex-top');
    top.appendChild(h('p.ea-tag', 'Say it aloud'));
    top.appendChild(h('p.ea-word', { lang: 'ja' }, t.word.kana));
    top.appendChild(h('p.ea-en', t.word.en));
    top.appendChild(h('div.ea-play', U.playBtn('▶ Hear it', function () { host.audio.play(t.key, {}); }, { cls: 'big', data: { act: 'hear' }, aria: 'Hear the clip again' })));
    top.appendChild(h('p.ea-tip', tipFor(t)));
    el.appendChild(top);
    el.appendChild(U.ask('Say it out loud, then compare with the clip. Did yours sound like it?'));
    function fin_(ok) { if (fin) return; fin = true; done({ correct: ok, given: ok ? 'matched' : 'not yet' }); }
    var box = h('div.ea-say');
    box.appendChild(M.ui.button('Sounded like it', function () { fin_(true); }, { cls: 'primary big', data: { say: 'yes' } }));
    box.appendChild(M.ui.button('Not yet', function () { fin_(false); }, { cls: 'big', data: { say: 'no' } }));
    el.appendChild(box);
  }

  function card(host, onDone) {
    var h = M.ui.h, el = host.el, U = M.exu, content = host.content;
    M.ui.clear(el); el.classList.add('is-prac');
    // two practice pairs from the first long-vowel pairs that have clips
    var pr = (content.ear || []).filter(function (e) { return e.type === 'long' && host.audio.has(e.a.audio) && host.audio.has(e.b.audio); }).slice(0, 2);
    var left = pr.length, idx = 0;
    var go = M.ui.button(pr.length ? 'Try two' : 'Start', function () { if (pr.length) practice(0); else finish(); }, { cls: 'primary big', data: { prac: 'continue' } });
    function finish() { U.mark('ear-intro'); el.classList.remove('is-prac'); onDone(); }
    el.appendChild(h('div.ea-card', h('p.ex-prac-tag.label', 'Ear · how it works'),
      h('p', 'Ear trains your hearing for the sounds Japanese cares about: long vowels, small っ, ん and pitch. You hear one word of a close pair and tap which it was.' + (M.plain && M.plain.span && M.plain.span('ear') ? ' A round takes ' + M.plain.span('ear') + '.' : '')),
      h('p', 'Clips come in different speeds, so you learn the sound itself and not one recording. After some answers you say the word aloud and judge whether it matched. Machi tells you whenever it changes speed and why.'), go));
    U.focusSoon(go);
    function practice(i) {
      if (i >= pr.length) { rule(); return; }
      var e = pr[i], plays = i % 2 ? 'b' : 'a', m = e[plays], o = e[plays === 'a' ? 'b' : 'a'];
      var t = { type: 'long', key: m.audio, rate: 1, options: i % 2 ? [o.kana, m.kana] : [m.kana, o.kana], answerIdx: i % 2 ? 1 : 0 };
      M.ui.clear(el); el.classList.add('is-prac');
      el.setAttribute('data-prac-ans', String(t.answerIdx));
      el.appendChild(h('div.ex-prac-head', h('p.ex-prac-tag.label', 'Practice ' + (i + 1) + ' of ' + pr.length + ' · this one does not count'), U.caption('Press play and tap the word you heard.')));
      var tmp = Object.assign({}, host, { isDone: function () { return false; } });
      var scratch = h('div');
      drawIdentify(t, scratch, tmp, function (res) {
        if (res.ctl && res.ctl.mark) { if (!res.correct && res.idx >= 0) res.ctl.mark(res.idx, 'wrong'); res.ctl.mark(t.answerIdx, 'right'); }
        var box = h('div.ex-prac-end', { role: 'status' }, h('p.ex-prac-verdict', (res.correct ? '✓ Yes. ' : res.idk ? 'Here it is. ' : 'Not that one. ') + 'It was ' + m.kana + ' (' + m.en + ').'));
        var nb = M.ui.button(i === pr.length - 1 ? 'Continue' : 'Next practice', function () { practice(i + 1); }, { cls: 'primary big', data: { prac: 'continue' } });
        box.appendChild(nb); el.appendChild(box); U.focusSoon(nb);
      });
      Array.prototype.slice.call(scratch.children).forEach(function (c) { el.appendChild(c); });
    }
    function rule() {
      M.ui.clear(el); el.classList.add('is-prac'); el.removeAttribute('data-prac-ans');
      var nb = M.ui.button('Start', finish, { cls: 'primary big', data: { prac: 'continue' } });
      el.appendChild(h('div.ea-card', h('p.ex-prac-tag.label', 'Ear · ready'),
        h('p', 'From here on answers count. Clips get faster and more varied when you are right more than ' + Math.round(M.ear.params.hi * 100) + '% of the time, and slower when you are below ' + Math.round(M.ear.params.lo * 100) + '%.'), nb));
      U.focusSoon(nb);
    }
  }

  function render(t, host) {
    var go = function () {
      if (t.ea === 'say') { drawSay(t, host.el, host, function (res) { host.el.classList.add('ex-answered'); host.done({ correct: res.correct, given: res.given, skipFeedback: true }); }); return; }
      drawIdentify(t, host.el, host, function (res) {
        host.el.classList.add('ex-answered');
        var show = { answer: t.answer, sub: t.heard.kana + ' (' + t.heard.en + ') — the other was ' + t.other.kana + ' (' + t.other.en + ')', detail: tipFor(t) };
        host.done(res.idk ? M.ui.idkResult({ ev: res.ev, show: show }) : { correct: res.correct, given: res.given, ev: res.ev, show: show });
      });
    };
    if (t.ea !== 'say' && !M.exu.seen('ear-intro')) { card(host, function () { M.ui.clear(host.el); go(); host.restamp(); }); return; }
    go();
  }
  M.exEar = { drawIdentify: drawIdentify, drawSay: drawSay, card: card };
  M.ex.register('ear', { title: 'Ear', tag: 'perceptual training: high-variability sound contrasts', render: render });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
