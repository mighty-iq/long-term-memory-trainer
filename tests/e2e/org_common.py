"""Helpers for the organic-family browser tests (Stories, Sparks, Cues, Drift, Moments): open the single-file app, give the
player a history (met words and kana, taught grammar, earlier sessions, First meetings, stories read, moments), start a
session in a mode or on a Free-play segment, read what is on screen, and check the no-scroll rule.
Run the tests through tools/with-browser.sh."""
import json
from lib import OUT, VIEWPORTS, app_url

# Date.now() moves with the test's simulated time (window.__machiShift(ms)); touches no storage.
SHIFT = "(() => { const real = Date.now.bind(Date); let off = 0; Date.now = function () { return real() + off; }; window.__machiShift = (ms) => { off += ms; }; })();"

async def open_app(browser, vp="phone", scheme="light", test=False):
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
    return ctx, page, errors

SETUP = r"""(opt) => {
  const C = M.content, st = M.store.state, now = Date.now(), DAY = 86400000;
  const rec = (S, last, first) => ({ fsrs: { S, D: 5, last, reps: 4, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [], first: first || now - 30 * DAY, seen: last, upd: last });
  if (opt.kana !== false) C.kana.forEach(k => { if (k.kind !== 'small') st.items[k.id + '#kana'] = rec(10, now - 3 * DAY); });
  C.words.slice(0, opt.words == null ? 250 : opt.words).forEach((w, i) => {
    st.items[w.id + '#mean'] = rec(opt.S || 8, now - (opt.lastDays || 6) * DAY);
    if (opt.meet) st.game['meet:' + w.id] = { g: 1, at: now - 20 * DAY + i * 60000, upd: now - 20 * DAY + i * 60000 };
  });
  (C.grammar || []).filter(g => g.stage <= (opt.stage || 2)).forEach(g => { st.items[g.id + '#mean'] = rec(6, now - 2 * DAY); });
  for (let i = 0; i < (opt.sessions == null ? 4 : opt.sessions); i++) st.sessions.push({ id: 'fake' + i, start: now - (12 - i) * DAY, end: now - (12 - i) * DAY + 600000, activeMs: 600000, n: 40, correct: 34, newN: 6 });
  (opt.read || []).forEach((sid, i) => { const s = C.stories.find(x => x.id === sid); if (s) M.stories.noteRead(st, s, { seen: s.lines.length, done: true }, now - (3 + i) * DAY); });
  (opt.flags || []).forEach(f => M.store.flag(f, true));
  if (opt.settings) M.store.setSettings(opt.settings);
  M.store.setProfile({ stage: 1, placement: { v: 1, kana: true, test: true } });
  M.store.save('org-test');
  return true;
}"""

async def setup(page, **opt):
    return await page.evaluate(SETUP, opt)

async def start(page, mode=None, pick=None, minutes=None):
    o = {}
    if mode: o["mode"] = mode
    if pick: o["pick"] = pick
    if minutes: o["minutes"] = minutes
    return await page.evaluate("o => M.app.runner.start(o)", o)

TRIAL = """() => { const scr = M.app.current(); const o = { scr }; if (scr !== 'session') return o;
  const R = M.app.runner._R(); if (!R || !R.trial) return Object.assign(o, { none: true });
  const t = R.trial;
  return Object.assign(o, { phase: R.phase, id: t.id, ex: t.ex, step: t.step || null, fmt: t.fmt, seg: t.seg, answerIdx: t.answerIdx == null ? null : t.answerIdx,
    answer: t.answer == null ? null : t.answer, nopt: (t.options || []).length, cueBtn: !!t.cueBtn, cue: !!(t.cueBtn && t.cue && t.cue.id != null), n: R.run.n, loading: !!R.loading,
    next: !!document.querySelector('.fb .fb-next'), repro: !!document.querySelector('.repro:not(.done)') }); }"""

async def trial(page):
    return await page.evaluate(TRIAL)

async def fits(page):
    return await page.evaluate("() => document.documentElement.scrollHeight <= window.innerHeight + 1 && document.documentElement.scrollWidth <= window.innerWidth + 1")

async def overflow(page):
    return await page.evaluate("""() => { const H = innerHeight, W = innerWidth; const out = [];
      document.querySelectorAll('.trial *, .fb *, .stop *').forEach(e => { const r = e.getBoundingClientRect(); if ((r.bottom > H + 1 || r.right > W + 1) && r.height) out.push((e.className || e.tagName) + ':' + Math.round(r.bottom) + '/' + Math.round(r.right)); });
      return { sh: document.documentElement.scrollHeight, ih: H, out: out.slice(0, 6) }; }""")

async def small_targets(page, scope=".trial"):
    """Visible buttons and options smaller than 44 px in either direction."""
    return await page.evaluate("""(scope) => Array.from(document.querySelectorAll(scope + ' button, ' + scope + ' .opt, ' + scope + ' [role=button]'))
      .filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && e.offsetParent !== null && !e.closest('.sr-jp') && (r.width < 43.5 || r.height < 43.5); })
      .map(e => (e.className || e.tagName) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).slice(0, 6)""", scope)

async def wait_trial(page, timeout=15000):
    await page.wait_for_function("""() => { if (M.app.current() !== 'session') return true; const R = M.app.runner._R(); if (!R) return true;
      return !R.loading && ((R.phase === 'trial' && !!document.querySelector('.trial *')) || (R.phase === 'feedback' && !!document.querySelector('.fb .fb-next')) || (R.phase === 'repro' && !!document.querySelector('.repro'))); }""", timeout=timeout)
    return await trial(page)

async def answer_feedback(page, kb=False):
    """Move past the feedback of a scored trial (Next) or the reproduce step after a miss."""
    s = await trial(page)
    if s.get("phase") == "repro" and s.get("repro"):
        idx = s.get("answerIdx")
        await page.click(f'.repro .opt[data-i="{idx}"]')
        await page.wait_for_selector('.fb .fb-next')
    if await page.locator('.fb .fb-next').count():
        if kb:
            await page.keyboard.press("Enter")
        else:
            await page.click('.fb .fb-next')

def save(name, data):
    OUT.mkdir(exist_ok=True)
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
