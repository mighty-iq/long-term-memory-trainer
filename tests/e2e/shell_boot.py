"""Boot matrix: desktop 1366×768, phone 390×844, 360×640, sideways 640×360, light and dark. The Chimera welcome is
full on first launch and light (one tap closes it) on the next; Home shows the readouts, Start and the permanent
Discord link; Settings and Sources render; no horizontal scroll and no console errors anywhere. Also boots the
linked index.html (GitHub Pages form).
Run: tools/with-browser.sh python3 tests/e2e/shell_boot.py"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, open_page, app_url, save_json
from shell_common import no_hscroll, shot, Checks

DISCORD = "https://discord.gg/chmr"

async def ready(page):
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')", timeout=8000)

async def main():
    c = Checks("shell_boot")
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vp in ("desktop", "phone", "narrow", "sideways"):
            for scheme in ("light", "dark"):
                tag = f"{vp}-{scheme}"
                ctx, page, errors = await open_page(b, vp=vp, scheme=scheme)
                await ready(page)
                # first launch: the full welcome with a clickable Discord link opening in a new tab
                c.ok(await page.locator('.dlg.welcome').count() == 1, f"{tag}: full welcome on first launch")
                link = page.locator('.dlg.welcome a[data-chimera]')
                c.ok(await link.count() == 1, f"{tag}: welcome has the Discord link")
                c.ok(await link.get_attribute('href') == DISCORD and await link.get_attribute('target') == '_blank', f"{tag}: link opens {DISCORD} in a new tab")
                txt = await page.inner_text('.dlg.welcome')
                c.ok("Chimera community on Discord" in txt, f"{tag}: welcome names the Chimera community on Discord")
                c.ok(await page.evaluate("document.activeElement && document.activeElement.id") == "welcome-go", f"{tag}: focus starts on the welcome's button")
                await shot(page, f"boot-{tag}-welcome.png")
                await page.keyboard.press("Tab")
                inside = await page.evaluate("!!document.activeElement.closest('.dlg')")
                c.ok(inside, f"{tag}: Tab stays inside the welcome (focus trap)")
                await page.click('#welcome-go')
                c.ok(await page.locator('.dlg').count() == 0, f"{tag}: one tap closes the welcome")
                # Today on day one: one Start, the town's first card, no tabs yet (they come after the first results)
                c.ok(await page.locator('.today .town-first').count() == 1, f"{tag}: the town says what will grow there")
                c.ok(await page.locator('#tabs').is_hidden(), f"{tag}: no tabs on day one")
                c.ok(await page.locator('#start').count() == 1, f"{tag}: Start button")
                box = await page.locator('#start').bounding_box()
                c.ok(box and box["height"] >= 44, f"{tag}: Start is at least 44 px tall")
                perm = page.locator('.today-foot a[data-chimera]')
                c.ok(await perm.count() == 1 and await perm.get_attribute('href') == DISCORD, f"{tag}: permanent Discord link on Home")
                c.ok(await no_hscroll(page), f"{tag}: no horizontal scroll on Home")
                await shot(page, f"boot-{tag}-home.png")
                # You, Training and Sources through in-app links (one history entry for every step above Today)
                hist0 = await page.evaluate("history.length")
                await page.evaluate("() => M.app.go('you')")
                await page.click('.you a[data-go="settings"]')
                await page.wait_for_selector('.settings')
                c.ok(await no_hscroll(page), f"{tag}: no horizontal scroll on Settings")
                await shot(page, f"boot-{tag}-settings.png")
                await page.click('.settings a[data-go="you"]')
                await page.click('.you a[data-go="sources"]')
                await page.wait_for_selector('.sources')
                c.ok(await no_hscroll(page), f"{tag}: no horizontal scroll on Sources")
                await shot(page, f"boot-{tag}-sources.png")
                hist1 = await page.evaluate("history.length")
                c.ok(hist1 - hist0 == 2, f"{tag}: one history entry per step above Today: You, Sources ({hist0} → {hist1})")
                # Back goes one step up: Sources to You (as its back link says), then You to Today (review C6)
                await page.go_back()
                await page.wait_for_selector('.you')
                c.ok(await page.evaluate("M.app.current()") == "you", f"{tag}: Back on Sources returns to You")
                await page.go_back()
                await page.wait_for_selector('.home')
                c.ok(await page.evaluate("M.app.current()") == "home", f"{tag}: Back on You returns to Home in one tap")
                # second launch: the light card, closed by one tap
                await page.reload()
                await ready(page)
                c.ok(await page.locator('.dlg.welcome').count() == 0, f"{tag}: no full welcome on the second launch")
                c.ok(await page.locator('.chimera-light').count() == 1, f"{tag}: light Chimera card on the second launch")
                c.ok(await page.locator('.chimera-light a[data-chimera]').get_attribute('href') == DISCORD, f"{tag}: light card links to Discord")
                await shot(page, f"boot-{tag}-light.png")
                c.ok(await no_hscroll(page), f"{tag}: no horizontal scroll with the light card")
                await page.click('.light-x')
                c.ok(await page.locator('.chimera-light').count() == 0, f"{tag}: one tap closes the light card")
                errs = await page.evaluate("M.errors.list")
                c.ok(not errors and not errs, f"{tag}: no console or app errors {errors} {errs}")
                await ctx.close()
        # GitHub Pages form: index.html with linked files
        ctx, page, errors = await open_page(b, vp="phone", url=app_url(single=False))
        await ready(page)
        c.ok(await page.locator('.dlg.welcome').count() == 1, "index.html: boots with the welcome")
        c.ok(not errors, f"index.html: no console errors {errors}")
        await ctx.close()
        await b.close()
    save_json("shell_boot.json", {"fails": c.fails, "checks": c.n})
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
