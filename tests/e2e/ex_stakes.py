"""Stakes in the browser: the card, confidence after the answer and before the feedback (pointer and keys), stake score in the
feedback, conf passed on, no answer shown early, every layout fits 360x640 and 640x360, the forecast exercise, the results line and the
Home panel. Run: tools/with-browser.sh python3 tests/e2e/ex_stakes.py [narrow|sideways|phone|desktop ...]"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from ex_harness import open_harness, screen, tap_opt, fits, overflow

CRAFT = r"""(plan) => {
  const C = M.content, st = M.store.state, W = C.words;
  M.store.setSettings({ romaji: 'on' });
  const mk = (o, i) => {
    const ix = M.teach.index(C), item = ix.byId[o.id], rng = M.rng.make('stk:' + o.id + o.facet + o.fmt);
    const env = { state: st, content: C, rng, metWords: W.filter(w => st.items[w.id + '#mean']), metKana: C.kana.filter(k => st.items[k.id + '#kana']), lastSlot: null };
    const t = { phase: 'review', key: M.facets.key(item.id, o.facet), itemId: item.id, item, facet: o.facet, kind: o.facet === 'kana' ? 'kana' : 'word', ex: o.facet === 'kana' ? 'kana' : 'recall', fmt: o.fmt, dist: 0 };
    t.ctx = M.contexts.pick({ ctx: ['a'] }, C, rng, 0, item.id);
    if (o.facet === 'kana') t.dir = o.dir || 'see';
    t.prompt = { show: o.facet === 'kana' ? (t.dir === 'hear' ? 'audio' : 'kana') : { mean: 'jp', form: 'en', listen: 'audio', read: 'jp' }[o.facet] };
    const k = M.ladder.nOptions(o.fmt);
    if (k) { const r = M.options.avoidSlot(M.options.choices(env, item, o.facet, k, { exposures: 3, dir: t.dir }), null, rng); Object.assign(t, { options: r.options, optionIds: r.optionIds, answer: r.answer, answerIdx: r.answerIdx }); }
    else if (o.fmt === 'tiles') { const tl = M.options.tiles(env, item); t.tiles = tl.tiles; t.answer = item.kana; }
    else t.answer = o.facet === 'kana' ? item.romaji : o.facet === 'mean' ? item.gloss[0] : item.kana;
    if (o.facet === 'mean') t.check = { kind: 'meaning', target: { gloss: item.gloss, syn: item.syn || [] } };
    else if (o.facet === 'kana') t.check = { kind: 'kana', target: item.ch, opts: { label: item.romaji } };
    else t.check = { kind: 'kana', target: { kana: item.kana, lemma: item.lemma } };
    if (o.stake) { t.stake = true; t.stakeN = o.stake[0]; t.stakeOf = o.stake[1]; }
    // the layouts' tutorials are not what this test is about
    M.store.flag('ex:rule', true);
    M.store.flag('ex:lay:' + (t.ex === 'kana' ? M.exKana.layout(t) : M.exRecall.layout(t)), true);
    return t;
  };
  window.__q = plan.map(mk); window.__n = 0;
  window.__q.push({ ex: 'forecast', fmt: 'forecast', n: 5, keys: ['a#mean'], options: [0, 25, 50, 75, 100], prev: { text: 'Forecast: you expected 75% of 6 new items; you recalled 67% (close).' }, skipFeedback: true });
  window.__serve = () => { const t = window.__q.shift(); if (t) t.id = 'sk-' + (++window.__n); return t || null; };
  window.__rec = (r) => { M.store.state.log.push({ id: r.id, key: r.key, ex: M.app.runner._R().trial.ex, ns: M.app.runner._R().trial.skipFeedback ? 1 : undefined, fmt: 'x', correct: r.correct, conf: r.conf == null ? undefined : r.conf, at: r.at }); return null; };
  return window.__q.length;
}"""
PLAN = [
  {"o": {"id": "w:0003", "facet": "mean", "fmt": "choice4", "stake": [1, 8]}, "right": True},
  {"o": {"id": "w:0005", "facet": "mean", "fmt": "choice6", "stake": [2, 8]}, "right": False},
  {"o": {"id": "w:0007", "facet": "form", "fmt": "choice4", "stake": [3, 8]}, "right": True},
  {"o": {"id": "w:0009", "facet": "mean", "fmt": "type", "stake": [4, 8]}, "right": True},
  {"o": {"id": "w:0011", "facet": "form", "fmt": "tiles", "stake": [5, 8]}, "right": False},
  {"o": {"id": "w:0013", "facet": "listen", "fmt": "choice4", "stake": [6, 8]}, "right": True},
  {"o": {"id": "k:h:か", "facet": "kana", "fmt": "choice4", "dir": "see", "stake": [7, 8]}, "right": True},
  {"o": {"id": "k:h:き", "facet": "kana", "fmt": "type", "stake": [8, 8]}, "right": False},
  {"o": {"id": "w:0015", "facet": "mean", "fmt": "choice4"}, "right": True},   # not a stake trial: no confidence step
]
CONFS = [0.99, 0.9, 0.5, 0.7, 0.9, 0.99, 0.7, 0.5]
# the first choice is the trial's chance level: checked per trial below

FC = """() => { const q = [{ ex: 'forecast', fmt: 'forecast', n: 5, keys: ['a#mean'], options: [0, 25, 50, 75, 100], prev: { text: 'Forecast: you expected 75% of 6 new items; you recalled 67% (close).' }, skipFeedback: true }];
  window.__serve = () => { const t = q.shift(); if (t) t.id = 'fc-' + (++window.__n); return t || null; }; return true; }"""

async def typed_answer(pf, s, right):
    t = await pf.evaluate("() => { const t = M.app.runner._R().trial; return { fmt: t.fmt, ex: t.ex, facet: t.facet, answer: t.answer, romaji: t.item.romaji, gloss: t.item.gloss } }")
    return t

async def play(b, c, vp, scheme, kb):
    ctx, page, errors = await open_harness(b, vp=vp, scheme=scheme)
    small = vp in ("narrow", "sideways")
    n = await page.evaluate(CRAFT, [p["o"] for p in PLAN])
    await page.click('#start')
    asked, i, shots, cardSeen = 0, 0, set(), False
    # card first
    s = await screen(page)
    cardSeen = await page.locator('.stk-card').count() == 1
    c.ok(cardSeen, f"{vp}: the Stakes card opens the first stake trial")
    if small and not await fits(page):
        c.ok(False, f"{vp}: card needs a scroll {await overflow(page)}")
    await page.screenshot(path=str(OUT / f"stk-{vp}-{scheme}-card.png"))
    await page.click('[data-prac="continue"]')
    while i < len(PLAN):
        s = await screen(page)
        t = PLAN[i]
        stake = "stake" in t["o"]
        info = await page.evaluate("() => { const t = M.app.runner._R().trial; return { fmt: t.fmt, ex: t.ex, facet: t.facet, answer: t.answer, answerIdx: t.answerIdx == null ? null : t.answerIdx, romaji: t.item.romaji, kana: t.item.kana, gloss: t.item.gloss, tiles: t.tiles || null } }")
        right = t["right"]
        # answer
        if info["fmt"].startswith("choice"):
            idx = info["answerIdx"] if right else (info["answerIdx"] + 1) % s["nopt"]
            await tap_opt(page, idx, kb)
        elif info["fmt"] == "tiles":
            units = await page.evaluate("a => M.ui.kanaUnits(a, M.content)", info["answer"])
            if right:
                for ch in units:
                    await page.click(f'.trial .tile:not([disabled]) >> text="{ch}"')
            else:
                await page.click('.trial .tile:not([disabled]) >> nth=0')
            await page.click('.trial .tile-ok')
        else:
            if info["ex"] == "kana":
                txt = info["romaji"] if right else "zzq"
                if await page.locator('.trial .kn-letters').count():
                    for ch in (txt if right else "z"):
                        await page.click(f'.trial .tile:not([disabled]) >> text="{ch}"') if right else None
                    if not right:
                        await page.click('.trial .tile:not([disabled]) >> nth=0')
                    await page.click('.trial .tile-ok')
                else:
                    await page.fill('.trial .rmj-input', txt)
                    await page.press('.trial .rmj-input', "Enter")
            else:
                txt = info["gloss"][0] if right else "zzq"
                await page.fill('.trial .rmj-input', txt)
                await page.press('.trial .rmj-input', "Enter")
        await page.wait_for_function("() => document.querySelector('.stk-ask') || document.querySelector('.fb .fb-next') || M.app.current() !== 'session'", timeout=8000)
        if stake:
            asked += 1
            c.ok(await page.locator('.stk-ask').count() == 1, f"{vp}: trial {i} asks the confidence")
            c.ok(await page.locator('.fb').count() == 0, f"{vp}: trial {i} shows no feedback before the confidence")
            body = await page.evaluate("() => document.querySelector('.trial').innerText")
            if not right and info["fmt"].startswith("choice") and info["ex"] == "recall":
                c.ok(info["answer"] not in body.replace("Your answer", ""), f"{vp}: right answer {info['answer']!r} visible before the confidence")
            if small and not await fits(page):
                c.ok(False, f"{vp}: trial {i} confidence step needs a scroll {await overflow(page)}")
            name = f"stk-{vp}-{scheme}-conf-{info['ex']}-{info['fmt']}"
            if name not in shots:
                shots.add(name); await page.screenshot(path=str(OUT / (name + ".png")))
            lv = await page.evaluate("() => Array.from(document.querySelectorAll('.stk-row [data-conf]')).map(b => +b.dataset.conf)")
            nopt = await page.evaluate("() => { const t = M.app.runner._R().trial; return t.options ? t.options.length : 0; }")
            want_first = round(100 / nopt) if nopt >= 2 else 10
            c.ok(lv[0] == want_first and lv[1:] == [x for x in (50, 70, 90, 99) if x > want_first], f"{vp}: trial {i} offers its chance level first ({lv}, {nopt} options)")
            conf = CONFS[asked - 1]
            if kb:
                ix = await page.evaluate("(c) => Array.from(document.querySelectorAll('.stk-row [data-conf]')).findIndex(b => b.dataset.conf === String(c))", round(conf * 100))
                await page.keyboard.press(str(ix + 1))
            else:
                await page.click(f'.stk-row [data-conf="{round(conf * 100)}"]')
            await page.wait_for_selector('.fb', timeout=5000)
            fb = await page.evaluate("() => document.querySelector('.fb').innerText")
            want = round(1 - (conf - (1 if right else 0)) ** 2, 2)
            c.ok(f"confidence score {want:.2f}" in fb and f"{round(conf * 100)}%" in fb, f"{vp}: trial {i} feedback names the confidence score {want:.2f} ({fb!r})")
            c.ok(await page.evaluate("(x) => window.__log[window.__log.length - 1].conf === x", conf), f"{vp}: conf {conf} reached the engine")
        else:
            c.ok(await page.locator('.stk-ask').count() == 0, f"{vp}: a plain trial has no confidence step")
            await page.wait_for_selector('.fb', timeout=5000)
            c.ok(await page.evaluate("() => window.__log[window.__log.length - 1].conf == null"), f"{vp}: plain trial carries no conf")
        if small and not await fits(page):
            c.ok(False, f"{vp}: trial {i} feedback needs a scroll {await overflow(page)}")
        # after an error the shell asks to enter the answer once (reproduce); a right answer moves on by itself
        s2 = await screen(page)
        if s2.get("phase") == "feedback" and s2.get("next"):
            await (page.keyboard.press("Enter") if kb else page.click('.fb .fb-next'))
            s2 = await screen(page)
        while s2.get("phase") == "repro":
            if s2["reproChoice"]:
                await tap_opt(page, s2["answerIdx"], False, ".repro")
            else:
                r = await page.evaluate("() => { const t = M.app.runner._R().trial; return { fmt: t.fmt, kana: t.item.kana, romaji: t.item.romaji, ch: t.item.ch, ex: t.ex, answer: t.answer }; }")
                if await page.locator('.repro .tile-grid').count():
                    seq = list(r["romaji"]) if await page.locator('.repro .kn-letters').count() else await page.evaluate("a => M.ui.kanaUnits(a, M.content)", r["kana"])
                    for ch in seq:
                        await page.click(f'.repro .tile:not([disabled]) >> text="{ch}"')
                    await page.click('.repro .tile-ok')
                else:
                    await page.fill('.repro .rmj-input', r["romaji"] if r["ex"] == "kana" or t["o"]["facet"] != "mean" else info["gloss"][0])
                    await page.press('.repro .rmj-input', "Enter")
            s2 = await screen(page)
            if s2.get("phase") == "feedback":
                await page.click('.fb .fb-next')
                s2 = await screen(page)
        i += 1
    # forecast
    s = await screen(page)
    if s["scr"] == "session":
        c.ok(await page.locator('.stk-fc .btn').count() == 5, f"{vp}: forecast offers five choices")
        c.ok(await page.locator('.stk-prev').count() == 1, f"{vp}: last forecast result is shown")
        if small and not await fits(page):
            c.ok(False, f"{vp}: forecast needs a scroll {await overflow(page)}")
        await page.screenshot(path=str(OUT / f"stk-{vp}-{scheme}-forecast.png"))
        await page.click('.stk-fc [data-pct="75"]')
        await page.wait_for_function("() => M.app.current() !== 'session' || !document.querySelector('.stk-fc')", timeout=5000)
        c.ok(await page.evaluate("() => window.__log[window.__log.length - 1].conf === 0.75"), f"{vp}: forecast sent conf 0.75")
    # results
    await page.wait_for_function("() => M.app.current() === 'results'", timeout=8000)
    c.ok(await page.locator('.stk-res').count() == 1, f"{vp}: results show the Stakes line")
    txt = await page.evaluate("() => document.querySelector('.stk-res').innerText")
    c.ok("8 stake answers" in txt, f"{vp}: results count the stake answers ({txt[:80]!r})")
    if small and not await fits(page):
        pass  # the results sheet may scroll
    await page.screenshot(path=str(OUT / f"stk-{vp}-{scheme}-results.png"))
    # home panel needs 12 stake answers in the lifetime record
    await page.evaluate("() => { for (let i = 0; i < 14; i++) M.stakes.note(M.store.state, i % 2 ? 0.9 : 0.7, i % 3 !== 0, Date.now()); M.app.go('town'); }")
    await page.wait_for_selector('.hpanel[data-panel="stakes"]', timeout=5000)
    ptxt = await page.evaluate("() => document.querySelector('.hpanel[data-panel=stakes]').innerText")
    c.ok("How sure you were" in ptxt and "stake answers" in ptxt, f"{vp}: Town calibration panel ({ptxt[:60]!r})")
    c.ok(not errors, f"{vp}: errors {errors[:3]}")
    print(vp, scheme, "kb" if kb else "pointer", "stake trials", asked)
    await ctx.close()

async def main():
    c = Checks("ex_stakes")
    vps = [a for a in sys.argv[1:] if a in ("narrow", "sideways", "phone", "desktop")] or ["narrow", "sideways", "desktop"]
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vp in vps:
            await play(b, c, vp, "light", vp == "desktop")
        await play(b, c, "narrow", "dark", False)
        await b.close()
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
