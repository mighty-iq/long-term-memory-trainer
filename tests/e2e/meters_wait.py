"""Waits on the meters (fix round 3, fp3-ret: a returner read "the first reading comes in about 329 sessions"): with the
fresh-player driver's veteran history (tests/e2e/fp_veteran.js, 200 words) the Town strip and the Meters page say no
wait past the caps as a number (20 sessions or checks, 28 days); with the near meter's wait forced to 329 sessions they
say what a reading needs and point to "Kept because you trained" and to pooled results, at phone and desktop size,
light and dark, without errors. Run: tools/with-browser.sh python3 tests/e2e/meters_wait.py"""
import asyncio, pathlib, re
from playwright.async_api import async_playwright
from msr_common import open_app, save, OUT

FAILS, LOG = [], []
HERE = pathlib.Path(__file__).resolve().parent

def check(cond, msg):
    LOG.append(("ok " if cond else "FAIL ") + msg)
    if not cond:
        FAILS.append(msg)

# numbers said as waits: "N sessions", "N more sessions", "N more days", "N more set-aside checks"
WAITS = [(re.compile(r"(\d+) (?:more )?sessions?\b"), 20), (re.compile(r"(\d+) more days?\b"), 28), (re.compile(r"(\d+) more set-aside checks"), 20)]
def too_long(text):
    out = []
    for rx, cap in WAITS:
        for m in rx.finditer(text or ""):
            # "N sessions so far" counts what was played, not a wait
            if text[m.end():m.end() + 7] == " so far":
                continue
            if int(m.group(1)) > cap:
                out.append(m.group(0))
    return out

# the near meter's wait forced (wrapping the real reading); a fresh cache key so the screens compute again
FORCE = r"""(o) => {
  if (!M.meters.__real) M.meters.__real = M.meters.compute;
  M.meters.compute = function () { const m = M.meters.__real.apply(this, arguments);
    m.near = Object.assign({}, m.near, { read: 'unclear', lean: null, why: null, sessionsToClear: o.wait, diff: o.diff,
      se: o.diff == null ? null : 0.3, lo: o.diff == null ? null : o.diff - 0.54, hi: o.diff == null ? null : o.diff + 0.54 }); return m; };
  M.store.state.probes['e2e-wait:' + Math.random()] = 1;
  return true;
}"""
STRIP = "() => { const e = document.querySelector('.mt-hwait'); return e ? e.textContent : null; }"
TOWN = "() => { const e = document.querySelector('.mt-home'); return e ? e.innerText : null; }"
PAGE = "() => { const e = document.querySelector('.page.meters'); return e ? e.innerText : null; }"

async def veteran(page):
    await page.add_script_tag(path=str(HERE.parent / "sim" / "learner.js"))
    await page.add_script_tag(path=str(HERE / "fp_veteran.js"))
    info = await page.evaluate("(o) => M.fpVeteran.seed(o)", {"words": 200})
    await page.evaluate("() => { M.store.setSettings({ minutes: 10 }); M.store.save && M.store.save('e2e'); }")
    await page.reload()
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')")
    return info

async def run(browser, vp, scheme):
    tag = f"{vp}-{scheme}"
    ctx, page, errors = await open_app(browser, vp, scheme)
    info = await veteran(page)
    n0 = await page.evaluate("() => (M.errors ? M.errors.list : []).length")
    check(info["words"] >= 200 and info["sessions"] >= 20, f"{tag}: veteran history ({info['days']} days, {info['sessions']} sessions, {info['words']} words)")
    # the veteran as seeded: Town and Meters say no wait past the caps as a number
    await page.evaluate("() => M.app.go('town')"); await page.wait_for_timeout(700)
    town = await page.evaluate(TOWN)
    check(bool(town) and not too_long(town), f"{tag}: veteran Town strip says no long wait ({too_long(town)}; {(await page.evaluate(STRIP))!r})")
    await page.evaluate("() => M.app.go('meters')"); await page.wait_for_timeout(700)
    txt = await page.evaluate(PAGE)
    check(bool(txt) and not too_long(txt), f"{tag}: veteran Meters page says no long wait ({too_long(txt)})")
    # the fp3-ret case: the near meter already compares, its projected wait 329 sessions
    await page.evaluate(FORCE, {"wait": 329, "diff": 0.12})
    await page.evaluate("() => M.app.go('town')"); await page.wait_for_timeout(700)
    s = await page.evaluate(STRIP) or ""
    check("329" not in s and "Kept because you trained" in s and "pooled" in s and "ups and downs" in s, f"{tag}: 329 on Town: what a reading needs, the readout for one player, pooled results ({s!r})")
    await page.screenshot(path=str(OUT / f"mw-town-{tag}.png"))
    await page.evaluate("() => M.app.go('meters')"); await page.wait_for_timeout(700)
    txt = await page.evaluate(PAGE) or ""
    card = await page.evaluate("() => { const e = document.querySelector('.mt-empty'); return e ? { state: e.dataset.state, text: e.innerText, pool: !!e.querySelector('a[href*=pool], [data-go=pool], a') } : null; }")
    check("329" not in txt, f"{tag}: 329 nowhere on the Meters page")
    check(bool(card) and card["state"] == "small" and "Too close to call so far" in card["text"] and "Kept because you trained" in card["text"] and card["pool"], f"{tag}: Meters card: too close to call, the readout for one player, the Pooling page ({card})")
    await page.screenshot(path=str(OUT / f"mw-meters-{tag}.png"))
    # still building but a long wait (sessions with nothing to measure): no number either
    await page.evaluate(FORCE, {"wait": 45, "diff": None})
    await page.evaluate("() => M.app.go('town')"); await page.wait_for_timeout(700)
    s = await page.evaluate(STRIP) or ""
    check("45" not in s and "Kept because you trained" in s and "new things to measure" in s, f"{tag}: a long building wait on Town says what it needs ({s!r})")
    # a short wait is still said: the v1.1 line
    await page.evaluate(FORCE, {"wait": 3, "diff": None})
    await page.evaluate("() => M.app.go('town')"); await page.wait_for_timeout(700)
    s = await page.evaluate(STRIP) or ""
    check("about 3 sessions" in s and "first reading" in s, f"{tag}: a short wait is said as before ({s!r})")
    await page.evaluate(FORCE, {"wait": 6, "diff": 0.3})
    await page.evaluate("() => M.app.go('meters')"); await page.wait_for_timeout(700)
    card = await page.evaluate("() => { const e = document.querySelector('.mt-empty'); return e ? { state: e.dataset.state, text: e.innerText } : null; }")
    check(bool(card) and card["state"] == "close" and "About 6 more sessions can tell" in card["text"], f"{tag}: a short wait while comparing ({card})")
    errs = await page.evaluate("(n) => (M.errors ? M.errors.list : []).slice(n).filter((e) => !/^audio/.test(e.kind)).map((e) => e.kind + ': ' + e.msg).slice(-3)", n0)
    check(not errors and not errs, f"{tag}: no page or app errors ({errors[:3]}; {errs})")
    await ctx.close()

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for vp, sc in [("phone", "dark"), ("desktop", "light")]:
            await run(b, vp, sc)
        await b.close()
    save("mw.json", {"log": LOG})
    (OUT / "mw.log").write_text("\n".join(LOG))
    print(f"{len(LOG) - len(FAILS)} ok, {len(FAILS)} failed")
    for f in FAILS:
        print("FAIL", f)

asyncio.run(main())
