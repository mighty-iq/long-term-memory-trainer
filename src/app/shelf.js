// The Shelf screen (PLAN-v2 §4; CONTRACTS-4 §5): the empty Shelf with three ways in (a starter text, paste, open a
// file), a book per source (parts read, ideas met and kept, the hold-out line, "learn all of this one", rest, remove),
// and the doors into practice (the `shelf` segment in a Free-play run). Documents live in the document store
// (IndexedDB through M.docstore, CONTRACTS-4 §3; an in-memory stand-in until it is there or where storage is blocked);
// their metadata in state.mat; the segment reads the documents from M.shelf.cache, filled here before a run.
// Route: 'shelf' with params { view: 'add', mode: 'paste'|'file'|'starter' } or { view: 'book', id }.
(function (M) { 'use strict';
  var C = function () { return M.shelfCopy || {}; };
  // this screen's own words for the second half (the shared Shelf copy lives with the question views)
  var W3 = {
    actionFail: 'That did not work this time. Try again in a moment.',
    ideasHead: 'Ideas you have read',
    splitHead: 'An idea that keeps slipping',
    splitInto: 'As two smaller ideas:',
    splitYes: 'Split it in two',
    splitKeep: 'Keep it as one',
    splitDone: 'Split: the two smaller ideas come back on their own, starting tomorrow.'
  };
  var mem = {};
  var MEM = { memory: true,
    put: function (id, d) { mem[id] = d; return Promise.resolve(true); }, get: function (id) { return Promise.resolve(mem[id] || null); },
    del: function (id) { delete mem[id]; return Promise.resolve(true); }, list: function () { return Promise.resolve(Object.keys(mem)); },
    estimate: function () { return Promise.resolve({ usage: 0, quota: 0 }); } };
  function store() { return M.docstore && typeof M.docstore.put === 'function' ? M.docstore : MEM; }
  // the store's own words when documents last only for this visit (blocked storage, a sandboxed preview), else null
  function storeNotice() {
    var s = store();
    if (s === MEM) return C().notKept;
    try { return typeof s.notice === 'function' ? s.notice() : null; } catch (e) { return null; }
  }
  function lasting() { return !storeNotice(); }
  var state = function () { return M.store.state; };
  var now = function () { return Date.now(); };
  var tz = function () { return new Date().getTimezoneOffset(); };
  function metas() {
    var d = (state().mat && state().mat.docs) || {};
    return Object.keys(d).map(function (k) { return d[k]; }).filter(function (m) { return m && !m.gone; }).sort(function (a, b) { return (a.added || 0) - (b.added || 0); });
  }

  // ---- documents into memory ----
  var loadP = null, missing = {};
  function starterDoc(id) { var st = (M.starterShelf || []).find(function (x) { return x.id === id; }); return st ? M.shelfForms.fromStarter(st) : null; }
  function load() {
    if (loadP) return loadP;
    M.shelf.docsFor(state()); // what the document store already holds in memory
    var want = metas().filter(function (m) { return !M.shelf.cache.docs[m.id]; });
    loadP = Promise.all(want.map(function (m) {
      return Promise.resolve().then(function () { return store().get(m.id); }).then(function (d) {
        if (!d && m.src === 'starter') { d = starterDoc(m.id); if (d) store().put(d.id, d); }
        if (d && d.ideas) { d.id = m.id; M.shelf.put(d); delete missing[m.id]; } else missing[m.id] = 1;
      }, function (e) { missing[m.id] = 1; if (M.errors) M.errors.add('shelf.load', (e && e.message) || String(e)); });
    })).then(function () { loadP = null; return true; });
    return loadP;
  }
  function addDoc(doc, o) {
    M.shelf.put(doc);
    var meta = M.shelf.add(state(), doc, now(), o);
    // the first source makes the Shelf one of the player's districts, so it takes a turn in their sessions
    if (M.track && M.track.setFollow && M.track.follows && !M.track.follows(state(), 'mat')) { try { M.track.setFollow(state(), 'mat', true, now()); } catch (e) { if (M.errors) M.errors.add('shelf.follow', e.message); } }
    M.store.save('shelf-add');
    Promise.resolve().then(function () { return store().put(doc.id, doc); }).catch(function (e) { if (M.errors) M.errors.add('shelf.store', (e && e.message) || String(e)); })
      .then(function () { if (M.shelf.emit) M.shelf.emit('import', { docId: doc.id, src: doc.src || 'paste' }); }); // after the store holds it (CONTRACTS-5 §3)
    return meta;
  }
  // addText(text, { title, src }) → { doc, meta, cut, already } or { error }
  function addText(text, o) {
    o = o || {};
    var capd = M.importer ? M.importer.cap(String(text || '')) : { text: String(text || ''), cut: false };
    var t = capd.text.trim();
    if (M.shelfForms.wordCount(t, M.shelfForms.langOf(t)) < 25) return { error: C().tooShort };
    // a title the player typed wins; a file's own title (PDF or page metadata, the file name) only when the text has no heading
    var doc = M.shelfForms.build(t, { title: o.title || null, src: o.src || 'paste' });
    if (!o.title && o.fallbackTitle && !doc.sections.some(function (s) { return s.title; })) doc.title = String(o.fallbackTitle).slice(0, 80);
    var have = M.shelf.metaOf(state(), doc.id);
    if (have) return { doc: M.shelf.cache.docs[doc.id] || doc, meta: have, already: true };
    return { doc: doc, meta: addDoc(doc), cut: capd.cut ? capd.words : 0 };
  }
  function addStarter(id) {
    var doc = starterDoc(id);
    if (!doc) return null;
    if (M.shelf.metaOf(state(), id)) return { doc: M.shelf.cache.docs[id] || doc, already: true };
    return { doc: doc, meta: addDoc(doc) };
  }
  function remove(id) {
    M.shelf.remove(state(), id, now());
    M.shelf.drop(id);
    M.store.save('shelf-remove');
    Promise.resolve().then(function () { return store().del(id); }).catch(function () { /* the record is gone either way */ });
  }
  // Start practice: the documents first (from the store), then a Free-play run of the `shelf` segment.
  function practise(id) {
    return load().then(function () { if (id) M.shelf.focus(id); M.app.runner.start({ mode: 'free', pick: 'shelf' }); });
  }
  // A player's own question or Bridge note goes into the stored document (text never enters the save).
  function updateIdea(docId, ideaId, fn) {
    var d = M.shelf.cache.docs[docId];
    if (!d) return;
    var it = d.ideas.find(function (x) { return x.id === ideaId; });
    if (!it) return;
    fn(it);
    Promise.resolve().then(function () { return store().put(d.id, d); }).catch(function (e) { if (M.errors) M.errors.add('shelf.store', (e && e.message) || String(e)); });
  }
  function addQuestion(docId, ideaId, q, a) { updateIdea(docId, ideaId, function (it) { it.forms.ak = (it.forms.ak || []).concat([{ q: String(q).slice(0, 300), a: String(a || '').slice(0, 600), at: now() }]); }); }
  function addBridge(docId, ideaId, text) { updateIdea(docId, ideaId, function (it) { it.forms.br = String(text).slice(0, 300); }); }

  // ---- actions other owners add to a book's page (CONTRACTS-5 §3): register({ id, where: 'book'|'idea', label(doc[, idea]),
  // visible(doc, state[, idea]), run(doc, ctx) }); a book action is a button under the book's numbers, an idea action a
  // button beside each idea the player has read (never a set-aside idea before its last memory check). run may return a
  // promise: its button waits, and an error is reported in the page's status line. ctx: { state, now, where, idea, meta,
  // say(text), refresh() } ----
  var acts = [];
  var actions = {
    register: function (def) {
      if (!def || typeof def.id !== 'string' || !def.id || (def.where !== 'book' && def.where !== 'idea') || typeof def.run !== 'function') throw new Error('shelfUI.actions.register: needs id, where (book or idea) and run');
      acts = acts.filter(function (a) { return a.id !== def.id; }).concat([def]);
      return function () { actions.unregister(def.id); };
    },
    unregister: function (id) { acts = acts.filter(function (a) { return a.id !== id; }); },
    list: function (where) { return acts.filter(function (a) { return !where || a.where === where; }); }
  };
  M.shelfUI = M.shelfUI || {};
  M.shelfUI.actions = actions;
  function actVisible(a, d, idea) { try { return typeof a.visible === 'function' ? !!a.visible(d, state(), idea) : true; } catch (e) { if (M.errors) M.errors.add('shelf.action.' + a.id, e.message); return false; } }
  function actLabel(a, d, idea) { try { return String(typeof a.label === 'function' ? a.label(d, idea) : a.label || a.id); } catch (e) { return a.id; } }
  function actButton(a, d, m, idea, msg, p) {
    var b = M.ui.button(actLabel(a, d, idea), function () {
      b.disabled = true;
      var ctx = { state: state(), now: now(), where: a.where, idea: idea || null, meta: m,
        say: function (text) { M.ui.clear(msg); if (text) msg.appendChild(note(String(text))); },
        refresh: function () { if (M.app.current() === 'shelf') M.app.go('shelf', { view: 'book', id: m.id }, { keepFocus: true }); } };
      Promise.resolve().then(function () { return a.run(d, ctx); }).then(function () { b.disabled = false; }, function (e) {
        b.disabled = false;
        if (M.errors) M.errors.add('shelf.action.' + a.id, (e && e.message) || String(e));
        ctx.say(W3.actionFail);
      });
    }, { cls: 'small' + (a.where === 'book' ? '' : ' quiet'), data: { action: a.id } });
    return b;
  }
  // the book's own row of actions and the list of read ideas with theirs (only when some action shows)
  function bookActions(page, m, d) {
    var msg = h('div.sh-msg', { role: 'status', 'aria-live': 'polite' });
    var row = actions.list('book').filter(function (a) { return actVisible(a, d); }).map(function (a) { return actButton(a, d, m, null, msg); });
    var ideaActs = actions.list('idea');
    var ideas = ideaActs.length ? d.ideas.filter(function (it) { return it.kind !== 'exact' && M.shelf.metAt(state(), d, it.section) != null && !M.shelf.heldNow(state(), d, it); }) : [];
    var lis = [];
    ideas.forEach(function (it) {
      var bs = ideaActs.filter(function (a) { return actVisible(a, d, it); }).map(function (a) { return actButton(a, d, m, it, msg); });
      if (bs.length) lis.push(h('li.sh-idea', { data: { idea: it.id } }, h('p.sh-idea-t', it.text), h('div.sh-row.sh-idea-acts', bs)));
    });
    if (!row.length && !lis.length) return;
    var sec = h('section.sh-acts', { data: { sec: 'actions' } });
    if (row.length) sec.appendChild(h('div.sh-row', row));
    if (lis.length) sec.appendChild(h('details.sh-ideas', h('summary', W3.ideasHead + ' (' + lis.length + ')'), h('ul.sh-idea-list', lis)));
    sec.appendChild(msg);
    page.appendChild(sec);
  }

  // ---- split the idea (the plateau action, PLAN-v2 §4): offered on the book page with its reason ----
  function splitOffers(page, m, d) {
    var st = state(), offers = d.ideas.filter(function (it) { var r = (st.items || {})[M.shelf.key(d.id, it)]; return r && r.sp && !r.split && M.shelf.splitParts(it, d.lang); });
    if (!offers.length) return;
    var sec = h('section.sh-split', { data: { sec: 'split' } }, h('h2.sh-h', W3.splitHead));
    offers.forEach(function (it) {
      var k = M.shelf.key(d.id, it), parts = M.shelf.splitParts(it, d.lang);
      sec.appendChild(h('div.sh-split-one', { data: { idea: it.id } },
        h('p.sh-why', (st.items[k].sp && st.items[k].sp.why) || M.shelf.SPLIT_WHY),
        h('blockquote.sh-quote', it.text),
        h('p.label', W3.splitInto), h('ol.sh-split-parts', parts.map(function (x) { return h('li', x); })),
        h('div.sh-row',
          M.ui.button(W3.splitKeep, function () { M.shelf.declineSplit(st, k, now()); M.store.save('shelf-split-no'); M.app.go('shelf', { view: 'book', id: m.id }, { keepFocus: true }); }, { cls: 'quiet', data: { act: 'split-no' } }),
          M.ui.button(W3.splitYes, function () { doSplit(d, it.id); }, { cls: 'primary', data: { act: 'split-yes' } }))));
    });
    page.appendChild(sec);
  }
  function doSplit(d, ideaId) {
    var r = M.shelf.split(d, ideaId);
    if (!r) return null;
    M.shelf.put(r.doc);
    M.shelf.applySplit(state(), d.id, r.from, r.to, now());
    var m = M.shelf.metaOf(state(), d.id);
    if (m) m.upd = now();
    M.store.save('shelf-split');
    Promise.resolve().then(function () { return store().put(r.doc.id, r.doc); }).catch(function (e) { if (M.errors) M.errors.add('shelf.store', (e && e.message) || String(e)); });
    if (M.shelf.emit) M.shelf.emit('split', { docId: d.id, from: r.from, to: r.to.slice() });
    if (M.app.current() === 'shelf') M.app.go('shelf', { view: 'book', id: d.id, split: 1 }, { keepFocus: true });
    return r;
  }

  // ---- screen pieces ----
  var h = function () { return M.ui.h.apply(null, arguments); };
  function bookOf(m) { var d = M.shelf.cache.docs[m.id]; return d ? M.shelf.book(state(), d, now(), tz()) : null; }
  function eligibleNow() {
    try { return M.shelf.eligible({ state: state(), now: now(), tz: tz(), retention: M.store.settings().retention, shelfDocs: M.shelf.cache.docs }) > 0; } catch (e) { return false; }
  }
  function wayCard(kind, title, line, onGo, primary) {
    var b = M.ui.button(title, onGo, { cls: 'sh-way-btn' + (primary ? ' primary' : ''), data: { way: kind } });
    return h('li.sh-way', { data: { way: kind } }, b, h('p.muted.sh-way-line', line));
  }
  function ways(primaryKind) {
    return h('ul.sh-ways',
      wayCard('starter', C().starter, C().starterLine, function () { M.app.go('shelf', { view: 'add', mode: 'starter' }); }, primaryKind === 'starter'),
      wayCard('paste', C().paste, C().pasteLine, function () { M.app.go('shelf', { view: 'add', mode: 'paste' }); }),
      wayCard('file', C().file, C().fileLine, function () { M.app.go('shelf', { view: 'add', mode: 'file' }); }));
  }
  function head(title, back) {
    return h('header.page-head.sh-head', back ? M.ui.button('← ' + back[1], back[0], { cls: 'quiet small back', data: { act: 'back' } }) : M.app.backLink(), h('h1', title));
  }
  function note(text, cls) { return h('p.sh-note' + (cls ? '.' + cls : ''), { role: 'status' }, text); }
  function fmtDay(t) { try { return new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); } catch (e) { return new Date(t).toDateString(); } }

  function homeView(page) {
    var list = metas();
    page.appendChild(head(C().name));
    page.appendChild(h('p.muted.sh-tag', C().tagline));
    var sn = storeNotice();
    if (sn) page.appendChild(note(sn, 'warn'));
    if (!list.length) {
      page.appendChild(h('h2.sh-h', C().waysIn));
      page.appendChild(ways('starter'));
      return;
    }
    var can = eligibleNow();
    var next = list.map(function (m) { var d = M.shelf.cache.docs[m.id]; return d && !m.rest && M.shelf.nextSection(state(), d) ? m : null; }).filter(Boolean)[0];
    var act = h('section.sh-now');
    if (can) act.appendChild(M.ui.button(C().review, function () { practise(null); }, { cls: 'primary big', data: { act: 'review' } }));
    else if (next) act.appendChild(M.ui.button(C().readNext, function () { practise(next.id); }, { cls: 'primary big', data: { act: 'read' } }));
    if (!can) act.appendChild(h('p.muted', C().nothingDue));
    page.appendChild(act);
    page.appendChild(h('h2.sh-h', C().books));
    page.appendChild(h('ul.sh-books', list.map(function (m) {
      var b = bookOf(m);
      var open = function () { M.app.go('shelf', { view: 'book', id: m.id }); };
      var a = h('button.sh-book', { type: 'button', data: { book: m.id } },
        h('span.sh-spine', { 'aria-hidden': 'true', style: { '--fill': String(b && b.ideas ? Math.round((b.kept / b.ideas) * 100) : 0) + '%' } }),
        h('span.sh-book-t', h('b', m.title), h('span.label', b ? C().bookLine(b) : (missing[m.id] ? C().noText : '…'))), h('span.you-chev', { 'aria-hidden': 'true' }, '›'));
      a.addEventListener('click', open);
      return h('li', a);
    })));
    page.appendChild(h('h2.sh-h', C().addMore));
    page.appendChild(ways(null));
  }

  function addView(page, p) {
    var mode = p.mode || 'paste';
    page.appendChild(head(mode === 'starter' ? C().starter : mode === 'file' ? C().file : C().paste, [function () { M.app.go('shelf'); }, C().backTo]));
    var msg = h('div.sh-msg', { role: 'status', 'aria-live': 'polite' });
    var done = function (r) {
      if (r.error) { M.ui.clear(msg); msg.appendChild(note(r.error, 'warn')); return; }
      M.app.go('shelf', { view: 'book', id: r.doc.id, fresh: !r.already, already: !!r.already, cut: r.cut || 0 });
    };
    if (mode === 'starter') {
      page.appendChild(h('p.muted', C().starterLine));
      page.appendChild(h('ul.sh-starters', (M.starterShelf || []).map(function (st) {
        var on = !!M.shelf.metaOf(state(), st.id), words = st.ideas.reduce(function (s, x) { return s + x.text.split(/\s+/).length; }, 0);
        var b = M.ui.button(on ? C().open : C().addOne, function () { var r = addStarter(st.id); if (r) done(r); }, { cls: 'small' + (on ? '' : ' primary'), data: { starter: st.id } });
        return h('li.sh-starter', h('span.sh-book-t', h('b', st.title), h('span.label', st.topic + ' · ' + words + ' words')), b);
      })));
      return;
    }
    if (mode === 'file') {
      var input = h('input.sh-file', { type: 'file', accept: '.txt,.md,.markdown,.pdf,.docx,.html,.htm,text/plain,text/markdown,text/html,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
      var pick = M.ui.button(C().file, function () { input.click(); }, { cls: 'primary big', data: { act: 'pick' } });
      input.addEventListener('change', function () {
        var f = input.files && input.files[0];
        if (!f) return;
        pick.disabled = true;
        M.ui.clear(msg); msg.appendChild(note(C().reading));
        M.importer.fromFile(f, function (k, n) { M.ui.clear(msg); msg.appendChild(note(C().readingPage(k, n))); }).then(function (r) {
          pick.disabled = false;
          done(addText(r.text, { fallbackTitle: r.title, src: r.src }));
        }, function (e) { pick.disabled = false; M.ui.clear(msg); msg.appendChild(note((e && e.player && e.message) || C().fileFail, 'warn')); input.value = ''; });
      });
      page.appendChild(h('p.muted', C().fileLine));
      page.appendChild(h('div.sh-row', pick, input));
      page.appendChild(msg);
      return;
    }
    var box = M.importer.pasteBox({});
    var title = h('input.sh-title', { type: 'text', 'aria-label': C().titleLabel, placeholder: C().titleLabel, maxlength: '80', autocomplete: 'off' });
    var add = M.ui.button(C().add, function () {
      add.disabled = true;
      box.read().then(function (r) { add.disabled = false; done(addText(r.text, { title: title.value.trim() || null, fallbackTitle: r.title, src: 'paste' })); },
        function () { add.disabled = false; done(addText(box.el.value, { title: title.value.trim() || null })); });
    }, { cls: 'primary big', data: { act: 'add' } });
    page.appendChild(h('label.sh-lab', C().pasteLabel));
    page.appendChild(box.el);
    page.appendChild(title);
    page.appendChild(h('div.sh-row', add));
    page.appendChild(msg);
    setTimeout(function () { if (box.el.isConnected) M.ui.focus(box.el); }, 0);
  }

  function bookView(page, p) {
    var m = M.shelf.metaOf(state(), p.id), d = m && M.shelf.cache.docs[p.id];
    page.appendChild(head(m ? m.title : C().name, [function () { M.app.go('shelf'); }, C().backTo]));
    if (!m) { page.appendChild(note(C().noText, 'warn')); return; }
    if (p.already) page.appendChild(note(C().already));
    if (p.split) page.appendChild(note(W3.splitDone));
    if (p.cut) page.appendChild(note(C().tooLong(p.cut, M.importer.params.maxWords), 'warn'));
    if (!d) {
      page.appendChild(note(missing[m.id] ? C().noText : '…', missing[m.id] ? 'warn' : null));
      if (!missing[m.id]) load().then(function () { if (M.app.current() === 'shelf') M.app.go('shelf', p, { keepFocus: true }); });
    }
    var b = d ? M.shelf.book(state(), d, now(), tz()) : null;
    if (d) {
      var nextSec = M.shelf.nextSection(state(), d);
      var act = h('section.sh-now');
      if (nextSec && !m.rest) act.appendChild(M.ui.button(b.read ? C().readNext : C().readFirst, function () { practise(m.id); }, { cls: 'primary big', data: { act: 'read' } }));
      else if (b.due && !m.rest) act.appendChild(M.ui.button(C().review, function () { practise(m.id); }, { cls: 'primary big', data: { act: 'review' } }));
      else act.appendChild(h('p.muted', nextSec ? '' : C().allRead + '. ' + C().nothingDue));
      page.appendChild(act);
      page.appendChild(h('dl.sh-stats',
        h('div', h('dt', C().statRead), h('dd.num', b.read + ' / ' + b.parts)),
        h('div', h('dt', C().statMet), h('dd.num', b.met + ' / ' + b.ideas)),
        h('div', h('dt', C().statKept), h('dd.num', String(b.kept))),
        h('div', h('dt', C().statBack), h('dd.num', String(b.organic)))));
      // the hold-out line (one in four set aside) and the "learn all" switch
      var hold = h('section.sh-hold');
      if (b.held && !m.learnAll) {
        hold.appendChild(h('p', C().holdLine(b.held)));
        [7, 28].forEach(function (dd) { var c = b.checks[dd]; if (c.h[1] || c.t[1]) hold.appendChild(h('p.sh-result', C().holdResult(dd, c.t, c.h))); });
        if (b.nextCheck) hold.appendChild(h('p.label', C().holdNext(fmtDay(b.nextCheck))));
      }
      var la = h('input#sh-learnall', { type: 'checkbox', checked: !!m.learnAll });
      la.addEventListener('change', function () { M.shelf.setLearnAll(state(), m.id, la.checked, now()); M.store.save('shelf-learnall'); M.app.go('shelf', { view: 'book', id: m.id }, { keepFocus: true }); });
      hold.appendChild(h('label.switch', la, h('span', C().learnAll)));
      hold.appendChild(h('p.label', C().learnAllLine));
      page.appendChild(hold);
      splitOffers(page, m, d);
      bookActions(page, m, d);
      page.appendChild(h('h2.sh-h', C().parts));
      var firstNext = true;
      page.appendChild(h('ol.sh-parts', d.sections.map(function (s) {
        var read = M.shelf.metAt(state(), d, s.id) != null, st = read ? C().partRead : firstNext ? C().partNext : C().partLater;
        if (!read) firstNext = false;
        var label = s.title || (s.text.split(/\s+/).slice(0, 8).join(' ') + '…');
        return h('li.sh-part' + (read ? '.is-read' : ''), h('span.sh-part-t', label), h('span.label', st));
      })));
    }
    var rest = h('input#sh-rest', { type: 'checkbox', checked: !!m.rest });
    rest.addEventListener('change', function () { M.shelf.setRest(state(), m.id, rest.checked, now()); M.store.save('shelf-rest'); });
    page.appendChild(h('section.sh-more', h('label.switch', rest, h('span', C().rest)), h('p.label', C().restLine),
      M.ui.button(C().remove, function () {
        M.ui.dialog({ title: C().removeQ, body: function (el) { el.appendChild(h('p', C().removeLine)); }, dismiss: true,
          actions: [{ label: C().keep, kind: 'quiet', value: 'keep' }, { label: C().removeYes, kind: 'primary', value: 'remove' }],
          onClose: function (v) { if (v === 'remove') { remove(m.id); M.app.go('shelf'); } } });
      }, { cls: 'quiet small', data: { act: 'remove' } })));
  }

  M.app.screens.shelf = {
    render: function (root, params) {
      var page = h('div.page.shelf', { data: { view: params.view || 'home' } });
      try {
        if (params.view === 'add') addView(page, params);
        else if (params.view === 'book') bookView(page, params);
        else homeView(page);
      } catch (e) { if (M.errors) M.errors.add('shelf.render', e.message); throw e; }
      root.appendChild(page);
      // documents still loading: draw again once they are in memory
      if (!params.view && metas().some(function (m) { return !M.shelf.cache.docs[m.id] && !missing[m.id]; })) load().then(function () { if (M.app.current() === 'shelf') M.app.go('shelf', params, { keepFocus: true }); });
      return null;
    }
  };
  // documents into memory once the app is up (a session may draw on them), and again when another tab changed the shelf
  var booted = false;
  if (M.app.onScreen) M.app.onScreen(function () {
    if (booted || !M.store || !M.store.state) return;
    booted = true; load();
    if (M.store.on) M.store.on('change', function () { load(); });
    // another tab changed a document: the next read takes the store's copy
    if (M.docstore && M.docstore.on) M.docstore.on(function (ev) { if (ev && ev.id && (ev.type === 'del' || (ev.type === 'put' && ev.from === 'tab'))) M.shelf.drop(ev.id); });
  });

  M.app.shelf = { load: load, addText: addText, addStarter: addStarter, remove: remove, practise: practise, addQuestion: addQuestion, addBridge: addBridge, split: doSplit,
    store: store, lasting: lasting, storeNotice: storeNotice, metas: metas, _mem: MEM };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
