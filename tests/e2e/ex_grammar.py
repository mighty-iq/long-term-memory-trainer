"""Grammar items in the browser: first meeting card (guess, reveal, say it), recall for g:NN#mean and g:NN#form through the real UI,
no scroll at 360x640 and 640x360, light and dark, wrong answers go through feedback and the repeat. Run: tools/with-browser.sh python3 tests/e2e/ex_grammar.py [narrow|sideways|phone|desktop ...]"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from ex_harness import open_harness, screen, tap_opt, fits, overflow

SERVE = """() => { const st = M.store.state; window.__n = 0; window.__q = [];
  const ids = ['g:01', 'g:02', 'g:03', 'g:04', 'g:05', 'g:07'];
  const mk = (key, study) => { const env = { state: st, content: M.content, rng: M.rng.make('gr' + key + window.__q.length), metWords: M.content.words.slice(0, 40), metKana: [], lastSlot: null };
    const r = M.trials.build(env, { key, phase: study ? 'new' : 'review', study: !!study }); r.trial.phase = 'module'; return r.trial; };
  ids.forEach((id) => { window.__q.push(() => mk(id + '#mean', true)); });
  ids.forEach((id) => { st.items[id + '#mean'] = { fsrs: { S: 3, D: 5, last: Date.now() - 86400000, reps: 3, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [], first: 1, seen: 1, upd: 1 }; });
  ids.forEach((id) => { window.__q.push(() => mk(id + '#mean')); window.__q.push(() => mk(id + '#form')); });
  window.__serve = () => { const f = window.__q.shift(); if (!f) return null; const t = f(); t.id = 'gr-' + (++window.__n); return t; };
  window.__rec = () => null; return true; }"""

async def play(b, c, vp, scheme, kb):
    ctx, page, errors = await open_harness(b, vp=vp, scheme=scheme)
    small = vp in ("narrow", "sideways")
    await page.evaluate(SERVE)
    await page.click('#start')
    study = rec_mean = rec_form = wrong = 0; shots = set()
    for _ in range(160):
        s = await screen(page)
        if s["scr"] != "session":
            break
        if s["phase"] == "feedback":
            if small and not await fits(page):
                c.ok(False, f"{vp}: feedback needs a scroll {await overflow(page)}")
            if s["next"]:
                await (page.keyboard.press("Enter") if kb else page.click('.fb .fb-next'))
            continue
        if s["phase"] == "repro":
            await tap_opt(page, s["answerIdx"], False, ".repro")
            continue
        info = await page.evaluate("() => { const t = M.app.runner._R().trial; return { ex: t.ex, facet: t.facet, kind: t.kind, answerIdx: t.answerIdx, n: (t.options || []).length }; }")
        c.ok(info["kind"] == "grammar", f"{vp}: kind {info['kind']}")
        name = f"gr-{vp}-{scheme}-{info['ex']}-{info['facet']}"
        if small and not await fits(page):
            c.ok(False, f"{vp}: {name} needs a scroll {await overflow(page)}")
        if info["ex"] == "meet":
            study += 1
            gi = await page.evaluate("() => M.exGrammar._cur.answerIdx")
            await tap_opt(page, gi if study % 2 else (gi + 1) % 3, kb)
            await page.wait_for_selector('[data-act="said"]')
            c.ok(await page.locator('.gr-name').count() == 1, f"{vp}: the reveal shows the point's name")
            if small and not await fits(page):
                c.ok(False, f"{vp}: reveal needs a scroll {await overflow(page)}")
            if name + "-reveal" not in shots:
                shots.add(name + "-reveal"); await page.screenshot(path=str(OUT / (name + "-reveal.png")))
            await page.click('[data-act="said"]')
        else:
            if info["facet"] == "mean": rec_mean += 1
            else: rec_form += 1
            c.ok(await page.locator('.gr-hl').count() > 0 if info["facet"] == "mean" else await page.locator('.gr-fn').count() == 1, f"{vp}: cue shown for {info['facet']}")
            if name not in shots:
                shots.add(name); await page.screenshot(path=str(OUT / (name + ".png")))
            ans = info["answerIdx"]
            if (rec_mean + rec_form) % 4 == 0:
                wrong += 1; ans = (ans + 1) % info["n"]
            await tap_opt(page, ans, kb)
    c.ok(study == 6 and rec_mean == 6 and rec_form == 6, f"{vp}: study {study} mean {rec_mean} form {rec_form}")
    c.ok(wrong >= 2, f"{vp}: wrong answers exercised ({wrong})")
    c.ok(await page.evaluate("() => M.store.hasFlag('ex:grammar-meet') && M.store.hasFlag('ex:grammar-recall')"), f"{vp}: tutorial flags")
    c.ok(not errors, f"{vp}: errors {errors[:3]}")
    print(vp, scheme, "kb" if kb else "pointer", study, rec_mean, rec_form, "wrong", wrong)
    await ctx.close()

async def main():
    c = Checks("ex_grammar")
    vps = [a for a in sys.argv[1:] if a in ("narrow", "sideways", "phone", "desktop")] or ["narrow", "sideways", "desktop"]
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vp in vps:
            await play(b, c, vp, "light", False)
        await play(b, c, "narrow", "dark", False)
        await play(b, c, "desktop", "light", True)
        await b.close()
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
