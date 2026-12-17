"""The Shelf in the browser (CONTRACTS-4 §5; PLAN-v2 §12 M3). Scenarios, each on a fresh page:
  empty    : the empty Shelf offers three ways in (screens: phone, small phone, sideways, desktop; night and day)
  paste    : with the network blocked, a pasted text's first screen (its book) appears within one second
  starter  : a starter text from the empty Shelf to the first scored answer, every step through the page's controls
  pdf      : a 3-page PDF (made here with reportlab) on a phone to its first answer within two minutes
  docx     : a .docx (python-docx) and a saved web page (.html) keep their headings, lists and text
  play     : a long run over several sources: every form a session deals renders, has a practice round the first time,
             and a right answer moves on; screenshots of each layout in night and day
  first    : a new text's first session: a retrieval round after each first reading, then an offer of what next
             ("next part" reads part 2 in the same session; "done for now" ends it)
  texts    : ten texts the Shelf has never seen (tests/unit/fixtures/shelf-texts.json): paste (or open the HTML page),
             its parts and ideas, then practice to a first scored answer for each
  single   : the one offline file (dist/machi.html, built first): a PDF and a .docx from disk (libraries inline), and the
             file inside a sandboxed iframe (documents last only for the visit: the Shelf says so)
  fit      : every scored layout, the reading steps and the feedback and reproduce steps after an answer, at 360×640,
             640×360 and 390×844, without a page scroll (a part's text and the question side scroll in their own boxes;
             Done, Next and the flag stay on screen)
  cjk      : a Japanese PDF whose font has no Unicode map of its own imports through pdf.js's character maps (web build
             with the network blocked, and the single file with the maps inline)
Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/ex_shelf.py [scenario …]   (outputs in out/shelf/)"""
import asyncio, json, sys, time, pathlib
from playwright.async_api import async_playwright
from lib import OUT, VIEWPORTS, ROOT

OUTD = OUT / "shelf"
INDEX = (ROOT / "index.html").as_uri()
SHIFT = "(() => { const real = Date.now.bind(Date); let off = 0; Date.now = function () { return real() + off; }; window.__machiShift = (ms) => { off += ms; }; })();"
FAILS = []

def fail(msg):
    FAILS.append(msg); print("FAIL", msg)

async def open_app(browser, vp="phone", scheme="dark", block_net=False):
    ctx = await browser.new_context(viewport=VIEWPORTS[vp], color_scheme=scheme, has_touch=vp != "desktop")
    await ctx.add_init_script(SHIFT)
    if block_net:
        await ctx.route("http://**/*", lambda r: r.abort()); await ctx.route("https://**/*", lambda r: r.abort())
    page = await ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    await page.goto(INDEX)
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')")
    await page.evaluate("() => { if (M.app.chimera && M.app.chimera.closeLight) M.app.chimera.closeLight(); M.ui.dialog.closeAll(); }")
    return ctx, page, errors

async def theme(page, t):
    await page.evaluate("t => { M.store.state.profile.settings.theme = t; M.app.applyTheme(t); }", t)

async def shot(page, name):
    OUTD.mkdir(parents=True, exist_ok=True)
    await page.screenshot(path=str(OUTD / (name + ".png")), full_page=False)

STATE = """() => {
  const R = M.app.runner && M.app.runner._R(), t = R && R.trial, prac = M.exTutor && M.exTutor.current();
  return { scr: M.app.current(), phase: R ? R.phase : null, ex: t ? t.ex : null, step: t ? t.step || null : null, fmt: t ? t.fmt : null, form: t ? t.form || null : null,
    wid: t ? t.wid || null : null, probe: t ? t.probe || null : null, answer: t ? t.answer : null, answerIdx: t && t.answerIdx != null ? t.answerIdx : null,
    steps: t ? t.steps || null : null, shown: t ? t.shown || null : null, scored: R ? R.run.scored : 0,
    prac: prac ? { key: prac.key, answer: prac.answer, answerIdx: prac.answerIdx } : null, pracEnd: !!document.querySelector('.trial .ex-prac-end'),
    repro: !!document.querySelector('.repro:not(.done)'), reproOk: !!document.querySelector('[data-act=repro-ok]'), next: !!document.querySelector('.fb .fb-next') };
}"""

async def click(page, sel):
    await page.locator(sel).first.click()

# One step of play through the page's own controls; right=True answers right. Returns the state it acted on.
async def act(page, right=True, seen=None):
    s = await page.evaluate(STATE)
    if seen is not None and s.get("phase") == "trial" and s.get("ex"):
        seen.setdefault((s["ex"], s.get("step") or s.get("fmt"), s.get("form")), 0)
        seen[(s["ex"], s.get("step") or s.get("fmt"), s.get("form"))] += 1
    if s["scr"] != "session":
        return s
    if s["pracEnd"]:
        await click(page, "[data-prac=continue]"); return s
    if s["prac"]:
        k = s["prac"]["key"]
        if k in ("sh-type", "sh-probe"):
            await page.fill(".trial .rmj-input", "nectar"); await page.press(".trial .rmj-input", "Enter")
        elif k == "sh-choice":
            await page.locator(".trial .opt", has_text="nectar").first.click()
        elif k == "sh-order":
            for w in ("Fill the kettle", "Boil the water", "Pour it over the tea"):
                await page.locator(".trial .sh-ord", has_text=w).first.click()
            await click(page, "[data-act=order-check]")
        elif k == "sh-recall":
            await click(page, "[data-act=rc-show]"); await click(page, "[data-act=rc-done]")
        elif k == "sh-self":
            await click(page, "[data-act=ak-show]"); await click(page, "[data-self=yes]")
        return s
    if s["phase"] == "feedback" and s["next"]:
        await click(page, ".fb .fb-next"); return s
    if s["phase"] == "repro":
        if await page.locator(".repro .opt").count():
            ans = s["answer"]
            await page.locator(".repro .opt").nth(s["answerIdx"]).click()
        elif await page.locator(".repro .rmj-input").count():
            await page.fill(".repro .rmj-input", s["answer"]); await page.press(".repro .rmj-input", "Enter")
        elif s["reproOk"]:
            await click(page, "[data-act=repro-ok]")
        return s
    if s["phase"] != "trial":
        return s
    st, fmt = s["step"], s["fmt"]
    if st == "guess":
        await page.locator(".trial .opt").nth(s["answerIdx"]).click(); await click(page, "[data-act=guess-next]")
    elif st == "read":
        await click(page, "[data-act=read-done]")
    elif st == "tick":
        await click(page, "[data-act=tick-show]")
        boxes = page.locator(".sh-ticks input[type=checkbox]")
        if await boxes.count(): await boxes.first.check()
        await click(page, "[data-act=tick-done]")
    elif st == "reread":
        await click(page, "[data-act=reread-done]")
    elif st == "ask":
        await page.fill(".sh-note-in >> nth=0", "Why does this happen?"); await page.fill(".sh-note-in >> nth=1", "Because of the text."); await click(page, "[data-act=note-save]")
    elif st == "bridge":
        await click(page, "[data-act=note-skip]")
    elif st == "more":
        # the next step after a first reading (fix round 2): flows here end the round, as before
        await click(page, "[data-more=done]")
    elif fmt == "type":
        await page.fill(".trial .rmj-input", s["answer"] if right else "zzzz"); await page.press(".trial .rmj-input", "Enter")
    elif fmt == "choice":
        i = s["answerIdx"] if right else (s["answerIdx"] + 1) % 2
        await page.locator(".trial .choice .opt").nth(i).click()
    elif fmt == "order":
        steps = s["steps"] if right else list(reversed(s["steps"]))
        for w in steps:
            await page.locator(".trial .sh-ord").nth(s["shown"].index(w)).click()
        await click(page, "[data-act=order-check]")
    elif fmt == "recall":
        await page.fill(".sh-recall", "something I remember"); await click(page, "[data-act=rc-show]"); await click(page, "[data-act=rc-done]")
    elif fmt == "self":
        await click(page, "[data-act=ak-show]"); await click(page, "[data-self=yes]")
    return s

async def until_scored(page, limit=60, seen=None):
    """Play until the first scored answer lands; returns (steps, state)."""
    for k in range(limit):
        s = await act(page, True, seen)
        sc = await page.evaluate("() => { const R = M.app.runner._R(); return R ? R.run.scored : null; }")
        if sc and sc > 0: return k, s
        await page.wait_for_timeout(60)
    return limit, None

async def go_shelf(page, params=None):
    await page.evaluate("p => M.app.go('shelf', p)", params)
    await page.wait_for_selector(".page.shelf")

EN_TEXT = """Lighthouses

A lighthouse is a tower that holds a bright light to guide ships at night. The first famous one stood at Alexandria in Egypt, about 2,200 years ago.
Its light came from a fire, and mirrors are said to have sent the glow far out to sea. Later towers used oil lamps, then electric lamps.

The Fresnel lens

In 1822 Augustin Fresnel designed a lens made of rings of glass. It bends the light of a small lamp into one strong beam that can be seen more than 30 kilometres away.
Each lighthouse flashes in its own pattern, so sailors can tell which one they see. Today most lights run by themselves, and many keepers' houses are museums."""

async def scenario_empty(browser):
    for vp in ("phone", "narrow", "sideways", "desktop"):
        for th in ("night", "day"):
            ctx, page, errors = await open_app(browser, vp)
            await theme(page, th)
            await go_shelf(page)
            n = await page.locator(".sh-way").count()
            if n != 3: fail(f"empty {vp}: {n} ways in")
            await shot(page, f"empty-{vp}-{th}")
            if errors: fail(f"empty {vp} {th}: {errors[:3]}")
            await ctx.close()

async def scenario_paste(browser):
    ctx, page, errors = await open_app(browser, "phone", block_net=True)
    await go_shelf(page, {"view": "add", "mode": "paste"})
    # the label is the box's own: tapping it puts the cursor in the box (fix round 3, fp3-ret)
    await page.evaluate("() => document.activeElement && document.activeElement.blur()")
    await page.locator("label.sh-lab").first.click()
    if not await page.evaluate("() => document.activeElement === document.querySelector('.sh-paste')"): fail("paste: tapping the label does not reach the box")
    await page.fill(".sh-paste", EN_TEXT)
    t0 = time.perf_counter()
    await click(page, "[data-act=add]")
    await page.wait_for_selector(".page.shelf[data-view=book]")
    await page.wait_for_selector("[data-act=read]")
    ms = (time.perf_counter() - t0) * 1000
    print(f"paste → book: {ms:.0f} ms")
    if ms > 1000: fail(f"paste first screen took {ms:.0f} ms")
    info = await page.evaluate("() => { const id = Object.keys(M.store.state.mat.docs)[0], d = M.shelf.cache.docs[id]; return { parts: d.sections.length, ideas: d.ideas.length, held: M.store.state.mat.docs[id].held.length, titles: d.sections.map(s => s.title) }; }")
    print("paste doc", info)
    if info["parts"] < 2: fail("pasted text with two headings should give two parts")
    await shot(page, "paste-book-phone-night")
    await theme(page, "day"); await page.evaluate("() => M.app.go('shelf', { view: 'book', id: Object.keys(M.store.state.mat.docs)[0] })")
    await shot(page, "paste-book-phone-day")
    if errors: fail(f"paste: {errors[:3]}")
    await ctx.close()
    return ms

async def scenario_starter(browser):
    ctx, page, errors = await open_app(browser, "phone")
    t0 = time.perf_counter()
    if await page.locator("[data-act=door-shelf]").count():   # the first-run door on Today (c2's home.js)
        await click(page, "[data-act=door-shelf]"); await page.wait_for_selector(".page.shelf")
    else:
        fail("starter: no first-run door to the Shelf on Today"); await go_shelf(page)
    await click(page, "[data-way=starter] .btn")
    await click(page, "[data-starter=st-fridge]")
    await page.wait_for_selector("[data-act=read]")
    await shot(page, "starter-book-phone-night")
    await click(page, "[data-act=read]")
    await page.wait_for_function("() => (M.app.current() === 'session')")
    seen = {}
    shots = set()
    for k in range(40):
        s = await page.evaluate(STATE)
        tag = (s.get("ex") or "") + "-" + (s.get("step") or s.get("fmt") or "")
        if s.get("phase") == "trial" and tag not in shots and not s.get("prac"):
            shots.add(tag); await shot(page, "starter-" + tag)
        await act(page, True, seen)
        sc = await page.evaluate("() => { const R = M.app.runner._R(); return R ? R.run.scored : null; }")
        if sc: break
        await page.wait_for_timeout(50)
    secs = time.perf_counter() - t0
    print(f"starter: first scored answer after {secs:.1f} s, steps {sorted(seen)}")
    if not sc: fail("starter: no scored answer")
    if errors: fail(f"starter: {errors[:3]}")
    await ctx.close()

def make_pdf(path):
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas
    c = canvas.Canvas(str(path), pagesize=A4)
    pages = [("How bridges carry loads", ["A beam bridge rests on supports at each end, and the beam bends a little under a load.",
              "The top of the beam is squeezed, which engineers call compression, while the bottom is stretched, called tension.",
              "Arch bridges turn the load into compression along the curve of the arch, so stone can span wide rivers."]),
             ("Suspension bridges", ["A suspension bridge hangs its deck from cables draped over tall towers.",
              "The main cables are anchored in heavy blocks of concrete on each bank, called anchorages.",
              "Wind can make a light deck twist, so modern decks are shaped like a wing to let air flow past."]),
             ("Checking a bridge", ["Inspectors look for cracks, rust and loose bolts at least every two years.",
              "Sensors on some bridges measure how much the deck moves as traffic crosses.",
              "When a part wears out, it is replaced while the bridge stays open, one lane at a time."])]
    for title, lines in pages:
        c.setFont("Helvetica-Bold", 18); c.drawString(72, 780, title)
        c.setFont("Helvetica", 11)
        y = 740
        for para in lines:
            words, line = para.split(), ""
            for w in words:
                if len(line) + len(w) > 80: c.drawString(72, y, line); y -= 15; line = ""
                line += (" " if line else "") + w
            c.drawString(72, y, line); y -= 26
        c.showPage()
    c.save()

JA_LINES = ["冷蔵庫は冷たさを作るのではなく、食べ物から熱を外へ運び出します。", "冷媒という液体が管の中を回り、熱を台所へ移します。",
            "扉を開けたままにすると、中の温度はすぐに上がります。", "多くの冷蔵庫は中をおよそ四度に保ちます。"]

def make_ja_pdf(path):
    # a CID font that is not embedded (HeiseiMin-W3, UniJIS-UCS2-H): the PDF has no ToUnicode map, so text comes out only
    # through the Adobe character maps
    from reportlab.pdfgen import canvas
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.cidfonts import UnicodeCIDFont
    pdfmetrics.registerFont(UnicodeCIDFont("HeiseiMin-W3"))
    c = canvas.Canvas(str(path))
    c.setFont("HeiseiMin-W3", 16); c.drawString(72, 780, "冷蔵庫のしくみ")
    c.setFont("HeiseiMin-W3", 11)
    y = 740
    for line in JA_LINES: c.drawString(72, y, line); y -= 24
    c.showPage(); c.save()

async def scenario_cjk(browser):
    OUTD.mkdir(parents=True, exist_ok=True)
    pdf = OUTD / "japanese.pdf"; make_ja_pdf(pdf)
    raw = pdf.read_bytes()
    if b"ToUnicode" in raw: fail("cjk: the test PDF carries its own Unicode map")
    for where in ("web", "single"):
        if where == "web":
            ctx, page, errors = await open_app(browser, "phone", block_net=True)
        else:
            ctx = await browser.new_context(viewport=VIEWPORTS["phone"], has_touch=True); page = await ctx.new_page(); errors = []
            page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
            await ctx.route("http://**/*", lambda r: r.abort()); await ctx.route("https://**/*", lambda r: r.abort())
            await page.goto((ROOT / "dist/machi.html").as_uri())
            await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')", timeout=60000)
            await page.evaluate("() => { if (M.app.chimera && M.app.chimera.closeLight) M.app.chimera.closeLight(); M.ui.dialog.closeAll(); }")
            if not await page.evaluate("() => !!document.querySelector('script[type=\"text/plain\"][data-vendor=\"cmaps\"]')"): fail("cjk single: the character maps are not inline")
        await go_shelf(page, {"view": "add", "mode": "file"})
        await page.set_input_files(".sh-file", str(pdf))
        await page.wait_for_selector(".page.shelf[data-view=book]", timeout=60000)
        info = await page.evaluate("() => { const id = Object.keys(M.store.state.mat.docs)[0], d = M.shelf.cache.docs[id]; return { lang: d.lang, title: d.title, text: d.text, ideas: d.ideas.length, maps: Object.keys(window.MachiPdfCMaps || {}).length }; }")
        print(f"cjk {where}:", {k: v for k, v in info.items() if k != "text"}, info["text"][:60])
        want = "".join(JA_LINES).replace("、", "").replace("。", "")
        got = info["text"].replace("\n", "").replace(" ", "").replace("、", "").replace("。", "")
        if info["lang"] != "ja": fail(f"cjk {where}: language {info['lang']}")
        if want[:20] not in got or "四度" not in got: fail(f"cjk {where}: text not read: {info['text'][:80]!r}")
        if not info["maps"]: fail(f"cjk {where}: the character maps were not loaded")
        await shot(page, f"cjk-book-{where}")
        if errors: fail(f"cjk {where}: {errors[:3]}")
        await ctx.close()

async def scenario_pdf(browser):
    OUTD.mkdir(parents=True, exist_ok=True)
    pdf = OUTD / "three-pages.pdf"; make_pdf(pdf)
    ctx, page, errors = await open_app(browser, "phone", block_net=True)
    t0 = time.perf_counter()
    await go_shelf(page)
    await click(page, "[data-way=file] .btn")
    await page.set_input_files(".sh-file", str(pdf))
    await page.wait_for_selector("[data-act=read]", timeout=30000)
    t_book = time.perf_counter() - t0
    info = await page.evaluate("() => { const id = Object.keys(M.store.state.mat.docs)[0], d = M.shelf.cache.docs[id]; return { title: d.title, parts: d.sections.map(s => s.title), ideas: d.ideas.length, src: M.store.state.mat.docs[id].src }; }")
    print(f"pdf → book {t_book:.1f} s", info)
    if info["ideas"] < 6: fail("pdf: too few ideas " + str(info))
    await shot(page, "pdf-book-phone")
    await click(page, "[data-act=read]")
    await page.wait_for_function("() => (M.app.current() === 'session')")
    steps, s = await until_scored(page)
    secs = time.perf_counter() - t0
    print(f"pdf: first scored answer {secs:.1f} s after opening the Shelf ({steps} steps)")
    if secs > 120: fail(f"pdf to first answer took {secs:.0f} s")
    if errors: fail(f"pdf: {errors[:3]}")
    await ctx.close()

def make_docx(path):
    import docx
    d = docx.Document()
    d.add_heading("Sourdough starter", level=1)
    d.add_paragraph("A sourdough starter is a mix of flour and water in which wild yeast and bacteria grow.")
    d.add_paragraph("The yeast makes gas that lifts the bread, and the bacteria give it a sour taste.")
    d.add_heading("Feeding it", level=2)
    for s in ["Throw away half of the starter.", "Add equal weights of flour and water.", "Stir well and cover the jar loosely.", "Leave it somewhere warm for a day."]:
        d.add_paragraph(s, style="List Number")
    d.save(str(path))

async def scenario_docx(browser):
    OUTD.mkdir(parents=True, exist_ok=True)
    dx = OUTD / "starter.docx"; make_docx(dx)
    html = OUTD / "page.html"
    html.write_text("<!DOCTYPE html><html><head><title>Tides</title></head><body><nav>Home · News</nav><article><h1>Why the sea has tides</h1>" +
                    "".join(f"<p>The Moon pulls on the oceans, and the water bulges toward it. Sentence {k} about tides and the pull of the Moon and the Sun on the sea.</p>" for k in range(10)) +
                    "<h2>Spring tides</h2><p>When the Sun and Moon line up, the tides are higher than usual: these are spring tides.</p></article><footer>© someone</footer></body></html>", encoding="utf-8")
    ctx, page, errors = await open_app(browser, "desktop")
    for f, want in ((dx, {"step": 4, "parts": 2}), (html, {"parts": 1})):
        await go_shelf(page, {"view": "add", "mode": "file"})
        await page.set_input_files(".sh-file", str(f))
        await page.wait_for_selector(".page.shelf[data-view=book]", timeout=30000)
        info = await page.evaluate("() => { const ms = M.app.shelf.metas(), m = ms[ms.length - 1], d = M.shelf.cache.docs[m.id]; return { title: d.title, parts: d.sections.map(s => s.title), steps: d.ideas.filter(i => i.kind === 'step').length, text: d.text.slice(0, 400), src: m.src }; }")
        print(f.name, info)
        if "step" in want and info["steps"] != want["step"]: fail(f"{f.name}: steps {info['steps']}")
        if "Home" in info["text"] or "©" in info["text"]: fail(f"{f.name}: page furniture kept")
    if errors: fail(f"docx: {errors[:3]}")
    await ctx.close()

async def scenario_play(browser):
    ctx, page, errors = await open_app(browser, "phone")
    # "make your own question" comes once a session at the first chance (one in six by default), so the player's own
    # question surely comes back as a review within the run (a run without it failed once by chance)
    await page.evaluate("() => { M.shelf.params.askShare = 1; for (const st of M.starterShelf) M.app.shelf.addStarter(st.id); M.store.save('t'); }")
    seen, layouts = {}, set()
    for day in range(0, 40, 3):
        await page.evaluate("ms => window.__machiShift(ms)", 3 * 86400000)
        await page.evaluate("() => M.app.shelf.practise(null)")
        try: await page.wait_for_function("() => (M.app.current() === 'session' || M.app.current() === 'results')", timeout=5000)
        except Exception: continue
        for k in range(160):
            s = await page.evaluate(STATE)
            if s["scr"] != "session": break
            if s.get("phase") == "trial" and not s.get("prac") and not s.get("pracEnd"):
                tag = (s.get("ex") or "") + "-" + (s.get("step") or s.get("fmt") or "") + ("-" + s["form"] if s.get("form") else "")
                for th in (("night",) if tag in layouts else ("night", "day")):
                    pass
                if tag not in layouts:
                    layouts.add(tag); await shot(page, "play-" + tag + "-night"); await theme(page, "day"); await shot(page, "play-" + tag + "-day"); await theme(page, "night")
            await act(page, (k % 5) != 3, seen)
            await page.wait_for_timeout(30)
        await page.evaluate("() => M.app.go('home')")
    print("layouts", sorted(layouts))
    for need in ("shelf-type-cz", "shelf-choice-rg", "shelf-first-read", "shelf-first-tick", "shelf-first-guess-rg", "shelf-order-or", "shelf-choice-nx", "shelf-ask", "shelf-self-ak"):
        if need not in layouts: fail("play: never dealt " + need)
    if errors: fail(f"play: {errors[:5]}")
    await ctx.close()

# Fix round 2, item 1: a new text's first session goes on after the first reading: a retrieval round on that part's trained
# ideas (never a held one), then an offer of what next; "next part" reads part 2 in the same session, "done for now" ends it.
HELD_JS = """() => { const R = M.app.runner._R(), t = R && R.trial; if (!t || !t.key) return false;
  return Object.entries(M.store.state.mat.docs).some(([id, m]) => (m.held || []).some(h => t.key.split('#')[0] === 'mat/' + id + '.' + h)); }"""

async def scenario_first(browser):
    ctx, page, errors = await open_app(browser, "phone", block_net=True)
    await go_shelf(page, {"view": "add", "mode": "paste"})
    await page.fill(".sh-paste", EN_TEXT)
    await click(page, "[data-act=add]")
    await page.wait_for_selector("[data-act=read]")
    await page.evaluate("() => { M.app.shelf.addStarter('st-sky'); M.store.save('t'); }")
    await click(page, "[data-act=read]")
    await page.wait_for_function("() => (M.app.current() === 'session')")
    t0 = time.perf_counter()
    offers, reads, held_asked, after_done = [], 0, 0, None
    for k in range(240):
        s = await page.evaluate(STATE)
        if s["scr"] != "session": break
        if after_done is not None: after_done += 1
        if s.get("phase") == "trial" and s.get("step") == "more":
            info = await page.evaluate("() => ({ text: document.querySelector('.trial .sh-more').innerText, picks: [...document.querySelectorAll('.trial [data-more]')].map(b => b.dataset.more), scored: M.app.runner._R().run.scored })")
            offers.append(info)
            if len(offers) == 1:
                await shot(page, "first-more-night"); await theme(page, "day"); await shot(page, "first-more-day"); await theme(page, "night")
                await click(page, "[data-more=next]")
            else:
                await click(page, "[data-more=done]"); after_done = 0
            await page.wait_for_timeout(60)
            continue
        if s.get("phase") == "trial" and s.get("ex") == "shelf-first" and s.get("step") == "read": reads += 1
        if s.get("phase") == "trial" and s.get("ex") == "shelf" and await page.evaluate(HELD_JS): held_asked += 1
        await act(page, True)
        await page.wait_for_timeout(30)
    secs = time.perf_counter() - t0
    end = await page.evaluate("() => M.app.current()")
    print(f"first: {len(offers)} offers {[(o['picks'], o['scored']) for o in offers]}, parts read {reads}, end on {end} after {secs:.0f} s")
    if not offers: fail("first: no offer of what next after the first reading")
    else:
        if offers[0]["scored"] < 3: fail(f"first: only {offers[0]['scored']} scored answers before the offer")
        if offers[0]["picks"][:1] != ["next"] or "other" not in offers[0]["picks"] or offers[0]["picks"][-1] != "done":
            fail(f"first: offer after part 1 should be next, another text, done: {offers[0]['picks']}")
        if len(offers) < 2: fail("first: no offer after part 2")
        elif "next" in offers[1]["picks"] or "other" not in offers[1]["picks"]: fail(f"first: offer after the last part: {offers[1]['picks']}")
        elif offers[1]["scored"] <= offers[0]["scored"] + 1: fail(f"first: part 2 gave no retrieval round ({offers[0]['scored']} → {offers[1]['scored']})")
    if reads != 2: fail(f"first: {reads} parts read, expected 2")
    if held_asked: fail(f"first: {held_asked} questions on held ideas")
    if end != "results" or (after_done or 0) > 2: fail(f"first: done for now should end the session (on {end}, {after_done} steps after)")
    if errors: fail(f"first: {errors[:3]}")
    await ctx.close()

FIX = json.loads((ROOT / "tests/unit/fixtures/shelf-texts.json").read_text(encoding="utf-8"))

def fixture_text(t):
    if t.get("text"): return t["text"]
    if t.get("path"):
        raw = (ROOT / t["path"]).read_text(encoding="utf-8"); at = raw.find(t["start"]) if t.get("start") else 0
        return raw[max(0, at): max(0, at) + t["chars"]]
    return None

async def scenario_texts(browser):
    ctx, page, errors = await open_app(browser, "phone", block_net=True)
    rows = []
    for t in FIX["texts"]:
        if t.get("html"):
            await go_shelf(page, {"view": "add", "mode": "file"})
            await page.set_input_files(".sh-file", str(ROOT / t["path"]))
        else:
            text = fixture_text(t)
            if text is None:
                text = await page.evaluate("r => M.content.stories.slice(r[0], r[1]).map(s => '# ' + s.title.jp + '\\n\\n' + s.lines.map(l => l.parts.map(p => p.t).join('')).join('')).join('\\n\\n')", t["stories"])
            await go_shelf(page, {"view": "add", "mode": "paste"})
            await page.fill(".sh-paste", text)
            await click(page, "[data-act=add]")
        await page.wait_for_selector(".page.shelf[data-view=book]", timeout=30000)
        info = await page.evaluate("() => { const ms = M.app.shelf.metas(), m = ms[ms.length - 1], d = M.shelf.cache.docs[m.id]; return { id: m.id, title: d.title, lang: d.lang, parts: d.sections.length, ideas: d.ideas.length }; }")
        await page.evaluate("id => M.app.shelf.practise(id)", info["id"])
        await page.wait_for_function("() => (M.app.current() === 'session')", timeout=10000)
        steps, st = await until_scored(page, 80)
        info["scored"] = bool(st); info["src"] = t["id"]
        rows.append(info)
        if not st: fail(f"texts {t['id']}: no scored answer")
        if info["lang"] != t["lang"]: fail(f"texts {t['id']}: language {info['lang']}")
        await page.evaluate("() => M.app.runner.finish(true)")
        await page.wait_for_function("() => (M.app.current() === 'results')", timeout=10000)
    for r in rows: print("  ", r)
    if errors: fail(f"texts: {errors[:3]}")
    await ctx.close()

async def scenario_single(browser):
    single = (ROOT / "dist/machi.html").as_uri()
    OUTD.mkdir(parents=True, exist_ok=True)
    pdf = OUTD / "three-pages.pdf"; make_pdf(pdf)
    dx = OUTD / "starter.docx"; make_docx(dx)
    ctx = await browser.new_context(viewport=VIEWPORTS["phone"], has_touch=True)
    page = await ctx.new_page(); errors = []
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    await ctx.route("http://**/*", lambda r: r.abort()); await ctx.route("https://**/*", lambda r: r.abort())
    await page.goto(single)
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')", timeout=60000)
    await page.evaluate("() => { if (M.app.chimera && M.app.chimera.closeLight) M.app.chimera.closeLight(); M.ui.dialog.closeAll(); }")
    inline = await page.evaluate("() => document.querySelectorAll('script[type=\"text/plain\"][data-vendor]').length")
    if inline < 5: fail(f"single: {inline} inline libraries")
    for f in (pdf, dx):
        await go_shelf(page, {"view": "add", "mode": "file"})
        t0 = time.perf_counter()
        await page.set_input_files(".sh-file", str(f))
        await page.wait_for_selector(".page.shelf[data-view=book]", timeout=60000)
        print(f"single: {f.name} → book {time.perf_counter() - t0:.1f} s")
    await page.evaluate("() => M.app.shelf.practise(M.app.shelf.metas()[0].id)")
    await page.wait_for_function("() => (M.app.current() === 'session')")
    steps, st = await until_scored(page)
    if not st: fail("single: no scored answer after the PDF")
    if errors: fail(f"single: {errors[:3]}")
    await ctx.close()
    # inside a sandboxed iframe (opaque origin): documents last only for this visit, and the Shelf says so
    ctx = await browser.new_context(viewport=VIEWPORTS["phone"])
    page = await ctx.new_page()
    html = (ROOT / "dist/machi.html").read_text(encoding="utf-8")
    await page.set_content("<iframe id=f sandbox='allow-scripts' style='border:0;width:100vw;height:100vh'></iframe>")
    await page.evaluate("h => { document.getElementById('f').srcdoc = h; }", html)
    fr = page.frame_locator("#f")
    frame = None
    for _ in range(120):
        frame = next((x for x in page.frames if x != page.main_frame), None)
        if frame:
            try:
                if await frame.evaluate("document.documentElement.getAttribute('data-ready')") == "1": break
            except Exception: pass
        await page.wait_for_timeout(500)
    await frame.evaluate("() => { M.ui.dialog.closeAll(); M.app.go('shelf'); }")
    note = await frame.evaluate("() => { const n = document.querySelector('.sh-note.warn'); return n ? n.textContent : null; }")
    print("sandboxed note:", note)
    if not note: fail("sandboxed: no notice that texts last only for this visit")
    await frame.evaluate("() => { M.app.shelf.addStarter('st-sky'); M.app.go('shelf'); }")
    await page.screenshot(path=str(OUTD / "single-sandboxed.png"))
    await ctx.close()

# a screen fits when the page does not scroll and nothing in the trial sits past the screen, unless it is inside a box
# that scrolls on its own (a part's text on the first reading or a reread; the journey's rule)
FITS = """() => { const inScroller = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return true; } return false; };
  const H = innerHeight, W = innerWidth, out = [];
  document.querySelectorAll('.trial *').forEach(e => { const r = e.getBoundingClientRect(); if ((r.bottom > H + 1 || r.right > W + 1) && r.height && getComputedStyle(e).position !== 'fixed' && !inScroller(e)) out.push(1); });
  const ctl = [...document.querySelectorAll('.fb-next, .sh-flag, [data-act=read-done], [data-act=reread-done]')].every(e => e.getBoundingClientRect().bottom <= H + 1);
  return document.documentElement.scrollHeight <= H + 1 && document.documentElement.scrollWidth <= W + 1 && !out.length && ctl; }"""

async def scenario_fit(browser):
    for vp in ("narrow", "sideways", "phone"):
        ctx, page, errors = await open_app(browser, vp)
        await page.evaluate("() => { for (const st of M.starterShelf) M.app.shelf.addStarter(st.id); M.store.save('t'); }")
        bad, seen = [], set()
        for day in range(0, 30, 2):
            await page.evaluate("ms => window.__machiShift(ms)", 2 * 86400000)
            await page.evaluate("() => M.app.shelf.practise(null)")
            try: await page.wait_for_function("() => (M.app.current() === 'session' || M.app.current() === 'results')", timeout=5000)
            except Exception: continue
            for k in range(120):
                s = await page.evaluate(STATE)
                if s["scr"] != "session": break
                scored = s.get("ex") == "shelf" and s.get("fmt") in ("type", "choice", "order", "recall", "self")
                reading = s.get("ex") in ("shelf", "shelf-first") and s.get("step") in ("read", "reread")
                after = s.get("ex") == "shelf" and s.get("phase") in ("feedback", "repro") and not s.get("prac")
                if after or (s.get("phase") == "trial" and (scored or reading) and not s.get("prac") and not s.get("pracEnd")):
                    tag = f"{s['phase']}-{s['fmt']}-{s.get('form')}" if after else f"{s['fmt']}-{s.get('form')}" if scored else f"study-{s.get('step')}"
                    ok = await page.evaluate(FITS)
                    if not ok and tag not in bad:
                        bad.append(tag); await shot(page, f"fit-{vp}-{tag}")
                        over = await page.evaluate("() => { const H = innerHeight, out = []; document.querySelectorAll('.trial *').forEach(e => { const r = e.getBoundingClientRect(); if (r.bottom > H + 1 && r.height) out.push((e.className || e.tagName) + ':' + Math.round(r.bottom)); }); return out.slice(0, 4); }")
                        print(f"  {vp} {tag} needs a scroll: {over}")
                    if tag not in seen: seen.add(tag); await shot(page, f"fit-{vp}-{tag}-seen")
                await act(page, (k % 4) != 3)
                await page.wait_for_timeout(20)
            await page.evaluate("() => M.app.go('home')")
        print(f"fit {vp}: layouts {sorted(seen)}")
        for b in bad: fail(f"fit {vp}: {b} needs a scroll")
        if errors: fail(f"fit {vp}: {errors[:3]}")
        await ctx.close()

async def scenario_desktop(browser):
    for th in ("night", "day"):
        ctx, page, errors = await open_app(browser, "desktop")
        await theme(page, th)
        await page.evaluate("() => { ['st-sky', 'st-repot', 'st-interest'].forEach(id => M.app.shelf.addStarter(id)); M.store.save('t'); }")
        await go_shelf(page); await shot(page, f"desktop-home-{th}")
        await page.evaluate("() => M.app.go('shelf', { view: 'book', id: 'st-repot' })"); await page.wait_for_selector(".page.shelf[data-view=book]")
        await shot(page, f"desktop-book-{th}")
        await page.evaluate("() => M.app.shelf.practise('st-repot')")
        await page.wait_for_function("() => (M.app.current() === 'session')")
        for k in range(30):
            s = await page.evaluate(STATE)
            if s.get("phase") == "trial" and s.get("step") in ("read",) : await shot(page, f"desktop-read-{th}")
            if s.get("phase") == "trial" and s.get("ex") == "shelf" and not s.get("prac"): await shot(page, f"desktop-question-{th}"); break
            await act(page, True); await page.wait_for_timeout(40)
        if errors: fail(f"desktop {th}: {errors[:3]}")
        await ctx.close()

SCEN = {"empty": scenario_empty, "paste": scenario_paste, "starter": scenario_starter, "pdf": scenario_pdf, "docx": scenario_docx, "play": scenario_play,
        "first": scenario_first, "texts": scenario_texts, "single": scenario_single, "fit": scenario_fit, "desktop": scenario_desktop, "cjk": scenario_cjk}

async def main(names):
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        for n in names:
            print("==", n)
            try: await SCEN[n](browser)
            except Exception as e: fail(f"{n}: {e!r}")
        await browser.close()
    (OUTD / "result.json").write_text(json.dumps({"fails": FAILS}, indent=1))
    print("FAILS:", len(FAILS))
    sys.exit(1 if FAILS else 0)

if __name__ == "__main__":
    asyncio.run(main(sys.argv[1:] or list(SCEN)))
