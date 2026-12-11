"""Runner blocks and game hooks (CONTRACTS-3 §3) with a stub game layer: the bar line reads 'Step n of m · x min left';
M.game.snapshot/tier/commit run on every scored answer; M.juice.verdict only on right answers (on the right option,
after paint), never on a miss or an IDK; a block ends after 10 scored answers in a core step or at a plan-step change,
and M.juice.blockEnd runs only for blocks with >= 4 scored answers, with the active clock paused ('wrap') until it
resolves; Calm mode gets no wraps and is quiet; M.juice.reset at session start. Also: a wrap that never resolves ends
after the safety cap; a pause during a wrap holds the next trial until Resume.
Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/shell_blocks.py"""
import asyncio, sys
from playwright.async_api import async_playwright
from ex_common import open_app as _open, state, act, save
from lib import OUT

FAILS, LOG = [], []
def check(cond, msg):
    LOG.append(("ok " if cond else "FAIL ") + msg)
    if not cond:
        FAILS.append(msg)

STUB = """() => {
  window.__g = { snap: 0, tier: 0, commit: 0, verdicts: [], wraps: [], resets: 0, quiet: [], pausedInWrap: [], hold: 0 };
  M.game = { snapshot: (t) => { __g.snap++; return { k: t.key }; }, tier: (t, r) => { __g.tier++; return r.correct ? 1 : 0; }, commit: (t, r) => { __g.commit++; return r.correct ? 2 : 0; } };
  M.juice = {
    reset: () => { __g.resets++; }, quiet: (q) => { __g.quiet.push(q); },
    verdict: (p) => { __g.verdicts.push({ correct: p.res.correct, idk: !!p.res.idk, right: !!(p.el && p.el.classList.contains('is-right')), tier: p.tier }); },
    blockEnd: (el, sum) => { const R = M.app.runner._R(); __g.pausedInWrap.push(R.clock.paused()); __g.wraps.push(sum);
      el.appendChild(document.createTextNode('wrap ' + sum.scored));
      return __g.hold ? new Promise(() => {}) : new Promise((res) => setTimeout(res, 250)); }
  };
}"""

async def open_app(browser, vp, scheme):
    ctx, page, errors = await _open(browser, vp, scheme)
    await page.wait_for_selector('#start')
    if await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    return ctx, page, errors

async def beginner_session(page):
    await page.evaluate(STUB)
    await page.click('#start')
    await page.wait_for_selector('.plc')
    for i in range(3):
        await page.click('.plc .opt[data-i="0"]')
        await page.wait_for_function("q => M.app.current() !== 'placement' || M.exPlacement._step !== q", arg=f"q{i}")
    await page.wait_for_function("() => M.app.current() === 'session'")

async def drive(page, steps, wrong_every=0, idk_every=0, stop=None):
    """Play the session through its own controls; every wrong_every-th scored answer wrong, every idk_every-th an IDK."""
    k = 0
    for _ in range(steps):
        s = await state(page)
        if s.get("scr") != "session":
            return "ended"
        if stop and await page.evaluate(stop):
            return "stop"
        intro = await page.locator('.trial.is-prac').count()
        scored = s.get("phase") == "trial" and not s.get("prac") and not s.get("pracEnd") and s.get("fmt") != "study" and not intro and s.get("ex") not in ("meet",)
        if scored:
            k += 1
            if idk_every and k % idk_every == 0 and await page.locator('.trial [data-act="idk"]:visible').count():
                await page.click('.trial [data-act="idk"]')
                await page.wait_for_timeout(120)
                continue
            await act(page, s, right=not (wrong_every and k % wrong_every == 0))
        else:
            await act(page, s)
        await page.wait_for_timeout(90)
    return "steps"

async def main_run(browser, vp, scheme):
    tag = f"{vp}-{scheme}"
    ctx, page, errors = await open_app(browser, vp, scheme)
    await beginner_session(page)
    await page.evaluate("() => { window.__g.hold = 1; }")  # the first wrap never resolves: the cap must end it
    label = await page.inner_text('.scount')
    check("min left" in label, f"{tag}: bar line names the minutes left ({label!r})")
    res = await drive(page, 160, wrong_every=5, idk_every=7, stop="() => { const R = M.app.runner._R(); return !!R && R.phase === 'wrap'; }")
    check(res == "stop", f"{tag}: a block ended in a wrap ({res})")
    if res == "stop":
        await page.screenshot(path=str(OUT / f"blocks-wrap-{tag}.png"))
        g = await page.evaluate("() => window.__g")
        check(all(g["pausedInWrap"]), f"{tag}: the active clock is paused during the wrap")
        await page.click('.pause-btn')
        await page.wait_for_timeout(13000)
        held = await page.evaluate("() => { const R = M.app.runner._R(); return { phase: R.phase, trial: !!R.trial, paused: !!R.paused }; }")
        check(held["paused"] and not held["trial"], f"{tag}: paused during the wrap: no trial until Resume {held}")
        await page.click('#pause-resume')
        await page.wait_for_function("() => { const R = M.app.runner._R(); return R && R.phase === 'trial' && !!R.trial; }", timeout=5000)
        check(True, f"{tag}: Resume shows the next trial after the capped wrap")
    await page.evaluate("() => { window.__g.hold = 0; }")
    await drive(page, 90, wrong_every=5, idk_every=7)
    g = await page.evaluate("() => window.__g")
    check(g["resets"] == 1, f"{tag}: juice.reset once at session start ({g['resets']})")
    check(g["snap"] >= 10 and g["snap"] == g["tier"] == g["commit"], f"{tag}: snapshot, tier and commit on every scored answer ({g['snap']}, {g['tier']}, {g['commit']})")
    check(len(g["verdicts"]) >= 4 and all(v["correct"] and not v["idk"] for v in g["verdicts"]), f"{tag}: verdict only on right answers ({len(g['verdicts'])})")
    check(all(v["right"] for v in g["verdicts"]), f"{tag}: verdict gets the right option, already marked")
    for w in g["wraps"]:
        check(4 <= w["scored"] <= 10 and len(w["keys"]) == w["scored"] and sum(w["tiers"]) == w["scored"], f"{tag}: wrap summary {w['scored']} scored, tiers {w['tiers']}, points {w['points']}, seg {w['seg']}")
    check(all(g["pausedInWrap"]), f"{tag}: the clock was paused in every wrap")
    log = await page.evaluate("() => M.store.state.log.filter(e => e.idk).length")
    check(log >= 1, f"{tag}: IDK answers are in the log with idk: 1 ({log})")
    check(not [e for e in errors if "favicon" not in e], f"{tag}: no page errors {errors[:2]}")
    await ctx.close()

async def calm_run(browser, vp, scheme):
    tag = f"{vp}-{scheme}-calm"
    ctx, page, errors = await open_app(browser, vp, scheme)
    await beginner_session(page)
    # end this first session, then play Calm
    await drive(page, 60)
    await page.evaluate("() => { if (M.app.runner.running()) M.app.runner.finish(true); }")
    await page.wait_for_function("() => M.app.current() === 'results'")
    await page.evaluate(STUB)
    await page.evaluate("() => M.app.runner.start({ mode: 'calm', minutes: 5 })")
    await page.wait_for_function("() => M.app.current() === 'session'")
    await drive(page, 60)
    g = await page.evaluate("() => window.__g")
    check(not g["wraps"], f"{tag}: no wraps in Calm ({len(g['wraps'])})")
    check(g["quiet"][:1] == [True], f"{tag}: juice.quiet(true) in Calm ({g['quiet'][:3]})")
    check(not [e for e in errors if "favicon" not in e], f"{tag}: no page errors {errors[:2]}")
    await ctx.close()

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        try:
            await main_run(browser, "phone", "dark")
            await calm_run(browser, "desktop", "light")
        finally:
            print("\n".join(LOG))
        await browser.close()
    save("shell_blocks.json", LOG)
    print(f"{len(LOG) - len(FAILS)}/{len(FAILS)}")
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
