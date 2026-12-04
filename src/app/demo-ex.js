// Demo exercise for the shell's browser tests only (not in the manifest): renders any half-1 trial with the shell's
// components, so the runner, host, feedback and reproduce step can be checked end to end before the real
// exercises exist. Registers under 'demo', and under 'kana', 'meet' and 'recall' only where those are missing.
(function (M) { 'use strict';
  function check(t, v) {
    if (t.check && M.match && M.match.check) { try { return M.match.check(v, t.check.target, t.check.kind, t.check.opts); } catch (e) { /* fall back */ } }
    return { ok: String(v).trim().toLowerCase() === String(t.answer).trim().toLowerCase(), near: false, diag: null };
  }
  function render(t, host) {
    var ui = host.ui, h = ui.h, el = host.el, it = t.item || {};
    var top = h('div.ex-top');
    el.appendChild(top);
    var kana = t.facet === 'kana';
    if (t.fmt === 'study') {
      top.appendChild(ui.stim(kana ? it.ch : (it.lemma || it.kana), { sub: kana ? it.romaji : it.kana, size: kana ? 'xl' : 'l' }));
      if (!kana && t.ctx && t.ctx.sent) top.appendChild(ui.scene({ ctx: t.ctx, content: host.content, mark: it.id, en: true }).el);
      el.appendChild(h('p.ex-ask', kana ? 'New kana' : 'New word: ' + (it.gloss ? it.gloss[0] : '')));
      el.appendChild(ui.button('Got it', function (ev) { host.done({ correct: true, ev: ev }); }, { cls: 'primary big', data: { demo: 'study' } }));
      return;
    }
    var show = t.prompt && t.prompt.show;
    if (show === 'audio') {
      var play = ui.button('▶ Play', function () { host.audio.play(t.ctx && t.ctx.sent ? t.ctx.sent : (it.audio || it.id)); }, { cls: 'big' });
      play.setAttribute('data-rt-ignore', '1');
      top.appendChild(play);
    } else if (show === 'en') top.appendChild(ui.stim((it.gloss || [t.answer])[0], { size: 'l' }));
    else if (kana) top.appendChild(ui.stim(it.ch));
    else if (t.ctx && t.ctx.sent) top.appendChild(ui.scene({ ctx: t.ctx, content: host.content, mark: it.id, furigana: 'tap', onReading: function () { host.hint(); } }).el);
    else top.appendChild(ui.stim(it.lemma || it.kana));
    var finish = function (v, ev) { var r = check(t, v); host.done({ correct: !!r.ok, near: !!r.near, diag: r.diag, given: v, ev: ev }); };
    if (Array.isArray(t.options)) {
      var ch = ui.choice({ options: t.options, onPick: function (i, ev) { ch.lock(); host.done({ correct: i === t.answerIdx, given: t.options[i], ev: ev }); } });
      el.appendChild(ch.el);
    } else if (t.fmt === 'tiles') {
      var tl = ui.tiles({ answer: t.answer, tiles: t.tiles, content: host.content, rng: host.rng, onSubmit: function (v, ev) { tl.lock(); finish(v, ev); } });
      el.appendChild(tl.el);
    } else {
      var kanaMode = (t.check && t.check.kind === 'kana') || ui.isJa(t.answer);
      var kata = /[ァ-ヺ]/.test(String(t.answer) + (t.check && typeof t.check.target === 'string' ? t.check.target : ''));
      var rm = ui.romaji({ mode: kanaMode ? 'kana' : 'text', katakana: kata, onSubmit: function (v, raw, ev) { rm.lock(); finish(v, ev); } });
      el.appendChild(rm.el);
      setTimeout(function () { rm.focus(); }, 0);
    }
  }
  var def = { title: 'Demo', tag: 'test only', render: render };
  M.ex.register('demo', def);
  ['kana', 'meet', 'recall'].forEach(function (id) { if (!M.ex.get(id)) M.ex.register(id, { title: 'Demo ' + id, tag: 'test only', render: render }); });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
