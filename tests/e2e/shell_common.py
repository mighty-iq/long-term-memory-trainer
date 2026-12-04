"""Shared helpers for the shell's browser tests: a small content fixture in the CONTRACTS §2 shapes (test data only,
never shipped), installing the demo exercise, answering the current trial through the real UI, layout checks."""
import json, shutil, subprocess, base64
from lib import ROOT, OUT

DEMO = ROOT / "src/app/demo-ex.js"

def _s(id_, parts, en, wid, place, who):
    return {"id": id_, "parts": parts, "en": en, "words": [wid], "target": wid, "place": place, "who": who, "level": 1, "audio": id_}

K = lambda t: {"t": t}
R = lambda t, r, w=None: dict({"t": t, "r": r}, **({"w": w} if w else {}))

HIRA = [("あ", "a", "a"), ("い", "i", "a"), ("う", "u", "a"), ("え", "e", "a"), ("お", "o", "a"),
        ("か", "ka", "ka"), ("き", "ki", "ka"), ("く", "ku", "ka"), ("け", "ke", "ka"), ("こ", "ko", "ka")]
TWINS = {"あ": ["お"], "お": ["あ"], "き": ["さ"], "い": ["り"], "う": ["ら"], "く": ["へ"], "け": ["は"], "こ": ["い"]}
WORDS = [
    ("w:0001", "駅", "えき", "eki", ["station"], "noun", "travel"),
    ("w:0002", "青い", "あおい", "aoi", ["blue"], "i-adj", "color"),
    ("w:0003", "池", "いけ", "ike", ["pond"], "noun", "nature"),
    ("w:0004", "顔", "かお", "kao", ["face"], "noun", "body"),
    ("w:0005", "声", "こえ", "koe", ["voice"], "noun", "sound"),
    ("w:0006", "家", "いえ", "ie", ["house", "home"], "noun", "home"),
    ("w:0007", "上", "うえ", "ue", ["above", "on top"], "noun", "position"),
    ("w:0008", "赤い", "あかい", "akai", ["red"], "i-adj", "color2"),
    ("w:0009", "聞く", "きく", "kiku", ["to listen", "to hear"], "verb", "senses"),
    ("w:0010", "書く", "かく", "kaku", ["to write"], "verb", "study"),
]
SENTS = [
    _s("s:00001", [K("ユキ"), K("は"), R("駅", "えき", "w:0001"), K("に"), K("います"), K("。")], "Yuki is at the station.", "w:0001", "station", "yuki"),
    _s("s:00002", [K("ケン"), K("は"), R("駅", "えき", "w:0001"), K("で"), R("待ちます", "まちます"), K("。")], "Ken waits at the station.", "w:0001", "platform", "ken"),
    _s("s:00003", [K("マリ"), K("の"), R("傘", "かさ"), K("は"), R("青い", "あおい", "w:0002"), K("です。")], "Mari's umbrella is blue.", "w:0002", "street", "mari"),
    _s("s:00004", [R("空", "そら"), K("が"), R("青い", "あおい", "w:0002"), K("です。")], "The sky is blue.", "w:0002", "park", "sora"),
    _s("s:00005", [R("公園", "こうえん"), K("に"), R("池", "いけ", "w:0003"), K("が"), K("あります。")], "There is a pond in the park.", "w:0003", "park", "yuki"),
    _s("s:00006", [K("ソラ"), K("は"), R("池", "いけ", "w:0003"), K("を"), R("見ます", "みます"), K("。")], "Sora looks at the pond.", "w:0003", "park", "sora"),
    _s("s:00007", [K("ケン"), K("の"), R("顔", "かお", "w:0004"), K("は"), R("赤い", "あかい", "w:0008"), K("です。")], "Ken's face is red.", "w:0004", "school", "ken"),
    _s("s:00008", [K("マリ"), K("は"), R("顔", "かお", "w:0004"), K("を"), R("洗います", "あらいます"), K("。")], "Mari washes her face.", "w:0004", "home", "mari"),
    _s("s:00009", [K("ユキ"), K("の"), R("声", "こえ", "w:0005"), K("が"), R("聞こえます", "きこえます"), K("。")], "I can hear Yuki's voice.", "w:0005", "cafe", "yuki"),
    _s("s:00010", [R("先生", "せんせい"), K("の"), R("声", "こえ", "w:0005"), K("は"), R("大きい", "おおきい"), K("です。")], "The teacher's voice is loud.", "w:0005", "school", "ken"),
    _s("s:00011", [K("ケン"), K("の"), R("家", "いえ", "w:0006"), K("は"), R("駅", "えき", "w:0001"), K("の"), R("近く", "ちかく"), K("です。")], "Ken's house is near the station.", "w:0006", "home", "ken"),
    _s("s:00012", [K("マリ"), K("は"), R("家", "いえ", "w:0006"), K("に"), K("います。")], "Mari is at home.", "w:0006", "home", "mari"),
    _s("s:00013", [R("本", "ほん"), K("は"), R("机", "つくえ"), K("の"), R("上", "うえ", "w:0007"), K("に"), K("あります。")], "The book is on the desk.", "w:0007", "library", "sora"),
    _s("s:00014", [K("ソラ"), K("は"), R("上", "うえ", "w:0007"), K("を"), R("見ます", "みます"), K("。")], "Sora looks up.", "w:0007", "street", "sora"),
    _s("s:00015", [K("この"), K("りんご"), K("は"), R("赤い", "あかい", "w:0008"), K("です。")], "This apple is red.", "w:0008", "shop", "mari"),
    _s("s:00016", [K("ユキ"), K("は"), R("赤い", "あかい", "w:0008"), R("傘", "かさ"), K("を"), R("持っています", "もっています"), K("。")], "Yuki has a red umbrella.", "w:0008", "station", "yuki"),
    _s("s:00017", [K("ケン"), K("は"), R("音楽", "おんがく"), K("を"), R("聞きます", "ききます", "w:0009"), K("。")], "Ken listens to music.", "w:0009", "cafe", "ken"),
    _s("s:00018", [K("マリ"), K("は"), K("ラジオ"), K("を"), R("聞きます", "ききます", "w:0009"), K("。")], "Mari listens to the radio.", "w:0009", "office", "mari"),
    _s("s:00019", [K("ユキ"), K("は"), R("手紙", "てがみ"), K("を"), R("書きます", "かきます", "w:0010"), K("。")], "Yuki writes a letter.", "w:0010", "library", "yuki"),
    _s("s:00020", [K("ソラ"), K("は"), R("名前", "なまえ"), K("を"), R("書きます", "かきます", "w:0010"), K("。")], "Sora writes a name.", "w:0010", "restaurant", "sora"),
]

def fixture():
    kana = []
    for ch, rom, row in HIRA:
        kana.append({"id": "k:h:" + ch, "ch": ch, "script": "h", "romaji": rom, "row": row, "kind": "basic", "audio": "k:h:" + ch,
                     "strokes": [], "twins": ["k:h:" + t for t in TWINS.get(ch, [])]})
    words = []
    for i, (wid, lemma, kana_, rom, gloss, pos, set_) in enumerate(WORDS):
        words.append({"id": wid, "lemma": lemma, "kana": kana_, "romaji": rom, "gloss": gloss, "pos": pos, "rank": i + 1, "band": 1,
                      "accent": None, "kanji": [c for c in lemma if ord(c) > 0x4e00], "uk": False, "set": set_, "loan": False, "twins": [],
                      "audio": wid, "sents": [s["id"] for s in SENTS if s["target"] == wid]})
    places = [{"id": p, "jp": jp, "kana": kn, "en": en} for p, jp, kn, en in [
        ("station", "駅", "えき", "station"), ("platform", "ホーム", "ほーむ", "platform"), ("cafe", "喫茶店", "きっさてん", "café"),
        ("school", "学校", "がっこう", "school"), ("park", "公園", "こうえん", "park"), ("shop", "店", "みせ", "shop"),
        ("home", "家", "いえ", "home"), ("street", "通り", "とおり", "street"), ("library", "図書館", "としょかん", "library"),
        ("hospital", "病院", "びょういん", "hospital"), ("restaurant", "食堂", "しょくどう", "restaurant"), ("office", "会社", "かいしゃ", "office")]]
    people = [{"id": "yuki", "jp": "ユキ", "en": "Yuki", "hue": 200}, {"id": "ken", "jp": "ケン", "en": "Ken", "hue": 20},
              {"id": "mari", "jp": "マリ", "en": "Mari", "hue": 320}, {"id": "sora", "jp": "ソラ", "en": "Sora", "hue": 140}]
    meta = {"version": "fixture", "built": "2026-12-03", "counts": {"kana": len(kana), "words": len(words)},
            "licences": [{"name": "Test fixture (not shipped)", "licence": "CC BY-SA 4.0", "url": "https://creativecommons.org/licenses/by-sa/4.0/",
                          "attribution": "Sentences written for the shell tests."}]}
    return {"meta": meta, "kana": kana, "words": words, "sents": SENTS, "places": places, "people": people, "pseudo": []}

def tone_b64():
    """A 0.3 s test tone as base64 MP3 (generated with ffmpeg at test time), or None."""
    if not shutil.which("ffmpeg"):
        return None
    out = subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "sine=frequency=440:duration=0.3", "-ac", "1", "-ar", "22050",
                          "-b:a", "32k", "-f", "mp3", "pipe:1"], capture_output=True)
    return base64.b64encode(out.stdout).decode() if out.returncode == 0 and out.stdout else None

async def install(page_or_frame, content=True, demo=True, use_fixture_always=False):
    """Give the running app the fixture content (when it has none) and the demo exercise."""
    fx = json.dumps(fixture(), ensure_ascii=False)
    if content:
        await page_or_frame.evaluate("""fx => { const f = JSON.parse(fx);
            if (!window.M.content || !window.M.content.words || !window.M.content.words.length || %s) window.M.content = f; }""" % ("true" if use_fixture_always else "false"), fx)
    if demo:
        await page_or_frame.add_script_tag(content=DEMO.read_text(encoding="utf-8"))
        # the shell's own tests drive the demo exercise in place of the real ones and skip onboarding
        # every exercise the core or a segment may emit (kana, meet, recall, Twins inline …) becomes the demo, except the
        # Weekly Cup's own two, which shell_cup drives
        await page_or_frame.evaluate("""() => { const d = M.ex.get('demo'); M.ex.ids().filter(id => ['demo', 'cup-study', 'cup-test'].indexOf(id) < 0).forEach(id => M.ex.register(id, d.def));
            if (!M.store.hasFlag('placement')) M.store.flag('placement', true); }""")

async def trial(pf):
    return await pf.evaluate("""() => { const R = M.app.runner._R(); if (!R || !R.trial) return null;
        const t = R.trial; return { id: t.id, ex: t.ex, fmt: t.fmt, facet: t.facet, phase: R.phase, answer: t.answer, answerIdx: t.answerIdx,
          options: t.options || null, tiles: t.tiles || null, romaji: t.item && t.item.romaji, kana: t.item && t.item.kana,
          check: t.check || null, n: R.run.n }; }""")

async def answer(pf, right=True):
    """Answer the open trial through the UI. Returns the trial info."""
    t = await trial(pf)
    assert t and t["phase"] == "trial", "no open trial: %r" % (t,)
    if t["fmt"] == "study":
        await pf.click('[data-demo="study"]')
    elif t["options"]:
        i = t["answerIdx"] if right else (t["answerIdx"] + 1) % len(t["options"])
        await pf.click('.trial .opt[data-i="%d"]' % i)
    elif t["fmt"] == "tiles":
        if right:
            for ch in await pf.evaluate("a => M.ui.kanaUnits(a, M.content)", t["answer"]):
                await pf.click('.trial .tile:not([disabled]) >> text="%s"' % ch)
        else:
            await pf.click('.trial .tile:not([disabled]) >> nth=0')
        await pf.click('.trial .tile-ok')
    else:
        want = t["romaji"] if (t["check"] or {}).get("kind") == "kana" or t["facet"] in ("form", "read", "kana") else t["answer"]
        if t["facet"] == "kana":
            want = t["answer"]
        await pf.fill('.trial .rmj-input', want if right else "zzq")
        await pf.press('.trial .rmj-input', "Enter")
    return t

async def reproduce(pf, t):
    """Complete the default reproduce step after an error."""
    if t["options"]:
        await pf.click('.repro .opt[data-i="%d"]' % t["answerIdx"])
    elif await pf.locator('.repro .tile-grid').count():
        for ch in await pf.evaluate("a => M.ui.kanaUnits(a, M.content)", t["answer"]):
            await pf.click('.repro .tile:not([disabled]) >> text="%s"' % ch)
        await pf.click('.repro .tile-ok')
    else:
        want = t["romaji"] if t["facet"] in ("form", "read") else t["answer"]
        await pf.fill('.repro .rmj-input', want)
        await pf.press('.repro .rmj-input', "Enter")

async def next_after(pf, t):
    """After an answer: the reproduce step, or Next (a right answer may auto-advance first under load)."""
    if t["fmt"] == "study":
        return
    try:
        await pf.click('.fb .fb-next', timeout=2500)
    except Exception:
        pass

async def no_hscroll(pf):
    return await pf.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1")

async def fits(pf):
    """The whole screen fits the viewport height without scrolling."""
    return await pf.evaluate("() => document.documentElement.scrollHeight <= window.innerHeight + 1")

async def shot(pf, name):
    OUT.mkdir(exist_ok=True)
    await pf.screenshot(path=str(OUT / name))

class Checks:
    def __init__(self, name):
        self.name, self.fails, self.n = name, [], 0
    def ok(self, cond, msg):
        self.n += 1
        if not cond:
            self.fails.append(msg)
            print("FAIL", msg)
    def done(self):
        print("%s: %d checks, %d failed" % (self.name, self.n, len(self.fails)))
        return 1 if self.fails else 0
