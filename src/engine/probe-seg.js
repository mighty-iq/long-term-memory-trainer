// Probe openers (CONTRACTS-2 §5): the segments 'probe-n2' … 'probe-f2'. Whatever id the plan asks for, the opener runs the
// parts M.probes.planParts finds due (delayed tests first, then one new run) inside its budget. Each part: an intro with
// the one-line expectation rating (and "Not now"), its instructions (the tutorial on a probe's first run), then blocks that
// the probe screens run as single trials; the screen writes the answers into trial.out before host.done, and record()
// scores them into state.probes. Every step skips feedback (logged ns:1, never in a session's tallies). Pure.
// v2.0: the Story check (wr: read, a filled pause, tell it back; a week later tell it back again) and the Line span (sp).
(function (M) { 'use strict';
  const T = () => M.probeTasks, PR = () => M.probes;
  // kana → romaji from the content's own kana labels (っ doubles the next consonant, ー repeats the vowel)
  function romaji(kana, content) {
    const map = {}; for (const k of (content && content.kana) || []) if (k.script === 'h' && k.romaji) map[k.ch] = k.romaji;
    const ch = Array.from(String(kana || '')), unit = (i) => (i + 1 < ch.length && map[ch[i] + ch[i + 1]] ? [map[ch[i] + ch[i + 1]], 2] : [map[ch[i]] == null ? ch[i] : map[ch[i]], 1]);
    let out = '', dbl = false;
    for (let i = 0; i < ch.length; i++) {
      if (ch[i] === 'っ') { dbl = true; continue; }
      if (ch[i] === 'ー') { const v = out.match(/[aeiou]$/); out += v ? v[0] : '-'; continue; }
      const u = unit(i); let r = u[0];
      i += u[1] - 1;
      if (dbl) { out += r.indexOf('ch') === 0 ? 't' : r[0]; dbl = false; }
      if (r === 'n' && i + 1 < ch.length && /^[aeiouy]/.test(unit(i + 1)[0])) r = "n'";
      out += r;
    }
    return out;
  }
  const word = (w, content) => ({ id: w.id, jp: w.jp, kana: w.kana, roma: romaji(w.kana, content), audio: w.audio || null, gloss: w.gloss });

  function create(ctx, budgetMs) {
    if (ctx.fixed) return null;
    const state = ctx.state, content = ctx.content, now = ctx.now, tz = ctx.tz || 0;
    PR().tidy(state, now);
    const queue = PR().planParts(state, now, tz, budgetMs, content);
    if (!queue.length) return null;
    const issued = {}, done = [];
    let qi = 0, steps = null, si = 0, ended = false, endShown = false, curRec = null;
    const base = (q, step, extra) => Object.assign({ ex: 'probe', pk: q.p, part: q.part, step, fmt: 'probe', skipFeedback: true, key: null }, extra || {});

    function intro(q, first) {
      const I = PR().INFO[q.p];
      return base(q, 'intro', { fmt: 'study', title: I.title, blurb: I.blurb, first, delayed: !q.isNew, partName: q.part === 't1' ? 'the next-day check' : q.part === 't7' ? 'the one-week check' : null });
    }
    // the blocks of a part, built once its record exists
    function blocks(q, r) {
      const rng = (lbl) => M.rng.make(r.form.seed + '|' + q.part + '|' + lbl), out = [];
      const tut = q.isNew && !!q.tut;
      out.push(base(q, 'inst', { fmt: 'study', tut, rn: r.n }));
      if (q.p === 'n2') {
        const form = T().n2.form(content, r.form.set), words = form.words.map((w) => word(w, content));
        if (q.part === 'main') out.push(base(q, 'n2-study', { words, seq: T().n2.studySeq(form, rng('seq')), cardMs: T().n2.params.cardMs }));
        else { const t = T().n2.test(form, rng('test')); out.push(base(q, 'n2-recall', { words, order: t.recall })); out.push(base(q, 'n2-recog', { words, items: t.recog })); }
      } else if (q.p === 'm1') {
        const form = m1Form(r);
        if (q.part === 'main') out.push(base(q, 'm1-learn', { pairs: form.pairs, seed: r.form.seed + '|learn', learnMs: T().m1.params.learnMs, cardMs: T().m1.params.cardMs }));
        else out.push(base(q, 'm1-test', { pairs: form.pairs, items: T().m1.test(form, rng('test')) }));
      } else if (q.p === 'm2') {
        const form = T().m2.form(rng('form'));
        out.push(base(q, 'm2-run', { objs: form.trials.map((t) => t.d), ans: form.trials.map((t) => T().m2.answer(t)), lv: form.trials.map((t) => t.lv || 0) }));
      } else if (q.p === 'f1') {
        const form = T().f1.form(rng('form'));
        out.push(base(q, 'f1-base', { pairs: form.base }));
        out.push(base(q, 'f1-cue', { fmt: 'study', cue: form.cue }));
        out.push(base(q, 'f1-pm', { pairs: form.pm, cueBtn: true, cue: { id: 'f1:' + r.n }, cueLabel: '◇', cueAria: 'I saw the sign', lateMs: T().f1.params.lateMs }));
        out.push(base(q, 'f1-retro', { options: form.retro.options, answerIdx: form.retro.answerIdx }));
      } else if (q.p === 'f2') {
        const form = T().f2.form(rng('form')), P = T().f2.params;
        form.maps.forEach((mp, i) => out.push(base(q, 'f2-map', { map: mp, mapIdx: i, maps: form.maps.length, cols: P.cols, rows: P.rows, studyMs: P.studyMs })));
      } else if (q.p === 'wr') {
        const st = T().wr.form(content, r.form.set);
        if (st && q.part === 'main') {
          out.push(base(q, 'wr-read', { story: { id: st.id, text: st.text }, cue: st.cue, readMaxMs: T().wr.params.readMaxMs, rep: r.form.rep || 0 }));
          out.push(base(q, 'wr-fill', { sums: T().wr.filler(rng('fill'), T().wr.params.fillN) }));
          out.push(base(q, 'wr-recall', { cue: st.cue, when: 'now' }));
        } else if (st) out.push(base(q, 'wr-recall', { cue: st.cue, when: 'week' }));
      } else if (q.p === 'sp') {
        const form = T().sp.form(rng('form'), content);
        out.push(base(q, 'sp-run', { lines: form.lines.map((l) => ({ n: l.n, text: l.text, ms: T().sp.readMs(l.n) })) }));
      }
      return out;
    }
    function m1Form(r) {
      const order = T().nouns(content), pid = String((state.profile && state.profile.id) || 'player');
      const perm = order.slice().sort((a, b) => (M.util.hash(pid + '|noun|' + a) % 99991) - (M.util.hash(pid + '|noun|' + b) % 99991) || (a < b ? -1 : 1));
      return T().m1.form(M.rng.make(r.form.seed + '|form'), content, r.n, perm);
    }
    // the record behind a queued part: delayed parts have one; a new run gets one when its intro is answered
    const recOf = (q) => (q.n != null ? PR().rec(state, q.p, q.n) : null);

    function next() {
      if (ended) return null;
      for (let guard = 0; guard < 8 && qi < queue.length; guard++) {
        const q = queue[qi];
        if (!steps) { steps = [intro(q, qi === 0)]; si = 0; }
        if (si < steps.length) { const t = steps[si++]; t._q = qi; issued[t._k = 'k' + qi + ':' + si] = t; return t; }
        qi++; steps = null;
      }
      if (!endShown && done.length) { endShown = true; return base(queue[0], 'end', { fmt: 'study', lines: done.slice() }); }
      return null;
    }
    function partRec(q) { const r = curRec; if (!r) return null; r.parts[q.part] = r.parts[q.part] || {}; return r.parts[q.part]; }
    function record(res) {
      const t = Object.values(issued).find((x) => x.id === res.id);
      if (!t) return null;
      const q = queue[t._q], out = t.out || {}, at = typeof res.at === 'number' ? res.at : now;
      if (t.step === 'intro') {
        if (out.later) {
          if (q.isNew) PR().setCfg(state, { defer: M.util.dayIndex(at, tz) }, at);
          steps = []; si = 0; qi = queue.length; // nothing more today
          return { event: 'probe-later' };
        }
        curRec = q.isNew ? PR().begin(state, q.p, at, tz, q.ph, content) : recOf(q);
        if (!curRec) { steps = []; return null; }
        if (q.isNew) q.n = curRec.n;
        curRec.exp = Object.assign({}, curRec.exp || {}, { [q.part]: out.exp == null ? null : out.exp });
        curRec.upd = at;
        steps = steps.concat(blocks(q, curRec));
        return null;
      }
      const pr = partRec(q);
      if (!pr) return null;
      if (t.step === 'inst') { pr.st = pr.st || at; if (out.prac) (curRec.tut = curRec.tut || {})[q.part] = out.prac; curRec.upd = at; return null; }
      if (t.step === 'end') return null;
      score(q, t, out, pr, at);
      curRec.upd = at;
      // the last block of the part closes it
      if (si >= steps.length) {
        pr.done = at;
        if (PR().PARTS[q.p].every((p) => curRec.parts[p] && (curRec.parts[p].done || curRec.parts[p].missed))) curRec.done = at;
        done.push(PR().INFO[q.p].title + (q.part === 'main' ? '' : q.part === 't1' ? ' · next-day check' : ' · one-week check'));
      }
      return null;
    }
    function score(q, t, out, pr, at) {
      const C = T();
      if (t.step === 'n2-study') { pr.sc = { shown: out.shown || 0, ms: out.ms || 0, paused: out.paused || 0 }; return; }
      const r = curRec, form = q.p === 'n2' ? C.n2.form(content, r.form.set) : null;
      if (t.step === 'n2-recall') { const s = C.n2.scoreRecall(form, out.r); pr.recall = { n: s.n, ok: s.ok, intr: s.intr, acc: s.acc }; pr.trR = s.tr; pr.delayH = Math.round(((at - r.parts.main.done) / 3600000) * 10) / 10; return; }
      if (t.step === 'n2-recog') { const s = C.n2.scoreRecog(t.items, out.r); pr.recog = { n: s.n, ok: s.ok, acc: s.acc, corr: s.corr }; pr.trG = s.tr; return; }
      if (t.step === 'm1-learn') { const a = C.m1.alpha({ pairs: t.pairs }, out.tr); pr.sc = { alpha: a.alpha, n: a.n, trials: (out.tr || []).length, items: a.items }; pr.tr = (out.tr || []).slice(0, 120); return; }
      if (t.step === 'm1-test') { const s = C.m1.scoreTest(t.items, out.r); pr.sc = { n: s.n, ok: s.ok, acc: s.acc, corr: s.corr }; pr.tr = s.tr; pr.delayH = Math.round(((at - r.parts.main.done) / 3600000) * 10) / 10; return; }
      if (t.step === 'm2-run') {
        const form = { trials: t.objs.map((d, i) => ({ type: ['old', 'lure', 'new'][t.ans[i]], lv: t.lv[i] || 0, d })) };
        const s = C.m2.score(form, out.r); pr.sc = { n: s.n, ldi: s.ldi, rec: s.rec, byLv: s.byLv, counts: s.counts }; pr.tr = s.tr; return;
      }
      if (t.step === 'f1-base') { pr.base = out.r || []; return; }
      if (t.step === 'f1-cue') return;
      if (t.step === 'f1-pm') { pr.pm = out.r || []; pr.taps = out.taps || []; return; }
      if (t.step === 'f1-retro') {
        const pm = steps.find((x) => x.step === 'f1-pm'), bs = steps.find((x) => x.step === 'f1-base');
        const form = { base: bs.pairs, pm: pm.pairs, retro: { options: t.options, answerIdx: t.answerIdx } };
        pr.sc = C.f1.score(form, pr.base, pr.pm, pr.taps, out.chosen == null ? null : out.chosen);
        return;
      }
      if (t.step === 'wr-read') { pr.read = { ms: Math.round(out.ms || 0), done: out.done ? 1 : 0 }; return; }
      if (t.step === 'wr-fill') { const sums = t.sums || [], rr = out.r || []; pr.fill = { n: rr.length, ok: rr.filter((x) => sums[x[0]] && x[1] === sums[x[0]].answerIdx).length }; return; }
      if (t.step === 'wr-recall') {
        const sc = C.wr.score(C.wr.form(content, r.form.set), out.text); // the typed text is scored here and never kept
        pr.sc = sc ? { gist: sc.gist, kept: sc.kept, of: sc.of, verb: sc.verb, exact: sc.exact, total: sc.total, words: sc.words, ms: Math.round(out.ms || 0) } : null;
        if (q.part !== 'main') pr.delayH = Math.round(((at - r.parts.main.done) / 3600000) * 10) / 10;
        return;
      }
      if (t.step === 'sp-run') { const sc = C.sp.score(t.lines, out.r); pr.sc = { n: sc.n, perfect: sc.perfect, span: sc.span, share: sc.share }; pr.tr = sc.tr; return; }
      if (t.step === 'f2-map') {
        pr.maps = pr.maps || []; pr.maps[t.mapIdx] = (out.r || []).map((x) => [x[0], x[1], x[2] == null ? null : Math.round(x[2])]);
        pr.fill = (pr.fill || []).concat([(out.fill || []).length]);
        const maps = steps.filter((x) => x.step === 'f2-map').map((x) => x.map);
        const s = C.f2.score({ maps }, pr.maps); pr.sc = { n: s.n, err: s.err, hit: s.hit };
      }
    }
    function summary() {
      return { title: 'Memory check', lines: done.length ? done.map((d) => d + ': done') : ['No check today'], n: 0, correct: 0 };
    }
    return { next, record, summary, _queue: queue };
  }
  // the clips a planned opener may play (N2 words), for the runner's lazy packs
  function audio(ctx) {
    const parts = PR().planParts(ctx.state, ctx.now, ctx.tz || 0, PR().params.maxMs, ctx.content, true), out = [];
    for (const q of parts) {
      if (q.p !== 'n2') continue;
      const r = q.n != null ? PR().rec(ctx.state, q.p, q.n) : null;
      const set = r ? r.form.set : PR().setOrder(ctx.state, 12)[((PR().recs(ctx.state, 'n2').slice(-1)[0] || { n: 0 }).n)];
      (ctx.content.probeWords || []).filter((w) => w.set === set && w.audio).forEach((w) => out.push(w.audio));
    }
    return out;
  }
  if (M.plan && M.plan.register) for (const p of PR().ALL || PR().TYPES) {
    M.plan.register('probe-' + p, { role: 'opener', title: 'Memory check: ' + PR().INFO[p].title, blurb: PR().INFO[p].blurb, ex: ['probe'],
      modes: {}, minMs: PR().params.minMs, maxMs: PR().params.maxMs, grace: PR().params.grace, eligible: () => 0, create, audio });
  }
  M.probeSeg = { create, audio, romaji };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
