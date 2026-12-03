"""Kanji used by the word list: KANJIDIC2 meanings and readings (EDRDG), KanjiVG components and strokes,
visual twins by component overlap. Order: first appearance in the word list."""
import re

from common import BuildError, kata2hira

VOICE = dict(zip("かきくけこさしすせそたちつてとはひふへほ", "がぎぐげござじずぜぞだぢづでどばびぶべぼ"))
SEMI = dict(zip("はひふへほ", "ぱぴぷぺぽ"))


def variants(r):
    """Surface variants of a reading inside words: rendaku (voicing of the first kana), handakuten after ん/っ,
    and gemination of a final つ/く/ち/き (学 がく → がっ)."""
    out = {r}
    if r and r[0] in VOICE:
        out.add(VOICE[r[0]] + r[1:])
    if r and r[0] in SEMI:
        out.add(SEMI[r[0]] + r[1:])
    if len(r) > 1 and r[-1] in "つくちき":
        out |= {v[:-1] + "っ" for v in list(out)}
    return out


def used(reading, word_kanas):
    r = kata2hira(reading.split(".")[0].replace("-", ""))
    if not r:
        return False
    return any(v in k for v in variants(r) for k in word_kanas)


def build(jd, kvg, words):
    order, users = [], {}
    for w in words:
        for ch in w["kanji"]:
            if ch not in users:
                order.append(ch)
                users[ch] = []
            users[ch].append(w)
    out = []
    for ch in order:
        kd = jd.kanji(ch)
        if not kd:
            raise BuildError("KANJIDIC2 has no entry for " + ch)
        kanas = [kata2hira(w["kana"]) for w in users[ch]]
        on = sorted(kd["on"], key=lambda r: (not used(r, kanas), kd["on"].index(r)))[:4]
        kun_all = [r for r in kd["kun"] if not r.startswith("-") and not r.endswith("-")] or \
            [r.strip("-") for r in kd["kun"]]
        kun = []
        for r in sorted(kun_all, key=lambda r: (not used(r, kanas), kun_all.index(r))):
            if r not in kun:
                kun.append(r)
        kun = kun[:4]
        meanings = [m for m in kd["meanings"] if not re.search(r"radical|^\(.*\)$", m)][:3]
        g = kvg.load(ch)
        out.append({"ch": ch, "meanings": meanings, "on": on, "kun": kun,
                    "comps": kvg.components(ch), "strokes": g["strokes"],
                    "words": [w["id"] for w in users[ch]], "twins": [],
                    "_deep": set(kvg.all_components(ch)), "_n": len(g["strokes"])})
    add_twins(out)
    for k in out:
        del k["_deep"], k["_n"]
    return out


def add_twins(kanji):
    for k in kanji:
        a = k["_deep"] | set(k["comps"])
        cands = []
        for o in kanji:
            if o is k:
                continue
            b = o["_deep"] | set(o["comps"])
            shared = a & b
            contains = k["ch"] in b or o["ch"] in a  # 木 inside 本, 休 …
            if not shared and not contains:
                continue
            jac = len(shared) / max(1, len(a | b))
            score = jac + (0.5 if contains else 0) + (0.25 if set(k["comps"]) & set(o["comps"]) else 0) \
                - 0.02 * abs(k["_n"] - o["_n"])
            if score >= 0.3:
                cands.append((-score, o["ch"]))
        k["twins"] = [c for _, c in sorted(cands)[:3]]
