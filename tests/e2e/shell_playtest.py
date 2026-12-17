"""Playtest mode in the test build: a Note button on every screen, three taps (fun, clarity, difficulty) after an
exercise, and "Copy playtest report" with device facts, frame timings, errors, performance, active time, screens
visited and where the player quit; the report also goes to the artifact database when one is offered.
Run: node tools/build.mjs --test && tools/with-browser.sh python3 tests/e2e/shell_playtest.py"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, open_page, app_url, save_json
from shell_common import install, answer, shot, Checks

HOOKS = """
window.__copied = null; window.__dbset = null;
Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function (t) { window.__copied = t; return Promise.resolve(); } } });
window.claude = { use: function (n) { return Promise.resolve(n === 'db' ? { doc: function (p) { return { set: function (o) { window.__dbset = [p, o]; return Promise.resolve(); } }; } } : null); } };
"""

async def ready(page):
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')", timeout=8000)

async def main():
    c = Checks("shell_playtest")
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx, page, errors = await open_page(b, vp="phone", url="about:blank")
        await ctx.add_init_script(HOOKS)
        await page.goto(app_url(test=True))
        await ready(page)
        c.ok(await page.evaluate("document.documentElement.classList.contains('pt')"), "test build: playtest mode on")
        c.ok(await page.locator('.pt-note').is_visible(), "Note button visible with the welcome open")
        await page.click('#welcome-go')
        c.ok(await page.locator('.home .pt-copy').count() == 1, "Copy playtest report on Home")
        await page.click('.pt-note')
        await page.fill('.pt-text', 'Home looks calm')
        await page.click('#pt-save-note')
        await page.evaluate("() => M.app.go('settings')")
        await page.wait_for_selector('.settings')
        c.ok(await page.locator('.pt-note').is_visible(), "Note button visible on Settings")
        sw = page.locator('#pt-switch')
        c.ok(await sw.is_checked() and await sw.is_disabled(), "Settings: playtest switch on and locked in a test build")
        await shot(page, "playtest-settings.png")
        await page.click('.settings a[data-go="you"]')
        await page.evaluate("() => M.app.go('home')")
        await install(page)
        await page.evaluate("() => { M.store.setSettings({ minutes: 5 }); M.store.setProfile({ placement: { kana: true } }); }")
        await page.click('#start')
        rated = False
        for i in range(40):
            await page.wait_for_function("() => { const R = M.app.runner._R(); return (R && R.phase === 'trial' && document.querySelector('.trial')) || document.querySelector('.pt-rate') || M.app.current() !== 'session'; }", timeout=8000)
            if await page.locator('.pt-rate').count():
                await shot(page, "playtest-rate.png")
                for k, v in (("fun", 4), ("clarity", 5), ("diff", 3)):
                    await page.click(f'.pt-rate .pt-pt[data-k="{k}"][data-v="{v}"]')
                await page.click('#pt-save-rating')
                rated = True
                continue
            if await page.evaluate("M.app.current()") != "session":
                break
            if i == 3:
                c.ok(await page.locator('.pt-note').is_visible(), "Note button visible during a session")
                await shot(page, "playtest-trial.png")
            t = await answer(page, True)
            if t["fmt"] != "study":
                await page.wait_for_selector('.fb .fb-next', timeout=5000)
                await page.click('.fb .fb-next')
            if rated and i > 20:
                break
        c.ok(rated, "a rating sheet appeared after an exercise block")
        if await page.evaluate("M.app.current()") == "session":
            await page.click('.pause-btn'); await page.click('#pause-end')
        await page.wait_for_selector('.results')
        await shot(page, "playtest-results.png")
        await page.click('.results .pt-copy')
        await page.wait_for_function("() => !!window.__copied", timeout=3000)
        rep = await page.evaluate("window.__copied")
        for needle in ("Machi playtest report", "test build", "Device: screen", "viewport", "DPR", "touch", "lang", "tz", "memory", "cores", "UA:",
                       "Active time", "Performance:", "trials", "Ratings", "4/5/3", "Notes:", "Home looks calm", "Screens", "Frames", "This visit:", "Errors:"):
            c.ok(needle in rep, f"report contains {needle!r}")
        db = await page.evaluate("window.__dbset")
        c.ok(db and db[0].startswith("playtest/") and "Machi playtest report" in db[1]["text"], "report saved to the artifact database when offered")
        # where the player quit: leave mid-session, come back, copy again
        await page.click('.res-back')
        await install(page)
        await page.click('#start')
        await page.wait_for_function("() => { const R = M.app.runner._R(); return R && R.phase === 'trial'; }", timeout=8000)
        await answer(page, True)
        await page.reload()
        await ready(page)
        if await page.locator('.light-x').count():
            await page.click('.light-x')
        await page.click('.home .pt-copy')
        await page.wait_for_function("() => !!window.__copied", timeout=3000)
        rep2 = await page.evaluate("window.__copied")
        c.ok("Last quit: session" in rep2, "report says where the player quit")
        save_json("playtest-report.txt.json", {"report": rep2})
        errs = await page.evaluate("M.errors.list")
        c.ok(not errors and not errs, f"no console or app errors {errors} {errs}")
        await ctx.close()
        # release build: playtest off by default, the switch turns it on
        ctx, page, errors = await open_page(b, vp="desktop")
        await ready(page)
        c.ok(not await page.evaluate("document.documentElement.classList.contains('pt')") and await page.locator('.pt-note').count() == 0, "release build: playtest off by default")
        await page.click('#welcome-go')
        await page.evaluate("() => M.app.go('settings')")
        await page.check('#pt-switch')
        c.ok(await page.locator('.pt-note').count() == 1, "the Settings switch turns playtest mode on")
        c.ok(not errors, f"release build: no console errors {errors}")
        await ctx.close()
        await b.close()
    save_json("shell_playtest.json", {"fails": c.fails, "checks": c.n})
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
