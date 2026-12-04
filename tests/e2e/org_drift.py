"""Drift (Calm) in the browser: a Calm session runs Drift instead of the core; calm reveals (one line of reason on the first,
reveal, then how it came; nothing timed, no verdict) update FSRS once a day; story radio plays a story already read with the
text on request; every other Drift session from the second brings Drift watch (intro once, the marks, a word typed and
verified when it comes to mind, the result stored); the Moments note may close the session. Layouts fit 390x844, 360x640,
640x360 and 1366x768, light and dark.
Run: tools/with-browser.sh python3 tests/e2e/org_drift.py [desktop|phone|narrow|sideways ...]"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from org_common import open_app, setup, start, trial, fits, overflow, wait_trial, small_targets

RUNS = [("phone", "dark"), ("desktop", "light"), ("narrow", "dark"), ("sideways", "light")]

async def run(b, c, vp, scheme):
    tag = f"{vp}/{scheme}"
    ctx, page, errors = await open_app(b, vp=vp, scheme=scheme)
    await setup(page, words=120, stage=2, read=["st:01-01"], settings={"minutes": 10})
    # the second Drift session of this player: Drift watch is due
    await page.evaluate("() => { M.store.state.game.drift = { n: 1, upd: Date.now() }; M.store.save('t'); }")
    reps0 = await page.evaluate("() => { const o = {}; for (const k in M.store.state.items) if (k.endsWith('#mean')) o[k] = M.store.state.items[k].fsrs.reps; return o; }")
    await start(page, mode="calm")
    seen = {"reveal": 0, "radio": 0, "pops": 0, "moment": 0, "other": 0}
    revealed = []
    for k in range(40):
        s = await wait_trial(page)
        if s.get("scr") != "session":
            break
        if s["phase"] != "trial":
            c.ok(False, f"{tag}: Drift never shows a verdict ({s['phase']})")
            break
        if s["ex"] != "drift":
            seen["moment" if s["ex"] == "moment" else "other"] += 1
            if s["ex"] == "moment":
                await page.click('[data-act="mo-skip"]')
                continue
            c.ok(False, f"{tag}: only Drift and the Moments note in Calm ({s['ex']})")
            break
        step = s["step"]
        seen[step] += 1
        if step == "reveal":
            first = seen["reveal"] == 1
            c.ok(bool(await page.locator('.trial .ex-cap').count()) == first, f"{tag}: the one-line reason on the first reveal only")
            c.ok(await page.locator('[data-self]').count() == 0, f"{tag}: nothing to rate before the reveal")
            c.ok(await fits(page), f"{tag}: reveal fits {await overflow(page)}")
            await page.wait_for_timeout(50)
            await page.click('[data-act="reveal"]')
            await page.wait_for_selector('[data-self="yes"]')
            c.ok(await fits(page), f"{tag}: the self-report fits {await overflow(page)}")
            c.ok(not await small_targets(page), f"{tag}: reveal controls ≥ 44 px {await small_targets(page)}")
            if first:
                await page.screenshot(path=str(OUT / f"org-drift-{vp}-{scheme}-reveal.png"))
            key = await page.evaluate("() => M.app.runner._R().trial.key")
            revealed.append(key)
            await page.click('[data-self="%s"]' % ["yes", "slow", "no"][seen["reveal"] % 3])
        elif step == "radio":
            await page.wait_for_selector('.sr-line.is-cur', timeout=8000)
            c.ok(await page.locator('.sr-lines.sr-hide').count() == 1, f"{tag}: story radio starts with the text hidden")
            c.ok(await fits(page), f"{tag}: story radio fits {await overflow(page)}")
            await page.click('[data-act="en"]')
            c.ok(await page.locator('.sr-lines.sr-hide').count() == 0, f"{tag}: the text on request")
            await page.screenshot(path=str(OUT / f"org-drift-{vp}-{scheme}-radio.png"))
            await page.wait_for_selector('[data-act="story-end"]', timeout=90000)
            await page.click('[data-act="story-end"]')
        elif step == "pops":
            if await page.locator('[data-act="dw-start"]').count():
                c.ok(await fits(page), f"{tag}: Drift watch intro fits {await overflow(page)}")
                await page.click('[data-act="dw-start"]')
            await page.wait_for_selector('[data-act="dw-target"]')
            c.ok(await fits(page), f"{tag}: Drift watch fits {await overflow(page)}")
            # tap Target only when the marks are a target; a word comes to mind; type it
            for i in range(3):
                tg = await page.evaluate("() => M.exDrift._cur && M.exDrift._cur.isTarget")
                if tg:
                    await page.click('[data-act="dw-target"]')
                await page.wait_for_timeout(2600)
            await page.click('[data-act="dw-pop"]')
            await page.fill('.dw-pop .rmj-input', 'nihon')
            await page.press('.dw-pop .rmj-input', 'Enter')
            await page.click('[data-act="dw-pop"]')
            await page.click('[data-act="dw-skip"]')
            await page.evaluate("() => M.exDrift._stop()")
            await page.wait_for_selector('[data-act="dw-done"]', timeout=8000)
            c.ok(await fits(page), f"{tag}: Drift watch result fits")
            await page.screenshot(path=str(OUT / f"org-drift-{vp}-{scheme}-watch.png"))
            await page.click('[data-act="dw-done"]')
    c.ok(seen["reveal"] >= 6 and seen["radio"] == 1 and seen["pops"] == 1, f"{tag}: reveals, one story radio and one Drift watch ({seen})")
    await page.wait_for_function("() => M.app.current() === 'results' || M.app.current() === 'session'")
    if await page.evaluate("() => M.app.current() === 'session'"):
        await page.evaluate("() => M.app.runner.finish(true)")
    after = await page.evaluate("keys => keys.map(k => M.store.state.items[k].fsrs.reps)", revealed)
    c.ok(all(a == reps0[k] + 1 for a, k in zip(after, revealed)), f"{tag}: each reveal was one FSRS review")
    p = await page.evaluate("() => Object.entries(M.store.state.game).filter(([k]) => k.startsWith('driftP:')).map(([k, v]) => v)")
    c.ok(len(p) == 1 and p[0]["pops"] == 1 and p[0]["un"] == 1 and p[0]["ms"] > 0 and p[0]["ms"] < 75000, f"{tag}: Drift watch stored one verified word, one unverified, the time spent ({p})")
    h = await page.evaluate("() => M.store.state.game['story:st:01-01']")
    c.ok(h and h.get("radio") == 1, f"{tag}: story radio noted")
    log = await page.evaluate("() => M.store.state.log.filter(e => e.seg === 'drift')")
    c.ok(log and all(e.get("ns") or e.get("fmt") == "study" for e in log), f"{tag}: Drift answers are logged as non-scored")
    c.ok(not errors, f"{tag}: no console errors {errors[:3]}")
    await ctx.close()

async def main(vps):
    c = Checks("org_drift")
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vp, scheme in RUNS:
            if vps and vp not in vps:
                continue
            await run(b, c, vp, scheme)
        await b.close()
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main(sys.argv[1:])))
