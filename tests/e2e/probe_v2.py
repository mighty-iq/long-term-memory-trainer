"""v2.0 measurement in the browser (CONTRACTS-5 §3–§4): the Story check (tutorial with its practice sentence, reading,
the quick sums, telling the story back) and the Line span (tutorial, five lines typed back) run end to end for a player
who follows Word for word, keep only numbers, and fit 390x844, 360x640 and 640x360; the Meters page opens with both
readouts for every followed district (stubbed district rows) at four sizes in light and dark.
Run: tools/with-browser.sh python3 tests/e2e/probe_v2.py"""
import asyncio, sys
from playwright.async_api import async_playwright
from msr_common import open_app, setup, force, start, state, fits, overflow, small_targets, save, OUT

FAILS, LOG = [], []
def check(cond, msg):
    LOG.append(("ok " if cond else "FAIL ") + msg)
    if not cond:
        FAILS.append(msg)

FOLLOW = r"""(o) => { const st = M.store.state, now = Date.now(); for (const t of o.tracks) M.track.setFollow(st, t, true, now); M.store.save('e2e'); return M.probes.typesFor(st); }"""
FAST = "() => { M.probeTasks.sp.params.readBase = 300; M.probeTasks.sp.params.readPerWord = 40; return true; }"
SECRET = "zebrapancake"

async def theme(page, scheme):
    """light runs in the day look, dark in the night look (the app's own setting; it does not follow the system)"""
    await page.evaluate("t => M.store.setSettings({ theme: t })", "day" if scheme == "light" else "night")
    await page.wait_for_timeout(100)

async def click(page, sel):
    await page.locator(sel).first.click()
    await page.wait_for_timeout(120)

async def walk(page, tag, shots, fit_vp):
    """Answer the visible probe steps until the session leaves the probe; returns the steps seen."""
    seen = []
    for _ in range(80):
        s = await state(page)
        if s.get("scr") != "session" or s.get("none") or s.get("ex") != "probe":
            break
        step = s.get("step")
        if step not in seen:
            seen.append(step)
            if shots:
                await page.screenshot(path=str(OUT / f"pb2-{tag}-{len(seen):02d}-{step}.png"))
            if fit_vp and step in ("wr-read", "wr-recall", "sp-run", "wr-fill"):
                ok = await fits(page)
                check(ok, f"{tag}: {step} fits without scrolling {'' if ok else await overflow(page)}")
                small = await small_targets(page)
                check(not small, f"{tag}: {step} targets are 44 px or more {small}")
        if step == "intro":
            await click(page, '.pb-rate-b[data-rate="3"]')
        elif step == "inst":
            if await page.locator('[data-prac="hide"]').count():
                await click(page, '[data-prac="hide"]')
                await page.fill('.wr-text', 'On Friday Tom bought three green apples')
                await click(page, '[data-prac="check"]')
                check(await page.locator('.wr-fb').count() == 1, f"{tag}: the story tutorial gives feedback on the practice sentence")
                await click(page, '[data-prac="continue"]')
            elif await page.locator('[data-prac="show"]').count():
                await click(page, '[data-prac="show"]')
                await page.wait_for_selector('.sp-in', timeout=8000)
                await page.fill('.sp-in', 'The baker found two keys in the garden.')
                await click(page, '[data-prac="check"]')
                check(await page.locator('.sp-fb').count() == 1, f"{tag}: the span tutorial gives feedback on the practice line")
                await click(page, '[data-prac="continue"]')
            else:
                await click(page, '[data-act="go"]')
        elif step == "wr-read":
            await click(page, '[data-act="read-done"]')
        elif step == "wr-fill":
            cur = s.get("cur") or {}
            await click(page, f'.wr-opts [data-opt="{cur.get("answerIdx", 0)}"]')
        elif step == "wr-recall":
            await page.fill('.wr-text', 'Ada went to the bakery on a windy day for bread. ' + SECRET)
            await click(page, '[data-act="recall-done"]')
        elif step == "sp-run":
            cur = s.get("cur") or {}
            if cur.get("phase") == "type":
                await page.fill('.sp-in', cur.get("text", "") if cur.get("k", 0) < 3 else SECRET)
                await page.press('.sp-in', 'Enter')
            else:
                await page.wait_for_timeout(150)
        elif step == "end":
            await click(page, '[data-act="go"]')
        else:
            await page.wait_for_timeout(150)
    return seen

async def probe_run(browser, vp, scheme, shots):
    tag = f"{vp}-{scheme}"
    ctx, page, errors = await open_app(browser, vp, scheme)
    await setup(page)
    await theme(page, scheme)
    types = await page.evaluate(FOLLOW, {"tracks": ["wfw"]})
    check("wr" in types and "sp" in types, f"{tag}: following Word for word adds the Story check and the Line span ({types})")
    await page.evaluate(FAST)
    for p in ("wr", "sp"):
        await force(page, p, tut=True)
        await start(page)
        await page.wait_for_timeout(400)
        seen = await walk(page, f"{tag}-{p}", shots, vp in ("narrow", "sideways", "phone"))
        want = ["intro", "inst", "wr-read", "wr-fill", "wr-recall"] if p == "wr" else ["intro", "inst", "sp-run"]
        check(all(x in seen for x in want), f"{tag}: {p} ran its steps {seen}")
        await page.evaluate("() => { if (M.app.runner.running()) M.app.runner.finish(true); }")
        await page.wait_for_timeout(300)
        await page.evaluate("() => M.app.go('home')")
        await page.wait_for_timeout(200)
    rec = await page.evaluate("""() => { const P = M.store.state.probes, w = Object.values(P).find(r => r && r.p === 'wr'), s = Object.values(P).find(r => r && r.p === 'sp');
      return { w: w && w.parts.main && w.parts.main.sc, s: s && s.parts.main && s.parts.main.sc, ls: Object.keys(localStorage).map(k => localStorage.getItem(k) || '').join('|') }; }""")
    check(bool(rec["w"]) and isinstance(rec["w"].get("gist"), (int, float)) and isinstance(rec["w"].get("verb"), (int, float)), f"{tag}: the story's tell-back is kept as gist and exact-word numbers {rec['w']}")
    check(bool(rec["s"]) and rec["s"].get("n") == 5, f"{tag}: the span kept five lines' numbers {rec['s']}")
    check(SECRET not in rec["ls"], f"{tag}: no typed text in the save")
    check(not errors, f"{tag}: no page errors {errors[:3]}")
    await ctx.close()

STUB = r"""() => {
  const st = M.store.state, now = Date.now(), DAY = 86400000;
  for (const t of ['wfw', 'mat']) M.track.setFollow(st, t, true, now - 50 * DAY);
  let s = 7;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const items = (track, nT, nH, pT, pH) => { const out = []; for (let i = 0; i < nT; i++) out.push({ id: track + '/t' + i, track, doc: 'd1', held: false, kind: track === 'wfw' ? 'twin' : undefined, firstMet: now - (45 - i) * DAY, checks: [{ at: now - (37 - i) * DAY, day: 7, ok: track === 'wfw' ? Math.min(1, pT + 0.1 * rnd()) : (rnd() < pT ? 1 : 0), form: 'cz', cueFree: true }] });
    for (let i = 0; i < nH; i++) out.push({ id: track + '/h' + i, track, doc: 'd1', held: true, firstMet: now - (45 - i) * DAY, checks: [{ at: now - (38 - i) * DAY, day: 7, ok: track === 'wfw' ? Math.max(0, pH + 0.1 * rnd()) : (rnd() < pH ? 1 : 0), form: 'cz', cueFree: true }] }); return out; };
  const firsts = (track) => { const a = []; for (let d = 1; d < 40; d++) for (let i = 0; i < 3; i++) a.push({ id: track + '/f' + d + i, track, firstMet: now - (41 - d) * DAY, at: now - (40 - d) * DAY + i * 60000, ok: rnd() < 0.6 ? 1 : 0, form: 'cz', cueFree: true, d: 1 }); return a; };
  const reviews = (track) => { const a = []; for (let d = 1; d < 40; d++) for (let i = 0; i < 6; i++) a.push({ id: track + '/r' + i, track, at: now - (40 - d) * DAY + i * 90000, gap: 2, S: 4, ok: rnd() < 0.8 ? 1 : 0, form: 'cz', cueFree: true }); return a; };
  M.wfw.measureData = () => ({ track: 'wfw', items: items('wfw', 8, 6, 0.85, 0.3), firsts: firsts('wfw'), reviews: reviews('wfw') });
  M.shelf.measureData = () => ({ track: 'mat', items: items('mat', 10, 3, 0.9, 0.2), firsts: firsts('mat'), reviews: reviews('mat') });
  for (let d = 0; d < 40; d++) st.sessions.push({ id: 'h' + d, start: now - (40 - d) * DAY, end: now - (40 - d) * DAY + 6e5, activeMs: 6e5, n: 50, correct: 40, newN: 8 });
  M.store.save('e2e');
  return M.track.followed(st);
}"""

async def meters(browser, vp, scheme):
    tag = f"{vp}-{scheme}"
    ctx, page, errors = await open_app(browser, vp, scheme)
    await setup(page)
    await theme(page, scheme)
    fol = await page.evaluate(STUB)
    await page.evaluate("() => M.app.go('meters')")
    await page.wait_for_timeout(500)
    for t in fol:
        n = await page.locator(f'.mt-dist[data-district="{t}"] .mt-ro').count()
        check(n == (2 if t != "*" else 1), f"{tag}: {t} shows its readouts ({n})")
    order = await page.evaluate("() => Array.from(document.querySelectorAll('.mt-dist')).map(e => e.getAttribute('data-district'))")
    check(order == ['ja', 'wfw', 'mat', '*'], f"{tag}: districts in one order: Japanese, Word for word, the Shelf ({order})")
    jt = await page.locator('.mt-dist[data-district="ja"] [data-ro="kept"] .mt-sen').inner_text()
    check("Word keeper" in jt, f"{tag}: Japanese kept says it compares with the Word keeper's words: {jt[:80]}")
    xp = await page.locator('.mt-dist[data-district="wfw"] [data-xp="arm"]').count()
    check(xp == 1, f"{tag}: Word for word shows its meaning-first experiment line ({xp})")
    n_all = await page.locator('.mt-dist[data-district="*"]').count()
    check(n_all == 1, f"{tag}: all districts together get their own card")
    kept = await page.locator('.mt-dist[data-district="wfw"] [data-ro="kept"] .mt-sen').inner_text()
    check("Trained" in kept and "set aside" in kept, f"{tag}: Word for word's kept readout in plain words: {kept[:90]}")
    keep = await page.locator('.mt-dist[data-district="mat"] [data-ro="keeping"] .mt-sen').inner_text()
    check("points" in keep, f"{tag}: the Shelf's keeping readout gives a bound in points: {keep[:90]}")
    wide = await page.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1")
    check(wide, f"{tag}: no sideways overflow")
    await page.screenshot(path=str(OUT / f"pb2-meters-{tag}.png"), full_page=True)
    check(not errors, f"{tag}: no page errors {errors[:3]}")
    await ctx.close()

RESULTS = r"""() => {
  const st = M.store.state, now = Date.now(), DAY = 86400000;
  st.items['w:0001#mean'] = st.items['w:0001#mean'] || { first: now - 3 * DAY };
  st.items['wfw/e1-01#vb'] = { first: now - 4 * DAY }; st.items['mat/d1.i1#cz'] = { first: now - 5 * DAY }; st.items['mat/d1.i2#cz'] = { first: now };
  st.log.push({ id: 'RZ1-1', key: 'w:0001#mean', fmt: 'type', correct: true, at: now - 50000 });
  st.log.push({ id: 'RZ1-2', key: 'wfw/e1-01#vb', ex: 'wfw', correct: true, ns: 1, x: { sh: 100, st: 'review' }, at: now - 40000 });
  st.log.push({ id: 'RZ1-3', key: 'mat/d1.i1#cz', ex: 'shelf', fmt: 'cz', correct: false, at: now - 30000 });
  st.log.push({ id: 'RZ1-4', key: 'mat/d1.i2#cz', ex: 'shelf', fmt: 'study', correct: true, at: now - 20000 });
  const t = M.store.totals(now), r = M.app.results.compute({ id: 'runZ', start: now - 60000, eng: ['RZ1'], n: 3, mode: 'guided', activeMs: 60000 }, { segs: [] }, t, t, { counted: true });
  M.app.go('results', r);
  return r.head;
}"""

async def results_town(browser, vp, scheme):
    tag = f"{vp}-{scheme}"
    ctx, page, errors = await open_app(browser, vp, scheme)
    await setup(page)
    await theme(page, scheme)
    fol = await page.evaluate(STUB)
    await page.evaluate("() => M.app.go('town')")
    await page.wait_for_timeout(400)
    nd = await page.locator('.hpanel[data-panel="meters"] .mt-hdist li').count()
    n3 = await page.locator('.hpanel[data-panel="meters"] .mt-chip').count()
    check(nd == len([t for t in fol if t != '*']) and n3 == 3, f"{tag}: Town's strip has one line per district ({nd}) and still three distance chips ({n3})")
    await page.screenshot(path=str(OUT / f"pb2-town-{tag}.png"), full_page=True)
    head = await page.evaluate(RESULTS)
    await page.wait_for_timeout(400)
    seen = await page.evaluate("""() => { const hd = document.querySelector('.res-head'), nx = document.querySelector('.res-next'); if (!hd) return null;
      const a = hd.getBoundingClientRect(), b = nx ? nx.getBoundingClientRect() : { top: innerHeight }; return { top: a.top, bottom: a.bottom, next: b.top, h: innerHeight, scrolled: scrollY }; }""")
    check(bool(seen) and seen["top"] >= 0 and seen["bottom"] <= min(seen["h"], seen["next"]) and seen["scrolled"] == 0, f"{tag}: the results headline is in view without scrolling, clear of Back to Today ({seen})")
    check(head == "From earlier days: 2 of 3 came back today", f"{tag}: the results headline counts every district ({head})")
    n = await page.locator('.res-districts li').count()
    check(n == 3, f"{tag}: one results line per district ({n})")
    await page.screenshot(path=str(OUT / f"pb2-results-{tag}.png"))
    cup = await page.evaluate("() => { const t = M.store.totals(Date.now()); return M.app.results.compute({ id: 'runC', start: Date.now() - 9000, eng: ['RC1'], n: 0, mode: 'cup', cup: { week: '2026-W51', parts: [] }, activeMs: 5000 }, { segs: [] }, t, t, { counted: false }).head; }")
    check(cup == "Weekly Cup not started: it stays open to play this week", f"{tag}: a Cup left before any answer reads as not started ({cup})")
    check(not errors, f"{tag}: no page errors {errors[:3]}")
    await ctx.close()

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        await probe_run(b, "phone", "light", True)
        await probe_run(b, "narrow", "dark", False)
        await probe_run(b, "sideways", "light", True)
        for vp, sc in [("phone", "dark"), ("narrow", "light"), ("sideways", "dark"), ("desktop", "light"), ("desktop", "dark")]:
            await meters(b, vp, sc)
        for vp, sc in [("phone", "dark"), ("narrow", "light"), ("sideways", "light"), ("desktop", "dark")]:
            await results_town(b, vp, sc)
        await b.close()
    save("pb2.json", {"log": LOG})
    (OUT / "pb2.log").write_text("\n".join(LOG))
    print(f"{len(LOG) - len(FAILS)} ok, {len(FAILS)} failed")
    for f in FAILS[:40]:
        print("FAIL", f)
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
