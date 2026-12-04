"""Authored sentences: data/sents.tsv (half 1: two per word for words 1–250), data/sents-gx.tsv (grammar
examples: no target, band-1 words, any grammar stage) and data/sents-b2.tsv … sents-b6.tsv (one anchor per new
word). Every row goes through textcheck.TextChecker; ids are given in file order (s:00001 …), so the half-1
ids never move. Columns: target (lemma, lemma:kana, or '-' for none) | place | who | Japanese | English | flags."""
import os

from common import DATA, BuildError, nfc, read_tsv

FILES = ["sents.tsv", "sents-gx.tsv"] + ["sents-b%d.tsv" % b for b in range(2, 7)]
STAGE_BY_BAND = {1: 2, 2: 3, 3: 4, 4: 5, 5: 5, 6: 5}  # highest grammar stage a band's anchor sentences may use
MAX_CHARS = 20  # half 1 aim; later bands may run to MAX_CHARS_LATER
MAX_CHARS_LATER = 26
HALF1 = 250


def load_rows():
    rows = []
    for f in FILES:
        p = os.path.join(DATA, f)
        if not os.path.exists(p):
            continue
        for n, cols in read_tsv(p, 6):
            target, place, who, jp, en, flags = cols[:6]
            if not (target and place and who and jp and en):
                raise BuildError("%s line %d: five columns are required" % (f, n))
            rows.append({"file": f, "line": n, "target": target, "place": place, "who": who, "jp": nfc(jp),
                         "en": en.strip(), "flags": set(x for x in flags.split(",") if x)})
    return rows


class Sentences:
    def __init__(self, words, checker, places, people):
        self.words = words
        self.ck = checker
        self.idx = {w["id"]: i for i, w in enumerate(words)}
        self.by_key = {}
        for w in words:
            self.by_key.setdefault(w["lemma"], []).append(w)
            self.by_key[w["lemma"] + ":" + w["kana"]] = [w]
        self.places = {p["id"] for p in places}
        self.people_ids = {p["id"] for p in people}
        self.band1_end = max(i for i, w in enumerate(words) if w["band"] == 1)

    def build(self, flags_out):
        rows = load_rows()
        sents, errors, per_word = [], [], {}
        for n, row in enumerate(rows, 1):
            sid = "s:%05d" % n
            target = None
            if row["target"] != "-":
                key = row["target"]
                if key not in self.by_key or len(self.by_key[key]) != 1:
                    errors.append("%s line %d: unknown or ambiguous target %s" % (row["file"], row["line"], key))
                    continue
                target = self.by_key[key][0]
            try:
                s = self.one(row, target, sid, flags_out)
            except BuildError as e:
                errors.append("%s line %d (%s): %s" % (row["file"], row["line"], row["jp"], e))
                continue
            sents.append(s)
            if target is not None:
                per_word.setdefault(target["id"], []).append(s)
        for w in self.words:
            ss = per_word.get(w["id"], [])
            w["sents"] = [s["id"] for s in ss]
            need = 2 if self.idx[w["id"]] < HALF1 else 1
            if len(ss) < need:
                errors.append("%s %s: %d sentence(s), need %d" % (w["id"], w["lemma"], len(ss), need))
            if need == 2 and len(ss) >= 2 and (ss[0]["place"] == ss[1]["place"] or ss[0]["who"] == ss[1]["who"]):
                errors.append("%s %s: the alternate context must differ in place and person" % (w["id"], w["lemma"]))
        return sents, errors

    def one(self, row, target, sid, flags_out):
        text = row["jp"]
        if row["place"] not in self.places:
            raise BuildError("unknown place " + row["place"])
        if row["who"] not in self.people_ids:
            raise BuildError("unknown person " + row["who"])
        if target is None:
            max_idx, max_stage = self.band1_end, 5
        else:
            max_idx, max_stage = self.idx[target["id"]], STAGE_BY_BAND[target["band"]]
        r = self.ck.check(text, max_idx, max_stage, target)
        if r["note"]:
            flags_out.setdefault("tts", []).append("%s %s: %s" % (sid, text, r["note"]))
        nchars = sum(1 for c in text if c not in "。、？！「」")
        limit = MAX_CHARS if (target is not None and target["band"] == 1) else MAX_CHARS_LATER
        if nchars > limit:
            raise BuildError("%d characters (limit %d)" % (nchars, limit))
        for f in row["flags"]:
            flags_out.setdefault(f, []).append("%s %s — %s" % (sid, text, row["en"]))
        return {"id": sid, "parts": r["parts"], "en": row["en"], "words": r["words"],
                "target": target["id"] if target else None, "place": row["place"], "who": row["who"],
                "level": r["level"], "audio": sid, "_tts": r["tts"], "_reading": r["reading"], "_grammar": r["grammar"]}


def grammar_examples(points, sents, lines, per_point=12):
    """examples per grammar point: sentence and story-line ids whose parts carry the tag; short, early and varied
    ones first (the first example is the one a lesson shows)."""
    by = {p["id"]: [] for p in points}
    for rec in list(sents) + list(lines):
        for g in rec.get("_grammar", []):
            by[g].append(rec)
    for p in points:
        cands = by[p["id"]]
        cands.sort(key=lambda r: (r["level"], len(r["_reading"]), r["id"]))
        chosen, seen_words = [], set()
        for r in cands:  # first pass: new words each time
            if set(r["words"]) & seen_words and len(cands) > per_point:
                continue
            chosen.append(r["id"])
            seen_words |= set(r["words"])
            if len(chosen) >= per_point:
                break
        for r in cands:
            if len(chosen) >= per_point:
                break
            if r["id"] not in chosen:
                chosen.append(r["id"])
        p["examples"] = chosen
