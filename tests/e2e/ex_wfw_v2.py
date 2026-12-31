"""Word for word beside the rehearsal's own steps (CONTRACTS-6 §4): cup: the Weekly Cup's fixed round (same lines for a
seed, first letters, no record touched). explain: Explain with the AI helper (labelled, never waited on). mat: a Shelf idea
marked "learn word for word", read and told back at once, its text named. hear: Hear it, then write it, with real clips:
the text never shows before the answer, every answer typed, the clip again in the feedback. undo: two lines read instead of
heard switch the setting, the next step says so, Undo switches back. over: an overheard line, and the ask days later.
welcome: a break is met with one friendly line and no count. Needs dist/machi-test.html: node tools/build.mjs --test
Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/ex_wfw_v2.py [cup|explain|mat|hear|undo|over|welcome ...]"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from ex_wfw import open_app, SCREEN, act, Human, start
from ex_shelf import act as shelf_act

DAY = 86400000

async def skip_intro(page):
    if await page.locator('#welcome-go').count(): await page.click('#welcome-go')
    await page.evaluate("() => { if (M.app.chimera && M.app.chimera.closeLight) M.app.chimera.closeLight(); M.ui.dialog.closeAll(); M.exu.mark('wfw-spot'); }")

async def grown(page, reh=4):
    """A player past the first rehearsals (nothing is a tutorial, sound was asked), Town life picked: its lines have clips."""
    await page.evaluate("n => { const st = M.store.state, w = M.wfw.prof2(st); w.reh = n; M.wfw.setAsked(st, 'sound', Date.now()); M.wfw.setAsked(st, 'fields', Date.now()); M.wfw.setFields(st, 'en', ['town'], Date.now()); }", reh)

async def play(page, c, tag, hu=None, on=None, right=True, limit=120, until=None):
    """Plays on with the shared player; on(s) sees every screen first (returns True when it acted itself)."""
    hu = hu or Human(); kinds = []
    for _ in range(limit):
        s = await page.evaluate(SCREEN)
        if s["scr"] != "session": break
        if on and await on(s): kinds.append(s["kind"]); await page.wait_for_timeout(40); continue
        if until and until(s): break
        t0 = hu.ms; k = await act(page, s, hu, right, tag=tag)
        if k is None: c.ok(False, f"{tag}: stuck on {s['kind']}: {s['text'][:120]}"); break
        kinds.append(k)
        await page.evaluate("ms => { const R = M.app.runner && M.app.runner._R(); if (R) R.clock.add(ms); window.__machiShift(ms); }", int(hu.ms - t0))
    return kinds

async def cup(b, c):
    for vp, th in (("phone", "dark"), ("desktop", "light")):
        ctx, page, errors = await open_app(b, vp, th)
        await skip_intro(page)
        await page.evaluate("""() => M.app.runner.start({ mode: 'cup', cup: { week: '2027-W01', tier: 1, seed: 'cup/test', parts: [{ id: 'wfw', ms: 180000, fixed: { seed: 'cup/test', n: 3 } }] } })""")
        await page.wait_for_function("() => (M.app.current() === 'session')")
        hu, shots, texts = Human(), set(), []
        for _ in range(40):
            s = await page.evaluate(SCREEN)
            if s["scr"] != "session": break
            if s["kind"] == "read" and s["cur"]:
                texts.append(s["cur"]["text"])
                frame = await page.inner_text('[data-wf="frame"]')
                c.ok("Weekly Cup" in frame, f"cup {vp}: the frame names the Cup ({frame[:60]})")
                if vp == "phone" and len(texts) == 1: await page.screenshot(path=str(OUT / f"wfw2-cup-read-{vp}-{th}.png"))
            if s["kind"] == "final" and vp == "phone" and "final" not in shots:
                shots.add("final"); await page.screenshot(path=str(OUT / f"wfw2-cup-final-{vp}-{th}.png"))
            k = await act(page, s, hu, True, tag="cup")
            if k is None: c.ok(False, f"cup {vp}: stuck on {s['kind']}"); break
        info = await page.evaluate("() => ({ recs: Object.keys(M.store.state.items).filter(k => k.slice(-3) === '#vb').length, scr: M.app.current() })")
        c.ok(len(texts) == 3, f"cup {vp}: three lines ({len(texts)})")
        c.ok(info["recs"] == 0, f"cup {vp}: no Word for word record made ({info['recs']})")
        if vp == "phone": first = texts
        else: c.ok(texts == first, "cup: the same lines on another device for the same seed")
        c.ok(not errors, f"cup {vp}: errors {errors[:3]}")
        await ctx.close()

async def explain(b, c):
    ctx, page, errors = await open_app(b, "phone", "dark", touch=False)
    await skip_intro(page)
    # the AI helper stand-in: answers after 1.5 s; the test moves on before and after the answer
    await page.evaluate("""() => { window.__ai = []; M.ai = { status: () => ({ on: true, route: 'test', ready: true, label: 'test' }),
      run: (task, input, o) => { window.__ai.push({ task, input }); return new Promise((res) => setTimeout(() => res({ ok: true, data: { text: 'You wrote a different word for the second part of the line.' }, route: 'test', ms: 1500 }), 1500)); } }; }""")
    await page.evaluate("() => { M.exWfw.setPref('en', 'type'); M.exWfw.start(); }")
    await page.wait_for_function("() => (M.app.current() === 'session')")
    hu, got, clicked = Human(), None, False
    for _ in range(40):
        s = await page.evaluate(SCREEN)
        if s["scr"] != "session": break
        if s["kind"] == "final" and s["cur"] and not s["cur"]["practice"] and not clicked:
            n = await page.locator('[data-act="explain"]').count()
            c.ok(n == 1, "explain: the button shows after a line that was not exact")
            if n:
                await page.click('[data-act="explain"]'); clicked = True
                await page.wait_for_selector('.wf-explain-tag', timeout=5000)
                got = await page.inner_text('.wf-explain')
                await page.screenshot(path=str(OUT / "wfw2-explain-phone.png"))
        k = await act(page, s, hu, right=False, tag="explain")
        if k is None: c.ok(False, f"explain: stuck on {s['kind']}"); break
        if clicked: break
    calls = await page.evaluate("() => window.__ai")
    c.ok(clicked and got and "AI-made" in got.replace("AI-MADE", "AI-made") or (got and "different word" in got), f"explain: the text shows, labelled ({(got or '')[:80]!r})")
    c.ok(len(calls) == 1 and calls[0]["task"] == "explain" and calls[0]["input"]["target"] and isinstance(calls[0]["input"]["diff"], list), f"explain: one call with the line and the difference ({calls[:1]})")
    if calls: c.ok(all(isinstance(d, str) or d.get("op") in ("sub", "missing", "extra") for d in calls[0]["input"]["diff"]), "explain: differences in the helper's terms")
    c.ok(not errors, f"explain: errors {errors[:3]}")
    await ctx.close()

async def mat(b, c):
    ctx, page, errors = await open_app(b, "phone", "dark")
    await skip_intro(page)
    await page.evaluate("""() => { const r = M.app.shelf.addStarter('st-sky'); const d = r.doc, st = M.store.state;
      // the first part read, one idea marked "learn word for word"
      const it = d.ideas.find(x => !M.shelf.heldNow(st, d, x) && x.kind !== 'step');
      d.ideas.filter(x => x.section === it.section).forEach(x => { st.items[M.shelf.key(d.id, x)] = M.shelf.newRec(Date.now() - 86400000, M.shelf.heldNow(st, d, x) ? { held: 1 } : { fsrs: M.fsrs.review(null, 3, Date.now() - 86400000) }); });
      M.shelf.setVb(st, d.id, it.id, true, Date.now()); M.store.save('t'); window.__vb = { doc: d.id, idea: it.id, text: it.text }; }""")
    await page.evaluate("() => M.app.go('shelf', { view: 'book', id: window.__vb.doc })")
    await page.wait_for_selector('[data-sec="vb"]')
    await page.screenshot(path=str(OUT / "wfw2-mat-book-phone.png"))
    await page.evaluate("() => M.app.shelf.practise(window.__vb.doc)")
    await page.wait_for_function("() => (M.app.current() === 'session')")
    hu, seen, between = Human(), None, 0
    for i in range(160):
        s = await page.evaluate(SCREEN)
        if s["scr"] != "session": break
        if s["kind"] == "rate": await act(page, s, hu, True, tag="mat"); continue  # the test build's playtest ratings
        if s.get("ex") == "wfw" and s["kind"] == "read" and s["cur"] and not s["cur"]["practice"] and not seen:
            seen = s["cur"]["pid"]
            frame = await page.inner_text('[data-wf="frame"]')
            c.ok(frame.startswith("From “") and frame.count("Why the sky is blue") == 1, f"mat: the frame names the text once ({frame[:70]})")
            c.ok(await page.locator('[data-act="knew"]').count() == 0, "mat: no \"I knew this one\" (the Shelf has no use for it)")
            await page.screenshot(path=str(OUT / "wfw2-mat-read-phone.png"))
        if s.get("ex") == "wfw":
            k = await act(page, s, hu, True, tag="mat")
            if k is None: c.ok(False, f"mat: stuck on {s['kind']}"); break
            if seen and k == "final": break
            continue
        if seen: between += 1
        # anything else of the Shelf: its own test's player moves on through the page's controls
        await shelf_act(page, True)
        await page.wait_for_timeout(60)
    want = await page.evaluate("() => 'mat/' + window.__vb.doc + '.' + window.__vb.idea")
    c.ok(seen == want, f"mat: the marked idea came as a passage ({seen} vs {want})")
    c.ok(between >= 2, f"mat: it was told back after other items ({between} screens in between)")
    rec = await page.evaluate("() => { const r = M.store.state.items['mat/' + window.__vb.doc + '.' + window.__vb.idea + '#vb']; return r ? { cue: r.cue, h: r.h.length } : null; }")
    c.ok(rec is not None, f"mat: Word for word's record under the mat id ({rec})")
    c.ok(not errors, f"mat: errors {errors[:3]}")
    await ctx.close()

async def take_heard(page, s):
    """Of two cards the one whose line has a clip."""
    i = await page.evaluate("() => { const t = M.app.runner._R().trial, i = t.cards.findIndex(x => M.audio.has(M.wfwRound.clipOf(M.wfw.passage(M.content, x.pid)))); return i < 0 ? 0 : i; }")
    await page.click(f'.wf-pick[data-i="{i}"]'); await page.wait_for_timeout(320)

async def hear(b, c):
    """Hear it, then write it: every line heard once, every answer typed in full, the clip again in the feedback."""
    for vp, th in (("phone", "dark"), ("desktop", "light")):
        ctx, page, errors = await open_app(b, vp, th)
        await skip_intro(page); await grown(page)
        await page.evaluate("() => { window.__played = []; const pl = M.audio.play; M.audio.play = function (k, o) { const s = document.querySelector('.wf-frame2'); window.__played.push([k, s ? s.className : '']); return pl.apply(this, arguments); }; }")
        await start(page, part="hear"); seen = {"shown": [], "asks": [], "listens": 0, "cap": 0}
        async def on(s):
            if s["kind"] == "listen":
                seen["listens"] += 1
                if s["cur"]["text"][:12] in s["text"]: seen["shown"].append(s["text"][:60])
                seen["cap"] += await page.evaluate("() => { const e = document.querySelector('.caption'); return e && !e.hidden ? 1 : 0; }")
                if seen["listens"] == 1: await page.screenshot(path=str(OUT / f"wfw2-hear-{vp}-{th}.png"))
            if s["kind"] in ("type", "letters", "quick", "tiles"): seen["asks"].append(s["kind"])
            if s["kind"] == "cards": await take_heard(page, s); return True
            if s["kind"] == "final" and s["cur"] and s["cur"].get("audio") and "again" not in seen: seen["again"] = 1; await page.wait_for_timeout(900)
            return False
        kinds = await play(page, c, f"hear-{vp}", on=on)
        played = await page.evaluate("() => window.__played")
        c.ok(seen["listens"] >= 2 and "listen" in kinds, f"hear {vp}: lines come by ear ({kinds[:12]})")
        c.ok(not seen["shown"] and not seen["cap"], f"hear {vp}: the text never shows while it is heard ({seen['shown'][:2]}, captions {seen['cap']})")
        c.ok(seen["asks"] and set(seen["asks"]) == {"type"}, f"hear {vp}: every answer is typed ({seen['asks']})")
        c.ok(any("s-hear" in w for _, w in played) and any("s-done" in w for _, w in played), f"hear {vp}: heard at the look and again in the feedback ({[w[:30] for _, w in played][:4]})")
        c.ok(await page.evaluate("() => M.app.current()") == "results", f"hear {vp}: ends on the results")
        rows = await page.evaluate("() => M.store.state.log.filter(e => e.x && e.x.st === 'look').map(e => e.x.by)")
        c.ok(len([x for x in rows if x in ("h", "heard")]) >= 2, f"hear {vp}: the log says the lines were heard ({rows})")
        c.ok(not errors, f"hear {vp}: errors {errors[:3]}")
        await ctx.close()

async def undo(b, c):
    """Two lines in a row read instead of heard: lines come to read from now on, said once with Undo."""
    ctx, page, errors = await open_app(b, "phone", "dark")
    await skip_intro(page); await grown(page)
    await page.evaluate("() => M.wfw.setBy(M.store.state, 'en', 'heard', Date.now())")
    await start(page, minutes=14, part="long"); note = {"text": None}
    async def on(s):
        if await page.locator('[data-act="undo"]').count() and note["text"] is None:
            note["text"] = await page.inner_text('[data-wf="note"]'); note["by"] = await page.evaluate("() => M.wfw.setOf(M.store.state).by.en")
            await page.screenshot(path=str(OUT / "wfw2-undo-phone.png")); await page.click('[data-act="undo"]')
            note["after"] = await page.evaluate("() => M.wfw.setOf(M.store.state).by.en"); note["said"] = await page.inner_text('[data-wf="note"]')
            return True
        if s["kind"] == "listen" and note["text"] is None: await page.click('[data-act="read-instead"]'); return True
        if s["kind"] == "cards": await take_heard(page, s); return True
        return False
    await play(page, c, "undo", on=on, until=lambda s: note["text"] is not None)
    c.ok(note["text"] and note.get("by") == "read", f"undo: said above the next step, and switched to reading ({note})")
    c.ok(note.get("after") == "heard" and "back" in (note.get("said") or ""), f"undo: Undo brings back what he had ({note})")
    c.ok(not errors, f"undo: errors {errors[:3]}")
    await ctx.close()

async def over(b, c):
    """Overheard lines: a moment to listen in a later round, then days later the surprise ask."""
    ctx, page, errors = await open_app(b, "phone", "dark")
    await skip_intro(page)
    if not await page.evaluate("() => !!(M.content.wfwAudio && M.content.wfwAudio.lines && M.content.wfwAudio.lines.o101)"):
        print("over: this build has no overheard clips; skipped"); await ctx.close(); return
    got = {"heard": None, "asked": None, "say": None, "line": 0}
    async def on(s):
        if s["kind"] == "overhear" and got["heard"] is None:
            got["heard"] = await page.inner_text('[data-wf="frame"]'); got["line"] = await page.locator('.wf-line').count()
            await page.screenshot(path=str(OUT / "wfw2-over-hear-phone.png"))
        if await page.locator('[data-wf="over-ask"]').count() and got["asked"] is None:
            got["asked"] = await page.inner_text('[data-wf="frame"]'); await page.screenshot(path=str(OUT / "wfw2-over-ask-phone.png"))
            text = await page.evaluate("() => M.exWfw._cur.text")
            await page.locator('textarea.wf-in').press_sequentially(" ".join(text.split()[:4])); await page.click('[data-act="check"]')
            await page.wait_for_selector('[data-wf="over-done"]'); got["say"] = await page.inner_text('[data-wf="over-done"]')
            await page.screenshot(path=str(OUT / "wfw2-over-done-phone.png")); await page.click('[data-act="next"]'); return True
        return False
    for day in range(8):
        await start(page); await play(page, c, "over", on=on)
        if await page.evaluate("() => M.app.current()") == "session": await page.evaluate("() => M.app.runner.finish(true)")
        await page.evaluate("ms => window.__machiShift(ms)", DAY)
        if got["asked"]: break
    c.ok(got["heard"] and got["heard"].startswith("Overheard at") and got["line"] == 0, f"over: a moment to listen says who and where, the text is never shown ({got['heard']!r})")
    c.ok(got["asked"] and "A small surprise" in got["asked"], f"over: asked days later ({(got['asked'] or '')[:60]!r}, day {day})")
    c.ok(got["say"] and ("without even trying" in got["say"] or "slip away" in got["say"]), f"over: a friendly result ({(got['say'] or '')[-120:]!r})")
    o = await page.evaluate("() => M.wfw.prof(M.store.state).over")
    c.ok(o and len(o.get("h") or {}) >= 1 and len(o.get("a") or {}) == 1, f"over: heard and scored once ({o})")
    c.ok(not errors, f"over: errors {errors[:3]}")
    await ctx.close()

async def welcome(b, c):
    """After twenty days away: one friendly line, no count, no word about what was missed."""
    ctx, page, errors = await open_app(b, "phone", "light")
    await skip_intro(page)
    for day in range(2): await start(page); await play(page, c, "welcome"); await page.evaluate("ms => window.__machiShift(ms)", DAY)
    await page.evaluate("ms => window.__machiShift(ms)", 20 * DAY); await start(page)
    s = await page.evaluate(SCREEN); txt = await page.inner_text('[data-wf="note"]') if await page.locator('[data-wf="note"]').count() else ""
    c.ok("Welcome back" in txt, f"welcome: the first step says so ({s['kind']}, {txt!r})")
    c.ok(not any(w in s["text"].lower() for w in ("missed", "overdue", "due", "behind", "streak")), f"welcome: nothing about what waited ({s['text'][:160]!r})")
    await page.screenshot(path=str(OUT / "wfw2-welcome-phone-day.png"))
    c.ok(not errors, f"welcome: errors {errors[:3]}")
    await ctx.close()

SCEN = {"cup": cup, "explain": explain, "mat": mat, "hear": hear, "undo": undo, "over": over, "welcome": welcome}

async def main(names):
    c = Checks("ex_wfw_v2")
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
