"""Story lines as Scene shift frames (science review S2) through the real session screen: a word met in a story the
player has read gets recall trials framed by that story line (meaning: the line with the word marked; production: the
line with the word blanked and its English; listening: the story's place and speaker), in the story's place and with
the line's speaker. A wrong answer goes through the reproduce step without errors. At 360x640 and 1366x768.
Screenshots: out/lines-*.png. Run: tools/with-browser.sh python3 tests/e2e/shell_lines.py"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from ex_common import state, act, open_app

SETUP = r"""() => {
  const C = M.content, st = M.store.state, W = C.words, now = Date.now(), DAY = 86400000;
  const met = (key) => { if (!st.items[key]) st.items[key] = { fsrs: { S: 2, D: 5, last: now - DAY, reps: 2, lapses: 0 }, actr: { alpha: 0.3, enc: [] },
    ctx: [], ctxOk: [], succ: [], first: now - 3 * DAY, seen: now - DAY, upd: now - DAY }; };
  C.kana.filter(k => k.script === 'h' && k.kind === 'basic').forEach(k => met(k.id + '#kana'));
  W.slice(0, 150).forEach(w => met(w.id + '#mean'));
  M.store.setProfile({ stage: 1, placement: { v: 1, kana: false, test: true } });
  M.store.setSettings({ minutes: 20 });
  // a met word with a spoken story line (and one with a narrated line, if any), from a story read to its end
  const lines = {}; C.stories.forEach(s => s.lines.forEach(l => { lines[l.id] = { s, l }; }));
  const pickLine = (spoken) => { for (const w of W.slice(0, 150)) for (const id of (w.lines || [])) { const x = lines[id];
    if (x && !!x.l.who === spoken && x.l.parts.some(p => p.w === w.id)) return { w, s: x.s, l: x.l }; } return null; };
  const a = pickLine(true), b = pickLine(false) || a;
  st.game = st.game || {};
  [a, b].forEach(x => { st.game['story:' + x.s.id] = { n: 1, done: 1, seen: x.s.lines.length, first: now - 2 * DAY, last: now - 2 * DAY }; });
  let n = 0;
  window.__craft = function (o) {
    const item = o.x.w, rng = M.rng.make('lines:' + item.id + ':' + o.facet + ':' + o.fmt);
    const env = { state: st, content: C, rng, metWords: W.filter(w => st.items[w.id + '#mean']), metKana: [], lastSlot: null };
    const key = M.facets.key(item.id, o.facet);
    const t = { id: 'lines-' + (++n), phase: 'review', key, itemId: item.id, item, facet: o.facet, kind: 'word', skill: M.trials.skillKey(o.facet, item), ex: 'recall', fmt: o.fmt, dist: 2 };
    let c = null;
    for (let i = 0; i < 300 && !(c && c.sent === o.x.l.id); i++) c = M.contexts.pick({ ctx: ['a', 'b', 'c', 'd', 'e', 'f'] }, C, rng, 2, item.id);
    t.ctx = c;
    t.prompt = { show: { mean: 'jp', form: 'en', listen: 'audio' }[o.facet] };
    const k = M.ladder.nOptions(o.fmt);
    if (k) { const r = M.options.avoidSlot(M.options.choices(env, item, o.facet, k, { exposures: 3 }), null, rng);
      Object.assign(t, { options: r.options, optionIds: r.optionIds, answer: r.answer, answerIdx: r.answerIdx }); }
    else t.answer = o.facet === 'mean' ? item.gloss[0] : item.kana;
    t.check = o.facet === 'mean' ? { kind: 'meaning', target: { gloss: item.gloss, syn: item.syn || [] } } : { kind: 'kana', target: { kana: item.kana, lemma: item.lemma } };
    return t;
  };
  const P = [
    { o: { x: a, facet: 'mean', fmt: 'choice4' }, right: true, label: 'mean' },
    { o: { x: a, facet: 'form', fmt: 'choice4' }, right: false, label: 'form-wrong' },
    { o: { x: b, facet: 'listen', fmt: 'choice4' }, right: true, label: 'listen' },
    { o: { x: b, facet: 'mean', fmt: 'choice6' }, right: true, label: 'mean-narrated' }];
  window.__plan = P.slice(); window.__served = null;
  window.__want = P.map(p => ({ label: p.label, line: p.o.x.l.id, place: p.o.x.s.place, who: p.o.x.l.who || '', en: p.o.x.l.en,
    text: p.o.x.l.parts.filter(q => q.w !== p.o.x.w.id).map(q => q.t).join('') }));
  const oc = M.session.create;
  M.session.create = function () {
    const e = oc.apply(this, arguments);
    e.next = function () { const x = window.__plan.shift(); window.__served = x || null; if (!x) return null; return window.__craft(x.o); };
    return e;
  };
  if (M.plan) M.plan.create = M.session.create;
  return { a: a && a.l.id, b: b && b.l.id };
}"""

PROMPT = r"""() => {
  const top = document.querySelector('.trial .ex-top'); if (!top) return null;
  const fig = top.querySelector('figure.scene'), c = top.cloneNode(true);
  c.querySelectorAll('rt, rp').forEach(e => e.remove());
  const R = M.app.runner._R(), t = R && R.trial;
  return { sent: t && t.ctx && t.ctx.sent, place: fig ? fig.getAttribute('data-place') : null, who: fig ? fig.getAttribute('data-who') : null,
    text: c.textContent, mark: top.querySelectorAll('.mark').length, blank: top.querySelectorAll('.blank').length, sentEl: !!top.querySelector('p.sent') };
}"""

async def run(b, c, vp):
    ctx, page, errors = await open_app(b, vp=vp)
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')")
    if await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    got = await page.evaluate(SETUP)
    c.ok(got["a"] is not None, f"{vp}: a met word has a spoken story line ({got})")
    want = await page.evaluate("window.__want")
    await page.click('#start')
    seen, steps = set(), 0
    while steps < 60:
        steps += 1
        await page.wait_for_function("""() => { if (M.app.current() !== 'session') return true; const R = M.app.runner._R(); if (!R) return true;
            return (R.phase === 'trial' && document.querySelector('.trial')) || (R.phase === 'feedback' && document.querySelector('.fb .fb-next'))
              || (R.phase === 'repro' && document.querySelector('.repro')); }""", timeout=10000)
        s = await state(page)
        if s["scr"] != "session":
            break
        x = await page.evaluate("window.__served")
        lab = x["label"] if x else "?"
        real = s.get("phase") == "trial" and not s.get("prac") and not s.get("pracEnd")
        if real and lab not in seen:
            seen.add(lab)
            w = next(q for q in want if q["label"] == lab)
            p = await page.evaluate(PROMPT)
            c.ok(p and p["sent"] == w["line"], f"{vp}: {lab}: the trial is framed by the story line ({p and p['sent']} vs {w['line']})")
            c.ok(p and p["place"] == w["place"] and p["who"] == w["who"], f"{vp}: {lab}: story place and line speaker ({p and (p['place'], p['who'])} vs {(w['place'], w['who'])})")
            if lab.startswith("mean"):
                c.ok(p["sentEl"] and p["mark"] >= 1 and w["text"][:3] in p["text"], f"{vp}: {lab}: the line with the word marked")
            if lab.startswith("form"):
                c.ok(p["sentEl"] and p["blank"] >= 1 and w["en"] in p["text"], f"{vp}: {lab}: the line with a blank and its English")
            await page.screenshot(path=str(OUT / f"lines-{vp}-{lab}.png"))
        if s.get("phase") == "repro" and lab + "-repro" not in seen:
            seen.add(lab + "-repro")
            await page.screenshot(path=str(OUT / f"lines-{vp}-{lab}-repro.png"))
        await act(page, s, right=(x or {}).get("right", True))
    c.ok({"mean", "form-wrong", "listen", "mean-narrated"} <= seen, f"{vp}: all four trials shown ({sorted(seen)})")
    c.ok(not errors, f"{vp}: no console or page errors: {errors[:3]}")
    await ctx.close()

async def main():
    c = Checks("shell_lines")
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vp in (sys.argv[1:] or ["narrow", "desktop"]):
            await run(b, c, vp)
        await b.close()
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
