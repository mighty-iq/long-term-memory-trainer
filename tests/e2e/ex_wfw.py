"""Word for word in the browser (src/ex/wfw/*): the first-run door to a correct first answer within two minutes of human
time (390x844 and 1366x768), each answer mode with its own practice, the second try with hints, the complete line,
the next day's reviews with Spot the original, a Quick lines block (12-20 lines, about five minutes, a slope), answers
above a 280 px keyboard at 360x640, no scroll on small screens, night and day screenshots, no page errors.
Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/ex_wfw.py [first|modes|fit|spot|chips|quick|ja|cold ...]
chips: a mode switch on a review never moves the chips under the finger (one tap at the old place switches each mode).
fit also plays three days in first letters and in tiles at 390x844, 360x640 and 640x360: every screen (reviews with a
change note, Spot the original, the complete line) fits without a page scroll, every control on a scored screen 44 px."""
import asyncio, sys, pathlib, re, time
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT, VIEWPORTS, app_url
from shell_common import Checks
from ex_common import SHIFT

KB = 280  # the phone keyboard the answers must clear at 360x640
DAY = 86400000

async def open_app(b, vp, scheme="dark", touch=None):
    ctx = await b.new_context(viewport=VIEWPORTS[vp], color_scheme=scheme, has_touch=(vp != "desktop") if touch is None else touch)
    await ctx.add_init_script(SHIFT)
    page = await ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    await page.goto(app_url(test=True))
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')")
    return ctx, page, errors

SCREEN = """() => {
  const q = (s) => document.querySelector(s), scr = M.app.current();
  const o = { scr };
  if (scr !== 'session') return o;
  const R = M.app.runner._R(), t = R && R.trial;
  o.ex = t && t.ex; o.step = t && t.step; o.n = R ? R.run.n : 0;
  o.cur = M.exWfw && M.exWfw._cur ? Object.assign({}, M.exWfw._cur) : null;
  o.spot = M.exWfwSpot && M.exWfwSpot._cur ? Object.assign({}, M.exWfwSpot._cur) : null;
  o.quick = M.exWfwQuick && M.exWfwQuick._cur ? Object.assign({}, M.exWfwQuick._cur) : null;
  o.kind = q('.pt-rate') ? 'rate' : q('.wf-intro') ? 'card' : q('[data-act="hide"]') ? 'read' : q('.wf-gist') ? 'gist' : q('.wf-filler') ? 'filler' : q('.wf-second') ? 'second'
    : q('[data-wf="done"]') ? 'final' : q('textarea.wf-in') ? 'type' : q('.wf-tilebox') ? 'tiles' : q('input.wf-letter') ? 'letters' : q('.wf-sayb') ? 'say'
    : q('.wf-spot-opts') ? (q('.wf-spot-end') ? 'spotend' : 'spot') : q('.wf-reveal') ? 'reveal' : q('.wf-card.wf-quick') ? 'qread' : 'other';
  o.hideOn = !!(q('[data-act="hide"]') && !q('[data-act="hide"]').disabled);
  o.nextLine = !!q('.wf-nextsteps');
  o.secondHead = q('.wf-second .wf-ask') ? q('.wf-second .wf-ask').innerText : null;
  o.text = (q('.trial') || {}).innerText || '';
  return o;
}"""

def words_of(text):
    return re.findall(r"\S+", text)

class Human:
    """Human time: reading at 4 words a second (at least 1.5 s a screen) and acting: 4 characters a second typed,
    0.8 s a tap. The test acts fast and adds up what a person would need."""
    def __init__(self): self.ms = 0
    def read(self, text, min_s=1.5): self.ms += max(min_s, len(words_of(text)) / 4.0) * 1000
    def type(self, s): self.ms += len(s) / 4.0 * 1000
    def tap(self, n=1): self.ms += 800 * n

def wrongish(text):
    w = words_of(text)
    return " ".join(w[: max(1, len(w) // 2)])

# fix round 3 (fp3-ret): the last look before a meaning step says what follows it; every second try says why it came
SEEN = {"read_next": None, "gist_told": [], "second_heads": []}
SECOND_WHY = ("You chose I don’t know", "Nothing in your first try matched", "Your first try had ")

async def act(page, s, hu, right=True, mode_pick=None, shots=None, tag=""):
    """One action on the current screen; returns the screen kind it acted on."""
    k = s["kind"]
    if k == "read": SEEN["read_next"] = s.get("nextLine")
    elif k == "gist": SEEN["gist_told"].append(bool(SEEN["read_next"]))
    elif k == "second" and s.get("secondHead"): SEEN["second_heads"].append(s["secondHead"])
    if shots is not None and k not in shots:
        shots.add(k); await page.screenshot(path=str(OUT / f"wfw-{tag}-{k}.png"))
    if k == "rate":
        for key in ("fun", "clarity", "diff"):
            await page.click(f'.pt-rate .pt-pt[data-k="{key}"][data-v="4"]')
        await page.click('#pt-save-rating')
    elif k == "card":
        hu.read(s["text"]); hu.tap(); await page.click('.wf-intro [data-prac="continue"], .wf-intro [data-act]')
    elif k == "read":
        hu.read(s["cur"]["text"] if s["cur"] else s["text"], 2.0); hu.tap()
        await page.wait_for_selector('[data-act="hide"]:not([disabled])', timeout=5000)
        await page.click('[data-act="hide"]')
    elif k == "gist":
        g = s["cur"]["gist"]; hu.read(s["text"]); hu.tap()
        await page.click(f'.wf-gist .opt[data-i="{g["answerIdx"]}"]'); await page.click('[data-act="gist-next"]')
    elif k == "filler":
        hu.tap(); await page.click('.wf-filler [data-big="1"]')
    elif k == "type":
        src = s["quick"] if s.get("ex") == "wfw-quick" and s["quick"] else s["cur"]
        txt = src["text"] if right else wrongish(src["text"])
        if src.get("lang") == "ja": txt = src["kana"] if right else src["kana"][:3]
        hu.read(s["text"], 1.0); hu.type(txt)
        # typed key by key (a fill would look like a keyboard suggestion and void a cold check)
        await page.locator('textarea.wf-in').press_sequentially(txt); await page.click('[data-act="check"]')
    elif k == "letters":
        ws = s["cur"]["words"] if s["cur"] else s["quick"]["words"]
        letters = "".join(next((c for c in w.lower() if c.isalnum()), "") for w in ws)
        if not right: letters = "zz" + letters[1:]
        hu.read(s["text"], 1.0); hu.ms += 400 * len(ws)
        await page.locator('input.wf-letter').type(letters)
    elif k == "tiles":
        chunks = s["cur"]["chunks"]; hu.read(s["text"], 2.0); hu.tap(len(chunks) + 1)
        for i in range(len(chunks)):
            if not right and i == 0: continue
            await page.click(f'.wf-tile[data-k="{i}"]:not([disabled])')
        await page.click('[data-act="check"]')
    elif k == "say":
        hu.read(s["text"]); hu.tap(2)
        await page.click('[data-act="said"]'); await page.click('[data-act="say-done"]')
    elif k == "second":
        hu.read(s["text"]); n = await page.locator('input.wf-gap').count()
        if n:
            await page.click('[data-act="hint"]'); hu.tap()
            for i in range(4):
                if await page.locator('input.wf-gap:not([readonly])').count() == 0: break
                await page.click('[data-act="hint"]'); hu.tap()
            await page.click('[data-act="check2"]'); hu.tap()
        else:
            await page.click('.wf-jach .opt[data-i="0"]'); hu.tap()
    elif k == "final" and s.get("ex") == "wfw-quick" and s.get("step") == "line":
        hu.ms += 1500
        await page.wait_for_function("() => !document.querySelector('[data-wf=\"done\"]')", timeout=8000)
    elif k in ("final", "spotend", "reveal"):
        hu.read(s["text"]); hu.tap(); await page.click('[data-act="next"]:not([disabled])')
    elif k == "spot":
        hu.read(s["text"]); hu.tap(); await page.click(f'.wf-spot-opts .opt[data-i="{s["spot"]["answerIdx"]}"]')
    elif k == "qread":
        await page.wait_for_function("() => !document.querySelector('.wf-card.wf-quick:not(.is-done)')", timeout=15000)
    else:
        return None
    await page.wait_for_timeout(60)
    return k

async def fits(page):
    return await page.evaluate("() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1")

async def first_run(b, c, vp):
    """Fresh player: Today's door → intro → practice → rule → the first line told back exactly."""
    ctx, page, errors = await open_app(b, vp)
    hu, t0 = Human(), time.time()
    if await page.locator('#welcome-go').count():
        hu.read(await page.inner_text('#welcome-go')); await page.click('#welcome-go')
    door = page.locator('[data-act="door-wfw"]')
    if await door.count():
        hu.read("Today"); hu.tap(); await door.click()
    else:
        c.ok(False, f"{vp}: the first-run door to Word for word is on Today"); await page.evaluate("() => M.exWfw.start()")
    shots, first_ok, seen_final = set(), None, 0
    for _ in range(60):
        s = await page.evaluate(SCREEN)
        if s["scr"] != "session": break
        if s["kind"] == "final":
            if s["cur"] and not s["cur"]["practice"]:
                cls = await page.eval_on_selector_all('[data-wf="done"] .wf-w', "els => els.map(e => e.getAttribute('data-cls'))")
                first_ok = all(x == "ok" for x in cls) and len(cls) > 0
                await page.screenshot(path=str(OUT / f"wfw-first-{vp}-final.png"))
                break
        if vp in ("narrow",) and not await fits(page): c.ok(False, f"{vp}: {s['kind']} needs a scroll")
        k = await act(page, s, hu, True, shots=shots, tag="first-" + vp)
        if k is None: c.ok(False, f"{vp}: stuck on {s['kind']}: {s['text'][:120]}"); break
    c.ok(first_ok is True, f"{vp}: first counted line told back exactly, every word lit")
    c.ok(hu.ms <= 120000, f"{vp}: human time to a correct first answer {hu.ms / 1000:.0f} s (<= 120 s); test {time.time() - t0:.0f} s")
    c.ok(not errors, f"{vp}: errors {errors[:3]}")
    print(vp, "first answer after", round(hu.ms / 1000), "s of human time")
    await ctx.close()

async def play_on(page, c, hu, tag, right_every=3, shots=None, limit=120, fit_small=False):
    """Plays the rest of the session: every right_every-th answer half wrong (second try, hints). Returns kinds seen."""
    kinds, n = [], 0
    for _ in range(limit):
        s = await page.evaluate(SCREEN)
        if s["scr"] != "session": break
        if fit_small and s["kind"] not in ("final",) and not await fits(page): c.ok(False, f"{tag}: {s['kind']} needs a scroll")
        right = True
        if s["kind"] in ("type", "letters", "tiles"):
            n += 1; right = (n % right_every) != 0
        k = await act(page, s, hu, right, shots=shots, tag=tag)
        if k is None: c.ok(False, f"{tag}: stuck on {s['kind']}: {s['text'][:160]}"); break
        kinds.append(k)
    return kinds

async def modes(b, c):
    """Each answer mode: its practice the first time, then a line in it; wrong typed answers reach the second try. The
    mode is set before the line that will use it starts (on the final screen of the line before)."""
    ctx, page, errors = await open_app(b, "phone")
    if await page.locator('#welcome-go').count(): await page.click('#welcome-go')
    order = ["letters", "type", "tiles", "say"]
    await page.evaluate("m => M.exWfw.setPref('en', m)", order[0])
    await page.evaluate("() => M.exWfw.start()")
    hu, shots, i, kinds, dealt = Human(), set(), 0, [], {}
    for _ in range(140):
        s = await page.evaluate(SCREEN)
        if s["scr"] != "session":
            if i >= len(order): break
            await page.evaluate("() => M.exWfw.start()"); continue
        if s["kind"] in ("type", "letters", "tiles", "say") and s["cur"] and not s["cur"]["practice"]:
            dealt.setdefault(s["kind"], 0); dealt[s["kind"]] += 1
        if s["kind"] == "final" and s["cur"] and not s["cur"]["practice"] and i < len(order) and s["cur"].get("mode") == order[i]:
            i += 1
            if i < len(order): await page.evaluate("m => M.exWfw.setPref('en', m)", order[i])
        cur_mode = order[min(i, len(order) - 1)]
        k = await act(page, s, hu, right=(cur_mode != "type"), shots=shots, tag="modes")
        if k is None: c.ok(False, f"modes: stuck on {s['kind']}"); break
        kinds.append(k)
        if i >= len(order) and k == "final": break
    for m in order:
        c.ok(dealt.get(m, 0) >= 1, f"modes: a counted line in {m} mode ({dealt})")
        c.ok(await page.evaluate("m => M.store.hasFlag('ex:wfw-mode-' + m)", m), f"modes: {m} practice flag set")
    c.ok("second" in kinds, "modes: a wrong typed answer leads to the second try")
    c.ok(not errors, f"modes: errors {errors[:3]}")
    await ctx.close()

async def keyboard_fit(b, c):
    """360x640: the answer field and its Check button sit above a 280 px keyboard (typing and first letters)."""
    for touch in (False, True):
        ctx, page, errors = await open_app(b, "narrow", touch=touch)
        if await page.locator('#welcome-go').count(): await page.click('#welcome-go')
        await page.evaluate("() => M.exWfw.start()")
        hu, checked = Human(), set()
        for _ in range(40):
            s = await page.evaluate(SCREEN)
            if s["scr"] != "session": break
            if s["kind"] in ("type", "letters", "second") and s["kind"] not in checked:
                checked.add(s["kind"])
                sel = {"type": ['textarea.wf-in', '[data-act="check"]'], "letters": ['input.wf-letter', '.wf-slots'], "second": ['input.wf-gap', '[data-act="check2"]']}[s["kind"]]
                for q in sel:
                    box = await page.locator(q).first.bounding_box()
                    c.ok(box is not None and box["y"] + box["height"] <= 640 - KB + 0.5, f"fit touch={touch}: {s['kind']} {q} bottom {box and round(box['y'] + box['height'])} <= {640 - KB}")
                await page.screenshot(path=str(OUT / f"wfw-fit-{'touch' if touch else 'keys'}-{s['kind']}.png"))
            k = await act(page, s, hu, right=not (s["kind"] == "type" and "second" not in checked))
            if k is None: break
        c.ok({"type", "second"} <= checked if not touch else "letters" in checked, f"fit touch={touch}: screens checked {sorted(checked)}")
        c.ok(not errors, f"fit: errors {errors[:3]}")
        await ctx.close()

# every screen fits with no page scroll (a box that scrolls on its own may hold the rest) and every control on a scored
# screen is at least 44 px (release candidate, the 30-day journey: a sideways review in first letters with a change note
# ran 14 px past the screen, tiles 66 px, and Spot's options were 33 px tall)
FIT3 = """() => { const inScroller = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return true; } return false; };
  const H = innerHeight, W = innerWidth, out = [];
  document.querySelectorAll('.trial *, .fb *').forEach(e => { const r = e.getBoundingClientRect(); if ((r.bottom > H + 1 || r.right > W + 1) && r.height && getComputedStyle(e).position !== 'fixed' && !inScroller(e)) out.push((typeof e.className === 'string' ? e.className : e.tagName) + ':' + Math.round(r.bottom)); });
  const small = [...document.querySelectorAll('.trial button, .trial .opt, .trial [role=button]')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden' && !e.disabled && !e.hasAttribute('data-rt-ignore') && (r.width < 43.5 || r.height < 43.5); })
    .map(e => (typeof e.className === 'string' ? e.className : e.tagName) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height));
  return { ok: document.documentElement.scrollHeight <= H + 1 && document.documentElement.scrollWidth <= W + 1 && !out.length, sh: document.documentElement.scrollHeight, out: out.slice(0, 4), small: small.slice(0, 3) }; }"""

async def screens_fit(b, c, vp):
    """Day 0 all right (so a round closes and the next day opens with its change note), then two days of reviews (with
    Spot the original), in first letters and in tiles (the tallest answers): every screen fits, every control 44 px."""
    bad, small, kinds = {}, {}, set()
    for mode in ("letters", "tiles"):
        ctx, page, errors = await open_app(b, vp)
        if await page.locator('#welcome-go').count(): await page.click('#welcome-go')
        await page.evaluate("m => M.exWfw.setPref('en', m)", mode)
        await page.evaluate("() => M.exWfw.start()")
        hu = Human()
        for day in range(3):
            for i in range(70):
                s = await page.evaluate(SCREEN)
                if s["scr"] != "session": break
                f = await page.evaluate(FIT3)
                key = f"{s['kind']}/{s.get('step')}"; kinds.add(key)
                if not f["ok"] and key not in bad:
                    bad[key] = f; await page.screenshot(path=str(OUT / f"wfw-fit3-{vp}-{mode}-{s['kind']}.png"))
                if f["small"] and s["kind"] not in ("card", "rate", "read") and key not in small: small[key] = f["small"]
                k = await act(page, s, hu, day == 0 or i % 3 != 2)
                if k is None: break
            if await page.evaluate("() => M.app.current()") == "session": await page.evaluate("() => M.app.runner.finish(true)")
            if await page.locator('[data-act="wfw-follow"]').count(): await page.click('[data-act="wfw-follow"]')
            await page.evaluate("ms => window.__machiShift(ms)", DAY + 3600000)
            await page.evaluate("() => M.exWfw.start()")
        c.ok(not errors, f"fit3 {vp} {mode}: errors {errors[:2]}")
        await ctx.close()
    c.ok(not bad, f"fit3 {vp}: every screen fits without a page scroll ({bad})")
    c.ok(not small, f"fit3 {vp}: every control on a scored screen is 44 px at least ({small})")
    c.ok(any(k.startswith(("letters/review", "tiles/review")) for k in kinds) and any(k.startswith("spot/") for k in kinds), f"fit3 {vp}: reviews and Spot were seen ({sorted(kinds)})")

async def next_day(b, c, vp="phone", scheme="dark"):
    """A first round, then a day later: reviews from a prompt (no reading first) and Spot the original."""
    ctx, page, errors = await open_app(b, vp, scheme)
    if await page.locator('#welcome-go').count(): await page.click('#welcome-go')
    if scheme == "light": await page.evaluate("() => M.store.setSettings({ theme: 'day' })")
    await page.evaluate("() => M.exWfw.start()")
    hu, shots = Human(), set()
    await play_on(page, c, hu, f"d0-{vp}-{scheme}", shots=shots)
    c.ok(await page.evaluate("() => M.app.current()") == "results", f"{vp}: the first round ends on the results screen")
    await page.screenshot(path=str(OUT / f"wfw-d0-{vp}-{scheme}-results.png"))
    if await page.locator('[data-act="wfw-follow"]').count():
        await page.click('[data-act="wfw-follow"]')
    c.ok(await page.evaluate("() => !M.track || M.track.follows(M.store.state, 'wfw')"), f"{vp}: one tap on the results follows Word for word")
    await page.evaluate("ms => window.__machiShift(ms)", DAY + 3600000)
    await page.evaluate("() => M.exWfw.start()")
    kinds = await play_on(page, c, hu, f"d1-{vp}-{scheme}", shots=shots, fit_small=vp in ("narrow", "sideways"))
    c.ok("spot" in kinds, f"{vp}: Spot the original on day 2 ({kinds})")
    steps = await page.evaluate("() => (M.store.state.log || []).filter(e => e.seg === 'wfw').map(e => e.ex + ':' + (e.x ? e.x.st : '?'))")
    c.ok(any("review" in x for x in steps), f"{vp}: a review was logged ({steps[-8:]})")
    c.ok(not errors, f"{vp}: errors {errors[:3]}")
    await ctx.close()

CHIPS = """() => [...document.querySelectorAll('.wf-modes .wf-mode')].map(b => { const r = b.getBoundingClientRect();
  return { mode: b.dataset.mode, on: b.classList.contains('is-on'), x: r.x + r.width / 2, y: r.y + r.height / 2 }; })"""

async def chips(b, c, vp="phone"):
    """Fix round 2, item 3: on a review a day later, a mode switch never moves the chips under the finger. Taps land at
    the chip positions measured before any switch (a person taps where the chip was): one tap each, every mode."""
    ctx, page, errors = await open_app(b, vp)
    if await page.locator('#welcome-go').count(): await page.click('#welcome-go')
    await page.evaluate("() => M.exWfw.start()")
    hu = Human()
    await play_on(page, c, hu, f"chips-d0-{vp}")
    if await page.locator('[data-act="wfw-follow"]').count(): await page.click('[data-act="wfw-follow"]')
    await page.evaluate("ms => window.__machiShift(ms)", DAY + 3600000)
    await page.evaluate("() => M.exWfw.start()")
    tested, moved, taps = 0, [], []
    for _ in range(80):
        s = await page.evaluate(SCREEN)
        if s["scr"] != "session": break
        if s["kind"] in ("type", "letters", "tiles", "say") and await page.locator(".wf-modes").count() and not tested:
            before = await page.evaluate(CHIPS)
            pos = {x["mode"]: (x["x"], x["y"]) for x in before}
            cur = next(x["mode"] for x in before if x["on"])
            for m in [x["mode"] for x in before if x["mode"] != cur] + [cur]:
                await page.mouse.click(*pos[m]); await page.wait_for_timeout(150)
                if await page.locator(".ex-prac, .wf-intro").count(): taps.append((m, "practice in between")); break
                after = await page.evaluate(CHIPS)
                on = [x["mode"] for x in after if x["on"]]
                taps.append((m, on[0] if on else None))
                for x in after:
                    if abs(x["x"] - pos[x["mode"]][0]) > 1 or abs(x["y"] - pos[x["mode"]][1]) > 1: moved.append((m, x["mode"], round(x["y"] - pos[x["mode"]][1])))
            await page.screenshot(path=str(OUT / f"wfw-chips-{vp}.png"))
            tested = 1
            s = await page.evaluate(SCREEN)
        k = await act(page, s, hu, True)
        if k is None: c.ok(False, f"chips {vp}: stuck on {s['kind']}"); break
        if tested: break
    c.ok(tested == 1, f"chips {vp}: a review with the mode chips")
    c.ok(all(a == b for a, b in taps) and taps, f"chips {vp}: one tap at the old place switches each mode ({taps})")
    c.ok(not moved, f"chips {vp}: the chips stay put after a switch ({moved[:6]})")
    c.ok(not errors, f"chips {vp}: errors {errors[:3]}")
    await ctx.close()

async def quick(b, c, vp="desktop", scheme="dark"):
    """A Quick lines block: intro (with its practice), 12-20 lines read for a set time, the end card; the block's slope."""
    ctx, page, errors = await open_app(b, vp, scheme)
    if await page.locator('#welcome-go').count(): await page.click('#welcome-go')
    if scheme == "light": await page.evaluate("() => M.store.setSettings({ theme: 'day' })")
    await page.evaluate("() => { M.wfwSeg.params.forcePart = 'quick'; M.exWfw.start(); }")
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
    c.ok(hu.ms <= 300000, f"quick: about {hu.ms / 60000:.1f} min of human time (<= 5); test {time.time() - t0:.0f} s")
    c.ok(not errors, f"quick: errors {errors[:3]}")
    await ctx.close()

async def japanese(b, c, vp="phone", scheme="dark"):
    """With 300 known words, a Japanese passage comes in the first round: heard and read, told back in tiles."""
    ctx, page, errors = await open_app(b, vp, scheme)
    if await page.locator('#welcome-go').count(): await page.click('#welcome-go')
    if scheme == "light": await page.evaluate("() => M.store.setSettings({ theme: 'day' })")
    await page.evaluate("""() => { const st = M.store.state, now = Date.now(), DAY = 86400000;
      M.content.words.slice(0, 300).forEach(w => { st.items[w.id + '#mean'] = { fsrs: { S: 6, D: 5, last: now - DAY, reps: 4, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [], first: now - 9 * DAY, seen: now - DAY, upd: now - DAY }; });
      M.exWfw.start(); }""")
    hu, shots, ja = Human(), set(), None
    for _ in range(80):
        s = await page.evaluate(SCREEN)
        if s["scr"] != "session": break
        if s["cur"] and s["cur"]["lang"] == "ja" and not s["cur"]["practice"] and s["kind"] in ("read", "tiles", "final"):
            await page.screenshot(path=str(OUT / f"wfw-ja-{vp}-{scheme}-{s['kind']}.png"))
            if s["kind"] == "final":
                ja = await page.eval_on_selector_all('[data-wf="done"] .wf-w', "els => els.map(e => e.getAttribute('data-cls'))")
        k = await act(page, s, hu, True, shots=shots, tag=f"ja-{vp}-{scheme}")
        if k is None: c.ok(False, f"ja: stuck on {s['kind']}: {s['text'][:120]}"); break
    c.ok(ja is not None and len(ja) > 0 and all(x == "ok" for x in ja), f"ja {vp}: a Japanese passage told back in tiles, every word lit ({ja})")
    c.ok(not errors, f"ja: errors {errors[:3]}")
    await ctx.close()

async def cold(b, c, vp="phone", scheme="dark"):
    """A line told cold once, a week ago: today's cold check (typed, no hints, no reading first) told exactly makes it
    known cold, said on the spot; then "I don't know" on the next line opens the second try with every gap."""
    ctx, page, errors = await open_app(b, vp, scheme)
    if await page.locator('#welcome-go').count(): await page.click('#welcome-go')
    if scheme == "light": await page.evaluate("() => M.store.setSettings({ theme: 'day' })")
    await page.evaluate("""() => { const st = M.store.state, now = Date.now(), DAY = 86400000, W = M.wfw;
      M.exu.mark('wfw-intro'); ['type', 'letters', 'tiles', 'say'].forEach(m => M.exu.mark('wfw-mode-' + m)); M.exu.mark('wfw-rule'); M.exu.mark('wfw-spot');
      ['wfw/e101', 'wfw/e102'].forEach((id, k) => { W.newRec(st, id, now - 30 * DAY, { arm: 'pl', forced: false }, W.prof(st), false);
        const r = st.items[id + '#vb']; r.cue = 4; r.vb = { S: 9, D: 5, last: now - 8 * DAY, reps: 4, lapses: 0 }; r.lastExp = now - 8 * DAY - k * 1000;
        r.cold = k === 0 ? [[now - 16 * DAY, 'hana']] : []; r.h = []; });
      M.exWfw.setPref('en', 'letters'); M.exWfw.start(); }""")
    hu, known_note, idk_second = Human(), False, False
    for i in range(40):
        s = await page.evaluate(SCREEN)
        if s["scr"] != "session": break
        if s["kind"] == "type" and s["step"] == "cold" and s["cur"]["pid"] == "wfw/e102":
            await page.click('.wf-type [data-act="idk"]')
            await page.wait_for_selector('.wf-second', timeout=5000)
            idk_second = await page.locator('input.wf-gap').count() >= 4 and "You chose I don’t know" in await page.inner_text('.wf-second .wf-ask')
            await page.screenshot(path=str(OUT / f"wfw-cold-{vp}-{scheme}-idk.png"))
            continue
        if s["kind"] == "final" and s["cur"] and s["cur"]["pid"] == "wfw/e101":
            known_note = "Known cold" in s["text"]
            await page.screenshot(path=str(OUT / f"wfw-cold-{vp}-{scheme}-known.png"))
        k = await act(page, s, hu, True)
        if k is None: c.ok(False, f"cold: stuck on {s['kind']}"); break
    c.ok(known_note, f"cold {vp}: the second cold success says Known cold on the spot")
    c.ok(await page.evaluate("() => !!M.store.state.items['wfw/e101#vb'].known"), f"cold {vp}: the record is known cold")
    c.ok(idk_second, f"cold {vp}: I don't know opens the second try with every gap, and says so")
    c.ok(not errors, f"cold: errors {errors[:3]}")
    await ctx.close()

async def main():
    c = Checks("ex_wfw")
    want = set(a for a in sys.argv[1:]) or {"first", "modes", "fit", "spot", "chips", "quick", "ja", "cold"}
    async with async_playwright() as p:
        b = await p.chromium.launch()
        if "first" in want:
            for vp in ("phone", "desktop"): await first_run(b, c, vp)
        if "modes" in want: await modes(b, c)
        if "fit" in want:
            await keyboard_fit(b, c)
            for vp in ("phone", "narrow", "sideways"): await screens_fit(b, c, vp)
        if "spot" in want:
            await next_day(b, c, "phone", "dark")
            await next_day(b, c, "narrow", "light")
            await next_day(b, c, "sideways", "dark")
            await next_day(b, c, "desktop", "light")
        if "chips" in want:
            for vp in ("phone", "desktop", "sideways"): await chips(b, c, vp)
        if "quick" in want:
            await quick(b, c, "desktop", "dark")
        if "cold" in want:
            await cold(b, c, "phone", "dark")
            await cold(b, c, "desktop", "light")
        if "ja" in want:
            await japanese(b, c, "phone", "dark")
            await japanese(b, c, "narrow", "light")
        await b.close()
    heads = SEEN["second_heads"]
    if heads:
        c.ok(all(any(w in x for w in SECOND_WHY) for x in heads), f"every second try says why it came ({len(heads)}; {[x for x in heads if not any(w in x for w in SECOND_WHY)][:2]})")
    if want & {"modes"}:
        c.ok(any("Your first try had " in x for x in heads), f"a wrong typed answer's second try says how many words the first try had ({heads[:2]})")
    if SEEN["gist_told"]:
        c.ok(all(SEEN["gist_told"]), f"the last look before each meaning step says what follows it ({SEEN['gist_told']})")
    print("meaning steps seen:", len(SEEN["gist_told"]), "second tries seen:", len(heads))
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
