// Play › Your fields (v2.1; PLAN-v2.1 §8; CONTRACTS-6 §6): what the lines of Word for word are about. One card per field
// (icon, name, what it holds, its weights, a sample line, how far the player is, how well blind readers could guess its
// hidden words); a tap adds or drops it; "Surprise me" is every field. Below: how lines come (read, heard, mixed), how they
// are answered, whether two cards lie before a new line, and the languages. Everything takes effect at once through the
// engine's setters (M.wfw.setFields, setBy, setCards, setLangs, setAsked) and the screens' M.exWfw.setPref; looking at the
// page changes nothing in the save.
(function (M) { 'use strict';
  var BY = [{ v: 'read', l: 'Reading' }, { v: 'heard', l: 'Listening' }, { v: 'mixed', l: 'Mixed' }];
  var WAY = { letters: 'First letters', type: 'Full typing', tiles: 'Tiles' };
  var LANG = { en: 'English', ja: 'Japanese' };
  var uid = 0;
  function st() { return M.store.state; }
  function save() { M.store.save('wfw-set'); }
  function plural(n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); }

  // ---------- what the save says ----------
  function jaMet() { return !!(M.ui.town && M.ui.town.jaStarted ? M.ui.town.jaStarted(st()) : true); }
  function langsOn() { return M.wfwPick.langsOn(st(), M.wfw.setOf(st()), M.wfwPick.knownWords(st())); }
  // "7 met, 2 known cold"; null while nothing is met
  function metText(f) { return f.met ? f.met + ' met' + (f.known ? ', ' + f.known + ' known cold' : '') : null; }
  // "Blind readers restored 4 of 10 hidden words" (rounded to ten when more were hidden)
  function guessText(g) {
    if (!g || !(g.hidden > 0)) return null;
    var few = g.hidden <= 10, k = few ? g.restored : Math.round(10 * g.restored / g.hidden), n = few ? g.hidden : 10;
    return 'Blind readers restored ' + (few ? '' : 'about ') + k + ' of ' + n + ' hidden words.';
  }
  // the field to try when this one is used up: an unused one he has not picked, the least visited first
  function nextField(list, f) {
    var l = list.filter(function (x) { return x.id !== f.id && !x.used && x.n; }), free = l.filter(function (x) { return !picked(x.lang)[x.id]; });
    return (free.length ? free : l).sort(function (a, b) { return (a.met || 0) - (b.met || 0); })[0] || null;
  }
  function picked(lang) { var o = {}; M.wfw.setOf(st()).fields[lang].forEach(function (id) { o[id] = 1; }); return o; }

  // ---------- parts ----------
  // One choice out of a few: a radio group; the arrow keys move and choose, as in any radio group
  function choice(name, label, opts, value, onPick) {
    var h = M.ui.h, group = h('div.seg', { role: 'radiogroup', 'aria-label': label, data: { name: name } });
    var bs = opts.map(function (o, i) {
      var b = h('button.seg-b', { type: 'button', role: 'radio', data: { v: o.v } }, o.l);
      b.addEventListener('click', function () { set(i, false); });
      group.appendChild(b); return b;
    });
    function paint(i) { bs.forEach(function (b, j) { b.setAttribute('aria-checked', i === j ? 'true' : 'false'); b.classList.toggle('is-picked', i === j); b.tabIndex = i === j || (i < 0 && !j) ? 0 : -1; }); }
    function set(i, focus) { var was = bs[i].getAttribute('aria-checked') === 'true'; paint(i); if (focus) bs[i].focus(); if (!was) onPick(opts[i].v); }
    group.addEventListener('keydown', function (ev) {
      var d = ev.key === 'ArrowRight' || ev.key === 'ArrowDown' ? 1 : ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? -1 : 0, i = bs.indexOf(document.activeElement);
      if (!d || i < 0) return;
      ev.preventDefault(); set((i + d + bs.length) % bs.length, true);
    });
    paint(opts.map(function (o) { return o.v; }).indexOf(value));
    return group;
  }
  function row(title, help, controls) { var h = M.ui.h; return h('div.field', h('h3', title), help ? h('p.label', help) : null, controls); }
  // a control per language, named only when there are two
  function perLang(langs, make) {
    var h = M.ui.h;
    return langs.map(function (l) { return h('div.fld-lang', langs.length > 1 ? h('span.fld-lang-n', LANG[l]) : null, make(l)); });
  }

  // The cards of one language → { el, paint }. say(text): the page's status line; onLang: the languages may have changed
  function cards(lang, say, onLang) {
    var h = M.ui.h, S = M.exWfwStrip, list = M.wfw.fieldsOf(st(), lang), id = 'fld' + (++uid);
    var any = h('button.fld-any', { type: 'button', data: { act: 'surprise', lang: lang } }, h('span.fld-tick', { 'aria-hidden': 'true' }), h('span', h('b', 'Surprise me'), h('span.fld-any-s', lang === 'ja' ? 'Lines from everything here' : 'Lines from every field')));
    var btns = list.map(function (f) {
      var d = id + f.id, meta = [metText(f), guessText(f.guess)].filter(Boolean), nx = f.used && f.n ? nextField(list, f) : null;
      if (f.used && f.n) meta.push('You have met every line here that fits you now.' + (nx ? ' Try ' + nx.name + ' next.' : ''));
      var b = h('button.fld-card', { type: 'button', 'aria-label': f.name, 'aria-describedby': d, data: { field: f.id } },
        h('span.fld-top', S ? S.icon(f.id, 24) : null, h('b.fld-name', f.name), h('span.fld-tick', { 'aria-hidden': 'true' })),
        h('span.fld-d', { id: d }, h('span.fld-blurb', f.blurb, ' '),
          h('span.fld-weight', f.marks[0] === f.marks[1] ? 'Weight ' : 'From ', weights(f.marks[0]), f.marks[0] === f.marks[1] ? null : ' to ', f.marks[0] === f.marks[1] ? null : weights(f.marks[1]), h('span.sr', '. ')),
          f.sample ? h('q.fld-sample', lang === 'ja' ? { lang: 'ja' } : null, f.sample) : null,
          meta.map(function (t) { return h('span.fld-meta', t, ' '); })));
      b.addEventListener('click', function () { toggle(f); });
      return b;
    });
    function weights(n) { var el = M.exWfwCards.marks(n); return el; }
    function toggle(f) {
      var on = picked(lang), had = !!on[f.id], ids;
      if (had) delete on[f.id]; else on[f.id] = 1;
      ids = list.filter(function (x) { return on[x.id]; }).map(function (x) { return x.id; });
      write(ids);
      say(f.name + (had ? ' dropped. ' : ' added. ') + (ids.length ? 'Lines come from ' + (ids.length === 1 ? 'this field' : ids.length + ' fields') + (had && ids.length === 1 ? ': ' + nameOf(ids[0]) : '') + '.' : 'Lines come from every field again.'));
    }
    function nameOf(i) { return list.filter(function (x) { return x.id === i; })[0].name; }
    function write(ids) {
      var now = Date.now();
      M.wfw.setFields(st(), lang, ids, now);
      if (lang === 'en') M.wfw.setAsked(st(), 'fields', now); // no need to ask in a round any more
      // a Japanese pack he picks brings Japanese lines with it; the last one dropped takes them along again
      if (lang === 'ja') { if (ids.length && langsOn().indexOf('ja') < 0) M.wfw.setLangs(st(), { ja: true }, now); else if (!ids.length && !jaMet()) M.wfw.setLangs(st(), { ja: false }, now); onLang(); }
      save(); paint();
    }
    any.addEventListener('click', function () { if (Object.keys(picked(lang)).length) { write([]); say(lang === 'ja' ? 'Japanese lines come from everything here.' : 'Lines come from every field.'); } });
    function paint() {
      var on = picked(lang), n = Object.keys(on).length;
      any.setAttribute('aria-pressed', n ? 'false' : 'true');
      btns.forEach(function (b, i) { b.setAttribute('aria-pressed', on[list[i].id] ? 'true' : 'false'); });
    }
    paint();
    return { n: list.length, el: h('div.fld-cards', { role: 'group', 'aria-label': LANG[lang] + ' fields' }, any, btns), paint: paint };
  }

  function render(root) {
    var h = M.ui.h, page = h('div.page.fields'), ready = M.wfw && M.wfw.fieldsOf && M.wfwPick && M.exWfw && M.exWfwCards;
    page.appendChild(h('header.page-head', M.app.link('free', '← Play', 'btn quiet small back'), h('h1', 'Your fields')));
    if (!ready) { page.appendChild(h('p.muted', 'The lines are not in this build.')); root.appendChild(page); return null; }
    page.appendChild(h('p.fld-lead', 'Pick what your lines are about.'));
    var msg = h('p.fld-msg', { role: 'status' }), how = h('section.fld-how', { 'aria-labelledby': 'fld-how-h' });
    var say = function (t) { msg.textContent = t; };
    var en = cards('en', say, drawHow), ja = cards('ja', say, drawHow);
    page.appendChild(en.el);
    var jaOn = jaMet() || langsOn().indexOf('ja') >= 0 || M.wfw.setOf(st()).fields.ja.length;
    var jaSec = ja.n ? h('details.fld-ja', jaOn ? { open: true } : null, h('summary', 'Japanese lines'),
      h('p.label', 'They are made of words you have met in Japanese. A line comes once you know most of its words.'), ja.el) : null;
    if (jaSec) page.appendChild(jaSec);
    page.appendChild(msg); page.appendChild(how);

    // how lines come and go; drawn again when a language is switched on or off
    function drawHow() {
      var on = langsOn(), set = M.wfw.setOf(st()), show = on.length ? on : ['en'], hadFocus = how.contains(document.activeElement) ? document.activeElement.getAttribute('data-lang') : null;
      M.ui.clear(how);
      how.appendChild(h('h2#fld-how-h', 'How your lines work'));
      how.appendChild(row('Lines come by', set.by.en === 'read' && show.length === 1 ? 'Listening: you hear a line once, then write it.' : 'Listening plays a line once. Mixed draws one or the other.', perLang(show, function (l) {
        return choice('by-' + l, 'Lines come by' + (show.length > 1 ? ', ' + LANG[l] : ''), BY, set.by[l], function (v) {
          var now = Date.now(); M.wfw.setBy(st(), l, v, now); M.wfw.setAsked(st(), 'sound', now); save();
          say(v === 'read' ? 'Lines come to read.' : v === 'heard' ? 'Lines come by ear.' : 'Lines come to read or by ear.');
        });
      })));
      how.appendChild(row('Answer', 'A line that was away for a week is always typed in full.', perLang(show, function (l) {
        return choice('way-' + l, 'Answer' + (show.length > 1 ? ', ' + LANG[l] : ''), M.exWfw.MODES[l].map(function (m) { return { v: m, l: WAY[m] }; }), M.exWfw.pref(l), function (v) { M.exWfw.setPref(l, v); save(); say('Answering: ' + WAY[v].toLowerCase() + '.'); });
      })));
      how.appendChild(row('Before a new line', null, choice('cards', 'Before a new line', [{ v: 'choose', l: 'I pick from two cards' }, { v: 'auto', l: 'Choose for me' }], set.cards, function (v) { M.wfw.setCards(st(), v, Date.now()); save(); say(v === 'auto' ? 'Machi chooses your next line.' : 'You pick from two cards.'); })));
      if (jaMet() || on.indexOf('ja') >= 0) how.appendChild(row('Languages', 'At least one stays on.', h('div.seg', { role: 'group', 'aria-label': 'Languages', data: { name: 'langs' } }, ['en', 'ja'].map(function (l) {
        var is = on.indexOf(l) >= 0, b = h('button.seg-b.fld-lang-b' + (is ? '.is-picked' : ''), { type: 'button', 'aria-pressed': is ? 'true' : 'false', data: { lang: l } }, h('span.fld-tick', { 'aria-hidden': 'true' }), LANG[l]);
        b.addEventListener('click', function () {
          if (is && on.length === 1) { say(LANG[l] + ' is your only language here, so it stays on.'); return; }
          var o = {}; o[l] = !is; M.wfw.setLangs(st(), o, Date.now()); save(); drawHow(); say(LANG[l] + (is ? ' lines rest.' : ' lines are on.'));
        });
        return b;
      }))));
      if (hadFocus) { var f = how.querySelector('[data-lang="' + hadFocus + '"]'); if (f) f.focus(); }
    }
    drawHow();
    page.appendChild(h('div.page-foot', M.app.link('free', 'Back to Play', 'btn quiet')));
    root.appendChild(page);
    return null;
  }
  M.app.screens.fields = { render: render };
  M.app.fields = { metText: metText, guessText: guessText };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
