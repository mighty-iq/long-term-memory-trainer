"""The Shelf, second half, in the browser (CONTRACTS-5 §3–§4): actions other owners add to a book's page (a book action
and an idea action, a promise that waits, an error reported), "learn word for word" on an idea, the split-the-idea offer
(split and keep), a long text as a series (the chooser, then the next part), learn all of this one by a date, and the
hold-out moment (ready on the Shelf, revealed once on the book). Screens at 390x844, 360x640 and 1366x768, night and day.
Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/ex_shelf_v2.py [actions|split|series|by|reveal ...]"""
import asyncio, json, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from playwright.async_api import async_playwright
from ex_shelf import open_app, go_shelf, shot, theme, OUTD
from shell_common import Checks

DAY = 86400000
READ = """([docId, sec]) => { const st = M.store.state, d = M.shelf.cache.docs[docId], now = Date.now();
  d.ideas.filter(x => !sec || x.section === sec).forEach(x => { const k = M.shelf.key(d.id, x); if (!st.items[k]) st.items[k] = M.shelf.newRec(now - 9 * 86400000, M.shelf.heldNow(st, d, x) ? { held: 1 } : { fsrs: M.fsrs.review(null, 3, now - 9 * 86400000) }); });
  M.store.save('t'); }"""

async def actions(b, c):
    ctx, page, errors = await open_app(b, "phone")
    await page.evaluate("() => { M.app.shelf.addStarter('st-sky'); }")
    await page.evaluate(READ, ["st-sky", None])
    await page.evaluate("""() => { window.__runs = [];
      M.shelfUI.actions.register({ id: 'test-book', where: 'book', label: (d) => 'Book action for ' + d.title.slice(0, 10), visible: (d, st) => !!st.mat.docs[d.id],
        run: (d, ctx) => new Promise((res) => setTimeout(() => { window.__runs.push(['book', d.id, ctx.where]); ctx.say('Done: ' + d.id); res(); }, 300)) });
      M.shelfUI.actions.register({ id: 'test-idea', where: 'idea', label: (d, it) => 'Idea action', visible: (d, st, it) => it.kind !== 'step',
        run: (d, ctx) => { window.__runs.push(['idea', ctx.idea.id]); throw new Error('boom'); } }); }""")
    await page.evaluate("() => M.app.go('shelf', { view: 'book', id: 'st-sky' })")
    await page.wait_for_selector('[data-sec="actions"]')
    held = await page.evaluate("() => M.shelf.sample(M.shelf.cache.docs['st-sky']).held")
    listed = await page.evaluate("() => Array.from(document.querySelectorAll('.sh-idea[data-idea]')).map(e => e.getAttribute('data-idea'))")
    c.ok(not set(held) & set(listed), f"actions: set-aside ideas never listed ({held} vs {listed[:4]}…)")
    btn = page.locator('[data-action="test-book"]')
    c.ok(await btn.count() == 1, "actions: the book action shows")
    await btn.click()
    c.ok(await btn.is_disabled(), "actions: the button waits while run's promise is open")
    await page.wait_for_function("() => window.__runs.length >= 1")
    await page.wait_for_selector('.sh-acts .sh-msg .sh-note')
    c.ok("Done: st-sky" in await page.inner_text('.sh-acts .sh-msg'), "actions: ctx.say writes the status line")
    await page.click('.sh-ideas summary')
    await shot(page, "v2-actions-phone")
    first = page.locator('[data-action="test-idea"]').first
    await first.click()
    await page.wait_for_function("() => window.__runs.length >= 2")
    await page.wait_for_selector('.sh-acts .sh-msg .sh-note')
    msg = await page.inner_text('.sh-acts .sh-msg')
    c.ok("did not work" in msg, f"actions: a failing action is reported ({msg[:60]})")
    # learn word for word, through the page's own idea action
    await page.evaluate("() => M.app.go('shelf', { view: 'book', id: 'st-sky' })")
    await page.click('.sh-ideas summary')
    mark = page.locator('[data-action="wfw-mark"]').first
    await mark.click()
    await page.wait_for_selector('[data-sec="vb"]')
    vb = await page.evaluate("() => M.store.state.mat.docs['st-sky'].vb")
    c.ok(isinstance(vb, list) and len(vb) == 1, f"actions: learn word for word marks the idea ({vb})")
    await shot(page, "v2-vb-phone")
    c.ok(not errors, f"actions: errors {errors[:3]}")
    await ctx.close()

async def split(b, c):
    for vp, th in (("phone", "night"), ("desktop", "day")):
        ctx, page, errors = await open_app(b, vp)
        await theme(page, th)
        did = await page.evaluate("""() => { const ok = (d) => { const s = M.shelf.sample(d); return d.ideas.some(x => M.shelf.splitParts(x, d.lang) && s.held.concat(s.twins).indexOf(x.id) < 0); };
          const st = M.starterShelf.find(x => ok(M.shelfForms.fromStarter(x))); M.app.shelf.addStarter(st.id); return st.id; }""")
        await page.evaluate(READ, [did, None])
        idea = await page.evaluate("""(did) => { const st = M.store.state, d = M.shelf.cache.docs[did], s = M.shelf.sample(d);
          const it = d.ideas.find(x => M.shelf.splitParts(x, d.lang) && s.held.concat(s.twins).indexOf(x.id) < 0);
          st.items[M.shelf.key(d.id, it)].sp = { at: Date.now(), why: M.shelf.SPLIT_WHY }; M.store.save('t'); window.__split = []; M.shelf.on('split', (e) => window.__split.push(e)); return it.id; }""", did)
        await page.evaluate("did => M.app.go('shelf', { view: 'book', id: did })", did)
        await page.wait_for_selector('[data-sec="split"]')
        await shot(page, f"v2-split-offer-{vp}-{th}")
        if vp == "phone":
            await page.click('[data-act="split-yes"]')
            await page.wait_for_selector('.sh-note')
            r = await page.evaluate("([did, id]) => { const d = M.shelf.cache.docs[did]; return { ids: d.ideas.map(x => x.id), ev: window.__split, sample: !!d.sample }; }", [did, idea])
            c.ok(idea + "a" in r["ids"] and idea + "b" in r["ids"] and idea not in r["ids"], f"split: two halves in the idea's place ({r['ids'][:8]})")
            c.ok(len(r["ev"]) == 1 and r["ev"][0]["from"] == idea, f"split: the event fired ({r['ev']})")
            c.ok(r["sample"], "split: the hold-out sample is kept with the document")
            c.ok(await page.locator('[data-sec="split"]').count() == 0, "split: the offer is gone")
            await shot(page, f"v2-split-done-{vp}")
        else:
            await page.click('[data-act="split-no"]')
            await page.wait_for_selector('.page.shelf[data-view=book]')
            no = await page.evaluate("([did, id]) => { const d = M.shelf.cache.docs[did], r = M.store.state.items[M.shelf.key(d.id, d.ideas.find(x => x.id === id))]; return { sp: !!r.sp, spNo: !!r.spNo }; }", [did, idea])
            c.ok(not no["sp"] and no["spNo"], f"split: keep as one declines ({no})")
        c.ok(not errors, f"split {vp}: errors {errors[:3]}")
        await ctx.close()

LONG = "\n\n".join("# Chapter %d\n\n" % (k + 1) + "\n\n".join(" ".join("The %s keeper of shed %d counts %d lamps before dawn every day." % (w, k, i) for i in range(12)) for w in ("old", "young", "quiet", "tall", "busy", "kind", "brave", "calm", "loud", "wise", "small", "proud", "shy", "glad", "slow", "quick", "plain", "grand", "fair", "bold"))
                   for k in range(8))

async def series(b, c):
    ctx, page, errors = await open_app(b, "phone")
    words = await page.evaluate("t => M.importer.countWords(t)", LONG)
    c.ok(words > 20000, f"series: the test text is long ({words} words)")
    await go_shelf(page, {"view": "add", "mode": "paste"})
    await page.fill("textarea.sh-paste", LONG)
    await page.click('[data-act="add"]')
    await page.wait_for_selector('[data-sec="chooser"]', timeout=10000)
    parts = await page.locator('[data-sec="chooser"] li').count()
    c.ok(parts >= 2, f"series: a chooser with the parts ({parts})")
    await shot(page, "v2-series-chooser-phone")
    await page.click('[data-part="0"]')
    await page.wait_for_selector('[data-sec="series"]')
    m = await page.evaluate("() => { const ms = M.app.shelf.metas(); return ms.map(x => ({ title: x.title, series: x.series })); }")
    c.ok(len(m) == 1 and m[0]["series"]["k"] == 0, f"series: the chosen part is the source ({m})")
    await page.wait_for_selector('[data-act="series-next"]', timeout=5000)
    await shot(page, "v2-series-book-phone")
    await page.click('[data-act="series-next"]')
    await page.wait_for_function("() => M.app.shelf.metas().length === 2", timeout=5000)
    m2 = await page.evaluate("() => M.app.shelf.metas().map(x => x.series && x.series.k)")
    c.ok(sorted(m2) == [0, 1], f"series: the next part joins as its own source ({m2})")
    side = await page.evaluate("() => M.docstore && M.docstore.peek ? !!M.docstore.peek(M.app.shelf.metas()[0].series.id) : null")
    c.ok(side is not False, f"series: the parts wait in the document store ({side})")
    c.ok(not errors, f"series: errors {errors[:3]}")
    await ctx.close()

async def by(b, c):
    for vp, th in (("narrow", "night"), ("desktop", "day")):
        ctx, page, errors = await open_app(b, vp)
        await theme(page, th)
        await page.evaluate("() => { M.app.shelf.addStarter('st-roads'); }")
        await page.evaluate("() => M.app.go('shelf', { view: 'book', id: 'st-roads' })")
        await page.wait_for_selector('[data-sec="by"] input[type=date]')
        iso = await page.evaluate("() => { const d = new Date(Date.now() + 10 * 86400000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }")
        await page.fill('[data-sec="by"] input[type=date]', iso)
        await page.click('[data-act="by-set"]')
        await page.wait_for_selector('[data-act="by-clear"]')
        line = await page.inner_text('[data-sec="by"]')
        c.ok("By " in line and "a day" in line and "95%" in line, f"by {vp}: the pacing line ({line[:120]!r})")
        meta = await page.evaluate("() => M.store.state.mat.docs['st-roads'].by - M.util.dayIndex(Date.now(), new Date().getTimezoneOffset())")
        c.ok(meta == 10, f"by {vp}: the date is stored as a day ({meta})")
        await shot(page, f"v2-by-{vp}-{th}")
        await page.click('[data-act="by-clear"]')
        await page.wait_for_selector('[data-act="by-set"]')
        c.ok(await page.evaluate("() => M.store.state.mat.docs['st-roads'].by == null"), f"by {vp}: cleared")
        c.ok(not errors, f"by {vp}: errors {errors[:3]}")
        await ctx.close()

async def reveal(b, c):
    for vp, th in (("phone", "night"), ("phone", "day"), ("desktop", "night")):
        ctx, page, errors = await open_app(b, vp)
        await theme(page, th)
        await page.evaluate("() => { M.app.shelf.addStarter('st-tardigrade'); }")
        await page.evaluate(READ, ["st-tardigrade", None])
        await page.evaluate("""() => { const st = M.store.state, d = M.shelf.cache.docs['st-tardigrade'], s = M.shelf.sample(d), now = Date.now();
          s.held.forEach((id, i) => { const r = st.items[M.shelf.key(d.id, d.ideas.find(x => x.id === id))]; r.ho = { p7: [now - 2 * 86400000, i % 2] }; });
          s.twins.forEach((id) => { const r = st.items[M.shelf.key(d.id, d.ideas.find(x => x.id === id))]; r.ho = { p7: [now - 2 * 86400000, 1] }; });
          M.store.save('t'); }""")
        await go_shelf(page)
        c.ok(await page.locator('[data-ready="st-tardigrade"]').count() == 1, f"reveal {vp} {th}: the Shelf says a result is ready")
        await shot(page, f"v2-ready-{vp}-{th}")
        await page.click('[data-act="see-ready"]')
        await page.wait_for_selector('[data-sec="reveal"]')
        txt = await page.inner_text('[data-sec="reveal"]')
        c.ok("Ideas you practised" in txt and "set aside" in txt and "discord.gg/chmr" in txt, f"reveal {vp} {th}: both groups and the invitation ({txt[:80]!r})")
        await shot(page, f"v2-reveal-{vp}-{th}")
        await page.click('[data-act="reveal-got"]')
        await page.wait_for_selector('.page.shelf[data-view=book]')
        c.ok(await page.locator('[data-sec="reveal"]').count() == 0, f"reveal {vp} {th}: shown once")
        c.ok(not errors, f"reveal {vp} {th}: errors {errors[:3]}")
        await ctx.close()

SCEN = {"actions": actions, "split": split, "series": series, "by": by, "reveal": reveal}

async def main(names):
    c = Checks("ex_shelf_v2")
    OUTD.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for n in names:
            print("==", n)
            try: await SCEN[n](b, c)
            except Exception as e: c.ok(False, f"{n}: {e!r}")
        await b.close()
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main(sys.argv[1:] or list(SCEN))))
