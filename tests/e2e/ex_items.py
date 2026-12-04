"""Generated items checked by an independent solver (Python; shares no code with the generators, which run in the page):
- placement kana gate (M.exGate.items): ≥ 10,000 items — exactly one option has the sound played, all options differ in
  sound and character, answer slots are uniform, and the "lookalike consensus" shortcut (pick the option with the most
  lookalikes among the others) stays near chance;
- First-meeting guesses (M.exMeet.guessOptions): ≥ 10,000 — exactly one option is a meaning of the word, no duplicate
  options, uniform slots, and the "longest option" shortcut near chance;
- kana trials after the sound-safety pass (M.exKana.soundSafe on engine-built options, を/ぢ/づ forced in): ≥ 10,000 —
  exactly one option sounds like the answer, all options differ in sound.
Run: tools/with-browser.sh python3 tests/e2e/ex_items.py"""
import asyncio, sys, pathlib, re, collections, random
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import async_playwright, open_page, save_json
from shell_common import Checks

def norm(s):
    s = re.sub(r"\([^)]*\)", " ", str(s).lower())
    return re.sub(r"[^a-z]", "", s)

GEN_GATE = """(n) => { const out = []; for (let i = 0; i < n; i++) {
  for (const it of M.exGate.items(M.content, M.rng.make('gate:' + i), i % 2 === 0)) out.push([it.kana.ch, it.script, it.options, it.answerIdx]); }
  return out; }"""
GEN_GUESS = """(n) => { const C = M.content, W = C.words, st = M.store.state, out = [];
  for (let i = 0; i < n; i++) {
    if (i === n / 2) W.slice(0, 12).forEach(w => { st.items[w.id + '#mean'] = { first: 1, upd: 1, succ: [], ctx: [] }; });
    const w = W[i % W.length], g = M.exMeet.guessOptions(w, C, M.rng.make('guess:' + i));
    out.push([w.id, g.options, g.answerIdx]); }
  return out; }"""
GEN_SAFE = """(n) => { const C = M.content, out = [], K = C.kana.filter(k => k.audio && k.kind !== 'small');
  const forced = K.filter(k => ['を', 'お', 'ぢ', 'じ', 'づ', 'ず', 'ヲ', 'オ', 'ヂ', 'ジ', 'ヅ', 'ズ'].indexOf(k.ch) >= 0);
  for (let i = 0; i < n; i++) {
    const rng = M.rng.make('safe:' + i), t = i % 3 === 0 ? rng.pick(forced) : rng.pick(K);
    const met = rng.shuffle(K.filter(k => k.script === t.script)).slice(0, 8 + rng.int(30)).concat(forced.filter(k => k.script === t.script));
    const env = { rng, content: C, metKana: met, metWords: [] }, k = [2, 4, 6][rng.int(3)], dir = rng.next() < 0.5 ? 'hear' : 'see';
    const r = M.options.choices(env, t, 'kana', k, { exposures: 3, dir });
    const tr = { item: t, itemId: t.id, dir, options: r.options.slice(), optionIds: r.optionIds.slice(), answerIdx: r.answerIdx, answer: r.answer };
    M.exKana.soundSafe(tr, C, rng.fork('s'));
    out.push([t.id, dir, tr.optionIds, tr.options, tr.answerIdx]); }
  return out; }"""

async def main():
    c = Checks("ex_items")
    rep = {}
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx, page, errors = await open_page(b, vp="desktop")
        await page.wait_for_function("document.documentElement.getAttribute('data-ready') === '1'")
        kana = await page.evaluate("M.content.kana.map(k => [k.id, k.ch, k.script, k.audio, k.romaji, k.twins || []])")
        words = await page.evaluate("M.content.words.map(w => [w.id, w.gloss, (w.syn || [])])")
        by_sc = {(k[2], k[1]): k for k in kana}
        by_id = {k[0]: k for k in kana}
        gloss = {w[0]: [norm(g) for g in w[1] + w[2]] for w in words}

        # gate
        items = await page.evaluate(GEN_GATE, 700)
        slots, cons, bad = collections.Counter(), 0.0, []
        rnd = random.Random(1)
        for ch, sc, opts, ai in items:
            ks = [by_sc[(sc, o)] for o in opts]
            ans = by_sc[(sc, ch)]
            hits = [i for i, k in enumerate(ks) if k[3] == ans[3]]
            if hits != [ai] or len(set(k[3] for k in ks)) != len(ks) or len(set(opts)) != len(opts) or opts[ai] != ch:
                bad.append((ch, opts, ai))
            slots[ai] += 1
            deg = [sum(1 for j, o in enumerate(ks) if j != i and (o[0] in k[5] or k[0] in o[5])) for i, k in enumerate(ks)]
            top = [i for i, d in enumerate(deg) if d == max(deg)]
            cons += (1.0 / len(top)) if ai in top else 0.0
        n = len(items)
        c.ok(n >= 10000, f"gate: {n} items generated")
        c.ok(not bad, f"gate: every item has exactly one right answer ({len(bad)} bad, e.g. {bad[:2]})")
        c.ok(all(abs(slots[i] / n - 0.25) < 0.04 for i in range(4)), f"gate: answer slots uniform {dict(slots)}")
        c.ok(cons / n < 0.33, f"gate: lookalike-consensus shortcut near chance ({cons / n:.3f})")
        rep["gate"] = {"n": n, "consensus": round(cons / n, 3), "slots": dict(slots)}

        # guesses
        gs = await page.evaluate(GEN_GUESS, 10000)
        bad, slots, longest, by_n = [], collections.Counter(), 0.0, collections.Counter()
        for wid, opts, ai in gs:
            right = [i for i, o in enumerate(opts) if norm(o) in gloss[wid]]
            if right != [ai] or len(set(norm(o) for o in opts)) != len(opts):
                bad.append((wid, opts, ai))
            slots[(len(opts), ai)] += 1
            by_n[len(opts)] += 1
            L = [len(o) for o in opts]
            top = [i for i, x in enumerate(L) if x == max(L)]
            longest += (1.0 / len(top)) if ai in top else 0.0
        n = len(gs)
        c.ok(not bad, f"guess: exactly one meaning fits ({len(bad)} bad, e.g. {bad[:2]})")
        for k in by_n:
            c.ok(all(abs(slots[(k, i)] / by_n[k] - 1.0 / k) < 0.05 for i in range(k)), f"guess: slots uniform for {k} options")
        chance = sum(by_n[k] / k for k in by_n) / n
        c.ok(longest / n < chance + 0.12, f"guess: longest-option shortcut near chance ({longest / n:.3f} vs {chance:.3f})")
        rep["guess"] = {"n": n, "longest": round(longest / n, 3), "chance": round(chance, 3), "sizes": dict(by_n)}

        # sound safety
        ss = await page.evaluate(GEN_SAFE, 10000)
        bad = []
        for tid, d, ids, opts, ai in ss:
            ans = by_id[tid]
            ks = [by_id[i] for i in ids]
            same = [i for i, k in enumerate(ks) if k[3] == ans[3]]
            if same != [ai] or len(set(k[3] for k in ks)) != len(ks):
                bad.append((ans[1], d, [k[1] for k in ks], ai))
        c.ok(not bad, f"sound safety: one option per sound in {len(ss)} kana trials ({len(bad)} bad, e.g. {bad[:3]})")
        rep["safe"] = {"n": len(ss)}
        errs = await page.evaluate("M.errors.list")
        c.ok(not errors and not errs, f"no console or app errors: {errors[:3]} {errs[:3]}")
        await ctx.close()
        await b.close()
    save_json("ex_items.json", {"fails": c.fails, "checks": c.n, "report": rep})
    print(rep)
    return c.done()

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
