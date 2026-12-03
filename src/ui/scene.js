// Scene card: a place backdrop (survey line drawing), a person badge, the sentence with furigana per part
// (shown, hidden, or on tap), the target word marked or blanked, and the English line on reveal.
// Also M.ui.stim: one big Japanese stimulus (a kana or a word) for trials without a sentence.
(function (M) { 'use strict';
  function find(list, id) { if (!id || !list) return null; for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  var sentIx = new WeakMap();
  function findSent(content, id) {
    if (!id || !content || !content.sents) return null;
    var ix = sentIx.get(content.sents);
    if (!ix) { ix = {}; content.sents.forEach(function (s) { ix[s.id] = s; }); sentIx.set(content.sents, ix); }
    return ix[id] || null;
  }
  function gridRef(content, placeId) {
    var i = Math.max(0, (content.places || []).findIndex(function (p) { return p.id === placeId; }));
    return String.fromCharCode(65 + (i % 6)) + (1 + Math.floor(i / 6) % 4);
  }

  // scene({ ctx, content, sent, mark, blank, furigana: 'show'|'hide'|'tap'|fn(part)→mode, en, place, who, font, onReading(part) })
  function scene(o) {
    o = o || {};
    var h = M.ui.h, content = o.content || M.content || {}, ctx = o.ctx || {};
    var s = o.sent && typeof o.sent === 'object' ? o.sent : findSent(content, o.sent || ctx.sent);
    var placeId = o.place || ctx.place || (s && s.place), whoId = o.who || ctx.who || (s && s.who);
    var place = find(content.places, placeId), who = find(content.people, whoId);
    var font = o.font || ctx.font || 'gothic';
    var fig = h('figure.scene' + (font === 'mincho' ? '.mincho' : ''), { data: { place: placeId || '', who: whoId || '' } });
    var bg = h('div.scene-bg', M.ui.places.draw(placeId, { ref: gridRef(content, placeId) }));
    var cap = h('figcaption.scene-cap');
    if (place) cap.appendChild(h('span.scene-place', M.ui.ja(place.jp), h('span.scene-place-en', place.en)));
    if (who) {
      var initial = Array.from(who.jp || who.en || '?')[0];
      cap.appendChild(h('span.who', { style: { '--hue': String(who.hue != null ? who.hue : 200) } },
        h('span.who-dot', { lang: 'ja', 'aria-hidden': 'true' }, initial), M.ui.ja(who.jp, 'who-jp'), h('span.who-en', who.en)));
    }
    bg.appendChild(cap);
    fig.appendChild(bg);
    var sentEl = null, enEl = null, parts = [];
    if (s && s.parts && !o.noSentence) {
      sentEl = h('p.sent', { lang: 'ja' });
      s.parts.forEach(function (pt) {
        var mode = typeof o.furigana === 'function' ? o.furigana(pt) : (o.furigana || 'show');
        var node;
        if (o.blank && pt.w === o.blank) {
          node = h('span.blank', { 'aria-label': 'blank' }, '＿'.repeat(Math.max(2, Array.from(pt.t).length)));
        } else if (pt.r && mode !== 'hide') {
          node = h('ruby', pt.t, h('rp', '('), h('rt', pt.r), h('rp', ')'));
          if (mode === 'tap') {
            node.classList.add('rt-tap');
            node.setAttribute('role', 'button'); node.setAttribute('tabindex', '0');
            node.setAttribute('aria-label', 'Show reading');
            var show = function (ev) { if (ev.type === 'keydown' && ev.key !== 'Enter' && ev.key !== ' ') return; ev.preventDefault(); if (!node.classList.contains('rt-on')) { node.classList.add('rt-on'); if (o.onReading) o.onReading(pt); } };
            node.addEventListener('click', show); node.addEventListener('keydown', show);
          }
        } else node = document.createTextNode(pt.t);
        if (o.mark && pt.w === o.mark && node.nodeType === 1) node.classList.add('mark');
        else if (o.mark && pt.w === o.mark) node = h('span.mark', pt.t);
        parts.push({ part: pt, el: node });
        sentEl.appendChild(node);
      });
      fig.appendChild(sentEl);
      enEl = h('p.sent-en' + (o.en ? '' : '.hidden'), s.en || '');
      fig.appendChild(enEl);
    }
    return {
      el: fig, sentence: s, place: place, who: who,
      reveal: function () { if (enEl) enEl.classList.remove('hidden'); fig.classList.add('revealed'); },
      fill: function () { parts.forEach(function (x) { if (x.el.classList && x.el.classList.contains('blank')) { var r = h('span.mark.filled', x.part.t); x.el.replaceWith(r); x.el = r; } }); },
      readings: function (on) { fig.classList.toggle('rt-all', on !== false); }
    };
  }

  // stim(text, { size:'xl'|'l'|'m', mincho, sub }) — one big stimulus.
  function stim(text, o) {
    o = o || {};
    var h = M.ui.h;
    return h('div.stim.stim-' + (o.size || 'xl') + (o.mincho ? '.mincho' : ''), M.ui.txt(text, 'stim-main'), o.sub ? h('div.stim-sub', M.ui.txt(o.sub)) : null);
  }

  M.ui = M.ui || {};
  M.ui.scene = scene;
  M.ui.stim = stim;
  M.ui.findSent = findSent;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
