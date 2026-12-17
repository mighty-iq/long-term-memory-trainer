"""Keep this word in the browser (PLAN-v1.1 §1G): after a story with a word the player has not met, the definitions step
shows a quiet Keep toggle on that word only; tapping it keeps the word (state, save, survives a reload), tapping again
un-keeps it; a kept word comes first in the next new-word batch; nothing on that step needs a scroll and every control
is at least 44 px, and axe-core (when installed in tmp/axe/, as for a11y_axe.py) finds no serious or critical WCAG A/AA
violation on it, at 390x844, 360x640, 640x360 and 1366x768, night and day.
Run: tools/with-browser.sh python3 tests/e2e/keep_word.py [phone|narrow|sideways|desktop ...]"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from org_common import open_app, setup, start, trial, fits, overflow, wait_trial, small_targets, answer_feedback
from a11y_axe import AXE, RUN as AXE_RUN

RUNS = [("phone", "night"), ("narrow", "day"), ("sideways", "night"), ("desktop", "day")]

async def to_defs(page):
    """Reads the story through (the prediction answered, the end tapped) and stops at the definitions step."""
    s = await wait_trial(page)
    assert s.get("ex") == "story" and s.get("step") == "read", s
    for _ in range(3):
        await page.wait_for_selector('.sr-pred, [data-act="story-end"]', timeout=90000)
        if await page.locator('.sr-pred .opt').count() and not await page.locator('[data-act="story-end"]').count():
            await page.click('.sr-pred .opt[data-i="0"]')
            continue
        break
    await page.wait_for_selector('[data-act="story-end"]', timeout=90000)
    await page.click('[data-act="story-end"]')
    await page.wait_for_selector('[data-act="defs-done"]', timeout=10000)

async def run(b, c, vp, theme):
    tag = f"{vp}/{theme}"
    ctx, page, errors = await open_app(b, vp=vp, scheme="dark" if theme == "night" else "light")
    await setup(page, words=250, stage=2, flags=["ex:story-tut", "ex:story-check"])
    await page.evaluate("t => document.documentElement.setAttribute('data-theme', t)", theme)
    # the first target of every story the player could read now is unknown: the definitions mark it new
    await page.evaluate("""() => { const c = M.stories.candidates(M.store.state, M.content, Date.now(), {});
      c.forEach(x => { delete M.store.state.items[x.story.targets[0] + '#mean']; }); M.store.save('t'); }""")
    await start(page, mode="free", pick="story")
    await to_defs(page)
    info = await page.evaluate("""() => { const t = M.app.runner._R().trial;
      const rows = Array.from(document.querySelectorAll('.sr-def')).map(li => ({ isNew: !!li.querySelector('.sr-def-new'),
        keep: li.querySelector('[data-act="keep"]') ? li.querySelector('[data-act="keep"]').getAttribute('data-w') : null }));
      return { rows, newT: t.targets.filter(x => !x.known).map(x => x.id), hint: !!document.querySelector('.sr-keep-hint') }; }""")
    c.ok(len(info["newT"]) >= 1, f"{tag}: the story has a new word ({info})")
    c.ok(all((r["keep"] is not None) == r["isNew"] for r in info["rows"]), f"{tag}: Keep only on new words ({info['rows']})")
    c.ok(info["hint"], f"{tag}: one line says what Keep does")
    wid = next(r["keep"] for r in info["rows"] if r["keep"])
    sel = f'[data-act="keep"][data-w="{wid}"]'
    c.ok(await fits(page), f"{tag}: the definitions fit without a scroll {await overflow(page)}")
    c.ok(not await small_targets(page), f"{tag}: controls ≥ 44 px {await small_targets(page)}")
    btn = page.locator(sel)
    c.ok(await btn.get_attribute("aria-pressed") == "false" and (await btn.inner_text()).strip() == "Keep", f"{tag}: starts as Keep, not pressed")
    await btn.click()
    st = await page.evaluate("w => M.store.state.game['keep:' + w] || null", wid)
    c.ok(st and not st.get("off") and st.get("st"), f"{tag}: kept in the state with its story ({st})")
    c.ok(await btn.get_attribute("aria-pressed") == "true" and (await btn.inner_text()).strip() == "Kept", f"{tag}: shows Kept, pressed")
    await page.screenshot(path=str(OUT / f"keep-{vp}-{theme}-kept.png"))
    if AXE.exists():
        await page.add_script_tag(path=str(AXE))
        bad = [v for v in await page.evaluate(AXE_RUN) if v["impact"] in ("serious", "critical")]
        c.ok(not bad, f"{tag}: axe finds no serious violation on the definitions with Keep ({bad[:2]})")
    await btn.click()
    c.ok(await page.evaluate("w => !M.keep.isKept(M.store.state, w)", wid), f"{tag}: a second tap un-keeps")
    await btn.click()
    c.ok(await page.evaluate("w => M.keep.isKept(M.store.state, w)", wid), f"{tag}: a third tap keeps again")
    first = await page.evaluate("() => (M.teach.nextWordBatch(M.store.state, M.content, 3, { setCount: {}, lastSet: null }, new Set())[0] || {}).id")
    c.ok(first == wid, f"{tag}: the kept word comes first in the next new words ({first} vs {wid})")
    # the rest of the story step goes on as before
    await page.click('[data-act="defs-done"]')
    for _ in range(5):
        s = await wait_trial(page)
        if s.get("scr") != "session" or s.get("ex") != "story":
            break
        if s["phase"] != "trial":
            await answer_feedback(page); continue
        await page.click(f'.trial .opt[data-i="{s["answerIdx"]}"]')
        await page.wait_for_function("() => { const R = M.app.runner._R(); return !R || R.phase !== 'trial'; }")
        await answer_feedback(page)
    await page.wait_for_function("() => M.app.current() === 'results'", timeout=20000)
    # saved: still kept after a reload
    await page.reload()
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')")
    c.ok(await page.evaluate("w => !!(M.keep && M.keep.isKept(M.store.state, w))", wid), f"{tag}: still kept after a reload")
    c.ok(not errors, f"{tag}: no console errors {errors[:3]}")
    await ctx.close()

async def main(vps):
    c = Checks("keep_word")
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vp, theme in RUNS:
            if vps and vp not in vps:
                continue
            await run(b, c, vp, theme)
        await b.close()
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main(sys.argv[1:])))
