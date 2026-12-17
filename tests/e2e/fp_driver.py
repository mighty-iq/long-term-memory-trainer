"""Fresh-player driver: one browser page kept open while an agent plays the app from screenshots only.

Start (holds a browser slot until stopped):
    tools/with-browser.sh python3 tests/e2e/fp_driver.py serve --app <path to an html file> --size 390x844 [--dark] [--veteran <words met>] &
Then, one command per call (each prints what changed and the path of a fresh screenshot):
    python3 tests/e2e/fp_driver.py shot              screenshot + the visible buttons, fields and texts
    python3 tests/e2e/fp_driver.py click "<text>"    click the visible control whose text or label contains <text>
    python3 tests/e2e/fp_driver.py tap <x> <y>       click at viewport coordinates (CSS pixels)
    python3 tests/e2e/fp_driver.py type "<text>"     type into the focused field
    python3 tests/e2e/fp_driver.py key <Key>         press a key (Enter, Escape, Tab, Space, ArrowLeft, …)
    python3 tests/e2e/fp_driver.py wait <ms>         wait, then screenshot
    python3 tests/e2e/fp_driver.py stop              close the browser and free the slot
Audio cannot be heard: the page is opened with captions on, so spoken clips show as a caption line.
Screenshots go to /tmp/fp/<session>/NNN.png. The driver never reveals source code or the page's internals.
"""
import json, os, socket, sys, time, pathlib, asyncio

SOCK = os.environ.get("FP_SOCK", "/tmp/fp/driver.sock")
OUT = pathlib.Path(os.environ.get("FP_OUT", "/tmp/fp/shots"))

LIST_JS = """() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth && s.visibility !== 'hidden' && s.display !== 'none'; };
  const name = (el) => (el.getAttribute('aria-label') || el.innerText || el.value || el.placeholder || '').replace(/\\s+/g, ' ').trim().slice(0, 60);
  const ctl = [...document.querySelectorAll('button, a[href], input, textarea, select, [role=button], [tabindex="0"]')].filter(vis)
    .map((el) => { const r = el.getBoundingClientRect(); return (el.disabled ? '(disabled) ' : '') + '[' + name(el) + '] @' + Math.round(r.left + r.width / 2) + ',' + Math.round(r.top + r.height / 2); });
  // visible text only: leave out visually hidden nodes (screen-reader live regions keep the last verdict)
  const hidden = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0 || r.width < 2 || r.height < 2 || e.hidden) return true; } return false; };
  const parts = []; const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = tw.nextNode()); ) { const t = n.textContent.replace(/\\s+/g, ' ').trim(); if (t && !hidden(n.parentElement)) parts.push(t); }
  const txt = parts.join('\\n').slice(0, 1500);
  return { controls: ctl.slice(0, 60), text: txt, scrollable: document.scrollingElement.scrollHeight > innerHeight + 2 };
}"""

async def serve(app, size, dark, veteran=0):
    from playwright.async_api import async_playwright
    OUT.mkdir(parents=True, exist_ok=True)
    w, h = (int(x) for x in size.split("x"))
    n = [0]
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        ctx = await browser.new_context(viewport={"width": w, "height": h}, color_scheme="dark" if dark else "light", has_touch=w < 800)
        page = await ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)[:200]))
        url = pathlib.Path(app).resolve().as_uri() + "?captions=1"
        await page.goto(url)
        await page.wait_for_timeout(1200)
        if veteran:
            # a returning player's history (test setup only, never seen by the player): weeks of sessions played by a
            # simulated learner through the app's own session core until <veteran> words are met, the last one 6 days
            # ago (tests/e2e/fp_veteran.js; the earlier seed had no success history, so a 200-word returner read 0 kept,
            # 0 lit and Level 1)
            here = pathlib.Path(__file__).resolve().parent
            if await page.locator("#welcome-go").count():
                await page.click("#welcome-go")
            await page.add_script_tag(path=str(here.parent / "sim" / "learner.js"))
            await page.add_script_tag(path=str(here / "fp_veteran.js"))
            info = await page.evaluate("(o) => M.fpVeteran.seed(o)", {"words": veteran})
            print("veteran history:", json.dumps({k: info[k] for k in ("days", "sessions", "words", "kana", "items")}), flush=True)
            await page.evaluate("() => { M.store.setSettings({ minutes: 10 }); M.store.save && M.store.save('fp'); }")
            await page.reload(); await page.wait_for_timeout(1500)

        async def snap():
            n[0] += 1
            path = OUT / ("%03d.png" % n[0])
            await page.screenshot(path=str(path))
            info = await page.evaluate(LIST_JS)
            info["screenshot"] = str(path)
            if errors:
                info["page_errors"] = errors[-3:]
            return info

        async def handle(cmd):
            op, args = cmd.get("op"), cmd.get("args", [])
            if op == "shot":
                return await snap()
            if op == "click":
                t = args[0]
                loc = page.locator("button, a[href], input, [role=button], [tabindex='0'], label").filter(has_text=t)
                cnt = await loc.count()
                target = None
                for i in range(cnt):
                    if await loc.nth(i).is_visible():
                        target = loc.nth(i); break
                if target is None:
                    lab = page.get_by_label(t)
                    if await lab.count() and await lab.first.is_visible():
                        target = lab.first
                if target is None:
                    return {"error": "no visible control contains: " + t, **(await snap())}
                await target.click(timeout=3000)
                await page.wait_for_timeout(600)
                return await snap()
            if op == "tap":
                await page.mouse.click(float(args[0]), float(args[1])); await page.wait_for_timeout(600); return await snap()
            if op == "type":
                await page.keyboard.type(args[0], delay=40); await page.wait_for_timeout(300); return await snap()
            if op == "key":
                await page.keyboard.press(args[0]); await page.wait_for_timeout(600); return await snap()
            if op == "wait":
                await page.wait_for_timeout(min(20000, int(args[0]))); return await snap()
            return {"error": "unknown command " + str(op)}

        if os.path.exists(SOCK):
            os.unlink(SOCK)
        srv = await asyncio.start_unix_server(lambda r, wr: client(r, wr), path=SOCK)
        stop = asyncio.Event()

        async def client(reader, writer):
            data = await reader.read(65536)
            cmd = json.loads(data.decode())
            if cmd.get("op") == "stop":
                writer.write(b'{"ok":true}'); await writer.drain(); writer.close(); stop.set(); return
            try:
                res = await handle(cmd)
            except Exception as e:  # report and keep the page alive
                res = {"error": str(e)[:300]}
            writer.write(json.dumps(res, ensure_ascii=False).encode()); await writer.drain(); writer.close()

        async with srv:
            await stop.wait()
        await browser.close()

def send(op, args):
    s = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    for _ in range(60):
        try:
            s.connect(SOCK); break
        except OSError:
            time.sleep(1)
    s.sendall(json.dumps({"op": op, "args": args}).encode())
    s.shutdown(socket.SHUT_WR)
    buf = b""
    while True:
        chunk = s.recv(65536)
        if not chunk:
            break
        buf += chunk
    res = json.loads(buf.decode() or "{}")
    if "controls" in res:
        print("screenshot:", res.get("screenshot"))
        if res.get("error"):
            print("error:", res["error"])
        if res.get("page_errors"):
            print("page errors:", res["page_errors"])
        print("page needs scrolling:" , res.get("scrollable"))
        print("controls (text @x,y):")
        for c in res["controls"]:
            print("  ", c)
        print("visible text:\n" + res.get("text", ""))
    else:
        print(json.dumps(res, ensure_ascii=False))

if __name__ == "__main__":
    a = sys.argv[1:]
    if not a:
        print(__doc__); sys.exit(0)
    if a[0] == "serve":
        app = a[a.index("--app") + 1]
        size = a[a.index("--size") + 1] if "--size" in a else "390x844"
        pathlib.Path(SOCK).parent.mkdir(parents=True, exist_ok=True)
        vet = int(a[a.index("--veteran") + 1]) if "--veteran" in a else 0
        asyncio.run(serve(app, size, "--dark" in a, vet))
    else:
        send(a[0], a[1:])
