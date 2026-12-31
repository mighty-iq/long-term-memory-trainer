"""Word for word in the browser with the real engine (src/engine/wfw-round.js, src/ex/wfw/*). first: from an empty save to the
first real answer within two minutes of a person's time, then the whole first rehearsal and its results. ways: whole
rounds by the shared player (ex_common.wf_act) in each way of answering, at four sizes, night and day, over three days,
with the taps and typed characters of a round. keys: the keyboard alone. leave: Back, End session and coming back the same day. blocked: a page
without storage. quick: a Quick lines block. ja: Japanese lines in tiles. cold: a v2.0 record told cold.
Every step by itself: ex_wfw_screens.py.
Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/ex_wfw.py [first|ways|keys|leave|blocked|quick|ja|cold ...]
(needs dist/machi-test.html: node tools/build.mjs --test)"""
import asyncio, sys, pathlib, time
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT, VIEWPORTS, app_url
from shell_common import Checks
from ex_common import SHIFT, WF_SCREEN as SCREEN, WfHuman as Human, wf_act as act, wf_words as words_of, wf_letters

DAY = 86400000

async def open_app(b, vp, scheme="dark", touch=None, init=None):
    ctx = await b.new_context(viewport=VIEWPORTS[vp], color_scheme=scheme, has_touch=(vp != "desktop") if touch is None else touch)
    await ctx.add_init_script(SHIFT)
    if init: await ctx.add_init_script(init)
    page = await ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    await page.goto(app_url(test=True))
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')")
    if scheme == "light": await page.evaluate("() => { M.store.setSettings({ theme: 'day' }); if (M.app.applyTheme) M.app.applyTheme('day'); }")
    return ctx, page, errors

async def fits(page):
    return await page.evaluate("() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1")

FIT3 = """() => { const out = [], W = innerWidth, H = innerHeight;
  const small = [...document.querySelectorAll('.trial button, .trial .opt, .trial input')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden' && !e.disabled && !e.hasAttribute('data-rt-ignore') && (r.width < 43.5 || r.height < 43.5); }).map(e => e.className + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height));
  return { ok: document.documentElement.scrollHeight <= H + 1 && document.documentElement.scrollWidth <= W + 1, sh: document.documentElement.scrollHeight, small: small.slice(0, 3), anim: document.querySelector('.s-look, .s-type, .s-letters, .s-quick, .s-mark, .s-tiles') ? document.getAnimations().length : 0 }; }"""

async def play_on(page, c, hu, tag, right_every=3, shots=None, limit=160, fit_small=False, shift=True):
    """Plays the rest of the session: every right_every-th answer goes wrong. Human time moves the app's clock along, so the
    gaps between looks and recalls are those of a person. Returns the kinds of screens acted on."""
    kinds, n, bad, small, anim = [], 0, {}, {}, set()
    for _ in range(limit):
        s = await page.evaluate(SCREEN)
        if s["scr"] != "session": break
        if fit_small:
            f = await page.evaluate(FIT3); key = f"{s['kind']}/{s.get('step')}"
            if not f["ok"] and key not in bad: bad[key] = f; await page.screenshot(path=str(OUT / f"wfw-nofit-{tag}-{s['kind']}.png"))
            if f["small"] and s["kind"] not in ("rate",): small[key] = f["small"]
            if f["anim"]: anim.add(key)
        right = True
        if s["kind"] in ("type", "letters", "tiles", "mark"): n += 1; right = (n % right_every) != 0
        t0 = hu.ms
        k = await act(page, s, hu, right, shots=shots, tag=tag)
        if k is None: c.ok(False, f"{tag}: stuck on {s['kind']}: {s['text'][:160]}"); break
        if shift and hu.ms > t0: await page.evaluate("ms => { const R = M.app.runner && M.app.runner._R(); if (R) R.clock.add(ms); window.__machiShift(ms); }", int(hu.ms - t0))
        kinds.append(k)
    if fit_small:
        c.ok(not bad, f"{tag}: every screen fits without a page scroll ({bad})")
        c.ok(not small, f"{tag}: every control is 44 px at least ({small})")
        c.ok(not anim, f"{tag}: nothing moves while a line is shown or told back ({sorted(anim)})")
    return kinds

async def start(page, **o):
    await page.evaluate("o => M.app.runner.start(Object.assign({ mode: 'free', pick: 'wfw', minutes: 8 }, o))", o)
    await page.wait_for_function("() => M.app.current() === 'session'")

async def first_run(b, c, vp, scheme="dark"):
    """A fresh player from Today's door: the first real answer within two minutes; then the whole first rehearsal."""
    ctx, page, errors = await open_app(b, vp, scheme)
    hu = Human()
    if await page.locator('#welcome-go').count(): hu.read(await page.inner_text('#welcome-go')); hu.tap(); await page.click('#welcome-go')
    door = page.locator('[data-act="door-wfw"]'); c.ok(await door.count() == 1, f"first {vp}: the door to Word for word is on Today")
    hu.read("Today with its doors, read across", 3); hu.tap()
    if await door.count(): await door.click()
    else: await start(page)
    answer, coach, shots = None, [], set()
    for _ in range(60):
        s = await page.evaluate(SCREEN)
        if s["scr"] != "session": break
        if s["tut"] and await page.locator('.wf-coach').count(): coach.append((s["tut"], await page.inner_text('.wf-coach')))
        f = await page.evaluate(FIT3); c.ok(f["ok"], f"first {vp}: {s['kind']} fits ({f})")
        if s["kind"] == "final" and answer is None:
            answer = hu.ms; c.ok("Right" in s["text"], f"first {vp}: the first answer is right ({s['text'][:80]!r})")
        t0 = hu.ms; k = await act(page, s, hu, True, shots=shots, tag=f"first-{vp}")
        await page.evaluate("ms => { const R = M.app.runner && M.app.runner._R(); if (R) R.clock.add(ms); window.__machiShift(ms); }", int(hu.ms - t0))
        if k is None: c.ok(False, f"first {vp}: stuck on {s['kind']}: {s['text'][:120]}"); break
    c.ok(answer is not None and answer <= 120000, f"first {vp}: first real answer after {answer and round(answer / 1000)} s of a person's time (<= 120)")
    c.ok(len({t for t, _ in coach}) >= 5 and all(len(x) <= 90 for _, x in coach), f"first {vp}: a short sentence at each step ({coach})")
    c.ok(await page.evaluate("() => M.app.current()") == "results", f"first {vp}: ends on the results")
    res = await page.locator('[data-res="wfw"]').inner_text() if await page.locator('[data-res="wfw"]').count() else ""
    c.ok(await page.locator('[data-res="wfw"] .wf-lan').count() == 3 and "What comes next" in res, f"first {vp}: three lanterns and what comes next ({res[:200]!r})")
    if await page.locator('[data-res="wfw"]').count(): await page.locator('[data-res="wfw"]').scroll_into_view_if_needed(); await page.screenshot(path=str(OUT / f"wfw-first-{vp}-results.png"))
    c.ok(not errors, f"first {vp}: errors {errors[:3]}")
    print(f"first {vp}: first answer {round((answer or 0) / 1000)} s, whole rehearsal {round(hu.ms / 1000)} s, {hu.taps} taps, {hu.chars} characters")
    await ctx.close()

async def ways(b, c, way, vp, scheme):
    """Three days of rehearsals in one way of answering, played by the shared player; then the results of each."""
    ctx, page, errors = await open_app(b, vp, scheme)
    if await page.locator('#welcome-go').count(): await page.click('#welcome-go')
    lang = "ja" if way == "tiles" else "en"
    if way == "tiles": await known_words(page)
    await page.evaluate("([l, m]) => M.exWfw.setPref(l, m)", [lang, way]); seen = set()
    for day in range(3):
        hu = Human(); await start(page)
        kinds = await play_on(page, c, hu, f"{way}-{vp}-{scheme}-d{day}", right_every=4, fit_small=True); seen |= set(kinds)
        c.ok(await page.evaluate("() => M.app.current()") == "results", f"ways {way} {vp} day {day}: ends on the results")
        print(f"ways {way} {vp} {scheme} day {day}: {hu.taps} taps, {hu.chars} characters {hu.by}, {hu.ms / 60000:.1f} min, {len(kinds)} screens: {' '.join(kinds)}")
        if day == 2: break
        if await page.locator('[data-act="wfw-follow"]').count(): await page.click('[data-act="wfw-follow"]')
        await page.evaluate("ms => window.__machiShift(ms)", DAY)
    n = await page.evaluate("() => { const l = M.wfwRound.last(); return l ? l.trips.length : -1; }")
    rows = await page.locator('[data-res="wfw"] .wf-triplist li').count(); lan = await page.locator('[data-res="wfw"] .wf-strip .wf-lan').count()
    c.ok(n > 0 and rows == n and lan == min(n, 12), f"ways {way} {vp}: the results list every line of the round, a lantern each ({n} lines, {rows} rows, {lan} lanterns)")
    if n > 0: await page.locator('[data-res="wfw"]').scroll_into_view_if_needed(); await page.screenshot(path=str(OUT / f"wfw-ways-{way}-{vp}-{scheme}-results.png"))
    c.ok("read" in seen and "final" in seen and way in seen, f"ways {way} {vp}: {way} was played ({sorted(seen)})")
    st = await page.evaluate("() => (M.store.state.log || []).filter(e => e.seg === 'wfw' || (e.key || '').startsWith('wfw/')).map(e => e.x && e.x.st).filter(Boolean)")
    c.ok("minute" in st and "last" in st and "look" in st, f"ways {way} {vp}: the log has the steps ({sorted(set(st))})")
    c.ok(not errors, f"ways {way} {vp}: errors {errors[:3]}")
    await ctx.close()

async def keys(b, c):
    """The first rehearsal and the next day's with the keyboard alone: the focus is always on the next thing to do."""
    ctx, page, errors = await open_app(b, "desktop")
    if await page.locator('#welcome-go').count(): await page.click('#welcome-go')
    ACTIVE = "() => { const a = document.activeElement; return !a || a === document.body ? '' : a.classList.contains('wf-mainbtn') ? 'main:' + a.dataset.act : a.classList.contains('wf-pick') ? 'card' : a.classList.contains('wf-field') ? 'field' : a.classList.contains('opt') ? 'opt' : a.tagName.toLowerCase() + '.' + (a.className || '') + ':' + (a.dataset.act || ''); }"
    for day in range(2):
        await start(page); lost = []
        for i in range(120):
            s = await page.evaluate(SCREEN)
            if s["scr"] != "session": break
            k, at = s["kind"], await page.evaluate(ACTIVE)
            if k == "rate": await act(page, s, Human()); continue
            if k in ("type", "fix"):
                if not at.startswith(("textarea", "input")): lost.append((k, at))
                if k == "fix" and s["cur"].get("fixWords"): await page.keyboard.type(wf_letters({"words": s["cur"]["fixWords"], "hard": s["cur"]["fixHard"]}))
                else: await page.keyboard.type(s["cur"]["fixText"] if k == "fix" else s["cur"]["text"] if i % 4 else "the wrong line"); await page.keyboard.press("Enter")
            elif k == "letters":
                if not at.startswith("input"): lost.append((k, at))
                await page.keyboard.type(wf_letters(s["cur"]))
            elif k in ("cards", "pocket"):
                if at != "card": lost.append((k, at))
                await page.keyboard.press("1"); await page.wait_for_timeout(300)
            elif k in ("knock", "spot"):
                if at != "opt": lost.append((k, at))
                await page.keyboard.press("1"); await page.keyboard.press("Enter")
            elif k == "setup" and s["text"].count("Surprise"):
                if at != "field": lost.append((k, at))
                for _ in range(40):
                    if (await page.evaluate(ACTIVE)).startswith("main"): break
                    await page.keyboard.press("Tab")
                await page.keyboard.press("Enter")
            elif k in ("overhear", "listen", "qread"):
                if not at.startswith(("main", "div.wf-body")): lost.append((k, at))
                if k == "qread": await page.wait_for_function("() => !document.querySelector('.s-flash')", timeout=15000); continue
                await page.wait_for_function("() => { const m = document.querySelector('.wf-mainbtn'); return m && !m.disabled && document.activeElement === m; }", timeout=20000)
                await page.keyboard.press("Enter")
            elif k == "call":
                if "call" not in at: lost.append((k, at))
                await page.keyboard.press("Enter")
            else:
                if not at.startswith("main"): lost.append((k, at))
                await page.keyboard.press("Enter")
            await page.wait_for_timeout(480 if k in ("type", "letters", "fix") else 30)  # an answer's last keys never reach the next button
        if lost: await page.screenshot(path=str(OUT / f"wfw-keys-{day}.png"))
        c.ok(not lost, f"keys day {day}: the focus was on the next thing to do every time ({lost[:4]})")
        c.ok(await page.evaluate("() => M.app.current()") == "results", f"keys day {day}: played through to the results")
        await page.evaluate("ms => window.__machiShift(ms)", DAY)
    c.ok(not errors, f"keys: errors {errors[:3]}")
    await ctx.close()

async def leave(b, c):
    """Back in the middle of an answer pauses; End session keeps what was done; the next start the same day goes on."""
    ctx, page, errors = await open_app(b, "phone")
    if await page.locator('#welcome-go').count(): await page.click('#welcome-go')
    await start(page); hu = Human()
    for _ in range(3): await act(page, await page.evaluate(SCREEN), hu)
    n0 = await page.evaluate("() => Object.keys(M.store.state.items).filter(k => k.slice(-3) === '#vb').length")
    await page.evaluate("() => history.back()"); await page.wait_for_selector('.dialog, [role=dialog]')
    await page.get_by_role("button", name="End session").click(); await page.wait_for_function("() => M.app.current() === 'results'")
    hung = await page.evaluate("() => [document.querySelectorAll('.wf-trips .wf-lan-c').length, Array.from(document.querySelectorAll('.wf-trip-d')).map(x => x.textContent)]")
    c.ok(hung[0] >= 2 and hung[0] == len(hung[1]) and "only read" in hung[1], f"leave: a round that was ended early shows its lines on the results too, also one that was only read ({hung})")
    await start(page); kinds = await play_on(page, c, hu, "leave")
    c.ok(n0 >= 2 and "final" in kinds and await page.evaluate("() => M.app.current()") == "results", f"leave: lines met before leaving ({n0}), the next round plays through ({kinds[:8]})")
    c.ok(not errors, f"leave: errors {errors[:3]}")
    await ctx.close()

async def blocked(b, c):
    """A page whose storage is blocked (private windows, some previews): a whole first rehearsal still plays."""
    ctx, page, errors = await open_app(b, "phone", init="Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); Object.defineProperty(window, 'indexedDB', { get() { throw new Error('blocked'); } });")
    if await page.locator('#welcome-go').count(): await page.click('#welcome-go')
    await start(page); kinds = await play_on(page, c, Human(), "blocked")
    c.ok(await page.evaluate("() => M.app.current()") == "results" and kinds.count("final") >= 5, f"blocked: played through ({kinds})")
    c.ok(not errors, f"blocked: errors {errors[:3]}")
    await ctx.close()

async def known_words(page):
    await page.evaluate("""() => { const st = M.store.state, now = Date.now(), DAY = 86400000;
      M.content.words.slice(0, 300).forEach(w => { st.items[w.id + '#mean'] = { fsrs: { S: 6, D: 5, last: now - DAY, reps: 4, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [], first: now - 9 * DAY, seen: now - DAY, upd: now - DAY }; }); }""")

async def cold(b, c, vp="phone", scheme="dark"):
    """A v2.0 record told cold once, a week ago: typed exactly today it is known cold, and the screen says so."""
    ctx, page, errors = await open_app(b, vp, scheme)
    if await page.locator('#welcome-go').count(): await page.click('#welcome-go')
    await page.evaluate("""() => { const st = M.store.state, now = Date.now(), DAY = 86400000, W = M.wfw;
      W.newRec(st, 'wfw/e101', now - 30 * DAY, { arm: 'pl', forced: false }, W.prof(st), false);
      const r = st.items['wfw/e101#vb']; r.cue = 4; r.vb = { S: 9, D: 5, last: now - 8 * DAY, reps: 4, lapses: 0 }; r.lastExp = now - 8 * DAY; r.cold = [[now - 16 * DAY, 'hana']]; r.h = []; }""")
    await start(page); hu, asked, text = Human(), None, None
    for i in range(80):
        s = await page.evaluate(SCREEN)
        if s["scr"] != "session": break
        if s["cur"] and s["cur"].get("pid") == "wfw/e101":
            if s["kind"] in ("type", "letters", "quick"): asked = (s["step"], s["kind"])
            if s["kind"] == "final" and text is None: text = s["text"]; await page.screenshot(path=str(OUT / f"wfw-cold-{vp}-{scheme}.png"))
        if await act(page, s, hu, True) is None: c.ok(False, f"cold: stuck on {s['kind']}"); break
    c.ok(asked is not None and text and "Right" in text, f"cold {vp}: the old line is asked and told right ({asked}, {text and text[:90]!r})")
    c.ok(not errors, f"cold: errors {errors[:3]}")
    await ctx.close()

async def quick(b, c, vp="desktop", scheme="dark"):
    """A Quick lines block: intro (with its practice), 12-20 lines read for a set time, the end card; the block's slope."""
    ctx, page, errors = await open_app(b, vp, scheme)
    if await page.locator('#welcome-go').count(): await page.click('#welcome-go')
    await start(page, part="quick", minutes=5)
    hu, shots, lines, t0 = Human(), set(), 0, time.time()
    for _ in range(120):
        s = await page.evaluate(SCREEN)
        if s["scr"] != "session": break
        if s["ex"] == "wfw-quick" and s["step"] == "line" and s["kind"] in ("type", "letters"): lines += 1
        if s["kind"] == "qread":
            hu.ms += await page.evaluate("() => M.app.runner._R().trial.readMs || 0")
        if s["kind"] == "card" and "Quick lines" in s["text"] and "done" in s["text"]:
            await page.screenshot(path=str(OUT / f"wfw-quick-{vp}-{scheme}-end.png"))
            hu.tap(); await page.click('[data-act="quick-end"]'); continue
        k = await act(page, s, hu, right=(lines % 3 != 0), shots=shots, tag=f"quick-{vp}-{scheme}")
        if k is None:
            if await page.locator('[data-act="quick-start"]').count(): await page.click('[data-act="quick-start"]'); continue
            c.ok(False, f"quick: stuck on {s['kind']}: {s['text'][:120]}"); break
    blk = await page.evaluate("() => { const b = M.wfwQuick.lastBlock(M.store.state.profile.wfw); return b ? { n: b.sh.filter(x => x != null).length, slope: b.slope } : null; }")
    c.ok(blk and 12 <= blk["n"] <= 20, f"quick: {blk and blk['n']} lines answered (12-20)")
    c.ok(blk and blk["slope"] is not None and "slope" in blk["slope"], f"quick: the block has a slope {blk and blk['slope']}")
    c.ok(hu.ms <= 360000, f"quick: about {hu.ms / 60000:.1f} min of human time (<= 6 at 3 characters a second); test {time.time() - t0:.0f} s")
    c.ok(not errors, f"quick: errors {errors[:3]}")
    await ctx.close()

async def main():
    c = Checks("ex_wfw")
    want = set(a for a in sys.argv[1:]) or {"first", "ways", "keys", "leave", "blocked", "quick", "ja", "cold"}
    async with async_playwright() as p:
        b = await p.chromium.launch()
        if "first" in want:
            for vp, th in (("phone", "dark"), ("narrow", "light"), ("sideways", "dark"), ("desktop", "light")): await first_run(b, c, vp, th)
        if "ways" in want:
            for way in ("letters", "type"):
                for vp in ("phone", "narrow", "sideways", "desktop"):
                    for th in ("dark", "light"): await ways(b, c, way, vp, th)
        if "keys" in want: await keys(b, c)
        if "leave" in want: await leave(b, c)
        if "blocked" in want: await blocked(b, c)
        if "quick" in want: await quick(b, c, "desktop", "dark"); await quick(b, c, "phone", "light")
        if "cold" in want: await cold(b, c, "phone", "dark"); await cold(b, c, "desktop", "light")
        if "ja" in want:
            for vp, th in (("phone", "dark"), ("narrow", "light"), ("sideways", "light"), ("desktop", "dark")): await ways(b, c, "tiles", vp, th)
        await b.close()
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
