"""Ear minimal pairs (data/ear.tsv → M.content.ear, CONTRACTS-2 §8).

Checks per pair: both members are real words (a JMdict headword, or a regular form of a JMdict verb such as
来て, 買った); the kana differ exactly by the pair's contrast (vowel length, っ, ん; pitch pairs share their kana);
members in the word list link to it (w); every member has its own clip (ea:NN:a/b, rendered like a word clip). Pitch pairs are kept only when (1) two of the three
accent sources agree on each member's accent, (2) the two accents give different pitch patterns on the word alone
(odaka and heiban sound the same without a particle), and (3) the rendered clips rise and fall where the
patterns say, measured on the decoded audio (F0 by autocorrelation; see pair_ok)."""
import os

import numpy as np

from common import DATA, BuildError, kata2hira, morae, read_tsv
from conj import verb_class, word_forms

TYPES = ("long", "sokuon", "n", "pitch")
E_ROW, O_ROW = set("えけせてねへめれげぜでべぺ"), set("おこそとのほもよろごぞどぼぽょ")


def shorten(k):
    """Kana with every long vowel shortened (ー, a repeated vowel, おう, えい)."""
    from common import VOWEL_OF, VOWEL_KANA
    s, out = kata2hira(k), []
    for ch in s:
        if out:
            v = VOWEL_OF.get(out[-1])
            if ch == "ー" or (v and VOWEL_KANA.get(v) == ch) or (ch == "う" and out[-1] in O_ROW) or \
                    (ch == "い" and out[-1] in E_ROW):
                continue
        out.append(ch)
    return "".join(out)


def contrast_ok(t, a, b):
    a, b = kata2hira(a), kata2hira(b)
    if t == "pitch":
        return a == b
    if a == b:
        return False
    if t == "long":
        return shorten(a) == shorten(b)
    if t == "sokuon":
        return a.replace("っ", "") == b.replace("っ", "")
    return a.replace("ん", "") == b.replace("ん", "")


def pattern(n, acc):
    """Tokyo pitch of a word said alone: H/L per mora."""
    if acc == 1:
        return "H" + "L" * (n - 1)
    if acc == 0 or acc >= n:
        return "L" + "H" * (n - 1)
    return "L" + "H" * (acc - 1) + "L" * (n - acc)


def f0_track(y, sr):
    """F0 (Hz) per 10 ms frame by normalised autocorrelation, 0 where unvoiced."""
    hop, win = int(sr * 0.01), int(sr * 0.04)
    lo, hi = int(sr / 500), int(sr / 110)
    out = []
    e_max = max(1e-9, max(float(np.sqrt(np.mean(y[i:i + win] ** 2))) for i in range(0, max(1, len(y) - win), hop)))
    for i in range(0, max(1, len(y) - win), hop):
        x = y[i:i + win].astype(np.float64)
        x = x - x.mean()
        e = float(np.sqrt(np.mean(x ** 2)))
        if e < e_max * 0.05:
            out.append(0.0)
            continue
        ac = np.correlate(x, x, mode="full")[win - 1:]
        ac = ac / (ac[0] + 1e-12)
        lag = lo + int(np.argmax(ac[lo:hi]))
        out.append(sr / lag if ac[lag] > 0.5 else 0.0)
    return np.array(out)


def shape(y, sr):
    """(rise, fall) in semitones: maximum F0 above the first 15 % of the voiced frames, and above the last 15 %.
    Synthesised accents peak late (the fall of 雨 starts in its second mora), so whole-word shapes are compared
    rather than mora slices."""
    f = f0_track(y, sr)
    v = f[f > 0]
    if len(v) < 8:
        return None
    st = 12 * np.log2(v / 100.0)
    k = max(2, int(len(st) * 0.15))
    mx = float(np.max(st))
    return mx - float(np.median(st[:k])), mx - float(np.median(st[-k:]))


def pair_ok(pa, pb, sa, sb):
    """Pitch pair check on rendered clips: the member whose pattern ends low must fall ≥ 3 st at its end and
    ≥ 2.5 st more than the member that ends high; a member that starts low must rise ≥ 2 st from its start."""
    if sa is None or sb is None:
        return False, "too little voicing"
    if pa[-1] == pb[-1]:
        return False, "both patterns end %s" % pa[-1]
    (lo_p, lo_s), (hi_p, hi_s) = ((pa, sa), (pb, sb)) if pa[-1] == "L" else ((pb, sb), (pa, sa))
    if lo_s[1] < 3.0 or lo_s[1] < hi_s[1] + 2.5:
        return False, "end fall %.1f vs %.1f st" % (lo_s[1], hi_s[1])
    for p, s_ in ((pa, sa), (pb, sb)):
        if p[0] == "L" and s_[0] < 2.0:
            return False, "rise %.1f st on %s" % (s_[0], p)
    return True, "falls %.1f / %.1f st, rises %.1f / %.1f st" % (sa[1], sb[1], sa[0], sb[0])


class Ear:
    def __init__(self, jd, an, words, accents):
        self.jd, self.an, self.acc = jd, an, accents
        self.by = {(w["lemma"], kata2hira(w["kana"])): w for w in words}
        self.by_kana_lemma = {}
        for w in words:
            self.by_kana_lemma.setdefault(w["lemma"], w)

    def member(self, jp, kana, en, where):
        w = self.by.get((jp, kata2hira(kana)))
        m = {"jp": jp, "kana": kana, "en": en}
        es = self.jd.find(jp, kana)
        if w:  # linked, but the pair keeps its own clips (the Ear pack never changes as the word list grows)
            m["w"] = w["id"]
            m["_acc"] = w["accent"]["n"] if w["accent"] else None
            m["_band"] = w["band"]
        elif es:
            fake = {"id": "ear:" + jp, "lemma": jp, "kana": kana, "_forms": [jp] + es[0]["kanji"] + es[0]["kana"]}
            v = self.acc.vote(fake)
            m["_acc"] = v["n"] if v else None
            m["_band"] = 1
            m["_common"] = es[0]["common"]
        else:  # a regular form of a JMdict verb (来て, 買った, いた)
            t = list(self.an.fugashi(jp))[0].feature
            lemma = (t.lemma or "").split("-")[0]
            ok = False
            for e in self.jd.find(lemma) if lemma else []:
                vc = verb_class([p for s in e["senses"][:1] for p in s["pos"]])
                if not vc:
                    continue
                k0 = kata2hira(t.lForm or "")
                fs = word_forms({"pos": "verb", "lemma": lemma, "kana": k0}, e["senses"][0]["pos"], extra=True)
                if any(f[0] == jp and kata2hira(f[1]) == kata2hira(kana) for f in fs.values()):
                    ok = True
                    break
            if not ok:
                raise BuildError("ear.tsv %s: %s (%s) is neither a JMdict word nor a regular verb form" % (where, jp, kana))
            m["_acc"] = None
            m["_band"] = 1
        m["_tts"] = jp
        return m

    def build(self, log):
        out, dropped = [], []
        for n, c in read_tsv(os.path.join(DATA, "ear.tsv"), 7):
            t = c[0]
            if t not in TYPES:
                raise BuildError("ear.tsv line %d: type %s" % (n, t))
            a = self.member(c[1], c[2], c[3], "line %d" % n)
            b = self.member(c[4], c[5], c[6], "line %d" % n)
            if not contrast_ok(t, a["kana"], b["kana"]):
                raise BuildError("ear.tsv line %d: %s / %s is not a %s pair" % (n, a["kana"], b["kana"], t))
            if t == "pitch":
                nm = morae(kata2hira(a["kana"]))
                if a["_acc"] is None or b["_acc"] is None:
                    dropped.append("%s/%s: accent not agreed (%s, %s)" % (a["jp"], b["jp"], a["_acc"], b["_acc"]))
                    continue
                if nm < 2 or pattern(nm, a["_acc"]) == pattern(nm, b["_acc"]):
                    dropped.append("%s/%s: same pitch alone (%s, %s)" % (a["jp"], b["jp"], a["_acc"], b["_acc"]))
                    continue
            pid = "ea:%02d" % (len(out) + 1)
            for m, s in ((a, "a"), (b, "b")):
                if "audio" not in m:
                    m["audio"] = "%s:%s" % (pid, s)
            out.append({"id": pid, "type": t, "a": a, "b": b, "band": max(a["_band"], b["_band"]), "_line": n})
        log.append("ear: %d pairs before the audio check; dropped %d: %s" % (len(out), len(dropped), "; ".join(dropped)))
        return out


def verify_pitch(pairs, render, decode, sr, log):
    """Keep pitch pairs whose rendered clips differ as their patterns say; renumber ids and non-word audio keys."""
    keep, notes = [], []
    for p in pairs:
        if p["type"] != "pitch":
            keep.append(p)
            continue
        pats, shapes = [], []
        for m in (p["a"], p["b"]):
            nm = morae(kata2hira(m["kana"]))
            pats.append(pattern(nm, m["_acc"]))
            shapes.append(shape(decode(render(m)), sr))
        ok, msg = pair_ok(pats[0], pats[1], shapes[0], shapes[1])
        if ok:
            keep.append(p)
        notes.append("%s %s %s/%s %s/%s: %s" % ("kept" if ok else "dropped", p["a"]["kana"], p["a"]["jp"],
                                                  p["b"]["jp"], pats[0], pats[1], msg))
    for i, p in enumerate(keep, 1):
        old = p["id"]
        p["id"] = "ea:%02d" % i
        for m in (p["a"], p["b"]):
            if m["audio"].startswith(old + ":"):
                m["audio"] = p["id"] + m["audio"][len(old):]
    log.append("ear pitch check: " + " | ".join(notes))
    return keep
