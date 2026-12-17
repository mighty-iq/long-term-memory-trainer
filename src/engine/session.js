// Session composer (half 1): warm -> review / new (interleaved by priority) -> close. Pure: time and randomness come in.
// Priorities per call of next(): forced warm start, unfinished new batch, early check, ACT-R re-presentations of items
// learned or failed this session (projected recall < pThresh), FSRS-due facets (lowest R first), a new batch (only when
// nothing is due and no re-presentation is waiting), close re-test of today's new items.
// Options for the session plan (src/engine/plan.js): sid/nextId (one trial-id counter), holdClose + releaseClose()
// (the close waits until the plan releases it), setBudget(ms), reopen() (a review-only tail), maxNew/intakeFactor/
// intakeMinutes, relearn {ids:Set, gapDays} (Exam: successive relearning of a fixed set), has(key) (audio availability).
// Log entries also carry nov (1 = a context never seen for this mature item, 0 = a seen one), conf and cueTap.
// Your experiments (src/engine/experiments.js): words get arms at their first meeting (rec.xp); crammed words are held
// until their test day and get extra retrievals in their learning session; the outcome trial (first retrieval 7+ days
// on) is due whatever FSRS says and shows a never-seen context; its log entry carries xo:1.
// Sleep bridge (R1 2.10): rec.lh = local hour of learning; an item's first relearn on a later day logs fr:1, gh (hours
// since learning) and lh. opts.bridgeFirst puts last evening's words first; opts.welcome (after a break) starts with a
// longer warm-up of likely-kept items, then catches up by priority (most established first) and adds no pile of new ones.
// N1's fixed-lag first retrieval (V4): a new word comes back once, flcMs after its first meeting, before ACT-R schedules
// it; the same delay in every session makes that first retrieval a comparable measure of learning (log flc = delay in s;
// flcMs 0 turns it off).
// Districts (v2.0, CONTRACTS-4 §2): opts.track (default 'ja') deals another track's records with that track's index,
// teaching order (teach.nextBatch), facets (facets.of / canOpen) and trial builder; the due list, ACT-R re-presentations,
// close re-test, intake and log are shared. Japanese runs the v1.1 code paths unchanged; the intake and response times
// read the session's own track (Japanese leaves out Word for word's passages, facet vb); experiments, Scene shift and
// the fixed-lag retrieval stay Japanese. opts.seg stamps the log rows of a district segment that runs a session.
(function (M) { 'use strict';
  const params = { warmEnd: 0.07, flcMs: 30000, closeStart: 0.88, warmMax: 6, maxRep: 6, maxRepReview: 3, errGap: 4, errSpread: 5, checkMin: 4, checkSpread: 5,
    minGap: 2, openMax: 4, openOrder: ['listen', 'read', 'form'], extendMax: 6, extendN: 3, extendAcc: 0.8, extendAccLow: 0.6, extendEnd: 0.75, lateBatch: 0.12, relaxedP: 0.97, ctxDefaultRt: 3000, rtKeep: 60,
    grammarEvery: 3, logMax: 2000, ctxKeep: 12, ctxOkKeep: 8, succKeep: 6, welcomeWarm: 12, welcomeEnd: 0.25, tailEarlyR: 0.95 };

  function create(state, content, now, rng, opts) {
    opts = opts || {};
    const U = M.util, F = M.facets, A = M.actr, FS = M.fsrs, DAY = U.DAY;
    state.items = state.items || {}; state.log = state.log || []; state.profile = state.profile || {};
    const settings = state.profile.settings || {};
    const minutes = opts.minutes || settings.minutes || 15, retention = opts.retention || settings.retention || 0.85, tz = opts.tz || 0;
    let total = minutes * 60000;
    const start = now, today = U.dayIndex(now, tz);
    // Another district's track (CONTRACTS-4 §2): its index, teaching order, facets and trial builder replace Japanese's;
    // TR null = Japanese, whose code paths stay those of v1.1 (the identity fixture deals them again).
    const TR = opts.track && opts.track !== 'ja' ? (M.track && M.track.get(opts.track)) || null : null;
    if (opts.track && opts.track !== 'ja' && !TR) throw new Error('unknown track ' + opts.track);
    const trk = TR ? TR.id : 'ja', trackOf = (k) => (M.track ? M.track.of(k) : 'ja');
    // a record or log row of this session's track (Japanese leaves out Word for word's passages, facet vb)
    const mine = (k) => trackOf(k) === trk && (TR || typeof k !== 'string' || k.slice(-3) !== '#vb');
    const ix = TR ? TR.index(content) : M.teach.index(content), items = state.items;
    const sid = opts.sid || U.uid(rng.fork('sid'));
    const env = { state, content, rng, metWords: [], metKana: [], lastSlot: null, has: opts.has || null };
    if (TR) env.track = trk;
    // Scene shift may use the lines of stories read to the end before this session as sentence frames (contexts.allow)
    if (!TR && M.contexts.allow) M.contexts.allow(content, M.stories && M.stories.completed ? (content.stories || []).filter((st) => M.stories.completed(state, st.id)).map((st) => st.id) : []);
    const relearn = opts.relearn && opts.relearn.ids ? opts.relearn : null;
    const isGrammar = (id) => id.indexOf('g:') === 0;
    const XP = TR ? null : M.experiments || null, welcome = !!opts.welcome;
    const hourOf = (t) => Math.floor(((((t - tz * 60000) % DAY) + DAY) % DAY) / 3600000);
    // what the intake and the response times read: this track's records and log rows (the whole state when every one is)
    let own = true;
    for (const k in items) if (!mine(k)) { own = false; break; }
    if (own) for (const e of state.log) if (!mine(e && e.key)) { own = false; break; }
    const view = own ? state : { items: {}, log: state.log.filter((e) => mine(e && e.key)), profile: state.profile };
    if (!own) for (const k in items) if (mine(k)) view.items[k] = items[k];
    const rts = {};
    for (const e of view.log.slice(-400)) if (e.correct && e.rtMs && e.fac) (rts[e.fac] = rts[e.fac] || []).push(e.rtMs);
    const alphas = { kana: [], word: [] };
    for (const key of Object.keys(items)) {
      const p = F.parse(key), r = items[key], it = ix.byId[p.itemId];
      if (!it || (!TR && p.facet === 'vb')) continue;
      if (p.facet === 'mean' && !isGrammar(p.itemId)) env.metWords.push(it);
      if (p.facet === 'kana') env.metKana.push(it);
      if (r.actr && r.actr.enc && r.actr.enc.length >= 3) alphas[p.facet === 'kana' ? 'kana' : 'word'].push(r.actr.alpha);
    }
    const alphaPrior = (kind) => (alphas[kind].length >= 10 ? U.clamp(U.median(alphas[kind]), A.params.aMin, A.params.aMax) : A.params.alpha0);
    const medianRt = (fac) => { const a = rts[fac]; return a && a.length >= 5 ? U.median(a) : params.ctxDefaultRt; };

    // ---- due list ----
    let due = [];
    for (const key of Object.keys(items)) {
      const r = items[key], p = F.parse(key);
      if (!ix.byId[p.itemId] || (!TR && p.facet === 'vb')) continue;
      // plateau marks (src/engine/plateau.js): a parked leech rests until its date, then comes back with a new anchor
      if (r.park) { if (r.park === true || r.park > now) continue; delete r.park; r.reanchor = 1; r.upd = now; }
      if (relearn && !relearn.ids.has(p.itemId)) continue;
      if (r.reanchor && (p.facet === 'mean' || p.facet === 'kana')) { due.push({ key, R: -1, reanchor: true }); continue; }
      const rule = XP ? XP.dueRule(r, now, tz) : null;
      if (rule === 'hold') continue;
      const f = r.fsrs;
      if (!f) { due.push({ key, R: 0 }); continue; }
      if (U.dayIndex(f.last, tz) === today) continue;
      const R = FS.R((now - f.last) / DAY, f.S);
      // Exam: successive relearning — every item of the set comes back after a gap of ~10-30% of the time left (R2 1.3, Cepeda 2008)
      const gapDue = relearn && (today - U.dayIndex(f.last, tz)) >= relearn.gapDays;
      // morning relearn of last evening's words (sleep bridge)
      const bridge = opts.bridgeFirst && f.reps === 1 && r.lh >= 18 && today - U.dayIndex(r.first, tz) === 1;
      if (rule === 'test' || R < retention || f.reps === 1 || gapDue) due.push({ key, R, test: rule === 'test', bridge, S: f.S });
    }
    // lowest predicted recall first; after a break, the most established first (catch-up by priority, R5 2.5); last
    // evening's words first in a morning session
    due.sort((a, b) => (b.bridge ? 1 : 0) - (a.bridge ? 1 : 0) || (welcome ? (b.S || 0) - (a.S || 0) : a.R - b.R) || (a.key < b.key ? -1 : 1));
    // one facet of a word per session: the most urgent one; its siblings wait for a later session (FSRS counts only a day's
    // first review of a facet anyway), so siblings never meet inside a block and retrieval of a word varies across days
    const dueItems = new Set();
    due = due.filter((d) => { const id = F.parse(d.key).itemId; if (dueItems.has(id)) return false; dueItems.add(id); return true; });
    const due0 = due.length;
    const fresh = [];
    // further facets of a word open once its meaning holds (PLAN §4; rules in M.facets.canOpen): listening (audio → meaning),
    // kanji reading (only for words written with kanji) and production (meaning → Japanese); at most openMax new ones of each per session
    // (another track: the facets after the first of facets.of(item), in that order, when facets.canOpen says so)
    const openOrder = (id) => (TR ? (TR.facets.of(id) || []).slice(1) : params.openOrder);
    for (const key of Object.keys(items)) {
      const p = F.parse(key), r = items[key], it = ix.byId[p.itemId];
      if (p.facet !== (TR ? (TR.facets.of(p.itemId) || [])[0] : 'mean') || !r.fsrs || !it || dueItems.has(p.itemId) || (relearn && !relearn.ids.has(p.itemId))) continue;
      for (const fac of openOrder(p.itemId)) {
        if (items[F.key(p.itemId, fac)] || !(TR ? TR.facets.canOpen(fac, items, p.itemId) : F.canOpen(fac, items, p.itemId))) continue;
        if (!TR && fac === 'listen' && !it.audio) continue;
        if (!TR && fac === 'read' && (it.uk || !it.kanji || !it.kanji.length)) continue;
        fresh.push({ key: F.key(p.itemId, fac), R: 1.01, fresh: true, first: r.first || 0, fac, ord: openOrder(p.itemId).indexOf(fac) });
        break; // one new facet of a word per session, so siblings never meet inside a block
      }
    }
    fresh.sort((a, b) => a.first - b.first || (TR ? a.ord - b.ord : params.openOrder.indexOf(a.fac) - params.openOrder.indexOf(b.fac)));
    const opened = {};
    due = due.concat(fresh.filter((f) => (opened[f.fac] = (opened[f.fac] || 0) + 1) <= params.openMax));
    const nWarm = welcome ? params.welcomeWarm : Math.min(params.warmMax, 1 + Math.floor(minutes / 3));
    const warmEnd = welcome ? params.welcomeEnd : params.warmEnd;
    const warm = due.filter((d) => !d.fresh && !d.test && !d.reanchor && items[d.key].fsrs && items[d.key].fsrs.reps >= 2).sort((a, b) => b.R - a.R).slice(0, nWarm).map((d) => d.key);

    const intakeStats = M.intake.stats(view, retention);
    let quota = M.intake.target(intakeStats, { minutes: opts.intakeMinutes || minutes, maxNew: opts.maxNew });
    if (opts.intakeFactor != null) quota = Math.round(quota * opts.intakeFactor);
    if (opts.maxNew != null) quota = Math.min(quota, opts.maxNew);
    const noExtend = opts.maxNew != null;

    let n = 0, recent = [], open = {}, batch = [], pq = [], checkQ = [], closeQ = null, sinceCheck = 0, lastKind = null, lastScript = null, lastSet = null, extended = 0, lastAt = now;
    let holding = !!opts.holdClose, closing = false, tail = false, batches = 0, sinceGrammar = 0, lastPhase = 'warm';
    const active = new Map(), touched = new Set(), failed = new Set(), planned = new Set(), introduced = [], setCount = {};
    let checkTarget = params.checkMin + rng.int(params.checkSpread);
    const sum = { n: 0, correct: 0, newN: 0, newKana: 0, newWords: 0, newGrammar: 0, phase: {}, retest: { n: 0, correct: 0 }, due0, events: [], newKeys: [] };

    const strictBlocked = (key) => {
      const p = F.parse(key);
      if (recent.length && F.parse(recent[recent.length - 1]).itemId === p.itemId) return true;
      if (recent.slice(-params.minGap).indexOf(key) >= 0) return true;
      return !F.siblingOk(recent, key);
    };
    const looseBlocked = (key) => recent.length > 0 && F.parse(recent[recent.length - 1]).itemId === F.parse(key).itemId;
    const dueLeft = () => due.filter((d) => !d.fresh && !touched.has(d.key)).length;
    const takeFrom = (arr, blockedFn, skipTouched) => { const i = arr.findIndex((k) => !(skipTouched && touched.has(k)) && !blockedFn(k)); return i < 0 ? null : arr.splice(i, 1)[0]; };

    // the word whose fixed-lag first retrieval is due (earliest first)
    function pickFixed(nowMs, blockedFn) {
      let best = null;
      for (const ent of active.values()) if (ent.fix && nowMs >= ent.fix && !blockedFn(ent.key) && (!best || ent.fix < best.fix)) best = ent;
      return best;
    }
    function pickActr(nowSec, relaxed) {
      let best = null, bp = 2;
      for (const ent of active.values()) {
        const r = items[ent.key];
        if (!r || ent.reps >= (ent.isNew ? params.maxRep : params.maxRepReview)) continue;
        if (ent.fix) continue; // waits for its fixed-lag first retrieval
        if (!relaxed && n < ent.notBefore) continue;
        // a crammed word (spacing experiment): its extra retrievals come as soon as the gap allows
        if (ent.mass > 0 && !(relaxed ? looseBlocked(ent.key) : strictBlocked(ent.key))) return ent;
        if (relaxed ? looseBlocked(ent.key) : strictBlocked(ent.key)) continue;
        const p = A.projected(r.actr, nowSec);
        if (p < (relaxed ? params.relaxedP : A.params.pThresh) && p < bp) { bp = p; best = ent; }
      }
      return best;
    }
    function pickDue(blockedFn) {
      for (let i = 0, seen = 0; i < due.length && seen < 40; i++) {
        const d = due[i];
        if (touched.has(d.key)) { due.splice(i--, 1); continue; }
        seen++;
        if (!blockedFn(d.key)) { due.splice(i, 1); return d; }
      }
      return null;
    }
    function startBatch(t) {
      if (t > 1 - params.lateBatch - 0.04) return null;
      // keep the session going while active time remains: a full extra batch at high accuracy, a smaller one when the player is struggling
      const acc = sum.n ? sum.correct / sum.n : 0;
      // (never while a word waits for its fixed-lag first retrieval: the wait is not a sign that the player needs more words)
      const waiting = Array.from(active.values()).some((e) => e.fix);
      if (!noExtend && !waiting && newDoneRef.n >= quota && extended < params.extendMax && t < params.extendEnd && sum.n >= 8 && acc >= params.extendAccLow) { quota += acc >= params.extendAcc ? params.extendN : params.extendN - 1; extended++; }
      const left = quota - newDoneRef.n;
      if (left <= 0) return null;
      const size = Math.min(left, 3 + rng.int(2));
      let pick, kind;
      if (TR) {
        // another track: its teaching order; each new item is met through the first of its facets
        const tb = (TR.teach.nextBatch(state, content, size, { setCount, lastSet }, planned) || []).filter((it) => it && ix.byId[it.id] && (TR.facets.of(it.id) || [])[0] && !planned.has(it.id));
        if (!tb.length) return null;
        batches++;
        for (const it of tb) {
          planned.add(it.id);
          if (it.set) { setCount[it.set] = (setCount[it.set] || 0) + 1; lastSet = it.set; }
          batch.push(F.key(it.id, TR.facets.of(it.id)[0]));
        }
        newDoneRef.n += tb.length;
        return { key: batch.shift(), phase: 'new', study: true };
      }
      // grammar: at most every third batch, once V1's teaching order opens a stage (CONTRACTS-2 §3)
      if (sinceGrammar >= params.grammarEvery - 1 && typeof M.teach.nextGrammarBatch === 'function') {
        const gb = M.teach.nextGrammarBatch(state, content, Math.min(size, 2), planned) || [];
        if (gb.length) { pick = gb; kind = 'grammar'; }
      }
      if (!pick && typeof M.teach.nextCheckBatch === 'function') {
        const cb = M.teach.nextCheckBatch(state, content, 6, planned);
        if (cb.length) { // a placed player: quick checks of words below the placement start (no First meeting, not counted against the new quota)
          for (const w of cb) { planned.add(w.id); pq.push(F.key(w.id, 'mean')); }
          return { key: pq.shift(), phase: 'new', pcheck: true, minDist: 0 };
        }
      }
      if (!pick) {
        const kb = M.teach.nextKanaBatch(state, content, size, planned, lastScript === 'h' ? 'k' : 'h');
        const wb = M.teach.nextWordBatch(state, content, size, { setCount, lastSet }, planned);
        if (lastKind === 'kana' && wb.length) { pick = wb; kind = 'word'; } else if (kb.length) { pick = kb; kind = 'kana'; } else if (wb.length) { pick = wb; kind = 'word'; }
      }
      if (!pick) return null;
      batches++; sinceGrammar = kind === 'grammar' ? 0 : sinceGrammar + 1;
      if (kind !== 'grammar') lastKind = kind;
      if (kind === 'kana') lastScript = pick[0].script;
      for (const it of pick) {
        planned.add(it.id);
        if (it.set) { setCount[it.set] = (setCount[it.set] || 0) + 1; lastSet = it.set; }
        batch.push(F.key(it.id, kind === 'kana' ? 'kana' : 'mean'));
      }
      newDoneRef.n += pick.length;
      return { key: batch.shift(), phase: 'new', study: true };
    }
    const newDoneRef = { n: 0 };
    // The review-only tail with other districts followed (fp2-ret): their steps come after Japanese's close and often end
    // early, so the tail can last minutes; once nothing is due it takes early reviews (items met before today and not
    // reviewed today, lowest predicted recall first, below tailEarlyR; one facet of a word per session, never an
    // experiment's held or test-day item, never a parked one) and then ends, instead of cycling the session's few new
    // items until their re-presentations run out. Japanese alone keeps v1.1's tail (the identity fixture deals it again).
    const tailMix = !TR && !relearn && !!(M.track && typeof M.track.followed === 'function') && M.track.followed(state).length > 1;
    let early = null;
    function pickEarly(nowMs, blockedFn) {
      if (!early) {
        early = [];
        for (const key of Object.keys(items)) {
          const r = items[key], p = F.parse(key), f = r && r.fsrs;
          if (!f || !ix.byId[p.itemId] || p.facet === 'vb' || r.park || r.reanchor || dueItems.has(p.itemId) || U.dayIndex(f.last, tz) === today) continue;
          if (XP && XP.dueRule(r, nowMs, tz)) continue;
          const R = FS.R((nowMs - f.last) / DAY, f.S);
          if (R < params.tailEarlyR) early.push({ key, id: p.itemId, R });
        }
        early.sort((a, b) => a.R - b.R || (a.key < b.key ? -1 : 1));
      }
      const ids = new Set();
      touched.forEach((k) => ids.add(F.parse(k).itemId));
      for (let i = 0; i < early.length; i++) {
        const e = early[i];
        if (touched.has(e.key) || ids.has(e.id)) { early.splice(i--, 1); continue; }
        if (!blockedFn(e.key)) { early.splice(i, 1); return e.key; }
      }
      return null;
    }
    function buildClose() {
      const ks = []; for (const k of introduced.concat(Array.from(failed))) if (ks.indexOf(k) < 0 && items[k]) ks.push(k);
      closeQ = rng.shuffle(ks);
    }
    function choose(nowMs, activeMs) {
      // session phase from the active-time clock when the runner passes it (pauses and hidden tabs do not count)
      const t = (activeMs != null ? activeMs : nowMs - start) / total, nowSec = nowMs / 1000;
      if (t >= 1) return null;
      let k;
      if (closing) {
        // released by the plan: re-test today's new items (long within-session lag), then re-presentations of misses
        if (!closeQ) buildClose();
        if ((k = takeFrom(closeQ, strictBlocked) || takeFrom(closeQ, looseBlocked))) return { key: k, phase: 'close', retest: true, minDist: 1 };
        const a = pickActr(nowSec, false) || pickActr(nowSec, true);
        return a ? { key: a.key, phase: 'close' } : null;
      }
      if (tail) {
        // review-only tail: time left after the plan's steps
        const a = pickActr(nowSec, false); if (a) return { key: a.key, phase: 'review' };
        const d = pickDue(strictBlocked) || pickDue(looseBlocked); if (d) return { key: d.key, phase: 'review', xpTest: d.test };
        if (tailMix) { const e = pickEarly(nowMs, strictBlocked) || pickEarly(nowMs, looseBlocked); return e ? { key: e, phase: 'review' } : null; }
        const r = pickActr(nowSec, true); return r ? { key: r.key, phase: 'review' } : null;
      }
      if (t < warmEnd && (k = takeFrom(warm, strictBlocked, true))) return { key: k, phase: 'warm', easy: true };
      if (t < params.closeStart) { const fx = pickFixed(nowMs, strictBlocked) || pickFixed(nowMs, looseBlocked); if (fx) return { key: fx.key, phase: 'new', flc: Math.round((nowMs - fx.fix + params.flcMs) / 1000) }; }
      if (pq.length && t < params.closeStart) return { key: pq.shift(), phase: 'new', pcheck: true, minDist: 0 };
      if (batch.length && t < params.closeStart) return { key: batch.shift(), phase: 'new', study: true };
      if (t >= params.closeStart && holding) return null;
      if (t >= params.closeStart) {
        if (!closeQ) buildClose();
        if ((k = takeFrom(closeQ, strictBlocked))) return { key: k, phase: 'close', retest: true, minDist: 1 };
      }
      if ((k = takeFrom(checkQ, (x) => strictBlocked(x) || !!(active.get(x) || {}).fix))) return { key: k, phase: 'new', early: true, minDist: 1 };
      const a = pickActr(nowSec, false);
      if (a) return { key: a.key, phase: a.isNew ? 'new' : 'review' };
      const d = pickDue(strictBlocked);
      if (d) return d.reanchor ? { key: d.key, phase: 'new', study: true, reanchor: true } : { key: d.key, phase: 'review', xpTest: d.test };
      // nothing to fill a word's fixed-lag wait: the protocol yields and the word comes now as an ordinary first retrieval
      // (no flc, so the meter never sees it), the way it would without the protocol; the session neither ends early nor
      // takes its next batch sooner
      const fw = pickFixed(Infinity, strictBlocked) || pickFixed(Infinity, looseBlocked);
      if (fw) return { key: fw.key, phase: 'new' };
      if (t < params.closeStart && dueLeft() === 0) { const b = startBatch(t); if (b) return b; }
      const r = pickActr(nowSec, true);
      if (r) return { key: r.key, phase: r.isNew ? 'new' : 'review' };
      const d2 = pickDue(looseBlocked);
      if (d2) return d2.reanchor ? { key: d2.key, phase: 'new', study: true, reanchor: true } : { key: d2.key, phase: 'review', xpTest: d2.test };
      if (holding) return null;
      if (!closeQ) buildClose();
      if ((k = takeFrom(closeQ, strictBlocked))) return { key: k, phase: 'close', retest: true, minDist: 1 };
      return null;
    }
    // Another track's trial: build(env, spec) returns a trial or { trial, used, skill }; the session fills in what it relies
    // on when the builder left it out (key, phase, facet, item; fmt 'study' for a first meeting, which is never graded).
    function buildTrack(sp, p) {
      const b = TR.build(env, sp), wrapped = !!(b && b.trial), tr = wrapped ? b.trial : b;
      if (!tr || typeof tr !== 'object') return null;
      if (!tr.key) tr.key = sp.key;
      if (!tr.phase) tr.phase = sp.phase;
      if (!tr.facet) tr.facet = p.facet;
      if (!tr.itemId) tr.itemId = p.itemId;
      if (!tr.item) tr.item = ix.byId[p.itemId];
      if (sp.study) { tr.isNew = true; if (!tr.fmt) tr.fmt = 'study'; }
      if (sp.retest) tr.retest = true;
      if (sp.early) tr.early = true;
      tr.track = trk;
      tr.skill = (wrapped && b.skill) || tr.skill || trk + ':' + p.facet;
      return { trial: tr, used: wrapped ? b.used || null : null, skill: tr.skill };
    }
    function next(nowMs, activeMs) {
      for (let guard = 0; guard < 20; guard++) {
        const sp = choose(nowMs, activeMs);
        if (!sp) return null;
        const p = F.parse(sp.key);
        if (!ix.byId[p.itemId]) continue;
        // the context rule of Your experiments travels on the record for this one build (contexts.pick reads it)
        const rec0 = items[sp.key];
        if (rec0 && XP) { if (sp.xpTest) rec0._xt = 1; const cm = XP.ctxMode(rec0, state); if (cm) rec0._xm = cm; }
        let built;
        try { built = TR ? buildTrack(sp, p) : M.trials.build(env, sp); } finally { if (rec0) { delete rec0._xt; delete rec0._xm; } }
        if (!built) continue; // another track could not build this one: the next pick
        const tr = built.trial;
        if (sp.xpTest) tr.xpTest = true;
        // a leech's new first meeting happens in a different scene (contexts.pick reads reanchor)
        if (!TR && sp.reanchor) { tr.ctx = M.contexts.pick({ ctx: (rec0 && rec0.ctx) || [], reanchor: 1 }, content, rng, 2, p.itemId, { lines: false }); tr.reanchor = true; }
        n++; tr.id = opts.nextId ? opts.nextId() : sid + '-' + n;
        if (sp.flc) tr.flc = sp.flc;
        lastPhase = sp.phase;
        recent.push(sp.key); if (recent.length > 12) recent.shift();
        if (tr.answerIdx != null) env.lastSlot = tr.answerIdx;
        open[tr.id] = { trial: tr, used: built.used, skill: built.skill };
        return tr;
      }
      return null;
    }
    function record(res) {
      const o = open[res.id];
      if (!o) return null;
      delete open[res.id];
      const tr = o.trial, key = tr.key, p = F.parse(key), at = res.at, tSec = at / 1000, study = tr.fmt === 'study';
      let rec = items[key];
      if (!rec) {
        const kind = p.facet === 'kana' ? 'kana' : 'word';
        rec = items[key] = { fsrs: null, actr: A.newState(alphaPrior(kind)), ctx: [], ctxOk: [], succ: [], first: at, seen: at, upd: at, d: TR ? (TR.prior ? TR.prior(tr.item) : 0) : M.elo.prior(tr.item) };
        if (!TR && p.facet === 'mean' && !isGrammar(p.itemId)) env.metWords.push(tr.item);
        if (!TR && p.facet === 'kana') env.metKana.push(tr.item);
      }
      const prevSeen = rec.seen; // the last time this item-facet was practised (any trial or study), before this one
      rec.seen = at; rec.upd = at; lastAt = at;
      let ev = null, grade = null, nov, firstRelearn = null, xo = 0;
      if (study) {
        A.observe(rec.actr, tSec, true, null);
        if (rec.lh == null) rec.lh = hourOf(at);
        if (rec.reanchor) delete rec.reanchor;
        if (XP && p.facet === 'mean' && !rec.xp) { const xp = XP.assign(state, p.itemId, at, tz, { room: M.contexts.room ? M.contexts.room(content, p.itemId) : null }); if (xp) rec.xp = xp; }
        active.set(key, { key, notBefore: n + params.minGap, reps: 0, isNew: true, fix: !TR && params.flcMs > 0 && p.facet === 'mean' && !isGrammar(p.itemId) ? at + params.flcMs : 0, mass: XP && p.facet === 'mean' ? XP.massReps(rec, state) : 0 });
        introduced.push(key); sum.newN++; sum.newKeys.push(key);
        if (TR) sum.newItems = (sum.newItems || 0) + 1; else if (p.facet === 'kana') sum.newKana++; else if (isGrammar(p.itemId)) sum.newGrammar++; else sum.newWords++;
        if (++sinceCheck >= 1 && !batch.length && (sinceCheck >= checkTarget || sinceCheck > params.checkMin)) {
          checkQ = rng.shuffle(introduced.slice(-sinceCheck)); sinceCheck = 0; checkTarget = params.checkMin + rng.int(params.checkSpread);
        }
      } else {
        const correct = !!res.correct;
        A.observe(rec.actr, tSec, correct, res.rtMs == null ? null : res.rtMs / 1000);
        if (!correct) failed.add(key);
        if (!correct && tr.pcheck) { batch.unshift(key); } // a missed placement check becomes a First meeting
        // FSRS: only the first review of an item-facet on a new local day (and re-initialisation on its first day)
        let G = FS.grade(res, { medianRt: medianRt(p.facet), conf: res.conf });
        if (tr.phase !== 'close' && G > 3) G = 3;
        const f = rec.fsrs, dn = U.dayIndex(at, tz);
        // the first retrieval attempt of this item-facet today: the one FSRS grades, and the only one that may write the day's success row
        const firstToday = !f || U.dayIndex(f.last, tz) < dn;
        if (!f || (f.reps === 1 && U.dayIndex(f.last, tz) === dn)) { if (failed.has(key) && G > 2) G = 2; rec.fsrs = FS.review(null, G, at); grade = G; }
        else if (U.dayIndex(f.last, tz) < dn) {
          if (f.reps === 1 && rec.first && rec.lh != null) firstRelearn = { fr: 1, gh: Math.round((at - rec.first) / 3600000), lh: rec.lh };
          rec.fsrs = FS.review(f, G, at); grade = G;
        }
        if (tr.xpTest && XP && XP.observe(rec, correct, at)) xo = 1;
        // records keep short context ids (U.shortId); the log keeps the full one (another track's trial may have no context)
        const cid0 = U.shortId(res.ctxId || (tr.ctx ? tr.ctx.id : '-'));
        // context-transfer bookkeeping (O1 probe 4), on items past their first distinct contexts: 1 = a designed
        // never-seen context (contexts.pick marks it), 0 = any other context
        if (rec.ctx.length >= M.contexts.params.distinctFirst) nov = tr.ctx && tr.ctx.nov && rec.ctx.indexOf(cid0) < 0 ? 1 : 0;
        rec.ctx.push(cid0); if (rec.ctx.length > params.ctxKeep) rec.ctx.shift();
        if (!correct) rec.miss = at; // organic.check: no item is organic while its latest miss is newer than its latest success row
        if (correct) {
          const cid = cid0;
          let last = rec.succ[rec.succ.length - 1];
          // Success rows (one per day): only the day's first attempt writes one, and nothing replaces it later that day, so a
          // retry after a miss (answer shown) never counts as a recall. Its gap is the time since the item-facet was last
          // practised (any trial or study), so a success the day after a miss bridges one day, not the time since the last
          // success. Gaps keep the saved precision (1e-4 day, src/core/store-codec.js): a save round trip never moves one
          // across the organic threshold.
          if (firstToday && !failed.has(key) && !(last && U.dayIndex(last[0], tz) === dn)) {
            const base = typeof prevSeen === 'number' && prevSeen < at ? prevSeen : last ? last[0] : null;
            const gap = base != null && at > base ? Math.round(((at - base) / DAY) * 1e4) / 1e4 : 0;
            rec.succ.push([at, gap, cid, res.rtMs == null ? null : res.rtMs, res.hint ? 1 : 0]);
            if (rec.succ.length > params.succKeep) rec.succ.shift();
            last = rec.succ[rec.succ.length - 1];
          }
          // a further context counts once today's first attempt has succeeded, and never after a miss in this session
          if (last && U.dayIndex(last[0], tz) === dn && !failed.has(key) && rec.ctxOk.indexOf(cid) < 0) { rec.ctxOk.push(cid); if (rec.ctxOk.length > params.ctxOkKeep) rec.ctxOk.shift(); }
          if (res.rtMs) { (rts[p.facet] = rts[p.facet] || []).push(res.rtMs); if (rts[p.facet].length > params.rtKeep) rts[p.facet].shift(); }
          if (!TR && p.facet === 'form' && F.credit(items, p.itemId, at)) items[F.key(p.itemId, 'mean')].upd = at; // a changed record bumps its upd (merges, saves)
        }
        let ent = active.get(key);
        if (!correct && !ent) { ent = { key, notBefore: 0, reps: 0, isNew: !!(tr.isNew || introduced.indexOf(key) >= 0) }; active.set(key, ent); }
        if (ent) { ent.fix = 0; ent.reps++; if (ent.mass > 0) ent.mass--; ent.notBefore = correct ? n + params.minGap : n + params.errGap + rng.int(params.errSpread); }
        touched.add(key);
        // ladder and Elo (another track: its ladder when it has one)
        if (!TR) ev = M.ladder.update(M.trials.ladderFor(state, p.facet, tr.item).lad, correct, o.used);
        else if (TR.ladderFor) { const lf = TR.ladderFor(state, p.facet, tr.item); ev = lf && lf.lad ? M.ladder.update(lf.lad, correct, o.used) : null; }
        if (ev) sum.events.push(Object.assign({ key, skill: o.skill, at }, ev));
        const el = (state.profile.elo = state.profile.elo || {}), sk = (el[o.skill] = el[o.skill] || { theta: 0, n: 0 });
        const u = M.elo.update(sk.theta, rec.d || 0, correct, sk.n, M.ladder.nOptions(tr.fmt) || 1, !!res.idk); // IDK: no guessing floor (CONTRACTS-3 §2)
        sk.theta = u.theta; sk.n++; rec.d = u.d;
        sum.n++; if (correct) sum.correct++;
        if (tr.retest) { sum.retest.n++; if (correct) sum.retest.correct++; }
      }
      sum.phase[tr.phase] = (sum.phase[tr.phase] || 0) + 1;
      const le = { id: res.id, key, fac: p.facet, ex: tr.ex, phase: tr.phase, fmt: tr.fmt, dist: tr.dist || 0, correct: study ? true : !!res.correct, near: !!res.near, diag: res.diag || null, rtMs: res.rtMs == null ? null : res.rtMs, hint: !!res.hint, ctxId: U.shortId(res.ctxId || (tr.ctx ? tr.ctx.id : '-')), at, g: grade };
      if (opts.seg) le.seg = opts.seg; // a district segment that runs this session (plan.trackSegment): its rows are not Japanese core rows
      if (nov != null) le.nov = nov;
      if (tr.flc) le.flc = tr.flc;
      if (tr.ctx && tr.ctx.line) le.ln = tr.ctx.sent; // a story line shown as this trial's frame (story-detail questions can skip it)
      if (res.conf != null) le.conf = res.conf;
      if (res.cueTap) le.cueTap = 1;
      if (res.idk) le.idk = 1; // "I don't know" (CONTRACTS-3 §2): a miss without a response time
      if (firstRelearn) Object.assign(le, firstRelearn);
      if (xo) le.xo = 1;
      state.log.push(le);
      if (state.log.length > params.logMax) trimLog(state.log);
      return { event: ev, grade };
    }
    // each track keeps its last 2,000 log rows (CONTRACTS-4 §3); a log of one track is trimmed as v1.1 trimmed it
    function trimLog(log) { if (M.storeSchema && M.storeSchema.trimLog) M.storeSchema.trimLog(log); else log.splice(0, log.length - params.logMax); }
    function summary() {
      const out = { id: sid, start, end: lastAt, activeMs: lastAt - start, n: sum.n, correct: sum.correct, newN: sum.newN, newKana: sum.newKana, newWords: sum.newWords, newGrammar: sum.newGrammar,
        phases: sum.phase, retest: sum.retest, due0: sum.due0, dueLeft: dueLeft(), quota, events: sum.events.slice(), newKeys: sum.newKeys.slice(), minutes };
      if (TR) { out.track = trk; out.newItems = sum.newItems || 0; }
      return out;
    }
    // plan controls (src/engine/plan.js)
    function releaseClose() { holding = false; closing = true; tail = false; }
    function reopen() { holding = false; closing = false; tail = true; }
    function setBudget(ms) { if (ms > 0) total = ms; }
    return { next, record, summary, id: sid, releaseClose, reopen, setBudget, phase: () => lastPhase, budget: () => total,
      _debug: { active, due: () => due } };
  }
  M.session = { params, create };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
