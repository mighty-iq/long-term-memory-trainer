"""Machi as an app (v2.0.1), on an http origin (localhost counts as secure): the web app manifest and its icons, the
service worker installs the whole shell and controls the page, Machi boots and starts a session with the network off,
"Save everything for offline" saves every on-demand file, a new version waits and is offered only outside a session,
"Update now" switches to it without downloading unchanged files again, the install offer comes once after two finished
sessions, and nothing registers in the single file, on file:// or in a test browser without ?sw=1. v2.1: from the tap on
"Update now" no tab writes to a worker until the new one has taken over, also while everything is being saved, and what
the old version had saved comes along; the texts say "without internet" only for what is saved; a sandboxed page opens;
the first welcome of the installed app on an iPhone says how to bring progress over; "Delete everything" starts the
install offer over.
Run: tools/with-browser.sh python3 tests/e2e/pwa.py [part of a scenario's name]"""
import asyncio, sys, pathlib, socket, threading, http.server, functools, mimetypes, json, re, time
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, ROOT, VIEWPORTS
from shell_common import Checks

mimetypes.add_type('application/manifest+json', '.webmanifest')
HITS = {}
# sw: bytes served for /sw.js instead of the file (a new version); hold: the worker's own request for index.html waits for
# this event (the first install is not finished yet); slow: seconds each on-demand file takes
STATE = {'sw': None, 'hold': None, 'slow': 0, 'lazy': set()}


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        path = self.path.split('?')[0]
        HITS[path] = HITS.get(path, 0) + 1
        worker = self.headers.get('Sec-Fetch-Dest', '') == 'empty'  # a page's own files come as document, script, style …
        if STATE['hold'] is not None and worker and path == '/index.html':
            STATE['hold'].wait(60)
        if STATE['slow'] and path.lstrip('/') in STATE['lazy']:
            time.sleep(STATE['slow'])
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

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):  # a page that closed while a slowed file was on its way
            pass

    def end_headers(self):
        if 'boxed=1' in self.path:  # a page that is sandboxed itself: no origin, no storage, no service workers
            self.send_header('Content-Security-Policy', 'sandbox allow-scripts')
        super().end_headers()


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


def next_version(text, version):
    return text.replace('version: "%s"' % version, 'version: "%s"' % (version[:-1] + ('0' if version[-1] != '0' else '1'))).encode()


# Every message a page sends to a worker, and every change of the worker in charge, as console lines (they survive a reload).
WATCH = """() => { try {
  const send = ServiceWorker.prototype.postMessage;
  ServiceWorker.prototype.postMessage = function (m) { console.log('SW msg ' + Date.now() + ' ' + (m && m.type)); return send.apply(this, arguments); };
  navigator.serviceWorker.addEventListener('controllerchange', () => console.log('SW took ' + Date.now()));
} catch (e) { /* no service workers here */ } }"""
SAVED = "(paths) => caches.keys().then((ks) => Promise.all(ks.map((k) => caches.open(k).then((c) => Promise.all(paths.map((p) => c.match(p).then((r) => (r ? p : null))))).then((x) => [k, x.filter(Boolean)])))).then((x) => Object.fromEntries(x))"
PAGE_TEXT = "() => { M.app.go('app'); return document.querySelector('.app-page').innerText; }"
ROW = "() => { M.app.go('you'); return document.querySelector('.you a[data-go=\"app\"]').innerText; }"


async def scenario_update(b, base, text, files, c):
    """Two tabs, everything being saved slowly, a new version: Update now switches at once, and nobody writes to a worker."""
    lines = []
    ctx = await b.new_context(viewport=VIEWPORTS['phone'], has_touch=True)
    await ctx.add_init_script('(' + WATCH + ')()')
    def listen(pg, name):
        pg.on('console', lambda m: lines.append([name] + m.text.split(' ')[1:]) if m.text.startswith('SW ') else None)
    A = await ctx.new_page(); listen(A, 'A')
    await A.goto(base + 'index.html?sw=1'); await ready(A)
    await A.wait_for_function("() => !!navigator.serviceWorker.controller", timeout=90000)
    B = await ctx.new_page(); listen(B, 'B')
    await B.goto(base + 'index.html?sw=1'); await ready(B)
    lazy = [f[0] for f in files['lazy']]
    STATE['slow'] = 1.0
    await B.evaluate("() => M.app.go('app')")
    await B.wait_for_function("() => !!M.pwa.status", timeout=20000)
    c.ok(await B.evaluate("() => M.pwa.saveAll()"), 'saving everything begins')
    await B.wait_for_function("() => M.pwa.progress && M.pwa.progress.done >= 2", timeout=60000)
    # the new version is installed while the old one goes on saving
    STATE['sw'] = next_version(text, files['version'])
    await A.evaluate("() => M.pwa.reg.update()")
    await A.wait_for_selector('.banner[data-notice="pwa-update"] button:has-text("Update now")', timeout=90000)
    old = await A.evaluate(SAVED, lazy)
    was = set(old.get('machi-' + files['version'], []))
    hits = {k: v for k, v in HITS.items()}
    lines.clear()
    # the tap; in the same moment the other tab opens its page again and asks to save
    async with A.expect_navigation(timeout=60000):
        t0 = time.time()
        await A.locator('.banner[data-notice="pwa-update"] button', has_text='Update now').click()
        await B.evaluate("() => { M.pwa.status = null; M.app.go('home'); M.app.go('app'); M.pwa.saveAll(); M.pwa.saveAll(); }")
    took = time.time() - t0
    await ready(A)
    c.ok(took < 15, 'Update now switches within seconds although files were still being saved (%.1f s)' % took)
    sent = [x for x in lines if x[1] == 'msg']
    first = min([int(x[2]) for x in lines if x[1] == 'took'] or [0])
    act = [int(x[2]) for x in sent if x[3] == 'activate']
    between = [x for x in sent if x[3] != 'activate' and act and first and act[0] <= int(x[2]) < first]
    c.ok(len(act) == 1 and first > 0 and not between, 'no tab writes to a worker between the tap and the takeover (%s)' % (between or lines[:6]))
    await B.wait_for_function("() => M.pwa.status && M.pwa.status.version && !document.querySelector('.app-page')?.innerText.includes('Updating')", timeout=20000)
    c.ok(await B.evaluate("() => M.pwa.status.version") != files['version'], 'the other tab hears from the new version')
    now = await A.evaluate(SAVED, lazy)
    left = set(sum(now.values(), []))
    again = [p for p in was if HITS.get('/' + p, 0) > hits.get('/' + p, 0)]
    c.ok(len(now) == 1 and len(was) >= 2 and was <= left and not again, 'what the old version had saved came along without a new download (%d of %d, %s)' % (len(was & left), len(was), again))
    await ctx.close()
    # a tab that opens while the old version is still busy (a sound on its way) writes nothing either; and a session that
    # has begun meanwhile is not cut off by the takeover
    STATE.update(sw=None, slow=0); lines.clear()
    ctx = await b.new_context(viewport=VIEWPORTS['phone'], has_touch=True)
    await ctx.add_init_script('(' + WATCH + ')()')
    A = await ctx.new_page(); listen(A, 'A')
    await A.goto(base + 'index.html?sw=1'); await ready(A)
    await A.wait_for_function("() => !!navigator.serviceWorker.controller", timeout=90000)
    STATE.update(sw=next_version(text, files['version']), slow=5.0)
    await A.evaluate("() => M.pwa.reg.update()")
    await A.wait_for_function("() => M.pwa.updateReady", timeout=90000)
    lines.clear()
    await A.evaluate("(p) => { fetch(p); return new Promise((ok) => setTimeout(ok, 400)); }", lazy[0])
    await A.evaluate("() => M.pwa.applyUpdate()")
    t = await A.evaluate(PAGE_TEXT)
    c.ok('Updating. Machi starts again in a moment.' in t and 'Update now' not in t, 'after the tap the page says that it is updating')
    C = await ctx.new_page(); listen(C, 'C')
    await C.goto(base + 'index.html?sw=1'); await ready(C)
    await C.evaluate("() => { M.app.go('app'); M.pwa.saveAll(); }")
    await C.wait_for_timeout(2000)
    sent = [x for x in lines if x[1] == 'msg']
    c.ok([x[3] for x in sent] == ['activate'] and not [x for x in lines if x[1] == 'took'], 'a tab opened in between writes nothing (%s)' % lines)
    await A.evaluate("() => { window.__kept = 1; M.pwa.updating = true; M.app.runner.start({ mode: 'free', pick: 'review', minutes: 5 }); }")
    in_session = await A.evaluate("() => { const at = M.app.current(); navigator.serviceWorker.dispatchEvent(new Event('controllerchange')); return at; }")
    await A.wait_for_timeout(600)
    c.ok(in_session == 'session' and await A.evaluate("() => window.__kept === 1 && M.app.current() === 'session' && !M.pwa.updating"), 'a takeover during a session does not start the page again (%s)' % in_session)
    await ctx.close()
    STATE.update(sw=None, slow=0)


async def scenario_texts(b, base, text, files, c):
    """The page and the row in You speak of use without internet only when it is saved."""
    STATE['hold'] = threading.Event()
    ctx = await b.new_context(viewport=VIEWPORTS['phone'], has_touch=True)
    pg = await ctx.new_page()
    await pg.goto(base + 'index.html?sw=1'); await ready(pg)
    claims = re.compile(r'(opens|works|open it|and) (from your home screen[^.]*)?without internet|is saved', re.I)
    t = await pg.evaluate(PAGE_TEXT)
    c.ok('Machi is saving itself for use without internet.' in t and not claims.search(t.replace('Machi is saving itself for use without internet.', '')), 'while it is saving, the page claims nothing (%s)' % t[:400].replace('\n', ' | '))
    row = await pg.evaluate(ROW)
    c.ok(not claims.search(row), 'nor does the row in You (%s)' % row.replace('\n', ' | '))
    await pg.evaluate("() => { const e = new Event('beforeinstallprompt'); e.prompt = () => {}; window.dispatchEvent(e); }")
    t = await pg.evaluate(PAGE_TEXT)
    c.ok('Install Machi to open it from your home screen, full screen. It keeps the progress' in t, 'nor the install text')
    STATE['hold'].set()
    await pg.wait_for_function("() => { const p = document.querySelector('.app-page'); return p && p.innerText.includes('Machi itself is saved and opens without internet.'); }", timeout=90000)
    t = await pg.inner_text('.app-page')
    c.ok('full screen, and without internet' in t and re.search(r'Saved so far: 0 of \d+ files \(0 MB of \d+ MB\)', t), 'once it is saved the page says so by itself, and 0 files are 0 MB (%s)' % t[-420:].replace('\n', ' | '))
    STATE['hold'] = None
    # one of Machi's own files is gone from the cache: the claim goes, and opening it with internet brings it back
    css = [f[0] for f in files['shell'] if f[0].endswith('.css')][0]
    await pg.evaluate("([k, p]) => caches.open(k).then((c) => c.delete(p))", ['machi-' + files['version'], css])
    await pg.evaluate("() => { M.pwa.status = null; M.app.go('app'); }")
    await pg.wait_for_function("() => !!M.pwa.status", timeout=20000)
    t = await pg.inner_text('.app-page')
    c.ok('Some of Machi’s own files are missing' in t and 'opens without internet' not in t, 'a missing file takes the claim back')
    await pg.reload(); await ready(pg)
    await pg.wait_for_function("() => !!M.pwa.status", timeout=20000)
    t = await pg.evaluate(PAGE_TEXT)
    c.ok('Machi itself is saved and opens without internet.' in t, 'opened again with internet it is whole')
    await ctx.close()


async def scenario_boxed(b, base, text, files, c):
    """A page that is sandboxed itself: reading navigator.serviceWorker throws there."""
    ctx = await b.new_context(viewport=VIEWPORTS['phone'])
    pg = await ctx.new_page()
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)[:200]))
    await pg.goto(base + 'index.html?sw=1&boxed=1')
    threw = await pg.evaluate("() => { try { return !navigator.serviceWorker && false; } catch (e) { return true; } }")
    await pg.wait_for_function("() => ['1', 'failed'].includes(document.documentElement.getAttribute('data-ready'))", timeout=30000)
    state = await pg.evaluate("() => document.documentElement.getAttribute('data-ready')")
    c.ok(threw and state == '1' and not errors, 'a sandboxed page opens (reading the workers throws there: %s; %s %s)' % (threw, state, errors))
    if state == '1':
        await ready(pg)
        t = await pg.evaluate(PAGE_TEXT)
        c.ok('Install' in t and 'Without internet' not in t and await pg.evaluate("() => M.errors.list.length") == 0, 'and the app page explains the install without a claim')
    await ctx.close()


IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'
STANDALONE = "Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => true });"


async def scenario_iphone(b, base, text, files, c):
    """The first welcome of the installed app on an iPhone says how to bring progress over; nowhere else."""
    async def welcome(ua, installed, size, before=None):
        ctx = await b.new_context(viewport=size, user_agent=ua, has_touch=True)
        if installed:
            await ctx.add_init_script(STANDALONE)
        pg = await ctx.new_page()
        if before:
            await pg.goto(base + 'index.html'); await ready(pg); await pg.evaluate(before); await pg.reload()
        else:
            await pg.goto(base + 'index.html')
        await pg.wait_for_selector('#welcome-go', timeout=30000)
        line = await pg.locator('.welcome .bring-over').all_inner_texts()
        box = await pg.locator('#welcome-go').bounding_box()
        fits = box['y'] + box['height'] <= size['height'] and await pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1")
        if size['width'] > size['height']:  # sideways the welcome scrolls inside its sheet, with and without the line
            await pg.click('#welcome-go')
            fits = await pg.locator('.welcome').count() == 0
        return ctx, pg, line, fits
    for size in (VIEWPORTS['phone'], {'width': 360, 'height': 640}, {'width': 640, 'height': 360}):
        ctx, pg, line, fits = await welcome(IPHONE, True, size)
        c.ok(len(line) == 1 and 'export a backup there' in line[0] and 'import it here' in line[0] and fits, 'iPhone app, %dx%d: one line on bringing progress over, the button within reach (%s)' % (size['width'], size['height'], line))
        await ctx.close()
    for label, ua, installed in (('iPhone in the browser', IPHONE, False), ('Android app', ANDROID, True)):
        ctx, pg, line, fits = await welcome(ua, installed, VIEWPORTS['phone'])
        c.ok(line == [], label + ': no such line')
        await ctx.close()
    ctx, pg, line, fits = await welcome(IPHONE, True, VIEWPORTS['phone'], "() => { M.store.state.items['w:0001#mean'] = { upd: Date.now(), first: Date.now(), seen: Date.now() }; delete M.store.state.flags.welcome; M.store.save('x'); }")
    c.ok(line == [], 'iPhone app with a record already: no such line')
    await ctx.close()


async def scenario_reset(b, base, text, files, c):
    """"Delete everything" starts the install offer over."""
    ctx = await b.new_context(viewport=VIEWPORTS['phone'], has_touch=True)
    pg = await ctx.new_page()
    await pg.goto(base + 'index.html?sw=1'); await ready(pg)
    ASK = "() => { const e = new Event('beforeinstallprompt'); e.prompt = () => {}; window.dispatchEvent(e); return !!document.querySelector('.banner[data-notice=\"pwa-offer\"]'); }"
    two = "() => { const now = Date.now(); M.store.state.sessions = [1, 2].map((i) => ({ id: 's' + i, start: now - i * 1000, end: now, n: 1, correct: 1 })); M.store.save('x'); }"
    await pg.evaluate(two)
    c.ok(await pg.evaluate(ASK), 'the offer comes after two sessions')
    await pg.locator('.banner[data-notice="pwa-offer"] button', has_text='Not now').click()
    c.ok(not await pg.evaluate(ASK) and await pg.evaluate("() => M.store.hasFlag('pwa-offer')"), 'Not now: never again')
    await pg.evaluate("() => M.app.go('backup')")
    await pg.click('[data-act="reset"]'); await pg.click('[data-act="reset-confirm"]')
    c.ok(await pg.evaluate("() => !M.store.hasFlag('pwa-offer')") and not await pg.evaluate(ASK), 'Delete everything: the mark is gone, and no offer to a player without sessions')
    await pg.reload(); await ready(pg)
    c.ok(await pg.evaluate("() => !M.store.hasFlag('pwa-offer')"), 'also after a reload')
    await pg.evaluate(two)
    c.ok(await pg.evaluate(ASK), 'after two new sessions it is offered once more')
    await pg.evaluate("() => M.app.go('backup')")
    await pg.click('[data-act="reset"]'); await pg.click('[data-act="reset-confirm"]')
    c.ok(await pg.locator('.banner[data-notice="pwa-offer"]').count() == 0 and await pg.evaluate("() => !M.store.hasFlag('pwa-offer')"), 'an offer still on screen goes with everything else')
    await ctx.close()


async def main():
    c = Checks('pwa')
    only = sys.argv[1] if len(sys.argv) > 1 else ''
    httpd, port = serve()
    base = 'http://127.0.0.1:%d/' % port
    text, files = sw_files()
    STATE['lazy'] = {f[0] for f in files['lazy']}
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for fn in (first_version, scenario_update, scenario_texts, scenario_boxed, scenario_iphone, scenario_reset):
                if only and only not in fn.__name__:
                    continue
                STATE.update(sw=None, hold=None, slow=0)
                try:
                    await fn(b, base, text, files, c)
                except Exception as e:  # one scenario that breaks off must not hide the others
                    c.ok(False, '%s broke off: %s' % (fn.__name__, str(e).split('\n')[0][:200]))
                    if STATE['hold'] is not None:
                        STATE['hold'].set()
            await b.close()
    finally:
        httpd.shutdown()
    return c.done()


async def first_version(b, base, text, files, c):
    """v2.0.1: install, offline, save everything, the update note, the offer, and where nothing registers."""
    version = files['version']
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
    STATE['sw'] = next_version(text, version)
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


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
