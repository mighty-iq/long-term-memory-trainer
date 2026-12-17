// The AI helper's tasks (PLAN-v2 §6; CONTRACTS-5 §2–§3; R10 Q2; R11 §4). Each task is a declared record: the tier of
// model it needs, its prompt builder and JSON schema, a token cap, a time limit, the calls it may spend, its validator
// and what the app does without it (fallback, shown by the helper screen). `questions` is a pipeline: 2 generations at
// once (a third when they leave too few items or ideas uncovered), rule checks, then one independent checking pass that
// answers every surviving item without its key and says whether it needs applying an idea or only recall; only items
// whose quote is in the text, whose question copies no run of the text, that break no rule, that the checker answered
// the same way and classed as application survive, and the best of them are kept (one per idea first, two at most).
// Pure apart from the `call` and `rnd` functions core.js passes in.
(function (M) { 'use strict';
  var A = function () { return M.aiCheck; }, P = function () { return M.aiPrompts; };
  var params = { gens: 2, gensMax: 3, perIdea: 2, nMax: 12, longQ: 300 };
  function fail(code, msg) { var e = new Error(msg || code); e.code = code; e.ai = true; return e; }
  // a cleaned answer that fits the schema, or an 'invalid' failure
  function fitted(r, schema) { var f = A().fit(r && r.data, schema); if (!f.ok) throw fail('invalid', 'The answer did not have the expected shape (' + f.why + ').'); return f.value; }
  // the same for an answer that is mostly a list: a bad element is dropped, the rest kept (review C7) → { value, dropped }
  function fittedSome(r, schema, key, fix) {
    var f = A().fitSome(r && r.data, schema, key, fix);
    if (!f.ok) throw fail('invalid', 'The answer did not have the expected shape (' + f.why + ').');
    return { value: f.value, dropped: f.dropped || 0 };
  }
  // a harmless omission a model makes: a typed-answer question without its (empty) options list
  var fixItem = function (it) { if (!('options' in it) && it.kind !== 'mc') it.options = []; return it; };
  function shuffle(list, rnd) { var a = list.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // ---- questions ----
  // the quality of one checked item: its quote sits inside its own idea, a choice question, not overlong
  function score(it, ideas) {
    var idea = ideas.filter(function (x) { return x.id === it.ideaId; })[0], s = 1;
    if (idea) { var q = A().norm(it.quote), t = A().norm(idea.text); if (t.indexOf(q) >= 0 || q.indexOf(t) >= 0) s += 0.5; }
    if (it.kind === 'mc') s += 0.2;
    if (it.q.length > params.longQ) s -= 0.3;
    return s;
  }
  // select(pool, ideas, n): one item per idea first (best first, ideas in reading order), then the next best, two per idea at most
  function select(pool, ideas, n) {
    var by = {}, out = [], count = {};
    pool.forEach(function (it) { (by[it.ideaId] = by[it.ideaId] || []).push(it); });
    Object.keys(by).forEach(function (k) { by[k].sort(function (a, b) { return score(b, ideas) - score(a, ideas) || a.gen - b.gen; }); });
    var order = ideas.map(function (x) { return x.id; }).filter(function (id) { return by[id]; });
    for (var round = 0; round < params.perIdea && out.length < n; round++) {
      for (var i = 0; i < order.length && out.length < n; i++) {
        var id = order[i], it = by[id][round];
        if (it) { out.push(it); count[id] = (count[id] || 0) + 1; }
      }
    }
    return out;
  }
  var covered = function (pool, ideas) { var s = {}; pool.forEach(function (it) { s[it.ideaId] = 1; }); return ideas.filter(function (x) { return s[x.id]; }).length; };
  // input: { title, section: { id, text }, ideas: [{ id, text }], n, lang, have?: [{ q }] }
  // → { items: [{ ideaId, kind, q, options?, key, quote }], stats: { gens, generated, kept, dropped: { <why>: n }, checked, agreed, partial } }
  function questions(input, ctx) {
    var ideas = (input.ideas || []).filter(function (x) { return x && x.id && x.text; });
    var text = (input.section && input.section.text) || '', lang = input.lang || 'en';
    // sentences aimed at an AI never leave the device: out of the ideas, and the material is then rebuilt from the ideas
    // that may leave (also when such text sits outside every idea, in a heading or a fragment)
    var gone = ideas.filter(function (x) { return A().suspect(x.text); });
    if (gone.length || A().suspect(text)) {
      ideas = ideas.filter(function (x) { return gone.indexOf(x) < 0; });
      text = ideas.map(function (x) { return x.text; }).join(lang === 'ja' ? '' : ' ');
    }
    if (!ideas.length || !text.trim()) return Promise.reject(fail('invalid', 'Nothing to make questions from.'));
    var n = Math.max(1, Math.min(params.nMax, input.n || ideas.length)), pool = [];
    var st = { gens: 0, generated: 0, kept: 0, dropped: {}, checked: 0, agreed: 0, partial: null, withheld: gone.length }, answered = { gen: 0, check: 0 }, lastErr = null;
    var drop = function (why) { st.dropped[why] = (st.dropped[why] || 0) + 1; };
    var trace = function (x) { if (typeof ctx.trace === 'function') { try { ctx.trace(x); } catch (e) { /* a trace never breaks the run */ } } };
    var hard = function (e) { return e && /^(off|refused|rate|budget|aborted)$/.test(e.code); };
    // one generation → its answer's items (rule checks come later, in order, so duplicates across generations go)
    function gen(g) {
      st.gens++;
      var req = P().questions({ title: input.title, section: { id: input.section.id, text: text }, ideas: ideas, n: n, lang: lang }, { rnd: ctx.rnd, gen: g });
      return ctx.call(req).then(function (r) {
        var f = fittedSome(r, req.schema, 'items', fixItem), list = f.value.items || [];
        answered.gen++; st.generated += list.length + f.dropped;
        for (var d = 0; d < f.dropped; d++) drop('bad shape');
        return { g: g, list: list };
      })
        .catch(function (e) { if (hard(e)) throw e; lastErr = lastErr || e; drop('generation failed'); return { g: g, list: [] }; });
    }
    // rule checks for generations in order, then one checking pass that answers every surviving item without its key
    function vet(results) {
      var cand = [];
      results.forEach(function (res) {
        var v = A().items(res.list, { text: text, lang: lang, ideas: ideas, have: pool.concat(cand, input.have || []) });
        v.dropped.forEach(function (d) { drop(d.why); trace({ stage: 'rules', gen: res.g, item: d.item, kept: false, why: d.why }); });
        v.kept.forEach(function (it) { it.gen = res.g; cand.push(it); });
      });
      if (!cand.length) return null;
      var sent = cand.map(function (it, k) { return { n: k + 1, kind: it.kind, q: it.q, options: it.kind === 'mc' ? shuffle(it.options, ctx.rnd) : [] }; });
      var creq = P().check({ section: { text: text }, lang: lang, items: sent }, { rnd: ctx.rnd });
      return ctx.call(creq).then(function (cr) {
        var ans = {};
        (fittedSome(cr, creq.schema, 'answers').value.answers || []).forEach(function (a) { if (a && !ans[a.n]) ans[a.n] = a; }); // an answer that does not fit leaves its item unchecked (dropped)
        answered.check++;
        cand.forEach(function (it, k) {
          st.checked++;
          var a = ans[k + 1], ok = !!a && A().agree(it, a, sent[k].options, lang), recall = ok && a.level === 'recall';
          var why = !a ? 'not checked' : !ok ? 'checker disagreed' : recall ? 'recall, not application' : null;
          trace({ stage: 'check', gen: it.gen, item: it, kept: ok && !recall, why: why, answer: a || null, sent: sent[k].options });
          if (ok) st.agreed++;
          if (!ok) drop(why);
          else if (recall) drop('recall, not application'); // the Shelf's own forms already ask for recall
          else pool.push(it);
        });
        return null;
      }).catch(function (e) { if (hard(e)) throw e; lastErr = e; cand.forEach(function () { drop('not checked'); }); return null; }); // never keep an unchecked item
    }
    var first = [];
    for (var g = 0; g < params.gens; g++) first.push(gen(g));
    return Promise.all(first).then(vet).then(function () {
      // a third generation when the first two left too few items or ideas without one
      if (params.gensMax > params.gens && (pool.length < n || covered(pool, ideas) < Math.min(n, ideas.length))) return gen(params.gens).then(function (res) { return vet([res]); });
      return null;
    }).then(function () { return finish(); }, function (e) {
      if (pool.length && hard(e) && e.code !== 'aborted') { st.partial = e.code; return finish(); } // keep what was checked before a limit hit
      throw e;
    });
    function finish() {
      // nothing came back at all (every generation or every check failed): the caller hears the error and may try later
      if (!pool.length && lastErr && (!answered.gen || !answered.check) && !st.partial) throw lastErr;
      var items = select(pool, ideas, n).map(function (it) { var o = { ideaId: it.ideaId, kind: it.kind, q: it.q, key: it.key, quote: it.quote }; if (it.kind === 'mc') o.options = it.options.slice(); return o; });
      st.kept = items.length;
      return { items: items, stats: st };
    }
  }

  // ---- check (also offered alone): answers items without keys → { answers: { <n>: { pick, answer, single } } }
  function check(input, ctx) {
    var req = P().check(input, { rnd: ctx.rnd });
    return ctx.call(req).then(function (r) { var o = {}; (fittedSome(r, req.schema, 'answers').value.answers || []).forEach(function (a) { if (a && !o[a.n]) o[a.n] = { pick: a.pick, answer: a.answer, single: a.single }; }); return { answers: o }; });
  }
  // ---- grade: { question, key, answer, source, lang, ideas? } → { verdict, missing, quote, ideas: { <id>: verdict } }
  function grade(input, ctx) {
    if (!String(input.answer || '').trim()) return Promise.resolve({ verdict: 'wrong', missing: '', quote: '', ideas: {} }); // nothing typed: no call
    var req = P().grade(input, { rnd: ctx.rnd });
    return ctx.call(req).then(function (r) {
      var d = r && r.data;
      // a grade without its notes is still a grade: missing, quote and the per-idea list default to empty
      if (d && typeof d === 'object' && !Array.isArray(d)) { d = Object.assign({}, d); if (typeof d.missing !== 'string') d.missing = ''; if (typeof d.quote !== 'string') d.quote = ''; if (!Array.isArray(d.ideas)) d.ideas = []; }
      return A().grade(fittedSome({ data: d }, req.schema, 'ideas').value, { source: input.source, lang: input.lang, ideas: input.ideas });
    });
  }
  // ---- explain: { target, answer, diff, lang, source? } → { text }
  function explain(input, ctx) {
    var req = P().explain(input, { rnd: ctx.rnd });
    return ctx.call(req).then(function (r) { var v = A().explain(fitted(r, req.schema)); if (!v) throw fail('invalid', 'The explanation was empty.'); return v; });
  }
  function test(input, ctx) {
    var req = P().test();
    return ctx.call(req).then(function (r) { var v = fitted(r, req.schema); if (v.ok !== true) throw fail('invalid', 'The test answer was not as expected.'); return { ok: true }; });
  }

  // The records. calls: the most model calls one run may spend (the budget is checked before a run starts).
  var TASKS = {
    questions: { id: 'questions', tier: 'mid', checkTier: 'small', maxOut: 3200, checkOut: 1400, timeoutMs: 180000, calls: 5, run: questions,
      fallback: 'Questions: the Shelf keeps asking its own kinds (gaps, names, what comes next, steps in order, recall a part).' },
    check: { id: 'check', tier: 'small', maxOut: 1400, timeoutMs: 60000, calls: 1, run: check, fallback: 'Items that were not checked are never kept.' },
    grade: { id: 'grade', tier: 'small', maxOut: 450, timeoutMs: 30000, calls: 1, run: grade, fallback: 'Grading: you check your own answer against the text.' },
    explain: { id: 'explain', tier: 'small', maxOut: 420, timeoutMs: 30000, calls: 1, run: explain, fallback: 'Explanations: the marked differences show what changed.' },
    test: { id: 'test', tier: 'small', maxOut: 40, timeoutMs: 25000, calls: 1, run: test, fallback: '' }
  };
  // the cap and tier a request gets: generation on the mid tier, the checking pass on the small one
  function shape(rec, req) {
    if (req.task === 'check') return { tier: rec.checkTier || 'small', maxOut: rec.checkOut || TASKS.check.maxOut };
    return { tier: rec.tier, maxOut: rec.maxOut };
  }

  M.aiTasks = { params: params, TASKS: TASKS, get: function (id) { return Object.prototype.hasOwnProperty.call(TASKS, id) ? TASKS[id] : null; }, shape: shape, select: select, score: score };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
