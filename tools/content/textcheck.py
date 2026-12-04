"""The checker every authored Japanese text goes through (sentences, grammar examples, story lines):
segmentation into taught words (in the forms they take), names and grammar; vocabulary and grammar gates
(fugashi and SudachiPy); readings from the word list (JMdict) plus hand-checked context readings
(data/readings.tsv); parts with furigana, word links and grammar tags (CONTRACTS §2, CONTRACTS-2 §8); and the
speech front-end check that the audio says exactly the intended reading."""
import os
import re

from common import DATA, BuildError, has_kanji, kata2hira, read_tsv
from conj import word_forms
from forms import align

NUMERALS = set("一二三四五六七八九十百千万")
PUNCT = set("。、？！「」")
CONTENT_SU = ("名詞", "動詞", "形容詞", "形状詞", "副詞", "連体詞", "代名詞", "感動詞", "接続詞", "接頭辞", "接尾辞")
PATTERN_SPREAD = {"v:masenka": 1, "v:tekudasai": 1, "v:temoii": 4, "v:mae": 2}  # later spans that share the tag
# Points with no separable ending: the whole word carries the tag, so a highlighted span reads as a unit
# (歩く, not く; 面白かった, not かった; 寝る前に, not る前に). と思います also tags the verb after と.
WHOLE_WORD = {"g:32", "g:35", "g:45"}
WITH_NEXT_WORD = {"g:42"}
# Particles that could also stand in a slot (Flow's cloze must not offer them as wrong answers): rules for the
# pairs that Flow's own CONFLICT table does not already keep apart.
TIME_NI = {"朝", "夜", "昼", "夕方", "午前", "午後", "週末", "春", "夏", "秋", "冬", "正月", "誕生日", "時", "分", "夏休み",
           "冬休み", "年末", "翌日", "前日", "当日", "深夜", "早朝", "夜中", "最後", "最初"}
PATH_VERBS = {"散歩", "歩く", "走る", "泳ぐ", "飛ぶ", "ジョギング", "ドライブ"}
LEAVE_VERBS = {"出る", "降りる", "出発", "離れる"}
OBJ_VERBS = {"食べる", "飲む", "読む", "見る", "書く", "買う", "作る", "使う", "聞く", "習う", "教える", "勉強", "知る", "忘れる",
             "覚える", "持つ", "待つ", "探す", "洗う", "払う", "送る", "撮る", "着る", "売る", "借りる", "貸す", "開ける",
             "閉める", "呼ぶ", "歌う", "弾く", "飼う", "取る", "決める", "調べる", "練習", "掃除", "洗濯", "料理"}
NEGATIVE_ENDS = ("ません", "ない", "なかった", "ませんでした")


def norm_lemma(l):
    return re.sub(r"-.*$", "", l or "")


def load_readings():
    """Context readings: consecutive word surfaces → their readings (numbers with counters, etc.)."""
    out = []
    for n, cols in read_tsv(os.path.join(DATA, "readings.tsv"), 3):
        surf, rd = cols[0].split("|"), cols[1].split("|")
        if len(surf) != len(rd):
            raise BuildError("readings.tsv line %d: parts differ" % n)
        out.append((surf, rd, cols[2]))
    return sorted(out, key=lambda e: -len(e[0]))


class TextChecker:
    def __init__(self, words, jm_entries, people, analysers, tts, grammar):
        self.words = words
        self.idx = {w["id"]: i for i, w in enumerate(words)}
        self.people = {p["jp"]: p for p in people}
        self.an = analysers
        self.tts = tts
        self.g = grammar
        self.readings = load_readings()
        self.cands = []  # (surface, reading, word, form id or None, cut or None)
        self.formset = {}
        for w in words:
            e = jm_entries[w["id"]]
            pos = [p for s in e["senses"][:1] for p in s["pos"]]
            fs = {w["lemma"], w["kana"]} | set(e["kanji"]) | set(e["kana"])
            if w["pos"] in ("verb", "i-adj"):
                for fid, (surf, rd, cut) in word_forms(w, pos, extra=True).items():
                    if fid != "desu":
                        self.cands.append((surf, rd, w, fid, cut))
                iso = self.an.fu(word_forms(w, pos)["masu" if w["pos"] == "verb" else "dict"][0])
            else:
                self.cands.append((w["lemma"], w["kana"], w, None, None))
                if w["lemma"] in ("ありがとう", "おはよう"):
                    self.cands.append((w["lemma"] + "ございます", w["kana"] + "ございます", w, None, None))
                iso = self.an.fu(w["lemma"])
            if iso:
                fs.add(norm_lemma(iso[0][5]))
            if w["lemma"] == "ある":
                fs.add("無い")  # お金がない: ある's plain negative is the adjective ない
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
            for c in self.cands:
                surf, w = c[0], c[2]
                if best and len(surf) <= best[2] - best[1]:
                    break
                if not text.startswith(surf, i) or (i + len(surf)) not in ends:
                    continue
                first = tok_at[i]
                clause_start = i == 0 or text[i - 1] in "。、！？「"
                if first[3] in ("助詞", "助動詞", "補助記号") and not (w["pos"] == "conj" and clause_start):
                    continue  # (UniDic splits a sentence-initial でも or だから into particles)
                if w["pos"] == "conj" and not clause_start:
                    continue  # a conjunction opens a clause (静かなところで is ところ + で, not ところで)
                if c[3] in ("nai", "nakatta", "nakute", "nakereba") and w["lemma"] == "ある" and \
                        text[max(0, i - 2):i] in ("じゃ", "では"):
                    continue  # じゃない is the copula's negative, not ある's
                if not has_kanji(w["lemma"]) and norm_lemma(first[5]) not in self.formset[w["id"]] \
                        and first[2] not in self.formset[w["id"]]:
                    continue  # a kana word must be the same word to the analyser (はい ≠ は + い)
                best = ("word", i, i + len(surf), c)
                same = [o for o in self.cands if o[0] == surf and o is not c and o[2] is not w]
                if same:  # one surface, two words (降りました: 降りる or 降る): the analyser's reading decides
                    fu = "".join(kata2hira(t[6]) for t in toks if i <= t[0] and t[1] <= i + len(surf))
                    for o in [c] + same:
                        if kata2hira(o[1]) == fu:
                            best = ("word", i, i + len(surf), o)
                            break
                break
            if best:
                spans.append(best)
                i = best[2]
            else:
                t = tok_at[i]
                spans.append(("free", t[0], t[1], t))
                i = t[1]
        return self.g.merge_free(spans)

    # ------------------------------------------------------------ gates and grammar tags
    def tag(self, spans):
        """Grammar rule key per span index (word endings and free tokens) and the spans a pattern covers whole
        (ください in 〜てください, いい in 〜てもいいですか, 前 in 〜前に)."""
        keys, whole = {}, set()
        for k, sp in enumerate(spans):
            if sp[0] == "word" and sp[3][3] and not (sp[3][2]["pos"] == "i-adj" and sp[3][3] == "dict"):
                keys[k] = self.g.form_rule(spans, k, sp[3][3])
            elif sp[0] == "free":
                if sp[3][3] == "補助記号" and sp[3][2] in PUNCT:
                    continue
                keys[k] = self.g.classify(spans, k)
        for k, key in sorted(dict(keys).items()):  # spread from the rules as found, never from a spread tag
            n = PATTERN_SPREAD.get(key)
            if n:
                for j in range(k + 1, min(len(spans), k + 1 + n)):
                    if spans[j][0] in ("word", "free") and not (spans[j][0] == "free" and spans[j][3][2] in PUNCT):
                        keys[j] = key
                        whole.add(j)
        return keys, whole

    def gate(self, text, spans, keys, max_idx, max_stage, target):
        errs = []
        found_target = target is None
        for k, sp in enumerate(spans):
            if sp[0] == "word":
                w = sp[3][2]
                if self.idx[w["id"]] > max_idx:
                    errs.append("uses %s (%s), taught later" % (w["lemma"], w["id"]))
                if target is not None and w is target:
                    found_target = True
            elif sp[0] == "free":
                t = sp[3]
                if t[3] == "補助記号" and t[2] in PUNCT:
                    continue
                if not keys.get(k):
                    errs.append("token %s (%s, %s) is neither a taught word nor taught grammar" % (t[2], t[3], t[5]))
                    continue
            key = keys.get(k)
            if key:
                gid = self.g.point(key)
                if gid is None:
                    errs.append("no grammar point for %s" % key)
                elif self.g.stage(gid) > max_stage:
                    errs.append("grammar %s (%s, stage %d) is above stage %d" % (
                        gid, self.g.by_id[gid]["name"], self.g.stage(gid), max_stage))
        if not found_target:
            errs.append("target %s not found" % target["lemma"])
        covered = set()
        for sp in spans:
            if sp[0] in ("word", "name"):
                covered |= set(range(sp[1], sp[2]))
        for (s, e, surf, pos1, dform, rd, oov) in self.an.su(text):
            if pos1 not in CONTENT_SU:
                if oov:
                    errs.append("SudachiPy: unknown token %s" % surf)
                continue
            if surf in ("ない", "なかっ") and text[max(0, s - 2):s] == "じゃ":
                continue
            if not set(range(s, e)) <= covered:
                errs.append("SudachiPy: content token %s (%s) is not a taught word" % (surf, dform))
            elif oov and not all(c in NUMERALS for c in surf):
                errs.append("SudachiPy: unknown token %s" % surf)
        return errs

    # ------------------------------------------------------------ readings and parts
    def resolve_readings(self, text, spans):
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

    def parts(self, spans, rd, keys, whole):
        out = []
        for k, sp in enumerate(spans):
            gid = self.g.point(keys[k]) if keys.get(k) else None
            if sp[0] == "word":
                surf, _, w, fid, cut = sp[3]
                if k in whole:
                    fid = None  # the pattern covers the whole word
                runs = align(surf, rd[k])
                ending_tag = gid if fid else None
                cut = cut if (fid and cut is not None and cut < len(surf)) else None
                pos = 0
                for run, r in runs:
                    pieces = [(run, r)]
                    if cut is not None and r is None and pos < cut < pos + len(run):
                        pieces = [(run[:cut - pos], None), (run[cut - pos:], None)]
                    for piece, pr in pieces:
                        p = {"t": piece, "w": w["id"]}
                        if pr is not None:
                            p["r"] = pr
                        start = pos
                        pos += len(piece)
                        if gid and ((ending_tag and cut is not None and start >= cut) or (not fid)):
                            p["g"] = gid
                        out.append(p)
            elif sp[0] == "name":
                out.append({"t": sp[3]["jp"]})
            else:
                p = {"t": sp[3][2]}
                if gid:
                    p["g"] = gid
                out.append(p)
        return out

    @staticmethod
    def whole_word_tags(parts):
        """Spread the tag of a whole-word point over the word's other parts (and over the verb after と思う)."""
        for i, p in enumerate(parts):
            g = p.get("g")
            if g in WHOLE_WORD and p.get("w"):
                j = i - 1
                while j >= 0 and parts[j].get("w") == p["w"] and parts[j].get("g") in (None, g):
                    parts[j]["g"] = g
                    j -= 1
            elif g in WITH_NEXT_WORD and not p.get("w") and i + 1 < len(parts) and parts[i + 1].get("w"):
                w, j = parts[i + 1]["w"], i + 1
                while j < len(parts) and parts[j].get("w") == w:
                    parts[j]["g"] = g
                    j += 1

    def particle_alts(self, parts):
        """alt: the other particles that would also be right in a particle part's slot (time nouns take は or に;
        a path takes を or で with walking verbs; leaving takes を or から; an object may be the topic, は or を,
        and in negatives を may become は). Flow leaves them out of a cloze's wrong answers."""
        byid = {w["id"]: w for w in self.words}

        def word_before(i):
            j = i - 1
            if j >= 0 and parts[j].get("w"):
                return byid[parts[j]["w"]]
            return None

        def clause(i):
            """Lemmas of the words after part i up to the end of its clause, and the clause's tail text."""
            lem, tail = [], ""
            for q in parts[i + 1:]:
                if q["t"] in ("。", "？", "！", "、", "「", "」"):
                    break
                tail += q["t"]
                if q.get("w") and (not lem or lem[-1] != byid[q["w"]]["lemma"]):
                    lem.append(byid[q["w"]]["lemma"])
            return lem, tail

        def verbs(i):
            """Lemmas of the verbs (and する-nouns used with する) in the clause after part i."""
            out, seen = [], []
            for q in parts[i + 1:]:
                if q["t"] in ("。", "？", "！", "、", "「", "」"):
                    break
                if q.get("w") and (not seen or seen[-1] != q["w"]):
                    seen.append(q["w"])
            for k, wid in enumerate(seen):
                w = byid[wid]
                if w["pos"] == "verb" and w["lemma"] != "する":
                    out.append(w["lemma"])
                elif k + 1 < len(seen) and byid[seen[k + 1]]["lemma"] == "する":
                    out.append(w["lemma"])
            return out

        for i, p in enumerate(parts):
            t, g = p["t"], p.get("g")
            if not g or t not in ("は", "に", "を", "で", "から"):
                continue
            prev = word_before(i)
            vb = verbs(i)
            tail = clause(i)[1]
            invite = any(q.get("g") == "g:26" for q in parts[i + 1:])
            alt = set()
            if prev is not None and vb and t in ("は", "に") and \
                    (prev["lemma"] in TIME_NI or prev["lemma"].endswith(("曜日", "月")) or prev["set"] in ("weekday", "month", "season")):
                alt.add("に" if t == "は" else "は")
            if t in ("を", "で") and any(l in PATH_VERBS for l in vb):
                alt.add("で" if t == "を" else "を")
            if t in ("を", "から") and any(l in LEAVE_VERBS for l in vb):
                alt.add("から" if t == "を" else "を")
            if t == "は" and prev is not None and prev["pos"] == "noun" and "を" not in tail and \
                    prev["set"] not in ("people", "family", "job", "animal", "time", "time-adv", "weekday", "month", "season") \
                    and any(l in OBJ_VERBS for l in vb):
                alt.add("を")
            if t == "を" and not invite and tail.rstrip("か").endswith(NEGATIVE_ENDS):
                alt.add("は")
            if alt:
                p["alt"] = sorted(alt)

    @staticmethod
    def reading_of(parts):
        return "".join(kata2hira(p.get("r", p["t"])) for p in parts if p["t"] not in PUNCT)

    # ------------------------------------------------------------ speech front end
    def tts_check(self, text, spans, parts, rd):
        """(tts_text, note): the front end must read exactly the intended kana; misread kanji words are given
        to it in kana (the shown text keeps its kanji) and the result is checked again."""
        want = self.reading_of(parts)
        njd = self.tts.frontend(text)
        got = self.tts.reading(njd)
        if got == want:
            return text, None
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
        # a replaced word can change how its neighbour is read (よ時に → よときに): give the neighbours of the
        # replaced words in kana too, then, as a last resort, every kanji word
        replaced = {k for k, sp in enumerate(spans) if sp[0] == "word" and sp[3][0] in kana_words}
        for wider in ({j for k in replaced for j in (k - 1, k, k + 1)}, set(range(len(spans)))):
            fixed2 = ""
            for k, sp in enumerate(spans):
                seg = text[sp[1]:sp[2]]
                if sp[0] == "word" and has_kanji(seg) and k in wider:
                    seg = kata2hira(rd[k])
                fixed2 += seg
            if self.tts.reading(self.tts.frontend(fixed2)) == want:
                return fixed2, "TTS misread (got %s); synthesised from %s" % (got, fixed2)
        raise BuildError("TTS reading %s does not match %s" % (got, want))

    # ------------------------------------------------------------ one text
    def check(self, text, max_idx, max_stage, target=None):
        """Checked record for one text: parts, words (ids in order), level (highest grammar stage), reading,
        tts text and note, grammar ids. Raises BuildError with every problem found."""
        toks = self.tokens(text)
        spans = self.segment(text, toks)
        keys, whole = self.tag(spans)
        errs = self.gate(text, spans, keys, max_idx, max_stage, target)
        if errs:
            raise BuildError("; ".join(errs))
        rd = self.resolve_readings(text, spans)
        parts = self.parts(spans, rd, keys, whole)
        if "".join(p["t"] for p in parts) != text:
            raise BuildError("parts do not rebuild the text")
        self.whole_word_tags(parts)
        self.particle_alts(parts)
        for k, sp in enumerate(spans):
            if sp[0] != "word":
                continue
            fu = "".join(kata2hira(t[6]) for t in toks if sp[1] <= t[0] and t[1] <= sp[2])
            if fu and fu != kata2hira(rd[k]) and has_kanji(sp[3][0]):
                self.log.append("%s: UniDic reads %s as %s; kept %s" % (text, sp[3][0], fu, rd[k]))
        tts_text, note = self.tts_check(text, spans, parts, rd)
        words_in = []
        for sp in spans:
            if sp[0] == "word" and sp[3][2]["id"] not in words_in:
                words_in.append(sp[3][2]["id"])
        gids = []
        for p in parts:
            if p.get("g") and p["g"] not in gids:
                gids.append(p["g"])
        level = max([self.g.stage(g) for g in gids] or [1])
        return {"parts": parts, "words": words_in, "level": level, "grammar": gids, "reading": self.reading_of(parts),
                "tts": tts_text, "note": note}
