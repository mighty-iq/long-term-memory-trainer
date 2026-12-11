"""'I don't know' in the browser (CONTRACTS-3 §2; R7 §7): the kana gate offers it (key 0 too), counts it as not correct
and ends as soon as the hiragana pass is out of reach (katakana skipped), so a non-reader is done in seconds; a practice
IDK shows 'Here it is' (no ✕, no red, no 'Your answer:'), the answer, the reproduce step in plain words, then Next; the
log row is a miss without a response time. Phone 390x844 and desktop; light and dark.
Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/shell_idk.py"""
import asyncio, sys, time
from playwright.async_api import async_playwright
from ex_common import open_app as _open, state, act, fits, overflow, save
from lib import OUT

FAILS, LOG = [], []
def check(cond, msg):
    LOG.append(("ok " if cond else "FAIL ") + msg)
    if not cond:
        FAILS.append(msg)

async def open_app(browser, vp, scheme):
    ctx, page, errors = await _open(browser, vp, scheme)
    await page.wait_for_selector('#start')
    if await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    return ctx, page, errors

async def idk_box(page, scope):
    return await page.evaluate("""s => { const b = document.querySelector(s + ' [data-act="idk"]'); if (!b || b.offsetParent === null) return null;
      const r = b.getBoundingClientRect(), g = b.closest('.choice') || b.parentElement, opts = Array.from(document.querySelectorAll(s + ' .opt'));
      const lastOpt = opts.length ? Math.max.apply(null, opts.map(o => o.getBoundingClientRect().bottom)) : 0;
      return { w: r.width, h: r.height, text: b.textContent.replace(/^0/, '').trim(), below: r.top >= lastOpt - 1, gw: g.getBoundingClientRect().width }; }""", scope)

async def gate_run(browser, vp, scheme):
    tag = f"{vp}-{scheme}"
    ctx, page, errors = await open_app(browser, vp, scheme)
    await page.click('#start')
    await page.wait_for_selector('.plc')
    for i, pick in enumerate([2, 2, 1]):  # reads hiragana and katakana, under 100 words
        await page.click(f'.plc .opt[data-i="{pick}"]')
        await page.wait_for_function("q => M.exPlacement._step !== q", arg=f"q{i}")
    intro = await page.inner_text('.plc')
    check("I don’t know" in intro, f"{tag}: the gate intro mentions I don't know")
    await page.click('[data-act="gate"]')
    await page.wait_for_function("() => !!M.exGate.current()")
    box = await idk_box(page, '.gate')
    check(box is not None, f"{tag}: gate shows an I don't know button")
    if box:
        check(box["h"] >= 44 and box["below"] and box["w"] >= box["gw"] - 2, f"{tag}: IDK is full width under the options, >= 44 px tall {box}")
        check(box["text"] == "I don’t know", f"{tag}: label {box['text']!r}")
    check(await fits(page), f"{tag}: gate with IDK fits {await overflow(page)}")
    await page.screenshot(path=str(OUT / f"idk-gate-{tag}.png"))
    t0 = time.monotonic()
    # three times "I don't know": once by key 0, twice by tap
    for n in range(3):
        g = await page.evaluate("() => M.exGate.current()")
        if not g:
            break
        if n == 0:
            await page.keyboard.press("0")
        else:
            await page.click('.gate [data-act="idk"]')
        await page.wait_for_function("i => { const g = M.exGate.current(); return !g || g.i !== i; }", arg=g["i"])
    await page.wait_for_function("() => M.exPlacement._step === 'result'", timeout=5000)
    took = time.monotonic() - t0
    pl = await page.evaluate("() => M.store.state.profile.placement")
    gate = pl.get("gate") or {}
    check(gate.get("early") == "h", f"{tag}: gate ended early on hiragana ({gate.get('early')})")
    check(gate.get("k") is None, f"{tag}: katakana skipped after a hiragana fail")
    check((gate.get("h") or {}).get("idk") == 3 and (gate.get("h") or {}).get("seen") == 3, f"{tag}: three IDKs counted apart {gate.get('h')}")
    check([r[1] for r in gate.get("rows", [])] == ["idk", "idk", "idk"], f"{tag}: rows carry r = idk {gate.get('rows')}")
    check(took < 6, f"{tag}: a non-reader is done in seconds ({took:.1f} s)")
    res = await page.inner_text('.plc')
    check("Machi starts with hiragana" in res and "know" not in res.lower().replace("already know", ""), f"{tag}: result line, no IDK count on screen")
    check(not errors, f"{tag}: no page errors {errors[:2]}")
    await page.screenshot(path=str(OUT / f"idk-gate-result-{tag}.png"))
    await ctx.close()

async def practice_run(browser, vp, scheme):
    tag = f"{vp}-{scheme}"
    ctx, page, errors = await open_app(browser, vp, scheme)
    await page.click('#start')
    await page.wait_for_selector('.plc')
    for i in range(3):  # no hiragana, no katakana, no words: straight into the first session
        await page.click('.plc .opt[data-i="0"]')
        await page.wait_for_function("q => M.app.current() !== 'placement' || M.exPlacement._step !== q", arg=f"q{i}")
    await page.wait_for_function("() => M.app.current() === 'session'")
    done = False
    for step in range(160):
        s = await state(page)
        if s.get("scr") != "session":
            break
        intro = await page.locator('.trial.is-prac').count()
        scored = s.get("phase") == "trial" and not s.get("prac") and not s.get("pracEnd") and s.get("fmt") != "study" and not intro
        has = await page.locator('.trial [data-act="idk"]:visible').count()
        if scored and has:
            n0 = await page.evaluate("() => M.store.state.log.length")
            await page.screenshot(path=str(OUT / f"idk-trial-{tag}.png"))
            check(await fits(page), f"{tag}: scored {s['ex']} {s['fmt']} with IDK fits {await overflow(page)}")
            await page.click('.trial [data-act="idk"]')
            await page.wait_for_function("() => { const R = M.app.runner._R(); return R && (R.phase === 'repro' || R.phase === 'feedback'); }")
            fb = await page.evaluate("""() => { const f = document.querySelector('.fbzone .fb'); return f ? { cls: f.className, text: f.innerText,
              wrongMarks: document.querySelectorAll('.trial .opt.is-wrong').length, ask: (document.querySelector('.repro-ask') || {}).textContent || null } : null; }""")
            check(fb is not None and "fb-info" in fb["cls"] and "fb-wrong" not in fb["cls"], f"{tag}: verdict is info, not wrong {fb and fb['cls']}")
            check(fb is not None and fb["text"].replace("\n", " ").startswith("→ Here it is"), f"{tag}: reads '→ Here it is' {fb and fb['text'][:60]!r}")
            check(fb is not None and "Your answer" not in fb["text"] and "✕" not in fb["text"] and "Not this time" not in fb["text"], f"{tag}: no ✕ and no Your answer")
            check(fb is not None and fb["wrongMarks"] == 0, f"{tag}: no option marked wrong")
            check(fb is not None and fb["ask"] is not None and fb["ask"].startswith("Now ") and "miss" not in fb["ask"], f"{tag}: reproduce prompt in plain words {fb and fb['ask']!r}")
            le = await page.evaluate("n => M.store.state.log.slice(n)", n0)
            row = le[-1] if le else {}
            check(row.get("correct") is False and row.get("rtMs") is None, f"{tag}: log row is a miss without RT {row}")
            await page.screenshot(path=str(OUT / f"idk-reveal-{tag}.png"))
            # finish the reproduce step and go on
            for _ in range(6):
                s2 = await state(page)
                if s2.get("phase") == "trial" and s2.get("id") != s.get("id"):
                    break
                await act(page, s2)
                await page.wait_for_timeout(150)
            s3 = await state(page)
            check(s3.get("id") != s.get("id"), f"{tag}: the session moves on after the reproduce step")
            done = True
            break
        await act(page, s)
        await page.wait_for_timeout(120)
    check(done, f"{tag}: reached a scored choice with I don't know")
    check(not [e for e in errors if "favicon" not in e], f"{tag}: no page errors {errors[:2]}")
    await ctx.close()

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        for vp, scheme in [("phone", "dark"), ("desktop", "light")]:
            await gate_run(browser, vp, scheme)
            await practice_run(browser, vp, scheme)
        await browser.close()
    save("shell_idk.json", LOG)
    print("\n".join(LOG))
    print(f"{len(LOG) - len(FAILS)}/{len(FAILS)}")
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
