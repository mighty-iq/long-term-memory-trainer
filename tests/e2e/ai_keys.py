"""No key in saves, exports, reports, logs or errors (CONTRACTS-5 §3-§4 a2; PLAN-v2 §6; R11 §3). A key is planted through the
AI helper screen and used for everything the helper does: a test call that the provider refuses with an error message that
echoes the key, a call that fails on the network, questions made for a pasted text, an explanation, a grade, a
passphrase-encrypted "remember". Then every place data stays or leaves is searched for the key and for pieces of it: the
save (localStorage and session storage), the document store (IndexedDB, sidecars included), the backup with and without
documents, the pooled export, the playtest report, the log, the error list, the page itself, and the console.
Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/ai_keys.py"""
import asyncio, json, re, sys
from playwright.async_api import async_playwright
from lib import ROOT, VIEWPORTS, save_json

FAILS, LOG = [], []
def check(cond, msg):
    LOG.append(("ok " if cond else "FAIL ") + msg)
    if not cond:
        FAILS.append(msg)

KEY = "sk-ant-api03-LEAKPROBE7Q2Z-0123456789abcdefGHIJ"
PIECES = [KEY, KEY[7:23], KEY[-14:], "LEAKPROBE7Q2Z"]
URL = (ROOT / "index.html").as_uri()
READY = "document.documentElement.getAttribute('data-ready') === '1'"
TEXT = """Honey bees

Honey bees live in colonies of tens of thousands. Worker bees collect nectar from flowers and carry it home in a special stomach.
In the hive, they pass the nectar from bee to bee and fan it with their wings until most of the water evaporates.
The thick liquid that remains is honey, which the bees seal in wax cells. Sealed honey keeps for years because it holds very little water."""
CASES = ["A gardener sees bees visiting a new flower bed every morning.", "A beekeeper finds a frame of cells capped with wax.", "A jar of honey left open in a damp room starts to change.",
  "A child watches bees beating their wings at the hive entrance.", "A farmer plants clover to help a nearby colony.", "A cook keeps sealed honey in a cupboard for a long time."]

def block(user, name):
    m = re.search(r"<<" + name + r" (\w+)>>\n(.*?)\n<<END " + name + r" \1>>", user, re.S)
    return m.group(2) if m else ""

async def provider(page, state):
    async def handle(route):
        body = json.loads(route.request.post_data or "{}")
        system, user = body.get("system", ""), body["messages"][0]["content"]
        state["n"] += 1
        if state["mode"] == "refuse":
            state["mode"] = "ok"
            await route.fulfill(status=401, headers={ "access-control-allow-origin": "*", "content-type": "application/json" },
                body=json.dumps({ "type": "error", "error": { "type": "authentication_error", "message": "invalid x-api-key: " + KEY } }))
            return
        if state["mode"] == "drop":
            state["mode"] = "ok"
            await route.abort("failed")
            return
        if system.startswith("You write"):
            ideas = re.findall(r"^\[(i\d+)\] (.+)$", block(user, "IDEAS"), re.M)
            out = { "items": [{ "ideaId": i, "kind": "mc", "q": CASES[k % len(CASES)] + " Which option fits, by the text?", "options": ["first case", "second case", "third case", "fourth case"],
                "key": ["first case", "second case", "third case", "fourth case"][k % 4], "quote": t } for k, (i, t) in enumerate(ideas)] }
            state["keys"].update({ x["q"]: x["key"] for x in out["items"] })
        elif system.startswith("You check"):
            qb = block(user, "QUESTIONS")
            out = { "answers": [] }
            for n, kind, q in re.findall(r"^(\d+)\. \((mc|short)\) (.*)$", qb, re.M):
                seg = ("\n" + qb).split(f"\n{n}. (")[1].split("\n" + str(int(n) + 1) + ". (")[0]
                opts = re.findall(r"^\s+\d+\) (.*)$", seg, re.M)
                key = state["keys"].get(q.strip())
                out["answers"].append({ "n": int(n), "pick": opts.index(key) + 1 if key in opts else 0, "answer": "", "single": True, "level": "apply" })
        elif system.startswith("You grade"):
            out = { "verdict": "partly", "missing": "the wax seal", "quote": "", "ideas": [] }
        elif system.startswith("You explain"):
            out = { "text": "Sealed honey keeps because it holds very little water." }
        else:
            out = { "ok": True }
        await route.fulfill(status=200, headers={ "access-control-allow-origin": "*", "content-type": "application/json" },
            body=json.dumps({ "content": [{ "type": "text", "text": json.dumps(out) }], "usage": { "input_tokens": 9, "output_tokens": 9 }, "model": "stand-in", "stop_reason": "end_turn" }))
    await page.route("https://api.anthropic.com/**", handle)

SINKS = """async () => {
  const out = {};
  const dump = (s) => { const o = {}; try { for (let i = 0; i < s.length; i++) { const k = s.key(i); o[k] = s.getItem(k); } } catch (e) { o.__err = String(e); } return o; };
  out.local = JSON.stringify(dump(localStorage));
  out.session = JSON.stringify(dump(sessionStorage));
  out.docMemory = JSON.stringify(M.docstore._rt.cache);
  out.idb = await new Promise((ok) => { try { const r = indexedDB.open('machi-docs'); r.onsuccess = () => { try { const tx = r.result.transaction('docs', 'readonly'); const g = tx.objectStore('docs').getAll(); g.onsuccess = () => ok(JSON.stringify(g.result)); g.onerror = () => ok('err'); } catch (e) { ok('none ' + e.message); } }; r.onerror = () => ok('err'); } catch (e) { ok('none'); } });
  out.backup = M.store.exportText();
  out.backupFull = await M.store.exportFull();
  out.pool = JSON.stringify(M.pool.record(M.store.state, { now: Date.now(), tz: new Date().getTimezoneOffset() }));
  out.playtest = M.app.playtest && M.app.playtest.report ? M.app.playtest.report() : 'none';
  out.log = JSON.stringify(M.store.state.log);
  out.errors = JSON.stringify(typeof M.errors.list === 'function' ? M.errors.list() : M.errors.list);
  out.recent = JSON.stringify(M.ai.recent());
  out.page = document.documentElement.outerHTML + ' ' + Array.from(document.querySelectorAll('input,textarea')).map((i) => i.value).join(' ');
  return out;
}"""

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        ctx = await browser.new_context(viewport=VIEWPORTS["phone"], has_touch=True)
        page = await ctx.new_page()
        page.set_default_timeout(60000)
        console = []
        page.on("console", lambda m: console.append(m.text))
        page.on("pageerror", lambda e: console.append("pageerror: " + str(e)))
        state = { "mode": "refuse", "n": 0, "keys": {} }
        await provider(page, state)
        await page.goto(URL, timeout=120000)
        await page.wait_for_function(READY, timeout=120000)
        await page.evaluate("() => { if (M.app.chimera && M.app.chimera.closeLight) M.app.chimera.closeLight(); if (M.ui.dialog) M.ui.dialog.closeAll(); M.app.go('ai'); }")
        await page.click('[data-act="ai-on"]')
        await page.fill('#ai-key', KEY)
        await page.click('[data-act="ai-key-save"]')
        # a refusal whose message echoes the key, then a dropped connection, then a working test call
        await page.click('[data-act="ai-test"]')
        await page.wait_for_function("() => /Refused/.test(document.querySelector('.ai-msg').textContent)", timeout=20000)
        shown = await page.locator(".ai-msg").inner_text()
        check(not any(x in shown for x in PIECES) and "[key]" in shown, f"the refusal shows with the key scrubbed ({shown[:90]})")
        state["mode"] = "drop"
        await page.click('[data-act="ai-test"]')
        await page.wait_for_function("() => /reach/.test(document.querySelector('.ai-msg').textContent)", timeout=20000)
        await page.click('[data-act="ai-test"]')
        await page.wait_for_function("() => /answered/.test(document.querySelector('.ai-msg').textContent)", timeout=20000)
        # remember with a passphrase
        await page.locator('details.ai-more summary', has_text="Remember").click()
        await page.fill('#ai-pass', 'bee hive lantern')
        await page.click('[data-act="ai-remember"]')
        await page.wait_for_function("() => !!localStorage.getItem('machi:ai:key:anthropic')", timeout=20000)
        # the Shelf: a pasted text gets questions; an explanation and a grade
        await page.evaluate("p => M.app.go('shelf', p)", { "view": "add", "mode": "paste" })
        await page.fill(".sh-paste", TEXT)
        await page.locator("[data-act=add]").first.click()
        await page.wait_for_selector(".page.shelf[data-view=book]")
        doc = await page.evaluate("() => Object.keys(M.store.state.mat.docs)[0]")
        await page.wait_for_function("d => M.shelfAI.count(d) > 0 && !['queued', 'running'].includes((M.shelfAI.status(d) || {}).state)", arg=doc, timeout=60000)
        r = await page.evaluate("""async () => {
          const e = await M.ai.run('explain', { target: 'water', answer: 'wax', diff: [{ op: 'sub', a: 'water', b: 'wax' }], lang: 'en', source: 'Sealed honey keeps for years because it holds very little water.' });
          const g = await M.ai.run('grade', { question: 'Recall', key: 'k', answer: 'bees make honey', source: 'Bees make honey from nectar.', lang: 'en' });
          M.store.save('test');
          return [e.ok, g.ok]; }""")
        check(r == [True, True], f"explain and grade ran ({r})")
        check(state["n"] >= 6, f"the provider saw the calls ({state['n']})")
        sinks = await page.evaluate(SINKS)
        for name, text in sinks.items():
            hit = [x for x in PIECES if x in (text or "")]
            check(not hit, f"no key in {name} ({len(text or '')} characters searched)")
        check("machi:ai:key:anthropic" in sinks["local"], "the encrypted record is where it should be (and holds no key, above)")
        check("sk-ant" not in sinks["backup"] and "sk-ant" not in sinks["backupFull"] and "sk-ant" not in sinks["pool"], "no key-shaped text in the exports")
        hit = [c for c in console if any(x in c for x in PIECES)]
        check(not hit, f"no key in the console ({hit[:1]})")
        # "Delete everything" (review C1/C10): texts, AI questions, the key (memory and device), the helper's settings and count
        check(sinks["idb"].count('"id"') >= 2 and "~ai" in sinks["idb"], "before the reset the database holds the text and its AI questions")
        await page.evaluate("() => M.app.go('you')")
        await page.click('.you a[data-go="backup"]')
        await page.click('[data-act="reset"]'); await page.click('[data-act="reset-confirm"]')
        await page.wait_for_function("() => M.docstore.list().length === 0", timeout=20000)
        await page.wait_for_timeout(500)
        after = await page.evaluate(SINKS)
        gone = await page.evaluate("() => ({ key: M.aiKeys.has('anthropic'), kept: M.aiKeys.remembered('anthropic'), on: M.ai.status().on, calls: M.ai.usage().calls, side: M.docstore.peek(%s), store: Object.keys(localStorage).filter((k) => k.indexOf('machi:ai:') === 0) })" % json.dumps(doc + "~ai"))
        check(after["idb"] == "[]", f"the database is empty after Delete everything ({after['idb'][:80]})")
        check(gone == { "key": False, "kept": False, "on": False, "calls": 0, "side": None, "store": [] }, f"the helper forgot the key, its settings and its count ({gone})")
        save_json("ai-keys.json", { "log": LOG, "sizes": { k: len(v or "") for k, v in sinks.items() } })
        await browser.close()
    print("\n".join(LOG))
    print(f"{len(LOG) - len(FAILS)} ok, {len(FAILS)} failed")
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
