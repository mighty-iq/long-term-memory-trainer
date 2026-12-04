// Sparks (PLAN §3, §8; O1 Q3, Q6 probe 2): 1–3 surprise questions at the end of a block about details the player met in
// earlier sessions — story details (who said it, where, what, which came first, exact words …) and the anchor scene of a
// word's first meeting (who was there, which place). Never announced, low stakes, confidence-scored. The bet: what
// people expect to be asked shapes how they encode (A30), so sparse questions about "anything" may shift the everyday
// encoding stance; intent also adds context binding (A1).
// Never about content the player did not see: story details only from stories read to their end in an earlier session,
// scene questions only for words whose First meeting finished (state.game['meet:<id>']) in an earlier session.
// First-ask probe (PLAN §8): detail types are open (asked in ordinary sparks and in the post-story check) or reserved.
// A burst opens three never-asked reserved types (seeded order per player = alternate forms) and asks about material
// encoded before each type's first ask (first-ask trials) plus one already-open type (repeat-ask); it runs ≥ 2 days and
// until ≥ 30 first-ask trials (or 14 days, or the pool runs out); bursts every 21 days. Expectancy creep (exploratory)
// = repeat-ask minus first-ask accuracy within the same type and delay band. Details whose story line came back as a
// Scene-shift frame are skipped, and a story counts from its latest reading or radio replay. Records: game['spark:<qid>'], game['sparkT:<type>'], game['sparkB:<k>'] (burst rows),
// game['sparkP:<k>'] (rows after burst k). Row = [type, firstAsk 0/1, correct 0/1, conf %|null, delay days, options].
// Weekly Cup (ctx.fixed): questions about the cup's story, open-from-the-start types only, nothing written. Pure.
(function (M) { 'use strict';
  const DAY = 86400000;
  const OPEN0 = ['speaker', 'person', 'object', 'action', 'place', 'order', 'word', 'scene-person'];
  const SCENE = ['scene-person', 'scene-place'];
  const params = {
    countW: [0.35, 0.4, 0.25], sparse: 0.6, repeatGapDays: 7, perStory: 2, sameTypeMax: 1,
    burstPer: 5, burstRepeat: 1, burstTypes: 3, burstMinTrials: 30, burstMinDays: 2, burstMaxDays: 14, burstEvery: 21,
    firstBurstSessions: 6, firstBurstDays: 7, burstMinPool: 12, rowsKeep: 240, opts: 4, lapseMax: 4,
    placeShrink: 8,   // weight of all anchor scenes against a word's semantic set in its place distribution
    creepCell: 3, creepMin: 20
  };
  const g = (state) => (state.game = state.game || {});
  const rec = (state, k) => (state && state.game && state.game[k]) || null;

  // ---- types ----
  function allTypes(content) {
    const set = new Set(SCENE);
    for (const s of content.stories || []) for (const d of s.details || []) if (d.type) set.add(d.type);
    return Array.from(set).sort();
  }
  const typeRec = (state, t) => rec(state, 'sparkT:' + t);
  function bursts(state) {
    const out = [];
    for (const k in (state && state.game) || {}) if (k.indexOf('sparkB:') === 0 && state.game[k]) out.push(state.game[k]);
    return out.sort((a, b) => a.k - b.k);
  }
  function activeBurst(state) { return bursts(state).find((b) => b.close == null) || null; }
  // Types that may be asked outside a burst: the starting set, and every type asked at least once.
  function openTypes(state) {
    const out = OPEN0.slice();
    for (const k in (state && state.game) || {}) if (k.indexOf('sparkT:') === 0 && state.game[k] && state.game[k].first != null) { const t = k.slice(7); if (out.indexOf(t) < 0) out.push(t); }
    return out;
  }
  function reservedTypes(state, content) { const open = openTypes(state), act = activeBurst(state); return allTypes(content).filter((t) => open.indexOf(t) < 0 && !(act && act.types.indexOf(t) >= 0)); }
  // The first time a question of this type was shown (sparks or the post-story check).
  function noteTypeAsked(state, type, at) {
    if (!type || !state) return;
    const k = 'sparkT:' + type, r = Object.assign({ n: 0 }, g(state)[k] || {});
    if (r.first == null) r.first = at;
    r.n++; r.upd = at;
    g(state)[k] = r;
  }

  // ---- what may be asked ----
  const ixCache = new WeakMap();
  function index(content) {
    let ix = ixCache.get(content);
    if (!ix) {
      ix = { sents: {}, people: {}, places: {}, words: {} };
      for (const s of content.sents || []) ix.sents[s.id] = s;
      for (const p of content.people || []) ix.people[p.id] = p;
      for (const p of content.places || []) ix.places[p.id] = p;
      for (const w of content.words || []) ix.words[w.id] = w;
      ixCache.set(content, ix);
    }
    return ix;
  }
  // Story lines shown again after the story was read to its end: as Scene-shift sentence frames (core log entries carry
  // ln, src/engine/session.js). → { storyId: Set(lineIds) } from the story history (rs, kept past the 2,000-entry log)
  // and the log. A detail whose line came back has been rehearsed, so it is no longer incidental: sparks skip it.
  function reshown(state, content) {
    const out = {}, game = (state && state.game) || {};
    const lines = M.stories && M.stories.index ? M.stories.index(content).lines : {};
    const add = (sid, ln) => { (out[sid] = out[sid] || new Set()).add(ln); };
    for (const k in game) if (k.indexOf('story:') === 0 && game[k] && Array.isArray(game[k].rs)) game[k].rs.forEach((ln) => add(k.slice(6), ln));
    for (const e of (state && state.log) || []) {
      if (!e || !e.ln || !lines[e.ln]) continue;
      const sid = lines[e.ln].story.id, h = game['story:' + sid];
      if (h && typeof h.fin === 'number' && e.at > h.fin) add(sid, e.ln);
    }
    return out;
  }
  // Keeps the re-shown lines in each story's history (rs) so they are remembered after the log moves on.
  function noteReshown(state, content) {
    const rs = reshown(state, content), game = (state && state.game) || {};
    for (const sid in rs) {
      const h = game['story:' + sid];
      if (!h) continue;
      const old = Array.isArray(h.rs) ? h.rs : [], add = Array.from(rs[sid]).filter((x) => old.indexOf(x) < 0);
      if (add.length) { h.rs = old.concat(add); h.upd = (h.upd || 0) + 1; }
    }
  }
  // Every question about material encoded before `before`: [{ qid, type, src:'story'|'scene', enc, story?, detail?, word?, answer, sent? }]
  // A story's details count from its latest exposure (a re-read or a story-radio replay re-encodes them).
  function pool(state, content, before) {
    const out = [], ix = index(content), game = (state && state.game) || {}, items = (state && state.items) || {};
    const rs = reshown(state, content);
    for (const s of content.stories || []) {
      const h = game['story:' + s.id];
      if (!h || !(h.done > 0) || typeof h.fin !== 'number') continue;
      const enc = Math.max(h.fin, h.lfin || 0, h.rlast || 0), seen = rs[s.id];
      if (enc >= before) continue;
      for (const d of s.details || []) {
        if (!d.type || !Array.isArray(d.foils) || d.foils.length < 2) continue;
        if (seen && (seen.has(d.line) || (d.foilRefs || []).some((x) => seen.has(x)))) continue;
        out.push({ qid: d.id, type: d.type, src: 'story', enc, story: s, detail: d, answer: d.answer });
      }
    }
    for (const k in game) {
      if (k.indexOf('meet:') !== 0) continue;
      const m = game[k], wid = k.slice(5), w = ix.words[wid];
      if (!w || !m || typeof m.at !== 'number' || m.at >= before) continue;
      const r = items[wid + '#mean'];
      if (!r || r.reanchor || r.park || (r.fsrs && r.fsrs.lapses >= params.lapseMax)) continue;
      const s = ix.sents[(w.sents || [])[0]];
      if (!s) continue;
      if (s.who && ix.people[s.who]) out.push({ qid: 'sc:p:' + wid, type: 'scene-person', src: 'scene', enc: m.at, word: w, sent: s, answer: s.who });
      if (s.place && ix.places[s.place] && placeOptions(content, wid, s.place, 'sc:l:' + wid)) out.push({ qid: 'sc:l:' + wid, type: 'scene-place', src: 'scene', enc: m.at, word: w, sent: s, answer: s.place });
    }
    return out;
  }

  // ---- scene-place options: no option more likely than another from the word alone ----
  // A word's first scene is partly predictable from its meaning (item review I12: naive Bayes on the gloss, part of
  // speech and semantic set picked it 0.36–0.48 of the time among frequency-weighted foils; chance 0.25). So each word gets
  // a place distribution P from the content (the places of the other anchor scenes in its semantic set, shrunk towards the
  // places of all anchor scenes; the word itself left out). The question is asked with probability e3(P without the
  // answer) / max over places of e3(P without that place) (e3 = sum of products of three probabilities), and then its three
  // foils are drawn with probability proportional to the product of their P. For any option set O shown, P(answer = o, O)
  // = prod(P over O) / max — the same for every o in O — so knowing which places suit a word does not single out the
  // answer, while the foils stay places that suit the word. Decided once per question from its id.
  const pmCache = new WeakMap();
  function placeModel(content) {
    let m = pmCache.get(content);
    if (m) return m;
    const ix = index(content), places = (content.places || []).map((p) => p.id).sort(), own = {}, glob = {}, bySet = {};
    let n = 0;
    for (const w of content.words || []) {
      const s = ix.sents[(w.sents || [])[0]];
      if (!s || !s.place || places.indexOf(s.place) < 0) continue;
      own[w.id] = { p: s.place, set: w.set };
      glob[s.place] = (glob[s.place] || 0) + 1; n++;
      const b = (bySet[w.set] = bySet[w.set] || { n: 0, c: {} }); b.n++; b.c[s.place] = (b.c[s.place] || 0) + 1;
    }
    m = { places, own, glob, n, bySet, beta: params.placeShrink, dist: new Map() };
    pmCache.set(content, m);
    return m;
  }
  // P(place) for one word, from its semantic set shrunk towards all anchor scenes (Laplace on top), the word left out.
  function placeDist(content, wid) {
    const m = placeModel(content);
    if (m.dist.has(wid)) return m.dist.get(wid);
    const o = m.own[wid];
    if (!o) return null;
    const P = m.places.length, b = m.bySet[o.set] || { n: 0, c: {} }, out = {};
    let tot = 0;
    for (const p of m.places) {
      const g = ((m.glob[p] || 0) - (p === o.p ? 1 : 0) + 1) / (m.n - 1 + P);
      const v = ((b.c[p] || 0) - (p === o.p ? 1 : 0) + m.beta * g) / (b.n - 1 + m.beta);
      out[p] = v; tot += v;
    }
    for (const p of m.places) out[p] /= tot;
    m.dist.set(wid, out);
    return out;
  }
  // The four options of a scene-place question (answer first), or null when the question is not asked.
  function triples(list) { const out = []; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) for (let k = j + 1; k < list.length; k++) out.push([list[i], list[j], list[k]]); return out; }
  function placeOptions(content, wid, answer, qid) {
    const d = placeDist(content, wid), m = placeModel(content);
    if (!d || !(d[answer] > 0) || m.places.length < params.opts || params.opts !== 4) return null;
    if (!m.e3) m.e3 = new Map();
    let e = m.e3.get(wid);
    if (!e) {
      e = {};
      for (const o of m.places) { let v = 0; for (const t of triples(m.places.filter((p) => p !== o))) v += d[t[0]] * d[t[1]] * d[t[2]]; e[o] = v; }
      e.max = Math.max.apply(null, m.places.map((o) => e[o]));
      m.e3.set(wid, e);
    }
    const rng = M.rng.make(qid + '|place-options');
    if (rng.next() >= e[answer] / e.max) return null;
    const ts = triples(m.places.filter((p) => p !== answer)), w = ts.map((t) => d[t[0]] * d[t[1]] * d[t[2]]);
    let x = rng.next() * w.reduce((a, b) => a + b, 0), i = 0;
    for (; i < ts.length - 1; i++) { x -= w[i]; if (x < 0) break; }
    return [answer].concat(ts[i]);
  }

  // ---- building a question ----
  // Foils for scene questions: other people / places, drawn in proportion to how often each is an answer in the pool,
  // so "pick the most common one" stays near chance (playbook: priors from the item distribution).
  function weightedFoils(answer, all, freq, n, rng) {
    const cand = all.filter((x) => x !== answer), out = [];
    while (out.length < n && cand.length) {
      const tot = cand.reduce((s, x) => s + (freq[x] || 0) + 1, 0);
      let r = rng.next() * tot, i = 0;
      for (; i < cand.length - 1; i++) { r -= (freq[cand[i]] || 0) + 1; if (r < 0) break; }
      out.push(cand.splice(i, 1)[0]);
    }
    return out;
  }
  function freqOf(list, type) { const f = {}; for (const q of list) if (q.type === type) f[q.answer] = (f[q.answer] || 0) + 1; return f; }
  function ago(ms) {
    const d = ms / DAY;
    if (d < 0.5) return 'earlier today';
    if (d < 1.5) return 'yesterday';
    if (d < 13.5) return Math.round(d) + ' days ago';
    if (d < 60) return Math.round(d / 7) + ' weeks ago';
    return 'a while ago';
  }
  // How often each person speaks a line asked about in the bank (speaker questions draw their foils by it).
  const spkCache = new WeakMap();
  function speakerFreq(content) {
    let f = spkCache.get(content);
    if (!f) {
      f = {};
      const lines = {};
      for (const s of content.stories || []) for (const l of s.lines || []) lines[l.id] = l;
      for (const s of content.stories || []) for (const d of s.details || []) if (d.type === 'speaker' && lines[d.line] && lines[d.line].who) f[lines[d.line].who] = (f[lines[d.line].who] || 0) + 1;
      spkCache.set(content, f);
    }
    return f;
  }
  // Story options: the content's answer and foils; for "who said it" the foils are other named people drawn by how often
  // each speaks in the bank, so neither "pick a named character" nor "pick the one who speaks most" gives it away.
  function storyOptions(q, content, rng) {
    const d = q.detail, ix = index(content);
    if (d.type === 'speaker' && q.story) {
      const line = (q.story.lines || []).find((l) => l.id === d.line), who = line && line.who;
      if (who && ix.people[who] && ix.people[who].en === d.answer) {
        const ids = rng.shuffle([who].concat(weightedFoils(who, (content.people || []).map((p) => p.id), speakerFreq(content), params.opts - 1, rng)));
        return ids.map((id) => ix.people[id].en);
      }
    }
    return rng.shuffle([d.answer].concat(d.foils.slice(0, params.opts - 1)));
  }
  // trial spec for one question
  function build(q, content, rng, now, freq) {
    const ix = index(content);
    if (q.src === 'story') {
      const d = q.detail, opts = storyOptions(q, content, rng);
      return { ex: 'spark', fmt: 'choice' + opts.length, qid: q.qid, type: q.type, src: 'story', story: q.story.id, enc: q.enc,
        lead: 'From the story “' + ((q.story.title && q.story.title.en) || q.story.id) + '” · ' + ago(now - q.enc), q: d.q,
        options: opts, answerIdx: opts.indexOf(d.answer), answer: d.answer, ja: d.lang === 'ja', line: d.line || null };
    }
    const person = q.type === 'scene-person';
    const all = person ? (content.people || []).map((p) => p.id) : (content.places || []).map((p) => p.id);
    const win = person ? null : placeOptions(content, q.word.id, q.answer, q.qid);
    const ids = rng.shuffle(win || [q.answer].concat(weightedFoils(q.answer, all, freq[q.type] || {}, params.opts - 1, rng)));
    const name = (id) => (person ? (ix.people[id] || {}).en : (ix.places[id] || {}).en) || id;
    const opts = ids.map(name);
    return { ex: 'spark', fmt: 'choice' + opts.length, qid: q.qid, type: q.type, src: 'scene', word: q.word.id, enc: q.enc,
      lead: 'Your first meeting with a word · ' + ago(now - q.enc), q: person ? 'When you first met this word, who was in the scene?' : 'When you first met this word, where was the scene?',
      options: opts, optionIds: ids, answerIdx: ids.indexOf(q.answer), answer: name(q.answer), ja: false };
  }

  // ---- choosing this session's questions ----
  function ageW(days) { return days < 0.3 ? 0.25 : days <= 2 ? 1 : days <= 7 ? 0.7 : days <= 30 ? 0.5 : 0.3; }
  function asked(state, qid) { return rec(state, 'spark:' + qid); }
  function okAgain(state, qid, now) { const r = asked(state, qid); return !r || (typeof r.last === 'number' && now - r.last >= params.repeatGapDays * DAY); }
  function firstAskable(state, q) {
    if (asked(state, q.qid)) return false;
    const t = typeRec(state, q.type);
    return !t || t.first == null || q.enc < t.first;
  }
  // weighted draw without replacement, with limits per story/word and per type
  function draw(list, n, rng, now, state, limits) {
    const out = [], perSrc = {}, perType = {};
    const left = list.map((q) => ({ q, w: ageW((now - q.enc) / DAY) * (asked(state, q.qid) ? 0.3 : 1) }));
    while (out.length < n && left.length) {
      const ok = left.filter((x) => (perSrc[x.q.story ? x.q.story.id : x.q.word.id] || 0) < limits.perSrc && (perType[x.q.type] || 0) < limits.perType);
      if (!ok.length) break;
      const tot = ok.reduce((s, x) => s + x.w, 0);
      let r = rng.next() * tot, pickd = ok[ok.length - 1];
      for (const x of ok) { r -= x.w; if (r < 0) { pickd = x; break; } }
      left.splice(left.indexOf(pickd), 1);
      out.push(pickd.q);
      const sk = pickd.q.story ? pickd.q.story.id : pickd.q.word.id;
      perSrc[sk] = (perSrc[sk] || 0) + 1; perType[pickd.q.type] = (perType[pickd.q.type] || 0) + 1;
    }
    return out;
  }
  function countDraw(rng) { const w = params.countW; let r = rng.next(); for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return i + 1; } return w.length; }

  // Opens a burst when one is due (mutates state). → the burst record or null
  function maybeOpenBurst(state, content, now, tz, pl) {
    if (activeBurst(state)) return activeBurst(state);
    const all = bursts(state), sessions = (state.sessions || []).length;
    const first = (state.sessions || []).reduce((m, s) => (s && typeof s.start === 'number' && s.start < m ? s.start : m), now);
    if (!all.length && (sessions < params.firstBurstSessions || now - first < params.firstBurstDays * DAY)) return null;
    if (all.length && now - all[all.length - 1].open < params.burstEvery * DAY) return null;
    const res = reservedTypes(state, content);
    if (res.length < params.burstTypes) return null;
    const cnt = {};
    for (const q of pl) if (res.indexOf(q.type) >= 0 && firstAskable(state, q)) cnt[q.type] = (cnt[q.type] || 0) + 1;
    const seed = String((state.profile && state.profile.id) || 'player');
    const order = res.filter((t) => cnt[t] >= 2).sort((a, b) => (M.util.hash(seed + '|' + a) - M.util.hash(seed + '|' + b)));
    let types = order.slice(0, params.burstTypes);
    const tot = () => types.reduce((s, t) => s + (cnt[t] || 0), 0);
    // too little to ask in the seeded three: swap in the type with the largest pool
    if (types.length === params.burstTypes && tot() < params.burstMinPool) {
      const big = order.slice(params.burstTypes).sort((a, b) => cnt[b] - cnt[a])[0];
      if (big) { types.sort((a, b) => cnt[a] - cnt[b]); types[0] = big; }
    }
    if (types.length < params.burstTypes || tot() < Math.min(params.burstMinPool, params.burstMinTrials)) return null;
    const k = all.length + 1;
    const b = { k, types: types.slice().sort(), open: now, close: null, days: [], rows: [], upd: now };
    g(state)['sparkB:' + k] = b;
    return b;
  }
  function closeIfDone(state, b, now, pl) {
    if (!b || b.close != null) return;
    const fa = b.rows.filter((r) => r[1] === 1).length;
    const left = pl ? pl.filter((q) => b.types.indexOf(q.type) >= 0 && firstAskable(state, q)).length : 1;
    if ((fa >= params.burstMinTrials && b.days.length >= params.burstMinDays) || now - b.open >= params.burstMaxDays * DAY || (left === 0 && b.days.length >= 1)) {
      b.close = now; b.upd = now;
    }
  }
  // This session's questions. → { qs:[pool entries], burst }
  function select(state, content, now, tz, rng, opts) {
    opts = opts || {};
    const pl = pool(state, content, now);
    const b = opts.noBurst ? null : maybeOpenBurst(state, content, now, tz, pl);
    if (b) closeIfDone(state, b, now, pl);
    const open = openTypes(state);
    if (b && b.close == null) {
      const fa = pl.filter((q) => b.types.indexOf(q.type) >= 0 && firstAskable(state, q));
      // balanced across the three types first, then filled from whichever types still have material
      const qs = draw(fa, params.burstPer, rng.fork('fa'), now, state, { perSrc: params.perStory, perType: Math.ceil(params.burstPer / params.burstTypes) });
      if (qs.length < params.burstPer) draw(fa.filter((q) => qs.indexOf(q) < 0), params.burstPer - qs.length, rng.fork('fa2'), now, state, { perSrc: params.perStory, perType: params.burstPer }).forEach((q) => qs.push(q));
      const rep = pl.filter((q) => open.indexOf(q.type) >= 0 && b.types.indexOf(q.type) < 0 && !firstAskable(state, q) && okAgain(state, q.qid, now));
      draw(rep, params.burstRepeat, rng.fork('rep'), now, state, { perSrc: 1, perType: 1 }).forEach((q) => qs.push(q));
      return { qs: rng.shuffle(qs), burst: b, pl };
    }
    const cand = pl.filter((q) => open.indexOf(q.type) >= 0 && okAgain(state, q.qid, now));
    return { qs: draw(cand, opts.n || countDraw(rng.fork('n')), rng.fork('q'), now, state, { perSrc: params.perStory, perType: params.sameTypeMax }), burst: null, pl };
  }

  // ---- bookkeeping for one answer ----
  function periodKey(state) { const all = bursts(state); return 'sparkP:' + (all.length ? all[all.length - 1].k : 0); }
  function noteAnswer(state, t, res, now, tz) {
    const at = res.at || now, fa = firstAskable(state, { qid: t.qid, type: t.type, enc: t.enc }) ? 1 : 0;
    const qk = 'spark:' + t.qid, q = Object.assign({ n: 0, ok: 0 }, g(state)[qk] || {});
    if (q.first == null) q.first = at;
    q.n++; if (res.correct) q.ok++; q.last = at; q.upd = at; q.type = t.type;
    g(state)[qk] = q;
    noteTypeAsked(state, t.type, at);
    const row = [t.type, fa, res.correct ? 1 : 0, res.conf == null ? null : Math.round(res.conf * 100), Math.round(((at - t.enc) / DAY) * 10) / 10, (t.options || []).length || params.opts];
    const b = activeBurst(state), day = M.util.dayIndex(at, tz || 0);
    if (b && (b.types.indexOf(t.type) >= 0 || t.burst)) {
      b.rows.push(row); if (b.rows.length > params.rowsKeep) b.rows.shift();
      if (b.days.indexOf(day) < 0) b.days.push(day);
      b.upd = at;
    } else {
      const pk = periodKey(state), p = Object.assign({ rows: [] }, g(state)[pk] || {});
      p.rows = p.rows.concat([row]).slice(-params.rowsKeep); p.upd = at;
      g(state)[pk] = p;
    }
    return { fa };
  }

  // For the meters (V4): first-ask accuracy, corrected for guessing, by type, and expectancy creep.
  function firstAsk(state) {
    const rows = [], per = [];
    for (const k in (state && state.game) || {}) if (k.indexOf('sparkP:') === 0 && state.game[k] && Array.isArray(state.game[k].rows)) state.game[k].rows.forEach((r) => rows.push(r));
    for (const b of bursts(state)) {
      (b.rows || []).forEach((r) => rows.push(r));
      const f = (b.rows || []).filter((r) => r[1] === 1), r2 = (b.rows || []).filter((r) => r[1] === 0);
      per.push({ k: b.k, types: b.types.slice(), open: b.open, close: b.close, days: (b.days || []).length,
        n: f.length, correct: f.filter((r) => r[2]).length, rn: r2.length, rc: r2.filter((r) => r[2]).length });
    }
    const fa = rows.filter((r) => r[1] === 1), rp = rows.filter((r) => r[1] === 0);
    const acc = (a) => (a.length ? a.filter((r) => r[2]).length / a.length : null);
    const chance = fa.length ? fa.reduce((s, r) => s + 1 / (r[5] || params.opts), 0) / fa.length : 1 / params.opts;
    const byType = {};
    for (const r of fa) { const b = (byType[r[0]] = byType[r[0]] || { n: 0, correct: 0 }); b.n++; if (r[2]) b.correct++; }
    const a = acc(fa), ra = acc(rp);
    const confs = fa.filter((r) => r[3] != null);
    // Expectancy creep, exploratory (science review S6): repeat-ask minus first-ask accuracy compared within the same detail
    // type and delay band (under 2 days, 2–7, over 7), each cell weighted by its smaller side and used only with ≥ 3
    // answers on each side; null until 20 answers on each side are in such cells. Open types are easier than reserved
    // ones and repeat-ask material is usually more recent, so the raw difference (creepRaw) mixes both with expectancy.
    const cells = {};
    for (const r of rows) {
      const d = r[4] || 0, k = r[0] + '|' + (d < 2 ? 0 : d < 7 ? 1 : 2), c = (cells[k] = cells[k] || { f: [0, 0], r: [0, 0] }), side = r[1] === 1 ? c.f : c.r;
      side[0]++; if (r[2]) side[1]++;
    }
    let cw = 0, cd = 0, cnf = 0, cnr = 0, cn = 0;
    for (const k in cells) {
      const c = cells[k];
      if (c.f[0] < params.creepCell || c.r[0] < params.creepCell) continue;
      const w = Math.min(c.f[0], c.r[0]);
      cd += w * (c.r[1] / c.r[0] - c.f[1] / c.f[0]); cw += w; cnf += c.f[0]; cnr += c.r[0]; cn++;
    }
    return { n: fa.length, correct: fa.filter((r) => r[2]).length, acc: a, chance, corrected: a == null ? null : (a - chance) / (1 - chance), byType,
      repeat: { n: rp.length, correct: rp.filter((r) => r[2]).length, acc: ra },
      creep: cw > 0 && cnf >= params.creepMin && cnr >= params.creepMin ? Math.round((cd / cw) * 1000) / 1000 : null,
      creepRaw: a != null && ra != null && fa.length >= 10 && rp.length >= 10 ? ra - a : null,
      creepCells: cn, creepNote: 'exploratory: within type and delay band; material differs between first-ask and repeat-ask',
      conf: confs.length ? confs.reduce((s, r) => s + r[3], 0) / confs.length / 100 : null,
      bursts: per, active: activeBurst(state) ? activeBurst(state).k : null };
  }

  // ---- the closer segment ----
  function fixedQuestions(ctx) {
    const st = M.stories && M.stories.fixedStory ? M.stories.fixedStory(ctx.content, ctx.fixed) : null;
    if (!st) return [];
    const rng = M.rng.make(String(ctx.fixed.seed) + '|sparks');
    const ds = rng.shuffle((st.details || []).filter((d) => OPEN0.indexOf(d.type) >= 0 && Array.isArray(d.foils) && d.foils.length >= 2)).slice(0, 3);
    return ds.map((d) => ({ qid: d.id, type: d.type, src: 'story', enc: ctx.now, story: st, detail: d, answer: d.answer }));
  }
  function createSegment(ctx) {
    const state = ctx.state, content = ctx.content, rng = ctx.rng.fork('sparks'), fixed = ctx.fixed || null;
    let qs, burst = null, pl = [];
    if (fixed) qs = fixedQuestions(ctx);
    else { noteReshown(state, content); const s = select(state, content, ctx.now, ctx.tz, rng); qs = s.qs; burst = s.burst; pl = s.pl; }
    if (!qs.length) return null;
    const freq = { 'scene-person': freqOf(pl, 'scene-person'), 'scene-place': freqOf(pl, 'scene-place') };
    const firstEver = !fixed && !Object.keys(state.game || {}).some((k) => k.indexOf('spark:') === 0);
    const queue = qs.map((q, i) => Object.assign(build(q, content, rng.fork('b' + i), ctx.now, freq), { intro: firstEver && i === 0, burst: burst ? burst.k : null, conf: true }));
    const issued = [], tally = { n: 0, correct: 0, fa: 0 };
    return {
      next() { const t = queue.shift() || null; if (t) issued.push(t); return t; },
      record(res) {
        const t = res && issued.find((x) => x.id === res.id && !x.rec);
        if (!t) return null;
        t.rec = 1; tally.n++; if (res.correct) tally.correct++;
        if (!fixed) { const r = noteAnswer(state, t, res, ctx.now, ctx.tz); tally.fa += r.fa; if (burst) closeIfDone(state, burst, res.at || ctx.now, pool(state, content, ctx.now)); }
        return null;
      },
      summary() {
        const lines = tally.n ? [tally.correct + ' of ' + tally.n + ' details from earlier sessions'] : [];
        return { title: 'Sparks', lines, n: tally.n, correct: tally.correct };
      }
    };
  }
  function eligible(ctx) {
    if (ctx.fixed) return fixedQuestions(ctx).length ? 1 : 0;
    const pl = pool(ctx.state, ctx.content, ctx.now);
    if (!pl.length) return 0;
    const b = activeBurst(ctx.state);
    if (b && pl.some((q) => b.types.indexOf(q.type) >= 0 && firstAskable(ctx.state, q))) return 1;
    const open = openTypes(ctx.state);
    if (!pl.some((q) => open.indexOf(q.type) >= 0 && okAgain(ctx.state, q.qid, ctx.now))) return 0;
    return ctx.rng.next() < params.sparse ? 1 : 0;   // sparse and unpredictable (O1 Q3)
  }
  if (M.plan && M.plan.register) M.plan.register('sparks', {
    role: 'closer', title: 'Sparks', blurb: 'A surprise question about something you met before.', ex: ['spark'],
    modes: { guided: 1, stories: 1 }, minMs: 15000, maxMs: 90000, grace: 20000, eligible, create: createSegment
  });

  M.sparks = { OPEN0, SCENE, params, allTypes, openTypes, reservedTypes, activeBurst, bursts, noteTypeAsked, pool, build, select, firstAskable,
    maybeOpenBurst, closeIfDone, noteAnswer, firstAsk, reshown, noteReshown, weightedFoils, speakerFreq, storyOptions, placeModel, placeDist, placeOptions, ago, createSegment, eligible, fixedQuestions };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
