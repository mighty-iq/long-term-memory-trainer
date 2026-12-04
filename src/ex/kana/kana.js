// Kana: first meeting and practice trials (CONTRACTS §5).
//   study: the kana large, its sound, romaji under it while the romaji help allows, "Said it" after saying it aloud.
//   choice, dir 'see': the kana (font from the context) → its sound: romaji labels while the romaji help is on, sound
//     buttons after that. choice, dir 'hear': the sound plays (voice from the context) → the kana, twins among them.
//   type: the kana → its romaji, typed on keyboards, built from letter tiles on phones.
// The first trial of each answer layout opens with a practice round (M.exTutor). No two options share a sound.
(function (M) { 'use strict';
  var LETTERS = 'aiueoknstmhryw';

  function sameSound(a, b) { return !!a && !!b && (a.id === b.id || (!!a.audio && a.audio === b.audio) || a.romaji === b.romaji); }

  // Replace any foil that sounds like the answer or another option (を/お, ぢ/じ and づ/ず share clips).
  function soundSafe(t, content, rng) {
    var U = M.exu, ids = t.optionIds;
    if (!Array.isArray(ids) || !Array.isArray(t.options) || t.answerIdx == null || !t.item) return;
    var taken = [t.item];
    for (var i = 0; i < ids.length; i++) {
      if (i === t.answerIdx) continue;
      var k = U.byId(content, ids[i]);
      if (k && !taken.some(function (x) { return sameSound(x, k); })) { taken.push(k); continue; }
      var pool = U.shuffle(rng, (content.kana || []).filter(function (c) {
        return c.script === t.item.script && c.audio && c.kind !== 'small' && ids.indexOf(c.id) < 0 && !taken.some(function (x) { return sameSound(x, c); });
      }));
      pool.sort(function (a, b) { return (a.kind === t.item.kind ? 0 : 1) - (b.kind === t.item.kind ? 0 : 1); });
      if (!pool.length) continue;
      ids[i] = pool[0].id;
      t.options[i] = t.dir === 'hear' ? pool[0].ch : pool[0].romaji;
      taken.push(pool[0]);
    }
  }

  function layout(t) {
    if (t.fmt === 'study') return null;
    if (t.fmt === 'type' || t.fmt === 'tiles' || t.fmt === 'audio') return M.exu.touch() ? 'kana-tiles' : 'kana-type';
    if (t.dir === 'hear' || (t.prompt && t.prompt.show === 'audio')) return 'kana-hear';
    return M.exu.crutch() ? 'kana-romaji' : 'kana-sound';
  }

  // Letter tiles for a romaji answer: its letters plus letters from its twins' readings (most similar twin first),
  // then common letters.
  function letterTiles(it, content, rng) {
    var U = M.exu, ans = Array.from(String(it.romaji || '').toLowerCase()), extra = [];
    var need = ans.length >= 3 ? 3 : 2;
    (it.twins || []).forEach(function (id) {
      var tw = U.byId(content, id);
      Array.from(String((tw && tw.romaji) || '')).forEach(function (c) { if (/[a-z]/.test(c) && ans.indexOf(c) < 0 && extra.indexOf(c) < 0) extra.push(c); });
    });
    extra = extra.slice(0, need); // twins come most similar first: が offers k, ぱ offers h
    U.shuffle(rng, LETTERS.split('')).forEach(function (c) { if (extra.length < need && ans.indexOf(c) < 0 && extra.indexOf(c) < 0) extra.push(c); });
    return U.shuffle(rng, ans.concat(extra));
  }

  // Typed romaji: the item's own romaji label, or any spelling our converter maps to the kana (si, tu, …).
  function checkTyped(v, t) {
    var raw = String(v == null ? '' : v).trim().toLowerCase().replace(/\s+/g, '');
    if (!raw) return { ok: false, near: false, diag: null };
    if (raw === String(t.item.romaji || '').toLowerCase()) return { ok: true, near: false, diag: null };
    try { if (M.match && M.match.check) return M.match.check(raw, (t.check && t.check.target) || t.item.ch, 'kana', t.check && t.check.opts); } catch (e) { /* fall through */ }
    return { ok: false, near: false, diag: null };
  }

  // draw(t, el, env, done): env { content, rng, crutch, touch, play(key, voice), marked, tiles, autoplay }.
  function draw(t, el, env, done) {
    var U = M.exu, h = M.ui.h, it = t.item, voice = (t.ctx && t.ctx.voice) || null;
    var mincho = !!(t.ctx && t.ctx.font === 'mincho');
    var hear = t.dir === 'hear' || !!(t.prompt && t.prompt.show === 'audio');
    var top = h('div.ex-top'), finished = false;
    el.appendChild(top);
    function fin(res) { if (!finished) { finished = true; done(res); } }
    if (hear) {
      var big = M.ui.button('▶ Play', function () { env.play(it.audio, voice); }, { cls: 'kn-hearbtn', aria: 'Play the sound again', data: { act: 'play' } });
      big.setAttribute('data-rt-ignore', '1');
      top.appendChild(h('div.kn-hear', big));
      if (env.autoplay !== false) env.play(it.audio, voice);
    } else top.appendChild(M.ui.stim(it.ch, { size: 'xl', mincho: mincho }));
    var isChoice = /^choice/.test(t.fmt) && Array.isArray(t.options) && t.options.length > 1;
    if (isChoice && !hear && !env.crutch) {
      el.appendChild(U.ask('Which sound is it? Tap to hear, then Check.'));
      var keys = (t.optionIds || []).map(function (id) { var k = U.byId(env.content, id); return k ? k.audio : null; });
      var sc = U.sounds({ keys: keys, marked: env.marked, play: function (k) { env.play(k, voice); },
        onPick: function (i, ev) { sc.lock(); fin({ correct: i === t.answerIdx, idx: i, given: 'sound ' + (i + 1), ev: ev, ctl: sc }); } });
      el.appendChild(sc.el);
      return;
    }
    if (isChoice) {
      el.appendChild(U.ask(hear ? 'Which kana did you hear?' : 'Which sound is it?'));
      var ch = M.ui.choice({ options: t.options, label: hear ? 'Kana' : 'Sounds in romaji',
        onPick: function (i, ev) { ch.lock(); fin({ correct: i === t.answerIdx, idx: i, given: t.options[i], ev: ev, ctl: ch }); } });
      if (hear && mincho) ch.el.classList.add('mincho');
      U.longOpts(ch.el, t.options);
      el.appendChild(ch.el);
      return;
    }
    if (env.touch) {
      el.appendChild(U.ask('How is it read? Tap the letters, then Check.'));
      var tl = M.ui.tiles({ answer: it.romaji, tiles: env.tiles || letterTiles(it, env.content, env.rng), label: 'Letter tiles',
        onSubmit: function (v, ev) { tl.lock(); var r = checkTyped(v, t); fin({ correct: r.ok, near: r.near, diag: r.diag, given: v, ev: ev, ctl: tl }); } });
      tl.el.classList.add('kn-letters');
      el.appendChild(tl.el);
      return;
    }
    el.appendChild(U.ask('How is it read? Type it in romaji.'));
    var rm = M.ui.romaji({ mode: 'text', placeholder: env.example ? 'type the sound, e.g. ' + env.example : 'type the sound in romaji', label: 'Type the sound in romaji',
      onSubmit: function (v, raw, ev) { rm.lock(); var r = checkTyped(raw, t); fin({ correct: r.ok, near: r.near, diag: r.diag, given: raw, ev: ev, ctl: rm }); } });
    el.appendChild(rm.el);
    U.focusSoon(rm.input);
  }

  function study(t, host) {
    var U = M.exu, h = M.ui.h, it = t.item, el = host.el;
    var silent = it.kind === 'small' || !it.audio, cr = U.crutch();
    var sub = silent ? String(it.romaji || '').replace(/[()]/g, '') : (cr ? it.romaji : null);
    var top = h('div.ex-top', M.ui.stim(it.ch, { size: 'xl', sub: sub }));
    el.appendChild(top);
    var first = !U.seen('kana-study');
    if (first) el.appendChild(U.caption('A new kana. Listen, say it aloud, then tap “Said it”.'));
    else el.appendChild(U.ask(silent ? 'A new mark. It has no sound of its own.' : 'New kana: listen, say it aloud.'));
    if (!silent) el.appendChild(h('div.ex-plays', U.playBtn('▶ Hear it again', function () { U.play(host, it.audio, null); }, { data: { act: 'replay' } })));
    var btn = M.ui.button('Said it', function (ev) { U.mark('kana-study'); host.done({ correct: true, ev: ev }); }, { cls: 'primary big', data: { act: 'said' } });
    el.appendChild(btn);
    if (!silent) U.play(host, it.audio, null);
    U.focusSoon(btn);
  }

  function practice(t, env, key) {
    var U = M.exu, it = t.item, content = env.content, rng = env.rng.fork ? env.rng.fork('prac') : env.rng;
    var same = (content.kana || []).filter(function (k) { return k.script === it.script && k.audio && k.kind !== 'small' && !sameSound(k, it); });
    var met = same.filter(function (k) { return !!U.state().items[k.id + '#kana']; });
    var basic = same.filter(function (k) { return k.kind === 'basic'; });
    var pk = U.shuffle(rng, met.length ? met : basic.length ? basic : same)[0];
    if (!pk) return null;
    var t2 = { facet: 'kana', fmt: t.fmt, dir: t.dir, prompt: t.prompt, item: pk, itemId: pk.id, ctx: { font: 'gothic', voice: { rate: 1, hi: false } }, check: { kind: 'kana', target: pk.ch } };
    var spec = { key: key, answer: pk.romaji, answerIdx: null };
    if (/^choice/.test(t.fmt) && Array.isArray(t.options) && t.options.length > 1) {
      // foils: kana the player has met first, then basic kana of the same script, then any
      var n = t.options.length, picked = [];
      U.shuffle(rng, met).concat(U.shuffle(rng, basic), U.shuffle(rng, same)).forEach(function (k) {
        if (picked.length < n - 1 && !sameSound(k, pk) && !picked.some(function (x) { return sameSound(x, k); })) picked.push(k);
      });
      var s = U.slot(rng, n, [t.answerIdx, M.exTutor.lastSlot]);
      var all = picked.slice(0, s).concat([pk], picked.slice(s));
      t2.optionIds = all.map(function (k) { return k.id; });
      t2.options = all.map(function (k) { return t.dir === 'hear' ? k.ch : k.romaji; });
      t2.answerIdx = all.indexOf(pk); t2.answer = t2.options[t2.answerIdx];
      spec.answerIdx = t2.answerIdx; spec.answer = t2.answer;
    } else t2.answer = pk.romaji;
    if (key === 'kana-tiles') spec.tiles = letterTiles(pk, content, rng);
    if (key === 'kana-type') spec.typed = pk.romaji;
    var q = '“' + pk.romaji + '”';
    spec.caption = {
      'kana-romaji': 'Practice: ' + pk.ch + ' is read ' + q + '. Tap ' + q + '.',
      'kana-sound': 'Practice: the marked button is the sound of ' + pk.ch + '. Tap it to hear it, then Check.',
      'kana-hear': 'Practice: the sound you hear is ' + pk.ch + ' (▶ Play repeats it). Tap ' + pk.ch + '.',
      'kana-type': 'Practice: ' + pk.ch + ' is read ' + q + '. Type ' + pk.romaji + ', then press Enter.',
      'kana-tiles': 'Practice: ' + pk.ch + ' is read ' + q + '. Tap the letters ' + Array.from(pk.romaji).join(' ') + ', then Check.'
    }[key] || 'Practice: ' + pk.ch + ' is read ' + q + '.';
    spec.build = function (el, finish) {
      draw(t2, el, Object.assign({}, env, { marked: key === 'kana-sound' ? t2.answerIdx : null, tiles: spec.tiles || null, example: pk.romaji }), function (res) {
        if (res.ctl && res.ctl.mark && res.idx != null) { if (!res.correct) res.ctl.mark(res.idx, 'wrong'); res.ctl.mark(t2.answerIdx, 'right'); }
        finish({ correct: res.correct });
      });
    };
    return spec;
  }

  function render(t, host) {
    var U = M.exu;
    if (t.fmt === 'study') { study(t, host); return; }
    soundSafe(t, host.content, host.rng);
    var env = { content: host.content, rng: host.rng, crutch: U.crutch(), touch: U.touch(), play: function (k, v) { return U.play(host, k, v); } };
    var key = layout(t);
    M.exTutor.wrap(host, key, function () { return practice(t, env, key); }, function () {
      if (key === 'kana-sound') host.voidRt(); // listening to the options, not recall, fills that time
      var it = t.item;
      draw(t, host.el, env, function (res) {
        host.el.classList.add('ex-answered');
        if (res.correct && res.ctl && res.ctl.mark && key === 'kana-sound') res.ctl.mark(res.idx, 'right');
        host.done({ correct: res.correct, near: res.near, diag: res.diag, given: res.given, ev: res.ev,
          show: { answer: it.ch, sub: env.crutch || key === 'kana-type' || key === 'kana-tiles' ? it.romaji : null } });
        if (it.audio) U.play(host, it.audio, null); // the right sound, once more
      });
    });
  }

  // After an error: the kana and its sound again, then the answer entered once.
  function reproduce(t, env, done) {
    var U = M.exu, h = M.ui.h, el = env.el, it = t.item, cr = U.crutch(), touch = U.touch();
    var play = function (k) { return M.audio.play(k, {}); };
    var top = h('div.ex-top.kn-repro', M.ui.stim(it.ch, { size: 'l', sub: cr ? it.romaji : null }));
    if (it.audio) top.appendChild(U.playBtn('▶', function () { play(it.audio); }, { cls: 'ex-play-ic', aria: 'Hear it again' }));
    el.appendChild(top);
    if (it.audio) play(it.audio);
    var isChoice = /^choice/.test(t.fmt) && Array.isArray(t.options) && t.options.length > 1;
    var hear = t.dir === 'hear' || !!(t.prompt && t.prompt.show === 'audio');
    if (isChoice && (hear || cr)) { M.ex.reproduce(t, el, { content: env.content, rng: env.rng, touch: touch, onDone: done }); return; }
    var box = h('div.repro'), note = h('p.repro-note', { role: 'status' });
    var finish = function () { box.classList.add('done'); done(); };
    if (isChoice) {
      box.appendChild(h('p.repro-ask', 'Tap the marked sound, then Check.'));
      var keys = (t.optionIds || []).map(function (id) { var k = U.byId(env.content, id); return k ? k.audio : null; });
      var sc = U.sounds({ keys: keys, marked: t.answerIdx, play: play, onPick: function (i) {
        if (i === t.answerIdx) { sc.lock(); finish(); } else note.textContent = 'Not that one: tap the marked sound.';
      } });
      box.appendChild(sc.el);
    } else {
      box.appendChild(h('p.repro-ask', 'Enter it once yourself: “' + it.romaji + '”.'));
      var w;
      var submit = function (v) {
        if (checkTyped(v, t).ok) { w.lock(); finish(); }
        else { note.textContent = 'Not quite: enter “' + it.romaji + '”.'; if (w.clear) w.clear(); }
      };
      if (touch) { w = M.ui.tiles({ answer: it.romaji, tiles: letterTiles(it, env.content, env.rng), label: 'Letter tiles', onSubmit: function (v) { submit(v); } }); w.el.classList.add('kn-letters'); }
      else { w = M.ui.romaji({ mode: 'text', placeholder: it.romaji, label: 'Type the sound in romaji', onSubmit: function (v, raw) { submit(raw); } }); U.focusSoon(w.input); }
      box.appendChild(w.el);
    }
    box.appendChild(note);
    el.appendChild(box);
  }

  M.ex.register('kana', { title: 'Kana', tag: 'automatic reading: kana ↔ sound', render: render, reproduce: reproduce });
  M.exKana = { layout: layout, checkTyped: checkTyped, letterTiles: letterTiles, soundSafe: soundSafe, sameSound: sameSound };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
