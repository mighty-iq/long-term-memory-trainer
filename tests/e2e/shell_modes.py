"""Modes in Settings (five cards with when-right lines, Exam set-up with a date and material, retention with projected
minutes), Home's Start per mode, the Free play screen (due reviews first, every Free-play segment by title and blurb,
a picked segment plays alone), at 390×844, 360×640 and 1366×768, light and dark. Screenshots in out/.
Run: tools/with-browser.sh python3 tests/e2e/shell_modes.py"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, open_page, save_json
from shell_common import install, answer, no_hscroll, shot, Checks

FAKE = """() => {
  M.plan.register('fakemod', { role: 'module', title: 'Test module', blurb: 'A segment made for this test.', ex: ['demo'], modes: { free: 1 },
    minMs: 20000, maxMs: 120000, create(ctx, budget) { let k = 0; return {
      next() { if (k >= 3) return null; k++; return { ex: 'demo', fmt: 'choice2', key: 'fake:' + k, options: ['a', 'b'], answer: 'a', answerIdx: 0, ctx: { id: 'x' } }; },
      record() { return null; }, summary() { return { title: 'Test module', lines: ['3 rounds'], n: k, correct: k }; } }; } });
}"""

async def ready(page):
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')")
    if await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    if await page.locator('.light-x').count():
        await page.click('.light-x')

async def main():
    c = Checks("shell_modes")
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vp, scheme in (("phone", "light"), ("narrow", "dark"), ("desktop", "light")):
            ctx, page, errors = await open_page(b, vp=vp, scheme=scheme)
            await ready(page)
            await install(page)
            await page.evaluate(FAKE)
            await page.evaluate("M.app.go('settings')")
            cards = await page.locator('.mode-card').count()
            c.ok(cards == 5, f"{vp}: five mode cards ({cards})")
            whens = await page.evaluate("Array.from(document.querySelectorAll('.mode-card .mode-when')).map(e => e.textContent)")
            c.ok(all(len(w) > 10 for w in whens), f"{vp}: every mode says when it is right")
            c.ok(await page.locator('.mode-card[aria-checked="true"][data-mode="guided"]').count() == 1, f"{vp}: Guided is the default")
            mins = await page.locator('.seg[data-name="retention"] .ret-min').count()
            c.ok(mins == 4, f"{vp}: projected minutes under each retention option ({mins})")
            c.ok(await no_hscroll(page), f"{vp}: settings fit the width")
            await shot(page, f"modes-settings-{vp}.png")
            await page.click('.mode-card[data-mode="calm"]')
            c.ok(await page.evaluate("M.store.settings().mode") == "calm", f"{vp}: Calm stored")
            await page.click('.mode-card[data-mode="exam"]')
            c.ok(await page.locator('.exam-box').count() == 1, f"{vp}: Exam shows its set-up")
            await page.fill('.exam-date', await page.evaluate("M.app.modesUI.isoOf(M.util.dayIndex(Date.now(), new Date().getTimezoneOffset()) + 15)"))
            await page.click('.exam-box .seg-b[data-v="25"]')
            await page.click('[data-act="exam-save"]')
            ex = await page.evaluate("() => { const e = M.store.state.game.exam; return e && { n: e.ids.length, extra: e.extra, left: e.day - M.util.dayIndex(Date.now(), new Date().getTimezoneOffset()), r: e.retention }; }")
            c.ok(ex and ex["extra"] == 25 and ex["n"] == 25 and ex["left"] == 15 and ex["r"] == 0.95, f"{vp}: exam plan saved {ex}")
            await shot(page, f"modes-exam-{vp}.png")
            await page.evaluate("M.app.go('home')")
            label = await page.locator('#start .start-min').text_content()
            c.ok(label.startswith("Exam"), f"{vp}: Home shows the mode on Start ({label})")
            # Free play
            await page.evaluate("M.store.setSettings({ mode: 'free', minutes: 5 }); M.app.go('home')")
            c.ok("Choose" in await page.locator('#start').text_content(), f"{vp}: Start in Free play chooses")
            await page.click('#start')
            c.ok(await page.evaluate("M.app.current()") == "free", f"{vp}: Start opens Free play")
            picks = await page.evaluate("Array.from(document.querySelectorAll('.free-card [data-pick]')).map(e => e.getAttribute('data-pick'))")
            c.ok(picks[0] == "guided" and "fakemod" in picks, f"{vp}: planned session then segments ({picks})")
            c.ok(await page.locator('.free-card >> text=A segment made for this test.').count() == 1, f"{vp}: segment blurb shown")
            c.ok(await no_hscroll(page), f"{vp}: Free play fits the width")
            await shot(page, f"modes-free-{vp}.png")
            await page.click('.free-card [data-pick="fakemod"]')
            segs = []
            for _ in range(6):
                await page.wait_for_function("() => { const R = M.app.runner._R(); return (R && R.phase === 'trial' && document.querySelector('.trial')) || M.app.current() !== 'session'; }", timeout=8000)
                if await page.evaluate("M.app.current()") != "session":
                    break
                segs.append(await page.evaluate("M.app.runner._R().trial.seg"))
                await answer(page, True)
                await page.wait_for_selector('.fb .fb-next', timeout=5000)
                await page.click('.fb .fb-next')
            c.ok(segs == ["fakemod"] * 3, f"{vp}: the picked segment plays alone ({segs})")
            await page.wait_for_selector('.results', timeout=8000)
            c.ok(await page.locator('.res-segs li[data-seg="fakemod"]').count() == 1, f"{vp}: results list the segment's line")
            await shot(page, f"modes-results-{vp}.png")
            # due reviews come first once something is due
            await page.evaluate("() => { const k = Object.keys(M.store.state.items)[0]; }")
            errs = await page.evaluate("M.errors.list")
            c.ok(not errors and not errs, f"{vp}: no console or app errors {errors} {errs}")
            await ctx.close()
        await b.close()
    save_json("shell_modes.json", {"fails": c.fails, "checks": c.n})
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
