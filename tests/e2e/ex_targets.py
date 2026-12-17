"""The exercises on the other targets: the single file as the srcdoc of a sandboxed iframe (opaque origin, no storage,
no focus without a gesture), the single file with storage blocked, the linked index.html build, and dark mode at
360×640. Each plays the beginner onboarding and 80 steps of a session through the page's controls; checks that trials
render and move on, nothing needs a scroll at 360×640, and no console or app errors. Then three placement paths:
"Start from zero", a kana gate that runs out of time (limit forced to 1.5 s), and a reader of both scripts (12 + 6
items → no kana lessons). Screenshots: out/ex-target-*.png.
Run: tools/with-browser.sh python3 tests/e2e/ex_targets.py"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, app_url, OUT, VIEWPORTS, ROOT
from shell_common import Checks
from ex_common import state, act, fits, overflow, save, advance, SHIFT

async def open_target(browser, vp, scheme="light", url=None, srcdoc=False, block_storage=False):
    """Like lib.open_page, with simulated practice time (ex_common.SHIFT) installed before the app loads."""
    ctx = await browser.new_context(viewport=VIEWPORTS[vp], color_scheme=scheme, has_touch=vp != "desktop")
    await ctx.add_init_script(SHIFT)
    if block_storage:
        await ctx.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}})")
    page = await ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    if srcdoc:
        html = (ROOT / "dist/machi.html").read_text(encoding="utf-8")
        await page.set_content("<iframe id=f sandbox='allow-scripts' style='border:0;width:100vw;height:100vh'></iframe>")
        await page.evaluate("h => { document.getElementById('f').srcdoc = h; }", html)
    else:
        await page.goto(url or app_url())
    return ctx, page, errors

WAIT = """() => { if (M.app.current() !== 'session') return true; const R = M.app.runner._R(); if (!R) return true;
  return (R.phase === 'trial' && document.querySelector('.trial')) || (R.phase === 'feedback' && document.querySelector('.fb .fb-next'))
    || (R.phase === 'repro' && document.querySelector('.repro')); }"""

async def play(pf, page, c, tag, steps=80, small=False):
    await pf.wait_for_function("() => document.documentElement.getAttribute('data-ready') === '1'")  # arrow form: a bare string is eval-ed in the frame, which the CSP forbids
    if await pf.locator('#welcome-go').count():
        await pf.click('#welcome-go')
    if await pf.locator('.light-x').count():
        await pf.click('.light-x')
    await pf.evaluate("M.store.setSettings({ minutes: 15 })")
    await pf.click('#start')
    for q in range(3):
        await pf.wait_for_function("q => M.exPlacement._step === 'q' + q", arg=q)
        await pf.click('.plc .opt[data-i="0"]')
    await pf.wait_for_function("() => M.app.current() === 'session'")
    done, kinds = 0, set()
    for i in range(steps):
        await pf.wait_for_function(WAIT, timeout=10000)
        s = await state(pf)
        if s["scr"] != "session":
            break
        if small and not await fits(pf):
            c.ok(False, f"{tag}: {s.get('ex')}/{s.get('fmt')} {s.get('phase')} needs a scroll {await overflow(pf)}")
        k = (s.get("ex"), s.get("fmt"), s.get("phase"), (s.get("meet") or {}).get("step") or ("prac" if s.get("prac") else ""))
        if k not in kinds:
            kinds.add(k)
            await page.screenshot(path=str(OUT / ("ex-target-%s-%s.png" % (tag, "-".join(x for x in k if x)))))
        await act(pf, s, right=(i % 13 != 12))
        await advance(pf, 1500)
        done += 1
    end = await pf.evaluate("M.app.current()")
    c.ok(done >= steps - 1 or end == "results", f"{tag}: {done} steps played, ended on {end}")
    c.ok(any(k[0] == "meet" for k in kinds) and any(k[0] == "recall" for k in kinds), f"{tag}: kana, meet and recall all shown ({sorted(set(k[0] for k in kinds))})")
    errs = await pf.evaluate("M.errors.list")
    return kinds, errs

async def placement_path(b, c, tag, picks, gate="right", zero_at=None):
    """Placement variants: 'Start from zero', a gate that runs out of time (forced: 1.5 s limit), both scripts."""
    ctx, page, errors = await open_target(b, "phone")
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')")
    await page.click('#welcome-go')
    await page.click('#start')
    for q, i in enumerate(picks):
        await page.wait_for_function("q => M.exPlacement._step === 'q' + q", arg=q)
        if zero_at == q:
            await page.click('[data-act="zero"]')
            break
        await page.click(f'.plc .opt[data-i="{i}"]')
    if zero_at is None and picks[0] != 0:
        await page.wait_for_function("() => (M.exPlacement._step === 'gate-intro')")
        if gate == "timeout":
            await page.evaluate("M.exGate.params.limitMs = 1500")
        await page.click('[data-act="gate"]')
        n = 0
        while True:
            g = await page.evaluate("M.exGate.current()")
            if not g:
                break
            if gate == "timeout" and n >= 3:
                await page.wait_for_function("() => (!M.exGate.current())", timeout=5000)
                break
            await page.click(f'.gate .opt[data-i="{g["answerIdx"]}"]')
            n += 1
            await page.wait_for_function("i => { const g = M.exGate.current(); return !g || g.i !== i; }", arg=g["i"])
        # readers who claim words go on to the vocabulary steps after the gate (full placement): skip them to reach the result
        for _ in range(6):
            await page.wait_for_function("() => M.exPlacement._step && M.exPlacement._step !== 'gate' && !M.exGate.current()", timeout=10000)
            if await page.evaluate("M.exPlacement._step === 'result'"):
                break
            if await page.locator('[data-act="skip-rest"]').count():
                await page.click('[data-act="skip-rest"]')
            await page.wait_for_timeout(300)
        await page.wait_for_function("() => (M.exPlacement._step === 'result')")
        await page.screenshot(path=str(OUT / f"ex-target-{tag}-result.png"))
        await page.click('[data-act="start"]')
    await page.wait_for_function("() => { const R = M.app.runner._R(); return !!(R && R.trial && document.querySelector('.trial')); }", timeout=10000)
    prof = await page.evaluate("({ stage: M.store.state.profile.stage, pl: M.store.state.profile.placement, ex: M.app.runner._R().trial.ex, fmt: M.app.runner._R().trial.fmt })")
    errs = await page.evaluate("M.errors.list")
    c.ok(not errors and not errs, f"{tag}: no console or app errors: {errors[:3]} {errs[:3]}")
    await ctx.close()
    return prof

async def main():
    c = Checks("ex_targets")
    rep = {}
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for tag, kw in (("srcdoc", {"srcdoc": True}), ("blocked", {"block_storage": True}), ("linked", {"url": app_url(single=False)}), ("dark", {"scheme": "dark"})):
            vp = "narrow" if tag in ("dark", "srcdoc") else "phone"
            ctx, page, errors = await open_target(b, vp, scheme=kw.pop("scheme", "light"), **kw)
            pf = page
            if tag == "srcdoc":
                for _ in range(50):
                    if len(page.frames) > 1:
                        break
                    await page.wait_for_timeout(100)
                pf = page.frames[1]
            kinds, errs = await play(pf, page, c, tag, small=(vp == "narrow"))
            mode = await pf.evaluate("M.store.mode")
            if tag in ("srcdoc", "blocked"):
                c.ok(mode == "memory", f"{tag}: runs from memory when storage is unavailable ({mode})")
            c.ok(not errors and not errs, f"{tag}: no console or app errors: {errors[:3]} {errs[:3]}")
            rep[tag] = sorted("/".join(str(x) for x in k) for k in kinds)
            await ctx.close()
        pr = await placement_path(b, c, "zero", [2, 0, 0], zero_at=1)
        c.ok(pr["stage"] == 0 and pr["pl"].get("skipped") is True and pr["ex"] == "kana", f"zero: Start from zero → stage 0, first kana ({pr})")
        pr = await placement_path(b, c, "timeout", [1, 0, 1], gate="timeout")
        g = pr["pl"].get("gate") or {}
        c.ok(pr["stage"] == 0 and g.get("done") is False and g["h"]["ok"] <= 3 and g["ms"] >= 1500, f"timeout: a gate that runs out of time keeps stage 0 ({pr})")
        pr = await placement_path(b, c, "both", [2, 2, 2])
        g = pr["pl"].get("gate") or {}
        c.ok(pr["stage"] == 1 and pr["pl"].get("kana") is True and g["k"]["n"] == 6 and pr["ex"] == "meet", f"both: a reader of both scripts skips the kana lessons ({pr})")
        rep["placement"] = ["zero", "timeout", "both"]
        await b.close()
    save("ex_targets.json", {"fails": c.fails, "checks": c.n, "kinds": rep})
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
