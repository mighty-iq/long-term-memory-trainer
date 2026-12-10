#!/usr/bin/env python3
"""Story echoes (v1.1, PLAN-v1.1 §1G): check the echo stories with the pipeline's own gates and measure how many
other stories each new word meets within about ten days of intake. Writes nothing into src/ (safe while an audio
render runs); the published data come from build.py as usual.

Usage (content venv, docs/dev/CONTENT.md), from the repository root:
  tmp/venv-content/bin/python tools/content/echo.py                  # check e1.txt … and print the measure per band
  tmp/venv-content/bin/python tools/content/echo.py --drafts DIR     # read the echo files from DIR instead
  ... --need U                 # words in [U − 250, U] that still meet fewer than three stories (for writing an echo)
  ... --sheet PATH             # review sheet of the echo titles, lines and questions (for the Japanese reviewer)
  ... --blind PATH             # questions and options only, answers hidden and options sorted (for blind readers)
  ... --clips PATH             # clip list for the audio pipeline (key, speaker, text, reading)
  ... --min-share X            # fail unless every band in --bands reaches this share of words with ≥ 3 stories
  ... --emit DIR               # write stories.js (all stories) and lines.json (words[].lines) into DIR, for tests
                                 on a scratch copy before the real build

The measure (docs/dev/CONTENT.md, "Re-encounters"): a story unlocks at the teaching position of its latest word; it
counts for a word at position p when the word is in it and p ≤ unlock ≤ p + 250 (about ten days at 25 new words a
day). v1 (62 stories): 404 of 1,500 words reach at least one such story, 27 reach three or more."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import DATA, BuildError, read_tsv  # noqa: E402

WINDOW = 250
ECHO_SERIES = {"11": "01", "12": "02", "13": "03", "14": "04", "15": "05"}  # echo series → the main series it echoes


def pipeline():
    """The parts of build.py's build_all that the story gate needs (words, analysers, speech front end, grammar)."""
    import wordfreq
    import accent
    import analyse
    import freq
    import grammar as grammar_mod
    import textcheck
    import tts as tts_mod
    import words as words_mod
    from build import load_world
    from jmdict import JMdict
    log = []
    jd = JMdict()
    ranks = freq.Ranks(freq.load())
    wf = wordfreq.get_frequency_dict("ja", wordlist="large")
    an = analyse.Analysers()
    tts = tts_mod.TTS()
    acc = accent.Accents(an.fugashi, tts)
    words = words_mod.build(jd, ranks, wf, acc, log)
    jm_entries = {w["id"]: jd.entry(w["_jm"]) for w in words}
    places, people = load_world()
    ck = textcheck.TextChecker(words, jm_entries, people, an, tts, grammar_mod.Grammar())
    return words, ck, places, people


def unlock(st, idx):
    return max(idx[w] for w in st["words"])


def measure(words, stories):
    """Per word (teaching order): the number of stories that count for it."""
    idx = {w["id"]: i for i, w in enumerate(words)}
    cnt = [0] * len(words)
    for st in stories:
        u = unlock(st, idx)
        for w in st["words"]:
            p = idx[w]
            if p <= u <= p + WINDOW:
                cnt[p] += 1
    return cnt


def summary(words, cnt, bands=range(1, 7)):
    rows = []
    for b in bands:
        ix = [i for i, w in enumerate(words) if w["band"] == b]
        n = len(ix)
        ge1 = sum(1 for i in ix if cnt[i] >= 1)
        ge3 = sum(1 for i in ix if cnt[i] >= 3)
        rows.append((b, n, ge1, ge3, ge3 / n if n else 0.0, [sum(1 for i in ix if min(cnt[i], 3) == k) for k in range(4)]))
    return rows


def cast_voices():
    """Speaker → voice from data/cast.tsv (a story's speakers and narrator need different voices; audio.check_cast)."""
    path = os.path.join(DATA, "cast.tsv")
    if not os.path.exists(path):
        return {}
    return {c[0]: c[1] for _, c in read_tsv(path, 2) if c[0] != "sentences"}


def probe_forms():
    path = os.path.join(DATA, "probe.tsv")
    return [c[1] for _, c in read_tsv(path, 4)] if os.path.exists(path) else []


def text(parts):
    return "".join(p["t"] for p in parts)


def reading(parts):
    return "".join(p.get("r") or p["t"] for p in parts)


def check_echoes(words, stories, echoes):
    """Rules beyond stories.py: echo series, cast voices, probe words, unlock band, series keep a character."""
    idx = {w["id"]: i for i, w in enumerate(words)}
    errs, voices, probes = [], cast_voices(), probe_forms()
    first = {}
    for st in sorted(echoes, key=lambda s: (s["series"], s["ep"])):
        if st["series"] not in ECHO_SERIES:
            errs.append("%s: echo series must be one of %s" % (st["id"], ", ".join(sorted(ECHO_SERIES))))
        if st["series"] in first and not set(st["who"]) & set(first[st["series"]]):
            errs.append("%s: shares no character with the first story of its series" % st["id"])
        first.setdefault(st["series"], st["who"])
        vs = {}
        for who in ["narration"] + list(st["who"]):
            v = voices.get(who)
            if v is not None and v in vs.values():
                errs.append("%s: %s shares voice %s with %s" % (st["id"], who, v, [k for k, x in vs.items() if x == v][0]))
            vs[who] = v
        u = unlock(st, idx)
        if words[u]["band"] != st["band"]:
            errs.append("%s: unlocks at word %d (band %d), filed in band %d" % (st["id"], u + 1, words[u]["band"], st["band"]))
        texts = [st["title"]["jp"]] + [text(l["parts"]) for l in st["lines"]]
        for p in probes:
            if any(p in t for t in texts):
                errs.append("%s: held-out probe word %s" % (st["id"], p))
    ids = [s["id"] for s in stories]
    if len(set(ids)) != len(ids):
        errs.append("duplicate story ids")
    return errs


def describe(words, stories, echoes, cnt_before):
    """One line per echo story: unlock, lines, words, words it brings back that had < 3 stories before echoes."""
    idx = {w["id"]: i for i, w in enumerate(words)}
    out = []
    for st in echoes:
        u = unlock(st, idx)
        inwin = [w for w in st["words"] if u - WINDOW <= idx[w] <= u]
        needy = [w for w in inwin if cnt_before[idx[w]] < 3]
        chars = [sum(1 for c in text(l["parts"]) if c not in "。、？！「」") for l in st["lines"]]
        out.append("%s b%d unlock %4d lines %d (%s ch) words %2d in-window %2d needy %2d targets %s" % (
            st["id"], st["band"], u + 1, len(st["lines"]), "/".join(map(str, chars)), len(st["words"]), len(inwin),
            len(needy), " ".join(words[idx[t]]["lemma"] for t in st["targets"])))
    return out


def need(words, cnt, u, limit=400):
    """Words in [u − 250, u] with fewer than three stories: most stories first (cheapest to lift), then oldest (their
    window closes first)."""
    lo = max(0, u - WINDOW)
    rows = [(cnt[i], i) for i in range(lo, min(u, len(words) - 1) + 1) if cnt[i] < 3]
    rows.sort(key=lambda r: (-r[0], r[1]))
    return ["%4d %s %d  %s (%s) %s · %s" % (i + 1, words[i]["id"], c, words[i]["lemma"], words[i]["kana"], words[i]["pos"],
                                          "; ".join(words[i]["gloss"][:2])) for c, i in rows[:limit]]


def answer_cues(echoes):
    """Share of details whose answer is the longest / shortest option (speaker questions are redrawn at run time)."""
    def share(vals):
        m = max(vals)
        n = sum(1 for v in vals if v == m)
        return 1.0 / n if vals[0] == m else 0.0
    L = S = n = 0
    for st in echoes:
        for d in st["details"]:
            if d["type"] == "speaker":
                continue
            lens = [len(x) for x in [d["answer"]] + d["foils"]]
            L += share(lens)
            S += share([-x for x in lens])
            n += 1
    return (L / n, S / n, n) if n else (0.0, 0.0, 0)


def write_sheet(path, words, echoes):
    """Review sheet: one row per title, line and question of the echo stories (columns like review.tsv)."""
    widx = {w["id"]: w for w in words}
    cols = ["id", "kind", "band", "level", "place", "who", "japanese", "reading", "english", "note", "reviewer"]
    rows = [cols]
    for st in echoes:
        t = st["title"]
        rows.append([st["id"], "echo title", st["band"], "", st["place"], " ".join(st["who"]), t["jp"], reading(t["parts"]),
                     t["en"], "words brought back: " + " ".join(widx[w]["lemma"] for w in st["targets"]), ""])
        for ln in st["lines"]:
            rows.append([ln["id"], "echo line", st["band"], ln["level"], st["place"], ln["who"] or "-", text(ln["parts"]),
                         reading(ln["parts"]), ln["en"], ln.get("_note") or "", ""])
        for d in st["details"]:
            rows.append([d["id"], "echo question", st["band"], "", st["place"], d["type"], "", "", "%s → %s (foils: %s)" % (
                d["q"], d["answer"], "; ".join(d["foils"])), "line " + d["line"], ""])
        pr = st.get("predict")
        if pr:
            rows.append([st["id"] + ":predict", "echo prediction", st["band"], "", st["place"], "", "", "", "%s → %s (options: %s)" % (
                pr["q"], pr["answer"], "; ".join(pr["options"])), "after " + pr["after"], ""])
    with open(path, "w", encoding="utf-8") as fh:
        for r in rows:
            fh.write("\t".join(str(x).replace("\t", " ").replace("\n", " ") for x in r) + "\n")


def write_blind(path, echoes):
    """Questions with their four options in a fixed alphabetical order, no story text and no answers."""
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("id\tquestion\toptions (alphabetical)\n")
        for st in echoes:
            for d in st["details"]:
                if d["type"] == "speaker":
                    continue
                fh.write("%s\t%s\t%s\n" % (d["id"], d["q"], " | ".join(sorted([d["answer"]] + d["foils"], key=str.lower))))


def write_clips(path, echoes):
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("key\tspeaker\ttext\treading_for_speech\n")
        for st in echoes:
            for ln in st["lines"]:
                fh.write("%s\t%s\t%s\t%s\n" % (ln["audio"], ln["who"] or "narration", text(ln["parts"]), ln["_reading"]))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--drafts", help="folder with e1.txt … (default tools/content/data/stories)")
    ap.add_argument("--need", type=int, help="teaching position (1-based) of the word an echo would unlock at")
    ap.add_argument("--sheet")
    ap.add_argument("--blind")
    ap.add_argument("--clips")
    ap.add_argument("--bands", default="1,2,3")
    ap.add_argument("--min-share", type=float)
    ap.add_argument("--emit")
    args = ap.parse_args()
    import stories as stories_mod
    try:
        words, ck, places, people = pipeline()
        main_only = stories_mod.Stories([dict(w) for w in words], ck, places, people).build([], echo_dir=os.devnull)
        allst = stories_mod.Stories(words, ck, places, people).build([], echo_dir=args.drafts)
    except BuildError as e:
        print("ECHO CHECK FAILED:", e)
        sys.exit(1)
    echoes = [s for s in allst if s.get("echo")]
    errs = check_echoes(words, allst, echoes)
    before, after = measure(words, main_only), measure(words, allst)
    bands = [int(b) for b in args.bands.split(",")]
    print("echo stories: %d (%d lines, %d details); all stories: %d" % (
        len(echoes), sum(len(s["lines"]) for s in echoes), sum(len(s["details"]) for s in echoes), len(allst)))
    for line in describe(words, allst, echoes, before):
        print("  " + line)
    lo, sh, n = answer_cues(echoes)
    print("echo details (not speaker): %d; answer longest %.2f, shortest %.2f (chance 0.25)" % (n, lo, sh))
    print("band  words  >=1 before/after  >=3 before/after  share >=3 before/after  (0/1/2/3+ stories after)")
    fails = []
    for (b, nw, a1, a3, s0, _), (_, _, b1, b3, s1, d) in zip(summary(words, before), summary(words, after)):
        print("  %d   %5d   %4d / %4d       %4d / %4d       %.3f / %.3f          (%s)" % (b, nw, a1, b1, a3, b3, s0, s1,
                                                                                         "/".join(map(str, d))))
        if args.min_share is not None and b in bands and s1 < args.min_share:
            fails.append("band %d share %.3f < %.3f" % (b, s1, args.min_share))
    t0 = sum(1 for i, w in enumerate(words) if w["band"] in bands and before[i] >= 3)
    t1 = sum(1 for i, w in enumerate(words) if w["band"] in bands and after[i] >= 3)
    nb = sum(1 for w in words if w["band"] in bands)
    print("bands %s: %d → %d of %d words with >= 3 stories (%.3f → %.3f)" % (args.bands, t0, t1, nb, t0 / nb, t1 / nb))
    if args.need:
        print("needy words for an echo unlocking at %d:" % args.need)
        for line in need(words, after, args.need - 1):
            print("  " + line)
    if args.sheet:
        write_sheet(args.sheet, words, echoes)
    if args.blind:
        write_blind(args.blind, echoes)
    if args.clips:
        write_clips(args.clips, echoes)
    if args.emit:
        import json
        from common import js_module
        from emit import HEAD, deep_public
        os.makedirs(args.emit, exist_ok=True)
        with open(os.path.join(args.emit, "stories.js"), "w", encoding="utf-8") as fh:
            fh.write(js_module(HEAD, [("content.stories", deep_public(allst))]))
        with open(os.path.join(args.emit, "lines.json"), "w", encoding="utf-8") as fh:
            json.dump({w["id"]: w.get("lines", []) for w in words}, fh, ensure_ascii=False)
    if errs or fails:
        print("ECHO CHECK FAILED:\n  " + "\n  ".join(errs + fails))
        sys.exit(1)
    print("echo check OK")


if __name__ == "__main__":
    main()
