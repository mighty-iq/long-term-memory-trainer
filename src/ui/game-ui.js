// Game components for the shell (CONTRACTS-3 §5; s11 composes the screens): the level chip, the quest card (Today) and
// board (Town), the memory-card grid, the town-look picker; and the sync that keeps state.game.v11 current after a load,
// a merge or an import (points, levels and card lists are always derived; M.game.sync only fills durable records).
// Every component renders into the element it is given (clearing it first) and returns its root.
// v2.0 (CONTRACTS-5 §4 g2): quests and cards from every district (a district tag on each), the book of a Shelf source
// (M.ui.books: the binding drawn for the Shelf's book page and the Workshop), and the moments of a session: what the
// districts announced through M.game.event during the session is kept and shown on the results screen (never inside a
// training block), with a share card and a Chimera invitation at the new high points (a Piece known by heart, a memory
// check result, the first book bound).
(function (M) { 'use strict';
  var dirty = true;
  var DNAME = { ja: 'Japanese', wfw: 'Word for word', mat: 'The Shelf' };
  function dname(id) { var t = M.track && M.track.get ? M.track.get(id) : null; return DNAME[id] || (t && t.title) || id; }
  function st() { return M.store && M.store.state; }
  function err(where, e) { if (M.errors) M.errors.add(where, e && e.message ? e.message : String(e)); }
  function running() { try { var e = M.app && M.app.runner && M.app.runner.engine && M.app.runner.engine(); return e && e.id ? e.id : null; } catch (x) { return null; } }
  function inSession() { try { return !!(M.app && M.app.runner && M.app.runner.running && M.app.runner.running()); } catch (x) { return false; } }
  // The state, synced once after each load or merge (never during a session: the finale syncs at its end).
  function ensure() {
    var s = st();
    if (!s || !M.game) return s || null;
    if (dirty && !inSession()) {
      dirty = false;
      try {
        var now = Date.now(), r = M.game.sync(s, now, { tz: new Date().getTimezoneOffset() });
        var q = M.game.quests.check(s, M.content, now), f = M.game.quests.fill(s, M.content, now);
        if ((r.changed || q.length || f.length) && M.store.mode === 'local') M.store.save('game');
      } catch (e) { err('game.sync', e); }
    }
    return s;
  }
  if (M.store && typeof M.store.on === 'function') M.store.on('change', function () { dirty = true; });
  function put(el, node) { if (el) { M.ui.clear(el); el.appendChild(node); } return node; }
  // does the player follow more than one district? (then quests and cards say which district they belong to)
  function multi(s) { try { return !!(M.track && M.track.followed && M.track.followed(s).length > 1); } catch (e) { return false; } }
  function go(route) { try { if (M.app && M.app.go) M.app.go(route); } catch (e) { err('game.go', e); } }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  // ---------- level ----------
  function chip(el) {
    var s = ensure(), h = M.ui.h;
    if (!s || !M.game) return null;
    var t = M.game.totals(s, { running: running() }), nu = M.game.nextUnlock(t.level), pct = t.need ? Math.max(0, Math.min(1, t.into / t.need)) : 0;
    var c = h('div.lv-chip', { role: 'img', 'aria-label': 'Level ' + t.level + ', ' + t.points + ' points; ' + (t.need - t.into) + ' more to level ' + (t.level + 1) + (nu ? '; ' + nu.name + ' at level ' + nu.level : '') },
      h('span.lv-chip-l', 'Level ' + t.level), h('span.lv-chip-bar', h('span.lv-chip-fill', { style: { '--p': String(pct) } })), h('span.lv-chip-n', t.points + ' points'));
    return put(el, c);
  }
  // The town look: every unlocked lantern colour, sky and roof; locked ones show their level.
  function looks(el, o) {
    o = o || {};
    var s = ensure(), h = M.ui.h;
    if (!s || !M.game) return null;
    var t = M.game.totals(s), cur = M.game.look(s, t.level), box = h('div.looks');
    var NAMES = { lantern: 'Lanterns', sky: 'Sky', roof: 'Roofs' };
    Object.keys(M.game.LOOKS).forEach(function (kind) {
      var fs = h('fieldset.look-set', h('legend', NAMES[kind] || kind));
      M.game.LOOKS[kind].forEach(function (x) {
        var locked = x.level > t.level, id = 'look-' + kind + '-' + x.id;
        var inp = h('input', { type: 'radio', name: 'look-' + kind, id: id, value: x.id, checked: cur[kind] === x.id, disabled: locked });
        inp.addEventListener('change', function () {
          if (M.game.setLook(s, kind, x.id, t.level, Date.now())) { M.store.save('look'); if (o.onChange) o.onChange(kind, x.id); }
        });
        fs.appendChild(h('label.look-opt' + (locked ? '.look-locked' : ''), { for: id }, inp, h('span', x.name), locked ? h('span.look-lv', 'Level ' + x.level) : null));
      });
      box.appendChild(fs);
    });
    return put(el, box);
  }

  // ---------- quests ----------
  function bar(have, target) {
    var h = M.ui.h, pct = target ? Math.max(0, Math.min(1, have / target)) : 0;
    return h('div.q-bar', { role: 'img', 'aria-label': have + ' of ' + target + ' done' }, h('span.q-fill', { style: { '--p': String(pct) } }), h('span.q-n', have + ' / ' + target));
  }
  function questCard(el, o) {
    o = o || {};
    var s = ensure(), h = M.ui.h;
    if (!s || !M.game) return null;
    var list = M.game.quests.list(s).slice().sort(function (a, b) { return b.pct - a.pct; }), q = list[0];
    var c = h('div.gcard.qcard', h('h3.gcard-h', 'Quest', q && multi(s) ? h('span.q-tag', ' \u00b7 ' + dname(q.track)) : null));
    if (!q) c.appendChild(h('p.muted', 'Quests open as your words start coming back after a gap.'));
    else { c.appendChild(h('p.q-text', q.text)); c.appendChild(bar(q.have, q.target)); }
    if (o.link !== false) c.appendChild(M.ui.button(list.length > 1 ? 'All ' + list.length + ' quests' : 'Quest board', function () { go('town'); }, { cls: 'quiet small' }));
    return put(el, c);
  }
  function board(el) {
    var s = ensure(), h = M.ui.h;
    if (!s || !M.game) return null;
    var list = M.game.quests.list(s), box = h('div.qboard');
    box.appendChild(h('p.qboard-intro.muted', 'Pick what to chase: swap any quest for another, at any time. Quests never run out.'));
    // fix round 1 (fp2-ret): the empty slots say it once ("A new quest appears…" twice read as a glitch)
    var empty = 0;
    for (var i = 0; i < M.game.params.slots; i++) {
      var q = list[i];
      if (!q) { empty++; continue; }
      (function (q) {
        box.appendChild(h('div.qslot' + (q.resting ? '.is-resting' : ''), { data: { kind: q.kind, id: q.id, track: q.track } }, multi(s) || q.resting ? h('p.q-dist', dname(q.track) + (q.resting ? ' \u00b7 resting: this quest waits for you' : '')) : null,
          h('p.q-text', q.text), bar(q.have, q.target), h('p.q-why.muted', q.why),
          M.ui.button('Swap', function () { try { M.game.quests.swap(s, M.content, q.id, Date.now()); M.store.save('quest'); board(el); } catch (e) { err('quest.swap', e); } }, { cls: 'quiet small', aria: 'Swap this quest: ' + q.text })));
      })(q);
    }
    if (empty) box.appendChild(h('div.qslot.qslot-empty', { data: { empty: empty } }, h('p.muted', empty === 1 ? 'A new quest appears as you learn.' : empty + ' more quests appear as you learn.')));
    var n = M.game.quests.doneCount(s);
    if (n) box.appendChild(h('p.qboard-done.muted', plural(n, 'quest', 'quests') + ' done: each one strings a lantern over your street.'));
    return put(el, box);
  }

  // ---------- memory cards ----------
  // v2: a Shelf document on this device (the Shelf's cache, which also knows the starter texts, else the document store)
  function docOf(docId) {
    try {
      var all = M.shelf && M.shelf.docsFor ? M.shelf.docsFor(st()) : null;
      if (all && all[docId]) return all[docId];
      return M.docstore && M.docstore.peek ? M.docstore.peek(docId) : null;
    } catch (e) { return null; }
  }
  // v2: an idea's text on this device (the Shelf's documents; never leaves the device)
  function ideaText(docId, ideaId) {
    try {
      var d = docOf(docId), it = d && d.ideas ? d.ideas.filter(function (x) { return x.id === ideaId; })[0] : null;
      return it && it.text ? String(it.text) : null;
    } catch (e) { return null; }
  }
  function fmtDay(t) { try { return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); } catch (e) { return ''; } }
  // a card of another district: a line (its words), a Piece (title and author, gold), an idea (its text, from its book)
  function cardEl2(c) {
    var h = M.ui.h, meta = [];
    if (c.met) meta.push('Met ' + fmtDay(c.met));
    if (c.kind === 'line') {
      if (c.scenes) meta.push('told cold to ' + plural(c.scenes, 'listener', 'listeners'));
      return h('div.mcard.mcard-line.fin-' + c.finish, { role: 'group', 'aria-label': 'Line card: ' + c.text },
        h('span.mcard-kind', 'Known cold'), h('span.mcard-text' + (c.lang === 'ja' ? '.is-ja' : ''), c.lang === 'ja' ? { lang: 'ja' } : null, c.text || 'A line'), h('span.mcard-meta', meta.join(' · ')));
    }
    if (c.kind === 'piece') {
      return h('div.mcard.mcard-piece.fin-gold.mcard-rare', { role: 'group', 'aria-label': 'Piece card: ' + c.title + (c.by ? ' by ' + c.by : '') },
        h('span.mcard-kind', 'Known by heart'), h('span.mcard-title', '“' + (c.title || 'A Piece') + '”'), c.by ? h('span.mcard-by', c.by) : null,
        h('span.mcard-meta', (c.lines ? plural(c.lines, 'line', 'lines') : '') + (c.got ? (c.lines ? ' · ' : '') + fmtDay(c.got) : '')));
    }
    if (c.scenes) meta.push(plural(c.scenes, 'kind of question', 'kinds of question'));
    return h('div.mcard.mcard-idea.fin-' + c.finish, { role: 'group', 'aria-label': 'Idea card' + (c.title ? ' from ' + c.title : '') },
      h('span.mcard-kind', (c.exact ? 'Word for word \u00b7 ' : '') + (c.gone ? 'From a text you removed' : c.title ? 'From “' + c.title + '”' : 'From your shelf')),
      h('span.mcard-text', c.text || (c.gone ? 'The text is gone; the memory stays.' : 'An idea from your shelf')), h('span.mcard-meta', meta.join(' · ')));
  }
  var KIND_H = { word: 'Words', line: 'Lines known cold', piece: 'Pieces known by heart', idea: 'Ideas from your shelf' };
  function grid(el, o) {
    o = o || {};
    var s = ensure(), h = M.ui.h;
    if (!s || !M.game) return null;
    var list = M.game.cards.list(s, M.content, { ideaText: ideaText }), box = h('div.mcards'), kinds = {};
    list.forEach(function (c) { kinds[c.kind] = (kinds[c.kind] || 0) + 1; });
    var several = Object.keys(kinds).length > 1 || multi(s);
    box.appendChild(h('p.mcards-intro', h('b', plural(list.length, 'memory card', 'memory cards')), several
      ? ' · one for each word, line, Piece or idea that comes back by itself. A word back after 60 days or more gets a rare finish; a Piece is always gold.'
      : ' · one for each word that comes back by itself. A word that comes back after 60 days or more gets a rare finish.'));
    if (!list.length) box.appendChild(h('p.muted.mcards-empty', several ? 'Your first card comes when something comes back by itself: a word after about two weeks of practice, a line once you can say it cold a week later.' : 'Your first card comes when a word comes back by itself, usually after about two weeks of practice.'));
    // v2: with several kinds, each kind shows its newest cards first and the rest behind "Show all" (a long town page
    // stays short on a phone); every new card is shown, whatever its place
    var fresh = [], shown = 0, max = o.max || 600, FIRST = several ? (o.first || 6) : max;
    ['word', 'line', 'piece', 'idea'].forEach(function (kind) {
      var mine = list.filter(function (c) { return c.kind === kind; }).slice(0, Math.max(0, max - shown));
      if (!mine.length) return;
      var g = h('div.mcards-grid', { data: { kind: kind } });
      var add = function (c) {
        var node = kind === 'word' ? (M.juice && M.juice.cardEl ? M.juice.cardEl(c, false) : h('div.mcard', c.jp)) : cardEl2(c);
        if (!c.revealed) { node.appendChild(h('span.mcard-new', 'New')); fresh.push(c.id); }
        g.appendChild(node);
      };
      var head = mine.filter(function (c, i) { return i < FIRST || !c.revealed; }), rest = mine.filter(function (c, i) { return !(i < FIRST || !c.revealed); });
      head.forEach(add); shown += mine.length;
      if (several) box.appendChild(h('h3.mcards-h', KIND_H[kind] + ' \u00b7 ' + mine.length));
      box.appendChild(g);
      if (rest.length) {
        var more = M.ui.button('Show all ' + mine.length, function () { rest.forEach(add); more.remove(); }, { cls: 'quiet small mcards-more', data: { act: 'cards-' + kind } });
        box.appendChild(more);
      }
    });
    if (fresh.length) { try { M.game.cards.markRevealed(s, fresh, Date.now()); M.store.save('cards'); } catch (e) { err('cards.mark', e); } }
    return put(el, box);
  }

  // ---------- the celebration experiment (src/engine/experiments.js 'wx') on You › Your experiments and at results ----------
  function tz() { return new Date().getTimezoneOffset(); }
  function wxBox(st) {
    var h = M.ui.h, L = M.experiments.LABELS.wx;
    return h('div.xp-result', { data: { xp: 'wx' } }, h('p', h('b', L.name + ': '), M.experiments.text('wx', st)),
      M.app && M.app.chimera && M.app.chimera.invite ? M.app.chimera.invite('Compare your result with others in the Chimera community on Discord') : null);
  }
  function wxReveal() { var st = M.experiments.reveal(M.store.state, 'wx', Date.now(), tz()); if (st) M.store.save('xp-reveal'); return st; }
  function wxPanel(page) {
    if (!M.experiments || !M.experiments.LABELS || M.store.settings().experiments === false) return;
    var h = M.ui.h, st = M.experiments.status(M.store.state, Date.now(), tz()).wx, L = M.experiments.LABELS.wx;
    if (!st || st.phase === 'off') return;
    var box = h('div.xp-wx', { data: { phase: st.phase } });
    if (st.phase === 'revealed') box.appendChild(wxBox(st));
    else if (st.phase === 'ready') {
      box.appendChild(h('p', h('b', 'An experiment result is ready. '), L.ready));
      box.appendChild(M.ui.button('Show my result', function () { var r = wxReveal(); M.ui.clear(box); if (r) box.appendChild(wxBox(r)); }, { cls: 'small primary', data: { act: 'xp-wx' } }));
    } else {
      var a = st.arms, need = st.need || M.experiments.params.wxBlocks, cw = a.wrap.cut | 0, cp = a.pause.cut | 0;
      // review R2: blocks cut short are checked both ways, and their count per arm is on screen
      var cut = cw + cp ? ' You cut short ' + plural(cw, 'celebration', 'celebrations') + ' and ' + plural(cp, 'pause', 'pauses') + ' so far.' : '';
      box.appendChild(h('p', h('b', L.name + ' is running. '), L.running + ' So far ' + plural(a.wrap.n, 'block', 'blocks') + ' after a celebration and ' + a.pause.n + ' after a pause ran to their end and have a result; it shows once each side has ' + need + '.' + cut + ' Machi checks the result with and without blocks cut short, and switches only when both agree.'));
    }
    page.appendChild(box);
  }
  if (M.app) {
    M.app.you = M.app.you || {};
    (M.app.you.experiments = M.app.you.experiments || []).push(wxPanel);
    if (M.app.results && Array.isArray(M.app.results.extras)) M.app.results.extras.push(function (sheet, r) {
      if (!M.experiments || !M.experiments.LABELS || !r || !r.answers || M.store.settings().experiments === false) return;
      if (M.experiments.status(M.store.state, Date.now(), tz()).wx.phase !== 'ready') return;
      var st = wxReveal();
      if (st) sheet.appendChild(wxBox(st));
    });
  }

  // ---------- books: the binding of a Shelf source (v2) ----------
  // M.ui.books.forDoc(el, docId) draws the book of one source (the Shelf's book page calls it); M.ui.books.cover(el, book)
  // draws a book model from M.books; M.ui.books.row(el, books) the shelf of books (the Workshop's sheet).
  function bookOf(docId) {
    var s = st();
    if (!s || !M.books) return null;
    var meta = s.mat && s.mat.docs ? s.mat.docs[docId] : null;
    if (!meta) return null;
    return M.books.book(s, Object.assign({ id: docId }, meta), docOf(docId));
  }
  function sv() { return M.ui.svg.apply(null, arguments); }
  // the spine: one band per part (taller for parts with more ideas), each filling with brass from below as its ideas come
  // back by themselves; a stitched seam while ideas are set aside for the memory check; a clasp once bound
  function spine(b, H) {
    H = H || 120;
    var Wd = 30, parts = b.parts.filter(function (p) { return p.n > 0; }), tot = parts.reduce(function (a, p) { return a + p.n; }, 0) || 1, inner = H - 8;
    var root = sv('svg', { viewBox: '0 0 ' + Wd + ' ' + H, class: 'bk-svg lt' + (b.bound ? ' is-bound' : ''), 'aria-hidden': 'true', width: Wd, height: H });
    root.appendChild(sv('rect', { x: 1, y: 1, width: Wd - 2, height: H - 2, rx: 3, class: 'bk-spine' }));
    var y = 4;
    (parts.length ? parts : [{ n: 1, fill: 0 }]).forEach(function (p, i) {
      var bh = Math.max(4, inner * p.n / tot), fh = bh * Math.max(0, Math.min(1, p.fill || 0));
      if (i) root.appendChild(sv('rect', { x: 3, y: y - 0.6, width: Wd - 6, height: 1.2, class: 'bk-band' }));
      if (fh > 0) root.appendChild(sv('rect', { x: 4, y: y + bh - fh, width: Wd - 8, height: fh, rx: 1, class: 'bk-fill' }));
      y += bh;
    });
    if (b.held > 0 && !b.learnAll) root.appendChild(sv('path', { d: 'M' + (Wd - 3) + ' 6V' + (H - 6), class: 'bk-seam' }));
    if (b.bound) { root.appendChild(sv('rect', { x: 0, y: H * 0.42, width: Wd, height: 7, rx: 1.5, class: 'bk-clasp' })); }
    return root;
  }
  // plain words (fix round 1, fp2-shelf; agreed with w3 in REQUESTS.md): the spine fills with gold, a book is complete,
  // ideas held back for a memory check show as a dashed line
  function bookLine(b) {
    var t = b.ideas ? b.organic + ' of ' + b.ideas + (b.ideas === 1 ? ' idea comes' : ' ideas come') + ' back by themselves' : 'Nothing read yet';
    return b.bound ? 'Complete. ' + t + '.' : t + (b.partial ? ' (the text itself is not on this device).' : '. The spine fills with gold as more come back.');
  }
  function cover(el, b, o) {
    o = o || {};
    var h = M.ui.h;
    if (!b) { if (el) M.ui.clear(el); return null; }
    var box = h('div.book' + (b.bound ? '.is-bound' : ''), { data: { book: b.id }, role: 'group', 'aria-label': 'Book: ' + (b.title || 'a text') + '. ' + bookLine(b) },
      spine(b, o.height || 112),
      h('div.book-t', o.title === false ? null : h('b.book-title', b.title || 'Your text'), h('span.book-line', bookLine(b)),
        b.held && !b.learnAll && !b.bound ? h('span.book-held.muted', plural(b.held, 'idea is', 'ideas are') + ' held back for a memory check (the dashed line on the spine). After the check ' + (b.held === 1 ? 'it joins' : 'they join') + ' the others.') : null));
    return put(el, box);
  }
  function forDoc(el, docId, o) { return cover(el, bookOf(docId), o); }
  function row(el, books, o) {
    var h = M.ui.h, box = h('div.book-row');
    (books || []).forEach(function (b) { box.appendChild(h('div.book-cell' + (b.bound ? '.is-bound' : ''), { data: { book: b.id } }, spine(b, 84), h('span.book-cell-t', b.title || 'Your text'))); });
    return put(el, box);
  }

  // ---------- the moments of a session (v2): shown on the results screen, never inside a training block ----------
  var heard = [];
  if (M.game && typeof M.game.on === 'function') M.game.on(function (e) { heard.push({ e: e, at: Date.now() }); if (heard.length > 200) heard.splice(0, heard.length - 200); });
  function pieceInfo(id) { try { var ix = M.wfw && M.wfw.index ? M.wfw.index(M.content) : null, p = ix && ix.pieces ? ix.pieces.filter(function (x) { return x.id === id; })[0] : null; return p || null; } catch (e) { return null; } }
  // the 7-day memory check of a source: { trained: [ok, n], held: [ok, n] } from m2's readout when it has one, else from
  // the Shelf's own book line
  function holdoutOf(docId, day) {
    var s = st(), now = Date.now(), dd = day === 28 ? 28 : 7;
    try {
      if (M.measure && typeof M.measure.holdout === 'function') {
        var m = M.measure.holdout(s, docId, now, { tz: new Date().getTimezoneOffset() }), d = m && (m['d' + dd] || m[dd]);
        if (d && Array.isArray(d.trained) && Array.isArray(d.held) && d.trained[1] && d.held[1]) return { day: dd, trained: d.trained, held: d.held };
      }
      var docs = M.shelf && M.shelf.docsFor ? M.shelf.docsFor(s) : {}, doc = docs && docs[docId];
      if (doc && M.shelf.book) { var b = M.shelf.book(s, doc, now, new Date().getTimezoneOffset()), c = b.checks && b.checks[7]; if (c && c.t[1] && c.h[1]) return { day: 7, trained: c.t, held: c.h }; }
    } catch (e) { err('moments.holdout', e); }
    return null;
  }
  // today's longest line told back exactly (Word for word rows of this session: exact on the first try), in words
  function longestLine(since) {
    var log = (st() && st().log) || [], best = 0;
    for (var i = log.length - 1; i >= 0; i--) {
      var e = log[i];
      if (!e || typeof e.at !== 'number') continue;
      if (e.at < since) break;
      if (e.seg === 'wfw' && e.ex === 'wfw' && e.correct && !e.fixed && e.x && e.x.sh === 100 && e.x.md !== 'tiles' && (e.x.of | 0) > best) best = e.x.of | 0;
    }
    return best;
  }
  function moment(title, line, extra) {
    var h = M.ui.h;
    return h('div.moment', h('p.moment-h', title), line ? h('p.moment-line', line) : null, extra || null);
  }
  function moments(sheet, r) {
    var s = st();
    if (!s || !M.game || !r || !r.answers || r.mode === 'cup') return;
    var start = r.run && typeof r.run.start === 'number' ? r.run.start : Date.now(), now = Date.now(), h = M.ui.h, out = [], invite = null;
    try { M.game.sync(s, now, { tz: new Date().getTimezoneOffset() }); } catch (e) { err('moments.sync', e); }
    var f = M.game.firsts(s, start);
    // a Piece known by heart: the biggest Word for word moment, with its card to share
    f.keys.filter(function (k) { return k.indexOf('wfw/piece:') === 0; }).forEach(function (k) {
      var pc = pieceInfo(k.slice(10)) || {}, n = pc.lines ? pc.lines.length : 0;
      out.push(moment('Known by heart: \u201c' + (pc.title || 'your Piece') + '\u201d', 'You told the whole ' + (pc.kind === 'poem' ? 'poem' : 'Piece') + ' back word for word, a week after you last saw it.',
        M.share ? M.share.button('known-by-heart', { title: pc.title, by: pc.by, lines: n }, { label: 'Copy the known-by-heart card' }) : null));
      invite = invite || 'A Piece known by heart is worth sharing with the Chimera community on Discord';
    });
    if (f.wfw.lines) {
      var lines = M.game.cards.list(s, M.content).filter(function (c) { return c.kind === 'line' && c.got >= start; });
      out.push(moment(plural(f.wfw.lines, 'line', 'lines') + ' known cold', 'You can say ' + (f.wfw.lines === 1 ? 'it' : 'them') + ' exactly, a week or more after the last look, to anyone.', lines[0] ? cardEl2(lines[0]) : null));
    }
    if (f.mat.ideas) out.push(moment(plural(f.mat.ideas, 'idea', 'ideas') + ' from your shelf came back by ' + (f.mat.ideas === 1 ? 'itself' : 'themselves'), 'For the first time: answered in new kinds of questions a week or more later, without a hint.'));
    // books bound since the last look (flagged so the moment comes once; the first one ever brings the invitation)
    if (M.books && M.store && typeof M.store.flag === 'function') {
      var docs = {}; try { docs = M.shelf && M.shelf.docsFor ? M.shelf.docsFor(s) : {}; } catch (e) { docs = {}; }
      var first = M.books.boundCount(s) === 0;
      M.books.newlyBound(s, docs).forEach(function (id) {
        M.store.flag(M.books.flagKey(id), true);
        var b = bookOf(id);
        out.push(moment('Complete: \u201c' + ((b && b.title) || 'your text') + '\u201d', 'Its ideas come back by themselves. The book stays complete on your shelf.', b ? cover(null, b, { title: false, height: 84 }) : null));
        if (first) invite = invite || 'Your first book is complete: tell the Chimera community on Discord';
      });
      if (M.store.mode === 'local') M.store.save('books');
    }
    // a memory check result that became ready during the session (m2's M.measure.events emits it from the results screen;
    // the Shelf shows its own moment on the book's page): a source's 7- or 28-day result, or a district's "Kept because
    // you trained" reading up for the first time
    heard.filter(function (x) { return x.at >= start && x.e.type === 'holdout-ready'; }).slice(0, 2).forEach(function (x) {
      var e = x.e;
      if (e.track && e.track !== 'mat' && e.id === e.track) {
        var k = null; try { k = M.measure && M.measure.district ? M.measure.district(s, e.track, now, { tz: new Date().getTimezoneOffset() }).kept : null; } catch (er) { k = null; }
        if (!k) return;
        var nT = k.n && k.n.trained | 0, nH = k.n && k.n.held | 0, card = nT && nH && typeof k.trained === 'number' && typeof k.held === 'number' ? { day: e.d || 7, trained: [Math.round(k.trained * nT), nT], held: [Math.round(k.held * nH), nH] } : null;
        out.push(moment('Kept because you trained: ' + dname(e.track), k.text || 'What you trained now comes back better than what was held back.', card && M.share ? M.share.button('holdout', card, { label: 'Copy the memory-check card' }) : null));
        invite = invite || 'Compare memory checks with the Chimera community on Discord';
        return;
      }
      var ho = holdoutOf(e.docId || e.id, e.d);
      if (!ho) return;
      out.push(moment('Your memory check after ' + ho.day + ' days', 'Ideas you trained: ' + ho.trained[0] + ' of ' + ho.trained[1] + '. Ideas held back: ' + ho.held[0] + ' of ' + ho.held[1] + '. The ideas held back show what you would have kept without training.',
        M.share ? M.share.button('holdout', ho, { label: 'Copy the memory-check card' }) : null));
      invite = invite || 'Compare memory checks with the Chimera community on Discord';
    });
    var ll = longestLine(start);
    if (ll >= 5) out.push(moment('Today\u2019s longest line: ' + ll + ' words', 'Told back word for word, every word in place.', M.share ? M.share.button('longest-line', { words: ll }, { label: 'Copy the longest-line card' }) : null));
    heard = heard.filter(function (x) { return x.at < start; });
    if (!out.length) return;
    var box = h('section.moments', { 'aria-label': 'Moments' }, out);
    if (invite && M.app.chimera) box.appendChild(M.app.chimera.invite(invite));
    sheet.appendChild(box);
  }
  // fix round 1 (the lead's decision): a district's round from a door (Today's first-run door, Play's or Districts' "Try"),
  // once finished, makes that district followed and says so in one line. Only a district the player never added: one they
  // rest stays resting. Runs before the districts' own results lines, so their "follow it?" offer does not appear twice.
  var DOOR_SEG = { wfw: 'wfw', shelf: 'mat' };
  function doorFollow(sheet, r) {
    if (!r || r.early || !r.answers || r.mode !== 'free' || !M.track || !M.track.setFollow || !M.track.get) return;
    var s = st(), h = M.ui.h, segs = r.segs || [];
    if (!s) return;
    Object.keys(DOOR_SEG).forEach(function (seg) {
      var t = DOOR_SEG[seg], def = M.track.get(t);
      if (!def || M.track.block(s, t) || !segs.some(function (x) { return x && x.id === seg && x.n > 0; })) return;
      try { M.track.setFollow(s, t, true, Date.now()); M.store.save('district-follow'); } catch (e) { err('door.follow', e); return; }
      sheet.appendChild(h('p.res-follow', { role: 'status', data: { follow: t } }, def.title + ' is now in your sessions; rest it any time under ', M.app.link('districts', 'Districts', 'tap-link'), '.'));
    });
  }
  if (M.app && M.app.results && Array.isArray(M.app.results.extras)) M.app.results.extras.push(function (sheet, r) { try { doorFollow(sheet, r); } catch (e) { err('door.follow', e); } });
  // fix round 3 (fp3-ret: the Discord invitation three or four times on one results page): at most one Chimera
  // invitation (.invite, M.app.chimera.invite) per results screen, the one that came first; any later one, whichever
  // owner's line adds it (the results' own milestones and plateau card, the experiments' reveals, the moments, the first
  // session's end), is taken out as it arrives, until the player leaves the screen
  var inv = { obs: null, sheet: null, hooked: false };
  function oneInvite(sheet) {
    if (inv.obs) inv.obs.disconnect();
    inv.obs = null; inv.sheet = sheet;
    if (!inv.hooked && M.app.onScreen) { inv.hooked = true; M.app.onScreen(function () { if (inv.obs && inv.sheet && !inv.sheet.isConnected) { inv.obs.disconnect(); inv.obs = null; inv.sheet = null; } }); }
    var kept = null;
    var tidy = function () {
      if (!kept || !sheet.contains(kept)) kept = sheet.querySelector('.invite');
      Array.prototype.forEach.call(sheet.querySelectorAll('.invite'), function (e) { if (e !== kept && e.parentNode) e.parentNode.removeChild(e); });
    };
    tidy();
    if (typeof MutationObserver === 'function') { inv.obs = new MutationObserver(tidy); inv.obs.observe(sheet, { childList: true, subtree: true }); }
  }
  if (M.app && M.app.results && Array.isArray(M.app.results.extras)) M.app.results.extras.push(function (sheet) { try { oneInvite(sheet); } catch (e) { err('results.invite', e); } });
  // built a moment after the other extras ran (m2's results extras emit 'holdout-ready'), in the place this extra holds
  if (M.app && M.app.results && Array.isArray(M.app.results.extras)) M.app.results.extras.push(function (sheet, r) {
    var spot = M.ui.h('div.moments-spot'); sheet.appendChild(spot);
    setTimeout(function () { try { if (spot.isConnected) moments(spot, r); } catch (e) { err('moments', e); } }, 0);
  });

  M.ui = M.ui || {};
  M.ui.level = { chip: chip, looks: looks };
  M.ui.quests = { card: questCard, board: board };
  M.ui.cards = { grid: grid, el: cardEl2 };
  M.ui.books = { cover: cover, forDoc: forDoc, row: row, spine: spine, of: bookOf, line: bookLine };
  M.gameUI = { ensure: ensure, markDirty: function () { dirty = true; }, running: running, wxPanel: wxPanel, moments: moments, longestLine: longestLine, holdoutOf: holdoutOf, dname: dname, doorFollow: doorFollow, oneInvite: oneInvite };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
