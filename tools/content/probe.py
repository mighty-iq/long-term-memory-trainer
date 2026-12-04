"""Held-out probe words (data/probe.tsv → M.content.probeWords, CONTRACTS-2 §8; V4's near-transfer probe).

Checks: each word is a JMdict headword with that reading; its frequency rank lies beyond RANK_MIN; it is not a
training word (same written form or same kana), nor written inside any sentence, story line, Ear member or sign
(build_check, run after everything else is built). Sets 1–12 are dealt from each category in turn (sorted by
mora count, then rank), so every set has the same mix of categories and a similar spread of lengths."""
import os

from common import DATA, BuildError, kata2hira, morae, read_tsv

RANK_MIN = 2000
SETS = 12


def build(jd, ranks, wf_surface, words, accents, log):
    import words as words_mod
    rows = []
    for n, c in read_tsv(os.path.join(DATA, "probe.tsv"), 4):
        cat, jp, kana, gloss = c[:4]
        es = jd.find(jp, kana)
        if not es:
            raise BuildError("probe.tsv line %d: %s (%s) not in JMdict" % (n, jp, kana))
        forms = [jp] + es[0]["kanji"] + es[0]["kana"]
        from common import hira2kata
        rk = ranks.get(forms, hira2kata(kata2hira(kana)))
        rank = rk["rank"] if rk else words_mod.surface_rank(forms, ranks, wf_surface)
        if rank is None:
            rank = len(ranks.rows) + 1
        if rank < RANK_MIN:
            raise BuildError("probe.tsv line %d: %s has rank %d (< %d)" % (n, jp, rank, RANK_MIN))
        v = accents.vote({"id": "p:" + jp, "lemma": jp, "kana": kana, "_forms": forms})
        rows.append({"cat": cat, "jp": jp, "kana": kata2hira(kana), "gloss": gloss, "rank": rank,
                     "_acc": v["n"] if v else None, "_tts": jp})
    train_w = {w["lemma"] for w in words}
    train_k = {kata2hira(w["kana"]) for w in words}
    for r in rows:
        if r["jp"] in train_w or r["kana"] in train_k:
            raise BuildError("probe word %s (%s) is also a training word or sounds like one" % (r["jp"], r["kana"]))
    if len({r["jp"] for r in rows}) != len(rows) or len({r["kana"] for r in rows}) != len(rows):
        raise BuildError("probe.tsv: duplicate written form or kana")
    cats = []
    for r in rows:
        if r["cat"] not in cats:
            cats.append(r["cat"])
    sets = {s: [] for s in range(1, SETS + 1)}
    k = 0
    for cat in cats:
        members = sorted([r for r in rows if r["cat"] == cat], key=lambda r: (morae(r["kana"]), r["rank"], r["jp"]))
        for r in members:
            rnd, pos = divmod(k, SETS)
            r["set"] = (pos if rnd % 2 == 0 else SETS - 1 - pos) + 1  # serpentine deal across the twelve sets
            sets[r["set"]].append(r)
            k += 1
    balance(rows)
    sets = {s: [r for r in rows if r["set"] == s] for s in range(1, SETS + 1)}
    out = []
    for s in range(1, SETS + 1):
        for r in sets[s]:
            pid = "p:%03d" % (len(out) + 1)
            out.append({"id": pid, "jp": r["jp"], "kana": r["kana"], "gloss": r["gloss"], "audio": pid, "set": s,
                        "cat": r["cat"], "rank": r["rank"], "_acc": r["_acc"], "_tts": r["_tts"]})
    sizes = sorted({len(v) for v in sets.values()})
    log.append("probe words: %d in %d sets (sizes %s), ranks %d–%d" % (
        len(out), SETS, sizes, min(r["rank"] for r in out), max(r["rank"] for r in out)))
    return out


def balance(rows):
    """Swap words of the same category between sets while that brings every set's mean mora count and mean
    log-rank closer to the overall means (deterministic; alternate forms of equal difficulty)."""
    import math
    for r in rows:
        r["_m"], r["_lr"] = morae(r["kana"]), math.log(r["rank"])
    gm = sum(r["_m"] for r in rows) / len(rows)
    gl = sum(r["_lr"] for r in rows) / len(rows)

    def cost():
        c = 0.0
        for s in range(1, SETS + 1):
            ms = [r for r in rows if r["set"] == s]
            c += (sum(r["_m"] for r in ms) / len(ms) - gm) ** 2 + 0.5 * (sum(r["_lr"] for r in ms) / len(ms) - gl) ** 2
        return c
    best = cost()
    improved = True
    while improved:
        improved = False
        for i, a in enumerate(rows):
            for b in rows[i + 1:]:
                if a["cat"] != b["cat"] or a["set"] == b["set"]:
                    continue
                a["set"], b["set"] = b["set"], a["set"]
                c = cost()
                if c < best - 1e-12:
                    best, improved = c, True
                else:
                    a["set"], b["set"] = b["set"], a["set"]


def build_check(probe, texts):
    """texts: every Japanese string shipped elsewhere (sentences, story lines, Ear members, signs, forms)."""
    bad = []
    for p in probe:
        for t in texts:
            if p["jp"] in t:
                bad.append("%s in %s" % (p["jp"], t))
                break
    if bad:
        raise BuildError("held-out probe words used elsewhere: " + "; ".join(bad[:20]))
