"""Sandboxed preview (srcdoc, opaque origin) and blocked storage: the app boots, says that progress is not saved,
the Chimera welcome and link work, a session runs, export falls back to copy or a text box, no errors.
Run: tools/with-browser.sh python3 tests/e2e/shell_sandbox.py"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, open_page, save_json
from shell_common import next_after, install, trial, answer, no_hscroll, fits, shot, Checks

# At a feedback with its auto-advance held: no node of the feedback zone is added or removed for 2 s and the Next
# button stays the same, attached node (storage unavailable must not make the feedback re-render while it waits).
FB_STILL = """() => new Promise((res) => { const R = M.app.runner._R(); if (!R || R.phase !== 'feedback' || !document.querySelector('.fb .fb-next')) return res(null);
  clearTimeout(R.timer); const btn = document.querySelector('.fb .fb-next'), zone = btn.closest('.fbzone') || btn.closest('.fb').parentNode;
  let n = 0; const mo = new MutationObserver((ms) => { ms.forEach((m) => { if (m.type === 'childList') n += m.addedNodes.length + m.removedNodes.length; }); });
  mo.observe(zone, { subtree: true, childList: true });
  setTimeout(() => { mo.disconnect(); res({ n, same: document.querySelector('.fb .fb-next') === btn, attached: btn.isConnected, phase: R.phase }); }, 2000); })"""

async def run_session(pf, c, tag, n=6):
    await install(pf)
    await pf.evaluate("() => { M.store.setSettings({ minutes: 5 }); M.store.setProfile({ placement: { kana: true } }); }")
    await pf.click('#start')
    done, still = 0, None
    for _ in range(n * 3):
        await pf.wait_for_function("() => { const R = M.app.runner._R(); return R && R.phase === 'trial' && document.querySelector('.trial'); }", timeout=8000)
        t = await answer(pf, True)
        done += 1
        if still is None and t["fmt"] != "study":
            still = await pf.evaluate(FB_STILL)
            if still is not None:
                c.ok(still["n"] == 0 and still["same"] and still["attached"] and still["phase"] == "feedback", f"{tag}: the feedback waits without re-rendering ({still})")
                await pf.click('.fb .fb-next')
                if done >= n:
                    break
                continue
        await next_after(pf, t)
        if done >= n:
            break
    c.ok(still is not None, f"{tag}: a feedback with Next was checked for re-renders")
    c.ok(await pf.evaluate("M.app.runner._R().run.n") == n, f"{tag}: session runs from memory ({n} answers)")
    await pf.click('.pause-btn')
    await pf.click('#pause-end')
    await pf.wait_for_selector('.results', timeout=5000)
    c.ok(await pf.evaluate("M.store.state.sessions.length") == 1, f"{tag}: the session counts in memory")

async def main():
    c = Checks("shell_sandbox")
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # 1. srcdoc preview: opaque origin, storage throws, downloads blocked
        ctx, page, errors = await open_page(b, vp="phone", srcdoc=True)
        fr = None
        for _ in range(50):
            fr = next((f for f in page.frames if f != page.main_frame), None)
            if fr:
                try:
                    if await fr.evaluate("document.documentElement.getAttribute('data-ready')") == "1":
                        break
                except Exception:
                    pass
            await page.wait_for_timeout(100)
        c.ok(fr is not None and await fr.evaluate("document.documentElement.getAttribute('data-ready')") == "1", "srcdoc: boots")
        c.ok(await fr.evaluate("M.store.mode") == "memory", "srcdoc: runs from memory")
        c.ok(await fr.locator('.banner[data-reason="blocked"]').count() == 1, "srcdoc: 'not saved' banner shown")
        c.ok(await fr.locator('.dlg.welcome a[data-chimera]').get_attribute('target') == '_blank', "srcdoc: welcome link opens a new tab")
        await shot(page, "sandbox-srcdoc-welcome.png")
        await fr.click('#welcome-go')
        c.ok(await fr.evaluate("location.href") == "about:srcdoc", "srcdoc: still on the page after closing the welcome")
        # day one has no tabs: the Chimera link and Start only; You › Backup is one route away
        await fr.evaluate("() => M.app.go('you')")
        await fr.click('.you a[data-go="backup"]')
        await fr.wait_for_selector('.backup')
        c.ok(await fr.evaluate("location.href") == "about:srcdoc", "srcdoc: in-app links do not navigate the frame")
        await fr.click('[data-act="export"]')
        await fr.wait_for_function("() => { const m = document.querySelector('.backup .msg'); return m && m.textContent.length > 5; }", timeout=5000)
        msg = await fr.inner_text('.backup .msg')
        c.ok("copied" in msg.lower() or "select the text" in msg.lower() or "box" in msg, f"srcdoc: export falls back to copy or a text box ({msg!r})")
        if await fr.locator('.dlg').count():
            await shot(page, "sandbox-srcdoc-export-text.png")
            await fr.keyboard.press("Escape")
        await shot(page, "sandbox-srcdoc-settings.png")
        await fr.click('.backup a[data-go="you"]')
        await fr.wait_for_selector('.you')
        await fr.click('.you a[data-go="home"]')
        await fr.wait_for_selector('.home')
        await run_session(fr, c, "srcdoc")
        await shot(page, "sandbox-srcdoc-results.png")
        errs = await fr.evaluate("M.errors.list")
        c.ok(not errors and not errs, f"srcdoc: no console or app errors {errors} {errs}")
        await ctx.close()
        # 2. storage blocked on file://
        for vp in ("phone", "sideways"):
            ctx, page, errors = await open_page(b, vp=vp, block_storage=True)
            await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')")
            c.ok(await page.evaluate("M.store.mode + '/' + M.store.reason") == "memory/blocked", f"blocked-{vp}: memory mode")
            c.ok(await page.locator('.banner[data-reason="blocked"]').count() == 1, f"blocked-{vp}: banner")
            c.ok(await no_hscroll(page), f"blocked-{vp}: no horizontal scroll")
            await page.click('#welcome-go')
            await shot(page, f"sandbox-blocked-{vp}-home.png")
            await run_session(page, c, f"blocked-{vp}")
            errs = await page.evaluate("M.errors.list")
            c.ok(not errors and not errs, f"blocked-{vp}: no console or app errors {errors} {errs}")
            await ctx.close()
        await b.close()
    save_json("shell_sandbox.json", {"fails": c.fails, "checks": c.n})
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
