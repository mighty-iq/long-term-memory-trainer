"""Full placement in the browser (PLAN §6): a total beginner meets the first kana within 30 s; a reader under 100 words
goes gate → result (as before); a reader claiming 100–500 words runs the gate, the vocabulary yes/no, meaning checks,
listen-and-fill and kanji into the result and the first session; "Skip: use my answers" and "I can't hear anything"
work; every step fits without scrolling at 390x844, 360x640, 640x360 and 1366x768 with 44 px targets.
Run: tools/with-browser.sh python3 tests/e2e/msr_placement.py"""
import asyncio, sys, time
from playwright.async_api import async_playwright
from msr_common import open_app, fits, overflow, save, OUT

FAILS, LOG = [], []
def check(cond, msg):
    LOG.append(("ok " if cond else "FAIL ") + msg)
    if not cond:
        FAILS.append(msg)

async def small(page):
    return await page.evaluate("""() => Array.from(document.querySelectorAll('.plc button, .plc .opt')).filter(e => { const r = e.getBoundingClientRect(); return r.width && e.offsetParent !== null && (r.width < 43.5 || r.height < 43.5); }).map(e => (e.className || '') + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).slice(0, 4)""")

async def run(browser, vp, scheme, picks, mode="right", skip=None, noaudio=False):
    tag = f"{vp}-{scheme}-{''.join(map(str, picks))}-{mode}{'-skip' if skip else ''}{'-noaudio' if noaudio else ''}"
    ctx, page, errors = await open_app(browser, vp, scheme)
    t0 = time.monotonic()
    await page.click('#start')
    await page.wait_for_selector('.plc')
    seen = set()
    for step in range(400):
        st = await page.evaluate("() => ({ scr: M.app.current(), step: M.exPlacement._step, cur: M.exPlacement._cur, gate: M.exGate.current() })")
        if st["scr"] != "placement":
            break
        s = st["step"]
        if s not in seen:
            seen.add(s)
            ok = await fits(page)
            check(ok, f"{tag}: {s} fits {'' if ok else await overflow(page)}")
            sm = await small(page)
            check(not sm, f"{tag}: {s} targets >= 44 px {sm}")
            await page.screenshot(path=str(OUT / f"msr-plc-{tag}-{s}.png"))
        if s and s.startswith("q"):
            await page.click(f'.plc .opt[data-i="{picks[int(s[1])]}"]')
            await page.wait_for_function("q => M.app.current() !== 'placement' || M.exPlacement._step !== q", arg=s)
        elif s == "gate-intro":
            await page.click('[data-act="gate"]')
        elif s == "gate" and st["gate"]:
            g = st["gate"]
            await page.click(f'.gate .opt[data-i="{g["answerIdx"]}"]')
            await page.wait_for_function("i => { const g = M.exGate.current(); return !g || g.i !== i; }", arg=g["i"])
        elif s == "vocab-intro":
            await page.click('[data-act="skip-rest"]' if skip == "vocab-intro" else '[data-act="vocab"]')
        elif s == "vocab" and st["cur"]:
            c = st["cur"]
            if skip == "vocab" and c["n"] > 10:
                await page.click('[data-act="skip-rest"]'); continue
            yes = (c["kind"] == "word") if mode == "right" else True
            await page.click(f'[data-yn="{"yes" if yes else "no"}"]')
            await page.wait_for_function("n => !M.exPlacement._cur || M.exPlacement._cur.n !== n", arg=c["n"])
        elif s in ("verify", "listen", "kanji") and st["cur"]:
            if noaudio and s == "listen":
                await page.click('[data-act="no-audio"]'); continue
            k = st["cur"]["k"]
            await page.click(f'.plc .opt[data-i="{st["cur"]["answerIdx"]}"]')
            await page.wait_for_function("([s, k]) => !M.exPlacement._cur || M.exPlacement._cur.step !== s || M.exPlacement._cur.k !== k", arg=[s, k])
        elif s == "result":
            pl = await page.evaluate("() => M.store.state.profile.placement")
            save(f"msr-plc-{tag}.json", pl)
            await page.click('[data-act="start"]')
        else:
            await page.wait_for_timeout(50)
    await page.wait_for_function("() => { const R = M.app.runner && M.app.runner._R(); return !!(R && R.trial && document.querySelector('.trial')); }", timeout=15000)
    dt = time.monotonic() - t0
    prof = await page.evaluate("() => M.store.state.profile")
    pl = prof["placement"]
    if picks[0] == 0:
        check(dt < 30 and prof["stage"] == 0, f"{tag}: beginner reaches the first trial in {dt:.1f} s at stage 0")
        check(pl["level"]["id"] == "first-steps", f"{tag}: level first steps")
    else:
        check(prof["stage"] == 1, f"{tag}: a perfect gate sets stage 1")
        if picks[2] >= 2 and not skip:
            v = pl.get("vocab") or {}
            check(v.get("est") is not None and v.get("items", 0) >= 32 and v.get("reliable") == (mode == "right"), f"{tag}: vocab estimate {v.get('est')} from {v.get('items')} answers, reliable {v.get('reliable')}")
            check(pl.get("verify", {}).get("n", 0) >= 4, f"{tag}: meaning checks {pl.get('verify')}")
            check(("listen" in pl) and pl["listen"]["audio"] == (not noaudio), f"{tag}: listen {pl.get('listen')}")
            check("kanji" in pl, f"{tag}: kanji {pl.get('kanji')}")
            check(pl.get("ms", 0) < 300000, f"{tag}: under five minutes")
            if mode == "right":
                check(pl["start"] >= 0 and pl["level"]["id"] in ("corner-shop", "market-day", "station-hall", "old-town"), f"{tag}: level {pl['level']['id']}, start {pl['start']}")
        if picks[2] == 1:
            check("vocab" not in pl and "result" in seen and "vocab-intro" not in seen, f"{tag}: under 100 words goes gate → result")
    check(not errors, f"{tag}: no page errors {errors[:3]}")
    await ctx.close()

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        await run(b, "phone", "light", [0, 0, 0])
        await run(b, "narrow", "dark", [2, 0, 1])
        await run(b, "phone", "light", [2, 2, 2])
        await run(b, "sideways", "dark", [2, 1, 3])
        await run(b, "desktop", "light", [1, 2, 2], mode="yes-all")
        await run(b, "narrow", "light", [2, 2, 3], skip="vocab-intro")
        await run(b, "phone", "dark", [2, 2, 2], skip="vocab")
        await run(b, "phone", "light", [2, 2, 2], noaudio=True)
        await b.close()
    (OUT / "msr-placement.log").write_text("\n".join(LOG))
    print(f"{len(LOG) - len(FAILS)} ok, {len(FAILS)} failed")
    for f in FAILS[:30]:
        print("FAIL", f)
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
