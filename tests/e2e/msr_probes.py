"""Memory checks in the browser: each probe (N2 study + its next-day test, M1 learning + test, M2, F1, F2) from the intro
through its tutorial and scored blocks into the core, at 390x844, 640x360 and 1366x768 (light and dark): every screen
fits without scrolling, controls are 44 px or more, the ◇ button shows only in F1's watched block, nothing errors, and
state.probes holds a finished, scored run. Screenshots in out/msr-*.png. Run: tools/with-browser.sh python3 tests/e2e/msr_probes.py"""
import asyncio, sys
from playwright.async_api import async_playwright
from msr_common import open_app, setup, force, start, state, fits, overflow, small_targets, save, OUT

FAILS, LOG = [], []
def check(cond, msg):
    LOG.append(("ok " if cond else "FAIL ") + msg)
    if not cond:
        FAILS.append(msg)

async def answer(page, s, right=True):
    """One action on the visible probe screen. Returns a label."""
    step, cur, tcur = s.get("step"), s.get("cur") or {}, s.get("tcur") or {}
    if s.get("prac") is not None and await page.locator('.trial.is-prac .opt:not([aria-disabled="true"]), .trial.is-prac .pb-osn-b:not([disabled]), .trial.is-prac .pb-sd-b:not([disabled])').count():
        a = s["prac"]
        if await page.locator('.trial.is-prac .choice').count():
            await page.click(f'.trial.is-prac .opt[data-i="{a}"]')
        else:
            await page.click(f'.trial.is-prac [data-i="{a}"]:not([disabled])')
        return "prac"
    if tcur.get("phase") == "fill" or cur.get("phase") == "fill":
        c = tcur if tcur.get("phase") else cur
        await page.click(f'.trial .pb-sd-b[data-i="{c["ans"]}"]')
        return "fill"
    if tcur.get("phase") == "recall":
        await page.click(f'.trial .pb-cell[data-c="{tcur["cell"]}"]')
        return "prac-cell"
    if tcur.get("phase") == "study" or cur.get("phase") == "study" or (step == "n2-study") or (cur.get("kind") == "study"):
        await page.wait_for_timeout(120)
        return "wait"
    if s.get("cont") and not cur:
        await page.click('.trial [data-prac="continue"]:not([disabled])')
        return "continue"
    if step == "intro":
        await page.click('.trial [data-rate="3"]')
        return "rate"
    if s.get("go"):
        await page.click('.trial [data-act="go"]')
        return "go"
    if step == "n2-recall":
        await page.fill('.trial .rmj-input', cur["gloss"] if right else "zzq")
        await page.press('.trial .rmj-input', "Enter")
        return "type"
    if step in ("n2-recog", "m1-test", "m1-learn") and cur.get("answerIdx") is not None:
        i = cur["answerIdx"] if right else (cur["answerIdx"] + 1) % 4
        await page.click(f'.trial .opt[data-i="{i}"]')
        return "choice"
    if step == "m2-run" and cur.get("ans") is not None:
        await page.click(f'.trial .pb-osn-b[data-i="{cur["ans"] if right else (cur["ans"] + 1) % 3}"]')
        return "osn"
    if step in ("f1-base", "f1-pm") and cur.get("ans") is not None:
        if step == "f1-pm" and cur.get("cue"):
            await page.click('.cue-btn')
        await page.click(f'.trial .pb-sd-b[data-i="{cur["ans"]}"]')
        return "pair"
    if step == "f1-retro":
        await page.click(f'.trial .pb-gopt[data-i="{cur["answerIdx"]}"]')
        return "retro"
    if step == "f2-map" and cur.get("phase") == "recall":
        await page.click(f'.trial .pb-cell[data-c="{cur["cell"]}"]')
        return "cell"
    await page.wait_for_timeout(80)
    return "wait"

async def run_probe(browser, p, vp, scheme, part="main", shots=True):
    ctx, page, errors = await open_app(browser, vp, scheme)
    await setup(page, fast=True)
    tag = f"{p}-{part}-{vp}-{scheme}"
    if part != "main":
        # a finished study run 24 h (or 7 days) ago, then the delayed part
        hours = 24 if part == "t1" else 170
        await page.evaluate("""([p, h]) => { const st = M.store.state, now = Date.now(), at = now - h * 3600000;
          const r = M.probes.begin(st, p, at, new Date().getTimezoneOffset(), { ph: 'runin', k: 0 }, M.content);
          r.parts.main = { st: at, done: at + 60000, sc: {} }; if (h > 100) r.parts.t1 = { missed: now - 50 * 3600000 }; M.store.save('t'); return r.n; }""", [p, hours])
        n = await page.evaluate("p => M.probes.recs(M.store.state, p).slice(-1)[0].n", p)
        await force(page, p, part=part, tut=False, n=n)
    else:
        await force(page, p)
    await start(page, minutes=10)
    seen, steps, guard = set(), [], 0
    while guard < 900:
        guard += 1
        s = await state(page)
        if s.get("scr") != "session" or s.get("none"):
            break
        if s.get("loading"):
            await page.wait_for_timeout(100)
            continue
        if s.get("ex") != "probe":
            break
        key = (s.get("step"), s.get("tut"), (s.get("cur") or {}).get("phase"), (s.get("tcur") or {}).get("phase"))
        if key not in seen:
            seen.add(key)
            ok = await fits(page)
            check(ok, f"{tag}: {key} fits ({'' if ok else await overflow(page)})")
            st = await small_targets(page)
            check(not st, f"{tag}: {key} targets >= 44 px {st}")
            check(s.get("cueBtn") == (s.get("step") == "f1-pm"), f"{tag}: {key} cue button only in the watched block")
            if shots:
                await page.screenshot(path=str(OUT / f"msr-{tag}-{s.get('step')}{'-tut' if s.get('tut') else ''}.png"))
        a = await answer(page, s)
        steps.append(a)
        await page.wait_for_timeout(30)
    s = await state(page)
    check(s.get("scr") == "session" and s.get("ex") != "probe", f"{tag}: the session moves on to training after the check (ex {s.get('ex')})")
    rec = await page.evaluate("p => { const r = M.probes.recs(M.store.state, p).slice(-1)[0]; return r ? JSON.parse(JSON.stringify(r)) : null; }", p)
    check(rec is not None and rec["parts"].get(part, {}).get("done"), f"{tag}: the run's part is done")
    if rec:
        x = rec["parts"].get(part, {})
        if p == "n2" and part == "main": check(x.get("sc", {}).get("shown") == 36, f"{tag}: 36 study cards")
        if p == "n2" and part != "main": check(x.get("recall", {}).get("acc") == 1 and x.get("recog", {}).get("acc") == 1, f"{tag}: right answers score 100% {x.get('recall')} {x.get('recog')}")
        if p == "m1" and part == "main": check(x.get("sc", {}).get("trials", 0) >= 6, f"{tag}: learning trials {x.get('sc')}")
        if p == "m1" and part == "t1": check(x.get("sc", {}).get("acc") == 1, f"{tag}: test {x.get('sc')}")
        if p == "m2": check(x.get("sc", {}).get("ldi") == 1 and x.get("sc", {}).get("n") == 60, f"{tag}: perfect responder LDI 1 {x.get('sc', {}).get('ldi')}")
        if p == "f1": check(x.get("sc", {}).get("hit") == 1 and x.get("sc", {}).get("fa") == 0 and x.get("sc", {}).get("retro") == 1, f"{tag}: cues hit, no false alarms {x.get('sc')}")
        if p == "f2": check(x.get("sc", {}).get("err") == 0 and x.get("sc", {}).get("n") == 16, f"{tag}: every object in its cell {x.get('sc')}")
        check(rec.get("exp", {}).get(part) == 3, f"{tag}: expectation rating stored")
    log = await page.evaluate("() => M.store.state.log.filter(e => e.ex === 'probe').map(e => [e.fmt, e.ns || 0])")
    check(all(f == "study" or n == 1 for f, n in log), f"{tag}: probe steps are never scored in the session ({len(log)} log entries)")
    check(not errors, f"{tag}: no page errors {errors[:3]}")
    save(f"msr-probe-{tag}.json", {"steps": steps, "rec": rec})
    await ctx.close()

async def main():
    only = sys.argv[1:] or None
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        plan = [("phone", "light"), ("sideways", "dark"), ("desktop", "light")]
        for p in ["n2", "m1", "m2", "f1", "f2"]:
            if only and p not in only:
                continue
            for vp, sc in plan:
                await run_probe(b, p, vp, sc)
        if not only or "n2" in only:
            await run_probe(b, "n2", "phone", "dark", part="t1")
            await run_probe(b, "n2", "narrow", "light", part="t7")
        if not only or "m1" in only:
            await run_probe(b, "m1", "sideways", "light", part="t1")
        await b.close()
    (OUT / "msr-probes.log").write_text("\n".join(LOG))
    print(f"{len(LOG) - len(FAILS)} ok, {len(FAILS)} failed")
    for f in FAILS[:30]:
        print("FAIL", f)
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
