// One player on two devices, for the import of a backup (src/core/store-join.js): evenings played through the real session
// plan with the real content, each device with a store of its own over plain storage (so times and numbers are rounded as
// on a phone), then what a merge may not lose. Used by tests/sim/import.mjs (six weeks) and tests/unit/store-import.test.js
// (a small version). Classic script: loads after the manifest's core, engine and content files. The player's memory is
// one: what was learned on the old phone is known on the new one, where the app meets it as new.
(function (M) { 'use strict';
  const DAY = 86400000, HOUR = 3600000, MIN = 60000;
  function stored(init) { const s = storage(); for (const k in init) s.setItem(k, init[k]); return s; } // a saved storage dump
  function storage() {
    const m = new Map();
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); },
      key: (i) => Array.from(m.keys())[i] == null ? null : Array.from(m.keys())[i], get length() { return m.size; } };
  }
  // Exponential forgetting; a success after a real gap lengthens it, a miss shortens it.
  function person(seed) {
    const mem = {}, rng = M.rng.make('person/' + seed), start = (k) => 0.7 + 1.1 * (M.util.hash(k + '/' + seed) % 1000) / 1000;
    return {
      rng, mem,
      p: (k, now) => { const m = mem[k]; return m ? Math.pow(0.9, (now - m.last) / DAY / m.S) : 0; },
      learn(k, now, ok) {
        const m = mem[k];
        if (!m) { mem[k] = { S: start(k), last: now }; return; }
        const gap = (now - m.last) / DAY, r = Math.pow(0.9, gap / m.S);
        if (!ok) m.S = Math.max(0.3, m.S * 0.4); else if (gap > 0.3) m.S *= 2.4 + 4 * (1 - r);
        m.last = now;
      }
    };
  }
  // Answers to the untrained checks (their own scoring decides what they are worth).
  function check(t, rng) {
    switch (t.step) {
      case 'intro': return { exp: 3 };
      case 'n2-study': return { shown: t.seq.length, ms: 108000 };
      case 'n2-recall': return { r: t.order.map((i) => [i, rng.next() < 0.6 ? t.words[i].gloss : '', 3000]) };
      case 'n2-recog': return { r: t.items.map((it, k) => [k, it.answerIdx, 1500]) };
      case 'm1-learn': return { tr: t.pairs.map((p, i) => [i, 1, 1, 1600, i * 5000]) };
      case 'm1-test': return { r: t.items.map((it, k) => [k, it.answerIdx, 1500]) };
      case 'm2-run': return { r: t.ans.map((a, i) => [i, rng.next() < 0.7 ? a : 2, 900]) };
      case 'f1-base': return { r: t.pairs.map((p, i) => [i, p.same ? 0 : 1, 800]) };
      case 'f1-pm': return { r: t.pairs.map((p, i) => [i, p.same ? 0 : 1, 850]), taps: t.pairs.map((p, i) => (p.cue ? [i, 500] : null)).filter(Boolean) };
      case 'f1-retro': return { chosen: t.answerIdx };
      case 'f2-map': return { r: t.map.ask.map((o) => [o, t.map.cells[o], 1200]), fill: [] };
      case 'wr-read': return { ms: 40000, done: 1 };
      case 'wr-fill': return { r: t.sums.map((x, i) => [i, x.answerIdx, 900]) };
      case 'wr-recall': return { text: 'someone went somewhere', ms: 60000 };
      case 'sp-run': return { r: t.lines.map((l, i) => [i, i < 3 ? l.text : '', 3000]) };
      default: return {};
    }
  }
  // One answer: the result the plan records; exercises that report more get it on tr.out.
  function answer(who, C, tr, now) {
    const rng = who.rng, study = tr.fmt === 'study', key = typeof tr.key === 'string' ? tr.key : null;
    let ok = true, rt = study ? 2500 : 1100 + Math.floor(rng.next() * 900), took = study ? 3000 : 0;
    if (tr.ex === 'story' && tr.step === 'read') {
      const st = (C.stories || []).find((s) => s.id === tr.story);
      if (st) { tr.out = { seen: st.lines.length, done: true, pred: null, gl: 0, en: 0, mc: {} }; took = 60000; }
    } else if (tr.ex === 'probe' || (tr.pk && tr.part)) { tr.out = check(tr, rng); took = 20000; }
    else if (tr.ex === 'wfw' && study) { // the steps of a rehearsal that ask for no words (CONTRACTS-6 §4)
      tr.out = tr.step === 'cards' ? { pick: tr.cards[0].pid, auto: false } : tr.step === 'look' ? { ms: 14000, looks: tr.looks || 1, by: tr.by, again: 0, knew: false, toRead: false }
        : tr.step === 'setup' ? (tr.q === 'fields' ? { fields: [] } : { sound: false }) : tr.step === 'pocket' ? { pid: null, call: null } : { ok: true };
      took = tr.step === 'look' ? 14000 : 4000;
      if (tr.step === 'look') who.learn('vb/' + tr.pid, now, true);
    } else if (tr.ex === 'wfw' || (tr.ex === 'wfw-over' && tr.step === 'ask')) {
      const p = tr.passage || M.wfw.passage(C, tr.pid), n = p.toks.length, k = 'vb/' + tr.pid, m = who.mem[k], first = !m || now - m.last < HOUR;
      const each = first ? 0.93 : 1 - (1 - who.p(k, now)) * 0.6;
      let exact = 0;
      for (let i = 0; i < n; i++) if (rng.next() < Math.pow(each, first ? 1 : 0.35)) exact++;
      ok = exact === n; took = 25000;
      const out = { mode: tr.force || (tr.ask === 'quick' ? 'quick' : 'type'), cue: tr.cue, first: { share: exact / n, exact, total: n, extra: 0, mk: 1, mo: 2, ops: [] }, hints: 0, sugg: false, exposed: false, ctx: tr.frame && tr.frame.listener,
        right: ok, hard: { ok: 0, of: 0 }, prompts: [], idk: false, ms: 20000, pause: null, slips: [], repaired: [], marked: [], gistSeen: false };
      tr.out = tr.out || out;
      who.learn(k, now, exact / n >= 0.8);
    } else if (tr.ex === 'wfw-over') tr.out = { heard: true };
    else if (tr.ex === 'wfw-quick') { if (tr.step === 'line') tr.out = { share: 0.8, total: 6, exact: 5, mode: 'type' }; took = 12000; }
    else if (tr.ex === 'wfw-spot') { ok = rng.next() < 0.8; took = 12000; }
    else if (tr.step === 'tick' && tr.ideas) tr.out = { got: tr.ideas.map((x) => x.id) };
    else if (tr.fmt === 'recall' && tr.ideas) tr.out = { found: [], ticked: tr.ideas.map((x) => x.id) };
    else if (tr.fmt === 'self') tr.out = { self: 'yes' };
    else if (!study) {
      const base = key ? Math.max(who.p(key, now), 0.7 * who.p(key.replace(/#\w+$/, '#mean'), now), who.mem[key] && now - who.mem[key].last < 20 * MIN ? 0.95 : 0) : 0.8, m = /^choice(\d)/.exec(tr.fmt || '');
      ok = rng.next() < base + (1 - base) / (m ? +m[1] : 20);
      rt = Math.round(1000 + 1500 * (1 - base) + rng.next() * 700);
    }
    if (key && tr.ex !== 'wfw') who.learn(key, now, ok);
    if (study && tr.ex === 'meet') took = 5000;
    return { id: tr.id, key: tr.key, correct: ok, near: false, diag: null, rtMs: study ? null : rt, hint: false, ctxId: tr.ctx ? tr.ctx.id : null, at: now + Math.max(rt, took) };
  }
  // A device: its own storage and store, a clock of its own.
  function device(name, storage_, clock, o) {
    const dev = { name, storage: storage_ || storage(), clock: clock || { t: 0 } };
    dev.store = M.store.create(Object.assign({ storage: dev.storage, session: null, version: '0.2.0', listen: false, tab: name, now: () => dev.clock.t }, o || {}));
    if (!storage_) dev.store.state.profile.id = 'install-' + name; // a fixed id: the same arms and checks in every run
    return dev;
  }
  // One session of `minutes` at time t, with what the app does after a session (runner.js), then a save.
  function evening(dev, who, C, t, o) {
    o = Object.assign({ minutes: 10, mode: 'guided' }, o || {});
    const st = dev.store.state, plan = M.plan.create(st, C, t, M.rng.make(dev.name + '/' + t), { minutes: o.minutes, mode: o.mode, tz: 0 });
    let now = t, n = 0, ok = 0;
    dev.clock.t = t;
    for (let tr, i = 0; i < 1200 && (tr = plan.next(now, now - t)); i++) {
      const r = answer(who, C, tr, now);
      dev.clock.t = r.at; plan.record(r); now = r.at + 1200;
      if (tr.fmt !== 'study') { n++; if (r.correct) ok++; }
      if (o.stopAfter && n >= o.stopAfter) break;
    }
    const sum = plan.summary();
    dev.clock.t = now;
    if (o.unfinished) return { sum, end: now };
    st.sessions.push({ id: sum.id, start: t, end: now, activeMs: now - t, n: sum.nAll || n, correct: sum.correctAll || ok, newN: sum.newN || 0 });
    if (M.plateau) M.plateau.afterSession(st, { sid: sum.id, activeMs: now - t, n: sum.nAll || n }, now, 0, C);
    if (M.readouts) {
      const ro = M.readouts.afterSession(st, sum.id, now), tot = dev.store.totals(now, { tz: 0 });
      M.readouts.milestones(st, { now, secured: tot.secured, rooted: 0, districtRooted: false, deep: st.game.readouts.deep, bests: ro.bests, surveyed: [] });
    }
    if (M.metersLog && M.metersLog.capture) M.metersLog.capture(st, now);
    if (M.game && M.game.sync) M.game.sync(st, now, { tz: 0 });
    if (M.game && M.game.quests && M.game.quests.fill) { try { M.game.quests.fill(st, C, now, 0); } catch (e) { /* quests need nothing here */ } }
    dev.store.save('session');
    return { sum, end: now };
  }
  function follow(dev, ids, t) { ids.forEach((id) => { if (M.track && M.track.get(id)) M.track.setFollow(dev.store.state, id, true, t); }); }

  // ---------- what a player has ----------
  const S = (r) => (r.vb && r.vb.S) || (r.fsrs && r.fsrs.S) || 0, lastOf = (r) => (r.vb && r.vb.last) || (r.fsrs && r.fsrs.last) || 0;
  function has(state, now) {
    const SC = M.storeSchema, pr = state.profile || {}, g = state.game || {}, out = { items: {}, levels: {}, counts: {} };
    for (const k in state.items) {
      const r = state.items[k];
      out.items[k] = { S: S(r), last: lastOf(r), secured: SC.isSecured(r, 0), organic: !!SC.organicOf(r, k, null), known: typeof r.known === 'number', best: r.best || 0, st: r.st || 0, cue: r.cue || 0 };
    }
    for (const s in pr.ladder || {}) { out.levels['ladder ' + s + ' format'] = pr.ladder[s].fmt; out.levels['ladder ' + s + ' scenes'] = pr.ladder[s].ctx; }
    const tw = pr.twins, ear = pr.ear, w = pr.wfw;
    if (tw) for (const d of ['sim', 'lag', 'spd']) out.levels['twins ' + d] = tw[d];
    if (ear) out.levels.ear = ear.level;
    for (const d in (pr.flow && pr.flow.d) || {}) out.levels['flow ' + d] = -pr.flow.d[d].mult;
    if (w) {
      for (const l in w.dims || {}) for (const d in w.dims[l]) out.levels['word for word ' + l + ' ' + d] = w.dims[l][d];
      for (const l in w.span || {}) if (w.span[l] && w.span[l].best) out.levels['line span ' + l] = w.span[l].best;
      out.counts.pieces = Object.keys(w.pieces || {}).length; out.counts.piecesDone = Object.keys(w.pieces || {}).filter((k) => w.pieces[k].done).length;
      for (const s in w.size || {}) if (w.size[s] && typeof w.size[s].n === 'number') out.counts['tells ' + s] = w.size[s].n;
      out.counts.rehearsals = w.reh || 0; out.counts.overheard = Object.keys((w.over && w.over.h) || {}).length; out.counts.quickBlocks = ((w.quick && w.quick.blocks) || []).length;
    }
    out.levels.stage = pr.stage || 0;
    out.levels.placement = (pr.placement && pr.placement.start) || 0;
    const v = g.v11 || {}, vals = Object.values(out.items);
    Object.assign(out.counts, { items: vals.length, secured: vals.filter((x) => x.secured).length, organic: vals.filter((x) => x.organic).length, knownCold: vals.filter((x) => x.known).length,
      points: M.game ? M.game.totals(state, { tz: 0 }).points : 0, back: Object.keys(v.got || {}).length, pairs: Object.keys(v.tw || {}).length, rare: Object.keys(v.rare || {}).length,
      cards: Object.keys((v.cards && v.cards.revealed) || {}).length, quests: ((v.quests && v.quests.done) || []).length,
      milestones: Object.keys(g.milestones || {}).length, stories: Object.keys(g).filter((k) => k.indexOf('story:') === 0 && g[k].done > 0).length, longGaps: (g.readouts && g.readouts.deep) || 0,
      checks: Object.keys(state.probes || {}).filter((k) => /^\w+:\d+$/.test(k) && state.probes[k].parts && state.probes[k].parts.main && state.probes[k].parts.main.done).length,
      sessions: state.sessions.length, texts: Object.keys((state.mat && state.mat.docs) || {}).length });
    return out;
  }
  // What `after` lost against `before` (has()). missed(key, since) → true when the player got this item wrong elsewhere after
  // `since`: only that may lower an item. on: the other side when it went on from the same history: an item it practised
  // since and that no longer comes back by itself there (its last success came too soon after a practice) is its later state.
  // Returns plain lines, empty when nothing went down.
  function losses(before, after, missed, on) {
    const out = [];
    for (const k in before.items) {
      const a = before.items[k], b = after.items[k], ok = missed && missed(k, a.last);
      if (!b) { out.push(k + ' is gone'); continue; }
      if (b.S < a.S - 0.002 && !ok) out.push(k + ': stability ' + a.S.toFixed(2) + ' → ' + b.S.toFixed(2));
      if (b.last < a.last - 1100) out.push(k + ': last review moved back');
      if (a.secured && !b.secured) out.push(k + ': no longer secured');
      const o = on && on.items[k];
      if (a.organic && !b.organic && !ok && !(o && !o.organic && o.last > a.last)) out.push(k + ': no longer comes back by itself');
      if (a.known && !b.known) out.push(k + ': no longer known cold');
      if (b.best < a.best || b.cue < a.cue || (b.st < a.st && !ok)) out.push(k + ': level went down');
    }
    for (const k in before.levels) if (!((after.levels[k] == null ? -Infinity : after.levels[k]) >= before.levels[k] - 1e-9)) out.push(k + ': ' + before.levels[k] + ' → ' + after.levels[k]);
    for (const k in before.counts) if (k !== 'organic' && !(after.counts[k] >= before.counts[k])) out.push(k + ': ' + before.counts[k] + ' → ' + after.counts[k]);
    return out;
  }
  // missed() for losses(): the wrong answers in a state's log.
  function missesOf(state) {
    const by = {};
    for (const e of state.log) if (e.key && e.fmt !== 'study' && (!e.correct || (e.x && e.x.sh != null && e.x.sh < 50))) (by[e.key] = by[e.key] || []).push(e.at);
    return (k, since) => (by[k] || []).some((t) => t > since);
  }
  // Everything a save holds except the marks of the imports, as one text (two saves are the same when it is); records in
  // the form they are stored in, so a tab that still has the milliseconds equals one that read them back.
  function whole(state) {
    const o = JSON.parse(JSON.stringify(state)); delete o.rev; delete o.updated; delete o.writer; delete o.runs;
    for (const k in o.items) {
      const r = o.items[k]; // a load adds the empty lists a record lacks
      for (const f of ['ctx', 'ctxOk', 'succ']) if (r[f] && !r[f].length) delete r[f];
      if (r.actr && !(r.actr.enc || []).length) delete r.actr;
      o.items[k] = M.storeCodec.encRec(r);
    }
    o.log.forEach((e) => { if (e.dist === 0) delete e.dist; for (const k of ['diag', 'g']) if (e[k] === null) delete e[k]; });
    for (const k in o.flags) if (k.indexOf('import:') === 0) delete o.flags[k];
    const canon = (x) => (Array.isArray(x) ? '[' + x.map(canon).join(',') + ']' : x && typeof x === 'object' ? '{' + Object.keys(x).sort().map((k) => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}' : JSON.stringify(x === undefined ? null : x));
    return canon(o);
  }

  // Where two states differ, for a readable failure.
  function differ(a, b) {
    const x = JSON.parse(whole(a)), y = JSON.parse(whole(b)), out = [], walk = (p, u, v, deep) => {
      if (JSON.stringify(u) === JSON.stringify(v)) return;
      if (deep > 0 && u && v && typeof u === 'object' && typeof v === 'object' && !Array.isArray(u)) { for (const k of new Set(Object.keys(u).concat(Object.keys(v)))) walk(p ? p + '.' + k : k, u[k], v[k], deep - 1); return; }
      out.push(p + ' differs: ' + String(JSON.stringify(u)).slice(0, 160) + ' | ' + String(JSON.stringify(v)).slice(0, 160));
    };
    walk('', x, y, 3);
    return out;
  }

  // ---------- the whole story ----------
  // One player: `days` evenings on the old device, `evenings` on the new one, then every way the two histories can meet.
  // Returns { checks: [{ name, lost: [line] }], info }; every `lost` has to be empty. o: { seed, days, evenings, minutes,
  // newMinutes, reads (the player tells the new device that they read hiragana: it starts with words, not kana) }.
  function run(C, o) {
    o = Object.assign({ seed: 'one', days: 42, evenings: 2, minutes: 15, newMinutes: 10, reads: true }, o || {});
    const T0 = Date.UTC(2026, 10, 2, 18), checks = [], add = (name, lost) => checks.push({ name, lost }), KEY = M.store.KEY;
    const event = (d) => ({ key: KEY, newValue: d.storage.getItem(KEY) }), at = (d) => T0 + d * DAY;
    const who = person(o.seed), old = device('old', null, { t: T0 });
    const mode = (d) => (d % 5 === 3 ? 'stories' : d % 11 === 7 ? 'calm' : 'guided');
    let half = null;
    follow(old, ['wfw', 'mat'], T0);
    for (let d = 0; d < o.days; d++) {
      if (d % 7 !== 6) evening(old, who, C, at(d), { minutes: o.minutes, mode: mode(d) }); // one day a week off
      if (d === Math.floor(o.days / 2)) half = old.store.exportText();
      if (d === 3 && M.moments) { M.moments.add(old.store.state, 'the first snow', at(d) + 2 * HOUR, 0); old.store.save('moment'); }
    }
    const longText = old.store.exportText(), long = has(old.store.state, old.clock.t), none = () => false;
    // an old backup into its own later state
    const wOld = whole(old.store.state);
    old.store.importText(half); add('an old backup into its own later state changes nothing', whole(old.store.state) === wOld ? [] : ['the state changed']);
    old.store.importText(longText); add('its own newest backup changes nothing', whole(old.store.state) === wOld ? [] : ['the state changed']);

    // the evenings on the new device, where the app knows nothing yet
    const D0 = o.days, fresh = device('new', null, { t: at(D0) }), session = storage();
    follow(fresh, ['wfw'], at(D0));
    if (o.reads) fresh.store.setProfile({ stage: 1, placement: { v: 2, h: 'yes', words: '0', skipped: true, band: 0, kana: false, at: at(D0) } });
    for (let d = 0; d < o.evenings; d++) evening(fresh, who, C, at(D0 + d), { minutes: o.newMinutes });
    const short = has(fresh.store.state, fresh.clock.t), shortText = fresh.store.exportText(), missNew = missesOf(fresh.store.state), tEnd = at(D0 + o.evenings);
    const again = (dev, name) => { const w = whole(dev.store.state), r = dev.store.importText(name === 'long' ? longText : shortText); return whole(dev.store.state) === w && r.ok ? [] : ['the state changed']; };
    // two more tabs of the new device, open since before the import: one idle, one in the middle of a session; and the mirror
    // of a session in a tab that is reloaded after it
    const idle = device('idle', fresh.storage, { t: fresh.clock.t }), busy = device('busy', fresh.storage, { t: fresh.clock.t });
    const mid = evening(busy, who, C, tEnd - 20 * HOUR, { minutes: 6, unfinished: true, stopAfter: 40 }), missBusy = missesOf(busy.store.state), busyHad = has(busy.store.state, mid.end);
    const touched = busy.store.state.log.slice(-60).map((e) => e.key).filter((k) => busy.store.state.items[k]);
    const mirrored = device('mirrored', fresh.storage, { t: mid.end }, { session });
    touched.forEach((k) => { mirrored.store.state.items[k] = JSON.parse(JSON.stringify(busy.store.state.items[k])); });
    mirrored.store.mirror({ id: 'run1', start: tEnd - 20 * HOUR, last: mid.end, n: 40, correct: 30 }, touched);

    // the import
    fresh.clock.t = mid.end + 60000;
    const res = fresh.store.importText(longText), both = Object.keys(short.items).filter((k) => long.items[k]).length;
    let now = has(fresh.store.state, fresh.clock.t);
    add('the long history into the new device: nothing of it lost', losses(long, now, missNew));
    add('… and nothing of its own evenings', losses(short, now, none));
    add('the same backup again changes nothing', again(fresh, 'long'));
    const back = device('reload', fresh.storage, { t: fresh.clock.t });
    add('after a reload it is all still there', losses(now, has(back.store.state, back.clock.t), none));
    idle.store.onStorage(event(fresh));
    add('an idle tab that has not met the import takes it as it is', differ(idle.store.state, back.store.state));
    const reloaded = device('reloaded', fresh.storage, { t: fresh.clock.t }, { session });
    reloaded.store.absorb(reloaded.store.mirrorGet());
    add('a session mirrored before the import keeps both', losses(long, has(reloaded.store.state, 0), (k, t) => missNew(k, t) || missBusy(k, t)).concat(touched.filter((k) => !(reloaded.store.state.items[k].seen >= busy.store.state.items[k].seen - 1100)).map((k) => k + ': the answer of the session is gone')));
    busy.clock.t = fresh.clock.t + 60000; busy.store.save('busy');
    now = has(busy.store.state, busy.clock.t);
    add('a tab in the middle of a session joins the import at its next save', losses(long, now, (k, t) => missNew(k, t) || missBusy(k, t)).concat(losses(busyHad, now, none)));
    fresh.store.onStorage(event(busy));
    add('… and the first tab takes the result', losses(now, has(fresh.store.state, busy.clock.t), none).concat(differ(fresh.store.state, busy.store.state)));

    // the other direction: the small backup into the big record
    old.clock.t = busy.clock.t;
    old.store.importText(shortText);
    now = has(old.store.state, old.clock.t);
    add('the new device\'s backup into the old one: nothing lost', losses(long, now, missNew).concat(losses(short, now, none)));
    add('… and again changes nothing', again(old, 'short'));

    // both go on apart, then meet again
    evening(fresh, who, C, tEnd + DAY, { minutes: o.newMinutes }); evening(fresh, who, C, tEnd + 3 * DAY, { minutes: o.newMinutes });
    evening(old, who, C, tEnd + 2 * DAY, { minutes: o.newMinutes });
    const a = has(fresh.store.state, fresh.clock.t), b = has(old.store.state, old.clock.t), ma = missesOf(fresh.store.state), mb = missesOf(old.store.state), aText = fresh.store.exportText();
    fresh.clock.t += HOUR; fresh.store.importText(old.store.exportText());
    now = has(fresh.store.state, fresh.clock.t);
    add('both went on: the old device\'s next backup into the new one', losses(a, now, mb, b).concat(losses(b, now, ma, a)));
    old.clock.t = fresh.clock.t; old.store.importText(aText);
    now = has(old.store.state, old.clock.t);
    add('… and the new one\'s into the old one', losses(a, now, mb, b).concat(losses(b, now, ma, a)));
    // the joined record goes on as one
    const errs = () => (M.errors && Array.isArray(M.errors.list) ? M.errors.list.length : 0), e0 = errs(), n0 = fresh.store.state.sessions.length;
    evening(fresh, who, C, tEnd + 5 * DAY, { minutes: o.newMinutes });
    add('an evening after the import plays on', fresh.store.state.sessions.length === n0 + 1 && errs() === e0 ? [] : ['the evening failed']);
    return { checks, info: { days: o.days, evenings: o.evenings, both, added: res.added, items: res.items.length, joined: res.joined, long: long.counts, short: short.counts }, old, fresh };
  }
  M.twoDevices = { DAY, HOUR, storage, stored, person, answer, device, evening, follow, has, losses, missesOf, whole, differ, run };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
