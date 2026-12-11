"""Game feel in a real session (CONTRACTS-3 §3): no effect on a miss or "I don't know", nothing of the game layer moves
while a stimulus or a reveal is on screen, the answer pop stays within 400 ms, the block wrap and calm beat each within
5 s, skip by tap and by key; then the tiers' looks, reduced motion, and the finale (at most one card, within 30 s).
Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/game_juice.py [--quick]"""
import asyncio, json, sys, time
from lib import open_page, ROOT, OUT, save_json
from shell_common import install, trial, answer, reproduce
from playwright.async_api import async_playwright

# A test exercise: the demo's choice trials with the "I don't know" button (study cards as in the demo).
IDK_EX = r"""
(function (M) {
  var demo = M.ex.get('demo').def;
  function render(t, host) {
    if (t.fmt === 'study' || !Array.isArray(t.options)) return demo.render(t, host);
    var ui = host.ui, el = host.el, it = t.item || {};
    var top = ui.h('div.ex-top'); el.appendChild(top);
    top.appendChild(ui.stim(t.facet === 'kana' ? it.ch : (it.lemma || it.kana || t.answer)));
    var ch = ui.choice({ options: t.options, idk: true,
      onPick: function (i, ev) { ch.lock(); host.done({ correct: i === t.answerIdx, given: t.options[i], ev: ev }); },
      onIdk: function (ev) { ch.lock(); host.done({ correct: false, idk: true, ev: ev }); } });
    el.appendChild(ch.el);
  }
  var def = { title: 'Game test', tag: 'test only', render: render };
  M.ex.ids().filter(function (id) { return ['cup-study', 'cup-test'].indexOf(id) < 0; }).forEach(function (id) { M.ex.register(id, def); });
})(window.M);
"""
INIT = """window.__vib = []; try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: function (ms) { window.__vib.push(ms); return true; } }); } catch (e) {}"""
MINE = """() => document.getAnimations().filter(a => a.playState === 'running').map(a => { const t = a.effect && a.effect.target;
  const c = t ? String((t.className && t.className.baseVal != null) ? t.className.baseVal : t.className) : '';
  return { c, name: a.animationName || '', d: a.effect ? a.effect.getComputedTiming().duration : null }; })"""
GAME_CLS = ('jz-', 'w-new', 'lv-fill', 'mcard', 'cp-')

class Checks:
    def __init__(self): self.ok = 0; self.bad = []; self.notes = {}
    def check(self, cond, what):
        if cond: self.ok += 1
        else: self.bad.append(what); print('FAIL', what)

async def mine_running(pg):
    return [a for a in await pg.evaluate(MINE) if any(k in a['c'] for k in GAME_CLS)]

async def session_run(b, C, quick):
    ctx, pg, errors = await open_page(b, 'phone', 'dark')
    await ctx.add_init_script(INIT)
    await pg.reload()
    await pg.wait_for_selector('html[data-ready="1"]', timeout=120000)
    if await pg.locator('#welcome-go').count():
        await pg.click('#welcome-go')
    await install(pg)
    await pg.add_script_tag(content=IDK_EX)
    await pg.evaluate("() => { M.store.setSettings({ melody: true, sfx: 0.6 }); M.app.runner.start({ minutes: 5 }); }")
    plan = ['r', 'r', 'w', 'r', 'i', 'r', 'r', 'w', 'r', 'r', 'i', 'r'] * 8
    wraps, k, answered, t_end = [], 0, 0, time.time() + (150 if quick else 300)
    skip_mode = ['none', 'tap', 'key']
    while time.time() < t_end and len(wraps) < 3:
        # a wrap on screen?
        if await pg.locator('.jz-over').count():
            how = skip_mode[min(len(wraps), 2)]
            t0 = time.time()
            arm = await pg.evaluate("""() => { const o = document.querySelector('.jz-over'); return { arm: o.getAttribute('data-arm'),
              pts: o.querySelectorAll('.jz-pts').length, wins: o.querySelectorAll('.jz-win').length, cp: o.querySelectorAll('.cp').length,
              sound: M.sfx ? M.sfx.log.filter(e => e.played && e.t > performance.now() - 600).length : 0 }; }""")
            C.notes.setdefault('arms', []).append(arm['arm'])
            if arm['arm'] == 'pause':
                C.check(arm['pts'] == 0 and arm['wins'] == 0 and arm['cp'] == 0 and arm['sound'] == 0, 'the neutral pause shows no points, lights, companion or sound: %r' % arm)
            else:
                C.check(arm['wins'] >= 1, 'the wrap shows the block as windows: %r' % arm)
            if how == 'none':
                await pg.wait_for_selector('.jz-calm', timeout=8000)
                t1 = time.time()
                await pg.screenshot(path=str(OUT / 'game-calm-phone-night.png'))
                await pg.wait_for_selector('.jz-over', state='detached', timeout=9000)
                t2 = time.time()
                C.check(t1 - t0 <= 5.4, 'wrap phase within 5 s (%.2f)' % (t1 - t0))
                C.check(t2 - t1 <= 5.4, 'calm beat within 5 s (%.2f)' % (t2 - t1))
                wraps.append({'how': how, 'wrap': round(t1 - t0, 2), 'calm': round(t2 - t1, 2)})
            else:
                await pg.wait_for_timeout(400)
                if how == 'tap': await pg.click('.jz-over', position={'x': 20, 'y': 20})
                else: await pg.keyboard.press('Enter')
                await pg.wait_for_selector('.jz-over', state='detached', timeout=2000)
                wraps.append({'how': how, 'gone': round(time.time() - t0, 2)})
                C.check(time.time() - t0 < 2.5, 'skip by %s ends the wrap at once' % how)
            continue
        t = await trial(pg)
        if not t or t['phase'] != 'trial':
            await pg.wait_for_timeout(150); continue
        # nothing of the game layer moves while the stimulus is on screen
        run = await mine_running(pg)
        C.check(not run, 'no game motion during a stimulus: %r' % run[:3])
        act = plan[k % len(plan)] if t['fmt'] != 'study' else 'r'
        k += 1
        log0 = await pg.evaluate("() => (M.sfx ? M.sfx.log.length : 0) + ':' + window.__vib.length")
        if act == 'i' and await pg.locator('.trial .opt-idk').count():
            await pg.click('.trial .opt-idk')
        else:
            act = 'r' if act == 'i' else act
            await answer(pg, right=(act == 'r'))
        answered += 1
        await pg.wait_for_timeout(180)
        if t['fmt'] == 'study':
            continue
        if act in ('w', 'i'):
            st = await pg.evaluate("""() => ({ pop: document.querySelectorAll('.opt.jz-pop, .opt.jz-t1, .opt.jz-t2, .opt.jz-t3, .opt.jz-t4').length,
              cheer: document.querySelectorAll('.jz-cheer').length, log: (M.sfx ? M.sfx.log.length : 0) + ':' + window.__vib.length })""")
            C.check(st['pop'] == 0 and st['cheer'] == 0, 'no visual effect after a %s' % ('miss' if act == 'w' else 'IDK'))
            C.check(st['log'] == log0, 'no sound or vibration after a %s (%s → %s)' % ('miss' if act == 'w' else 'IDK', log0, st['log']))
            run = await mine_running(pg)
            C.check(not run, 'no game motion during the reveal: %r' % run[:3])
            if act == 'i': C.notes['idk_seen'] = True
            await pg.wait_for_timeout(300)
            if await pg.locator('.repro').count():
                try: await reproduce(pg, t)
                except Exception: pass
            try: await pg.click('.fb .fb-next', timeout=3000)
            except Exception: pass
        else:
            try:
                await pg.wait_for_selector('.opt.jz-t1, .opt.jz-t2, .opt.jz-t3, .opt.jz-t4', timeout=1500)
                pop = await pg.evaluate("""() => { const el = document.querySelector('.opt.jz-t1, .opt.jz-t2, .opt.jz-t3, .opt.jz-t4');
                  const an = el ? el.getAnimations() : []; return { n: an.length, max: Math.max(0, ...an.map(a => { const t = a.effect.getComputedTiming(); return (t.delay || 0) + t.duration; })), vib: window.__vib.slice(-1)[0] || null }; }""")
                C.check(pop['max'] <= 400, 'the answer pop lasts at most 400 ms (%s)' % pop['max'])
                C.check(pop['vib'] is None or pop['vib'] <= 15, 'vibration at most 15 ms (%s)' % pop['vib'])
                C.notes['pop'] = pop
            except Exception:
                C.notes.setdefault('no_pop', 0); C.notes['no_pop'] += 1
    C.notes['wraps'] = wraps; C.notes['answered'] = answered
    C.check(len(wraps) >= (2 if quick else 3), 'wraps seen: %d' % len(wraps))
    C.check(C.notes.get('idk_seen'), 'an IDK answer was tested')
    sfx = await pg.evaluate("() => M.sfx ? M.sfx.log.filter(e => e.played && e.speech).length : -1")
    C.check(sfx == 0, 'no effect started while speech played (%s)' % sfx)
    C.notes['errors'] = errors[:5]
    C.check(not [e for e in errors if 'game' in e or 'juice' in e or 'sfx' in e], 'no game-layer errors: %r' % errors[:3])
    await ctx.close()

async def direct(b, C, reduced):
    """Tiers on a fake option and feedback panel, with and without reduced motion; the finale on a seeded player."""
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, color_scheme='dark', reduced_motion='reduce' if reduced else 'no-preference')
    pg = await ctx.new_page(); errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    await pg.goto((ROOT / 'dist/machi.html').as_uri())
    await pg.wait_for_selector('html[data-ready="1"]', timeout=120000)
    if await pg.locator('#welcome-go').count():
        await pg.click('#welcome-go')
    res = await pg.evaluate("""async () => {
      const out = [];
      for (const tier of [1, 2, 3, 4]) {
        const z = document.createElement('div'); z.className = 'session'; z.innerHTML = '<div class="trial"><div class="choice"><button class="btn opt is-right" data-i="0">駅</button></div></div><div class="fbzone"><div class="fb"></div></div>';
        document.body.appendChild(z);
        const el = z.querySelector('.opt'), n0 = M.sfx.log.length;
        M.juice.reset();
        const ok = M.juice.verdict({ el, t: { key: 'w:0001#mean', ex: 'recall', fmt: 'choice4' }, res: { correct: true, at: Date.now() }, tier });
        await new Promise(r => setTimeout(r, 30));
        const an = el.getAnimations().map(a => { const t = a.effect.getComputedTiming(); return (t.delay || 0) + t.duration; });
        out.push({ tier, ok, cls: el.className, anims: an.length, max: Math.max(0, ...an), cheer: z.querySelectorAll('.jz-cheer').length, sound: M.sfx.log.length - n0 });
        const miss = M.juice.verdict({ el, t: { key: 'w:0001#mean' }, res: { correct: false } }) || M.juice.verdict({ el, t: { key: 'w:0001#mean' }, res: { correct: false, idk: true } });
        out[out.length - 1].miss = miss;
        z.remove();
      }
      return out;
    }""")
    for r in res:
        C.check(r['ok'] and ('jz-t%d' % r['tier']) in r['cls'], 'tier %d marks the right option' % r['tier'])
        C.check(r['max'] <= 400, 'tier %d effect within 400 ms (%s)' % (r['tier'], r['max']))
        C.check((r['cheer'] == 1) == (r['tier'] >= 3), 'tier %d cheer only from tier 3' % r['tier'])
        C.check(r['sound'] >= 1, 'tier %d keeps its sound' % r['tier'])
        C.check(not r['miss'], 'a miss or IDK call does nothing (tier %d run)' % r['tier'])
        if reduced: C.check(r['anims'] == 0, 'reduced motion: no animation (tier %d)' % r['tier'])
    # blockEnd budget and skip without a runner; the finale on a seeded player
    fin = await pg.evaluate("""async () => {
      const S = M.store.state, C = M.content, DAY = 86400000, T0 = Date.now() - 50 * DAY;
      M.store.flag('placement', true); S.profile.stage = 1;
      for (let d = 0; d < 50; d += 2) {
        let now = T0 + d * DAY; const rr = M.rng.make('s' + d), s = M.session.create(S, C, now, M.rng.make('p' + d), { minutes: 10, tz: 0 });
        for (let tr, i = 0; (tr = s.next(now)) && i < 260; i++) { const rt = 1400 + Math.floor(rr.next() * 900); now += rt + 1300;
          const res = { id: tr.id, key: tr.key, correct: rr.next() < 0.9, rtMs: rt, hint: false, ctxId: tr.ctx.id, at: now }; const b = M.game.snapshot(tr, S); s.record(res); M.game.commit(tr, res, b); }
      }
      // one more session "now" so the finale has this session's events
      const start = Date.now() - 60000; let now = start; const s = M.session.create(S, C, now, M.rng.make('fin'), { minutes: 10, tz: 0 }), rr = M.rng.make('finr');
      for (let tr, i = 0; (tr = s.next(now)) && i < 260; i++) { const rt = 1300; now += 200; const res = { id: tr.id, key: tr.key, correct: rr.next() < 0.92, rtMs: rt, hint: false, ctxId: tr.ctx.id, at: now }; const b = M.game.snapshot(tr, S); s.record(res); M.game.commit(tr, res, b); }
      M.gameUI.markDirty();
      const el = document.createElement('div'); el.id = 'fin'; document.body.prepend(el);
      const t0 = performance.now(); const r = await M.juice.finale(el, { sids: [s.id], start: start - 1, mode: 'guided', counted: true });
      return { r, ms: performance.now() - t0, reveals: el.querySelectorAll('.mcard-reveal, .mcard').length, quests: el.querySelectorAll('.jz-quest').length, html: el.textContent.slice(0, 300) };
    }""")
    C.check(fin['r']['shown'] and fin['ms'] <= 30000, 'finale within 30 s (%d ms)' % fin['ms'])
    tap = await pg.evaluate("""async () => {
      const el = document.createElement('div'); document.body.prepend(el);
      const t0 = performance.now(), p = M.juice.finale(el, { sids: [], start: Date.now() - 1000, mode: 'guided', counted: true });
      await new Promise(r => setTimeout(r, 60)); const box = el.querySelector('.jz-fin'); if (box) box.click();
      const r = await p; const n = el.querySelector('.jz-pts-n'); return { r, ms: performance.now() - t0, num: n ? n.textContent : null };
    }""")
    C.check(tap['r'].get('how') in ('tap', 'time') and tap['ms'] < 1500, 'the finale skips on a tap (%d ms, %s)' % (tap['ms'], tap['r'].get('how')))
    C.check(tap['num'] == ('+%d' % tap['r']['points'] if tap['r']['points'] > 0 else None), 'a skipped finale shows its final number, or no "+0" (%s)' % tap['num'])
    C.check(fin['reveals'] <= 1, 'at most one card in the finale (%d)' % fin['reveals'])
    C.notes['finale' + ('_rm' if reduced else '')] = fin
    await pg.screenshot(path=str(OUT / ('game-finale-phone-night%s.png' % ('-rm' if reduced else ''))))
    skip = await pg.evaluate("""async () => {
      const box = document.createElement('div'); document.body.prepend(box);
      M.juice.reset();
      const sum = { scored: 8, right: 7, tiers: [1, 5, 1, 1, 0], keys: Object.keys(M.store.state.items).slice(0, 8), points: 120, seg: 'core', sid: 'x', ids: ['x-1', 'x-2'] };
      const t0 = performance.now(); const p = M.juice.blockEnd(box, sum);
      await new Promise(r => setTimeout(r, 300)); box.querySelector('.jz-over').click();
      const r = await p; return { r, ms: performance.now() - t0 };
    }""")
    C.check(skip['r']['how'] == 'tap' and skip['ms'] < 1500, 'blockEnd skips on a tap (%d ms)' % skip['ms'])
    # the calm beat: never an empty screen when every word is new (review P6); drifting words and glosses stay on screen
    # at 390 px (review P5), checked over the whole drift with the longest glosses in the content
    for kind in ('new', 'long'):
        await pg.evaluate("""(kind) => {
          const S = M.store.state, C = M.content;
          M.juice.reset();
          const now = Date.now(), fresh = C.words.filter(w => !S.items[w.id + '#mean']);
          const gl = (w) => String([].concat(w.gloss || [])[0] || '').length;
          const keys = (kind === 'new' ? fresh.slice(0, 8) : fresh.slice().sort((a, b) => gl(b) - gl(a)).slice(0, 6)).map(w => w.id + '#mean');
          // 'new': met in this session, the end-of-session re-test still to come
          if (kind === 'new') keys.forEach(k => { S.items[k] = { first: now, seen: now, fsrs: { S: 0.4, D: 5, last: now, reps: 1, lapses: 0 }, succ: [] }; });
          const box = document.createElement('div'); box.className = 'session calm-test'; document.body.prepend(box);
          window.__calmP = M.juice.blockEnd(box, { scored: keys.length, right: keys.length, tiers: [keys.length, 0, 0, 0, 0], keys, points: 0, seg: 'core', sid: 'calm-' + kind, ids: ['calm-' + kind + '-1'] });
        }""", kind)
        await pg.wait_for_selector('.calm-test .jz-calm', timeout=8000)
        await pg.wait_for_timeout(250)
        await pg.screenshot(path=str(OUT / ('game-calm-%s-phone%s.png' % (kind, '-rm' if reduced else ''))))
        m = await pg.evaluate("""async () => {
          const calm = document.querySelector('.calm-test .jz-calm'), wait = (ms) => new Promise(r => setTimeout(r, ms));
          const o = { how: calm.getAttribute('data-calm'), words: calm.querySelectorAll('.jz-dw').length, town: calm.querySelectorAll('svg.town-mini').length,
            head: calm.querySelector('.jz-head').textContent, W: document.documentElement.clientWidth, maxR: 0, minL: 1e9, picW: 0, inL: 1e9, inR: 1e9 };
          const pic = calm.querySelector('.jz-calm-pic'); if (pic) o.picW = Math.round(pic.getBoundingClientRect().width);
          for (let i = 0; i < 26; i++) {
            const dr = calm.querySelector('.jz-drift'), box = dr ? dr.getBoundingClientRect() : null;
            calm.querySelectorAll('.jz-dw, .jz-dw-ja, .jz-dw-en').forEach(e => { const r = e.getBoundingClientRect(); if (r.width) { o.maxR = Math.max(o.maxR, r.right); o.minL = Math.min(o.minL, r.left);
              if (box) { o.inL = Math.min(o.inL, r.left - box.left); o.inR = Math.min(o.inR, box.right - r.right); } } });
            await wait(150);
          }
          const ov = document.querySelector('.calm-test .jz-over'); if (ov) ov.click();
          const r = await window.__calmP; document.querySelector('.calm-test').remove();
          o.end = r.how; return o;
        }""")
        C.notes['calm_' + kind + ('_rm' if reduced else '')] = m
        if kind == 'new':
            C.check(m['how'] == 'town' and m['town'] == 1 and m['words'] == 0 and m['picW'] >= 200, 'all words new: the calm beat shows the town without words, not an empty screen: %r' % m)
            C.check('settle' not in m['head'], 'all words new: a plain rest line (%r)' % m['head'])
        else:
            C.check(m['how'] == 'words' and m['words'] >= 4, 'the calm beat shows the block words (%r)' % m)
            C.check(m['minL'] >= 0 and m['maxR'] <= m['W'], 'drifting words and glosses stay on screen at %d px (left %.1f, right %.1f)' % (m['W'], m['minL'], m['maxR']))
            C.check(m['inL'] >= -0.5 and m['inR'] >= -0.5, 'drifting words never leave their row, whatever clips around it (margins %.1f, %.1f)' % (m['inL'], m['inR']))
    # review P5 over 400 random word sets: at either end of the drift (static place +/- --drift) every word stays in its
    # row (the old row without side room failed 254 of 400 sets at 390 px, worst -13.8 px)
    st5 = await pg.evaluate("""() => {
      const C = M.content, h = M.ui.h, rnd = M.rng.make('p5'), out = { sets: 0, worst: 1e9, bad: 0 }, host = h('div.session'); document.body.prepend(host);
      const ws = C.words.filter(w => w.lemma || w.kana);
      for (let s = 0; s < 400; s++) {
        const n = 4 + (s % 3), pick = []; for (let i = 0; i < n; i++) pick.push(ws[Math.floor(rnd.next() * ws.length)]);
        const drift = h('div.jz-drift', pick.map((w) => h('span.jz-dw', { style: { animation: 'none' } }, h('span.jz-dw-ja', { lang: 'ja' }, w.lemma || w.kana), h('span.jz-dw-en', [].concat(w.gloss || []).slice(0, 1).join('')))));
        const ov = h('div.jz-over', h('div.jz-card.jz-calm', drift)); host.appendChild(ov);
        const d = parseFloat(getComputedStyle(drift).getPropertyValue('--drift')) || 0, box = drift.getBoundingClientRect();
        drift.querySelectorAll('.jz-dw').forEach(e => { const r = e.getBoundingClientRect(), m = Math.min(r.left - box.left, box.right - r.right) - d; out.worst = Math.min(out.worst, m); if (m < -0.5) out.bad++; });
        out.sets++; ov.remove();
      }
      host.remove(); out.worst = +out.worst.toFixed(1); return out;
    }""")
    C.notes['calm_p5' + ('_rm' if reduced else '')] = st5
    # leaving the session during a wrap (its overlay leaves the page) marks the block cut short, not run to its end
    gone = await pg.evaluate("""async () => {
      const S = M.store.state; M.juice.reset();
      const keys = Object.keys(S.items).slice(0, 6), box = document.createElement('div'); document.body.prepend(box);
      const t0 = performance.now(), p = M.juice.blockEnd(box, { scored: 6, right: 6, tiers: [6, 0, 0, 0, 0], keys, points: 0, seg: 'core', sid: 'gone', ids: ['gone-1', 'gone-2'] });
      await new Promise(r => setTimeout(r, 300)); box.remove();
      const r = await p, v = S.game.v11, rec = v.wrapKeys[r.id] || v.wrapOut[r.id];
      return { how: r.how, mark: rec ? rec[2] : null, ms: Math.round(performance.now() - t0) };
    }""")
    C.check(gone['how'] == 'gone' and gone['mark'] == 's' and gone['ms'] < 4500, 'a wrap that left the page counts as cut short: %r' % gone)
    # fix round 3 (fresh players): dark windows in the wrap always come with the line that says what lights them; the
    # finale of a session ended early has no "Good work today!"
    cap = await pg.evaluate("""async () => {
      const S = M.store.state, C = M.content, wait = (ms) => new Promise(r => setTimeout(r, ms)), out = {};
      const org = Object.keys(M.storeSchema.organicIds(S)).slice(0, 6).map(id => id + (id.indexOf('k:') === 0 ? '#kana' : '#mean'));
      const fresh = C.words.filter(w => !S.items[w.id + '#mean']).slice(0, 6).map(w => w.id + '#mean');
      for (const [name, keys] of [['dark', fresh], ['lit', org]]) {
        if (!keys.length) { out[name] = null; continue; }
        for (let i = 1; i <= 8; i++) {
          M.juice.reset();
          const box = document.createElement('div'); document.body.prepend(box);
          const p = M.juice.blockEnd(box, { scored: keys.length, right: keys.length, tiers: [keys.length, 0, 0, 0, 0], keys, points: 0, seg: 'core', sid: 'cap-' + name, ids: ['cap-' + name + '-' + i] });
          await wait(200);
          const ov = box.querySelector('.jz-over'), c = box.querySelector('.jz-wins-cap'), arm = ov ? ov.getAttribute('data-arm') : null;
          out[name] = { arm, wins: box.querySelectorAll('.jz-win').length, dark: box.querySelectorAll('.jz-win.w-m').length, cap: c ? c.textContent : null };
          if (ov) ov.click(); await p; box.remove();
          if (arm === 'wrap') break;
        }
      }
      const el = document.createElement('div'); document.body.prepend(el);
      const f = M.juice.finale(el, { sids: [], start: Date.now() - 1000, mode: 'guided', counted: true, early: true });
      await wait(60); const cp = el.querySelector('.cp'); out.early = cp ? [cp.getAttribute('data-line'), cp.textContent] : null;
      const fb = el.querySelector('.jz-fin'); if (fb) fb.click(); await f; el.remove();
      return out;
    }""")
    C.notes['wrap_caption' + ('_rm' if reduced else '')] = cap
    d = cap['dark']
    C.check(d and d['arm'] == 'wrap' and d['dark'] >= 1 and d['cap'] and 'lights up when its word comes back by itself' in d['cap'], 'dark windows in the wrap come with what lights them: %r' % d)
    if cap['lit']:
        C.check(cap['lit']['arm'] != 'wrap' or cap['lit']['dark'] > 0 or cap['lit']['cap'] is None, 'no caption when every window is lit: %r' % cap['lit'])
    C.check(cap['early'] and cap['early'][0] == 'sofar' and 'Good work today' not in cap['early'][1], 'a session ended early: the companion fits the case (%r)' % cap['early'])
    C.check(st5['sets'] == 400 and st5['bad'] == 0, 'drifting words stay in their row at both ends of the drift, 400 word sets at 390 px: %r' % st5)
    if not reduced:
        xp = await pg.evaluate("""async () => {
          const S = M.store.state, v = M.game.block(S), day = M.util.dayIndex(Date.now(), new Date().getTimezoneOffset());
          v.wxStart = day - 2; v.wrapArm = { a: 'wrap', b: 'pause', c: 'wrap' }; v.wrapOut = { a: [3, 2, 't'], b: [2, 1, 't'] }; v.wrapKeys = { c: [day, ['w:0001#mean'], ''] };
          M.app.go('experiments'); await new Promise(r => setTimeout(r, 300));
          const run = document.querySelector('.xp-wx'); const running = run ? run.getAttribute('data-phase') + ' | ' + run.textContent : null;
          v.wrapArm = {}; v.wrapOut = {}; v.wrapKeys = {};
          for (let i = 0; i < 22; i++) { v.wrapArm['w' + i] = 'wrap'; v.wrapOut['w' + i] = [10, 6 + (i % 4), 't']; v.wrapArm['p' + i] = 'pause'; v.wrapOut['p' + i] = [10, 5 + (i % 4), 't']; }
          M.app.go('experiments', null, { replace: true }); await new Promise(r => setTimeout(r, 300));
          const rd = document.querySelector('.xp-wx'); const ready = rd ? rd.getAttribute('data-phase') : null;
          const b = document.querySelector('[data-act="xp-wx"]'); if (b) b.click(); await new Promise(r => setTimeout(r, 200));
          const res = document.querySelector('.xp-wx .xp-result'); return { running, ready, result: res ? res.textContent : null, winner: (S.game.xp && S.game.xp.winner) ? S.game.xp.winner.wx : null };
        }""")
        C.check(xp['running'] and xp['running'].startswith('running') and 'after a celebration' in xp['running'], 'the celebration experiment shows its running counts: %r' % (xp['running'] or '')[:120])
        C.check(xp['ready'] == 'ready' and xp['result'] and 'celebration' in xp['result'] and xp['winner'] == 'wrap', 'the celebration experiment reveals its result: %r' % xp)
        await pg.screenshot(path=str(OUT / 'game-xp-wx-phone-night.png'))
        C.notes['xp'] = xp
    C.check(not errors, 'no page errors: %r' % errors[:3])
    await ctx.close()

async def main():
    quick = '--quick' in sys.argv
    C = Checks()
    async with async_playwright() as p:
        b = await p.chromium.launch()
        await session_run(b, C, quick)
        await direct(b, C, False)
        await direct(b, C, True)
        await b.close()
    save_json('game_juice.json', {'ok': C.ok, 'bad': C.bad, 'notes': C.notes})
    print('%d passed, %d failed' % (C.ok, len(C.bad)))
    sys.exit(1 if C.bad else 0)
asyncio.run(main())
