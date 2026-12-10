"""Micro-stories in series (data/stories/b1.txt … b6.txt → M.content.stories, CONTRACTS-2 §8).

File format (one story after another; '#' starts a comment):
  == <series>-<ep> | <place id> | <cast ids, space-separated> | <target lemmas, space-separated (≤ 3)>
  T <Japanese title> | <English title>
  L <speaker id or -> | <Japanese line> | <English line>                       (4–8 lines)
  D <type> | <line no.> | <ref> | <question> | <answer> | <foil>; <foil>; <foil>  (≥ 6)
  P <after line no.> | <question> | <answer> | <option>; <option>
Refs say where the answer is in the story, and the build checks it: @person (the line's speaker or named in it),
#place (the story's place or named in the line), =lemma (a listed word in that line), ~lemma (the same, and the
options are Japanese words: the answer is the lemma, the foils are listed words of the same part of speech),
and for type order the line field is "<answer line>><foil lines>" (the answer happens first).
Every title and line goes through textcheck (only words of the story's band or earlier, grammar up to the band's
stage), so coverage of known words is 100 %.
Echo stories (v1.1, data/stories/e1.txt …; checks and the re-encounter measure in echo.py): the same format, short
scenes that bring back words met in the previous ~250 words, so a new word meets more stories within about ten days
of intake. They carry echo: 1, have 3–6 lines and ≥ 3 details, and the prediction is optional."""
import os
import re

from common import DATA, BuildError, read_tsv
from sents import STAGE_BY_BAND

TYPES = {  # detail types (≥ 24 across the bank): what the question asks about
    "speaker": "who said it", "place": "where it happened", "order": "which came first", "word": "the exact word used",
    "object": "an object", "number": "a number", "time": "a time", "weather": "the weather", "colour": "a colour",
    "feeling": "a feeling", "destination": "where someone went", "food": "a food", "drink": "a drink",
    "price": "a price", "companion": "who was with whom", "day": "which day", "animal": "an animal",
    "direction": "a direction", "transport": "how someone travelled", "action": "what someone did",
    "position": "where something was", "description": "what something was like", "person": "who did it",
    "name": "a name", "language": "a language", "duration": "how long", "frequency": "how often",
    "trait": "what someone is good at", "means": "how someone got in touch", "plan": "a plan", "view": "what was seen",
    "season": "a season", "body": "a part of the body", "reason": "why",
}
MAX_LINE = 32
LINES = {False: (4, 8), True: (3, 6)}    # lines per story: main, echo
MIN_DETAILS = {False: 6, True: 2}    # questions per story: main, echo (echo questions right in two blind rounds are retired)


def parse(path, band, echo=False):
    stories, cur = [], None
    with open(path, encoding="utf-8") as fh:
        for n, raw in enumerate(fh, 1):
            line = raw.rstrip("\n")
            if not line.strip() or line.lstrip().startswith("#"):
                continue
            where = "%s line %d" % (os.path.basename(path), n)
            tag, _, rest = line.partition(" ")
            cols = [c.strip() for c in rest.split("|")]
            if tag == "==":
                sid, place, cast, targets = (cols + [""] * 4)[:4]
                m = re.fullmatch(r"(\d\d)-(\d\d)", sid)
                if not m:
                    raise BuildError("%s: story id %s" % (where, sid))
                cur = {"series": m.group(1), "ep": int(m.group(2)), "band": band, "place": place, "who": cast.split(),
                       "targets_l": targets.split(), "title": None, "lines": [], "details": [], "predict": None,
                       "echo": echo, "_where": where}
                stories.append(cur)
            elif cur is None:
                raise BuildError("%s: line before the first story" % where)
            elif tag == "T":
                cur["title"] = {"jp": cols[0], "en": cols[1]}
            elif tag == "L":
                cur["lines"].append({"who": None if cols[0] == "-" else cols[0], "jp": cols[1], "en": cols[2], "_where": where})
            elif tag == "D":
                t, ln, ref, q, ans, foils = (cols + [""] * 6)[:6]
                cur["details"].append({"type": t, "line": ln, "ref": ref, "q": q, "answer": ans,
                                       "foils": [f.strip() for f in foils.split(";") if f.strip()], "_where": where})
            elif tag == "P":
                after, q, ans, opts = (cols + [""] * 4)[:4]
                cur["predict"] = {"after": after, "q": q, "answer": ans,
                                  "others": [o.strip() for o in opts.split(";") if o.strip()], "_where": where}
            else:
                raise BuildError("%s: unknown tag %s" % (where, tag))
    return stories


def shuffle_det(items, seed):
    """Deterministic order from a string seed (options never sit in a fixed slot)."""
    import hashlib
    return sorted(items, key=lambda x: hashlib.sha256((seed + "\x00" + x).encode()).hexdigest())


class Stories:
    def __init__(self, words, checker, places, people):
        self.words = words
        self.ck = checker
        self.idx = {w["id"]: i for i, w in enumerate(words)}
        self.by_lemma = {}
        for w in words:
            self.by_lemma.setdefault(w["lemma"], []).append(w)
        self.places = {p["id"]: p for p in places}
        self.people = {p["id"]: p for p in people}
        self.band_end = {}
        for i, w in enumerate(words):
            self.band_end[w["band"]] = i

    def word(self, lemma, where):
        ws = self.by_lemma.get(lemma)
        if not ws or len(ws) != 1:
            raise BuildError("%s: unknown or ambiguous word %s" % (where, lemma))
        return ws[0]

    def build(self, log, echo_dir=None):
        out = []
        for band in range(1, 7):
            for prefix, echo in (("b", False), ("e", True)):
                p = os.path.join(echo_dir if echo and echo_dir else os.path.join(DATA, "stories"), "%s%d.txt" % (prefix, band))
                if not os.path.exists(p):
                    continue
                if band not in self.band_end:
                    raise BuildError("stories for band %d, but the word list has no band %d" % (band, band))
                for st in parse(p, band, echo):
                    out.append(self.one(st))
        ids = [s["id"] for s in out]
        if len(set(ids)) != len(ids):
            raise BuildError("duplicate story ids")
        out.sort(key=lambda s: (s["band"], s["series"], s["ep"]))
        for s in out:
            for ln in s["lines"]:
                for wid in ln["words"]:
                    self.words[self.idx[wid]].setdefault("lines", []).append(ln["id"])
        for w in self.words:
            w.setdefault("lines", [])
        log.append("stories: %d (%d lines, %d details)" % (len(out), sum(len(s["lines"]) for s in out),
                                                         sum(len(s["details"]) for s in out)))
        return out

    def one(self, st):
        where = st["_where"]
        sid = "st:%s-%02d" % (st["series"], st["ep"])
        band, max_idx, max_stage = st["band"], self.band_end[st["band"]], STAGE_BY_BAND[st["band"]]
        if st["place"] not in self.places:
            raise BuildError("%s: unknown place %s" % (where, st["place"]))
        for p in st["who"]:
            if p not in self.people:
                raise BuildError("%s: unknown person %s" % (where, p))
        if not st["title"]:
            raise BuildError("%s: no title" % where)
        lo, hi = LINES[st["echo"]]
        if not lo <= len(st["lines"]) <= hi:
            raise BuildError("%s: %d lines (%d–%d)" % (where, len(st["lines"]), lo, hi))
        errs = []
        try:
            tr = self.ck.check(st["title"]["jp"], max_idx, max_stage)
        except BuildError as e:
            raise BuildError("%s title %s: %s" % (where, st["title"]["jp"], e))
        lines, words = [], []
        for k, ln in enumerate(st["lines"], 1):
            if ln["who"] is not None and ln["who"] not in st["who"]:
                errs.append("%s: speaker %s is not in the cast" % (ln["_where"], ln["who"]))
            if sum(1 for c in ln["jp"] if c not in "。、？！「」") > MAX_LINE:
                errs.append("%s: line longer than %d characters" % (ln["_where"], MAX_LINE))
            try:
                r = self.ck.check(ln["jp"], max_idx, max_stage)
            except BuildError as e:
                errs.append("%s (%s): %s" % (ln["_where"], ln["jp"], e))
                continue
            lid = "sl:%s-%02d-%d" % (st["series"], st["ep"], k)
            if not re.match(r'^["A-Z(]', ln["en"]) or not re.search(r'[.?!]"?$', ln["en"]):
                errs.append("%s: English line should be a sentence" % ln["_where"])
            lines.append({"id": lid, "parts": r["parts"], "en": ln["en"], "who": ln["who"], "audio": lid,
                          "_tts": r["tts"], "_reading": r["reading"], "_grammar": r["grammar"], "words": r["words"],
                          "level": r["level"], "_note": r["note"]})
            for w in r["words"]:
                if w not in words:
                    words.append(w)
        if errs:
            raise BuildError("\n  ".join(errs))
        targets = []
        for lem in st["targets_l"]:
            w = self.word(lem, where)
            if w["id"] not in words:
                raise BuildError("%s: target %s is not in the story" % (where, lem))
            targets.append(w["id"])
        if len(targets) > 3:
            raise BuildError("%s: more than three targets" % where)
        details = [self.detail(st, sid, lines, d, i) for i, d in enumerate(st["details"], 1)]
        if len(details) < MIN_DETAILS[st["echo"]]:
            raise BuildError("%s: %d details (≥ %d)" % (where, len(details), MIN_DETAILS[st["echo"]]))
        pr, predict = st["predict"], None
        if pr or not st["echo"]:
            if not pr or len(pr["others"]) != 2:
                raise BuildError("%s: one predict prompt with an answer and two other options" % where)
            after = int(pr["after"])
            if not 1 <= after < len(lines):
                raise BuildError("%s: predict must come before the last line" % where)
            if pr["answer"] in pr["others"] or len(set(pr["others"])) != 2:
                raise BuildError("%s: predict options must differ" % where)
            predict = {"q": pr["q"], "options": shuffle_det([pr["answer"]] + pr["others"], sid + ":predict"),
                       "answer": pr["answer"], "after": lines[after - 1]["id"]}
        out = {"id": sid, "series": st["series"], "ep": st["ep"], "band": band,
               "title": {"jp": st["title"]["jp"], "en": st["title"]["en"], "parts": tr["parts"]},
               "place": st["place"], "who": st["who"], "lines": lines, "targets": targets, "words": words,
               "details": details, "level": max(l["level"] for l in lines)}
        if predict:
            out["predict"] = predict
        if st["echo"]:
            out["echo"] = 1
        return out

    def detail(self, st, sid, lines, d, i):
        where = d["_where"]
        if d["type"] not in TYPES:
            raise BuildError("%s: detail type %s" % (where, d["type"]))
        if len(d["foils"]) != 3 or len(set(d["foils"])) != 3 or d["answer"] in d["foils"] or not d["answer"]:
            raise BuildError("%s: three different foils, none equal to the answer" % where)
        rec = {"id": "sd:%s-%02d-%d" % (st["series"], st["ep"], i), "type": d["type"], "q": d["q"],
               "answer": d["answer"], "foils": d["foils"], "lang": "en"}
        if d["type"] == "order":
            m = re.fullmatch(r"(\d+)>([\d,]+)", d["line"])
            if not m:
                raise BuildError("%s: order line field must be a>b,c,d" % where)
            a, fs = int(m.group(1)), [int(x) for x in m.group(2).split(",")]
            if len(fs) != 3 or any(f <= a or f > len(lines) for f in fs):
                raise BuildError("%s: order foils must be three later lines" % where)
            rec["line"] = lines[a - 1]["id"]
            rec["ref"] = lines[a - 1]["id"]
            rec["foilRefs"] = [lines[f - 1]["id"] for f in fs]
            return rec
        k = int(d["line"])
        if not 1 <= k <= len(lines):
            raise BuildError("%s: line %d" % (where, k))
        ln, text = lines[k - 1], "".join(p["t"] for p in lines[k - 1]["parts"])
        rec["line"] = ln["id"]
        ref = d["ref"]
        if ref.startswith("@"):
            p = self.people.get(ref[1:])
            if not p or not (ln["who"] == p["id"] or p["jp"] in text):
                raise BuildError("%s: %s is neither the speaker nor named in line %d" % (where, ref, k))
            rec["ref"] = p["id"]
        elif ref.startswith("#"):
            pl = self.places.get(ref[1:])
            if not pl or not (st["place"] == pl["id"] or pl["jp"] in text):
                raise BuildError("%s: place %s is not the story's or in line %d" % (where, ref, k))
            rec["ref"] = pl["id"]
        elif ref[:1] in ("=", "~"):
            w = self.word(ref[1:], where)
            if w["id"] not in ln["words"]:
                raise BuildError("%s: %s is not in line %d" % (where, ref[1:], k))
            rec["ref"] = w["id"]
            if ref[0] == "~":
                rec["lang"] = "ja"
                if d["answer"] != w["lemma"]:
                    raise BuildError("%s: a Japanese-word answer must be the word itself" % where)
                for f in d["foils"]:
                    fw = self.word(f, where)
                    if fw["pos"] != w["pos"] or self.idx[fw["id"]] > self.band_end[st["band"]]:
                        raise BuildError("%s: foil %s must be a known %s" % (where, f, w["pos"]))
        else:
            raise BuildError("%s: ref %s" % (where, ref))
        return rec


def voices():
    """Per-speaker voice for story lines: (speed, half-tone shift); the narrator is (0.9, 0)."""
    out = {}
    for n, c in read_tsv(os.path.join(DATA, "voices.tsv"), 3):
        out[c[0]] = (float(c[1]), float(c[2]))
    return out
