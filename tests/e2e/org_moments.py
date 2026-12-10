"""Moments in the browser: the first note card explains once; a note is saved (Japanese typed with an IME-safe Enter), skipping
leaves nothing; the Home panel shows today's moment and the counts; replays give the day and part of the day first and the
note only after "Show my note", then the rating; a check pairs a held-out moment with a replayed one; the Moments screen
lists notes with their state and deletes with a two-step confirmation; exports never carry the text (backup without the
switch, pool always) and do with the switch on (backup only); trials never carry the text. Layouts fit 390x844, 360x640,
640x360 and 1366x768, light and dark. Run: tools/with-browser.sh python3 tests/e2e/org_moments.py [desktop|phone|narrow|sideways ...]"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from org_common import open_app, setup, start, trial, fits, overflow, wait_trial, small_targets

RUNS = [("narrow", "light"), ("phone", "dark"), ("sideways", "dark"), ("desktop", "light")]
SECRET = "駅で ユキに 会った"

OLD = """() => { const st = M.store.state, now = Date.now(), DAY = 86400000, tz = new Date().getTimezoneOffset();
  for (let i = 0; i < 6; i++) M.moments.add(st, 'older moment ' + i, now - (30 - i) * DAY, tz);
  // replays done on the non-held ones so a check can pair them
  M.moments.list(st).filter(m => !m.held && m.text.indexOf('older') === 0).forEach(m => { M.moments.noteReplay(st, m.id, 2, m.at + DAY); M.moments.noteReplay(st, m.id, 2, m.at + 4 * DAY); });
  M.store.save('t'); return M.moments.list(st).map(m => [m.id, m.held, m.reps.length]); }"""

async def run(b, c, vp, scheme):
    tag = f"{vp}/{scheme}"
    ctx, page, errors = await open_app(b, vp=vp, scheme=scheme)
    await setup(page, words=60, stage=1)
    # the closer, picked in Free play: first card, then a note
    await start(page, mode="free", pick="moment-note")
    s = await wait_trial(page)
    c.ok(s["ex"] == "moment" and s["step"] == "note", f"{tag}: the note step ({s})")
    c.ok("One note in three is kept back" in await page.locator('.trial').text_content(), f"{tag}: the first note explains replays and the baseline")
    c.ok(await fits(page), f"{tag}: the note fits {await overflow(page)}")
    c.ok(not await small_targets(page), f"{tag}: note controls ≥ 44 px {await small_targets(page)}")
    await page.screenshot(path=str(OUT / f"org-moment-{vp}-{scheme}-note.png"))
    await page.fill('.mo-input', SECRET)
    await page.press('.mo-input', 'Enter')
    await page.wait_for_function("() => M.app.current() === 'results'")
    lst = await page.evaluate("() => M.moments.list(M.store.state).map(m => m.text)")
    c.ok(lst == [SECRET], f"{tag}: the note is saved ({lst})")
    log = await page.evaluate("() => JSON.stringify(M.store.state.log.filter(e => e.seg === 'moment-note'))")
    c.ok(SECRET not in log and "会った" not in log, f"{tag}: the log never holds the text")
    # Home panel (v1.1: Today shows at most three cards, and a card with something to do comes before one that only
    # reports, so a noted moment may yield its place; the panel itself is checked through the panel API)
    await page.evaluate("() => M.app.go('home')")
    n = await page.locator('.today .home-panels > .hpanel').count()
    c.ok(n <= 3, f"{tag}: Today shows at most three cards ({n})")
    pt = await page.evaluate("() => { const s = M.app.home.renderPanels(M.app.home.ctx(), { only: ['moments'] }); return s ? s.textContent : ''; }")
    c.ok("noted" in pt and "1 moment" in pt, f"{tag}: the Home panel shows today's moment and the count ({pt})")
    # not offered again today; a skip records nothing
    c.ok(not await page.evaluate("() => M.moments.wantNote(M.store.state, Date.now(), new Date().getTimezoneOffset())"), f"{tag}: one note a day")
    # older moments: replays and a check
    await page.evaluate(OLD)
    await start(page, mode="free", pick="moment-replay")
    steps = []
    for k in range(5):
        s = await wait_trial(page)
        if s.get("scr") != "session":
            break
        t = await page.evaluate("() => { const t = M.app.runner._R().trial; return { step: t.step, keys: Object.keys(t), mid: t.mid }; }")
        steps.append(t["step"])
        c.ok("text" not in t["keys"], f"{tag}: the trial never carries the note's text")
        c.ok(await page.locator('.mo-note').count() == 0 and await page.locator('[data-rate]').count() == 0, f"{tag}: recall comes before the note")
        c.ok(await fits(page), f"{tag}: the recall cue fits {await overflow(page)}")
        if k == 0:
            await page.screenshot(path=str(OUT / f"org-moment-{vp}-{scheme}-cue.png"))
        await page.click('[data-act="mo-show"]')
        await page.wait_for_selector('[data-rate="2"]')
        c.ok(await fits(page), f"{tag}: the note and the rating fit {await overflow(page)}")
        c.ok(not await small_targets(page), f"{tag}: rating controls ≥ 44 px {await small_targets(page)}")
        await page.click('[data-rate="%d"]' % (k % 4))
    c.ok(steps[:2] == ["check", "check"] and "replay" in steps, f"{tag}: a held-out/replayed check pair, then replays ({steps})")
    cnt = await page.evaluate("() => M.moments.counts(M.store.state, Date.now(), new Date().getTimezoneOffset())")
    c.ok(cnt["checks"]["held"]["n"] == 1 and cnt["checks"]["rep"]["n"] == 1, f"{tag}: the check is stored for both kinds ({cnt['checks']})")
    # exports
    ex = await page.evaluate("""() => { const st = M.store.state, f = (kind, on) => { M.store.setSettings({ momentsInBackup: on }); const o = M.save.applyFilters(M.storeSchema.exportable(st), kind); return JSON.stringify(o); };
      const r = { b0: f('backup', false), b1: f('backup', true), p1: f('pool', true) }; M.store.setSettings({ momentsInBackup: false }); return { b0: r.b0.includes('older moment') || r.b0.includes('ユキに'), b1: r.b1.includes('older moment'), p1: r.p1.includes('older moment') || r.p1.includes('ユキに') }; }""")
    c.ok(ex == {"b0": False, "b1": True, "p1": False}, f"{tag}: text out of backups unless switched on, never in pools ({ex})")
    # the screen: list and a two-step delete
    await page.evaluate("() => M.app.go('moments')")
    await page.wait_for_selector('.mo-li')
    n0 = await page.locator('.mo-li').count()
    c.ok(n0 == 7, f"{tag}: the screen lists every note ({n0})")
    c.ok(await page.locator('.mo-li >> text=Not replayed, kept for comparison').count() >= 2, f"{tag}: held-out notes are marked")
    await page.screenshot(path=str(OUT / f"org-moment-{vp}-{scheme}-screen.png"), full_page=True)
    await page.click('.mo-li >> nth=0 >> [data-act="mo-del"]')
    c.ok(await page.locator('.mo-li').count() == n0, f"{tag}: the first tap only asks")
    await page.click('[data-act="mo-del-yes"]')
    c.ok(await page.locator('.mo-li').count() == n0 - 1, f"{tag}: deleted after the confirmation")
    left = await page.evaluate("() => JSON.stringify(M.store.state.game)")
    c.ok(SECRET not in left, f"{tag}: the deleted note's text is gone from the store")
    c.ok(not errors, f"{tag}: no console errors {errors[:3]}")
    await ctx.close()

async def main(vps):
    c = Checks("org_moments")
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vp, scheme in RUNS:
            if vps and vp not in vps:
                continue
            await run(b, c, vp, scheme)
        await b.close()
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main(sys.argv[1:])))
