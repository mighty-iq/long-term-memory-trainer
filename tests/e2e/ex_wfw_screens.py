"""Word for word, every step of the screens by itself (CONTRACTS-6 §4), dealt by tests/e2e/wfw_stub.js instead of the engine:
sheet: each step and state at 390x844, 360x640, 640x360 and 1366x768, night and day: fits without a page scroll, every
control 44 px and named, axe clean, nothing animated while a line is shown, heard or told back, one main-button place;
screenshots and contact sheets in out/. out: what each step returns. line: Line! at every position. slots: first letters
with composing keyboards, corrections, backspace, two wrong letters, a wrong whole word. pause: pause, resume, rotation and
Back in each step, typed text kept. keyboard: the foot above a phone keyboard. safe: the system's own strips on a phone without buttons. double: a double
tap answers one step. motion: the lantern lights once, nothing moves otherwise. zoom: a page
zoomed four times. sound: no clip, no sound, a failed clip.
Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/ex_wfw_screens.py [sheet|out|line|slots|pause|keyboard|safe|motion|zoom|sound|double ...] [--quick]
(needs dist/machi-test.html: node tools/build.mjs --test)"""
import asyncio, json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT, VIEWPORTS, app_url, ROOT
from shell_common import Checks
from ex_common import WF_SCREEN, wf_act, wf_letters

STUB = ROOT / "tests/e2e/wfw_stub.js"
AXE = ROOT / "tmp/axe/node_modules/axe-core/axe.min.js"
QUICK = "--quick" in sys.argv

async def open_stub(b, vp, scheme="dark", touch=None, init=None, reduced=False):
    ctx = await b.new_context(viewport=VIEWPORTS[vp], color_scheme=scheme, has_touch=(vp != "desktop") if touch is None else touch, reduced_motion="reduce" if reduced else "no-preference")
    if init: await ctx.add_init_script(init)
    page = await ctx.new_page(); page.set_default_timeout(8000)
    errors = []
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    await page.goto(app_url(test=True))
    await page.wait_for_function("() => document.documentElement.getAttribute('data-ready') === '1'")
    if await page.locator('#welcome-go').count(): await page.click('#welcome-go')
    await page.evaluate("t => { M.store.setSettings({ theme: t }); if (M.app.applyTheme) M.app.applyTheme(t); }", "night" if scheme == "dark" else "day")
    await page.add_script_tag(path=str(STUB)); await page.evaluate("() => M.exWfw.setPref('en', 'letters')")
    # a clip that "plays" 80 ms, the tutorial cards of the older steps seen, a last block of Quick lines to be asked about
    await page.evaluate("""() => { const has = M.audio.has; M.audio.has = k => k === 'fake' || has(k); const play = M.audio.play; M.audio.play = (k, o) => k === 'fake' ? new Promise(r => setTimeout(() => r(true), 80)) : play(k, o);
      ['wfw-spot', 'wfw-quick'].forEach(x => M.exu.mark(x)); M.wfw.prof(M.store.state).quick = { blocks: [{ id: 'q9', at: Date.now() - 3 * 86400000, lines: ['The old baker opened his shop early.', 'Mika painted the wooden fence green.', 'x y'], sh: [1] }] }; }""")
    return ctx, page, errors

async def deal(page, trials, more=None):
    await page.evaluate("() => { if (M.app.runner.running()) M.app.runner.finish(true); M.ui.dialog.closeAll(); }")
    await page.evaluate("([t, m]) => window.__wfw.deal(t, { more: m })", [trials, more or []])
    await page.wait_for_selector('.wf-frame2')

OVER = {"ex": "wfw-over", "fmt": "study", "step": "hear", "audio": "fake", "first": True, "frame": {"speaker": "ken", "place": "station", "cue": "the rain"}}
SPOT = {"ex": "wfw-spot", "fmt": "spot", "step": "spot", "frame": {"speaker": "ken", "place": "station"}}
QLINE = {"ex": "wfw-quick", "fmt": "quick", "step": "line", "text": "Taro carried two heavy baskets home.", "readMs": 150, "mode": "letters"}
MORE = [["wfw/law01", 1], ["wfw/med03", 3], ["wfw/sea04", 2]]
CARDS = [{"pid": "wfw/law08", "field": "law", "name": "Law and rules", "topic": "lease: money held back", "words": 18, "marks": 2, "heavy": False},
         {"pid": "wfw/sea10", "field": "sea", "name": "Weather, sea and timetables", "topic": "the night ferry in fog", "words": 24, "marks": 4, "heavy": True}]
FIELDS_JS = "() => Object.values(M.wfw.index(M.content).packs).filter(p => p.lang === 'en').map(p => ({ id: p.id, name: p.name, blurb: p.blurb || '', marks: [1, 4], sample: '' }))"

async def longest(page):
    return await page.evaluate("() => { let b = null; for (const p of Object.values(M.wfw.index(M.content).packs)) if (p.lang === 'en') for (const l of p.lines) if (!b || l.text.length > b.text.length) b = l; return b.id; }")

MEASURE = """() => { const H = innerHeight, W = innerWidth, out = [], b = document.querySelector('.wf-body');
  document.querySelectorAll('.trial *').forEach(e => { const r = e.getBoundingClientRect(), p = getComputedStyle(e).position; if (!r.height || e.closest('.sr') || e.closest('.is-gone')) return; if (b && b.contains(e) && b.scrollHeight > b.clientHeight + 1) return; if (r.bottom > H + 1 || r.right > W + 1 || r.left < -1) out.push((e.className.baseVal || e.className || e.tagName) + ':' + Math.round(r.right) + ',' + Math.round(r.bottom)); });
  const ctl = [...document.querySelectorAll('.trial button, .trial input, .trial textarea')].filter(e => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility !== 'hidden'; });
  const small = ctl.filter(e => !e.disabled && !e.hasAttribute('data-rt-ignore') && (e.getBoundingClientRect().width < 43.5 || e.getBoundingClientRect().height < 43.5)).map(e => e.className + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height));
  const bare = ctl.filter(e => !(e.getAttribute('aria-label') || (e.tagName === 'BUTTON' && e.innerText.trim()))).map(e => e.className);
  const m = document.querySelector('.wf-mainbtn'), mr = m && m.getBoundingClientRect(), q = document.querySelector('.wf-quiet'), qr = q && q.getBoundingClientRect();
  return { sh: document.documentElement.scrollHeight, H, sw: document.documentElement.scrollWidth, W, out: out.slice(0, 5), small, bare, inner: b ? b.scrollHeight - b.clientHeight : 0, anim: document.getAnimations().length,
    main: mr ? [Math.round(mr.right), Math.round(mr.bottom)] : null, quietH: qr ? Math.round(qr.height) : 0, kb: !!document.querySelector('.is-kb'), focus: (document.activeElement || {}).className || '' }; }"""
AXE_RUN = """async () => { const r = await axe.run(document.querySelector('.session'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] });
  return r.violations.map(v => v.id + ' ' + v.impact + ' ' + (v.nodes[0] && v.nodes[0].target.join(' '))); }"""

TYPING = []  # milliseconds a key costs while the longest recital is typed

def tell(pid, step="minute", ask="type", **k):
    return dict({"step": step, "pid": pid, "ask": ask, "gap": 70, "play": False}, **k)

async def states(page):
    """(name, trials, drive): drive walks from the first trial's first screen to the state."""
    long = await longest(page); fields = await page.evaluate(FIELDS_JS); L = "wfw/law08"
    async def none(): pass
    async def click(*sel, noclick=False):
        for x in sel: await (page.wait_for_selector(x) if noclick else page.click(x))
    async def typ(text): await page.locator('textarea.wf-in').press_sequentially(text)
    async def word(sel, text): await page.locator(sel).press_sequentially(text)
    text = await page.evaluate("p => M.wfw.passage(M.content, p).text", L)
    async def right(): await typ(text); await click('[data-act="check"]')
    async def wrong(): await typ(text.replace("shall", "must").replace("thirty", "forty").replace("photograph", "photo")); await click('[data-act="check"]')
    async def called(): await click('.wf-pick[data-i="1"]'); await page.wait_for_selector('.s-call')
    async def fix(): await wrong(); await click('[data-act="fix"]')
    async def fixed():
        await fix(); await typ(await page.evaluate("() => M.exWfw._cur.fixText")); await click('[data-act="fix-done"]')
    async def fixletters():
        c = await page.evaluate("() => M.exWfw._cur"); await word('input.wf-letter', wf_letters(c, False))
        if await page.locator('[data-act="check"]').count(): await click('[data-act="check"]')
        await click('[data-act="fix"]')
    async def lett():
        c = await page.evaluate("() => M.exWfw._cur"); await word('input.wf-letter', wf_letters(c)[:9])
    async def lines3():
        await typ("The deposit "); await click('[data-act="line"]', '[data-act="line"]')
    ja = "wfw/jtrip04"
    over, spot = await page.evaluate("() => { const ix = M.wfw.index(M.content); return [ix.over[0].id, ix.lines.find(p => M.wfw.lureSet(p, M.rng.make('stub'))).id]; }")
    piece = await page.evaluate("() => { const pc = M.wfw.index(M.content).pieces[0], l = pc.lines[1]; return { pid: l.id, prev: pc.lines[0].text, p: { id: pc.id, title: pc.title, by: pc.by, line: 1, n: pc.lines.length } }; }")
    rp = await page.evaluate("() => { let b = null; for (const pc of M.wfw.index(M.content).pieces) for (const r of pc.recite) if (!b || r.words.length > b.n) b = { pid: r.id, n: r.words.length, text: r.text, p: { id: pc.id, title: pc.title, by: pc.by, recital: true, from: r.piece.from, to: r.piece.to, n: pc.lines.length } }; return b; }")
    recital = {"step": "review", "recital": True, "v1": True, "strip": [], "pid": rp["pid"], "force": "letters", "fresh": True, "frame": {"piece": rp["p"]}}
    async def recited():
        ms = await page.evaluate("""t => { const f = document.querySelector('textarea.wf-in'), t0 = performance.now(); for (let i = 1; i <= t.length; i++) { f.value = t.slice(0, i); f.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: t[i - 1], bubbles: true })); f.getBoundingClientRect(); } return (performance.now() - t0) / t.length; }""", rp["text"])
        TYPING.append(ms)
    async def overdone(): await typ("they said the last bus"); await click('[data-act="check"]')
    async def spotted(ok):
        a = await page.evaluate("() => M.exWfwSpot._cur.answerIdx"); await click(f'.wf-spot-opts .opt[data-i="{a if ok else (a + 1) % 4}"]')
    async def qdone(): await page.wait_for_selector('input.wf-letter'); await word('input.wf-letter', 'tcthxxh')
    async def qreveal(): await typ("The old baker opened his shop"); await click('[data-act="check"]')
    return [
        ("cards", [{"step": "cards", "cards": CARDS}], none),
        ("look", [{"step": "look", "pid": L, "by": "read", "looks": 1, "habit": "sayback", "gist": True}], none),
        ("look-first", [{"step": "look", "pid": "wfw/law31", "by": "read", "looks": 1, "tut": "look1", "gist": False}], none),
        ("look-long", [{"step": "look", "pid": long, "by": "read", "looks": 2, "gist": True}], none),
        ("between", [{"step": "look", "pid": long, "by": "read", "looks": 2, "gist": True}], lambda: click('[data-act="hide"]')),
        ("look-ja", [{"step": "look", "pid": ja, "by": "read", "looks": 1, "gist": True, "gloss": [["切符", "ticket"], ["出口", "exit"]]}], none),
        ("look-note", [{"step": "look", "pid": L, "by": "read", "looks": 1, "gist": True, "note": {"label": "Lines to read for now.", "reason": "You chose reading twice in a row.", "undo": "by"}}], none),
        ("type", [tell(L)], none), ("type-line", [tell(L)], lines3), ("type-about", [tell(L, "over", gap=90000)], lambda: click('[data-act="about"]')),
        ("open", [tell(L, "open", gap=2 * 86400, call="every", days=2)], none),
        ("open-done", [tell(L, "open", gap=2 * 86400, call="every", days=2)], wrong),
        ("letters", [tell(L, ask="letters")], none), ("letters-mid", [tell(L, "over", "own", gap=90000)], lett), ("letters-long", [tell(long, ask="letters")], none),
        ("tut-letters", [tell("wfw/law31", ask="letters", tut="tell1")], none),
        ("quick", [tell(L, "last", "quick", gap=320, lastFirst=True)], none), ("mark", [tell(L, "last", "quick", gap=320)], lambda: click('[data-act="check-it"]')),
        ("mark-long", [tell(long, "last", "quick", gap=320)], lambda: click('[data-act="check-it"]')),
        ("mark-tapped", [tell(L, "last", "quick", gap=320)], lambda: click('[data-act="check-it"]', '.wf-mw[data-i="2"]', '.wf-mw[data-i="6"]')),
        ("tiles", [tell(ja, "over", "tiles", gap=90000)], none), ("type-ja", [tell(ja, "week", "type", gap=7 * 86400)], lambda: typ("kippu ha deguchi")),
        ("done-right", [tell(L, "last", gap=320)], right), ("done-wrong", [tell(L, "over", gap=90000)], wrong), ("done-idk", [tell(L)], lambda: click('[data-act="idk"]')),
        ("done-long", [tell(long)], lambda: click('[data-act="idk"]')), ("done-old", [tell("wfw/old02")], lambda: click('[data-act="idk"]')),
        ("known", [tell(L, "cold", gap=7 * 86400)], right), ("fix", [tell(L)], fix), ("fixed", [tell(L)], fixed), ("fix-letters", [tell(L, ask="letters")], fixletters), ("fix-long", [tell(long, ask="letters")], fixletters),
        ("knock", [{"step": "knock", "q": {"who": "mari", "text": "Which of these can you see from the bridge at noon?", "options": ["The moon", "The river", "Your own back"], "answer": 1}}], none),
        ("knock-done", [{"step": "knock", "q": {"who": "ken", "text": "What do you put on before your shoes?", "options": ["A hat", "Socks", "A scarf"], "answer": 1}}], lambda: click('.wf-knock-opts .opt[data-i="0"]')),
        ("pocket", [{"step": "pocket", "options": CARDS}], none), ("call", [{"step": "pocket", "options": CARDS}], called),
        ("fields", [{"step": "setup", "q": "fields", "fields": fields}], lambda: click('.wf-field[data-id="law"]', '.wf-field[data-id="sea"]')),
        ("sound", [{"step": "setup", "q": "sound"}], none),
        ("piece", [{"step": "look", "pid": piece["pid"], "by": "read", "looks": 1, "gist": False, "prev": piece["prev"], "frame": {"piece": piece["p"]}}], none),
        ("piece-ask", [dict(tell(piece["pid"], "over", "own", gap=90000), frame={"piece": piece["p"], "prev": piece["prev"]})], none),
        ("recital-long", [recital], none), ("recital-typed-long", [dict(recital, force="type")], recited), ("recital-done-long", [dict(recital, force="type")], lambda: click('[data-act="idk"]')),
        ("over-hear", [dict(OVER, pid=over)], lambda: click('[data-act="next"]:not([disabled])', noclick=True)),
        ("over-ask", [dict(OVER, pid=over, step="ask", fmt="wfw", ago=4)], none), ("over-done", [dict(OVER, pid=over, step="ask", fmt="wfw", ago=4)], overdone),
        ("spot", [dict(SPOT, pid=spot)], none), ("spot-right", [dict(SPOT, pid=spot)], lambda: spotted(True)), ("spot-wrong", [dict(SPOT, pid=spot)], lambda: spotted(False)),
        ("quick-intro", [{"ex": "wfw-quick", "fmt": "study", "step": "intro", "n": 14}], none), ("quick-read", [dict(QLINE, readMs=5000)], none), ("quick-letters", [QLINE], lambda: page.wait_for_selector('.s-letters')),
        ("quick-type", [dict(QLINE, mode="type")], lambda: page.wait_for_selector('.s-type')), ("quick-done", [QLINE], qdone), ("quick-recall", [{"ex": "wfw-quick", "fmt": "quick", "step": "recall", "qb": "q9", "ago": 3}], none),
        ("quick-reveal", [{"ex": "wfw-quick", "fmt": "quick", "step": "recall", "qb": "q9", "ago": 3}], qreveal), ("quick-end", [{"ex": "wfw-quick", "fmt": "study", "step": "end", "block": {"sh": [1, 0.8, 1, 0.6, 1, 1]}}], none),
        ("cup", [{"step": "cup", "pid": "wfw/e101", "force": "letters", "strip": [], "cup": {"k": 2, "of": 5}, "frame": {}}], none),
    ]

THINK = ("look", "type", "letters", "quick", "mark", "tiles", "open", "piece", "between", "tut", "cup", "over", "spot")

async def sheet(b, c, vp, scheme):
    ctx, page, errors = await open_stub(b, vp, scheme)
    if AXE.exists(): await page.add_script_tag(path=str(AXE))
    shots, mains, prev = [], {}, None
    only = [a[5:] for a in sys.argv if a.startswith("only=")]
    for name, trials, drive in await states(page):
        if only and name not in only[0].split(","): continue
        await deal(page, trials, MORE)
        await drive()
        await page.wait_for_timeout(30)
        m = await page.evaluate(MEASURE)
        where = f"{vp}/{scheme}/{name}"
        c.ok(m["sh"] <= m["H"] + 1 and m["sw"] <= m["W"] + 1 and not m["out"], f"{where}: fits ({m['sh']} of {m['H']}, {m['sw']} of {m['W']}, {m['out']})")
        if not name.endswith("long") and name not in ("fields",): c.ok(m["inner"] <= 1 or m["kb"], f"{where}: no scroll inside ({m['inner']} px)")
        c.ok(not m["small"], f"{where}: controls 44 px ({m['small'][:3]})")
        c.ok(not m["bare"], f"{where}: every control is named ({m['bare'][:3]})")
        if name.startswith(THINK): c.ok(m["anim"] == 0, f"{where}: nothing animated ({m['anim']})")
        if m["main"] and not m["kb"] and name != "knock": mains.setdefault(tuple(m["main"]), []).append(name)
        if AXE.exists() and not QUICK:
            v = await page.evaluate(AXE_RUN); c.ok(not v, f"{where}: axe {v[:3]}")
        await page.wait_for_timeout(620 if name in ("done-right", "known") else 0)
        f = OUT / f"wfs-{vp}-{scheme}-{name}.png"; await page.screenshot(path=str(f)); shots.append((name, f))
    if TYPING: c.ok(max(TYPING) < 4, f"{vp}/{scheme}: a key costs under 4 ms at the end of the longest recital too ({[round(x, 2) for x in TYPING]})"); print(f"{vp}/{scheme}: {round(max(TYPING), 2)} ms a key in the longest recital"); TYPING.clear()
    c.ok(len(mains) <= 1, f"{vp}/{scheme}: the main button has one place ({ {k: v[:4] for k, v in mains.items()} })")
    c.ok(not errors, f"{vp}/{scheme}: errors {errors[:3]}")
    await ctx.close()
    contact(shots, OUT / f"wfs-sheet-{vp}-{scheme}.png", vp)

def contact(shots, to, vp):
    from PIL import Image, ImageDraw
    w = {"phone": 260, "narrow": 240, "sideways": 420, "desktop": 460}[vp]; cols = {"phone": 6, "narrow": 6, "sideways": 4, "desktop": 4}[vp]
    ims = []
    for n, f in shots:
        im = Image.open(f).convert("RGB"); im = im.resize((w, round(im.height * w / im.width))); ims.append((n, im))
    if not ims: return
    h = max(i.height for _, i in ims) + 18
    sheet = Image.new("RGB", (cols * (w + 8), ((len(ims) + cols - 1) // cols) * (h + 6)), "#777777"); d = ImageDraw.Draw(sheet)
    for k, (n, im) in enumerate(ims):
        x, y = (k % cols) * (w + 8), (k // cols) * (h + 6); d.text((x + 4, y + 2), n, fill="white"); sheet.paste(im, (x, y + 18))
    sheet.save(to)

SUITES = {}
def suite(f): SUITES[f.__name__] = f; return f

async def last_out(page):
    await page.wait_for_function("() => window.__wfw.outs.length > 0")
    return await page.evaluate("() => window.__wfw.outs[window.__wfw.outs.length - 1]")

@suite
async def out(b, c):
    """What every step returns (CONTRACTS-6 §4), and how a tell ends."""
    ctx, page, errors = await open_stub(b, "phone")
    text = await page.evaluate("() => M.wfw.passage(M.content, 'wfw/law08').text"); L = "wfw/law08"
    typ = lambda s: page.locator('textarea.wf-in').press_sequentially(s)
    async def one(t, acts, extra=None):
        await deal(page, [t], MORE); 
        for a in acts:
            if callable(a): await a()
            else: await page.click(a)
        return await last_out(page)
    look = {"step": "look", "pid": L, "by": "read", "looks": 1, "gist": True}
    o = await one(look, ['[data-act="hide"]']); c.ok(o["out"]["looks"] == 1 and o["out"]["by"] == "read" and not o["out"]["knew"] and not o["out"]["toRead"] and o["out"]["ms"] >= 0 and o["res"]["correct"], f"look: {o}")
    o = await one(dict(look, looks=2), ['[data-act="hide"]', '[data-act="look-again"]', '[data-act="hide"]']); c.ok(o["out"]["looks"] == 2, f"two looks: {o['out']}")
    await deal(page, [look]); await page.click('[data-act="knew"]'); c.ok(await page.evaluate("() => window.__wfw.outs.length") == 0 and "again" in await page.inner_text('[data-act="knew"]'), "knew: asked once more")
    await page.click('[data-act="knew"]'); o = await last_out(page); c.ok(o["out"]["knew"] is True, f"knew: {o['out']}")
    o = await one({"step": "cards", "cards": CARDS}, ['.wf-pick[data-i="1"]']); c.ok(o["out"] == {"pick": CARDS[1]["pid"], "auto": False}, f"cards: {o['out']}")
    o = await one({"step": "cards", "cards": CARDS}, [lambda: page.keyboard.press("2")]); c.ok(o["out"]["pick"] == CARDS[1]["pid"], f"cards by key: {o['out']}")
    o = await one({"step": "cards", "cards": CARDS}, ['[data-act="auto"]']); c.ok(o["out"] == {"pick": CARDS[0]["pid"], "auto": True}, f"choose for me: {o['out']}")
    o = await one({"step": "pocket", "options": CARDS}, ['.wf-pick[data-i="0"]', '[data-call="slip"]']); c.ok(o["out"] == {"pid": CARDS[0]["pid"], "call": "slip"}, f"pocket: {o['out']}")
    o = await one({"step": "pocket", "options": CARDS}, ['[data-act="not-today"]']); c.ok(o["out"] == {"pid": None, "call": None}, f"not today: {o['out']}")
    o = await one({"step": "knock", "q": {"who": "ken", "text": "?", "options": ["a", "b", "c"], "answer": 2}}, ['.wf-knock-opts .opt[data-i="2"]', '[data-act="next"]']); c.ok(o["out"] == {"ok": True}, f"knock: {o['out']}")
    fields = await page.evaluate(FIELDS_JS)
    o = await one({"step": "setup", "q": "fields", "fields": fields}, ['.wf-field[data-id="law"]', '.wf-field[data-id="sea"]', '.wf-field[data-id="law"]', '[data-act="fields-go"]']); c.ok(o["out"] == {"fields": ["sea"]}, f"fields: {o['out']}")
    o = await one({"step": "setup", "q": "fields", "fields": fields}, ['.wf-field[data-id="law"]', '[data-act="surprise"]', '[data-act="fields-go"]']); c.ok(o["out"] == {"fields": []}, f"surprise me: {o['out']}")
    o = await one({"step": "setup", "q": "sound"}, ['[data-act="sound-no"]']); c.ok(o["out"] == {"sound": False}, f"sound: {o['out']}")
    # typed, right
    o = await one(tell(L), [lambda: typ(text), '[data-act="check"]', '[data-act="next"]']); r = o["out"]
    c.ok(r["mode"] == "type" and r["right"] and r["first"]["exact"] == r["first"]["total"] and r["hard"]["ok"] == r["hard"]["of"] > 0 and r["prompts"] == [] and not r["idk"] and not r["sugg"] and r["slips"] == [] and r["repaired"] == [] and isinstance(r["pause"], (int, float)) and r["ms"] > 0, f"typed right: {r}")
    c.ok(o["res"]["correct"] and not o["res"]["near"] and o["res"]["rtMs"] is None and "x" not in o["res"], f"typed right ends correct, no x of its own: {o['res']}")
    # typed, with slips, Fix it
    bad = text.replace("shall", "must").replace("thirty", "forty")
    o = await one(tell(L), [lambda: typ(bad), '[data-act="check"]', '[data-act="fix"]', lambda: typ("something else"), '[data-act="fix-done"]', '[data-act="next"]', lambda: typ("within thirty days"), '[data-act="fix-done"]', '[data-act="next"]']); r = o["out"]
    c.ok(not r["right"] and [w for _, w in r["slips"]] == ["must", "forty"] and [x[2] for x in r["repaired"]] == [0, 1] and o["res"]["near"] and not o["res"]["correct"], f"typed wrong and mended: {r['slips']} {r['repaired']} {o['res']}")
    # an idea of the Shelf is read first too, and stays in: no "I knew this one"; a line from an old book names its book, after the answer
    await deal(page, [dict(look, v1=True, strip=[], frame={"mat": {"title": "Why the sky is blue", "part": None, "first": "The deposit"}})]); await page.wait_for_selector('[data-act="hide"]')
    c.ok(await page.locator('[data-act="knew"]').count() == 0 and "From “Why the sky is blue”" in await page.inner_text('[data-wf="frame"]'), "a Shelf idea: no \"I knew this one\", its text is named"); await page.click('[data-act="hide"]')
    await deal(page, [tell("wfw/old02")]); a = await page.locator('[data-wf="src"]').count(); await page.click('[data-act="idk"]'); src = await page.locator('[data-wf="src"]').all_inner_texts()
    c.ok(a == 0 and len(src) == 1 and src[0].startswith("Arthur Conan Doyle"), f"old books: the book is named after the answer, not before ({a}, {src})")
    # nothing known
    o = await one(tell(L), ['[data-act="about"]', '[data-act="idk"]', '[data-act="next"]']); r = o["out"]
    c.ok(r["idk"] and r["gistSeen"] and r["first"]["share"] == 0 and not r["right"] and o["res"].get("idk") and not o["res"]["near"], f"show me: {r}")
    # "Show me" with something written: what he has counts, nothing typed is thrown away
    o = await one(tell(L), [lambda: typ("The deposit shall"), '[data-act="idk"]', '[data-act="next"]']); r = o["out"]; c.ok(not r["idk"] and r["first"]["exact"] == 3 and not r["right"], f"show me, half told: {r['idk']} {r['first']['exact']}")
    o = await one(tell(L, ask="letters"), [lambda: page.locator('input.wf-letter').press_sequentially("td"), '[data-act="idk"]', '[data-act="next"]']); r = o["out"]; c.ok(not r["idk"] and r["first"]["exact"] == 2, f"show me, two letters in: {r['idk']} {r['first']['exact']}")
    o = await one(tell(L, ask="letters"), ['[data-act="idk"]', '[data-act="next"]']); c.ok(o["out"]["idk"], "show me, nothing given: he did not know it")
    # quick check
    o = await one(tell(L, "last", "quick"), ['[data-act="check-it"]', '[data-act="every"]', '[data-act="next"]']); r = o["out"]; c.ok(r["mode"] == "quick" and r["right"] and r["marked"] == [] and r["pause"] is None, f"every word: {r}")
    o = await one(tell(L, "last", "quick"), ['[data-act="check-it"]', '.wf-mw[data-i="2"]', '.wf-mw[data-i="7"]', '.wf-mw[data-i="7"]', '[data-act="every"]']+['[data-act="next"]']); r = o["out"]; c.ok(not r["right"] and r["marked"] == [2] and r["first"]["miss"] == 1, f"marked: {r}")
    c.ok(await page.locator('[data-act="fix"]').count() == 0, "no Fix it after a quick check")
    # first letters
    cur = await page.evaluate("() => { const p = M.wfw.passage(M.content, 'wfw/law08'); return { words: p.words, hard: p.hard }; }")
    o = await one(tell(L, ask="letters"), [lambda: page.locator('input.wf-letter').press_sequentially(wf_letters(cur)), '[data-act="next"]']) if cur["hard"][-1] != len(cur["words"]) - 1 else None
    if o: c.ok(o["out"]["right"] and o["out"]["mode"] == "letters" and o["out"]["first"]["exact"] == o["out"]["first"]["total"], f"letters right: {o['out']}")
    o = await one(tell("wfw/jtrip04", "over", "tiles"), [lambda: wf_tiles(page), '[data-act="check"]', '[data-act="next"]']); c.ok(o["out"]["right"] and o["out"]["mode"] == "tiles", f"tiles right: {o['out']}")
    c.ok(not errors, f"out: errors {errors[:3]}")
    await ctx.close()

async def wf_tiles(page):
    for i in range(await page.evaluate("() => M.exWfw._cur.chunks.length")): await page.click(f'.wf-tile[data-k="{i}"]')

@suite
async def line(b, c):
    """Line! at every position: typed (after k words, also in the middle of a word) and in first letters."""
    ctx, page, errors = await open_stub(b, "phone")
    for pid in ("wfw/law08", "wfw/math05"):
        ws = await page.evaluate("p => M.wfw.passage(M.content, p).words", pid); bad = []
        await deal(page, [tell(pid)])
        for k in range(len(ws)):
            await page.click('[data-act="line"]')
            v = await page.input_value('textarea.wf-in')
            if v.split() != ws[:k + 1]: bad.append((k, v)); break
        c.ok(not bad, f"line {pid}: each tap writes the next word ({bad[:2]})")
        c.ok(await page.locator('.wf-ghost .wf-gave').count() == len(ws), f"line {pid}: every given word in its own colour")
        c.ok(await page.locator('[data-act="line"]').is_disabled(), f"line {pid}: nothing left to give")
        await page.click('[data-act="check"]'); await page.click('[data-act="next"]:not([disabled])')
        o = (await last_out(page))["out"]; c.ok(not o["right"] and len(o["prompts"]) >= len(ws) and o["hints"] == len(o["prompts"]), f"line {pid}: prompted words are no proof ({len(o['prompts'])})")
        k0 = next(i for i in range(2, len(ws) - 1) if len(ws[i]) >= 5)
        await deal(page, [tell(pid)])
        await page.locator('textarea.wf-in').press_sequentially(" ".join(ws[:k0]) + " " + ws[k0][:2]); await page.click('[data-act="line"]')
        c.ok((await page.input_value('textarea.wf-in')).split() == ws[:k0 + 1], f"line {pid}: a begun word is completed, not doubled ({await page.input_value('textarea.wf-in')})")
        await page.locator('textarea.wf-in').press_sequentially(ws[k0 + 1])
        c.ok(await page.inner_text('.wf-ghost .wf-gave') == ws[k0], f"line {pid}: the colour stays on the given word")
        await deal(page, [tell(pid, ask="letters")])
        for k in range(len(ws)): await page.click('[data-act="line"]') if await page.locator('.s-letters').count() else None
        await page.click('[data-act="next"]:not([disabled])'); o = (await last_out(page))["out"]
        c.ok(o["mode"] == "letters" and not o["right"] and o["first"]["exact"] == 0, f"line {pid}: letters given to the end ({o['first']['exact']})")
    c.ok(not errors, f"line: errors {errors[:3]}")
    await ctx.close()

SET = """([v, type]) => { const i = document.querySelector('input.wf-letter'); i.value = v; i.dispatchEvent(new InputEvent('input', { inputType: type || 'insertCompositionText', bubbles: true })); }"""
SLOTS = "() => [...document.querySelectorAll('.wf-slot')].map(s => [s.className.replace('wf-slot', '').trim(), s.textContent])"

@suite
async def slots(b, c):
    """First letters under the habits of phone keyboards: a composing keyboard hands over the whole text each time, a correction
    changes what was read already, backspace, two wrong letters, a wrong whole word stands."""
    ctx, page, errors = await open_stub(b, "phone"); pid = "wfw/law08"
    cur = await page.evaluate("p => { const q = M.wfw.passage(M.content, p); return { words: q.words, hard: q.hard }; }", pid)
    full = wf_letters(cur)
    async def begin(): await deal(page, [tell(pid, ask="letters")])
    await begin()
    for k in range(1, len(full) + 1):
        if await page.locator('input.wf-letter').count(): await page.evaluate(SET, [full[:k], "insertCompositionText"])
    await page.click('[data-act="next"]:not([disabled])'); o = (await last_out(page))["out"]
    c.ok(o["right"] and o["first"]["exact"] == o["first"]["total"], f"slots: a composing keyboard answers each word once ({o['first']['exact']} of {o['first']['total']})")
    # hard words are shown as "whole word" before they are reached; an ordinary word is not
    await begin(); s = await page.evaluate(SLOTS)
    c.ok(all(("is-hard" in x[0]) == (i in cur["hard"]) and (("whole" in x[1]) == (i in cur["hard"])) for i, x in enumerate(s)), "slots: hard words say so from the start")
    lab = await page.get_attribute('input.wf-letter', 'aria-label'); c.ok(lab == f"word 1 of {len(cur['words'])}", f"slots: named ({lab})")
    h0 = cur["hard"][0]; pre = full[:h0]
    await page.locator('input.wf-letter').press_sequentially(pre); lab = await page.get_attribute('input.wf-letter', 'aria-label')
    c.ok(lab == f"word {h0 + 1} of {len(cur['words'])}, hard word, type it whole", f"slots: a hard word is announced ({lab})")
    await page.locator('input.wf-letter').press_sequentially("zebr"); await page.keyboard.press("Backspace"); await page.keyboard.press("Backspace")
    s = await page.evaluate(SLOTS); c.ok(s[h0][1] == "ze", f"slots: backspace edits the word being typed ({s[h0]})")
    for _ in range(6): await page.keyboard.press("Backspace")
    s = await page.evaluate(SLOTS); c.ok("is-next" in s[h0][0] and "whole" in s[h0][1] and all("is-ok" in x[0] for x in s[:h0]), f"slots: backspace never undoes an answered word ({s[:h0 + 1]})")
    await page.keyboard.type("zebra"); await page.keyboard.press("Enter")
    s = await page.evaluate(SLOTS); c.ok("is-typed" in s[h0][0] and s[h0][1] == "zebra" and "is-next" in s[h0 + 1][0], f"slots: a wrong whole word stands, the keyboard's Next goes on ({s[h0:h0 + 2]})")
    await page.keyboard.type("zq"); s = await page.evaluate(SLOTS); c.ok("is-given" in s[h0 + 1][0] and s[h0 + 1][1] == cur["words"][h0 + 1], f"slots: two wrong letters give the word ({s[h0 + 1]})")
    await page.click('[data-act="check"]')
    t = await page.inner_text('[data-wf="final"]'); c.ok("you: zebra" in t, f"slots: the wrong word shows beside the right one ({t[:80]})")
    # a word with hyphens may be typed apart when it is asked whole, or answered with a letter for each of its parts; a figure says "in digits"
    for q, word, typed in (("wfw/law14", "two-thirds", "two thirds "), ("wfw/law14", "two-thirds", "2/3 "), ("wfw/code03", "off-by-one", "obo"), ("wfw/code03", "off-by-one", "o")):
        cur = await page.evaluate("p => { const q = M.wfw.passage(M.content, p); return { words: q.words, hard: q.hard }; }", q); at = cur["words"].index(word)
        keys = "".join(typed if i == at else wf_letters({"words": [w], "hard": [0] if i in cur["hard"] else []}) for i, w in enumerate(cur["words"]))
        await deal(page, [tell(q, ask="letters")]); await page.locator('input.wf-letter').press_sequentially(keys)
        await page.click('[data-act="next"]:not([disabled])'); o = (await last_out(page))["out"]
        c.ok(o["right"] and o["first"]["exact"] == o["first"]["total"], f"slots: {word} as {typed!r} ({o['first']['exact']} of {o['first']['total']}, {o['slips']})")
    fig = await page.evaluate("() => { const l = Object.values(M.wfw.index(M.content).packs).filter(p => p.lang === 'en').flatMap(p => p.lines).find(p => p.hard.some(d => /^[0-9]+[,.;:]?$/.test(p.words[d]))); return { pid: l.id, at: l.hard.find(d => /^[0-9]+[,.;:]?$/.test(l.words[d])) }; }")
    await deal(page, [tell(fig["pid"], ask="letters")]); s = await page.evaluate(SLOTS); c.ok(s[fig["at"]][1] == "in digits", f"slots: a figure is asked for in digits ({s[fig['at']]})")
    c.ok(not errors, f"slots: errors {errors[:3]}")
    await ctx.close()

@suite
async def pause(b, c):
    """Pause and resume in each step, a rotation, and Back: the step stands as it was, typed text and focus with it."""
    ctx, page, errors = await open_stub(b, "phone"); L = "wfw/law08"
    steps = {"look": {"step": "look", "pid": L, "by": "read", "looks": 1}, "type": tell(L), "letters": tell(L, ask="letters"), "quick": tell(L, "last", "quick"), "tiles": tell("wfw/jtrip04", "over", "tiles"),
             "cards": {"step": "cards", "cards": CARDS}, "pocket": {"step": "pocket", "options": CARDS}, "knock": {"step": "knock", "q": {"who": "ken", "text": "?", "options": ["a", "b", "c"], "answer": 2}}, "sound": {"step": "setup", "q": "sound"}}
    STATE = "() => { const t = document.querySelector('.trial'), f = document.querySelector('.wf-in:not(.wf-ghost), .wf-letter'); return [t.innerText, f ? f.value : null, f ? document.activeElement === f : null]; }"
    for n, t in steps.items():
        await deal(page, [t])
        if n == "type": await page.locator('textarea.wf-in').press_sequentially("The deposit sh"); await page.click('[data-act="line"]')
        if n == "letters": await page.locator('input.wf-letter').press_sequentially("td")
        if n == "tiles": await page.click('.wf-tile[data-k="0"]')
        s0 = await page.evaluate(STATE)
        await page.click('.pause-btn'); await page.wait_for_selector('.dialog, [role=dialog]')
        hid = await page.evaluate("() => getComputedStyle(document.querySelector('.stage')).visibility"); c.ok(hid == "hidden", f"pause {n}: the step is hidden behind the sheet")
        await page.wait_for_timeout(300); await page.get_by_role("button", name="Resume").click(); await page.wait_for_timeout(60)
        s1 = await page.evaluate(STATE); c.ok(s1 == s0, f"pause {n}: as it was ({s0} / {s1})")
        await page.set_viewport_size({"width": 844, "height": 390}); await page.wait_for_timeout(120)
        f = await page.evaluate(MEASURE); c.ok(f["sh"] <= f["H"] + 1, f"pause {n}: turned, still no page scroll ({f['sh']} of {f['H']})")
        await page.set_viewport_size(VIEWPORTS["phone"]); await page.wait_for_timeout(120)
        s2 = await page.evaluate(STATE); c.ok(s2[1] == s0[1], f"pause {n}: turned back, the text is there ({s2[1]})")
        await page.evaluate("() => history.back()"); await page.wait_for_selector('.dialog, [role=dialog]')
        await page.get_by_role("button", name="Resume").click(); await page.wait_for_timeout(60)
        s3 = await page.evaluate(STATE); c.ok(s3[1] == s0[1], f"pause {n}: Back pauses, nothing lost ({s3[1]})")
    # the time behind the sheet does not count
    await deal(page, [tell(L, "last", "quick")]); await page.click('.pause-btn'); await page.wait_for_timeout(1500); await page.get_by_role("button", name="Resume").click()
    await page.click('[data-act="check-it"]'); await page.click('[data-act="every"]'); await page.click('[data-act="next"]')
    o = (await last_out(page))["out"]; c.ok(o["ms"] < 1200, f"pause: paused time is not answer time ({o['ms']} ms)")
    c.ok(not errors, f"pause: errors {errors[:3]}")
    await ctx.close()

@suite
async def keyboard(b, c):
    """The foot stands above a phone keyboard: assumed (280 px) while a field has the focus and the browser says nothing, and
    exactly above it when the visual viewport shrinks; a closed keyboard gives the room back."""
    VV = """() => { let h = null; const vv = window.visualViewport, d = Object.getOwnPropertyDescriptor(VisualViewport.prototype, 'height'); Object.defineProperty(vv, 'height', { get: () => h == null ? d.get.call(vv) : h, configurable: true }); window.__vv = (x) => { h = x; vv.dispatchEvent(new Event('resize')); }; }"""
    for vp, kb in (("narrow", 280), ("phone", 330), ("sideways", 190)):
        ctx, page, errors = await open_stub(b, vp); long = await longest(page)
        for name, t in (("type", tell(long)), ("letters", tell(long, ask="letters"))):
            await deal(page, [t], MORE); bot = "() => [...document.querySelectorAll('.wf-main .btn')].map(e => Math.round(e.getBoundingClientRect().bottom))"
            if vp != "sideways": x = await page.evaluate(bot); c.ok(max(x) <= VIEWPORTS[vp]["height"] - 280, f"keyboard {vp} {name}: buttons above an assumed keyboard ({x})")
            await page.evaluate(VV); await page.evaluate("h => window.__vv(h)", VIEWPORTS[vp]["height"] - kb); await page.wait_for_timeout(100)
            x = await page.evaluate(bot); c.ok(max(x) <= VIEWPORTS[vp]["height"] - kb, f"keyboard {vp} {name}: buttons above the real one ({x} <= {VIEWPORTS[vp]['height'] - kb})")
            sel = 'textarea.wf-in' if name == "type" else '.wf-slot.is-next'; r = await page.locator(sel).bounding_box(); y = await page.evaluate("() => document.querySelector('.wf-main').getBoundingClientRect().top")
            c.ok(r and r["y"] < y - 20, f"keyboard {vp} {name}: the field shows above the buttons ({r and round(r['y'])} < {round(y)})")
            await page.screenshot(path=str(OUT / f"wfs-kb-{vp}-{name}.png"))
            await page.evaluate("h => window.__vv(h)", VIEWPORTS[vp]["height"]); await page.wait_for_timeout(100)
            z = await page.evaluate(bot); c.ok(min(z) > max(x) + 60, f"keyboard {vp} {name}: closed, the room is back ({z})")
            await page.evaluate("() => { delete window.visualViewport.height; }")
        c.ok(not errors, f"keyboard {vp}: errors {errors[:3]}")
        await ctx.close()

@suite
async def safe(b, c):
    """On a phone without buttons (47 px above, 34 px below belong to the system) the foot stands clear of the home gesture."""
    ctx, page, errors = await open_stub(b, "phone"); cdp = await ctx.new_cdp_session(page)
    await cdp.send("Emulation.setSafeAreaInsetsOverride", {"insets": {"top": 47, "topMax": 47, "bottom": 34, "bottomMax": 34}})
    for t in ({"step": "look", "pid": "wfw/law08", "by": "read", "looks": 1}, {"step": "cards", "cards": CARDS}, tell("wfw/law08", "last", "quick")):
        await deal(page, [t], MORE); r = await page.evaluate("() => { const f = document.querySelector('.wf-frame2').getBoundingClientRect(); return [Math.round(f.top), Math.round(f.bottom + scrollY)]; }")
        c.ok(r[1] <= 844 - 34 and r[0] >= 47 + 44, f"safe {t['step']}: the frame stands between the system's strips ({r})")
    c.ok(not errors, f"safe: errors {errors[:3]}")
    await ctx.close()

@suite
async def zoom(b, c):
    """A page zoomed four times (341x192 of a 1366x768 window) and a small old phone (320x480): nothing is cut off sideways and
    every control can be reached by scrolling down."""
    for w, h in ((341, 192), (320, 480), (320, 256)):
        ctx, page, errors = await open_stub(b, "desktop", touch=False); await page.set_viewport_size({"width": w, "height": h}); bad = []
        for name, trials, drive in await states(page):
            if name in ("over-hear", "quick-done"): continue
            await deal(page, trials, MORE); await drive(); await page.wait_for_timeout(30)
            m = await page.evaluate("""() => { const de = document.documentElement, W = innerWidth, out = [];
              document.querySelectorAll('.trial button, .trial textarea, .trial input').forEach(e => { if (getComputedStyle(e).visibility === 'hidden' || e.closest('.is-gone') || e.closest('.wf-body')) return; const r = e.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > W + 1 || r.bottom + scrollY > de.scrollHeight + 1)) out.push(e.className + ' ' + Math.round(r.left) + '-' + Math.round(r.right)); });
              const f = [...document.querySelectorAll('.wf-foot .btn')].map(e => e.getBoundingClientRect()), b = document.querySelector('.wf-body').getBoundingClientRect(); let over = 0; f.forEach((x, i) => f.forEach((y, j) => { if (j > i && x.width && y.width && x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) over++; }));
              const bd = document.querySelector('.wf-body'), st = bd.scrollTop; bd.scrollTop = 0; const fc = [...bd.children].find(e => e.getBoundingClientRect().height); const cut = fc ? Math.round(b.top - fc.getBoundingClientRect().top) : 0; bd.scrollTop = st;
              return { sw: de.scrollWidth, W, out: out.slice(0, 3), over, body: Math.round(b.height), cut }; }""")
            if m["sw"] > m["W"] + 1 or m["out"] or m["over"] or m["body"] < 40 or m["cut"] > 1: bad.append((name, m))
        c.ok(not bad, f"zoom {w}x{h}: every step stands ({len(bad)}: {bad[:3]})")
        c.ok(not errors, f"zoom {w}x{h}: errors {errors[:3]}")
        await ctx.close()

@suite
async def motion(b, c):
    """After a right answer the line's lantern lights once, under 600 ms, with one soft sound of the existing set; a miss moves
    nothing and makes no sound. With reduced motion nothing moves at all, and a taken card goes on at once."""
    L = "wfw/law08"; ANIM = "() => document.getAnimations().map(a => [a.animationName || a.transitionProperty, a.effect.getComputedTiming().duration, a.effect.getComputedTiming().iterations, a.effect.target.closest('.wf-lan-c') ? 1 : 0])"
    for reduced in (False, True):
        ctx, page, errors = await open_stub(b, "phone", reduced=reduced); text = await page.evaluate("() => M.wfw.passage(M.content, 'wfw/law08').text")
        for right in (True, False):
            await deal(page, [tell(L, "last", gap=320)], MORE); n0 = await page.evaluate("() => M.sfx.log.length")
            await page.locator('textarea.wf-in').press_sequentially(text if right else "The deposit was gone"); await page.click('[data-act="check"]')
            a = await page.evaluate(ANIM); snd = await page.evaluate("n => M.sfx.log.slice(n).filter(x => x.kind !== 'buzz').map(x => x.kind)", n0)
            lit = await page.evaluate("() => document.querySelector('.wf-lan-c.is-now').className")
            c.ok(len(snd) == (1 if right else 0), f"motion {reduced} right={right}: one soft sound for a right answer only ({snd})")
            c.ok("lit2" in lit if right else "lit1" not in lit and "lit2" not in lit, f"motion {reduced} right={right}: the lantern shows the new distance ({lit})")
            if right and not reduced: c.ok(len(a) == 1 and a[0][1] <= 600 and a[0][2] == 1 and a[0][3] == 1, f"motion: the lantern lights once, under 600 ms ({a})")
            else: c.ok(not a, f"motion {reduced} right={right}: nothing moves ({a})")
        await deal(page, [{"step": "cards", "cards": CARDS}]); await page.click('.wf-pick[data-i="0"]')
        now = await page.evaluate("() => window.__wfw.outs.length"); c.ok((now == 1) == reduced, f"motion {reduced}: a taken card {'goes on at once' if reduced else 'slides first'} ({now})")
        o = await last_out(page); c.ok(o["out"]["pick"] == CARDS[0]["pid"], f"motion {reduced}: the card was taken")
        c.ok(not errors, f"motion: errors {errors[:3]}")
        await ctx.close()

@suite
async def sound(b, c):
    """Hearing a line: played once after Play it, typing only afterwards; later at once; a missing or failing clip and blocked
    audio fall back to reading; Hear it again and Read it instead are counted."""
    ctx, page, errors = await open_stub(b, "phone")
    FAKE = "() => { window.__plays = 0; window.__end = []; const has = M.audio.has; M.audio.has = k => k === 'fake' || k === 'broken' || has(k); M.audio.play = (k) => { window.__plays++; return new Promise(r => { if (k === 'broken') r(false); else window.__end.push(r); }); }; }"
    await page.evaluate(FAKE); L = "wfw/law08"; hear = {"step": "look", "pid": L, "by": "heard", "looks": 1, "audio": "fake"}
    text = await page.evaluate("() => M.wfw.passage(M.content, 'wfw/law08').text")
    await deal(page, [hear, tell(L)]); t = await page.inner_text('.trial')
    c.ok("deposit shall" not in t and "Play it" in t, f"sound: only the topic and Play it ({t[:90]!r})")
    await page.click('[data-act="play"]'); await page.wait_for_timeout(50)
    c.ok(await page.locator('.wf-mainbtn').is_disabled() and await page.locator('textarea, input.wf-letter').count() == 0, "sound: nothing to answer while it plays")
    await page.screenshot(path=str(OUT / "wfs-hear.png"))
    await page.evaluate("() => window.__end.pop()(true)"); await page.wait_for_selector('[data-act="got"]:not([disabled])')
    await page.click('[data-act="hear-again"]'); await page.evaluate("() => window.__end.pop()(true)"); await page.click('[data-act="got"]')
    o = (await last_out(page))["out"]; c.ok(o["by"] == "heard" and o["again"] == 1 and o["looks"] == 1 and not o["toRead"], f"sound: heard ({o})")
    await deal(page, [hear]); await page.wait_for_function("() => window.__end.length > 0"); c.ok(True, "sound: the second time it plays at once")
    await page.click('[data-act="read-instead"]'); c.ok("deposit shall" in await page.inner_text('.trial'), "sound: Read it instead shows the line")
    await page.click('[data-act="hide"]'); o = (await last_out(page))["out"]; c.ok(o["toRead"] and o["by"] == "read", f"sound: read instead ({o})")
    await deal(page, [dict(hear, audio="broken")]); await page.wait_for_selector('.s-look'); c.ok("did not play" in await page.inner_text('.trial'), "sound: a clip that fails is shown to read, and says why")
    await page.click('[data-act="hide"]'); o = (await last_out(page))["out"]; c.ok(o["by"] == "read" and not o["toRead"], f"sound: failed clip counts as read ({o})")
    await deal(page, [dict(hear, audio="nowhere")]); c.ok(await page.locator('.s-look').count() == 1, "sound: no clip in this build: read at once")
    await page.evaluate("() => { window.__plays = 0; }"); await deal(page, [tell(L, play=True, audio="fake")]); await page.locator('textarea.wf-in').press_sequentially(text); await page.click('[data-act="check"]')
    c.ok(await page.evaluate("() => window.__plays") == 0, "sound: silent while he answers"); await page.wait_for_function("() => window.__plays > 0"); c.ok(True, "sound: the clip belongs to the feedback")
    c.ok(not errors, f"sound: errors {errors[:3]}")
    await ctx.close()

@suite
async def double(b, c):
    """A double tap or a double click on the main button answers one step, never the next one (all main buttons share one
    place); the keyboard's Enter is never held back."""
    ctx, page, errors = await open_stub(b, "phone"); L = "wfw/law08"; look = {"step": "look", "pid": L, "by": "read", "looks": 1}
    nxt = {"step": "look", "pid": "wfw/law01", "by": "read", "looks": 1}
    async def where(sel): r = await page.locator(sel).bounding_box(); return r["x"] + r["width"] / 2, r["y"] + r["height"] / 2
    await deal(page, [look, nxt, nxt]); x, y = await where('[data-act="hide"]'); await page.wait_for_timeout(350)
    await page.touchscreen.tap(x, y); await page.touchscreen.tap(x, y); await page.wait_for_timeout(80)
    n = await page.evaluate("() => window.__wfw.outs.length"); c.ok(n == 1, f"double: two quick taps answer one step ({n})")
    await page.wait_for_timeout(350); await page.touchscreen.tap(x, y); await page.wait_for_timeout(60)
    n = await page.evaluate("() => window.__wfw.outs.length"); c.ok(n == 2, f"double: a calm tap answers the next ({n})")
    await deal(page, [look, nxt, nxt]); await page.mouse.dblclick(x, y); await page.wait_for_timeout(80)
    n = await page.evaluate("() => window.__wfw.outs.length"); c.ok(n == 1, f"double: a double click answers one step ({n})")
    await deal(page, [look, nxt, nxt]); await page.keyboard.press("Enter"); await page.keyboard.press("Enter"); await page.wait_for_timeout(60)
    n = await page.evaluate("() => window.__wfw.outs.length"); c.ok(n == 2, f"double: Enter twice answers two steps ({n})")
    # one Enter or space too many at the end of an answer, or a key held down, never skips the feedback
    text = await page.evaluate("() => M.wfw.passage(M.content, 'wfw/law08').text"); cur = await page.evaluate("() => { const p = M.wfw.passage(M.content, 'wfw/law08'); return { words: p.words, hard: p.hard }; }")
    for way, keys in (("type", text), ("letters", wf_letters(cur).rstrip())):
        await deal(page, [tell(L, ask=way), nxt]); await page.keyboard.type(keys); await page.keyboard.press("Enter"); await page.keyboard.press("Enter"); await page.keyboard.press(" ")
        at = await page.evaluate("() => [window.__wfw.outs.length, document.querySelector('.wf-frame2').className]"); c.ok(at[0] == 0 and "s-done" in at[1], f"double {way}: the feedback stays ({at})")
        await page.keyboard.down("Enter"); await page.wait_for_timeout(500); await page.keyboard.down("Enter"); await page.keyboard.up("Enter")
        c.ok(await page.evaluate("() => window.__wfw.outs.length") == 0, f"double {way}: a held key goes nowhere")
        await page.keyboard.press("Enter"); c.ok(await page.evaluate("() => window.__wfw.outs.length") == 1, f"double {way}: a calm Enter goes on")
    c.ok(not errors, f"double: errors {errors[:3]}")
    await ctx.close()

async def main():
    c = Checks("ex_wfw_screens")
    want = [a for a in sys.argv[1:] if not a.startswith("--") and "=" not in a] or ["sheet"] + list(SUITES)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        if "sheet" in want:
            vps = [a[3:] for a in sys.argv if a.startswith("vp=")]
            for vp in (vps[0].split(",") if vps else ["phone", "narrow", "sideways", "desktop"]):
                for scheme in (("dark",) if QUICK else ("dark", "light")): await sheet(b, c, vp, scheme)
        for n in want:
            if n in SUITES: await SUITES[n](b, c)
        await b.close()
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
