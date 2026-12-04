// Probe blocks, part A: N2 (study cards, typed recall, recognition) and M1 (learning under the latency schedule, the
// next-day test). Each block is one runner trial that steps through its items itself, times them with unpaused time
// only, and hands every answer back at the end (M.pbDraw.finish). M.pbBlocks._cur describes the visible item (tests).
(function (M) { 'use strict';
  var D = function () { return M.pbDraw; };
  var B = M.pbBlocks = M.pbBlocks || {};
  function setCur(o) { B._cur = o; }
  // a Japanese probe word: kana large, romaji under it, the written form when it differs (kanji or katakana)
  function jword(w) {
    var h = M.ui.h;
    return h('div.pb-word', h('div.pb-kana', { lang: 'ja' }, w.kana), h('div.pb-roma', w.roma), w.jp && w.jp !== w.kana ? h('div.pb-jp', { lang: 'ja' }, w.jp) : null);
  }
  function play(host, w) { if (w && w.audio && host.audio && host.audio.has && host.audio.has(w.audio)) host.audio.play(w.audio, {}).catch(function () {}); }
  function hear(host, w) { if (!(w && w.audio && host.audio && host.audio.has && host.audio.has(w.audio))) return null; var b = M.exu.playBtn('▶ Hear it', function () { play(host, w); }, { cls: 'pb-hear' }); return b; }
  function prog(label) { return M.ui.h('p.label.pb-prog.num', { 'aria-live': 'off' }, label); }

  // N2 study: three passes over the twelve words, 3 s a card of unpaused time, the clip on each card
  B['n2-study'] = function (t, host) {
    var h = M.ui.h, el = host.el, seq = t.seq, i = -1, shownAt = 0;
    var pg = prog(''), card = h('div.pb-card'), top = h('div.ex-top', pg, card);
    el.appendChild(top);
    el.appendChild(h('p.label.pb-note', 'Just read and listen. These words will not come up in training.'));
    var tk = D().ticker(function (ms) { if (ms - shownAt >= t.cardMs) show(ms); }, 100);
    function show(ms) {
      i++; shownAt = ms;
      if (i >= seq.length) { tk.stop(); setCur(null); D().finish(t, host, { shown: seq.length, ms: Math.round(ms), paused: tk.pauses }); return; }
      var w = t.words[seq[i]];
      pg.textContent = 'Card ' + (i + 1) + ' of ' + seq.length;
      M.ui.clear(card);
      card.appendChild(jword(w)); card.appendChild(h('p.pb-mean', w.gloss));
      setCur({ step: 'n2-study', i: i, n: seq.length });
      play(host, w);
    }
    show(0);
  };

  // N2 typed recall: the word (and its clip) → type what it means, or "Don't know"
  B['n2-recall'] = function (t, host) {
    var h = M.ui.h, el = host.el, k = 0, r = [], tk = D().ticker(function () {}, 200), ck = D().clock(tk);
    var pg = prog(''), cue = h('div.pb-card'), top = h('div.ex-top', pg, cue), ans = h('div.pb-ans');
    el.appendChild(top); el.appendChild(ans);
    function next() {
      if (k >= t.order.length) { tk.stop(); setCur(null); D().finish(t, host, { r: r }); return; }
      var w = t.words[t.order[k]];
      pg.textContent = 'Word ' + (k + 1) + ' of ' + t.order.length + ' · what does it mean?';
      M.ui.clear(cue); cue.appendChild(jword(w)); var hb = hear(host, w); if (hb) cue.appendChild(hb);
      M.ui.clear(ans);
      var input = M.ui.romaji({ mode: 'text', label: 'Type the meaning in English', placeholder: 'type the meaning', onSubmit: function (v, raw, ev) { done(String(raw || v || '').trim().slice(0, 40), ev); } });
      var ok = input.el.querySelector('.rmj-ok'); if (ok) ok.textContent = 'Next'; // nothing is checked during a probe
      ans.appendChild(input.el);
      ans.appendChild(M.ui.button('Don’t know', function (ev) { done('', ev); }, { cls: 'quiet small', data: { act: 'dunno' } }));
      setCur({ step: 'n2-recall', k: k, gloss: w.gloss });
      ck.stamp(cue); play(host, w);
      setTimeout(function () { input.focus(); }, 0);
      function done(text, ev) { r.push([t.order[k], text, ck.rt(ev)]); k++; next(); }
    }
    next();
  };

  // N2 recognition: the word → four meanings (no feedback)
  B['n2-recog'] = function (t, host) {
    var h = M.ui.h, el = host.el, k = 0, r = [], tk = D().ticker(function () {}, 200), ck = D().clock(tk), ch = null;
    var pg = prog(''), cue = h('div.pb-card'), top = h('div.ex-top', pg, cue), ans = h('div.pb-ans');
    el.appendChild(top); el.appendChild(ans);
    function next() {
      if (ch) { ch.destroy(); ch = null; }
      if (k >= t.items.length) { tk.stop(); setCur(null); D().finish(t, host, { r: r }); return; }
      var it = t.items[k], w = t.words[it.w];
      pg.textContent = 'Word ' + (k + 1) + ' of ' + t.items.length + ' · pick its meaning';
      M.ui.clear(cue); cue.appendChild(jword(w)); var hb = hear(host, w); if (hb) cue.appendChild(hb);
      M.ui.clear(ans);
      ch = M.ui.choice({ options: it.options, label: 'Meanings', onPick: function (j, ev) { ch.lock(); r.push([k, j, ck.rt(ev)]); k++; next(); } });
      ans.appendChild(M.exu.longOpts(ch.el, it.options));
      setCur({ step: 'n2-recog', k: k, answerIdx: it.answerIdx });
      ck.stamp(cue); play(host, w);
    }
    next();
  };

  // M1 learning: study cards for new signs, then picks of the meaning when the schedule brings a sign back; a wrong
  // pick shows the right meaning. About 100 s of unpaused time.
  B['m1-learn'] = function (t, host) {
    var h = M.ui.h, el = host.el, tr = [], L = M.probeTasks.m1.learner({ pairs: t.pairs }, M.rng.make(t.seed)), means = t.pairs.map(function (p) { return p.m; });
    var tk = D().ticker(function (ms) { bar.style.setProperty('--p', String(Math.min(1, ms / t.learnMs))); if (wait && ms >= wait.until) { var f = wait.fn; wait = null; f(); } }, 50);
    var ck = D().clock(tk), wait = null, ch = null, ended = false;
    var bar = h('span.pb-bar-fill'), pg = h('div.pb-bar', { role: 'progressbar', 'aria-label': 'Time left to learn' }, bar);
    var stim = h('div.pb-card.pb-sign'), top = h('div.ex-top', h('p.label.pb-prog', 'Learn the signs'), pg, stim), ans = h('div.pb-ans');
    el.appendChild(top); el.appendChild(ans);
    function later(ms, fn) { wait = { until: tk.ms() + ms, fn: fn }; }
    function step() {
      if (ch) { ch.destroy(); ch = null; }
      var now = tk.ms();
      if (now >= t.learnMs && !ended) { ended = true; tk.stop(); setCur(null); D().finish(t, host, { tr: tr }); return; }
      var x = L.next(now / 1000), p = t.pairs[x.i], at = Math.round(now);
      M.ui.clear(stim); M.ui.clear(ans);
      stim.appendChild(D().glyph(p.g, { cls: 'pb-g-big' }));
      if (x.kind === 'study') {
        stim.appendChild(h('p.pb-mean', p.m));
        setCur({ step: 'm1-learn', kind: 'study', i: x.i });
        later(t.cardMs, function () { L.record(x.i, 'study', true, null, at / 1000); tr.push([x.i, 0, 1, null, at]); step(); });
        return;
      }
      ch = M.ui.choice({ options: x.options, label: 'Meanings', onPick: function (j, ev) {
        ch.lock();
        var ok = j === x.answerIdx, rt = ck.rt(ev);
        L.record(x.i, 'test', ok, rt == null ? null : rt / 1000, at / 1000); tr.push([x.i, 1, ok ? 1 : 0, rt, at]);
        ch.mark(x.answerIdx, 'right'); if (!ok) ch.mark(j, 'wrong');
        setCur(null);
        later(ok ? 500 : 1500, step);
      } });
      ans.appendChild(M.exu.longOpts(ch.el, x.options));
      setCur({ step: 'm1-learn', kind: 'test', i: x.i, answerIdx: x.answerIdx });
      ck.stamp(stim);
    }
    step();
  };

  // M1 next-day test: each sign → four meanings (no feedback)
  B['m1-test'] = function (t, host) {
    var h = M.ui.h, el = host.el, k = 0, r = [], tk = D().ticker(function () {}, 200), ck = D().clock(tk), ch = null;
    var pg = prog(''), stim = h('div.pb-card.pb-sign'), top = h('div.ex-top', pg, stim), ans = h('div.pb-ans');
    el.appendChild(top); el.appendChild(ans);
    function next() {
      if (ch) { ch.destroy(); ch = null; }
      if (k >= t.items.length) { tk.stop(); setCur(null); D().finish(t, host, { r: r }); return; }
      var it = t.items[k];
      pg.textContent = 'Sign ' + (k + 1) + ' of ' + t.items.length + ' · what did it mean?';
      M.ui.clear(stim); stim.appendChild(D().glyph(t.pairs[it.w].g, { cls: 'pb-g-big' }));
      M.ui.clear(ans);
      ch = M.ui.choice({ options: it.options, label: 'Meanings', onPick: function (j, ev) { ch.lock(); r.push([k, j, ck.rt(ev)]); k++; next(); } });
      ans.appendChild(M.exu.longOpts(ch.el, it.options));
      setCur({ step: 'm1-test', k: k, answerIdx: it.answerIdx });
      ck.stamp(stim);
    }
    next();
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
