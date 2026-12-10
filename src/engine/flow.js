// Flow: automatization of secure material (kana reading, verb and adjective forms, particles). Pure engine.
// One short speed round per session, only on secure items: 3 untimed warm-up trials, a blocked run of one sibling
// (a kana row, a form, a particle family), then 2-4 siblings mixed with 60-80% switch trials. The clock (deadline
// from the player's own median response time) runs only while accuracy over the last 8 answers is at least 85%.
// Evidence: mediated -> direct retrieval with practice (O1 A4); blocked -> interleaved conjugation practice (R2).
(function (M) { 'use strict';
  const params = { secureS: 3, secureSword: 4, minReps: 3, warm: 3, block: 5, mix: 11, switchLo: 0.6, switchHi: 0.8, gate: 0.85, gateWin: 8, rtKeep: 30, multStart: 2.0,
    multMin: 1.15, multMax: 2.5, multDown: 0.9, multUp: 1.15, lowAcc: 0.7, budgetMs: 120000, minPool: { kana: 6, form: 5, particle: 8 } };
  const secure = (rec, S) => !!(rec && rec.fsrs && rec.fsrs.reps >= params.minReps && rec.fsrs.S >= (S || params.secureS));

  // ---- form names and the grammar point each belongs to ----
  const FORM_G = { masu: 'g:09', masen: 'g:10', mashita: 'g:11', masendeshita: 'g:12', mashou: 'g:25', te: 'g:27', teiru: 'g:29', tai: 'g:30', kunai: 'g:31', katta: 'g:32', kunakatta: 'g:31', kute: 'g:33',
    dict: 'g:35', nai: 'g:36', ta: 'g:37', nakatta: 'g:38', da: 'g:39', datta: 'g:39', na: 'g:23', desu: 'g:02', janai: 'g:06', de: 'g:33' };
  // The label names the function, never the ending: the ending is what the player has to supply (review I11).
  const FORM_NAME = { masu: 'polite', masen: 'polite negative', mashita: 'polite past', masendeshita: 'polite past negative', mashou: 'let’s (invitation)', te: 'te-form',
    teiru: 'ongoing (is …ing)', tai: 'want to', dict: 'dictionary form', ta: 'plain past', nai: 'plain negative', nakatta: 'plain past negative', kunai: 'negative (adjective)',
    katta: 'past (adjective)', kunakatta: 'past negative (adjective)', kute: 'and (adjective)', desu: 'polite (is)', da: 'plain (is)', datta: 'plain past (was)', na: 'before a noun (na-adjective)', de: 'and (na-adjective)', janai: 'plain negative (is not)' };
  const BASE_OPEN = ['masu', 'masen', 'mashita', 'te', 'ta', 'nai', 'dict', 'kunai', 'katta', 'desu', 'janai', 'da', 'na'];
  const PARTICLE_FAM = [['は', 'が', 'も'], ['に', 'で', 'へ', 'を'], ['の', 'と', 'や'], ['か', 'ね', 'よ'], ['から', 'まで', 'より']];
  // Particles that can stand in the same slot with a close meaning: never offered together as answer and foil (the English line decides the rest).
  const CONFLICT = { 'は': ['が', 'も'], 'が': ['は', 'も', 'を'], 'も': ['は', 'が', 'を'], 'を': ['が', 'も', 'に'], 'に': ['へ', 'で', 'を', 'と'], 'へ': ['に', 'で'], 'で': ['に', 'へ'], 'の': ['は', 'が', 'も'],
    'と': ['や', 'に'], 'や': ['と'], 'か': ['ね', 'よ'], 'ね': ['か', 'よ'], 'よ': ['か', 'ね'], 'から': ['まで', 'より'], 'まで': ['から', 'に', 'へ'], 'より': ['から'] };
  const PARTICLE_BASE = ['は', 'か', 'の', 'も', 'ね', 'よ'];

  function formOpen(state, f) {
    const items = state.items || {}, g = FORM_G[f], anyG = Object.keys(items).some((k) => k.indexOf('g:') === 0);
    if (!anyG) return BASE_OPEN.indexOf(f) >= 0;
    return !!(items[g + '#form'] || items[g + '#mean']);
  }
  const posClass = (w) => (w.pos === 'verb' ? 'verb' : w.pos === 'i-adj' ? 'i-adj' : 'na-adj');
  const attempt = (rng, n, fn) => { for (let i = 0; i < n; i++) { const r = fn(i); if (r) return r; } return null; };

  // ---- pools ----
  function kanaPool(state, content) {
    const rows = {};
    for (const k of content.kana || []) {
      if (k.kind === 'small' || !k.audio) continue;
      if (!secure((state.items || {})[k.id + '#kana'])) continue;
      const key = k.script + ':' + k.row; (rows[key] = rows[key] || []).push(k);
    }
    const sibs = Object.keys(rows).filter((r) => rows[r].length >= 2).sort();
    const n = sibs.reduce((a, r) => a + rows[r].length, 0);
    return n >= params.minPool.kana && sibs.length >= 2 ? { rows, sibs, n } : null;
  }
  function formPool(state, content) {
    const items = state.items || {}, ix = M.teach.index(content), byClass = {};
    for (const wid of Object.keys(content.forms || {}).sort()) {
      const w = ix.byId[wid]; if (!w || !secure(items[wid + '#mean'], params.secureSword)) continue;
      const open = Object.keys(content.forms[wid]).filter((f) => f !== 'dict' || true).filter((f) => formOpen(state, f));
      if (open.length < 2) continue;
      (byClass[posClass(w)] = byClass[posClass(w)] || []).push({ w, open });
    }
    let best = null;
    for (const c of Object.keys(byClass).sort()) {
      const list = byClass[c], forms = {};
      list.forEach((e) => e.open.forEach((f) => { (forms[f] = forms[f] || []).push(e); }));
      const sibs = Object.keys(forms).filter((f) => forms[f].length >= params.block).sort();
      if (list.length >= params.minPool.form && sibs.length >= 2 && (!best || list.length > best.list.length)) best = { cls: c, list, forms, sibs, n: list.length };
    }
    return best;
  }
  function particlePool(state, content) {
    const items = state.items || {}, ix = M.teach.index(content), g = {};
    (content.grammar || []).forEach((x) => { g[x.id] = x; });
    const anyG = Object.keys(items).some((k) => k.indexOf('g:') === 0);
    const known = (p, gid) => !!(items[gid + '#mean'] || items[gid + '#form']) || (!anyG && PARTICLE_BASE.indexOf(p) >= 0);
    const metW = (id) => !!ix.byId[id] && secure(items[id + '#mean'], params.secureSword);
    const fam = {}, all = [];
    for (const s of content.sents || []) {
      if (!(s.parts || []).length || !(s.words || []).every((id) => metW(id))) continue;
      s.parts.forEach((p, i) => {
        const gr = p.g && g[p.g];
        if (!gr || gr.kind !== 'particle' || p.t !== gr.name.split(' ')[0] || !known(p.t, p.g)) return;
        const f = PARTICLE_FAM.findIndex((x) => x.indexOf(p.t) >= 0); if (f < 0) return;
        const e = { sid: s.id, i, p: p.t, fam: f, s, alt: Array.isArray(p.alt) ? p.alt : [] }; (fam[f] = fam[f] || []).push(e); all.push(e);
      });
    }
    const sibs = Object.keys(fam).filter((f) => new Set(fam[f].map((e) => e.p)).size >= 2 && fam[f].length >= params.block).map(Number).sort();
    return all.length >= params.minPool.particle && sibs.length >= 3 ? { fam, sibs, n: all.length } : null;
  }
  const POOLS = { kana: kanaPool, form: formPool, particle: particlePool };
  function available(state, content) { const out = []; for (const d of ['kana', 'form', 'particle']) if (POOLS[d](state, content)) out.push(d); return out; }

  // ---- the sibling sequence: the blocked run, then the mixed run with 60-80% switch trials ----
  function siblingSeq(rng, sibs, nBlock, nMix) {
    const first = sibs[rng.int(sibs.length)];
    const k = Math.min(sibs.length, 2 + rng.int(3)); // 2-4 siblings in the mixed run
    const mix = [first].concat(rng.shuffle(sibs.filter((s) => s !== first))).slice(0, k);
    const seq = []; for (let i = 0; i < nBlock; i++) seq.push(first);
    const target = params.switchLo + rng.next() * (params.switchHi - params.switchLo);
    let prev = first;
    for (let i = 0; i < nMix; i++) {
      const others = mix.filter((s) => s !== prev);
      let pick;
      if (others.length && (rng.next() < target || i === 0)) pick = others[rng.int(others.length)]; else pick = prev;
      if (i === 0 && pick === first && others.length) pick = others[rng.int(others.length)];
      seq.push(pick); prev = pick;
    }
    return { seq, mix };
  }

  // ---- trial makers ----
  function slotOf(rng, arr, answer, last) {
    const opts = rng.shuffle(arr);
    let ai = opts.indexOf(answer);
    if (ai === last && opts.length > 1 && rng.next() < 0.8) { const j = (ai + 1 + rng.int(opts.length - 1)) % opts.length; const t = opts[j]; opts[j] = opts[ai]; opts[ai] = t; ai = j; }
    return { options: opts, answerIdx: ai };
  }
  // Kana: answers and foils both come from the rows in play, so what was an answer earlier is as likely a foil now (no frequency cue);
  // the same kana may come again (never twice in a row).
  function kanaTrial(rng, content, pool, sib, used, last, mixSibs, prevId) {
    const list = pool.rows[sib].filter((k) => k.id !== prevId), t = list[rng.int(list.length)];
    const play = {}; (mixSibs || []).concat([sib]).forEach((r) => pool.rows[r].forEach((k) => { play[k.id] = k; }));
    const foils = [];
    for (const k of rng.shuffle(Object.keys(play).sort().map((id) => play[id]))) {
      if (foils.length >= 3) break;
      if (k.id !== t.id && k.script === t.script && k.audio !== t.audio && k.romaji !== t.romaji && foils.every((f) => f.audio !== k.audio && f.romaji !== k.romaji)) foils.push(k);
    }
    for (const r of pool.sibs) for (const k of pool.rows[r]) {
      if (foils.length >= 3) break;
      if (k.id !== t.id && k.script === t.script && k.audio !== t.audio && k.romaji !== t.romaji && foils.every((f) => f.audio !== k.audio && f.romaji !== k.romaji)) foils.push(k);
    }
    if (foils.length < 3) return null;
    const all = foils.concat([t]), s = slotOf(rng, all.map((k) => k.romaji), t.romaji, last);
    return { ex: 'flow', fl: 'kana', fmt: 'choice4', sib, itemId: t.id, item: t, cue: { jp: t.ch }, options: s.options, optionIds: s.options.map((r) => all.find((k) => k.romaji === r).id), answerIdx: s.answerIdx, answer: t.romaji };
  }
  function formTrial(rng, content, pool, sib, used, last, mixSibs) {
    const cand = pool.forms[sib].filter((e) => used.indexOf(e.w.id) < 0);
    if (!cand.length) return null;
    const e = cand[rng.int(cand.length)], forms = content.forms[e.w.id];
    const ans = forms[sib].kana, foils = [];
    const near = (mixSibs || []).filter((f) => f !== sib && forms[f]), rest = Object.keys(forms).filter((f) => f !== sib && near.indexOf(f) < 0).sort();
    // All options are forms of the one word, and the label names the function, never an ending (review I11): the player has to know
    // which ending the named form takes, stem changes included. (Wrong-stem foils were tried: the answer then becomes the one option
    // that is close to every other, a centrality shortcut, so they stay out.)
    for (const f of rng.shuffle(near).concat(rng.shuffle(rest))) { if (foils.length >= 3) break; const k = forms[f].kana; if (k !== ans && foils.indexOf(k) < 0) foils.push(k); }
    if (foils.length < 3) return null;
    const s = slotOf(rng, foils.concat([ans]), ans, last);
    return { ex: 'flow', fl: 'form', fmt: 'choice4', sib, itemId: e.w.id, item: e.w, cue: { lemma: e.w.lemma, kana: forms.dict ? forms.dict.kana : e.w.kana, gloss: e.w.gloss[0], form: sib, formName: FORM_NAME[sib] || sib },
      options: s.options, answerIdx: s.answerIdx, answer: ans, usedKey: e.w.id };
  }
  // Particles: no blocked run (a run of one family would show the answer's family). The answer particle is drawn uniformly from the
  // families in play and the foils from the same families, so every option is equally likely to have been an answer before.
  function particleTrial(rng, content, pool, sib, used, last, mixSibs) {
    const fams = (mixSibs && mixSibs.length ? mixSibs : [sib]).map(Number);
    const inPlay = []; fams.forEach((f) => PARTICLE_FAM[f].forEach((p) => { if ((pool.fam[f] || []).some((e) => e.p === p) && inPlay.indexOf(p) < 0) inPlay.push(p); }));
    const own = PARTICLE_FAM[sib].filter((p) => (pool.fam[sib] || []).some((e) => e.p === p && used.indexOf(e.sid) < 0));
    if (!own.length) return null;
    const p = own[rng.int(own.length)], cand = pool.fam[sib].filter((e) => e.p === p && used.indexOf(e.sid) < 0), e = cand[rng.int(cand.length)];
    const alts = e.alt || [];
    const okF = (q) => q !== p && alts.indexOf(q) < 0 && (CONFLICT[p] || []).indexOf(q) < 0 && (CONFLICT[q] || []).indexOf(p) < 0;
    const foils = [];
    const all = [].concat.apply([], PARTICLE_FAM);
    for (const q of rng.shuffle(inPlay.filter(okF)).concat(rng.shuffle(all.filter((q) => okF(q) && inPlay.indexOf(q) < 0)))) {
      if (foils.length >= 3) break;
      if (foils.every((x) => (CONFLICT[x] || []).indexOf(q) < 0 && (CONFLICT[q] || []).indexOf(x) < 0)) foils.push(q);
    }
    if (foils.length < 3) return null;
    const s = slotOf(rng, foils.concat([p]), p, last);
    return { ex: 'flow', fl: 'particle', fmt: 'choice4', sib: 'f' + sib, itemId: e.sid, sent: e.sid, blank: e.i, options: s.options, answerIdx: s.answerIdx, answer: p, usedKey: e.sid };
  }
  const MAKER = { kana: kanaTrial, form: formTrial, particle: particleTrial };

  // A round: the planned trials (phase 'warm' | 'block' | 'mix'), the siblings in play. No deadlines yet (the segment sets them).
  function round(rng, state, content, domain) {
    const pool = POOLS[domain](state, content); if (!pool) return null;
    const unblocked = domain === 'particle';
    let seq, mix;
    if (unblocked) { // every family in the pool, in random order, never the same family twice in a row
      mix = pool.sibs.slice(); seq = [];
      for (let i = 0; i < params.warm + params.block + params.mix; i++) { const c = mix.filter((f) => f !== seq[i - 1]); seq.push(c[rng.int(c.length)]); }
    } else ({ seq, mix } = siblingSeq(rng, pool.sibs, params.warm + params.block, params.mix));
    const out = [], used = []; let last = null;
    for (let i = 0; i < seq.length; i++) {
      const t = attempt(rng, 6, () => MAKER[domain](rng, content, pool, seq[i], used, last, mix, out.length ? out[out.length - 1].itemId : null));
      if (!t) continue;
      used.push(t.usedKey || t.itemId); last = t.answerIdx;
      t.phase = i < params.warm ? 'warm' : i < params.warm + params.block && !unblocked ? 'block' : 'mix';
      t.pos = out.length + 1;
      out.push(t);
    }
    out.forEach((t) => { t.of = out.length; });
    return out.length >= params.warm + params.block ? { domain, trials: out, mix, pool: { n: pool.n } } : null;
  }

  // ---- per-domain player state (profile.flow) ----
  function dom(state, d) {
    const pr = (state.profile = state.profile || {}); pr.flow = pr.flow || { v: 1, d: {}, upd: 0 };
    return (pr.flow.d[d] = pr.flow.d[d] || { n: 0, win: [], rts: [], mult: params.multStart, rounds: 0, upd: 0 });
  }
  const med = (a) => { const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  // accuracy over the last gateWin answers (timed or not) of this domain
  const acc = (ds) => { const w = ds.win.slice(-params.gateWin); return w.length ? w.reduce((a, b) => a + b, 0) / w.length : null; };
  // The clock for the next trial: null while accuracy is below the gate (or too few answers), else median RT x multiplier.
  function deadline(ds, roundRts) {
    const a = acc(ds);
    if (ds.win.length < params.gateWin || a == null || a < params.gate) return null;
    const rts = ds.rts.concat(roundRts || []);
    if (rts.length < 5) return null;
    return Math.max(900, Math.round(med(rts) * ds.mult));
  }
  // One scored answer. Returns a stated change when the multiplier moves (once per full window).
  function note(ds, correct, rtMs, timed, at) {
    ds.n++; ds.upd = at || ds.upd;
    ds.win.push(correct ? 1 : 0); if (ds.win.length > 16) ds.win.shift();
    if (correct && rtMs) { ds.rts.push(rtMs); if (ds.rts.length > params.rtKeep) ds.rts.shift(); }
    if (!timed || ds.n % params.gateWin !== 0) return null;
    const a = acc(ds); let ev = null;
    if (a >= params.gate && ds.mult > params.multMin) { const from = ds.mult; ds.mult = Math.max(params.multMin, +(ds.mult * params.multDown).toFixed(3)); ev = { dim: 'clock', dir: 1, from, to: ds.mult, reason: Math.round(a * 100) + '% right at ' + (from).toFixed(2) + ' x your median: a tighter clock (' + ds.mult.toFixed(2) + ' x)' }; }
    else if (a < params.lowAcc && ds.mult < params.multMax) { const from = ds.mult; ds.mult = Math.min(params.multMax, +(ds.mult * params.multUp).toFixed(3)); ev = { dim: 'clock', dir: -1, from, to: ds.mult, reason: Math.round(a * 100) + '% right: a looser clock (' + ds.mult.toFixed(2) + ' x your median)' }; }
    return ev;
  }

  // ---- the segment ----
  const DOMAIN_TITLE = { kana: 'kana reading', form: 'verb and adjective forms', particle: 'particles' };
  function createSegment(ctx) {
    const st = ctx.state, content = ctx.content, rng = ctx.rng;
    const avail = available(st, content);
    const hist = (st.profile && st.profile.flow && st.profile.flow.d) || {};
    // the domain played least recently first (fewest rounds)
    const domain = avail.slice().sort((a, b) => ((hist[a] || {}).rounds || 0) - ((hist[b] || {}).rounds || 0) || (a < b ? -1 : 1))[0];
    const rd = domain ? round(rng.fork('round'), st, content, domain) : null;
    const queue = rd ? rd.trials.slice() : [], issued = [], roundRts = [], stats = { n: 0, correct: 0, timed: 0, timedOk: 0, fast: [] }, changes = [];
    let started = false;
    const ds = rd ? dom(st, domain) : null;
    function next() {
      if (!queue.length) return null;
      const t = queue.shift();
      if (!started) { started = true; ds.rounds++; }
      t.deadline = t.phase === 'warm' ? null : deadline(ds, roundRts);
      t.timed = !!t.deadline;
      issued.push(t);
      return t;
    }
    function record(res) {
      const t = issued.find((x) => x.id === res.id) || issued.find((x) => !x.done); if (!t) return null;
      t.done = true; stats.n++; if (res.correct) stats.correct++;
      if (t.timed) { stats.timed++; if (res.correct) stats.timedOk++; }
      if (res.correct && res.rtMs) { roundRts.push(res.rtMs); if (t.phase === 'warm') stats.fast.push(res.rtMs); }
      const ev = note(ds, !!res.correct, res.rtMs, t.timed, res.at);
      if (ev) changes.push(ev);
      return ev ? { event: ev } : null;
    }
    function summary() {
      const lines = [];
      if (!rd) return { title: 'Flow', lines, n: 0, correct: 0 };
      lines.push(stats.correct + ' of ' + stats.n + ' right in ' + DOMAIN_TITLE[domain] + (stats.timed ? '; ' + stats.timedOk + ' of ' + stats.timed + ' inside the clock' : ' (no clock: accuracy comes first, the clock starts at ' + Math.round(params.gate * 100) + '% over ' + params.gateWin + ' answers)'));
      if (roundRts.length >= 4) lines.push('Typically ' + (med(roundRts) / 1000).toFixed(1) + ' s per right answer');
      changes.forEach((c) => lines.push('Changed: ' + c.reason));
      return { title: 'Flow', lines, n: stats.n, correct: stats.correct };
    }
    return { next, record, summary, _round: rd, _domain: domain };
  }
  function eligible(ctx) { return !ctx.fixed && available(ctx.state, ctx.content).length ? 1 : 0; }
  if (M.plan && M.plan.register) M.plan.register('flow', { role: 'module', title: 'Flow', blurb: 'Speed on what you know: kana, verb forms and particles.', ex: ['flow'], modes: { guided: 0.8, free: 1 }, minMs: 60000, maxMs: 150000, grace: 20000, eligible, create: createSegment });

  M.flow = { params, secure, FORM_G, FORM_NAME, PARTICLE_FAM, CONFLICT, formOpen, posClass, kanaPool, formPool, particlePool, available, siblingSeq, round, dom, acc, deadline, note, createSegment, med };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
