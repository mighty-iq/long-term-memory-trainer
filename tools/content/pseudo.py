"""Placement pseudowords: hiragana strings that look like Japanese words but are not.

They are sampled from a character trigram model fitted to the word list's own native (hiragana) readings, so a
player with a feel for Japanese sound patterns cannot pick them out by form. The kept set is then matched to the
words the placement test shows (hiragana readings of 3–5 kana) in length and in how typical the model finds them
(nearest-neighbour matching within length and final-kana strata on three likelihoods — the generating trigram, an
add-half bigram and a sparse add-k trigram — the real words scored leave-one-out), so neither length nor
likelihood separates them. tests/unit/content-sents.test.js fits its own models on half of the words
and fails if they tell the two apart with an AUC above 0.65.

Checks (all must pass): a legal kana sequence (small ゃゅょ only after an i-row kana, っ only before k, s, t or p,
no ん or っ at the start, no ー, no name ending such as さん); not a JMdict headword or reading and not in wordfreq's Japanese list (either
script); not one edit from a taught word or any of its forms; no taught word, form or frequent word of three or
more kana inside it, and not itself inside one; not a word next to a particle (すもうへ, とひじょう); no rude
substring; no duplicates. A fixed seed gives the same list on every build with the same words."""
import bisect
import math
import random
from collections import Counter

from common import hira2kata, kata2hira

N = 160
SEED = 20261204
LENGTHS = (3, 4, 5)  # the placement test's range (src/engine/placement.js params.minLen/maxLen)
LAMBDA = (0.6, 0.3, 0.1)  # trigram, bigram, unigram weights
TOP_WF = 30000  # frequent wordfreq entries used for the "no word inside" check
I_ROW = set("きしちにひみりぎじぢびぴ")
SMALL_Y = set("ゃゅょ")
VOWELS = set("あいうえお")
GEMINATE = set("かきくけこさしすせそたちつてとぱぴぷぺぽ")  # native っ comes only before k, s, t, p
NAME_ENDS = ("さん", "ちゃん", "くん", "さま", "たち")  # would read as a name or a plural
RUDE = ["ちん", "まん", "うんこ", "くそ", "しね", "ばか", "あほ", "ぶす", "でぶ", "はげ", "きも", "うざ", "ころ", "おっぱ",
        "せっく", "えろ", "ぱい", "けつ", "しっこ", "へん"]
PARTICLES = set("へにをがはのとでもや")


def hira_only(s):
    return bool(s) and all("ぁ" <= c <= "ゖ" for c in s)


class Trigram:
    """Interpolated character trigram over hiragana readings, with ^ ^ … $ padding."""

    def __init__(self, corpus):
        self.c3, self.h2, self.c2, self.h1, self.c1 = Counter(), Counter(), Counter(), Counter(), Counter()
        self.n = 0
        for s in corpus:
            self.add(s, 1)
        self.alpha = sorted({c for s in corpus for c in s} | {"$"})
        self._dist = {}

    @staticmethod
    def grams(s):
        a = ["^", "^"] + list(s) + ["$"]
        return [(a[i - 2], a[i - 1], a[i]) for i in range(2, len(a))]

    def add(self, s, d):
        for x, y, z in self.grams(s):
            self.c3[(x, y, z)] += d
            self.h2[(x, y)] += d
            self.c2[(y, z)] += d
            self.h1[y] += d
            self.c1[z] += d
            self.n += d
        self._dist = {}

    def p(self, x, y, z):
        h2, h1 = self.h2[(x, y)], self.h1[y]
        p3 = self.c3[(x, y, z)] / h2 if h2 > 0 else 0.0
        p2 = self.c2[(y, z)] / h1 if h1 > 0 else 0.0
        return LAMBDA[0] * p3 + LAMBDA[1] * p2 + LAMBDA[2] * self.c1[z] / self.n + 1e-7

    def score(self, s):
        g = self.grams(s)
        return sum(math.log(self.p(*t)) for t in g) / len(g)

    def sample(self, rng, maxlen=6):
        x, y, out = "^", "^", []
        while len(out) <= maxlen:
            if (x, y) not in self._dist:
                w = [self.p(x, y, z) for z in self.alpha]
                tot, acc, cum = sum(w), 0.0, []
                for v in w:
                    acc += v / tot
                    cum.append(acc)
                self._dist[(x, y)] = cum
            cum = self._dist[(x, y)]
            z = self.alpha[min(bisect.bisect_left(cum, rng.random()), len(self.alpha) - 1)]
            if z == "$":
                return "".join(out)
            out.append(z)
            x, y = y, z
        return None


def legal(s):
    if not s or s[0] in "んっゃゅょ" or s[-1] == "っ" or s.endswith(NAME_ENDS):
        return False
    for i, c in enumerate(s):
        if c in "ぁぃぅぇぉゎゔゕゖー":
            return False
        if c in SMALL_Y and s[i - 1] not in I_ROW:
            return False
        if c == "っ" and s[i + 1] not in GEMINATE:
            return False
        if c == "ん" and s[i - 1:i] == "ん":
            return False
    return True


class Neighbours:
    """One-edit test against a set of strings in O(length): substitution, insertion and deletion."""

    def __init__(self, strings):
        self.real = set(strings)
        self.del_pos, self.del_any = set(), set()
        for r in self.real:
            for i in range(len(r)):
                d = r[:i] + r[i + 1:]
                self.del_pos.add((d, i))
                self.del_any.add(d)

    def near(self, s):
        if s in self.real or s in self.del_any:
            return True
        for i in range(len(s)):
            d = s[:i] + s[i + 1:]
            if (d, i) in self.del_pos or d in self.real:
                return True
        return False


class Bigram:
    """Add-half character bigram (the kind of model a reviewer would fit), mean log probability per transition."""

    def __init__(self, corpus, v=90):
        self.big, self.uni, self.v = Counter(), Counter(), v
        for s in corpus:
            self.add(s, 1)

    def add(self, s, d):
        a = ["^"] + list(s) + ["$"]
        for i in range(len(a) - 1):
            self.big[(a[i], a[i + 1])] += d
            self.uni[a[i]] += d

    def score(self, s):
        a = ["^"] + list(s) + ["$"]
        return sum(math.log((self.big[(a[i], a[i + 1])] + 0.5) / (self.uni[a[i]] + 0.5 * self.v))
                   for i in range(len(a) - 1)) / (len(a) - 1)


class AddK:
    """Add-k character trigram without backoff (sparse: unseen triples cost a lot), mean log probability."""

    def __init__(self, corpus, k=0.1):
        self.c, self.h, self.k = Counter(), Counter(), k
        self.alpha = len({c for s in corpus for c in s}) + 1
        for s in corpus:
            self.add(s, 1)

    def add(self, s, d):
        a = ["^", "^"] + list(s) + ["$"]
        for i in range(2, len(a)):
            self.c[(a[i - 2], a[i - 1], a[i])] += d
            self.h[(a[i - 2], a[i - 1])] += d

    def score(self, s):
        a = ["^", "^"] + list(s) + ["$"]
        return sum(math.log((self.c[(a[i - 2], a[i - 1], a[i])] + self.k) / (self.h[(a[i - 2], a[i - 1])] + self.k * self.alpha))
                   for i in range(2, len(a))) / (len(a) - 2)


def stratum(s):
    end = s[-1]
    cls = end if end in "いるんう" else ("u-row" if end in "くすつぬふむゆぐずづぶぷ" else "other")
    return (len(s), cls)


def stdev(xs):
    m = sum(xs) / len(xs)
    return max(1e-9, (sum((x - m) ** 2 for x in xs) / len(xs)) ** 0.5)


def auc(pos, neg):
    """P(score of a real word > score of a pseudoword), ties counted half."""
    neg = sorted(neg)
    tot = 0.0
    for x in pos:
        lo, hi = bisect.bisect_left(neg, x), bisect.bisect_right(neg, x)
        tot += lo + (hi - lo) / 2
    return tot / (len(pos) * len(neg))


def build(jd, wf_surface, words, kana_items, forms=None, log=None):
    log = log if log is not None else []
    native = [w["kana"] for w in words if not w.get("loan") and hira_only(w["kana"])]
    shown = [s for s in native if len(s) in LENGTHS]  # what the placement test shows
    taught = {kata2hira(w["kana"]) for w in words}
    for fs in (forms or {}).values():
        for f in fs.values():
            taught.add(kata2hira(f["kana"]))
    near = Neighbours(taught)
    kana_forms = {kata2hira(k) for k in jd.all_kana_forms()}
    top = sorted(((v, k) for k, v in wf_surface.items() if hira_only(k) and len(k) >= 3), reverse=True)[:TOP_WF]
    inside = {k for _, k in top} | {t for t in taught if len(t) >= 3}
    fragments = set()
    for t in taught:
        for i in range(len(t)):
            for j in range(i + 3, min(len(t), i + 6) + 1):
                if j - i < len(t):
                    fragments.add(t[i:j])

    def is_word(t):
        return t in kana_forms or jd.is_word(t) or jd.is_word(hira2kata(t)) or t in wf_surface or hira2kata(t) in wf_surface

    model = Trigram(native)
    rng = random.Random(SEED)
    cands, seen, tries = {L: [] for L in LENGTHS}, set(), 0
    while min(len(v) for v in cands.values()) < 6 * N and tries < 400000:
        tries += 1
        s = model.sample(rng)
        if s is None or len(s) not in LENGTHS or s in seen:
            continue
        seen.add(s)
        if not legal(s) or s in taught or near.near(s) or s in fragments or any(r in s for r in RUDE):
            continue
        if any(s[i:j] in inside for i in range(len(s)) for j in range(i + 3, len(s) + 1) if j - i < len(s)):
            continue
        if is_word(s):
            continue
        stems = []
        if s[-1] in PARTICLES:
            stems.append(s[:-1])
        if s[0] in PARTICLES:
            stems.append(s[1:])
        if any(len(t) >= 2 and is_word(t) for t in stems):
            continue
        cands[len(s)].append((model.score(s), s))

    # Match the real words the placement shows, stratum by stratum (length × final kana), by nearest neighbours on two
    # likelihoods: the trigram above and an add-half bigram, the real words scored leave-one-out.
    bi, sp = Bigram(native), AddK(native)
    real = []
    for s in shown:
        for m in (model, bi, sp):
            m.add(s, -1)
        real.append((stratum(s), model.score(s), bi.score(s), s, sp.score(s)))
        for m in (model, bi, sp):
            m.add(s, 1)
    model._dist = {}
    pool = {}
    for L in LENGTHS:
        for _, s in cands[L]:
            pool.setdefault(stratum(s), []).append([model.score(s), bi.score(s), s, False, sp.score(s)])
    sd_t = stdev([r[1] for r in real])
    sd_b = stdev([r[2] for r in real])
    sd_s = stdev([r[4] for r in real])
    rng3 = random.Random(SEED + 2)
    by_stratum = {}
    for r in real:
        by_stratum.setdefault(r[0], []).append(r)
    out = []
    for key in sorted(by_stratum):
        rs = by_stratum[key]
        want = round(N * len(rs) / len(real))
        targets = rng3.sample(rs, min(want, len(rs)))
        cs = pool.get(key) or pool.get((key[0], "other"), [])
        for _, t, b, _, q in targets:
            best, bd = None, None
            for c in cs:
                if c[3]:
                    continue
                d = ((c[0] - t) / sd_t) ** 2 + ((c[1] - b) / sd_b) ** 2 + ((c[4] - q) / sd_s) ** 2
                if bd is None or d < bd:
                    best, bd = c, d
            if best is not None:
                best[3] = True
                out.append(best[2])
    rest = [c for cs in pool.values() for c in cs if not c[3]]
    while len(out) < N and rest:  # rounding per stratum: top up against random real words
        _, t, b, _, q = real[rng3.randrange(len(real))]
        c = min(rest, key=lambda c: ((c[0] - t) / sd_t) ** 2 + ((c[1] - b) / sd_b) ** 2 + ((c[4] - q) / sd_s) ** 2)
        rest.remove(c)
        out.append(c[2])
    random.Random(SEED + 1).shuffle(out)
    a_tri = auc([r[1] for r in real], [model.score(s) for s in out])
    a_bi = auc([r[2] for r in real], [bi.score(s) for s in out])
    a_sp = auc([r[4] for r in real], [sp.score(s) for s in out])
    log.append("pseudowords: %d from %d samples (candidates by length 3/4/5: %s); lengths %s; AUC real > pseudo: "
               "trigram %.3f, bigram %.3f, sparse trigram %.3f (real words left out of their own model)" % (
                   len(out), tries, "/".join(str(len(cands[L])) for L in LENGTHS),
                   dict(sorted(Counter(len(s) for s in out).items())), a_tri, a_bi, a_sp))
    return out
