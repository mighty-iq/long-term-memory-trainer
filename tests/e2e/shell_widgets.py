"""Components through the exercise host with forced formats: choice 2/4/6 (fixed slots, number keys), kana tiles,
romaji typing (live kana, Enter ignored while an IME composes), the reproduce step for tiles and typing, the scene card
for every place (furigana shown, on tap, hidden; Gothic and Mincho), feedback verdicts, dialogs (focus trap, Escape
closes only the top one), onset stamping and RT, and audio decoding a real MP3 after a tap. Screenshots in out/.
Run: tools/with-browser.sh python3 tests/e2e/shell_widgets.py"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, open_page, save_json
from shell_common import install, tone_b64, no_hscroll, shot, Checks

async def fits(page):
    """The gallery overlay (the trial under test) fits the viewport without scrolling."""
    return await page.evaluate("() => { const g = document.getElementById('gallery'); return g.scrollHeight <= g.clientHeight + 1; }")

MOUNT = """(spec) => {
  M.ui.dialog.closeAll(); M.app.chimera.closeLight();
  let g = document.getElementById('gallery'); if (g) g.remove();
  g = M.ui.h('div#gallery.screen', { style: { position: 'fixed', inset: '0', background: 'var(--paper)', 'z-index': '20', overflow: 'auto', padding: '6px 16px 10px' } });
  document.body.appendChild(g);
  const el = M.ui.h('div.trial'); g.appendChild(M.ui.h('div.session', M.ui.h('div.stage', el), M.ui.h('div.fbzone#gfb')));
  window.__res = null;
  const t = spec.trial; t.item = M.content.words.find(w => w.id === spec.item) || M.content.kana.find(k => k.id === spec.item);
  const ctl = M.ex.host(t, { el, content: M.content, rng: M.rng.make('g'), onDone: (r, m) => { window.__res = { r, m }; } });
  M.ex.get('demo').render(t, ctl.host); ctl.stamp(); window.__ctl = ctl;
  return true; }"""

def word_trial(fmt, facet="mean", item="w:0001", **kw):
    t = {"id": "g-" + fmt + facet, "key": item + "#" + facet, "ex": "recall", "fmt": fmt, "facet": facet, "phase": "review", "kind": "word",
         "ctx": {"id": "s:00001|g|n|station|yuki", "sent": "s:00001", "font": "gothic", "voice": {"rate": 1, "hi": False}, "place": "station", "who": "yuki"},
         "prompt": {"show": "jp" if facet == "mean" else "en"}}
    t.update(kw)
    return t

async def main():
    c = Checks("shell_widgets")
    tone = tone_b64()
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vp in ("narrow", "sideways", "desktop"):
            ctx, page, errors = await open_page(b, vp=vp)
            await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')")
            await page.click('#welcome-go')
            await install(page, use_fixture_always=True)
            # choice 2/4/6 with fixed slots and number keys
            for n in (2, 4, 6):
                opts = ["station", "pond", "face", "voice", "house", "red"][:n]
                await page.evaluate(MOUNT, {"item": "w:0001", "trial": word_trial("choice%d" % n, options=opts, answer="station", answerIdx=0)})
                c.ok(await page.locator('#gallery .opt').count() == n, f"{vp}: choice{n} renders {n} options")
                boxes = [await page.locator('#gallery .opt').nth(i).bounding_box() for i in range(n)]
                c.ok(all(bx["height"] >= 44 and bx["width"] >= 44 for bx in boxes), f"{vp}: choice{n} targets ≥ 44 px")
                c.ok(await fits(page) and await no_hscroll(page), f"{vp}: choice{n} fits without scrolling")
                await shot(page, f"widgets-{vp}-choice{n}.png")
                await page.wait_for_timeout(120)
                await page.keyboard.press("1")
                res = await page.evaluate("window.__res")
                c.ok(res and res["r"]["correct"] is True, f"{vp}: number key 1 answers choice{n}")
                c.ok(res and (res["r"]["rtMs"] is None or res["r"]["rtMs"] >= 100), f"{vp}: RT measured from the onset frame ({res and res['r']['rtMs']})")
            # tiles: build the answer, then reproduce
            await page.evaluate(MOUNT, {"item": "w:0001", "trial": word_trial("tiles", facet="form", answer="えき", tiles=["き", "え", "さ", "お"], check={"kind": "kana", "target": {"kana": "えき", "lemma": "駅"}})})
            c.ok(await fits(page), f"{vp}: tiles fit without scrolling")
            await page.click('#gallery .tile >> text="え"'); await page.click('#gallery .tile >> text="き"')
            c.ok(await page.inner_text('#gallery .tile-line') == "えき", f"{vp}: tiles build the answer")
            await shot(page, f"widgets-{vp}-tiles.png")
            await page.click('#gallery .tile-ok')
            res = await page.evaluate("window.__res")
            c.ok(res and res["r"]["correct"], f"{vp}: tiles answer checked through M.match")
            # romaji typing: live kana, IME composition does not submit
            await page.evaluate(MOUNT, {"item": "w:0001", "trial": word_trial("type", facet="form", answer="えき", check={"kind": "kana", "target": {"kana": "えき", "lemma": "駅"}})})
            await page.fill('#gallery .rmj-input', 'kitte')
            c.ok(await page.inner_text('#gallery .rmj-preview') == "きって", f"{vp}: romaji converts live (kitte → きって)")
            await page.evaluate("""() => { const i = document.querySelector('#gallery .rmj-input');
                i.dispatchEvent(new CompositionEvent('compositionstart'));
                i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, isComposing: true, bubbles: true })); }""")
            c.ok(await page.evaluate("window.__res") is None, f"{vp}: Enter during IME composition does not submit")
            await page.evaluate("() => { const i = document.querySelector('#gallery .rmj-input'); i.dispatchEvent(new CompositionEvent('compositionend')); }")
            await page.wait_for_timeout(80)
            await page.fill('#gallery .rmj-input', 'eki')
            await shot(page, f"widgets-{vp}-romaji.png")
            await page.press('#gallery .rmj-input', 'Enter')
            res = await page.evaluate("window.__res")
            c.ok(res and res["r"]["correct"], f"{vp}: typed romaji answer accepted")
            c.ok(await fits(page), f"{vp}: typing fits without scrolling")
            # default reproduce step for typing and tiles
            for fmt in ("type", "tiles"):
                await page.evaluate("""fmt => { const g = document.getElementById('gallery'); M.ui.clear(g); const el = M.ui.h('div.trial'); g.appendChild(el);
                    window.__rep = false; const t = { fmt, answer: 'えき', tiles: ['え', 'き', 'お'], check: { kind: 'kana', target: { kana: 'えき', lemma: '駅' } } };
                    M.ex.reproduce(t, el, { content: M.content, rng: M.rng.make('r'), touch: fmt === 'tiles', onDone: () => { window.__rep = true; } }); }""", fmt)
                if fmt == "type":
                    await page.fill('#gallery .repro .rmj-input', 'eke'); await page.press('#gallery .repro .rmj-input', 'Enter')
                    c.ok(not await page.evaluate("window.__rep"), f"{vp}: reproduce refuses a wrong copy")
                    await page.fill('#gallery .repro .rmj-input', 'eki'); await page.press('#gallery .repro .rmj-input', 'Enter')
                else:
                    await page.click('#gallery .repro .tile >> text="え"'); await page.click('#gallery .repro .tile >> text="き"'); await page.click('#gallery .repro .tile-ok')
                c.ok(await page.evaluate("window.__rep"), f"{vp}: reproduce ({fmt}) completes with the right answer")
            # scene card for every place, furigana modes, Mincho
            ids = await page.evaluate("M.ui.places.ids")
            await page.evaluate("""ids => { const g = document.getElementById('gallery'); M.ui.clear(g);
                const grid = M.ui.h('div', { style: { display: 'grid', 'grid-template-columns': 'repeat(auto-fill, minmax(300px, 1fr))', gap: '10px' } });
                ids.forEach((id, i) => { const s = M.content.sents[i % M.content.sents.length];
                  grid.appendChild(M.ui.scene({ content: M.content, sent: s.id, place: id, mark: s.target, furigana: ['show', 'tap', 'hide'][i % 3], font: i % 4 === 3 ? 'mincho' : 'gothic', en: i % 2 === 0 }).el); });
                g.appendChild(grid); }""", ids)
            c.ok(await page.locator('#gallery .scene').count() == len(ids), f"{vp}: a scene card for each of {len(ids)} places")
            c.ok(await page.locator('#gallery .scene .place').count() == len(ids), f"{vp}: every place has its drawing")
            c.ok(await page.locator('#gallery .scene.mincho').count() >= 2, f"{vp}: Mincho variant")
            c.ok(await page.evaluate("[...document.querySelectorAll('#gallery .sent')].every(e => e.getAttribute('lang') === 'ja')"), f"{vp}: sentences carry lang=ja")
            await shot(page, f"widgets-{vp}-places.png")
            await page.locator('#gallery .rt-tap').first.click()
            c.ok(await page.locator('#gallery .rt-tap.rt-on').count() == 1, f"{vp}: furigana on tap")
            # feedback verdicts
            await page.evaluate("""() => { const g = document.getElementById('gallery'); M.ui.clear(g);
                ['right', 'near', 'wrong'].forEach(v => M.ui.feedback(g, { verdict: v, answer: { text: '駅', sub: 'えき · station' }, detail: v === 'near' ? 'Long vowel: the length changes the word.' : null, next: { label: 'Next', onClick: () => {} } })); }""")
            c.ok(await page.locator('#gallery .fb-right .fb-word').inner_text() == "Right", f"{vp}: verdicts carry words, not colour alone")
            await shot(page, f"widgets-{vp}-feedback.png")
            # dialogs: focus trap and Escape closes only the top one
            await page.evaluate("""() => { M.ui.dialog({ title: 'One', actions: [{ label: 'A' }, { label: 'B' }] }); M.ui.dialog({ title: 'Two', actions: [{ label: 'C' }, { label: 'D' }] }); }""")
            for _ in range(5):
                await page.keyboard.press("Tab")
            c.ok(await page.evaluate("document.activeElement.closest('.dlg') && document.activeElement.closest('.dlg').querySelector('.dlg-title').textContent") == "Two", f"{vp}: Tab stays in the top dialog")
            await page.keyboard.press("Escape")
            c.ok(await page.evaluate("M.ui.dialog.count()") == 1, f"{vp}: Escape closes only the top dialog")
            await page.keyboard.press("Escape")
            c.ok(await page.evaluate("M.ui.dialog.count()") == 0, f"{vp}: second Escape closes the next")
            # audio: decode a real MP3 after a tap
            if tone and vp == "desktop":
                await page.evaluate("b64 => M.audioPack({ 'k:h:あ': b64 })", tone)
                await page.click('#gallery')  # the first gesture unlocks audio
                ok = await page.evaluate("M.audio.play('k:h:あ', { rate: 1.2 })")
                c.ok(ok is True, f"audio: a pack clip decodes and plays to its end ({ok})")
                c.ok(await page.evaluate("M.audio.play('missing-key')") is False, "audio: a missing clip resolves false, never throws")
                c.ok(await page.evaluate("M.audio.play('k:h:あ@slow')") is True, "audio: a missing @variant falls back to its base clip")
            errs = await page.evaluate("M.errors.list")
            c.ok(not errors and not errs, f"{vp}: no console or app errors {errors} {errs}")
            await ctx.close()
        await b.close()
    save_json("shell_widgets.json", {"fails": c.fails, "checks": c.n})
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
