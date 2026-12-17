"""Every trial type through the real session screen: the session engine's next() is replaced by a queue of trials built
with the engine's own pieces (M.contexts.pick, M.options.choices/tiles) for each facet × format — kana (romaji labels,
sound buttons, hearing, typing or letter tiles, katakana, Mincho), First meetings (several "true for you?" templates,
known kanji parts), Recall mean/form/listen/read in choice2/4/6, tiles, type and audio, with a sentence or the word
alone. Each is answered right, wrong or nearly right through the page's controls. Checks: practice rounds for new
layouts, nothing needs a scroll at 360×640 or 640×360 (trial, practice, feedback, reproduce), the layout matches the
format, reading trials offer readings, near misses name the slip, no console or app errors. Screenshots: out/ext-*.png.
Run: tools/with-browser.sh python3 tests/e2e/ex_types.py [viewport ...]"""
import asyncio, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, OUT
from shell_common import Checks
from ex_common import state, act, fits, overflow, save, open_app

SMALL = ("narrow", "sideways")

SETUP = r"""() => {
  const C = M.content, st = M.store.state, W = C.words, now = Date.now(), DAY = 86400000;
  const met = (key) => { if (!st.items[key]) st.items[key] = { fsrs: { S: 2, D: 5, last: now - DAY, reps: 2, lapses: 0 }, actr: { alpha: 0.3, enc: [] },
    ctx: [], ctxOk: [], succ: [], first: now - 3 * DAY, seen: now - DAY, upd: now - DAY }; };
  C.kana.filter(k => k.script === 'h' && k.kind === 'basic').forEach(k => met(k.id + '#kana'));
  W.slice(0, 40).forEach(w => met(w.id + '#mean'));
  M.store.setProfile({ stage: 1, placement: { v: 1, kana: false, test: true } });
  M.store.setSettings({ minutes: 20 });
  let n = 0;
  window.__craft = function (o) {
    const ix = M.teach.index(C), item = ix.byId[o.id], rng = M.rng.make('craft:' + o.id + ':' + o.facet + ':' + o.fmt);
    const env = { state: st, content: C, rng, metWords: W.filter(w => st.items[w.id + '#mean']), metKana: C.kana.filter(k => st.items[k.id + '#kana']), lastSlot: null };
    const key = M.facets.key(item.id, o.facet);
    const t = { id: 'craft-' + (++n), phase: 'review', key, itemId: item.id, item, facet: o.facet, kind: o.facet === 'kana' ? 'kana' : 'word', skill: M.trials.skillKey(o.facet, item) };
    if (o.fmt === 'study') return Object.assign(t, { ex: o.facet === 'kana' ? 'kana' : 'meet', fmt: 'study', isNew: true, phase: 'new',
      ctx: M.contexts.pick({ ctx: [] }, C, rng, 0, item.id), answer: o.facet === 'kana' ? item.romaji : item.gloss[0], prompt: { show: o.facet === 'kana' ? 'kana' : 'jp' } });
    t.ex = o.facet === 'kana' ? 'kana' : 'recall'; t.fmt = o.fmt; t.dist = o.dist || 0;
    t.ctx = M.contexts.pick({ ctx: o.dist >= 2 ? ['a', 'b', 'c', 'd', 'e'] : ['a'] }, C, rng, o.dist || 0, item.id);
    if (o.font) t.ctx.font = o.font;
    if (o.place) t.ctx.place = o.place;
    if (o.noSent) delete t.ctx.sent;
    if (o.facet === 'kana') t.dir = o.dir || 'see';
    t.prompt = { show: o.facet === 'kana' ? (t.dir === 'hear' ? 'audio' : 'kana') : { mean: 'jp', form: 'en', listen: 'audio', read: 'jp' }[o.facet] };
    const k = M.ladder.nOptions(o.fmt);
    if (k) { const r = M.options.avoidSlot(M.options.choices(env, item, o.facet, k, { exposures: 3, dir: t.dir }), null, rng);
      Object.assign(t, { options: r.options, optionIds: r.optionIds, answer: r.answer, answerIdx: r.answerIdx }); }
    else if (o.fmt === 'tiles') { const tl = M.options.tiles(env, item); t.tiles = tl.tiles; t.answer = item.kana; }
    else t.answer = o.facet === 'kana' ? item.romaji : o.facet === 'mean' ? item.gloss[0] : item.kana;
    if (o.facet === 'mean') t.check = { kind: 'meaning', target: { gloss: item.gloss, syn: item.syn || [] } };
    else if (o.facet === 'kana') t.check = { kind: 'kana', target: item.ch };
    else t.check = { kind: 'kana', target: { kana: item.kana, lemma: item.lemma } };
    return t;
  };
  const rest = W.slice(40), byTpl = (id) => rest.find(w => M.exSelf.pick(w).id === id);
  const parts = rest.find(w => M.exMeet.knownParts(w, C).length > 0);
  const kanji = W.slice(0, 40).filter(w => w.lemma !== w.kana && /[一-鿿]/.test(w.lemma));
  const longW = W.slice(0, 40).find(w => /ou|ei|uu|ii|aa|oo/.test(w.romaji) && !/[ァ-ヺ]/.test(w.kana));
  const typoW = W.slice(0, 40).find(w => M.match.normEn(w.gloss[0]).length >= 5 && M.match.normEn(w.gloss[0]).length <= 8);
  const plain = W.slice(0, 40).filter(w => w !== longW && w !== typoW);
  const placeW = W.find(w => C.places.some(p => p.jp === w.lemma)), placeOf = placeW && C.places.find(p => p.jp === placeW.lemma);
  const near = (s) => s.slice(0, -1) + (s.slice(-1) === 'x' ? 'q' : 'x');
  const P = [
    { o: { id: 'k:h:か', facet: 'kana', fmt: 'study' }, label: 'kana-study' },
    { o: { id: 'k:h:き', facet: 'kana', fmt: 'choice2', dir: 'see' }, romaji: 'on', right: true, label: 'kana-see-romaji-2', expect: 'choice' },
    { o: { id: 'k:h:く', facet: 'kana', fmt: 'choice4', dir: 'see' }, romaji: 'on', right: false, label: 'kana-see-romaji-4', expect: 'choice' },
    { o: { id: 'k:h:け', facet: 'kana', fmt: 'choice6', dir: 'see', font: 'mincho' }, romaji: 'on', right: true, label: 'kana-see-romaji-6-mincho', expect: 'choice' },
    { o: { id: 'k:h:こ', facet: 'kana', fmt: 'choice4', dir: 'see' }, romaji: 'off', right: true, label: 'kana-see-sounds-4', expect: 'sounds' },
    { o: { id: 'k:h:さ', facet: 'kana', fmt: 'choice6', dir: 'see' }, romaji: 'off', right: false, label: 'kana-see-sounds-6', expect: 'sounds' },
    { o: { id: 'k:h:し', facet: 'kana', fmt: 'choice4', dir: 'hear' }, romaji: 'on', right: true, label: 'kana-hear-4', expect: 'choice' },
    { o: { id: 'k:h:す', facet: 'kana', fmt: 'choice6', dir: 'hear', font: 'mincho' }, right: false, label: 'kana-hear-6-mincho', expect: 'choice' },
    { o: { id: 'k:h:せ', facet: 'kana', fmt: 'type' }, right: true, label: 'kana-type', expect: 'typed' },
    { o: { id: 'k:h:が', facet: 'kana', fmt: 'type' }, typed: 'ka', label: 'kana-type-near', expect: 'typed' },
    { o: { id: 'k:k:カ', facet: 'kana', fmt: 'choice4', dir: 'see' }, romaji: 'on', right: true, label: 'kata-see-4', expect: 'choice' },
    { o: { id: byTpl('at').id, facet: 'mean', fmt: 'study' }, label: 'meet-at' },
    { o: { id: byTpl('do').id, facet: 'mean', fmt: 'study' }, label: 'meet-do' },
    { o: { id: byTpl('feel').id, facet: 'mean', fmt: 'study' }, label: 'meet-feel' },
    { o: { id: byTpl('body').id, facet: 'mean', fmt: 'study' }, label: 'meet-body' },
    { o: { id: parts.id, facet: 'mean', fmt: 'study' }, label: 'meet-parts' },
    { o: { id: kanji[0].id, facet: 'mean', fmt: 'choice2', dist: 1 }, right: true, label: 'mean-2', expect: 'choice' },
    { o: { id: plain[1].id, facet: 'mean', fmt: 'choice4', dist: 2, font: 'mincho' }, right: false, label: 'mean-4-mincho', expect: 'choice' },
    { o: { id: plain[2].id, facet: 'mean', fmt: 'choice6', dist: 3 }, right: true, label: 'mean-6', expect: 'choice' },
    { o: { id: kanji[1].id, facet: 'mean', fmt: 'choice4', noSent: true, font: 'mincho' }, right: true, label: 'mean-alone-mincho', expect: 'choice' },
    { o: { id: placeW.id, facet: 'mean', fmt: 'choice4', dist: 1, place: placeOf.id }, right: true, label: 'mean-place-word', expect: 'choice' },
    { o: { id: placeW.id, facet: 'form', fmt: 'choice4', dist: 1, place: placeOf.id }, right: false, label: 'form-place-word', expect: 'choice' },
    { o: { id: plain[3].id, facet: 'mean', fmt: 'type', dist: 1 }, right: true, label: 'mean-type', expect: 'typed' },
    { o: { id: typoW.id, facet: 'mean', fmt: 'type', dist: 2 }, typed: near(typoW.gloss[0]), label: 'mean-type-near', expect: 'typed' },
    { o: { id: plain[4].id, facet: 'form', fmt: 'choice4', dist: 1 }, right: true, label: 'form-4', expect: 'choice' },
    { o: { id: plain[5].id, facet: 'form', fmt: 'choice6', dist: 2 }, right: false, label: 'form-6', expect: 'choice' },
    { o: { id: plain[6].id, facet: 'form', fmt: 'tiles', dist: 1 }, right: true, label: 'form-tiles', expect: 'tiles' },
    { o: { id: plain[7].id, facet: 'form', fmt: 'tiles', dist: 3 }, right: false, label: 'form-tiles-wrong', expect: 'tiles' },
    { o: { id: longW.id, facet: 'form', fmt: 'type', dist: 1 }, typed: longW.romaji.replace(/(ou|ei|uu|ii|aa|oo)/, (m) => m[0]), label: 'form-type-near', expect: 'typed', diag: 'long-vowel' },
    { o: { id: plain[8].id, facet: 'form', fmt: 'type', noSent: true }, right: true, label: 'form-type-alone', expect: 'typed' },
    { o: { id: plain[9].id, facet: 'listen', fmt: 'choice4', dist: 2 }, right: true, label: 'listen-4', expect: 'choice' },
    { o: { id: plain[10].id, facet: 'listen', fmt: 'choice6', dist: 3 }, right: false, label: 'listen-6', expect: 'choice' },
    { o: { id: plain[11].id, facet: 'listen', fmt: 'audio' }, right: true, label: 'listen-audio', expect: 'typed' },
    { o: { id: plain[12].id, facet: 'listen', fmt: 'audio' }, right: false, label: 'listen-audio-wrong', expect: 'typed' },
    { o: { id: kanji[2].id, facet: 'read', fmt: 'choice4', dist: 1 }, right: true, label: 'read-4', expect: 'choice', reading: true },
    { o: { id: kanji[3].id, facet: 'read', fmt: 'tiles', dist: 2 }, right: false, label: 'read-tiles', expect: 'tiles' },
    { o: { id: kanji[4].id, facet: 'read', fmt: 'type', noSent: true }, right: true, label: 'read-type-alone', expect: 'typed' }
  ];
  window.__plan = P.slice();
  window.__served = null;
  const oc = M.session.create;
  M.session.create = function () {
    const e = oc.apply(this, arguments);
    e.next = function () { const x = window.__plan.shift(); window.__served = x || null; if (!x) return null; if (x.romaji) M.store.setSettings({ romaji: x.romaji }); return window.__craft(x.o); };
    return e;
  };
  if (M.plan) M.plan.create = M.session.create; // the runner prefers the plan; this run drives the scripted core
  return P.length;
}"""

# Nothing before the attempt: the prompt area (readings, hidden lines and masked labels left out) and the typing
# placeholder must not show the answer.
LEAKS = r"""(s) => {
  const top = document.querySelector('.trial .ex-top'), it = s.item, out = [];
  if (!top) return ['no prompt'];
  const c = top.cloneNode(true);
  c.querySelectorAll('rt, rp, .hidden').forEach(e => e.remove());
  const txt = c.textContent, low = txt.toLowerCase(), en = (x) => M.match.normEn(x);
  const ph = (document.querySelector('.trial .rmj-input') || {}).placeholder || '';
  if (it.romaji && it.romaji.length >= 2 && ph.toLowerCase().indexOf(it.romaji.toLowerCase()) >= 0) out.push('placeholder shows ' + it.romaji);
  if (it.gloss && it.gloss[0] && ph.toLowerCase().indexOf(en(it.gloss[0])) >= 0 && en(it.gloss[0]).length >= 3) out.push('placeholder shows the meaning');
  if ((s.facet === 'mean' || s.facet === 'listen') && it.gloss) it.gloss.forEach(g => { const n = en(g); if (n.length >= 3 && new RegExp('\\b' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(en(low))) out.push('prompt shows meaning ' + g); });
  if (s.facet === 'form' && it.lemma && /[\u4e00-\u9fff]/.test(it.lemma) && txt.indexOf(it.lemma) >= 0) out.push('prompt shows ' + it.lemma);
  if (s.facet === 'listen' && (txt.indexOf(it.kana) >= 0 || (it.lemma && txt.indexOf(it.lemma) >= 0))) out.push('prompt shows the word');
  if (s.facet === 'read') top.querySelectorAll('rt').forEach(r => { if (r.textContent === it.kana) out.push('reading shown as furigana'); });
  return out;
}"""

CHECK_LAYOUT = r"""(exp) => {
  const tr = document.querySelector('.trial'); if (!tr) return 'no trial';
  const got = tr.querySelector('.aopts') ? 'sounds' : tr.querySelector('.choice') ? 'choice' : tr.querySelector('.tile-grid') ? (tr.querySelector('.kn-letters') ? 'letters' : 'tiles') : tr.querySelector('.rmj-input') ? 'typed' : 'none';
  return got;
}"""

async def run(b, c, vp):
    ctx, page, errors = await open_app(b, vp=vp)
    await page.wait_for_function("() => (document.documentElement.getAttribute('data-ready') === '1')")
    if await page.locator('#welcome-go').count():
        await page.click('#welcome-go')
    n = await page.evaluate(SETUP)
    await page.click('#start')
    small, touch = vp in SMALL, vp != "desktop"
    shots, seen_labels, steps = set(), [], 0
    while steps < 400:
        await page.wait_for_function("""() => { if (M.app.current() !== 'session') return true; const R = M.app.runner._R(); if (!R) return true;
            return (R.phase === 'trial' && document.querySelector('.trial')) || (R.phase === 'feedback' && document.querySelector('.fb .fb-next'))
              || (R.phase === 'repro' && document.querySelector('.repro')); }""", timeout=10000)
        s = await state(page)
        if s["scr"] != "session":
            break
        x = await page.evaluate("window.__served")
        lab = x["label"] if x else "?"
        if s.get("pracEnd"):
            name = "prac-end"
        elif s.get("prac"):
            name = "prac-" + s["prac"]["key"]
        elif s.get("ex") == "meet":
            name = lab + "-" + ((s.get("meet") or {}).get("step") or "x")
        else:
            name = lab if s.get("phase") == "trial" else lab + "-" + s.get("phase", "")
        if small and not await fits(page):
            c.ok(False, f"{vp}: {name} needs a scroll {await overflow(page)}")
        if name not in shots:
            shots.add(name)
            await page.screenshot(path=str(OUT / f"ext-{vp}-{name}.png"))
        real = s.get("phase") == "trial" and not s.get("prac") and not s.get("pracEnd") and s.get("fmt") != "study"
        if real and s.get("ex") == "recall":
            leaks = await page.evaluate(LEAKS, s)
            c.ok(not leaks, f"{vp}: {lab} shows the answer before the attempt: {leaks}")
        if real and x and x.get("expect"):
            got = await page.evaluate(CHECK_LAYOUT, x["expect"])
            want = x["expect"]
            if want == "typed" and touch and s["ex"] == "kana":
                want = "letters"
            c.ok(got == want, f"{vp}: {lab} shows {got}, expected {want}")
            if x.get("reading"):
                opts = await page.evaluate("() => Array.from(document.querySelectorAll('.trial .opt')).map(b => b.classList.contains('ja'))")
                c.ok(opts and all(opts), f"{vp}: {lab} offers readings in Japanese ({opts})")
            if "mincho" in lab:
                c.ok(await page.locator('.trial .mincho').count() > 0, f"{vp}: {lab} uses the Mincho font")
            if s["facet"] == "form" and "alone" not in lab:
                c.ok(await page.locator('.trial .sent .blank').count() == 1, f"{vp}: {lab} blanks the word in its sentence")
            if s["facet"] == "listen":
                txt = await page.inner_text('.trial')
                c.ok((s["item"]["kana"] or "~") not in txt, f"{vp}: {lab} does not show the word before the answer")
        if real and x and x.get("typed"):
            if await page.locator('.trial .kn-letters').count():
                for ch in x["typed"]:
                    await page.click(f'.trial .tile:not([disabled]) >> text="{ch}"')
                await page.click('.trial .tile-ok')
            else:
                await page.fill('.trial .rmj-input', x["typed"])
                await page.press('.trial .rmj-input', "Enter")
            await page.wait_for_selector('.fb')
            vcls = await page.evaluate("document.querySelector('.fb').className")
            c.ok("fb-near" in vcls, f"{vp}: {lab} near miss shows 'Almost' ({vcls})")
            if x.get("diag") == "long-vowel":
                c.ok("vowel" in (await page.inner_text('.fb')).lower(), f"{vp}: {lab} names the long vowel")
            steps += 1
            continue
        right = x.get("right", True) if (x and real) else True
        await act(page, s, right=right)
        steps += 1
        if real:
            await page.wait_for_selector('.fb', timeout=5000)
            vcls = await page.evaluate("document.querySelector('.fb').className")
            if right:
                c.ok("fb-right" in vcls, f"{vp}: {lab} right answer shows {vcls}")
            else:
                c.ok("fb-wrong" in vcls or "fb-near" in vcls, f"{vp}: {lab} wrong answer shows {vcls}")
                c.ok(await page.locator('.repro').count() == 1 and await page.locator('.fb .fb-next').count() == 0, f"{vp}: {lab} reproduce step before Next")
            seen_labels.append(lab)
    c.ok(await page.evaluate("M.app.current()") == "results", f"{vp}: the queue ended on the results screen")
    errs = await page.evaluate("M.errors.list")
    c.ok(not errors and not errs, f"{vp}: no console or app errors: {errors[:3]} {errs[:3]}")
    await ctx.close()
    return {"vp": vp, "trials": n, "answered": seen_labels, "shots": sorted(shots)}

async def main():
    vps = [a for a in sys.argv[1:] if a in ("narrow", "sideways", "phone", "desktop")] or ["narrow", "sideways", "phone", "desktop"]
    c = Checks("ex_types")
    rep = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vp in vps:
            rep.append(await run(b, c, vp))
        await b.close()
    save("ex_types.json", {"fails": c.fails, "checks": c.n, "runs": rep})
    for r in rep:
        print(r["vp"], "planned", r["trials"], "answered", len(r["answered"]), "shots", len(r["shots"]))
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
