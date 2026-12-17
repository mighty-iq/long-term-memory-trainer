// Probe items and scoring (PLAN §8; R3 Q5; R1 Q5; O1 Q6). Each probe is a fixed protocol with alternate forms from a seed:
// N2 unreviewed delayed recall of held-out Japanese words (M.content.probeWords, a set per form), M1 invented-script
// associations (glyph ↔ English noun, learned under an ACT-R latency schedule: α on novel material), M2 similar-lure
// recognition (M.lures template), F1 a focal intention inside a same/different glyph task, F2 object locations on a map
// grid. This file builds the items with their right answers and scores the responses the probe screens send back; the
// schedule and records are in probes.js. No item comes from training content. Pure: randomness comes in as seeded rngs.
// v2.0: wr (the Story check) and sp (the Line span), at the end of this file.
(function (M) { 'use strict';
  const U = () => M.util;
  // M1 meanings: concrete English nouns; any noun that is a gloss of a training or probe word is dropped at run time.
  const NOUNS = ('anvil barrel beehive bellows buckle cauldron chisel compass cork crate crowbar easel funnel gavel goblet hammock harpoon ' +
    'helmet hinge hourglass kettle ladle lantern lasso lever locket magnet mallet mitten oar padlock parachute pendulum periscope pinwheel ' +
    'pitchfork plunger propeller pulley quill rake rudder saddle scroll sextant shovel sickle sieve slingshot spade spatula spindle sponge spool ' +
    'stapler stirrup stool sundial tambourine telescope thermos thimble tongs trowel tripod trumpet tweezers ukulele unicycle valve wagon ' +
    'wheelbarrow whisk windmill xylophone acorn antler beetle cactus coral dandelion fern flamingo glacier hedgehog iceberg jellyfish ladybug ' +
    'lobster moth octopus ostrich otter pebble pelican pinecone raccoon seahorse snail squid starfish thistle toadstool walrus woodpecker ' +
    'igloo lighthouse pagoda pyramid canoe kayak blimp zeppelin catapult chariot cannon dagger trident banjo bagpipe accordion harmonica ' +
    'cymbal tuba lute clarinet abacus bucket chandelier doormat gong hammer igniter jigsaw kazoo lantern marble needle nutcracker paddle ' +
    'pickaxe raft scarecrow skillet sled snorkel teapot toboggan totem turnip walnut wreath yarn').split(' ');
  function nouns(content) {
    const bad = new Set();
    for (const w of (content && content.words) || []) for (const g of w.gloss || []) String(g).toLowerCase().split(/[;,/()]| or /).forEach((x) => bad.add(x.trim().replace(/^(a|an|the|to) /, '')));
    for (const p of (content && content.probeWords) || []) bad.add(String(p.gloss).toLowerCase().trim());
    const seen = new Set();
    return NOUNS.filter((n) => { if (bad.has(n) || seen.has(n)) return false; seen.add(n); return true; });
  }
  // balanced answer slots: each of k slots used about equally often across n items, in random order
  function slots(rng, n, k) { const a = []; for (let i = 0; i < n; i++) a.push(i % k); return rng.shuffle(a); }
  function options(rng, right, pool, k, slot) {
    const foils = rng.shuffle(pool.filter((x) => x !== right)).slice(0, k - 1);
    const out = foils.slice(0, slot).concat([right], foils.slice(slot));
    return { options: out, answerIdx: slot };
  }

  // ---- typed recall of an English meaning ----
  const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z ]/g, ' ').replace(/\b(a|an|the|to)\b/g, ' ').replace(/\s+/g, ' ').trim();
  function edit(a, b) { // Damerau–Levenshtein (adjacent transpositions)
    const m = a.length, n = b.length, d = [];
    for (let i = 0; i <= m; i++) { d[i] = [i]; for (let j = 1; j <= n; j++) d[i][j] = i ? 0 : j; }
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[m][n];
  }
  const sing = (w) => w.replace(/(ves)$/, 'f').replace(/(ies)$/, 'y').replace(/(sses|shes|ches|xes)$/, (x) => x.slice(0, -2)).replace(/([^s])s$/, '$1');
  function close(t, g) {
    if (!t || !g) return false;
    if (t === g || sing(t) === sing(g)) return true;
    const lim = g.length >= 8 ? 2 : g.length >= 4 ? 1 : 0;
    return edit(sing(t), sing(g)) <= lim;
  }
  // How far a typed answer is from a gloss: 0 for the gloss itself (or its singular, or its head noun — the last word of
  // a multi-word gloss, 4+ letters), else the edit distance of the singular forms; Infinity past the spelling limit.
  function gap(typed, gloss) {
    const t = norm(typed), g = norm(gloss);
    if (!t || !g) return Infinity;
    const one = (x) => { if (x === t || sing(x) === sing(t)) return 0; const lim = x.length >= 8 ? 2 : x.length >= 4 ? 1 : 0, d = edit(sing(t), sing(x)); return d <= lim ? d : Infinity; };
    const ws = g.split(' ');
    return Math.min(one(g), ws.length > 1 && ws[ws.length - 1].length >= 4 ? one(ws[ws.length - 1]) : Infinity);
  }
  const matches = (typed, gloss) => gap(typed, gloss) < Infinity;
  // → { ok, intrusion: index of another listed gloss it is closer to (or as close as), or -1 }. A typed answer counts
  // only when it is nearer the target than every other gloss of the set ("snail" never passes for "nail").
  function checkRecall(typed, gloss, others) {
    const g0 = gap(typed, gloss);
    let best = -1, bd = Infinity;
    (others || []).forEach((o, j) => { if (o === gloss) return; const d = gap(typed, o); if (d < bd) { bd = d; best = j; } });
    if (g0 < Infinity && g0 < bd) return { ok: 1, intrusion: -1 };
    return { ok: 0, intrusion: bd < Infinity && bd <= g0 ? best : -1 };
  }

  // ---- N2: held-out words, fixed protocol ----
  const n2 = {
    params: { passes: 3, cardMs: 3000, opts: 4 },
    form(content, set) { return { set, words: ((content && content.probeWords) || []).filter((w) => w.set === set) }; },
    // three passes, each a fresh order; no word twice in a row across a pass boundary
    studySeq(form, rng) {
      const out = [];
      for (let p = 0; p < n2.params.passes; p++) {
        let o = rng.shuffle(form.words.map((_, i) => i));
        if (out.length && o[0] === out[out.length - 1]) o = o.slice(1).concat(o[0]);
        o.forEach((i) => out.push(i));
      }
      return out;
    },
    test(form, rng) {
      const gl = form.words.map((w) => w.gloss), sl = slots(rng, form.words.length, n2.params.opts);
      const recall = rng.shuffle(form.words.map((_, i) => i));
      const recog = rng.shuffle(form.words.map((w, i) => Object.assign({ w: i }, options(rng, w.gloss, gl, n2.params.opts, sl[i]))));
      return { recall, recog };
    },
    scoreRecall(form, r) {
      const gl = form.words.map((w) => w.gloss), tr = [];
      let ok = 0, intr = 0;
      for (const x of r || []) {
        const i = x[0], w = form.words[i];
        if (!w) continue;
        const c = checkRecall(x[1], w.gloss, gl);
        ok += c.ok; if (c.intrusion >= 0) intr++;
        tr.push([i, c.ok, c.intrusion, x[2] == null ? null : Math.round(x[2])]);
      }
      return { n: tr.length, ok, intr, acc: tr.length ? ok / tr.length : null, tr };
    },
    scoreRecog(items, r) {
      let ok = 0; const tr = [];
      for (const x of r || []) { const it = items[x[0]]; if (!it) continue; const c = x[1] === it.answerIdx ? 1 : 0; ok += c; tr.push([it.w, x[1], c, x[2] == null ? null : Math.round(x[2])]); }
      const acc = tr.length ? ok / tr.length : null;
      return { n: tr.length, ok, acc, corr: acc == null ? null : (acc - 0.25) / 0.75, tr };
    }
  };

  // ---- M1: invented-script associations ----
  const m1 = {
    params: { pairs: 6, learnMs: 100000, cardMs: 3000, opts: 4, minEnc: 3, minDist: 3, t0: 1.0 },
    // ACT-R with a response floor for a four-option tap (reading the options; ours): RTs are read against it
    P() { return Object.assign({}, M.actr.params, { t0: m1.params.t0 }); },
    form(rng, content, n, order) {
      const pool = order || nouns(content), k = m1.params.pairs, start = ((n - 1) * k) % Math.max(1, pool.length);
      const means = []; for (let i = 0; means.length < k && i < pool.length; i++) means.push(pool[(start + i) % pool.length]);
      const gl = M.glyphs.set(rng, k, { minDist: m1.params.minDist });
      return { pairs: gl.map((g, i) => ({ g: M.glyphs.key(g), m: means[i] })) };
    },
    // ACT-R schedule (R3 1d; Sense 2016): test the item whose recall 15 s ahead is lowest when below threshold, else
    // introduce the next item with a study card; when all are in, the weakest. Returns an object the screen drives.
    learner(form, rng) {
      const A = M.actr, P = m1.P(), st = form.pairs.map(() => A.newState(P.alpha0, P));
      let intro = 0, last = -1;
      const means = form.pairs.map((p) => p.m);
      return {
        next(tSec) {
          let best = -1, bp = 2;
          for (let i = 0; i < intro; i++) { if (i === last) continue; const p = A.projected(st[i], tSec, P); if (p < bp) { bp = p; best = i; } }
          if ((best < 0 || bp >= P.pThresh) && intro < form.pairs.length) { const i = intro++; last = i; return { i, kind: 'study' }; }
          if (best < 0) best = last >= 0 ? last : 0; // all in and only the last one left: repeat it
          last = best;
          return Object.assign({ i: best, kind: 'test' }, options(rng, means[best], means, m1.params.opts, rng.int(m1.params.opts)));
        },
        record(i, kind, correct, rtSec, tSec) { A.observe(st[i], tSec, kind === 'study' ? true : correct, kind === 'study' ? null : (correct ? rtSec : null), P); },
        alphas() { return st.map((s) => s.alpha); }
      };
    },
    // person α from a learn block's trials [[i, kind(0 study|1 test), correct, rtMs, tMs]] replayed through ACT-R:
    // mean of final item α over items with ≥ 3 encounters (Sense 2018)
    alpha(form, tr) {
      const A = M.actr, P = m1.P(), st = form.pairs.map(() => A.newState(P.alpha0, P)), enc = form.pairs.map(() => 0);
      for (const x of tr || []) {
        const i = x[0]; if (!st[i]) continue;
        const t = (x[4] || 0) / 1000, rt = x[3] == null ? null : x[3] / 1000;
        A.observe(st[i], t, x[1] ? !!x[2] : true, x[1] && x[2] ? rt : null, P); enc[i]++;
      }
      const use = st.filter((_, i) => enc[i] >= m1.params.minEnc).map((s) => s.alpha);
      return { alpha: use.length ? U().mean(use) : null, n: use.length, items: st.map((s) => Math.round(s.alpha * 1000) / 1000), enc };
    },
    test(form, rng) {
      const means = form.pairs.map((p) => p.m), sl = slots(rng, form.pairs.length, m1.params.opts);
      return rng.shuffle(form.pairs.map((p, i) => Object.assign({ w: i }, options(rng, p.m, means, m1.params.opts, sl[i]))));
    },
    scoreTest: (items, r) => n2.scoreRecog(items, r)
  };

  // ---- M2: similar-lure recognition (0 old, 1 similar, 2 new) ----
  const m2 = {
    form(rng) { return { trials: M.lures.m2Form(rng).map((t) => ({ type: t.type, lv: t.lv, lag: t.lag, d: t.d })) }; },
    answer(t) { return t.type === 'old' ? 0 : t.type === 'lure' ? 1 : 2; },
    score(form, r) {
      const by = { old: [0, 0, 0], lure: [0, 0, 0], new: [0, 0, 0] }, lv = {}, tr = [];
      for (const x of r || []) {
        const t = form.trials[x[0]]; if (!t || x[1] < 0 || x[1] > 2) continue;
        by[t.type][x[1]]++;
        if (t.type === 'lure') { const b = (lv[t.lv] = lv[t.lv] || [0, 0]); b[0]++; if (x[1] === 1) b[1]++; }
        tr.push([x[0], x[1], x[2] == null ? null : Math.round(x[2])]);
      }
      const p = (row, k) => { const n = row[0] + row[1] + row[2]; return n ? row[k] / n : null; };
      const simNew = p(by.new, 1), oldNew = p(by.new, 0);
      const ldi = simNew == null || p(by.lure, 1) == null ? null : p(by.lure, 1) - simNew;
      const rec = oldNew == null || p(by.old, 0) == null ? null : p(by.old, 0) - oldNew;
      const byLv = {}; for (const k in lv) byLv[k] = simNew == null ? null : Math.round((lv[k][1] / lv[k][0] - simNew) * 1000) / 1000;
      return { n: tr.length, ldi, rec, byLv, counts: by, tr };
    }
  };

  // ---- F1: a focal intention in a same/different glyph task ----
  const f1 = {
    params: { base: 16, pm: 24, cues: 4, firstCue: 4, gapMin: 3, lateMs: 1500, varDist: 2 },
    pairs(rng, n, cue, cueAt) {
      const out = [], sameAt = new Set(rng.shuffle(Array.from({ length: n }, (_, i) => i)).slice(0, n / 2));
      for (let i = 0; i < n; i++) {
        const isCue = cueAt.has(i);
        let a = isCue ? cue : null;
        for (let t = 0; !a && t < 200; t++) { const g = M.glyphs.make(rng); if (M.glyphs.dist(g, cue) >= 3 && M.glyphs.symDist(g, cue) >= 2) a = g; }
        let b = a;
        if (!sameAt.has(i)) for (let t = 0; t < 200; t++) { const v = M.glyphs.variant(a, rng, 1 + rng.int(f1.params.varDist)); if (v && M.glyphs.dist(v, cue) >= (isCue ? 1 : 3)) { b = v; break; } }
        if (b === a && !sameAt.has(i)) sameAt.add(i); // no valid variant: a same pair
        const flip = rng.int(2) === 1;
        out.push({ a: M.glyphs.key(flip ? b : a), b: M.glyphs.key(flip ? a : b), same: sameAt.has(i) ? 1 : 0, cue: isCue ? 1 : 0 });
      }
      return out;
    },
    form(rng) {
      const P = f1.params, cue = M.glyphs.make(rng);
      let at = null;
      for (let t = 0; t < 500 && !at; t++) {
        const c = rng.shuffle(Array.from({ length: P.pm - P.firstCue }, (_, i) => i + P.firstCue)).slice(0, P.cues).sort((x, y) => x - y);
        if (c.every((x, i) => !i || x - c[i - 1] >= P.gapMin)) at = c;
      }
      const base = f1.pairs(rng, P.base, cue, new Set()), pm = f1.pairs(rng, P.pm, cue, new Set(at));
      const seen = []; pm.forEach((p) => { if (!p.cue) { seen.push(p.a); } });
      const foils = rng.shuffle(Array.from(new Set(seen))).slice(0, 3);
      const slot = rng.int(4), retro = foils.slice(0, slot).concat([M.glyphs.key(cue)], foils.slice(slot));
      return { cue: M.glyphs.key(cue), base, pm, retro: { options: retro, answerIdx: slot } };
    },
    // r = [[i, resp 0 same|1 different, rtMs]], taps = [[i, msFromOnset]] (PM block only)
    score(form, base, pm, taps, retro) {
      const P = f1.params, med = (a) => (a.length ? U().median(a) : null);
      const ok = (pairs, x) => pairs[x[0]] && x[1] === (pairs[x[0]].same ? 0 : 1);
      const baseOk = (base || []).filter((x) => ok(form.base, x)), pmOk = (pm || []).filter((x) => ok(form.pm, x));
      const rtB = baseOk.filter((x) => x[2] != null).map((x) => x[2]);
      const rtP = pmOk.filter((x) => x[2] != null && !form.pm[x[0]].cue && !(form.pm[x[0] - 1] && form.pm[x[0] - 1].cue)).map((x) => x[2]);
      const tapAt = {}; for (const t of taps || []) (tapAt[t[0]] = tapAt[t[0]] || []).push(t[1]);
      let hits = 0, late = 0, fa = 0; const cues = [];
      form.pm.forEach((p, i) => {
        if (p.cue) {
          const during = !!tapAt[i], after = !during && (tapAt[i + 1] || []).some((ms) => ms <= P.lateMs);
          if (during) hits++; else if (after) late++;
          cues.push(during ? 1 : after ? 2 : 0);
        } else if (tapAt[i]) {
          const prevCue = form.pm[i - 1] && form.pm[i - 1].cue && !tapAt[i - 1] && tapAt[i].every((ms) => ms <= P.lateMs);
          if (!prevCue) fa++;
        }
      });
      const nCue = form.pm.filter((p) => p.cue).length, mb = med(rtB), mp = med(rtP);
      return { nCue, hits, late, hit: nCue ? (hits + late) / nCue : null, fa, cues,
        cost: mb != null && mp != null ? Math.round(mp - mb) : null, costRel: mb && mp != null ? Math.round((mp / mb - 1) * 1000) / 1000 : null,
        accBase: base && base.length ? baseOk.length / base.length : null, accPm: pm && pm.length ? pmOk.length / pm.length : null,
        retro: retro == null ? null : retro === form.retro.answerIdx ? 1 : 0 };
    }
  };

  // ---- F2: object locations on a map grid ----
  const f2 = {
    params: { cols: 5, rows: 5, maps: 4, objects: 4, studyMs: 5000, filler: 3 },
    form(rng) {
      const P = f2.params, maps = [];
      for (let m = 0; m < P.maps; m++) {
        let cells = null;
        for (let t = 0; t < 200 && !cells; t++) {
          const c = rng.shuffle(Array.from({ length: P.cols * P.rows }, (_, i) => i)).slice(0, P.objects);
          const rows = new Set(c.map((x) => Math.floor(x / P.cols))), cols = new Set(c.map((x) => x % P.cols));
          if (rows.size >= 2 && cols.size >= 2) cells = c;
        }
        const objs = M.lures.distinct(rng, P.objects);
        const fill = []; for (let i = 0; i < P.filler; i++) fill.push(11 + rng.int(88));
        maps.push({ objs, cells, ask: rng.shuffle(objs.map((_, i) => i)), fill });
      }
      return { maps };
    },
    err(a, b) { const P = f2.params, dx = (a % P.cols) - (b % P.cols), dy = Math.floor(a / P.cols) - Math.floor(b / P.cols); return Math.sqrt(dx * dx + dy * dy); },
    // r per map: [[objIdx, cell, rtMs]]
    score(form, byMap) {
      let n = 0, hit = 0, sum = 0; const tr = [];
      form.maps.forEach((mp, m) => {
        for (const x of (byMap && byMap[m]) || []) {
          if (mp.cells[x[0]] == null || x[1] == null || x[1] < 0) continue;
          const e = f2.err(mp.cells[x[0]], x[1]); n++; sum += e; if (e === 0) hit++;
          tr.push([m, x[0], x[1], Math.round(e * 100) / 100, x[2] == null ? null : Math.round(x[2])]);
        }
      });
      return { n, err: n ? Math.round((sum / n) * 1000) / 1000 : null, hit: n ? hit / n : null, tr };
    }
  };

  // ---- Story check (wr, v2.0): a short story read once, a filled pause, then told back (gist units and exact words, by
  // M.wfw.score); a week later told back again from its cue. One story per run, in a fixed per-player order of the forms
  // (src/content/probe-wr.js). The typed text is scored on the spot and never kept. ----
  const storiesOf = (content) => (content && content.probeWr && content.probeWr.stories) || (M.content && M.content.probeWr && M.content.probeWr.stories) || [];
  const wr = {
    params: { readMaxMs: 90000, fillN: 8 },
    count: (content) => storiesOf(content).length,
    form(content, set) { const S = storiesOf(content); return S.length ? S[((set || 1) - 1) % S.length] : null; },
    // the filled pause: quick sums (a + b) with three options, so the story is not rehearsed
    filler(rng, n) {
      const out = [];
      for (let i = 0; i < n; i++) { const a = 2 + rng.int(8), b = 2 + rng.int(8), r = a + b, opts = rng.shuffle([r, r + 1 + rng.int(2), r - 1 - rng.int(2)]); out.push({ a, b, options: opts, answerIdx: opts.indexOf(r) }); }
      return out;
    },
    // Gist (review T1): a unit counts only when its own words come back, and units the cue gives away (its words are in
    // the cue, e.g. "key" in "the lost key") are left out. Words that are not in the story (not its words, not a unit's
    // words) take gist away once they pass an allowance that grows with the answer's sentence words, so a told-back story
    // in other words keeps its units while a list of guessed days, colours, numbers or everyday nouns scores about 0.
    params2: { penalty: 0.5, allowBase: 2, allowPerStop: 0.5 },
    units(story) {
      const W = M.wfwScore, cue = new Set(W ? W.enNorm(story.cue || '') : []);
      return (story.units || []).filter((u) => !u.some((a) => cue.has(W ? W.enNorm(a)[0] : a)));
    },
    intrusions(story, text) {
      const W = M.wfwScore; if (!W) return { n: 0, stop: 0 };
      const vocab = new Set(W.enNorm(story.text));
      for (const u of story.units || []) for (const a of u) for (const x of W.enNorm(a)) vocab.add(x);
      const own = Array.from(vocab), seen = new Set();
      let stop = 0;
      for (const x of W.enNorm(text)) {
        if (W.STOP.has(x)) { stop++; continue; }
        if (x.length < 3 || vocab.has(x) || seen.has(x)) continue;
        if (own.some((y) => W.sameWord(y, x))) continue;
        seen.add(x);
      }
      return { n: seen.size, stop };
    },
    score(story, text) {
      if (!story || !(M.wfw && M.wfw.score)) return null;
      const t = String(text || '').slice(0, 4000), units = wr.units(story), sc = M.wfw.score(story.text, t, { lang: 'en', units });
      const words = t.trim() ? t.trim().split(/\s+/).length : 0, P = wr.params2, intr = wr.intrusions(story, t);
      const minus = P.penalty * Math.max(0, intr.n - (P.allowBase + P.allowPerStop * intr.stop)), kept = Math.max(0, sc.meaning.kept - minus);
      return { gist: sc.meaning.of ? Math.round((kept / sc.meaning.of) * 1000) / 1000 : 0, kept: Math.round(kept * 10) / 10, of: sc.meaning.of, raw: sc.meaning.kept, intr: intr.n,
        verb: sc.total ? Math.round((sc.exact / sc.total) * 1000) / 1000 : 0, exact: sc.exact, total: sc.total, words };
    }
  };
  // ---- Line span (sp, v2.0): lines of 6, 8, 10, 12 and 14 words built from a seed, each shown for a set time and typed
  // back at once; reported as working memory (immediate), never as long-term memory. ----
  const vocabOf = (content) => (content && content.probeWr && content.probeWr.span) || (M.content && M.content.probeWr && M.content.probeWr.span) || null;
  const sp = {
    params: { readBase: 1200, readPerWord: 450 },
    // one line of exactly n words (a person, a verb, an object, a place, a time; each part has a few lengths)
    line(rng, V, n) {
      const parts = {
        subj: [() => [rng.pick(V.names)], () => ['the', rng.pick(V.people)], () => ['the', rng.pick(V.padj), rng.pick(V.people)]],
        verb: [() => [rng.pick(V.verbs)], () => [rng.pick(V.adv), rng.pick(V.verbs)]],
        obj: [() => ['the', rng.pick(V.nouns)[0]], () => [rng.pick(V.nums), rng.pick(V.nouns)[1]], () => ['the', rng.pick(V.adj), rng.pick(V.nouns)[0]], () => [rng.pick(V.nums), rng.pick(V.adj), rng.pick(V.nouns)[1]]],
        place: [() => [], () => [rng.pick(V.preps), 'the', rng.pick(V.places)], () => [rng.pick(V.preps), 'the', rng.pick(V.adj), rng.pick(V.places)]],
        time: [() => [], () => rng.pick(V.times).slice()]
      };
      for (let k = 0; k < 400; k++) {
        const w = [].concat(rng.pick(parts.subj)(), rng.pick(parts.verb)(), rng.pick(parts.obj)(), rng.pick(parts.place)(), rng.pick(parts.time)());
        if (w.length !== n || new Set(w.filter((x) => x.length > 3)).size !== w.filter((x) => x.length > 3).length) continue;
        w[0] = w[0][0].toUpperCase() + w[0].slice(1);
        return w.join(' ') + '.';
      }
      return null;
    },
    form(rng, content) {
      const V = vocabOf(content);
      if (!V) return { lines: [] };
      return { lines: V.lengths.map((n) => ({ n, text: sp.line(rng, V, n) })).filter((x) => x.text) };
    },
    readMs: (n) => sp.params.readBase + sp.params.readPerWord * n,
    // answers r: [[lineIdx, text, rt]] → { n, perfect, span, share, tr: [[words, exact, extra, rt]] } (text never kept)
    score(lines, r) {
      const tr = [];
      let ex = 0, tot = 0, perfect = 0, span = 0;
      for (const x of r || []) {
        const L = lines[x[0]];
        if (!L || !(M.wfw && M.wfw.score)) continue;
        const sc = M.wfw.score(L.text, String(x[1] || '').slice(0, 400), { lang: 'en' }), ok = sc.exact === sc.total && !sc.extra;
        ex += sc.adj; tot += sc.total; if (ok) { perfect++; span = Math.max(span, L.n); }
        tr.push([L.n, sc.exact, sc.extra, x[2] == null ? null : Math.round(x[2])]);
      }
      return { n: tr.length, perfect, span, share: tot ? Math.round((ex / tot) * 1000) / 1000 : null, tr };
    }
  };

  M.probeTasks = { NOUNS, nouns, slots, options, norm, edit, gap, matches, checkRecall, n2, m1, m2, f1, f2, wr, sp };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
