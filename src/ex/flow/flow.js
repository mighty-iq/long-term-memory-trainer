// Flow: speed on secure material (engine: src/engine/flow.js). Three trial kinds, all four-way choices:
//   kana: the kana -> its sound (romaji)      form: a verb or adjective and a named form -> its surface
//   particle: a sentence with a gap -> the particle (the English line is shown)
// The first 3 trials of a round are untimed. After that the clock runs only while accuracy over the last 8 answers is 85% or more:
// the window (the player's own median time x a multiplier) is written on screen, nothing moves, and time-up counts as a miss.
(function (M) { 'use strict';
  var MORE = ['.fl-sent { font-size: clamp(20px, 5.6vw, 28px); line-height: 1.9; text-align: center; margin: 0; }',
    '.fl-sent .fl-gap { display: inline-block; min-width: 1.6em; border-bottom: 2px solid var(--ink); margin: 0 2px; }',
    '.fl-en { margin: 0; text-align: center; font-size: 15px; color: var(--ink-2); }',
    '.fl-form { display: flex; flex-direction: column; align-items: center; gap: 2px; text-align: center; }',
    '.fl-form .fl-lemma { font-size: clamp(30px, 9vw, 42px); font-weight: 600; line-height: 1.3; }',
    '.fl-form .fl-lemma ruby rt { font-size: 0.4em; }',
    '.fl-win { margin: 0; text-align: center; font-size: 14px; color: var(--ink-2); }',
    '.fl-tag { margin: 0; text-align: center; font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--tide-ink); }',
    '.fl-card { display: flex; flex-direction: column; gap: 10px; }',
    '.fl-card p { margin: 0; }',
    '@media (orientation: landscape) and (max-height: 520px) { .fl-sent { font-size: 20px; line-height: 1.6; } .fl-form .fl-lemma { font-size: 28px; } .fl-card p { font-size: 14px; } .fl-tag { display: none; } .trial > .fl-card { grid-column: 1 / -1; } }'].join('\n');
  if (M.exStyle && M.exStyle.more) M.exStyle.more('flow', MORE);

  var TITLE = { kana: 'Kana reading', form: 'Forms', particle: 'Particles' };

  function sentNode(t, content) {
    var h = M.ui.h, s = M.exu.sent(content, t.sent), box = h('p.fl-sent', { lang: 'ja' });
    if (!s) return box;
    s.parts.forEach(function (p, i) {
      if (i === t.blank) { box.appendChild(h('span.fl-gap', { 'aria-label': 'gap' }, '　')); return; }
      if (p.r && p.t) box.appendChild(h('ruby', p.t, h('rp', '('), h('rt', p.r), h('rp', ')')));
      else box.appendChild(document.createTextNode(p.t));
    });
    return box;
  }

  function draw(t, el, host, done) {
    var h = M.ui.h, top = h('div.ex-top'), fin = false, timer = null, ask, clk = null;
    if (t.fl === 'kana') { top.appendChild(M.ui.stim(t.cue.jp, { size: 'xl' })); ask = M.exu.ask('Which sound is it?'); }
    else if (t.fl === 'form') {
      var lemma = t.cue.lemma && t.cue.lemma !== t.cue.kana ? M.exu.word({ lemma: t.cue.lemma, kana: t.cue.kana }, { cls: 'fl-lemma' }) : h('span.fl-lemma', { lang: 'ja' }, t.cue.kana);
      top.appendChild(h('div.fl-form', lemma, h('p.fl-en', t.cue.gloss)));
      ask = h('p.ex-ask', 'Which is the ', h('b', /form$/.test(t.cue.formName) ? t.cue.formName : t.cue.formName + ' form'), '?');
    } else {
      var sn = sentNode(t, host.content), s = M.exu.sent(host.content, t.sent);
      top.appendChild(sn); if (s && s.en) top.appendChild(h('p.fl-en', s.en));
      ask = M.exu.ask('Which particle fits the gap?');
    }
    el.appendChild(top); el.appendChild(ask);
    var ch = M.ui.choice({ options: t.options, label: 'Answer options', onPick: function (i, ev) {
      if (fin) return; fin = true; clearTimeout(timer); if (clk) clk.stop(); ch.lock();
      done({ correct: i === t.answerIdx, idx: i, given: t.options[i], ev: ev, ctl: ch });
    }, idk: true, onIdk: function (ev) {
      if (fin) return; fin = true; clearTimeout(timer); if (clk) clk.stop(); ch.lock();
      done(M.ui.idkResult({ idx: -1, ev: ev, ctl: ch }));
    } });
    M.exu.longOpts(ch.el, t.options);
    el.appendChild(ch.el);
    if (t.deadline) {
      clk = M.exu.clockBar(t.deadline); el.appendChild(clk.el);
      timer = setTimeout(function () { if (fin || host.isDone()) return; fin = true; clk.stop(); ch.lock(); done({ correct: false, idx: -1, given: '(time was up)', timeout: true, ev: null, ctl: ch }); }, t.deadline);
    } else if (t.phase !== 'warm') el.appendChild(h('p.fl-win', 'No clock yet: accuracy first.'));
    else el.appendChild(h('p.fl-win', 'Warm-up ' + t.pos + ' of 3: untimed.'));
    return ch;
  }

  function card(host, onDone) {
    var h = M.ui.h, el = host.el, U = M.exu, S = M.flow;
    M.ui.clear(el); el.classList.add('is-prac');
    var go = M.ui.button('Start the round', function () { U.mark('flow-intro'); el.classList.remove('is-prac'); onDone(); }, { cls: 'primary big', data: { prac: 'continue' } });
    el.appendChild(h('div.fl-card', h('p.ex-prac-tag.label', 'Flow · how it works'),
      h('p', 'Flow trains speed on things you already know well: kana, verb forms and particles. ' + (M.plain && M.plain.span && M.plain.span('flow') ? 'A round takes ' + M.plain.span('flow') + ', once in a while.' : 'It is a short round, once in a while.')),
      h('p', 'The first 3 answers are untimed. When you are right ' + Math.round(S.params.gate * 100) + '% or more over your last ' + S.params.gateWin + ' answers, a clock appears, set from your own usual time. A bar shows how much time is left, and a tap after time is up counts as a miss.'),
      h('p', 'Below ' + Math.round(S.params.gate * 100) + '% there is no clock: accuracy comes first. Machi tells you whenever the clock changes and why.'), go));
    U.focusSoon(go);
  }

  function formDetail(t, content) {
    var f = (content.forms || {})[t.itemId]; if (!f) return null;
    var jp = f[t.cue.form] && f[t.cue.form].jp;
    return t.cue.formName + (jp && f.dict ? ': ' + f.dict.jp + ' → ' + jp : '');
  }
  function render(t, host) {
    var go = function () {
      draw(t, host.el, host, function (res) {
        host.el.classList.add('ex-answered');
        var show = { answer: t.answer };
        if (t.fl === 'form') { show.detail = formDetail(t, host.content); }
        else if (t.fl === 'particle') { show.detail = 'The particle in this sentence is ' + t.answer + '.'; }
        if (res.timeout) show.detail = 'Time was up. ' + (show.detail || '');
        host.done(res.idk ? M.ui.idkResult({ ev: res.ev, show: show }) : { correct: res.correct, given: res.given, ev: res.ev, show: show });
      });
    };
    if (!M.exu.seen('flow-intro')) { card(host, function () { M.ui.clear(host.el); go(); host.restamp(); }); return; }
    go();
  }
  M.exFlow = { draw: draw, card: card, TITLE: TITLE };
  M.ex.register('flow', { title: 'Flow', tag: 'automatization: speed with accuracy on secure items', render: render });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
