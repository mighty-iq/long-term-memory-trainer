// Line span screens (probe 'sp', v2.0; CONTRACTS-5 §2): five lines of growing length (6–14 words), each shown for a set
// time of unpaused reading and then typed back at once. Immediate recall: reported as working memory, never as long-term
// memory. The typed text goes to the probe opener, which scores it at once and keeps only numbers; no marks during the
// check. Its tutorial (first run) has one practice line with feedback.
(function (M) { 'use strict';
  var D = function () { return M.pbDraw; };
  var B = M.pbBlocks = M.pbBlocks || {}, Tu = M.pbTutor = M.pbTutor || {};
  var CSS = [
    '.pb .sp-line { margin: 0; padding: 12px 14px; border: 1.5px solid var(--ink); border-radius: var(--r); background: var(--paper-2); color: var(--ink); font-size: 19px; line-height: 1.45; min-height: 3em; }',
    '.pb .sp-line.sp-gone { color: var(--ink-2); font-style: italic; background: transparent; border: 1.5px dashed var(--ink-3); }',
    '.pb .sp-in { width: 100%; box-sizing: border-box; font: inherit; font-size: 17px; padding: 10px 12px; border-radius: var(--r); min-height: 48px; background: var(--paper); color: var(--ink); border: 1.5px solid var(--ink); }',
    '.pb .sp-row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin-top: 10px; }',
    '.pb .sp-fb { margin: 8px 0 0; }',
    '@media (orientation: landscape) and (max-height: 520px) { .pb .sp-line { font-size: 17px; padding: 8px 10px; } }'
  ];
  if (typeof document !== 'undefined') { var st = document.createElement('style'); st.setAttribute('data-owner', 'm2'); st.textContent = CSS.join('\n'); (document.head || document.documentElement).appendChild(st); }
  function setCur(o) { B._cur = o; }
  function input(h, label) { return h('input.sp-in', { type: 'text', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'sentences', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': label, placeholder: label }); }

  B['sp-run'] = function (t, host) {
    var h = M.ui.h, el = host.el, k = 0, r = [], tk = null, ck = null;
    var pg = h('p.label.pb-prog.num', { 'aria-live': 'off' }), card = h('p.sp-line', { lang: 'en' }), ans = h('div.sp-ans');
    el.appendChild(h('div.ex-top', pg, card)); el.appendChild(ans);
    function show() {
      if (k >= t.lines.length) { setCur(null); D().finish(t, host, { r: r }); return; }
      var L = t.lines[k], shownAt = null;
      pg.textContent = 'Line ' + (k + 1) + ' of ' + t.lines.length + ' · ' + L.n + ' words';
      card.className = 'sp-line'; card.textContent = L.text; M.ui.clear(ans);
      setCur({ step: 'sp-run', k: k, phase: 'show', n: L.n });
      tk = D().ticker(function (ms) { if (shownAt == null) shownAt = ms; if (ms - shownAt >= L.ms) { tk.stop(); ask(); } }, 100);
    }
    function ask() {
      var L = t.lines[k];
      card.className = 'sp-line sp-gone'; card.textContent = 'Now type it back, word for word.';
      var tk2 = D().ticker(function () {}, 200); ck = D().clock(tk2);
      var inp = input(h, 'The line, word for word');
      var row = h('div.sp-row');
      var go = function (ev) { tk2.stop(); r.push([k, String(inp.value || '').slice(0, 400), ck.rt(ev)]); k++; show(); };
      inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); go(ev); } });
      row.appendChild(D().btn('Next', go, 'primary', { act: 'sp-next' }));
      row.appendChild(M.ui.button('Don’t know', function (ev) { inp.value = ''; go(ev); }, { cls: 'quiet small', data: { act: 'dunno' } }));
      ans.appendChild(inp); ans.appendChild(row);
      setCur({ step: 'sp-run', k: k, phase: 'type', n: L.n, text: L.text });
      ck.stamp(inp);
      setTimeout(function () { try { inp.focus(); } catch (e) { /* convenience */ } }, 0);
    }
    show();
  };

  var PRACTICE = 'The baker found two keys in the garden.';
  Tu.sp = {
    short: function () { return 'Five lines, each a little longer: read each one while it shows, then type it back word for word.'; },
    full: function (t, host) {
      var h = M.ui.h, el = host.el;
      M.ui.clear(el); el.classList.add('is-prac');
      el.appendChild(h('div.ex-top', h('p.label.pb-tag', 'Line span · how it works'),
        h('p.pb-inst', 'A line shows for a few seconds, then hides. Type it back word for word. Five lines, each a little longer. This measures what you hold for a moment, not long-term memory.'),
        h('p.pb-inst', 'Try one. Tap Show when you are ready:')));
      var b = D().btn('Show', function () {
        var card = h('p.sp-line', { lang: 'en' }, PRACTICE), tk = null;
        M.ui.clear(el); el.appendChild(h('div.ex-top', h('p.label.pb-tag', 'Line span · practice'), card));
        tk = D().ticker(function (ms) {
          if (ms < 3600) return;
          tk.stop(); card.className = 'sp-line sp-gone'; card.textContent = 'Now type it back, word for word.';
          var inp = input(h, 'The line, word for word'), row = h('div.sp-row');
          var check = function () {
            var sc = M.wfw && M.wfw.score ? M.wfw.score(PRACTICE, inp.value, { lang: 'en' }) : null;
            M.ui.clear(row);
            el.appendChild(h('p.sp-fb', sc ? sc.exact + ' of ' + sc.total + ' words right, in order. In the real check nothing is marked: type what you can and go on.' : 'In the real check nothing is marked: type what you can and go on.'));
            el.appendChild(h('p.sp-line', { lang: 'en' }, PRACTICE));
            var go = D().btn('Start', function (ev) { el.classList.remove('is-prac'); D().finish(t, host, { prac: 1 }, ev); }, 'primary big', { act: 'go', prac: 'continue' });
            el.appendChild(h('div.pb-go', go)); M.exu.focusSoon(go);
          };
          inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); check(); } });
          row.appendChild(D().btn('Check it', check, 'primary', { prac: 'check' }));
          el.appendChild(inp); el.appendChild(row);
          setTimeout(function () { try { inp.focus(); } catch (e) { /* convenience */ } }, 0);
        }, 100);
      }, 'primary big', { prac: 'show' });
      el.appendChild(h('div.pb-go', b)); M.exu.focusSoon(b);
    }
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
