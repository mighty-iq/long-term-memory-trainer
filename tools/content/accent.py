"""Pitch accent by vote of three open sources (R4 1.7): UniDic 2.1.2 aType (fugashi + unidic-lite),
the Open JTalk dictionary (pyopenjtalk-plus front end) and kanjium accents.txt (CC BY-SA 4.0).
A source counts only when its reading of the word equals the word's kana. The accent is kept only when
at least two sources give the same nucleus as their first value; otherwise it is null."""
import collections

from common import KANJIUM_ACCENTS, kata2hira


class Accents:
    def __init__(self, tagger, tts):
        self.tagger = tagger
        self.tts = tts
        self.kj = collections.defaultdict(dict)
        with open(KANJIUM_ACCENTS, encoding="utf-8") as fh:
            for line in fh:
                p = line.rstrip("\n").split("\t")
                if len(p) == 3:
                    self.kj[p[0]][kata2hira(p[1])] = p[2]
        self.stats = collections.Counter()
        self.detail = {}

    def unidic(self, w):
        toks = self.tagger(w["lemma"])
        if len(toks) != 1:
            return None
        ft = toks[0].feature
        if not ft.aType or ft.aType == "*" or kata2hira(ft.kana or "") != kata2hira(w["kana"]):
            return None
        return int(ft.aType.split(",")[0])

    def ojt(self, w):
        njd = [n for n in self.tts.frontend(w["lemma"]) if n["pos"] != "記号"]
        if len(njd) != 1 or kata2hira(njd[0]["read"]) != kata2hira(w["kana"]):
            return None
        return int(njd[0]["acc"])

    def kanjium(self, w):
        k = kata2hira(w["kana"])
        for form in [w["lemma"]] + [f for f in w["_forms"] if f != w["lemma"]]:
            v = self.kj.get(form, {}).get(k)
            if v:
                try:
                    return int(v.split(",")[0])
                except ValueError:
                    return None
        return None

    def vote(self, w):
        src = {"unidic": self.unidic(w), "ojt": self.ojt(w), "kanjium": self.kanjium(w)}
        self.detail[w["id"]] = src
        vals = [v for v in src.values() if v is not None]
        if not vals:
            self.stats["no source"] += 1
            return None
        cnt = collections.Counter(vals)
        best, n = sorted(cnt.items(), key=lambda kv: (-kv[1], [src["unidic"], src["ojt"]].index(kv[0]) if kv[0] in (src["unidic"], src["ojt"]) else 2))[0]
        if n < 2:
            self.stats["no agreement"] += 1
            return None
        self.stats["agree %d" % n] += 1
        return {"n": best, "agree": n}
