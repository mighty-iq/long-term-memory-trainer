#!/usr/bin/env python3
"""Draw Machi's app icons (src/pwa/*.png) from the app's own display font, so the home-screen icon matches the brand
mark on Today: the 町 glyph in lantern gold on the night paper of Lantern Town.
Usage: TZ=UTC python3 tools/pwa_icons.py   (needs Playwright's Chromium; writes four PNG files, no metadata)"""
import asyncio
import pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/pwa'
FONT_CSS = (ROOT / 'src/styles/font-display.css').read_text(encoding='utf-8')

# name, size in px, full-bleed square (maskable and Apple: the system cuts the shape), glyph size as a share of the side
ICONS = [
    ('icon-192.png', 192, False, 0.56),
    ('icon-512.png', 512, False, 0.56),
    ('icon-maskable-512.png', 512, True, 0.42),  # inside the 80 % safe circle of a maskable icon
    ('apple-touch-icon.png', 180, True, 0.52),
]

PAGE = """<!DOCTYPE html><html><head><meta charset="utf-8"><style>%s
html, body { margin: 0; background: transparent; }
.icon { width: %dpx; height: %dpx; position: relative; overflow: hidden; border-radius: %s;
  background: radial-gradient(circle at 50%% 46%%, rgba(255,181,71,.34) 0, rgba(255,181,71,.12) 34%%, rgba(255,181,71,0) 58%%),
              linear-gradient(160deg, #2A2F5E 0%%, #171A33 62%%, #0F1126 100%%); }
.ring { position: absolute; left: 50%%; top: 48%%; width: %dpx; height: %dpx; transform: translate(-50%%, -50%%);
  border-radius: 50%%; box-shadow: 0 0 %dpx rgba(255,197,110,.35); }
.g { position: absolute; left: 0; right: 0; top: 50%%; transform: translateY(-54%%); text-align: center;
  font-family: 'Zen Maru Gothic', sans-serif; font-weight: 700; font-size: %dpx; line-height: 1; color: #FFD27A;
  text-shadow: 0 %dpx %dpx rgba(15,17,38,.55), 0 0 %dpx rgba(255,181,71,.45); }
</style></head><body><div class="icon"><div class="ring"></div><div class="g" lang="ja">町</div></div></body></html>"""


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, n, bleed, share in ICONS:
            page = await b.new_page(viewport={'width': n, 'height': n}, device_scale_factor=1)
            g = round(n * share)
            html = PAGE % (FONT_CSS, n, n, '0' if bleed else '22%', round(g * 1.18), round(g * 1.18), round(n * 0.08), g,
                           max(1, round(n * 0.012)), max(2, round(n * 0.03)), round(n * 0.05))
            await page.set_content(html)
            await page.evaluate('document.fonts.ready')
            ok = await page.evaluate("document.fonts.check('700 40px \"Zen Maru Gothic\"', '町')")
            if not ok:
                raise SystemExit('the display font does not carry 町')
            await page.locator('.icon').screenshot(path=str(OUT / name), omit_background=not bleed)
            await page.close()
            print(name, n)
        await b.close()

asyncio.run(main())
