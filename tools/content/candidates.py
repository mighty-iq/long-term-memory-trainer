"""Curation helper: dump the most frequent content lemmas with their JMdict data to
tmp/content-cache/candidates.tsv, so a curator can pick words for data/words.tsv.
Usage: tmp/venv-content/bin/python tools/content/candidates.py [N]"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import CACHE, has_kanji, kata2hira  # noqa: E402
import freq  # noqa: E402
from jmdict import JMdict  # noqa: E402


def main():
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 1500
    rows = [r for r in freq.load() if r["content"]][:n]
    jd = JMdict()
    out = ["rank\tunidic\treading\tpos1/pos2\tgoshu\tf\tjm_id\tforms\tuk\tcommon\tpos\tgloss"]
    for r in rows:
        reading = kata2hira(r["lform"])
        es = jd.find(r["lemma"], reading) or jd.find(r["lemma"])
        if not es:
            out.append("%d\t%s\t%s\t%s/%s\t%s\t%.1f\t-\t-\t-\t-\t-\t-" % (r["rank"], r["lemma"], reading, r["pos1"], r["pos2"], r["goshu"], r["f"]))
            continue
        e = es[0]
        s0 = e["senses"][0] if e["senses"] else {"pos": [], "misc": [], "gloss": []}
        uk = any("kana alone" in m or m == "uk" for m in s0["misc"])
        forms = "/".join(e["kanji"][:3] + e["kana"][:2])
        out.append("%d\t%s\t%s\t%s/%s\t%s\t%.1f\t%d\t%s\t%s\t%s\t%s\t%s" % (
            r["rank"], r["lemma"], reading, r["pos1"], r["pos2"], r["goshu"], r["f"], e["id"], forms,
            "uk" if uk else "", "c" if e["common"] else "", ";".join(s0["pos"])[:40], "; ".join(s0["gloss"][:3])[:80]))
    os.makedirs(CACHE, exist_ok=True)
    p = os.path.join(CACHE, "candidates.tsv")
    with open(p, "w", encoding="utf-8") as fh:
        fh.write("\n".join(out) + "\n")
    print("wrote", p, len(out) - 1, "rows")


if __name__ == "__main__":
    main()
