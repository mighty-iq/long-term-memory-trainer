"""The automated player: decides from the page what to do next, with real clicks and typing. No per-exercise hacks where a
generic rule works: answer from the trial's spec (right with probability acc), otherwise press the primary control."""
import math, time, json, asyncio
from journey_lib import SNAP, CONTROLS, Rec, shift, fits, OUT
import ex_common as X
# v2 districts: Word for word and the Shelf have play helpers of their own (their suites' act functions)
import ex_wfw as WFW
import ex_shelf as SHELF

# Controls that start or finish a card, in the order a player would press them. Anything not listed is only pressed by a rule.
PRIMARY = ["start", "cue-go", "cue-ok", "dw-start", "dw-done", "defs-done", "story-end", "mo-compose-save", "mo-save", "repro-go", "said", "self",
           "reveal", "gate", "check", "word", "sentence", "later", "dw-skip", "mo-skip", "mo-show"]

class Player:
    def __init__(self, page, rng, rec, acc=0.75, tag="", shot_dir=None):
        self.page, self.rng, self.rec, self.acc, self.tag = page, rng, rec, acc, tag
        self.sig = None; self.sig_t = time.time(); self.shot_dir = shot_dir or OUT
        self.last_trial_t = time.time(); self.cur = None; self.cur_t0 = None; self.stalled = False; self.nsteps = 0
        self.stuck = {}; self.shifted = None; self.fbk = None; self.late = set(); self.tried_pop = False
        self.hu = WFW.Human()  # Word for word's helper counts human time; the journey only needs its actions
        page.set_default_timeout(4000)

    # ---- simulated time ----
    def think(self, kind="answer"):
        med = {"answer": 2300, "card": 3200, "fb": 700, "type": 3800}.get(kind, 2000)
        return int(max(350, self.rng.lognormvariate(math.log(med), 0.45)))

    async def click(self, sel, **kw):
        await self.page.click(sel, timeout=4000, **kw)

    async def snap(self):
        return await self.page.evaluate(SNAP)

    async def controls(self, scope):
        return await self.page.evaluate(CONTROLS, scope)

    def right(self):
        return self.rng.random() < self.acc

    # ---- recording ----
    async def note_trial(self, s):
        t = s.get("t") or {}
        key = (t.get("id"), t.get("step"))
        if key == self.cur:
            return
        now = time.time()
        if self.cur is not None:
            self.rec.trials[-1]["next_s"] = round(now - self.cur_t0, 2)
        self.cur, self.cur_t0 = key, now
        self.last_trial_t = now
        f = await fits(self.page)
        self.rec.trials.append({"id": t.get("id"), "ex": t.get("ex"), "seg": t.get("seg"), "fmt": t.get("fmt"), "step": t.get("step"), "tphase": t.get("tphase"),
                                "fit": f["ok"], "tag": self.tag, "day": getattr(self, "day", None), "bar": s.get("bar")})
        self.rec.met("ex:" + str(t.get("ex")))
        if t.get("seg"): self.rec.met("seg:" + str(t.get("seg")))
        if t.get("wb"): self.rec.met("welcome:" + str(t.get("seg"))); self.rec.welcome.append({"tag": self.tag, "seg": t.get("seg"), "day": getattr(self, "day", None)})
        small = await self.page.evaluate("""() => Array.from(document.querySelectorAll('.trial button, .trial .opt, .trial [role=button]'))
          .filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.sr-jp') && !e.hasAttribute('data-rt-ignore') && !e.closest('.sr-line, .sr-w, .sr-text, .ex-prac-end') && !e.classList.contains('rt-tap') && !e.disabled && (r.width < 43.5 || r.height < 43.5); })
          .map(e => ((typeof e.className === 'string' ? e.className : e.tagName) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height))).slice(0, 4)""")
        if small:
            self.rec.small.append({"tag": self.tag, "ex": t.get("ex"), "step": t.get("step"), "small": small})
        if not f["ok"]:
            self.rec.layout.append({"tag": self.tag, "ex": t.get("ex"), "fmt": t.get("fmt"), "step": t.get("step"), "fit": f})

    async def late_layout(self, s):
        """The feedback and the reproduce step must fit too (once per trial)."""
        t = s.get("t") or {}
        key = (t.get("id"), s.get("phase"))
        if key in self.late: return
        self.late.add(key)
        f = await fits(self.page)
        if not f["ok"]:
            self.rec.layout.append({"tag": self.tag, "ex": t.get("ex"), "fmt": t.get("fmt"), "step": s.get("phase"), "fit": f})

    async def stall_check(self, s):
        sig = json.dumps([s.get("scr"), s.get("phase"), (s.get("t") or {}).get("id"), (s.get("t") or {}).get("step"), s.get("n"), s.get("text")], ensure_ascii=False)
        now = time.time()
        if sig != self.sig:
            self.sig, self.sig_t = sig, now
            return False
        if now - self.sig_t > 20:
            ctl = await self.controls(".session, body")
            name = f"stall-{self.tag}-{len(self.rec.stalls)}.png"
            try: await self.page.screenshot(path=str(self.shot_dir / name))
            except Exception: pass
            self.rec.stalls.append({"tag": self.tag, "snap": s, "controls": [(c["tag"], c["cls"], c["act"], c["prac"], c["text"]) for c in ctl][:25], "shot": name})
            self.stalled = True
            return True
        return False

    # ---- one step ----
    async def step(self):
        """Do one thing. Returns the label of what was done."""
        self.nsteps += 1
        try:
            return await self._step()
        except Exception as e:
            msg = str(e).split("\n")[0][:160]
            try: sn = await self.snap(); where = f"{(sn.get('t') or {}).get('ex')}/{(sn.get('t') or {}).get('step')}/{sn.get('phase')}"
            except Exception: where = "?"
            self.rec.notes.append(f"{self.tag} step error at {where}: {msg}")
            await asyncio.sleep(0.25)
            return "error"

    async def _step(self):
        s = await self.snap()
        if await self.stall_check(s):
            return "stall"
        if s.get("dlg"):
            return await self.dialog()
        scr = s["scr"]
        if scr != "session":
            return "screen:" + scr
        if s.get("loading") or s.get("phase") in (None, "idle", "answered"):
            await asyncio.sleep(0.15)
            return "wait"
        if s.get("paused"):
            await asyncio.sleep(0.15)
            return "paused"
        # a block wrap or its calm beat between blocks (no trial on screen): a tap skips it, as a player may
        if s.get("phase") == "wrap" or not s.get("t"):
            if await self.page.locator(".jz-skip").count():
                try: await self.page.click(".jz-skip", timeout=1500); return "wrap-skip"
                except Exception: pass
            await asyncio.sleep(0.2)
            return "wait"
        if s.get("t"):
            await self.note_trial(s)
        ph = s["phase"]
        if ph in ("feedback", "repro") and s.get("t"):
            await asyncio.sleep(0.05)
            await self.late_layout(s)
        if ph == "feedback":
            if self.fbk != (s["t"]["id"] if s.get("t") else None):
                self.fbk = s["t"]["id"] if s.get("t") else None
                await shift(self.page, self.think("fb"))
            if await self.page.locator(".fb .fb-next").count():
                await self.click(".fb .fb-next")
            return "next"
        if ph == "repro":
            # v2: the Shelf's "now enter it yourself" after a miss has its own rule (its suite's helper)
            if s.get("t") and s["t"].get("ex") in ("shelf", "shelf-first"):
                await SHELF.act(self.page, True); return "shelf-repro"
            if await self.page.locator('.repro [data-act="repro-go"]').count():
                await self.click('.repro [data-act="repro-go"]'); return "repro-go"
            tgt = await self.page.evaluate("""() => { const t = M.app.runner._R().trial; if (!t || !t.check || t.check.kind !== 'meaning') return null; const g = t.check.target; return Array.isArray(g) ? g[0] : (typeof g === 'string' ? g : null); }""")
            if tgt and await self.page.locator(".repro .rmj-input").count():
                await self.page.fill(".repro .rmj-input", tgt); await self.page.press(".repro .rmj-input", "Enter")
                await asyncio.sleep(0.1)
                return "repro-typed"
            st = await X.state(self.page)
            return await X.reproduce(self.page, st, False) if st.get("repro") else "wait"
        return await self.trial(s)

    async def dialog(self):
        ctl = [c for c in await self.controls(".dialog, [role=dialog]") if c["tag"] == "button"]
        if not ctl:
            await asyncio.sleep(0.2); return "dlg-wait"
        pick = next((c for c in ctl if "primary" in c["cls"]), ctl[-1])
        await self.page.click(f'[data-jx="{pick["jx"]}"]', timeout=3000)
        return "dlg:" + pick["text"]

    async def trial(self, s):
        t = s["t"]
        st = await X.state(self.page)
        right = self.right()
        kind = "card" if t.get("fmt") == "study" or t.get("step") else "answer"
        k2 = (t.get("id"), t.get("step"))
        if k2 != self.shifted:
            self.shifted = k2
            await shift(self.page, self.think(kind))
        # Stakes: how sure are you (calibrated around the player's accuracy); Forecast: a mid prediction
        if await self.page.locator(".trial button[data-conf]").count():
            c = self.rng.choice(["70", "90", "90", "99", "50"])
            await self.click(f'.trial button[data-conf="{c}"]'); return "conf"
        if await self.page.locator(".trial .stk-fc [data-pct]").count():
            n = await self.page.locator(".trial .stk-fc [data-pct]").count()
            await self.click(f'.trial .stk-fc [data-i="{min(n - 1, 2)}"]'); return "forecast"
        # cards that only continue (Stakes block card, intros, practice ends)
        cont = await self.page.locator('.trial [data-prac="continue"]:not([disabled])').count()
        if cont and not await self.page.locator(".trial .opt:not([aria-disabled=true]), .trial .tile, .trial .rmj-input").count():
            await self.click('.trial [data-prac="continue"]'); return "continue-card"
        # the core exercises have exact rules in ex_common (practice rounds, tiles, sounds, typing)
        if t["ex"] in ("kana", "meet", "recall") and not await self.page.locator(".trial .stakes, .trial [data-act=conf]").count():
            r = await X.act(self.page, st, right)
            if r != "wait":
                return r
        # v2: Word for word (read, hide, tell it back; tiles, first letters, typing; the second try; Spot; Quick lines)
        if t["ex"] in ("wfw", "wfw-quick", "wfw-spot"):
            ws = await self.page.evaluate(WFW.SCREEN)
            if ws.get("kind") not in (None, "other"):
                k = await WFW.act(self.page, ws, self.hu, right)
                if k: return "wfw:" + k
        # v2: the Shelf (first encounter, rotating forms, memory checks, practice rounds)
        if t["ex"] in ("shelf", "shelf-first"):
            sh = await SHELF.act(self.page, right)
            if sh and sh.get("scr") == "session": return "shelf:" + str(sh.get("step") or sh.get("fmt") or sh.get("phase"))
        return await self.generic(s, right)

    async def generic(self, s, right):
        t = s["t"]; pg = self.page
        # a timed stage (Drift watch) runs on the page clock: let simulated time pass, tapping a pop now and then
        if await pg.locator(".trial .dw-stage:visible").count() and not await pg.locator(".trial [data-act=dw-done]").count():
            await shift(pg, 4000)
            if self.rng.random() < 0.15 and await pg.locator('.trial [data-act="dw-pop"]').count():
                await pg.click('.trial [data-act="dw-pop"]'); return "dw-pop"
            await asyncio.sleep(0.1); return "dw-wait"
        # practice rounds of the intro cards
        if await pg.locator(".trial.is-prac").count():
            ans = await pg.evaluate("() => document.querySelector('.trial.is-prac').getAttribute('data-prac-ans')")
            if ans is not None and await pg.locator(".trial .opt:not([aria-disabled=true])").count():
                await self.click(f'.trial .opt[data-i="{ans}"]'); return "prac-answer"
        ctl = await self.controls(".trial")
        by = lambda f: [c for c in ctl if f(c)]
        # a typed answer
        inp = by(lambda c: c["tag"] in ("input", "textarea") and c["type"] not in ("checkbox", "radio", "range", "button"))
        skip = by(lambda c: c["act"] == "dw-skip")
        if skip and (self.tried_pop or "Not one of the words" in (await pg.evaluate("() => document.querySelector('.trial').innerText"))):
            self.tried_pop = False
            await pg.click(f'[data-jx="{skip[0]["jx"]}"]'); return "dw-skip"
        if inp and t.get("ex") not in ("twins", "flow", "ear"):
            if skip: self.tried_pop = True
            txt = await self.type_text(s)
            await pg.fill(f'[data-jx="{inp[0]["jx"]}"]', txt)
            sub = by(lambda c: c["act"] in ("mo-compose-save", "mo-save", "check", "plant", "dw-done") or c["prac"] in ("continue", "check"))
            # v2: a typed answer in a text box is sent by the screen's main button (a memory check's "Check it", "Done")
            if not sub and inp[0]["tag"] == "textarea": sub = by(lambda c: c["tag"] == "button" and "primary" in c["cls"].split() and not c["ignore"])
            if sub: await pg.click(f'[data-jx="{sub[0]["jx"]}"]', timeout=3000)
            else: await pg.press(f'[data-jx="{inp[0]["jx"]}"]', "Enter")
            return "typed"
        # practice continue / intro continue
        c = by(lambda c: c["prac"] == "continue")
        if c:
            await pg.click(f'[data-jx="{c[0]["jx"]}"]'); return "continue"
        # options with a known answer
        opts = by(lambda c: "opt" in c["cls"].split() and c["di"] is not None)
        if opts:
            if t.get("answerIdx") is not None:
                i = t["answerIdx"] if right else (t["answerIdx"] + 1) % max(2, len(opts))
            else:
                i = int(self.rng.choice(opts)["di"])
            sel = f'.trial .opt[data-i="{i}"]'
            if await pg.locator(sel).count():
                await pg.click(sel, timeout=3000); return "opt"
        # an expectation rating before a memory check
        if await pg.locator(".trial .pb-rate-b").count():
            await pg.click(".trial .pb-rate-b >> nth=2"); return "rate"
        # self-reports (Drift: how did it come)
        if await pg.locator(".trial button[data-self]").count():
            v = "yes" if self.right() else self.rng.choice(["slow", "no"])
            await pg.click(f'.trial button[data-self="{v}"]'); return "self-report"
        # priority controls by data-act
        for name in PRIMARY:
            c = by(lambda c: c["act"] == name)
            if c:
                await pg.click(f'[data-jx="{c[0]["jx"]}"]', timeout=3000); return "act:" + name
        if opts:
            c = self.rng.choice(opts)
            await pg.click(f'[data-jx="{c["jx"]}"]', timeout=3000); return "opt-any"
        c = by(lambda c: c["tag"] == "button" and not c["ignore"] and c["act"] not in ("hear", "play", "replay", "word-audio", "def-audio"))
        if c:
            await pg.click(f'[data-jx="{c[-1]["jx"]}"]', timeout=3000); return "btn-last"
        return "nothing"

    async def type_text(self, s):
        t = s["t"]
        a = t.get("answer")
        return a if a and self.right() else "a short note about the moment"
