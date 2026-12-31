// Test only (injected by tests/e2e/ex_wfw.py): a Word for word segment that deals the trials it is given (CONTRACTS-6 §4), so
// that every step of the screens can be opened by itself. window.__wfw = { deal(trials, opts), outs, line(pack, n) }.
// Outcomes land in window.__wfw.outs as { step, out, res }; no answer is recorded.
(function () {
  const M = window.M, api = (window.__wfw = { outs: [], errors: [] });
  // ---- stand-ins until the engine of v2.1 is in the tree (each only when missing) ----
  const W = M.wfw, ix = W.index(M.content);
  api.stub = [];
  if (!ix.packs) {
    api.stub.push('packs');
    ix.packs = { town: { id: 'town', name: 'Town life', lang: 'en', lines: ix.lines } };
    (M.content.wfwPacks || []).forEach((pk) => {
      const L = (ix.packs[pk.id] = { id: pk.id, name: pk.name, blurb: pk.blurb, lang: pk.lang, lines: [] });
      pk.lines.forEach((row) => {
        let p;
        if (typeof row === 'string') { const f = row.split('|'), mk = f.slice(4).join('|'); p = W.enPassage(f[0], mk, { gist: f[2] || null, topic: f[1] }); p.hard = p.words.map((w, i) => (/\d/.test(w) ? i : -1)).filter((i) => i >= 0); p.swaps.forEach((x) => { if (x.nat.some((n, k) => k && n)) p.hard.push(x.w[0]); }); p.hard = Array.from(new Set(p.hard)).sort((a, b) => a - b); }
        else { p = W.jaPassage ? W.jaPassage(row, 'pack') : { id: row.id, lang: 'ja', parts: row.parts, toks: M.wfwScore.jaTokens(row.parts), text: row.parts.map((x) => x.t).join('') }; p.id = 'wfw/' + row.id; p.chunks = row.chunks; p.en = p.gist = row.en; p.topic = row.cue; p.hard = []; p.words = p.words || []; }
        p.pack = pk.id; p.cue = p.topic; ix.byId[p.id] = p; L.lines.push(p);
      });
    });
  }
  if (!W.right) { api.stub.push('right'); W.right = (p, s, o) => { if ((o.prompts || []).length) return false; const bad = {}; s.ops.forEach((x) => { if (x.t >= 0 && x.k !== 'exact' && x.k !== 'spell') bad[p.lang === 'ja' ? x.t : p.toks[x.t].d] = 1; }); return !(p.hard || []).some((d) => bad[d]) && s.exact / s.total >= 0.9; }; }
  if (!W.broken) { api.stub.push('broken'); W.broken = (p, s, pr) => p.chunks.filter((c) => s.ops.some((x) => x.t >= c[0] && x.t < c[1] && (x.k === 'miss' || x.k === 'near')) || (pr || []).some((t) => t >= c[0] && t < c[1])).slice(0, 2).map((c) => [c[0], c[1]]); }
  if (!W.promptAt) { api.stub.push('promptAt'); W.promptAt = (p, typed) => { if (p.lang === 'ja') return { tok: 0, word: p.toks[0].kana }; const a = M.wfwScore.enNorm(typed); let k = a.length; if (k && !/\s$/.test(typed) && p.toks[k - 1] && a[k - 1] !== p.toks[k - 1].n && p.toks[k - 1].n.indexOf(a[k - 1]) === 0) k--; const t = p.toks[k]; return t ? { tok: k, word: p.words[t.d] } : null; }; }
  if (!W.preview) { api.stub.push('preview'); W.preview = (st, id, o) => { const g = { minute: 70, last: 300, again: 90, over: 86400, three: 3 * 86400, week: 7 * 86400, cold: 7 * 86400, far: 21 * 86400 }[o.step] || 86400, n = { minute: 1, last: 2, again: 1, over: 3, three: 4, week: 5, cold: 6, far: 7 }[o.step] || 3; return { gapS: g, st: o.right ? n : 0, code: 'x', up: o.right ? 1 : 0, best: o.right && n > 2, known: o.right && n === 6, again: [], back: o.right ? 'tomorrow' : 'soon' }; }; }
  if (!W.setBy) { api.stub.push('setBy'); W.setBy = (st, lang, by) => { (W.prof(st).set = W.prof(st).set || {}).by = { [lang]: by }; }; }
  api.line = (local) => M.wfw.passage(M.content, 'wfw/' + local);
  // a plausible string of lanterns around a line
  api.strip = (pid, lit, more) => { const p = M.wfw.passage(M.content, pid), list = (more || []).map((x) => { const q = M.wfw.passage(M.content, x[0]); return { pid: x[0], field: q.pack || 'town', topic: q.topic || q.cue, lit: x[1], now: 0 }; }); if (p) list.push({ pid, field: p.pack || 'town', topic: p.topic || p.cue, lit: lit || 0, now: 1 }); return list; };
  api.restore = () => { if (api.create) M.plan.segments.wfw.create = api.create; };
  api.deal = (trials, o) => {
    o = o || {}; api.outs.length = 0;
    const seg = M.plan.segments.wfw; api.create = api.create || seg.create;
    const list = trials.map((t, i) => { const p = t.pid ? M.wfw.passage(M.content, t.pid) : null; return Object.assign({ id: 'st' + i, ex: 'wfw', fmt: ['cards', 'look', 'pocket', 'knock', 'setup'].indexOf(t.step) >= 0 ? 'study' : 'wfw', track: 'wfw', tut: null, key: p ? p.id + '#vb' : 'wfw/~', lang: p ? p.lang : 'en', strip: p ? api.strip(t.pid, t.lit, o.more) : [] }, t); });
    // the older steps carry their passage or their four versions with them (wfw-over, wfw-spot)
    list.forEach((t) => { if (t.ex === 'wfw-over') t.passage = M.wfw.passage(M.content, t.pid); if (t.ex === 'wfw-spot' && !t.options) Object.assign(t, M.wfw.lureSet(M.wfw.passage(M.content, t.pid), M.rng.make('stub'))); });
    // a tell with a gap gets the record it would have: last seen that long ago, at the station before this step
    const ST = { last: 1, again: 0, over: 2, open: 2, three: 3, week: 4, cold: 5, far: 6 }, now = Date.now(), st = M.store.state;
    list.forEach((t) => {
      if (!t.pid || t.gap == null || t.ex !== 'wfw' || !W.newLine) return;
      const at = now - t.gap * 1000, r = W.newLine(st, W.passage(M.content, t.pid), at - 60000, {});
      W.looked(st, t.pid, { at }); r.st = r.best = ST[t.step] || 0; if (t.step === 'cold') r.wk = at - 7 * 86400000;
      if (t.slips) r.slips = t.slips;
    });
    let k = 0;
    seg.create = () => ({ next: () => (k < list.length ? list[k++] : null), record: (res) => { const t = list[k - 1]; api.outs.push(JSON.parse(JSON.stringify({ step: t.step, out: t.out || null, res }))); return null; }, summary: () => ({ title: 'Word for word', lines: ['stub'], n: k, correct: 0 }) });
    M.app.runner.start({ mode: 'free', pick: 'wfw', minutes: 30 });
  };
})();
