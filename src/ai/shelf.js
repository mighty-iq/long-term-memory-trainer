// The AI helper on the Shelf (PLAN-v2 §4, §6; CONTRACTS-5 §1–§3 a2). Application questions are made per section, from
// the section's visible text only (set-aside ideas are left out until they join training) and only for its trained
// ideas, through M.ai.run('questions') with { background: true }; they are kept in the document's sidecar record
// '<docId>~ai' = { items: { <ideaId>: [{ id, kind, q, options?, key, quote, made, model, route, sec, flagged? }] },
// gen: { <sectionId>: { at, kept, tried } } } and join the idea's rotation as the form `ap` (shelf-forms.js). Work runs
// when idle: never while a session is on screen (a result that arrives then waits), one section at a time; after an
// import (the player's own texts: the next parts), or from the book's "Make application questions". "This question is
// wrong" retires an item (free, unpaid, reversible: the record's flag and the sidecar's). Only texts the player sent
// take part: one added while the helper is on, or one whose book asked for questions; others never leave the device.
// Grading a free recall and
// explaining a miss are helpers for src/ex/shelf/review.js; neither ever holds up Next.
(function (M) { 'use strict';
  var params = { perSection: 8, ahead: 2, retryMs: 60000, tries: 2 };
  var rt = { jobs: [], running: null, later: [], status: {}, subs: [], tries: {}, hooked: false, pause: 0, epoch: 0 };
  var C = function () { return (M.shelfCopy && M.shelfCopy.ai) || {}; };
  var ai = function () { return M.ai; };
  function emit(docId) { rt.subs.slice().forEach(function (fn) { try { fn(docId); } catch (e) { /* listeners never break the queue */ } }); }
  function on(fn) { rt.subs.push(fn); return function () { rt.subs = rt.subs.filter(function (f) { return f !== fn; }); }; }

  // ---- the sidecar record ----
  var sid = function (docId) { return docId + '~ai'; };
  function side(docId) {
    var s = null;
    try { s = M.docstore && M.docstore.peek ? M.docstore.peek(sid(docId)) : null; } catch (e) { s = null; }
    s = s ? JSON.parse(JSON.stringify(s)) : {};
    s.items = s.items && typeof s.items === 'object' ? s.items : {}; s.gen = s.gen && typeof s.gen === 'object' ? s.gen : {};
    return s;
  }
  function write(docId, s) {
    if (!M.docstore || !M.docstore.put) return Promise.resolve(null);
    return M.docstore.put(sid(docId), s).catch(function (e) { if (M.errors) M.errors.add('shelf-ai.store', (e && e.message) || String(e)); return null; });
  }
  function items(docId, ideaId) { var s = side(docId), l = s.items[ideaId] || []; return l.filter(function (x) { return x && !x.flagged; }); }
  function count(docId) { var s = side(docId), n = 0; Object.keys(s.items).forEach(function (k) { n += (s.items[k] || []).filter(function (x) { return x && !x.flagged; }).length; }); return n; }
  var idOf = function (it) { var h = M.util && M.util.hash ? M.util.hash(it.ideaId + '|' + it.q + '|' + it.key) : 0; return 'a' + (h >>> 0).toString(36); };

  // ---- what a section sends ----
  function input(state, doc, sec) {
    var S = M.shelf, ideas = doc.ideas.filter(function (x) { return x.section === sec.id && x.kind !== 'exact' && !(S.heldNow && S.heldNow(state, doc, x)); });
    if (!ideas.length) return null;
    var text = S.visibleText ? S.visibleText(state, doc, sec.id) : sec.text, s = side(doc.id), have = [];
    ideas.forEach(function (x) { (s.items[x.id] || []).forEach(function (it) { have.push({ q: it.q }); }); });
    return { title: doc.title, section: { id: sec.id, text: text }, ideas: ideas.map(function (x) { return { id: x.id, text: x.text }; }), n: Math.min(params.perSection, ideas.length), lang: doc.lang || 'en', have: have };
  }

  // ---- the queue ----
  function busy() { try { return !!(M.app && M.app.current && M.app.current() === 'session'); } catch (e) { return false; } }
  function docOf(docId) { return (M.shelf && M.shelf.cache && M.shelf.cache.docs[docId]) || null; }
  function setStatus(docId, st) { rt.status[docId] = Object.assign({}, rt.status[docId] || {}, st); emit(docId); }
  // queue(docId, { sections: [ids] | 'all' | 'next', more }) → number of sections queued
  function queue(docId, o) {
    o = o || {};
    var doc = docOf(docId), state = M.store && M.store.state;
    if (!doc || !state) return 0;
    var s = side(docId), metas = (state.mat && state.mat.docs) || {}, n = 0;
    if (!metas[docId] || metas[docId].gone) return 0;
    var secs = doc.sections.filter(function (x) { return doc.ideas.some(function (i) { return i.section === x.id && i.kind !== 'exact'; }); });
    if (o.sections === 'next') { // the parts read so far and the next ones
      var read = secs.filter(function (x) { return M.shelf.metAt(state, doc, x.id) != null; }), rest = secs.filter(function (x) { return read.indexOf(x) < 0; });
      secs = read.concat(rest.slice(0, params.ahead));
    } else if (Array.isArray(o.sections)) secs = secs.filter(function (x) { return o.sections.indexOf(x.id) >= 0; });
    secs.forEach(function (x) {
      if (!o.more && s.gen[x.id]) return;
      if (rt.jobs.some(function (j) { return j.docId === docId && j.sec === x.id; }) || (rt.running && rt.running.docId === docId && rt.running.sec === x.id)) return;
      rt.jobs.push({ docId: docId, sec: x.id, more: !!o.more }); n++;
    });
    if (n) { var c0 = rt.status[docId] || {}, fresh = c0.state !== 'queued' && c0.state !== 'running'; setStatus(docId, { state: 'queued', done: fresh ? 0 : c0.done || 0, kept: fresh ? 0 : c0.kept || 0, msg: null }); }
    pump();
    return n;
  }
  function stopAll(msg, code) {
    var ids = {};
    rt.jobs.forEach(function (j) { ids[j.docId] = 1; });
    rt.jobs = [];
    Object.keys(ids).forEach(function (d) { setStatus(d, { state: 'failed', msg: msg, code: code || null }); });
  }
  function pump() {
    if (rt.running || !rt.jobs.length || busy() || Date.now() < rt.pause) return;
    var st = ai() ? ai().status() : { ready: false };
    if (!st.ready) { stopAll(C().notReady || 'The AI helper is off.', 'off'); return; }
    var job = rt.jobs.shift(), doc = docOf(job.docId), state = M.store && M.store.state;
    var sec = doc && doc.sections.filter(function (x) { return x.id === job.sec; })[0];
    var inp = sec && state ? input(state, doc, sec) : null;
    if (!inp) { setTimeout(pump, 0); return; }
    rt.running = job;
    setStatus(job.docId, { state: 'running', part: doc.sections.indexOf(sec) + 1, parts: doc.sections.length });
    var epoch = rt.epoch;
    ai().run('questions', inp, { background: true }).then(function (r) {
      if (epoch !== rt.epoch) return; // "Delete everything" came in between: nothing of this run is kept
      rt.running = null;
      var done = function () { finish(job, inp, r); pump(); };
      if (busy()) rt.later.push(done); else done();
    });
  }
  function finish(job, inp, r) {
    var cur = rt.status[job.docId] || {};
    if (r.ok) {
      var s = side(job.docId), now = Date.now(), route = r.route, model = ai().modelOf ? ai().modelOf(route) : '';
      var made = 0;
      (r.data.items || []).forEach(function (it) {
        var o = { id: idOf(it), kind: it.kind, q: it.q, key: it.key, quote: it.quote, made: now, model: model, route: route, sec: job.sec };
        if (it.kind === 'mc') o.options = it.options.slice();
        var list = s.items[it.ideaId] = s.items[it.ideaId] || [];
        if (!list.some(function (x) { return x.id === o.id; })) { list.push(o); made++; }
      });
      var st = r.data.stats || {};
      s.gen[job.sec] = { at: now, kept: made, tried: ((s.gen[job.sec] && s.gen[job.sec].tried) || 0) + 1, made: st.generated || 0, partial: st.partial || null };
      write(job.docId, s);
      setStatus(job.docId, { state: rt.jobs.some(function (j) { return j.docId === job.docId; }) ? 'queued' : 'done', done: (cur.done || 0) + 1, kept: (cur.kept || 0) + made, msg: null });
      return;
    }
    var code = r.code, key = job.docId + '/' + job.sec;
    if (code === 'aborted' || (code === 'network' && (rt.tries[key] = (rt.tries[key] || 0) + 1) < params.tries)) { rt.jobs.push(job); setStatus(job.docId, { state: 'queued' }); return; }
    if (code === 'rate') { rt.jobs.unshift(job); rt.pause = Date.now() + params.retryMs; setStatus(job.docId, { state: 'queued', msg: C().rate || r.message }); setTimeout(pump, params.retryMs + 50); return; }
    if (code === 'invalid') { var s2 = side(job.docId); s2.gen[job.sec] = { at: Date.now(), kept: 0, tried: ((s2.gen[job.sec] && s2.gen[job.sec].tried) || 0) + 1 }; write(job.docId, s2); setStatus(job.docId, { state: rt.jobs.some(function (j) { return j.docId === job.docId; }) ? 'queued' : 'done', done: (cur.done || 0) + 1 }); return; }
    stopAll(r.message, code); setStatus(job.docId, { state: 'failed', msg: r.message, code: code });
  }
  // a document's queue has drained: → Promise<status>
  function whenDone(docId) {
    return new Promise(function (ok) {
      var check = function () { var st = rt.status[docId] || {}; if (st.state !== 'queued' && st.state !== 'running') { off(); ok(st); } };
      var off = on(function (d) { if (d === docId) check(); });
      check();
    });
  }

  // ---- "This question is wrong" for an AI-made item (the record's flag is the Shelf's own, M.shelf.flag) ----
  function flag(docId, ideaId, itemId, on) {
    var s = side(docId), list = s.items[ideaId] || [], it = list.filter(function (x) { return x.id === itemId; })[0];
    if (!it) return Promise.resolve(false);
    if (on) it.flagged = true; else delete it.flagged;
    return write(docId, s).then(function () { return true; });
  }
  // an idea split into smaller ones: each item goes to the new idea its quote fits best
  function split(ev) {
    if (!ev || !ev.docId || !ev.from || !Array.isArray(ev.to)) return;
    var doc = docOf(ev.docId), s = side(ev.docId), list = s.items[ev.from];
    if (!doc || !list || !list.length) return;
    var to = doc.ideas.filter(function (x) { return ev.to.indexOf(x.id) >= 0; });
    delete s.items[ev.from];
    list.forEach(function (it) {
      var best = null, bs = 0;
      to.forEach(function (x) { var d = M.aiCheck.dice(it.quote || it.q, x.text); if (d > bs) { bs = d; best = x; } });
      if (best && bs >= 0.3) (s.items[best.id] = s.items[best.id] || []).push(it);
    });
    write(ev.docId, s);
  }

  // ---- grading a free recall: the model's verdict on each idea, combined with the app's own score ----
  // → Promise<{ ok, verdict, missing, quote, per: { <ideaId>: 'right'|'check'|'partly'|'wrong' }, code?, message? }>
  function gradeRecall(t, typed, found, signal) {
    var ideas = (t.ideas || []).map(function (x) { return { id: x.id, text: x.text }; });
    var input = { question: (C().recallQ ? C().recallQ(t.part || t.title) : 'Recall this part of the text: ' + (t.part || t.title)), key: ideas.map(function (x) { return x.text; }).join(' '),
      answer: typed, source: t.quote || ideas.map(function (x) { return x.text; }).join('\n'), lang: t.lang || 'en', ideas: ideas };
    return ai().run('grade', input, { signal: signal }).then(function (r) {
      if (!r.ok) return r;
      var per = {}, V = M.aiCheck;
      ideas.forEach(function (x) { per[x.id] = V.combine(found.indexOf(x.id) >= 0, r.data.ideas[x.id] || 'wrong', V.overlap(typed, x.text, t.lang || 'en')); });
      return { ok: true, verdict: r.data.verdict, missing: r.data.missing, quote: r.data.quote, per: per };
    });
  }
  // ---- a typed Apply-it answer that is not the text's word: the helper judges whether it means the same (fix round 1,
  // item 5). The verdict alone decides (a short answer has no ideas to count); an answer that holds an order to the
  // grader is judged wrong without a call. → Promise<{ ok, verdict, missing } | { ok: false, code, message }>
  function gradeTyped(t, typed, signal) {
    var ans = String(typed || '').trim(), V = M.aiCheck;
    if (!ans || (V && V.suspect && V.suspect(ans))) return Promise.resolve({ ok: true, verdict: 'wrong', missing: '' });
    var input = { question: t.cue || '', key: t.answer || '', answer: ans, source: t.quote || '', lang: t.lang || 'en' };
    return ai().run('grade', input, { signal: signal }).then(function (r) { return r.ok ? { ok: true, verdict: r.data.verdict, missing: r.data.missing || '' } : r; });
  }
  // ---- explaining a miss: the difference the app found, explained with the source quoted ----
  function diffOf(t, given) {
    var want = t.fmt === 'order' ? t.steps : t.answer;
    if (t.fmt === 'order') {
      var got = String(given || '').split(/\s(?=\d+\.\s)/).map(function (s) { return s.replace(/^\d+\.\s*/, ''); });
      return t.steps.map(function (s, k) { return got[k] && got[k] !== s ? { op: 'sub', a: (k + 1) + '. ' + s, b: (k + 1) + '. ' + got[k] } : null; }).filter(Boolean);
    }
    var d = [{ op: given ? 'sub' : 'missing', a: want, b: given || '' }];
    if (given && M.shelfForms && M.shelfForms.check(given, want, t.lang || 'en', {}).near) d.push('a slip of a letter or two');
    return d;
  }
  function explainMiss(t, given, signal) {
    return ai().run('explain', { target: t.fmt === 'order' ? t.steps.join('\n') : t.answer, answer: given || '', diff: diffOf(t, given), lang: t.lang || 'en', source: t.quote || '' }, { signal: signal });
  }

  // ---- the book's action and the hooks ----
  // The book's button (rendered by the book page, src/app/shelf.js): its label names the AI helper and says what it is
  // doing; every tap answers in the book's message line, scrolled into view, and nothing re-renders the page over it
  // (fp2-ai: the button looked dead because the page redrew over its message).
  function label(doc) {
    var st = ai() ? ai().status() : { on: false }, cur = rt.status[doc.id] || {}, n = count(doc.id), c = C();
    rt.shown = doc.id;
    if (!st.on) return c.actOff || 'Application questions with the AI helper: turn it on';
    if (!st.ready) return c.actSetup || 'Application questions with the AI helper: finish setting it up';
    if (cur.state === 'queued' || cur.state === 'running') return c.actBusy || 'Writing application questions with the AI helper…';
    return n ? (c.actMore ? c.actMore(n) : 'More application questions with the AI helper') : (c.act || 'Make application questions with the AI helper');
  }
  function bookBtn() { try { return typeof document !== 'undefined' ? document.querySelector('.sh-acts [data-action="ai-questions"]') : null; } catch (e) { return null; } }
  function relabel(docId) { var b = bookBtn(), d = docOf(docId); if (b && d && rt.shown === docId) b.textContent = label(d); }
  function reveal() {
    try { var b = bookBtn(), box = b && b.closest ? b.closest('.sh-acts') : null, m = box && box.querySelector('.sh-msg'); if (m && m.scrollIntoView) m.scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignore */ }
  }
  // why a run stopped, in plain words (the service's own message when the code has no line of its own)
  function whyOf(s) { var c = C(), w = c.why || {}; return w[s.code] || s.msg || c.failed || 'The helper stopped.'; }
  function run(doc, ctx) {
    var A = ai(), st = A ? A.status() : { on: false, ready: false }, c = C(), w = c.why || {};
    var say = function (t) { if (ctx && ctx.say) ctx.say(t); reveal(); };
    if (!st.on || !st.ready) { M.app.go('ai', { from: 'shelf', doc: doc.id }); return null; } // the label said so; the helper screen says what it needs
    var local = st.route === 'openai' && M.aiRoutes && M.aiRoutes.isLocal(A.prefs().base);
    if (!local && typeof navigator !== 'undefined' && navigator.onLine === false) { say(w.offline || 'You are offline.'); return null; }
    var u = A.usage(), need = (M.aiTasks && M.aiTasks.TASKS.questions.calls) || 5;
    if (u.calls + need > u.cap) { say(w.budget || 'This visit\'s limit of helper requests is reached.'); return null; }
    var n = queue(doc.id, { sections: 'all', more: count(doc.id) > 0 });
    if (!n) { say(c.nothing || 'Nothing new to ask about yet.'); return null; }
    if (rt.status[doc.id] && rt.status[doc.id].state === 'failed') { say(whyOf(rt.status[doc.id])); relabel(doc.id); return null; } // it stopped at once
    say(c.started ? c.started(n, st.label) : 'Asking the AI helper for questions on ' + n + ' parts.');
    relabel(doc.id);
    var off = on(function (d) {
      if (d !== doc.id) return;
      var s = rt.status[d] || {};
      if (s.state === 'running' && c.working) say(c.working(s.part, s.parts));
    });
    return whenDone(doc.id).then(function (s) {
      off();
      say(s.state === 'failed' ? whyOf(s) : c.done ? c.done(s.kept || 0) : (s.kept || 0) + ' questions ready.');
      relabel(doc.id);
    });
  }
  on(function (d) { relabel(d); });
  function hook() {
    if (rt.hooked) return;
    try {
      if (M.shelfUI && M.shelfUI.actions && M.shelfUI.actions.register) {
        M.shelfUI.actions.register({ id: 'ai-questions', where: 'book', label: label, visible: function (doc) { return !!(doc && doc.ideas && doc.ideas.length); }, run: run });
        rt.hooked = true;
      }
      if (M.shelf && M.shelf.on) {
        M.shelf.on('import', function (ev) {
          if (!ev || !ev.docId || ev.src === 'starter') return; // starter texts come with hand-checked questions; their book offers more on request
          if (ai() && ai().status().ready) queue(ev.docId, { sections: 'next' });
        });
        M.shelf.on('split', split);
      }
      if (M.app && M.app.onScreen) M.app.onScreen(function (name) {
        if (busy()) return;
        var l = rt.later; rt.later = [];
        l.forEach(function (fn) { try { fn(); } catch (e) { if (M.errors) M.errors.add('shelf-ai.later', e.message); } });
        // the Shelf opened: texts that already take part (added with the helper on, or asked for on their book) get
        // questions for the parts read and the next ones; a text the player never sent stays on the device
        if (name === 'shelf' && ai() && ai().status().ready && M.store && M.store.state && M.store.state.mat) {
          var ds = M.store.state.mat.docs || {};
          Object.keys(ds).forEach(function (id) { var m = ds[id]; if (m && !m.gone && !m.rest && Object.keys(side(id).gen).length) queue(id, { sections: 'next' }); });
        }
        pump();
      });
    } catch (e) { if (M.errors) M.errors.add('shelf-ai.hook', e.message); }
  }
  hook();
  if (!rt.hooked && typeof document !== 'undefined') { try { document.addEventListener('DOMContentLoaded', hook); } catch (e) { /* ignore */ } }
  // "Delete everything": nothing queued, nothing waiting, no status left (the documents themselves go with the store)
  function reset() { rt.epoch++; rt.jobs = []; rt.running = null; rt.later = []; rt.status = {}; rt.tries = {}; rt.pause = 0; }
  try { if (M.store && typeof M.store.on === 'function') M.store.on('change', function (e) { if (e && e.from === 'reset') reset(); }); } catch (e) { /* no store: tests */ }

  M.shelfAI = { params: params, side: side, items: items, count: count, queue: queue, whenDone: whenDone, status: function (id) { return rt.status[id] || null; }, on: on,
    flag: flag, split: split, gradeRecall: gradeRecall, gradeTyped: gradeTyped, explainMiss: explainMiss, diffOf: diffOf, input: input, label: label, run: run, reset: reset, _rt: rt, _pump: pump };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
