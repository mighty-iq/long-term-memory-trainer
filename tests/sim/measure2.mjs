#!/usr/bin/env node
// Simulation before building (m2, M6; PLAN-v2 §8, CONTRACTS-5 §4): can the two v2 readouts reach a reading in time?
// Simulated learners follow two or three districts at the doses of the first half (one shared 15-minute session split
// by plan.js into equal district steps: Word for word ≤ 2 new lines a step with one English line in six held out, the
// Shelf about one section of six ideas every other session with one idea in four held out and as many trained twins,
// Japanese about two new words per 5 minutes plus its review queue and the held-out Word keeper words), near-daily (one
// day off a week), for 8 weeks. Each learner has a general ability to keep new things z ~ N(0, 1); each district's
// ability loads on it (λ = 0.75, so districts correlate about .56, inside the .38–.63 of Sense et al. 2016) and sets
// that district's forgetting rate rho = e^(−0.245 z) (the v1 learner family, tests/sim/learner.js). Memory: exponential
// forgetting p = 0.9^(gap·rho/S), stability grows on success and shrinks on failure; a session shift N(0, 0.3) on every
// check's logit (day-to-day noise). The scheduler does not know rho: it reviews when its own estimate falls to 0.85.
//
// Conditions: improvers gain +0.4 SD of the general ability, linearly over days 0–14 (v1's assumption; --step: all at
// once on day 10, after the baseline); non-learners gain 0. "Kept because you trained" is run with the training benefit
// the memory model produces and with none (trained items' checks drawn as if never trained).
// Readouts (the real statistics of src/engine/meters-stats.js): "Getting better at keeping new things" pools every
// check with a delay of a day or more (first recall of a new item on a later day, met once and checked after a week,
// and every cross-day review against the scheduler's own prediction) as one logit shift of the latest sessions against
// the first ones (logitShift), looked at after every session from day 7 and read up only when two looks in a row agree.
// "Kept because you trained" contrasts trained with held-out checks per district (contrast), looked at when checks
// arrive, two looks in a row.
// Result of the current code (rerun 2026-12-17 after fix round 1; z 2.33, windows a third of the days each, 3 districts,
// --wfwArm twins, 200 players). "Getting better at keeping new things": 0.4 SD improvers read "up" by day 28 in 0.5 %
// (gain over days 0–14) / 1.5 % (gain at once on day 10, --step), by day 56 in 3 % / 4.5 %; non-learners false "up" 3 %,
// false "down" 1 % over 8 weeks; at day 28 a gain moves a player's checks by about 0.03–0.08 logits more than a
// non-learner's, against a standard error of 0.44–0.45 (an interval of about ±1.0), so the general readout cannot meet
// ≥ 50 % by day 28 (it shows the bound, and the projected wait when that is within four weeks, else a pointer to "Kept
// because you trained" and pooled results). "Kept because you trained" reads up by day 28 in 64.5 % (Japanese), 75.5 %
// (Word for word) and 86.5 % (the Shelf), by day 56 in 93.5 % / 99.5 % / 100 %; false "up" without a training benefit
// 4 % / 0.5 % / 0 %. Two districts (Japanese + the Shelf, --districts 2): kept by day 28 78.5 % / 94 %, by day 56 95 % /
// 100 %, false "up" 5.5 % / 2.5 %; the general readout up by day 28 in 0.5 %, false "up" 2 %, false "down" 2.5 %.
// Fix round 1 (S2), Word for word's trained arm with cue levels and cold checks modelled, the sham drawn at the held arm's
// 7-day delay so only the selection can differ: cue-selected cold checks (--wfwArm select) false "up" 2.0 % over 8 weeks,
// up by day 28 78.5 % with the benefit; twins met the same day as a held line (--wfwArm twins, the design) false "up"
// 0.5 %, up by day 28 75.5 %, by day 56 99.5 %. Both stay under the 8.7 % target; twins remove the selection.
// Usage: node tests/sim/measure2.mjs [--players 200] [--days 56] [--gain 0.4] [--districts 3|2] [--step] [--z 2.05]
//   [--kB 8] [--kC 8] [--share 0.333] [--kinds first,week,rev] [--wfwArm twins|select] [--out out/measure2.json]
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv;
const arg = (n, d) => { const i = argv.indexOf('--' + n); return i > 0 ? +argv[i + 1] : d; };
const sarg = (n, d) => { const i = argv.indexOf('--' + n); return i > 0 ? argv[i + 1] : d; };
const NP = arg('players', 200), DAYS = arg('days', 56), GAIN = arg('gain', 0.4), ND = arg('districts', 3), STEP = argv.includes('--step');
const ZK = arg('z', 2.33), OUT = sarg('out', 'out/measure2.json'), KINDS = sarg('kinds', 'first,week,rev').split(',');
// Word for word's trained arm (fix round 1, S2): 'twins' = every trained line first met on the same day as a held line,
// checked 7 days after its first meeting whatever its cue level (the design); 'select' = the first-half rule, cold checks
// only for lines at cue level 3 or more a week after their last exposure (survivorship)
const WFW_ARM = sarg('wfwArm', 'twins');
const WIN = { kB: arg('kB', 8), kC: arg('kC', 8), share: arg('share', 1 / 3) };
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/meters-stats.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const M = ctx.M, ST = M.metersStats;
const P = { lambda: 0.75, rhoPerSD: 0.245, daySD: 0.3, offEvery: 7, due: 0.85 };
const MIN = 15, share = MIN / ND;                        // minutes per district step (plan.js: equal shares)
const DOSE = {
  ja: { newPer: Math.max(1, Math.round(2 * share / 5)), revCap: Math.round(25 * share / 5), study: 3, s0: 0.5 },
  wfw: { newPer: 2, revCap: 4, study: 3, s0: 0.45, holdEvery: 6, cueFreeAfter: 3 },  // trained lines: read, told back, a second try and a later retry; held-out lines are met once
  mat: { secEvery: 2, ideas: 6, revCap: Math.round(7 * share / 5), study: 1, s0: 0.4 }
};
const TRACKS = ND === 2 ? ['ja', 'mat'] : ['ja', 'wfw', 'mat'];
const lg = (p) => Math.log(Math.max(1e-4, Math.min(1 - 1e-4, p)) / (1 - Math.max(1e-4, Math.min(1 - 1e-4, p))));
const sg = (x) => 1 / (1 + Math.exp(-x));
function normal(rng) { const u = Math.max(1e-9, rng.next()), v = rng.next(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

// One learner over DAYS: returns per-look readings (keeping: pooled; kept: per district) and the raw sessions.
function play(id, gain, benefit) {
  const rng = M.rng.make('m2/' + id), z0 = normal(rng), u = {}; for (const t of TRACKS) u[t] = normal(rng);
  const zOf = (t, d) => P.lambda * (z0 + gain * (STEP ? (d >= 10 ? 1 : 0) : Math.min(1, d / 14))) + Math.sqrt(1 - P.lambda * P.lambda) * u[t];
  const items = [], sessions = [], kept = {}; for (const t of TRACKS) kept[t] = { t: [], h: [] };
  const looks = [];
  let si = 0;
  const recall = (it, gapDays, rho, dayShift, extra) => sg(lg(Math.pow(0.9, gapDays * rho / it.S)) + dayShift + (extra || 0));
  for (let d = 0; d < DAYS; d++) {
    if (d % P.offEvery === P.offEvery - 1) continue;
    const day = d, shift = P.daySD * normal(rng), obs = [];
    const rhoOf = (t) => Math.exp(-P.rhoPerSD * zOf(t, day));
    for (const t of TRACKS) {
      const D = DOSE[t], rho = rhoOf(t);
      // reviews of trained items due today (oldest due first, capped); the first cross-day review of an item is a 'first' check
      const dueAll = items.filter((it) => it.t === t && !it.held && it.next <= day).sort((a, b) => a.next - b.next), due = dueAll.slice(0, D.revCap);
      const light = dueAll.length <= D.revCap; // no piles: new items only on a day whose reviews all fit (plan rule, R5 2.5)
      // Word for word's cold checks (first-half rule): a line at cue level 3+ unseen for a week is checked cue-free
      if (t === 'wfw') for (const it of items.filter((x) => x.t === 'wfw' && !x.held && !x.coldDone && x.cue >= 3 && day - x.last >= 7).slice(0, 2)) if (due.indexOf(it) < 0) due.push(Object.assign(it, { coldNow: 1 }));
      for (const it of due) {
        // without a training benefit (sham), a cold check is drawn like a held line's check at the same 7-day delay, so a
        // trained-held difference can only come from which lines get checked (the selection, S2)
        const gap = day - it.last, pTrue = benefit ? recall(it, gap, rho, shift) : recall({ S: it.S0 }, it.coldNow ? 7 : day - it.met, rho, shift);
        const Rest = Math.pow(0.9, gap / it.Se);
        let y;
        if (t === 'wfw') { let k = 0; for (let w = 0; w < it.len; w++) if (rng.next() < pTrue) k++; y = k / it.len; } else y = rng.next() < pTrue ? 1 : 0;
        const cueFree = t !== 'wfw' || it.cue >= 4 || !!it.coldNow;
        if (cueFree) {
          obs.push({ y, k: t + ':rev', off: lg(Rest), x: { [t + ':lS']: Math.log(it.Se), [t + ':reps']: Math.min(it.revs, 8) } });
          if (it.revs === 0) obs.push({ y, k: t + ':first', x: { [t + ':lg']: Math.log(gap) } });
        }
        // kept-trained checks: Word for word cold checks (cue-free, a week or more after the last exposure); Japanese
        // trained words answered 6–14 days after their first meeting (the first answer in that window)
        if (t === 'wfw' && it.coldNow) { if (WFW_ARM === 'select') kept.wfw.t.push(y); it.coldDone = 1; it.coldNow = 0; }
        if (t === 'wfw' && !it.coldDone) { if (y >= 0.9 && it.cue < 4) it.cue++; else if (y < 0.5 && it.cue > 1) it.cue--; }
        if (t === 'ja' && !it.kjDone && day - it.met >= 6 && day - it.met <= 14) { kept.ja.t.push(y); it.kjDone = 1; }
        const ok = y >= 0.5;
        // memory and the scheduler's estimate (the scheduler assumes rho = 1)
        if (ok) it.S = it.S * (2.2 + 4.0 * (1 - pTrue)); else it.S = Math.max(0.25, it.S * 0.3);
        if (ok) it.Se = it.Se * (2.2 + 4.0 * (1 - Rest)); else it.Se = Math.max(0.25, it.Se * 0.3);
        it.last = day; it.revs++;
        it.next = day + Math.max(1, Math.round(it.Se * Math.log(P.due) / Math.log(0.9)));
      }
      // checks of held-out items (and the Shelf's trained twins) at 7 days (the first session on or after day 7, within 9)
      for (const it of items.filter((x) => x.t === t && x.chk7 == null && day - x.met >= 7 && day - x.met <= 9 && (x.held || (x.twin && (t !== 'wfw' || WFW_ARM === 'twins'))))) {
        const pr = it.held || !benefit ? recall({ S: it.S0 }, day - it.met, rho, shift) : recall(it, day - it.last, rho, shift);
        let y; if (t === 'wfw') { let k = 0; for (let w = 0; w < it.len; w++) if (rng.next() < pr) k++; y = k / it.len; } else y = rng.next() < pr ? 1 : 0;
        it.chk7 = y;
        if (it.held) { obs.push({ y, k: t + ':week' }); kept[t].h.push(y); } else kept[t].t.push(y);
      }
      // new items today
      const mk = (o) => { const diff = 0.75 + 0.6 * rng.next(), S0 = D.s0 * (1 + 0.35 * Math.min(o.held ? 1 : D.study, 6)) / diff; const it = Object.assign({ t, met: day, last: day, S: S0, S0, Se: S0, revs: 0, next: day + 1 }, o); items.push(it); return it; };
      if (t === 'ja' && light) for (let i = 0; i < D.newPer; i++) mk({});
      if (t === 'wfw' && light) {
        const made = [];
        for (let i = 0; i < D.newPer; i++) { const n = (items.filter((x) => x.t === 'wfw').length + 1), held = n > 2 && rng.int(D.holdEvery) === 0; made.push(mk({ held, len: 6 + rng.int(7), cue: 3 })); }
        if (made.some((x) => x.held)) made.forEach((x) => { if (!x.held) x.twin = 1; }); // trained lines met the same day as a held line
      }
      if (t === 'mat' && light && (si % D.secEvery === 0)) {
        const nh = rng.next() < 0.5 ? 1 : 2;
        for (let i = 0; i < D.ideas; i++) mk({ held: i < nh, twin: i >= nh && i < 2 * nh });
      }
    }
    // Japanese Word keeper (N2): 12 held-out words studied once with a fixed protocol, checked a week later; run-in at the
    // second session, baselines at the 7th and 12th, bursts of two runs every 21 days after day 16
    if (TRACKS.includes('ja') && (si === 6 || si === 11 || (day >= 37 && (day - 37) % 21 < 2))) for (let i = 0; i < 12; i++) { const diff = 0.75 + 0.6 * rng.next(), S0 = 0.5 * (1 + 0.35 * 3) / diff; items.push({ t: 'ja', met: day, last: day, S: S0, S0, Se: S0, held: true, n2: 1, revs: 0, next: Infinity }); }
    sessions.push({ day, obs });
    si++;
    if (day >= 7) {
      const use = sessions.map((x) => ({ day: x.day, obs: x.obs.filter((o) => KINDS.indexOf(o.k.split(':')[1]) >= 0) }));
      const r = ST.logitShift(use, Object.assign({}, WIN, ZK != null ? { z: ZK } : {}));
      const k = {}; for (const t of TRACKS) { const c = ST.contrast(kept[t].t, kept[t].h); k[t] = c.read; }
      looks.push({ day, read: r.read, diff: r.diff, se: r.se, toGo: r.sessionsToClear, kept: k });
    }
  }
  const kn = {}; for (const t of TRACKS) kn[t] = { nT: kept[t].t.length, nH: kept[t].h.length, mT: kept[t].t.length ? M.util.mean(kept[t].t) : null, mH: kept[t].h.length ? M.util.mean(kept[t].h) : null };
  return { z0, looks, kn };
}
// two looks in a row: a look reads up only when the look before it did too
function confirmed(looks, key, sub) { const out = []; for (let i = 0; i < looks.length; i++) { const v = (x) => (sub ? x[key][sub] : x[key]); out.push(i > 0 && v(looks[i]) === 'up' && v(looks[i - 1]) === 'up' ? 'up' : v(looks[i]) === 'up' ? 'lean' : v(looks[i])); } return out; }
function summarise(players, by) {
  const at = (p, key, sub) => { const c = confirmed(p.looks, key, sub); let last = null; for (let i = 0; i < p.looks.length; i++) if (p.looks[i].day <= by) last = c[i]; return last; };
  const ever = (p, key, sub, until) => { const c = confirmed(p.looks, key, sub); return p.looks.some((l, i) => l.day <= until && c[i] === 'up'); };
  return { at, ever };
}
const t0 = Date.now(), res = {};
const run = (label, gain, benefit, seedBase) => { const a = []; for (let i = 0; i < NP; i++) a.push(play(seedBase + i, gain, benefit)); res[label] = a; return a; };
const non = run('non', 0, true, 0), imp = run('imp', GAIN, true, 10000), sham = run('sham', 0, false, 20000);
const S = summarise();
const share_ = (arr, f) => Math.round((arr.filter(f).length / arr.length) * 1000) / 10;
const lastDay = (p) => p.looks.length ? p.looks[p.looks.length - 1].day : 0;
const report = { players: NP, days: DAYS, gain: GAIN, step: STEP, kinds: KINDS, wfwArm: WFW_ARM, districts: TRACKS, minutesPerDistrict: share, dose: DOSE, windows: WIN, z: ZK != null ? ZK : ST.shiftParams.z,
  keeping: {
    improversUpAtDay28: share_(imp, (p) => S.at(p, 'read', null, 28) === 'up'),
    improversEverUpBy28: share_(imp, (p) => S.ever(p, 'read', null, 28)),
    improversEverUpBy56: share_(imp, (p) => S.ever(p, 'read', null, 56)),
    falseUpOver8Weeks: share_(non, (p) => S.ever(p, 'read', null, 56)),
    falseDownOver8Weeks: share_(non, (p) => confirmed(p.looks, 'read').some((x, i) => x === 'down' && i > 0 && p.looks[i - 1].read === 'down')),
    flatAt56: { non: share_(non, (p) => p.looks.length && p.looks[p.looks.length - 1].read === 'flat'), imp: share_(imp, (p) => p.looks.length && p.looks[p.looks.length - 1].read === 'flat') },
    medianSE28: (() => { const v = imp.map((p) => { const l = p.looks.filter((x) => x.day <= 28).pop(); return l && l.se; }).filter((x) => x != null).sort((a, b) => a - b); return v.length ? Math.round(v[v.length >> 1] * 1000) / 1000 : null; })(),
    meanDiffImp28: (() => { const v = imp.map((p) => { const l = p.looks.filter((x) => x.day <= 28).pop(); return l && l.diff; }).filter((x) => x != null); return Math.round(M.util.mean(v) * 1000) / 1000; })(),
    meanDiffNon28: (() => { const v = non.map((p) => { const l = p.looks.filter((x) => x.day <= 28).pop(); return l && l.diff; }).filter((x) => x != null); return Math.round(M.util.mean(v) * 1000) / 1000; })(),
    medianToGo28: (() => { const v = imp.map((p) => { const l = p.looks.filter((x) => x.day <= 28).pop(); return l && l.toGo; }).filter((x) => x != null).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : null; })()
  },
  kept: {}
};
const avg = (arr, t, k) => { const v = arr.map((p) => p.kn[t][k]).filter((x) => x != null); return v.length ? Math.round(M.util.mean(v) * 100) / 100 : null; };
for (const t of TRACKS) report.kept[t] = { n56: { trained: avg(non, t, 'nT'), held: avg(non, t, 'nH'), mTrained: avg(non, t, 'mT'), mHeld: avg(non, t, 'mH') }, withBenefitUpBy28: share_(non, (p) => S.ever(p, 'kept', t, 28)), withBenefitUpBy56: share_(non, (p) => S.ever(p, 'kept', t, 56)), noBenefitFalseUp56: share_(sham, (p) => S.ever(p, 'kept', t, 56)) };
report.secs = Math.round((Date.now() - t0) / 1000);
fs.mkdirSync(path.join(root, 'out'), { recursive: true });
fs.writeFileSync(path.join(root, OUT), JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
