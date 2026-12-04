"""Lemma frequencies: wordfreq's Japanese surface pieces re-tokenised with fugashi + unidic-lite and summed
by UniDic lemma (R4 1.1). Cached in tmp/content-cache because the pass takes ~30 s.

Output rows: {lemma (UniDic orthography), lform (katakana reading), pos1, pos2, goshu, f (per-million), rank}
where rank counts content lemmas only (particles, auxiliaries, symbols, affixes, proper nouns excluded)."""
import json
import os
import re

from common import CACHE, dumps

N_SURF = 40000
FUNC_POS = {"助詞", "助動詞", "補助記号", "記号", "空白"}
CACHE_FILE = os.path.join(CACHE, "lemma_freq.json")


def _compute():
    import fugashi
    import wordfreq
    tagger = fugashi.Tagger()
    freq = wordfreq.get_frequency_dict("ja", wordlist="large")
    surf = sorted(freq.items(), key=lambda x: (-x[1], x[0]))[:N_SURF]
    acc, info = {}, {}
    for s, f in surf:
        if re.search(r"[A-Za-z0-9０-９]", s):
            continue
        toks = tagger(s)
        if len(toks) != 1:
            continue
        t = toks[0]
        ft = t.feature
        if t.is_unk or ft.lemma is None:
            continue
        key = (ft.lemma, ft.lForm or "", ft.pos1)
        acc[key] = acc.get(key, 0.0) + f
        info.setdefault(key, (ft.pos2, ft.goshu))
    rows = []
    for (lemma, lform, pos1), f in sorted(acc.items(), key=lambda kv: (-kv[1], kv[0])):
        pos2, goshu = info[(lemma, lform, pos1)]
        content = pos1 not in FUNC_POS and pos2 != "固有名詞" and pos1 not in ("接尾辞", "接頭辞")
        rows.append({"lemma": re.sub(r"-.*$", "", lemma), "lform": lform, "pos1": pos1, "pos2": pos2,
                     "goshu": goshu, "f": round(f * 1e6, 3), "content": content})
    r = 0
    for row in rows:
        if row["content"]:
            r += 1
            row["rank"] = r
    return rows


def load():
    if os.path.exists(CACHE_FILE):
        with open(CACHE_FILE, encoding="utf-8") as fh:
            return json.load(fh)
    rows = _compute()
    os.makedirs(CACHE, exist_ok=True)
    with open(CACHE_FILE, "w", encoding="utf-8") as fh:
        fh.write(dumps(rows))
    return rows


class Ranks:
    """rank lookup by (written form or UniDic lemma, katakana reading)."""

    def __init__(self, rows):
        self.by = {}
        self.rows = rows
        for row in rows:
            if not row["content"]:
                continue
            k = (row["lemma"], row["lform"])
            if k not in self.by:
                self.by[k] = row

    def get(self, forms, lform):
        best = None
        for form in forms:
            row = self.by.get((form, lform))
            if row and (best is None or row["rank"] < best["rank"]):
                best = row
        return best
