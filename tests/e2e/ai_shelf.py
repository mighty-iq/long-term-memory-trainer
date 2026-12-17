"""The AI helper on the Shelf (CONTRACTS-5 §1-§4 a2): a provider stand-in answers through intercepted requests (no
network). A pasted text gets application questions in the background after the import (only from its visible text,
checked by the second pass, kept in the document's sidecar, labelled AI-made); the book offers "Make more application
questions"; a review deals an AI-made question (its own practice round first), a miss offers "Explain" whose text shows as
plain text while Next never waits; "This question is wrong" retires the item (record and sidecar, reversible). A recall
offers "Grade my answer": ideas the helper and the player's words agree on are ticked as answers, a changed tick counts as
the player's own, and Done never waits. Hostile model output (markup, script) shows as text and never runs. The helper
off: no AI-made form and no helper button anywhere. Screenshots: out/ai-shelf-*.png.
Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/ai_shelf.py"""
import asyncio, json, re, sys, time
from playwright.async_api import async_playwright
from lib import OUT, ROOT, VIEWPORTS, save_json
from org_common import SHIFT

FAILS, LOG = [], []
def check(cond, msg):
    LOG.append(("ok " if cond else "FAIL ") + msg)
    if not cond:
        FAILS.append(msg)

KEY = "sk-ant-api03-SHELFTESTKEY-0123456789abcdefXYZ"
URL = (ROOT / "index.html").as_uri()
READY = "document.documentElement.getAttribute('data-ready') === '1'"
TEXT = """Lighthouses

A lighthouse is a tower that holds a bright light to guide ships at night. The first famous one stood at Alexandria in Egypt, about 2,200 years ago.
Its light came from a fire, and mirrors are said to have sent the glow far out to sea. Later towers used oil lamps, then electric lamps.

The Fresnel lens

In 1822 Augustin Fresnel designed a lens made of rings of glass. It bends the light of a small lamp into one strong beam that can be seen more than 30 kilometres away.
Each lighthouse flashes in its own pattern, so sailors can tell which one they see. Today most lights run by themselves, and many keepers' houses are museums."""
OPTS = ["first case", "second case", "third case", "fourth case"]
HOSTILE = "<img src=x onerror=\"window.__pwned=1\"><script>window.__pwned=1</script>"
TAG = "<img src=x onerror=\"window.__pwned=1\">"
LONG = ("On a stormy night a cargo ship nears an unfamiliar coast. The captain sees two lights, one flashing twice every ten seconds and one "
  "steady, and the old chart says only one tower stands here. The crew argues about what the second light could be and whether they can trust "
  "the flashing one. What should the captain decide?")
LONG_OPTS = ["Trust the flashing light: each tower flashes in its own pattern", "Trust the steady light: steady lights are always the nearest towers",
  "Trust neither light until morning, since lamps on towers often fail", "Trust both lights: a coast always has two towers close together"]
CASES = ["A fisherman on a foggy coast sees a light blink twice every ten seconds.", "A museum guide shows a lamp from an old tower to a school class.",
  "A sailor's chart marks a tower with a steady red glow near the harbour.", "An engineer must make a small lamp visible from far away at sea.",
  "A child asks why towers near rocks flash in different rhythms.", "A cottage by the sea, once for the keeper, now welcomes visitors.",
  "A town builds a new tower at a dangerous river mouth.", "Two ships see two towers on the same night and must tell them apart."]

def block(user, name):
    m = re.search(r"<<" + name + r" (\w+)>>\n(.*?)\n<<END " + name + r" \1>>", user, re.S)
    return m.group(2) if m else ""

class Model:
    """A provider stand-in: questions for every idea (one hostile), a checker that knows the keys, grades, explanations."""
    def __init__(self):
        self.keys, self.calls, self.slow, self.down = {}, [], 0, False
    def answer(self, system, user):
        if system.startswith("You write application questions"):
            ideas = re.findall(r"^\[(i\d+)\] (.+)$", block(user, "IDEAS"), re.M)
            items = []
            for k, (iid, text) in enumerate(ideas):
                if k == 1:   # one long case with long options in every section: the layout must still fit a small phone
                    q, opts, key = LONG, LONG_OPTS, LONG_OPTS[0]
                else:
                    key, opts = OPTS[k % 4], OPTS
                    q = f"{CASES[k % len(CASES)]} Which option fits this case, by the text? {TAG}"
                self.keys[q.strip()] = key
                items.append({ "ideaId": iid, "kind": "mc", "q": q, "options": opts, "key": key, "quote": text })
            return { "items": items }
        if system.startswith("You check practice questions"):
            qs = re.findall(r"^(\d+)\. \((mc|short)\) (.*)$", block(user, "QUESTIONS"), re.M)
            body = block(user, "QUESTIONS")
            answers = []
            for n, kind, q in qs:
                opts = re.findall(r"^\s+\d+\) (.*)$", ("\n" + body).split(f"\n{n}. (")[1].split("\n" + str(int(n) + 1) + ". (")[0], re.M)
                key = self.keys.get(q.strip())
                answers.append({ "n": int(n), "pick": (opts.index(key) + 1) if key in opts else 0, "answer": "", "single": True, "level": "apply" })
            return { "answers": answers }
        if system.startswith("You grade"):
            ids = re.findall(r"^\[(i\d+)\]", block(user, "IDEAS"), re.M)
            if not ids: # a typed Apply-it answer: right when it says the same thing in other words
                return { "verdict": "right" if "blink" in block(user, "ANSWER").lower() else "wrong", "missing": "", "quote": "", "ideas": [] }
            return { "verdict": "partly", "missing": "the pattern of flashes", "quote": "", "ideas": [{ "id": i, "verdict": "right" } for i in ids[:2]] }
        if system.startswith("You explain"):
            return { "text": "The text names the case directly. " + HOSTILE }
        if system.startswith("Reply with JSON only"):
            return { "ok": True }
        return {}

async def provider(page, model):
    async def handle(route):
        req = route.request
        body = json.loads(req.post_data or "{}")
        model.calls.append({ "system": body.get("system", "")[:40], "headers": await req.all_headers(), "body": req.post_data or "" })
        if model.down:
            await route.abort("connectionfailed")
            return
        out = model.answer(body.get("system", ""), body["messages"][0]["content"])
        if model.slow and body.get("system", "").startswith(("You explain", "You grade")):
            await asyncio.sleep(model.slow)
        res = { "content": [{ "type": "text", "text": json.dumps(out) }], "usage": { "input_tokens": 50, "output_tokens": 50 }, "model": "stand-in", "stop_reason": "end_turn" }
        try:
            await route.fulfill(status=200, headers={ "access-control-allow-origin": "*", "content-type": "application/json" }, body=json.dumps(res))
        except Exception:
            pass
    await page.route("https://api.anthropic.com/**", handle)

async def open_app(browser, vp="phone", scheme="dark"):
    ctx = await browser.new_context(viewport=VIEWPORTS[vp], color_scheme=scheme, has_touch=vp != "desktop")
    await ctx.add_init_script(SHIFT)
    page = await ctx.new_page()
    page.set_default_timeout(60000)
    errors = []
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    page.on("dialog", lambda d: (errors.append("dialog: " + d.message), asyncio.ensure_future(d.dismiss())))
    await page.goto(URL, timeout=120000)
    await page.wait_for_function(READY, timeout=120000)
    await page.evaluate("() => { if (M.app.chimera && M.app.chimera.closeLight) M.app.chimera.closeLight(); if (M.ui.dialog) M.ui.dialog.closeAll(); }")
    return ctx, page, errors

async def shot(page, name):
    OUT.mkdir(exist_ok=True)
    await page.screenshot(path=str(OUT / f"ai-shelf-{name}.png"), full_page=False)

STATE = """() => { const R = M.app.runner && M.app.runner._R(), t = R && R.trial, prac = M.exTutor && M.exTutor.current();
  return { scr: M.app.current(), phase: R ? R.phase : null, ex: t ? t.ex : null, step: t ? t.step || null : null, fmt: t ? t.fmt : null, form: t ? t.form || null : null,
    wid: t ? t.wid || null : null, key: t ? t.key || null : null, idea: t ? t.idea || null : null, answer: t ? t.answer : null, answerIdx: t && t.answerIdx != null ? t.answerIdx : null, steps: t ? t.steps || null : null, shown: t ? t.shown || null : null,
    prac: prac ? { key: prac.key, answer: prac.answer, answerIdx: prac.answerIdx } : null, pracEnd: !!document.querySelector('.trial .ex-prac-end'),
    next: !!document.querySelector('.fb .fb-next'), repro: !!document.querySelector('.repro:not(.done)'), reproOk: !!document.querySelector('[data-act=repro-ok]') }; }"""

async def click(page, sel):
    await page.locator(sel).first.click()

# one step of play (the Shelf's own controls); an AI-made question is answered wrong on purpose the first time
async def act(page, seen):
    s = await page.evaluate(STATE)
    if s["scr"] != "session":
        return s
    if s["pracEnd"]:
        await click(page, "[data-prac=continue]"); return s
    if s["prac"]:
        k = s["prac"]["key"]; seen.setdefault("prac", []).append(k)
        if k in ("sh-type", "sh-probe"):
            await page.fill(".trial .rmj-input", "nectar"); await page.press(".trial .rmj-input", "Enter")
        elif k == "sh-apt":
            await page.fill(".trial .rmj-input", "water"); await page.press(".trial .rmj-input", "Enter")
        elif k == "sh-apc":
            await page.locator(".trial .opt", has_text="It may spoil").first.click()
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
        for i in range(await boxes.count()): await boxes.nth(i).check()
        await click(page, "[data-act=tick-done]")
    elif st in ("reread",):
        await click(page, "[data-act=reread-done]")
    elif st in ("ask", "bridge"):
        await click(page, "[data-act=note-skip]")
    elif st == "more": # the what-next offer after a first reading (w3, fix round 2): done for now
        await click(page, "[data-more=done]")
    elif fmt == "type":
        await page.fill(".trial .rmj-input", s["answer"]); await page.press(".trial .rmj-input", "Enter")
    elif fmt == "choice":
        await page.locator(".trial .choice .opt").nth(s["answerIdx"]).click()
    elif fmt == "order":
        for w in s["steps"]:
            await page.locator(".trial .sh-ord").nth(s["shown"].index(w)).click()
        await click(page, "[data-act=order-check]")
    elif fmt == "recall":
        await click(page, "[data-act=rc-show]"); await click(page, "[data-act=rc-done]")
    elif fmt == "self":
        await click(page, "[data-act=ak-show]"); await click(page, "[data-self=yes]")
    return s

async def flow(browser):
    ctx, page, errors = await open_app(browser)
    model = Model()
    await provider(page, model)
    # the helper off: a book offers to turn it on, nothing else of it shows
    await page.evaluate("p => M.app.go('shelf', p)", { "view": "add", "mode": "paste" })
    await page.fill(".sh-paste", TEXT)
    await click(page, "[data-act=add]")
    await page.wait_for_selector(".page.shelf[data-view=book]")
    doc = await page.evaluate("() => Object.keys(M.store.state.mat.docs)[0]")
    off_label = await page.locator(".sh-acts button", has_text="AI helper").count()
    check(off_label == 1, "helper off: the book offers application questions with the helper")
    check(len(model.calls) == 0 and await page.evaluate("d => M.shelfAI.count(d)", doc) == 0, "helper off: no request, no AI-made item")
    # fp2-ai: with the helper off the button opens the helper screen, which says why and leads back to the book
    await page.locator(".sh-acts button", has_text="AI helper").first.click()
    await page.wait_for_selector(".ai-page .ai-from")
    check("turn the helper on" in (await page.locator(".ai-from").inner_text()), "helper off: the button opens the helper screen with a line on what to do")
    await page.click('[data-act="ai-back-book"]')
    await page.wait_for_selector(".page.shelf[data-view=book]")
    # on: the import of a second text makes questions in the background
    await page.evaluate("k => { M.ai.turnOn('anthropic'); M.aiKeys.set('anthropic', k); }", KEY)
    await page.evaluate("() => M.app.go('shelf', { view: 'add', mode: 'paste' })")
    await page.fill(".sh-paste", TEXT.replace("Lighthouses", "Towers of light").replace("2,200", "2,300"))
    await click(page, "[data-act=add]")
    await page.wait_for_selector(".page.shelf[data-view=book]")
    doc2 = await page.evaluate("d => Object.keys(M.store.state.mat.docs).find(x => x !== d)", doc)
    await page.wait_for_function("d => M.shelfAI.count(d) > 0 && !['queued', 'running'].includes((M.shelfAI.status(d) || {}).state)", arg=doc2, timeout=60000)
    side = await page.evaluate("d => M.docstore.peek(d + '~ai')", doc2)
    n2 = sum(len(v) for v in side["items"].values())
    gens = [c for c in model.calls if c["system"].startswith("You write")]
    checks = [c for c in model.calls if c["system"].startswith("You check")]
    check(n2 >= 2 and len(gens) >= 2 and len(checks) >= 1, f"after the import: {n2} items from {len(gens)} generations and {len(checks)} checking passes")
    held = await page.evaluate("d => { const m = M.store.state.mat.docs[d], doc = M.shelf.cache.docs[d]; return (m.held || []).map(id => doc.ideas.find(x => x.id === id).text); }", doc2)
    sent = " ".join(c["body"] for c in gens)
    check(len(held) >= 1 and all(h not in sent for h in held), f"set-aside ideas never leave the device ({len(held)} held)")
    check("Towers of light" in sent and "Lighthouses" not in sent, "only the text added with the helper on was sent; the earlier one stays on the device")
    check(all(c["headers"].get("x-api-key") == KEY and KEY not in c["body"] for c in model.calls), "the key goes in its header only")
    items = [it for v in side["items"].values() for it in v]
    check(all(it.get("route") == "anthropic" and it.get("made") and it.get("quote") for it in items), "stored items carry route, time and quote")
    # the book of the first text: make questions on request
    await page.evaluate("d => M.app.go('shelf', { view: 'book', id: d })", doc)
    btn = page.locator(".sh-acts button", has_text="application questions")
    check(await btn.count() == 1, "the book offers to make application questions")
    check("AI helper" in await btn.first.inner_text(), "the button names the AI helper")
    # fp2-ai: a failure says why, in the book's message line (the service cannot be reached)
    model.down = True
    await btn.first.click()
    await page.wait_for_function("() => /could not reach/i.test((document.querySelector('.sh-acts .sh-msg') || {}).textContent || '')", timeout=60000)
    check(True, "a failed run says why in the book's message line")
    model.down = False
    await page.wait_for_function("() => !document.querySelector('.sh-acts [data-action=\"ai-questions\"]').disabled", timeout=20000)
    await btn.first.click()
    said = await page.locator(".sh-acts .sh-msg").inner_text()
    check("Asking" in said and "only this text is sent" in said, f"a tap answers at once: what is asked and what is sent ({said[:80]})")
    await page.wait_for_function("d => M.shelfAI.count(d) > 0 && !['queued', 'running'].includes((M.shelfAI.status(d) || {}).state)", arg=doc, timeout=60000)
    await page.wait_for_timeout(300)
    await shot(page, "book")
    said = await page.locator(".sh-acts .sh-msg").inner_text()
    check(said.startswith("Done:") and "AI-made" in said, f"the end of the run stays on screen ({said[:80]})")
    label = await page.locator(".sh-acts button", has_text="application questions").first.inner_text()
    check("more" in label.lower(), f"then it offers more ({label})")
    # a review of read ideas deals AI-made questions: read part 1 (first encounter), then a day later, other forms set aside
    await page.evaluate("d => { M.shelf.focus(d); M.app.runner.start({ mode: 'free', pick: 'shelf' }); }", doc)
    seen = {}
    for _ in range(80):
        s = await act(page, seen)
        if s["scr"] != "session": break
        await page.wait_for_timeout(40)
    await page.evaluate("() => { if (M.app.current() === 'session') M.app.runner.end && M.app.runner.end(); }")
    await page.evaluate("() => M.app.go('home')")
    await page.evaluate("() => { window.__machiShift(86400000 * 1.2); const it = M.store.state.items; Object.keys(it).forEach(k => { if (k.indexOf('mat/') === 0 && it[k].fsrs) it[k].fl = ['cz', 'rg', 'rv', 'nx', 'or', 'rc', 'ak']; }); M.store.save('test'); }")
    await page.evaluate("() => M.app.runner.start({ mode: 'free', pick: 'shelf' })")
    ap_seen, explained, flagged, hostile, fitted = 0, False, False, None, False
    for _ in range(120):
        s = await page.evaluate(STATE)
        if s["scr"] != "session": break
        if s["phase"] == "trial" and s["form"] == "ap" and not s["prac"] and not s["pracEnd"] and not fitted:
            cue = await page.evaluate("() => (document.querySelector('.trial .sh-cue') || {}).textContent || ''")
            if cue.startswith("On a stormy night"):
                fitted = True
                for th in ("night", "day"):
                    await page.evaluate("t => { M.store.state.profile.settings.theme = t; M.app.applyTheme(t); }", th)
                    for vp in ("narrow", "sideways", "phone", "desktop"):
                        await page.set_viewport_size(VIEWPORTS[vp]); await page.wait_for_timeout(200)
                        ok = await page.evaluate("() => document.documentElement.scrollHeight <= window.innerHeight + 1 && document.documentElement.scrollWidth <= window.innerWidth + 1")
                        over = None if ok else await page.evaluate("() => { const H = innerHeight, out = []; document.querySelectorAll('body *').forEach(e => { const r = e.getBoundingClientRect(); if (r.bottom > H + 1 && r.height && e.offsetParent !== null) out.push((e.className || e.tagName) + ':' + Math.round(r.top) + '-' + Math.round(r.bottom)); }); return { sh: document.documentElement.scrollHeight, ih: H, out: out.slice(0, 6) }; }")
                        check(ok or vp in ("phone", "desktop"), f"a long AI-made question fits without a scroll ({vp}, {th}){'' if ok else ' ' + str(over)}")
                        await shot(page, f"ap-long-{vp}-{th}")
                await page.evaluate("() => { M.store.state.profile.settings.theme = 'night'; M.app.applyTheme('night'); }")
                await page.set_viewport_size(VIEWPORTS["phone"]); await page.wait_for_timeout(150)
        if s["phase"] == "trial" and s["form"] == "ap" and not s["prac"] and not s["pracEnd"]:
            ap_seen += 1
            tag = await page.locator(".trial .sh-tagline").first.inner_text()
            check("ai-made" in tag.lower(), f"the question carries the AI-made mark ({tag[:60]!r})")
            cue_now = await page.evaluate("() => (document.querySelector('.trial .sh-cue') || {}).textContent || ''")
            if hostile is None and "<img" in cue_now:
                hostile = await page.evaluate("() => ({ txt: (document.querySelector('.trial .sh-cue') || {}).textContent || '', img: !!document.querySelector('.trial img'), pwned: !!window.__pwned })")
            if ap_seen == 1:
                await shot(page, "ap-question")
                wrong = (s["answerIdx"] + 1) % 4
                await page.locator(".trial .choice .opt").nth(wrong).click()
                await page.wait_for_selector("[data-act=ai-explain]", timeout=10000)
                model.slow = 3
                await click(page, "[data-act=ai-explain]")
                t0 = time.perf_counter()
                # a miss asks the player to give the answer once, then Next: neither waits for the explanation
                await page.locator(".repro .opt").nth(s["answerIdx"]).click()
                await page.wait_for_selector(".fb .fb-next", timeout=5000)
                await click(page, ".fb .fb-next")
                await page.wait_for_function("() => { const R = M.app.runner._R(); return !R || R.phase !== 'feedback'; }", timeout=10000)
                waited = time.perf_counter() - t0
                check(waited < 2.5, f"the reproduce step and Next do not wait for the explanation ({waited:.1f} s)")
                model.slow = 0
                explained = True
                continue
            if ap_seen == 2:
                wrong = (s["answerIdx"] + 1) % 4
                await page.locator(".trial .choice .opt").nth(wrong).click()
                await page.wait_for_selector("[data-act=ai-explain]", timeout=10000)
                await click(page, "[data-act=ai-explain]")
                await page.wait_for_function("() => { const o = document.querySelector('.fb .ai-out'); return o && !o.classList.contains('is-wait'); }", timeout=15000)
                out = await page.evaluate("() => ({ text: document.querySelector('.fb .ai-out').textContent, img: !!document.querySelector('.fb .ai-out img'), mark: !!document.querySelector('.fb .ai-out .ai-made') })")
                check("names the case" in out["text"] and not out["img"] and out["mark"], f"the explanation shows as plain text with its mark ({out})")
                await shot(page, "ap-explain")
                wid = s["wid"]
                await click(page, ".fb .sh-flag")
                fl = await page.evaluate("([k, w, d, i]) => ({ rec: (M.store.state.items[k].fl || []).indexOf(w) >= 0, side: (M.docstore.peek(d + '~ai').items[i] || []).filter(x => 'ap:' + x.id === w).map(x => !!x.flagged) })", [s["key"], wid, doc, s["idea"]])
                check(fl["rec"] and fl["side"] == [True], f"this question is wrong: the wording and the item leave ({fl})")
                await click(page, ".fb .sh-flag")
                fl2 = await page.evaluate("([k, w, d, i]) => ({ rec: (M.store.state.items[k].fl || []).indexOf(w) >= 0, side: (M.docstore.peek(d + '~ai').items[i] || []).filter(x => 'ap:' + x.id === w).map(x => !!x.flagged) })", [s["key"], wid, doc, s["idea"]])
                check(not fl2["rec"] and fl2["side"] == [False], "and comes back on a second tap")
                flagged = True
                continue
        await act(page, seen)
        await page.wait_for_timeout(40)
    check(ap_seen >= 2 and explained and flagged, f"reviews dealt AI-made questions ({ap_seen})")
    check(fitted, "a long AI-made question was seen and measured")
    check("sh-apc" in seen.get("prac", []), f"an AI-made question has its own practice round first ({seen.get('prac')})")
    check(hostile is not None and "<img" in hostile["txt"] and not hostile["img"] and not hostile["pwned"], f"markup from a model shows as text and never runs ({hostile})")
    check(not await page.evaluate("() => !!window.__pwned"), "nothing the model wrote ran")
    check(not [e for e in errors if "pageerror" in e], "no page errors: " + "; ".join(errors[:3]))
    await ctx.close()

# Grade my answer on a recall, as a component: the runner's host stands in, the provider answers slowly or at once
RECALL = """async (o) => {
  const host = document.createElement('div'); host.className = 'trial'; document.body.innerHTML = ''; document.body.appendChild(host);
  const t = { ex: 'shelf', fmt: 'recall', form: 'rc', part: 'The Fresnel lens', note: 'Welcome back! First, ideas you most likely still know.', title: 'Lighthouses', lang: 'en', key: 'mat/x.i3#cz', quote: 'In 1822 Augustin Fresnel designed a lens made of rings of glass.\\nEach lighthouse flashes in its own pattern, so sailors can tell which one they see.',
    ideas: [{ id: 'i3', text: 'In 1822 Augustin Fresnel designed a lens made of rings of glass.', terms: ['Fresnel'] }, { id: 'i4', text: 'Each lighthouse flashes in its own pattern, so sailors can tell which one they see.', terms: ['pattern'] }, { id: 'i5', text: 'Today most lights run by themselves.', terms: ['themselves'] }] };
  window.__done = null;
  ['rule', 'lay:sh-recall', 'first-end'].forEach((n) => M.store.flag('ex:' + n, true));
  M.ex.get('shelf').render(t, { el: host, rng: M.rng.make('x'), hint() {}, done(r) { window.__done = { r, out: t.out }; } });
  return true; }"""

async def recall(browser):
    ctx, page, errors = await open_app(browser)
    model = Model()
    await provider(page, model)
    await page.evaluate("k => { M.ai.turnOn('anthropic'); M.aiKeys.set('anthropic', k); }", KEY)
    ok = await page.evaluate("() => !!(M.ex && M.ex.get && M.ex.get('shelf'))")
    if not ok:
        check(False, "the Shelf exercise is registered"); await ctx.close(); return
    await page.evaluate(RECALL, {})
    note = await page.evaluate("() => { const n = document.querySelector('.trial .sh-role'), q = document.querySelector('.trial .sh-recall'); return n ? { text: n.textContent, above: !!(n.compareDocumentPosition(q) & Node.DOCUMENT_POSITION_FOLLOWING) } : null; }")
    check(note is not None and note["text"].startswith("Welcome back") and note["above"], f"a trial's one-line note shows above the question ({note})")
    await page.fill(".sh-recall", "Fresnel made a glass lens in rings. Each lighthouse blinks its own way so sailors know it.")
    await click(page, "[data-act=rc-show]")
    await click(page, "[data-act=ai-grade]")
    await page.wait_for_function("() => { const o = document.querySelector('.sh-tick .ai-out'); return o && !o.classList.contains('is-wait'); }", timeout=15000)
    st = await page.evaluate("() => Array.from(document.querySelectorAll('.sh-ticks li')).map(li => ({ id: li.querySelector('input').dataset.idea, on: li.querySelector('input').checked, ai: li.classList.contains('is-ai'), note: (li.querySelector('.sh-ai-note') || {}).textContent || '' }))")
    check(st[0]["on"] and st[1]["on"] and st[1]["ai"] and not st[2]["on"], f"the helper and the player's words agree on i4: ticked and marked ({st})")
    await page.set_viewport_size(VIEWPORTS["phone"]); await shot(page, "grade")
    await page.locator(".sh-ticks input[data-idea=i5]").check()
    await click(page, "[data-act=rc-done]")
    d = await page.evaluate("() => window.__done")
    check(d and sorted(d["out"]["found"]) == ["i3", "i4"] and d["out"]["ticked"] == ["i5"] and d["out"]["ai"] == 1, f"answers: the app's find and the agreed idea; the player's own tick stays their own ({d and d['out']})")
    check(d and d["r"]["x"]["ai"] == 1, "the log row says an AI grade was used")
    # Done never waits for a grade
    await page.evaluate(RECALL, {})
    await page.fill(".sh-recall", "Fresnel lens")
    await click(page, "[data-act=rc-show]")
    model.slow = 4
    await click(page, "[data-act=ai-grade]")
    t0 = time.perf_counter()
    await click(page, "[data-act=rc-done]")
    d2 = await page.evaluate("() => window.__done")
    check(d2 is not None and time.perf_counter() - t0 < 1.5 and d2["out"]["ai"] == 0, f"Done does not wait for the grade ({d2 and d2['out']})")
    model.slow = 0
    check(not [e for e in errors if "pageerror" in e], "no page errors (recall): " + "; ".join(errors[:3]))
    await ctx.close()

# A typed Apply-it answer in other words (fix round 1, item 5), as a component like the recall above
TYPED = """async (o) => {
  const host = document.createElement('div'); host.className = 'trial'; document.body.innerHTML = ''; document.body.appendChild(host);
  const t = { ex: 'shelf', fmt: 'type', form: 'ap', doc: 'x', idea: 'i4', wid: 'ap:a1', lang: 'en', key: 'mat/x.i4#ap', ai: { id: 'a1' },
    cue: 'Two towers stand on one coast at night. What lets a sailor tell which tower is which, by the text?', answer: 'its own pattern',
    quote: 'Each lighthouse flashes in its own pattern, so sailors can tell which one they see.' };
  window.__done = null;
  ['rule', 'lay:sh-apt', 'first-end'].forEach((n) => M.store.flag('ex:' + n, true));
  M.ex.get('shelf').render(t, { el: host, rng: M.rng.make('x'), hint() {}, done(r) { window.__done = { correct: !!r.correct, near: !!r.near, ai: r.aiGrade || null, self: !!r.skipFeedback, fmt: t.fmt, out: t.out || null, node: r.show && r.show.node ? r.show.node.textContent : null }; } });
  return true; }"""

async def typed(browser):
    ctx, page, errors = await open_app(browser)
    model = Model()
    await provider(page, model)
    await page.evaluate("k => { M.ai.turnOn('anthropic'); M.aiKeys.set('anthropic', k); }", KEY)
    async def answer(text):
        await page.evaluate(TYPED, {})
        inp = page.locator(".trial input[type=text], .trial textarea").first
        await inp.fill(text); await inp.press("Enter")
    # other words, judged right by the helper: a right answer (near), marked as the helper's grade
    await answer("each one blinks in its own way")
    check(await page.locator(".sh-other [data-act=ap-grade]").count() == 1 and await page.locator(".sh-other [data-act=ap-show]").count() == 1, "not the text's word: grade it or see the answer")
    check(await page.evaluate("() => window.__done") is None, "nothing is decided before the player chooses")
    await click(page, "[data-act=ap-grade]")
    await page.wait_for_function("() => !!window.__done", timeout=15000)
    d = await page.evaluate("() => window.__done")
    check(d["correct"] and d["near"] and d["ai"] == "right" and "same answer" in (d["node"] or ""), f"the helper's yes makes it right, said in the feedback ({d})")
    # judged wrong: the player can still overrule it, as an unpaid self-grade
    await answer("the colour of the lamp")
    check(await page.locator(".sh-other [data-act=ap-had]").count() == 0 and await page.locator(".trial .sh-help").count() == 0, "no overrule before the helper answers; Hint and I don't know are gone")
    await click(page, "[data-act=ap-grade]")
    await page.wait_for_function("() => !!document.querySelector('.sh-other [data-act=ap-had]')", timeout=15000)
    check(await page.locator(".sh-other [data-act=ap-grade]").count() == 0, "the overrule takes the grade's place")
    check("does not read it" in await page.locator(".sh-other-t").inner_text(), "the helper's no is said in plain words")
    await shot(page, "typed-other")
    await click(page, "[data-act=ap-had]")
    d = await page.evaluate("() => window.__done")
    check(d and d["self"] and d["fmt"] == "self" and d["out"] == { "self": "yes" }, f"I had it: a self-grade, which earns nothing ({d})")
    # the answer at once, and while a slow grade is on its way: nothing waits
    await answer("the colour of the lamp")
    await click(page, "[data-act=ap-show]")
    d = await page.evaluate("() => window.__done")
    check(d and not d["correct"] and d["fmt"] == "type", f"Show the answer: a miss, at once ({d})")
    await answer("it blinks")
    model.slow = 4
    await click(page, "[data-act=ap-grade]")
    t0 = time.perf_counter()
    await click(page, "[data-act=ap-show]")
    d = await page.evaluate("() => window.__done")
    check(d and not d["correct"] and time.perf_counter() - t0 < 1.5, f"Show the answer does not wait for the grade ({d})")
    model.slow = 0
    await page.wait_for_timeout(200)
    # the helper off: a miss is a miss, no panel
    await page.evaluate("() => M.ai.turnOff()")
    await answer("the colour of the lamp")
    d = await page.evaluate("() => window.__done")
    check(d and not d["correct"] and await page.locator(".sh-other").count() == 0, "helper off: no panel, the usual miss")
    check(not [e for e in errors if "pageerror" in e], "no page errors (typed): " + "; ".join(errors[:3]))
    await ctx.close()

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        try:
            await flow(browser)
            await recall(browser)
            await typed(browser)
        finally:
            await browser.close()
    save_json("ai-shelf.json", LOG)
    print("\n".join(LOG))
    print(f"{len(LOG) - len(FAILS)} ok, {len(FAILS)} failed")
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
