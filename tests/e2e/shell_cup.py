"""Weekly Cup end to end (Twins left out: V1 tests it): the Home panel after the first session, six fresh-word cards and
six recalls that fit 360×640 without scrolling, the results with the Cup line, the share text (tier, week, grid, the
Discord link, no answers), then three days later the recall-only part from the Home panel. Screenshots in out/.
Run: tools/with-browser.sh python3 tests/e2e/shell_cup.py"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, open_page, save_json
from shell_common import install, no_hscroll, fits, shot, Checks

async def ready(page):
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')")
    if await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    if await page.locator('.light-x').count():
        await page.click('.light-x')

async def play(page, c, tag, n_expected):
    seen, kinds = 0, []
    for _ in range(40):
        await page.wait_for_function("() => { const R = M.app.runner._R(); return (R && R.phase === 'trial' && document.querySelector('.trial')) || M.app.current() !== 'session'; }", timeout=8000)
        if await page.evaluate("M.app.current()") != "session":
            break
        t = await page.evaluate("() => { const t = M.app.runner._R().trial; return { ex: t.ex, idx: t.answerIdx, seg: t.seg, fmt: t.fmt }; }")
        kinds.append(t["ex"])
        c.ok(await fits(page), f"{tag}: {t['ex']} fits without scrolling")
        c.ok(await no_hscroll(page), f"{tag}: {t['ex']} fits the width")
        if seen == 0 or t["ex"] != kinds[-2]:
            await shot(page, f"cup-{tag}-{t['ex']}.png")
        if t["ex"] == "cup-study":
            await page.click('[data-act="cup-next"]')
        else:
            await page.click(f'.trial .opt[data-i="{t["idx"]}"]')
            await page.wait_for_selector('.fb .fb-next', timeout=5000)
            await page.click('.fb .fb-next')
        seen += 1
    c.ok(seen == n_expected, f"{tag}: {seen} steps (expected {n_expected})")
    return kinds

async def main():
    c = Checks("shell_cup")
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx, page, errors = await open_page(b, vp="narrow")
        await ready(page)
        await install(page)
        await page.evaluate("() => { delete M.plan.segments.twins; delete M.plan.segments.story; const now = Date.now(); M.store.state.sessions.push({ id: 's0', start: now - 86400000, end: now - 86400000 + 600000, activeMs: 600000, n: 40, correct: 30, newN: 5 }); M.store.save('t'); M.app.go('home'); }")
        c.ok(await page.locator('[data-act="cup-play"]').count() == 1, "Home offers the Cup after the first session")
        await shot(page, "cup-home.png")
        # ended before the fresh words: not stored, says so, and the week stays open
        await page.click('[data-act="cup-play"]')
        await page.wait_for_function("() => M.app.current() === 'session'")
        await page.evaluate("() => M.app.runner.finish(true)")
        await page.wait_for_selector('.results')
        head0 = await page.inner_text('.res-head')
        c.ok(("not finished" in head0 or "not started" in head0) and "stays open" in head0 and "played" not in head0, f"an unfinished Cup says so ({head0})")
        c.ok(await page.evaluate("() => !M.cup.record(M.store.state, M.cup.week(Date.now()))"), "an unfinished Cup is not stored")
        await page.click('.res-back')
        await page.wait_for_selector('[data-act="cup-play"]')
        await page.click('[data-act="cup-play"]')
        kinds = await play(page, c, "learn", 12)
        c.ok(kinds[:6] == ["cup-study"] * 6 and kinds[6:] == ["cup-test"] * 6, f"six cards then six recalls ({kinds})")
        await page.wait_for_selector('.results')
        head = await page.inner_text('.res-head')
        c.ok("Weekly Cup" in head, f"results headline names the Cup ({head})")
        c.ok(await page.locator('.cup-res [data-act="cup-share"]').count() == 1, "results offer the Cup card")
        await shot(page, "cup-results.png")
        st = await page.evaluate("() => { const wk = M.cup.week(Date.now()); return { wk, rec: M.cup.record(M.store.state, wk), text: M.cup.share(M.store.state, wk), words: M.cup.words(M.content, M.cup.spec(M.store.state, M.content, Date.now()).seed, M.cup.record(M.store.state, wk).tier).items.map(w => [w.gloss[0], w.kana]) }; }")
        c.ok(st["rec"]["parts"]["words"]["n"] == 6 and st["rec"]["parts"]["words"]["ok"] == 6, f"result stored for the week ({st['rec']})")
        c.ok("●●●●●● 6/6" in st["text"] and st["wk"] in st["text"] and "https://discord.gg/chmr" in st["text"], f"share text ({st['text']})")
        c.ok(all(g not in st["text"] and k not in st["text"] for g, k in st["words"]), "the card shows no answers")
        items = await page.evaluate("Object.keys(M.store.state.items).filter(k => k.indexOf('cup') >= 0).length")
        c.ok(items == 0, "the Cup writes no item records")
        # three days later
        await page.evaluate("() => { const wk = M.cup.week(Date.now()), r = M.store.state.game['cup:' + wk]; r.playedAt -= 3 * 86400000; M.store.save('t'); M.app.go('home'); }")
        c.ok(await page.locator('[data-act="cup-retest"]').count() == 1, "the three-day recall opens on Home")
        await shot(page, "cup-home-retest.png")
        await page.click('[data-act="cup-retest"]')
        kinds2 = await play(page, c, "retest", 6)
        c.ok(kinds2 == ["cup-test"] * 6, f"recall only, no cards ({kinds2})")
        await page.wait_for_selector('.results')
        txt = await page.evaluate("M.cup.share(M.store.state, M.cup.week(Date.now()))")
        c.ok("Three days on ●●●●●● 6/6" in txt, f"the card adds the three-day line ({txt})")
        errs = await page.evaluate("M.errors.list")
        c.ok(not errors and not errs, f"no console or app errors {errors} {errs}")
        await ctx.close()
        await b.close()
    save_json("shell_cup.json", {"fails": c.fails, "checks": c.n})
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
