"""The AI helper screen (CONTRACTS-5 §4 a2; PLAN-v2 §6): off by default; You → AI helper; routes with the recommended one
first; turning on confirms the adult line; a key typed in leaves the field at once and never sits in the page; Test
reaches the provider (intercepted here: no network) with the browser header; remember with a passphrase survives a
reload and unlocks only with the right passphrase; forget and turn off. Inside claude.ai (a stand-in window.claude):
Claude is first and preselected, own-key routes are closed, and You → AI helper → Turn on makes the helper ready in two
taps, the second making the first call (claude.ai's consent). Screenshots at 390x844, 360x640, 640x360 and 1366x768,
night and day (out/ai-*.png).
Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/ai_screen.py"""
import asyncio, json, sys
from playwright.async_api import async_playwright
from lib import OUT, ROOT, VIEWPORTS, save_json

FAILS, LOG = [], []
def check(cond, msg):
    LOG.append(("ok " if cond else "FAIL ") + msg)
    if not cond:
        FAILS.append(msg)

KEY = "sk-ant-api03-E2EPLANTEDKEY-0123456789abcdefXYZ"
URL = (ROOT / "index.html").as_uri()
READY = "document.documentElement.getAttribute('data-ready') === '1'"
FAKE_CLAUDE = """(() => {
  const calls = []; window.__claudeCalls = calls;
  const api = Object.assign((input, opts) => Promise.resolve({ text: '{"ok": true}', truncated: false }), {
    json: (input, opts) => { calls.push({ n: input.length, tier: opts && opts.modelTier }); return Promise.resolve({ ok: true }); } });
  window.claude = { use: (name) => new Promise((ok) => setTimeout(() => ok(name === 'sample' ? api : null), 400)) };
})();"""

async def open_app(browser, vp="phone", scheme="dark", init=None):
    ctx = await browser.new_context(viewport=VIEWPORTS[vp], color_scheme=scheme, has_touch=vp != "desktop")
    if init:
        await ctx.add_init_script(init)
    page = await ctx.new_page()
    page.set_default_timeout(60000)
    errors = []
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    await page.goto(URL, timeout=120000)
    await page.wait_for_function(READY, timeout=120000)
    await welcome(page)
    return ctx, page, errors

async def welcome(page):
    if await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    lt = page.locator('.chimera-light button')
    if await lt.count():
        try: await lt.first.click(timeout=2000)
        except Exception: pass

async def theme(page, t):
    await page.evaluate("t => { M.store.setSettings({ theme: t }); M.app.applyTheme(t); M.app.go(M.app.current(), null, { replace: true }); }", t)
    await page.wait_for_timeout(150)

async def shot(page, name):
    OUT.mkdir(exist_ok=True)
    await page.screenshot(path=str(OUT / f"ai-{name}.png"), full_page=True)

LEAK = """k => { const inputs = Array.from(document.querySelectorAll('input,textarea')).map(i => i.value).join(' ');
  return document.documentElement.outerHTML.indexOf(k) >= 0 || inputs.indexOf(k) >= 0; }"""

async def provider(page, seen):
    async def handle(route):
        req = route.request
        seen.append({ "url": req.url, "headers": await req.all_headers(), "body": req.post_data or "" })
        body = { "content": [{ "type": "text", "text": json.dumps({ "ok": True }) }], "usage": { "input_tokens": 5, "output_tokens": 3 }, "model": "claude-haiku-5-5", "stop_reason": "end_turn" }
        await route.fulfill(status=200, headers={ "access-control-allow-origin": "*", "content-type": "application/json" }, body=json.dumps(body))
    await page.route("https://api.anthropic.com/**", handle)

async def own_key_flow(browser):
    ctx, page, errors = await open_app(browser)
    seen = []
    await provider(page, seen)
    st = await page.evaluate("() => M.ai.status()")
    check(st["on"] is False and st["ready"] is False, f"off by default ({st})")
    await page.evaluate("() => M.app.go('you')")
    row = page.locator('a.you-row[data-go="ai"]')
    check(await row.count() == 1, "You lists the AI helper row")
    check("Off" in (await row.inner_text()), "the row says Off")
    await row.click()
    await page.wait_for_selector('.ai-page')
    routes = await page.evaluate("() => Array.from(document.querySelectorAll('.ai-route')).map(r => r.dataset.route)")
    check(routes[:1] == ["anthropic"] and "claude" not in routes, f"without claude.ai, Anthropic first and no Claude route ({routes})")
    check(await page.locator('[data-act="ai-on"]').count() == 1 and "18" in await page.locator('[data-act="ai-on"]').inner_text(), "turning on says 18 or older")
    for t in ("night", "day"):
        await theme(page, t)
        for vp in ("phone", "narrow", "sideways", "desktop"):
            await page.set_viewport_size(VIEWPORTS[vp]); await page.wait_for_timeout(120)
            await shot(page, f"off-{vp}-{t}")
            wide = await page.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1")
            check(wide, f"no sideways scroll ({vp}, {t}, off)")
    await page.set_viewport_size(VIEWPORTS["phone"])
    await page.click('[data-act="ai-on"]')
    st = await page.evaluate("() => M.ai.status()")
    check(st["on"] and not st["ready"] and st["route"] == "anthropic", f"on, needs a key ({st})")
    await page.fill('#ai-key', KEY)
    await page.click('[data-act="ai-key-save"]')
    st = await page.evaluate("() => M.ai.status()")
    check(st["ready"], "a key makes it ready")
    check(not await page.evaluate(LEAK, KEY), "the key is not in the page (field emptied, hint only)")
    hint = await page.locator('[data-k="key-state"]').inner_text()
    check(KEY[-4:] in hint and KEY[:4] not in hint and "…" not in hint, f"only the key's last 4 characters show ({hint})")
    await page.click('[data-act="ai-test"]')
    await page.wait_for_function("() => /answered/.test((document.querySelector('.ai-msg') || {}).textContent || '')", timeout=20000)
    check(len(seen) == 1 and seen[0]["headers"].get("anthropic-dangerous-direct-browser-access") == "true", f"Test reached the provider with the browser header ({len(seen)})")
    check(len(seen) == 1 and seen[0]["headers"].get("x-api-key") == KEY and KEY not in seen[0]["body"], "the key travels in its header only")
    for t in ("night", "day"):
        await theme(page, t)
        for vp in ("phone", "narrow", "sideways", "desktop"):
            await page.set_viewport_size(VIEWPORTS[vp]); await page.wait_for_timeout(120)
            await shot(page, f"on-{vp}-{t}")
            check(await page.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"), f"no sideways scroll ({vp}, {t}, on)")
    await page.set_viewport_size(VIEWPORTS["phone"])
    # remember with a passphrase, reload, unlock
    await page.locator('details.ai-more summary', has_text="Remember").click()
    await page.fill('#ai-pass', 'short')
    await page.click('[data-act="ai-remember"]')
    await page.wait_for_timeout(300)
    check("8 characters" in await page.locator('.ai-msg').inner_text(), "a short passphrase is refused")
    check(await page.evaluate("() => document.querySelector('details.ai-more[data-k=remember]').open"), "the disclosure stays open after the redraw")
    await page.fill('#ai-pass', 'tide pool lantern')
    await page.click('[data-act="ai-remember"]')
    await page.wait_for_function("() => !!localStorage.getItem('machi:ai:key:anthropic')", timeout=20000)
    rec = await page.evaluate("() => localStorage.getItem('machi:ai:key:anthropic')")
    check(KEY not in rec and KEY[8:20] not in rec, "the stored record holds no readable key")
    await page.reload(); await page.wait_for_function(READY); await welcome(page)
    st = await page.evaluate("() => M.ai.status()")
    check(st["on"] and not st["ready"], f"after a reload: on, key not in memory ({st})")
    await page.evaluate("() => M.app.go('ai')")
    await page.wait_for_selector('#ai-unlock')
    await page.fill('#ai-unlock', 'wrong words here')
    await page.click('[data-act="ai-unlock"]')
    await page.wait_for_function("() => /does not unlock/.test(document.querySelector('.ai-msg').textContent)", timeout=20000)
    check(not (await page.evaluate("() => M.ai.status()"))["ready"], "a wrong passphrase unlocks nothing")
    await page.fill('#ai-unlock', 'tide pool lantern')
    await page.click('[data-act="ai-unlock"]')
    await page.wait_for_function("() => M.ai.status().ready", timeout=20000)
    check(True, "the right passphrase unlocks")
    check(not await page.evaluate(LEAK, KEY), "after unlocking the key is still not in the page")
    await page.click('[data-act="ai-forget"]')
    gone = await page.evaluate("() => ({ mem: M.aiKeys.has('anthropic'), rec: !!localStorage.getItem('machi:ai:key:anthropic') })")
    check(not gone["mem"] and not gone["rec"], f"forget clears memory and the record ({gone})")
    await page.click('[data-act="ai-off"]')
    check(not (await page.evaluate("() => M.ai.status()"))["on"], "turn off")
    check(not errors, "no page errors: " + "; ".join(errors[:3]))
    await ctx.close()

async def claude_flow(browser):
    ctx, page, errors = await open_app(browser, init=FAKE_CLAUDE)
    await page.wait_for_function("() => M.aiRoutes._rt.claude.state === 'ready'", timeout=20000)
    await page.evaluate("() => M.app.go('you')")
    taps = 0
    await page.click('a.you-row[data-go="ai"]'); taps += 1
    await page.wait_for_selector('.ai-page')
    routes = await page.evaluate("() => Array.from(document.querySelectorAll('.ai-route')).map(r => ({ id: r.dataset.route, on: r.querySelector('input').checked, off: r.querySelector('input').disabled }))")
    check(routes and routes[0]["id"] == "claude" and routes[0]["on"], f"inside claude.ai, Claude is first and chosen ({routes[:2]})")
    check(all(r["off"] for r in routes if r["id"] != "claude"), "own-key routes are closed inside claude.ai")
    await page.click('[data-act="ai-on"]'); taps += 1
    await page.wait_for_function("() => (window.__claudeCalls || []).length >= 1 && /answered/.test(document.querySelector('.ai-msg').textContent)", timeout=20000)
    st = await page.evaluate("() => M.ai.status()")
    check(st["on"] and st["ready"] and st["route"] == "claude" and taps == 2, f"on and ready in {taps} taps from You ({st})")
    calls = await page.evaluate("() => window.__claudeCalls")
    check(calls[0]["n"] == 1 and calls[0]["tier"] == "quick", f"the first call is one user turn on the quick tier ({calls[0]})")
    for vp in ("phone", "desktop"):
        await page.set_viewport_size(VIEWPORTS[vp]); await page.wait_for_timeout(120)
        await shot(page, f"claude-{vp}")
    check(not errors, "no page errors (claude.ai): " + "; ".join(errors[:3]))
    await ctx.close()

async def plain_flow(browser):
    """fp2-ai: every tap answers (an empty key field, a failed test counted), the key field has the focus after Turn on, a
    disclosure survives a redraw and reopens, a model on this computer asks for its name, and the screen opened from a
    book says what to do."""
    ctx, page, errors = await open_app(browser)
    state = { "fail": True }
    async def handle(route):
        if state["fail"]:
            await route.fulfill(status=500, headers={ "access-control-allow-origin": "*", "content-type": "application/json" }, body='{"error":{"message":"overloaded"}}')
            return
        body = { "content": [{ "type": "text", "text": json.dumps({ "ok": True }) }], "usage": { "input_tokens": 5, "output_tokens": 3 }, "model": "claude-haiku-5-5", "stop_reason": "end_turn" }
        await route.fulfill(status=200, headers={ "access-control-allow-origin": "*", "content-type": "application/json" }, body=json.dumps(body))
    await page.route("https://api.anthropic.com/**", handle)
    await page.evaluate("() => M.app.go('ai', { from: 'shelf', doc: 'nope' })")
    check(await page.locator('.ai-from [data-act="ai-back-book"]').count() == 1, "opened from a book: a line on what to do and the way back")
    await page.click('[data-act="ai-on"]')
    check(await page.evaluate("() => document.activeElement && document.activeElement.id") == "ai-key", "after Turn on the key field has the focus")
    await page.click('[data-act="ai-key-save"]')
    said = await page.locator('.ai-msg').inner_text()
    check("No key was taken" in said and await page.evaluate("() => document.activeElement.id") == "ai-key", f"an empty field says no key was taken ({said[:60]})")
    summ = page.locator('details.ai-more summary', has_text="Models")
    await summ.click()
    await page.fill('#ai-key', KEY)
    await page.press('#ai-key', 'Enter')
    said = await page.locator('.ai-msg').inner_text()
    check("Key taken" in said and KEY[-4:] in said and KEY[:6] not in said, f"Enter takes the key and says so ({said[:60]})")
    line = await page.locator('[data-k="key-state"]').inner_text()
    check("memory" not in line and "only while this page is open" in line, f"the key line says in plain words how long the key stays ({line[:70]})")
    states = [await page.evaluate("() => document.querySelector('details.ai-more[data-k=models]').open")]
    for _ in range(3):
        await page.locator('details.ai-more summary', has_text="Models").click()
        states.append(await page.evaluate("() => document.querySelector('details.ai-more[data-k=models]').open"))
    check(states == [True, False, True, False], f"Models stays open through the redraw and reopens on every tap ({states})")
    await page.click('[data-act="ai-test"]')
    await page.wait_for_function("() => /Could not reach|Refused|unexpected|answered/i.test(document.querySelector('.ai-msg').textContent) && !/Asking/.test(document.querySelector('.ai-msg').textContent)", timeout=20000)
    use = await page.locator('[data-k="usage"]').inner_text()
    check("asked the AI service 1 time and got 0 replies" in use, f"a failed call is counted as asked, with no reply ({use})")
    st = await page.locator('.ai-state').inner_text()
    check("not reached yet" in st and "ready" not in st, f"after a failed test the status says the service was not reached ({st})")
    state["fail"] = False
    await page.click('[data-act="ai-test"]')
    await page.wait_for_function("() => /answered in/.test(document.querySelector('.ai-msg').textContent)", timeout=20000)
    use = await page.locator('[data-k="usage"]').inner_text()
    check("2 times and got 1 reply" in use, f"the count follows every test ({use})")
    st = await page.locator('.ai-state').inner_text()
    check(st.strip().endswith("ready"), f"an answered test makes it ready again ({st})")
    check(await page.locator('.ai-from [data-act="ai-back-book"]').count() == 1 and "ready" in await page.locator('.ai-from').inner_text(), "the way back to the book stays once the helper is on")
    # a model on this computer: no default name
    await page.click('[data-act="ai-change"]')
    await page.click('label.ai-route[data-route="openai"]')
    await page.fill('#ai-base', 'http://localhost:11434/v1')
    await page.press('#ai-base', 'Tab')
    await page.wait_for_selector('#ai-m-local')
    st = await page.locator('.ai-state').inner_text()
    check("needs a model name" in st and await page.locator('[data-act="ai-test"]').is_disabled(), f"a local model says it needs a name; Test waits ({st})")
    await page.fill('#ai-m-local', 'llama3.2')
    await page.press('#ai-m-local', 'Tab')
    await page.wait_for_function("() => M.ai.status().ready", timeout=5000)
    check(await page.evaluate("() => M.ai.modelFor('openai', 'small') === 'llama3.2' && M.ai.modelFor('openai', 'mid') === 'llama3.2'"), "the one name serves every task")
    errors = [e for e in errors if "Failed to load resource" not in e] # the stand-in's 500 above
    check(not errors, "no page errors (plain words): " + "; ".join(errors[:3]))
    await ctx.close()

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        try:
            await own_key_flow(browser)
            await claude_flow(browser)
            await plain_flow(browser)
        finally:
            await browser.close()
    save_json("ai-screen.json", LOG)
    print("\n".join(LOG))
    print(f"{len(LOG) - len(FAILS)} ok, {len(FAILS)} failed")
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
