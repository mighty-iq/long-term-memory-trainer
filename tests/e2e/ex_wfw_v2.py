"""Word for word, second half, in the browser (CONTRACTS-5 §3–§4): the Weekly Cup's fixed round (same lines for a seed,
first letters, no record touched), Explain with the AI helper (labelled, never waited on), the welcome-back note after a
break, a Shelf idea marked "learn word for word" told back as a passage from its text, and English clips when the build
carries them (heard on a new line; listening without the text). Screenshots phone and desktop, night and day.
Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/ex_wfw_v2.py [cup|explain|welcome|mat|audio|over ...]
(needs dist/machi-test.html: node tools/build.mjs --test)"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from ex_wfw import open_app, SCREEN, act, Human, play_on
from ex_shelf import act as shelf_act

DAY = 86400000

async def skip_intro(page):
    if await page.locator('#welcome-go').count(): await page.click('#welcome-go')
    await page.evaluate("() => { if (M.app.chimera && M.app.chimera.closeLight) M.app.chimera.closeLight(); M.ui.dialog.closeAll(); M.exu.mark('wfw-intro'); ['type','letters','tiles','say'].forEach(m => M.exu.mark('wfw-mode-' + m)); M.exu.mark('wfw-rule'); }")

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

async def welcome(b, c):
    ctx, page, errors = await open_app(b, "phone", "light")
    await skip_intro(page)
    # three lines met and practised a while ago, then a 20-day break
    await page.evaluate("""() => { const st = M.store.state, now = Date.now(), ix = M.wfw.index(M.content);
      ix.lines.slice(0, 3).forEach((p, i) => { const r = M.wfw.newRec(st, p.id, now - 30 * 86400000, { arm: 'pl' }, M.wfw.prof(st), false);
        r.vb = M.fsrs.review(null, 3, now - 30 * 86400000); r.vb = M.fsrs.review(r.vb, 3, now - (28 - i) * 86400000); r.cue = 3; r.lastExp = now - 20 * 86400000; r.seen = now - 20 * 86400000; });
      M.store.save('t'); M.exWfw.start(); }""")
    await page.wait_for_function("() => (M.app.current() === 'session')")
    await page.wait_for_selector('.wf-welcome', timeout=8000)
    txt = await page.inner_text('.wf-welcome')
    c.ok("Welcome back" in txt, f"welcome: the first trial says so ({txt[:60]})")
    await page.screenshot(path=str(OUT / "wfw2-welcome-phone-day.png"))
    c.ok(not errors, f"welcome: errors {errors[:3]}")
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
    hu, seen = Human(), None
    for i in range(160):
        s = await page.evaluate(SCREEN)
        if s["scr"] != "session": break
        if s["kind"] == "rate": await act(page, s, hu, True, tag="mat"); continue  # the test build's playtest ratings
        if s.get("ex") == "wfw" and s["kind"] == "read" and s["cur"] and not s["cur"]["practice"] and not seen:
            seen = s["cur"]["pid"]
            frame = await page.inner_text('[data-wf="frame"]')
            c.ok(frame.startswith("From “") and frame.count("Why the sky is blue") == 1, f"mat: the frame names the text once ({frame[:70]})")
            await page.screenshot(path=str(OUT / "wfw2-mat-read-phone.png"))
        if s.get("ex") == "wfw":
            k = await act(page, s, hu, True, tag="mat")
            if k is None: c.ok(False, f"mat: stuck on {s['kind']}"); break
            if seen and k == "final": break
            continue
        # anything else of the Shelf: its own test's player moves on through the page's controls
        await shelf_act(page, True)
        await page.wait_for_timeout(60)
    want = await page.evaluate("() => 'mat/' + window.__vb.doc + '.' + window.__vb.idea")
    c.ok(seen == want, f"mat: the marked idea came as a passage ({seen} vs {want})")
    rec = await page.evaluate("() => { const r = M.store.state.items['mat/' + window.__vb.doc + '.' + window.__vb.idea + '#vb']; return r ? { cue: r.cue, h: r.h.length } : null; }")
    c.ok(rec is not None, f"mat: Word for word's record under the mat id ({rec})")
    c.ok(not errors, f"mat: errors {errors[:3]}")
    await ctx.close()

async def audio(b, c):
    ctx, page, errors = await open_app(b, "phone", "dark")
    has = await page.evaluate("() => !!(M.content.wfwAudio && M.content.wfwAudio.lines)")
    if not has:
        print("audio: this build has no English clips yet; skipped"); await ctx.close(); return
    await skip_intro(page)
    await page.evaluate("() => { window.__played = []; const pl = M.audio.play; M.audio.play = function (k, o) { window.__played.push([k, o && o.rate]); return pl.apply(this, arguments); }; M.exWfw.setPref('en', 'type'); M.exWfw.start(); }")
    await page.wait_for_function("() => (M.app.current() === 'session')")
    await page.wait_for_selector('[data-act="hide"]', timeout=8000)
    await page.wait_for_timeout(600)
    played = await page.evaluate("() => window.__played")
    c.ok(any(str(k).startswith("en:") for k, _ in played), f"audio: a new English line is heard ({played[:2]})")
    hear = await page.locator('[data-act="hear"]').count()
    c.ok(hear == 1, "audio: a button to hear it again")
    await page.screenshot(path=str(OUT / "wfw2-audio-read-phone.png"))
    await ctx.close()
    # listening without the text (mod) once the dimension has stepped up
    ctx, page, errors2 = await open_app(b, "desktop", "light")
    await skip_intro(page)
    await page.evaluate("() => { const w = M.wfw.prof(M.store.state); w.dims.en.mod = 1; w.dims.en.voice = 1; M.store.save('t'); M.exWfw.setPref('en', 'type'); M.exWfw.start(); }")
    await page.wait_for_function("() => (M.app.current() === 'session')")
    await page.wait_for_selector('[data-act="hide"]', timeout=8000)
    card = await page.locator('[data-wf="line"]').count()
    cur = await page.evaluate("() => M.exWfw._cur")
    c.ok(card == 0 and "@" in (cur.get("audio") or ""), f"audio: listen-only with another voice ({card}, {cur.get('audio')})")
    await page.screenshot(path=str(OUT / "wfw2-audio-listen-desktop.png"))
    c.ok(not errors and not errors2, f"audio: errors {(errors + errors2)[:3]}")
    await ctx.close()

async def over(b, c):
    """Overheard lines: a moment to listen in a later round, then days later the surprise ask (needs the English clips)."""
    ctx, page, errors = await open_app(b, "phone", "dark")
    if not await page.evaluate("() => !!(M.content.wfwAudio && M.content.wfwAudio.lines && M.content.wfwAudio.lines.o101)"):
        print("over: this build has no overheard clips yet; skipped"); await ctx.close(); return
    await skip_intro(page)
    # five practice lines met a few days ago, so a round now may hold a moment to listen
    await page.evaluate("""() => { const st = M.store.state, now = Date.now(), ix = M.wfw.index(M.content);
      ix.lines.slice(0, 5).forEach((p) => { const r = M.wfw.newRec(st, p.id, now - 3 * 86400000, { arm: 'pl' }, M.wfw.prof(st), false); r.vb = M.fsrs.review(null, 3, now - 3 * 86400000); r.cue = 3; r.lastExp = now - 3 * 86400000; });
      M.store.save('t'); M.exWfw.setPref('en', 'type'); M.exWfw.start(); }""")
    await page.wait_for_function("() => (M.app.current() === 'session')")
    hu, heard = Human(), None
    for _ in range(80):
        s = await page.evaluate(SCREEN)
        if s["scr"] != "session": break
        if await page.locator('[data-wf="over"]').count():
            heard = await page.inner_text('[data-wf="frame"]')
            c.ok(heard.startswith("Overheard at"), f"over: the moment says where and who ({heard[:60]})")
            c.ok(await page.locator('.wf-line').count() == 0, "over: the line's text is never shown")
            await page.screenshot(path=str(OUT / "wfw2-over-hear-phone.png"))
            await page.wait_for_selector('[data-wf="over"] [data-act="next"]:not([disabled])', timeout=15000)
            await page.click('[data-wf="over"] [data-act="next"]')
            await page.wait_for_timeout(300)
            break
        if s["kind"] == "rate": await act(page, s, hu, True, tag="over"); continue
        k = await act(page, s, hu, True, tag="over")
        if k is None: await page.wait_for_timeout(200)
    c.ok(heard is not None, "over: a moment to listen came")
    o = await page.evaluate("() => M.wfw.prof(M.store.state).over")
    c.ok(o and o.get("h") and len(o["h"]) == 1, f"over: one line heard ({o})")
    # three days later: the surprise ask, after the round's first step (the first round ends here)
    await page.evaluate("() => { if (M.app.runner.running()) M.app.runner.finish(); }")
    await page.wait_for_timeout(500)
    await page.evaluate("() => window.__machiShift(3 * 86400000)")
    await page.evaluate("() => { M.ui.dialog.closeAll(); M.app.go('home'); M.exWfw.start(); }")
    await page.wait_for_function("() => (M.app.current() === 'session')")
    asked = None
    for _ in range(80):
        s = await page.evaluate(SCREEN)
        if s["scr"] != "session": break
        if await page.locator('[data-wf="over-ask"]').count():
            asked = await page.inner_text('[data-wf="frame"]')
            await page.screenshot(path=str(OUT / "wfw2-over-ask-phone.png"))
            text = await page.evaluate("() => M.exWfw._cur.text")
            await page.locator('textarea.wf-in').press_sequentially(" ".join(text.split()[:3]))
            await page.click('[data-act="check"]')
            await page.wait_for_selector('[data-wf="over-done"]')
            say = await page.inner_text('[data-wf="over-done"]')
            c.ok("without even trying" in say or "slip away" in say, f"over: a friendly result ({say[:80]!r})")
            await page.screenshot(path=str(OUT / "wfw2-over-done-phone.png"))
            await page.click('[data-wf="over-done"] [data-act="next"]')
            continue
        if s["kind"] == "rate": await act(page, s, hu, True, tag="over"); continue
        k = await act(page, s, hu, True, tag="over")
        if k is None: await page.wait_for_timeout(200)
    c.ok(asked is not None and asked.startswith("A small surprise"), f"over: the ask came days later ({(asked or '')[:60]})")
    o = await page.evaluate("() => M.wfw.prof(M.store.state).over")
    c.ok(o and len(o.get("a") or {}) == 1, f"over: scored once ({o and o.get('a')})")
    c.ok(not errors, f"over: errors {errors[:3]}")
    await ctx.close()

SCEN = {"cup": cup, "explain": explain, "welcome": welcome, "mat": mat, "audio": audio, "over": over}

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
