"""Words: the curated list (data/words.tsv) joined with JMdict, frequency ranks, accents and twins."""
import os
import re

from common import DATA, BuildError, has_kanji, hira2kata, is_kanji, kata2hira, read_tsv
from romaji import to_romaji

BAND = 250  # teaching band (CONTRACTS-2 §8: six bands of 250; situational sets of 100–150 words inside each)

POS_MAP = [  # first JMdict POS that matches wins (nouns before adverbs: 今, 明日, 全部 are taught as nouns)
    ("Ichidan verb", "verb"), ("Godan verb", "verb"), ("Kuru verb", "verb"), ("suru verb - included", "verb"),
    ("suru verb - irregular", "verb"),
    ("adjective (keiyoushi)", "i-adj"), ("adjectival nouns or quasi-adjectives", "na-adj"),
    ("pronoun", "pron"), ("pre-noun adjectival", "adn"), ("interjection", "interj"), ("conjunction", "conj"),
    ("expressions", "expr"), ("numeric", "num"), ("noun", "noun"), ("adverb (fukushi)", "adv"), ("counter", "counter"),
]
POS_OK = {"noun", "pron", "verb", "i-adj", "na-adj", "adv", "adn", "interj", "conj", "num", "counter", "expr"}


def map_pos(pos_list):
    for needle, tag in POS_MAP:
        for p in pos_list:
            if needle in p:
                return tag
    return "noun"


def clean_gloss(g):
    prev = None
    while prev != g:
        prev, g = g, re.sub(r"\s*\([^()]*\)", "", g)
    return g.replace(")", "").strip()


def load_rows():
    rows = []
    for n, cols in read_tsv(os.path.join(DATA, "words.tsv"), 7):
        lemma, kana, wset, jm, pos, gloss, rankas = cols[:7]
        if not (lemma and kana and wset):
            raise BuildError("words.tsv line %d: lemma, kana and set are required" % n)
        rows.append({"line": n, "lemma": lemma, "kana": kana, "set": wset, "jm": int(jm) if jm else None,
                     "pos": pos or None, "gloss": [g.strip() for g in gloss.split(";") if g.strip()] if gloss else None,
                     "rankas": rankas or None})
    return rows


def lookup(jd, row):
    """The JMdict entry for a curated row; the entry must list both the lemma (as a kanji or kana form)
    and the kana."""
    kana_h = kata2hira(row["kana"])
    if row["jm"]:
        e = jd.entry(row["jm"])
        if not e["kana"] and not e["kanji"]:
            raise BuildError("words.tsv line %d: JMdict id %s not found" % (row["line"], row["jm"]))
    else:
        es = jd.find(row["lemma"], row["kana"])
        if not es:
            raise BuildError("words.tsv line %d: %s (%s) not in JMdict" % (row["line"], row["lemma"], row["kana"]))
        e = es[0]
    forms = e["kanji"] + e["kana"]
    if row["lemma"] not in forms or kana_h not in [kata2hira(k) for k in e["kana"]]:
        raise BuildError("words.tsv line %d: JMdict %d (%s / %s) does not list %s and %s" % (
            row["line"], e["id"], "/".join(e["kanji"][:4]), "/".join(e["kana"][:4]), row["lemma"], row["kana"]))
    return e


def romaji_of(kana, pos):
    r = to_romaji(kana)
    if pos == "interj" and kana.endswith("は") and len(kana) > 2:
        r = r[:-2] + "wa"  # greetings こんにちは, こんばんは end in the particle は, said わ
    return r


def surface_rank(jd_forms, ranks, wf_surface):
    """Fallback rank for words that UniDic splits into several units: place the word's own wordfreq
    surface frequency among the content-lemma frequencies."""
    best = 0.0
    for f in jd_forms:
        best = max(best, wf_surface.get(f, 0.0))
    if not best:
        return None
    best *= 1e6
    return 1 + sum(1 for r in ranks.rows if r["content"] and r["f"] > best)


def build(jd, ranks, wf_surface, accents, log):
    rows = load_rows()
    seen = set()
    words = []
    for i, row in enumerate(rows):
        key = (row["lemma"], row["kana"])
        if key in seen:
            raise BuildError("words.tsv line %d: duplicate %s" % (row["line"], key))
        seen.add(key)
        e = lookup(jd, row)
        s0 = e["senses"][0]
        pos = row["pos"] or map_pos(s0["pos"])
        if pos not in POS_OK:
            raise BuildError("words.tsv line %d: unknown pos %s" % (row["line"], pos))
        jm_gloss = [clean_gloss(g) for g in s0["gloss"][:3]]
        gloss = row["gloss"] or jm_gloss
        uk_mark = any("kana alone" in m for m in s0["misc"])
        uk = (not has_kanji(row["lemma"])) and bool(e["kanji"]) and uk_mark
        loan = (not has_kanji(row["lemma"])) and bool(re.fullmatch(r"[ァ-ヺー]+", row["lemma"]))
        forms = [row["lemma"]] + e["kanji"] + e["kana"]
        if row["rankas"]:
            la, ka = row["rankas"].split(":")
            rk = ranks.get([la], hira2kata(kata2hira(ka)))
        else:
            rk = ranks.get(forms, hira2kata(kata2hira(row["kana"])))
        rank = rk["rank"] if rk else surface_rank(forms, ranks, wf_surface)
        if rank is None:
            rank = len(ranks.rows) + 1
            log.append("rank: %s has no wordfreq entry; rank set to the end of the list" % row["lemma"])
        wid = "w:%04d" % (i + 1)
        words.append({
            "id": wid, "lemma": row["lemma"], "kana": row["kana"], "romaji": romaji_of(row["kana"], pos),
            "gloss": gloss, "pos": pos, "rank": rank, "band": i // BAND + 1, "accent": None,
            "kanji": [c for c in row["lemma"] if is_kanji(c) and c != "々"], "uk": uk, "set": row["set"], "loan": loan,
            "twins": [], "audio": wid, "sents": [],
            "_jm": e["id"], "_jm_gloss": jm_gloss, "_forms": forms,
        })
    for w in words:
        w["accent"] = accents.vote(w)
    add_twins(words)
    return words


# ---------------------------------------------------------------- twins
SPECIAL = set("っッーんンうい")
DAKU = {}
for a, b in zip("かきくけこさしすせそたちつてとはひふへほはひふへほ", "がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ"):
    DAKU[a] = DAKU.get(a, a)
    DAKU[b] = a


def edit1(a, b):
    """(True, kind) when kana strings a and b differ by one edit; kind names a special minimal pair."""
    if a == b or abs(len(a) - len(b)) > 1:
        return False, None
    if len(a) == len(b):
        diff = [(x, y) for x, y in zip(a, b) if x != y]
        if len(diff) != 1:
            return False, None
        x, y = diff[0]
        if DAKU.get(x, x) == DAKU.get(y, y):
            return True, "dakuten"
        return True, "sub"
    s, l = (a, b) if len(a) < len(b) else (b, a)
    for i in range(len(l)):
        if l[:i] + l[i + 1:] == s:
            extra = l[i]
            if extra in "っッ":
                return True, "sokuon"
            if extra in "ーうい" or (i > 0 and extra in "あいうえお" and extra == l[i - 1]):
                return True, "long"
            if extra in "んン":
                return True, "n"
            return True, "indel"
    return False, None


def add_twins(words):
    order = {"long": 0, "sokuon": 0, "dakuten": 0, "n": 0, "sub": 1, "indel": 2}
    for w in words:
        a = kata2hira(w["kana"])
        cands = []
        for v in words:
            if v is w:
                continue
            ok, kind = edit1(a, kata2hira(v["kana"]))
            if ok and len(a) >= 2 and len(kata2hira(v["kana"])) >= 2:
                cands.append((order[kind], abs(len(v["kana"]) - len(w["kana"])), v["id"]))
        w["twins"] = [c[2] for c in sorted(cands)[:3]]
