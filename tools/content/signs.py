"""Town signs for Wayfinding (data/signs.tsv → M.content.signs, CONTRACTS-2 §8). Each sign's reading must be
JMdict's for that written form, or (for compounds JMdict lacks) what the speech front end reads; signs that are
words in the list link to them (w)."""
import os

from common import DATA, BuildError, kata2hira, read_tsv

KINDS = ("place", "direction", "exit", "facility")


def build(jd, tts, words, log):
    by = {(w["lemma"], kata2hira(w["kana"])): w for w in words}
    out, seen = [], set()
    for n, c in read_tsv(os.path.join(DATA, "signs.tsv"), 4):
        kind, jp, kana, en = c[:4]
        if kind not in KINDS or not (jp and kana and en):
            raise BuildError("signs.tsv line %d: bad row" % n)
        if jp in seen:
            raise BuildError("signs.tsv line %d: duplicate %s" % (n, jp))
        seen.add(jp)
        k = kata2hira(kana)
        if not jd.find(jp, kana) and not jd.find(jp, k):
            got = tts.reading(tts.frontend(jp))
            if got != k:
                raise BuildError("signs.tsv line %d: %s is not in JMdict as %s and the front end reads %s" % (n, jp, kana, got))
            log.append("signs: %s (%s) not in JMdict; reading confirmed by the speech front end" % (jp, kana))
        rec = {"id": "sg:%02d" % (len(out) + 1), "jp": jp, "kana": k, "en": en, "kind": kind}
        w = by.get((jp, k))
        if w:
            rec["w"] = w["id"]
        out.append(rec)
    return out
