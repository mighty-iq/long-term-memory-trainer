// Twins: keeping similar memories apart. Two trial types (engine: src/engine/twins.js):
//   pair: a cue (a sound, romaji, a meaning or the written word) and two lookalike answers, one right.
//   osn : old / similar / new. A glyph or word in a stream: was this exact one shown earlier in the round (Old), is it a
//         lookalike of one that was (Similar), or neither (New)? Three buttons in fixed places; keys 1-3.
// The first Twins trial of any kind opens with a short intro (src/ex/twins/intro.js): a demo of each call, 4 practice
// trials, the scoring rule. A round may carry an answer window (no moving timer; the time-up is announced).
(function (M) { 'use strict';
  var MORE = ['.tw-cue { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; }',
    '.tw-cue .tw-kind { margin: 0; font-size: 13px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-3); }',
    '.tw-cue .stim-main { font-weight: 600; }',
    '.tw-osn .stim { min-height: 0; }',
    '.tw-win { margin: 0; text-align: center; font-size: 14px; color: var(--ink-2); }',
    '.tw-pos { margin: 0; text-align: center; font-size: 13px; color: var(--ink-3); }',
    '.trial .choice.n3 .opt { min-height: 64px; }',
    '.trial .choice.n3 .opt-text { font-size: 18px; font-weight: 600; }',
    '.tw-demo { display: flex; flex-direction: column; gap: 10px; }',
    '.tw-demo .opt.is-right { border-color: var(--tide-ink); box-shadow: inset 0 0 0 2px var(--tide-ink); }',
    '.tw-steps { margin: 0; font-size: 13px; color: var(--ink-3); text-align: center; }',
    '@media (orientation: landscape) and (max-height: 520px) { .trial .choice.n3 .opt { min-height: 48px; } .tw-cue .tw-kind { display: none; } }'].join('\n');
  if (M.exStyle && M.exStyle.more) M.exStyle.more('twins', MORE);

  var NAMES = { old: 'Old', similar: 'Similar', 'new': 'New' };

  // ---- cue and ask text ----
  function cueNode(t, host) {
    var h = M.ui.h, c = t.cue || {}, U = M.exu, item = t.item || {};
    var type = c.type;
    if (type === 'audio' && !(host.audio && host.audio.has && host.audio.has(c.audio))) { // no clip in this build: fall back to a written cue
      type = t.kind === 'kana' ? 'romaji' : 'jp';
      c = { type: type, text: t.kind === 'kana' ? item.romaji : item.kana };
    }
    var box = h('div.tw-cue');
    if (type === 'audio') {
      var b = M.ui.button('▶ Play', function () { U.play(host, c.audio, null); }, { cls: 'kn-hearbtn', aria: 'Play the sound again', data: { act: 'play' } });
      b.setAttribute('data-rt-ignore', '1');
      box.appendChild(b);
    } else if (type === 'romaji') {
      box.appendChild(h('p.tw-kind', 'Sound'));
      box.appendChild(M.ui.stim(c.text, { size: 'xl' }));
    } else if (type === 'gloss') {
      box.appendChild(h('p.tw-kind', 'Meaning'));
      box.appendChild(M.ui.stim(c.text, { size: 'l' }));
    } else {
      box.appendChild(M.ui.stim(c.lemma && c.lemma !== c.text ? c.lemma : c.text, { size: 'xl' }));
      if (c.lemma && c.lemma !== c.text) box.appendChild(h('p.tw-kind', c.text));
    }
    return { el: box, audio: type === 'audio' ? c.audio : null, type: type };
  }
  function askText(t, type) {
    var k = t.kind, g = (t.cue && t.cue.text) || '';
    if (k === 'kana') return type === 'audio' ? 'Which kana did you hear?' : 'Which kana is read “' + g + '”?';
    if (k === 'kanji') return 'Which kanji means “' + g + '”?';
    if (t.tfacet === 'form') return 'Which is the Japanese for “' + g + '”?';
    return type === 'audio' ? 'What does the word you hear mean?' : 'What does it mean?';
  }
  function twinDetail(t) {
    var b = t.twinItem; if (!b) return null;
    if (t.kind === 'kana') return 'Easily mixed up with: ' + b.ch + ' (' + b.romaji + ')';
    if (t.kind === 'kanji') return 'Easily mixed up with: ' + b.ch + ' (' + M.twins.glossOf('kanji', b) + ')';
    return 'Easily mixed up with: ' + b.kana + ' (' + M.twins.glossOf('word', b) + ')';
  }

  // pair(t, el, host, done): draws one pair trial into el. done({ correct, idx, given, ev, ctl })
  function drawPair(t, el, host, done) {
    var h = M.ui.h, top = h('div.ex-top'), cue = cueNode(t, host), fin = false;
    top.appendChild(cue.el);
    el.appendChild(top);
    el.appendChild(M.exu.ask(askText(t, cue.type)));
    var ch = M.ui.choice({ options: t.options, label: 'Two answers that are easy to mix up', onPick: function (i, ev) {
      if (fin) return; fin = true; ch.lock(); done({ correct: i === t.answerIdx, idx: i, given: t.options[i], ev: ev, ctl: ch });
    }, idk: true, onIdk: function (ev) { if (fin) return; fin = true; ch.lock(); done(M.ui.idkResult({ idx: -1, ev: ev, ctl: ch })); } });
    M.exu.longOpts(ch.el, t.options);
    el.appendChild(ch.el);
    if (cue.audio) M.exu.play(host, cue.audio, null);
    return ch;
  }

  // osn(t, el, host, done): the stream trial; optional answer window
  function drawOsn(t, el, host, done) {
    var h = M.ui.h, top = h('div.ex-top.tw-osn'), fin = false, timer = null, clk = null;
    var size = t.kind === 'word' && Array.from(t.label || '').length > 4 ? 'l' : 'xl';
    top.appendChild(M.ui.stim(t.label, { size: size }));
    if (t.pos && t.of) top.appendChild(h('p.tw-pos', t.pos + ' of ' + t.of));
    el.appendChild(top);
    el.appendChild(M.exu.ask('Seen before (Old), easily confused with one seen (Similar), or neither (New)?'));
    var ch = M.ui.choice({ options: M.twins.OSN, label: 'Old, similar or new', onPick: function (i, ev) {
      if (fin) return; fin = true; clearTimeout(timer); if (clk) clk.stop(); ch.lock();
      done({ correct: M.twins.OSN[i].toLowerCase() === t.answer, idx: i, given: M.twins.OSN[i], ev: ev, ctl: ch });
    } });
    el.appendChild(ch.el);
    if (t.deadline) {
      clk = M.exu.clockBar(t.deadline); el.appendChild(clk.el);
      timer = setTimeout(function () {
        if (fin || host.isDone()) return; fin = true; clk.stop(); ch.lock();
        done({ correct: false, idx: -1, given: '(time was up)', timeout: true, ev: null, ctl: ch });
      }, t.deadline);
    }
    return ch;
  }
  function osnDetail(t) {
    if (t.answer === 'old') return 'Same one, shown ' + (t.lag + 1) + ' trial' + (t.lag ? 's' : '') + ' ago.';
    if (t.answer === 'similar') return (t.refLabel || 'A similar one') + ' was shown ' + (t.lag + 1) + ' items ago; this one is easily mixed up with it.';
    return 'Not shown before, and nothing easily mixed up with it either.';
  }

  function draw(t, el, host, done) { return t.tw === 'osn' ? drawOsn(t, el, host, done) : drawPair(t, el, host, done); }

  // the kind of question changes inside one round (cue and answer vs old / similar / new): say so on the first of the new kind
  var lastKind = { tw: null, at: 0 };
  function switchNote(t, host) {
    var now = Date.now(), changed = lastKind.tw && lastKind.tw !== t.tw && now - lastKind.at < 180000;
    lastKind = { tw: t.tw, at: now };
    if (!changed) return;
    var msg = t.tw === 'pair' ? 'New question type: pick the answer that fits the cue.' : 'New question type: Old, Similar or New.';
    host.el.insertBefore(M.ui.h('p.label.tw-switch', { role: 'note', data: { note: 'switch' } }, msg), host.el.firstChild);
  }
  function render(t, host) {
    var go = function () {
      draw(t, host.el, host, function (res) {
        host.el.classList.add('ex-answered');
        // a call names the answer as the answer ("It was: Similar"), so after a miss it never reads as an echo of the tap
        var show = { answer: t.tw === 'osn' ? (res.correct ? NAMES[t.answer] : 'It was: ' + NAMES[t.answer]) : t.answer, detail: t.tw === 'osn' ? osnDetail(t) : twinDetail(t) };
        if (res.timeout) show.detail = 'Time was up. ' + show.detail;
        host.done(res.idk ? M.ui.idkResult({ ev: res.ev, show: show }) : { correct: res.correct, given: res.given, ev: res.ev, show: show });
        if (t.tw === 'pair' && t.item && t.item.audio && t.kind !== 'kanji' && (t.cue || {}).type !== 'audio') M.exu.play(host, t.item.audio, null);
      });
    };
    if (!M.exu.seen('twins-intro') && M.exTwins && M.exTwins.intro) { M.exTwins.intro(host, function () { M.ui.clear(host.el); go(); host.restamp(); }); return; }
    go();
    switchNote(t, host);
  }

  // After an error: a pair shows the right answer to tap once; a stream call shows the two glyphs together.
  function reproduce(t, env, done) {
    var h = M.ui.h, el = env.el;
    if (t.tw === 'pair') { M.ex.reproduce(t, el, { content: env.content, rng: env.rng, touch: M.exu.touch(), onDone: done }); return; }
    var box = h('div.repro', h('p.repro-ask', t.answer === 'similar' ? 'Look at the two together, then continue.' : 'Look at it once more, then continue.'));
    var row = h('div.tw-cue', M.ui.stim((t.refLabel ? t.refLabel + '  ≈  ' : '') + t.label, { size: 'l' }));
    box.appendChild(row);
    var b = M.ui.button('Continue', function () { box.classList.add('done'); done(); }, { cls: 'primary big', data: { act: 'repro-go' } });
    box.appendChild(b); el.appendChild(box);
    M.exu.focusSoon(b);
  }

  M.exTwins = M.exTwins || {};
  M.exTwins.draw = draw; M.exTwins.drawPair = drawPair; M.exTwins.drawOsn = drawOsn; M.exTwins.cueNode = cueNode; M.exTwins.askText = askText;
  M.exTwins.osnDetail = osnDetail; M.exTwins.twinDetail = twinDetail; M.exTwins.NAMES = NAMES;
  M.ex.register('twins', { title: 'Twins', tag: 'keeping similar memories apart (pattern separation)', render: render, reproduce: reproduce });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
