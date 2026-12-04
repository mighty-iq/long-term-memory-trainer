// Stakes: calibration training (knowing what you know). Pure engine.
//   - stake scoring: score(conf, correct) = 1 - (conf - correct)^2, conf from the trial's chance level (1/k options, 0.1 typed), then 0.5, 0.7, 0.9, 0.99;
//   - the inline def 'stakes' marks runs of 6-10 core recall trials with stake:true (max 2 runs a session, none in the
//     first 8 core trials); the recall and kana exercises then ask for the confidence after the answer, before feedback;
//   - calibration summary (stated vs actual by confidence bin) from the player's own history;
//   - the closer segment 'forecast': predict how much of today's new material tomorrow's first review will recall;
//     M.stakes.forecastResult(state, now, tz) reports it once that review has happened.
// Evidence: calibration practice transferred to untrained recognition in one study (R1 2.6): a bet, not a promise.
(function (M) { 'use strict';
  const CONF = [0.5, 0.7, 0.9, 0.99];
  // The lowest choice is the trial's own chance level ("just guessing"): 1/k for k options, 10% for a typed answer (review S5).
  const GUESS = [0.1, 1 / 6, 0.25, 1 / 3];
  const ALL = [0.1, 0.17, 0.25, 0.33, 0.5, 0.7, 0.9, 0.99];
  const TYPED_CHANCE = 0.1;
  const chanceOf = (t) => { const k = t && t.options && t.options.length ? t.options.length : (t && /^choice(\d)$/.test(t.fmt || '') ? +RegExp.$1 : 0); return k >= 2 ? 1 / k : TYPED_CHANCE; };
  // The confidence choices for a trial: its chance level first (a guess), then 50 / 70 / 90 / 99 where they are above it.
  const levels = (chance) => { const g = Math.round(chance * 100) / 100; return [g].concat(CONF.filter((c) => c > g + 0.001)); };
  const FORECAST = [0, 0.25, 0.5, 0.75, 1];
  const params = { runMin: 6, runMax: 10, runsPerSession: 2, firstGap: [8, 5], laterGap: [12, 8], minForSummary: 12, binMin: 4, gapBand: 0.08, minNew: 3, keysKept: 16, resolveMin: 0.5, fcKept: 30 };
  const score = (conf, correct) => { const p = conf > 1 ? conf / 100 : conf; const d = p - (correct ? 1 : 0); return Math.round((1 - d * d) * 1000) / 1000; };
  const nearest = (p) => ALL.reduce((b, c) => (Math.abs(c - p) < Math.abs(b - p) ? c : b), ALL[0]);
  const binKey = (conf) => String(Math.round(nearest(conf > 1 ? conf / 100 : conf) * 100));

  function prof(state) {
    const p = (state.profile = state.profile || {});
    if (!p.stakes) p.stakes = { v: 1, bins: {}, n: 0, sum: 0, fc: {}, upd: 0 };
    return p.stakes;
  }
  // One stated confidence and its outcome (called by the inline def for every core result that carries conf).
  function note(state, conf, correct, at) {
    const s = prof(state), k = binKey(conf), b = (s.bins[k] = s.bins[k] || [0, 0]);
    b[0]++; if (correct) b[1]++;
    s.n++; s.sum = Math.round((s.sum + score(conf, correct)) * 1000) / 1000; s.upd = at || s.upd;
  }

  // Calibration from the lifetime bins, or (opts.since) from the log rows that carry conf since that time.
  function calibration(state, opts) {
    opts = opts || {};
    const bins = ALL.map((c) => ({ conf: Math.round(c * 100), n: 0, right: 0 }));
    let sum = 0, n = 0;
    if (opts.since != null) {
      for (const e of (state.log || [])) {
        if (e.conf == null || e.at < opts.since || e.ns || e.ex === 'forecast') continue;
        const b = bins.find((x) => x.conf === +binKey(e.conf)); b.n++; if (e.correct) b.right++;
        sum += score(e.conf, e.correct); n++;
      }
    } else {
      const s = (state.profile && state.profile.stakes) || { bins: {}, n: 0, sum: 0 };
      for (const b of bins) { const v = s.bins[String(b.conf)]; if (v) { b.n = v[0]; b.right = v[1]; } }
      n = s.n; sum = s.sum;
    }
    let mc = 0, ok = 0;
    for (const b of bins) { b.rate = b.n ? b.right / b.n : null; mc += b.n * (b.conf / 100); ok += b.right; }
    const meanConf = n ? mc / n : null, acc = n ? ok / n : null, gap = n ? meanConf - acc : null;
    let read = 'none';
    if (n >= params.minForSummary) read = gap > params.gapBand ? 'over' : gap < -params.gapBand ? 'under' : 'well';
    return { n, bins, meanConf, acc, gap, score: n ? Math.round((sum / n) * 1000) / 1000 : null, read };
  }
  // One plain sentence about the most informative bin (the busiest bin with at least 4 answers).
  function line(cal) {
    if (!cal || cal.n < params.minForSummary) return null;
    const b = cal.bins.filter((x) => x.n >= params.binMin).sort((x, y) => y.n - x.n)[0];
    const lead = b ? 'When you said ' + b.conf + '%, you were right ' + Math.round(b.rate * 100) + '% of the time (' + b.n + ' answers). ' : '';
    const tail = cal.read === 'over' ? 'A little over-sure overall: a 90% should be one you would bet on, and when you have no idea, "just guessing" scores best.' : cal.read === 'under' ? 'More often right than you expected: you can trust your recall a little more.' : 'Your confidence tracks your recall well.';
    return lead + tail;
  }

  // ---- forecasts ----
  const dayOf = (at, tz) => M.util.dayIndex(at, tz);
  // Keys of the items first met (study trials) on the local day of `now`.
  function newToday(state, now, tz) {
    const d = dayOf(now, tz), out = [];
    for (const e of (state.log || [])) if (e.fmt === 'study' && e.key && dayOf(e.at, tz) === d && out.indexOf(e.key) < 0) out.push(e.key);
    return out;
  }
  function askedToday(state, now, tz) { const s = prof(state); return !!s.fc[String(dayOf(now, tz))]; }
  function recordForecast(state, now, tz, keys, predicted, at) {
    const s = prof(state), d = String(dayOf(now, tz));
    s.fc[d] = { day: +d, keys: keys.slice(0, params.keysKept), n: keys.length, pred: predicted, upd: at || now, shown: 0 };
    const ks = Object.keys(s.fc).sort((a, b) => a - b);
    while (ks.length > params.fcKept) delete s.fc[ks.shift()];
    return s.fc[d];
  }
  // The newest forecast from an earlier day whose items have been reviewed since (at least half of them): the first
  // scored answer on a later day for each key. -> { day, asked, reviewed, predicted, actual, score, shown } | null
  function forecastResult(state, now, tz) {
    const s = prof(state), today = dayOf(now, tz);
    const days = Object.keys(s.fc).map(Number).filter((d) => d < today).sort((a, b) => b - a);
    for (const d of days) {
      const f = s.fc[String(d)], first = {};
      for (const e of (state.log || [])) {
        if (!e.key || e.fmt === 'study' || e.ns || e.fixed || f.keys.indexOf(e.key) < 0 || first[e.key] != null) continue;
        if (dayOf(e.at, tz) > d) first[e.key] = e.correct ? 1 : 0;
      }
      const ks = Object.keys(first), rev = ks.length;
      if (rev >= Math.max(1, Math.ceil(f.keys.length * params.resolveMin))) {
        const actual = ks.reduce((a, k) => a + first[k], 0) / rev;
        return { day: d, asked: f.n, reviewed: rev, predicted: f.pred, actual: Math.round(actual * 1000) / 1000, score: score(f.pred, actual), shown: !!f.shown };
      }
    }
    return null;
  }
  function markShown(state, day) { const f = prof(state).fc[String(day)]; if (f) f.shown = 1; }
  function forecastLine(r) {
    if (!r) return null;
    const pct = (x) => Math.round(x * 100) + '%';
    const verdict = Math.abs(r.predicted - r.actual) <= 0.15 ? 'close' : r.predicted > r.actual ? 'a little hopeful' : 'a little modest';
    return 'Forecast: you expected ' + pct(r.predicted) + ' of ' + r.reviewed + ' new items; you recalled ' + pct(r.actual) + ' (' + verdict + ').';
  }

  // ---- inline def: stake runs in the core ----
  const stakeable = (t) => !!t && (t.ex === 'recall' || t.ex === 'kana') && t.fmt !== 'study' && !t.early;
  if (M.plan && M.plan.inline) M.plan.inline('stakes', {
    modes: { guided: 1, stories: 1, free: 1 },
    prepare(ctx) {
      const rng = ctx.rng.fork('stakes');
      return { rng, state: ctx.state, n: 0, left: 0, runs: 0, len: 0, gap: params.firstGap[0] + rng.int(params.firstGap[1]) };
    },
    decorate(trial, st) {
      if (!stakeable(trial)) return;
      st.n++;
      if (st.left > 0) { trial.stake = true; trial.stakeN = st.len - st.left + 1; trial.stakeOf = st.len; st.left--; if (st.left === 0) st.gap = st.n + params.laterGap[0] + st.rng.int(params.laterGap[1]); return; }
      if (st.runs >= params.runsPerSession || st.n < st.gap) return;
      st.runs++; st.len = params.runMin + st.rng.int(params.runMax - params.runMin + 1); st.left = st.len - 1;
      trial.stake = true; trial.stakeN = 1; trial.stakeOf = st.len;
    },
    record(res, trial, st) {
      if (res.conf != null && trial && trial.stake && st && st.state) note(st.state, res.conf, !!res.correct, res.at);
    }
  });

  // ---- closer segment: forecast ----
  function createForecast(ctx) {
    const keys = newToday(ctx.state, ctx.now, ctx.tz), prev = forecastResult(ctx.state, ctx.now, ctx.tz);
    let given = false, trial = null, pred = null;
    return {
      next() {
        if (given) return null; given = true;
        trial = { ex: 'forecast', fmt: 'forecast', n: keys.length, keys: keys.slice(0, params.keysKept), options: FORECAST.map((p) => Math.round(p * 100)), prev: prev ? { text: forecastLine(prev), day: prev.day } : null, skipFeedback: true };
        return trial;
      },
      record(res) {
        if (res.conf == null) return null;
        pred = res.conf;
        if (!ctx.fixed) recordForecast(ctx.state, ctx.now, ctx.tz, keys, pred, res.at);
        return null;
      },
      summary() { return { title: 'Forecast', lines: pred != null ? ['You expect to recall about ' + Math.round(pred * 100) + '% of today\'s ' + keys.length + ' new items tomorrow. Machi shows how it went.'] : [], n: 0, correct: 0 }; }
    };
  }
  if (M.plan && M.plan.register) M.plan.register('forecast', {
    role: 'closer', title: 'Forecast', blurb: 'Predict tomorrow\'s recall of what you met today.', ex: ['forecast'], modes: { guided: 1, stories: 1 }, minMs: 10000, maxMs: 40000, grace: 15000,
    eligible(ctx) { if (ctx.fixed) return 0; return newToday(ctx.state, ctx.now, ctx.tz).length >= params.minNew && !askedToday(ctx.state, ctx.now, ctx.tz) ? 1 : 0; },
    create: createForecast
  });

  M.stakes = { CONF, ALL, GUESS, chanceOf, levels, FORECAST, params, score, binKey, prof, note, calibration, line, newToday, askedToday, recordForecast, forecastResult, markShown, forecastLine, stakeable };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
