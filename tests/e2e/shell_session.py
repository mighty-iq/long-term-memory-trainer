"""Session runner end to end with the real engine, the fixture content and the demo exercise: answers through the UI,
feedback, the reproduce step after an error, Enter to continue, pause and resume, a save on every answer, a reload in
the middle (the interrupted session is offered once and continues), results with the delayed-retention headline, and
every trial screen fitting 390×844, 360×640 and 640×360 without scrolling.
Run: tools/with-browser.sh python3 tests/e2e/shell_session.py"""
import asyncio, json, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, open_page, save_json
from shell_common import install, trial, answer, reproduce, no_hscroll, fits, shot, Checks

WAIT = """() => { const R = M.app.runner && M.app.runner._R(); return (R && R.phase === 'trial' && document.querySelector('.trial')) || ['results', 'home'].includes(M.app.current()); }"""

async def boot(page, first=True):
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')")
    if first and await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    if await page.locator('.light-x').count():
        await page.click('.light-x')

async def stored(page):
    # the stored state joined from its parts (stored format 2: head + packed parts)
    return await page.evaluate("() => M.store.readFrom(localStorage)")

async def play(page, c, n_target, tag, wrong_every=4, seen=None, reload_at=None, pause_at=None):
    seen = seen if seen is not None else set()
    answered = 0
    for _ in range(n_target * 3):
        await page.wait_for_function(WAIT, timeout=10000)
        scr = await page.evaluate("M.app.current()")
        if scr != "session":
            return answered, scr
        t = await trial(page)
        combo = (t["ex"], t["fmt"])
        c.ok(await no_hscroll(page), f"{tag}: horizontal scroll on trial {combo}")
        c.ok(await fits(page), f"{tag}: trial {combo} needs a vertical scroll")
        if combo not in seen:
            seen.add(combo)
            await shot(page, f"session-{tag}-{t['ex']}-{t['fmt']}.png")
        right = t["fmt"] == "study" or (answered % wrong_every != wrong_every - 1)
        before = await stored(page)
        await answer(page, right)
        answered += 1
        if t["fmt"] == "study":
            await page.wait_for_function("id => { const R = M.app.runner._R(); return !R || !R.trial || R.trial.id !== id; }", arg=t["id"], timeout=5000)
        else:
            await page.wait_for_selector('.fb', timeout=5000)
            verdict = await page.evaluate("document.querySelector('.fb').className")
            if right:
                c.ok("fb-right" in verdict, f"{tag}: right answer shows {verdict}")
            else:
                c.ok("fb-wrong" in verdict or "fb-near" in verdict, f"{tag}: wrong answer shows {verdict}")
                c.ok(await page.locator('.repro').count() == 1, f"{tag}: reproduce step shown after an error")
                c.ok(await page.locator('.fb .fb-next').count() == 0, f"{tag}: no Next before the reproduce step is done")
                if combo + ("repro",) not in seen:
                    seen.add(combo + ("repro",))
                    await shot(page, f"session-{tag}-{t['ex']}-{t['fmt']}-repro.png")
                c.ok(await fits(page), f"{tag}: reproduce step for {combo} needs a vertical scroll")
                await reproduce(page, t)
                await page.wait_for_selector('.fb .fb-next', timeout=5000)
            if combo + ("fb",) not in seen and right:
                seen.add(combo + ("fb",))
                await shot(page, f"session-{tag}-{t['ex']}-{t['fmt']}-fb.png")
            c.ok(await fits(page), f"{tag}: feedback for {combo} needs a vertical scroll")
            await page.keyboard.press("Enter")  # Enter goes to the next item whatever has focus
        after = await stored(page)
        if after and before is not None:
            c.ok(len(after.get("log", [])) > len((before or {}).get("log", [])) or t["fmt"] == "study", f"{tag}: log saved after answer {answered}")
            runs = after.get("runs", {})
            c.ok(any(r.get("n", 0) >= 1 for r in runs.values()), f"{tag}: running session saved with its answer count")
        if pause_at and answered == pause_at:
            await page.wait_for_function(WAIT, timeout=10000)
            await page.click('.pause-btn')
            await page.wait_for_selector('.dlg.pause')
            c.ok(await page.evaluate("M.app.runner._R().clock.paused()"), f"{tag}: clock paused while the pause sheet is open")
            a1 = await page.evaluate("M.app.runner.activeMs()")
            await page.wait_for_timeout(700)
            a2 = await page.evaluate("M.app.runner.activeMs()")
            c.ok(a1 == a2, f"{tag}: active time does not run during a pause ({a1} vs {a2})")
            await shot(page, f"session-{tag}-paused.png")
            await page.click('#pause-resume')
            c.ok(not await page.evaluate("M.app.runner._R().clock.paused()"), f"{tag}: clock runs after resume")
        if reload_at and answered == reload_at:
            return answered, "reload"
        if answered >= n_target:
            return answered, "session"
    return answered, "session"

async def main():
    c = Checks("shell_session")
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx, page, errors = await open_page(b, vp="phone")
        await boot(page)
        await install(page)
        await page.evaluate("() => { M.store.setSettings({ minutes: 5 }); M.store.setProfile({ placement: { kana: true } }); M.app.go('home'); }")
        await page.click('#start')
        n1, where = await play(page, c, 30, "phone", pause_at=6, reload_at=14)
        c.ok(where == "reload", f"phone: reached the reload point (got {where} after {n1})")
        run_before = await page.evaluate("() => { const R = M.app.runner._R(); return { id: R.run.id, n: R.run.n }; }")
        await page.reload()
        await boot(page, first=False)
        await install(page)
        c.ok(await page.locator('.resume-card').count() == 1, "after a reload the interrupted session is offered on Home")
        await shot(page, "session-phone-interrupted-home.png")
        st = await stored(page)
        c.ok(run_before["id"] in st.get("runs", {}), "the interrupted run is still stored")
        await page.click('.resume-card .btn.primary')
        run_after = await page.evaluate("() => { const R = M.app.runner._R(); return { id: R.run.id, n: R.run.n }; }")
        c.ok(run_after == run_before, f"continue keeps the same run and its count ({run_before} → {run_after})")
        # the Stakes header (fix round 3): on every trial of a run, from the first stake answer to the last; the trials in
        # between say they have no confidence step; none outside the core; then the runner's own path (a restamp draws it)
        sh = await page.evaluate("""() => { const h = M.exStakes.header, run = { n: 0, of: 0 }, line = (el) => { const x = el.querySelector('.stk-ahead'); return x ? x.textContent : null; };
          const mk = () => { const d = document.createElement('div'); d.appendChild(M.ui.h('div.ex-top')); return d; };
          const a = mk(); h({ stake: true, stakeN: 2, stakeOf: 7 }, a, run, true);
          const b = mk(); h({}, b, run, true);
          const c = mk(); h({}, c, run, false);
          const d = mk(); h({ stake: true, stakeN: 7, stakeOf: 7 }, d, run, true);
          const e = mk(); h({}, e, run, true);
          return [line(a), line(b), line(c), line(d), line(e), run.of]; }""")
        c.ok(sh[0] and "2 of 7" in sh[0] and sh[0].endswith("answer, then say how sure you are"), f"stake trial: header with the confidence step ahead ({sh[0]!r})")
        c.ok(sh[1] and "2 of 7 so far" in sh[1] and "how sure" in sh[1], f"a trial between stake answers keeps the header and says it has no confidence step ({sh[1]!r})")
        c.ok(sh[2] is None, f"outside the core: no header ({sh[2]!r})")
        c.ok(sh[3] and "7 of 7" in sh[3] and sh[4] is None and sh[5] == 0, f"the run ends with its last stake answer ({sh[3]!r}, {sh[4]!r})")
        rh = await page.evaluate("""() => { const R = M.app.runner._R(), s = M.app.runner.step(), el = document.querySelector('#screen .trial');
          if (!R || !R.ctl || !el || el.classList.contains('is-prac') || (s && !s.core) || (R.trial && R.trial.stake)) return 'skip';
          R.stakeRun.n = 3; R.stakeRun.of = 7; R.ctl.host.restamp();
          const x = el.querySelector('.stk-ahead'), txt = x ? x.textContent : null; if (x) x.remove(); R.stakeRun.n = R.stakeRun.of = 0; return txt; }""")
        c.ok(rh == "skip" or (rh and "3 of 7 so far" in rh), f"the runner draws the header on a trial of a running Stakes block ({rh!r})")
        n2, where = await play(page, c, 8, "phone-cont")
        await page.wait_for_function(WAIT, timeout=10000)
        if await page.evaluate("M.app.current()") == "session":
            await page.click('.pause-btn')
            await page.click('#pause-end')
        await page.wait_for_selector('.results', timeout=8000)
        head = await page.inner_text('.res-head')
        c.ok(len(head) > 5, f"results headline present: {head!r}")
        await shot(page, "session-phone-results.png")
        st = await stored(page)
        c.ok(len(st["sessions"]) == 1 and st["sessions"][0]["n"] == n1 + n2, f"one session row with all answers ({st['sessions']} vs {n1 + n2})")
        c.ok(not st.get("runs"), "no running session left after the end")
        c.ok(await page.evaluate("sessionStorage.getItem('machi:run')") is None, "session mirror cleared at the end")
        await page.click('.res-back')
        await page.wait_for_selector('.home')
        await shot(page, "session-phone-home-after.png")
        c.ok(await page.locator('#tabs a[data-go="town"]').is_visible(), "the tabs appear after the first results")
        await page.click('#tabs a[data-go="town"]')
        await page.wait_for_selector('.townv')
        met = await page.inner_text('.ro[data-k="met"] .ro-num')
        c.ok(int(met) > 0, f"Town readout 'met' counts the items ({met})")
        errs = await page.evaluate("M.errors.list")
        c.ok(not errors and not errs, f"no console or app errors: {errors} {errs}")
        await ctx.close()
        # fit checks on the smallest portrait and a sideways phone, light and dark
        for vp, scheme in (("narrow", "dark"), ("sideways", "light"), ("desktop", "light")):
            ctx, page, errors = await open_page(b, vp=vp, scheme=scheme)
            await boot(page)
            await install(page)
            await page.evaluate("() => { M.store.setSettings({ minutes: 5 }); M.store.setProfile({ placement: { kana: true } }); }")
            await page.click('#start')
            await play(page, c, 16, f"{vp}-{scheme}", wrong_every=3)
            errs = await page.evaluate("M.errors.list")
            c.ok(not errors and not errs, f"{vp}: no console or app errors: {errors} {errs}")
            await ctx.close()
        await b.close()
    save_json("shell_session.json", {"fails": c.fails, "checks": c.n})
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
