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


def build(jd, kvg, words, log=None):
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
    add_twins(out, kvg, log if log is not None else [])
    from kvg import compact_strokes
    for k in out:
        del k["_deep"], k["_n"]
        k["strokes"] = compact_strokes(k["strokes"])  # one decimal (≈ 20 % smaller; twins use the originals)
    return out


TWIN_MIN = 0.65  # shapes.similarity threshold for a curated pair to count (docs/dev/CONTENT.md)
SURE_MIN = 0.45  # for the short "sure" list of classic lookalikes whose strokes are offset (小/少, 右/石)


def load_twin_groups():
    import json
    import os
    from common import DATA
    with open(os.path.join(DATA, "kanji_twins.json"), encoding="utf-8") as fh:
        d = json.load(fh)
    return [[c for c in g.split() if c] for g in d["groups"]], [[c for c in g.split() if c] for g in d.get("sure", [])]


def add_twins(kanji, kvg, log):
    """Twins = curated lookalike pairs (data/kanji_twins.json) whose both kanji are in use and whose KanjiVG shapes
    are similar (shapes.similarity ≥ TWIN_MIN); up to three per kanji, most similar first."""
    import shapes
    used = {k["ch"]: k for k in kanji}
    pairs = set()
    groups, sure_groups = load_twin_groups()
    sure = {tuple(sorted((a, b))) for g in sure_groups for a in g for b in g if a != b}
    for g in groups + sure_groups:
        for i, a in enumerate(g):
            for b in g[i + 1:]:
                if a != b and a in used and b in used:
                    pairs.add(tuple(sorted((a, b))))
    sims, dropped = {}, []
    for a, b in sorted(pairs):
        s = shapes.similarity(kvg.load(a)["strokes"], kvg.load(b)["strokes"])
        if s >= TWIN_MIN or ((a, b) in sure and s >= SURE_MIN):
            sims[(a, b)] = s
        else:
            dropped.append("%s%s %.2f" % (a, b, s))
    for k in kanji:
        cands = [(-s, b if a == k["ch"] else a) for (a, b), s in sims.items() if k["ch"] in (a, b)]
        k["twins"] = [c for _, c in sorted(cands)[:3]]
    log.append("kanji twins: %d checked pairs among %d kanji; %d curated pairs below %.2f: %s" % (
        len(sims), len(kanji), len(dropped), TWIN_MIN, ", ".join(dropped)))
