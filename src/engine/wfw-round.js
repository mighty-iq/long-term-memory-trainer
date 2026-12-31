// Word for word, v2.1: one rehearsal (CONTRACTS-6 §4, §5). SKELETON: the trials of §4 with every field, in a simple fixed
// order (first rehearsal: three looks and tells with the tutorial codes; later: the pocket line, two cards and looks,
// their first recalls after other events, older lines in between, the last call, one line for next time). The planner
// that times gaps, budgets, courses and stations replaces the order, not the interface.
//   M.wfwRound.create(ctx, budgetMs, { split: { bMs }|null }) → { next(now, ms), record(res), part(name, budgetMs), summary() }
//   M.wfwRound.last() → what the round that ended last in this tab did (results box); null after a reload
//   M.wfwRound.current(pid) → { from, back(move) } of the trial on screen, for M.wfw.preview
(function (M) { 'use strict';
  const MIN = 60000, DAY = 86400000;
  const W = () => M.wfw, PK = () => M.wfwPacks;
  const params = { newPerRound: 2, olderMax: 4 };
  const TYPED = { week: 1, cold: 1, far: 1, open: 1, held7: 1, twin7: 1 };
  let cur = null, lastRound = null;

  // the clip of a line (English and the Japanese sentences today; new lines once their audio is built)
  function clipOf(p) {
    if (!p) return null;
    if (p.audioKey) return p.audioKey;
    const A = M.content && M.content.wfwAudio, vs = A && A.lines && A.lines[p.local];
    return Array.isArray(vs) && vs.length ? (p.lang === 'ja' ? 'ja:' : 'en:') + p.local : null;
  }

  function create(ctx, budgetMs, o) {
    o = o || {};
    const st = ctx.state, C = ctx.content, rng = ctx.rng, tz = ctx.tz || 0, now0 = ctx.now, part = ctx.wfwPart || 'rehearsal';
    W().setZone(tz);
    const w = W().prof2(st), ix = W().index(C), set = W().setOf(st), issued = [], trips = [], events = [], stats = { n: 0, ok: 0 };
    const items = () => st.items || {}, recOf = (pid) => items()[pid + '#vb'] || null, P = (pid) => W().passage(C, pid);
    const first = w.reh === 0;
    const sid = ctx.sid || null;
    let counted = false, noteNext = null;

    // ---------- trials ----------
    const out = []; // lines out today, in the order of their looks: pids
    const litOf = (pid) => { const s = W().stOf(recOf(pid)); return Math.min(3, s); };
    function strip(pid) {
      const l = out.map((id) => { const p = P(id); return { pid: id, field: p.pack, topic: p.topic, lit: litOf(id), now: id === pid ? 1 : 0 }; });
      if (pid && out.indexOf(pid) < 0) { const p = P(pid); l.push({ pid, field: p.pack, topic: p.topic, lit: litOf(pid), now: 1 }); }
      return l;
    }
    function frameOf(p) {
      const f = { listener: null, speaker: p.who || null, place: p.place || null, cue: p.cue || null };
      if (p.piece) {
        const pc = ix.pieces.find((x) => x.id === p.piece.id);
        f.piece = { id: p.piece.id, title: pc ? pc.title : '', by: pc ? pc.by : '', line: p.piece.line, n: p.piece.n, recital: false };
        if (pc && p.piece.line > 0) f.prev = pc.lines[p.piece.line - 1].text;
      }
      return f;
    }
    const line = (p, step, x) => Object.assign({ ex: 'wfw', key: p.id + '#vb', pid: p.id, track: p.track, lang: p.lang, step, strip: strip(p.id), tut: null, frame: frameOf(p) }, x || {});
    const plain = (step, x) => Object.assign({ ex: 'wfw', fmt: 'study', key: 'wfw/~', track: 'wfw', step, strip: strip(null), tut: null }, x || {});
    function look(p, x) {
      const f = frameOf(p), r = recOf(p.id), heavy = r && r.cr === 'h';
      return line(p, 'look', Object.assign({ fmt: 'study', by: r ? r.by : 'read', looks: heavy ? 2 : 1, habit: null, gist: !!p.gist && p.marks >= 3, gloss: p.gloss || [], audio: clipOf(p), prev: f.prev || null }, x || {}));
    }
    function tell(p, step, now, x) {
      const r = recOf(p.id), gap = r && r.lastExp != null ? Math.max(0, Math.round((now - r.lastExp) / 1000)) : null;
      return line(p, step, Object.assign({ fmt: 'wfw', ask: TYPED[step] ? 'type' : 'own', gap, audio: clipOf(p), play: false, lastFirst: false }, x || {}));
    }
    const card = (p, heavy) => ({ pid: p.id, field: p.pack, name: (ix.packs[p.pack] || {}).name || '', topic: p.topic, words: p.nWords, marks: p.marks, heavy: !!heavy });

    // ---------- the fixed order ----------
    const used = new Set();
    const pool = [];
    for (const id in ix.packs) if (ix.packs[id].lang === 'en' && (!set.fields.en.length || set.fields.en.indexOf(id) >= 0)) for (const p of ix.packs[id].lines) if (!recOf(p.id)) pool.push(p);
    const order = rng.fork('pool').shuffle(pool);
    const takeLine = (lo, hi) => {
      const ok = (p) => !used.has(p.id) && !Array.from(used).some((id) => PK().alike(P(id), p));
      const p = order.find((x) => x.size >= lo && x.size <= hi && ok(x)) || order.find(ok) || null;
      if (p) used.add(p.id);
      return p;
    };
    const older = W().records(st).filter((x) => W().dueNow(x.r, now0, tz) && !(w.pocket && w.pocket.id === x.id)).map((x) => ({ p: P(x.id), r: x.r })).filter((x) => x.p)
      .sort((a, b) => (W().recall(a.r, now0) || 0) - (W().recall(b.r, now0) || 0)).slice(0, params.olderMax);
    const q = [];
    const lines = [];
    if (first) {
      for (let k = 0; k < 3; k++) lines.push(takeLine(8, 10));
      q.push({ k: 'look', i: 0, tut: 'look1' }, { k: 'look', i: 1, tut: 'look2' }, { k: 'tell', i: 0, step: 'minute', tut: 'tell1' }, { k: 'tell', i: 1, step: 'minute', tut: 'tell2' },
        { k: 'look', i: 2, tut: 'look3' }, { k: 'tell', i: 0, step: 'last', tut: 'last', lastFirst: true }, { k: 'tell', i: 2, step: 'minute', tut: 'tell3' }, { k: 'tell', i: 1, step: 'last' }, { k: 'tell', i: 2, step: 'last' }, { k: 'pocket', tut: 'pocket' }, { k: 'fields' });
    } else {
      if (w.pocket && w.pocket.id && P(w.pocket.id) && W().laterDay(w.pocket.at, now0, tz)) q.push({ k: 'open' });
      const L = W().line(st, 'en').words;
      const two = () => [takeLine(L - 1.5, L + 1.5), takeLine(L - 1.5, L + 6)];
      const c1 = two(), c2 = two(), old = older.slice();
      const mid = () => { const x = old.shift(); if (x) q.push({ k: 'old', x }); };
      const deal = (c, i) => { if (set.cards === 'auto' || !c[1]) { lines[i] = c[0]; } else q.push({ k: 'cards', c, i }); q.push({ k: 'look', i }); };
      deal(c1, 0); mid(); deal(c2, 1); mid();
      q.push({ k: 'tell', i: 0, step: 'minute' }, { k: 'tell', i: 1, step: 'minute' }); mid(); mid();
      q.push({ k: 'tell', i: 0, step: 'last', ask: 'quick', lastFirst: true }, { k: 'tell', i: 1, step: 'last', ask: 'quick' }, { k: 'pocket' });
      if (w.reh === 2 && !set.asked.sound) q.push({ k: 'sound' });
    }

    function build(x, now) {
      const p = x.i != null ? lines[x.i] : null;
      if (x.k === 'cards') return plain('cards', { cards: x.c.map((c, k) => card(c, k === 1 && c.size > W().line(st, 'en').words + 2)) });
      if (x.k === 'look') {
        if (!p) return null;
        if (!recOf(p.id)) W().newLine(st, p, now, { tz, cr: first ? 'f' : p.size > W().line(st, 'en').words + 2 ? 'h' : 'm', warm: w.reh < 2 });
        if (out.indexOf(p.id) < 0) out.push(p.id);
        return look(p, { tut: x.tut || null, habit: first || w.reh > 3 ? null : 'sayback' });
      }
      if (x.k === 'tell') { if (!p || !recOf(p.id) || recOf(p.id).out === 'knew') return null; return tell(p, x.step, now, { tut: x.tut || null, lastFirst: !!x.lastFirst, ask: part === 'hear' ? 'type' : x.ask || 'own' }); }
      if (x.k === 'old') { const s = W().stepFor(x.x.r, now, tz); return tell(x.x.p, s, now, { ask: TYPED[s] ? 'type' : s === 'three' ? 'quick' : 'own' }); }
      if (x.k === 'open') { const pk = w.pocket, op = P(pk.id); return tell(op, 'open', now, { ask: 'type', call: pk.call || null, days: Math.max(1, W().dayOf(now, tz) - W().dayOf(pk.at, tz)) }); }
      if (x.k === 'pocket') { const l = out.map(P).filter((y) => recOf(y.id) && recOf(y.id).lastExp != null && recOf(y.id).out !== 'knew'); return l.length >= 2 ? plain('pocket', { options: l.slice(0, 2).map((y) => ({ pid: y.id, field: y.pack, topic: y.topic, words: y.nWords })), tut: x.tut || null }) : null; }
      if (x.k === 'fields') return set.asked.fields ? null : plain('setup', { q: 'fields', fields: W().fieldsOf(st, 'en', C).map((f) => ({ id: f.id, name: f.name, blurb: f.blurb, marks: f.marks, sample: f.sample })) });
      if (x.k === 'sound') return plain('setup', { q: 'sound' });
      return null;
    }

    function next(now) {
      while (q.length) {
        const x = q.shift(), t = build(x, now);
        if (!t) continue;
        if (noteNext) { t.note = noteNext; noteNext = null; }
        t._x = x; t._at = now; issued.push(t);
        cur = { t, from: now, back: (m) => (m.right ? (q.some((y) => y.k === 'tell' && y.i != null && lines[y.i] && lines[y.i].id === t.pid) ? 'later today' : null) : 'tomorrow') };
        return t;
      }
      end(now);
      return null;
    }
    function record(res) {
      const t = issued.find((x) => x.id === res.id) || issued.find((x) => !x.done);
      if (!t || t.done) return null;
      t.done = true;
      const u = t.out || {}, at = res.at || now0, sc = Math.round(((at - t._at) / 1000) * 10) / 10, r = t.pid ? recOf(t.pid) : null;
      w.upd = at;
      if (t.step === 'cards') { const c = t._x.c.find((p) => p.id === u.pick) || t._x.c[0]; lines[t._x.i] = c; if (u.auto) W().setCards(st, 'auto', at); return null; }
      if (t.step === 'pocket') { if (u.pid) { w.pocket = { id: u.pid, at, call: u.call || null }; const pr = recOf(u.pid); if (pr) pr.out = 'pocket'; } return null; }
      if (t.step === 'setup') { if (t.q === 'fields' && Array.isArray(u.fields)) W().setFields(st, 'en', u.fields, at); if (t.q === 'sound' && u.sound) W().setBy(st, 'en', 'mixed', at); W().setAsked(st, t.q, at); return null; }
      if (t.step === 'look') {
        W().looked(st, t.pid, { at, by: u.by || t.by, sec: sc, knew: !!u.knew });
        res.x = { st: 'look', by: (u.by || t.by) === 'heard' ? 'h' : 'r', sc, lg: t.lang, sz: r ? r.sz : null, cr: r ? r.cr : null, n: r ? r.lk || 1 : 1 };
        return null;
      }
      const f = u.first || {}, p = P(t.pid), pr = (u.prompts || []).length, S = r && r.vb && typeof r.vb.S === 'number' ? Math.round(r.vb.S * 100) / 100 : null;
      const share = u.idk || !f.total ? 0 : (f.exact || 0) / f.total;
      if (!counted) { counted = true; w.reh++; }
      const m = W().applyLine(st, t.pid, { at, from: t._at, tz, step: t.step, mode: u.mode || 'type', right: !!u.right, prompts: u.prompts, sugg: !!u.sugg, idk: !!u.idk, slips: u.slips, share, exact: f.exact, total: f.total, sec: sc });
      if (t.step === 'open') w.pocket = null;
      const hd = u.hard || { ok: 0, of: 0 };
      res.x = { st: t.step, md: u.mode || 'type', cu: 4, ok: m && m.right ? 1 : 0, sh: Math.round(100 * share), of: f.total || p.toks.length, hw: hd.ok, ht: hd.of, pr, gp: t.gap, sc, by: r && r.by === 'heard' ? 'h' : 'r', cr: r ? r.cr || null : null, sz: r ? r.sz || p.size : p.size, lg: t.lang, sg: u.sugg ? 1 : 0, S, pz: typeof u.pause === 'number' ? Math.round(u.pause * 10) / 10 : null };
      stats.n++; if (m && m.right) stats.ok++;
      const tr = { pid: t.pid, field: p.pack, topic: p.topic, words: p.nWords, station: m ? m.st : 0, best: !!(m && m.newBest), right: !!(m && m.right), mode: u.mode || 'type' }, k = trips.findIndex((x) => x.pid === t.pid);
      if (k >= 0) trips[k] = Object.assign(tr, { best: tr.best || trips[k].best }); else trips.push(tr);
      if (m && m.known) { events.push({ kind: 'known', pid: t.pid, topic: p.topic, words: p.nWords }); if (M.game && typeof M.game.event === 'function') { try { M.game.event({ type: 'vb-cold', track: t.track, id: t.pid }); } catch (e) { /* the game layer reports its own */ } } return { event: { kind: 'known', id: t.pid } }; }
      return null;
    }
    function summary() {
      const l = [];
      if (stats.n) l.push(stats.ok + ' of ' + stats.n + (stats.n === 1 ? ' line' : ' lines') + ' told back word for word.');
      return { title: 'Word for word', lines: l, n: stats.n, correct: stats.ok };
    }
    function end(now) { const s = summary(); cur = null; lastRound = Object.assign({ sid, at: now, trips: trips.slice(), events: events.slice() }, s); }
    return { next, record, summary, part() { /* skeleton: one part */ }, _q: q, _w: w };
  }
  const current = (pid) => (cur && cur.t.pid === pid ? { from: cur.from, back: cur.back } : null);
  // The new rounds start once the screens can show their steps (M.exWfw.rehearsal, set by src/ex/wfw); without any screen
  // loaded (unit tests, simulations) they always run.
  const on = () => !M.exWfw || !!M.exWfw.rehearsal;
  M.wfwRound = Object.assign(M.wfwRound || {}, { params, create, last: () => lastRound, current, clipOf, on });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
