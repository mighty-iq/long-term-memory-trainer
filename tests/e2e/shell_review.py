"""Code review fixes through the real shell (rows C1, T1, T2, T3 of the review notes): the Weekly Cup ended early leaves
"Play the Cup" on Home and stores nothing; saves land after the feedback frame or before the next trial, never while a
trial is on screen, and storage holds every answer before the next trial shows; audio playback counts as activity for
the session clock; a storage notice that arrives mid-trial waits for the feedback. At 360x640.
Run: tools/with-browser.sh python3 tests/e2e/shell_review.py"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, open_page, save_json
from shell_common import install, answer, next_after, trial, Checks

async def ready(page):
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')")
    if await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    if await page.locator('.light-x').count():
        await page.click('.light-x')

async def open_trial(page):
    await page.wait_for_function("() => { const R = M.app.runner._R(); return R && R.phase === 'trial' && document.querySelector('.trial'); }", timeout=10000)

async def cup_early_quit(b, c):
    ctx, page, errors = await open_page(b, vp="narrow")
    await ready(page)
    await install(page)
    await page.evaluate("() => { delete M.plan.segments.twins; delete M.plan.segments.story; const now = Date.now(); M.store.state.sessions.push({ id: 's0', start: now - 86400000, end: now - 86400000 + 600000, activeMs: 600000, n: 40, correct: 30, newN: 5 }); M.store.save('t'); M.app.go('home'); }")
    await page.click('[data-act="cup-play"]')
    for _ in range(3):  # three study cards, then quit
        await open_trial(page)
        await page.click('[data-act="cup-next"]')
    await open_trial(page)
    await page.evaluate("M.app.runner.pause('test')")
    await page.click('#pause-end')
    await page.wait_for_function("() => (M.app.current() !== 'session')")
    await page.evaluate("M.app.go('home')")
    wk = await page.evaluate("M.cup.week(Date.now())")
    rec = await page.evaluate("w => M.cup.record(M.store.state, w)", wk)
    c.ok(rec is None, f"C1: an early quit stores no Cup result ({rec})")
    c.ok(await page.locator('[data-act="cup-play"]').count() == 1, "C1: Home still offers Play the Cup")
    errs = await page.evaluate("M.errors.list")
    c.ok(not errors and not errs, f"C1: no console or app errors {errors} {errs}")
    await ctx.close()

async def saves_and_banners(b, c):
    ctx, page, errors = await open_page(b, vp="narrow")
    await ready(page)
    await install(page)
    # record every save with the runner's phase at that moment
    await page.evaluate("""() => { window.__saves = []; const s0 = M.store.save; M.store.save = function (why) { const R = M.app.runner._R();
        window.__saves.push({ why, phase: R ? R.phase : null, fmt: R && R.trial ? R.trial.fmt : null, fb: !!document.querySelector('.fb .fb-next, .fb .fb-verdict, .fb [data-verdict]'),
          trialShown: !!(R && R.phase === 'trial' && document.querySelector('.trial *')) }); return s0.apply(this, arguments); }; }""")
    await page.click('#start')
    n = 0
    for _ in range(8):
        await open_trial(page)
        before = await page.evaluate("() => { const R = M.app.runner._R(); return R.run.n; }")
        stored = await page.evaluate("() => { const s = M.store.readStored(); const r = s && s.runs ? Object.values(s.runs)[0] : null; return r ? r.n : 0; }")
        c.ok(stored >= before, f"T1: storage holds every answer before the next trial shows ({stored} of {before})")
        t = await answer(page, right=True)
        n += 1
        await next_after(page, t)
    saves = await page.evaluate("window.__saves")
    ans = [s for s in saves if s["why"] == "answer"]
    c.ok(len(ans) >= 6, f"T1: answers are saved ({len(ans)})")
    c.ok(all(not s["trialShown"] for s in saves), f"T1: no save while a trial is on screen ({[s for s in saves if s['trialShown']][:3]})")
    # a study card has no feedback: its save runs between trials, right before the next one renders
    late = [s for s in ans if s["fmt"] != "study" and s["phase"] not in ("feedback", "repro", "idle")]
    c.ok(not late, f"T1: an answer is saved after its feedback is up, not before ({late[:3]})")
    # T2: the session wraps audio playback so it counts as activity
    hooked = await page.evaluate("() => { let n = 0; const a0 = M.clock.activity; M.clock.activity = function () { n++; return a0.apply(this, arguments); }; const p = M.audio.play('w:none'); M.clock.activity = a0; return { hooked: !!M.audio.play.clockHooked, n, promise: !!(p && p.then) }; }")
    c.ok(hooked["hooked"] and hooked["n"] >= 1 and hooked["promise"], f"T2: audio playback reaches the clock ({hooked})")
    # T3: a storage notice during a trial waits for the feedback
    await open_trial(page)
    await page.evaluate("M.store.onStorage({ key: null, newValue: null })")  # another tab reset progress: memory mode
    mid = await page.evaluate("() => !!document.querySelector('.banner')")
    c.ok(not mid, "T3: no banner inserted while the trial is on screen")
    t = await answer(page, right=True)
    await page.wait_for_function("() => !!document.querySelector('.banner')", timeout=5000)
    c.ok(True, "T3: the notice shows with the feedback")
    errs = await page.evaluate("M.errors.list")
    c.ok(not errors and not errs, f"no console or app errors {errors} {errs}")
    await ctx.close()

async def main():
    c = Checks("shell_review")
    async with async_playwright() as p:
        b = await p.chromium.launch()
        await cup_early_quit(b, c)
        await saves_and_banners(b, c)
        await b.close()
    save_json("shell_review.json", {"fails": c.fails, "checks": c.n})
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
