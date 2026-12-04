"""Stories in the browser: the first story narrated as its tutorial into the scored check, read while listening (each line's
mark starts with its clip and the next line follows the clip's end by the gap: the audio-timing check), glosses on tap and
the three-option guess for a new target, the prediction before the ending (later lines hidden until the guess), English
on request, definitions after reading, the quick check (right, then a miss with its re-entry step), the results line, the
story history, a second story without the tutorial, and no scroll on any layout at 1366x768, 390x844, 360x640 and 640x360,
light and dark. Run: tools/with-browser.sh python3 tests/e2e/org_story.py [desktop|phone|narrow|sideways ...]"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from org_common import open_app, setup, start, trial, fits, overflow, wait_trial, small_targets, answer_feedback, save

RUNS = [("desktop", "light"), ("phone", "dark"), ("narrow", "light"), ("sideways", "dark")]

# clip durations as decoded by the page's own audio context (seconds)
DUR = """async (keys) => { const out = {}; const ctx = new (window.AudioContext || window.webkitAudioContext)();
  for (const k of keys) { const d = M.audioData[k]; if (!d) continue; let s = d; const i = s.indexOf('base64,'); if (i >= 0) s = s.slice(i + 7);
    const bin = atob(s), u = new Uint8Array(bin.length); for (let j = 0; j < bin.length; j++) u[j] = bin.charCodeAt(j);
    try { const buf = await ctx.decodeAudioData(u.buffer); out[k] = buf.duration; } catch (e) { out[k] = null; } }
  try { ctx.close(); } catch (e) {} return out; }"""

async def read_story(page, c, tag, first, vp):
    """Plays the reading step through; returns the story id."""
    s = await wait_trial(page)
    c.ok(s.get("ex") == "story" and s.get("step") == "read", f"{tag}: a story opens ({s})")
    sid = await page.evaluate("() => M.app.runner._R().trial.story")
    await page.wait_for_selector('.sr-line.is-cur', timeout=8000)
    c.ok(await fits(page), f"{tag}: the reader fits without a page scroll {await overflow(page)}")
    c.ok(not await small_targets(page), f"{tag}: controls ≥ 44 px {await small_targets(page)}")
    tip = await page.locator('.sr-gloss .sr-tip').count()
    c.ok(bool(tip) == first, f"{tag}: narrated tutorial line only on the first story (tip={tip})")
    info = await page.evaluate("""() => { const t = M.app.runner._R().trial, st = M.stories.index(M.content).stories[t.story];
      const after = t.pred ? st.lines.findIndex(l => l.id === t.pred.after) : -1;
      return { n: st.lines.length, after, keys: st.lines.map(l => l.audio), hidden: Array.from(document.querySelectorAll('.sr-line')).map(r => r.hidden),
        mc: Object.keys(t.mc || {}), targets: st.targets }; }""")
    if info["after"] >= 0:
        c.ok(all(info["hidden"][i] == (i > info["after"]) for i in range(info["n"])), f"{tag}: lines after the prediction point are hidden until the guess")
    # a word's meaning on tap
    await page.click('.sr-line:not([hidden]) .sr-w >> nth=0')
    c.ok(await page.locator('.sr-gloss .sr-gm, .sr-gloss .sr-mc').count() >= 1, f"{tag}: a tapped word shows its meaning (or the guess for a new word)")
    if info["mc"]:
        wid = info["mc"][0]
        loc = page.locator(f'.sr-line:not([hidden]) .sr-w[data-w="{wid}"]')
        if await loc.count():
            await loc.first.click()
            c.ok(await page.locator('.sr-gloss .sr-mc .opt').count() == 3, f"{tag}: a new target asks a three-option guess first")
            await page.click('.sr-gloss .sr-mc .opt[data-i="0"]')
            c.ok(await page.locator('.sr-gloss .sr-gm').count() == 1, f"{tag}: then shows the meaning")
    # English on request
    await page.click('[data-act="en"]')
    c.ok(await page.locator('.sr-line:not([hidden]) .sr-en:not(.hidden)').count() >= 1, f"{tag}: English lines on request")
    await page.click('[data-act="en"]')
    if info["after"] >= 0:
        await page.wait_for_selector('.sr-pred', timeout=60000)
        c.ok(await fits(page), f"{tag}: the prediction fits {await overflow(page)}")
        c.ok(await page.locator('.sr-line[hidden]').count() == info["n"] - info["after"] - 1, f"{tag}: the ending stays hidden during the guess")
        await page.screenshot(path=str(OUT / f"org-story-{vp}-pred.png"))
        await page.click('.sr-pred .opt[data-i="1"]')
        c.ok(await page.locator('.sr-line[hidden]').count() == 0, f"{tag}: the rest of the story appears after the guess")
    await page.wait_for_selector('[data-act="story-end"]', timeout=60000)
    tm = await page.evaluate("() => M.exStoryReader.timing.filter(x => !x.replay)")
    dur = await page.evaluate(DUR, info["keys"])
    return sid, tm, dur, info

def timing_check(c, tag, tm, dur, info):
    """Each auto-played line: its clip played to the end, its mark lasted about the clip, and the next line started one gap later."""
    seq = [x for x in tm if x.get("end") is not None]
    played = sorted(set(x["i"] for x in seq))
    c.ok(played == list(range(info["n"])), f"{tag}: every line was played in order ({played})")
    full = [x for x in seq if x["full"]]
    c.ok(len(full) >= info["n"] - 1, f"{tag}: clips played to their end ({len(full)} of {len(seq)})")
    bad = []
    for x in full:
        d = dur.get(info["keys"][x["i"]])
        if d and abs((x["end"] - x["start"]) / 1000 - d) > 0.35:
            bad.append((x["i"], round((x["end"] - x["start"]) / 1000, 2), round(d, 2)))
    c.ok(not bad, f"{tag}: each line's mark lasts as long as its clip ±0.35 s {bad}")
    gaps = []
    for a, b in zip(seq, seq[1:]):
        if b["i"] == a["i"] + 1 and a["full"] and b["i"] != (info["after"] + 1 if info["after"] >= 0 else -1):
            gaps.append(round(b["start"] - a["end"]))
    c.ok(gaps and all(350 <= g <= 900 for g in gaps), f"{tag}: the next line starts one gap after the clip ends {gaps}")
    print(f"  {tag}: {len(full)} lines played to the end; mark vs clip (s): " + ", ".join(f"{round((x['end'] - x['start']) / 1000, 2)}/{round(dur.get(info['keys'][x['i']]) or 0, 2)}" for x in full[:4]) + f" …; gaps (ms) {gaps}")

async def finish_story(page, c, tag, vp, scheme, first):
    await page.click('[data-act="story-end"]')
    if await page.locator('[data-act="defs-done"]').count():
        c.ok(await fits(page), f"{tag}: the definitions fit")
        cap = await page.locator('.trial .ex-cap').count()
        c.ok(bool(cap) == first, f"{tag}: definitions narrated on the first story only")
        await page.screenshot(path=str(OUT / f"org-story-{vp}-{scheme}-defs.png"))
        await page.click('[data-act="defs-done"]')
    checks, missed = 0, False
    for k in range(5):
        s = await wait_trial(page)
        if s.get("scr") != "session" or s.get("ex") != "story":
            break
        if s["phase"] != "trial":
            await answer_feedback(page); continue
        checks += 1
        c.ok(s["step"] == "check" and s["fmt"].startswith("choice"), f"{tag}: quick check is a scored choice ({s})")
        c.ok(await fits(page), f"{tag}: check {k} fits without a scroll {await overflow(page)}")
        if k == 0:
            c.ok(bool(await page.locator('.trial .ex-cap').count()) == first, f"{tag}: the first check carries its one-line reason")
            await page.screenshot(path=str(OUT / f"org-story-{vp}-{scheme}-check.png"))
        right = k != 1
        idx = s["answerIdx"] if right else (s["answerIdx"] + 1) % s["nopt"]
        if vp == "desktop" and k == 0:
            await page.keyboard.press(str(idx + 1))
        else:
            await page.click(f'.trial .opt[data-i="{idx}"]')
        await page.wait_for_function("() => { const R = M.app.runner._R(); return !R || R.phase !== 'trial'; }")
        s2 = await trial(page)
        if not right:
            missed = True
            c.ok(s2["phase"] == "repro", f"{tag}: a miss asks for the answer once ({s2['phase']})")
            await page.screenshot(path=str(OUT / f"org-story-{vp}-{scheme}-miss.png"))
            c.ok(await fits(page), f"{tag}: the miss and its re-entry fit {await overflow(page)}")
        await answer_feedback(page)
    c.ok(checks >= 2, f"{tag}: two or three check questions ({checks})")
    return checks, missed

async def run(b, c, vp, scheme):
    tag = f"{vp}/{scheme}"
    ctx, page, errors = await open_app(b, vp=vp, scheme=scheme)
    await setup(page, words=250, stage=2)
    # one target of the first story unknown: the reader must ask the guess for it
    await page.evaluate("""() => { const st = M.stories.pick(M.store.state, M.content, Date.now(), { salt: 0 }); return st ? st.story.id : null; }""")
    await page.evaluate("""() => { const c = M.stories.candidates(M.store.state, M.content, Date.now(), {}); c.forEach(x => { delete M.store.state.items[x.story.targets[0] + '#mean']; }); M.store.save('t'); }""")
    await start(page, mode="free", pick="story")
    sid, tm, dur, info = await read_story(page, c, tag, True, vp)
    timing_check(c, tag, tm, dur, info)
    c.ok(len(info["mc"]) >= 1, f"{tag}: the unknown target got a guess")
    await finish_story(page, c, tag, vp, scheme, True)
    await page.wait_for_function("() => M.app.current() === 'results'", timeout=15000)
    seg = await page.evaluate("() => { const li = document.querySelector('.res-segs [data-seg=\"story\"]'); return li ? li.textContent : null; }")
    c.ok(seg and "Read:" in seg and "Quick check" in seg, f"{tag}: the results sheet has the story line ({seg})")
    h = await page.evaluate("sid => M.store.state.game['story:' + sid]", sid)
    c.ok(h and h["done"] == 1 and h["seen"] == info["n"] and h.get("fin") and len(h.get("ck", [])) >= 2, f"{tag}: the story history is stored ({h})")
    c.ok(await page.evaluate("() => M.store.hasFlag('ex:story-tut')"), f"{tag}: the tutorial flag is set after the first story")
    # a second story: no tutorial lines, and a different story (episode 2 of the same series, or another series)
    if vp in ("phone", "desktop"):
        await page.evaluate("() => M.app.go('home')")
        await start(page, mode="free", pick="story")
        sid2, tm2, dur2, info2 = await read_story(page, c, tag + " 2nd", False, vp)
        c.ok(sid2 != sid, f"{tag}: the second story is another one ({sid} → {sid2})")
        await finish_story(page, c, tag + " 2nd", vp, scheme, False)
    c.ok(not errors, f"{tag}: no console errors {errors[:3]}")
    await ctx.close()

async def main(vps):
    c = Checks("org_story")
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vp, scheme in RUNS:
            if vps and vp not in vps:
                continue
            await run(b, c, vp, scheme)
        await b.close()
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main(sys.argv[1:])))
