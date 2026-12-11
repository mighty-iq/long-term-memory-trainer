"""Stories without audio in the single file (review P1): the offline file has no clips for the echo stories, so the story
reader shows no ▶ on a line without a clip and no ▶ Play when no line has one, its tip says read rather than listen, the
lines are paced by their length and a held session resumes the pacing by itself; a story with clips keeps every control.
Drift's story radio never plays a silent story: it takes the read story heard least that has audio, or leaves the step
out. Runs on dist/machi.html with its real audio index, at 390x844 night and 1366x768 day.
Run: tools/with-browser.sh python3 tests/e2e/story_silent.py [phone|desktop]"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from org_common import open_app, setup

RUNS = [("phone", "night"), ("desktop", "day")]

MOUNT = """([sid, tut, held]) => {
  const st = M.content.stories.find(s => s.id === sid);
  document.querySelectorAll('.t-silent').forEach(x => x.remove());
  const wrap = document.createElement('div'); wrap.className = 't-silent session';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:var(--paper);display:flex;flex-direction:column;padding:12px;';
  const el = document.createElement('div'); el.className = 'trial'; el.style.cssText = 'display:flex;flex-direction:column;gap:8px;height:100%;';
  wrap.appendChild(el); document.body.appendChild(wrap);
  window.__ended = null;
  window.__ctl = M.exStoryReader.mount(el, { story: st, content: M.content, host: { audio: M.audio }, trial: {}, tut,
    pred: st.predict ? Object.assign({}, st.predict, { answerIdx: st.predict.options.indexOf(st.predict.answer) }) : null,
    onEnd: out => { window.__ended = out; } });
  if (held) wrap.classList.add('paused');
  return { lines: st.lines.length, clips: st.lines.filter(l => M.audio.has(l.audio)).length };
}"""
READ = """() => { const el = document.querySelector('.t-silent .trial');
  return { play: el.querySelectorAll('.sr-play').length, playAll: !!el.querySelector('.sr-playall'), noClip: el.querySelectorAll('.sr-line.no-clip').length,
    tip: (el.querySelector('.sr-tip') || {}).textContent || '', end: !!el.querySelector('[data-act="story-end"]'), pred: !!el.querySelector('.sr-pred'),
    played: window.__ctl.state().played }; }"""

async def run(b, c, vp, theme):
    tag = f"{vp}/{theme}"
    ctx, page, errors = await open_app(b, vp=vp, scheme="dark" if theme == "night" else "light")
    await setup(page, words=250, stage=2)
    await page.evaluate("t => document.documentElement.setAttribute('data-theme', t)", theme)
    # a silent echo story (no clip in the single file) and a main story with clips
    silent = await page.evaluate("() => (M.content.stories.find(s => s.echo && s.lines.every(l => !M.audio.has(l.audio))) || {}).id || null")
    loud = await page.evaluate("() => (M.content.stories.find(s => !s.echo && s.lines.every(l => M.audio.has(l.audio))) || {}).id || null")
    c.ok(silent and loud, f"{tag}: the single file has a silent echo story ({silent}) and a main story with clips ({loud})")
    info = await page.evaluate(MOUNT, [silent, True, False])
    r = await page.evaluate(READ)
    c.ok(info["clips"] == 0 and r["play"] == 0 and not r["playAll"], f"{tag}: silent story: no ▶ per line, no ▶ Play ({r})")
    c.ok(r["noClip"] == info["lines"], f"{tag}: every line is marked as having no clip ({r['noClip']}/{info['lines']})")
    c.ok(r["tip"].startswith("Read at your own pace") and "▶" not in r["tip"], f"{tag}: the tip says read, not listen ({r['tip']!r})")
    await page.screenshot(path=str(OUT / f"story-silent-{vp}-{theme}.png"))
    await page.wait_for_function("() => !!document.querySelector('.t-silent [data-act=\"story-end\"]') || !!document.querySelector('.t-silent .sr-pred')", timeout=90000)
    r = await page.evaluate(READ)
    c.ok(r["end"] or r["pred"], f"{tag}: the paced reading reaches the end by itself ({r})")
    # a held session holds the pacing and then resumes it by itself (there is no Play to tap)
    await page.evaluate(MOUNT, [silent, False, True])
    await page.wait_for_timeout(5000)
    r1 = await page.evaluate(READ)
    c.ok(r1["played"] <= 0 and not r1["end"], f"{tag}: held: the pacing waits ({r1})")
    await page.evaluate("() => document.querySelector('.t-silent').classList.remove('paused')")
    await page.wait_for_function("() => !!document.querySelector('.t-silent [data-act=\"story-end\"]')", timeout=90000)
    c.ok(True, f"{tag}: released: the pacing resumes and reaches the end")
    # a story with clips keeps every control
    info = await page.evaluate(MOUNT, [loud, True, False])
    r = await page.evaluate(READ)
    c.ok(r["play"] == info["lines"] and r["playAll"] and r["noClip"] == 0, f"{tag}: story with clips: ▶ on each line and ▶ Play ({r})")
    c.ok(r["tip"].startswith("Listen and read along"), f"{tag}: its tip says listen ({r['tip']!r})")
    await page.evaluate("() => { window.__ctl.finish(); document.querySelectorAll('.t-silent').forEach(x => x.remove()); }")
    # Drift's story radio: the engine's pick is the silent echo (heard least); the radio takes the read story with clips
    out = await page.evaluate("""([silent, loud]) => {
      const g = M.store.state.game, now = Date.now();
      g['story:' + silent] = { done: 1, last: now - 86400000, upd: now };
      g['story:' + loud] = { done: 1, last: now - 2 * 86400000, radio: 2, rlast: now - 86400000, upd: now };
      const res = [];
      for (const only of [false, true]) {
        if (only) delete g['story:' + loud];
        const el = document.createElement('div'); el.className = 'trial'; document.body.appendChild(el);
        const t = { ex: 'drift', step: 'radio', story: silent }, host = { el, content: M.content, audio: M.audio, done: r => { t.done = r; }, isDone: () => !!t.done };
        M.exDrift.render(t, host);
        res.push({ story: t.story, out: t.out || null, done: !!t.done, title: (el.querySelector('.sr-title-en') || {}).textContent || null,
          want: (M.content.stories.find(s => s.id === loud).title || {}).en });
        el.remove();
      }
      return res;
    }""", [silent, loud])
    c.ok(out[0]["story"] == loud and out[0]["title"] == out[0]["want"] and not out[0]["done"], f"{tag}: radio: the story with clips plays instead of the silent one ({out[0]})")
    c.ok(out[1]["done"] and out[1]["out"] == {"heard": False}, f"{tag}: radio: with only silent stories read, the step is left out ({out[1]})")
    c.ok(not errors, f"{tag}: no console errors {errors[:3]}")
    await ctx.close()

async def main(vps):
    c = Checks("story_silent")
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vp, theme in RUNS:
            if vps and vp not in vps:
                continue
            await run(b, c, vp, theme)
        await b.close()
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main(sys.argv[1:])))
