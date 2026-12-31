"""Districts (CONTRACTS-4 §2-3, PLAN-v2 §12 M1; c2): a v1.1 save (tests/unit/fixtures/v11-save-d10.json, written by the
v1.1 store) loads as schema 3 with every record and Japanese followed, and reaches You → Districts and adds a district in
three taps; a fresh player reaches the same page from Today's first-run doors in two; following, resting and the last
district that cannot rest; the plan gives a followed district its own step; the doors start Word for word and open the
Shelf; the document store keeps a document across a reload and runs from memory in a sandboxed preview, with its notice.
Screenshots of Today, You and Districts at 390x844, 360x640, 640x360 and 1366x768, night and day (out/districts-*.png).
Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/districts_flow.py"""
import asyncio, json, sys, time
from playwright.async_api import async_playwright
from org_common import SHIFT
from lib import OUT, ROOT, VIEWPORTS, app_url, save_json

FAILS, LOG = [], []
def check(cond, msg):
    LOG.append(("ok " if cond else "FAIL ") + msg)
    if not cond:
        FAILS.append(msg)

DUMP = json.loads((ROOT / "tests/unit/fixtures/v11-save-d10.json").read_text(encoding="utf-8"))
READY = "document.documentElement.getAttribute('data-ready') === '1'"

async def open_app(browser, vp="phone", scheme="dark"):
    ctx = await browser.new_context(viewport=VIEWPORTS[vp], color_scheme=scheme, has_touch=vp != "desktop")
    await ctx.add_init_script(SHIFT)
    page = await ctx.new_page()
    page.set_default_timeout(90000)
    errors = []
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    await page.goto(app_url(), timeout=180000)
    await page.wait_for_function(READY, timeout=180000)
    await welcome(page)
    return ctx, page, errors

async def welcome(page):
    if await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    lt = page.locator('.chimera-light button')
    if await lt.count():
        try: await lt.first.click(timeout=2000)
        except Exception: pass

# this tab stops writing, the v1.1 save goes into storage, and the app boots on it
async def load_v11(page):
    await page.evaluate("d => { M.store._rt.mode = 'memory'; localStorage.clear(); for (const k in d) localStorage.setItem(k, d[k]); }", DUMP)
    await page.reload(timeout=180000)
    await page.wait_for_function(READY, timeout=180000)
    await welcome(page)

async def theme(page, t):
    await page.evaluate("t => { M.store.setSettings({ theme: t }); M.app.applyTheme(t); M.app.go(M.app.current(), null, { replace: true }); }", t)
    await page.wait_for_timeout(150)

CARDS = """() => Array.from(document.querySelectorAll('.dist-card')).map(c => ({ track: c.dataset.track, state: c.dataset.state,
  title: (c.querySelector('h2') || {}).textContent, acts: Array.from(c.querySelectorAll('button')).map(b => b.dataset.act),
  minH: Math.min(999, ...Array.from(c.querySelectorAll('button')).map(b => b.getBoundingClientRect().height)), only: /only district/.test(c.textContent) }))"""
NOHS = "() => document.documentElement.scrollWidth <= innerWidth + 1"
FOLLOWED = "() => M.track.followed(M.store.state)"
STORED = "() => { const s = M.store.readStored(); return s && s.profile && s.profile.tracks ? Object.keys(s.profile.tracks).filter(k => s.profile.tracks[k].active).sort() : null; }"

async def shot(page, name):
    OUT.mkdir(exist_ok=True)
    await page.screenshot(path=str(OUT / f"districts-{name}.png"), full_page=True)

async def tap(page, sel):
    await page.locator(sel).first.click()
    await page.wait_for_timeout(120)

async def v11_flow(browser):
    ctx, page, errors = await open_app(browser, "phone", "dark")
    want = await page.evaluate("""d => { const S = M.store.create({ storage: { getItem: k => (k in d ? d[k] : null), setItem() {}, removeItem() {} }, session: null, version: '0.1.0', listen: false, tab: 'x' });
      return { items: Object.keys(S.state.items).length, log: S.state.log.length, sessions: S.state.sessions.length }; }""", DUMP)
    await load_v11(page)
    st = await page.evaluate("() => ({ schema: M.store.state.schema, mode: M.store.mode, items: Object.keys(M.store.state.items).length, log: M.store.state.log.length, sessions: M.store.state.sessions.length, tracks: M.store.state.profile.tracks })")
    check(st["mode"] == "local" and st["schema"] == 3, f"v1.1 save: loads as schema 3 ({st['schema']}, {st['mode']})")
    check(st["items"] == want["items"] and st["log"] == want["log"] and st["sessions"] == want["sessions"], f"v1.1 save: every record kept ({st['items']} items, {st['log']} log rows, {st['sessions']} sessions)")
    check(list(st["tracks"].keys()) == ["ja"] and st["tracks"]["ja"]["active"], "v1.1 save: Japanese followed, nothing else")
    others = await page.evaluate("() => M.track.list().filter(t => t.id !== 'ja').map(t => t.id)")
    check(len(others) >= 1, f"another district is registered ({others})")
    others = (["wfw"] if "wfw" in others else []) + [o for o in others if o != "wfw"]
    await page.evaluate("() => M.app.go('home', null, { replace: true })")
    await shot(page, "v11-today-phone-night")
    t0, taps = time.time(), 0
    await tap(page, 'a.tab[data-tab="you"]'); taps += 1
    first = await page.evaluate("() => { const a = document.querySelector('.you-list a.you-row'); return a ? [a.dataset.go, a.innerText] : null; }")
    check(first and first[0] == "districts", f"You: Districts is the first row ({first})")
    await shot(page, "v11-you-phone-night")
    await tap(page, 'a.you-row[data-go="districts"]'); taps += 1
    check(await page.evaluate("() => M.app.current()") == "districts", "You → Districts opens the page")
    cards = await page.evaluate(CARDS)
    order = [c["track"] for c in cards]
    check(order[0] == "ja" and ("wfw" not in order or "mat" not in order or order.index("wfw") < order.index("mat")), f"Districts: Japanese, then Word for word, then the Shelf ({order})")
    check(cards[0]["state"] == "on" and cards[0]["only"] and "rest" not in cards[0]["acts"], "Districts: Japanese in the sessions; the only district cannot rest")
    check(all(c["state"] == "none" and "follow" in c["acts"] for c in cards[1:]), "Districts: the others can be added")
    check(all(c["minH"] >= 44 for c in cards if c["acts"]), "Districts: buttons are at least 44 px tall")
    await shot(page, "v11-districts-phone-night")
    add = others[0]
    await tap(page, f'button[data-act="follow"][data-track="{add}"]'); taps += 1
    took = time.time() - t0
    msg = await page.evaluate("() => (document.querySelector('.dist-msg') || {}).textContent")
    check(add in await page.evaluate(FOLLOWED) and await page.evaluate(STORED) == sorted(["ja", add]), f"adding {add}: followed and saved ({msg})")
    check(taps == 3 and took < 120, f"v1.1 save: Today → district added in {taps} taps, {took:.1f} s")
    cards = await page.evaluate(CARDS)
    check(next(c for c in cards if c["track"] == add)["state"] == "on" and "rest" in cards[0]["acts"], "after adding: both in the sessions, Japanese can rest now")
    await shot(page, "v11-districts-added-phone-night")
    steps = await page.evaluate("""() => { const p = M.plan.create(M.store.state, M.content, Date.now(), M.rng.make('e2e'), { minutes: 15, mode: 'guided' });
      return p._debug.steps.map(s => s.kind === 'core' ? 'core:' + s.part : s.role + ':' + s.id + ':' + M.plan.trackOfSeg(s.def)); }""")
    mine = [i for i, s in enumerate(steps) if s.startswith("district:") and s.endswith(":" + add)]
    # Word for word opens and closes the session (v2.1: the rest of it is the longest gap of the day); another district follows Japanese
    check(bool(mine) and mine[-1] > steps.index("core:main") and (add != "wfw" or (len(mine) == 2 and mine[0] < steps.index("core:main") and mine[-1] == len(steps) - 1)),
          f"the plan gives {add} its own step ({' > '.join(steps)})")
    await tap(page, 'button[data-act="rest"][data-track="ja"]')
    check(await page.evaluate(FOLLOWED) == [add], "resting Japanese leaves the other district")
    cards = await page.evaluate(CARDS)
    check(next(c for c in cards if c["track"] == add)["only"], "the remaining district is now the only one and cannot rest")
    await tap(page, 'button[data-act="follow"][data-track="ja"]')
    check(await page.evaluate(FOLLOWED) == ["ja", add], "Japanese followed again, first in the order")
    # Play lists the followed district in its own group, with its plain name
    await page.evaluate("() => M.app.go('free', null, { replace: true })")
    play = await page.evaluate("() => Array.from(document.querySelectorAll('section.free-group')).map(g => [g.dataset.group, Array.from(g.querySelectorAll('li.free-card')).map(c => c.dataset.card)])")
    check(any(g == "districts" and add in cards for g, cards in play) and not any(add in cards for g, cards in play if g == "more"), f"Play: {add} under Other districts ({play})")
    await shot(page, "v11-play-phone-night")
    await page.evaluate("() => M.app.go('districts', null, { replace: true })")
    for vp in ["phone", "narrow", "sideways", "desktop"]:
        for t in ["night", "day"]:
            await page.set_viewport_size(VIEWPORTS[vp])
            await theme(page, t)
            check(await page.evaluate(NOHS), f"districts {vp} {t}: no sideways scroll")
            await shot(page, f"v11-districts-end-{vp}-{t}")
    await page.set_viewport_size(VIEWPORTS["phone"])
    await page.evaluate("() => M.app.go('you', null, { replace: true })")
    await theme(page, "day")
    await shot(page, "v11-you-phone-day")
    check(not errors, f"v1.1 flow: no page errors ({errors[:3]})")
    await ctx.close()

async def fresh_flow(browser):
    ctx, page, errors = await open_app(browser, "phone", "dark")
    doors = await page.evaluate("() => Array.from(document.querySelectorAll('.today-doors button, .today-doors a')).map(e => e.dataset.act || e.dataset.go)")
    want = [d for d in ["door-wfw" if await page.evaluate("() => !!M.plan.segments.wfw") else None, "door-shelf" if await page.evaluate("() => !!M.app.screens.shelf") else None] if d]
    check(doors == want + ["districts"], f"fresh: Today's doors under Start ({doors})")
    check(await page.evaluate("() => document.getElementById('tabs').hidden"), "fresh: no tabs on day one")
    for vp in ["phone", "narrow", "sideways", "desktop"]:
        for t in ["night", "day"]:
            await page.set_viewport_size(VIEWPORTS[vp])
            await theme(page, t)
            check(await page.evaluate(NOHS), f"today {vp} {t}: no sideways scroll")
            await shot(page, f"fresh-today-{vp}-{t}")
    await page.set_viewport_size(VIEWPORTS["phone"])
    await theme(page, "night")
    t0, taps = time.time(), 0
    await tap(page, '.today-doors a[data-go="districts"]'); taps += 1
    back = await page.evaluate("() => (document.querySelector('.districts .back') || {}).textContent")
    check(await page.evaluate("() => M.app.current()") == "districts" and "Today" in (back or ""), f"fresh: Districts opens from Today, back link to Today ({back})")
    others = await page.evaluate("() => M.track.list().filter(t => t.id !== 'ja').map(t => t.id)")
    add = "mat" if "mat" in others else others[0]
    await tap(page, f'button[data-act="follow"][data-track="{add}"]'); taps += 1
    check(await page.evaluate(FOLLOWED) == ["ja", add] and taps == 2 and time.time() - t0 < 120, f"fresh: {add} added in {taps} taps")
    await shot(page, "fresh-districts-added-phone-night")
    await tap(page, '.districts a.back')
    check(await page.evaluate("() => M.app.current()") == "home" and await page.locator('.today.is-first').count() == 1, "fresh: back to the first Today")
    if "door-shelf" in doors:
        await tap(page, 'button[data-act="door-shelf"]')
        check(await page.evaluate("() => M.app.current()") == "shelf", "the Shelf door opens the Shelf")
        await shot(page, "fresh-shelf-door-phone-night")
        await page.evaluate("() => M.app.go('home', null, { replace: true })")
    if "door-wfw" in doors:
        await tap(page, 'button[data-act="door-wfw"]')
        await page.wait_for_function("() => M.app.current() === 'session' && M.app.runner._R && M.app.runner._R() && M.app.runner._R().trial", timeout=60000)
        tr = await page.evaluate("() => { const t = M.app.runner._R().trial; return { seg: t.seg, ex: t.ex, key: t.key }; }")
        check(tr["seg"] == "wfw", f"the Word for word door starts its round ({tr})")
        await shot(page, "fresh-wfw-door-phone-night")
    check(not errors, f"fresh flow: no page errors ({errors[:3]})")
    await ctx.close()

DOC = { "text": "Cells divide. Mitosis has four phases.", "sections": [{ "id": "s1", "title": "One", "text": "Cells divide." }], "ideas": [{ "id": "i1", "section": "s1", "text": "Cells divide.", "kind": "fact", "forms": {} }] }

async def docstore_flow(browser):
    ctx, page, errors = await open_app(browser, "desktop", "dark")
    r = await page.evaluate("async d => { const m = await M.docstore.ready(); const p = await M.docstore.put('e2e-doc', d); return { m, p }; }", DOC)
    check(r["m"]["mode"] == "idb" and r["p"]["kept"] == "device", f"document store: IndexedDB on this device ({r})")
    bk = await page.evaluate("""async () => { const now = Date.now(); M.store.state.mat = { docs: { 'e2e-doc': { id: 'e2e-doc', title: 'E2E', added: now, upd: now, sections: 1, held: [], learnAll: false, src: 'paste' } } };
      const o = JSON.parse(await M.store.exportFull()), r = await M.app.backup.exportBackup(null);
      return { docs: Object.keys(o.matDocs || {}), text: o.matDocs && o.matDocs['e2e-doc'] ? o.matDocs['e2e-doc'].text : null, plain: 'matDocs' in JSON.parse(M.store.exportText()), how: r && r.how }; }""")
    check(bk["docs"] == ["e2e-doc"] and bk["text"] == DOC["text"] and not bk["plain"] and bk["how"], f"backup: the button's backup carries the Shelf's documents; the save alone does not ({bk})")
    await page.reload(timeout=180000)
    await page.wait_for_function(READY, timeout=180000)
    got = await page.evaluate("async () => { await M.docstore.ready(); const d = M.docstore.peek('e2e-doc'); const g = await M.docstore.get('e2e-doc'); await M.docstore.del('e2e-doc'); return { peek: d && d.ideas[0].id, get: g && g.text, after: M.docstore.peek('e2e-doc') }; }")
    check(got["peek"] == "i1" and got["get"] == DOC["text"] and got["after"] is None, f"document store: kept across a reload, then deleted ({got})")
    await ctx.close()
    # a sandboxed preview (opaque origin): memory, with the notice
    ctx = await browser.new_context(viewport=VIEWPORTS["phone"])
    page = await ctx.new_page()
    html = (ROOT / "dist/machi.html").read_text(encoding="utf-8")
    await page.set_content("<iframe id=f sandbox='allow-scripts' style='border:0;width:100vw;height:100vh'></iframe>")
    await page.evaluate("h => { document.getElementById('f').srcdoc = h; }", html)
    fr = None
    for _ in range(240):
        fr = next((f for f in page.frames if f != page.main_frame), None)
        if fr:
            try:
                if await fr.evaluate(READY): break
            except Exception: pass
        await page.wait_for_timeout(500)
    res = await fr.evaluate("async () => { const m = await M.docstore.ready(); const p = await M.docstore.put('x', { text: 'a' }); return { m, kept: p.kept, peek: !!M.docstore.peek('x'), notice: M.docstore.notice() }; }")
    check(res["m"]["mode"] == "memory" and res["kept"] == "visit" and res["peek"] and "kept only while this page is open" in (res["notice"] or ""), f"sandboxed preview: documents in memory with the notice ({res})")
    await ctx.close()

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        try:
            for fn in (v11_flow, fresh_flow, docstore_flow):
                try: await fn(browser)
                except Exception as e: check(False, f"{fn.__name__} raised: {e!r}"[:400])
        finally:
            await browser.close()
    save_json("districts-flow.json", {"log": LOG, "fails": FAILS})
    print("\n".join(LOG))
    print(f"districts_flow: {len(LOG) - len(FAILS)} ok, {len(FAILS)} failed")
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
