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
    await page.wait_for_function("document.documentElement.getAttribute('data-ready') === '1'", timeout=120000)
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
    cards = await page.locator('.today .home-panels:not(.today-note) > .hpanel').count()
    check(cards <= 3, f"{tag}: at most three cards on Today ({cards})")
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
    # a session hides the tabs; results too; Today brings them back
    await page.evaluate("() => M.app.go('home')")
    await page.click('#start')
    await page.wait_for_function("() => M.app.current() === 'session'")
    check(await page.evaluate(TABS) is None, f"{tag}: no tabs in a session")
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

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        try:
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
