"""Sparks in the browser: questions only about stories read to their end before and words met before, the one-line reason on
the very first spark only, answer → "how sure?" → verdict with the line or scene it came from, a miss keeps the question in
view with the right answer marked (no re-entry step), confidence reaches the log, keyboard-only play (number keys, Enter),
the first-ask bookkeeping in the store, and no scroll on any scored layout at 1366x768, 390x844, 360x640 and 640x360,
light and dark. Run: tools/with-browser.sh python3 tests/e2e/org_sparks.py [desktop|phone|narrow|sideways ...]"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from org_common import open_app, setup, start, trial, fits, overflow, wait_trial, small_targets

RUNS = [("desktop", "dark"), ("phone", "light"), ("narrow", "dark"), ("sideways", "light")]
READ = ["st:01-01", "st:02-01", "st:03-01", "st:04-01"]

async def run(b, c, vp, scheme):
    tag = f"{vp}/{scheme}"
    kb = vp == "desktop"
    ctx, page, errors = await open_app(b, vp=vp, scheme=scheme)
    # 60 words met through First meeting (scene questions), four stories read to the end, one started and left
    await setup(page, words=60, stage=2, meet=True, read=READ)
    await page.evaluate("""() => { const st = M.content.stories.find(x => x.id === 'st:01-02'); M.stories.noteRead(M.store.state, st, { seen: 3, done: false }, Date.now() - 86400000); M.store.save('t'); }""")
    asked = 0
    for sess in range(3):
        await start(page, mode="free", pick="sparks")
        for k in range(8):
            s = await wait_trial(page)
            if s.get("scr") != "session":
                break
            if s["phase"] != "trial":
                if s["phase"] == "feedback":
                    if kb: await page.keyboard.press("Enter")
                    else: await page.click('.fb .fb-next')
                continue
            t = await page.evaluate("() => { const t = M.app.runner._R().trial; return { src: t.src, story: t.story || null, word: t.word || null, enc: t.enc, intro: !!t.intro, type: t.type, opts: t.options }; }")
            asked += 1
            c.ok(s["ex"] == "spark" and s["fmt"] == "choice4", f"{tag}: a four-option spark ({s['fmt']})")
            if t["src"] == "story":
                c.ok(t["story"] in READ, f"{tag}: only stories read to their end ({t['story']})")
            else:
                c.ok(await page.evaluate("w => !!M.store.state.game['meet:' + w]", t["word"]), f"{tag}: only words met before")
            c.ok(bool(await page.locator('.trial .ex-cap').count()) == (asked == 1), f"{tag}: the one-line reason only on the very first spark")
            c.ok(await fits(page), f"{tag}: question fits {await overflow(page)}")
            c.ok(not await small_targets(page), f"{tag}: controls ≥ 44 px {await small_targets(page)}")
            if asked == 1:
                await page.screenshot(path=str(OUT / f"org-spark-{vp}-{scheme}-q.png"))
            right = asked % 3 != 2
            idx = s["answerIdx"] if right else (s["answerIdx"] + 1) % 4
            c.ok(await page.locator('[data-conf="ask"]').count() == 0, f"{tag}: no confidence row before the answer")
            if kb: await page.keyboard.press(str(idx + 1))
            else: await page.click(f'.trial .opt[data-i="{idx}"]')
            await page.wait_for_selector('[data-conf="ask"]')
            c.ok(await page.locator('.fb').count() == 0 or not await page.locator('.fb').is_visible(), f"{tag}: no verdict before the confidence")
            c.ok(await fits(page), f"{tag}: the confidence row fits {await overflow(page)}")
            conf = [50, 70, 90, 99][asked % 4]
            if kb: await page.keyboard.press(str([50, 70, 90, 99].index(conf) + 1))
            else: await page.click(f'[data-conf="{conf}"]')
            await page.wait_for_selector('.fb .fb-next')
            fb = await page.evaluate("() => document.querySelector('.fb').textContent")
            c.ok(("You said %d%%" % conf) in fb and ("From the line" in fb or "The scene" in fb), f"{tag}: the verdict carries the stake and the source ({fb[:120]})")
            c.ok(await fits(page), f"{tag}: the verdict fits {await overflow(page)}")
            if not right:
                c.ok(await page.locator('.trial .opt.is-right').count() == 1 and await page.locator('.trial .opt.is-wrong').count() == 1, f"{tag}: a miss keeps the question with the right answer marked")
                c.ok(await page.locator('.repro:not(.done)').count() == 0, f"{tag}: no re-entry step after a spark miss")
                await page.screenshot(path=str(OUT / f"org-spark-{vp}-{scheme}-miss.png"))
            e = await page.evaluate("id => M.store.state.log.find(x => x.id === id)", s["id"])
            c.ok(e and e.get("seg") == "sparks" and abs(e.get("conf", 0) - conf / 100) < 1e-9 and e["correct"] == right, f"{tag}: logged with its confidence ({e})")
            if kb: await page.keyboard.press("Enter")
            else: await page.click('.fb .fb-next')
        await page.wait_for_function("() => M.app.current() === 'results'", timeout=15000)
        await page.evaluate("() => { window.__machiShift(0.6 * 86400000); M.app.go('home'); }")
    c.ok(asked >= 3, f"{tag}: sparks were asked over three sessions ({asked})")
    fa = await page.evaluate("() => M.sparks.firstAsk(M.store.state)")
    c.ok(fa["n"] + fa["repeat"]["n"] == asked and fa["n"] >= 1, f"{tag}: every answer is in the first-ask bookkeeping ({fa['n']} first-ask, {fa['repeat']['n']} repeat)")
    c.ok(not errors, f"{tag}: no console errors {errors[:3]}")
    await ctx.close()

async def main(vps):
    c = Checks("org_sparks")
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
