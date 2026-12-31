"""Word for word around its rounds (PLAN-v2.1 §7, §8; s21): the page "Your fields", the card on Play, Today's row, Districts
and the Recital Hall, the results after a round with the share card and the invitation (once each).
Saves come from tests/sim/rehearsal-seed.mjs (a simulated player's 25 days through the real engine).
Run: timeout 1500 tools/with-browser.sh python3 tests/e2e/wfw_shell.py [fields play today kept safe results]"""
import asyncio, json, re, subprocess, sys
from playwright.async_api import async_playwright
from lib import OUT, ROOT, VIEWPORTS, save_json
from org_common import SHIFT
import ex_wfw as WFW

FAILS, N = [], [0]
def check(ok, msg):
    N[0] += 1
    if not ok: FAILS.append(msg)
    print(("ok   " if ok else "FAIL ") + msg, flush=True)

AXE = ROOT / "tmp/axe/node_modules/axe-core/axe.min.js"
READY = "() => document.documentElement.getAttribute('data-ready') === '1'"
LOOK = "() => ({ over: document.documentElement.scrollWidth - innerWidth, small: Array.from(document.querySelectorAll('#screen button, #screen a.btn, #screen a.tap-link, #screen summary')).filter(e => e.offsetParent).filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5; }).map(e => e.textContent.slice(0, 30)), named: Array.from(document.querySelectorAll('#screen button')).filter(e => !(e.getAttribute('aria-label') || e.textContent).trim()).length })"

async def open_app(b, vp="phone", theme="night", seed=None):
    ctx = await b.new_context(viewport=VIEWPORTS[vp], has_touch=vp != "desktop", color_scheme="dark" if theme == "night" else "light")
    await ctx.add_init_script(SHIFT)
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" and "CORS" not in m.text and "ERR_FAILED" not in m.text else None)  # axe reads the style sheets
    pg.set_default_timeout(60000)
    await pg.goto((ROOT / "index.html").as_uri(), timeout=120000)
    await pg.wait_for_function(READY, timeout=120000)
    await pg.evaluate("t => M.store.setSettings({ theme: t })", theme)
    if await pg.locator('#welcome-go').count(): await pg.click('#welcome-go')
    if seed:
        await pg.evaluate("""d => { const s = M.store.state; Object.assign(s.items, d.items); s.log.push(...d.log); s.sessions.push(...d.sessions); s.profile.wfw = d.wfw;
          M.track.setFollow(s, 'wfw', true, Date.now()); M.store.save('seed'); }""", seed)
    return ctx, pg, errs

def make_seed(days, *more):
    return json.loads(subprocess.run(["node", str(ROOT / "tests/sim/rehearsal-seed.mjs"), str(days), *more], capture_output=True, text=True, check=True).stdout)

async def go(pg, name):
    await pg.evaluate("n => M.app.go(n)", name); await pg.wait_for_timeout(250)

async def axe(pg, where):
    if not AXE.exists(): return check(False, "axe-core is missing in tmp/axe")
    await pg.evaluate(AXE.read_text(encoding="utf-8"))
    v = await pg.evaluate("async () => (await axe.run('#app', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map(x => x.id + ': ' + x.nodes.slice(0, 2).map(n => n.html.slice(0, 90)).join(' | '))")
    check(not v, f"{where}: axe clean ({v})")

SET = "() => { const s = M.wfw.setOf(M.store.state); return { en: s.fields.en, ja: s.fields.ja, by: s.by, cards: s.cards, langs: s.langs, way: M.exWfw.pref('en'), asked: s.asked }; }"

async def fields(b, seed):
    # a player who never opened Word for word: looking changes nothing in the save
    ctx, pg, errs = await open_app(b)
    before = await pg.evaluate("() => JSON.stringify([M.store.state.profile, M.store.state.items])")
    await go(pg, "fields"); await go(pg, "free")
    check(await pg.evaluate("() => JSON.stringify([M.store.state.profile, M.store.state.items])") == before, "looking at Your fields and Play changes nothing in the save")
    await go(pg, "fields")
    check(await pg.get_attribute('.fld-any', 'aria-pressed') == "true" and await pg.locator('.fld-cards >> nth=0 >> .fld-card').count() == 13, "a new player: thirteen fields, Surprise me is on")
    check("met" not in (await pg.inner_text('.fld-card[data-field="law"]')).split("\n")[-1], "nothing met: nothing said about it")
    check(await pg.locator('[data-name="langs"]').count() == 0 and not await pg.evaluate("() => document.querySelector('.fld-ja').open"), "no Japanese yet: its packs stay folded, no language switch")
    # tap: at once, no Save button
    await pg.click('.fld-card[data-field="law"]'); await pg.click('.fld-card[data-field="sea"]')
    s = await pg.evaluate(SET)
    check(s["en"] == ["law", "sea"] and s["asked"]["fields"] == 1, f"two taps pick two fields at once ({s})")
    check(await pg.get_attribute('.fld-any', 'aria-pressed') == "false" and "2 fields" in await pg.inner_text('.fld-msg'), "the page says how many fields are in")
    shown = await pg.evaluate("() => [getComputedStyle(document.querySelector('.fld-card[data-field=law] .fld-tick'), '::after').content, getComputedStyle(document.querySelector('.fld-card[data-field=med] .fld-tick'), '::after').content]")
    check(shown[0] != "none" and shown[1] == "none", f"a picked field has a tick, not only a colour ({shown})")
    await pg.click('.fld-card[data-field="law"]')
    check((await pg.evaluate(SET))["en"] == ["sea"], "a second tap drops it")
    await pg.click('.fld-any'); check((await pg.evaluate(SET))["en"] == [], "Surprise me is every field")
    # keyboard: space on a card, arrows in the choices
    await pg.focus('.fld-card[data-field="med"]'); await pg.keyboard.press("Space")
    check((await pg.evaluate(SET))["en"] == ["med"] and await pg.evaluate("() => document.activeElement.dataset.field") == "med", "the space bar picks a field and the focus stays")
    await pg.focus('[data-name="by-en"] [data-v="read"]'); await pg.keyboard.press("ArrowRight")
    s = await pg.evaluate(SET); check(s["by"]["en"] == "heard" and s["asked"]["sound"] == 1, f"arrow keys choose how lines come ({s['by']})")
    await pg.click('[data-name="way-en"] [data-v="type"]'); await pg.click('[data-name="cards"] [data-v="auto"]')
    s = await pg.evaluate(SET); check(s["way"] == "type" and s["cards"] == "auto", f"the way of answering and the cards take effect at once ({s['way']}, {s['cards']})")
    names = await pg.evaluate("() => Array.from(document.querySelectorAll('.fld-card')).map(e => [e.getAttribute('aria-label'), (document.getElementById(e.getAttribute('aria-describedby')) || {}).textContent || ''])")
    check(len(names) >= 18 and all(n and len(d) > 20 for n, d in names), f"every card has a name and a description for a screen reader ({len(names)})")
    # a Japanese pack brings the language with it; dropping it takes it away again
    await pg.click('.fld-ja summary'); await pg.click('.fld-card[data-field="jtrip"]')
    s = await pg.evaluate(SET); check(s["ja"] == ["jtrip"] and s["langs"]["ja"] is True and await pg.locator('[data-name="langs"]').count() == 1 and await pg.locator('[data-name="way-ja"]').count() == 1, f"a Japanese pack brings Japanese lines and their settings ({s})")
    await pg.click('[data-name="langs"] [data-lang="en"]'); check((await pg.evaluate(SET))["langs"]["en"] is False, "English can rest while Japanese is on")
    await pg.click('[data-name="langs"] [data-lang="ja"]'); check((await pg.evaluate(SET))["langs"]["ja"] is True and "stays on" in await pg.inner_text('.fld-msg'), "the last language stays on and the page says so")
    await pg.click('[data-name="langs"] [data-lang="en"]'); await pg.click('.fld-card[data-field="jtrip"]')
    s = await pg.evaluate(SET); check(s["langs"] == {"en": True, "ja": False} and s["ja"] == [], f"the last pack dropped takes Japanese away again ({s['langs']})")
    await pg.reload(); await pg.wait_for_function(READY, timeout=120000)
    check((await pg.evaluate(SET))["en"] == ["med"], "the choice is there after a reload")
    check(not errs, f"fields: no page errors ({errs[:3]})"); await ctx.close()
    # with weeks of lines, at four sizes, night and day
    for theme in ("night", "day"):
        ctx, pg, errs = await open_app(b, "phone", theme, seed)
        await pg.evaluate("""() => { const ix = M.wfw.index(M.content); M.content.wfwHard = Object.assign(M.content.wfwHard || { hard: {}, byHeart: {} }, { field: { law: { hidden: 120, restored: 47 }, med: { hidden: 8, restored: 3 } } });
          ix.packs.law.lines.forEach(p => { M.store.state.items[p.id + '#vb'] = M.store.state.items[p.id + '#vb'] || Object.assign({}, Object.values(M.store.state.items).find(r => r.st)); }); }""")
        await go(pg, "free"); await pg.click('[data-pick="wfw:fields"]')
        check(await pg.evaluate("() => M.app.current()") == "fields", f"{theme}: Play opens Your fields")
        law, med = await pg.inner_text('.fld-card[data-field="law"]'), await pg.inner_text('.fld-card[data-field="med"]')
        check("about 4 of 10 hidden words" in law and "3 of 8 hidden words" in med, f"{theme}: the guess figure in words ({med[-60:]!r})")
        check(re.search(r"\d+ met, \d+ known cold", law) is not None and re.search(r"You have met every line here that fits you now\. Try .+ next\.", law) is not None, f"{theme}: a used-up field says so and names the next ({law[-120:]!r})")
        for vp, size in VIEWPORTS.items():
            await pg.set_viewport_size(size); await go(pg, "fields")
            f = await pg.evaluate(LOOK); check(f["over"] <= 0 and not f["small"] and not f["named"], f"{theme} {vp}: nothing sticks out, every target 44 px ({f})")
            await pg.screenshot(path=str(OUT / f"wfw-fields-{vp}-{theme}.png"), full_page=True)
        await pg.set_viewport_size(VIEWPORTS["phone"]); await axe(pg, f"{theme} Your fields")
        await go(pg, "free"); await pg.click('[data-pick="wfw:fields"]'); await pg.go_back(); await pg.wait_for_timeout(300)
        check(await pg.evaluate("() => M.app.current()") == "free", f"{theme}: Back goes to Play")
        check(not errs, f"{theme} fields: no page errors ({errs[:3]})"); await ctx.close()

RUN = "() => { const r = M.app.runner, o = window.__started; return o; }"
SPY = "() => { window.__started = null; const s = M.app.runner.start; M.app.runner.start = o => { window.__started = o; }; window.__unspy = () => { M.app.runner.start = s; }; }"

async def play(b, seed):
    ctx, pg, errs = await open_app(b)
    await go(pg, "free")
    btn = await pg.evaluate("() => Array.from(document.querySelectorAll('[data-card=wfw] button')).map(e => e.textContent)")
    check(btn == ["Start"], f"never been there: one button ({btn})")
    await pg.evaluate(SPY); await pg.click('[data-pick="wfw"]')
    s = await pg.evaluate("() => window.__started"); check(s and s["pick"] == "wfw" and s["minutes"] == 5 and not s.get("part"), f"it goes straight into the first rehearsal ({s})")
    await go(pg, "home"); await pg.evaluate("() => { window.__started = null; }"); await pg.click('[data-act="door-wfw"]')
    s = await pg.evaluate("() => window.__started"); check(s and s["minutes"] == 5, f"so does the door on Today ({s})")
    check(not errs, f"play, new: no page errors ({errs[:3]})"); await ctx.close()
    for theme in ("night", "day"):
        ctx, pg, errs = await open_app(b, "phone", theme, seed)
        await go(pg, "free"); card = pg.locator('[data-card="wfw"]')
        rows = await card.evaluate("e => Array.from(e.querySelectorAll('.wfp-rows li')).map(x => x.dataset.part)"); parts = await card.evaluate("e => Array.from(e.querySelectorAll('.free-parts li')).map(x => x.dataset.part)")
        check(rows == ["rehearsal", "long", "hear", "fields"] and parts == ["pieces", "quick", "spot"], f"{theme}: the rounds, then what comes inside them ({rows}, {parts})")
        t = await card.inner_text(); check(not re.search(r"\bdue\b.*\d|\d+ (lines? )?(are |is )?due|streak|station", t), f"{theme}: no due counts ({t[:90]!r})")
        await pg.evaluate(SPY)
        for pick, part, minutes in (("wfw", "rehearsal", 8), ("wfw:long", "long", 14), ("wfw:hear", "hear", 8)):
            await pg.evaluate("() => { window.__started = null; }"); await pg.click(f'[data-pick="{pick}"]'); await pg.wait_for_timeout(150)
            d = pg.locator('.round-intro button:has-text("Start")')
            if await d.count(): await d.click()
            s = await pg.evaluate("() => window.__started"); check(s and s.get("part") == part and s["minutes"] == minutes, f"{theme}: {pick} starts {part} for {minutes} minutes ({s})")
        await pg.click('[data-pick="wfw:pieces"]'); await pg.wait_for_timeout(200)
        n = await pg.locator('.pieces-sheet li').count(); await pg.screenshot(path=str(OUT / f"wfw-pieces-{theme}.png"))
        b2 = pg.locator('.pieces-sheet button[data-piece]:not([disabled])').last; pid = await b2.get_attribute("data-piece"); await b2.click()
        check(n >= 10 and await pg.evaluate("i => M.store.state.profile.wfw.pieces[i].mine > 0", pid), f"{theme}: a Piece of one's own choice ({n} Pieces, {pid})")
        for vp, size in VIEWPORTS.items():
            await pg.set_viewport_size(size); await go(pg, "free")
            f = await pg.evaluate(LOOK); check(f["over"] <= 0 and not f["small"], f"{theme} {vp}: Play fits its width ({f})")
            await card.screenshot(path=str(OUT / f"wfw-play-{vp}-{theme}.png"))
        await pg.set_viewport_size(VIEWPORTS["phone"]); await axe(pg, f"{theme} Play")
        check(not errs, f"{theme} play: no page errors ({errs[:3]})"); await ctx.close()

async def today(b, seed):
    ctx, pg, errs = await open_app(b, "phone", "night", seed)
    async def row(): await go(pg, "home"); return await pg.inner_text('[data-act="next-wfw"] .today-next-t span')
    check(await row() == "The line you took along is first.", f"a pocket line is named first ({await row()!r})")
    await pg.evaluate("() => { M.store.state.profile.wfw.pocket = null; }")
    t = await row(); check(re.fullmatch(r"A line about “.+” is due\.", t) is not None, f"else the line that waits, by its topic ({t!r})")
    await pg.evaluate("() => { const s = M.store.state; for (const k in s.items) if (k.slice(-3) === '#vb') s.items[k].due = Date.now() + 9 * 86400000; }")
    check(await row() == "A new line is waiting.", f"else a new line ({await row()!r})")
    # the line of the week: no row until the rounds deal it; taken with one tap; its card once it came back overnight
    await go(pg, "free"); check(await pg.locator('[data-part="week"]').count() == (1 if await pg.evaluate("() => !!M.wfwRound.weekLine") else 0), "the line of the week shows only when the rounds deal it")
    await pg.evaluate("() => { M.wfwRound.weekLine = true; const x = M.wfwWeek.of(M.store.state, M.content, Date.now()); delete M.store.state.items[x.id + '#vb']; }"); await go(pg, "free")
    await pg.click('[data-pick="wfw:week"]'); await pg.wait_for_timeout(200)
    check("It opens your next rehearsal" in await pg.inner_text('[data-part="week"]') and await pg.evaluate("() => M.wfwWeek.wanted(M.store.state) === M.wfwWeek.of(M.store.state, M.content, Date.now()).id"), "one tap takes the line of the week")
    await pg.evaluate("() => { const x = M.wfwWeek.of(M.store.state, M.content, Date.now()); M.store.state.items[x.id + '#vb'] = { first: Date.now(), st: 3, best: 3, h: [], lastExp: Date.now() }; }"); await go(pg, "free")
    await pg.screenshot(path=str(OUT / "wfw-week.png"), full_page=True)
    check("overnight" in await pg.inner_text('[data-part="week"]') and await pg.locator('[data-act="share-week-line"]').count() == 1, "it says how far it came and has its card")
    f = await pg.evaluate(LOOK); check(f["over"] <= 0, f"the row fits ({f['over']})")
    check(not errs, f"today: no page errors ({errs[:3]})"); await ctx.close()

async def kept(b, seed):
    for theme in ("night", "day"):
        ctx, pg, errs = await open_app(b, "phone", theme, seed)
        want = await pg.evaluate("() => ({ t: M.wfw.totals(M.store.state), b: M.wfw.bests(M.store.state) })")
        await go(pg, "districts"); c = await pg.inner_text('.dist-card[data-track="wfw"]')
        check(f"{want['t']['words']} words told back exactly on a later day" in c, f"{theme}: Districts leads with the words told back ({want['t']['words']})")
        got = await pg.evaluate("() => Object.fromEntries(Array.from(document.querySelectorAll('.dist-card .hall-bests tr')).map(r => [r.dataset.code, parseInt(r.querySelector('td').textContent, 10)]))")
        check(got == {k: v for k, v in want["b"].items() if v and k not in ("minute", "five")} and "week" in got, f"{theme}: the bests are the engine's ({got})")
        await pg.click('.dist-fields summary'); await pg.wait_for_timeout(100)
        for vp, size in VIEWPORTS.items():
            await pg.set_viewport_size(size); f = await pg.evaluate(LOOK); check(f["over"] <= 0 and not f["small"], f"{theme} {vp}: Districts fits its width ({f})")
            await pg.screenshot(path=str(OUT / f"wfw-districts-{vp}-{theme}.png"), full_page=True)
        await pg.set_viewport_size(VIEWPORTS["phone"]); await axe(pg, f"{theme} Districts")
        await go(pg, "town"); await pg.click('svg[data-district="q:wfw"]'); await pg.wait_for_timeout(300)
        w = await pg.evaluate("() => Array.from(document.querySelectorAll('.quarter-sheet .hall-fields li')).map(e => [e.dataset.field, e.querySelectorAll('i').length, e.querySelectorAll('i.on').length])")
        f = await pg.evaluate("() => M.wfw.fieldsOf(M.store.state, 'en').filter(x => x.met).map(x => [x.id, x.met, x.known])")
        check(w == f and sum(x[2] for x in w) > 3, f"{theme}: the hall shows each field with its known-cold lines lit ({w[:4]})")
        await pg.screenshot(path=str(OUT / f"wfw-hall-{theme}.png"))
        check(not errs, f"{theme} kept: no page errors ({errs[:3]})"); await ctx.close()

RES = """() => { const s = document.querySelector('.results'), k = Array.from(s.children), box = s.querySelector('[data-res=wfw]'), best = s.querySelector('.hall-best');
  return { head: s.querySelector('.res-head').textContent, box: k.indexOf(box), fin: k.indexOf(s.querySelector('.res-finale')), best: best && best.dataset.best, bestAt: k.indexOf(best), text: best ? best.innerText : '',
    inv: Array.from(document.querySelectorAll('.invite')).map(e => e.textContent), more: M.wfwRound.last() && M.wfwRound.last().events }; }"""

async def results(b):
    """The first rehearsal, then the next days: the round's own box leads; a new best overnight offers its card; the first
    line back overnight carries the invitation, once."""
    ctx, pg, errs = await open_app(b)
    invites = []
    for day, away in enumerate((0, 1, 1, 3)):
        if away: await pg.evaluate("ms => window.__machiShift(ms)", away * 86400000)
        await go(pg, "home")
        await pg.evaluate("() => M.app.round('wfw')"); await pg.wait_for_timeout(200)
        d = pg.locator('.round-intro button:has-text("Start")')
        if await d.count(): await d.click()
        await pg.wait_for_function("() => M.app.current() === 'session'"); hu = WFW.Human()
        for _ in range(400):
            sc = await pg.evaluate(WFW.SCREEN)
            if sc["scr"] != "session": break
            t0 = hu.ms; k = await WFW.act(pg, sc, hu, True)
            if k is None: await pg.wait_for_timeout(150)
            await pg.evaluate("ms => { const R = M.app.runner && M.app.runner._R(); if (R) R.clock.add(ms); window.__machiShift(ms); }", int(hu.ms - t0))
        await pg.wait_for_function("() => M.app.current() === 'results'"); await pg.wait_for_timeout(500)
        r = await pg.evaluate(RES); r["more"] = [(e["kind"], e.get("code"), e.get("words")) for e in r["more"] or []]
        await pg.screenshot(path=str(OUT / f"wfw-results-{day}.png"), full_page=True); save_json(f"wfw-results-{day}.json", r)
        check(0 < r["box"] <= 3 and (r["fin"] < 0 or r["box"] < r["fin"]), f"day {day}: the round's lines lead the results ({r['head']!r}, place {r['box']})")
        new = [e for e in r["more"] if e[0] in ("first", "best") and e[1] in ("over", "three", "week")]
        check(bool(r["best"]) == bool(new) and (not new or r["bestAt"] == r["box"] + 1), f"day {day}: a new best overnight or longer has its card, right after them ({r['best']}, {r['more']})")
        if new:
            t = await pg.evaluate("b => M.share.text('line-best', M.app.hall.newBest(b))", {"run": {"eng": [await pg.evaluate("() => M.wfwRound.last().sid")]}})
            txt = await pg.evaluate("() => M.wfwRound.last().trips.map(x => M.wfw.passage(M.content, x.pid).text)")
            check("https://discord.gg/chmr" in t and "word for word" in t and not any(x in t for x in txt), f"day {day}: the card has words, distance, field and topic, never the line ({t!r})")
            check(await pg.locator('.hall-best [data-act="share-line-best"]').count() == 1, f"day {day}: one tap copies it")
        invites += [x for x in r["inv"] if "overnight" in x or "after a week" in x]
        check(len(r["inv"]) <= 1, f"day {day}: one invitation at most ({r['inv']})")
        if day == 1:
            for vp, size in VIEWPORTS.items():
                await pg.set_viewport_size(size); f = await pg.evaluate("() => document.documentElement.scrollWidth - innerWidth"); check(f <= 0, f"{vp}: the results fit their width ({f})")
                await pg.screenshot(path=str(OUT / f"wfw-results-{vp}.png"))
            await pg.set_viewport_size(VIEWPORTS["phone"]); await axe(pg, "results")
    check(len([x for x in invites if "overnight" in x]) == 1, f"the first line back overnight carries the invitation, once ({invites})")
    # a line that comes back after a week for the first time carries it too, once
    two = await pg.evaluate("""() => { const L = M.wfwRound.last, mk = () => { const el = document.createElement('div'); M.wfwRound.last = () => ({ sid: 'x', trips: [], events: [{ kind: 'first', code: 'week', words: 12, field: 'law', topic: 'a lease' }] });
      M.app.hall.arrange(el, null, { mode: 'free', segs: [], run: { eng: ['x'] } }); return (el.querySelector('.invite') || {}).textContent || ''; }; const a = mk(), b = mk(); M.wfwRound.last = L; return [a, b]; }""")
    check("after a week" in two[0] and two[1] == "", f"the first line back after a week carries it once ({two})")
    check(not errs, f"results: no page errors ({errs[:3]})"); await ctx.close()

async def safe(b):
    """An installed app on a phone without buttons (insets of 47 and 34 px): a session page does not scroll."""
    for vp in ("phone", "narrow", "sideways"):
        for ins in ({"top": 47, "bottom": 34}, {}):
            ctx, pg, errs = await open_app(b, vp); c = await ctx.new_cdp_session(pg)
            await c.send("Emulation.setSafeAreaInsetsOverride", {"insets": ins})
            await pg.evaluate("() => M.app.runner.start({ mode: 'guided', minutes: 5 })"); await pg.wait_for_timeout(1200)
            over = await pg.evaluate("() => document.documentElement.scrollHeight - innerHeight"); check(over <= 0, f"{vp} {ins or 'no insets'}: a session page does not scroll ({over})")
            await ctx.close()

async def main():
    want = [a for a in sys.argv[1:]] or ["fields", "play", "today", "kept", "safe", "results"]
    seed = make_seed(25) if set(want) - {"results", "safe"} else None
    async with async_playwright() as p:
        b = await p.chromium.launch()
        if "fields" in want: await fields(b, seed)
        if "play" in want: await play(b, seed)
        if "today" in want: await today(b, seed)
        if "kept" in want: await kept(b, seed)
        if "safe" in want: await safe(b)
        if "results" in want: await results(b)
        await b.close()
    print(f"\nwfw_shell {' '.join(want)}: {N[0] - len(FAILS)} ok, {len(FAILS)} failed"); [print("  FAIL", f) for f in FAILS]
    return 1 if FAILS else 0

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
