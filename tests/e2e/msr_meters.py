"""Meters, pooling, Home panel and Settings in the browser: a player with sessions, finished probe runs (baseline and one
burst) and logged answers sees readings on the Meters page at 390x844, 640x360 and 1366x768 (light and dark) with no
sideways overflow; the Home panel shows three readings; Settings has the Memory checks switch (it stops due checks);
the pooling export saves a file holding no private fields; the Pool page merges pasted exports with the player's own.
Run: tools/with-browser.sh python3 tests/e2e/msr_meters.py"""
import asyncio, sys, json
from playwright.async_api import async_playwright
from msr_common import open_app, setup, save, OUT

FAILS, LOG = [], []
def check(cond, msg):
    LOG.append(("ok " if cond else "FAIL ") + msg)
    if not cond:
        FAILS.append(msg)

HISTORY = r"""() => {
  const st = M.store.state, now = Date.now(), DAY = 86400000, tz = new Date().getTimezoneOffset();
  st.sessions.length = 0;
  for (let d = 0; d < 40; d++) st.sessions.push({ id: 'h' + d, start: now - (40 - d) * DAY, end: now - (40 - d) * DAY + 6e5, activeMs: 6e5, n: 50, correct: 40, newN: 8 });
  const runs = [['base', 0, 3, 0.30], ['base', 0, 5, 0.33], ['burst', 1, 28, 0.42], ['burst', 1, 30, 0.45]];
  for (const p of ['m2', 'f2']) runs.forEach(([ph, k, d, v], i) => {
    const at = now - (40 - d) * DAY;
    st.probes[p + ':' + (i + 1)] = { p, n: i + 1, ph, k, form: { seed: 'e2e' + i }, day: M.util.dayIndex(at, tz), at, exp: { main: 3 }, parts: { main: { st: at, done: at + 1e5, sc: p === 'm2' ? { ldi: v, n: 60 } : { err: 1.2 - v, n: 16 } } }, done: at + 1e5, void: 0, upd: at };
  });
  st.profile.nickname = '';
  M.store.save('e2e');
  return true;
}"""

async def run(browser, vp, scheme):
    tag = f"{vp}-{scheme}"
    ctx, page, errors = await open_app(browser, vp, scheme)
    await setup(page)
    await page.evaluate(HISTORY)
    await page.evaluate("() => M.app.go('town')")  # v1.1: the meters strip lives on the Town tab
    await page.wait_for_timeout(200)
    hp = await page.locator('.hpanel[data-panel="meters"] .mt-chip').count()
    check(hp == 3, f"{tag}: Town's meters strip shows three readings ({hp})")
    await page.screenshot(path=str(OUT / f"msr-home-{tag}.png"), full_page=True)
    await page.click('.hpanel[data-panel="meters"] a, .hpanel[data-panel="meters"] [data-go]')
    await page.wait_for_selector('.meters')
    sw = await page.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1")
    check(sw, f"{tag}: Meters page has no sideways overflow")
    cards = await page.locator('.mt-card[data-meter]').count()
    check(cards == 5, f"{tag}: five meter cards ({cards})")
    read = await page.evaluate("() => { const m = M.app.meters.compute(); return { m2: m.parts.m2.read, f2: m.parts.f2.read, mid: m.mid.read, n: m.parts.m2.n, runs: m.parts.m2.runs }; }")
    check(read["m2"] in ("up", "unclear"), f"{tag}: M2 part reads {read}")
    await page.screenshot(path=str(OUT / f"msr-meters-{tag}.png"), full_page=True)
    small = await page.evaluate("""() => Array.from(document.querySelectorAll('.meters button, .meters a.btn, .meters summary')).filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.height < 43.5); }).map(e => e.textContent.trim().slice(0, 20) + ' ' + Math.round(e.getBoundingClientRect().height))""")
    check(not small, f"{tag}: Meters controls >= 44 px tall {small[:4]}")
    if vp == "phone":
        # export: the file holds no private fields
        # (on file:// the shell's save helper copies instead of downloading: capture what the export hands to it)
        await page.evaluate("() => { M.save.file = (name, text) => { window.__saved = { name, text }; return Promise.resolve({ ok: true, how: 'blob' }); }; }")
        await page.click('[data-act="pool-export"]')
        await page.wait_for_function("() => !!window.__saved")
        saved = await page.evaluate("() => window.__saved")
        txt = saved["text"]
        (OUT / "msr-pool-export.json").write_text(txt)
        check(saved["name"].startswith("machi-pool-") and saved["name"].endswith(".json"), f"{tag}: export file name {saved['name']}")
        rec = json.loads(txt)
        pid = await page.evaluate("() => M.store.state.profile.id")
        check(rec["schema"] == "machi-pool" and pid not in txt and "firstDate" not in rec and "ua" not in rec and "nick" not in rec, f"{tag}: export is private by default")
        check(len(rec["probes"]) == 8, f"{tag}: export holds the probe runs ({len(rec['probes'])})")
        # pool page: paste two exports (one renamed) and include mine
        other = dict(rec); other["id"] = "abcdef0123456789"
        await page.click('a[data-go="pool"], [data-go="pool"]')
        await page.wait_for_selector('.pool')
        await page.click('.pool details.paste summary')
        await page.fill('.pool textarea', json.dumps(rec) + "\n" + json.dumps(other))
        await page.click('[data-act="pool-paste"]')
        n = await page.evaluate("() => +document.querySelector('.pl-n b').textContent")
        check(n == 2, f"{tag}: pool merges two exports plus mine as two people (same id) ({n})")
        parts = await page.locator('.pl-part').count()
        check(parts >= 2, f"{tag}: pooled parts listed ({parts})")
        await page.screenshot(path=str(OUT / f"msr-pool-{tag}.png"), full_page=True)
        # settings switch stops checks
        await page.evaluate("() => M.app.go('settings')")
        await page.wait_for_selector('#probes-switch')
        due0 = await page.evaluate("() => M.probes.due(M.store.state, Date.now(), new Date().getTimezoneOffset())")
        await page.click('#probes-switch')
        due1 = await page.evaluate("() => M.probes.due(M.store.state, Date.now(), new Date().getTimezoneOffset())")
        check(due0 is not None and due1 is None, f"{tag}: the Memory checks switch stops due checks ({due0} -> {due1})")
        await page.screenshot(path=str(OUT / f"msr-settings-{tag}.png"), full_page=True)
    check(not errors, f"{tag}: no page errors {errors[:3]}")
    await ctx.close()

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for vp, sc in [("phone", "light"), ("sideways", "dark"), ("desktop", "light"), ("narrow", "dark")]:
            await run(b, vp, sc)
        await b.close()
    (OUT / "msr-meters.log").write_text("\n".join(LOG))
    print(f"{len(LOG) - len(FAILS)} ok, {len(FAILS)} failed")
    for f in FAILS[:30]:
        print("FAIL", f)
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
