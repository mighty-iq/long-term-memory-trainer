// Cues screen ('cues') and two Home panels: this week's everyday cues (plant three, each linked to a Japanese word you
// know with one when–then sentence) and the pop log (one tap when a Japanese word came to mind by itself, optionally
// which one). The focal in-game cue is never shown here: once practised it is the player's to notice.
(function (M) { 'use strict';
  var CSS = [
    '.cu-page .cu-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }',
    '.cu-item { border: 1px solid var(--rule); border-radius: var(--r); padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }',
    '.cu-item p { margin: 0; }',
    '.cu-item-h { font-weight: 600; font-size: 17px; }',
    '.cu-words { display: flex; flex-wrap: wrap; gap: 8px; }',
    '.cu-words .btn { min-height: var(--tap); font-size: 18px; }',
    '.cu-words .btn[aria-pressed="true"] { background: var(--ink); color: var(--paper); border-color: var(--ink); }',
    '.cu-sent { font-size: 14px; color: var(--ink-2); }',
    '.cu-pop-row { display: flex; flex-wrap: wrap; gap: 8px; }',
    '.cu-pop-row .btn { min-height: var(--tap); }',
    '.cu-pop-msg { font-size: 14px; color: var(--ink-2); }'
  ].join('\n');
  if (M.exStyle && M.exStyle.more) M.exStyle.more('cue-screen', CSS);
  var DAY = 86400000;
  function tz() { return new Date().getTimezoneOffset(); }
  function wordsById() { var o = {}; (M.content.words || []).forEach(function (w) { o[w.id] = w; }); return o; }
  function wordLine(w) { var h = M.ui.h; return h('span', M.exu.word(w), ' ', h('span.muted', (w.gloss || [])[0] || '')); }

  // ---- the screen ----
  function render(root) {
    var h = M.ui.h, st = M.store.state, now = Date.now(), W = wordsById(), C = M.cues;
    var page = h('div.page.cu-page');
    page.appendChild(h('header.page-head', M.app.backLink ? M.app.backLink() : M.app.link('home', '← Today', 'btn quiet small back'), h('h1', 'Cues')));
    var rec = C.weekRec(st, now, tz()), offer = rec ? null : C.plantOffer(st, M.content, now, tz());
    if (rec) {
      page.appendChild(h('p.muted', 'This week\'s cues. When the moment comes, the word may come to mind by itself; if it does, log it on Home.'));
      page.appendChild(h('ul.cu-list', rec.cues.map(function (c) {
        var w = W[c.w], life = C.LIFE.filter(function (x) { return x.id === c.c; })[0];
        return h('li.cu-item', { data: { cue: c.c } }, h('p.cu-item-h', life ? life.en.charAt(0).toUpperCase() + life.en.slice(1) : c.c), w ? h('p', wordLine(w)) : null, h('p.cu-sent', c.s),
          h('p.label', 'Recalled in sessions: ' + (c.n || 0) + ' of ' + C.params.linkPerCue));
      })));
    } else if (offer) {
      page.appendChild(h('p', 'Pick a word for each of three everyday moments. Each is a word you know; the sentence links the moment to it.'));
      // one word never appears under two moments: each moment's chips skip words an earlier moment already offers
      // (unless that would leave fewer than two to choose from)
      var usedW = {};
      var offerWords = offer.cues.map(function (c) {
        var fresh = c.words.filter(function (w) { return !usedW[w]; }), list = fresh.length >= 2 ? fresh : c.words;
        list.forEach(function (w) { usedW[w] = 1; });
        return list;
      });
      var picks = offer.cues.map(function (c, i) { return { c: c.c, w: offerWords[i][0] }; });
      var sentEls = [];
      var list = h('ul.cu-list', offer.cues.map(function (c, i) {
        var life = C.LIFE.filter(function (x) { return x.id === c.c; })[0];
        var sentEl = h('p.cu-sent'); sentEls.push(sentEl);
        var row = h('div.cu-words', { role: 'group', 'aria-label': 'Word for ' + c.en });
        offerWords[i].forEach(function (wid) {
          var w = W[wid]; if (!w) return;
          var b = M.ui.button(M.exu.word(w), function () {
            picks[i].w = wid;
            Array.prototype.forEach.call(row.children, function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
            sentEl.textContent = C.sentence(life, w);
          }, { data: { w: wid } });
          b.setAttribute('aria-pressed', wid === picks[i].w ? 'true' : 'false');
          row.appendChild(b);
        });
        sentEl.textContent = C.sentence(life, W[picks[i].w]);
        return h('li.cu-item', { data: { cue: c.c } }, h('p.cu-item-h', c.en.charAt(0).toUpperCase() + c.en.slice(1)), row, sentEl);
      }));
      page.appendChild(list);
      var go = M.ui.button('Plant these three', function () {
        C.plant(st, M.content, Date.now(), tz(), picks);
        M.store.save('cues-plant');
        M.app.notice('cues', { cls: 'info', text: 'Cues planted for this week. A few of them will come up in your sessions.' });
        M.app.go('home');
      }, { cls: 'primary big', data: { act: 'plant' } });
      page.appendChild(go);
      page.appendChild(h('p.label', 'Three more words you know stay unplanted as a comparison: Machi compares how often each kind pops up.'));
    } else {
      page.appendChild(h('p.muted', 'Everyday cues open once you know ten words. Each week you link three everyday moments to words you know.'));
    }
    var popsWeek = C.popCount(st, now - 7 * DAY), all = C.popCount(st, 0);
    page.appendChild(h('h2', 'Words that came to mind by themselves'));
    page.appendChild(h('p', all ? popsWeek + ' in the last 7 days, ' + all + ' in all.' : 'None logged yet. When a Japanese word pops into your head on its own, log it on Home with one tap.'));
    page.appendChild(h('footer.page-foot', h('nav.links', M.app.chimera.link('Chimera Discord'))));
    root.appendChild(page);
    return null;
  }
  M.app.screens.cues = { render: render };

  // ---- Home panels ----
  function cuesPanel(el, ctx) {
    var h = M.ui.h, st = ctx.state, now = ctx.now, C = M.cues, W = wordsById();
    var rec = C.weekRec(st, now, ctx.tz), offer = rec ? null : C.plantOffer(st, M.content, now, ctx.tz);
    if (rec) {
      el.appendChild(h('p.label', 'This week\'s cues'));
      el.appendChild(h('p', rec.cues.map(function (c) { var life = C.LIFE.filter(function (x) { return x.id === c.c; })[0], w = W[c.w]; return (life ? life.en : c.c) + ' → ' + (w ? w.lemma : '?'); }).join(' · ')));
      el.appendChild(M.app.link('cues', 'See your cues', 'small'));
    } else if (offer) {
      el.appendChild(h('p', h('b', 'Plant this week\'s cues. '), 'Three everyday moments, each linked to a Japanese word you know.'));
      el.appendChild(M.app.link('cues', 'Plant cues', 'btn small primary'));
    }
  }
  function popsPanel(el, ctx) {
    var h = M.ui.h, st = ctx.state, C = M.cues, W = wordsById();
    if (C.metItems(st, M.content).words.length < C.params.plantMinWords) return;
    var week = C.popCount(st, ctx.now - 7 * DAY);
    var msg = h('p.cu-pop-msg', { role: 'status' }, week ? week + ' logged in the last 7 days.' : 'Machi counts the words that come to mind on their own, to find out whether they become more frequent with training. The evidence for this is early.');
    var body = h('div.cu-pop-body');
    var tap = M.ui.button('A Japanese word came to mind by itself', function () { open(); }, { cls: 'small', data: { act: 'pop' } });
    el.appendChild(h('p.label', 'Pop log'));
    el.appendChild(tap); el.appendChild(body); el.appendChild(msg);
    function log(wid) {
      var now = Date.now();
      C.logPop(st, now, wid || null, now, ctx.tz);
      M.store.save('pop');
      M.ui.clear(body);
      var w = wid ? W[wid] : null;
      msg.textContent = (w ? 'Logged: ' + w.lemma + (w.kana !== w.lemma ? ' (' + w.kana + ')' : '') + ', “' + (w.gloss || [])[0] + '”. ' : 'Logged. ') + C.popCount(st, now - 7 * DAY) + ' in the last 7 days.';
      tap.disabled = false;
    }
    function open() {
      M.ui.clear(body);
      var rec = C.weekRec(st, Date.now(), ctx.tz);
      var row = h('div.cu-pop-row', { role: 'group', 'aria-label': 'Which word?' });
      body.appendChild(h('p', 'Pick the word that came to mind, or tap “Not sure which”.'));
      (rec ? rec.cues : []).forEach(function (c) { var w = W[c.w]; if (w) row.appendChild(M.ui.button(M.exu.word(w), function () { log(c.w); }, { data: { w: c.w } })); });
      row.appendChild(M.ui.button('Another word', function () { other(); }, { cls: 'quiet', data: { act: 'pop-other' } }));
      row.appendChild(M.ui.button('Not sure which', function () { log(null); }, { cls: 'quiet', data: { act: 'pop-none' } }));
      body.appendChild(row);
    }
    function other() {
      M.ui.clear(body);
      var note = h('p.cu-pop-msg', { role: 'status' });
      var inp = M.ui.romaji({ mode: 'text', label: 'The word, in romaji, kana or English', placeholder: 'e.g. mizu, みず or water', onSubmit: function (v) {
        var wid = M.drift && M.drift.verify ? M.drift.verify(st, M.content, v) : null;
        if (wid) log(wid); else { note.textContent = 'Not one of the words you have met here. Log it anyway?'; if (!body.querySelector('[data-act="pop-anyway"]')) body.appendChild(M.ui.button('Log it without the word', function () { log(null); }, { cls: 'quiet small', data: { act: 'pop-anyway' } })); }
      } });
      body.appendChild(inp.el); body.appendChild(note);
      inp.focus();
    }
  }
  try {
    if (M.app && M.app.home && M.app.home.panel) {
      M.app.home.panel('cues', { order: 45, render: cuesPanel });
      M.app.home.panel('pops', { order: 46, render: popsPanel });
    }
  } catch (e) { if (M.errors) M.errors.add('cues.hooks', e.message); }
  M.exCueScreen = { render: render, cuesPanel: cuesPanel, popsPanel: popsPanel };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
