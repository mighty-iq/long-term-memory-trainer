"""Harness for the recall-family exercise tests (Twins, Stakes, Flow, Ear, grammar): opens the single-file app with a
met-items profile, replaces the session engine by a scripted one (window.__serve() -> trial | null; window.__rec(res)), starts it
and plays it through the real UI. Run through tools/with-browser.sh."""
import json
from lib import OUT, VIEWPORTS, app_url
from ex_common import SHIFT, fits, overflow

SETUP = r"""(opt) => {
  const C = M.content, st = M.store.state, now = Date.now(), DAY = 86400000;
  const met = (key, S) => { if (!st.items[key]) st.items[key] = { fsrs: { S: S || 6, D: 5, last: now - DAY, reps: 4, lapses: 0 }, actr: { alpha: 0.3, enc: [] },
    ctx: [], ctxOk: [], succ: [], first: now - 9 * DAY, seen: now - DAY, upd: now - DAY }; };
  C.kana.forEach(k => { if (k.kind !== 'small') met(k.id + '#kana'); });
  C.words.slice(0, opt.words || 150).forEach(w => { met(w.id + '#mean'); if (opt.allFacets) ['form', 'listen', 'read'].forEach(f => met(w.id + '#' + f)); });
  M.store.setProfile({ stage: 1, placement: { v: 1, kana: false, test: true } });
  M.store.setSettings({ minutes: 20 });
  window.__log = [];
  const eng = { id: 'harness', next: () => (window.__serve ? window.__serve() : null), record: (r) => { window.__log.push(r); if (window.__rec) return window.__rec(r); return null; },
    summary: () => ({ id: 'harness', start: now, end: Date.now(), activeMs: 1000, n: window.__log.length, correct: window.__log.filter(r => r.correct).length, newN: 0, phases: {}, retest: { n: 0, correct: 0 }, events: [], newKeys: [], minutes: 20 }),
    cueActive: () => false };
  const wrap = function () { return eng; };
  M.session.create = wrap;
  if (M.plan) M.plan.create = wrap;
  return true;
}"""

async def open_harness(browser, vp="phone", scheme="light", opt=None, test=False):
    ctx = await browser.new_context(viewport=VIEWPORTS[vp], color_scheme=scheme, has_touch=vp != "desktop")
    await ctx.add_init_script(SHIFT)
    page = await ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    await page.goto(app_url(test=test))
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')")
    if await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    await page.evaluate(SETUP, opt or {})
    return ctx, page, errors

READY = """() => { if (M.app.current() !== 'session') return true; const R = M.app.runner._R(); if (!R) return true;
  return (R.phase === 'trial' && !!document.querySelector('.trial *')) || (R.phase === 'feedback' && !!document.querySelector('.fb .fb-next')) || (R.phase === 'repro' && !!document.querySelector('.repro')); }"""

SCREEN = """() => { const scr = M.app.current(); const o = { scr }; if (scr !== 'session') return o;
  const R = M.app.runner._R(); if (!R || !R.trial) return Object.assign(o, { none: true });
  const t = R.trial; const tr = document.querySelector('.trial');
  return Object.assign(o, { phase: R.phase, id: t.id, ex: t.ex, fmt: t.fmt, tw: t.tw || null, answer: t.answer, answerIdx: t.answerIdx == null ? null : t.answerIdx, n: R.run.n,
    prac: tr && tr.classList.contains('is-prac'), pracAns: tr ? tr.getAttribute('data-prac-ans') : null,
    cont: !!document.querySelector('.trial [data-prac="continue"]'), choice: !!document.querySelector('.trial .choice'), nopt: document.querySelectorAll('.trial .choice .opt').length,
    next: !!document.querySelector('.fb .fb-next'), repro: !!document.querySelector('.repro:not(.done)'), reproChoice: !!document.querySelector('.repro .choice'),
    reproGo: !!document.querySelector('.repro [data-act="repro-go"]'), fb: (document.querySelector('.fb') || {}).textContent || null }); }"""

async def screen(pf):
    await pf.wait_for_function(READY, timeout=15000)
    return await pf.evaluate(SCREEN)

async def tap_opt(pf, idx, kb=False, scope=".trial"):
    if kb:
        await pf.keyboard.press(str(idx + 1))
    else:
        await pf.click(f'{scope} .opt[data-i="{idx}"]')
