// Game feel (v1.1; CONTRACTS-3 §3; R7 P1–P13). Juice is information about real success, nothing else:
//  • verdict: on a right answer only, after the verdict is painted, on the right option itself, ≤ 400 ms; graded by the
//    memory event (tier 1 right; 2 back after a week; 3 after three weeks, with a short Japanese cheer in the feedback
//    panel; 4 came back by itself for the first time). The next note of the block melody, a 12 ms vibration where supported.
//    A miss or "I don't know" gets nothing here: the runner's calm "Here it is" screen is the feedback that teaches.
//  • blockEnd: ≤ 5 s wrap (one headline about a memory event, depth points counting up, the block's windows lighting, the
//    level bar, one companion line), then a ≤ 5 s calm beat (the block's words drift by; the bet: a rest after a reward
//    helps the block's words settle, R7 D3).
//    Skippable by a tap or a key. Within-person experiment (src/engine/experiments.js): about half the eligible blocks get
//    a neutral pause of the same length instead of the wrap (no points shown, no lights, no sound), then the same calm beat.
//  • finale: ≤ 30 s at the top of the results: the town lights the windows earned this session, the session's points,
//    the level, at most one card reveal, finished quests, the companion, and a "next time" line (never "one more round").
// Quiet (Calm mode, Drift): no melody and no wraps. Reduced motion keeps colour, text and sound, without motion.
// Probes, placement, Sparks and the Weekly Cup get no juice. Nothing decorative moves while a stimulus is on screen:
// every effect here runs after an answer or between trials.
// v2.0 (g2 from 2026-12-17; CONTRACTS-5): a block of another district is worded by its district (ideas for the Shelf,
// M.game.nounOf) and its windows light by that district's own rule (M.game.organicNow); a finale after a session with
// Word for word or the Shelf (M.measure.headline is non-null) counts "new things met", adds the district headline under
// its numbers and counts every quarter's lit windows. A Japanese-only block or session keeps its v1.1 words exactly.
(function (M) { 'use strict';
  var WRAP_MS = 3600, CALM_MS = 4200, POP_MS = 400, FIN_MAX = 30000;
  var NO_JUICE = { probe: 1, spark: 1, placement: 1, gate: 1, wayfind: 1 };
  var CHEERS = { 3: [['すごい！', 'Amazing!'], ['さすが！', 'Impressive!'], ['ばっちり！', 'Spot on!']], 4: [['おみごと！', 'Splendid!'], ['ぴったり！', 'Perfect!']] };
  var quietOn = false, sess = null, blk = null, blockN = 0;

  function st() { return M.store && M.store.state; }
  function runMode() { try { var e = M.app && M.app.runner && M.app.runner.engine && M.app.runner.engine(); return e && e.mode ? e.mode : null; } catch (x) { return null; } }
  function rm() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function err(where, e) { if (M.errors) M.errors.add(where, e && e.message ? e.message : String(e)); }
  function newBlock() { blk = { tiers: {}, start: Date.now() }; }
  function reset() {
    quietOn = false; blockN = 0; newBlock();
    var lv = null;
    try { var s = st(); if (s && M.game) { M.game.sync(s, Date.now(), { tz: new Date().getTimezoneOffset() }); lv = M.game.totals(s).level; } } catch (e) { err('juice.reset', e); }
    sess = { start: Date.now(), tiers: [0, 0, 0, 0, 0], level: lv };
    if (M.sfx) M.sfx.reset();
  }
  function quiet(on) { quietOn = !!on; }

  // ---------- the answer pop ----------
  function cheer(tier) {
    var list = CHEERS[tier] || CHEERS[3], c = list[(sess ? sess.tiers[tier] : 0) % list.length];
    var panel = typeof document !== 'undefined' ? document.querySelector('.fbzone .fb') : null;
    if (!panel) return null;
    var seen = {}; try { seen = (M.store.side.get('cheers') || {}); } catch (e) { seen = {}; }
    var n = seen[c[0]] || 0, h = M.ui.h;
    var line = h('p.jz-cheer', { data: { tier: tier } }, h('span.jz-cheer-ja', { lang: 'ja' }, c[0]), n < 5 ? h('span.jz-cheer-gloss', c[1]) : null);
    panel.appendChild(line);
    try { seen[c[0]] = n + 1; M.store.side.set('cheers', seen); } catch (e) { /* the gloss shows again: harmless */ }
    return line;
  }
  function verdict(o) {
    try {
      var t = (o && o.t) || {};
      if (!o || !o.res || !o.res.correct || o.res.idk || NO_JUICE[t.ex] || t.pcheck || t.fmt === 'study' || runMode() === 'cup') {
        if (M.audio && typeof M.audio.release === 'function') M.audio.release(); // no pop is coming: the answer's clip need not wait
        return false;
      }
      var tier = Math.max(1, Math.min(4, o.tier | 0 || 1));
      // the pop and its note come before the answer's clip (review S6): the runner opened a short window at the verdict;
      // it is extended here so the effect has its full 400 ms before speech starts
      if (M.audio && typeof M.audio.defer === 'function') M.audio.defer(POP_MS + 60);
      if (sess) sess.tiers[tier]++;
      if (blk && t.key) blk.tiers[t.key] = Math.max(blk.tiers[t.key] || 0, tier);
      var el = o.el;
      if (el && el.classList) {
        el.classList.remove('jz-pop', 'jz-t1', 'jz-t2', 'jz-t3', 'jz-t4');
        void el.offsetWidth; // restart the animation on a re-used element
        el.classList.add('jz-t' + tier);
        if (!rm()) { el.classList.add('jz-pop'); setTimeout(function () { el.classList.remove('jz-pop'); }, POP_MS + 20); }
      }
      if (tier >= 3) cheer(tier);
      if (M.sfx) M.sfx.success(tier, !quietOn);
      return true;
    } catch (e) { err('juice.verdict', e); return false; }
  }

  // ---------- shared pieces ----------
  // fix round 1 (fp2-wfw, fp2-shelf): the companion speaks Japanese, with its gloss, to a player who has started Japanese
  // (follows it and has met something there); anyone else hears her line in plain English
  function jaStarted(state) {
    if (M.track && M.track.follows && !M.track.follows(state, 'ja')) return false;
    var items = (state && state.items) || {};
    for (var k in items) if (!M.track || !M.track.rowOf || M.track.rowOf(k) === 'ja') return true;
    return false;
  }
  function cpEl(line, o) {
    if (!line || !M.ui.companion) return null;
    var s = st(), L = M.ui.companion.LINES && M.ui.companion.LINES[line];
    if (!s || !L || jaStarted(s)) return M.ui.companion.el(line, o);
    var box = M.ui.companion.el(null, Object.assign({}, o || {}, { mood: L[2] }));
    box.setAttribute('data-line', line);
    box.appendChild(M.ui.h('p.cp-say', M.ui.h('span.cp-en', L[1])));
    return box;
  }
  function itemWord(key) {
    var id = M.game ? M.game.itemOf(key) : key, C = M.content || {};
    if (id.indexOf('k:') === 0) { var k = (C.kana || []).find(function (x) { return x.id === id; }); return k ? { jp: k.ch, en: k.romaji } : null; }
    if (id.indexOf('w:') === 0) { var w = (C.words || []).find(function (x) { return x.id === id; }); return w ? { jp: w.lemma || w.kana, en: [].concat(w.gloss || []).slice(0, 1).join('') } : null; }
    return null;
  }
  function distinctItems(keys) { var seen = {}, out = []; (keys || []).forEach(function (k) { if (typeof k !== 'string' || !k) return; var id = M.game ? M.game.itemOf(k) : k; if (!seen[id]) { seen[id] = 1; out.push({ id: id, key: k }); } }); return out; }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function countUp(el, to, ms, sound) {
    if (!to || rm()) { el.textContent = '+' + to; return; }
    var t0 = null, last = -1, n = 0;
    var step = function (ts) {
      if (!el.isConnected) return;
      if (t0 == null) t0 = ts;
      var f = Math.min(1, (ts - t0) / ms), v = Math.round(to * (1 - Math.pow(1 - f, 3)));
      if (el.closest && el.closest('.jz-fin-done')) { el.textContent = '+' + to; return; }
      if (v !== last) { el.textContent = '+' + v; last = v; if (sound && M.sfx && n++ % 3 === 0) M.sfx.tick(n); }
      if (f < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function levelBar(tot, gained) {
    var h = M.ui.h, pct = tot.need ? Math.max(0, Math.min(1, tot.into / tot.need)) : 0, from = tot.need ? Math.max(0, Math.min(1, (tot.into - gained) / tot.need)) : 0;
    var fill = h('span.lv-fill', { style: { '--from': String(from), '--to': String(pct) } });
    return h('div.lv-bar', { role: 'img', 'aria-label': 'Level ' + tot.level + ': ' + tot.into + ' of ' + tot.need + ' points to level ' + (tot.level + 1) }, h('span.lv-num', 'Level ' + tot.level), h('span.lv-track', fill), h('span.lv-left', (tot.need - tot.into) + ' to go'));
  }
  // Skippable sequence: a tap, Enter, Space or Escape ends it; returns { done(fn), skip, after(ms, fn) }.
  function sequence(ov, onEnd) {
    var timers = [], ended = false;
    var end = function (how) {
      if (ended) return; ended = true;
      timers.forEach(clearTimeout);
      document.removeEventListener('keydown', onKey, true);
      onEnd(how);
    };
    // keys belong to the wrap only while it is on screen and no dialog (Pause) is over it (review C2)
    var onKey = function (ev) {
      if (!ov.isConnected) { end('gone'); return; }
      if (M.ui.dialog && typeof M.ui.dialog.count === 'function' && M.ui.dialog.count() > 0) return;
      if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); end('key'); }
    };
    document.addEventListener('keydown', onKey, true);
    ov.addEventListener('click', function () { end('tap'); });
    return { after: function (ms, fn) { timers.push(setTimeout(function () { if (!ended) fn(); }, ms)); }, end: end, ended: function () { return ended; } };
  }
  function blockId(sum) {
    var ids = sum.ids || [];
    if (ids.length) return String(ids[0]) + '+' + ids.length;
    return String(sum.sid || 'b') + ':' + (M.util ? M.util.hash((sum.keys || []).join(',')).toString(36) : (sum.keys || []).length);
  }

  // ---------- block wrap, neutral pause, calm beat ----------
  function blockEnd(el, sum) {
    return new Promise(function (resolve) {
      var tiers = blk ? blk.tiers : {}, started = blk ? blk.start : 0;
      newBlock();
      try {
        if (!el || quietOn || !sum || (sum.scored | 0) < 4 || !st()) { if (M.sfx) M.sfx.newPhrase(); resolve({ shown: 'none' }); return; }
        var state = st(), now = Date.now(), tz = new Date().getTimezoneOffset(), id = blockId(sum), arm = 'wrap';
        if (M.experiments && typeof M.experiments.wrapArm === 'function') { try { arm = M.experiments.wrapArm(state, id, sum, now, tz) || 'wrap'; } catch (e) { err('juice.arm', e); } }
        blockN++;
        var h = M.ui.h, ov = h('div.jz-over', { role: 'status', 'aria-live': 'polite', tabindex: '-1', data: { arm: arm } });
        el.appendChild(ov);
        var seq = sequence(ov, function (how) {
          if (ov.parentNode) ov.parentNode.removeChild(ov);
          // how the block ended goes with its arm: blocks cut short by a tap or key leave the experiment (review S3)
          if (M.experiments && typeof M.experiments.wrapEnd === 'function') { try { M.experiments.wrapEnd(state, id, how, Date.now()); } catch (e) { err('juice.wrapEnd', e); } }
          resolve({ shown: arm, how: how, id: id });
        });
        var skip = h('button.btn.quiet.small.jz-skip', { type: 'button' }, 'Skip');
        if (arm === 'pause') { if (M.sfx) M.sfx.newPhrase(); pauseCard(ov); }
        else wrapCard(ov, sum, tiers, state, started);
        ov.appendChild(skip);
        try { ov.focus({ preventScroll: true }); } catch (e) { /* focus is optional */ }
        seq.after(WRAP_MS, function () { if (!ov.isConnected) seq.end('gone'); else calmBeat(ov, sum, skip); });
        // ran to its end only if it was still on screen: an overlay that left the page or a hidden page counts as cut short
        seq.after(WRAP_MS + CALM_MS, function () { seq.end(ov.isConnected && !document.hidden ? 'time' : 'gone'); });
      } catch (e) { err('juice.block', e); resolve({ shown: 'error' }); }
    });
  }
  function pauseCard(ov) {
    var h = M.ui.h;
    ov.appendChild(h('div.jz-card.jz-pause', h('p.jz-head', 'Short pause'), h('span.jz-line')));
  }
  // The headline is a memory event, never practice accuracy (review S17): came back by itself; back after three weeks;
  // back after a week; back from an earlier day; new words met; else a plain "Block done".
  // v2: is any item of this block from another district? (then the block is worded by its district)
  function otherDistrict(items) { return !!(M.game && M.game.rowOf) && items.some(function (x) { return M.game.rowOf(x.key) !== 'ja'; }); }
  function blockNoun(items) {
    if (otherDistrict(items) && M.game.nounOf) return M.game.nounOf(items.map(function (x) { return x.key; }));
    return items.some(function (x) { return x.id.indexOf('w:') === 0; }) ? ['word', 'words'] : ['kana', 'kana'];
  }
  // what the finale met, named by its district: ' new ideas met', ' new lines met', ' new words and kana met'; several
  // districts: ' new things met: 3 words and kana, 2 lines, 5 ideas' (fix round 3)
  var MET = { ja: ['word or kana', 'words and kana'], wfw: ['line', 'lines'], mat: ['idea', 'ideas'] };
  function metNoun(n, by, hl) {
    var ks = ['ja', 'wfw', 'mat'].filter(function (k) { return (by[k] | 0) > 0; });
    var nm = function (k, x) { return MET[k] ? (x === 1 ? MET[k][0] : MET[k][1]) : (x === 1 ? 'thing' : 'things'); };
    if (ks.length > 1) return ' new things met: ' + ks.map(function (k) { return by[k] + ' ' + nm(k, by[k]); }).join(', ');
    var k = ks[0] || (hl && hl.parts && hl.parts.length === 1 && hl.parts[0].track) || (hl ? null : 'ja');
    return ' new ' + nm(k, n) + ' met';
  }
  function wrapCard(ov, sum, tiers, state, started) {
    var h = M.ui.h, t = sum.tiers || [], items = distinctItems(sum.keys);
    var noun = blockNoun(items), since = started || 0, back = 0, met = 0;
    items.forEach(function (x) {
      var r = state.items[x.key];
      if (!r) return;
      if (typeof r.first === 'number' && r.first >= since) met++;
      else if ((r.succ || []).some(function (z) { return Array.isArray(z) && z[0] >= since && z[1] >= M.game.params.minGapDays; })) back++;
    });
    var head = t[4] ? plural(t[4], noun[0] + ' came back by itself', noun[1] + ' came back by themselves')
      : t[3] ? plural(t[3], noun[0], noun[1]) + ' came back after three weeks or more'
        : t[2] ? plural(t[2], noun[0], noun[1]) + ' came back after a week or more'
          : back ? plural(back, noun[0], noun[1]) + ' came back from an earlier day'
            : met ? plural(met, 'new ' + noun[0], 'new ' + noun[1]) + ' met'
              : 'Block done';
    var pts = Math.max(0, sum.points | 0), tot = null;
    try { tot = M.game.totals(state, { running: sum.sid }); } catch (e) { tot = null; }
    var lvUp = tot && sess && sess.level != null && tot.level > sess.level;
    var card = h('div.jz-card.jz-wrap');
    card.appendChild(h('p.jz-head', head));
    if (pts > 0) { var num = h('span.jz-pts-n', '+0'); card.appendChild(h('p.jz-pts', num, h('span.jz-pts-l', ' depth points'))); countUp(num, pts, 1100, true); }
    // the block's items as windows: lit when they come back by themselves; the long-gap recalls of this block glow in
    card.appendChild(winsRow(items, state, tiers, tot ? tot.level : 1));
    if (tot) card.appendChild(levelBar(tot, pts));
    if (lvUp) { var un = M.game.unlocked(tot.level).filter(function (u) { return u.level > sess.level; }).map(function (u) { return u.name; }); card.appendChild(h('p.jz-level', 'Level ' + tot.level + '!' + (un.length ? ' Unlocked: ' + un.join(', ') + '.' : ''))); sess.level = tot.level; }
    var first = false;
    try { first = !M.store.hasFlag('jz:hello'); if (first) M.store.flag('jz:hello', true); } catch (e) { first = false; }
    var line = M.ui.companion ? M.ui.companion.pick({ level: lvUp, organic: t[4], t3: t[3], t2: t[2], right: sum.right, n: blockN, first: first }) : null;
    var wrap = h('div.jz-wrap-row', line ? cpEl(line, { small: true }) : null, card);
    ov.appendChild(wrap);
    if (M.sfx) { if (lvUp) M.sfx.motif(); else M.sfx.resolve(t[3] > 0 || t[4] > 0); }
  }
  // The block's items as windows (no words): lit when they come back by themselves, an ember when they did before; the
  // block's long-gap recalls glow in one by one. A window still dark always comes with the line that says what lights it,
  // so a new player's dark row does not read as failure (fresh-player run, fix round 3).
  function winsRow(items, state, tiers, level) {
    var h = M.ui.h, lk = null, k = 0, dark = 0;
    try { lk = M.game.look(state, level || 1); } catch (e) { lk = null; }
    var row = h('div.jz-wins.lt.lt-' + ((lk && lk.lantern) || 'amber'), { 'aria-hidden': 'true' });
    var orgIds = M.storeSchema && M.storeSchema.organicIds ? M.storeSchema.organicIds(state) : {};
    var shown = items.slice(0, 10), word = shown.some(function (x) { return x.id.indexOf('w:') === 0; }), other = otherDistrict(shown), noun = blockNoun(shown);
    shown.forEach(function (x) {
      var mine = other && M.game.rowOf(x.key) !== 'ja', gk = mine && M.game.gotKey ? M.game.gotKey(x.key) : x.id;
      var org = mine && M.game.organicNow ? M.game.organicNow(state, x.key) : !!orgIds[x.id], got = state.game && state.game.v11 && state.game.v11.got && state.game.v11.got[gk] != null;
      var tr = (tiers && tiers[x.key]) || 0, cls = org ? 'o' : got ? 'e' : 'm';
      if (cls === 'm') dark++;
      var w = h('span.jz-win.w-' + cls + (tr >= 2 ? '.w-new' : ''));
      if (tr >= 2) w.style.setProperty('--i', String(k++));
      row.appendChild(w);
    });
    if (!dark) return row;
    return h('div.jz-wins-box', row, h('p.jz-wins-cap', { 'aria-hidden': 'true' }, 'A window lights up when its ' + (other ? noun[0] : word ? 'word' : 'kana') + ' comes back by itself on a later day.'));
  }
  // The calm beat shows the block's words again, except a word met in this session whose end-of-session re-test is still to
  // come: that re-test feeds the near meter, so it must not get an extra look first (review S20).
  function closePending(state, key) {
    var r = state.items && state.items[key], since = sess ? sess.start : 0;
    if (!r || typeof r.first !== 'number' || r.first < since) return false;
    var log = state.log || [];
    for (var i = log.length - 1; i >= 0; i--) { var e = log[i]; if (!e || e.at < since) break; if (e.key === key && e.phase === 'close') return false; }
    return true;
  }
  // When no word is left to show (every one is new and waits for its re-test), the beat shows the town without words and a
  // plain rest line, never an empty screen (review P6); the windows row if the town cannot be drawn.
  function calmBeat(ov, sum, skip) {
    var h = M.ui.h, state = st() || {}, items = distinctItems(sum.keys);
    var words = items.filter(function (x) { return !closePending(state, x.key); }).map(function (x) { return itemWord(x.key); }).filter(Boolean).slice(0, 6);
    M.ui.clear(ov);
    if (words.length) {
      var drift = h('div.jz-drift', { 'aria-hidden': 'true' }, words.map(function (w, i) { return h('span.jz-dw', { style: { '--i': String(i) } }, h('span.jz-dw-ja', { lang: 'ja' }, w.jp), w.en ? h('span.jz-dw-en', w.en) : null); }));
      ov.appendChild(h('div.jz-card.jz-calm', { data: { calm: 'words' } }, h('p.jz-head', 'A few seconds of rest: Machi bets this helps the block’s words settle.'), drift));
    } else {
      var pic = null, how = 'town';
      try { pic = M.ui.town && M.ui.town.mini ? M.ui.town.mini(null, {}) : null; } catch (e) { err('juice.calmTown', e); pic = null; }
      if (!pic) { how = 'windows'; pic = winsRow(items, state, null, 1); }
      ov.appendChild(h('div.jz-card.jz-calm', { data: { calm: how } }, h('p.jz-head', 'A few seconds of rest in your town.'), h('div.jz-calm-pic', { 'aria-hidden': 'true' }, pic)));
    }
    ov.appendChild(skip);
  }

  // ---------- session finale ----------
  function nextTime(state, now) {
    var items = state.items || {}, DAY = 86400000, target = (state.profile && state.profile.settings && state.profile.settings.retention) || 0.85;
    var week = {}, any = {};
    for (var k in items) {
      var r = items[k];
      if (!r || !r.fsrs || !(r.fsrs.S > 0) || typeof r.seen !== 'number' || !M.fsrs) continue;
      var id = M.game.itemOf(k), soon = M.fsrs.R((now + DAY - r.fsrs.last) / DAY, r.fsrs.S) < target;
      if (!soon) continue;
      any[id] = 1;
      if ((now + DAY - r.seen) / DAY >= 7) week[id] = 1;
    }
    // No due counts anywhere (PLAN-v2 §2): the line says what comes back, never how many.
    var w = Object.keys(week).length, a = Object.keys(any).length;
    var fol = M.track && M.track.followed ? M.track.followed(state) : ['ja'], onlyJa = fol.length === 1 && fol[0] === 'ja';
    if (!onlyJa) return w ? 'Next time: what you met a week or more ago comes back.' : a ? 'Next time: what you met comes back as it gets ready.' : 'Next time: what you met today comes back to you.';
    if (w) return 'Next time: words you met a week or more ago come back.';
    if (a) return 'Next time: the words you met come back as they get ready.';
    return 'Next time: the words you met today come back to you.';
  }
  function cardEl(c, reveal) {
    var h = M.ui.h, d = c.met ? new Date(c.met) : null;
    return h('div.mcard.fin-' + c.finish + (c.rare ? '.mcard-rare' : '') + (reveal && !rm() ? '.mcard-reveal' : ''), { role: 'group', 'aria-label': 'Memory card: ' + c.jp + ', ' + c.gloss },
      h('span.mcard-jp', { lang: 'ja' }, c.jp), c.kana && c.kana !== c.jp ? h('span.mcard-kana', { lang: 'ja' }, c.kana) : null,
      h('span.mcard-en', c.gloss), h('span.mcard-meta', (d ? 'Met ' + d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' · ' : '') + plural(c.scenes, 'scene', 'scenes')),
      c.rare ? h('span.mcard-rare-l', 'Rare: back after 60+ days') : null);
  }
  function finale(el, sum) {
    return new Promise(function (resolve, reject) {
      try {
        sum = sum || {};
        var state = st();
        if (!el || !state || !M.game || sum.mode === 'cup' || sum.counted === false) { resolve({ shown: false }); return; }
        var now = Date.now(), start = sum.start || (sess && sess.start) || now, sids = sum.sids || [];
        var g0 = M.game.view(state);
        M.game.sync(state, now, { tz: new Date().getTimezoneOffset() });
        var v = M.game.block(state), pts = 0;
        sids.forEach(function (sid) { pts += M.game.sessionPoints(state, sid); });
        var newGot = Object.keys(v.got).filter(function (id) { return v.got[id] >= start; }), newTw = Object.keys(v.tw).filter(function (e) { return v.tw[e] >= start; });
        pts += newGot.length * M.game.params.organicPts + newTw.length * M.game.params.pairPts;
        var tot = M.game.totals(state), lvFrom = sess && sess.level != null ? sess.level : M.game.levelFor(tot.points - pts).level;
        var quests = M.game.quests.check(state, M.content, now);
        M.game.quests.fill(state, M.content, now);
        var card = M.game.cards.toReveal(state, M.content, start, 1)[0] || null;
        if (card) M.game.cards.markRevealed(state, [card.id], now);
        try { M.store.save('finale'); } catch (e) { err('juice.save', e); }
        var h = M.ui.h, box = h('section.jz-fin', { 'aria-label': 'Session highlights' });
        var town = h('div.jz-fin-town');
        if (M.ui.town && M.ui.town.mini) M.ui.town.mini(town, { fresh: newGot, level: tot.level });
        box.appendChild(town);
        // a session without a recall after a gap (every first day) shows what it did build: the new words and kana met
        // fix round 3 (fp3-ret: "5 new words and kana met" after reading a Shelf text): counted, and then named, by district
        var met = {}, metBy = {};
        for (var mk in state.items) {
          var mr = state.items[mk], mid = M.game.itemOf(mk);
          if (!mr || typeof mr.first !== 'number' || mr.first < start || met[mid]) continue;
          met[mid] = 1; var mt = M.game.rowOf ? M.game.rowOf(mk) : 'ja'; metBy[mt] = (metBy[mt] || 0) + 1;
        }
        var nMet = Object.keys(met).length;
        // the lit windows are the results' number: one rule, one function (review S5)
        var lit = 0; try { lit = M.store.totals(now).organic; } catch (e) { lit = 0; }
        // v2: a session with Word for word or the Shelf (m2's district headline is non-null): its own words, its headline,
        // and every quarter's lit windows (the hall's lines known cold, the workshop's ideas)
        var hl = null; try { hl = M.measure && M.measure.headline ? M.measure.headline(state, now, { id: sids[0], eng: sids, start: start, tz: new Date().getTimezoneOffset() }) : null; } catch (e) { err('juice.headline', e); hl = null; }
        if (hl) { try { var qz = M.ui.town && M.ui.town.quarters ? M.ui.town.quarters({ now: now }) : {}; lit += (qz.wfw ? qz.wfw.lit : 0) + (qz.mat ? qz.mat.lit : 0); } catch (e) { err('juice.quarters', e); } }
        // fix round 1 (fp2-shelf: "8 new things met" here, "2 new things met" in the results): one source for the number,
        // m2's headline (the things met for the first time and answered or studied in this session)
        if (hl && Array.isArray(hl.parts)) {
          nMet = hl.parts.reduce(function (a, p) { return a + ((p && p.n && p.n.fresh) | 0); }, 0);
          metBy = {}; hl.parts.forEach(function (p) { if (p && p.track && p.n && p.n.fresh) metBy[p.track] = (metBy[p.track] || 0) + (p.n.fresh | 0); });
        }
        // Calm mode shows no score (its description promises none): no points, no level bar (points still count, unseen)
        var calm = sum.mode === 'calm', showPts = pts > 0 && !calm;
        var num = h('span.jz-pts-n', '+0'), stats = h('div.jz-fin-stats',
          showPts ? h('p.jz-fin-stat', num, h('span.jz-pts-l', ' depth points')) : h('p.jz-fin-stat', h('b', String(nMet)), metNoun(nMet, metBy, hl)),
          h('p.jz-fin-stat', h('b', String(lit)), lit === 1 ? ' window lit' : ' windows lit'));
        box.appendChild(stats);
        if (hl && hl.text) box.appendChild(h('p.jz-fin-head', hl.text));
        if (!calm) box.appendChild(levelBar(tot, pts));
        // fix round 2 (fp3-wfw, fp3-shelf: "Level 1, 108 to go" and "depth points" meant nothing to a new player): the first
        // times (a player's first three sessions, or still level 1 and never told), one plain line under the level bar
        var lvWhy = !calm && ((state.sessions || []).length <= 3 || (tot.level <= 1 && !M.store.hasFlag('jz:lv-why')));
        if (lvWhy) {
          box.appendChild(h('p.jz-next.jz-lv-why', 'Your level rises with depth points: ' + Math.max(0, tot.need - tot.into) + ' more for level ' + (tot.level + 1) + '. Points come only from memories that last, things you still recall after a gap (longer gaps pay more), never from time spent.'));
          try { if (!M.store.hasFlag('jz:lv-why')) M.store.flag('jz:lv-why'); } catch (e) { err('juice.lvwhy', e); }
        }
        var lvUp = !calm && tot.level > lvFrom;
        if (lvUp) { var un = M.game.unlocked(tot.level).filter(function (u) { return u.level > lvFrom; }).map(function (u) { return u.name; }); box.appendChild(h('p.jz-level', 'Level ' + tot.level + '!' + (un.length ? ' Unlocked: ' + un.join(', ') + '.' : ''))); }
        quests.forEach(function (q) { box.appendChild(h('p.jz-quest', '✓ Quest done: ' + q.text)); });
        if (card) box.appendChild(cardEl(card, true));
        // the line fits how the session ended: a session ended early gets no "good work today" over "Session ended early"
        var line = M.ui.companion ? M.ui.companion.pick({ level: lvUp, card: !!card, finale: true, early: !!sum.early }) : null;
        if (line) box.appendChild(cpEl(line, { small: true }));
        if (tot.points <= 0 && !calm && !lvWhy) box.appendChild(h('p.jz-next', jaStarted(state) ? 'Depth points start when words come back after a gap: from your next day of practice.'
          : 'Depth points pay for memories, not time: from your next day, everything that comes back after a gap earns them.'));
        box.appendChild(h('p.jz-next', nextTime(state, now)));
        if (typeof sum.share === 'function') box.appendChild(M.ui.button('Share', function () { sum.share(); }, { cls: 'small' }));
        M.ui.clear(el); el.appendChild(box);
        if (showPts) countUp(num, pts, 1400, false);
        var hush = quietOn || sum.mode === 'calm', cardT = null;
        if (M.sfx && !hush) { if (card) cardT = setTimeout(function () { M.sfx.card(card.rare); }, 900); else M.sfx.motif(); }
        if (sess) sess.level = tot.level;
        var doneAt = rm() ? 0 : Math.min(FIN_MAX, 2600 + newGot.length * 50);
        // a tap skips to the end state: every light on, the final numbers, no sound still to come
        var finished = false, finish = function (how) {
          if (finished) return; finished = true;
          if (how === 'tap') { clearTimeout(cardT); if (showPts) num.textContent = '+' + pts; }
          box.classList.add('jz-fin-done');
          resolve({ shown: true, how: how, points: pts, level: tot.level, card: card ? card.id : null, quests: quests.length, lit: lit, fresh: newGot.length, before: g0.upd });
        };
        box.addEventListener('click', function () { finish('tap'); });
        setTimeout(function () { finish('time'); }, doneAt);
      } catch (e) { err('juice.finale', e); reject(e); }
    });
  }

  M.juice = { verdict: verdict, blockEnd: blockEnd, finale: finale, reset: reset, quiet: quiet, isQuiet: function () { return quietOn; },
    params: { WRAP_MS: WRAP_MS, CALM_MS: CALM_MS, POP_MS: POP_MS, FIN_MAX: FIN_MAX }, nextTime: nextTime, blockId: blockId, cardEl: cardEl };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
