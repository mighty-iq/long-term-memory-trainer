"""Helpers for the exercise browser tests: read what is on screen (placement step, practice round, trial, reproduce
step, feedback) and act on it through the page's own controls, by pointer or by keyboard only.
The right answer is read from the trial spec (M.app.runner._R().trial) or from the exercise's test hooks."""
import json, re
from lib import OUT, VIEWPORTS, app_url

# Date.now() moves with the test's simulated practice time (window.__machiShift(ms)), so the engine's timeline (ACT-R
# re-presentations, FSRS stamps) matches the active-time clock that the test advances. Installed before the app loads
# because the store keeps a reference to Date.now. Touches no storage.
SHIFT = "(() => { const real = Date.now.bind(Date); let off = 0; Date.now = function () { return real() + off; }; window.__machiShift = (ms) => { off += ms; }; })();"

async def open_app(browser, vp="phone", scheme="light", test=False):
    ctx = await browser.new_context(viewport=VIEWPORTS[vp], color_scheme=scheme, has_touch=vp != "desktop")
    await ctx.add_init_script(SHIFT)
    page = await ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    await page.goto(app_url(test=test))
    return ctx, page, errors

async def advance(pf, ms):
    """Simulated practice time: the session's active clock and Date.now() both move on by ms."""
    await pf.evaluate("ms => { const R = M.app.runner && M.app.runner._R(); if (R) R.clock.add(ms); if (window.__machiShift) window.__machiShift(ms); }", ms)

STATE = """() => {
  const scr = M.app.current();
  const out = { scr, plc: M.exPlacement && M.exPlacement._step, gate: M.exGate && M.exGate.current() };
  if (scr !== 'session') return out;
  const R = M.app.runner._R();
  if (!R || !R.trial) return Object.assign(out, { none: true });
  const t = R.trial, it = t.item || {};
  const prac = M.exTutor.current();
  return Object.assign(out, {
    phase: R.phase, n: R.run.n, id: t.id, ex: t.ex, fmt: t.fmt, facet: t.facet, dir: t.dir || null, tphase: t.phase,
    answerIdx: t.answerIdx == null ? null : t.answerIdx, answer: t.answer, options: t.options || null, tiles: t.tiles || null,
    item: { id: it.id, ch: it.ch || null, romaji: it.romaji || null, kana: it.kana || null, lemma: it.lemma || null, gloss: it.gloss || null },
    check: t.check ? t.check.kind : null,
    prac: prac ? Object.assign({}, prac) : null,
    pracEnd: !!document.querySelector('.trial .ex-prac-end'),
    meet: M.exMeet._cur ? Object.assign({}, M.exMeet._cur) : null,
    aopts: !!document.querySelector('.trial .aopts'),
    letters: !!document.querySelector('.trial .kn-letters'),
    repro: !!document.querySelector('.repro:not(.done)'),
    reproAopts: !!document.querySelector('.repro .aopts'),
    reproLetters: !!document.querySelector('.repro .kn-letters'),
    reproTiles: !!document.querySelector('.repro .tile-grid'),
    reproInput: !!document.querySelector('.repro .rmj-input'),
    next: !!document.querySelector('.fb .fb-next'),
    active: R.clock.read()
  });
}"""

async def state(pf):
    return await pf.evaluate(STATE)

async def units(pf, s):
    return await pf.evaluate("a => M.ui.kanaUnits(a, M.content)", s)

async def fits(pf):
    return await pf.evaluate("() => document.documentElement.scrollHeight <= window.innerHeight + 1 && document.documentElement.scrollWidth <= window.innerWidth + 1")

async def overflow(pf):
    """Which elements stick out below the viewport (for failure messages)."""
    return await pf.evaluate("""() => { const H = innerHeight; const out = [];
      document.querySelectorAll('.trial *, .fb *, .plc *').forEach(e => { const r = e.getBoundingClientRect(); if (r.bottom > H + 1 && r.height) out.push((e.className || e.tagName) + ':' + Math.round(r.bottom)); });
      return { sh: document.documentElement.scrollHeight, ih: H, out: out.slice(0, 6) }; }""")

async def tap_tiles(pf, scope, seq):
    for ch in seq:
        await pf.click(f'{scope} .tile:not([disabled]) >> text="{ch}"')
    await pf.click(f'{scope} .tile-ok')

def typed_value(s, right=True):
    """What to type for the open scored trial (or 'zzq' for a wrong answer)."""
    if not right:
        return "zzq"
    if s["ex"] == "kana":
        return s["item"]["romaji"]
    if s["check"] == "meaning":
        return s["item"]["gloss"][0]
    return s["item"]["romaji"]

async def key_pick(pf, idx):
    await pf.keyboard.press(str(idx + 1))

async def focused(pf):
    return await pf.evaluate("() => { const a = document.activeElement; return a ? (a.getAttribute('data-act') || a.getAttribute('data-prac') || a.className || a.tagName) : null; }")

async def press_enter_on(pf, what):
    """Keyboard only: the control must already have focus; Enter activates it."""
    f = await focused(pf)
    await pf.keyboard.press("Enter")
    return f

async def act(pf, s, right=True, kb=False):
    """Do one step of whatever the session screen shows. Returns a short label of what was done."""
    if s.get("phase") == "feedback" and s.get("next"):
        # hold the auto-advance first: a click in a slow frame (the 29 MB single file in srcdoc takes 1.5-1.8 s) races the 1.2 s timer
        held = await pf.evaluate("() => { const R = M.app.runner._R(); if (!R || R.phase !== 'feedback') return false; clearTimeout(R.timer); return true; }")
        if not held:
            return "auto"
        if kb:
            await pf.keyboard.press("Enter")
        else:
            await pf.click('.fb .fb-next')
        return "next"
    if s.get("phase") == "repro" and s.get("repro"):
        return await reproduce(pf, s, kb)
    if s.get("phase") != "trial":
        return "wait"
    if (s.get("ex") or "").startswith("wfw"):
        # Word for word has screens of its own: one player for all suites (wf_act below)
        return await wf_act(pf, await pf.evaluate(WF_SCREEN), right=right) or "wait"
    if s.get("pracEnd"):
        if kb:
            await press_enter_on(pf, "continue")
        else:
            await pf.click('[data-prac="continue"]')
        return "prac-continue"
    if await pf.locator('.trial .stk-ask [data-conf]').count():
        # a Stakes block: after the answer, say how sure you are (the answer and its verdict come after this step)
        if kb:
            await pf.keyboard.press("1")  # the row's keys: 1 is "just guessing"
        else:
            await pf.click('.trial .stk-ask [data-conf]:last-of-type' if right else '.trial .stk-ask [data-conf]')
        return "stakes-confidence"
    if await pf.locator('.trial .stk-card [data-prac="continue"]').count():
        # the Stakes card ("how it works") opens the first Stakes block in front of that block's first trial, whatever its exercise
        if kb:
            await press_enter_on(pf, "continue")
        else:
            await pf.click('.trial .stk-card [data-prac="continue"]')
        return "stakes-card"
    if s.get("ex") in ("twins", "flow", "ear") and await pf.locator('.trial.is-prac').count():
        # an intro card of Twins, Flow or Ear (demo steps, practice trials that do not count): answer the practice, then continue
        ans = await pf.evaluate("() => { const e = document.querySelector('.trial.is-prac'); return e ? e.getAttribute('data-prac-ans') : null; }")
        if ans is not None and await pf.locator('.trial .opt:not([aria-disabled="true"])').count():
            await pf.click(f'.trial .opt[data-i="{ans}"]')
            return "intro-practice"
        await pf.click('[data-prac="continue"]')
        return "intro-continue"
    p = s.get("prac")
    if p:
        return "prac-" + await answer_layout(pf, s, p.get("answerIdx"), p.get("answer"), p.get("tiles"), p.get("typed"), kb, practice=True)
    if s["fmt"] == "study" and s["ex"] == "kana":
        if kb:
            await press_enter_on(pf, "said")
        else:
            await pf.click('.trial [data-act="said"]')
        return "kana-study"
    if s["ex"] == "meet":
        m = s.get("meet") or {}
        if m.get("step") == "guess":
            i = m["answerIdx"] if right else (m["answerIdx"] + 1) % len(m["options"])
            if kb:
                await key_pick(pf, i)
            else:
                await pf.click(f'.trial .opt[data-i="{i}"]')
            return "meet-guess"
        if m.get("step") == "reveal":
            if kb:
                await press_enter_on(pf, "said")
            else:
                await pf.click('.trial [data-act="said"]')
            return "meet-reveal"
        if m.get("step") == "self":
            if m.get("n", 2) == 1:
                if kb:
                    await press_enter_on(pf, "self")
                else:
                    await pf.click('.trial [data-act="self"]')
            elif kb:
                await key_pick(pf, 0)
            else:
                await pf.click('.trial .opt[data-i="0"]')
            return "meet-self"
        return "wait"
    idx = s["answerIdx"]
    if idx is not None and not right:
        idx = (idx + 1) % len(s["options"])
    return await answer_layout(pf, s, idx, s.get("answer"), None, typed_value(s, right), kb, right=right)

async def answer_layout(pf, s, idx, answer, tiles_answer, typed, kb, practice=False, right=True):
    if await pf.locator('.trial .aopts').count():
        if kb:
            await key_pick(pf, idx)
            await pf.keyboard.press("Enter")
        else:
            await pf.click(f'.trial .aopt[data-i="{idx}"]')
            await pf.click('.trial [data-act="check"]')
        return "sounds"
    if await pf.locator('.trial .choice').count():
        if kb:
            await key_pick(pf, idx)
        else:
            await pf.click(f'.trial .opt[data-i="{idx}"]')
        return "choice"
    if await pf.locator('.trial .tile-grid').count():
        letters = await pf.locator('.trial .kn-letters').count()
        if letters:
            want = (typed if practice else (s["item"]["romaji"] if right else None))
            seq = list(want) if want else None
        else:
            want = answer if practice else (s["answer"] if right else None)
            seq = await units(pf, want) if want else None
        if seq is None:
            await pf.click('.trial .tile:not([disabled]) >> nth=0')
            await pf.click('.trial .tile-ok')
        else:
            await tap_tiles(pf, '.trial', seq)
        return "tiles"
    if await pf.locator('.trial .rmj-input').count():
        if kb:
            await pf.keyboard.type(typed)
            await pf.keyboard.press("Enter")
        else:
            await pf.fill('.trial .rmj-input', typed)
            await pf.press('.trial .rmj-input', "Enter")
        return "type"
    return "none"

async def reproduce(pf, s, kb=False):
    idx = s.get("answerIdx")
    if s.get("reproAopts"):
        if kb:
            await key_pick(pf, idx)
            await pf.keyboard.press("Enter")
        else:
            await pf.click(f'.repro .aopt[data-i="{idx}"]')
            await pf.click('.repro [data-act="check"]')
        return "repro-sounds"
    if await pf.locator('.repro .choice').count():
        if kb:
            await key_pick(pf, idx)
        else:
            await pf.click(f'.repro .opt[data-i="{idx}"]')
        return "repro-choice"
    if s.get("reproLetters"):
        await tap_tiles(pf, '.repro', list(s["item"]["romaji"]))
        return "repro-letters"
    if s.get("reproTiles"):
        await tap_tiles(pf, '.repro', await units(pf, s["answer"]))
        return "repro-tiles"
    if s.get("reproInput"):
        val = typed_value(s, True)
        if kb:
            await pf.keyboard.type(val)
            await pf.keyboard.press("Enter")
        else:
            await pf.fill('.repro .rmj-input', val)
            await pf.press('.repro .rmj-input', "Enter")
        return "repro-type"
    return "repro-none"

# ---------- Word for word: the shared player of a rehearsal (v2.1), used by ex_wfw*.py, the journey and the district suites ----------
WF_SCREEN = """() => {
  const q = (s) => document.querySelector(s), scr = M.app.current();
  const o = { scr };
  if (scr !== 'session') return o;
  const R = M.app.runner._R(), t = R && R.trial, F = q('.wf-frame2');
  o.ex = t && t.ex; o.step = t && t.step; o.n = R ? R.run.n : 0; o.id = t && t.id; o.tut = (t && t.tut) || null;
  o.cur = M.exWfw && M.exWfw._cur ? Object.assign({}, M.exWfw._cur) : null;
  o.spot = M.exWfwSpot && M.exWfwSpot._cur ? Object.assign({}, M.exWfwSpot._cur) : null;
  o.quick = M.exWfwQuick && M.exWfwQuick._cur ? Object.assign({}, M.exWfwQuick._cur) : null;
  o.knock = t && t.step === 'knock' ? t.q.answer : null;
  const s = (c) => !!(F && F.classList.contains(c));
  o.kind = q('.pt-rate') ? 'rate' : F && F.dataset.wf === 'over' ? 'overhear' : s('s-look') ? 'read' : s('s-between') ? 'between' : s('s-hear') ? 'listen' : s('s-cards') ? (o.step === 'pocket' ? 'pocket' : 'cards') : s('s-call') ? 'call'
    : s('s-setup') ? 'setup' : s('s-knock') ? 'knock' : s('s-type') ? 'type' : s('s-letters') ? 'letters' : s('s-tiles') ? 'tiles' : s('s-quick') ? 'quick' : s('s-mark') ? 'mark'
    : s('s-done') ? 'final' : s('s-fix') ? 'fix' : s('s-fixed') ? 'fixed' : s('s-intro') ? 'card' : s('s-spot') ? (q('.wf-spot-end') ? 'spotend' : 'spot')
    : s('s-reveal') ? 'reveal' : s('s-flash') ? 'qread' : 'other';
  o.main = q('.wf-mainbtn') ? { act: q('.wf-mainbtn').dataset.act, off: q('.wf-mainbtn').disabled, text: q('.wf-mainbtn').innerText } : null;
  o.text = (q('.trial') || {}).innerText || '';
  return o;
}"""

def wf_words(text):
    return re.findall(r"\S+", text or "")

def wf_first(w):
    return next((c for c in w.lower() if c.isalnum()), "")

def wf_letters(cur, right=True):
    """What to type for first letters: one letter a word, hard words whole with a space after them. Wrong: the first
    ordinary word gets two wrong letters and the first hard word is another word."""
    out, bad_o, bad_h = "", not right, not right
    hard = set(cur.get("hard") or [])
    for i, w in enumerate(cur["words"]):
        f = wf_first(w)
        if not f: continue
        if i in hard:
            out += ("zebra" if bad_h else re.sub(r"^[^\w]+|[^\w]+$", "", w)) + " "; bad_h = False
        elif bad_o:
            out += "zz" if f != "z" else "qq"; bad_o = False
        else:
            out += f
    return out

class WfHuman:
    """Human time: reading at 4 words a second (at least 1.5 s a screen), typing 3 characters a second, 0.8 s a tap. The
    test acts fast and adds up what a person would need; it also counts taps and typed characters."""
    CPS = 3.0
    def __init__(self): self.ms = 0; self.taps = 0; self.chars = 0; self.by = {}; self.kind = None
    def read(self, text, min_s=1.5): self.ms += max(min_s, len(wf_words(text)) / 4.0) * 1000
    def type(self, s): self.ms += len(s) / self.CPS * 1000; self.chars += len(s); self.by[self.kind] = self.by.get(self.kind, 0) + len(s)
    def tap(self, n=1): self.ms += 800 * n; self.taps += n

def wf_wrongish(text):
    w = wf_words(text)
    return " ".join(w[: max(1, len(w) // 2)])

async def wf_act(page, s, hu=None, right=True, shots=None, tag="", fix=True, prefer=None):
    """One action on the current Word for word screen (s: WF_SCREEN); returns the kind of screen it acted on, None when it
    does not know the screen. right: answer rightly; fix: take Fix it when it is offered; prefer: a card index."""
    hu = hu or WfHuman()
    k = s["kind"]; hu.kind = k
    if shots is not None and k not in shots:
        shots.add(k); await page.screenshot(path=str(OUT / f"wfw-{tag}-{k}.png"))
    main = '.wf-mainbtn:not([disabled])'
    if k == "rate":
        for key in ("fun", "clarity", "diff"):
            await page.click(f'.pt-rate .pt-pt[data-k="{key}"][data-v="4"]')
        await page.click('#pt-save-rating')
    elif k == "card":
        hu.read(s["text"]); hu.tap(); await page.click(main)
    elif k == "read":
        hu.read(s["text"], 2.0); hu.tap(); await page.click('[data-act="hide"]')
    elif k in ("between", "fixed"):
        hu.read(s["text"], 2.0); hu.tap(); await page.click(main)
    elif k == "listen":
        m = s["main"]
        if m["act"] == "play" and not m["off"]: hu.tap(); await page.click('[data-act="play"]')
        elif m["act"] == "got": hu.tap(); await page.click('[data-act="got"]')
        else:
            hu.ms += 3000
            await page.wait_for_function("() => !document.querySelector('.s-hear') || !document.querySelector('.wf-mainbtn').disabled", timeout=20000)
    elif k in ("cards", "pocket"):
        hu.read(s["text"], 1.5); hu.tap(); await page.click(f'.wf-pick[data-i="{prefer or 0}"]')
        await page.wait_for_function("id => { const R = M.app.runner._R(); return !R || !R.trial || R.trial.id !== id || !document.querySelector('.s-cards'); }", arg=s["id"], timeout=4000)
    elif k == "call":
        hu.read(s["text"], 1.0); hu.tap(); await page.click('.wf-calls [data-call="every"]')
    elif k == "setup":
        hu.read(s["text"], 2.0); hu.tap(); await page.click(main)
    elif k == "knock":
        hu.read(s["text"], 2.0); hu.tap(2)
        if not (s["main"] and not s["main"]["off"]): await page.click(f'.wf-knock-opts .opt[data-i="{s["knock"]}"]')
        await page.click(main)
    elif k == "type":
        src = s["quick"] if s.get("ex") == "wfw-quick" and s["quick"] else s["cur"]
        txt = src["text"] if right else wf_wrongish(src["text"])
        if src.get("lang") == "ja": txt = src["kana"] if right else src["kana"][:3]
        hu.read(s["text"], 1.0); hu.type(txt); hu.tap()
        # typed key by key (a fill would look like a keyboard suggestion and void a proof)
        await page.locator('textarea.wf-in').press_sequentially(txt); await page.click('[data-act="check"]')
    elif k == "letters":
        src = s["quick"] if s.get("ex") == "wfw-quick" and s["quick"] else s["cur"]
        txt = wf_letters(src, right)
        hu.read(s["text"].split("·")[0], 1.0); hu.type(txt)
        await page.locator('input.wf-letter').press_sequentially(txt)
    elif k == "tiles":
        chunks = s["cur"]["chunks"]; hu.read(s["text"], 2.0); hu.tap(len(chunks) + 1)
        for i in range(len(chunks)):
            if not right and i == 0: continue
            await page.click(f'.wf-tile[data-k="{i}"]:not([disabled])')
        await page.click('[data-act="check"]')
    elif k == "quick":
        hu.read(s["cur"]["text"], 2.0); hu.tap(); await page.click('[data-act="check-it"]')
    elif k == "mark":
        hu.read(s["text"], 1.5); hu.tap()
        if not right:
            for i in (0, 1): await page.click(f'.wf-mw[data-i="{i}"]'); hu.tap()
        await page.click('[data-act="every"]')
    elif k == "fix":
        ok = right or s["n"] % 2; hu.read("the line again", 1.5)
        if s["cur"].get("fixWords"):  # in the way he answered: letters, the words that broke whole
            txt = wf_letters({"words": s["cur"]["fixWords"], "hard": s["cur"]["fixHard"]}, ok); hu.type(txt)
            await page.locator('input.wf-letter').press_sequentially(txt)
        else:
            txt = s["cur"]["fixText"] if ok else "something else"; hu.type(txt); hu.tap()
            await page.locator('textarea.wf-in').press_sequentially(txt); await page.click('[data-act="fix-done"]')
    elif k == "overhear":
        hu.ms += 3000; hu.tap(); await page.click('[data-act="next"]:not([disabled])', timeout=15000)
    elif k == "final" and s.get("ex") == "wfw-quick" and s.get("step") == "line":
        hu.ms += 1500
        await page.wait_for_function("() => !document.querySelector('[data-wf=\"done\"]')", timeout=8000)
    elif k == "final" and fix and await page.locator('[data-act="fix"]').count():
        hu.read(s["text"]); hu.tap(); await page.click('[data-act="fix"]')
    elif k in ("final", "spotend", "reveal"):
        hu.read(s["text"]); hu.tap(); await page.click('[data-act="next"]:not([disabled])')
    elif k == "spot":
        hu.read(s["text"]); hu.tap(); await page.click(f'.wf-spot-opts .opt[data-i="{s["spot"]["answerIdx"]}"]')
    elif k == "qread":
        await page.wait_for_function("() => !document.querySelector('.s-flash')", timeout=15000)
    else:
        return None
    await page.wait_for_timeout(40)
    return k

def save(name, data):
    OUT.mkdir(exist_ok=True)
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
