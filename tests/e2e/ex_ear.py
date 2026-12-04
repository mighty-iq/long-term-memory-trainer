"""Ear in the browser: the card and two unscored practice trials, identify trials (slot, feedback), the say-aloud step after a miss,
no scroll at 360x640 and 640x360, light and dark. Run: tools/with-browser.sh python3 tests/e2e/ex_ear.py [narrow|sideways|phone|desktop ...]"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from ex_harness import open_harness, screen, tap_opt, fits, overflow

SERVE = """() => { const st = M.store.state; window.__n = 0;
  const seg = M.plan.segments.ear.create({ state: st, content: M.content, rng: M.rng.make('ear-ui'), has: (k) => M.audio.has(k) || !!M.content.audioIndex[k], known: { words: 0 } }, 120000);
  window.__seg = seg;
  window.__serve = () => { const t = seg.next(Date.now(), 0); if (t && window.__n < 22) { t.id = 'ea-' + (++window.__n); t.phase = 'module'; return t; } return null; };
  window.__rec = (r) => seg.record(r); return true; }"""

async def play(b, c, vp, scheme, kb):
    ctx, page, errors = await open_harness(b, vp=vp, scheme=scheme)
    small = vp in ("narrow", "sideways")
    await page.evaluate(SERVE)
    await page.click('#start')
    c.ok(await page.locator('.ea-card').count() == 1, f"{vp}: the Ear card opens first")
    if small and not await fits(page):
        c.ok(False, f"{vp}: card needs a scroll {await overflow(page)}")
    await page.screenshot(path=str(OUT / f"ea-{vp}-{scheme}-card.png"))
    await page.click('[data-prac="continue"]')
    for i in range(2):  # two practice trials, the first answered wrongly on purpose
        ans = int(await page.get_attribute('#ex', 'data-prac-ans') if await page.locator('#ex[data-prac-ans]').count() else await page.evaluate("() => document.querySelector('[data-prac-ans]').getAttribute('data-prac-ans')"))
        if small and not await fits(page):
            c.ok(False, f"{vp}: practice {i} needs a scroll {await overflow(page)}")
        await tap_opt(page, (1 - ans) if i == 0 else ans, kb)
        c.ok(await page.locator('.ex-prac-verdict').count() == 1, f"{vp}: practice {i} shows its verdict")
        await page.click('[data-prac="continue"]')
    c.ok(await page.locator('.ea-card').count() == 1, f"{vp}: ready card after practice")
    await page.click('[data-prac="continue"]')
    ids, say, ident, shots, n = set(), 0, 0, set(), 0
    sawSayAfterMiss = False; missed = False
    for _ in range(120):
        s = await screen(page)
        if s["scr"] != "session":
            break
        if s["phase"] == "feedback":
            if s["next"]:
                await (page.keyboard.press("Enter") if kb else page.click('.fb .fb-next'))
            continue
        if s["phase"] == "repro":
            await tap_opt(page, s["answerIdx"], False, ".repro")
            continue
        isSay = await page.locator('.ea-say').count() == 1
        name = f"ea-{vp}-{scheme}-{'say' if isSay else 'id'}"
        if small and not await fits(page):
            c.ok(False, f"{vp}: {name} needs a scroll {await overflow(page)}")
        if name not in shots:
            shots.add(name); await page.screenshot(path=str(OUT / (name + ".png")))
        n += 1
        if isSay:
            say += 1
            if missed: sawSayAfterMiss = True
            await page.click('[data-say="yes"]' if say % 2 else '[data-say="no"]')
        else:
            ident += 1
            a = await page.evaluate("() => M.app.runner._R().trial.answerIdx")
            if ident == 1:
                missed = True
                await tap_opt(page, 1 - a, kb)
            else:
                missed = False
                await tap_opt(page, a, kb)
    c.ok(ident >= 8 and say >= 2, f"{vp}: identify {ident}, say {say}")
    c.ok(sawSayAfterMiss, f"{vp}: a say-aloud step followed the miss")
    c.ok(await page.evaluate("() => M.store.hasFlag('ex:ear-intro')"), f"{vp}: intro flag")
    c.ok(not errors, f"{vp}: errors {errors[:3]}")
    print(vp, scheme, "kb" if kb else "pointer", "identify", ident, "say", say)
    await ctx.close()

async def main():
    c = Checks("ex_ear")
    vps = [a for a in sys.argv[1:] if a in ("narrow", "sideways", "phone", "desktop")] or ["narrow", "sideways", "desktop"]
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vp in vps:
            await play(b, c, vp, "light", False)
        await play(b, c, "narrow", "dark", False)
        await b.close()
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
