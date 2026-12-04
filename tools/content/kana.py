"""Kana inventory (R4 3.1): 104 sound units per script (46 basic, 20 dakuten, 5 handakuten, 33 youon),
small っ/ッ, the long mark ー and 22 extended katakana spellings. Audio is keyed by sound: every unit that
sounds the same points at one clip (katakana → its hiragana twin; ぢ → じ, づ → ず, を → お)."""
from common import hira2kata
from romaji import to_romaji

ROWS = [  # (row id, basic kana of the row)
    ("a", "あいうえお"), ("ka", "かきくけこ"), ("sa", "さしすせそ"), ("ta", "たちつてと"), ("na", "なにぬねの"),
    ("ha", "はひふへほ"), ("ma", "まみむめも"), ("ya", "やゆよ"), ("ra", "らりるれろ"), ("wa", "わを"), ("n", "ん"),
]
DAKU_ROWS = [("ga", "がぎぐげご", "ka"), ("za", "ざじずぜぞ", "sa"), ("da", "だぢづでど", "ta"), ("ba", "ばびぶべぼ", "ha")]
HANDAKU_ROWS = [("pa", "ぱぴぷぺぽ", "ha")]
YOUON_BASE = "きしちにひみりぎじびぴ"
EXT_ROWS = [("ext-t", ["ティ", "ディ", "トゥ", "ドゥ", "デュ"]), ("ext-f", ["ファ", "フィ", "フェ", "フォ"]),
            ("ext-w", ["ウィ", "ウェ", "ウォ", "イェ"]), ("ext-v", ["ヴァ", "ヴィ", "ヴ", "ヴェ", "ヴォ"]),
            ("ext-sh", ["シェ", "ジェ", "チェ", "ツァ"])]
EXTENDED = [c for _, cs in EXT_ROWS for c in cs]
EXT_SOUNDALIKE = {"ヴ": ["ブ", "ウ"], "ティ": ["チ", "テ"], "ディ": ["ジ", "デ"], "トゥ": ["ツ", "ト"], "ドゥ": ["ズ", "ド"],
                  "ファ": ["ハ", "フ"], "ウィ": ["イ", "ウ"], "シェ": ["セ", "シ"], "ジェ": ["ゼ", "ジ"], "チェ": ["テ", "チ"]}
SAME_SOUND = {"ぢ": "じ", "づ": "ず", "を": "お", "ぢゃ": "じゃ", "ぢゅ": "じゅ", "ぢょ": "じょ"}
# Shape confusables (R4 3.1's list, the lead's own judgement of shape similarity, not from a source).
CONFUSABLE = ["シツ", "ソン", "ノメ", "クケタ", "ウワフ", "コユ", "チテ", "ぬめ", "はほ", "われね", "るろ", "さち", "いり", "あお"]


def inventory():
    """[(unit in hiragana or katakana, script, row, kind)] in teaching order: hiragana first, then katakana."""
    h = []
    for row, chars in ROWS:
        for c in chars:
            h.append((c, row, "basic"))
    for row, chars, _ in DAKU_ROWS:
        for c in chars:
            h.append((c, row, "dakuten"))
    for row, chars, _ in HANDAKU_ROWS:
        for c in chars:
            h.append((c, row, "handakuten"))
    for b in YOUON_BASE:
        row = to_romaji(b + "ゃ")  # youon rows of three: kya, sha, cha, nya, hya, mya, rya, gya, ja, bya, pya
        for s in "ゃゅょ":
            h.append((b + s, row, "youon"))
    h.append(("っ", "small", "small"))
    out = [(c, "h", row, kind) for c, row, kind in h]
    for c, row, kind in h:
        out.append((hira2kata(c), "k", row, kind))
    out.append(("ー", "k", "long", "small"))
    for row, cs in EXT_ROWS:
        for c in cs:
            out.append((c, "k", row, "ext"))
    return out


def sound_key(unit, script):
    """Audio key: the hiragana unit for every sound hiragana can spell, else the katakana unit."""
    from common import kata2hira
    h = kata2hira(unit)
    h = SAME_SOUND.get(h, h)
    if unit in ("っ", "ッ", "ー"):
        return None  # no sound of their own: taught through words
    if script == "k" and unit in EXTENDED:
        return "k:k:" + unit
    return "k:h:" + h


def kana_romaji(unit):
    if unit in ("っ", "ッ"):
        return "(double consonant)"
    if unit == "ー":
        return "(long vowel)"
    return to_romaji(unit)


def build(kvg):
    inv = inventory()
    items = []
    by_unit = {}
    for unit, script, row, kind in inv:
        kid = "k:%s:%s" % (script, unit)
        item = {"id": kid, "ch": unit, "script": script, "romaji": kana_romaji(unit), "row": row, "kind": kind,
                "audio": sound_key(unit, script), "strokes": [], "twins": []}
        items.append(item)
        by_unit[(script, unit)] = item
    for it in items:
        from kvg import unit_strokes
        it["strokes"] = unit_strokes(kvg, it["ch"])
    add_twins(items, by_unit)
    from kvg import compact_strokes
    for it in items:
        it["strokes"] = compact_strokes(it["strokes"])  # one decimal, after the twins (CONTENT.md)
    return items


_INV = None


def inv_cached():
    global _INV
    if _INV is None:
        _INV = inventory()
    return _INV


def add_twins(items, by_unit):
    """Up to 4 twins in the same script, never with the same sound: shape confusables first, then the
    voicing partner, then same-row neighbours."""
    from common import kata2hira
    conf = {}
    for group in CONFUSABLE:
        for c in group:
            conf.setdefault(c, []).extend(x for x in group if x != c)
    voicing = {}
    for _, chars, base in DAKU_ROWS + HANDAKU_ROWS:
        plain = dict(ROWS)[base]
        for a, b in zip(plain, chars):
            voicing.setdefault(a, []).append(b)
            voicing.setdefault(b, []).append(a)
    for it in items:
        script, unit = it["script"], it["ch"]
        h = kata2hira(unit)
        cands = []
        same_script_char = (lambda c: hira2kata(c) if script == "k" else c)
        if len(unit) == 1:
            cands.extend(conf.get(unit, []))  # shape confusables are script-specific
            for v in voicing.get(h, []):
                cands.append(same_script_char(v))
            row_chars = [x for x, s, r, k in inv_cached() if s == script and r == it["row"] and len(x) == 1]
            if unit in row_chars:
                i = row_chars.index(unit)
                for j in (i - 1, i + 1, i - 2, i + 2):
                    if 0 <= j < len(row_chars):
                        cands.append(row_chars[j])
        else:
            base, small = unit[0], unit[1:]
            sibs = [x for x, s, r, k in inv_cached() if s == script and len(x) == len(unit) and x != unit
                    and (x[0] == base or x[1:] == small and x[0] in conf.get(base, []) +
                         [same_script_char(v) for v in voicing.get(h[0], [])])]
            cands.extend(sibs)
            if script == "k" and it["kind"] == "ext":
                cands.extend(x for x, s, r, k in inv_cached() if s == "k" and k == "ext" and x != unit and x[1:] == small)
        if it["kind"] == "ext":
            cands = EXT_SOUNDALIKE.get(unit, []) + cands
        if len(unit) == 1 and it["audio"]:
            # fallback so every sounded unit has two twins: nearest single-character units in teaching order
            same = [x for x, s, r, k in inv_cached() if s == script and len(x) == 1 and k == it["kind"]]
            if unit in same:
                i = same.index(unit)
                cands += [same[j] for j in sorted(range(len(same)), key=lambda j: (abs(j - i), j)) if j != i]
        out = []
        for c in cands:
            t = by_unit.get((script, c))
            if not t or t is it or t["id"] in out:
                continue
            if not t["audio"] or t["audio"] == it["audio"]:
                continue
            out.append(t["id"])
        it["twins"] = out[:4]
