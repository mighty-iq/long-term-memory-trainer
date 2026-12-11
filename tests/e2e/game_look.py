"""Lantern Town look (CONTRACTS-3 §6): screenshots of the game components, an answer pop, the block wrap, the calm beat
and the finale for a simulated veteran player, in night and day at 390×844, 360×640, 640×360 and 1366×768, plus an axe
scan (WCAG 2.1 A/AA, axe-core from tmp/axe as in a11y_axe.py) of the components in both themes.
Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/game_look.py [--only night|day]   (shots in out/look/)"""
import asyncio, json, sys
from lib import ROOT, OUT, save_json
from playwright.async_api import async_playwright

AXE = ROOT / "tmp/axe/node_modules/axe-core/axe.min.js"
SIZES = {"phone": (390, 844), "narrow": (360, 640), "sideways": (640, 360), "desktop": (1366, 768)}
SEED = r"""(days) => {
  const S = M.store.state, C = M.content, DAY = 86400000, T0 = Date.now() - days * DAY;
  M.store.flag('placement', true); S.profile.stage = 1;
  for (let d = 0; d < days; d++) {
    if (d % 4 === 3) continue;
    let now = T0 + d * DAY + 18 * 3600000; const rr = M.rng.make('look' + d), s = M.session.create(S, C, now, M.rng.make('lp' + d), { minutes: 10, tz: 0 });
    for (let tr, i = 0; (tr = s.next(now)) && i < 260; i++) { const rt = 1300 + Math.floor(rr.next() * 900); now += rt + 1300;
      const res = { id: tr.id, key: tr.key, correct: rr.next() < 0.9, rtMs: rt, hint: false, ctxId: tr.ctx.id, at: now }; const b = M.game.snapshot(tr, S); s.record(res); M.game.commit(tr, res, b); }
    S.sessions.push({ id: 'look' + d, start: T0 + d * DAY, end: now, activeMs: 600000, n: 150, correct: 135, newN: 6 });
  }
  M.gameUI.markDirty(); M.gameUI.ensure(); M.store.save('seed');
  const t = M.game.totals(S); return { points: t.points, level: t.level, got: t.got, items: Object.keys(S.items).length };
}"""
PANEL = r"""() => {
  let box = document.getElementById('gl'); if (box) box.remove();
  box = document.createElement('main'); box.id = 'gl'; box.setAttribute('aria-label', 'Game components'); document.getElementById('app').style.display = 'none';
  box.style.cssText = 'background:var(--paper);color:var(--ink);padding:12px;display:grid;gap:12px;align-content:start;max-width:720px;margin:0 auto';
  document.body.appendChild(box);
  const sec = (t) => { const s = document.createElement('section'); const h = document.createElement('h2'); h.textContent = t; s.appendChild(h); box.appendChild(s); const d = document.createElement('div'); s.appendChild(d); return d; };
  M.ui.level.chip(sec('Level')); M.ui.town.mini(sec('Your town')); M.ui.quests.card(sec('Quest card'), { link: false });
  M.ui.quests.board(sec('Quests')); M.ui.cards.grid(sec('Memory cards'), { max: 6 }); M.ui.level.looks(sec('Town look'));
  const f = sec('The whole town'); M.ui.town.full(f);
  return box.scrollHeight;
}"""
POP = r"""async (tier) => {
  let box = document.getElementById('gl'); if (box) box.remove();
  box = document.createElement('div'); box.id = 'gl'; box.className = 'session'; document.getElementById('app').style.display = 'none';
  box.style.cssText = 'background:var(--paper);padding:16px;display:flex;flex-direction:column;gap:12px;max-width:640px;margin:0 auto';
  document.body.appendChild(box);
  const tr = document.createElement('div'); tr.className = 'trial'; box.appendChild(tr);
  tr.appendChild(M.ui.stim ? M.ui.stim('駅', { sub: 'えき' }) : document.createTextNode('駅'));
  const ch = M.ui.choice({ options: ['station', 'pond', 'voice', 'house'], onPick: () => {} }); tr.appendChild(ch.el);
  const right = ch.el.querySelector('.opt'); right.classList.add('is-right');
  const fz = document.createElement('div'); fz.className = 'fbzone'; box.appendChild(fz);
  M.ui.feedback(fz, { verdict: 'right', answer: { text: 'station', sub: '駅 えき' } });
  M.juice.reset(); M.juice.verdict({ el: right, t: { key: 'w:0001#mean', ex: 'recall', fmt: 'choice4' }, res: { correct: true, at: Date.now() }, tier });
  await new Promise(r => setTimeout(r, 450));
  return true;
}"""
WRAP = r"""async (phase) => {
  let box = document.getElementById('gl'); if (box) box.remove();
  box = document.createElement('div'); box.id = 'gl'; document.getElementById('app').style.display = 'none';
  box.style.cssText = 'background:var(--paper);display:flex;align-items:center;justify-content:center;min-height:100vh';
  document.body.appendChild(box);
  const keys = Object.keys(M.store.state.items).filter(k => k.indexOf('#mean') > 0).slice(-9);
  M.juice.reset();
  const sum = { scored: 9, right: 8, tiers: [1, 4, 2, 1, 1], keys, points: 164, seg: 'core', sid: 'x', ids: ['look-' + phase + '-1', 'look-2'] };
  const want = phase === 'pause' ? 'pause' : 'wrap';
  for (let i = 0; i < 40 && M.experiments.wrapArm(M.store.state, sum.ids[0] + '+' + sum.ids.length, sum, Date.now(), 0) !== want; i++) sum.ids[0] = 'look-' + phase + '-' + i;
  window.__wrapP = M.juice.blockEnd(box, sum);
  await new Promise(r => setTimeout(r, phase === 'calm' ? M.juice.params.WRAP_MS + 900 : 1700));
  return box.querySelector('.jz-over') ? box.querySelector('.jz-over').getAttribute('data-arm') : null;
}"""
FIN = r"""async () => {
  let box = document.getElementById('gl'); if (box) box.remove();
  box = document.createElement('div'); box.id = 'gl'; document.getElementById('app').style.display = 'none';
  box.style.cssText = 'background:var(--paper);padding:12px;max-width:640px;margin:0 auto';
  document.body.appendChild(box);
  const S = M.store.state, C = M.content, start = Date.now() - 600000; let now = start;
  const s = M.session.create(S, C, now, M.rng.make('lookfin' + Math.random()), { minutes: 10, tz: 0 }), rr = M.rng.make('lookfinr');
  for (let tr, i = 0; (tr = s.next(now)) && i < 200; i++) { now += 2500; const res = { id: tr.id, key: tr.key, correct: rr.next() < 0.93, rtMs: 1300, hint: false, ctxId: tr.ctx.id, at: Math.min(now, Date.now()) }; const b = M.game.snapshot(tr, S); s.record(res); M.game.commit(tr, res, b); }
  const el = document.createElement('div'); box.appendChild(el);
  const r = await M.juice.finale(el, { sids: [s.id], start, mode: 'guided', counted: true });
  return r;
}"""
RUN_AXE = """async () => { const r = await axe.run(document.getElementById('gl'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] });
  return r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, ex: (v.nodes[0] && v.nodes[0].target.join(' ')) || '', msg: (v.nodes[0] && v.nodes[0].failureSummary || '').slice(0, 200) })); }"""

async def main():
    only = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None
    shots = OUT / "look"; shots.mkdir(parents=True, exist_ok=True)
    report = {"axe": {}, "seed": None, "errors": [], "shots": []}
    bad = 0
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for theme in ([only] if only else ["night", "day"]):
            ctx = await b.new_context(viewport={"width": 390, "height": 844}, has_touch=True)
            pg = await ctx.new_page(); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.set_default_timeout(300000)
            await pg.goto((ROOT / "index.html").as_uri())
            await pg.wait_for_selector('html[data-ready="1"]', timeout=120000)
            if await pg.locator('#welcome-go').count(): await pg.click('#welcome-go')
            report["seed"] = await pg.evaluate(SEED, 40)
            await pg.evaluate("t => M.store.setSettings({ theme: t })", theme)
            for vp, (w, h) in SIZES.items():
                await pg.set_viewport_size({"width": w, "height": h})
                await pg.evaluate("() => { const g = document.getElementById('gl'); if (g) g.remove(); document.getElementById('app').style.display = ''; M.app.go('home'); }")
                await pg.wait_for_timeout(400)
                name = "%s-%s" % (theme, vp)
                await pg.screenshot(path=str(shots / ("home-%s.png" % name))); report["shots"].append("home-" + name)
                await pg.evaluate(PANEL); await pg.wait_for_timeout(300)
                await pg.screenshot(path=str(shots / ("panel-%s.png" % name)), full_page=True); report["shots"].append("panel-" + name)
                if vp == "phone" and AXE.exists():
                    await pg.add_script_tag(path=str(AXE))
                    vs = await pg.evaluate(RUN_AXE)
                    report["axe"][theme] = vs
                    for v in vs:
                        print("axe %s %s %s x%d %s | %s" % (theme, v["impact"], v["id"], v["n"], v["ex"][:60], v["msg"][:120]))
                        if v["impact"] in ("serious", "critical"): bad += 1
                await pg.evaluate(POP, 4); await pg.screenshot(path=str(shots / ("pop4-%s.png" % name)))
                await pg.evaluate(POP, 3); await pg.screenshot(path=str(shots / ("pop3-%s.png" % name)))
                arm = await pg.evaluate(WRAP, "wrap"); await pg.screenshot(path=str(shots / ("wrap-%s-%s.png" % (name, arm))))
                await pg.evaluate("() => window.__wrapP")
                if vp == "phone":
                    arm = await pg.evaluate(WRAP, "pause"); await pg.screenshot(path=str(shots / ("wrap-%s-%s.png" % (name, arm))))
                    await pg.evaluate("() => window.__wrapP")
                await pg.evaluate(WRAP, "calm"); await pg.screenshot(path=str(shots / ("calm-%s.png" % name)))
                await pg.evaluate("() => window.__wrapP")
                await pg.evaluate(FIN); await pg.screenshot(path=str(shots / ("finale-%s.png" % name)), full_page=True)
            report["errors"] += errs
            await ctx.close()
        await b.close()
    save_json("game_look.json", report)
    print("seed", report["seed"], "errors", report["errors"][:3], "serious axe", bad)
    sys.exit(1 if bad or report["errors"] else 0)
asyncio.run(main())
