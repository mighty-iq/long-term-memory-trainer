// The Shelf, memory side (PLAN-v2 §4; CONTRACTS-4 §5; R10 Q1, Q3, Q4). One scheduling record per idea, keyed
// 'mat/<docId>.<ideaId>#<home facet>' (fact cz, definition rv, step or; exact ideas are Word for word passages, vb);
// the form a trial uses is its facet and its context. Rotation: no wording repeats in an idea's first five reviews, a
// form kept back so that about 10 % of later reviews meet one never seen; forms aim at the player's success (70-85 %).
// First encounter of a section: two tap guesses, the section, "say it or think it, then tick the ideas you got", two
// quick checks. Hold-out: one idea in four per source is read once and set aside; it and as many trained ideas are
// checked at 7 and 28 days with a gap never trained, then it joins training. Organic (AI-free): answered without hints
// in 3+ forms, the last after 7+ days, one form never seen before. Plateau: an idea missed in two forms gets its
// section (or its steps) again first, with the reason said. Honest rewards: self-graded answers move the schedule but
// write no success row (the game pays only on success rows); flags are free, reversible and retire one wording.
// Registers the `shelf` segment (plan) and the `mat` track (when M.track exists). Pure: time and randomness come in.
(function (M) { 'use strict';
  const DAY = 86400000;
  const F = () => M.shelfForms;
  const params = { firstFive: 5, novelShare: 0.1, retention: 0.85, holdEvery: 4, probeDays: [7, 28], probesPerSession: 10, newPerDay: 2, checks: 2, firstRoundMax: 12,
    relearnAfter: 3, relearnMax: 2, wdKeep: 12, ctxKeep: 12, ctxOkKeep: 8, succKeep: 6, accWindow: 30, accLow: 0.7, accHigh: 0.85,
    organicGap: 7, organicForms: 3, organicHintFree: 3, askAfterSucc: 2, askShare: 1 / 6, bridgeEvery: 3, feMinMs: 120000, backlogMax: 25,
    splitDays: 3, splitForms: 2, splitKeep: 6, splitMinWords: 4, splitAgainDays: 30, calmLevel: 1,
    byReadShare: 0.6, byPaceMax: 6, byFarDays: 30, byFarRet: 0.92, byNearRet: 0.95, byMargin: 7,
    minMs: 60000, maxMs: 900000, grace: 150000, reviewsKeep: 600, breakDays: 4, welcomePile: 12, welcomeFirst: 2 };
  const HOME = { fact: 'cz', definition: 'rv', step: 'or', exact: 'vb' };
  const RESERVE = ['rv', 'nx', 'or', 'cz', 'rg'];

  // ---- keys and documents ----
  const homeFacet = (idea) => HOME[(idea && idea.kind) || 'fact'] || 'cz';
  const itemId = (docId, ideaId) => 'mat/' + docId + '.' + ideaId;
  const key = (docId, idea) => itemId(docId, idea.id) + '#' + homeFacet(idea);
  function parse(k) {
    const m = /^mat\/([^.#/]+)\.([^.#/]+)(?:#(\w+))?$/.exec(String(k || ''));
    return m ? { docId: m[1], ideaId: m[2], facet: m[3] || null } : null;
  }
  const isMat = (k) => typeof k === 'string' && k.indexOf('mat/') === 0;
  const metaOf = (state, docId) => (state && state.mat && state.mat.docs && state.mat.docs[docId]) || null;
  const dayOf = (t, tz) => Math.floor((t - (tz || 0) * 60000) / DAY);
  const recOf = (state, docId, idea) => ((state && state.items) || {})[key(docId, idea)] || null;

  // The memory-check sample of a document, fixed by its id: held = one in four fact/definition ideas with two or more key
  // terms; twins = as many trained ideas drawn by the same rule (their best term is kept for the checks). Fix round 1
  // (review2-science S8): both arms come from the same ideas (two key terms or more), so neither is easier by design.
  function sample(doc) {
    if (doc._sample) return doc._sample;
    // a document whose ideas were split keeps the sample it had (the hold-out never moves; split halves never join it)
    if (doc.sample && Array.isArray(doc.sample.held) && Array.isArray(doc.sample.twins)) {
      Object.defineProperty(doc, '_sample', { value: { held: doc.sample.held.slice(), twins: doc.sample.twins.slice() }, enumerable: false, configurable: true });
      return doc._sample;
    }
    const rng = M.rng.make('shelf-hold/' + doc.id);
    const cand = doc.ideas.filter((x) => (x.kind === 'fact' || x.kind === 'definition') && x.forms && (x.forms.terms || []).length >= 2);
    const n = cand.length >= params.holdEvery ? Math.round(cand.length / params.holdEvery) : 0;
    const held = rng.shuffle(cand).slice(0, n).map((x) => x.id);
    const twinsC = cand.filter((x) => held.indexOf(x.id) < 0);
    const twins = rng.fork('twins').shuffle(twinsC).slice(0, held.length).map((x) => x.id);
    Object.defineProperty(doc, '_sample', { value: { held, twins }, enumerable: false, configurable: true });
    return doc._sample;
  }
  // The sample as this save holds it: the held list stored when the document was added (meta.held) wins, and a twin is
  // never one of those ideas (documents added before the S8 rule keep their set-aside ideas).
  function sampleFor(state, doc) {
    const s = sample(doc), meta = metaOf(state, doc.id);
    if (!meta || !Array.isArray(meta.held)) return s;
    return { held: meta.held, twins: s.twins.filter((id) => meta.held.indexOf(id) < 0) };
  }
  // Is this idea set aside right now? (held, "learn all" off, never trained)
  function heldNow(state, doc, idea) {
    const meta = metaOf(state, doc.id);
    if (!meta || meta.learnAll) return false;
    const held = Array.isArray(meta.held) ? meta.held : sample(doc).held;
    if (held.indexOf(idea.id) < 0) return false;
    const r = recOf(state, doc.id, idea);
    return !(r && r.fsrs);
  }
  // The term kept for the memory checks: a twin's best term, until its 28-day check (or "learn all").
  function reservedTerm(state, doc, idea) {
    const meta = metaOf(state, doc.id);
    if (!meta || meta.learnAll || sampleFor(state, doc).twins.indexOf(idea.id) < 0) return null;
    const r = recOf(state, doc.id, idea);
    return r && r.ho && r.ho.p28 ? null : 0;
  }
  // When a section was first met (its ideas' records), or null.
  function metAt(state, doc, secId) {
    let t = null;
    for (const it of doc.ideas) if (it.section === secId && it.kind !== 'exact') { const r = recOf(state, doc.id, it); if (r && typeof r.first === 'number' && (t == null || r.first < t)) t = r.first; }
    return t;
  }
  const nextSection = (state, doc) => doc.sections.find((s) => doc.ideas.some((it) => it.section === s.id && it.kind !== 'exact') && metAt(state, doc, s.id) == null) || null;
  // New document metadata for state.mat.docs (CONTRACTS-4 §3).
  function meta(doc, now, o) {
    o = o || {};
    return { id: doc.id, title: doc.title, added: now, upd: now, sections: doc.sections.length, held: sample(doc).held.slice(), learnAll: !!o.learnAll, src: doc.src || 'paste', lang: doc.lang };
  }

  // ---- records ----
  function newRec(at, extra) { return Object.assign({ fsrs: null, actr: { alpha: (M.actr && M.actr.params && M.actr.params.alpha0) || 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [], first: at, seen: at, upd: at }, extra || {}); }
  const gradeOf = (res) => (!res || !res.correct ? 1 : res.near || res.hint ? 2 : 3);
  // FSRS takes the first review of a local day; on the record's first day a later grade re-initialises it (as the core does).
  function fsrsStep(rec, G, at, tz) {
    const f = rec.fsrs, dn = dayOf(at, tz);
    if (!f || (f.reps === 1 && dayOf(f.last, tz) === dn)) { if (f && rec.miss && dayOf(rec.miss, tz) === dn && G > 2) G = 2; rec.fsrs = M.fsrs.review(null, G, at); return G; }
    if (dayOf(f.last, tz) < dn) { rec.fsrs = M.fsrs.review(f, G, at); return G; }
    return null;
  }
  function note(rec, wid, form) {
    rec.nw = (rec.nw || (rec.wd || []).length) + 1; // wordings met in all (rec.wd keeps the last wdKeep)
    rec.wd = (rec.wd || []).concat([wid]).slice(-params.wdKeep);
    if (String(rec.fs || '').split(' ').indexOf(form) < 0) rec.fs = ((rec.fs ? rec.fs + ' ' : '') + form).trim();
    rec.ctx = (rec.ctx || []).concat([form]).slice(-params.ctxKeep);
  }
  const formsSeen = (rec) => (rec && rec.fs ? rec.fs.split(' ') : []);
  // An overt (app-scored) answer: FSRS, wordings, a success row on the day's first attempt, misses by form.
  function overt(rec, t, res, at, tz) {
    const today = dayOf(at, tz), firstToday = !rec.fsrs || dayOf(rec.fsrs.last, tz) < today, missedToday = typeof rec.miss === 'number' && dayOf(rec.miss, tz) === today;
    // a success in a form this idea never had before counts as "never seen" for the organic rule once the idea is past
    // its learning days (a designed never-seen review, t.novel, also feeds the context-transfer readout through the log)
    const prevSeen = rec.seen, form = t.form, novel = !!t.novel || (formsSeen(rec).indexOf(form) < 0 && typeof rec.first === 'number' && at - rec.first >= 2 * DAY);
    rec.seen = at; rec.upd = at;
    const G = fsrsStep(rec, gradeOf(res), at, tz);
    note(rec, t.wid, form);
    if (!res.correct) {
      rec.miss = at;
      rec.mx = (rec.mx || []).concat([[today, form]]).slice(-params.splitKeep); // misses by day and form (split the idea)
      const mf = (rec.mf || '').split(' ').filter(Boolean);
      if (mf.indexOf(form) < 0) mf.push(form);
      rec.mf = mf.join(' ');
      return G;
    }
    if (firstToday && !missedToday) {
      const base = typeof prevSeen === 'number' && prevSeen < at ? prevSeen : null;
      const gap = base != null ? Math.round(((at - base) / DAY) * 1e4) / 1e4 : 0;
      rec.succ = (rec.succ || []).concat([[at, gap, form + (novel ? '*' : ''), res.rtMs == null ? null : res.rtMs, res.hint || res.near ? 1 : 0]]).slice(-params.succKeep);
      if ((rec.ctxOk || []).indexOf(form) < 0) rec.ctxOk = (rec.ctxOk || []).concat([form]).slice(-params.ctxOkKeep);
      if (novel) rec.nv = at;
      rec.mf = '';
    }
    return G;
  }
  // A self-graded answer ('yes' | 'part' | 'no'): moves the schedule, writes no success row (nothing is earned yet).
  function selfGraded(rec, self, wid, form, at, tz) {
    rec.seen = at; rec.upd = at;
    const G = fsrsStep(rec, self === 'yes' ? 3 : self === 'part' ? 2 : 1, at, tz);
    if (wid) note(rec, wid, form);
    if (self === 'no') rec.miss = at;
    return G;
  }

  // ---- the organic rule for ideas (AI-free) ----
  function organic(rec) {
    const why = [], succ = (rec && rec.succ) || [];
    if (!succ.length) return { organic: false, why: ['no success yet'] };
    const last = succ[succ.length - 1];
    if (typeof rec.miss === 'number' && rec.miss > last[0]) why.push('missed since its last success');
    if (!(last[1] >= params.organicGap)) why.push('last success after ' + (Math.round((last[1] || 0) * 10) / 10) + ' days (< ' + params.organicGap + ')');
    const forms = new Set(succ.map((s) => String(s[2]).replace('*', '')).concat(rec.ctxOk || []));
    if (forms.size < params.organicForms) why.push('answered in ' + forms.size + ' forms (< ' + params.organicForms + ')');
    const lastN = succ.slice(-params.organicHintFree);
    if (lastN.length < params.organicHintFree || lastN.some((s) => s[4])) why.push('last ' + params.organicHintFree + ' answers not all without hints');
    if (!(rec.nv || succ.some((s) => String(s[2]).indexOf('*') >= 0))) why.push('no answer in a form never seen before');
    return { organic: why.length === 0, why };
  }
  // "Kept": successes on 3 or more later days (the store's rule for every item).
  function kept(rec, tz) {
    if (!rec || !Array.isArray(rec.succ) || typeof rec.first !== 'number') return false;
    const d0 = dayOf(rec.first, tz), days = new Set();
    for (const s of rec.succ) { const d = dayOf(s[0], tz); if (d > d0) days.add(d); }
    return days.size >= 3;
  }

  // ---- the shelf as the session sees it ----
  // env(state, docs) → { docs, pool (terms of visible ideas), procs, stepPool, vocab(docId), visible(doc, idea), byKey }
  function env(state, docs) {
    const e = { docs: docs || {}, pool: [], procs: [], stepPool: [], byKey: {}, vocabs: {} };
    for (const id of Object.keys(e.docs).sort()) {
      const doc = e.docs[id], m = metaOf(state, id);
      if (!doc || !m || m.gone) continue;
      const procSecs = {};
      for (const it of doc.ideas) {
        e.byKey[key(id, it)] = { doc, idea: it };
        if (it.kind === 'exact' || heldNow(state, doc, it)) continue;
        ((it.forms && it.forms.terms) || []).forEach((t, k) => e.pool.push({ t: t.t, doc: id, section: it.section, lang: doc.lang, best: k === 0, def: it.kind === 'definition' && it.forms.def && it.forms.def.term === t.t }));
        if (it.kind === 'step') { procSecs[it.section] = 1; e.stepPool.push(it.text); }
      }
      for (const s of Object.keys(procSecs)) { const sec = doc.sections.find((x) => x.id === s); e.procs.push({ doc: id, section: s, title: (sec && sec.title) || doc.title }); }
    }
    e.visible = (doc, it) => !heldNow(state, doc, it);
    e.vocab = (docId) => e.vocabs[docId] || (e.vocabs[docId] = F().vocab(e.docs[docId]));
    return e;
  }
  function ctxFor(state, e, doc, idea) {
    const rec = recOf(state, doc.id, idea);
    return { visible: (x) => e.visible(doc, x), reserved: reservedTerm(state, doc, idea), flagged: new Set((rec && rec.fl) || []), procs: e.procs, pool: e.pool, stepPool: e.stepPool,
      wd: (rec && rec.wd) || [] }; // wordings met (a2 keeps the AI-made form to one review in three)
  }
  // The player's recent success on scored Shelf answers (the log), and the form level it asks for (0 recognition … 3 free).
  function accuracy(state) {
    let n = 0, ok = 0;
    const log = state.log || [];
    for (let k = log.length - 1; k >= 0 && n < params.accWindow; k--) { const x = log[k]; if (x && x.ex === 'shelf' && !x.ns && x.fmt !== 'study' && !x.pr) { n++; if (x.correct) ok++; } }
    return { n, acc: n ? ok / n : null };
  }
  function levelFor(state, rec) {
    const a = accuracy(state);
    let base = a.n < 8 ? 1 : a.acc > params.accHigh ? 2.4 : a.acc >= params.accLow ? 1.7 : 0.8;
    const S = rec && rec.fsrs ? rec.fsrs.S : 0;
    if (S >= 10) base += 0.7; else if (S < 3) base -= 0.5;
    return Math.max(0, Math.min(3, base));
  }
  // The form kept back for a never-seen review: the first of RESERVE this idea has, other than its home form.
  function reserveForm(idea, avail) {
    const forms = new Set(avail.map(F().formOf));
    return RESERVE.find((f) => f !== homeFacet(idea) && forms.has(f) && f !== 'rg') || null;
  }
  // pick(rec, idea, avail, rng, level) → { wid, novel } (or null)
  function pick(rec, idea, avail, rng, level) {
    const FF = F(), wd = (rec && rec.wd) || [], seen = formsSeen(rec), n = Math.max(wd.length, (rec && rec.nw) || 0);
    const usable = avail.filter((w) => FF.formOf(w) !== 'rc' || n >= 2); // a section recall once the idea has been met twice
    if (!usable.length) return null;
    // the player's own new question comes at the next review (their effort, their cue); it is self-graded, so it never
    // counts toward the organic rule
    const own = usable.filter((w) => FF.formOf(w) === 'ak' && wd.indexOf(w) < 0);
    if (own.length && n >= 1) return { wid: own[0], novel: false };
    const res = reserveForm(idea, usable);
    const weight = (w) => Math.exp(-Math.abs((FF.LEVEL[FF.formOf(w)] || 0) - level));
    const draw = (list) => { const tot = list.reduce((s, w) => s + weight(w), 0); let x = rng.next() * tot; for (const w of list) { x -= weight(w); if (x <= 0) return w; } return list[list.length - 1]; };
    if (n < params.firstFive) {
      let c = usable.filter((w) => wd.indexOf(w) < 0 && FF.formOf(w) !== res);
      const fresh = c.filter((w) => seen.indexOf(FF.formOf(w)) < 0);
      if (fresh.length && new Set(seen).size < 3) c = fresh; // three different forms early
      if (!c.length) c = usable.filter((w) => wd.indexOf(w) < 0);
      if (!c.length) c = usable.slice().sort((a, b) => wd.lastIndexOf(a) - wd.lastIndexOf(b)).slice(0, 1);
      const w = draw(c);
      return { wid: w, novel: false }; // a designed never-seen review comes after the first five (R10 Q3)
    }
    const unseen = usable.filter((w) => seen.indexOf(FF.formOf(w)) < 0);
    if (unseen.length && rng.next() < params.novelShare) return { wid: unseen[rng.int(unseen.length)], novel: true };
    let c = usable.filter((w) => wd.slice(-3).indexOf(w) < 0 && unseen.indexOf(w) < 0);
    if (!c.length) c = usable.filter((w) => unseen.indexOf(w) < 0);
    if (!c.length) return { wid: unseen[0], novel: true };
    return { wid: draw(c), novel: false };
  }

  // ---- what is due ----
  // Ideas due for review: trained (FSRS record), not today, predicted recall under the target or learned once on an
  // earlier day; documents that are loaded and not resting. Lowest predicted recall first.
  function due(state, e, now, tz, retention) {
    const out = [], today = dayOf(now, tz), items = state.items || {};
    for (const k of Object.keys(items)) {
      if (!isMat(k)) continue;
      const hit = e.byKey[k], r = items[k];
      if (!hit || !r || !r.fsrs || hit.idea.kind === 'exact') continue;
      const m = metaOf(state, hit.doc.id);
      if (!m || m.rest || m.gone) continue;
      if (dayOf(r.fsrs.last, tz) === today) continue;
      const R = M.fsrs.R((now - r.fsrs.last) / DAY, r.fsrs.S), by = typeof m.by === 'number' ? byInfo(m, null, state, now, tz) : null;
      if (R < (by ? Math.max(retention, by.retention) : retention) || r.fsrs.reps === 1) out.push({ key: k, R, doc: hit.doc, idea: hit.idea, rec: r });
    }
    return out.sort((a, b) => a.R - b.R || (a.key < b.key ? -1 : 1));
  }
  // Mix sources; a confusable idea (a shared key term or a close one) from another source comes right after its pair.
  function interleave(list, lang) {
    const FF = F(), termsOf = (x) => ((x.idea.forms && x.idea.forms.terms) || []).map((t) => FF.normTerm(t.t, x.doc.lang));
    const close = (a, b) => { const A = termsOf(a), B = termsOf(b); return A.some((x) => B.some((y) => x === y || FF.dice(x, y) >= 0.7)); };
    const rest = list.slice(), out = [];
    while (rest.length) {
      const prev = out[out.length - 1];
      let k = 0;
      if (prev) {
        const conf = rest.findIndex((x) => x.doc.id !== prev.doc.id && close(prev, x));
        const other = rest.findIndex((x) => x.doc.id !== prev.doc.id || x.idea.section !== prev.idea.section);
        k = conf >= 0 && conf < 6 ? conf : other >= 0 ? other : 0;
      }
      out.push(rest.splice(k, 1)[0]);
    }
    return out;
  }
  // Memory checks due: sample ideas of met sections, 7 days on (until day 28) and 28 days on. → [{ doc, idea, d, held }]
  function probesDue(state, e, now) {
    const out = [];
    for (const id of Object.keys(e.docs).sort()) {
      const doc = e.docs[id], m = metaOf(state, id);
      if (!doc || !m || m.learnAll || m.gone) continue;
      const s = sampleFor(state, doc), ids = s.held.concat(s.twins);
      for (const it of doc.ideas) {
        if (ids.indexOf(it.id) < 0) continue;
        const r = recOf(state, id, it), t0 = metAt(state, doc, it.section);
        if (!r || t0 == null) continue;
        const held = s.held.indexOf(it.id) >= 0;
        if (held && r.fsrs) continue; // trained after all ("learn all" was on for a while): no longer set aside
        const age = (now - t0) / DAY, ho = r.ho || {};
        if (age >= params.probeDays[1] && !ho.p28) out.push({ doc, idea: it, d: 28, held });
        else if (age >= params.probeDays[0] && age < params.probeDays[1] && !ho.p7) out.push({ doc, idea: it, d: 7, held });
      }
    }
    return out;
  }

  // ---- ideas marked "learn word for word" (meta.vb): Word for word passages on track mat, scheduled by Word for word's
  // rules (rec.vb under 'mat/<docId>.<ideaId>#vb'), dealt here with the source (PLAN-v2 §4, CONTRACTS-5 §4). A new one is read
  // (step look), and told back after two other items (step later); read and told back at once (step new) only when the round
  // holds nothing else (CONTRACTS-6 §5) ----
  function vbWaiting(state, e, now, tz) {
    const out = { due: [], fresh: [] }, W = M.wfw;
    if (!W || !W.matPassage) return out;
    for (const id of Object.keys(e.docs).sort()) {
      const doc = e.docs[id], m = metaOf(state, id);
      if (!doc || !m || m.rest || m.gone || !Array.isArray(m.vb)) continue;
      for (const iid of m.vb) {
        const it = doc.ideas.find((x) => x.id === iid);
        if (!it || heldNow(state, doc, it)) continue;
        const p = W.matPassage(doc, it);
        if (!p) continue;
        const r = (state.items || {})[p.id + '#vb'], part = sectionOf(doc, it).title || null;
        if (!r) out.fresh.push({ p, part });
        else if (W.coldDue(r, now) && r.cue >= 3) out.due.push({ p, part, step: 'cold' });
        else if (W.isDue(r, now, tz)) out.due.push({ p, part, step: 'review' });
      }
    }
    return out;
  }

  // ---- trials ----
  function sectionOf(doc, idea) { return doc.sections.find((s) => s.id === idea.section) || { id: idea.section, title: null, text: '' }; }
  // The form that always exists (release candidate: a part's first session must score at least one answer, and an idea
  // can fail every wording's gates): a typed gap on the idea's least predictable word: its first key term that can be
  // blanked, else its rarest word (English frequency bands; numbers and unknown words count as rarest; elsewhere the
  // longest word), never a twin's term kept for its memory checks (nor a word of it). Used only where no wording of the
  // idea can be made; the gates stay for everything else.
  function fallbackQ(state, e, doc, idea, rng, stage) {
    const FF = F(), lang = doc.lang, nt = (t) => FF.normTerm(t, lang);
    const zo = (w) => { const v = FF.zipfOf(w, lang); return v == null ? 0 : v; };
    const ws = FF.words(idea.text, lang).map((x) => x.w).filter((w) => /[\p{L}\p{N}]/u.test(w))
      .sort((a, b) => zo(a) - zo(b) || Array.from(b).length - Array.from(a).length);
    const ri = reservedTerm(state, doc, idea), rt = ri != null && ((idea.forms || {}).terms || [])[ri] ? nt(idea.forms.terms[ri].t) : null;
    const clash = (t) => { if (!rt) return false; const a = ' ' + nt(t) + ' ', b = ' ' + rt + ' '; return a === b || b.indexOf(a) >= 0 || a.indexOf(b) >= 0; };
    const cands = FF.terms(idea.text, lang, {}).map((x) => x.t).concat(ws).filter((t) => !clash(t));
    for (const t of cands) {
      const copy = Object.assign({}, idea, { forms: Object.assign({}, idea.forms, { terms: [{ t, i: 0 }] }) });
      const q = FF.make(copy, doc, 'cz:0', ctxFor(state, e, doc, idea), rng);
      if (!q) continue;
      const sec = sectionOf(doc, idea);
      return Object.assign(q, { wid: 'cz:x', fallback: true, ex: 'shelf', facet: q.form, key: key(doc.id, idea), novel: false, stage, title: doc.title, part: sec.title || null });
    }
    return null;
  }
  // The text of a section as the player may see it again: set-aside ideas are left out until they join training.
  function visibleText(state, doc, secId) {
    const its = doc.ideas.filter((x) => x.section === secId);
    const hidden = its.filter((x) => heldNow(state, doc, x));
    if (!hidden.length) { const s = doc.sections.find((x) => x.id === secId); return s ? s.text : its.map((x) => x.text).join(' '); }
    return its.filter((x) => hidden.indexOf(x) < 0).map((x) => (x.kind === 'step' ? '• ' : '') + x.text).join('\n');
  }
  function question(state, e, doc, idea, wid, novel, rng, stage) {
    const q = F().make(idea, doc, wid, ctxFor(state, e, doc, idea), rng);
    if (!q) return null;
    const sec = sectionOf(doc, idea);
    return Object.assign(q, { ex: 'shelf', facet: q.form, key: key(doc.id, idea), novel: !!novel, stage, title: doc.title, part: sec.title || null,
      skipFeedback: q.fmt === 'recall' || q.fmt === 'self' || undefined });
  }
  // A review of one due idea: its pending plateau step first (with the reason), else a wording by the rotation rules.
  function reviewTrials(state, e, d, rng, stage) {
    const out = [], rec = d.rec || recOf(state, d.doc.id, d.idea);
    if (rec && rec.pl && rec.pl.act) {
      const sec = sectionOf(d.doc, d.idea), steps = d.idea.kind === 'step';
      out.push({ ex: 'shelf', fmt: 'study', step: 'reread', key: key(d.doc.id, d.idea), why: rec.pl.why, act: rec.pl.act, title: d.doc.title, part: sec.title || null,
        text: steps ? d.doc.ideas.filter((x) => x.section === sec.id && x.kind === 'step').sort((a, b) => a.forms.step - b.forms.step).map((x) => x.text) : visibleText(state, d.doc, sec.id),
        focus: d.idea.text, lang: d.doc.lang });
    }
    const avail = F().available(d.idea, d.doc, ctxFor(state, e, d.doc, d.idea));
    const lv = () => (e.calm ? Math.min(params.calmLevel, levelFor(state, rec)) : levelFor(state, rec));
    let p = pick(rec, d.idea, avail, rng, lv()), q = null;
    for (let g = 0; g < 4 && p && !q; g++) {
      q = question(state, e, d.doc, d.idea, p.wid, p.novel, rng.fork('q' + g), stage);
      if (!q) { avail.splice(avail.indexOf(p.wid), 1); p = pick(rec, d.idea, avail, rng.fork('p' + g), lv()); }
    }
    // no wording passes its gates: the typed gap that always exists, so a scheduled idea is never skipped for good
    if (!q) q = fallbackQ(state, e, d.doc, d.idea, rng.fork('qf'), stage);
    if (q) { q.nAvail = avail.length; out.push(q); }
    return q ? out : [];
  }
  // The memory check for one sample idea: a typed gap on its kept term, no hints, scored by the app only.
  function probeTrial(state, e, p, rng) {
    const q = F().make(p.idea, p.doc, 'cz:0', { visible: () => true }, rng);
    if (!q) return null;
    return Object.assign(q, { ex: 'shelf', facet: 'cz', key: key(p.doc.id, p.idea), probe: p.d, held: p.held, noHint: true, stage: 'probe', title: p.doc.title, pr: 1 });
  }
  // First encounter of a section: two tap guesses on trained ideas (never held ones), the section, the self-check, two
  // quick checks (stage 'new').
  function firstTrials(state, e, doc, sec, rng, now) {
    const its = doc.ideas.filter((x) => x.section === sec.id && x.kind !== 'exact');
    const s = sample(doc), m = metaOf(state, doc.id), learnAll = !!(m && m.learnAll);
    const held = learnAll ? [] : its.filter((x) => (Array.isArray(m && m.held) ? m.held : s.held).indexOf(x.id) >= 0);
    const trained = its.filter((x) => held.indexOf(x) < 0);
    const out = [], c = (x) => ctxFor(state, e, doc, x), guessed = {};
    const guessable = rng.shuffle(trained.filter((x) => (x.forms.terms || []).length));
    let g = 0;
    for (const x of guessable) {
      if (g >= 2) break;
      const q = F().make(x, doc, 'rg:' + (reservedTerm(state, doc, x) === 0 && x.forms.terms.length > 1 ? 1 : 0), c(x), rng.fork('g' + g));
      if (q) { out.push(Object.assign(q, { ex: 'shelf-first', fmt: 'study', step: 'guess', key: null, k: g + 1, title: doc.title, part: sec.title || null })); guessed[x.id] = q.wid; g++; }
    }
    const procedure = its.some((x) => x.kind === 'step');
    const firstEver = !Object.keys(state.items || {}).some((k) => isMat(k));
    out.push({ ex: 'shelf-first', fmt: 'study', step: 'read', key: null, doc: doc.id, section: sec.id, title: doc.title, part: sec.title || null, lang: doc.lang,
      text: sec.text, steps: procedure ? its.filter((x) => x.kind === 'step').sort((a, b) => a.forms.step - b.forms.step).map((x) => x.text) : null,
      heldN: held.length, firstEver, partN: doc.sections.indexOf(sec) + 1, partOf: doc.sections.length });
    if (trained.length) out.push({ ex: 'shelf-first', fmt: 'study', step: 'tick', key: null, doc: doc.id, section: sec.id, title: doc.title, part: sec.title || null, lang: doc.lang,
      ideas: trained.map((x) => ({ id: x.id, text: x.text })), quote: trained.map((x) => x.text).join('\n') });
    return { trials: out, trained, held, guessed };
  }

  // ---- the `shelf` segment ----
  // Order inside a segment: memory checks that are due, then reviews (sources mixed, confusable ideas together), a new
  // section once reviews are done or half the time has gone (at most newPerDay sections a day, none on a backlog),
  // misses come back once or twice a few answers later in an easier form, a Bridge note now and then.
  function createSegment(ctx, budgetMs) {
    if (ctx.fixed) return null;
    const state = ctx.state, now = ctx.now, tz = ctx.tz || 0, rng = ctx.rng.fork('shelf'), retention = ctx.retention || params.retention;
    state.items = state.items || {};
    if (!ctx.shelfDocs && ctx.track === 'mat') offerStarter(state, now);
    const docs = ctx.shelfDocs || docsFor(state);
    const e = env(state, docs);
    // Calm: no time pressure (none here anyway), the gentler forms (recognition and cued), no memory checks (no scores in
    // Calm, as for Japanese: they wait for the next other session) and no writing prompts (Bridge, your own question)
    const calm = ctx.mode === 'calm';
    e.calm = calm;
    const focus = ctx.shelfFocus || (M.shelf && M.shelf.takeFocus ? M.shelf.takeFocus() : null);
    const probes = calm ? [] : rng.shuffle(probesDue(state, e, now)).slice(0, params.probesPerSession);
    // welcome back after the Shelf's own break (R5 2.5, as Japanese does it): the ideas most likely kept first (the highest
    // stability), memory checks after the first few, no new part on top of a long wait; no counts anywhere
    const due0 = due(state, e, now, tz, retention);
    const away = typeof ctx.away === 'number' ? ctx.away : awayOf(state, now);
    const welcome = away != null && away >= params.breakDays && due0.length > 0;
    if (welcome) due0.sort((a, b) => ((b.rec.fsrs && b.rec.fsrs.S) || 0) - ((a.rec.fsrs && a.rec.fsrs.S) || 0) || (a.key < b.key ? -1 : 1));
    const reviews = interleave(due0);
    const today = dayOf(now, tz);
    const metToday = new Set();
    for (const k of Object.keys(state.items)) { if (!isMat(k)) continue; const r = state.items[k]; if (r && typeof r.first === 'number' && dayOf(r.first, tz) === today) { const p = parse(k); if (p) metToday.add(p.docId + '/' + (e.byKey[k] ? e.byKey[k].idea.section : '?')); } }
    // the next section: the focused document first, else the oldest document with sections left
    let fe = null;
    // a source learned toward a date comes first (the soonest date first), then the focused one, then the oldest
    const byOf = {};
    const order = Object.keys(e.docs).map((id) => ({ id, m: metaOf(state, id) })).filter((x) => x.m && !x.m.rest && !x.m.gone);
    order.forEach((x) => { const b = byInfo(x.m, e.docs[x.id], state, now, tz); if (b && b.secLeft) byOf[x.id] = b; });
    order.sort((a, b) => (byOf[a.id] ? byOf[a.id].left : 1e9) - (byOf[b.id] ? byOf[b.id].left : 1e9) || (a.id === focus ? -1 : b.id === focus ? 1 : (a.m.added || 0) - (b.m.added || 0)));
    for (const x of order) { const sec = nextSection(state, e.docs[x.id]); if (sec) { fe = { doc: e.docs[x.id], sec }; break; } }
    const metDoc = (id) => Array.from(metToday).filter((x) => x.indexOf(id + '/') === 0).length;
    const paced = (x) => !!x && !!byOf[x.doc.id] && metDoc(x.doc.id) < byOf[x.doc.id].pace;
    const feAllowed = !!fe && (metToday.size < params.newPerDay || (focus && fe.doc.id === focus) || paced(fe)) && reviews.length <= params.backlogMax && !(welcome && reviews.length > params.welcomePile);
    let feMore = 0; // parts read in this segment beyond the first (a dated source that needs more than one a day)
    const queue = [], issued = [], relearn = [], tally = { n: 0, ok: 0, probes: 0, probesOk: 0, fresh: null, self: 0 };
    const vb = vbWaiting(state, e, now, tz), vbTrial = (x, step) => M.wfwSeg.passageTrial(state, x.p, step || x.step || 'new', { rng: rng.fork('vb' + x.p.id), part: x.part });
    let vbNewDone = false, vbRead = null; // vbRead: the new line that was read and waits to be told back, { x, n }
    const others = (left) => reviews.length - ri + vb.due.length + probes.length + relearn.length + (feState === 'ready' && left >= params.feMinMs ? 3 : 0);
    let feState = feAllowed ? 'ready' : 'none', ri = 0, n = 0, bridged = false;
    // after a first reading with time left and nothing else waiting: an offer of the next part or another text (or done)
    let firstDone = false, offered = false, morePick = null;
    const otherText = () => { for (const x of order) { if (fe && x.id === fe.doc.id) continue; const sec = nextSection(state, e.docs[x.id]); if (sec) return { doc: e.docs[x.id], sec }; } return null; };
    const sessionsN = (state.sessions || []).length;
    function startFirst() {
      const f = firstTrials(state, e, fe.doc, fe.sec, rng.fork('fe'), now);
      f.trials.forEach((t) => queue.push(t));
      feState = 'on'; fe.trained = f.trained; fe.held = f.held; fe.guessed = f.guessed || {}; firstDone = true;
      tally.fresh = { title: fe.doc.title, part: fe.doc.sections.indexOf(fe.sec) + 1, of: fe.doc.sections.length };
    }
    // Fix round 2 (fresh players: a whole new text gave two scored answers and the session ended after a minute): right
    // after the first reading, one retrieval of every trained idea of the part (the dose: each once, never a held idea,
    // in the recognition and cued forms a reader can manage straight after reading, never the wording of its guess),
    // then the usual spacing from that answer on (retrieval right after study, then spacing).
    function checksAfterFirst() {
      const pickN = rng.fork('chk').shuffle(fe.trained.filter((x) => x.kind !== 'exact')).slice(0, params.firstRoundMax);
      for (const x of pickN) {
        const rec = recOf(state, fe.doc.id, x);
        const g = (fe.guessed || {})[x.id];
        const all = F().available(x, fe.doc, ctxFor(state, e, fe.doc, x)).filter((w) => /^(cz|rg|or|rv)/.test(w));
        const avail = all.filter((w) => w !== g).length ? all.filter((w) => w !== g) : all;
        // a wording that cannot be made (too few fair lures) gives way to another one of the idea
        let q = null;
        for (let k = 0; k < 4 && avail.length && !q; k++) {
          const p = pick(rec, x, avail, rng.fork('c' + x.id + k), 1);
          if (!p) break;
          q = question(state, e, fe.doc, x, p.wid, false, rng.fork('cq' + x.id + k), 'new');
          if (!q) avail.splice(avail.indexOf(p.wid), 1);
        }
        // no wording passes its gates: the typed gap that always exists, so every trained idea is asked once
        if (!q) q = fallbackQ(state, e, fe.doc, x, rng.fork('cf' + x.id), 'new');
        if (q) queue.push(q);
      }
    }
    let asked = false;
    function nextReview() {
      while (ri < reviews.length) {
        const d = reviews[ri++];
        if (d.done) continue;
        const ts = reviewTrials(state, e, d, rng.fork('r' + d.key), 'review');
        if (!ts.length) continue;
        ts.forEach((t) => queue.push(t));
        // now and then, after a review of an idea that has held a few times: "make your own question" (A21: generating
        // a question is about as good as answering one; stems guide it, A11)
        const r = d.rec || recOf(state, d.doc.id, d.idea);
        if (!asked && !calm && r && (r.succ || []).length >= params.askAfterSucc && !r.ak && !((d.idea.forms && d.idea.forms.ak) || []).length && rng.next() < params.askShare) {
          asked = true;
          queue.push({ ex: 'shelf', fmt: 'study', step: 'ask', key: d.key, doc: d.doc.id, idea: d.idea.id, quote: d.idea.text, title: d.doc.title, lang: d.doc.lang });
        }
        return true;
      }
      return false;
    }
    function bridgeTrial() {
      if (bridged || calm || sessionsN % params.bridgeEvery !== 0) return null;
      bridged = true;
      const cands = Object.keys(state.items).filter((k) => isMat(k) && e.byKey[k] && (state.items[k].succ || []).length >= params.askAfterSucc && !state.items[k].br).sort();
      if (!cands.length) return null;
      const k = cands[rng.int(cands.length)], hit = e.byKey[k];
      return { ex: 'shelf', fmt: 'study', step: 'bridge', key: k, doc: hit.doc.id, idea: hit.idea.id, quote: hit.idea.text, title: hit.doc.title, lang: hit.doc.lang };
    }
    function next(nowMs, segMs) {
      const over = segMs != null && segMs >= budgetMs;
      if (morePick) {
        const pickNow = morePick; morePick = null;
        const nx = pickNow === 'next' && fe ? nextSection(state, fe.doc) : null, ot = pickNow === 'other' ? otherText() : null;
        if (nx || ot) { feMore++; fe = nx ? { doc: fe.doc, sec: nx } : ot; offered = false; startFirst(); }
        else if (pickNow === 'done') return null;
      }
      for (let guard = 0; guard < 40; guard++) {
        if (queue.length) {
          const t = queue.shift();
          if (welcome && !n) t.note = WELCOME;
          if (t.ex === 'wfw' && t.fresh && !(state.items || {})[t.key]) M.wfw.newRec(state, t.pid, nowMs, { arm: 'pl' }, null, false);
          issued.push(t); n++; return t;
        }
        if (feState === 'on') {
          feState = 'done'; checksAfterFirst();
          // a part with nothing to practise (every idea held back, or only exact wordings) ends in no answer: its text's
          // next part follows at once, with no offer in between (release candidate: a README whose first part was a
          // single held-back line gave a first session with nothing scored)
          const nx0 = !queue.length && nextSection(state, fe.doc);
          if (nx0 && budgetMs - (segMs || 0) >= params.feMinMs * 0.5) { feMore++; fe = { doc: fe.doc, sec: nx0 }; startFirst(); continue; }
          // a source toward a date that needs more parts today: its next part, while there is time
          const b = byOf[fe.doc.id], nx = b && nextSection(state, fe.doc);
          if (nx && metDoc(fe.doc.id) + feMore + 1 < b.pace && budgetMs - (segMs || 0) >= params.feMinMs) { feMore++; fe = { doc: fe.doc, sec: nx }; feState = 'ready'; }
          if (queue.length) continue;
        }
        const left = budgetMs - (segMs || 0), told = (x) => { vbRead = null; queue.push(vbTrial(x.x, 'later')); };
        if (vbRead && n > vbRead.n && (n - vbRead.n >= 2 || over || !others(left))) { told(vbRead); continue; }
        if (over) return null;
        if (!vbNewDone && vb.fresh.length && others(left) >= 1 && (n >= 1 || others(left) <= 2) && left >= params.feMinMs * 0.5) { vbNewDone = true; const x = vb.fresh.shift(); vbRead = { x, n: n + 1 }; queue.push(vbTrial(x, 'look')); continue; }
        const due0 = relearn.findIndex((r) => r.at <= n);
        if (due0 >= 0) { const r = relearn.splice(due0, 1)[0]; const ts = reviewTrials(state, e, r.d, rng.fork('rl' + r.d.key + n), 'relearn'); ts.forEach((t) => queue.push(t)); if (queue.length) continue; }
        if (probes.length && (!welcome || n >= params.welcomeFirst || ri >= reviews.length)) { const p = probes.shift(); const t = probeTrial(state, e, p, rng.fork('pr' + p.idea.id)); if (t) queue.push(t); continue; }
        if (feState === 'ready' && (ri >= reviews.length || segMs >= budgetMs / 2) && budgetMs - (segMs || 0) >= params.feMinMs) { startFirst(); continue; }
        // a word-for-word passage now and then among the reviews (every third answer), then the rest
        if (vb.due.length && (n % 3 === 1 || ri >= reviews.length)) { queue.push(vbTrial(vb.due.shift())); continue; }
        if (nextReview()) continue;
        if (!vbNewDone && vb.fresh.length && budgetMs - (segMs || 0) >= params.feMinMs * 0.5) { vbNewDone = true; queue.push(vbTrial(vb.fresh.shift())); continue; }
        if (feState === 'ready' && budgetMs - (segMs || 0) >= params.feMinMs * 0.6) { startFirst(); continue; }
        if (relearn.length) { const r = relearn.shift(); reviewTrials(state, e, r.d, rng.fork('rl2' + r.d.key + n), 'relearn').forEach((t) => queue.push(t)); if (queue.length) continue; }
        if (vbRead) { told(vbRead); continue; } // nothing else came after all
        const b = bridgeTrial();
        if (b) { queue.push(b); continue; }
        const o = offerTrial(segMs);
        if (o) { queue.push(o); continue; }
        return null;
      }
      return null;
    }
    // The next step after a first reading, when the round would end with time left: the next part, another text on the
    // shelf, or done for now (fix round 2: the session used to stop after a minute of a fifteen-minute round)
    function offerTrial(segMs) {
      if (!firstDone || offered || calm || !fe || budgetMs - (segMs || 0) < params.feMinMs * 0.5) return null;
      const nx = nextSection(state, fe.doc), ot = otherText();
      if (!nx && !ot) return null;
      offered = true;
      const opts = [];
      if (nx) opts.push({ pick: 'next', label: 'Read part ' + (fe.doc.sections.indexOf(nx) + 1) + ' of “' + fe.doc.title + '”' });
      if (ot) opts.push({ pick: 'other', label: 'Start “' + ot.doc.title + '”' + (ot.doc.sections.length > 1 ? ', part ' + (ot.doc.sections.indexOf(ot.sec) + 1) : '') });
      opts.push({ pick: 'done', label: 'Done for now' });
      return { ex: 'shelf-more', fmt: 'study', step: 'more', key: null, title: fe.doc.title, options: opts, skipFeedback: true };
    }
    function record(res) {
      const t = res && issued.find((x) => x.id === res.id && !x.rec);
      if (!t) return null;
      t.rec = 1;
      if (t.step === 'more') { morePick = (t.out && t.out.pick) || 'done'; return null; }
      const at = typeof res.at === 'number' ? res.at : now, out = t.out || {};
      return recordTrial(state, e, t, res, out, at, tz, { tally, relearn, n, fe, reviews });
    }
    function summary() {
      const lines = [];
      if (tally.n) lines.push(tally.n + (tally.n === 1 ? ' answer, ' : ' answers, ') + tally.ok + ' right');
      if (tally.fresh) lines.push('New: part ' + tally.fresh.part + ' of ' + tally.fresh.of + ' of “' + tally.fresh.title + '”');
      // the whole text read: say what comes next instead of just stopping (fix round 1, fp2-shelf)
      if (tally.fresh && tally.fresh.part === tally.fresh.of) lines.push('That was all of “' + tally.fresh.title + '”. Its ideas come back for practice from tomorrow; for more today, add another text on the Shelf.');
      if (tally.probes) lines.push('Memory check: ' + tally.probesOk + ' of ' + tally.probes + ' right');
      if (tally.vb) lines.push('Word for word: ' + tally.vb + (tally.vb === 1 ? ' line' : ' lines') + ' from your texts' + (tally.vbKnown ? ', ' + tally.vbKnown + ' now known cold' : ''));
      if (welcome) lines.unshift('Welcome back: this round started with the ideas you most likely kept.');
      if (tally.split) lines.push(tally.split === 1 ? 'One idea keeps slipping: its book page offers to split it into two smaller ones.' : tally.split + ' ideas keep slipping: their book pages offer to split them into smaller ones.');
      return { title: 'The Shelf', lines, n: tally.n, correct: tally.ok };
    }
    if (!probes.length && !reviews.length && feState !== 'ready' && !vb.due.length && !vb.fresh.length) return null;
    return { next, record, summary, welcome, _debug: { probes, reviews, fe, queue } };
  }

  // ---- recording ----
  const WELCOME = 'Welcome back! First, ideas you most likely still know.';
  const SPLIT_WHY = 'This idea slipped in three sessions, in more than one kind of question. A long idea is harder to keep in one piece, so it can become two smaller ideas that come back on their own.';

  // ---- split the idea (plateau action) ----
  // Is a split due? Misses on splitDays different days in splitForms kinds of question, no offer pending or recently declined.
  function splitDue(rec, at) {
    const mx = (rec && rec.mx) || [];
    if (rec.sp || rec.split || (rec.spNo && at - rec.spNo < params.splitAgainDays * DAY)) return false;
    return new Set(mx.map((x) => x[0])).size >= params.splitDays && new Set(mx.map((x) => x[1])).size >= params.splitForms;
  }
  // Where an idea's sentence splits into two ideas that each stand alone: the strongest clause boundary nearest the
  // middle, each half with splitMinWords words and a key term. → [textA, textB] or null (steps never split)
  // (strong clause boundaries only: a bare comma would leave fragments such as "When their home dries out.")
  const SPLITS = { en: [[/;\s+/g, 5], [/:\s+/g, 4], [/\s+[—–]\s+/g, 4], [/,\s+and\s+/g, 3], [/,\s+but\s+/g, 3], [/,\s+so\s+/g, 2]],
    other: [[/[;；]\s*/g, 5], [/[:：]\s*/g, 4]] };
  const SUBORD = /^(?:when|whenever|because|if|unless|although|though|while|since|after|before|as|once|until|whereas)\b/i;
  function splitParts(idea, lang) {
    if (!idea || idea.kind === 'step' || idea.kind === 'exact') return null;
    const text = String(idea.text || '').trim(), FF = F();
    const wc = (x) => FF.wordCount(x, lang);
    if (lang === 'en' && SUBORD.test(text)) return null; // a fronted clause belongs to what follows it
    let best = null;
    for (const [re, w] of SPLITS[lang === 'en' ? 'en' : 'other']) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text))) {
        const a = text.slice(0, m.index).trim(), b0 = text.slice(m.index + m[0].length).trim();
        if (wc(a) < params.splitMinWords || wc(b0) < params.splitMinWords) continue;
        // ", and" closing a list ("honey, eggs, and flowers") is not a clause boundary
        if (/and/.test(m[0]) && /,\s*[^,]{1,30}$/.test(a) && wc(a.slice(a.lastIndexOf(',') + 1)) <= 3) continue;
        const score = w - Math.abs(m.index / text.length - 0.5) * 4;
        if (!best || score > best.score) best = { score, a, b: b0, sep: m[0] };
      }
    }
    if (!best) return null;
    const end = lang === 'ja' ? '。' : '.';
    let a = best.a.replace(/[,;:、，\s]+$/, ''), b = best.b;
    if (lang === 'en') { b = b.replace(/^(?:and|so)\s+/i, ''); b = b.charAt(0).toUpperCase() + b.slice(1); }
    if (!/[.!?。！？]$/.test(a)) a += end;
    if (!/[.!?。！？]$/.test(b)) b += end;
    const ok = (x) => (FF.terms(x, lang) || []).length >= 1;
    return ok(a) && ok(b) ? [a, b] : null;
  }
  // split(doc, ideaId) → { doc (a new document: the idea replaced by its two halves, the hold-out sample kept), from, to }
  function split(doc, ideaId) {
    const k = doc.ideas.findIndex((x) => x.id === ideaId), idea = doc.ideas[k];
    const parts = idea && splitParts(idea, doc.lang);
    if (!parts) return null;
    const FF = F(), lang = doc.lang, df = {};
    for (const it of doc.ideas) { const seen = new Set(); for (const w of FF.words(it.text, lang)) { const n = FF.norm(w.w); if (n && !seen.has(n)) { seen.add(n); df[n] = (df[n] || 0) + 1; } } }
    const halves = parts.map((text, i) => {
      const id = ideaId + 'ab'[i], d = FF.definition(text, lang);
      return { id, section: idea.section, text, kind: d ? 'definition' : 'fact', of: ideaId, forms: { terms: FF.terms(text, lang, { df, nIdeas: doc.ideas.length + 1, def: d }), def: d || null, step: null, ak: [] } };
    });
    const s0 = sample(doc);
    const out = Object.assign({}, doc, { ideas: doc.ideas.slice(0, k).concat(halves, doc.ideas.slice(k + 1)), sample: { held: s0.held.slice(), twins: s0.twins.slice() } });
    return { doc: out, from: ideaId, to: halves.map((x) => x.id) };
  }
  // The records after a split: the old idea's record keeps its history (marked split); each half starts its own,
  // met now and back tomorrow. Declining keeps the idea whole and asks again only after splitAgainDays.
  function applySplit(state, docId, from, to, at) {
    state.items = state.items || {};
    const old = Object.keys(state.items).find((k) => k.indexOf(itemId(docId, from) + '#') === 0);
    if (old) { const r = state.items[old]; r.split = { at, to: to.slice() }; delete r.sp; r.upd = at; }
    const doc = cache.docs[docId];
    for (const id of to) {
      const it = doc && doc.ideas.find((x) => x.id === id), k = it ? key(docId, it) : itemId(docId, id) + '#cz';
      if (!state.items[k]) state.items[k] = newRec(at, { fsrs: M.fsrs.review(null, 2, at), from });
    }
  }
  function declineSplit(state, k, at) { const r = state.items && state.items[k]; if (!r) return false; delete r.sp; r.spNo = at; r.upd = at; return true; }
  // Days since the Shelf's last answer when the plan does not say (the newest idea record), null before any
  function awayOf(state, now) {
    let last = null;
    for (const k of Object.keys((state && state.items) || {})) { if (!isMat(k)) continue; const r = state.items[k]; if (r && typeof r.seen === 'number' && (last == null || r.seen > last)) last = r.seen; }
    return last == null ? null : Math.max(0, (now - last) / DAY);
  }
  const PLATEAU = {
    reread: 'You missed this idea in two kinds of question, so its part of the text comes first. Read it, then answer.',
    steps: 'You missed this step in two kinds of question, so here are the steps in order first. Read them, then answer.'
  };
  function gameEvent(type, id) { try { if (M.game && typeof M.game.event === 'function') M.game.event({ type, track: 'mat', id }); } catch (err) { /* the game layer must never stop a session */ } }
  function ensureRec(state, k, at) { return state.items[k] || (state.items[k] = newRec(at)); }
  function recordTrial(state, e, t, res, out, at, tz, s) {
    if (t.ex === 'wfw') {
      const a = M.wfwSeg && M.wfwSeg.recordAttempt ? M.wfwSeg.recordAttempt(state, t, res, { now: at, tz }) : null;
      if (t.step === 'look') return { event: 'vb' };
      s.tally.vb = (s.tally.vb || 0) + 1;
      if (a && a.known) s.tally.vbKnown = (s.tally.vbKnown || 0) + 1;
      return { event: a && a.known ? 'known' : 'vb' };
    }
    const hit = t.key ? e.byKey[t.key] : null;
    if (t.step === 'guess') { if (out.ok) s.tally.guessOk = (s.tally.guessOk || 0) + 1; return null; }
    if (t.step === 'read') {
      const doc = e.docs[t.doc];
      if (!doc) return null;
      for (const it of doc.ideas) {
        if (it.section !== t.section || it.kind === 'exact') continue;
        const k = key(doc.id, it);
        if (!state.items[k]) state.items[k] = newRec(at, heldNow(state, doc, it) ? { held: 1 } : null);
      }
      return { event: 'read' };
    }
    if (t.step === 'tick') {
      const doc = e.docs[t.doc], got = new Set(out.got || []);
      if (!doc) return null;
      for (const x of t.ideas) { const it = doc.ideas.find((y) => y.id === x.id); if (it) selfGraded(ensureRec(state, key(doc.id, it), at), got.has(x.id) ? 'yes' : 'no', null, null, at, tz); }
      s.tally.self += t.ideas.length;
      return { event: 'tick', got: got.size };
    }
    if (!hit) return null;
    const rec = ensureRec(state, t.key, at);
    if (t.step === 'reread') { if (rec.pl) { rec.pl = Object.assign({}, rec.pl, { act: null }); rec.mf = ''; rec.upd = at; } return null; }
    if (t.step === 'bridge') { if (out.text) { rec.br = at; rec.upd = at; } return null; }
    if (t.step === 'ask') { if (out.q) { rec.ak = at; rec.upd = at; } return null; }
    if (t.probe) {
      const ok = !!res.correct && !res.idk;
      rec.ho = Object.assign({}, rec.ho || {}, { ['p' + t.probe]: [at, ok ? 1 : 0] });
      rec.upd = at;
      s.tally.probes++; if (ok) s.tally.probesOk++;
      if (t.probe === 28 && t.held && !rec.fsrs) { rec.fsrs = M.fsrs.review(null, ok ? 3 : 1, at); rec.seen = at; delete rec.held; } // joins training
      // learning toward a date: a set-aside idea joins practice right after its 7-day check when its 28-day check would
      // leave too little time before the date (the 7-day comparison is kept; this idea has no 28-day check)
      if (t.probe === 7 && t.held && !rec.fsrs) {
        const m = metaOf(state, hit.doc.id), t0 = metAt(state, hit.doc, hit.idea.section);
        if (m && typeof m.by === 'number' && t0 != null && dayOf(t0 + params.probeDays[1] * DAY, tz) + params.byMargin > m.by) {
          rec.fsrs = M.fsrs.review(null, ok ? 3 : 1, at); rec.seen = at; delete rec.held; rec.ho.early = at;
        }
      }
      return { event: 'probe' };
    }
    const before = organic(rec).organic;
    if (t.fmt === 'recall') {
      const found = new Set(out.found || []), ticked = new Set(out.ticked || []);
      for (const x of t.ideas || []) {
        const it = hit.doc.ideas.find((y) => y.id === x.id);
        if (!it) continue;
        const r = ensureRec(state, key(hit.doc.id, it), at), b0 = organic(r).organic;
        if (found.has(x.id)) overt(r, { form: 'rc', wid: 'rc:s', novel: t.novel && it === hit.idea }, { correct: true, rtMs: null }, at, tz);
        else selfGraded(r, ticked.has(x.id) ? 'yes' : 'no', 'rc:s', 'rc', at, tz);
        if (!b0 && organic(r).organic) gameEvent('idea-organic', itemId(hit.doc.id, it.id));
      }
      s.tally.self++;
      return { event: 'recall', found: found.size };
    }
    if (t.fmt === 'self') { selfGraded(rec, out.self || 'no', t.wid, t.form, at, tz); s.tally.self++; return { event: 'self' }; }
    // an overt answer (the schedule's stability just before it goes into the log row: measurement reads it)
    if (res && typeof res === 'object') { res.x = res.x || {}; res.x.S = rec.fsrs && typeof rec.fsrs.S === 'number' ? Math.round(rec.fsrs.S * 100) / 100 : null; }
    const G = overt(rec, t, res, at, tz);
    s.tally.n++; if (res.correct) s.tally.ok++;
    if (!res.correct) {
      const done = s.relearn.filter((r) => r.key === t.key).length + (t.stage === 'relearn' ? 1 : 0);
      if (done < params.relearnMax) s.relearn.push({ key: t.key, d: { key: t.key, doc: hit.doc, idea: hit.idea, rec }, at: s.n + params.relearnAfter });
      if ((rec.mf || '').split(' ').filter(Boolean).length >= 2 && !(rec.pl && rec.pl.act)) {
        const act = hit.idea.kind === 'step' ? 'steps' : 'reread';
        rec.pl = { at, act, why: PLATEAU[act], n: ((rec.pl && rec.pl.n) || 0) + 1 };
      }
      // missed in three sessions in more than one kind of question: offer it as two smaller ideas (its book page)
      if (splitDue(rec, at) && splitParts(hit.idea, hit.doc.lang) && sample(hit.doc).held.concat(sample(hit.doc).twins).indexOf(hit.idea.id) < 0) {
        rec.sp = { at, why: SPLIT_WHY };
        s.tally.split = (s.tally.split || 0) + 1;
      }
    }
    if (!before && organic(rec).organic) gameEvent('idea-organic', itemId(hit.doc.id, hit.idea.id));
    return { event: res.correct ? 'right' : 'miss', grade: G };
  }

  // ---- the player's own changes ----
  function mat(state) { state.mat = state.mat || { docs: {} }; state.mat.docs = state.mat.docs || {}; return state.mat; }
  function add(state, doc, now, o) {
    const m = mat(state), old = m.docs[doc.id];
    if (old && !old.gone) return old;
    m.docs[doc.id] = meta(doc, now, o);
    if (state.tombs && state.tombs['m:' + doc.id]) delete state.tombs['m:' + doc.id];
    return m.docs[doc.id];
  }
  // Removing a source: its metadata and records go, a tombstone keeps another tab from bringing them back.
  function remove(state, docId, now) {
    const m = mat(state);
    delete m.docs[docId];
    state.tombs = state.tombs || {}; state.tombs['m:' + docId] = now;
    for (const k of Object.keys(state.items || {})) if (k.indexOf('mat/' + docId + '.') === 0) delete state.items[k];
  }
  function setMeta(state, docId, field, value, now) { const d = mat(state).docs[docId]; if (!d) return null; d[field] = value; d.upd = now; return d; }
  const setLearnAll = (state, docId, on, now) => setMeta(state, docId, 'learnAll', !!on, now);
  // mark (or unmark) an idea "learn word for word"
  function setVb(state, docId, ideaId, on, now) {
    const d = mat(state).docs[docId];
    if (!d) return null;
    const list = (Array.isArray(d.vb) ? d.vb : []).filter((x) => x !== ideaId);
    if (on) list.push(ideaId);
    return setMeta(state, docId, 'vb', list, now);
  }
  // learn all of this one by a date: day = the local day number of the date, or null to clear it
  const setBy = (state, docId, day, now) => setMeta(state, docId, 'by', typeof day === 'number' && isFinite(day) ? Math.round(day) : null, now);
  // The date's pacing for one source (null without a date or once it has passed): days left, parts not read yet, parts a
  // day to read them all within byReadShare of the days left (at most byPaceMax), and the recall its ideas aim at.
  function byInfo(meta, doc, state, now, tz) {
    if (!meta || typeof meta.by !== 'number') return null;
    const left = meta.by - dayOf(now, tz);
    if (left < 0) return null;
    const secLeft = doc ? doc.sections.filter((sec) => doc.ideas.some((it) => it.section === sec.id && it.kind !== 'exact') && metAt(state, doc, sec.id) == null).length : 0;
    const readDays = Math.max(1, Math.floor(left * params.byReadShare));
    return { left, secLeft, pace: secLeft ? Math.min(params.byPaceMax, Math.max(1, Math.ceil(secLeft / readDays))) : 0, retention: left > params.byFarDays ? params.byFarRet : params.byNearRet };
  }
  const setRest = (state, docId, on, now) => setMeta(state, docId, 'rest', !!on, now);
  // "This question is wrong": free, unpaid, reversible; retires one wording of the idea, never the idea.
  function flag(state, k, wid, on, now) {
    const r = state.items && state.items[k];
    if (!r || !wid) return false;
    const fl = (r.fl || []).filter((x) => x !== wid);
    if (on) fl.push(wid);
    if (fl.length) r.fl = fl; else delete r.fl;
    r.upd = now;
    return true;
  }
  const flagged = (state, k, wid) => !!(state.items && state.items[k] && (state.items[k].fl || []).indexOf(wid) >= 0);

  // When the next trained idea comes back for review (its predicted recall falls to the target, or the day after its first
  // day for an idea met once), of one source or of the whole shelf. → time (ms) or null when nothing is scheduled
  function nextBack(state, now, tz, docId) {
    let t = null;
    for (const k of Object.keys((state && state.items) || {})) {
      if (!isMat(k) || /#vb$/.test(k)) continue; // ideas only (a "learn word for word" passage keeps its own schedule)
      const p = parse(k), r = state.items[k];
      if (!p || (docId && p.docId !== docId) || !r || !r.fsrs || r.held) continue;
      const m = metaOf(state, p.docId);
      if (!m || m.gone || m.rest) continue;
      const f = r.fsrs, at = f.reps === 1 ? (dayOf(f.last, tz) + 1) * DAY + (tz || 0) * 60000 : f.last + M.fsrs.interval(f.S, params.retention) * DAY;
      if (t == null || at < t) t = at;
    }
    return t == null ? null : Math.max(t, now);
  }

  // ---- readouts for the book and the hold-out line ----
  function book(state, doc, now, tz) {
    const m = metaOf(state, doc.id), s = sampleFor(state, doc), out = { parts: doc.sections.length, read: 0, ideas: 0, met: 0, kept: 0, organic: 0, due: 0,
      held: m && !m.learnAll ? s.held.length : 0, checks: { 7: { t: [0, 0], h: [0, 0] }, 28: { t: [0, 0], h: [0, 0] } }, nextCheck: null, by: byInfo(m, doc, state, now, tz) };
    for (const sec of doc.sections) if (metAt(state, doc, sec.id) != null) out.read++;
    for (const it of doc.ideas) {
      if (it.kind === 'exact') continue;
      out.ideas++;
      const r = recOf(state, doc.id, it);
      if (!r) continue;
      out.met++;
      if (kept(r, tz)) out.kept++;
      if (organic(r).organic) out.organic++;
      if (r.fsrs && dayOf(r.fsrs.last, tz) < dayOf(now, tz) && (M.fsrs.R((now - r.fsrs.last) / DAY, r.fsrs.S) < params.retention || r.fsrs.reps === 1)) out.due++;
      const grp = s.held.indexOf(it.id) >= 0 ? 'h' : s.twins.indexOf(it.id) >= 0 ? 't' : null;
      if (grp && r.ho) for (const d of [7, 28]) { const x = r.ho['p' + d]; if (x) { out.checks[d][grp][1]++; out.checks[d][grp][0] += x[1] ? 1 : 0; } }
      if (grp && m && !m.learnAll) {
        const t0 = metAt(state, doc, it.section);
        if (t0 != null) for (const d of [7, 28]) if (!(r.ho && r.ho['p' + d]) && !(grp === 'h' && r.fsrs)) { const at = t0 + d * DAY; if (out.nextCheck == null || at < out.nextCheck) out.nextCheck = at; break; }
      }
    }
    return out;
  }
  // Every source's memory checks together: trained against set-aside ideas at 7 and 28 days.
  function holdout(state, docs) {
    const out = { 7: { t: [0, 0], h: [0, 0] }, 28: { t: [0, 0], h: [0, 0] } };
    for (const id of Object.keys(docs || {})) {
      const b = book(state, docs[id], 0, 0);
      for (const d of [7, 28]) for (const g of ['t', 'h']) { out[d][g][0] += b.checks[d][g][0]; out[d][g][1] += b.checks[d][g][1]; }
    }
    return out;
  }
  // Is there anything for the segment to do? (Free play lists it as "not yet" otherwise.)
  function eligible(ctx) {
    if (ctx.fixed) return 0;
    const docs = ctx.shelfDocs || docsFor(ctx.state);
    if (!docs || !Object.keys(docs).length) return ctx.track === 'mat' && !ctx.shelfDocs && (M.starterShelf || []).length && !Object.keys((ctx.state.mat && ctx.state.mat.docs) || {}).length ? 1 : 0;
    const e = env(ctx.state, docs);
    if (due(ctx.state, e, ctx.now, ctx.tz || 0, ctx.retention || params.retention).length) return 1;
    if (probesDue(ctx.state, e, ctx.now).length) return 1;
    const vbw = vbWaiting(ctx.state, e, ctx.now, ctx.tz || 0);
    if (vbw.due.length || vbw.fresh.length) return 1;
    return Object.keys(docs).some((id) => { const m = metaOf(ctx.state, id); return m && !m.rest && !m.gone && nextSection(ctx.state, docs[id]); }) ? 1 : 0;
  }

  // ---- events for other owners (CONTRACTS-5 §3): 'import' { docId, src } when a source joins the shelf, 'split'
  // { docId, from, to: [ideaIds] } when an idea is split in two. on() returns a function that stops listening; a
  // listener's error is reported and never reaches the caller ----
  const listeners = {};
  function on(ev, fn) {
    if (typeof fn !== 'function') return () => {};
    (listeners[ev] = listeners[ev] || []).push(fn);
    return () => { const l = listeners[ev] || [], i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); };
  }
  function emit(ev, payload) {
    for (const fn of (listeners[ev] || []).slice()) {
      try { fn(Object.assign({}, payload)); } catch (err) { if (M.errors && M.errors.add) M.errors.add('shelf.on.' + ev, (err && err.message) || String(err)); }
    }
  }

  // ---- measurement data (CONTRACTS-5 §3; m2's readouts read it; shape settled in REQUESTS.md) ----
  // measureData(state, now, { tz, docs }) → { track, items, firsts, reviews }, ids and numbers only:
  //  • items: the memory-check sample of every source (set-aside ideas, held: true, and their trained twins) once their
  //    part was met, with the checks at 7 and 28 days (a typed gap never trained, no hints; ok 0/1).
  //  • firsts: each trained idea's first answer on a later day than its first reading (none when that answer was
  //    self-graded, or when the log no longer reaches back to it); d = the form's strength (0 recognition … 3 free).
  //  • reviews: app-scored answers on a later day than the idea's previous exposure, with the gap and the schedule's
  //    stability just before the answer (S, logged with the row; null for rows from before it was).
  // Self-graded answers and memory checks are never training rows. Pure: reads the save. ----
  function measureData(state, now, opts) {
    opts = opts || {};
    const docs = opts.docs || docsFor(state), tz = opts.tz || 0, items = [], firsts = [], reviews = [], log = (state && state.log) || [], recs = (state && state.items) || {};
    const heldIds = {};
    for (const id of Object.keys(docs || {}).sort()) {
      const doc = docs[id], m = metaOf(state, id);
      if (!doc || !m || m.gone) continue;
      const s = sampleFor(state, doc);
      s.held.forEach((x) => { heldIds[itemId(id, x)] = 1; });
      for (const it of doc.ideas) {
        const held = s.held.indexOf(it.id) >= 0;
        if (!held && s.twins.indexOf(it.id) < 0) continue;
        const r = recOf(state, id, it), t0 = metAt(state, doc, it.section);
        if (!r || t0 == null || t0 > now) continue;
        const checks = [];
        // day: the nominal check (7 or 28); age: days since the part was first read, as it really was (S9); after: the
        // 28-day check followed this idea's 7-day check (a retrieval with feedback), so it is no clean 28-day forgetting
        for (const d of params.probeDays) {
          const x = r.ho && r.ho['p' + d];
          if (!x || x[0] > now) continue;
          const p7 = r.ho.p7;
          checks.push(Object.assign({ at: x[0], day: d, age: Math.round(((x[0] - t0) / DAY) * 10) / 10, ok: x[1] ? 1 : 0, form: 'cz', cueFree: true },
            d === 28 ? { after: p7 && p7[0] < x[0] ? Math.round(((p7[0] - t0) / DAY) * 10) / 10 : null } : {}));
        }
        items.push({ id: itemId(id, it.id), track: 'mat', doc: id, held, firstMet: t0, learnAll: !!m.learnAll, checks });
      }
    }
    // the previous exposure: any row of the idea, or its first reading when the log still holds every row of the district
    // or reaches back that far (otherwise it is unknown)
    let logStart = null, nRows = 0;
    for (const e of log) if (e && typeof e.at === 'number' && isMat(e.key)) { if (logStart == null) logStart = e.at; nRows++; }
    const whole = nRows < (M.track && M.track.logMax ? M.track.logMax('mat') : 2000) - 200;
    const known = (r) => !!r && typeof r.first === 'number' && (whole || r.first >= logStart - DAY);
    const lastAt = {}, firstDone = {}, LV = (F() && F().LEVEL) || {};
    for (const e of log) {
      if (!e || typeof e.at !== 'number' || !isMat(e.key) || e.at > now) continue;
      const p = parse(e.key);
      if (!p) continue;
      const iid = itemId(p.docId, p.ideaId), r = recs[e.key];
      let prev = lastAt[iid];
      if (prev == null && known(r) && r.first <= e.at) prev = r.first;
      lastAt[iid] = e.at;
      if (e.ex !== 'shelf' || e.fmt === 'study') continue;
      const x = e.x || {}, scored = !e.ns && !x.self, form = e.fac || x.form || null, ok = e.correct && !e.idk ? 1 : 0;
      if (x.pr) continue; // a memory check (items above)
      if (!heldIds[iid] && known(r) && !firstDone[iid] && dayOf(e.at, tz) > dayOf(r.first, tz)) {
        firstDone[iid] = true;
        if (scored) firsts.push({ id: iid, track: 'mat', doc: p.docId, firstMet: r.first, at: e.at, ok, form, cueFree: !e.hint, d: typeof LV[form] === 'number' ? LV[form] : null });
      }
      if (scored && prev != null && dayOf(e.at, tz) > dayOf(prev, tz)) {
        reviews.push({ id: iid, track: 'mat', doc: p.docId, at: e.at, gap: Math.round(((e.at - prev) / DAY) * 1e4) / 1e4, S: typeof x.S === 'number' ? x.S : null, ok, form, cueFree: !e.hint, novel: !!x.nov });
      }
    }
    return { track: 'mat', items, firsts, reviews: reviews.slice(-params.reviewsKeep) };
  }

  // ---- documents in memory: the document store holds every document of the device in memory once it has opened
  // (M.docstore.peek, CONTRACTS-4 §3); starter texts are rebuilt from the content; the app may put others first ----
  const cache = { docs: {}, rev: 0, content: null };
  function put(doc) { if (doc && doc.id) { cache.docs[doc.id] = doc; cache.rev++; cache.content = null; } return doc; }
  function drop(id) { if (cache.docs[id]) { delete cache.docs[id]; cache.rev++; cache.content = null; } }
  function starter(id) { const st = (M.starterShelf || []).find((x) => x.id === id); return st ? F().fromStarter(st) : null; }
  function docsFor(state) {
    const metas = (state && state.mat && state.mat.docs) || {};
    for (const id of Object.keys(metas)) {
      if (cache.docs[id] || !metas[id] || metas[id].gone) continue;
      let d = null;
      try { d = M.docstore && typeof M.docstore.peek === 'function' ? M.docstore.peek(id) : null; } catch (err) { d = null; }
      if (!d && metas[id].src === 'starter') d = starter(id);
      if (d && Array.isArray(d.ideas) && Array.isArray(d.sections)) { if (!d.id) d.id = id; put(d); }
    }
    for (const id of Object.keys(cache.docs)) if (!metas[id]) drop(id);
    return cache.docs;
  }
  // A player who follows the Shelf with nothing on it yet starts with the first starter text.
  function offerStarter(state, now) {
    const metas = (state.mat && state.mat.docs) || {};
    if (Object.keys(metas).some((id) => metas[id] && !metas[id].gone)) return null;
    const st = (M.starterShelf || [])[0], doc = st ? starter(st.id) : null;
    if (!doc) return null;
    add(state, doc, now); put(doc);
    return doc;
  }
  let focusDoc = null;
  const focus = (id) => { focusDoc = id || null; };
  const takeFocus = () => { const f = focusDoc; focusDoc = null; return f; };

  // ---- the `mat` track (CONTRACTS-4 §2): its sessions run as the `shelf` segment; the core session never schedules it ----
  function content(state) { if (state) docsFor(state); return cache.content || (cache.content = { docs: cache.docs, rev: cache.rev, track: 'mat' }); }
  function index(c) {
    const byId = {};
    for (const id of Object.keys((c && c.docs) || {})) for (const it of c.docs[id].ideas) byId[itemId(id, it.id)] = Object.assign({ track: 'mat', doc: id }, it);
    return { byId };
  }
  // What comes next on the Shelf, one line in words for Today and Play (never a count). Reads the save without changing it.
  function nextLine(state, now, tz) {
    const docs = docsFor(state), e = env(state, docs);
    if (!Object.keys(docs).length) return null;
    if (probesDue(state, e, now).length) return 'A memory check on a text you read a week or more ago.';
    if (due(state, e, now, tz || 0, params.retention).length) return 'Ideas from your texts come back in new forms.';
    const vb = vbWaiting(state, e, now, tz || 0);
    if (vb.due.length || vb.fresh.length) return 'A line from your texts to tell back word for word.';
    const ms = Object.keys(docs).map((id) => metaOf(state, id)).filter((m) => m && !m.rest && !m.gone).sort((a, b) => (a.added || 0) - (b.added || 0));
    for (const m of ms) if (nextSection(state, docs[m.id])) return 'The next part of “' + m.title + '”.';
    return null;
  }
  const TRACK = {
    id: 'mat', kind: 'material', title: 'The Shelf', blurb: 'Anything you add comes back in new forms until it stays with you.', lang: 'en', next: nextLine,
    content, index, teach: { nextBatch: () => [] },
    // an idea has one record, under its kind's home facet; the other forms are faces of it, chosen by the shelf segment
    facets: { of: (id) => { const p = parse(String(id).split('#')[0] + '#x'), d = p && cache.docs[p.docId], it = d && d.ideas.find((x) => x.id === p.ideaId); return [it ? homeFacet(it) : 'cz']; }, canOpen: () => false },
    build: () => null,
    check: (input, target, kind, opts) => { const r = F().check(input, target, (opts && opts.lang) || 'en', opts); return { ok: r.ok, near: r.near, diag: r.near ? 'typo' : null }; },
    segments: ['shelf'], route: 'shelf', organic: (rec) => organic(rec).organic
  };
  try { if (M.track && typeof M.track.register === 'function' && !(M.track.get && M.track.get('mat'))) M.track.register(TRACK); }
  catch (err) { if (M.errors && M.errors.add) M.errors.add('shelf.track', err.message); }
  if (M.plan && M.plan.register) M.plan.register('shelf', {
    role: 'district', track: 'mat', title: 'The Shelf', blurb: 'What you added comes back in new forms until it stays with you.', ex: ['shelf', 'shelf-first', 'shelf-more', 'wfw'],
    // a followed Shelf takes its turn in every session mode (PLAN-v2 §2); Calm keeps to the gentler forms (createSegment)
    modes: { guided: 1, stories: 1, calm: 1, free: 1 }, minMs: params.minMs, maxMs: params.maxMs, grace: params.grace, eligible, create: createSegment
  });

  M.shelf = Object.assign(M.shelf || {}, { params, HOME, PLATEAU, TRACK, homeFacet, itemId, key, parse, isMat, metaOf, sample, sampleFor, heldNow, nextBack, reservedTerm, metAt, nextSection, meta, fallbackQ,
    newRec, overt, selfGraded, organic, kept, env, ctxFor, accuracy, levelFor, reserveForm, pick, due, interleave, probesDue, visibleText, question, reviewTrials, probeTrial,
    firstTrials, createSegment, recordTrial, add, remove, setLearnAll, setRest, flag, flagged, book, holdout, eligible, cache, put, drop, docsFor, offerStarter, starter, focus, takeFocus,
    on, emit, measureData, splitDue, splitParts, split, applySplit, declineSplit, SPLIT_WHY, WELCOME, setBy, byInfo, setVb, vbWaiting });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
