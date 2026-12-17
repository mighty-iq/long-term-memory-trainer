#!/usr/bin/env python3
"""Screenshots for the player's guide (guide/figs/*.png), taken from the app itself while it plays simulated players
only (never anyone's real save): fresh browser contexts, a fixed clock (2026-12-08 18:00 UTC), UTC and en-GB, the night
theme, and reduced motion so that count-ups and glows show their final state. Images are cropped, scaled and saved as
palette PNGs to keep the PDF small; raw captures go to tmp/guide-figs/ (git-ignored).
Run (after `node tools/build.mjs`):  TZ=UTC timeout 1800 tools/with-browser.sh python3 guide/figures.py [names…]
then rebuild the PDF:                TZ=UTC python3 guide/build.py"""
import asyncio, datetime, os, pathlib, sys
os.environ["TZ"] = "UTC"
from PIL import Image
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests" / "e2e"))
from ex_common import state, act  # noqa: E402  (the session driver of the browser tests)

RAW = ROOT / "tmp" / "guide-figs"
FIGS = ROOT / "guide" / "figs"
END = datetime.datetime(2026, 12, 8, 18, 0, tzinfo=datetime.timezone.utc)
PHONE = {"width": 390, "height": 844}
DESK = {"width": 1366, "height": 768}
ONLY = set(sys.argv[1:])

# A simulated player: `days` days of 10-minute sessions through the real session engine (every fourth day skipped), 90 %
# right, then the game layer brought up to date. Deterministic: fixed seeds, the page clock is fixed by the context.
SEED = r"""(o) => {
  const days = o.days, S = M.store.state, C = M.content, DAY = 86400000, T0 = o.end - days * DAY;
  S.profile.id = 'guide-figures';  // a fixed install id: the experiments' arms and every hash stay the same run to run
  M.store.flag('placement', true); S.profile.stage = 1;
  for (let d = 0; d < days; d++) {
    if (d % 4 === 3) continue;
    let now = T0 + d * DAY + 18 * 3600000; const rr = M.rng.make('guide' + d), s = M.session.create(S, C, now, M.rng.make('gs' + d), { minutes: 10, tz: 0 });
    let n = 0, ok = 0;
    for (let tr, i = 0; (tr = s.next(now)) && i < 260; i++) { const rt = 1300 + Math.floor(rr.next() * 900); now += rt + 1300;
      const res = { id: tr.id, key: tr.key, correct: rr.next() < 0.9, rtMs: rt, hint: false, ctxId: tr.ctx.id, at: now };
      const b = M.game.snapshot(tr, S); s.record(res); M.game.commit(tr, res, b); n++; if (res.correct) ok++; }
    S.sessions.push({ id: 'guide' + d, start: T0 + d * DAY + 18 * 3600000, end: now, activeMs: 600000, n: n, correct: ok, newN: 6 });
    if (M.readouts && M.readouts.afterSession) M.readouts.afterSession(S, s.id, now);  // long-gap recalls and bests, as the runner does
  }
  M.store.flag('tabs-hint', true);
  if (M.probes && M.probes.setCfg) M.probes.setCfg(S, { off: 1 }, Date.now());
  M.gameUI.markDirty(); M.gameUI.ensure(); M.store.save('seed');
  const t = M.game.totals(S); return { points: t.points, level: t.level, got: t.got, items: Object.keys(S.items).length, sessions: S.sessions.length };
}"""

# A block wrap or the calm beat after it, on the session background: a block of nine of the player's words, three of
# which come back by themselves now, the rest answered right recently; the block's points from their real gaps.
WRAP = r"""async (phase) => {
  let box = document.getElementById('gfig'); if (box) box.remove();
  box = document.createElement('div'); box.id = 'gfig'; box.className = 'session'; document.getElementById('app').style.display = 'none';
  box.style.cssText = 'background:var(--paper);display:flex;align-items:center;justify-content:center;min-height:100vh';
  document.body.appendChild(box);
  const S = M.store.state, keys = [];
  const mean = Object.keys(S.items).filter(k => k.indexOf('w:') === 0 && k.indexOf('#mean') > 0);
  mean.filter(k => M.game.organicOf(S.items[k], k)).slice(-3).forEach(k => keys.push(k));
  const log = (S.log || []).filter(e => e && e.key && e.key.indexOf('w:') === 0 && e.key.indexOf('#mean') > 0 && e.correct && e.fmt !== 'study');
  for (let i = log.length - 1; i >= 0 && keys.length < 9; i--) if (keys.indexOf(log[i].key) < 0) keys.push(log[i].key);
  let pts = 0; keys.forEach(k => { const r = S.items[k]; const s = r && r.succ && r.succ[r.succ.length - 1]; if (s) pts += M.game.gapPoints(s[1]); });
  M.store.setSettings({ experiments: false });
  M.juice.reset();
  const tiers = [3, 3, 2, 2, 2, 1, 1, 1, 1];
  keys.forEach((k, i) => M.juice.verdict({ el: null, t: { key: k, ex: 'recall', fmt: 'choice4' }, res: { correct: true, at: Date.now() }, tier: tiers[i] || 1 }));
  const sum = { scored: 10, right: 9, tiers: [1, 4, 3, 2, 0], keys, points: pts, seg: 'core', sid: 'gfig', ids: ['gfig-' + phase, 'gfig-2'] };
  window.__wrapP = M.juice.blockEnd(box, sum);
  await new Promise(r => setTimeout(r, phase === 'calm' ? M.juice.params.WRAP_MS + 800 : 1200));
  return { arm: box.querySelector('.jz-over') ? box.querySelector('.jz-over').getAttribute('data-arm') : null, points: pts, keys: keys.length };
}"""

# The session finale for a ten-minute session played now through the engine (the top of the results screen).
FIN = r"""async () => {
  let box = document.getElementById('gfig'); if (box) box.remove();
  box = document.createElement('div'); box.id = 'gfig'; document.getElementById('app').style.display = 'none';
  box.style.cssText = 'background:var(--paper);padding:14px 12px;max-width:640px;margin:0 auto;min-height:100vh';
  document.body.appendChild(box);
  const S = M.store.state, C = M.content, start = Date.now() - 600000; let now = start;
  const s = M.session.create(S, C, now, M.rng.make('guidefin'), { minutes: 10, tz: 0 }), rr = M.rng.make('guidefinr');
  for (let tr, i = 0; (tr = s.next(now)) && i < 200; i++) { now += 2500; const res = { id: tr.id, key: tr.key, correct: rr.next() < 0.93, rtMs: 1300, hint: false, ctxId: tr.ctx.id, at: Math.min(now, Date.now()) }; const b = M.game.snapshot(tr, S); s.record(res); M.game.commit(tr, res, b); }
  const el = document.createElement('div'); box.appendChild(el);
  M.juice.reset();
  const r = await M.juice.finale(el, { sids: [s.id], start, mode: 'guided', counted: true, share: function () {} });
  await new Promise(res => setTimeout(res, 400));
  return r;
}"""

def save(raw, name, crop=None, width=620, colors=192):
    """raw: PNG path; crop: (left, top, right, bottom) in raw pixels or None; scaled to `width` px and quantised."""
    im = Image.open(raw).convert("RGB")
    if crop:
        im = im.crop(crop)
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    q = im.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    FIGS.mkdir(parents=True, exist_ok=True)
    out = FIGS / (name + ".png")
    q.save(out, optimize=True)
    print("%-14s %4dx%-4d %6.1f KB" % (name, q.width, q.height, out.stat().st_size / 1024))

def want(name):
    return not ONLY or name in ONLY

async def new_page(browser, viewport):
    ctx = await browser.new_context(viewport=viewport, device_scale_factor=2, timezone_id="UTC", locale="en-GB",
                                    color_scheme="dark", reduced_motion="reduce", has_touch=viewport["width"] < 900)
    await ctx.clock.install(time=END)
    page = await ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(300000)
    await page.goto((ROOT / "index.html").as_uri())
    await page.wait_for_selector('html[data-ready="1"]', timeout=180000)
    if await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    return ctx, page, errors

async def go(page, screen):
    await page.evaluate("s => { const g = document.getElementById('gfig'); if (g) g.remove(); document.getElementById('app').style.display = ''; M.app.go(s); window.scrollTo(0, 0); }", screen)
    await page.wait_for_timeout(700)

async def shot(page, name, selector=None, full=False):
    RAW.mkdir(parents=True, exist_ok=True)
    path = RAW / (name + ".png")
    if selector:
        await page.locator(selector).first.screenshot(path=str(path))
    else:
        await page.screenshot(path=str(path), full_page=full)
    return path

async def idk_shots(page):
    """A real practice question with its I don't know button, then the calm 'Here it is' after tapping it."""
    await go(page, 'home')
    await page.evaluate("() => { M.exu.seen = function () { return true; }; M.app.runner.start({ mode: 'free', pick: 'review' }); }")
    await page.wait_for_function("() => M.app.current() === 'session'")
    for step in range(200):
        s = await state(page)
        if s.get("scr") != "session":
            break
        choice = await page.locator('.trial .choice.has-idk [data-act="idk"]:visible').count()
        scored = s.get("phase") == "trial" and not s.get("prac") and not s.get("pracEnd") and s.get("fmt") != "study"
        if scored and choice:
            await page.wait_for_timeout(500)
            a = await shot(page, "idk-ask")
            await page.click('.trial [data-act="idk"]')
            await page.wait_for_function("() => { const R = M.app.runner._R(); return R && (R.phase === 'repro' || R.phase === 'feedback'); }")
            await page.wait_for_timeout(600)
            b = await shot(page, "idk-here")
            return a, b
        await act(page, s)
        await page.wait_for_timeout(120)
    raise SystemExit("no scored choice with I don't know reached")

async def main():
    report = {}
    end_ms = int(END.timestamp() * 1000)
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        # --- a player after about six weeks: phone, night theme ---
        ctx, page, errors = await new_page(browser, PHONE)
        report["veteran"] = await page.evaluate(SEED, {"days": 40, "end": end_ms})
        print("seeded", report["veteran"])
        if want("today"):
            await go(page, 'home'); save(await shot(page, "today"), "today", width=560)
        if want("town"):
            await go(page, 'town')
            # the bottom of the town and the four numbers, above the tab bar
            await page.evaluate("""() => { const n = document.querySelector('.tv-nums'), bar = document.querySelector('nav#tabs');
              const lift = bar ? bar.getBoundingClientRect().height + 16 : 16; window.scrollTo(0, window.scrollY + n.getBoundingClientRect().bottom - innerHeight + lift); }""")
            await page.wait_for_timeout(300)
            save(await shot(page, "town"), "town", width=560)
        if want("play"):
            await go(page, 'free'); save(await shot(page, "play"), "play", width=560)
        if want("quests"):
            await go(page, 'town'); save(await shot(page, "quests", '.tv-quests'), "quests", width=560)
        if want("cards"):
            await go(page, 'town'); await go(page, 'town')  # the second visit shows the cards as revealed (no "New")
            # the intro line and the first two rows of cards
            clip = await page.evaluate("""() => { const box = document.querySelector('.tv-cards'), cards = box.querySelectorAll('.mcard');
              const b = box.getBoundingClientRect(), last = cards[Math.min(3, cards.length - 1)].getBoundingClientRect();
              return { x: b.left, y: b.top + window.scrollY, width: b.width, height: last.bottom - b.top + 4 }; }""")
            raw = RAW / "cards.png"
            await page.screenshot(path=str(raw), clip=clip, full_page=True)
            save(raw, "cards", width=560)
        if want("town-full"):  # the top of the whole town on a wide screen
            await page.set_viewport_size(DESK)
            await go(page, 'town')
            raw = await shot(page, "town-full", '.tv-town')
            im = Image.open(raw); save(raw, "town-full", crop=(0, 60, im.width, min(im.height, 1400)), width=1100)
            await page.set_viewport_size(PHONE)
        if want("idk-ask") or want("idk-here"):
            a, b = await idk_shots(page)
            save(a, "idk-ask", width=560); save(b, "idk-here", width=560)
        if want("wrap"):
            r = await page.evaluate(WRAP, "wrap"); print("wrap", r)
            save(await shot(page, "wrap"), "wrap", crop=(0, 480, 780, 1340), width=560)
            await page.evaluate("() => window.__wrapP")
        if want("calm"):
            await page.evaluate(WRAP, "calm"); save(await shot(page, "calm"), "calm", crop=(0, 480, 780, 1340), width=560)
            await page.evaluate("() => window.__wrapP")
        if want("finale"):
            report["finale"] = await page.evaluate(FIN); print("finale", report["finale"])
            raw = await shot(page, "finale", full=True)
            im = Image.open(raw); save(raw, "finale", crop=(0, 0, im.width, min(im.height, 1210)), width=600)
        report["errors"] = errors[:5]
        await ctx.close()
        # --- a player in the first week: the meters' empty state ---
        if want("meters-empty"):
            ctx, page, errors = await new_page(browser, PHONE)
            report["newcomer"] = await page.evaluate(SEED, {"days": 4, "end": end_ms})
            # memory checks on, as for any new player (the seed switches them off for the other shots); the card that says
            # how long the Japanese meters still need, under their section of the Meters page
            await page.evaluate("() => { M.probes.setCfg(M.store.state, { off: 0 }, Date.now()); M.store.save('seed'); }")
            await go(page, 'meters'); save(await shot(page, "meters-empty", '.mt-card.mt-empty'), "meters-empty", width=520)
            report["errors2"] = errors[:5]
            await ctx.close()
        # --- v2.0: a player who follows Japanese, Word for word and the Shelf (two weeks) ---
        if any(want(n) for n in V2_FIGS):
            report["districts"] = await district_figs(browser, end_ms)
        await browser.close()
    print(report)

# v2.0 figures: the simulated player of the town-and-game browser test (tests/e2e/game_districts.py, SEED: two weeks of
# Japanese, then Word for word with 16 lines met and 5 known cold, a Piece known by heart, and two starter texts on the
# Shelf, one bound), read from that file so that the guide shows the player the test checks. The install id is fixed
# first, so the hold-out picks and every hash stay the same run to run.
# heights (raw pixels at 2x) that end each session screen just below its last control
CROP_H = {"wfw-read": 578, "wfw-final": 705, "wfw-gist": 785, "wfw-spot": 890, "shelf-q": 800, "shelf-probe": 880}
V2_FIGS = ("districts", "hall", "workshop", "meters-districts", "ai", "shelf-book", "shelf-q", "shelf-probe", "wfw-read", "wfw-final", "wfw-gist", "wfw-spot")
def g2_seed():
    import re
    src = (ROOT / "tests" / "e2e" / "game_districts.py").read_text(encoding="utf-8")
    m = re.search(r'^SEED = r"""(.*?)"""', src, re.S | re.M)
    if not m:
        raise SystemExit("figures: the SEED of tests/e2e/game_districts.py was not found")
    return m.group(1)

async def district_page(browser, out):
    """A fresh window with the district player seeded (each capture gets its own, so that rounds never meet)."""
    ctx = await browser.new_context(viewport=PHONE, device_scale_factor=2, timezone_id="UTC", locale="en-GB",
                                    color_scheme="dark", reduced_motion="reduce", has_touch=False)
    await ctx.clock.install(time=END)
    page = await ctx.new_page()
    page.on("pageerror", lambda e: out.setdefault("errors", []).append(str(e)))
    page.set_default_timeout(300000)
    await page.goto((ROOT / "index.html").as_uri())
    await page.wait_for_selector('html[data-ready="1"]', timeout=180000)
    if await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    await page.evaluate("() => { M.store.state.profile.id = 'guide-figures-districts'; }")
    out["seed"] = await page.evaluate(g2_seed(), 14)
    await page.evaluate("() => { M.store.flag('tabs-hint', true); M.store.save('seed'); }")
    # the tab bar is fixed at the bottom of the window: hidden for these shots, so that it never covers a cropped page
    await page.add_style_tag(content="nav#tabs { visibility: hidden !important; }")
    return ctx, page

async def district_figs(browser, end_ms):
    import ex_wfw, ex_shelf  # the browser tests' drivers (both guard their main)
    out = {}
    ctx, page = await district_page(browser, out)
    docs = out["seed"]["docs"]
    if want("districts"):
        await go(page, 'districts')
        clip = await page.evaluate("""() => { const a = document.querySelector('.page.districts'), l = document.querySelector('.dist-list');
          const b = a.getBoundingClientRect(), e = l.getBoundingClientRect(); return { x: 0, y: b.top + scrollY, width: innerWidth, height: e.bottom - b.top + 12 }; }""")
        raw = RAW / "districts.png"; await page.screenshot(path=str(raw), clip=clip, full_page=True); save(raw, "districts", width=520)
    if want("hall") or want("workshop"):
        await go(page, 'town')
        for name, q in (("hall", "q:wfw"), ("workshop", "q:mat")):
            if want(name):
                save(await shot(page, name, 'svg[data-district="%s"]' % q), name, width=560)
    if want("meters-districts"):  # the Shelf's card: both readouts in plain words, with its start line
        await go(page, 'meters')
        save(await shot(page, "meters-districts", '.mt-card.mt-dist[data-district="mat"]'), "meters-districts", width=520)
    if want("ai"):
        await go(page, 'ai'); save(await shot(page, "ai"), "ai", crop=(0, 0, 780, 1044), width=520)
    if want("shelf-book"):
        await page.evaluate("id => { M.app.go('shelf', { view: 'book', id }); window.scrollTo(0, 0); }", docs[0])
        await page.wait_for_selector('.page.shelf[data-view="book"]'); await page.wait_for_timeout(600)
        save(await shot(page, "shelf-book"), "shelf-book", crop=(0, 0, 780, 812), width=520)
    await ctx.close()
    # a memory check of the hold-out (due today for this player), then, in another window, a question in a rotating form:
    # there the first text's trained ideas are made due (their last review moved back a month) and the checks left out
    for name in ("shelf-probe", "shelf-q"):
        if not want(name):
            continue
        ctx, page = await district_page(browser, out)
        if name == "shelf-q":
            await page.evaluate("""(id) => { const S = M.store.state, NOW = Date.now(); M.shelf.params.probesPerSession = 0;
              Object.keys(S.items).filter((k) => k.indexOf('mat/' + id + '.') === 0 && S.items[k].fsrs).forEach((k) => { S.items[k].fsrs.last = NOW - 30 * 86400000; S.items[k].fsrs.S = 4; });
              M.store.save('seed'); }""", docs[0])
        await page.evaluate("() => { M.app.go('home'); M.app.runner.start({ mode: 'free', pick: 'shelf' }); }")
        await page.wait_for_function("() => M.app.current() === 'session'")
        for _ in range(150):
            s = await page.evaluate(ex_shelf.STATE)
            if s.get("scr") != "session":
                break
            scored = s.get("phase") == "trial" and not s.get("prac") and not s.get("pracEnd") and s.get("fmt") not in ("study", None)
            if scored and s.get("form") in ("cz", "rv", "rg", "nx", "or") and bool(s.get("probe")) == (name == "shelf-probe"):
                await page.wait_for_timeout(500); save(await shot(page, name), name, crop=(0, 0, 780, CROP_H[name]), width=520); out[name] = s.get("form"); break
            await ex_shelf.act(page)
            await page.wait_for_timeout(150)
        await ctx.close()
    if any(want(n) for n in ("wfw-read", "wfw-final", "wfw-gist", "wfw-spot")):
        ctx, page = await district_page(browser, out)
        # this player's light day would bring a Quick lines block: ask the round for passages instead, finish the
        # Pieces so that the round opens with ordinary lines in their scenes, and leave Overheard lines out of this round
        # (their listening moment is not driven here, and it would stall the walk before Spot the original)
        await page.evaluate("""() => { const S = M.store.state, w = M.wfw.prof(S), NOW = Date.now();
          M.wfw.index(M.content).pieces.forEach((p) => { w.pieces[p.id] = Object.assign({ at: NOW - 5 * 86400000 }, w.pieces[p.id] || {}, { done: (w.pieces[p.id] && w.pieces[p.id].done) || NOW - 86400000 }); });
          M.wfwSeg.params.forcePart = 'passages'; if (M.wfwOver) M.wfwOver.params.minLines = 9999; M.app.go('home'); M.app.runner.start({ mode: 'free', pick: 'wfw' }); }""")
        await page.wait_for_function("() => M.app.current() === 'session'")
        hu, got, typed_wrong = ex_wfw.Human(), set(), False
        want_all = {n for n in ("wfw-read", "wfw-final", "wfw-gist", "wfw-spot") if want(n)}
        for _ in range(120):
            s = await page.evaluate(ex_wfw.SCREEN)
            if s.get("scr") != "session" or got >= want_all:
                break
            cur = s.get("cur") or {}
            real = not cur.get("practice") and "PRACTICE" not in (s.get("text") or "")
            name = None
            if real and s.get("ex") == "wfw" and s["kind"] == "read" and "said this" in (s.get("text") or ""): name = "wfw-read"
            elif real and s.get("ex") == "wfw" and s["kind"] == "final" and typed_wrong: name = "wfw-final"
            elif real and s["kind"] == "gist": name = "wfw-gist"
            elif s.get("ex") == "wfw-spot" and s["kind"] == "spot" and not (s.get("spot") or {}).get("practice") and "PRACTICE" not in (s.get("text") or "").upper(): name = "wfw-spot"
            if name and name in want_all and name not in got:
                await page.wait_for_timeout(600); save(await shot(page, name), name, crop=(0, 0, 780, CROP_H[name]), width=520); got.add(name)
            right = not (real and s.get("ex") == "wfw" and s["kind"] in ("type", "letters", "tiles") and not typed_wrong)
            if not right: typed_wrong = True
            k = await ex_wfw.act(page, s, hu, right)
            if k is None:
                await page.wait_for_timeout(800)
            await page.wait_for_timeout(150)
        out["wfw"] = sorted(got)
        await ctx.close()
    return out

asyncio.run(main())
