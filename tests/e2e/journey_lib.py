"""Journey test helpers: an automated player for plan-driven sessions in the real app. It reads the runner's state and the
visible controls, answers from the current trial's spec (right with probability `acc`), presses the primary button of
cards, types answers, and records per trial: exercise id, layout fit, console errors, time to the next screen.
Used by journey.py. Run through tools/with-browser.sh."""
import json, random, time
from lib import ROOT, OUT, VIEWPORTS, app_url
import ex_common as X

# The shift moves Date.now(), performance.now(), animation-frame stamps and event stamps together, so response times and the
# active-time clock follow the simulated practice time; __day moves only Date.now() (a new day for the schedulers).
SHIM = r"""(() => {
  const realNow = Date.now.bind(Date), realPerf = performance.now.bind(performance), realRaf = window.requestAnimationFrame.bind(window);
  let off = 0, dayOff = 0;
  Date.now = function () { return realNow() + off + dayOff; };
  performance.now = function () { return realPerf() + off; };
  window.requestAnimationFrame = function (cb) { return realRaf(function () { cb(performance.now()); }); };
  try { Object.defineProperty(Event.prototype, 'timeStamp', { get: function () { return performance.now(); }, configurable: true }); } catch (e) {}
  window.__machiShift = function (ms) { off += ms; };
  window.__machiDay = function (ms) { dayOff += ms; };
  window.__machiOff = function () { return { off: off, dayOff: dayOff }; };
})();"""

SNAP = r"""() => {
  const scr = M.app.current();
  const o = { scr, dlg: M.ui.dialog && M.ui.dialog.count ? M.ui.dialog.count() : 0 };
  const R = M.app.runner._R ? M.app.runner._R() : null;
  if (R) { o.phase = R.phase; o.loading = !!R.loading; o.n = R.run.n; o.active = R.clock.read(); o.paused = !!R.paused; o.bar = R.ui && R.ui.count ? R.ui.count.textContent : null; }
  if (R && R.trial) {
    const t = R.trial;
    o.t = { id: t.id, ex: t.ex, seg: t.seg, fmt: t.fmt, step: t.step || null, tphase: t.phase || null, facet: t.facet || null, answerIdx: t.answerIdx == null ? null : t.answerIdx,
      answer: typeof t.answer === 'string' ? t.answer : null, nopt: (t.options || []).length, cueBtn: !!t.cueBtn, stake: !!t.stake,
      wb: !!t.welcome || (typeof t.note === 'string' && /welcome back/i.test(t.note)) };
  }
  o.text = (document.querySelector('.session') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 160);
  return o;
}"""

# every visible, enabled control in a scope, with enough to decide and to click it
CONTROLS = r"""(scope) => {
  const root = document.querySelector(scope) || document;
  const vis = e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('[hidden]') && !e.disabled && e.getAttribute('aria-disabled') !== 'true'; };
  const out = [];
  root.querySelectorAll('button, [role=button], .opt, .tile, input, textarea, select, a[href]').forEach((e, i) => {
    if (!vis(e)) return;
    e.setAttribute('data-jx', String(i));
    out.push({ jx: i, tag: e.tagName.toLowerCase(), cls: (e.className && e.className.baseVal != null ? e.className.baseVal : e.className) || '', act: e.getAttribute('data-act'), prac: e.getAttribute('data-prac'),
      di: e.getAttribute('data-i'), id: e.id || null, type: e.getAttribute('type'), text: (e.innerText || e.value || e.getAttribute('aria-label') || '').trim().slice(0, 40),
      ignore: e.hasAttribute('data-rt-ignore'), inDlg: !!e.closest('.dialog, [role=dialog]'), inFb: !!e.closest('.fb') });
  });
  return out;
}"""

class Rec:
    """Everything the journey measures, kept as plain lists."""
    def __init__(self):
        self.small = []; self.trials = []; self.errors = []; self.stalls = []; self.cover = {}; self.layout = []; self.notes = []
        self.welcome = []; self.duecounts = []
    def met(self, key):
        self.cover[key] = self.cover.get(key, 0) + 1

async def open_player(browser, vp, url, rec, tag):
    ctx = await browser.new_context(viewport=VIEWPORTS[vp], has_touch=vp != "desktop")
    await ctx.add_init_script(SHIM)
    page = await ctx.new_page()
    page.on("pageerror", lambda e: rec.errors.append(f"{tag} pageerror: {e}"))
    page.on("console", lambda m: rec.errors.append(f"{tag} console: {m.text}") if m.type == "error" else None)
    await page.goto(url)
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')", timeout=60000)
    return ctx, page

async def shift(page, ms):
    await page.evaluate("ms => window.__machiShift(ms)", ms)

async def fits(page):
    return await page.evaluate("""() => { const inScroller = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return true; } return false; }; const H = innerHeight, W = innerWidth; const out = [];
      document.querySelectorAll('.trial *, .fb *').forEach(e => { const r = e.getBoundingClientRect(); if ((r.bottom > H + 1 || r.right > W + 1) && r.height && getComputedStyle(e).position !== 'fixed' && !inScroller(e)) out.push((typeof e.className === 'string' ? e.className : e.tagName) + ':' + Math.round(r.bottom) + '/' + Math.round(r.right)); });
      const sh = document.documentElement.scrollHeight, below = [];
      // when the page is taller than the screen, name what reaches below it anywhere on the page (a toast or card outside the trial too)
      if (sh > H + 1) document.querySelectorAll('body *').forEach(e => { const r = e.getBoundingClientRect(); if (!r.height || r.bottom <= H + 1 || getComputedStyle(e).position === 'fixed') return;
        let d = 0; for (let p = e.parentElement; p; p = p.parentElement) d++;
        below.push([d, (typeof e.className === 'string' && e.className ? e.className : e.tagName).slice(0, 40) + ':' + Math.round(r.top) + '-' + Math.round(r.bottom)]); });
      below.sort((a, b) => b[0] - a[0]);
      return { ok: sh <= H + 1 && document.documentElement.scrollWidth <= W + 1 && !out.length, sh, ih: H, out: out.slice(0, 5), below: below.slice(0, 5).map(x => x[1]) }; }""")

FAST = "() => { if (window.M && M.probeTasks) { M.probeTasks.n2.params.cardMs = 60; M.probeTasks.m1.params.learnMs = 6000; M.probeTasks.m1.params.cardMs = 60; M.probeTasks.f2.params.studyMs = 300; } }"

async def fast_probes(page):
    """The memory checks' timed blocks run in real time (a 6-s learning schedule, study windows); the journey shortens them the way
    msr_probes does, since it plays the plan, not the timing."""
    await page.evaluate(FAST)
