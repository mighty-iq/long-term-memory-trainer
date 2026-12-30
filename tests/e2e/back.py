"""The phone's Back (v2.1), pressed as a person presses it: the browser's own Back (an extension made here calls
chrome.tabs.goBack, which steps over entries a page added without a tap, as Chrome's button and Android's Back do), real
taps, and every read of the page over CDP without a user gesture (Playwright's own evaluate counts as a tap and would hide
the bug). Steps: a page under You, You, Today, out; a session pauses, then ends with its results and its answers kept, then
Today, then out; Resume arms the pause again; an entry with no tap yet waits for the next one (Escape and Shift are no
taps); Forward, a long press on Back and a reload anywhere leave nothing odd behind.
Run: tools/with-browser.sh python3 tests/e2e/back.py      (MACHI_ROOT=<folder> tests another copy of the app)"""
import asyncio, functools, http.server, json, os, pathlib, shutil, socket, sys, tempfile, threading
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, ROOT, VIEWPORTS
from shell_common import Checks

APP = pathlib.Path(os.environ.get('MACHI_ROOT') or ROOT)
WORKER = """self.go = (dir) => new Promise((res) => chrome.tabs.query({}, (ts) => {
  const t = ts.find((x) => /^http:\\/\\/127\\.0\\.0\\.1/.test(x.url || '')); if (!t) return res('no tab');
  (dir < 0 ? chrome.tabs.goBack : chrome.tabs.goForward)(t.id, () => res(chrome.runtime.lastError ? 'closed: ' + chrome.runtime.lastError.message : 'ok')); }));"""


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        if self.path.startswith('/before.html'):
            body = b'<!doctype html><meta name="viewport" content="width=device-width"><title>before</title><p>The page before Machi</p>'
            self.send_response(200); self.send_header('Content-Type', 'text/html'); self.send_header('Content-Length', str(len(body))); self.end_headers()
            self.wfile.write(body)
            return
        return super().do_GET()


def serve():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close()
    httpd = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Handler, directory=str(APP)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, port


class Phone:
    """One tab: taps, Back, Forward and reads that are not a user gesture."""
    def __init__(self, ctx, worker, page, base, mouse=False):
        self.ctx, self.worker, self.page, self.base, self.mouse, self.errors, self.cdp = ctx, worker, page, base, mouse, [], None
        page.on('pageerror', lambda e: self.errors.append(str(e)[:200]))

    async def open(self):
        """Machi opened in this tab, behind it the page before; a player with sessions behind them on Today."""
        self.cdp = self.cdp or await self.ctx.new_cdp_session(self.page)
        await self.page.goto(self.base + 'before.html')
        await self.page.goto(self.base + 'index.html')
        await self.ready()
        for sel in ('#welcome-go', '.light-x'):
            if await self.js("!!document.querySelector('%s')" % sel):
                await self.tap(sel)
        await self.veteran()

    async def start(self):
        await self.tap('#start')
        if not await self.until("M.app.current() === 'session' && !!document.querySelector('[data-t=answer]')"):
            raise RuntimeError('no session after a tap on Start')

    async def js(self, expr):
        r = await self.cdp.send('Runtime.evaluate', {'expression': expr, 'returnByValue': True, 'awaitPromise': True, 'userGesture': False})
        if 'exceptionDetails' in r:
            raise RuntimeError(str(r['exceptionDetails'].get('exception', {}).get('description') or r['exceptionDetails'])[:300])
        return r['result'].get('value')

    async def until(self, expr, seconds=15):
        for _ in range(int(seconds * 20)):
            try:
                if await self.js(expr):
                    return True
            except Exception:
                pass
            await asyncio.sleep(0.05)
        return False

    async def ready(self):
        ok = await self.until("document.documentElement.getAttribute('data-ready') === '1' && !!M.app.current()", 40)
        await asyncio.sleep(0.4)
        return ok

    async def tap(self, sel, wait=0.35):
        at = await self.js("(() => { const e = document.querySelector(%s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()" % json.dumps(sel))
        if not at:
            raise RuntimeError('nothing to tap: ' + sel + ' on ' + str(await self.where()))
        if self.mouse:
            for t in ('mousePressed', 'mouseReleased'):
                await self.cdp.send('Input.dispatchMouseEvent', {'type': t, 'x': at[0], 'y': at[1], 'button': 'left', 'clickCount': 1})
        else:
            await self.cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': at[0], 'y': at[1]}]})
            await self.cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        await asyncio.sleep(wait)

    async def key(self, key, code, vk, text=None):
        down = {'type': 'keyDown' if text else 'rawKeyDown', 'key': key, 'code': code, 'windowsVirtualKeyCode': vk}
        if text:
            down['text'] = text
        await self.cdp.send('Input.dispatchKeyEvent', down)
        await self.cdp.send('Input.dispatchKeyEvent', {'type': 'keyUp', 'key': key, 'code': code, 'windowsVirtualKeyCode': vk})
        await asyncio.sleep(0.1)

    async def press(self, direction=-1):
        """The browser's own Back (or Forward); where the player is afterwards."""
        r = await self.worker.evaluate('(d) => self.go(d)', direction)
        await asyncio.sleep(0.45)
        return 'closed' if r != 'ok' else await self.where()

    async def where(self):
        for _ in range(60):
            try:
                w = await self.js("""location.pathname.endsWith('/before.html') ? 'out' : !window.M || !M.app || !M.app.current || !M.app.current() ? null
                  : M.app.current() + (M.app.current() === 'session' ? (document.querySelector('.dlg.pause') ? ':paused' : ':running') : document.querySelector('.dlg') ? ':sheet' : '')""")
                if w:
                    return w
            except Exception:
                pass
            await asyncio.sleep(0.05)
        return '?'

    async def backs(self, n):
        """n presses of Back without a tap in between: the places it goes through."""
        out = []
        for _ in range(n):
            out.append(await self.press())
            if out[-1] in ('out', 'closed', '?'):
                break
        return ' > '.join(out)

    async def history(self):
        h = await self.cdp.send('Page.getNavigationHistory')
        return h['currentIndex'], h['entries']

    async def long_press(self, steps):
        """An entry picked from the list a long press on Back shows."""
        i, entries = await self.history()
        await self.cdp.send('Page.navigateToHistoryEntry', {'entryId': entries[i - steps]['id']})
        await asyncio.sleep(0.45)
        return await self.where()

    async def reload(self):
        await self.cdp.send('Page.reload')
        await asyncio.sleep(0.5)
        await self.ready()

    async def veteran(self):
        """A player with finished sessions (tabs open, no placement). Every exercise is one button here: the steps of Back do
        not depend on what is asked, and the session's engine records the answers as always."""
        await self.js("""(() => { const st = M.store.state, now = Date.now(), D = 864e5;
          if (!st.sessions.length) for (let i = 0; i < 3; i++) st.sessions.push({ id: 'f' + i, start: now - (3 - i) * D, end: now - (3 - i) * D + 6e5, activeMs: 6e5, n: 40, correct: 34, newN: 6 });
          const rec = (n) => ({ fsrs: { S: 8, D: 5, last: now - n * D, reps: 4, lapses: 0 }, actr: { alpha: 0.3, enc: [] }, ctx: [], ctxOk: [], succ: [], first: now - 30 * D, seen: now - n * D, upd: now - n * D });
          if (!Object.keys(st.items).length) { M.content.kana.forEach((k) => { if (k.kind !== 'small') st.items[k.id + '#kana'] = rec(3); }); M.content.words.slice(0, 60).forEach((w) => { st.items[w.id + '#mean'] = rec(9); }); }
          M.store.flag('placement', true); M.store.setSettings({ minutes: 5 }); if (M.app.runner.interrupted()) M.app.runner.endInterrupted();
          const one = { title: 'Test', render: (t, host) => host.el.appendChild(M.ui.button('Answer', (ev) => host.done({ correct: true, given: 'x', ev }), { cls: 'primary big', data: { t: 'answer' } })) };
          M.ex.ids().forEach((id) => M.ex.register(id, one));
          M.store.save('test'); M.app.go('home'); })()""")
        await asyncio.sleep(0.3)

    async def answer(self):
        """Answers the open trial on the screen; False when the session offers none."""
        if not await self.until("(() => { const R = M.app.runner._R(); return R && !R.paused && R.phase === 'trial' && !!document.querySelector('[data-t=answer]'); })()", 10):
            return False
        n = await self.js("M.app.runner._R().run.n")
        await self.tap('[data-t=answer]')
        if await self.js("(() => { const R = M.app.runner._R(); return !!R && R.run.n === %d && R.phase === 'feedback' && !!document.querySelector('.fb .fb-next'); })()" % (n + 1)):
            await self.tap('.fb .fb-next')
        return await self.js("M.app.runner._R().run.n") > n


# ---- what Back must do ----
async def pages(f, c):
    await f.tap('#tabs a[data-go="you"]'); await f.tap('.you a[data-go="settings"]')
    c.ok(await f.where() == 'settings', 'Training opened by taps')
    got = await f.backs(4)
    c.ok(got == 'you > home > out', 'Back on Training: You, Today, out (%s)' % got)


async def pages_backup(f, c):
    await f.tap('#tabs a[data-go="you"]'); await f.tap('.you a[data-go="backup"]')
    got = await f.backs(4)
    c.ok(got == 'you > home > out', 'Back on Backup: You, Today, out (%s)' % got)


async def pages_meters(f, c):
    await f.tap('#tabs a[data-go="town"]'); await f.tap('.townv a[data-go="meters"]')
    got = await f.backs(4)
    c.ok(got == 'town > home > out', 'Back on Meters: Town, Today, out (%s)' % got)


async def round_trips(f, c):
    await f.tap('#tabs a[data-go="you"]'); await f.tap('.you a[data-go="settings"]'); await f.tap('.settings a[data-go="you"]'); await f.tap('#tabs a[data-go="town"]')
    got = await f.backs(1)
    c.ok(got == 'home', 'after the page\'s own "← You" and another tab: Today (%s)' % got)
    await f.tap('#tabs a[data-go="town"]'); await f.tap('#tabs a[data-go="home"]')
    got = await f.backs(2)
    c.ok(got == 'out', 'Back on Today after a round trip by the tabs leaves in one press (%s)' % got)


async def session(f, c):
    before = await f.js("M.store.state.sessions.length")
    await f.start()
    n = 0
    for _ in range(4):
        n += 1 if await f.answer() else 0
    c.ok(n == 4, 'four answers given (%s)' % n)
    got = await f.press()
    c.ok(got == 'session:paused', 'Back in a session pauses it (%s)' % got)
    got = await f.press()
    kept = await f.js("(() => { const s = M.store.state.sessions, r = s[s.length - 1]; const d = M.store.readFrom(localStorage); return { rows: s.length, n: r && r.n, stored: d.sessions.length, log: d.log.length }; })()") if got == 'results' else {}
    c.ok(got == 'results', 'Back again ends it and shows the results (%s)' % got)
    c.ok(kept.get('rows') == before + 1 and kept.get('n') == 4 and kept.get('stored') == before + 1 and kept.get('log', 0) >= 1, 'its answers are kept and stored (%s)' % kept)
    got = await f.backs(2)
    c.ok(got == 'home > out', 'then Today, then out (%s)' % got)


async def resume(f, c):
    await f.start()
    for k in range(3):
        got = await f.press()
        c.ok(got == 'session:paused', 'pause %d by Back (%s)' % (k + 1, got))
        await f.tap('#pause-resume')
        c.ok(await f.where() == 'session:running', 'Resume %d goes on' % (k + 1))
    await f.tap('.pause-btn'); await f.tap('#pause-end')
    got = await f.where()
    c.ok(got == 'results', 'the pause button, then End session (%s)' % got)
    got = await f.backs(3)
    c.ok(got == 'home > out', 'after End: Today, out (%s)' % got)


async def no_tap(f, c):
    """Escape closes the pause and is no tap, nor is Shift; the next tap adds what is missing."""
    await f.start(); await f.answer(); await f.press()
    await f.key('Escape', 'Escape', 27)
    c.ok(await f.where() == 'session:running', 'Escape goes on with the session')
    await f.key('Shift', 'ShiftLeft', 16)
    await asyncio.sleep(0.6)
    i, entries = await f.history()
    c.ok(len(entries) - 1 == i + 1, 'nothing is added without a tap: the entry above is still the old one (%d of %d)' % (i, len(entries)))
    await f.answer()
    await asyncio.sleep(0.5)
    j, entries = await f.history()
    c.ok(j == i + 1 and len(entries) == j + 1, 'the next tap adds the missing entry (%d, then %d of %d)' % (i, j, len(entries)))
    got = await f.backs(5)
    c.ok(got == 'session:paused > results > home > out', 'and Back takes every step again (%s)' % got)


async def forward(f, c):
    await f.tap('#tabs a[data-go="you"]'); await f.tap('.you a[data-go="settings"]'); await f.press()
    got = await f.press(1)
    c.ok(got == 'settings', 'Forward opens the page again (%s)' % got)
    got = await f.backs(2)
    c.ok(got == 'you > home', 'and Back still takes one step a press (%s)' % got)
    await f.start(); await f.answer(); await f.press()
    got = await f.press(1)
    c.ok(got == 'session:running', 'Forward from the pause goes on with the session (%s)' % got)
    got = await f.backs(2)
    c.ok(got == 'session:paused > results', 'Back pauses and ends it as before (%s)' % got)
    got = await f.press(1)
    c.ok(got == 'results', 'Forward cannot bring an ended session back: nothing changes (%s)' % got)
    got = await f.backs(1)
    c.ok(got == 'home', 'and one Back leads to Today (%s)' % got)
    got = await f.press(1)
    c.ok(got == 'home', 'Forward to old results: still Today (%s)' % got)
    got = await f.backs(2)
    c.ok(got == 'out', 'and one Back leaves (%s)' % got)


async def long_press(f, c):
    await f.tap('#tabs a[data-go="you"]'); await f.tap('.you a[data-go="settings"]')
    got = await f.long_press(2)
    c.ok(got == 'home', 'a long press from Training to Today (%s)' % got)
    await f.start(); await f.answer()
    got = await f.long_press(3)
    c.ok(got == 'session:paused', 'a long press never ends a running session: it pauses (%s)' % got)
    await f.tap('#pause-resume')
    got = await f.backs(5)
    c.ok(got == 'session:paused > results > home > out', 'after it every step is back (%s)' % got)


async def reloads(f, c, name, taps):
    for sel in taps:
        await f.tap(sel, 0.6)
    await f.reload()
    got = await f.where()
    c.ok(got == 'home', 'a reload in %s starts at Today (%s)' % (name, got))
    i, entries = await f.history()
    c.ok(entries[i]['url'].endswith('#today') and entries[i - 1]['url'].endswith('before.html'), 'on its first entry (%s)' % [e['url'].rsplit('/', 1)[-1] for e in entries[:i + 1]])
    got = await f.backs(2)
    c.ok(got == 'out', 'and Back leaves in one press (%s)' % got)


async def sheet(f, c):
    await f.tap('#tabs a[data-go="town"]')
    await f.js("(() => { M.ui.dialog({ title: 'A sheet', sheet: true, body: document.createElement('p'), actions: [{ label: 'Close' }] }); })()")
    await f.tap('.dlg .dlg-title')
    got = await f.backs(4)
    c.ok(got == 'town > home > out', 'Back closes an open sheet, then goes on (%s)' % got)

PHONE = [('pages', pages), ('backup', pages_backup), ('meters', pages_meters), ('round trips', round_trips), ('session', session), ('resume', resume), ('no tap', no_tap), ('forward', forward),
         ('long press', long_press), ('sheet', sheet),
         ('reload Training', lambda f, c: reloads(f, c, 'Training', ['#tabs a[data-go="you"]', '.you a[data-go="settings"]'])),
         ('reload session', lambda f, c: reloads(f, c, 'a session', ['#start'])), ('reload pause', lambda f, c: reloads(f, c, 'a paused session', ['#start', '.pause-btn']))]


async def main():
    c = Checks('back')
    only = sys.argv[1] if len(sys.argv) > 1 else ''
    httpd, port = serve()
    base = 'http://127.0.0.1:%d/' % port
    tmp = pathlib.Path(tempfile.mkdtemp(prefix='machi-back-'))
    ext = tmp / 'ext'
    ext.mkdir()
    (ext / 'manifest.json').write_text(json.dumps({'manifest_version': 3, 'name': 'Back button', 'version': '1', 'permissions': ['tabs'], 'background': {'service_worker': 'worker.js'}}))
    (ext / 'worker.js').write_text(WORKER)
    try:
        async with async_playwright() as p:
            for tag, mouse, jobs in (('phone', False, PHONE), ('mouse', True, [('pages', pages), ('session', session)])):
                ctx = await p.chromium.launch_persistent_context(str(tmp / tag), channel='chromium', headless=True, viewport=VIEWPORTS['desktop' if mouse else 'phone'], has_touch=not mouse,
                                                                 args=['--disable-extensions-except=%s' % ext, '--load-extension=%s' % ext])
                worker = ctx.service_workers[0] if ctx.service_workers else await ctx.wait_for_event('serviceworker', timeout=20000)
                f = Phone(ctx, worker, ctx.pages[0] if ctx.pages else await ctx.new_page(), base, mouse)
                for name, job in jobs:
                    if only and only not in name:
                        continue
                    c.tag = tag + ', ' + name
                    try:
                        await f.open()
                        await job(f, c)
                    except Exception as e:
                        c.ok(False, '%s: stopped (%s)' % (c.tag, str(e)[:160]))
                c.ok(not f.errors, tag + ': no page errors (%s)' % f.errors[:3])
                await ctx.close()
    finally:
        httpd.shutdown()
        shutil.rmtree(tmp, ignore_errors=True)
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
