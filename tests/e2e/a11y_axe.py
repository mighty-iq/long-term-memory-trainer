"""Automated accessibility scan (axe-core, WCAG 2.1 A/AA rules) of the main screens and one trial of each exercise.
axe-core is a test-only tool, never shipped: install it once with `npm install axe-core@4.10.2` inside tmp/axe/
(git-ignored), then run: tools/with-browser.sh python3 tests/e2e/a11y_axe.py [--vp phone|desktop] [--scheme light|dark] [--theme night|day|system]
Prints violations per screen (rule id, impact, count, one example target) and exits non-zero on serious or critical ones."""
import asyncio, json, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from org_common import open_app, setup, start, wait_trial  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[2]
AXE = ROOT / "tmp/axe/node_modules/axe-core/axe.min.js"
SCREENS = ["home", "town", "free", "you", "settings", "look", "backup", "experiments", "sources", "meters", "cues", "moments", "pool"]
PICKS = ["review", "twins", "flow", "ear", "story", "drift", "wayfind"]
RUN = """async () => { const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
  resultTypes: ['violations'] });
  return r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, ex: (v.nodes[0] && v.nodes[0].target.join(' ')) || '', msg: (v.nodes[0] && v.nodes[0].failureSummary || '').split('\\n').slice(0, 2).join(' ') })); }"""

async def scan(page, where, out):
    await page.add_script_tag(path=str(AXE))
    vs = await page.evaluate(RUN)
    out.append((where, vs))
    for v in vs:
        print(f"  {where:22s} {v['impact'] or '-':9s} {v['id']:28s} x{v['n']:<3d} {v['ex'][:60]} | {v['msg'][:110]}", flush=True)

async def main():
    from playwright.async_api import async_playwright
    vp = sys.argv[sys.argv.index("--vp") + 1] if "--vp" in sys.argv else "phone"
    scheme = sys.argv[sys.argv.index("--scheme") + 1] if "--scheme" in sys.argv else "light"
    theme = sys.argv[sys.argv.index("--theme") + 1] if "--theme" in sys.argv else None
    if not AXE.exists():
        print("axe-core missing: npm install axe-core@4.10.2 in tmp/axe/"); return 2
    out = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx, page, errors = await open_app(b, vp, scheme)
        await setup(page, words=300, meet=True, sessions=5, stage=3, read=[], flags=[])
        await page.evaluate("() => { try { M.probes && M.probes.setCfg(M.store.state, { off: 1 }, Date.now()); } catch (e) {} }")
        if theme:
            await page.evaluate("t => { M.store.setSettings({ theme: t }); if (M.app.applyTheme) M.app.applyTheme(t); }", theme)
        for s in SCREENS:
            ok = await page.evaluate("s => { if (!M.app.screens[s]) return false; M.app.go(s); return true; }", s)
            if not ok:
                print(f"  (no screen {s})"); continue
            await asyncio.sleep(0.4)
            await scan(page, "screen " + s, out)
        for pick in PICKS:
            await page.evaluate("() => M.app.go('home', null, { replace: true })")
            await asyncio.sleep(0.2)
            await start(page, mode="free", pick=pick, minutes=5)
            try:
                t = await wait_trial(page, 15000)
            except Exception:
                t = {"scr": "timeout"}
            if t.get("scr") != "session":
                print(f"  (no trial for {pick}: {t})"); continue
            await asyncio.sleep(0.6)
            await scan(page, "trial " + pick + ":" + str(t.get("ex")), out)
            await page.evaluate("() => { try { M.app.runner.finish(true); } catch (e) {} }")
            await asyncio.sleep(0.4)
        await b.close()
    bad = [(w, v) for w, vs in out for v in vs if v["impact"] in ("serious", "critical")]
    print(f"a11y_axe {vp} {scheme} {theme or 'default theme'}: {len(out)} scans, {sum(len(vs) for _, vs in out)} violation kinds, {len(bad)} serious/critical; page errors: {len(errors)}")
    return 1 if bad else 0

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
