"""Answer pop and melody against real speech (review round 1, S6): real sessions with the real exercises (kana, Recall and
whatever the plan adds) and their audio, played by the journey player over three practice days. On a right answer the
pop and its melody note must come first and the answer's clip after them: speech silent when the pop starts, no clip
starting while a pop still runs, the notes played (not held back), and the answer's clip still played afterwards.
Rebuild first (node tools/build.mjs). Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/game_audio.py [--days N]"""
import asyncio, sys, random, time
from lib import async_playwright, app_url, save_json
from journey_lib import open_player, Rec, fast_probes
from journey_player import Player
from journey import onboard

HOOK = r"""() => {
  const A = window.__aud = { verdicts: 0, busyAtVerdict: 0, starts: 0, overlap: 0, overlapKeys: [], replay: {}, noReplay: {}, byEx: {}, pending: null };
  const popRunning = () => document.getAnimations().some(a => { const t = a.effect && a.effect.target; if (a.playState !== 'running' || !t) return false;
    const c = String((t.className && t.className.baseVal != null) ? t.className.baseVal : t.className); return /\bjz-pop\b/.test(c); });
  M.audio.onState(function (st, key) {
    if (st !== 'start') return;
    A.starts++;
    if (popRunning()) { A.overlap++; if (A.overlapKeys.length < 10) A.overlapKeys.push(key); }
    if (A.pending) { const R = M.app.runner._R ? M.app.runner._R() : null, ex = A.pending.ex;
      if (R && R.trial === A.pending.t) A.replay[ex] = (A.replay[ex] || 0) + 1; else A.noReplay[ex] = (A.noReplay[ex] || 0) + 1; A.pending = null; }
  });
  const v0 = M.juice.verdict;
  M.juice.verdict = function (o) {
    const t = (o && o.t) || {}, ex = (t.ex || '?') + ':' + (t.facet || '');
    if (A.pending) { A.noReplay[A.pending.ex] = (A.noReplay[A.pending.ex] || 0) + 1; A.pending = null; }
    A.verdicts++; A.byEx[ex] = (A.byEx[ex] || 0) + 1;
    if (M.audio.busy()) A.busyAtVerdict++;
    const r = v0.apply(this, arguments);
    if (r) A.pending = { ex, t };
    return r;
  };
  M.store.setSettings({ minutes: 5, melody: true, sfx: 0.6 });
  return true;
}"""

class Checks:
    def __init__(self): self.ok = 0; self.bad = []
    def check(self, cond, what):
        if cond: self.ok += 1
        else: self.bad.append(what); print("FAIL", what, flush=True)

async def main():
    days = int(sys.argv[sys.argv.index("--days") + 1]) if "--days" in sys.argv else 3
    rec, C = Rec(), Checks()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        ctx, page = await open_player(b, "phone", app_url(), rec, "aud")
        await fast_probes(page)
        await page.evaluate(HOOK)
        pl = Player(page, random.Random(11), rec, acc=0.9, tag="aud")
        # the journey player taps Next about 50 ms into the feedback (its clock is shifted, real time is not), which drops
        # the waiting replay with its trial (as designed); here it reads the feedback for 0.7 s first, like a person, so
        # the answer's clip has its turn after the pop
        click0 = pl.click
        async def reading_click(sel, **kw):
            if sel == ".fb .fb-next": await asyncio.sleep(0.7)
            return await click0(sel, **kw)
        pl.click = reading_click
        await onboard(pl, page)
        DAY = 86400000
        for day in range(1, days + 1):
            t0 = time.time()
            while time.time() - t0 < 330:
                r = await pl.step()
                if r.startswith("screen:results"): break
            n = await page.evaluate("() => window.__aud.verdicts")
            print("day", day, "verdicts so far", n, flush=True)
            if await page.evaluate("M.app.current()") == "results" and await page.locator(".res-back").count():
                await page.click(".res-back")
            await page.evaluate("ms => window.__machiDay(ms)", DAY)
            await page.evaluate("() => M.app.go('home', null, { replace: true })")
            await asyncio.sleep(0.3)
            if day < days and await page.locator("#start").count():
                await page.click("#start")
        A = await page.evaluate("() => window.__aud")
        log = await page.evaluate("() => M.sfx.log.map(e => ({ kind: e.kind, played: e.played, why: e.why || null, speech: e.speech }))")
        await b.close()
    mel = [e for e in log if e["kind"] == "melody"]
    played = [e for e in mel if e["played"]]
    kana = sum(v for k, v in A["byEx"].items() if k.startswith("kana:"))
    recall = sum(v for k, v in A["byEx"].items() if k.startswith("recall:"))
    kr, kn = sum(v for k, v in A["replay"].items() if k.startswith("kana:")), sum(v for k, v in A["noReplay"].items() if k.startswith("kana:"))
    rr, rn = sum(v for k, v in A["replay"].items() if k.startswith("recall:")), sum(v for k, v in A["noReplay"].items() if k.startswith("recall:"))
    C.check(A["verdicts"] >= 30 and kana >= 10 and recall >= 5, "real kana and Recall answers were played: %s" % A["byEx"])
    C.check(A["busyAtVerdict"] == 0, "speech is silent when the pop starts (%d of %d busy)" % (A["busyAtVerdict"], A["verdicts"]))
    C.check(A["overlap"] == 0, "no clip starts while a pop runs (%d: %s)" % (A["overlap"], A["overlapKeys"]))
    C.check(len(played) >= 20 and len(played) >= 0.9 * len(mel), "melody notes play (%d of %d)" % (len(played), len(mel)))
    C.check(not [e for e in log if e["played"] and e["speech"]], "no effect sounded over speech")
    C.check(kr >= 0.7 * max(1, kr + kn), "the answer's clip still plays after the pop on kana (%d of %d)" % (kr, kr + kn))
    C.check(rr >= 0.5 * max(1, rr + rn), "and on Recall (%d of %d)" % (rr, rr + rn))
    errs = [e for e in rec.errors if any(w in e for w in ("juice", "sfx", "audio", "game"))]
    C.check(not errs, "no game or audio errors: %r" % errs[:3])
    save_json("game_audio.json", {"aud": A, "melody": {"n": len(mel), "played": len(played)}, "errors": rec.errors[:10], "ok": C.ok, "bad": C.bad})
    print("%d passed, %d failed" % (C.ok, len(C.bad)))
    print("verdicts by exercise", A["byEx"], "replays", A["replay"], "no replay", A["noReplay"])
    sys.exit(1 if C.bad else 0)

asyncio.run(main())
