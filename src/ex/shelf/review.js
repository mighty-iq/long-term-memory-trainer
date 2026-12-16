// Shelf questions (exercise 'shelf'; PLAN-v2 §4; CONTRACTS-4 §5): one renderer per answer layout — a typed gap (cz,
// rv:t, memory checks), a choice (rg, rv:c, nx, or:f, or:m), steps in order (or:w), recall a part (rc: type or think,
// then tick; ideas whose key words you typed count as answers), your own question (ak: answer, reveal, say how it
// went) — and the study steps the segment deals (reread with its reason, Bridge note, make your own question). The
// feedback quotes the player's text. "This question is wrong" is free and reversible and retires one wording.
// Each layout opens with a practice round the first time (M.exTutor), on a demo idea, never the player's.
(function (M) { 'use strict';
  var C = function () { return M.shelfCopy || {}; };
  var X = function () { return M.exShelf; };
  var vocabs = new WeakMap();
  function vocab(docId) {
    var d = M.shelf && M.shelf.cache.docs[docId];
    if (!d) return null;
    var v = vocabs.get(d);
    if (!v) { v = M.shelfForms.vocab(d); vocabs.set(d, v); }
    return v;
  }
  function askOf(t) {
    var A = C().ask || {};
    if (t.probe) return A.probe;
    if (t.form === 'rv') return t.fmt === 'type' ? A.rvt : A.rvc;
    if (t.form === 'nx') return t.dir === 'p' ? A.nxp : A.nxn;
    if (t.form === 'or') return t.fmt === 'order' ? A.orw : t.steps ? A.orf : A.orm;
    return A[t.form] || '';
  }
  function tagOf(t) { var T = C().tags || {}; return t.probe ? T.probe : (T[t.form] || '') + (t.novel ? ' · ' + C().novelTag : ''); }
  // the stimulus: a gapped sentence, a cue (a definition, the sentence before or after, a step), steps with a gap
  function top(t) {
    var h = M.ui.h, box = h('div.ex-top.sh-top');
    box.appendChild(X().tagLine(t, tagOf(t)));
    if (t.steps && t.fmt === 'choice') box.appendChild(h('ol.sh-steps.sh-steps-gap', t.steps.map(function (s) { return h('li', s === M.shelfForms.BLANK ? h('span.sh-gap', { 'aria-label': 'missing step' }, '?') : X().txt(s, t.lang)); })));
    else if (t.stem) box.appendChild(X().stem(t.stem, t.lang));
    else if (t.cue) box.appendChild(h('blockquote.sh-cue', X().txt(t.cue, t.lang)));
    return box;
  }
  function quoteOf(t) { return t.quote ? C().quote + ' ' + t.quote : null; }
  function show(t) { return { answer: t.fmt === 'order' ? t.steps.map(function (s, k) { return (k + 1) + '. ' + s; }).join('\n') : t.answer, sub: null, detail: quoteOf(t) }; }
  // "This question is wrong": a quiet toggle, never paid, reversible (the wording leaves; the idea stays)
  function flagBtn(t) {
    if (!t.key || !t.wid || t.probe) return null;
    var on = M.shelf.flagged(M.store.state, t.key, t.wid);
    var b = M.ui.button(on ? C().flagged : C().flag, null, { cls: 'quiet small sh-flag', data: { act: 'flag' } });
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('data-rt-ignore', '1');
    b.addEventListener('click', function () {
      on = !on;
      M.shelf.flag(M.store.state, t.key, t.wid, on, Date.now());
      M.store.save('shelf-flag');
      b.textContent = on ? C().flagged : C().flag;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    return b;
  }

  // ---- layouts ----
  function typed(t, el, host, finish) {
    var h = M.ui.h, fin = false, hinted = false;
    el.appendChild(top(t));
    el.appendChild(M.exu.ask(askOf(t)));
    if (t.probe) el.appendChild(M.exu.caption(C().probeLine));
    var hintBox = h('p.sh-hint', { role: 'status' });
    var w = M.ui.romaji({ mode: 'text', label: C().typeLabel, placeholder: C().typePh, onSubmit: function (v, raw, ev) {
      if (fin || !String(v || '').trim()) return;
      fin = true; w.lock();
      var r = M.shelfForms.check(v, t.answer, t.lang || 'en', { vocab: vocab(t.doc) });
      finish({ correct: r.ok, near: r.near, hint: hinted, given: v, ev: ev });
    } });
    el.appendChild(w.el);
    var row = h('div.sh-row.sh-help');
    if (!t.noHint) row.appendChild(M.ui.button(C().hint, function () {
      if (fin || hinted) return;
      hinted = true; host.hint();
      var a = Array.from(String(t.answer));
      hintBox.textContent = C().hintFirst(a[0], a.filter(function (c) { return /[\p{L}\p{N}]/u.test(c); }).length);
    }, { cls: 'quiet small', data: { act: 'hint' } }));
    var idk = M.ui.idkButton({ onIdk: function (ev) { if (fin) return; fin = true; w.lock(); finish(M.ui.idkResult({ ev: ev })); } });
    row.appendChild(idk.el);
    el.appendChild(hintBox);
    el.appendChild(row);
    if (w.focus) setTimeout(function () { if (!fin) w.focus(); }, 0);
  }
  function choice(t, el, host, finish) {
    var fin = false;
    el.appendChild(top(t));
    el.appendChild(M.exu.ask(askOf(t)));
    var long = t.options.some(function (o) { return String(o).length > 28; });
    var ch = M.ui.choice({ options: t.options, label: askOf(t), onPick: function (i, ev) {
      if (fin) return; fin = true; ch.lock(); ch.mark(i, 'picked');
      finish({ correct: i === t.answerIdx, given: t.options[i], ev: ev });
    }, idk: true, onIdk: function (ev) { if (fin) return; fin = true; ch.lock(); finish(M.ui.idkResult({ ev: ev })); } });
    if (long) ch.el.classList.add('sh-stack'); else M.exu.longOpts(ch.el, t.options);
    el.appendChild(ch.el);
  }
  function order(t, el, host, finish) {
    var h = M.ui.h, picked = [], fin = false;
    // the steps to tap sit with the question (the left column on sideways phones), the buttons beside them
    var box = top(t);
    box.appendChild(M.exu.ask(askOf(t)));
    box.appendChild(h('p.label', C().orderTap));
    el.appendChild(box);
    var list = h('div.sh-order', { role: 'group', 'aria-label': askOf(t) }), btns = [];
    var check = M.ui.button(C().orderCheck, function (ev) {
      if (fin || picked.length !== t.shown.length) return;
      fin = true;
      var got = picked.map(function (k) { return t.shown[k]; });
      var wrong = got.filter(function (s, k) { return s !== t.steps[k]; }).length;
      var swap = wrong === 2 && got.some(function (s, k) { return k < got.length - 1 && s === t.steps[k + 1] && got[k + 1] === t.steps[k]; });
      btns.forEach(function (b) { b.disabled = true; });
      finish({ correct: wrong === 0, near: swap, given: got.map(function (s, k) { return (k + 1) + '. ' + s; }).join(' '), ev: ev });
    }, { cls: 'primary', data: { act: 'order-check' } });
    check.disabled = true;
    function paint() {
      btns.forEach(function (b, k) { var p = picked.indexOf(k); b.querySelector('.sh-ord-n').textContent = p >= 0 ? String(p + 1) : ''; b.classList.toggle('is-picked', p >= 0); b.setAttribute('aria-pressed', p >= 0 ? 'true' : 'false'); });
      check.disabled = picked.length !== t.shown.length;
    }
    t.shown.forEach(function (s, k) {
      var b = h('button.sh-ord', { type: 'button', data: { k: k }, 'aria-pressed': 'false' }, h('span.sh-ord-n', { 'aria-hidden': 'true' }), X().txt(s, t.lang));
      b.addEventListener('click', function () {
        if (fin) return;
        var p = picked.indexOf(k);
        if (p >= 0) picked.splice(p, 1); else picked.push(k);
        paint();
      });
      btns.push(b); list.appendChild(b);
    });
    box.appendChild(list);
    var clear = M.ui.button(C().orderClear, function () { if (!fin) { picked = []; paint(); } }, { cls: 'quiet small', data: { act: 'order-clear' } });
    var idk = M.ui.idkButton({ onIdk: function (ev) { if (fin) return; fin = true; finish(M.ui.idkResult({ ev: ev })); } });
    el.appendChild(h('div.sh-row', clear, check));
    el.appendChild(idk.el);
  }
  function recall(t, el, host, finish) {
    var h = M.ui.h, fin = false;
    el.appendChild(top(t));
    el.appendChild(h('h2.sh-part-h', t.part || t.title));
    el.appendChild(M.exu.ask(askOf(t)));
    var ta = h('textarea.sh-recall', { rows: 4, 'aria-label': C().rcPh, placeholder: C().rcPh, spellcheck: 'false' });
    var area = h('div.sh-tick');
    var go = M.ui.button(C().rcShow, function () {
      if (fin) return;
      ta.readOnly = true; go.hidden = true;
      var found = M.shelfForms.found(ta.value, t.ideas, t.lang || 'en'), ticked = {};
      var list = h('ul.sh-ticks');
      t.ideas.forEach(function (x) {
        var f = found.indexOf(x.id) >= 0;
        var box = h('input', { type: 'checkbox', checked: f, disabled: f, data: { idea: x.id } });
        box.addEventListener('change', function () { ticked[x.id] = box.checked; });
        list.appendChild(h('li' + (f ? '.is-found' : ''), h('label.sh-tick-row', box, X().txt(x.text, t.lang), f ? h('span.label', ' · ' + C().rcFound) : null)));
      });
      area.appendChild(h('p', h('b', found.length ? C().rcTick : C().tickPick)));
      area.appendChild(list);
      area.appendChild(h('p.label', C().tickNote));
      var done = M.ui.button(C().rcDone, function () {
        if (fin) return; fin = true;
        t.out = { found: found, ticked: Object.keys(ticked).filter(function (k) { return ticked[k]; }) };
        finish({ correct: found.length + t.out.ticked.length >= Math.ceil(t.ideas.length / 2), skipFeedback: true });
      }, { cls: 'primary big', data: { act: 'rc-done' } });
      area.appendChild(h('div.sh-row', done));
    }, { cls: 'primary big', data: { act: 'rc-show' } });
    el.appendChild(ta);
    el.appendChild(h('div.sh-row', go));
    el.appendChild(area);
  }
  function selfCheck(t, el, host, finish) {
    var h = M.ui.h, fin = false;
    el.appendChild(top(t));
    el.appendChild(M.exu.ask(C().ask.ak));
    var area = h('div.sh-tick');
    var go = M.ui.button(C().akShow, function () {
      go.hidden = true;
      area.appendChild(h('p', h('b', C().akMine + ' '), X().txt(t.answer, t.lang)));
      if (t.quote) area.appendChild(h('blockquote.sh-quote', X().txt(t.quote, t.lang)));
      area.appendChild(h('p', C().selfQ));
      var row = h('div.sh-row.sh-self');
      ['yes', 'part', 'no'].forEach(function (k) {
        row.appendChild(M.ui.button(C().self[k], function () { if (fin) return; fin = true; t.out = { self: k }; finish({ correct: k === 'yes', skipFeedback: true }); }, { cls: k === 'yes' ? 'primary' : '', data: { self: k } }));
      });
      area.appendChild(row);
    }, { cls: 'primary big', data: { act: 'ak-show' } });
    el.appendChild(h('div.sh-row', go));
    el.appendChild(area);
  }
  // study steps: reread (with the stated reason), Bridge (one line about where it matters), make your own question
  function study(t, el, host) {
    var h = M.ui.h, done = function () { host.done({ correct: true, skipFeedback: true }); };
    el.classList.add('sh-ex');
    if (t.step === 'reread') {
      el.appendChild(X().tagLine(t, C().reread));
      el.appendChild(h('p.sh-why', t.why));
      if (Array.isArray(t.text)) el.appendChild(h('ol.sh-steps', t.text.map(function (s) { return h('li' + (s === t.focus ? '.is-focus' : ''), X().txt(s, t.lang)); })));
      else el.appendChild(X().paragraphs(t.text, t.lang));
      el.appendChild(h('div.sh-row', M.ui.button(C().rereadDone, done, { cls: 'primary big', data: { act: 'reread-done' } })));
      return;
    }
    var isAsk = t.step === 'ask';
    el.appendChild(X().tagLine(t, isAsk ? C().tags.ak : C().tags.bridge));
    el.appendChild(h('blockquote.sh-quote', X().txt(t.quote, t.lang)));
    var q = h('textarea.sh-note-in', { rows: 2, maxlength: '300', 'aria-label': isAsk ? C().askQ : C().bridgeAsk, placeholder: isAsk ? C().askStems[0] + '…' : C().bridgePh });
    var a = isAsk ? h('textarea.sh-note-in', { rows: 2, maxlength: '600', 'aria-label': C().askA, placeholder: C().askA }) : null;
    if (isAsk) {
      el.appendChild(M.exu.ask(C().askMake));
      el.appendChild(h('div.sh-stems', C().askStems.map(function (s) { return M.ui.button(s + '…', function () { q.value = s + ' '; M.ui.focus(q); }, { cls: 'small quiet' }); })));
    } else el.appendChild(M.exu.ask(C().bridgeAsk));
    el.appendChild(q); if (a) el.appendChild(a);
    var save = M.ui.button(isAsk ? C().askSave : C().bridgeSave, function () {
      var v = q.value.trim();
      if (!v) return;
      if (isAsk) { if (M.app.shelf) M.app.shelf.addQuestion(t.doc, t.idea, v, a.value.trim()); t.out = { q: 1 }; }
      else { if (M.app.shelf) M.app.shelf.addBridge(t.doc, t.idea, v); t.out = { text: 1 }; }
      done();
    }, { cls: 'primary', data: { act: 'note-save' } });
    el.appendChild(h('div.sh-row', M.ui.button(isAsk ? C().askSkip : C().bridgeSkip, done, { cls: 'quiet', data: { act: 'note-skip' } }), save));
  }

  var LAYOUT = { type: typed, choice: choice, order: order, recall: recall, self: selfCheck };
  function layoutKey(t) { return 'sh-' + (t.probe ? 'probe' : t.fmt); }
  // a demo idea for the practice rounds (never the player's own material)
  function demo(fmt, rng) {
    var s = 'Bees make honey from ' + M.shelfForms.BLANK + ', the sweet liquid inside flowers.';
    if (fmt === 'type') return { fmt: 'type', form: 'cz', stem: s, answer: 'nectar', lang: 'en', title: 'Practice', noHint: false };
    if (fmt === 'choice') { var o = M.exu.shuffle(rng, ['nectar', 'pollen', 'wax']); return { fmt: 'choice', form: 'rg', stem: s, answer: 'nectar', options: o, answerIdx: o.indexOf('nectar'), lang: 'en', title: 'Practice' }; }
    if (fmt === 'order') { var st = ['Fill the kettle', 'Boil the water', 'Pour it over the tea']; return { fmt: 'order', form: 'or', steps: st, shown: [st[2], st[0], st[1]], answer: st.join(' → '), lang: 'en', title: 'Practice' }; }
    if (fmt === 'recall') return { fmt: 'recall', form: 'rc', part: 'Honey', title: 'Practice', lang: 'en', ideas: [{ id: 'a', text: 'Bees make honey from nectar.', terms: ['nectar'] }, { id: 'b', text: 'Sealed honey keeps for years because it holds little water.', terms: ['water', 'years'] }] };
    if (fmt === 'self') return { fmt: 'self', form: 'ak', cue: 'Why does sealed honey keep so long?', answer: 'It holds very little water.', lang: 'en', title: 'Practice' };
    return null;
  }
  var CAPTION = {
    type: 'Type the word that fills the gap, then Check. Try it: the answer is “nectar”.',
    choice: 'Tap the word that fills the gap. Try it: tap “nectar”.',
    order: 'Tap the steps in the order they happen, then Check. Try it: kettle, boil, pour.',
    recall: 'Type or just think what you remember, then check yourself: ideas whose key words you typed count by themselves.',
    self: 'Answer in your head, show your own answer, then say how it went.'
  };
  function practiceSpec(t, rng) {
    var fmt = t.probe ? 'type' : t.fmt, d = demo(fmt, rng);
    if (!d) return null;
    return { key: layoutKey(t), caption: CAPTION[fmt], answerIdx: d.answerIdx, answer: fmt === 'order' ? d.answer : d.answer || 'nectar',
      build: function (el, finish) {
        if (fmt === 'recall') { d.out = null; LAYOUT.recall(d, el, { hint: function () {} }, function (r) { finish({ correct: true }); }); return; }
        if (fmt === 'self') { LAYOUT.self(d, el, { hint: function () {} }, function () { finish({ correct: true }); }); return; }
        LAYOUT[fmt](d, el, { hint: function () {} }, function (r) { finish({ correct: !!r.correct, idk: !!r.idk }); });
      } };
  }

  function render(t, host) {
    var el = host.el;
    el.classList.add('sh-ex');
    if (t.fmt === 'study') return study(t, el, host);
    var lay = LAYOUT[t.fmt];
    if (!lay) { host.done({ correct: false, skipFeedback: true }); return; }
    var draw = function () {
      lay(t, el, host, function (r) {
        // the feedback quotes the player's text, so it waits for Next (show.stay), and carries the free flag (show.node)
        if (!r.skipFeedback) { r.show = show(t); r.show.stay = true; r.show.node = flagBtn(t); }
        r.x = { form: t.form || null, nov: t.novel ? 1 : 0, pr: t.probe || 0, held: t.held ? 1 : 0, self: r.skipFeedback ? 1 : 0, stage: t.stage || null };
        host.done(r);
      });
    };
    if (M.exTutor && M.exTutor.wrap) M.exTutor.wrap(host, layoutKey(t), function () { return practiceSpec(t, host.rng); }, draw);
    else draw();
  }
  // after a miss or "I don't know": the sentence from the text, the answer, the flag, then the player gives it once
  function reproduce(t, env, done) {
    var h = M.ui.h, el = env.el;
    el.classList.add('sh-ex');
    if (t.quote) el.appendChild(h('blockquote.sh-quote', X().txt(t.quote, t.lang)));
    if (t.fmt === 'choice') { M.ex.reproduce({ answer: t.answer, options: t.options, answerIdx: t.answerIdx, check: null }, el, { content: env.content, rng: env.rng, touch: false, onDone: done }); return; }
    if (t.fmt === 'type') {
      var note = h('p.repro-note', { role: 'status' }), box = h('div.repro', h('p.repro-ask', (M.plain && M.plain.words && M.plain.words.reproEnter) || C().reproEnter));
      var w = M.ui.romaji({ mode: 'text', label: C().typeLabel, placeholder: C().typePh, onSubmit: function (v) {
        if (M.shelfForms.check(v, t.answer, t.lang || 'en', {}).ok) { w.lock(); box.classList.add('done'); done(); }
        else { note.textContent = C().reproCopy(t.answer); if (w.clear) w.clear(); }
      } });
      box.appendChild(w.el); box.appendChild(note); el.appendChild(box);
      if (w.focus) setTimeout(function () { w.focus(); }, 0);
      return;
    }
    var ok = M.ui.button(C().gotIt, done, { cls: 'primary', data: { act: 'repro-ok' } });
    el.appendChild(h('div.sh-row', ok));
  }
  M.ex.register('shelf', { title: 'The Shelf', tag: 'shelf', render: render, reproduce: reproduce });
  M.exShelf = Object.assign(M.exShelf || {}, { layoutKey: layoutKey, demo: demo, askOf: askOf });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
