"""Two tabs on an http origin (python3 -m http.server in the repository): both train, records merge by key, the
revision counter rises, totals are rebuilt (never added), nothing is lost when both write; a reset in one tab stops the
other from writing; an older app version meeting newer data runs from memory and says so.
Run: tools/with-browser.sh python3 tests/e2e/shell_twotab.py"""
import asyncio, sys, pathlib, socket, subprocess, time
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, ROOT, VIEWPORTS, save_json
from shell_common import install, answer, shot, Checks

def free_port():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close(); return port

async def ready(page):
    await page.wait_for_function("document.documentElement.getAttribute('data-ready') === '1'", timeout=8000)
    if await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    if await page.locator('.light-x').count():
        await page.click('.light-x')

async def answers(page, n):
    for _ in range(n):
        await page.wait_for_function("() => { const R = M.app.runner._R(); return R && R.phase === 'trial' && document.querySelector('.trial'); }", timeout=8000)
        t = await answer(page, True)
        if t["fmt"] != "study":
            await page.wait_for_selector('.fb .fb-next', timeout=5000)
            await page.click('.fb .fb-next')

async def main():
    c = Checks("shell_twotab")
    port = free_port()
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1"], cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.8)
    url = f"http://127.0.0.1:{port}/dist/machi.html"
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            ctx = await b.new_context(viewport=VIEWPORTS["phone"], has_touch=True)
            errors = []
            A = await ctx.new_page(); B = await ctx.new_page()
            for pg in (A, B):
                pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
                pg.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
            await A.goto(url); await ready(A)
            await B.goto(url); await ready(B)
            for pg in (A, B):
                await install(pg)
                await pg.evaluate("() => { M.store.setSettings({ minutes: 5 }); M.store.setProfile({ placement: { kana: true } }); }")
            # A trains a few items; B (on Home) merges them through the storage event and redraws its readouts
            await A.click('#start'); await answers(A, 6)
            await B.wait_for_function("() => Object.keys(M.store.state.items).length > 0", timeout=5000)
            keysA = set(await A.evaluate("Object.keys(M.store.state.items)"))
            keysB = set(await B.evaluate("Object.keys(M.store.state.items)"))
            c.ok(keysA <= keysB, f"B merged A's records via the storage event ({len(keysA)} in A, {len(keysB)} in B)")
            c.ok(await B.evaluate("M.app.current()") == "home" and int(await B.inner_text('.ro[data-k=\"met\"] .ro-num')) > 0, "B's Home redraws with the merged counts")
            # both train at the same time
            await B.click('#start'); await answers(B, 5); await answers(A, 5)
            stored = await A.evaluate("JSON.parse(localStorage.getItem('machi:v1'))")
            keysA = set(await A.evaluate("Object.keys(M.store.state.items)"))
            keysB = set(await B.evaluate("Object.keys(M.store.state.items)"))
            c.ok(set(stored["items"]) >= (keysA | keysB) - set(), f"storage holds the union of both tabs ({len(stored['items'])} vs {len(keysA | keysB)})")
            runs = stored.get("runs", {})
            c.ok(len(runs) == 2, f"both running sessions are stored ({len(runs)})")
            rev1 = stored["rev"]
            await A.click('.pause-btn'); await A.click('#pause-end'); await A.wait_for_selector('.results')
            await B.click('.pause-btn'); await B.click('#pause-end'); await B.wait_for_selector('.results')
            stored = await B.evaluate("JSON.parse(localStorage.getItem('machi:v1'))")
            c.ok(stored["rev"] > rev1, f"revision counter rises ({rev1} → {stored['rev']})")
            c.ok(len(stored["sessions"]) == 2 and not stored.get("runs"), f"two session rows, no runs left ({len(stored['sessions'])})")
            ids = [e["id"] for e in stored["log"]]
            c.ok(len(ids) == len(set(ids)), "no duplicated log entries after merges")
            tot_a = await A.evaluate("M.store.totals(Date.now())")
            tot_b = await B.evaluate("M.store.totals(Date.now())")
            c.ok(tot_a["met"] == tot_b["met"] == len({k.split('#')[0] for k in stored["items"]}), f"totals rebuilt from rows in both tabs ({tot_a['met']}, {tot_b['met']})")
            c.ok(tot_a["sessions"] == 2 and tot_b["sessions"] == 2, "session totals rebuilt, not added")
            await A.click('.res-back'); await B.click('.res-back')
            # reset in A: B stops writing and says so
            await A.click('a[data-go="settings"]'); await A.click('[data-act="reset"]'); await A.click('[data-act="reset-confirm"]')
            await B.wait_for_function("() => M.store.mode === 'memory'", timeout=5000)
            c.ok(await B.evaluate("M.store.reason") == "reset-elsewhere", "B: reset in another tab → memory mode")
            c.ok(await B.locator('.banner[data-reason="reset-elsewhere"]').count() == 1, "B: banner asks to reload")
            await shot(B, "twotab-reset-elsewhere.png")
            # newer writer: a newer version's data reaches an old tab → it stops writing
            await B.reload(); await ready(B)
            await A.evaluate("() => { const s = JSON.parse(localStorage.getItem('machi:v1')); s.writer = '9.0.0'; s.rev += 1; s.by = 'zzz'; localStorage.setItem('machi:v1', JSON.stringify(s)); }")
            await B.wait_for_function("() => M.store.mode === 'memory'", timeout=5000)
            c.ok(await B.evaluate("M.store.reason") == "newer", "B: newer data from another version → memory mode")
            before = await B.evaluate("localStorage.getItem('machi:v1')")
            await B.evaluate("() => M.store.setSettings({ minutes: 20 })")
            after = await B.evaluate("localStorage.getItem('machi:v1')")
            c.ok(before == after, "B never overwrites the newer data")
            c.ok(await B.locator('.banner[data-reason="newer"]').count() == 1, "B: banner says a newer version saved")
            await shot(B, "twotab-newer.png")
            errs = await A.evaluate("M.errors.list") + await B.evaluate("M.errors.list")
            c.ok(not errors and not errs, f"no console or app errors {errors} {errs}")
            await ctx.close(); await b.close()
    finally:
        srv.terminate()
    save_json("shell_twotab.json", {"fails": c.fails, "checks": c.n})
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
