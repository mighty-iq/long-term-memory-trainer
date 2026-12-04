"""Surface forms of taught words as they may appear in half-1 sentences, each with its reading, and
furigana alignment (which kana belong to which kanji run).

Stage 1–2 grammar only: verbs appear in polite forms (ます, ません, ました, ませんでした); i-adjectives in
their dictionary form (predicate before です, or before a noun); everything else as written."""
import re

from common import BuildError, has_kanji, is_kanji, kata2hira

GODAN_I = {"く": "き", "ぐ": "ぎ", "す": "し", "つ": "ち", "ぬ": "に", "ぶ": "び", "む": "み", "る": "り", "う": "い"}
POLITE = ["ませんでした", "ません", "ました", "ます"]


def verb_class(jm_pos):
    for p in jm_pos:
        if "Kuru verb" in p:
            return "kuru"
        if "suru verb" in p:
            return "suru"
        if "Ichidan" in p:
            return "ichidan"
        if "Godan" in p:
            return "godan"
    return None


def masu_stem(lemma, kana, vclass):
    """(surface stem, reading stem) of the ます form."""
    if vclass == "ichidan":
        return lemma[:-1], kana[:-1]
    if vclass == "godan":
        return lemma[:-1] + GODAN_I[lemma[-1]], kana[:-1] + GODAN_I[kana[-1]]
    if vclass == "kuru":
        return lemma[:-1], "き"  # 来る → 来ます (きます)
    if vclass == "suru":
        return "し", "し"
    raise BuildError("no verb class for " + lemma)


def surface_forms(w, jm_pos):
    """[(surface, reading)] for word w (longest first)."""
    out = [(w["lemma"], w["kana"])]
    if w["pos"] == "verb":
        vclass = verb_class(jm_pos)
        st, rd = masu_stem(w["lemma"], w["kana"], vclass)
        out = [(st + e, rd + e) for e in POLITE]  # a verb is taught in its polite forms
    elif w["lemma"] in ("ありがとう", "おはよう"):
        out = [(w["lemma"] + "ございます", w["kana"] + "ございます"), (w["lemma"], w["kana"])]
    return sorted(out, key=lambda sr: -len(sr[0]))


def align(surface, reading):
    """Split `surface` into runs: [(text, reading-or-None)], kanji runs carry their reading.
    Raises BuildError when the reading does not fit the surface or the split is ambiguous."""
    if not has_kanji(surface):
        return [(surface, None)]
    runs = []
    for m in re.finditer(r"[一-鿿々㐀-䶿]+|[^一-鿿々㐀-䶿]+", surface):
        runs.append(m.group(0))
    pat_lazy = "".join("(.+?)" if is_kanji(r[0]) else re.escape(kata2hira(r)) for r in runs)
    pat_greedy = "".join("(.+)" if is_kanji(r[0]) else re.escape(kata2hira(r)) for r in runs)
    hr = kata2hira(reading)
    m1 = re.fullmatch(pat_lazy, hr)
    m2 = re.fullmatch(pat_greedy, hr)
    if not m1 or not m2 or m1.groups() != m2.groups():
        raise BuildError("cannot align %s with %s" % (surface, reading))
    out, gi = [], 0
    for r in runs:
        if is_kanji(r[0]):
            out.append((r, m1.group(gi + 1)))
            gi += 1
        else:
            out.append((r, None))
    return out
