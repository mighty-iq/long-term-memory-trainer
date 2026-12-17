"""Helpers for V4's browser tests (memory checks, meters and pooling, placement, Wayfinding): open the single-file app,
give the player a history, force a probe, read the visible probe item through the screens' test hooks
(M.pbBlocks._cur, M.pbTutor.cur) and answer it, and check the no-scroll and target-size rules.
Run through tools/with-browser.sh."""
import json
from lib import OUT, VIEWPORTS, app_url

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
  C.kana.forEach(k => { if (k.kind !== 'small') st.items[k.id + '#kana'] = rec(10, now - 3 * DAY); });
  C.words.slice(0, opt.words == null ? 60 : opt.words).forEach(w => { st.items[w.id + '#mean'] = rec(opt.S || 8, now - 2 * DAY); });
  for (let i = 0; i < (opt.sessions == null ? 3 : opt.sessions); i++) st.sessions.push({ id: 'fake' + i, start: now - (9 - i) * DAY, end: now - (9 - i) * DAY + 600000, activeMs: 600000, n: 40, correct: 34, newN: 6 });
  M.store.setProfile({ stage: 1, placement: { v: 2, kana: true, test: true } });
  M.store.flag('placement', true);
  if (opt.fast) { M.probeTasks.n2.params.cardMs = 60; M.probeTasks.m1.params.learnMs = 6000; M.probeTasks.m1.params.cardMs = 60; M.probeTasks.f2.params.studyMs = 300; }
  M.store.save('msr-test');
  return true;
}"""

async def setup(page, **opt):
    return await page.evaluate(SETUP, opt)

async def force(page, p, part="main", tut=True, n=None):
    o = {"part": part, "tut": tut}
    if n is not None:
        o["n"] = n
    return await page.evaluate("([p, o]) => !!M.probes.force(p, o)", [p, o])

async def start(page, minutes=10, mode=None):
    o = {"minutes": minutes}
    if mode:
        o["mode"] = mode
    return await page.evaluate("o => M.app.runner.start(o)", o)

STATE = """() => { const scr = M.app.current(); const o = { scr }; if (scr !== 'session') return o;
  const R = M.app.runner._R(); if (!R || !R.trial) return Object.assign(o, { none: true });
  const t = R.trial;
  return Object.assign(o, { phase: R.phase, id: t.id, ex: t.ex, seg: t.seg, step: t.step || null, pk: t.pk || null, part: t.part || null, tut: !!t.tut,
    cur: M.pbBlocks && M.pbBlocks._cur ? Object.assign({}, M.pbBlocks._cur) : null, tcur: M.pbTutor && M.pbTutor.cur ? Object.assign({}, M.pbTutor.cur) : null,
    prac: document.querySelector('.trial.is-prac') ? (document.querySelector('.trial.is-prac').getAttribute('data-prac-ans')) : null,
    cont: !!document.querySelector('.trial [data-prac="continue"]:not([disabled])'), go: !!document.querySelector('.trial [data-act="go"]:not([disabled])'),
    cueBtn: !!(document.querySelector('.cue-btn') && !document.querySelector('.cue-btn').hidden), n: R.run.n, loading: !!R.loading }); }"""

async def state(page):
    return await page.evaluate(STATE)

async def fits(page):
    return await page.evaluate("() => document.documentElement.scrollHeight <= window.innerHeight + 1 && document.documentElement.scrollWidth <= window.innerWidth + 1")

async def overflow(page):
    return await page.evaluate("""() => { const H = innerHeight, W = innerWidth; const out = [];
      document.querySelectorAll('.trial *, .stop *, .plc *, .wf *').forEach(e => { const r = e.getBoundingClientRect(); if ((r.bottom > H + 1 || r.right > W + 1) && r.height) out.push((e.className && e.className.baseVal != null ? e.className.baseVal : e.className || e.tagName) + ':' + Math.round(r.bottom) + '/' + Math.round(r.right)); });
      return { sh: document.documentElement.scrollHeight, ih: H, out: out.slice(0, 6) }; }""")

async def small_targets(page, scope=".trial"):
    return await page.evaluate("""(scope) => Array.from(document.querySelectorAll(scope + ' button, ' + scope + ' .opt'))
      .filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden' && (r.width < 43.5 || r.height < 43.5); })
      .map(e => (e.className || e.tagName) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).slice(0, 6)""", scope)

def save(name, data):
    OUT.mkdir(exist_ok=True)
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
