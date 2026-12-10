"""Twins in the browser: intro (4 demos, 4 practice, rule) into scored pair and old/similar/new trials from the real segment, through
the real UI (pointer on phones, keys on desktop), feedback and reproduce steps, no scroll at 360x640 and 640x360, light and dark,
answer-window time-up. Run: tools/with-browser.sh python3 tests/e2e/ex_twins.py [narrow|sideways|phone|desktop ...]"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from ex_harness import open_harness, screen, tap_opt, fits, overflow

SERVE = """(budget) => { const seg = M.plan.segments.twins.create({ state: M.store.state, content: M.content, rng: M.rng.make('browser-tw'), mode: 'guided' }, budget);
  window.__seg = seg; window.__n = 0;
  window.__serve = () => { const t = seg.next(Date.now(), window.__n * 3000); if (t) { t.id = 'tw-' + (++window.__n); t.phase = 'module'; } return t; };
  window.__rec = (r) => seg.record(r); return true; }"""
OSN = ['old', 'similar', 'new']

async def play(b, c, vp, scheme, kb):
    ctx, page, errors = await open_harness(b, vp=vp, scheme=scheme)
    small = vp in ("narrow", "sideways")
    await page.evaluate(SERVE, 150000)
    await page.click('#start')
    seen, shots, steps, real, kinds, pracN, demoN = set(), set(), 0, 0, set(), 0, 0
    while steps < 400:
        steps += 1
        s = await screen(page)
        if s["scr"] != "session":
            break
        name = ("prac" if s.get("prac") else (s.get("tw") or "x")) + "-" + str(s.get("phase"))
        if small and not await fits(page):
            c.ok(False, f"{vp}/{scheme}: {name} needs a scroll {await overflow(page)}")
        if name not in shots:
            shots.add(name)
            await page.screenshot(path=str(OUT / f"tw-{vp}-{scheme}-{name}.png"))
        if s["phase"] == "feedback":
            if kb:
                await page.keyboard.press("Enter")
            else:
                await page.click('.fb .fb-next')
            continue
        if s["phase"] == "repro":
            if s["reproChoice"]:
                await tap_opt(page, s["answerIdx"], kb, ".repro")
            elif s["reproGo"]:
                await page.click('.repro [data-act="repro-go"]')
            else:
                c.ok(False, f"{vp}: unknown repro for {s.get('tw')}")
                break
            continue
        if s.get("prac"):
            if s["cont"]:
                tag = await page.evaluate("() => (document.querySelector('.ex-prac-tag') || {}).textContent || ''")
                if tag.startswith("How Twins works"):
                    demoN += 1
                if demoN == 2 and tag.startswith("How Twins works"):
                    # fix round 3: a demo's marked answer takes the tap and moves on like Next; another option only marks itself
                    await page.click('.tw-demo .opt:not(.is-right)')
                    same = await page.evaluate("() => (document.querySelector('.ex-prac-tag') || {}).textContent || ''")
                    c.ok(same == tag and await page.locator('.tw-demo .opt.is-wrong').count() == 1, f"{vp}: a demo's other option marks itself and stays ({same!r})")
                    await page.click('.tw-demo .opt.is-right')
                    after = await page.evaluate("() => (document.querySelector('.ex-prac-tag') || {}).textContent || ''")
                    c.ok(after != tag and "How Twins works" in after, f"{vp}: tapping the demo's answer moves on ({tag!r} → {after!r})")
                    continue
                await page.click('[data-prac="continue"]')
            elif s["choice"]:
                pracN += 1
                idx = int(s["pracAns"])
                if pracN == 2:
                    idx = (idx + 1) % s["nopt"]  # one deliberate miss: the practice explains it
                await tap_opt(page, idx, kb)
            else:
                c.ok(False, f"{vp}: practice screen with nothing to do")
                break
            continue
        real += 1
        kinds.add(s["tw"])
        right = real % 5 != 3
        if s["tw"] == "osn":
            idx = OSN.index(s["answer"])
        else:
            idx = s["answerIdx"]
        if not right:
            idx = (idx + 1) % s["nopt"]
        await tap_opt(page, idx, kb)
    c.ok(demoN == 4, f"{vp}/{scheme}: demos seen {demoN}")
    c.ok(pracN == 4, f"{vp}/{scheme}: practice trials {pracN}")
    c.ok(real >= 30, f"{vp}/{scheme}: only {real} scored trials")
    c.ok(kinds == {"pair", "osn"}, f"{vp}/{scheme}: trial types {kinds}")
    flag = await page.evaluate("() => M.store.hasFlag('ex:twins-intro')")
    c.ok(flag, f"{vp}: intro flag stored")
    summ = await page.evaluate("() => window.__seg.summary()")
    c.ok(summ["n"] == real, f"{vp}: segment counted {summ['n']} of {real}")
    c.ok(not errors, f"{vp}: errors {errors[:3]}")
    print(vp, scheme, "kb" if kb else "pointer", "scored", real, "lines", summ["lines"][:2])
    await ctx.close()

TIMEOUT = """() => { const kana = M.content.kana.filter(k => k.script === 'k' && k.kind === 'basic'); const a = kana.find(k => k.ch === 'シ'), t = M.content.kana.find(k => k.ch === 'ツ');
  M.store.setFlag && 0; window.__n = 0; const q = [{ ex: 'twins', tw: 'osn', fmt: 'osn', kind: 'kana', item: a, itemId: a.id, label: a.ch, answer: 'new', options: ['Old', 'Similar', 'New'], deadline: 1500, lag: null }];
  window.__serve = () => { const t = q.shift(); if (t) { t.id = 'tt-' + (++window.__n); t.phase = 'module'; } return t || null; }; return true; }"""

async def timeout_case(b, c):
    ctx, page, errors = await open_harness(b, vp="phone")
    await page.evaluate("() => M.store.flag('ex:twins-intro', true)")
    await page.evaluate(TIMEOUT)
    await page.click('#start')
    s = await screen(page)
    c.ok(await page.locator('.ex-clock').count() == 1, "answer window is stated")
    await page.wait_for_function("() => M.app.runner._R().phase !== 'trial'", timeout=6000)
    s = await screen(page)
    if s["phase"] == "repro":
        await page.click('.repro [data-act="repro-go"]')
        s = await screen(page)
    c.ok('Time was up' in (s["fb"] or ''), f"time-up announced: {s['fb']}")
    c.ok(await page.evaluate("() => window.__log[0].correct === false"), "time-up counts as a miss")
    await ctx.close()

async def main():
    c = Checks("ex_twins")
    vps = [a for a in sys.argv[1:] if a in ("narrow", "sideways", "phone", "desktop")] or ["narrow", "sideways", "desktop"]
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vp in vps:
            await play(b, c, vp, "light", vp == "desktop")
        await play(b, c, "narrow", "dark", False)
        await timeout_case(b, c)
        await b.close()
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
