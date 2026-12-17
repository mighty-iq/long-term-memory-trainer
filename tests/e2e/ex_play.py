"""Exercises end to end on the built single file: a fresh profile plays the onboarding (beginner path: three taps,
first kana within 30 s; hiragana-reader path: three taps and the 60-second kana gate) and then a full 5-minute session
to the results screen through the page's own controls, at 360×640, 640×360, 390×844 and 1366×768, plus a desktop run
by keyboard only. Checks: no screen needs a scroll at 360×640 or 640×360 (trials, practice rounds, reproduce steps,
feedback), no console or app errors, every wrong answer brings the reproduce step before Next, the first results
sheet carries the Chimera invite. Practice time (the active clock and Date.now) advances 1.5 s per step, so a
5-minute session runs in about a minute.
Screenshots of each trial type per run go to out/ex-*.png.
Run: tools/with-browser.sh python3 tests/e2e/ex_play.py [viewport ...] [beginner|reader] [kb]"""
import asyncio, sys, time, pathlib, re
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from ex_common import state, act, fits, overflow, save, focused, open_app, advance

SMALL = ("narrow", "sideways")
STEP_MS = 1500

async def boot(page, kb=False):
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')")
    if await page.locator('#welcome-go').count():
        if kb:
            await kb_focus(page, '#welcome-go')
            await page.keyboard.press("Enter")
        else:
            await page.click('#welcome-go')
    if await page.locator('.light-x').count():
        await page.click('.light-x')

async def kb_focus(page, sel, tabs=40):
    for _ in range(tabs):
        if await page.evaluate("s => { const a = document.activeElement; return !!a && a.matches(s); }", sel):
            return True
        await page.keyboard.press("Tab")
    return False

def label(s):
    if s.get("pracEnd"):
        return "prac-end"
    if s.get("prac"):
        return "prac-" + s["prac"]["key"]
    if s.get("ex") == "meet":
        return "meet-" + ((s.get("meet") or {}).get("step") or "x")
    lay = "sounds" if s.get("aopts") else "letters" if s.get("letters") else (s.get("fmt") or "")
    return f"{s.get('ex')}-{s.get('facet')}-{lay}" + (f"-{s['dir']}" if s.get("dir") else "")

async def onboard(page, c, tag, path, kb):
    t0 = time.monotonic()
    if kb:
        c.ok(await kb_focus(page, '#start'), f"{tag}: Start reachable by Tab")
        await page.keyboard.press("Enter")
    else:
        await page.click('#start')
    await page.wait_for_selector('.plc')
    picks = [0, 0, 0] if path == "beginner" else [2, 0, 1]
    for q, i in enumerate(picks):
        await page.wait_for_function("q => M.exPlacement._step === 'q' + q", arg=q)
        if q == 0:
            await page.screenshot(path=str(OUT / f"ex-{tag}-placement.png"))
            if tag.split("-")[0] in SMALL:
                c.ok(await fits(page), f"{tag}: placement needs a scroll {await overflow(page)}")
        if kb:
            await page.keyboard.press(str(i + 1))
        else:
            await page.click(f'.plc .opt[data-i="{i}"]')
    if path == "reader":
        await page.wait_for_function("() => (M.exPlacement._step === 'gate-intro')")
        await page.screenshot(path=str(OUT / f"ex-{tag}-gate-intro.png"))
        if kb:
            await page.keyboard.press("Enter")
        else:
            await page.click('[data-act="gate"]')
        n = 0
        while True:
            g = await page.evaluate("M.exGate.current()")
            if not g:
                break
            if n == 1:
                await page.screenshot(path=str(OUT / f"ex-{tag}-gate.png"))
                if tag.split("-")[0] in SMALL:
                    c.ok(await fits(page), f"{tag}: gate needs a scroll {await overflow(page)}")
            if kb:
                await page.keyboard.press(str(g["answerIdx"] + 1))
            else:
                await page.click(f'.gate .opt[data-i="{g["answerIdx"]}"]')
            n += 1
            await page.wait_for_function("i => { const g = M.exGate.current(); return !g || g.i !== i; }", arg=g["i"])
        await page.wait_for_function("() => (M.exPlacement._step === 'result')")
        await page.screenshot(path=str(OUT / f"ex-{tag}-gate-result.png"))
        pl = await page.evaluate("({ stage: M.store.state.profile.stage, pl: M.store.state.profile.placement })")
        c.ok(pl["stage"] == 1 and pl["pl"]["gate"]["h"]["ok"] == 12, f"{tag}: a perfect gate sets stage 1 ({pl})")
        if kb:
            await page.keyboard.press("Enter")
        else:
            await page.click('[data-act="start"]')
    await page.wait_for_function("() => { const R = M.app.runner && M.app.runner._R(); return !!(R && R.trial && document.querySelector('.trial')); }", timeout=10000)
    s = await state(page)
    dt = time.monotonic() - t0
    if path == "beginner":
        c.ok(s["ex"] == "kana" and s["fmt"] == "study", f"{tag}: a beginner's first trial is a new kana ({s['ex']}/{s['fmt']})")
        c.ok(dt < 30, f"{tag}: first kana within 30 s of Start ({dt:.1f} s)")
        st = await page.evaluate("M.store.state.profile")
        c.ok(st["stage"] == 0 and st["placement"].get("kana") is False, f"{tag}: beginner placement stage 0 ({st['stage']}, {st['placement']})")
    else:
        c.ok(s["ex"] in ("meet", "kana"), f"{tag}: reader starts on a word or katakana ({s['ex']}/{s['fmt']})")

async def play(page, c, tag, kb=False, wrong_every=5, max_steps=900):
    small = tag.split("-")[0] in SMALL
    shots, steps, scored, wrongs, kinds = set(), 0, 0, 0, {}
    last_id, pending_wrong = None, False
    while steps < max_steps:
        await page.wait_for_function("""() => { const sc = M.app.current(); if (sc !== 'session') return true;
            const R = M.app.runner._R(); if (!R) return true;
            return (R.phase === 'trial' && document.querySelector('.trial')) || (R.phase === 'feedback' && document.querySelector('.fb .fb-next'))
              || (R.phase === 'repro' && document.querySelector('.repro')); }""", timeout=10000)
        s = await state(page)
        if s["scr"] != "session":
            break
        lab = label(s) if s.get("phase") == "trial" else s.get("phase")
        if small and not await fits(page):
            c.ok(False, f"{tag}: {lab} needs a scroll {await overflow(page)}")
        if lab not in shots and s.get("phase") in ("trial", "repro"):
            shots.add(lab)
            await page.screenshot(path=str(OUT / f"ex-{tag}-{lab}.png"))
        scored_trial = s.get("phase") == "trial" and not s.get("prac") and not s.get("pracEnd") and s.get("fmt") != "study" and not await page.locator('.trial.is-prac').count()
        right = True
        if scored_trial:
            scored += 1
            right = (scored % wrong_every) != 0
            kinds[lab] = kinds.get(lab, 0) + 1
        if s.get("phase") == "trial" and s.get("ex") == "meet" and (s.get("meet") or {}).get("step") == "guess":
            right = (steps % 3) != 0  # guesses go both ways; never judged
        done = await act(page, s, right=right, kb=kb)
        steps += 1
        if scored_trial and not right:
            wrongs += 1
            await page.wait_for_selector('.fb', timeout=5000)
            vcls = await page.evaluate("document.querySelector('.fb').className")
            c.ok("fb-wrong" in vcls or "fb-near" in vcls, f"{tag}: a wrong answer shows {vcls} ({lab})")
            c.ok(await page.locator('.repro').count() == 1, f"{tag}: the reproduce step follows a wrong answer ({lab})")
            c.ok(await page.locator('.fb .fb-next').count() == 0, f"{tag}: no Next before the reproduce step ({lab})")
            rlab = "repro-" + lab
            if rlab not in shots:
                shots.add(rlab)
                await page.screenshot(path=str(OUT / f"ex-{tag}-{rlab}.png"))
            if small and not await fits(page):
                c.ok(False, f"{tag}: reproduce step for {lab} needs a scroll {await overflow(page)}")
        elif scored_trial and right:
            await page.wait_for_selector('.fb', timeout=5000)
            vcls = await page.evaluate("document.querySelector('.fb').className")
            c.ok("fb-right" in vcls, f"{tag}: a right answer shows {vcls} ({lab}: {s.get('answer')!r})")
            if small and not await fits(page):
                c.ok(False, f"{tag}: feedback for {lab} needs a scroll {await overflow(page)}")
        if done in ("wait", "none", "repro-none"):
            await page.wait_for_timeout(100)
        await advance(page, STEP_MS)
    return {"steps": steps, "scored": scored, "wrongs": wrongs, "kinds": kinds, "shots": sorted(shots)}

async def run(b, c, vp, path, kb=False):
    tag = f"{vp}-{path}" + ("-kb" if kb else "")
    ctx, page, errors = await open_app(b, vp=vp)
    await boot(page, kb)
    await page.evaluate("M.store.setSettings({ minutes: 5 })")
    await page.evaluate("() => { if (M.plan) M.plan.create = null; }")  # these runs test the core session alone; the plan, Stakes and the segments have their own runs
    await onboard(page, c, tag, path, kb)
    r = await play(page, c, tag, kb=kb)
    c.ok(await page.evaluate("M.app.current()") == "results", f"{tag}: the session reached the results screen ({r['steps']} steps)")
    await page.wait_for_selector('.results')
    await page.screenshot(path=str(OUT / f"ex-{tag}-results.png"), full_page=True)
    inv = await page.locator('.ex-first a[href="https://discord.gg/chmr"]').count()
    c.ok(inv == 1, f"{tag}: the first results sheet carries the Chimera invite")
    st = await page.evaluate("() => ({ sessions: M.store.state.sessions.length, meet: Object.keys(M.store.state.game).filter(k => k.indexOf('meet:') === 0).length, items: Object.keys(M.store.state.items).length, flags: Object.keys(M.store.state.flags) })")
    c.ok(st["sessions"] == 1 and st["items"] > 3, f"{tag}: one session saved with its items ({st})")
    errs = await page.evaluate("M.errors.list")
    c.ok(not errors and not errs, f"{tag}: no console or app errors: {errors[:3]} {errs[:3]}")
    r.update({"tag": tag, "state": st})
    await ctx.close()
    return r

async def main():
    args = [a for a in sys.argv[1:]]
    vps = [a for a in args if a in ("narrow", "sideways", "phone", "desktop")] or ["narrow", "sideways", "phone", "desktop"]
    paths = [a for a in args if a in ("beginner", "reader")] or ["beginner", "reader"]
    kb_only = "kb" in args
    c = Checks("ex_play")
    report = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        if not kb_only:
            for vp in vps:
                for path in paths:
                    report.append(await run(b, c, vp, path))
        if kb_only or (not args):
            for path in paths:
                report.append(await run(b, c, "desktop", path, kb=True))
        await b.close()
    save("ex_play.json", {"fails": c.fails, "checks": c.n, "runs": report})
    for r in report:
        print(r["tag"], "steps", r["steps"], "scored", r["scored"], "wrong", r["wrongs"], "kinds", r["kinds"])
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
