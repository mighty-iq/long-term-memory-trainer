"""Town and game across districts (v2.0, CONTRACTS-5 §4 g2): a simulated player who follows Japanese, Word for word and
the Shelf. Checks and screenshots (night and day; 390x844, 360x640, 640x360, 1366x768) of Today (each district's next
step, no due count), Town (the Recital Hall and the Workshop as quarters, their sheets, district quests and cards), Play
(a review row per district with something ready, the week's challenge board with the Word for word round), and the
results moments (a Piece known by heart, lines known cold, ideas, a book bound, a memory check, the longest line; share
cards with the Chimera link). Then the same player rests Word for word: the hall stays lit and says it rests.
Run: timeout 1800 tools/with-browser.sh python3 tests/e2e/game_districts.py [--only night|day] [--sizes phone,desktop]
Shots in out/districts/; report in out/game_districts.json."""
import asyncio, re, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib import ROOT, OUT, save_json
from playwright.async_api import async_playwright

SIZES = {"phone": (390, 844), "narrow": (360, 640), "sideways": (640, 360), "desktop": (1366, 768)}
FAILS = []
def check(ok, msg):
    print(("ok   " if ok else "FAIL ") + msg, flush=True)
    if not ok: FAILS.append(msg)

SEED = r"""(days) => {
  const S = M.store.state, C = M.content, DAY = 86400000, NOW = Date.now(), T0 = NOW - days * DAY;
  M.store.flag('placement', true); S.profile.stage = 1;
  for (let d = 0; d < days; d++) {
    let now = T0 + d * DAY + 18 * 3600000; const rr = M.rng.make('gd' + d), s = M.session.create(S, C, now, M.rng.make('gdp' + d), { minutes: 5, tz: 0 });
    for (let tr, i = 0; (tr = s.next(now)) && i < 120; i++) { const rt = 1300 + Math.floor(rr.next() * 900); now += rt + 1300;
      const res = { id: tr.id, key: tr.key, correct: rr.next() < 0.9, rtMs: rt, hint: false, ctxId: tr.ctx.id, at: now }; const b = M.game.snapshot(tr, S); s.record(res); M.game.commit(tr, res, b); }
    S.sessions.push({ id: 'gd' + d, start: T0 + d * DAY, end: now, activeMs: 300000, n: 80, correct: 72, newN: 5 });
  }
  M.track.setFollow(S, 'wfw', true, T0 + DAY); M.track.setFollow(S, 'mat', true, T0 + 2 * DAY); S.profile.tracks.ja.added = T0 - DAY;
  // Word for word: 16 lines met over the days, 5 known cold; the first Piece known by heart, the second started
  const W = M.wfw, ix = W.index(C), lines = ix.lines.slice(0, 16);
  lines.forEach((p, i) => { const t = T0 + (i % days) * DAY + 3600000, k = p.id + '#vb';
    S.items[k] = { first: t, seen: NOW - 2 * DAY, upd: NOW - 2 * DAY, vb: { S: 6, D: 5, last: NOW - 2 * DAY, reps: 3, lapses: 0 }, cue: 4, arm: 'pl', h: [[t, 90, 'type', 3, 'yuki', 0, 'new']], cold: [], lastExp: NOW - 2 * DAY };
    if (i < 5) { S.items[k].cold = [[NOW - 9 * DAY, 'ken'], [NOW - 3 * DAY, 'mika']]; S.items[k].known = NOW - 3 * DAY; } });
  const w = W.prof(S), p0 = ix.pieces[0], p1 = ix.pieces[1];
  w.pieces[p0.id] = { at: T0 + 2 * DAY, done: NOW - 4 * DAY }; if (p1) w.pieces[p1.id] = { at: NOW - 3 * DAY };
  p0.lines.concat(p0.recite).forEach((p) => { S.items[p.id + '#vb'] = { first: T0 + 2 * DAY, seen: NOW - 4 * DAY, upd: NOW - 4 * DAY, cue: 4, h: [], cold: [[NOW - 4 * DAY, 'ken']], known: NOW - 4 * DAY, lastExp: NOW - 4 * DAY }; });
  // the Shelf: two starter texts; the first nearly all comes back by itself, the second is half read
  const ids = M.starterShelf.slice(0, 2).map((x) => x.id), docs = ids.map((id) => M.shelf.starter(id));
  docs.forEach((d, j) => { M.shelf.add(S, d, T0 + (2 + j) * DAY); M.shelf.put(d); });
  const organic = (k, t) => { const r = M.shelf.newRec(t); r.fsrs = { S: 20, D: 4, last: NOW - 2 * DAY, reps: 4, lapses: 0 }; r.seen = NOW - 2 * DAY;
    r.succ = [[t + 2 * DAY, 2, 'cz', 3000, 0], [t + 6 * DAY, 4, 'rv', 3000, 0], [NOW - 2 * DAY, 8, 'nx*', 3000, 0]]; r.ctxOk = ['cz', 'rv', 'nx']; r.nv = NOW - 2 * DAY; S.items[k] = r; };
  const held0 = (S.mat.docs[ids[0]].held || []);
  docs[0].ideas.forEach((it, i) => { const k = M.shelf.key(docs[0].id, it); if (held0.indexOf(it.id) >= 0) { S.items[k] = M.shelf.newRec(T0 + 2 * DAY); S.items[k].held = 1; } else if (it.kind !== 'exact') organic(k, T0 + 2 * DAY); });
  const smp = M.shelf.sample(docs[1]), probe = smp.held.concat(smp.twins);
  docs[1].ideas.forEach((it, i) => { if ((it.section !== docs[1].sections[0].id && probe.indexOf(it.id) < 0) || it.kind === 'exact') return; const k = M.shelf.key(docs[1].id, it); if (probe.indexOf(it.id) < 0 && i % 2) { organic(k, T0 + 3 * DAY); return; }
    const r = M.shelf.newRec(T0 + 3 * DAY); if (probe.indexOf(it.id) >= 0) r.ho = { p7: [NOW - 3600000, smp.twins.indexOf(it.id) >= 0 || i % 3 ? 1 : 0] }; if (smp.held.indexOf(it.id) >= 0) r.held = 1; S.items[k] = r; });
  M.game.block(S).quests.slots = []; // a fresh board (the boot filled it while only Japanese was followed)
  M.game.sync(S, NOW, { tz: 0 }); M.gameUI.markDirty(); M.gameUI.ensure(); M.store.save('seed');
  const t = M.game.totals(S); return { points: t.points, level: t.level, byTrack: t.byTrack, docs: ids, followed: M.track.followed(S) };
}"""
MOMENTS = r"""() => {
  const S = M.store.state, NOW = Date.now(), start = NOW - 3600000;
  // during "this session": a line known cold, a Piece known by heart, an idea, a memory check, the longest line
  const ix = M.wfw.index(M.content), p = ix.lines[20], pc = ix.pieces[1];
  S.items[p.id + '#vb'] = { first: start - 20 * 86400000, seen: NOW - 600000, cue: 4, h: [], cold: [[NOW - 900000, 'hana']], known: NOW - 600000, lastExp: NOW - 600000 };
  if (pc) M.wfw.prof(S).pieces[pc.id] = { at: start - 10 * 86400000, done: NOW - 500000 };
  const k = Object.keys(S.items).find((x) => x.indexOf('mat/') === 0 && !M.game.view(S).got[M.game.itemOf(x)]);
  if (k) M.game.block(S).got[M.game.itemOf(k)] = NOW - 400000;
  S.log.push({ id: 'gdm-1', ex: 'wfw', seg: 'wfw', key: p.id + '#vb', correct: true, ns: 1, at: NOW - 300000, x: { sh: 100, of: 12, md: 'type', cu: 4, st: 'review' } });
  M.game.event({ type: 'holdout-ready', track: 'mat', docId: Object.keys(S.mat.docs)[1] });
  let box = document.getElementById('gl'); if (box) box.remove();
  box = document.createElement('main'); box.id = 'gl'; box.className = 'page'; document.getElementById('app').style.display = 'none';
  box.style.cssText = 'background:var(--paper);color:var(--ink);padding:12px;max-width:640px;margin:0 auto';
  document.body.appendChild(box);
  M.gameUI.moments(box, { answers: 12, mode: 'guided', run: { start } });
  return { n: box.querySelectorAll('.moment').length, heads: Array.from(box.querySelectorAll('.moment-h')).map((e) => e.textContent), shares: Array.from(box.querySelectorAll('[data-share]')).map((e) => e.getAttribute('data-share')),
    invite: !!box.querySelector('.invite'), text: box.innerText };
}"""
AXE = ROOT / "tmp/axe/node_modules/axe-core/axe.min.js"
RUN_AXE = """async (sel) => { const r = await axe.run(document.querySelector(sel), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'], preload: false });
  return r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, ex: (v.nodes[0] && v.nodes[0].target.join(' ')) || '', msg: (v.nodes[0] && v.nodes[0].failureSummary || '').slice(0, 200) })); }"""
async def axe_scan(pg, sel, what):
    if not AXE.exists(): return
    if not await pg.evaluate("() => typeof axe !== 'undefined'"): await pg.add_script_tag(path=str(AXE))
    vs = await pg.evaluate(RUN_AXE, sel)
    bad = [v for v in vs if v["impact"] in ("serious", "critical")]
    for v in vs: print("   axe %s %s %s x%d %s | %s" % (what, v["impact"], v["id"], v["n"], v["ex"][:60], v["msg"][:120]))
    check(not bad, f"{what}: no serious or critical axe violations ({[(v['id'], v['n']) for v in bad]})")
# a block wrap after a Shelf step: worded by its district (ideas), its windows lit by the Shelf's rule
WRAPD = r"""async () => {
  let box = document.getElementById('gl'); if (box) box.remove();
  box = document.createElement('div'); box.id = 'gl'; document.getElementById('app').style.display = 'none';
  box.style.cssText = 'background:var(--paper);display:flex;align-items:center;justify-content:center;min-height:100vh';
  document.body.appendChild(box);
  const keys = Object.keys(M.store.state.items).filter(k => k.indexOf('mat/') === 0).slice(0, 6);
  M.juice.reset();
  const sum = { scored: 6, right: 6, tiers: [0, 3, 2, 0, 1], keys, points: 60, seg: 'shelf', sid: 'x', ids: ['gdw-1', 'gdw-2'] };
  for (let i = 0; i < 40 && M.experiments.wrapArm(M.store.state, sum.ids[0] + '+' + sum.ids.length, sum, Date.now(), 0) !== 'wrap'; i++) sum.ids[0] = 'gdw-' + i;
  window.__wrapP = M.juice.blockEnd(box, sum);
  await new Promise(r => setTimeout(r, 1200));
  const head = (box.querySelector('.jz-head') || {}).textContent || '', cap = (box.querySelector('.jz-wins-cap') || {}).textContent || '';
  return { head, cap, lit: box.querySelectorAll('.jz-win.w-o').length };
}"""
# a count of something waiting: "3 items are due", "5 words ready to come back", "2 lines ready" …
DUE = re.compile(r"\b\d+\s+(?:items?|words?|kana|lines?|ideas?|reviews?|cards?)\s+(?:are|is)?\s*(?:due|ready|waiting|left to review)", re.I)

async def screen(pg, route):
    await pg.evaluate("r => { const g = document.getElementById('gl'); if (g) g.remove(); document.getElementById('app').style.display = ''; M.app.go(r, null, { replace: true }); }", route)
    await pg.wait_for_timeout(350)
    return await pg.evaluate("() => (document.getElementById('app') || document.body).innerText")

async def fresh_door(b, theme="night"):
    """Fix round 1 (fp2-wfw, fp2-shelf): a fresh player's Word for word door round, once finished, follows the district in
    one line (no second offer); Play lists Word for word with its parts and the Shelf with a way in; Today's district rows
    are ways in; the finale greets in English a player who has not started Japanese; Town shows the hall first."""
    import ex_wfw as WFW
    ctx = await b.new_context(viewport={"width": 390, "height": 844}, has_touch=True)
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto((ROOT / "index.html").as_uri())
    await pg.wait_for_selector('html[data-ready="1"]', timeout=120000)
    await pg.evaluate("t => M.store.setSettings({ theme: t })", theme)
    if await pg.locator('#welcome-go').count(): await pg.click('#welcome-go')
    # fix round 3 (fp3-ai): before the tabs appear, Today has a link to You (settings, backup, the AI helper)
    yl = await pg.evaluate("() => { const a = document.querySelector('.today-you'), r = a ? a.getBoundingClientRect() : null; return { tabs: !document.querySelector('.tabs, nav.tabs') || !!(document.querySelector('nav.tabs') || {}).hidden, you: !!a, go: a ? a.dataset.go : null, inView: !!r && r.top >= 0 && r.bottom <= innerHeight, h: r ? Math.round(r.height) : 0 }; }")
    check(yl["you"] and yl["go"] == "you" and yl["inView"] and yl["h"] >= 44, f"{theme} fresh: Today links to You before the tabs appear, in view, a 44 px target ({yl})")
    await pg.click('[data-act="door-wfw"]')
    hu = WFW.Human()
    for _ in range(80):
        sc = await pg.evaluate(WFW.SCREEN)
        if sc["scr"] != "session": break
        k = await WFW.act(pg, sc, hu, True)
        if k is None: await pg.wait_for_timeout(150)
    await pg.wait_for_function("() => (M.app.current() === 'results')", timeout=20000)
    await pg.wait_for_timeout(300)
    res = await pg.evaluate("""() => ({ follow: (document.querySelector('.res-follow') || {}).textContent || '', offer: !!document.querySelector('[data-act=wfw-follow-offer]'),
      followed: M.track.follows(M.store.state, 'wfw'), cp: Array.from(document.querySelectorAll('.jz-fin .cp-say')).map(e => e.innerText).join(' | '),
      lv: (document.querySelector('.jz-fin .lv-bar') || {}).textContent || '', why: (document.querySelector('.jz-fin .jz-lv-why') || {}).textContent || '',
      old: Array.from(document.querySelectorAll('.jz-fin .jz-next')).some(e => /pay for memories, not time|Depth points start when/.test(e.textContent)),
      stat: (document.querySelector('.jz-fin .jz-fin-stat') || {}).textContent || '', inv: document.querySelectorAll('.invite').length })""")
    await pg.screenshot(path=str(OUT / "districts" / ("fresh-results-%s.png" % theme)), full_page=True)
    # fix round 2 (fp3-wfw, fp3-shelf): the first finales say in one plain line what a level is and what pays points
    check("to go" in res["lv"] and "level rises with depth points" in res["why"] and "memories that last" in res["why"] and not res["old"], f"{theme} fresh: the finale explains the level and depth points in one line ({res['why'][:140]!r})")
    # fix round 3 (fp3-ret): what was met is named by its district; one Chimera invitation on the results screen
    check(re.search(r"\d+ new lines? met", res["stat"]) is not None, f"{theme} fresh: the finale names what the round met (lines) ({res['stat']!r})")
    check(res["inv"] == 1, f"{theme} fresh: one Chimera invitation on the results screen ({res['inv']})")
    oi = await pg.evaluate("""async () => { const sh = document.createElement('div'); document.body.appendChild(sh);
      sh.appendChild(M.app.chimera.invite('first')); sh.appendChild(M.app.chimera.invite('second')); M.gameUI.oneInvite(sh);
      const a = sh.querySelectorAll('.invite').length; const box = document.createElement('div'); box.appendChild(M.app.chimera.invite('later')); sh.appendChild(box);
      await new Promise(r => setTimeout(r, 30)); const b = Array.from(sh.querySelectorAll('.invite')).map(e => e.textContent.split(':')[0]); sh.remove(); return { a, b }; }""")
    check(oi["a"] == 1 and oi["b"] == ["first"], f"{theme}: at most one invitation per results screen, the first one, later ones taken out as they come ({oi})")
    check(res["followed"] and "is now in your sessions" in res["follow"] and not res["offer"], f"{theme} fresh: the door round follows Word for word in one line, no second offer ({res['follow'][:80]})")
    check(not re.search(r"[\u3040-\u30ff\u4e00-\u9fff]", res["cp"]), f"{theme} fresh: the finale greets a player who has not started Japanese in English ({res['cp']})")
    await pg.click(".res-back"); await pg.wait_for_function("() => (M.app.current() === 'home')", timeout=5000)
    rows = await pg.evaluate("() => Array.from(document.querySelectorAll('.today-next-row')).map(e => e.dataset.act)")
    check("next-wfw" in rows, f"{theme} fresh: Today's district rows are buttons ({rows})")
    ya = await pg.evaluate("() => ({ you: !!document.querySelector('.today-you'), tabs: M.app.tabs.visible() })")
    check(ya["tabs"] and not ya["you"], f"{theme} fresh: once the tabs appear, Today's link to You gives way to them ({ya})")
    await screen(pg, "free")
    pl = await pg.evaluate("""() => { const c = document.querySelector('[data-card=wfw]'), s = document.querySelector('[data-card=shelf]');
      return { wfw: !!c, parts: c ? Array.from(c.querySelectorAll('.free-parts li')).map(e => e.dataset.part) : [], wfwBtn: c ? !c.querySelector('button[data-pick=wfw]').disabled : false,
        shelf: s ? s.querySelector('button[data-pick=shelf]').textContent : null }; }""")
    await pg.screenshot(path=str(OUT / "districts" / ("fresh-play-%s.png" % theme)), full_page=True)
    check(pl["wfw"] and pl["parts"] == ["quick", "spot", "pieces"], f"{theme} fresh: Play lists Word for word with Quick lines, Spot the original and Pieces ({pl})")
    check(pl["shelf"] in ("Open the Shelf", "Play", "Try a round"), f"{theme} fresh: Play offers the Shelf a way in ({pl['shelf']})")
    await screen(pg, "town")
    tw = await pg.evaluate("() => Array.from(document.querySelectorAll('.town-full svg[data-district]')).map(e => e.dataset.district)")
    await pg.screenshot(path=str(OUT / "districts" / ("fresh-town-%s.png" % theme)), full_page=True)
    check(tw[:1] == ["q:wfw"] and not any(x.startswith("pl:") or x == "kana" for x in tw), f"{theme} fresh: Town shows the player's quarter first and Japanese as not added ({tw[:4]})")
    check(not errs, f"{theme} fresh: no page errors ({errs[:2]})")
    await ctx.close()

async def main():
    only = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None
    sizes = sys.argv[sys.argv.index("--sizes") + 1].split(",") if "--sizes" in sys.argv else list(SIZES)
    shots = OUT / "districts"; shots.mkdir(parents=True, exist_ok=True)
    report = {"seed": None, "errors": [], "moments": None}
    async with async_playwright() as p:
        b = await p.chromium.launch()
        if "--no-fresh" not in sys.argv:
            for theme in ([only] if only else ["night", "day"]): await fresh_door(b, theme)
        for theme in ([only] if only else ["night", "day"]):
            ctx = await b.new_context(viewport={"width": 390, "height": 844}, has_touch=True)
            pg = await ctx.new_page(); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
            pg.set_default_timeout(300000)
            await pg.goto((ROOT / "index.html").as_uri())
            await pg.wait_for_selector('html[data-ready="1"]', timeout=120000)
            if await pg.locator('#welcome-go').count(): await pg.click('#welcome-go')
            report["seed"] = await pg.evaluate(SEED, 14)
            await pg.evaluate("t => M.store.setSettings({ theme: t })", theme)
            first = True
            for vp in sizes:
                w, h = SIZES[vp]
                await pg.set_viewport_size({"width": w, "height": h})
                name = "%s-%s" % (theme, vp)
                txt = await screen(pg, "home")
                await pg.screenshot(path=str(shots / ("today-%s.png" % name)), full_page=True)
                if first: await axe_scan(pg, '#app', f"{theme}: Today with district steps and the week's board")
                if first:
                    nx = await pg.evaluate("() => Array.from(document.querySelectorAll('.today-next li')).map(e => e.dataset.district)")
                    check(nx == ["ja", "wfw", "mat"], f"{theme}: Today shows each followed district's next step ({nx})")
                    sh = await pg.evaluate("() => { const p = document.querySelector('.today-share'); return p ? { text: p.textContent, links: Array.from(p.querySelectorAll('a')).map(a => a.dataset.go) } : null; }")
                    check(bool(sh) and "shared by your 3 districts" in sh["text"] and sh["links"] == ["settings", "districts"], f"{theme}: Today says the minutes are shared and how to change that ({sh})")
                    check(not DUE.search(txt), f"{theme}: no due count on Today ({(DUE.search(txt) or [''])[0]})")
                txt = await screen(pg, "town")
                await pg.screenshot(path=str(shots / ("town-%s.png" % name)), full_page=True)
                if first:
                    q = await pg.evaluate("() => ({ hall: !!document.querySelector('svg[data-district=\"q:wfw\"]'), shop: !!document.querySelector('svg[data-district=\"q:mat\"]'), lit: document.querySelectorAll('svg[data-district=\"q:wfw\"] .w-o').length, books: document.querySelectorAll('svg[data-district=\"q:mat\"] .bk').length, bound: document.querySelectorAll('svg[data-district=\"q:mat\"] .bk-bound').length, cards: Array.from(document.querySelectorAll('.mcards-grid')).map(e => e.dataset.kind), qd: Array.from(document.querySelectorAll('.qslot')).map(e => e.dataset.track) })")
                    check(q["hall"] and q["shop"], f"{theme}: Town draws the Recital Hall and the Workshop ({q})")
                    check(q["lit"] >= 5 and q["books"] == 2 and q["bound"] >= 1, f"{theme}: the hall lights its known-cold lines and the workshop shows both books, one bound ({q['lit']} lit, {q['books']} books, {q['bound']} bound)")
                    check(set(q["cards"]) >= {"line", "piece", "idea"}, f"{theme}: memory cards from the new districts ({q['cards']})")
                    check(len(set(q["qd"])) >= 2, f"{theme}: the quest board holds quests from more than one district ({q['qd']})")
                    check(not DUE.search(txt), f"{theme}: no due count on Town ({(DUE.search(txt) or [''])[0]})")
                    await axe_scan(pg, '#app', f"{theme}: Town with quarters, quests and cards")
                    await pg.click('svg[data-district="q:wfw"]'); await pg.wait_for_timeout(300)
                    await pg.screenshot(path=str(shots / ("sheet-wfw-%s.png" % name)))
                    sh = await pg.evaluate("() => (document.querySelector('.quarter-sheet') || {}).innerText || ''")
                    check("known cold" in sh and "Play Word for word" in sh, f"{theme}: the hall's sheet says what lights a window and offers a round")
                    await pg.keyboard.press("Escape"); await pg.wait_for_timeout(200)
                    await pg.click('svg[data-district="q:mat"]'); await pg.wait_for_timeout(300)
                    await pg.screenshot(path=str(shots / ("sheet-mat-%s.png" % name)))
                    await pg.keyboard.press("Escape"); await pg.wait_for_timeout(200)
                txt = await screen(pg, "free")
                await pg.screenshot(path=str(shots / ("play-%s.png" % name)), full_page=True)
                if first:
                    pl = await pg.evaluate("""() => ({ secs: Array.from(document.querySelectorAll('.page.free > section')).map(e => e.classList.contains('free-rec') ? 'rec' : e.dataset.group),
                      mine: Array.from(document.querySelectorAll('.free-mine .free-card')).map(e => e.dataset.card), rec: Array.from(document.querySelectorAll('.free-rec .free-card')).map(e => e.dataset.card),
                      labels: Array.from(document.querySelectorAll('.free-mine .free-card > button')).map(e => e.textContent), len: (document.querySelector('.free-mine [data-card=wfw] .free-len') || {}).textContent || '',
                      cup: Array.from(document.querySelectorAll('.cup-row')).map(e => e.dataset.part) })""")
                    # fix round 2 (fp3-wfw): the followed districts right after the recommended row; one with something ready
                    # offers Review on its own card (no second review row)
                    check(pl["secs"][:2] == ["rec", "districts"] and pl["mine"] == ["wfw", "shelf"] and len(pl["rec"]) == 1, f"{theme}: Play lists the districts the player follows right after the recommended row ({pl['secs'][:3]}, {pl['mine']}, {pl['rec']})")
                    check("Review" in pl["labels"], f"{theme}: a district with something ready offers Review on its own card ({pl['labels']})")
                    check("wfw" in pl["cup"], f"{theme}: the week's board lists the Word for word round ({pl['cup']})")
                    check(not DUE.search(txt), f"{theme}: no due count on Play ({(DUE.search(txt) or [''])[0]})")
                    # a round from Play runs for the length its row states, and a district played before but not today says
                    # first, in one line, what its round is
                    rd = await pg.evaluate("""async () => { const S = M.store.state, k = Object.keys(S.items).find(x => x.slice(-3) === '#vb' && M.track.rowOf(x) === 'wfw');
                      S.log.push({ id: 'gdx-1', ex: 'wfw', seg: 'wfw', key: k, fac: 'vb', fmt: 'wfw', correct: true, at: Date.now() - 2 * 86400000 });
                      document.querySelector('.free-mine [data-card=wfw] > button').click(); await new Promise(r => setTimeout(r, 300));
                      const d = document.querySelector('.round-intro'), txt = d ? d.innerText : '', go = d ? Array.from(d.querySelectorAll('button')).find(b => b.textContent === 'Start') : null;
                      if (go) go.click();
                      for (let i = 0; i < 60 && !(M.app.current() === 'session' && M.app.runner._R() && M.app.runner._R().trial); i++) await new Promise(r => setTimeout(r, 250));
                      const R = M.app.runner._R();
                      return { txt, minutes: R ? R.run.minutes : null, bar: R && R.ui && R.ui.count ? R.ui.count.textContent : null, scr: M.app.current() }; }""")
                    await pg.screenshot(path=str(shots / ("round-%s.png" % name)))
                    check("tell it back exactly" in rd["txt"] and "6 minutes" in rd["txt"] and "6 minutes" in pl["len"], f"{theme}: the round's one-line intro and its stated length ({rd['txt'][:120]!r}; row {pl['len']!r})")
                    check(rd["scr"] == "session" and rd["minutes"] == 6 and "6 min left" in (rd["bar"] or ""), f"{theme}: the round runs for the stated 6 minutes, not the session's ({rd['minutes']}, {rd['bar']!r})")
                    await pg.evaluate("() => { try { M.app.runner.finish(true); } catch (e) {} }"); await pg.wait_for_timeout(600)
                if first:
                    report["moments"] = mo = await pg.evaluate(MOMENTS)
                    check(mo["n"] >= 5, f"{theme}: the results moments ({mo['heads']})")
                    check({"known-by-heart", "holdout", "longest-line"} <= set(mo["shares"]) and mo["invite"], f"{theme}: share cards and a Chimera invitation at the high points ({mo['shares']})")
                    await axe_scan(pg, '#gl', f"{theme}: results moments")
                    wd = await pg.evaluate(WRAPD)
                    await pg.screenshot(path=str(shots / ("wrap-shelf-%s.png" % name)))
                    await pg.evaluate("() => window.__wrapP")
                    check("idea" in wd["head"] and "kana" not in wd["head"] + wd["cap"] and wd["lit"] >= 1, f"{theme}: a Shelf block's wrap speaks of ideas and lights them by the Shelf's rule ({wd})")
                await pg.screenshot(path=str(shots / ("moments-%s.png" % name)), full_page=True)
                first = False
            # rest Word for word: the hall stays, lit, and says it rests; Today no longer lists it
            await pg.evaluate("() => { M.track.setFollow(M.store.state, 'wfw', false, Date.now()); M.store.save('rest'); }")
            await pg.set_viewport_size({"width": 390, "height": 844})
            await screen(pg, "town")
            r = await pg.evaluate("() => { const s = document.querySelector('svg[data-district=\"q:wfw\"]'); return s ? { rest: s.classList.contains('q-rest'), lit: s.querySelectorAll('.w-o').length, label: s.getAttribute('aria-label') } : null; }")
            check(bool(r and r["rest"] and r["lit"] >= 5 and "resting" in r["label"]), f"{theme}: a resting district shows quietly with its lights ({r})")
            await pg.screenshot(path=str(shots / ("town-rest-%s.png" % theme)), full_page=True)
            await screen(pg, "home")
            nx = await pg.evaluate("() => Array.from(document.querySelectorAll('.today-next li')).map(e => e.dataset.district)")
            check("wfw" not in nx, f"{theme}: Today leaves out a resting district ({nx})")
            report["errors"] += errs
            check(not errs, f"{theme}: no page errors ({errs[:2]})")
            await ctx.close()
        await b.close()
    save_json("game_districts.json", report)
    print("seed", report["seed"])
    print("\nFAILED: %d" % len(FAILS) if FAILS else "\nALL CHECKS PASSED")
    sys.exit(1 if FAILS else 0)
if __name__ == "__main__": asyncio.run(main())
