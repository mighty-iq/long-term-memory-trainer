"""Machi as an app (v2.0.1), on an http origin (localhost counts as secure): the web app manifest and its icons, the
service worker installs the whole shell and controls the page, Machi boots and starts a session with the network off,
"Save everything for offline" saves every on-demand file, a new version waits and is offered only outside a session,
"Update now" switches to it without downloading unchanged files again, the install offer comes once after two finished
sessions, and nothing registers in the single file, on file:// or in a test browser without ?sw=1.
Run: tools/with-browser.sh python3 tests/e2e/pwa.py"""
import asyncio, sys, pathlib, socket, threading, http.server, functools, mimetypes, json, re
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, ROOT, VIEWPORTS
from shell_common import Checks

mimetypes.add_type('application/manifest+json', '.webmanifest')
HITS = {}
STATE = {'sw': None}  # bytes served for /sw.js instead of the file, to simulate a new version


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        path = self.path.split('?')[0]
        HITS[path] = HITS.get(path, 0) + 1
        if path == '/sw.js' and STATE['sw'] is not None:
            body = STATE['sw']
            self.send_response(200)
            self.send_header('Content-Type', 'text/javascript')
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'no-cache')
            self.end_headers()
            self.wfile.write(body)
            return
        return super().do_GET()


def serve():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close()
    httpd = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Handler, directory=str(ROOT)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, port


async def ready(page):
    await page.wait_for_function("() => document.documentElement.getAttribute('data-ready') === '1'", timeout=30000)
    if await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    if await page.locator('.light-x').count():
        await page.click('.light-x')


def sw_files():
    text = (ROOT / 'sw.js').read_text(encoding='utf-8')
    m = re.search(r'var FILES = (\{.*?\});\n', text, re.S)
    data = json.loads(re.sub(r'(\w+):', lambda mm: '"%s":' % mm.group(1) if mm.group(1) in ('version', 'shell', 'lazy') else mm.group(0), m.group(1)))
    return text, data


async def main():
    c = Checks('pwa')
    httpd, port = serve()
    base = 'http://127.0.0.1:%d/' % port
    text, files = sw_files()
    version = files['version']
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            ctx = await b.new_context(viewport=VIEWPORTS['phone'], has_touch=True)
            page = await ctx.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)[:200]))

            # 1. the manifest, its icons, and the service worker taking control
            await page.goto(base + 'index.html?sw=1')
            await ready(page)
            man = await page.evaluate("() => fetch(document.querySelector('link[rel=manifest]').href).then(r => r.json())")
            c.ok(man.get('short_name') == 'Machi' and man.get('display') == 'standalone' and man.get('start_url') == './', 'manifest names, display and start (%s)' % {k: man.get(k) for k in ('short_name', 'display', 'start_url')})
            sizes = await page.evaluate("""(icons) => Promise.all(icons.map(i => new Promise(res => { const im = new Image(); im.onload = () => res([i.sizes, im.naturalWidth + 'x' + im.naturalHeight, i.purpose]); im.onerror = () => res([i.sizes, 'error', i.purpose]); im.src = i.src; })))""", man.get('icons', []))
            c.ok(len(sizes) == 3 and all(s[0] == s[1] for s in sizes) and any(s[2] == 'maskable' for s in sizes), 'every icon loads at its stated size, one maskable (%s)' % sizes)
            c.ok(await page.evaluate("() => !!document.querySelector('link[rel=apple-touch-icon]') && !!document.querySelector('meta[name=theme-color]')"), 'Apple touch icon and theme colour in the page head')
            await page.wait_for_function("() => !!navigator.serviceWorker.controller", timeout=90000)
            keys = await page.evaluate("() => caches.keys()")
            c.ok(keys == ['machi-' + version], 'one cache, named for this version (%s)' % keys)
            n = await page.evaluate("(k) => caches.open(k).then(c => c.keys()).then(r => r.length)", 'machi-' + version)
            c.ok(n == len(files['shell']), 'the whole shell is saved (%d of %d)' % (n, len(files['shell'])))

            # 2. the network off: Machi boots from the cache and a session starts
            await ctx.set_offline(True)
            await page.reload()
            await ready(page)
            c.ok(await page.evaluate("() => M.app.current()") == 'home', 'boots offline to Today')
            await page.click('#start')
            for q in range(3):  # a new player's three placement taps, then the first session
                await page.wait_for_function("(q) => M.exPlacement && M.exPlacement._step === 'q' + q", arg=q, timeout=20000)
                await page.click('.plc .opt[data-i="0"]')
            await page.wait_for_function("() => M.app.current() === 'session' && !!document.querySelector('.trial')", timeout=30000)
            c.ok(True, 'placement and a session start offline')
            await ctx.set_offline(False)
            await page.goto(base + 'index.html?sw=1')
            await ready(page)

            # 3. You -> Machi as an app: save everything for offline, then an on-demand file loads offline
            await page.evaluate("() => M.app.go('app')")
            await page.wait_for_selector('.app-page')
            await page.wait_for_function("() => !!M.pwa.status", timeout=20000)
            btn = page.locator('.app-page button', has_text='Save everything for offline')
            c.ok(await btn.count() == 1, 'the app page offers to save everything for offline')
            if await btn.count():
                await btn.click()
                await page.wait_for_function("() => M.pwa.status && M.pwa.status.type === 'saved'", timeout=180000)
            st = await page.evaluate("() => M.pwa.status")
            c.ok(st and st.get('lazySaved') == len(files['lazy']) and st.get('failed') == 0, 'every on-demand file is saved (%s)' % st)
            c.ok(await page.locator('.app-page', has_text='Everything is saved for offline use').count() == 1, 'the page says everything is saved')
            fit = await page.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1")
            c.ok(fit, 'the app page has no sideways scroll on a phone')
            lazy0 = files['lazy'][0][0]
            await ctx.set_offline(True)
            ok_off = await page.evaluate("(f) => fetch(f).then(r => r.ok && r.headers.get('x-machi-hash') !== null, () => false)", lazy0)
            c.ok(ok_off, 'an on-demand file loads with the network off (%s)' % lazy0)
            await ctx.set_offline(False)

            # 4. a new version: waits, is offered only outside a session, and switches without new downloads
            await page.evaluate("() => M.app.go('home')")
            await page.click('#start')
            await page.wait_for_function("() => M.app.current() === 'session'", timeout=30000)
            STATE['sw'] = text.replace('version: "%s"' % version, 'version: "%s"' % (version[:-1] + ('0' if version[-1] != '0' else '1'))).encode()
            lazy_hits = sum(v for k, v in HITS.items() if k.lstrip('/') in {f[0] for f in files['lazy']})
            await page.evaluate("() => M.pwa.reg.update()")
            await page.wait_for_function("() => M.pwa.updateReady", timeout=60000)
            c.ok(await page.locator('.banner[data-notice="pwa-update"]').count() == 0, 'no update note during a session')
            await page.evaluate("() => M.app.go('home', null, { force: true })")  # leave the session (a player would pause and leave)
            await page.wait_for_selector('.banner[data-notice="pwa-update"]', timeout=5000)
            c.ok(True, 'the update note shows on Today')
            async with page.expect_navigation(timeout=30000):
                await page.locator('.banner[data-notice="pwa-update"] button', has_text='Update now').click()
            await ready(page)
            keys2 = await page.evaluate("() => caches.keys()")
            c.ok(len(keys2) == 1 and keys2[0] != 'machi-' + version, 'after the update only the new version\'s cache is left (%s)' % keys2)
            lazy_hits2 = sum(v for k, v in HITS.items() if k.lstrip('/') in {f[0] for f in files['lazy']})
            c.ok(lazy_hits2 == lazy_hits, 'unchanged files carried over without new downloads (%d requests before, %d after)' % (lazy_hits, lazy_hits2))
            st2 = await page.evaluate("() => new Promise(res => { M.pwa.status = null; navigator.serviceWorker.controller.postMessage({ type: 'status' }); const t = setInterval(() => { if (M.pwa.status) { clearInterval(t); res(M.pwa.status); } }, 100); })")
            c.ok(st2.get('lazySaved') == len(files['lazy']), 'the new version still has every on-demand file (%s of %s)' % (st2.get('lazySaved'), len(files['lazy'])))
            STATE['sw'] = None

            # 5. the install offer: once, after two finished sessions, never again after Not now
            await page.evaluate("""() => { M.store.state.sessions = (M.store.state.sessions || []).concat([{}, {}]);
              const e = new Event('beforeinstallprompt'); e.prompt = () => { window.__prompted = true; }; e.userChoice = Promise.resolve({ outcome: 'dismissed' }); window.dispatchEvent(e); }""")
            await page.wait_for_selector('.banner[data-notice="pwa-offer"]', timeout=5000)
            c.ok(await page.locator('.banner[data-notice="pwa-offer"] button', has_text='Install').count() == 1, 'the install offer shows with Install')
            await page.locator('.banner[data-notice="pwa-offer"] button', has_text='Install').click()
            c.ok(await page.evaluate("() => window.__prompted === true"), 'Install opens the browser\'s own install prompt')
            c.ok(await page.evaluate("() => M.store.hasFlag('pwa-offer')") and await page.locator('.banner[data-notice="pwa-offer"]').count() == 0, 'the offer does not come back')
            await page.evaluate("() => { const e = new Event('beforeinstallprompt'); e.prompt = () => {}; window.dispatchEvent(e); }")
            await page.wait_for_timeout(300)
            c.ok(await page.locator('.banner[data-notice="pwa-offer"]').count() == 0, 'a later install event brings no second offer')
            c.ok(not errors, 'no page errors (%s)' % errors[:3])
            await ctx.close()

            # 6. nothing registers in the single file, on file:// or in a test browser without ?sw=1
            for label, url in (('single file over http', base + 'dist/machi.html?sw=1'), ('test browser without ?sw=1', base + 'index.html'),
                               ('file://', (ROOT / 'index.html').as_uri())):
                cx = await b.new_context(viewport=VIEWPORTS['phone'])
                pg = await cx.new_page()
                await pg.goto(url)
                await ready(pg)
                # on file:// the browser refuses to list registrations at all, which counts as none
                regs = await pg.evaluate("() => { try { return navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then(r => r.length, () => 0) : 0; } catch (e) { return 0; } }")
                c.ok(regs == 0 and not await pg.evaluate("() => M.pwa.supported()"), 'no service worker: ' + label)
                await pg.evaluate("() => M.app.go('app')")
                await pg.wait_for_selector('.app-page')
                c.ok(await pg.locator('.app-page .app-sec').count() >= 1, 'the app page explains what to do: ' + label)
                await cx.close()
            await b.close()
    finally:
        httpd.shutdown()
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
