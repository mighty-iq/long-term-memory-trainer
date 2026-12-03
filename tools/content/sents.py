"""Authored sentences (data/sents.tsv): segmentation into taught words, vocabulary and grammar gates
(fugashi and SudachiPy), readings from the word list (JMdict) plus the hand-checked context list
(data/readings.tsv), and the parts with furigana and word links (CONTRACTS §2)."""
import os
import re

from common import DATA, BuildError, has_kanji, kata2hira, nfc, read_tsv
from forms import align, surface_forms

PLACES_OK = None  # filled by build()
NUMERALS = set("一二三四五六七八九十百千万")
PARTICLES = {"は", "が", "を", "に", "で", "へ", "と", "から", "まで", "の", "も", "か", "ね", "よ", "や"}
STAGE2_PARTICLES = {"を", "に", "で", "へ", "と", "から", "まで", "が"}
PUNCT = set("。、？！「」")
MAX_CHARS = 20  # aim, not a hard limit (warning)


def norm_lemma(l):
    return re.sub(r"-.*$", "", l or "")


def load_rows():
    rows = []
    for n, cols in read_tsv(os.path.join(DATA, "sents.tsv"), 6):
        target, place, who, jp, en, flags = cols[:6]
        if not (target and place and who and jp and en):
            raise BuildError("sents.tsv line %d: five columns are required" % n)
        rows.append({"line": n, "target": target, "place": place, "who": who, "jp": nfc(jp), "en": en.strip(),
                     "flags": set(f for f in flags.split(",") if f)})
    return rows


def load_readings():
    """Context readings: consecutive word surfaces → their readings (numbers with counters, etc.)."""
    out = []
    p = os.path.join(DATA, "readings.tsv")
    for n, cols in read_tsv(p, 3):
        surf, rd = cols[0].split("|"), cols[1].split("|")
        if len(surf) != len(rd):
            raise BuildError("readings.tsv line %d: parts differ" % n)
        out.append((surf, rd, cols[2]))
    return sorted(out, key=lambda e: -len(e[0]))


class Sentences:
    def __init__(self, words, jm_entries, people, places, analysers, tts):
        self.words = words
        self.idx = {w["id"]: i for i, w in enumerate(words)}
        self.by_key = {}
        for w in words:
            self.by_key.setdefault(w["lemma"], []).append(w)
            self.by_key[w["lemma"] + ":" + w["kana"]] = [w]
        self.people = {p["jp"]: p for p in people}
        self.people_ids = {p["id"] for p in people}
        self.places = {p["id"] for p in places}
        self.an = analysers
        self.tts = tts
        self.readings = load_readings()
        self.cands = []  # (surface, reading, word)
        self.formset = {}
        for w in words:
            e = jm_entries[w["id"]]
            for surf, rd in surface_forms(w, [p for s in e["senses"][:1] for p in s["pos"]]):
                self.cands.append((surf, rd, w))
            fs = {w["lemma"], w["kana"]} | set(e["kanji"]) | set(e["kana"])
            iso = self.an.fu(w["lemma"] if w["pos"] != "verb" else self.cands[-1][0])
            if iso:
                fs.add(norm_lemma(iso[0][5]))
            self.formset[w["id"]] = fs
        self.cands.sort(key=lambda c: -len(c[0]))
        self.single = {w["lemma"] for w in words if len(w["lemma"]) == 1}
        self.all_surfaces = {c[0] for c in self.cands}
        self.log = []

    # ------------------------------------------------------------ segmentation
    def tokens(self, text):
        out = []
        for t in self.an.fu(text):
            s, e, surf = t[0], t[1], t[2]
            if len(surf) > 1 and surf not in self.all_surfaces and all(c in self.single for c in surf):
                # 三百 → 三 + 百, 一時 → 一 + 時, 何色 → 何 + 色: compounds of one-character taught words
                for k, c in enumerate(surf):
                    out.append((s + k, s + k + 1, c, "名詞", "数詞", c, ""))
            else:
                out.append(t)
        return out

    def segment(self, text, toks):
        starts = {t[0] for t in toks}
        ends = {t[1] for t in toks}
        tok_at = {t[0]: t for t in toks}
        spans, i = [], 0
        while i < len(text):
            if i not in starts:
                raise BuildError("token boundary lost at %d in %s" % (i, text))
            best = None
            for name, p in self.people.items():
                if text.startswith(name, i) and (i + len(name)) in ends:
                    best = ("name", i, i + len(name), p)
                    break
            for surf, rd, w in self.cands:
                if best and len(surf) <= best[2] - best[1]:
                    break
                if not text.startswith(surf, i) or (i + len(surf)) not in ends:
                    continue
                first = tok_at[i]
                if first[3] in ("助詞", "助動詞", "補助記号"):
                    continue
                if not has_kanji(w["lemma"]) and norm_lemma(first[5]) not in self.formset[w["id"]] \
                        and first[2] not in self.formset[w["id"]]:
                    continue  # a kana word must be the same word to the analyser (はい ≠ は + い)
                best = ("word", i, i + len(surf), (surf, rd, w))
                break
            if best:
                spans.append(best)
                i = best[2]
            else:
                t = tok_at[i]
                spans.append(("free", t[0], t[1], t))
                i = t[1]
        return spans

    # ------------------------------------------------------------ gates
    def gate(self, row, text, spans, target, toks):
        errs = []
        ti = self.idx[target["id"]]
        found_target = False
        prev = None
        for k, sp in enumerate(spans):
            kind = sp[0]
            if kind == "word":
                w = sp[3][2]
                if self.idx[w["id"]] > ti:
                    errs.append("uses %s (%s), taught after the target" % (w["lemma"], w["id"]))
                if w is target:
                    found_target = True
            elif kind == "free":
                t = sp[3]
                surf, pos1, lemma = t[2], t[3], norm_lemma(t[5])
                ok = False
                if pos1 == "補助記号" and surf in PUNCT:
                    ok = True
                elif pos1 == "助詞" and surf in PARTICLES:
                    ok = True
                elif pos1 == "助動詞" and lemma == "です":
                    ok = True
                elif pos1 == "助動詞" and lemma == "た" and prev and prev[0] == "free" and prev[3][2] == "でし":
                    ok = True
                elif pos1 == "助動詞" and surf == "じゃ" and k + 1 < len(spans) and spans[k + 1][0] == "free" \
                        and spans[k + 1][3][2] == "ない":
                    ok = True
                elif surf == "ない" and prev and prev[0] == "free" and prev[3][2] == "じゃ":
                    ok = True
                elif pos1 == "助動詞" and surf == "な" and prev and prev[0] == "word" and prev[3][2]["pos"] == "na-adj":
                    ok = True
                if not ok:
                    errs.append("token %s (%s, %s) is neither a taught word nor stage 1–2 grammar" % (surf, pos1, lemma))
            prev = sp
        if not found_target:
            errs.append("target %s not found" % target["lemma"])
        # SudachiPy: every content token must be covered by word or name spans (or be じゃない's ない)
        covered = set()
        for sp in spans:
            if sp[0] in ("word", "name"):
                covered |= set(range(sp[1], sp[2]))
        for (s, e, surf, pos1, dform, rd, oov) in self.an.su(text):
            if pos1 not in ("名詞", "動詞", "形容詞", "形状詞", "副詞", "連体詞", "代名詞", "感動詞", "接続詞",
                            "接頭辞", "接尾辞"):
                if oov:
                    errs.append("SudachiPy: unknown token %s" % surf)
                continue
            if surf == "ない" and text[max(0, s - 2):s] == "じゃ":
                continue
            if not set(range(s, e)) <= covered:
                errs.append("SudachiPy: content token %s (%s) is not a taught word" % (surf, dform))
            elif oov and not all(c in NUMERALS for c in surf):
                errs.append("SudachiPy: unknown token %s" % surf)
        return errs

    # ------------------------------------------------------------ readings and parts
    def resolve_readings(self, text, spans):
        """Reading of each word span: form reading, then context overrides, then the 何 rule."""
        rd = {}
        wsp = [k for k, sp in enumerate(spans) if sp[0] == "word"]
        for k in wsp:
            rd[k] = spans[k][3][1]
        for k in range(len(spans)):
            for surf_seq, rd_seq, _ in self.readings:
                ks = list(range(k, k + len(surf_seq)))
                if ks[-1] >= len(spans):
                    continue
                if all(spans[j][0] == "word" and spans[j][3][0] == s for j, s in zip(ks, surf_seq)) and \
                        all(spans[a][2] == spans[b][1] for a, b in zip(ks, ks[1:])):
                    for j, r in zip(ks, rd_seq):
                        rd[j] = r
        for k in wsp:
            if spans[k][3][0] == "何":
                nxt = text[spans[k][2]:spans[k][2] + 1]
                counter = k + 1 < len(spans) and spans[k + 1][0] == "word" and spans[k + 1][3][2]["pos"] == "counter"
                rd[k] = "なん" if (nxt and nxt in "でのと") or counter else "なに"
        return rd

    def parts(self, spans, rd):
        out = []
        for k, sp in enumerate(spans):
            if sp[0] == "word":
                surf, _, w = sp[3]
                for run, r in align(surf, rd[k]):
                    p = {"t": run, "w": w["id"]}
                    if r is not None:
                        p["r"] = r
                    out.append(p)
            elif sp[0] == "name":
                out.append({"t": sp[3]["jp"]})
            else:
                out.append({"t": sp[3][2]})
        return out

    @staticmethod
    def reading_of(parts):
        return "".join(kata2hira(p.get("r", p["t"])) for p in parts if p["t"] not in PUNCT)

    # ------------------------------------------------------------ TTS
    def tts_check(self, text, spans, parts, rd):
        """Return (tts_text, note). The TTS front end must read exactly the intended kana; words it misreads
        are given to it in kana instead, and that rescue is logged."""
        want = self.reading_of(parts)
        got = self.tts.reading(self.tts.frontend(text))
        if got == want:
            return text, None
        # rescue: write misread kanji words in kana for the synthesiser only. Each word span is compared with
        # the front-end nodes that fall inside it (by character offset); a span cut by a node is compared with
        # the front end's reading of the span alone.
        njd = self.tts.frontend(text)
        offs, pos = [], 0
        for nd in njd:
            st = text.find(nd["string"], pos) if nd["string"] else pos
            if st < 0:
                st = pos
            offs.append((st, st + len(nd["string"]), nd))
            pos = st + len(nd["string"])
        fixed, kana_words = "", []
        for k, sp in enumerate(spans):
            seg = text[sp[1]:sp[2]]
            if sp[0] == "word" and has_kanji(seg):
                inside = [nd for (a, b, nd) in offs if sp[1] <= a and b <= sp[2] and b > a]
                cut = any(a < sp[1] < b or a < sp[2] < b for (a, b, nd) in offs)
                r = self.tts.reading(inside) if inside and not cut else self.tts.reading(self.tts.frontend(seg))
                if r != kata2hira(rd[k]):
                    seg = kata2hira(rd[k])
                    kana_words.append(sp[3][0])
            fixed += seg
        got2 = self.tts.reading(self.tts.frontend(fixed))
        if got2 == want and kana_words:
            return fixed, "TTS misread %s (got %s); synthesised from %s" % ("、".join(kana_words), got, fixed)
        raise BuildError("TTS reading %s does not match %s" % (got, want))

    # ------------------------------------------------------------ main
    def build(self, flags_out):
        rows = load_rows()
        per_word = {}
        for row in rows:
            key = row["target"]
            if key not in self.by_key or len(self.by_key[key]) != 1:
                raise BuildError("sents.tsv line %d: unknown or ambiguous target %s" % (row["line"], key))
            per_word.setdefault(self.by_key[key][0]["id"], []).append(row)
        sents, errors = [], []
        n = 0
        for w in self.words:
            rows_w = per_word.get(w["id"], [])
            if len(rows_w) < 2:
                errors.append("%s %s: %d sentence(s), need 2" % (w["id"], w["lemma"], len(rows_w)))
            if len(rows_w) >= 2 and (rows_w[0]["place"] == rows_w[1]["place"] or rows_w[0]["who"] == rows_w[1]["who"]):
                errors.append("%s %s: the alternate context must differ in place and person" % (w["id"], w["lemma"]))
            for row in rows_w:
                n += 1
                sid = "s:%05d" % n
                try:
                    s = self.one(row, w, sid, flags_out)
                    sents.append(s)
                    w["sents"].append(sid)
                except BuildError as e:
                    errors.append("sents.tsv line %d (%s): %s" % (row["line"], row["jp"], e))
        extra = set(per_word) - {w["id"] for w in self.words}
        if extra:
            errors.append("sentences for unknown words: %s" % sorted(extra))
        return sents, errors

    def one(self, row, target, sid, flags_out):
        text = row["jp"]
        if row["place"] not in self.places:
            raise BuildError("unknown place " + row["place"])
        if row["who"] not in self.people_ids:
            raise BuildError("unknown person " + row["who"])
        toks = self.tokens(text)
        spans = self.segment(text, toks)
        errs = self.gate(row, text, spans, target, toks)
        if errs:
            raise BuildError("; ".join(errs))
        rd = self.resolve_readings(text, spans)
        parts = self.parts(spans, rd)
        if "".join(p["t"] for p in parts) != text:
            raise BuildError("parts do not rebuild the sentence")
        # analyser cross-check of readings (warnings only: JMdict + the context list decide)
        for k, sp in enumerate(spans):
            if sp[0] != "word":
                continue
            fu = "".join(kata2hira(t[6]) for t in toks if sp[1] <= t[0] and t[1] <= sp[2])
            if fu and fu != kata2hira(rd[k]) and has_kanji(sp[3][0]):
                self.log.append("%s: UniDic reads %s as %s; kept %s" % (sid, sp[3][0], fu, rd[k]))
        tts_text, note = self.tts_check(text, spans, parts, rd)
        if note:
            flags_out.setdefault("tts", []).append("%s %s: %s" % (sid, text, note))
        words_in = []
        for sp in spans:
            if sp[0] == "word" and sp[3][2]["id"] not in words_in:
                words_in.append(sp[3][2]["id"])
        stage2 = any(sp[0] == "word" and sp[3][2]["pos"] in ("verb", "i-adj", "na-adj") for sp in spans) or \
            any(sp[0] == "free" and sp[3][3] == "助詞" and sp[3][2] in STAGE2_PARTICLES for sp in spans) or \
            "でした" in text
        nchars = sum(1 for c in text if c not in PUNCT)
        if nchars > MAX_CHARS:
            flags_out.setdefault("long", []).append("%s %s (%d characters)" % (sid, text, nchars))
        for f in row["flags"]:
            flags_out.setdefault(f, []).append("%s %s — %s" % (sid, text, row["en"]))
        return {"id": sid, "parts": parts, "en": row["en"], "words": words_in, "target": target["id"],
                "place": row["place"], "who": row["who"], "level": 2 if stage2 else 1, "audio": sid,
                "_tts": tts_text, "_reading": self.reading_of(parts)}
