"""The journey test: one seeded simulated player plays the whole app through the session plan over many days.
  tools/with-browser.sh python3 tests/e2e/journey.py [--quick] [--days N] [--vps phone,narrow,sideways] [--seed S] [--file]
Default: a 30-day run at 390x844 over http (index.html built from src/), then 5-day runs at 360x640 and 640x360 and a
two-tab run; --quick: 5 days at 390x844 plus a 2-day run at each small size. --file plays dist/machi.html from file://.
v2.0 (CONTRACTS-5 §4 g2): the main player follows two more districts through their own doors (Word for word from
You › Districts on day 2, the Shelf with a starter text on day 4), rests Word for word for 14 days (days 12-25) and
follows it again on day 26: the resting district deals nothing, the return opens with a welcome-back round, no screen
shows a count of what is due, and every registered segment and exercise is met (the --quick run follows both districts
from days 2 and 4, without the rest). The small-screen runs follow Word for word from day 2.
Writes out/journey.json (per-trial records, coverage, stalls) and prints the coverage table and the checks."""
import asyncio, sys, json, random, argparse, socket, subprocess, time, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, ROOT, OUT, VIEWPORTS
from journey_lib import open_player, shift, Rec, SHIM, fast_probes
from journey_player import Player

DAY = 86400000
FAILS = []
# a count of something waiting, on any screen the player sees: "3 items are due", "5 words ready to come back" …
import re as _re
DUE = _re.compile(r"\b\d+\s+(?:items?|words?|kana|lines?|ideas?|reviews?|cards?|questions?)\s+(?:are|is)?\s*(?:due|ready|waiting|left to review|to review)\b", _re.I)
# district days (the main run): what the player does before the day's session
def district_days(days, main):
    if not main: return {2: ["follow-wfw"]}
    ev = {2: ["follow-wfw"], 4: ["shelf-starter"]}  # day 3 stays a Calm day with Word for word followed
    # a Quick lines block (Word for word's rare part: every few days, and only with few lines waiting) is forced once
    if days >= 9: ev[9] = ["quick-wfw"]
    if days >= 26: ev.update({12: ["rest-wfw"], 26: ["follow-wfw"]})
    return ev
def check(ok, msg):
    print(("ok   " if ok else "FAIL ") + msg, flush=True)
    if not ok: FAILS.append(msg)
    return ok

def free_port():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p

def serve():
    port = free_port()
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1"], cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.8)
    return srv, port

def schedule(days, free_ids):
    """Day -> what to play. Day 1 is the first guided session (onboarding included)."""
    plan = {}
    for d in range(1, days + 1):
        plan[d] = {"kind": "guided"}
    marks = [(3, {"kind": "calm"}), (5, {"kind": "stories"}), (7, {"kind": "cup"}), (10, {"kind": "exam"}), (14, {"kind": "cup"}), (17, {"kind": "calm"}),
             (19, {"kind": "stories"}), (21, {"kind": "cup"}), (24, {"kind": "stories"}), (28, {"kind": "cup"})]
    for d, v in marks:
        if d <= days: plan[d] = v
    # early days: a couple of free picks; from day 11 on most unmarked days are a free pick (segments open as words are met)
    free = [d for d in range(2, days + 1) if plan[d]["kind"] == "guided" and (d % 2 == 0 if d < 11 else d % 3 != 0)]
    for i, d in enumerate(free):
        plan[d] = {"kind": "free", "pick": None}
    return plan

async def onboard(pl, page):
    """Welcome card, Home Start, placement taps, and the first trials until the plan takes over."""
    if await page.locator("#welcome-go").count():
        await page.click("#welcome-go")
    await page.click("#start")
    for _ in range(80):
        s = await pl.snap()
        if s["scr"] == "session": return
        if s["scr"] == "placement" or s["scr"] != "home":
            ctl = await pl.controls("body")
            opts = [c for c in ctl if "opt" in c["cls"].split()]
            if opts:
                pick = opts[min(1, len(opts) - 1)]  # "Some"
                await page.click(f'[data-jx="{pick["jx"]}"]'); await asyncio.sleep(0.2); continue
            btn = [c for c in ctl if c["tag"] == "button" and c["text"] and "Start from zero" not in c["text"] and c["id"] != "start"]
            if btn:
                await page.click(f'[data-jx="{btn[-1]["jx"]}"]'); await asyncio.sleep(0.2); continue
        await asyncio.sleep(0.2)

async def run_session(pl, page, rec, kind, label, mx_s=480):
    """Drive until the results screen. Returns 'results' | 'stall' | 'timeout'."""
    t0 = time.time(); pl.stalled = False
    while time.time() - t0 < mx_s:
        r = await pl.step()
        if pl.stalled: return "stall"
        if r.startswith("screen:results"): return "results"
        if r.startswith("screen:") and not r.endswith("session"):
            await asyncio.sleep(0.1)
    return "timeout"

def parse_ro(txt):
    try: return int(txt)
    except Exception: return None

async def home_readouts(page):
    # v1.1: the four readouts live on the Town tab (Today has none); read them there and come back to Today
    return await page.evaluate("() => { const back = M.app.current(); M.app.go('town', null, { replace: true }); const o = {}; document.querySelectorAll('.tv-nums .ro').forEach(e => { o[e.dataset.k] = parseInt(e.querySelector('.ro-num').textContent, 10); }); if (back !== 'town') M.app.go(back || 'home', null, { replace: true }); return o; }")

async def storage_kb(page):
    return await page.evaluate("() => { let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); n += (k.length + (localStorage.getItem(k) || '').length) * 2; } return Math.round(n / 1024); }")

async def start_kind(page, kind, spec):
    """Start the session of this day's kind. Guided goes through Home's Start (the player's own path)."""
    if kind.get("force"):
        await page.evaluate("p => M.probes.force(p, { part: 'main', tut: true })", kind["force"])
    if kind.get("force"):
        await page.evaluate("() => M.app.runner.start({ minutes: 15 })"); return
    if kind["kind"] == "guided":
        await page.click("#start"); return
    if kind["kind"] == "calm":
        await page.evaluate("() => M.app.runner.start({ mode: 'calm' })")
    elif kind["kind"] == "stories":
        await page.evaluate("() => M.app.runner.start({ mode: 'stories' })")
    elif kind["kind"] == "exam":
        ok = await page.evaluate("""() => { const st = M.store.state; const now = Date.now(), tz = new Date().getTimezoneOffset();
            const day = M.util.dayIndex(now, tz) + 12; st.game.exam = M.modes.examSet(st, M.content, { day, extra: 0, now, tz });
            M.store.save('journey-exam'); M.app.runner.start({ mode: 'exam' }); return true; }""")
    elif kind["kind"] == "cup":
        await page.evaluate("""() => { const st = M.store.state, now = Date.now(); const due = M.cup.retestDue(st, now);
            let sp; if (due) { sp = M.cup.retestSpec(st, M.content, now); sp.week = due; const rr = M.cup.record(st, due); sp.tier = rr.tier; sp.seed = 'cup/' + due + '/' + ((M.content.meta && M.content.meta.version) || '0') + '/' + rr.tier; }
            else sp = M.cup.spec(st, M.content, now);
            M.app.runner.start({ mode: 'cup', cup: sp, minutes: 6 }); }""")
    elif kind["kind"] == "free":
        await page.evaluate("p => M.app.runner.start({ mode: 'free', pick: p })", kind["pick"])

async def district_step(page, what, tag, d):
    """Follow or rest a district through its own screen (You › Districts), or open the Shelf with a starter text (its
    empty Shelf, the starter list, the book, Read: that starts the day's session). Returns True when a session started."""
    if what in ("follow-wfw", "rest-wfw"):
        act = "follow" if what == "follow-wfw" else "rest"
        await page.evaluate("() => M.app.go('districts')"); await page.wait_for_selector(".page.districts", timeout=5000)
        sel = f'.dist-card [data-act="{act}"][data-track="wfw"]'
        ok = await page.locator(sel).count() > 0
        check(ok, f"{tag} day {d}: Districts offers to {act} Word for word")
        if ok: await page.click(sel); await asyncio.sleep(0.2)
        st = await page.evaluate("() => M.track.follows(M.store.state, 'wfw')")
        check(st == (act == "follow"), f"{tag} day {d}: Word for word is {'followed' if act == 'follow' else 'resting'} after the tap")
        await page.evaluate("() => M.app.go('home', null, { replace: true })"); await asyncio.sleep(0.2)
        return False
    if what == "shelf-starter":
        await page.evaluate("() => M.app.go('shelf')"); await page.wait_for_selector(".page.shelf", timeout=5000)
        await page.click("[data-way=starter] .btn"); await asyncio.sleep(0.2)
        await page.locator("[data-starter]").first.click()
        await page.wait_for_selector("[data-act=read]", timeout=5000); await page.click("[data-act=read]")
        await page.wait_for_function("() => (M.app.current() === 'session')", timeout=10000)
        check(await page.evaluate("() => M.track.follows(M.store.state, 'mat')"), f"{tag} day {d}: a starter text adds the Shelf to the sessions")
        return True
    return False

async def due_scan(page, rec, where, tag, d):
    """No screen shows a count of what is due (PLAN-v2 §2)."""
    txt = await page.evaluate("() => (document.getElementById('app') || document.body).innerText")
    m = DUE.search(txt or "")
    if m: rec.duecounts.append({"tag": tag, "day": d, "where": where, "text": m.group(0)})

async def play_days(browser, url, vp, days, seed, rec, full, minutes=10, main=False):
    tag = vp
    rng = random.Random(seed)
    ctx, page = await open_player(browser, vp, url, rec, tag)
    pl = Player(page, rng, rec, acc=0.75, tag=tag)
    await fast_probes(page)
    free_ids = await page.evaluate("() => (M.plan.list ? M.plan.list('free') : []).map(s => s.id)")
    plan = schedule(days, free_ids if full else free_ids[:2])
    events = district_days(days, main)
    # the return from the rest is a Guided day (the plan deals every followed district; the welcome-back round shows there)
    for d, evs in events.items():
        if "follow-wfw" in evs and d > 2 and d in plan: plan[d] = {"kind": "guided"}
    await page.evaluate("m => M.store.setSettings({ minutes: m })", minutes)
    log = {"vp": vp, "days": [], "free_ids": free_ids, "events": {str(k): v for k, v in events.items()}}
    await onboard(pl, page)
    # every memory check the build registers is forced once in the full run (v2 adds Word for word's far probe and the span)
    probes = await page.evaluate("() => Object.keys(M.plan.segments).filter(k => k.indexOf('probe-') === 0).map(k => k.slice(6))")
    prev = None; played = set(); forces = probes if full else []
    for d in range(1, days + 1):
        pl.day = d
        spec = plan[d]
        if spec["kind"] == "free":
            # the first registered segment that Free play offers as playable today and has not been played yet (the rest show as "not yet")
            ok = await page.evaluate("() => M.plan.listFor(M.store.state, M.content, Date.now(), new Date().getTimezoneOffset(), 'free').filter(s => s.ok).map(s => s.id)")
            nxt = [x for x in ok if x not in played]
            if nxt: spec = plan[d] = {"kind": "free", "pick": nxt[0]}; played.add(nxt[0])
            else: spec = plan[d] = {"kind": "guided"}
        if spec["kind"] == "guided" and d >= 9 and forces and not events.get(d):
            spec = plan[d] = {"kind": "guided", "force": forces.pop(0)}
        started = False
        if d > 1:
            await page.evaluate("ms => window.__machiDay(ms)", DAY + rng.randint(-3, 3) * 3600000)
            # back on Home
            if await page.evaluate("M.app.current()") != "home":
                await page.evaluate("() => M.app.go('home')")
            await asyncio.sleep(0.2)
            await page.evaluate("() => M.app.go('home', null, { replace: true })")
            ro = await home_readouts(page)
            if prev: 
                for k in ("met", "secured", "organic", "deep"):
                    if ro.get(k) is not None and prev.get(k) is not None and ro[k] < prev[k]:
                        check(False, f"{tag} day {d}: readout {k} fell {prev[k]} -> {ro[k]} (before today's session)")
            for what in events.get(d, []):
                if await district_step(page, what, tag, d):
                    started = True; spec = plan[d] = {"kind": "shelf"}
                elif what == "follow-wfw" and d == 2:
                    spec = plan[d] = {"kind": "free", "pick": "wfw"}  # the day a district is added, a round of it
                elif what == "quick-wfw":
                    await page.evaluate("() => { M.wfwSeg.params.forcePart = 'quick'; }")
                    spec = plan[d] = {"kind": "free", "pick": "wfw"}
            if not started:
                await due_scan(page, rec, "today", tag, d)
                await start_kind(page, spec, plan)
        res = await run_session(pl, page, rec, spec, f"{tag} d{d}")
        if "quick-wfw" in events.get(d, []): await page.evaluate("() => { M.wfwSeg.params.forcePart = null; }")
        s = await pl.snap()
        head = await page.evaluate("() => { const e = document.querySelector('.res-head'); return e ? e.textContent : null; }")
        n_after = await page.evaluate("() => M.store.state.sessions.length")
        log["days"].append({"d": d, "kind": spec["kind"], "pick": spec.get("pick"), "res": res, "head": head, "sessions": n_after})
        print(f"{tag} day {d:2d} {spec['kind']:8s} {spec.get('pick') or '':14s} -> {res} | {head}", flush=True)
        if res != "results":
            check(False, f"{tag} day {d} ({spec['kind']}): {res}")
            await page.evaluate("() => { try { M.app.runner.finish(true); } catch (e) {} }")
            await asyncio.sleep(0.3)
        await asyncio.sleep(0.3)
        if await page.evaluate("M.app.current()") == "results":
            rl = await page.evaluate("() => document.body.innerText")
            if spec["kind"] in ("guided",) and d > 3: log["days"][-1]["retention"] = ("From yesterday" in rl) or ("came back" in rl) or ("recalled" in rl.lower())
            m = DUE.search(rl or "")
            if m: rec.duecounts.append({"tag": tag, "day": d, "where": "results", "text": m.group(0)})
            log["days"][-1]["welcome"] = "Welcome back" in (rl or "")
            await page.click(".res-back")
        await page.wait_for_function("() => (M.app.current() === 'home')", timeout=5000)
        prev = await home_readouts(page)
        log["days"][-1]["ro"] = prev
        log["days"][-1]["kb"] = await storage_kb(page)
    return ctx, page, pl, log

async def veteran_sweep(browser, url, vp, rec, seed, only=None):
    """A player with a history (250 words met, stage-2 grammar, sessions, a day's gap): every registered segment in Free play, then every mode."""
    from org_common import SETUP
    rng = random.Random(seed)
    ctx, page = await open_player(browser, vp, url, rec, vp + "-vet")
    pl = Player(page, rng, rec, acc=0.75, tag=vp + "-vet")
    await fast_probes(page)
    if await page.locator("#welcome-go").count(): await page.click("#welcome-go")
    await page.evaluate(SETUP, {"words": 250, "meet": True, "sessions": 5, "stage": 3, "read": [], "flags": []})
    await page.evaluate("() => { M.store.setSettings({ minutes: 5 }); M.app.go('home', null, { replace: true }); }")
    ids = await page.evaluate("() => (M.plan.list ? M.plan.list('free') : []).map(s => s.id)")
    runs = [{"kind": "free", "pick": i} for i in ids] + [{"kind": "free", "pick": "review"}] + [{"kind": k} for k in ("guided", "calm", "stories", "exam", "cup")] + [{"kind": "guided", "force": p} for p in ("n2", "m1", "m2", "f1", "f2")]
    out = []
    for spec in runs:
        if only and only not in (spec.get("pick"), spec["kind"], spec.get("force")) and not (only == "force" and spec.get("force")): continue
        await page.evaluate("ms => window.__machiDay(ms)", DAY)
        await page.evaluate("() => M.app.go('home', null, { replace: true })"); await asyncio.sleep(0.2)
        await start_kind(page, spec, None)
        res = await run_session(pl, page, rec, spec, "vet")
        head = await page.evaluate("() => { const e = document.querySelector('.res-head'); return e ? e.textContent : null; }")
        n = await page.evaluate("() => { const r = M.store.state.sessions[M.store.state.sessions.length - 1]; return r ? r.n + '/' + Math.round(r.activeMs / 1000) + 's' : -1; }")
        segs = await page.evaluate("() => Array.from(document.querySelectorAll('.res-segs li')).map(e => e.textContent.slice(0, 50)).join(' | ')")
        out.append({"spec": spec, "res": res, "head": head, "n": n, "segs": segs})
        if segs: print("       segs:", segs, flush=True)
        print(f"  vet {spec['kind']:7s} {spec.get('pick') or '':14s} -> {res} n={n} | {head}", flush=True)
        if res != "results":
            check(False, f"{vp} veteran {spec}: {res}")
            await page.evaluate("() => { try { M.app.runner.finish(true); } catch (e) {} }"); await asyncio.sleep(0.3)
        if await page.evaluate("M.app.current()") == "results":
            await page.click(".res-back")
        await page.wait_for_function("() => (M.app.current() === 'home')", timeout=5000)
    await ctx.close()
    return out

async def echo_run(browser, url, vp, rec, seed):
    """The echo closer (PLAN-v1.1 §1G), forced rather than waited for: a veteran whose band-1 words were met a month ago,
    the first episodes of series 01 read, and four words of the first Yuki-and-Ken echo story met two days ago, so that
    echo is fresh. A 15-minute Guided session from Today's Start plays to the results (at 15 minutes the plan's budget
    always leaves the closer its room: openers at most 45 %, the core at least 35 %, the other closers at most 20 %); the
    closer must be planned and must have run end to end: the echo story read, its word check answered, the story marked
    read, and the results listing it."""
    from org_common import SETUP
    rng = random.Random(seed + "echo")
    tag = vp + "-echo"
    ctx, page = await open_player(browser, vp, url, rec, tag)
    pl = Player(page, rng, rec, acc=0.75, tag=tag)
    await fast_probes(page)
    if await page.locator("#welcome-go").count(): await page.click("#welcome-go")
    await page.evaluate(SETUP, {"words": 250, "meet": True, "sessions": 5, "stage": 3, "read": ["st:01-01", "st:01-02", "st:01-03"], "flags": []})
    sid = await page.evaluate("""() => { const st = M.store.state, C = M.content, now = Date.now(), DAY = 86400000;
      const e = C.stories.find(s => s.echo && s.series === '11' && s.ep === 1);
      if (!e) return null;
      e.words.slice(0, 4).forEach(w => { const r = st.items[w + '#mean']; if (r) r.first = now - 2 * DAY; });
      M.store.setSettings({ minutes: 15 }); M.store.save('journey-echo'); M.app.go('home', null, { replace: true });
      const c = M.stories.echoPick(st, C, now, 0); return c && c.story.id === e.id ? e.id : null; }""")
    check(sid is not None, f"{tag}: the seeded state has a fresh echo story ({sid})")
    if sid:
        await page.click("#start")
        await page.wait_for_function("() => { const R = M.app.runner._R(); return !!(R && R.engine); }", timeout=15000)
        planned = await page.evaluate("() => { const e = M.app.runner._R().engine; return e && e._debug ? e._debug.steps.map(x => x.id) : null; }")
        check(planned is not None and "echo" in planned, f"{tag}: today's Guided plan has the echo closer ({planned})")
        res = await run_session(pl, page, rec, {"kind": "guided"}, tag, mx_s=900)
        steps = sorted({x["step"] for x in rec.trials if x.get("tag") == tag and x.get("seg") == "echo" and x.get("step")})
        done = await page.evaluate("id => { const h = M.store.state.game['story:' + id]; return h ? (h.done || 0) : 0; }", sid)
        segs = await page.evaluate("() => Array.from(document.querySelectorAll('.res-segs li')).map(e => e.textContent.replace(/\\s+/g, ' ').trim().slice(0, 60))")
        print(f"  {tag}: {res}; echo steps {steps}; {sid} done {done}; results: {' | '.join(segs)}", flush=True)
        check(res == "results" and "read" in steps and "check" in steps and done > 0 and any("Short story" in s for s in segs),
              f"{tag}: the echo closer ran end to end in a Guided session (session {res}; echo steps {steps}; {sid} read {done}; results {segs})")
        if await page.evaluate("M.app.current()") == "results":
            await page.click(".res-back")
    await ctx.close()

async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--quick", action="store_true"); ap.add_argument("--days", type=int, default=0)
    ap.add_argument("--vps", default="phone,narrow,sideways"); ap.add_argument("--seed", default="journey-1")
    ap.add_argument("--file", action="store_true"); ap.add_argument("--only", default="")
    ap.add_argument("--sweep", default="", help="only the veteran sweep at this viewport (phone|narrow|sideways|desktop); --only picks one segment")
    a = ap.parse_args()
    global QUICK
    QUICK = a.quick
    OUT.mkdir(exist_ok=True)
    srv, port = serve()
    base = f"http://127.0.0.1:{port}/index.html"
    url = (ROOT / "dist/machi.html").as_uri() if a.file else base
    rec = Rec(); logs = []
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            if a.sweep:
                await veteran_sweep(b, url, a.sweep, rec, a.seed, a.only or None)
                await b.close(); srv.terminate(); report(rec, logs); print("\nFAILED: %d" % len(FAILS) if FAILS else "\nALL CHECKS PASSED"); sys.exit(1 if FAILS else 0)
            vps = [v for v in a.vps.split(",") if v]
            for i, vp in enumerate(vps):
                if a.only and vp != a.only: continue
                days = a.days or ((5 if a.quick else 30) if i == 0 else (2 if a.quick else 5))
                ctx, page, pl, log = await play_days(b, url, vp, days, a.seed + vp, rec, full=(i == 0 and not a.quick), minutes=(5 if (a.quick or i > 0) else 10), main=(i == 0))
                logs.append(log)
                # districts this player does not follow (v2: Word for word, the Shelf); the journey's player follows only Japanese
                log["registered"] = await page.evaluate("""() => { const S = M.plan.segments || {}, st = M.store.state;
                    const off = Object.keys(S).filter(k => S[k].role === 'district' && S[k].track && !(M.track && M.track.follows(st, S[k].track)));
                    // Overheard lines play a line's English clip: without English clips in this build they cannot come
                    const enClips = !!(M.wfw && M.wfw.enAudio && M.wfw.index(M.content).lines.some(p => M.wfw.enAudio(p)));
                    return { seg: Object.keys(S), ex: M.ex.ids(), offSeg: off, offEx: [].concat(...off.map(k => S[k].ex || [])), enClips }; }""")
                await after_checks(b, ctx, page, rec, log, url, vp, quick=(i > 0))
                await ctx.close()
            if not a.only and vps:
                await echo_run(b, url, vps[0], rec, a.seed)
            await b.close()
    finally:
        srv.terminate()
    report(rec, logs)
    print("\nFAILED: %d" % len(FAILS) if FAILS else "\nALL CHECKS PASSED")
    sys.exit(1 if FAILS else 0)

async def settle_home(page):
    await page.evaluate("() => M.app.go('home', null, { replace: true })")
    await asyncio.sleep(0.3)

async def after_checks(b, ctx, page, rec, log, url, vp, quick=False):
    tag = vp
    await settle_home(page)
    # Home (the town) renders with readouts that only grew (checked day by day in play_days)
    town = await page.evaluate("() => { M.app.go('town', null, { replace: true }); const o = { town: !!document.querySelector('.tv-plan svg, .tv-plan canvas, .tv-plan *'), ro: document.querySelectorAll('.tv-nums .ro').length, cap: (document.querySelector('.tv-key') || {}).textContent || '' }; M.app.go('home', null, { replace: true }); return o; }")
    check(town["town"] and town["ro"] >= 4, f"{tag}: Town renders the town and the four readouts after the last day ({town['cap'][:90]})")
    ro = await home_readouts(page)
    first = next((d["ro"] for d in log["days"] if d.get("ro")), None)
    check(all((ro.get(k) or 0) >= (first.get(k) or 0) for k in ("met", "secured", "organic", "deep")), f"{tag}: readouts at the end {ro} are not below the first day's {first}")
    # storage
    kbs = [d["kb"] for d in log["days"] if "kb" in d]
    check(max(kbs) < 2500, f"{tag}: storage after {len(log['days'])} days is {kbs[-1]} KB (max {max(kbs)} KB; limit 5 MB, check threshold 2.5 MB)")
    # save round trip: export, import into a fresh profile, same readouts
    off = await page.evaluate("() => window.__machiOff()")
    text = await page.evaluate("() => M.store.exportText()")
    tot = await page.evaluate("() => { const t = M.store.totals(Date.now()); return { met: t.met, secured: t.secured, organic: t.organic, items: Object.keys(M.store.state.items).length, sessions: M.store.state.sessions.length, log: M.store.state.log.length }; }")
    ctx2 = await b.new_context(viewport=VIEWPORTS[vp], has_touch=True)
    await ctx2.add_init_script(SHIM)
    p2 = await ctx2.new_page()
    p2.on("pageerror", lambda e: rec.errors.append(f"{tag} import pageerror: {e}"))
    await p2.goto(url); await p2.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')", timeout=60000)
    await p2.evaluate("ms => window.__machiDay(ms)", off["dayOff"])
    r = await p2.evaluate("t => { const r = M.store.importText(t); return typeof r === 'object' ? JSON.stringify(r).slice(0, 200) : String(r); }", text)
    await p2.evaluate("() => M.app.go('home', null, { replace: true })"); await asyncio.sleep(0.4)
    ro2 = await home_readouts(p2)
    tot2 = await p2.evaluate("() => { const t = M.store.totals(Date.now()); return { met: t.met, secured: t.secured, organic: t.organic, items: Object.keys(M.store.state.items).length, sessions: M.store.state.sessions.length, log: M.store.state.log.length }; }")
    check(ro == ro2 and tot == tot2, f"{tag}: export then import into a fresh profile gives the same readouts ({ro} vs {ro2}; {tot} vs {tot2}; import said {r})")
    await ctx2.close()
    if quick or url.startswith("file:"): return
    await two_tab(b, ctx, page, rec, url, vp, off)

async def two_tab(b, ctx, A, rec, url, vp, off):
    tag = vp
    B = await ctx.new_page()
    B.on("pageerror", lambda e: rec.errors.append(f"{tag} B pageerror: {e}"))
    B.on("console", lambda m: rec.errors.append(f"{tag} B console: {m.text}") if m.type == "error" else None)
    await B.goto(url); await B.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')", timeout=60000)
    await B.evaluate("ms => window.__machiDay(ms)", off["dayOff"] + DAY)
    await A.evaluate("ms => window.__machiDay(ms)", DAY)
    rng = random.Random("twotab")
    pa, pb = Player(A, rng, rec, tag="A"), Player(B, rng, rec, tag="B")
    async def go(pg, pl, n):
        await pg.bring_to_front(); await asyncio.sleep(0.3)
        for _ in range(n): await pl.step()
    await A.bring_to_front(); await settle_home(A)
    before = set(await A.evaluate("Object.keys(M.store.state.items)"))
    await A.click("#start"); await go(A, pa, 40)
    await B.bring_to_front(); await settle_home(B)
    await B.click("#start"); await go(B, pb, 40)
    await go(A, pa, 30); await go(B, pb, 30); await go(A, pa, 20)
    ka = set(await A.evaluate("Object.keys(M.store.state.items)")); kb = set(await B.evaluate("Object.keys(M.store.state.items)"))
    stored = await A.evaluate("() => { const s = M.store.readFrom(localStorage); return { items: Object.keys(s.items), runs: Object.keys(s.runs || {}).length, sessions: s.sessions.length, log: s.log.length }; }")
    check(set(stored["items"]) >= (ka | kb) - set(), f"{tag}: two tabs training at once lose nothing: stored {len(stored['items'])} items vs A {len(ka)} and B {len(kb)}")
    check(len(ka - kb) + len(kb - ka) <= 40, f"{tag}: the tabs converge ({len(ka ^ kb)} keys differ in memory right now)")
    for pg in (A, B):
        await pg.bring_to_front(); await pg.evaluate("() => { try { M.app.runner.finish(true); } catch (e) {} }"); await asyncio.sleep(0.4)
    await A.reload(); await A.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')", timeout=60000)
    ka2 = set(await A.evaluate("Object.keys(M.store.state.items)"))
    check(ka2 >= (ka | kb), f"{tag}: after both finish and a reload, every item of both tabs is there ({len(ka2)} items)")
    await B.close()

QUICK = False
def a_quick(): return QUICK

def report(rec, logs):
    OUT.mkdir(exist_ok=True)
    (OUT / "journey.json").write_text(json.dumps({"logs": logs, "cover": rec.cover, "stalls": rec.stalls, "layout": rec.layout, "small": rec.small[:200], "errors": rec.errors, "welcome": rec.welcome, "duecounts": rec.duecounts, "trials": rec.trials[-4000:]}, ensure_ascii=False, indent=1), encoding="utf-8")
    print("\nCoverage (trials seen):")
    for k in sorted(rec.cover): print(f"  {k:28s} {rec.cover[k]}")
    if rec.notes:
        print(f"step errors ({len(rec.notes)}), first 8:"); [print("   ", n) for n in rec.notes[:8]]
    check(not rec.errors, f"no console errors ({len(rec.errors)}: {rec.errors[:3]})")
    check(not rec.stalls, f"no stalls ({len(rec.stalls)}: {[ (s['snap'].get('t') or {}).get('ex') for s in rec.stalls]})")
    for lg in logs[:1]:
        reg = lg.get("registered") or {}
        ex_met = {k[3:] for k in rec.cover if k.startswith("ex:")}; seg_met = {k[4:] for k in rec.cover if k.startswith("seg:")}
        skip_ex = {"demo", "placement", "cup-study", "cup-test"} if False else {"demo"}
        off_ex = set(reg.get("offEx", [])); off_seg = set(reg.get("offSeg", []))
        miss_ex = sorted(set(reg.get("ex", [])) - ex_met - skip_ex - off_ex); miss_seg = sorted(set(reg.get("seg", [])) - seg_met - off_seg)
        if off_seg:
            # the Japanese-only player is the identity case at journey scale: other districts stay out of its sessions;
            # their own suites cover them (ex_wfw, ex_shelf, districts_flow); a journey with two districts is M5's check
            print(f"note: districts this player does not follow are left out of coverage: {sorted(off_seg)} ({sorted(off_ex)})")
            met_off = sorted((off_seg & seg_met) | (off_ex & ex_met))
            check(not met_off, f"a player who follows only Japanese never meets another district (met: {met_off})")
        rare = {"forecast"}  # a rationed closer (weekly at most); in --quick runs and short runs it may not appear
        # v2: in five days Word for word's Quick lines (every few days), Spot the original (lines met on an earlier day) and
        # Overheard lines (four lines met before a later round; English clips are in the build now) may not come yet; the
        # 30-day run requires them
        if a_quick(): miss_ex = [x for x in miss_ex if x not in rare | {"cue", "spark", "moment", "story", "flow", "ear", "wayfind", "probe", "drift", "twins", "cup-study", "cup-test", "wfw-quick", "wfw-spot", "wfw-over"}]; miss_seg = [x for x in miss_seg if x not in rare | {"cues", "sparks", "moment-note", "moment-replay", "story", "flow", "ear", "wayfind", "drift", "twins", "cup-words"} and not x.startswith("probe-")]
        # the Shelf's what-next offer (shelf-more) needs another part or an unread text after a first reading; this player
        # gets one single-part starter, so it never comes, in five days or thirty (ex_shelf's first and play cover it)
        if "shelf-more" in miss_ex: print("note: shelf-more (the Shelf's what-next offer) is covered by ex_shelf, not this journey"); miss_ex = [x for x in miss_ex if x != "shelf-more"]
        if "forecast" in miss_ex: print("note: forecast (rationed closer) not met in this run"); miss_ex = [x for x in miss_ex if x != "forecast"]
        miss_seg = [x for x in miss_seg if x != "forecast"]
        if "wfw-over" in miss_ex and not reg.get("enClips"): print("note: Overheard lines (wfw-over) need English clips, which this build does not have"); miss_ex = [x for x in miss_ex if x != "wfw-over"]
        check(not miss_ex, f"every registered exercise met at least once (missing: {miss_ex}; of {len(reg.get('ex', []))})")
        check(not miss_seg, f"every registered segment met at least once (missing: {miss_seg}; of {len(reg.get('seg', []))})")
        heads = [(d["d"], d["kind"], d["head"]) for d in lg["days"] if d["d"] >= 3 and d["kind"] in ("guided", "stories", "exam", "calm")]
        import re
        pat = re.compile(r"came back|stayed|remembered|recalled", re.I)
        bad = [h for h in heads if not (h[2] and pat.search(h[2]))]
        check(len(bad) <= max(1, len(heads) // 6), f"results show the delayed-retention headline after sessions from day 3 on ({len(heads) - len(bad)}/{len(heads)}; without: {bad[:4]})")
    # v2 districts: the main player's rest and return (full runs), and no count of what is due on any screen
    for lg in logs[:1]:
        ev = lg.get("events") or {}
        rest = next((int(k) for k, v in ev.items() if "rest-wfw" in v), None)
        back = next((int(k) for k, v in ev.items() if "follow-wfw" in v and int(k) > 2), None)
        if rest and back:
            during = [t for t in rec.trials if t.get("tag") == lg["vp"] and t.get("day") and rest < t["day"] < back and (t.get("seg") == "wfw" or str(t.get("ex") or "").startswith("wfw"))]
            check(not during, f"a resting district deals nothing: no Word for word trial on days {rest + 1}-{back - 1} ({len(during)})")
            wb = [w for w in rec.welcome if w.get("tag") == lg["vp"] and w.get("seg") == "wfw" and (w.get("day") or 0) >= back]
            res_wb = [x["d"] for x in lg["days"] if x["d"] >= back and x.get("welcome")]
            check(bool(wb) and bool(res_wb), f"after {back - rest - 1} days of rest, Word for word opens with a welcome-back round (trials {[(w['day'], w['seg']) for w in wb][:3]}; results on days {res_wb[:3]})")
        fol = [k for k, v in ev.items() if "shelf-starter" in v]
        if fol:
            shelf = sorted({t["day"] for t in rec.trials if t.get("tag") == lg["vp"] and t.get("seg") == "shelf" and t.get("day")})
            check(len(shelf) >= 2, f"the Shelf takes turns in the sessions after its starter text (days {shelf[:12]})")
    check(not rec.duecounts, f"no count of what is due on Today or the results ({len(rec.duecounts)}: {rec.duecounts[:3]})")
    # the bar's "Step i of n" never grows inside a session (fp2-ret: the review the plan adds at the end read "Step 7 of 7"
    # after "Step 6 of 6"; it reads "Review · n min left")
    import re as _re
    grew, tails, top = [], 0, {}
    for t in rec.trials:
        sid = str(t.get("id") or "").rsplit("-", 1)[0]
        m = _re.match(r"Step (\d+) of (\d+)", t.get("bar") or "")
        if (t.get("bar") or "").startswith("Review"): tails += 1
        if not m or not sid: continue
        g = (t.get("tag"), t.get("day"), sid); n = int(m.group(2))
        if g in top and n > top[g]: grew.append((t.get("tag"), t.get("day"), top[g], n))
        top[g] = max(top.get(g, 0), n)
    print(f"note: {tails} trials in a review tail ('Review · n min left')")
    check(not grew, f"the step count never grows inside a session ({len(grew)}: {grew[:3]})")
    sm = {}
    for x in rec.small: sm.setdefault((x["ex"], x["step"], tuple(x["small"][:1])), 0); sm[(x["ex"], x["step"], tuple(x["small"][:1]))] += 1
    check(not sm, f"every control on a scored screen is at least 44 px ({len(sm)} kinds: {list(sm)[:4]})")
    check(not rec.layout, f"every scored layout fits ({len(rec.layout)}: {rec.layout[:3]})")

if __name__ == "__main__":
    asyncio.run(main())
