"""Flow in the browser: the card, three rounds (kana, forms, particles) through the real UI, untimed warm-ups then the clock, a time-up,
no scroll at 360x640 and 640x360, light and dark. Run: tools/with-browser.sh python3 tests/e2e/ex_flow.py [narrow|sideways|phone|desktop ...]"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from ex_harness import open_harness, screen, tap_opt, fits, overflow

SERVE = """() => { const st = M.store.state, now = Date.now();
  M.content.grammar.forEach(g => { st.items[g.id + '#form'] = { fsrs: { S: 6, D: 5, last: now - 86400000, reps: 4, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [], first: 1, seen: 1, upd: 1 }; });
  window.__n = 0; window.__segs = []; window.__cur = null; window.__rounds = 0;
  const mk = () => { const s = M.plan.segments.flow.create({ state: st, content: M.content, rng: M.rng.make('bf' + window.__rounds), mode: 'guided' }, 120000); window.__rounds++; window.__cur = s; window.__segs.push(s); };
  mk();
  window.__serve = () => { let t = window.__cur.next(Date.now(), 0); if (!t && window.__rounds < 3) { mk(); t = window.__cur.next(Date.now(), 0); } if (t) { t.id = 'fl-' + (++window.__n); t.phase0 = t.phase; t.phase = 'module'; } return t; };
  window.__rec = (r) => window.__cur.record(r); return true; }"""

async def play(b, c, vp, scheme, kb):
    ctx, page, errors = await open_harness(b, vp=vp, scheme=scheme)
    small = vp in ("narrow", "sideways")
    await page.evaluate(SERVE)
    await page.click('#start')
    s = await screen(page)
    c.ok(await page.locator('.fl-card').count() == 1, f"{vp}: the Flow card opens the first round")
    if small and not await fits(page):
        c.ok(False, f"{vp}: card needs a scroll {await overflow(page)}")
    await page.screenshot(path=str(OUT / f"fl-{vp}-{scheme}-card.png"))
    await page.click('[data-prac="continue"]')
    kinds, shots, timed, timeoutDone, n = set(), set(), 0, False, 0
    for _ in range(200):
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
        info = await page.evaluate("() => { const t = M.app.runner._R().trial; return { fl: t.fl, phase: t.phase0, deadline: t.deadline || null, answerIdx: t.answerIdx, n: t.options.length }; }")
        kinds.add(info["fl"]); n += 1
        if info["phase0"] if False else False: pass
        if info["phase"] == "warm":
            c.ok(info["deadline"] is None and await page.locator('.fl-win').inner_text() != "", f"{vp}: warm-up is untimed")
        name = f"fl-{vp}-{scheme}-{info['fl']}-{'timed' if info['deadline'] else 'untimed'}"
        if small and not await fits(page):
            c.ok(False, f"{vp}: {name} needs a scroll {await overflow(page)}")
        if name not in shots:
            shots.add(name); await page.screenshot(path=str(OUT / (name + ".png")))
        if info["deadline"] and not timeoutDone:
            timeoutDone = True
            await page.wait_for_function("() => M.app.runner._R().phase !== 'trial'", timeout=8000)
            s2 = await screen(page)
            if s2["phase"] == "repro":
                await tap_opt(page, s2["answerIdx"], False, ".repro")
                s2 = await screen(page)
            c.ok("Time was up" in (s2["fb"] or "") , f"{vp}: time-up announced ({s2['fb']!r})")
            continue
        if info["deadline"]:
            timed += 1
        await tap_opt(page, info["answerIdx"], kb)
    c.ok(kinds == {"kana", "form", "particle"}, f"{vp}: kinds {kinds}")
    c.ok(timed > 0, f"{vp}: the clock appeared once accuracy allowed")
    c.ok(timeoutDone, f"{vp}: a time-up was exercised")
    c.ok(await page.evaluate("() => M.store.hasFlag('ex:flow-intro')"), f"{vp}: intro flag")
    c.ok(not errors, f"{vp}: errors {errors[:3]}")
    print(vp, scheme, "kb" if kb else "pointer", "trials", n, "timed", timed)
    await ctx.close()

async def main():
    c = Checks("ex_flow")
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
