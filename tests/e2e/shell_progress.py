"""Progress panels on Home with planted records: the welcome back after a 10-day break (what should still be there,
no due pile), an experiment result that is ready (revealed with the player's own numbers, then the better arm is
stored), a running experiment, the evening sleep-bridge note; at 390×844 and 1366×768. Screenshots in out/.
Run: tools/with-browser.sh python3 tests/e2e/shell_progress.py"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, open_page, save_json
from shell_common import install, no_hscroll, shot, Checks

PLANT = """(o) => {
  const DAY = 86400000, now = Date.now(), tz = new Date().getTimezoneOffset(), today = M.util.dayIndex(now, tz), s = M.store.state;
  const words = (M.content.words || []).slice(0, 16);
  words.forEach((w, i) => {
    const learned = now - 30 * DAY + i * 3600000;
    const xp = { s: i % 2 ? 'm' : 'p', c: i % 2 ? 'v' : 's', at: learned };
    if (o.ready) { xp.o = xp.s === 'p' ? (i % 8 === 6 ? 0 : 1) : (i % 8 === 1 ? 1 : 0); xp.oAt = learned + 8 * DAY; }
    s.items[w.id + '#mean'] = { fsrs: { S: 6 + i, D: 5, last: now - (o.away + 1) * DAY, reps: 3, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [], first: learned, seen: learned, upd: learned, xp, lh: 20 };
  });
  s.game.xp = { v: 1, start: today - 30, seed: 0, sp: { m: 8, p: 8 }, sc: { s: 8, v: 8 }, revealed: {}, winner: {}, upd: now };
  s.sessions.push({ id: 'old1', start: now - o.away * DAY - 600000, end: now - o.away * DAY, activeMs: 600000, n: 60, correct: 50, newN: 8 });
  M.store.save('plant'); M.app.go('home');
}"""

async def ready(page):
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')")
    if await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    if await page.locator('.light-x').count():
        await page.click('.light-x')

async def main():
    c = Checks("shell_progress")
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vp in ("phone", "desktop"):
            ctx, page, errors = await open_page(b, vp=vp)
            await ready(page)
            await install(page)
            await page.evaluate(PLANT, {"ready": True, "away": 10})
            wb = await page.locator('.hpanel[data-panel="welcome-back"]').text_content()
            c.ok("Welcome back" in wb and "should still come back" in wb, f"{vp}: welcome back says what should still be there ({wb[:80]})")
            cap = await page.locator('.plan-cap').text_content() if await page.locator('.plan-cap').count() else ""
            c.ok("ready for a deep recall" not in cap and await page.locator('.ro[data-k="due"]').count() == 0, f"{vp}: no due pile after a break ({cap})")
            await shot(page, f"progress-today-{vp}.png")
            await page.evaluate("() => M.app.go('experiments')")  # v1.1: experiment results live in You › Your experiments
            c.ok(await page.locator('[data-act="xp-sp"]').count() == 1 and await page.locator('[data-act="xp-sc"]').count() == 1, f"{vp}: both results ready")
            await shot(page, f"progress-experiments-{vp}.png")
            await page.click('[data-act="xp-sp"]')
            txt = await page.locator('.xp-result[data-xp="sp"]').text_content()
            c.ok("6 of 8" in txt and "2 of 8" in txt and "Spacing came out ahead" in txt and "stays spaced" in txt, f"{vp}: the reveal shows the player's own numbers ({txt[:120]})")
            c.ok(await page.locator('.xp-result[data-xp="sp"] a[href="https://discord.gg/chmr"]').count() == 1, f"{vp}: the reveal carries the Chimera invite")
            win = await page.evaluate("M.store.state.game.xp.winner")
            c.ok(win.get("sp") == "p", f"{vp}: everything moves to the better arm ({win})")
            await shot(page, f"progress-reveal-{vp}.png")
            c.ok(await no_hscroll(page), f"{vp}: Your experiments fits the width")
            # a running experiment, no break
            ctx2, page2, errors2 = await open_page(b, vp=vp)
            await ready(page2); await install(page2)
            await page2.evaluate(PLANT, {"ready": False, "away": 1})
            c.ok(await page2.locator('.hpanel[data-panel="welcome-back"]').count() == 0, f"{vp}: no welcome back after one day")
            await page2.evaluate("() => M.app.go('experiments')")
            run = await page2.locator('.hpanel[data-panel="experiments"]').text_content()
            c.ok("running" in run, f"{vp}: a running experiment is explained ({run[:80]})")
            errs = await page.evaluate("M.errors.list") + await page2.evaluate("M.errors.list")
            c.ok(not errors and not errors2 and not errs, f"{vp}: no console or app errors {errors} {errors2} {errs}")
            await ctx.close(); await ctx2.close()
        await b.close()
    save_json("shell_progress.json", {"fails": c.fails, "checks": c.n})
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
