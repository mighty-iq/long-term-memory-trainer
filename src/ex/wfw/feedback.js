// Word for word: after an answer. The whole line with the exact words lit and the player's own wrong word beside the right
// one, one badge that says what counts (words and distance), the lantern of the line lights once with a soft sound, and
// when something broke: Fix it (repair.js). Next is on screen from the start.
(function (M) { 'use strict';
  function h() { return M.ui.h.apply(null, arguments); }
  function T() { return M.exWfwCopy; }
  function P() { return M.exWfwParts; }
  function litOf(st) { return st >= 3 ? 3 : st === 2 ? 2 : st >= 1 ? 1 : 0; }
  // the words that count: exact and not given
  function counts(vs) { var ok = vs.filter(function (v) { return v.how === 'ok' || v.how === 'spell'; }).length; return { ok: ok, of: vs.length }; }
  // how a cold open went, in the words of the player's call
  function went(out, vs) { var c = counts(vs); return out.idk || out.prompts.length || c.ok < 0.6 * c.of ? 'help' : c.ok === c.of ? 'every' : 'slip'; }
  function badge(out, vs, pre) {
    var c = counts(vs), dist = pre && pre.gapS != null ? T().gapWords(pre.gapS) : null, bits;
    if (out.idk) return { cls: 'is-here', word: T().here, rest: '' };
    if (out.right) bits = [c.ok === c.of ? T().words(c.of) : c.ok + ' of ' + c.of + ' words', dist].filter(Boolean);
    else bits = [c.ok + ' of ' + c.of];
    return { cls: out.right ? 'is-right' : 'is-almost', word: out.right ? T().right : c.ok >= 0.6 * c.of ? T().almost : T().notYet, rest: bits.join(' · ') };
  }
  // feedback(F, t, p, host, o, a, onEnd()) — a: { out, score, heard, text: what was typed or null }
  function feedback(F, t, p, host, o, a, onEnd) {
    var out = a.out, vs = P().verdicts(p, a.score, out.prompts), at = Date.now(), pre = null, known = false, cold = false, st = M.store && M.store.state;
    if (o.preview && st) {
      try { pre = M.wfw.preview(st, p.id, { at: at, tz: o.tz, step: t.step, mode: out.mode, right: out.right, prompts: out.prompts, sugg: out.sugg, idk: out.idk, slips: out.slips }); } catch (e) { if (M.errors) M.errors.add('wfw.preview', e.message); }
      known = !!(pre && pre.known);
    } else if (o.v1 && t.step === 'cold' && st) {
      var oo = { at: at, tz: o.tz || 0, step: 'cold', mode: out.mode, cue: 4, share: out.first.share, exact: out.first.exact, total: out.first.total, extra: out.first.extra || 0, hints: out.hints, sugg: out.sugg, idk: out.idk, exposed: out.exposed, ctx: out.ctx };
      try { known = M.wfw.wouldKnow(st, p.id, oo); cold = !known && M.wfw.cueFree(oo) && out.first.share === 1; } catch (e) { known = false; }
    }
    var b = badge(out, vs, pre), clip = t.audio && host.audio && host.audio.has(t.audio) ? t.audio : null;
    var tag = h('p.wf-badge.' + b.cls, { data: { wf: 'badge', right: out.right ? 1 : 0 } }, h('b', (out.right ? '✓ ' : '') + b.word), b.rest ? ' · ' + b.rest : '');
    var broken = o.repair && !out.right && !out.idk && (out.mode === 'type' || out.mode === 'letters') ? (M.wfw.broken(p, a.score, out.prompts) || []).slice(0, 2) : [];
    var notes = [], whole = a.text != null && !out.idk && !P().pairs(vs);
    if (known) notes.push(h('p.wf-note.is-known', { role: 'status' }, T().known));
    else if (cold) notes.push(h('p.wf-note', T().coldOne));
    else if (pre && pre.best && out.right && pre.st >= 3) notes.push( // on its first day every right answer is a line's best: said from overnight on
      h('p.wf-bestmark', '★ ' + T().best));
    if (t.step === 'open' && t.call) notes.push(h('p.wf-callback', { data: { wf: 'call' } }, T().callLine(t.call, went(out, vs))));
    if (pre && pre.again && pre.again.length && !out.right) { var ag = pre.again[0]; notes.push(h('p.wf-note', T().again(ag[1], wordAt(p, ag[0])))); }
    var gave = vs.filter(function (v) { return v.how === 'gave'; }).length;
    if (gave && !out.idk) notes.push(h('p.wf-sub', T().gave(gave)));
    if (out.first.extra && !out.idk) notes.push(h('p.wf-sub', T().extra(out.first.extra)));
    if (out.sugg && (t.ask === 'type' || o.v1 && t.step === 'cold')) notes.push(h('p.wf-sub', T().suggNote));
    if (t.step === 'held') notes.push(h('p.wf-sub', T().heldNote));
    if (!broken.length && !out.right && pre && pre.back && T().comes[pre.back]) notes.push(h('p.wf-sub.wf-comes', T().comes[pre.back]));
    var lineBox = h('figure.wf-paper.is-done', { data: { wf: 'done' } }, P().litLine(p, vs, whole), whole ? P().wroteLine(p, a.text) : null, p.lang === 'ja' && (p.en || p.gist) ? h('figcaption.wf-en', p.en || p.gist) : null, p.src ? h('p.wf-src', { data: { wf: 'src' } }, p.src) : null);
    var xb = h('div.wf-explain', { data: { wf: 'explain' } });
    function next() { xb.stop && xb.stop(); if (M.audio && clip) M.audio.stop(); onEnd(); }
    host.leave = next; // a session that ends here keeps the answer: it is given, only nobody pressed Next (the runner calls it)
    function toFix() { xb.stop && xb.stop(); if (M.audio && clip) M.audio.stop(); M.exWfwRepair.repair(F, t, p, broken, { back: pre && pre.back, heard: a.heard, mode: out.mode, vs: vs }, function (done) { out.repaired = done; onEnd(); }); }
    var quiet = [];
    if (clip) quiet.push({ label: T().hear, act: 'hear-final', onClick: function () { host.audio.play(clip, { rate: 1 }); } });
    if (canExplain(a, out, t)) quiet.push({ label: T().explain, act: 'explain', onClick: function (ev) { ev.currentTarget.disabled = true; explain(xb, p, a); F.fit(); } });
    M.exWfw._cur.right = out.right; M.exWfw._cur.stage = 'done';
    var ui = F.show({ step: t.step, cls: 's-done' + (out.right ? ' is-right' : ''), coach: t.tut === 'tell1' ? (out.right ? T().tut.done1 : broken.length ? T().tut.miss1 : null) : null, body: [P().head(t, p, { noPrev: true }), tag, lineBox, h('div.wf-notes', notes), xb],
      main: broken.length ? { label: T().fix, act: 'fix', onClick: toFix } : { label: T().next, act: 'next', cls: 'wf-next', onClick: next },
      side: broken.length ? { label: T().next, act: 'next', cls: 'wf-next', onClick: next } : null, quiet: quiet });
    if (M.ui.announce) M.ui.announce(b.word + (b.rest ? '. ' + b.rest : '') + '. ' + p.text);
    if (out.right) {
      if (pre) F.light(p.id, litOf(pre.st));
      if (M.sfx) { try { M.sfx.success(pre && pre.st >= 5 ? 3 : pre && pre.st >= 3 ? 2 : 1, !(M.juice && M.juice.isQuiet && M.juice.isQuiet())); } catch (e) { /* sound is best effort */ } }
    }
    if (t.play && clip) setTimeout(function () { if (ui.main.isConnected) host.audio.play(clip, { rate: 1 }); }, out.right ? 700 : 250);
  }
  function wordAt(p, tok) { var t = p.toks[tok]; if (!t) return ''; return p.lang === 'ja' ? t.surf : String(p.words[t.d] || t.n).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); }

  // Explain (CONTRACTS-5 §3): with the AI helper on, a typed answer that was not exact can ask why; the text comes back
  // labelled as AI-made and shown as plain text; nothing waits on it (Next works at once and cancels the request)
  function canExplain(a, out, t) {
    if (a.text == null || out.idk || out.first.share >= 1 || t.step === 'cup') return false;
    try { return !!(M.ai && M.ai.status && M.ai.status().on && M.ai.run); } catch (e) { return false; }
  }
  function explain(box, p, a) {
    var WHY = { ending: 'another ending of the same word', order: 'two words swapped', typo: 'a slip of a letter or two', kana: 'a kana slip' };
    var diff = (a.score.ops || []).filter(function (x) { return x.k !== 'exact' && x.k !== 'spell'; }).slice(0, 24).map(function (x) {
      var tk = x.t >= 0 ? p.toks[x.t] : null, want = tk ? tk.surf || tk.n || '' : '';
      if (x.k === 'extra') return { op: 'extra', a: '', b: x.a || '' };
      if (!x.a) return { op: 'missing', a: want, b: '' };
      return x.k === 'near' && WHY[x.why] ? 'expected «' + want + '», wrote «' + x.a + '» (' + WHY[x.why] + ')' : { op: 'sub', a: want, b: x.a };
    });
    M.ui.clear(box); box.appendChild(h('p.wf-explain-t.label', { role: 'status' }, T().explainWait));
    var ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    box.stop = function () { if (ac) ac.abort(); };
    function show(r) {
      if (!box.isConnected) return;
      M.ui.clear(box);
      if (r && r.ok && r.data && typeof r.data.text === 'string' && r.data.text.trim()) { box.appendChild(h('p.wf-explain-tag.label', T().explainTag)); box.appendChild(h('p.wf-explain-t', r.data.text.trim().slice(0, 1200))); }
      else box.appendChild(h('p.wf-explain-t.label', T().explainFail));
    }
    var inp = { target: p.text, answer: String(a.text).slice(0, 600), diff: diff, lang: p.lang };
    if (p.lang === 'ja' && p.en) inp.source = p.en;
    Promise.resolve().then(function () { return M.ai.run('explain', inp, { signal: ac ? ac.signal : undefined }); }).then(show, function () { show(null); });
  }
  M.exWfwFeedback = { feedback: feedback, badge: badge, went: went, counts: counts, litOf: litOf, wordAt: wordAt };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
