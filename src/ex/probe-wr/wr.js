// Story check screens (probe 'wr', v2.0; CONTRACTS-5 §2): read a short story once at your own pace (a soft cap, no visible
// countdown), a filled pause of quick sums, then write down everything you remember; a week later the same from its cue.
// The typed text goes to the probe opener, which scores it at once and keeps only numbers. No feedback during the check.
// Its tutorial (first run) has one practice sentence with feedback. Blocks join M.pbBlocks; the tutorial joins M.pbTutor.
(function (M) { 'use strict';
  var D = function () { return M.pbDraw; };
  var B = M.pbBlocks = M.pbBlocks || {}, Tu = M.pbTutor = M.pbTutor || {};
  var CSS = [
    '.pb .wr-story { margin: 0; padding: 12px 14px; border: 1.5px solid var(--ink); border-radius: var(--r); background: var(--paper-2); color: var(--ink); font-size: 17px; line-height: 1.55; max-width: 38em; }',
    '.pb .wr-sum { font-size: 30px; font-weight: 700; margin: 6px 0 2px; font-variant-numeric: tabular-nums; }',
    '.pb .wr-opts { display: grid; grid-template-columns: repeat(3, minmax(64px, 1fr)); gap: 10px; max-width: 360px; }',
    '.pb .wr-opts .btn { min-height: 52px; font-size: 20px; font-variant-numeric: tabular-nums; }',
    '.pb .wr-text { width: 100%; box-sizing: border-box; min-height: 9em; font: inherit; font-size: 16px; line-height: 1.45; padding: 10px 12px; border-radius: 8px; }',
    '.pb .wr-row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin-top: 10px; }',
    '.pb .wr-cue { font-weight: 600; }',
    '.pb .wr-fb { margin: 8px 0 0; }',
    '.pb .wr-text { background: var(--paper); color: var(--ink); border: 1.5px solid var(--ink); }',
    /* sideways phones: the story takes the width, its button a narrow column; the tell-back gets the wider column */
    '@media (orientation: landscape) and (max-height: 520px) {',
    '  .trial.pb-wr-read { grid-template-columns: minmax(0, 1fr) auto; }',
    '  .trial.pb-wr-recall { grid-template-columns: minmax(0, 0.75fr) minmax(0, 1.25fr); }',
    '  .pb .wr-story { font-size: 15px; line-height: 1.42; padding: 8px 10px; }',
    '  .pb .wr-text { height: 5.2em; min-height: 0; }',
    '  .pb .wr-row { margin-top: 6px; flex-wrap: nowrap; }',
    '  .pb .wr-row .btn { flex: 1 1 auto; }',
    '}'
  ];
  if (typeof document !== 'undefined') { var st = document.createElement('style'); st.setAttribute('data-owner', 'm2'); st.textContent = CSS.join('\n'); (document.head || document.documentElement).appendChild(st); }
  function setCur(o) { B._cur = o; }

  // read once: the story on its paper card until "I have read it" or the soft cap of unpaused time
  B['wr-read'] = function (t, host) {
    var h = M.ui.h, el = host.el, finished = false;
    // a story that comes back after every other story has run says so (it is read again; the meters leave it out)
    el.appendChild(h('div.ex-top', h('p.label.pb-prog', t.rep ? 'You read this story some weeks ago: read it once more, at your own pace' : 'Read it once, at your own pace'), h('p.wr-story', { lang: 'en' }, t.story.text)));
    var tk = D().ticker(function (ms) { if (!finished && ms >= t.readMaxMs) end(null, false); }, 200);
    var go = D().btn('I have read it', function (ev) { end(ev, true); }, 'primary big', { act: 'read-done' });
    el.appendChild(h('div.pb-go', go));
    setCur({ step: 'wr-read', id: t.story.id });
    function end(ev, byTap) { if (finished) return; finished = true; tk.stop(); setCur(null); D().finish(t, host, { ms: Math.round(tk.ms()), done: byTap ? 1 : 0 }, ev); }
  };

  // the filled pause: quick sums with three options (keys 1–3), no marks
  B['wr-fill'] = function (t, host) {
    var h = M.ui.h, el = host.el, k = 0, r = [], tk = D().ticker(function () {}, 200), ck = D().clock(tk), off = null;
    var pg = h('p.label.pb-prog.num', { 'aria-live': 'off' }), q = h('p.wr-sum.num'), row = h('div.wr-opts', { role: 'group', 'aria-label': 'Answers' });
    el.appendChild(h('div.ex-top', h('p.pb-inst', 'Quick sums, to clear your head: tap the answer.'), pg, q));
    el.appendChild(row);
    function next() {
      if (off) off();
      if (k >= t.sums.length) { tk.stop(); setCur(null); D().finish(t, host, { r: r }); return; }
      var s = t.sums[k], map = {};
      pg.textContent = 'Sum ' + (k + 1) + ' of ' + t.sums.length;
      q.textContent = s.a + ' + ' + s.b;
      M.ui.clear(row);
      s.options.forEach(function (o, i) { row.appendChild(D().btn(String(o), function (ev) { pick(i, ev); }, '', { opt: i })); map[String(i + 1)] = function (ev) { pick(i, ev); }; });
      off = D().keys(map);
      setCur({ step: 'wr-fill', k: k, answerIdx: s.answerIdx });
      ck.stamp(q);
    }
    function pick(i, ev) { r.push([k, i, ck.rt(ev)]); k++; next(); }
    next();
  };

  // tell it back: everything remembered, in any order, as close to the story's words as possible
  B['wr-recall'] = function (t, host) {
    var h = M.ui.h, el = host.el, t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    var lead = t.when === 'week' ? 'A week ago you read a story: ' : 'The story you just read: ';
    el.appendChild(h('div.ex-top', h('p.pb-inst', lead, h('span.wr-cue', t.cue), '.'), h('p.pb-q', 'Write down everything you remember, in any order, as close to its words as you can.')));
    var ta = h('textarea.wr-text', { rows: 7, autocomplete: 'off', autocorrect: 'off', autocapitalize: 'sentences', spellcheck: 'false', 'aria-label': 'What you remember of the story', placeholder: 'Write what you remember…' });
    el.appendChild(ta);
    var row = h('div.wr-row');
    row.appendChild(D().btn('Done', function (ev) { end(ta.value, ev); }, 'primary big', { act: 'recall-done' }));
    row.appendChild(M.ui.button('I remember nothing', function (ev) { end('', ev); }, { cls: 'quiet small', data: { act: 'dunno' } }));
    el.appendChild(row);
    setCur({ step: 'wr-recall', when: t.when });
    setTimeout(function () { try { ta.focus(); } catch (e) { /* focus is a convenience */ } }, 0);
    function end(text, ev) { setCur(null); D().finish(t, host, { text: String(text || '').slice(0, 4000), ms: Math.round((typeof performance !== 'undefined' ? performance.now() : 0) - t0) }, ev); }
  };

  // tutorial: what happens, one practice sentence told back with feedback, then the rule
  var PRACTICE = { text: 'On Friday, Tom bought three green apples at the market.', units: [['friday'], ['tom'], ['three'], ['green'], ['apples', 'apple'], ['market']] };
  Tu.wr = {
    short: function (t) { return t.part === 'main' ? 'Read the story once at your own pace, do eight quick sums, then write down everything you remember.' : 'Write down everything you remember of the story you read a week ago.'; },
    full: function (t, host) {
      var h = M.ui.h, el = host.el;
      M.ui.clear(el); el.classList.add('is-prac');
      el.appendChild(h('div.ex-top', h('p.label.pb-tag', 'Story check · how it works'),
        h('p.pb-inst', 'You read a short story once, do a few quick sums, then write down everything you remember of it. In a week you write it down once more.'),
        h('p.pb-inst', 'Try it with one sentence. Read it, then tap Hide:'), h('p.wr-story', { lang: 'en' }, PRACTICE.text)));
      var b = D().btn('Hide', function () {
        M.ui.clear(el);
        el.appendChild(h('div.ex-top', h('p.label.pb-tag', 'Story check · practice'), h('p.pb-q', 'Write the sentence back as well as you can.')));
        var ta = h('textarea.wr-text', { rows: 3, autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': 'The sentence', placeholder: 'Write it back…' });
        el.appendChild(ta);
        var row = h('div.wr-row'), done = D().btn('Check it', function () {
          var sc = M.wfw && M.wfw.score ? M.wfw.score(PRACTICE.text, ta.value, { lang: 'en', units: PRACTICE.units }) : null;
          M.ui.clear(row);
          el.appendChild(h('p.wr-fb', sc ? 'You kept ' + sc.meaning.kept + ' of ' + sc.meaning.of + ' details and ' + sc.exact + ' of ' + sc.total + ' words in order. In the real check nothing is marked: write what you remember and go on.' : 'In the real check nothing is marked: write what you remember and go on.'));
          el.appendChild(h('p.wr-story', { lang: 'en' }, PRACTICE.text));
          var go = D().btn('Start the story', function (ev) { el.classList.remove('is-prac'); D().finish(t, host, { prac: 1 }, ev); }, 'primary big', { act: 'go', prac: 'continue' });
          el.appendChild(h('div.pb-go', go)); M.exu.focusSoon(go);
        }, 'primary big', { prac: 'check' });
        row.appendChild(done); el.appendChild(row);
        setTimeout(function () { try { ta.focus(); } catch (e) { /* convenience */ } }, 0);
      }, 'primary big', { prac: 'hide' });
      el.appendChild(h('div.pb-go', b)); M.exu.focusSoon(b);
    }
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
