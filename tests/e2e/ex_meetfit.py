"""First meeting (study) fits 640x360 and 360x640 for the words with the longest anchor sentences and glosses: guess, reveal and self-link steps.
Run: tools/with-browser.sh python3 tests/e2e/ex_meetfit.py"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from ex_harness import open_harness, screen, fits, overflow

SERVE = """() => { const st = M.store.state, C = M.content, S = {}; C.sents.forEach(s => S[s.id] = s);
  const score = (w) => { const s = S[(w.sents || [])[0]]; return s ? s.parts.map(p => p.t).join('').length * 2 + s.en.length + (w.gloss || []).join('; ').length : 0; };
  const ws = C.words.filter(w => (w.sents || []).length).sort((a, b) => score(b) - score(a)).slice(0, 12);
  window.__q = ws.map(w => () => { const env = { state: st, content: C, rng: M.rng.make('mf' + w.id), metWords: C.words.slice(0, 30), metKana: [], lastSlot: null };
    const t = M.trials.build(env, { key: w.id + '#mean', phase: 'new', study: true }).trial; t.phase = 'module'; return t; });
  window.__n = 0; window.__serve = () => { const f = window.__q.shift(); if (!f) return null; const t = f(); t.id = 'mf-' + (++window.__n); return t; }; window.__rec = () => null; return ws.length; }"""

async def main():
    c = Checks("ex_meetfit")
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vp in ("sideways", "narrow"):
            for scheme in ("light", "dark"):
                ctx, page, errors = await open_harness(b, vp=vp, scheme=scheme)
                await page.evaluate(SERVE)
                await page.click('#start')
                seen = 0
                for _ in range(80):
                    s = await screen(page)
                    if s["scr"] != "session":
                        break
                    if s["phase"] == "feedback":
                        if s["next"]: await page.click('.fb .fb-next')
                        continue
                    step = await page.evaluate("() => (M.exMeet._cur || {}).step || null")
                    if not step:
                        await page.wait_for_timeout(100); continue
                    if not await fits(page):
                        c.ok(False, f"{vp}-{scheme}: meet {step} needs a scroll {await overflow(page)}")
                    if step == "guess":
                        seen += 1
                        i = await page.evaluate("() => M.exMeet._cur.answerIdx")
                        await page.click(f'.trial .opt[data-i="{i}"]')
                    elif step == "reveal":
                        await page.click('[data-act="said"]')
                    else:
                        if await page.locator('.trial [data-act="self"]').count(): await page.click('.trial [data-act="self"]')
                        else: await page.click('.trial .opt[data-i="0"]')
                c.ok(seen >= 10, f"{vp}-{scheme}: {seen} meet cards played")
                c.ok(not errors, f"{vp}-{scheme}: errors {errors[:2]}")
                await ctx.close()
        await b.close()
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
