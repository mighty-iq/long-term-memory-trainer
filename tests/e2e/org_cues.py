"""Cues in the browser. A review session plants a focal cue with one card (never in the warm start); the ◇ button stays in
the session bar on every evaluable trial; a missed cue during practice brings a short reminder, a tap lands in the log
(cueTap); after practice the intention goes silent (no reminders, never announced again) and hits are scored. Then the
weekly planting: the Home panel offers it, the Cues screen lets the player swap a word, plants three cues with matched
controls, the next session asks cue → word retrievals (scored choice with the when–then sentence in the verdict), and the
pop log logs a planted word and a typed one (verified). Layouts fit 390x844, 360x640, 640x360 and 1366x768, light and dark.
Run: tools/with-browser.sh python3 tests/e2e/org_cues.py [desktop|phone|narrow|sideways ...]"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from org_common import open_app, setup, start, trial, fits, overflow, small_targets
import ex_common as X

RUNS = [("phone", "light"), ("sideways", "dark"), ("narrow", "light"), ("desktop", "dark")]
READY = """() => { if (M.app.current() !== 'session') return true; const R = M.app.runner._R(); if (!R) return true;
  return !R.loading && ((R.phase === 'trial' && !!document.querySelector('.trial *')) || (R.phase === 'feedback' && !!document.querySelector('.fb .fb-next')) || (R.phase === 'repro' && !!document.querySelector('.repro'))); }"""

async def session(page, c, tag, vp, scheme, plan, maxn=160):
    """Plays one session; plan(t) → 'tap' | None for cue-bearing trials. Returns what happened."""
    seen = {"plant": 0, "remind": 0, "link": 0, "cue": 0, "btn": 0, "eval": 0, "taps": 0, "linkOk": 0}
    first_plant, done_ids = None, set()
    for k in range(maxn):
        try:
            await page.wait_for_function(READY, timeout=15000)
        except Exception:
            c.ok(False, f"{tag}: the session stalled at {await trial(page)} {await X.state(page)}")
            await page.screenshot(path=str(OUT / f"org-cue-{vp}-{scheme}-stall.png"))
            break
        t = await trial(page)
        if t.get("scr") != "session":
            break
        if t["phase"] == "trial" and t["ex"] == "cue":
            step = t["step"]
            seen[step] += 1
            c.ok(await fits(page), f"{tag}: the cue {step} card fits {await overflow(page)}")
            c.ok(not await small_targets(page), f"{tag}: cue {step} controls ≥ 44 px {await small_targets(page)}")
            if step == "plant":
                first_plant = t["n"]
                c.ok(await page.evaluate("() => M.app.runner._R().trial.phase !== 'warm'"), f"{tag}: the plant card is not in the warm start")
                await page.screenshot(path=str(OUT / f"org-cue-{vp}-{scheme}-plant.png"))
                await page.click('[data-act="cue-go"]')
            elif step == "remind":
                await page.screenshot(path=str(OUT / f"org-cue-{vp}-{scheme}-remind.png"))
                await page.click('[data-act="cue-ok"]')
            else:
                if seen["link"] == 1:
                    await page.screenshot(path=str(OUT / f"org-cue-{vp}-{scheme}-link.png"))
                await page.click(f'.trial .opt[data-i="{t["answerIdx"]}"]')
                await page.wait_for_selector('.fb .fb-next')
                fb = await page.evaluate("() => document.querySelector('.fb').textContent")
                c.ok("I think of" in fb, f"{tag}: the link verdict repeats the when–then sentence ({fb[:80]})")
                c.ok(await fits(page), f"{tag}: the link verdict fits {await overflow(page)}")
                seen["linkOk"] += 1
                await page.click('.fb .fb-next')
            continue
        if t["phase"] == "trial" and t["id"] not in done_ids and not await page.locator('.trial.is-prac').count():
            done_ids.add(t["id"])
            ev = await page.evaluate("() => { const t = M.app.runner._R().trial; return M.cues.evaluable(t) && !!M.cues.activeIntent(M.store.state); }")
            btn = await page.locator('.cue-btn:not([hidden])').count()
            if ev:
                seen["eval"] += 1
                if btn: seen["btn"] += 1
            if t["cue"]:
                seen["cue"] += 1
                seen.setdefault("cueIds", []).append(t["id"])
                if plan(seen) == "tap" and btn:
                    await page.click('.cue-btn')
                    seen["taps"] += 1
        s = await X.state(page)
        await X.act(page, s, right=True)
    # end the run here (results), so the next step starts from a clean Home
    await page.evaluate("() => { if (M.app.runner.running()) M.app.runner.finish(true); }")
    await page.wait_for_function("() => M.app.current() === 'results'", timeout=15000)
    seen["ids"] = await page.evaluate("ids => ids.map(id => { const e = M.store.state.log.find(x => x.id === id); return e ? [id, !!e.cueTap] : [id, null]; })", seen.get("cueIds", []))
    return seen, first_plant

async def run(b, c, vp, scheme, full):
    tag = f"{vp}/{scheme}"
    ctx, page, errors = await open_app(b, vp=vp, scheme=scheme)
    await setup(page, words=150, stage=2, lastDays=40, flags=["ex:rule"], settings={"minutes": 20})
    await page.evaluate("() => { delete M.plan.inlines.stakes; M.cues.params.pracN = 3; }")
    await start(page, mode="free", pick="review")
    # practice: miss the first cue, tap the others
    seen, at = await session(page, c, tag, vp, scheme, lambda s: "tap" if s["cue"] > 1 else None)
    it = await page.evaluate("() => M.cues.intents(M.store.state)[0] || null")
    print("  " + tag + ": cue trials (id, tapped in log): " + str(seen.get("ids"))[:400], "intention:", {k: it.get(k) for k in ("feat", "ph", "prac", "hits", "miss", "late", "fa", "cueN", "offN")} if it else None)
    c.ok(seen["plant"] == 1, f"{tag}: one plant card ({seen})")
    c.ok(it and it["kind"] in ("comp", "mark"), f"{tag}: an intention was planted ({it and it['feat']})")
    c.ok(seen["eval"] > 0 and seen["btn"] == seen["eval"], f"{tag}: ◇ shows on every evaluable trial once planted ({seen['btn']} of {seen['eval']})")
    if seen["cue"] >= 1:
        c.ok(seen["remind"] >= 1, f"{tag}: a missed practice cue brings a reminder ({seen})")
    if seen["taps"]:
        tapped = await page.evaluate("() => M.store.state.log.filter(e => e.cueTap).length")
        c.ok(tapped >= seen["taps"], f"{tag}: taps reach the log as cueTap ({tapped} of {seen['taps']})")
    if full and seen["cue"] >= 4:
        c.ok(it["ph"] == "silent" and it["prac"] == 3, f"{tag}: silent after three practised encounters ({it['ph']}, prac {it['prac']})")
        c.ok(it["hits"] >= 1, f"{tag}: hits are scored in the silent phase ({it['hits']})")
    # a later session: never announced again
    if full:
        await page.evaluate("() => { window.__machiShift(86400000); M.app.go('home'); }")
        await start(page, mode="free", pick="review")
        seen2, _ = await session(page, c, tag + " day 2", vp, scheme, lambda s: None, maxn=60)
        c.ok(seen2["plant"] == 0 and seen2["remind"] == 0, f"{tag}: no card and no reminder once silent ({seen2})")
    # weekly planting from the Home panel
    await page.evaluate("() => M.app.go('home')")
    await page.wait_for_selector('[data-panel="cues"]')
    c.ok(await page.locator('[data-panel="cues"] a[data-go="cues"]').count() == 1, f"{tag}: the Home panel offers this week's cues")
    await page.click('[data-panel="cues"] a[data-go="cues"]')
    await page.wait_for_selector('.cu-page [data-act="plant"]')
    await page.screenshot(path=str(OUT / f"org-cue-{vp}-{scheme}-screen.png"), full_page=True)
    first = page.locator('.cu-item >> nth=0')
    before = await first.locator('.cu-sent').text_content()
    if await first.locator('.cu-words .btn').count() > 1:
        await first.locator('.cu-words .btn >> nth=1').click()
        after = await first.locator('.cu-sent').text_content()
        c.ok(before != after, f"{tag}: choosing another word rewrites the sentence")
    await page.click('[data-act="plant"]')
    await page.wait_for_function("() => M.app.current() === 'home'")
    wk = await page.evaluate("() => M.cues.weekRec(M.store.state, Date.now(), new Date().getTimezoneOffset())")
    c.ok(wk and len(wk["cues"]) == 3 and len(wk["ctrl"]) == 3, f"{tag}: three cues planted with three controls ({wk and wk['cues']})")
    # v1.1: Today shows at most three cards, a planted week's list after the cards that ask for something; the panel
    # itself is read through the panel API
    pt = await page.evaluate("() => { const s = M.app.home.renderPanels(M.app.home.ctx(), { only: ['cues'] }); return s ? s.textContent : ''; }")
    c.ok("This week" in pt, f"{tag}: the Home panel lists this week's cues")
    c.ok(await page.locator('.today .home-panels:not(.today-note) > .hpanel').count() <= 3, f"{tag}: Today shows at most three cards")
    # pop log: a planted word, then a typed one
    await page.click('[data-act="pop"]')
    await page.click(f'[data-panel="pops"] .cu-pop-row [data-w="{wk["cues"][0]["w"]}"]')
    msg = await page.locator('[data-panel="pops"] .cu-pop-msg').text_content()
    c.ok("Logged" in msg, f"{tag}: the pop is logged ({msg})")
    await page.click('[data-act="pop"]')
    await page.click('[data-act="pop-other"]')
    await page.fill('[data-panel="pops"] .rmj-input', 'mizu')
    await page.press('[data-panel="pops"] .rmj-input', 'Enter')
    pops = await page.evaluate("() => M.cues.pops(M.store.state, 0)")
    c.ok(len(pops) == 2 and pops[0]["pl"] == 1 and pops[1]["w"], f"{tag}: planted and typed pops recorded ({pops})")
    c.ok(await page.evaluate("() => M.cues.popCount(M.store.state, 0)") == 2, f"{tag}: popCount")
    await page.screenshot(path=str(OUT / f"org-cue-{vp}-{scheme}-home.png"), full_page=True)
    # the next session asks cue → word retrievals
    await page.evaluate("() => { M.cues.params.pracN = 3; }")
    await start(page, mode="free", pick="review")
    seen3, _ = await session(page, c, tag + " links", vp, scheme, lambda s: "tap", maxn=60 if full else 30)
    c.ok(1 <= seen3["link"] <= 2, f"{tag}: one or two cue → word retrievals in a session ({seen3['link']})")
    c.ok(not errors, f"{tag}: no console errors {errors[:3]}")
    await ctx.close()

async def main(vps):
    c = Checks("org_cues")
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vp, scheme in RUNS:
            if vps and vp not in vps:
                continue
            await run(b, c, vp, scheme, vp == "phone")
        await b.close()
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main(sys.argv[1:])))
