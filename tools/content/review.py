"""Review sheet for an independent Japanese reviewer: tmp/content-cache/review.tsv (git-ignored, rebuilt on every
write build). One row per sentence, story title, story line, story question and sign, with the reading the app
shows, the English, and what the build flagged (speech rescues, bare frames, unsure lines). Half-2 rows (new in
this half) carry half = 2; the reviewer checks grammar, naturalness and the English, and writes in the last column."""
import os

from common import CACHE

COLS = ["id", "kind", "half", "band", "level", "place", "who", "japanese", "reading", "english", "build_note", "reviewer"]


def _reading(parts):
    return "".join(p.get("r") or p["t"] for p in parts)


def _clean(s):
    return str(s if s is not None else "").replace("\t", " ").replace("\n", " ")


def rows(data):
    flags = data["report"]["flags"]
    note = {}
    for kind, items in flags.items():
        for it in items:
            key = it.split(" ", 1)[0].rstrip(":")
            note.setdefault(key, []).append(kind + ": " + it.split(" ", 1)[1] if " " in it else kind)
    widx = {w["id"]: w for w in data["words"]}
    out = []
    for s in data["sents"]:
        n = int(s["id"][2:])
        kind = "grammar example" if s.get("target") is None else ("anchor" if n > 500 else "sentence")
        band = widx[s["target"]]["band"] if s.get("target") else ""
        out.append([s["id"], kind, 1 if n <= 500 else 2, band, s["level"], s.get("place", ""), s.get("who", ""),
                    "".join(p["t"] for p in s["parts"]), _reading(s["parts"]), s["en"], "; ".join(note.get(s["id"], [])), ""])
    for st in data["stories"]:
        t = st["title"]
        out.append([st["id"], "story title", 2, st["band"], "", st["place"], " ".join(st["who"]), t["jp"],
                    _reading(t["parts"]), t["en"], "", ""])
        for ln in st["lines"]:
            out.append([ln["id"], "story line", 2, st["band"], ln.get("level", ""), st["place"], ln.get("who") or "-",
                        "".join(p["t"] for p in ln["parts"]), _reading(ln["parts"]), ln["en"],
                        "; ".join(note.get(ln["id"], [])), ""])
        for d in st["details"]:
            out.append([d["id"], "question (%s)" % d["type"], 2, st["band"], "", "", "", "", "",
                        "%s — answer: %s — other options: %s" % (d["q"], d["answer"], "; ".join(d["foils"])), "", ""])
        pr = st.get("predict")  # echo stories carry no prediction
        if pr:
            out.append([st["id"] + "-p", "prediction", 2, st["band"], "", "", "", "", "",
                        "%s — answer: %s — options: %s" % (pr["q"], pr["answer"], "; ".join(pr["options"])), "", ""])
    for sg in data.get("signs", []):
        out.append([sg["id"], "sign (%s)" % sg["kind"], 2, "", "", "", "", sg["jp"], sg["kana"], sg["en"], "", ""])
    return out


def write(data):
    path = os.path.join(CACHE, "review.tsv")
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("\t".join(COLS) + "\n")
        for r in rows(data):
            fh.write("\t".join(_clean(x) for x in r) + "\n")
    return path
