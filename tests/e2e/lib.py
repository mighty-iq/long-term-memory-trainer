"""Shared helpers for browser tests (Python Playwright, Chromium).
Outputs go to out/ (git-ignored). Run through tools/with-browser.sh."""
import pathlib, json, asyncio
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "out"
VIEWPORTS = {
    "desktop": {"width": 1366, "height": 768},
    "phone": {"width": 390, "height": 844},
    "narrow": {"width": 360, "height": 640},
    "sideways": {"width": 640, "height": 360},
}

def app_url(single=True, test=False):
    f = ROOT / ("dist/machi-test.html" if test else "dist/machi.html") if single else ROOT / "index.html"
    return f.as_uri()

async def open_page(browser, vp="phone", scheme="light", url=None, srcdoc=False, block_storage=False):
    """Open the app; returns (context, page, errors). srcdoc=True loads the single file inside a sandboxed iframe
    (opaque origin), like a preview; block_storage makes localStorage throw."""
    ctx = await browser.new_context(viewport=VIEWPORTS[vp], color_scheme=scheme, has_touch=vp != "desktop")
    page = await ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    if block_storage:
        await ctx.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}})")
    if srcdoc:
        html = (ROOT / "dist/machi.html").read_text(encoding="utf-8")
        await page.set_content("<iframe id=f sandbox='allow-scripts' style='border:0;width:100vw;height:100vh'></iframe>")
        await page.evaluate("h => { document.getElementById('f').srcdoc = h; }", html)
    else:
        await page.goto(url or app_url())
    return ctx, page, errors

def save_json(name, data):
    OUT.mkdir(exist_ok=True)
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
