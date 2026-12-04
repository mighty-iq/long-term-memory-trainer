"""Wayfinding in the browser: Free play's Wayfinding runs the guided 3-turn tutorial, then scored routes (learn → walk,
and with a delay level the wait), answering each corner right (and one wrong on purpose); every screen fits without
scrolling at 390x844, 360x640, 640x360 and 1366x768 (light and dark) with 44 px targets; the result goes to
state.game.wayfind and a route walked well steps one dimension up. Run: tools/with-browser.sh python3 tests/e2e/msr_wayfind.py"""
import asyncio, sys
from playwright.async_api import async_playwright
from msr_common import open_app, setup, state, fits, overflow, small_targets, save, OUT

FAILS, LOG = [], []
def check(cond, msg):
    LOG.append(("ok " if cond else "FAIL ") + msg)
    if not cond:
        FAILS.append(msg)

CUR = "() => { const R = M.app.runner._R(); const t = R && R.trial; return { scr: M.app.current(), ex: t && t.ex, step: t && t.step, intro: !!(t && t.intro), cur: M.wfUI.cur ? Object.assign({}, M.wfUI.cur) : null, phase: R && R.phase, go: !!document.querySelector('.trial [data-act=\"go\"]'), cont: !!document.querySelector('.trial [data-prac=\"continue\"]'), ready: !!document.querySelector('.trial [data-act=\"ready\"]') }; }"

async def run(browser, vp, scheme, level=None, wrong_at=None):
    tag = f"{vp}-{scheme}" + (f"-lv{level}" if level else "")
    ctx, page, errors = await open_app(browser, vp, scheme)
    await setup(page, words=80)
    if level:
        await page.evaluate("lv => { M.store.state.game.wayfind = { lv, next: 0, last: null, hist: [[1, 1]], upd: 1 }; M.exu.mark('wayfind-intro'); M.store.save('t'); }", level)
    await page.evaluate("() => M.app.runner.start({ mode: 'free', pick: 'wayfind', minutes: 5 })")
    seen, walks, guard = set(), 0, 0
    while guard < 600:
        guard += 1
        s = await page.evaluate(CUR)
        if s["scr"] != "session" or s["ex"] != "wayfind":
            break
        key = (s["step"], s["intro"], (s["cur"] or {}).get("step"))
        if key not in seen and s["phase"] == "trial":
            seen.add(key)
            ok = await fits(page)
            check(ok, f"{tag}: {key} fits {'' if ok else await overflow(page)}")
            st = await small_targets(page)
            check(not st, f"{tag}: {key} targets {st}")
            await page.screenshot(path=str(OUT / f"msr-wf-{tag}-{s['step']}{'-tut' if s['intro'] else ''}-{(s['cur'] or {}).get('step')}.png"))
        c = s["cur"] or {}
        if c.get("step") in ("walk", "tut-walk") and c.get("ans"):
            a = c["ans"]
            if wrong_at is not None and c["step"] == "walk" and c["j"] == wrong_at and walks == 0:
                a = {"L": "R", "R": "S", "S": "L"}[a]
            await page.click(f'.trial .wf-turn-b[data-dir="{a}"]')
            await page.wait_for_function("j => !M.wfUI.cur || M.wfUI.cur.j !== j", arg=c["j"])
            continue
        if c.get("step") == "delay":
            await page.click('.trial .pb-sd-b[data-i="1"]')
            await page.wait_for_timeout(300)
            continue
        if s["ready"]:
            await page.click('.trial [data-act="ready"]'); continue
        if s["go"] or s["cont"]:
            if s["step"] == "walk" and s["go"]:
                walks += 1
            await page.click('.trial [data-act="go"], .trial [data-prac="continue"]')
            await page.wait_for_timeout(60)
            continue
        await page.wait_for_timeout(150)
    g = await page.evaluate("() => M.store.state.game.wayfind || null")
    log = await page.evaluate("() => M.store.state.log.filter(e => e.ex === 'wayfind').map(e => [e.fmt, e.correct ? 1 : 0, e.ns || 0])")
    check(g is not None and len(g.get("hist", [])) >= (2 if level else 1), f"{tag}: walks recorded {g and g.get('hist')}")
    check(walks >= 1, f"{tag}: at least one scored route walked ({walks})")
    if not level:
        check(("learn", True, "learn") in seen or any(k[1] for k in seen), f"{tag}: the tutorial ran on the first visit")
    if g and not wrong_at:
        check(sum(g["lv"].values()) >= (sum(level.values()) if level else 0) + 1, f"{tag}: a perfect walk steps a dimension up {g['lv']}")
    check(not errors, f"{tag}: no page errors {errors[:3]}")
    save(f"msr-wf-{tag}.json", {"seen": [list(k) for k in seen], "game": g, "log": log})
    await ctx.close()

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        await run(b, "phone", "light")
        await run(b, "sideways", "dark", level={"turns": 3, "extra": 2, "distract": 3, "delay": 1})
        await run(b, "narrow", "light", level={"turns": 2, "extra": 1, "distract": 2, "delay": 0}, wrong_at=0)
        await run(b, "desktop", "dark", level={"turns": 3, "extra": 2, "distract": 3, "delay": 0})
        await b.close()
    (OUT / "msr-wayfind.log").write_text("\n".join(LOG))
    print(f"{len(LOG) - len(FAILS)} ok, {len(FAILS)} failed")
    for f in FAILS[:30]:
        print("FAIL", f)
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
