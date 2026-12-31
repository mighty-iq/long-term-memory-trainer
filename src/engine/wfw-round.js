// Word for word, v2.1: one rehearsal (CONTRACTS-6 §4, §5; PLAN-v2.1 §3). Several lines are out at once and each comes back
// after other lines: after about a minute, at the last call, then on later days. next() decides from what is true now (real
// gaps, the time left, the player's pace), so nothing breaks when an answer takes long, the page was hidden or he paused.
//   M.wfwRound.create(ctx, budgetMs, { split: { bMs }|null }) → { next(now, ms), record(res), part('b', budgetMs), summary() }
//   M.wfwRound.last() → what the last round of this tab did (results box); null after a reload
//   M.wfwRound.current(pid) → { from, back(move, at) } of the trial on screen, for M.wfw.preview
// Order of a step: the line in the pocket (cold open) → a missed line after one to three others → first recalls at about a
// minute (45 to 100 s) → new looks as early as possible → older lines in between, those most at risk first, quick checks
// between typed ones → a Spot or a knock only when nothing else can fill the first minute → the last call when the time
// left is what it needs → one for next time → a question that waits (fields, sound). No line is asked without another
// event since it was last seen. New lines come from src/engine/wfw-pick.js, his size from wfw-size.js, stations from
// wfw-station.js; this file only times them.
(function (M) { 'use strict';
  const MIN = 60000, DAY = 86400000;
  const W = () => M.wfw, PK = () => M.wfwPick, Z = () => M.wfwSize;
  const params = {
    ripe: 48, early: 40, late: 100, againGap: 45, againMax: 3, missGap: 20, tutGap: 20, // seconds: when a first recall and a missed line come back
    olderShare: 0.6, stopAt: 1.5, noLastUnder: 5 * MIN, recallsADay: 4, fiveMin: 4 * MIN, typedSoft: 2, typedPer: 2 * MIN,
    newShare: [0.6, 0.85], maxNew: [4, 6], onceMore: 20 * MIN, warm: 2, drawFrom: 3, holdFrom: 2, heavyEvery: 0.4, knocks: 2, breakDays: 4,
    est: { cards: 5000, pocket: 8000, knock: 10000, spot: 15000, ask: 32000, hear: 12000, setup: 15000 },
    // seconds a word and seconds a step, start values (his own pace replaces them); feedback is inside
    pace: { look: [1.6, 6], type: [2.6, 8], letters: [1, 8], quick: [0.5, 5], tiles: [1.6, 8] }, paceKeep: 0.8 };
  // steps that are typed in full whatever his way of answering
  const TYPED = { week: 1, cold: 1, far: 1, open: 1, held7: 1, twin7: 1 };
  const HABITS = ['sayback', 'breath', 'odd', 'name'];
  let cur = null, lastRound = null;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const r1 = (x) => Math.round(x * 10) / 10;
  // every bit of a hash mixed (murmur3's finaliser): FNV's low bits follow the letters alone, so two draws on the same line,
  // its course and its way in, would always fall together
  const mixed = (h) => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };

  // ctx: what the plan gives a segment; ctx.wfwPart 'rehearsal' | 'long' | 'hear'; ctx.dry: a trial run on a copied state.
  // The clip of a line, home voice first (src/audio/wfw-index.js); null without one
  function clipOf(p) {
    if (!p) return null;
    if (p.audioKey) return p.audioKey;
    const A = M.content && M.content.wfwAudio, vs = A && A.lines && A.lines[p.local];
    return Array.isArray(vs) && vs.length ? (p.lang === 'ja' ? 'ja:' : 'en:') + p.local : null;
  }

  // exact words over all words of the line; prompted words are misses
  function share(u, f, p) {
    const N = f.total || p.toks.length; if (u.idk || !N) return 0;
    if (Array.isArray(f.ops) && f.ops.length) { const no = new Set((u.prompts || []).map(Number)); return f.ops.filter((x) => x.t >= 0 && (x.k === 'exact' || x.k === 'spell') && !no.has(x.t)).length / N; }
    return Math.max(0, (f.exact || 0) - (u.prompts || []).length) / N;
  }
  function hardOf(u, f, p) {
    const T = p.hardToks || [];
    if (u.idk) return [0, T.length];
    if (Array.isArray(f.ops) && f.ops.length) { const no = new Set((u.prompts || []).map(Number)), ok = W().okToks(f); return [T.filter((i) => ok.has(i) && !no.has(i)).length, T.length]; }
    return u.hard && typeof u.hard.of === 'number' ? [u.hard.ok, u.hard.of] : [0, T.length];
  }
  // The fields of a told line's log row (CONTRACTS-6 §3), from the trial and what the screen returned.
  // o: { ok, gap (seconds), sec, by, cr, sz, S }
  function row(t, u, p, o) {
    const f = u.first || {}, hd = hardOf(u, f, p);
    return { st: t.step, md: u.mode || 'type', cu: 4, ok: (o.ok != null ? o.ok : u.right) ? 1 : 0, sh: Math.round(100 * share(u, f, p)), of: f.total || p.toks.length, hw: hd[0], ht: hd[1], pr: Array.isArray(u.prompts) ? u.prompts.length : 0, gp: o.gap, sc: o.sec,
      by: o.by || 'read', cr: o.cr || null, sz: o.sz || p.size || null, lg: t.lang, sg: u.sugg ? 1 : 0, S: o.S, pz: typeof u.pause === 'number' ? r1(u.pause) : null };
  }

  function create(ctx, budgetMs, o) {
    o = o || {};
    const st = ctx.state, C = ctx.content, rng = ctx.rng, tz = ctx.tz || 0, sid = ctx.sid || null, dry = !!ctx.dry, part = ctx.wfwPart === 'long' || ctx.wfwPart === 'hear' ? ctx.wfwPart : 'rehearsal';
    W().setZone(tz);
    let w = W().prof2(st); // looked up again at every step: another tab's save may put a new block in its place
    const ix = W().index(C), me = (st.profile && st.profile.id) || 'local', split = o.split && o.split.bMs > 0 ? o.split : null;
    const items = () => st.items || {}, recOf = (id) => items()[id + '#vb'] || null, P = (id) => W().passage(C, id), day = (t) => W().dayNo(t, tz);
    const has = (clip) => !!clip && (!ctx.has || ctx.has(clip)), flip = (what, id, n) => mixed(W().hash(me + '/' + what + '/' + id)) % n;
    let set = W().setOf(st);

    // ---------- what this round knows ----------
    const now0 = ctx.now, total = budgetMs + (split ? split.bMs : 0);
    // under five minutes in one go: a line that was right after a minute is left for tomorrow
    const brief = !split && total < params.noLastUnder;
    let budget = budgetMs, phase = split ? 'a' : 'one', today = day(now0), ev = 0, ended = false;
    // a round soon after the last one goes on with the rehearsal before it (a reload, "End session", part b)
    const goesOn = typeof w.at === 'number' && now0 >= w.at && now0 - w.at < params.onceMore && w.reh > 0;
    const reh = goesOn ? w.reh - 1 : w.reh;
    let counted = goesOn;
    const known = PK().knownWords(st), langs = PK().langsOn(st, set, known);
    const issued = [];   // { t (the trial), at (when it came), pair (its two cards), done }
    const trips = [], events = [], stats = { n: 0, ok: 0, back: 0 };
    let L = [];          // the lines of today: { pid, p, cr, exp, ev, first, last, right, miss, tells, heavy, by }
    const again = [];    // missed lines that come back: { pid, p, at, ev, own (a line of today) }
    const doneToday = new Set(); // older lines asked in this round
    const offered = new Set();   // lines shown on a card today
    let left0 = budgetMs; // milliseconds left of this part when the step on its way was chosen
    let newN = 0, typedRow = false, typedN = 0, olderMs = 0, knocks = 0, spots = 0, asks = 0, heard = false, pocketed = false, note = null, forced = null, pairN = 0, lastCall = false, usedKnocks = new Set(), readInstead = w.ri || 0, pairNow = null;
    const veteran = W().records(st).some((x) => W().isV20(x.r));
    const bests0 = W().bests(st, C);

    // ---------- his pace ----------
    const way = (lang) => Z().mainWay(st, lang) || (lang === 'ja' ? 'tiles' : 'letters');
    const load = (p, k) => (p.lang === 'ja' && k === 'type' ? p.nKana / 2.2 : k === 'letters' ? p.nWords + 1.6 * p.hard.length : p.nWords);
    const pace = (k) => { const v = w.pace[k], s = params.pace[k][0]; return typeof v === 'number' && v > 0 ? clamp(v, s * 0.3, s * 5) : s; };
    const est = (p, k) => (pace(k) * load(p, k) + params.pace[k][1]) * 1000;
    const modeOf = (p, ask) => (ask === 'own' ? (part === 'hear' ? 'type' : way(p.lang)) : ask);
    const cost = (p, ask) => est(p, modeOf(p, ask));
    function learnPace(p, k, sec) {
      if (!params.pace[k] || !(sec > 0)) return;
      const s = params.pace[k], v = clamp((sec - s[1]) / Math.max(3, load(p, k)), s[0] * 0.3, s[0] * 5);
      w.pace[k] = Math.round((pace(k) * params.paceKeep + v * (1 - params.paceKeep)) * 1000) / 1000;
    }

    // ---------- the lines of today, also after a reload ----------
    const FIRST = { minute: 1, held: 1, last: 1, again: 1 };
    function restore(now) {
      L = [];
      for (const x of W().records(st)) {
        const r = x.r;
        if (W().isV20(r) || r.out === 'knew' || r.lastExp == null || typeof r.look !== 'number' || day(r.look) !== today || now - r.look > 20 * 3600000) continue;
        const p = P(x.id); if (!p) continue;
        const h = (r.h || []).filter((e) => e[0] >= r.look), l = h[h.length - 1];
        const y = { pid: x.id, p, cr: r.cr, exp: r.lastExp, ev: -1, first: h.some((e) => FIRST[e[6]]), last: h.some((e) => e[6] === 'last'), right: l ? !!l[7] : false, miss: l && !l[7] ? l[0] : 0, tells: h.length, heavy: r.cr === 'h', by: r.by, at: r.look };
        L.push(y);
      }
      // lines that are done for today are no longer out: another round on the same day has room for new ones
      const open = (l) => !l.last && l.tells < params.recallsADay;
      if (!goesOn) L = L.filter(open);
      L.sort((a, b) => a.at - b.at);
      newN = L.filter(open).length;
      // the line seen last needs another event first, unless it has waited long enough by itself
      const newest = L.reduce((a, b) => (!a || b.exp > a.exp ? b : a), null);
      if (newest && now - newest.exp < params.ripe * 1000) newest.ev = 0;
      if (newest && newest.ev === 0) ev = 0; else ev = 1;
    }
    restore(now0);
    // the first rehearsal is the tutorial (never for a player of v2.0); one that was broken off goes on where it stopped
    const tutorial = reh === 0 && !veteran && !(goesOn && L.filter((l) => l.cr === 'f' && l.first).length >= 3) && !(goesOn && !L.some((l) => l.cr === 'f'));
    // lines looked at on an earlier day and never told back: a fresh look, no miss; a record without a finished look too
    const relook = W().records(st).filter((x) => !W().isV20(x.r) && !x.r.st && !(x.r.h || []).length && x.r.out !== 'knew' && (x.r.lastExp == null || day(x.r.look || x.r.first) < today))
      .map((x) => ({ p: P(x.id), r: x.r })).filter((x) => x.p).sort((a, b) => a.r.first - b.r.first);
    if (w.pocket && !(w.pocket.id && P(w.pocket.id) && recOf(w.pocket.id))) w.pocket = null;

    // ---------- older lines ----------
    const quickOk = (p, r) => !r.rl && (r.h || []).length > 0 && !!r.h[r.h.length - 1][7] && flip('full/' + today, p.id, 4) !== 0;
    function olderList(now) {
      const out = [], tw = W().twins(st, tz), skip = new Set(L.map((l) => l.pid).concat(again.map((a) => a.pid), Array.from(doneToday)));
      if (w.pocket) skip.add(w.pocket.id);
      for (const x of W().records(st)) {
        const r = x.r; if (skip.has(x.id) || r.out === 'knew') continue;
        const held = W().heldDueLine(r, now), twin = !held && tw.has(x.id) && W().twinDueLine(r, now);
        if (!held && !twin && !W().dueNow(r, now, tz)) continue;
        const p = P(x.id); if (!p) continue;
        if (p.kind === 'recital') { out.push(recital(p, r, now)); continue; }
        const step = held ? 'held7' : twin ? 'twin7' : W().stepFor(r, now, tz), ask = TYPED[step] || part === 'hear' ? 'type' : step === 'three' && quickOk(p, r) ? 'quick' : 'own';
        const due = held ? r.ho.met + W().stationParams.heldDays * DAY : twin ? r.first + W().stationParams.heldDays * DAY : typeof r.due === 'number' ? r.due : now, planned = Math.max(DAY, due - (r.lastExp || r.first || due));
        const late = Math.max(0, (now - due) / planned), R = W().recall(r, now);
        const cls = held ? 0.3 : twin ? 0.45 : step === 'over' ? 0.4 : step === 'three' ? 0.15 : step === 'far' ? 0.2 : 0.35;
        out.push({ p, r, step, ask, typed: !!TYPED[step], s: cost(p, ask), pri: late + cls + 0.3 * (1 - (R == null ? 0.6 : R)), R });
      }
      // a part of a Piece whose lines have all come back after three days: said in one go for the first time (one a round)
      const rr = !tutorial && !brief && !out.some((x) => x.recital) && !Array.from(doneToday).some((id) => (P(id) || {}).kind === 'recital') ? PK().pieceRecital(st, C, w) : null;
      if (rr) out.push(recital(rr, null, now));
      return out.sort((a, b) => b.pri - a.pri || (a.p.id < b.p.id ? -1 : 1));
    }
    function recital(p, r, now) { const cold = !!r && W().coldDue(r, now) && !r.known, ask = cold || part === 'hear' ? 'type' : 'own', R = r ? W().recall(r, now) : null; return { p, r, recital: true, step: cold ? 'cold' : 'review', ask, typed: cold, s: cost(p, ask), pri: 0.2 + 0.3 * (1 - (R == null ? 0.6 : R)), R }; }
    const waiting0 = olderList(now0), waitMs = waiting0.reduce((s, x) => s + x.s, 0), typedWait = waiting0.filter((x) => x.typed).length;
    const olderCap = params.olderShare * total, typedCap = typedWait > params.typedSoft ? Math.max(params.typedSoft, Math.floor(total / params.typedPer)) : params.typedSoft;
    // welcome back after the district's own break: the first line is one he most likely still has
    const recsN = waiting0.length, away = typeof ctx.away === 'number' ? ctx.away : null, welcome = away != null && away >= params.breakDays && recsN > 0;
    // How many new lines this round holds: what fits beside the older lines, and no more than the coming rounds can carry.
    // Every new line comes back four times until it is known cold; `ahead` is that work for all lines on their way, and it
    // should stay near what the player's rounds of the next weeks hold (rate: how many of the last 14 days had a round).
    const openS = w.pocket && W().laterDay(w.pocket.at, now0, tz) ? cost(P(w.pocket.id), 'type') : 0;
    const L0 = Z().read(st, Z().keyOf(langs[0] || 'en', way(langs[0] || 'en'))).L, typical = { nWords: Math.max(4, L0 * 0.85), nKana: L0 * 3, hard: { length: L0 / 4 }, lang: 'en' };
    const stepS = [cost(typical, 'own'), 0.75 * est(typical, 'quick') + 0.25 * cost(typical, 'own'), est(typical, 'type'), est(typical, 'type')], life = stepS.reduce((a, b) => a + b, 0) * 1.25;
    const ahead = W().records(st).reduce((a, x) => { const n = W().stOf(x.r); return a + (x.r.known || x.r.out === 'knew' || W().heldOpen(x.r) || n > 5 ? 0 : stepS.slice(n < 3 ? 0 : n - 2).reduce((c, d) => c + d, 0)); }, 0);
    const rate = (() => { const d = new Set(); for (let i = (st.log || []).length - 1; i >= 0; i--) { const e = st.log[i]; if (!e || now0 - e.at > 14 * DAY) break; if (e.ex === 'wfw' && e.x) d.add(day(e.at)); } const first = W().records(st).reduce((a, x) => Math.min(a, x.r.first || now0), now0); return clamp(d.size / clamp((now0 - first) / DAY, 3, 14), 0.15, 1); })();
    // the line of the week, taken on Play (src/engine/week-line.js): the first new line of the next round that holds one
    let weekId = !tutorial && !brief && part !== 'hear' && M.wfwWeek ? M.wfwWeek.wanted(st) : null;
    if (weekId && (!P(weekId) || recOf(weekId))) weekId = null;
    const quota = Math.max(weekId ? 1 : 0, (() => {
      if (tutorial) return 3;
      // a new line's cards, look, first recall and last call, and a fifth for what slips; at most three fifths of a round go
      // into new lines (more when little waits), and four lines (six in a long round)
      const one = (params.est.cards + est(typical, 'look') + cost(typical, 'own') + est(typical, 'quick')) * 1.2, cap = total < 4.5 * MIN ? 1 : clamp(Math.floor(params.newShare[waitMs < olderCap / 3 ? 1 : 0] * total / one), 1, params.maxNew[total > 10 * MIN ? 1 : 0]), room = total - openS - params.est.pocket - Math.min(waitMs, olderCap);
      const fit = clamp(Math.floor(room / one + 0.35), 0, cap);
      if (veteran && reh < 3) return Math.max(Math.min(2, cap), fit); // the first three rehearsals after the update keep two places
      if (waitMs > params.stopAt * olderCap) return 0;
      // rounded up on a light day and down on a full one, so that every round is used; and a line needs something else
      // between its look and its recall, so a round without older lines holds two
      const bear = olderCap / life + (olderCap * (1 + 7 * rate) - ahead) / (5 * life), n = Math.floor(bear + clamp(1.6 - 1.2 * waitMs / olderCap, 0, 1.6));
      return clamp(Math.min(n, fit), !recsN && !openS ? 2 : 1, cap);
    })());
    let openTodo = !tutorial && !!openS, soundTodo = !tutorial && reh === 2 && !set.asked.sound && !!clipsAny() && langs.length > 0;
    function clipsAny() { return M.content && M.content.wfwAudio && M.content.wfwAudio.lines && Object.keys(M.content.wfwAudio.lines).length > 0; }

    // ---------- trials ----------
    const litOf = (id) => Math.min(3, W().stOf(recOf(id)));
    function strip(pid) {
      const out = L.map((l) => ({ pid: l.pid, field: l.p.pack, topic: l.p.topic, lit: litOf(l.pid), now: l.pid === pid ? 1 : 0 }));
      for (const a of again) if (!a.own) out.push({ pid: a.pid, field: a.p.pack, topic: a.p.topic, lit: litOf(a.pid), now: a.pid === pid ? 1 : 0 });
      if (pid && !out.some((x) => x.now)) { const p = P(pid); out.push({ pid, field: p.pack, topic: p.topic, lit: litOf(pid), now: 1 }); }
      return out;
    }
    function frameOf(p) {
      const f = { listener: null, speaker: p.who || null, place: p.place || null, cue: p.cue || null };
      if (p.piece) {
        const pc = ix.pieces.find((x) => x.id === p.piece.id);
        f.piece = { id: p.piece.id, title: pc ? pc.title : '', by: pc ? pc.by : '', line: p.piece.line, n: p.piece.n, recital: p.kind === 'recital', from: p.piece.from, to: p.piece.to };
        if (pc && p.kind === 'piece' && p.piece.line > 0) f.prev = pc.lines[p.piece.line - 1].text;
      }
      return f;
    }
    // the coaching of the first rehearsal, and once each for a player of v2.0 whose first rehearsal is an ordinary round
    const coach = (code) => { if (!(tutorial || (reh === 0 && veteran) || code === 'quick' || code === 'pocket')) return null; const k = 'tut:' + code; if (w.habits.indexOf(k) >= 0) return null; w.habits.push(k); return code; };
    const line = (p, step, x) => Object.assign({ ex: 'wfw', key: p.id + '#vb', pid: p.id, track: p.track, lang: p.lang, step, strip: strip(p.id), tut: null, frame: frameOf(p) }, x || {});
    const plain = (step, x) => Object.assign({ ex: 'wfw', fmt: 'study', key: 'wfw/~', track: 'wfw', step, strip: strip(null), tut: null }, x || {});
    const card = (p, heavy) => ({ pid: p.id, field: p.pack, name: (ix.packs[p.pack] || {}).name || p.topic, topic: p.topic, words: p.nWords, marks: p.marks, heavy: !!heavy });
    const gapS = (id, now) => { const r = recOf(id); return r && r.lastExp != null ? Math.max(0, Math.round((now - r.lastExp) / 1000)) : null; };
    function tell(p, step, ask, now, x) {
      if (ask === 'own' && plat() === 'type' && way(p.lang) === 'letters') ask = 'type';
      return line(p, step, Object.assign({ fmt: 'wfw', ask: TYPED[step] || part === 'hear' ? 'type' : ask, gap: gapS(p.id, now), by: (recOf(p.id) || {}).by || 'read', audio: clipOf(p), play: part === 'hear' && has(clipOf(p)), lastFirst: false }, x || {}));
    }
    const lineOf = (id) => L.find((l) => l.pid === id) || null;

    // ---------- new lines ----------
    const targetOf = (lang, by) => Z().target(st, Z().keyOf(lang, by === 'heard' && part === 'hear' ? 'type' : way(lang), by));
    const heardCap = (lang) => targetOf(lang, 'heard').L;
    // English and Japanese take turns; the first rehearsal keeps to one language, English when it is on
    function langFor(k) { if (langs.length < 2 || tutorial) return langs[0] || null; return langs[(reh + k) % 2]; }
    // a change for a week when his line stands still (src/engine/wfw-plateau.js), said above the first step
    if (!tutorial && !welcome && langs.length && M.wfwPlateau) { const e = M.wfwPlateau.check(st, now0, { lang: langs[0], way: way(langs[0]), content: C, set }); if (e) { events.push(e); note = { label: e.label + '.', reason: e.reason }; } }
    const plat = () => (w.pl && w.pl.until && now0 < w.pl.until ? w.pl.act : null);
    // How the next line comes: read, or heard up to the size he carries by ear. { by, drawn, aim, L }
    function wayIn(lang, k) {
      const read = targetOf(lang, 'read'), ear = targetOf(lang, 'heard'), can = clipsAny() || lang === 'ja';
      if (part === 'hear' && can) return { by: 'heard', aim: ear.aim, L: ear.L };
      const mode = reh < 2 ? 'read' : set.by[lang];
      if (mode === 'heard' && can) return { by: 'heard', aim: ear.aim, L: ear.L };
      // mixed: every other line is drawn between reading and hearing at a size he can hear (every line once his ear is as good)
      if (mode === 'mixed' && can && (ear.L > read.L - 1.5 || flip('mix/' + reh, k, 2))) return { by: 'mixed', aim: Math.min(read.aim, ear.L), L: Math.min(read.L, ear.L) };
      return { by: 'read', aim: plat() === 'smaller' ? read.aim - 2 : read.aim, L: read.L };
    }
    // A new line: { p, heavy, by, byDrawn, piece } or a pair for the cards { a, b, heavy }
    // lim: milliseconds until a first recall is due; a heavy line's two looks must fit in front of it
    function nextNew(now, lim) {
      const re = relook.shift();
      if (re) return { p: re.p, heavy: re.r.cr === 'h', by: re.r.by, again: true };
      const k = newN, out = L.map((l) => l.p).concat(again.map((a) => a.p), Array.from(doneToday).slice(-6).map(P)).filter(Boolean);
      if (weekId && !out.some((q) => M.wfwPacks.alike(q, P(weekId)))) {
        const p = P(weekId); weekId = null; note = note || { label: 'The line of the week.', reason: 'Everyone who takes it gets the same one.' };
        return { p, heavy: p.size > targetOf(p.lang, 'read').aim + PK().params.span, by: 'read', week: true };
      }
      // a line of the Piece in progress: the last new line of every other round when he started it himself or the round holds
      // three, of every fourth otherwise (the second new line is the one the two courses are compared on)
      const since = reh - (typeof w.pr === 'number' ? w.pr : -9);
      // a held-out line is compared with the lines met beside it: at least one of its kind, and never the only new line
      const out1 = L.some((l) => l.cr === 'o'), alone = out1 && !L.some((l) => (l.cr === 'm' || l.cr === 'l') && l.p.kind !== 'piece'), noHold = reh < params.holdFrom || brief || quota < 2 || out1;
      if (!tutorial && !alone && langs.indexOf('en') >= 0 && k === quota - 1 && since >= 2) {
        const x = PK().pieceLine(st, C, w, now, tz), p = x && (since >= 4 || quota > 2 || (x.mine && quota > 1)) ? x.p : null;
        const ear = part === 'hear' && !!p && has(clipOf(p));
        if (p && (part !== 'hear' || ear) && !out.some((q) => M.wfwPacks.alike(q, p))) { w.pr = reh; return { p, heavy: p.size > targetOf('en', 'read').L + 3, by: ear ? 'heard' : 'read', piece: true }; }
      }
      const lang = langFor(k);
      if (!lang) return null;
      for (const lg of [lang].concat(langs.filter((x) => x !== lang))) {
        const wi = wayIn(lg, k), seed = M.rng.make('pick/' + me + '/' + today + '/' + W().records(st).length + '/' + lg);
        const skip = (p) => offered.has(p.id) || (noHold && lg === 'en' && W().isHeld(me, p.id)) || (tutorial && (lg === 'ja' ? p.size < 4 || p.size > 8 : k === 1 ? p.nWords < 10 || p.nWords > 12 : p.nWords < 8 || p.nWords > 10));
        const one = tutorial || reh === 0 || set.cards === 'auto', heavy = !one && !alone && pairN > 0 && seed.next() < params.heavyEvery && !(lim < params.est.cards + 1.8 * est({ nWords: wi.L * 0.85 + 5, hard: [], lang: lg }, 'look'));
        const x = PK().pair(st, C, { lang: lg, aim: tutorial ? (lg === 'ja' ? Z().params.start.ja : 10) : wi.aim, L: wi.L, away: out, set: plat() === 'field' && w.pl.field ? Object.assign({}, set, { fields: Object.assign({}, set.fields, { [lg]: [w.pl.field] }) }) : set, known, rng: seed.fork('l'), heavy, one, skip, want: wi.by === 'read' ? null : (p) => has(clipOf(p)) && (part === 'hear' || Math.abs(p.size - wi.aim) <= 5), not: tutorial ? new Set(out.map((p) => p.pack)) : null });
        if (!x.a) continue;
        sayUsed(lg, wi.L, now);
        if (!x.b) return { p: x.a, heavy: !tutorial && x.a.size > wi.L + 3.5, by: wi.by, aim: wi.aim };
        return { a: x.a, b: x.b, heavy: x.heavy, by: wi.by, aim: wi.aim };
      }
      return null;
    }
    function sayUsed(lang, size, now) {
      w.used = w.used || {};
      for (const id of PK().usedFields(st, C, lang, set, size)) if (!w.used[id]) { w.used[id] = now; events.push({ kind: 'fieldUsed', field: id, name: ix.packs[id].name }); if (!note) note = { label: ix.packs[id].name + ' is used up at your length.', reason: 'Lines come from your other fields and their neighbours for now.' }; }
    }
    // The look at a line: its record is made here, with its course
    function lookAt(x, now) {
      const p = x.p, r0 = recOf(p.id);
      let by = x.by, drawn = false;
      const clip = clipOf(p);
      if (by === 'mixed') { by = p.size <= heardCap(p.lang) + 1.5 && has(clip) && flip('by', p.id, 2) ? 'heard' : 'read'; drawn = p.size <= heardCap(p.lang) + 1.5 && has(clip); }
      if (by === 'heard' && !has(clip)) by = 'read';
      let r = r0;
      if (!r) {
        const held = !tutorial && !x.heavy && !x.piece && !x.week && reh >= params.holdFrom && p.lang === 'en' && !brief && quota > 1 && !L.some((l) => l.cr === 'o') && W().isHeld(me, p.id);
        // a line that comes too late for both recalls with five minutes in between gets the last call only, and no draw
        const late = !split && newN >= 1 && left0 < est(p, 'look') + 55000 + cost(p, 'own') + params.fiveMin + est(p, 'quick') + params.est.pocket;
        const second = newN >= 1 && !late && reh >= params.drawFrom && !x.heavy && !x.piece && !x.week && !held && !brief && plat() !== 'smaller';
        const cr = tutorial ? 'f' : held ? 'o' : x.heavy ? 'h' : second ? (flip('course', p.id, 2) ? 'm' : 'l') : late || (!split && total < 4 * MIN) || (plat() === 'smaller' && newN >= 1) ? 'l' : 'm';
        r = W().newLine(st, p, now, { tz, cr, drawn: second, by, byDrawn: drawn, hold: held, warm: reh < params.warm });
      } else if (r.ho && !r.ho.done) r.ho.met = now;
      // two looks for a heavy line, for one above the size looked for (nothing nearer was left), and while short lines slip
      const heavy = r.cr === 'h', twice = heavy || plat() === 'look2' || lowest(p.lang) || (!tutorial && x.aim > 0 && p.size > x.aim + PK().params.span);
      L.push({ pid: p.id, p, cr: r.cr, exp: now, ev, first: false, last: false, right: false, miss: 0, tells: 0, heavy, by, at: now, looking: true });
      newN++;
      const f = frameOf(p), n = L.length, tut = tutorial ? coach('look' + Math.min(3, n)) : coach('look1');
      let habit = null;
      if (!tut && reh >= 1 && reh <= HABITS.length && !w.habits.some((h) => h === HABITS[reh - 1])) { habit = HABITS[reh - 1]; w.habits.push(habit); }
      const gloss = p.lang === 'ja' ? (PK().jaGloss(p, C, known) || p.gloss || []).slice(0, 3) : [];
      return line(p, 'look', { fmt: 'study', by, looks: twice ? 2 : 1, habit, gist: !!p.gist && p.marks >= 3, gloss, audio: clip, prev: f.prev || null, tut });
    }
    // Still missing at the smallest size: a second look (and the app says so once)
    function lowest(lang) {
      const x = Z().read(st, Z().keyOf(lang, way(lang)));
      const low = x.n >= 4 && x.L <= (lang === 'ja' ? 3.6 : 5.6);
      if (low && !w.low) { w.low = now0; note = note || { label: 'Two looks for now.', reason: 'Short lines still slip, and a second look helps them stay.' }; }
      if (!low && w.low && x.L > 6.5) delete w.low;
      return low;
    }

    // ---------- what waits ----------
    // lines that owe a first recall; in the closing part of a split round the last call is it
    const owedFirst = () => (phase === 'b' ? [] : L.filter((l) => !l.first && !l.looking && l.cr !== 'l').sort((a, b) => a.exp - b.exp));
    const hasLast = () => phase !== 'a';
    const needLast = (l) => !l.last && !l.looking && l.cr !== 'o' && l.tells < params.recallsADay && !(brief && l.first && l.right);
    const lastAsk = (l) => (l.first && l.right && (tutorial || flip('full/' + today, l.pid, 4) !== 0) ? 'quick' : 'own');
    const pocketOk = () => !pocketed && !w.pocket && w.pkd !== today && L.filter((l) => l.cr !== 'o' && !l.looking).length >= 2;
    // milliseconds the end of this part still needs
    function endMs() {
      let s = owedFirst().reduce((a, l) => a + cost(l.p, 'own'), 0);
      if (hasLast()) s += L.filter(needLast).reduce((a, l) => a + (owedFirst().indexOf(l) >= 0 ? cost(l.p, 'quick') : cost(l.p, lastAsk(l))), 0) + (pocketOk() ? params.est.pocket : 0);
      return s;
    }
    const other = (x) => ev > x.ev; // at least one other event since it was last on screen

    // ---------- the steps ----------
    function first1(l, now, tut) { return tell(l.p, l.cr === 'o' ? 'held' : 'minute', 'own', now, { tut: tut || null }); }
    function back1(a, now) { return tell(a.p, 'again', 'own', now); }
    function last1(l, now, tut) {
      const lf = !lastCall; lastCall = true;
      const ask = lastAsk(l);
      return tell(l.p, 'last', ask, now, { lastFirst: lf, tut: tut || (lf ? coach('last') : ask === 'quick' ? coach('quick') : null) });
    }
    // The order of the last call: lines that have waited four minutes, the longest wait first; then the shortest wait first,
    // so that the ones close to their five minutes still get there. any: a line that was only just read, when nothing else is
    // left: its one recall of the day comes in any case
    function nextLast(now, any) {
      if (heard) return null;
      const all = L.filter(needLast).sort((a, b) => a.exp - b.exp).filter(other), l = all.filter((x) => now - x.exp >= (x.first && !x.right ? params.missGap : params.early) * 1000);
      if (!l.length) return (any && all.find((x) => !x.first)) || null;
      return now - l[0].exp < params.fiveMin ? l[l.length - 1] : l[0];
    }
    // An older line for now: the most pressing one that fits; quick checks between typed ones
    function pickOlder(now, limMs, f0g) {
      const fits = olderList(now).filter((x) => x.s <= limMs), some = fits.filter((x) => !x.typed || typedN < typedCap || x.pri > 1.4), list = some.length ? some : fits;
      if (!list.length) return null;
      const free = typedRow && list.some((x) => !x.typed) ? list.filter((x) => !x.typed) : list;
      const score = (x) => x.pri - (f0g != null ? Math.abs(f0g + x.s / 1000 - 62) / 60 : 0);
      if (welcome && !stats.n) return free.slice().sort((a, b) => (b.R == null ? 0 : b.R) - (a.R == null ? 0 : a.R))[0];
      return free.slice().sort((a, b) => score(b) - score(a))[0];
    }
    function olderTrial(x, now) {
      doneToday.add(x.p.id); if (x.typed) typedN++;
      if (x.recital) {
        if (!recOf(x.p.id)) W().newRec(st, x.p.id, now);
        return line(x.p, x.step, { fmt: 'wfw', v1: true, recital: true, fresh: !x.r, cue: x.step === 'cold' ? 4 : 3, ask: x.ask, force: x.ask === 'type' ? 'type' : null, gap: gapS(x.p.id, now), audio: null, play: false, lastFirst: false, strip: [], softCapMs: W().softCapMs(x.p) });
      }
      return tell(x.p, x.step, x.ask, now);
    }
    // Spot the original: only a line told back in this round (it shows close rewordings, which would harm one that still waits)
    function spotTrial() {
      if (spots || tutorial) return null;
      const pool = trips.filter((t) => t.right && !lineOf(t.pid) && t.ev < ev).map((t) => P(t.pid)).filter((p) => p && p.lang === 'en' && p.kind !== 'recital' && W().spotSets(p));
      for (const p of pool) { const ls = W().lureSet(p, rng.fork('spot' + p.id)); if (ls) { spots++; return { ex: 'wfw-spot', fmt: 'spot', key: p.id + '#vb', pid: p.id, step: 'spot', options: ls.options, answerIdx: ls.answerIdx, pivot: ls.pivot, frame: Object.assign(frameOf(p), { listener: p.who || null }) }; } }
      return null;
    }
    function knockTrial() {
      const all = (C && C.wfwKnocks) || [];
      if (knocks >= params.knocks || tutorial || !all.length) return null;
      const seen = Array.isArray(w.kn) ? w.kn : [], free = all.map((x, i) => i).filter((i) => seen.indexOf(i) < 0 && !usedKnocks.has(i)), i = free.length ? free[rng.int(free.length)] : rng.int(all.length), f = String(all[i]).split('|');
      if (f.length < 5) return null;
      knocks++; usedKnocks.add(i); w.kn = seen.concat([i]).slice(-Math.max(1, all.length - 5));
      const opts = rng.fork('knock' + i).shuffle([f[2], f[3], f[4]]);
      return plain('knock', { q: { who: f[0], text: f[1], options: opts, answer: opts.indexOf(f[2]) } });
    }
    // Overheard lines (v2.0): the ask days later in the middle of a round, the moment to listen after the last call
    function askTrial(now) {
      const OV = M.wfwOver; if (!OV || asks || tutorial || welcome || stats.n < 2) return null;
      const p = OV.nextAsk(w, ix, now); if (!p) return null;
      asks++;
      const ov = OV.store(w);
      return { ex: 'wfw-over', fmt: 'wfw', key: p.id, pid: p.id, passage: p, track: 'wfw', lang: 'en', step: 'ask', cue: 4, force: 'type', ago: Math.max(1, Math.round((now - ov.h[p.id]) / DAY)), first: !ov.toldAsk, audio: clipOf(p), frame: { speaker: p.who, place: p.place, cue: p.cue, listener: null } };
    }
    function hearTrial(now) {
      const OV = M.wfwOver; if (!OV || heard || tutorial || welcome || !langs.length || langs.indexOf('en') < 0) return null;
      const p = OV.nextHear(w, ix, now, W().records(st).length), clip = p && clipOf(p); if (!p || !has(clip)) return null;
      heard = true;
      return { ex: 'wfw-over', fmt: 'study', key: p.id, pid: p.id, passage: p, track: 'wfw', lang: 'en', step: 'hear', audio: clip, first: !OV.store(w).told, frame: { speaker: p.who, place: p.place, cue: p.cue, listener: null }, skipFeedback: true };
    }
    function pocketTrial() {
      if (!pocketOk()) return null;
      pocketed = true;
      // the two that need it most: told back at the last call or not, never a held-out line
      const l = L.filter((x) => x.cr !== 'o' && !x.looking && x.p.kind !== 'piece'); if (l.length < 2) return null;
      const two = l.slice().sort((a, b) => (a.right ? 1 : 0) - (b.right ? 1 : 0) || b.p.size - a.p.size).slice(0, 2).sort((a, b) => a.at - b.at);
      return plain('pocket', { options: two.map((x) => ({ pid: x.pid, field: x.p.pack, topic: x.p.topic, words: x.p.nWords })), tut: coach('pocket') });
    }
    function setupTrial() {
      if (set.asked.fields || !w.reh || langs.indexOf('en') < 0) return null;
      set = W().setAsked(st, 'fields', w.at || now0);
      return plain('setup', { q: 'fields', fields: W().fieldsOf(st, 'en', C).map((f) => ({ id: f.id, name: f.name, blurb: f.blurb, marks: f.marks, sample: f.sample })) });
    }
    const soundTrial = () => { soundTodo = false; return plain('setup', { q: 'sound' }); };
    function openTrial(now) {
      openTodo = false; typedN++;
      const pk = w.pocket, p = pk && P(pk.id); if (!p) return null;
      doneToday.add(p.id);
      return tell(p, 'open', 'type', now, { call: pk.call || null, days: Math.max(1, day(now) - day(pk.at)) });
    }
    // a new line: its two cards first (the look follows them), or the look at once
    function newTrial(now, lim) {
      const x = nextNew(now, lim);
      if (!x) return null;
      if (x.a) { offered.add(x.a.id); offered.add(x.b.id); pairN++; const flipIt = flip('side', x.a.id, 2); const c = [card(x.a, false), card(x.b, x.heavy)]; const t = plain('cards', { lang: x.a.lang, cards: flipIt ? [c[1], c[0]] : c }); pairNow = x; return t; }
      return lookAt(x, now);
    }

    // The first rehearsal: look, look, tell, tell, look, then all three once more. Under three minutes of steps.
    function tutorialStep(now) {
      const l = L.filter((x) => x.cr === 'f' && !x.looking), a = l[0], b = l[1], c = l[2];
      if (!b) return newTrial(now) || rest(now);
      const soon = !a.first && now - a.exp < params.tutGap * 1000 && !c;
      if (!a.first && !soon && other(a)) return first1(a, now, coach('tell1'));
      if (!a.first && soon) { const t = newTrial(now); if (t) return t; }
      if (!a.first) return first1(a, now, coach('tell1'));
      if (!b.first) return first1(b, now, coach('tell2'));
      if (!c) { const t = newTrial(now); if (t) return t; }
      if (!a.last && other(a)) { lastCall = true; return tell(a.p, 'last', 'own', now, { lastFirst: true, tut: coach('last') }); }
      if (!b.last && other(b)) return last1(b, now);
      if (c && !c.first && other(c)) return first1(c, now, coach('tell3'));
      return rest(now);
    }
    function rest(now) { return pocketTrial() || setupTrial(); }

    function decide(now, ms) {
      if (day(now) !== today && now - (w.at || now0) > 4 * 3600000) { today = day(now); again.length = 0; doneToday.clear(); restore(now); } // left open overnight: a new day
      left0 = budget - ms;
      if (forced) { const x = forced; forced = null; const t = lookAt(x, now); if (t) return t; }
      if (tutorial) return tutorialStep(now);
      const left = left0, fs = owedFirst(), f0 = fs[0] || null, g = f0 ? (now - f0.exp) / 1000 : 0, can = !!f0 && other(f0);
      if (phase !== 'b') {
        if (soundTodo) return soundTrial();
        if (openTodo) { const t = openTrial(now); if (t) return t; }
      }
      if (can && g >= params.ripe) return first1(f0, now, coach('tell1'));
      if (lastCall) for (let i = again.length - 1; i >= 0; i--) if (again[i].own) again.splice(i, 1); // the last call is their second chance
      const back = (a) => other(a) && (now - a.at >= params.againGap * 1000 || ev - a.ev >= params.againMax), ag = again.filter(back)[0] || null; // after one to three others
      if (ag && ev - ag.ev >= params.againMax && left > -20000) return back1(ag, now);
      const room = left - endMs() - again.reduce((s, a) => s + cost(a.p, 'own'), 0), lim = f0 ? Math.max(0, params.late - g) * 1000 : Infinity;
      if (room > 0) for (const f of fillers(now, lim, room, f0 ? g : null)) {
        if (can && g >= params.early && g + f.s / 1000 > params.ripe + 27) break; // its minute comes first
        const t = f.make(); if (t) return t;
      }
      if (can && g >= params.early) return first1(f0, now, coach('tell1'));
      if (ag && left > -20000) return back1(ag, now);
      if (f0 && !(can && g >= params.early)) { // nothing planned fits before its first minute: something short, and never the same line again at once
        const s = pickOlder(now, Math.max(16000, lim), g), t = (s && left > -10000 ? olderTrial(s, now) : null) || spotTrial() || knockTrial() || (phase !== 'b' && fs.length < 3 && left > 0 && newN < quota + 1 ? newTrial(now) : null);
        if (t) return t;
      }
      if (can) return first1(f0, now, coach('tell1'));
      if (hasLast()) {
        const l = nextLast(now); if (l && left > (l.first ? -30000 : -55000)) return last1(l, now);
        const x = again.filter((a) => back(a) && !a.own)[0]; if (x && left > 0) return back1(x, now);
        if (left > -45000) { const t = pocketTrial(); if (t) return t; }
        const z = left > -55000 ? nextLast(now, true) : null; if (z) return (z.first ? null : spotTrial() || knockTrial()) || last1(z, now);
        if (left > -20000 && !L.some((x) => needLast(x) && !x.right)) { const t = hearTrial(now); if (t) return t; } // after it no line is asked
        return setupTrial();
      }
      return null;
    }
    // What can fill the time now, best first: [{ s: milliseconds it takes, make() → trial or null }]
    function fillers(now, lim, room, g) {
      const out = [], older = pickOlder(now, Math.min(lim, room + 12000), g), open = owedFirst().length;
      const k = { nWords: Math.max(4, targetOf(langFor(newN) || 'en', 'read').aim * 0.85), hard: { length: 4 }, lang: 'en' }, lookS = params.est.cards + est(k, 'look');
      const chain = lookS + est(k, way('en')) + (hasLast() ? est(k, 'quick') : 0), looks = phase !== 'b' && langs.length > 0 && (lookS <= lim || !open);
      // after the first new line, older lines keep the time they need (when answers take longer, a new line gives way)
      const kept = newN ? Math.min(olderList(now).reduce((a, x) => a + x.s, 0), Math.max(0, olderCap - olderMs)) : 0;
      const old = older ? { s: older.s, make: () => olderTrial(older, now) } : null, isNew = { s: lookS, make: () => newTrial(now, lim) };
      const fits = lookS + params.early * 1000 + est(k, way('en')) <= left0 + 15000; // its look, its wait and its recall
      if (looks && fits && newN < quota && open <= (older ? 1 : 2) && chain <= room - kept + 15000) out.push(isNew);
      if (old && !(olderMs >= olderCap && newN < quota)) out.push(old);
      if (params.est.ask <= Math.min(lim, room)) out.push({ s: params.est.ask, make: () => askTrial(now) });
      if (old && out.indexOf(old) < 0) out.push(old);
      if (params.est.spot <= Math.min(lim, room)) out.push({ s: params.est.spot, make: spotTrial });
      return out;
    }

    function next(now, ms) {
      if (ended && phase !== 'a') return null;
      now = typeof now === 'number' ? now : now0; ms = ms == null ? 0 : ms;
      w = W().prof2(st); set = W().setOf(st);
      const t = decide(now, ms);
      if (!t) { ended = true; if (!dry) cur = null; keepLast(now); return null; }
      if (note && t.ex === 'wfw') { t.note = note; if (note.lang && !t.lang) t.lang = note.lang; note = null; }
      if (welcome && !issued.length) t.note = t.note || { label: 'Welcome back.', reason: 'First a line you most likely still have.', undo: null };
      const e = { t, at: now, pair: pairNow, done: false }; pairNow = null;
      issued.push(e);
      if (!dry) cur = { t, e, from: now, back: (m, at) => backWord(t, m, ms + Math.max(0, (at || now) - now)) };
      return t;
    }
    // When a line comes back, for its feedback: in a moment, later today, or by its station (null)
    function backWord(t, m, ms) {
      const l = lineOf(t.pid), left = budget - ms, tells = l ? l.tells + 1 : 1;
      if (!m.right) return t.step !== 'held' && !tutorial && tells < params.recallsADay && left > cost(P(t.pid), 'own') + 30000 && (!l || !l.last) && t.step !== 'last' ? 'soon' : l && !l.last && t.step !== 'last' && t.step !== 'held' ? 'later today' : 'tomorrow';
      return l && l.cr !== 'o' && !l.last && t.step !== 'last' && !brief ? 'later today' : null;
    }

    // ---------- what happened ----------
    function record(res) {
      const e = issued.find((x) => x.t.id === res.id) || issued.find((x) => !x.done), t = e && e.t;
      if (!e || e.done) return null;
      e.done = true;
      w = W().prof2(st);
      const u = t.out || {}, at = typeof res.at === 'number' ? res.at : e.at, sc = r1(Math.max(0, (at - e.at) / 1000)), r = t.pid && t.ex !== 'wfw-over' ? recOf(t.pid) : null;
      const real = t.step === 'look' || t.fmt === 'wfw' || t.step === 'knock' || t.step === 'spot' || t.step === 'hear';
      if (real) ev++;
      w.at = at; w.upd = Math.max(w.upd || 0, at);
      if (t.ex === 'wfw-over') {
        if (t.step === 'hear' && u.heard) M.wfwOver.heard(w, t.pid, at);
        if (t.step === 'ask') { typedRow = true; olderMs += sc * 1000; if (u.first) M.wfwOver.asked(w, t.pid, at, u.idk ? 0 : u.first.share, u.first.mk, u.first.mo); }
        return null;
      }
      if (t.ex === 'wfw-spot') { if (r) { r.spot = r.spot || [0, 0]; r.spot[0]++; if (res.correct) r.spot[1]++; r.lastExp = at; r.upd = at; } typedRow = false; return null; }
      if (t.step === 'cards') {
        const x = e.pair, b = u.pick === x.b.id; forced = { p: b ? x.b : x.a, heavy: b && x.heavy, by: x.by, aim: x.aim };
        if (u.auto) set = W().setCards(st, 'auto', at);
        return null;
      }
      if (t.step === 'knock') { typedRow = false; return null; }
      if (t.step === 'pocket') { w.pkd = today; if (u.pid && recOf(u.pid)) { w.pocket = { id: u.pid, at, call: u.call || null }; recOf(u.pid).out = 'pocket'; } return null; }
      if (t.step === 'setup') {
        if (t.q === 'fields' && Array.isArray(u.fields)) W().setFields(st, 'en', u.fields.filter((id) => ix.packs[id]), at);
        if (t.q === 'sound') for (const lg of ['en', 'ja']) if (set.by[lg] === 'read') W().setBy(st, lg, u.sound ? 'mixed' : 'read', at);
        W().setAsked(st, t.q, at); set = W().setOf(st);
        return null;
      }
      if (t.step === 'look') return looked(t, u, res, at, sc, r);
      return told(t, u, res, at, sc, r, e.at);
    }
    function looked(t, u, res, at, sc, r) {
      const l = lineOf(t.pid), by = u.by === 'heard' || u.by === 'read' ? u.by : t.by;
      W().looked(st, t.pid, { at, by, sec: sc, knew: !!u.knew, again: u.again || 0, looks: t.looks });
      res.x = { st: 'look', by, sc, lg: t.lang, sz: r ? r.sz : null, cr: r ? r.cr : null, n: r ? r.lk || 1 : 1 };
      typedRow = false;
      if (l) { l.looking = false; l.exp = at; l.ev = ev; l.by = by; if (u.knew) { L = L.filter((x) => x !== l); newN--; } }
      keepLast(at);
      if (!u.knew && by === 'read' && !(t.looks > 1)) learnPace(P(t.pid), 'look', sc);
      // two lines in a row read instead of heard: the setting follows, with a way back
      if (t.by === 'heard') {
        readInstead = u.toRead ? readInstead + 1 : 0; w.ri = readInstead;
        if (readInstead >= 2 && part !== 'hear') { const was = set.by[t.lang]; set = W().setBy(st, t.lang, 'read', at); w.ri = readInstead = 0; note = { label: 'Lines come to read now.', reason: 'You read the last two instead of hearing them.', undo: 'by', back: was === 'read' ? 'mixed' : was, lang: t.lang }; }
      }
      return null;
    }
    const VERBATIM = { minute: 1, held: 1 };
    function told(t, u, res, at, sc, r, from) {
      const p = P(t.pid) || t.passage, f = u.first || {}, mode = u.mode || 'type', l = lineOf(t.pid), S = r && r.vb && typeof r.vb.S === 'number' ? Math.round(r.vb.S * 100) / 100 : null;
      typedRow = mode === 'type' && way(p.lang) !== 'type';
      if (t.recital) { // a Piece said in one go keeps v2.0's rules
        res.x = { st: t.step, md: mode, cu: t.cue, ok: u.right ? 1 : 0, sh: Math.round(100 * share(u, f, p)), of: f.total || p.toks.length, sc, lg: t.lang, S };
        const a = W().apply(st, t.pid, { v1: true, at, tz, step: t.step, mode, cue: 4, share: share(u, f, p), exact: f.exact, total: f.total, extra: f.extra || 0, hints: (u.prompts || []).length, sugg: !!u.sugg, idk: !!u.idk, exposed: false, ctx: t.step + '/' + ((r && r.cold) || []).length });
        olderMs += sc * 1000; tally(t, p, a && a.known ? 6 : 3, !!u.right, !!(a && a.known), mode);
        if (a && a.known) knownCold(t, p, at);
        return a && a.known ? { event: { kind: 'known', id: t.pid } } : null;
      }
      if (!r) return null;
      if (!counted) { counted = true; w.reh = reh + 1; }
      const sh = share(u, f, p), prompts = Array.isArray(u.prompts) ? u.prompts : [], bestB = W().bestOf(r, tz);
      const m = W().applyLine(st, t.pid, { at, from, tz, step: t.step, mode, right: !!u.right, prompts, sugg: !!u.sugg, idk: !!u.idk, slips: u.slips, share: sh, exact: f.exact, total: f.total, sec: sc });
      if (t.step === 'open') w.pocket = null;
      res.x = row(t, u, p, { ok: m.right, gap: t.gap, sec: sc, by: r.by, cr: r.cr, sz: r.sz, S });
      learnPace(p, mode, sc);
      // his line: the first recall of a line at his size, one look, about a minute later
      if (VERBATIM[t.step] && l && !l.first && (r.cr === 'm' || r.cr === 'f' || r.cr === 'o') && r.lk === 1 && !r.ag && p.kind !== 'piece' && t.gap >= (r.cr === 'f' ? Z().params.gapFirst : Z().params.gap[0]) && t.gap <= Z().params.gap[1] && !(t.looks > 1) && !r.two) hisLine(p, r, mode, m, sh, at);
      if (l) { l.tells++; l.exp = at; l.ev = ev; l.right = m.right; l.miss = m.right ? 0 : at; if (t.step === 'last') { l.last = true; l.first = true; } else l.first = true; }
      else olderMs += sc * 1000;
      const k = again.findIndex((a) => a.pid === t.pid); if (k >= 0) again.splice(k, 1);
      // a missed line comes back whole after one to three others (once; a line of today also has its last call)
      const tells = l ? l.tells : (r.h || []).filter((e) => day(e[0]) === today).length;
      if (!m.right && !tutorial && t.step !== 'again' && t.step !== 'held' && t.step !== 'held7' && tells < params.recallsADay && !(l && l.last)) again.push({ pid: t.pid, p, at, ev, own: !!l });
      tally(t, p, m.st, m.right, m.newBest, mode);
      if (m.newBest && m.right) reached(t, p, m, mode, bestB, at);
      if (m.known) { knownCold(t, p, at); return { event: { kind: 'known', id: t.pid } }; }
      return null;
    }
    function tally(t, p, station, right, best, mode) {
      stats.n++; if (right) { stats.ok++; if (t.gap >= 3600 * 4) stats.back++; }
      const x = { pid: t.pid, field: p.pack, topic: p.topic, words: p.nWords, station, best: !!best, right: !!right, mode, ev }, k = trips.findIndex((y) => y.pid === t.pid);
      if (k >= 0) trips[k] = Object.assign(x, { best: x.best || trips[k].best }); else trips.push(x);
      keepLast(w.at);
    }
    function hisLine(p, r, mode, m, sh, at) {
      const key = Z().keyOf(p.lang, mode, r.by), e = Z().feed(st, key, [at, p.size, m.right ? 1 : 0, Math.round(sh * 100) / 100, p.toks.length, (p.hardToks || []).length]), x = w.size[key];
      if (e.n < Z().params.ready || r.by === 'heard') return;
      const words = Z().toWords(e.L, p.lang);
      if (typeof x.top !== 'number') { x.top = words; events.push({ kind: 'size', lang: p.lang, way: mode, words, from: null }); }
      else if (words > x.top) { events.push({ kind: 'size', lang: p.lang, way: mode, words, from: x.top }); x.top = words; }
    }
    // a line came back from farther than ever: bests per distance, the first of each, and the game's own event
    function reached(t, p, m, mode, before, at) {
      const code = W().codeOf(m.best);
      gameEvent({ type: 'vb-station', track: t.track, id: t.pid, station: m.best, from: before, words: p.nWords, marks: p.marks, way: mode });
      if (m.best < 3) return;
      if (!bests0[code]) events.push({ kind: 'first', code, words: p.nWords, pid: t.pid, topic: p.topic, field: p.pack });
      else if (p.nWords > bests0[code]) events.push({ kind: 'best', code, words: p.nWords, was: bests0[code], pid: t.pid, topic: p.topic, field: p.pack });
      for (const s of W().STATIONS) if (s.n >= 3 && s.n <= m.best && s.n !== 6 && p.nWords > (bests0[s.code] || 0)) bests0[s.code] = p.nWords;
    }
    function gameEvent(e) { if (!dry && M.game && typeof M.game.event === 'function') { try { M.game.event(e); } catch (x) { /* the game layer reports its own */ } } }
    function knownCold(t, p, at) {
      events.push({ kind: 'known', pid: t.pid, topic: p.topic, words: p.nWords, field: p.pack });
      gameEvent({ type: 'vb-cold', track: t.track, id: t.pid });
      if (!p.piece) return;
      const pc = ix.pieces.find((x) => x.id === p.piece.id), pr = pc && w.pieces[pc.id];
      const whole = p.kind === 'recital' ? p.piece.from === 0 && p.piece.to === p.piece.n : pc && pc.lines.every((l) => { const y = recOf(l.id); return y && y.known; });
      if (pr && !pr.known && whole) { pr.known = at; if (!pr.done) pr.done = at; gameEvent({ type: 'piece-known', track: 'wfw', id: pc.id }); events.push({ kind: 'known', pid: pc.id, piece: true, topic: pc.title, words: null, field: 'pieces' }); }
    }

    // ---------- the end ----------
    const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
    function eventLine(e) {
      if (e.kind === 'known') return (e.piece ? 'Known by heart: “' : 'Known cold: “') + e.topic + '”.';
      if (e.kind === 'size') return e.from == null ? 'Your line: about ' + e.words + ' words over a minute.' : 'Your line grew: about ' + e.words + ' words over a minute.';
      const far = { over: 'overnight', three: 'over three days', week: 'over a week', cold: 'cold', far: 'over three weeks' }[e.code];
      if (e.kind === 'first') return 'Your first line carried ' + far + ': ' + plural(e.words, 'word', 'words') + '.';
      if (e.kind === 'best') return 'Your longest line ' + far + ': ' + plural(e.words, 'word', 'words') + '.';
      if (e.kind === 'plateau') return e.label + ': ' + e.reason;
      if (e.kind === 'fieldUsed') return e.name + ' has no more lines at your length for now.';
      return null;
    }
    function summary() {
      const l = [];
      if (!stats.n && onlyRead().length) l.push(plural(onlyRead().length, 'line', 'lines') + ' read, not told back yet.');
      if (stats.n) l.push(plural(trips.length, 'line', 'lines') + ' told back, ' + stats.ok + ' of ' + plural(stats.n, 'try', 'tries') + ' word for word.');
      const order = { known: 0, first: 1, best: 2, size: 3, plateau: 4, fieldUsed: 5 };
      events.slice().sort((a, b) => order[a.kind] - order[b.kind]).forEach((e) => { const s = eventLine(e); if (s && l.length < 6 && l.indexOf(s) < 0) l.push(s); });
      return { title: 'Word for word', lines: l, n: stats.n, correct: stats.ok };
    }
    // (a dry run, src/engine/wfw-seg.js audio(), plays on a copy of the state and leaves no trace here or in the game)
    // Kept after every look and every recall, so that a round that is ended early shows its lines, too; the lines that were
    // only read stand at the end, without a station.
    const onlyRead = () => L.filter((l) => !l.looking && !l.tells);
    function keepLast(now) {
      if (dry) return;
      const told = trips.map((x) => { const y = Object.assign({}, x); delete y.ev; return y; }), read = onlyRead().map((l) => ({ pid: l.pid, field: l.p.pack, topic: l.p.topic, words: l.p.nWords, station: 0, best: false, right: null, mode: null }));
      lastRound = Object.assign({ sid, at: now, trips: told.concat(read), events: events.slice() }, summary());
    }

    return { next, record, summary,
      // the last call is the second chance of a line of today that was missed in the first part
      part(name, bMs) { if (name !== 'b' || phase !== 'a') return; phase = 'b'; budget = bMs; ended = false; for (let i = again.length - 1; i >= 0; i--) if (again[i].own) again.splice(i, 1); },
      // what the second part of a split round still needs: the last calls, the pocket and older lines (0: nothing)
      wants() {
        const l = L.filter(needLast), now = w.at || now0, older = olderList(now).reduce((s, x) => s + x.s, 0) + again.filter((a) => !a.own).reduce((s, a) => s + cost(a.p, 'own'), 0);
        if (tutorial || (!l.length && !older)) return 0;
        return l.reduce((s, x) => s + cost(x.p, lastAsk(x)), 0) + Math.min(older, split ? split.bMs : 0) + params.est.pocket + 10000;
      },
      // the first rehearsal is not cut by a short budget: it is the tutorial, and it ends by itself within about five minutes
      hold: () => tutorial && !ended,
      _s: { get L() { return L; }, again, quota, tutorial, reh, waitMs, olderCap, typedCap, ahead, life, rate, waiting: waiting0, events, trips, ix, welcome, est, cost, targetOf } };
  }
  const current = (pid) => (cur && cur.t.pid === pid && !cur.e.done ? { from: cur.from, back: cur.back } : null);
  M.wfwRound = Object.assign(M.wfwRound || {}, { params, create, row, weekLine: true, last: () => lastRound, current, clipOf, TYPED });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
