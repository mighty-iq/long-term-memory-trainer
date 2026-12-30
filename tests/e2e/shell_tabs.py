"""Navigation and screens (CONTRACTS-3 §5; R6 §3): day one shows Today with one Start, the Chimera link and no tabs; a
player with a finished session gets four tabs (Today, Town, Play, You: >= 48 px, labelled, the current one marked) at the
bottom of phones and as a rail from 900 px and on sideways phones; every tab and You's pages open from a tap; sub-pages
mark their tab (Meters → Town, Training/Look/Backup/Experiments/Sources/Pooling → You); aliases today/play/training
work; tabs are hidden in a session and on results, and reappear after; nothing scrolls sideways, the light Chimera card
never covers a control, and no page errors. Screenshots of every screen in out/ (night and day).
Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/shell_tabs.py"""
import asyncio, sys
from playwright.async_api import async_playwright
from org_common import SHIFT, setup
from lib import OUT, VIEWPORTS, app_url, save_json

async def open_app(browser, vp="phone", scheme="light"):
    """The single file, booted (a long wait: the 29 MB file is slow when other builds share the machine)."""
    ctx = await browser.new_context(viewport=VIEWPORTS[vp], color_scheme=scheme, has_touch=vp != "desktop")
    await ctx.add_init_script(SHIFT)
    page = await ctx.new_page()
    page.set_default_timeout(90000)
    errors = []
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    await page.goto(app_url(), timeout=120000)
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')", timeout=120000)
    if await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    return ctx, page, errors

FAILS, LOG = [], []
def check(cond, msg):
    LOG.append(("ok " if cond else "FAIL ") + msg)
    if not cond:
        FAILS.append(msg)

TABS = """() => { const n = document.getElementById('tabs'); if (!n || n.hidden || n.offsetParent === null && getComputedStyle(n).position !== 'fixed') return null;
  const r = n.getBoundingClientRect(); const items = Array.from(n.querySelectorAll('a.tab')).map(a => { const b = a.getBoundingClientRect();
  return { go: a.getAttribute('data-go'), label: a.innerText.trim(), cur: a.getAttribute('aria-current') === 'page', w: b.width, h: b.height }; });
  return { x: r.left, y: r.top, w: r.width, h: r.height, items, hidden: n.hidden }; }"""
NOHS = "() => document.documentElement.scrollWidth <= innerWidth + 1"
# scrolled to the end, no control sits under the tab bar or the light Chimera card (content can always scroll clear)
COVER = """() => { window.scrollTo(0, document.documentElement.scrollHeight); const c = document.querySelector('.chimera-light'), t = document.getElementById('tabs'); const out = [];
  const els = Array.from(document.querySelectorAll('#screen button, #screen a, #screen input, #screen summary'));
  [c, t && !t.hidden ? t : null].filter(Boolean).forEach(o => { const r = o.getBoundingClientRect();
    els.forEach(e => { if (o.contains(e)) return; const b = e.getBoundingClientRect(); if (!b.width || !b.height) return;
      const ix = Math.min(r.right, b.right) - Math.max(r.left, b.left), iy = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top);
      if (ix > 4 && iy > 4) out.push((e.className || e.tagName) + '@' + Math.round(b.top)); }); });
  window.scrollTo(0, 0); return out.slice(0, 4); }"""

async def shot(page, name):
    await page.screenshot(path=str(OUT / f"tabs-{name}.png"))

async def first_day(browser, vp, scheme):
    tag = f"{vp}-{scheme}-day1"
    ctx, page, errors = await open_app(browser, vp, scheme)
    await page.evaluate("t => { M.store.setSettings({ theme: t }); M.app.applyTheme(t); M.app.go('home', null, { replace: true }); }", "day" if scheme == "light" else "night")
    t = await page.evaluate(TABS)
    check(t is None, f"{tag}: no tabs on day one")
    check(await page.locator('#start').count() == 1 and await page.locator('.today').count() == 1, f"{tag}: Today with one Start")
    check(await page.locator('.today .town-first').count() == 1, f"{tag}: the town says what will grow there")
    check(await page.locator('.today-foot a[data-chimera]').count() == 1, f"{tag}: the permanent Chimera link is on Today")
    prim = await page.evaluate("() => document.querySelectorAll('#screen .btn.primary').length")
    check(prim == 1, f"{tag}: one filled button ({prim})")
    check(await page.evaluate(NOHS), f"{tag}: no sideways scroll")
    await shot(page, tag + "-today")
    check(not errors, f"{tag}: no page errors {errors[:2]}")
    await ctx.close()

async def veteran(browser, vp, scheme):
    tag = f"{vp}-{scheme}"
    ctx, page, errors = await open_app(browser, vp, scheme)
    await setup(page, words=300, sessions=6, read=["st:01-01"], flags=["ex:rule"])
    await page.evaluate("t => { M.store.setSettings({ theme: t }); M.app.applyTheme(t); M.app.go('home', null, { replace: true }); }", "day" if scheme == "light" else "night")
    t = await page.evaluate(TABS)
    check(t is not None, f"{tag}: tabs shown after the first sessions")
    if t:
        check([i["label"] for i in t["items"]] == ["Today", "Town", "Play", "You"], f"{tag}: four labelled tabs {[i['label'] for i in t['items']]}")
        check(all(i["h"] >= 48 and i["w"] >= 48 for i in t["items"]), f"{tag}: tab targets >= 48 px {[(round(i['w']), round(i['h'])) for i in t['items']]}")
        check([i["cur"] for i in t["items"]] == [True, False, False, False], f"{tag}: Today is the current tab")
        W = await page.evaluate("innerWidth"); H = await page.evaluate("innerHeight")
        rail = W >= 900 or (W > H and H <= 520)
        check((t["x"] <= 1 and t["h"] > H * 0.8) if rail else (t["y"] + t["h"] >= H - 1 and t["w"] >= W - 1), f"{tag}: {'rail on the left' if rail else 'bar at the bottom'} {t['x']},{t['y']} {t['w']}x{t['h']}")
    check(await page.evaluate(COVER) == [], f"{tag}: Today: nothing covers a control {await page.evaluate(COVER)}")
    filled = await page.evaluate("() => Array.from(document.querySelectorAll('#screen .btn.primary')).filter(b => getComputedStyle(b).backgroundColor !== getComputedStyle(document.body).backgroundColor).map(b => b.textContent.trim().slice(0, 20))")
    check(len(filled) == 1, f"{tag}: Today has one filled button {filled}")
    # at most three cards in all, the quest card included (review S15): it competes as a tool after the pop log, so the
    # three are the first by rank (an action waiting, a tool, a report) of the panels and the quest card
    cards = await page.locator('.today .home-panels:not(.today-note) > .hpanel, .today .today-quest').count()
    avail = await page.evaluate("() => { const s = M.app.home.renderPanels(M.app.home.ctx(), { where: 'today' }); return s ? s.children.length : 0; }")
    quest = await page.evaluate("() => !!(M.ui.quests && M.ui.quests.card) && M.app.tabs.unlocked()")
    check(cards <= 3 and cards == min(3, avail + (1 if quest else 0)), f"{tag}: at most three cards on Today, the quest card included ({cards}; {avail} panels + quest {quest})")
    order = await page.evaluate("() => Array.from(document.querySelectorAll('.today .home-panels:not(.today-note) > *')).map(e => e.matches('.today-quest') ? 'quest' : e.getAttribute('data-panel'))")
    pops = await page.evaluate("() => { const s = M.app.home.renderPanels(M.app.home.ctx(), { only: ['pops'] }); return !!s; }")
    acts = await page.evaluate("() => { const s = M.app.home.renderPanels(M.app.home.ctx(), { where: 'today' }); return s ? Array.from(s.children).filter(e => e.querySelector('.btn.primary, .primary')).length : 0; }")
    check(not pops or acts >= 3 or "pops" in order, f"{tag}: the pop log keeps its place before the quest card ({order}; {acts} actions)")
    await shot(page, tag + "-today")
    start = await page.evaluate("() => { const b = document.getElementById('start').getBoundingClientRect(), t = document.getElementById('tabs').getBoundingClientRect(); return { top: b.top, bottom: b.bottom, h: innerHeight, bar: t.top > innerHeight / 2 ? t.top : innerHeight }; }")
    check(start["bottom"] <= start["bar"] and start["top"] >= 0, f"{tag}: Start in view, clear of the bar {start}")
    for go, cls, cur in [("town", ".townv", "town"), ("free", ".free", "play"), ("you", ".you", "you")]:
        await page.click(f'#tabs a[data-go="{go}"]')
        await page.wait_for_selector(cls)
        t = await page.evaluate(TABS)
        check(t and [i["go"] for i in t["items"] if i["cur"]] == [go], f"{tag}: {go} tab opens {cls} and is marked")
        check(await page.evaluate(NOHS), f"{tag}: {go} has no sideways scroll")
        check(await page.evaluate(COVER) == [], f"{tag}: {go}: nothing covers a control {await page.evaluate(COVER)}")
        await shot(page, f"{tag}-{go}")
    # You's pages, one level deep, and their tab
    for go, cls in [("settings", ".settings"), ("look", ".look"), ("backup", ".backup"), ("experiments", ".experiments"), ("sources", ".sources, .page")]:
        await page.click('#tabs a[data-go="you"]')
        await page.wait_for_selector('.you')
        await page.click(f'.you a[data-go="{go}"]')
        await page.wait_for_selector(cls.split(',')[0] if go != 'sources' else '#screen[data-screen="sources"]')
        t = await page.evaluate(TABS)
        check(t and [i["go"] for i in t["items"] if i["cur"]] == ["you"], f"{tag}: {go} marks the You tab")
        check(await page.evaluate(NOHS), f"{tag}: {go} has no sideways scroll")
        await shot(page, f"{tag}-you-{go}")
    # the experiments row covers all three tests behind the one switch: a ready celebration result shows (review S11)
    xp = await page.evaluate("""() => { const real = M.experiments.status; M.experiments.status = () => ({ sp: { phase: 'revealed' }, sc: { phase: 'revealed' }, wx: { phase: 'ready' } });
      try { M.app.go('you'); const r = document.querySelector('.you a[data-go="experiments"]'); return r ? r.textContent : null; } finally { M.experiments.status = real; } }""")
    check(xp and "A result is ready" in xp, f"{tag}: You's experiments row shows a ready celebration result ({xp})")
    await page.evaluate("() => M.app.go('experiments')")
    xh = await page.locator('.experiments').text_content()
    check("Three tests on your own words" in xh and "celebration" in xh, f"{tag}: Experiments names the three tests")
    # Play: one filled button, grouped, every free-play exercise listed
    await page.evaluate("() => M.app.go('play')")
    # filled = looks filled: a card's buttons keep the class (an action is waiting) but are drawn outlined
    info = await page.evaluate("""() => ({ cur: M.app.current(), filled: Array.from(document.querySelectorAll('.free .btn.primary')).filter(b => getComputedStyle(b).backgroundColor !== getComputedStyle(document.body).backgroundColor).length,
      picks: Array.from(document.querySelectorAll('.free-card [data-pick]')).map(e => e.getAttribute('data-pick')),
      want: (M.plan.listFor(M.store.state, M.content, Date.now(), 0, 'free') || []).map(s => s.id) })""")
    check(info["cur"] == "free" and info["filled"] == 1, f"{tag}: play alias opens Play with one filled button ({info['filled']})")
    check(all(w in info["picks"] for w in info["want"]), f"{tag}: every Free-play exercise is on Play {info['want']} in {info['picks']}")
    # Meters under Town
    await page.evaluate("() => M.app.go('meters')")
    t = await page.evaluate(TABS)
    check(t and [i["go"] for i in t["items"] if i["cur"]] == ["town"], f"{tag}: Meters marks the Town tab")
    await shot(page, f"{tag}-meters")
    # aliases
    for al, want in [("today", "home"), ("training", "settings")]:
        await page.evaluate(f"() => M.app.go('{al}')")
        check(await page.evaluate("M.app.current()") == want, f"{tag}: alias {al} → {want}")
    # every link, button and disclosure on the tab pages and their pages is a 44 px target (review P2)
    small = {}
    for name in ["home", "town", "free", "you", "settings", "look", "backup", "experiments", "sources", "meters", "pool"]:
        await page.evaluate(f"() => M.app.go('{name}')")
        s = await page.evaluate("""() => Array.from(document.querySelectorAll('#screen a, #screen button, #screen summary')).filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && r.height < 43.5; })
          .map(e => (e.textContent || '').trim().slice(0, 30) + ' ' + Math.round(e.getBoundingClientRect().height))""")
        if s: small[name] = s[:3]
    check(not small, f"{tag}: every link and button is at least 44 px tall {small}")
    # a session hides the tabs; results too; Today brings them back
    await page.evaluate("() => M.app.go('home')")
    await page.click('#start')
    await page.wait_for_function("() => M.app.current() === 'session'")
    check(await page.evaluate(TABS) is None, f"{tag}: no tabs in a session")
    # the bar line's longest forms fit its width, so nothing is cut off (review P3)
    cut = await page.evaluate("""() => { const c = document.querySelector('.scount'), keep = c.textContent, out = [];
      for (const t of ['Step 10 of 12 \\u00b7 14 min left', 'Step 3 of 4 \\u00b7 last minute', 'Step 3 of 4 \\u00b7 almost done', 'Scored at the route\\u2019s end', 'Memory check: not scored']) {
        c.textContent = t; if (c.scrollWidth > c.clientWidth + 1) out.push(t); }
      c.textContent = keep; return out; }""")
    check(cut == [], f"{tag}: the bar line is never cut off {cut}")
    await page.wait_for_timeout(400)
    await page.evaluate("() => M.app.runner.finish(true)")
    await page.wait_for_function("() => M.app.current() === 'results'")
    check(await page.evaluate(TABS) is None, f"{tag}: no tabs on results")
    nb = await page.evaluate("() => { const b = document.querySelector('.res-back').getBoundingClientRect(); return { top: b.top, bottom: b.bottom, h: innerHeight }; }")
    check(nb["bottom"] <= nb["h"] + 1 and nb["top"] >= nb["h"] * 0.5, f"{tag}: the next step is pinned in the lower band {nb}")
    await shot(page, f"{tag}-results")
    await page.click('.res-back')
    await page.wait_for_function("() => M.app.current() === 'home'")
    check(await page.evaluate(TABS) is not None, f"{tag}: tabs back on Today")
    check(not [e for e in errors if "favicon" not in e], f"{tag}: no page errors {errors[:3]}")
    await ctx.close()

async def back_steps(browser):
    """Back (review C6; v2.1): history holds one entry for every step above Today. Back goes one step up (a page to its
    parent, a tab to Today), pauses a running session, ends a paused one with its results, and on Today leaves the app in
    one tap, also after Today → Town → Today by tabs (no dead tap). The browser's own Back, which steps over entries added
    without a tap, is tests/e2e/back.py's."""
    tag = "back"
    ctx = await browser.new_context(viewport=VIEWPORTS["phone"], color_scheme="dark", has_touch=True)
    await ctx.add_init_script(SHIFT)
    page = await ctx.new_page()
    page.set_default_timeout(90000)
    errors = []
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    # a page before the app, so leaving the app is visible
    await page.goto("data:text/html,<p>before</p>")
    await page.goto(app_url(), timeout=120000)
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')", timeout=120000)
    if await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    await setup(page, words=300, sessions=6, read=["st:01-01"], flags=["ex:rule"])
    await page.evaluate("() => M.app.go('home', null, { replace: true })")
    async def at(name):
        try:
            await page.wait_for_function(f"() => M.app.current() === '{name}'", timeout=8000)
            return True
        except Exception:
            return False
    async def tab(go):
        await page.click(f'#tabs a[data-go="{go}"]')
        await page.wait_for_timeout(250)
    async def back():
        await page.go_back()
        await page.wait_for_timeout(250)
    l0 = await page.evaluate("history.length")
    # a page to its parent, then the tab to Today
    await tab("town"); await page.click('.townv a[data-go="meters"]'); await at("meters")
    check(await page.evaluate("history.length") == l0 + 2, f"{tag}: one entry per step above Today on a page (Town, Meters)")
    await back(); check(await at("town"), f"{tag}: Back on Meters goes to Town")
    await back(); check(await at("home"), f"{tag}: Back on Town goes to Today")
    await tab("you"); await page.click('.you a[data-go="settings"]'); await at("settings")
    await back(); check(await at("you"), f"{tag}: Back on Training goes to You")
    await back(); check(await at("home"), f"{tag}: Back on You goes to Today")
    # tabs among themselves: one Back to Today
    await tab("town"); await tab("free"); await tab("you")
    await back(); check(await at("home"), f"{tag}: Back after Town, Play, You goes to Today")
    # a running session: Back pauses it, a second Back ends it with its results, a third goes to Today
    await page.click('#start'); await at("session")
    await back()
    check(await page.evaluate("() => M.app.current() === 'session' && !!M.app.runner._R() && M.app.runner._R().paused"), f"{tag}: Back in a session pauses it and stays")
    await back()
    check(await at("results"), f"{tag}: a second Back ends the session and shows its results")
    await back(); check(await at("home"), f"{tag}: Back on the results goes to Today")
    await page.click('#start'); await at("session"); await page.click('.pause-btn'); await page.click('#pause-end'); await at("results")
    await page.click('.res-back'); check(await at("home"), f"{tag}: results' next step goes to Today")
    # the review's case: Today → Town → Today by tabs, then Town again; Back → Today, and Back on Today leaves
    await tab("town"); await tab("home"); check(await at("home"), f"{tag}: Today tab from Town")
    await page.wait_for_function("() => history.state && history.state.d === 0", timeout=8000)
    check(await page.evaluate("history.length") <= l0 + 3, f"{tag}: no entry piles up")
    await tab("town"); await back(); check(await at("home"), f"{tag}: Back on Town goes to Today after a round trip")
    await page.go_back()
    await page.wait_for_timeout(400)
    check(page.url.startswith("data:"), f"{tag}: Back on Today leaves the app in one tap ({page.url[:40]})")
    check(not errors, f"{tag}: no page errors {errors[:3]}")
    await ctx.close()

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        try:
            await back_steps(browser)
            for vp, scheme in [("phone", "dark"), ("desktop", "light")]:
                await first_day(browser, vp, scheme)
            for vp, scheme in [("phone", "dark"), ("phone", "light"), ("narrow", "dark"), ("sideways", "light"), ("desktop", "dark")]:
                await veteran(browser, vp, scheme)
        finally:
            print("\n".join(LOG))
        await browser.close()
    save_json("shell_tabs.json", LOG)
    print(f"{len(LOG) - len(FAILS)}/{len(FAILS)}")
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
