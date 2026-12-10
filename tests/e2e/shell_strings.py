"""No streak-like element ships (standing rule; CONTRACTS-2 §7, CONTRACTS-3 §0): no streaks, "in a row", "don't
break", freezes, hearts or lives, energy, combos, countdowns, coins or gems, leagues or leaderboards in the app's own code
and page — every script the manifest and its fragments list under src/app, src/ui, src/engine, src/core and src/ex,
plus src/app.html. Content data is left out (an English gloss may say "heart"). Comments are stripped; strings and code
are searched.
v1.1 copy rules (R6 §3.5; PLAN-v1.1 §1C): the player-facing prose of the shell and the exercises (string literals
with a space in src/app, src/ui and src/ex; object keys and registry tags are left out, since plain.js maps engine
phrases to plain ones and tags are metadata) uses none of the
engine words: lookalike(s), stake score, organic, secured, deep recall, surveyed, tier, calibration, median, CV,
"Enter it once", "Counted as a miss". No browser needed: python3 tests/e2e/shell_strings.py"""
import json, re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
ROOTS = ("src/app/", "src/ui/", "src/engine/", "src/core/", "src/ex/")
# the game elements as they appear in such apps (plural hearts and coins: a gloss may say "heart" for 心)
BAD = [r"\bstreaks?\b", r"in a row", r"\bdon'?t break\b|\bdo not break\b", r"\bfreezes?\b", r"\bhearts\b", r"\blives left\b|\bextra lives?\b",
       r"\bcoins\b", r"\bgems\b", r"\bleagues?\b", r"\bleaderboards?\b", r"\benergy\b", r"\bcombos?\b", r"\bcount ?down\b"]
# engine words that the shell's player-facing prose never uses (R6 §3.5), with the plain words to use instead
BAN = [(r"\blook-?alikes?\b", "similar pair(s)"), (r"\bstake scores?\b", "confidence score"), (r"\borganic\b", "comes back by itself"),
       (r"\bsecured\b", "kept for 3+ days"), (r"\bdeep recalls?\b", "long-gap recall"), (r"\bsurveyed\b", "visited"), (r"\btiers?\b", "group"),
       (r"\bcalibration\b", "how well your confidence matched"), (r"\bmedian\b", "(say it plainly)"), (r"\bCV\b", "(say it plainly)"),
       (r"enter it once", "Now enter it yourself"), (r"counted as a miss", "(the verdict says it)")]
# v1.1: the exercises' copy lines too (CONTRACTS-3 §1, lead 2026-12-10 16:16) and engine text that reaches the screen
# (milestones, meter labels, summaries, the Cup's share text; fix round 1, review S10)
SHELL = ("src/app/", "src/ui/", "src/ex/", "src/engine/")
# engine phrases that src/app/plain.js rewrites before they are shown (its WHAT keys are read from the file; the Flow
# clock reasons and the Twins summary are matched by plain.js's own patterns)
REWRITTEN = [r"x your median", r"lookalike calls right"]
EXEMPT = ("src/app/playtest.js",)  # the playtest report goes to the owner and keeps its technical terms (frame timings)
# names that are not the banned sense: the memory check M2 is called "Lookalikes" (objects that look alike; the name in
# M.probes.INFO), unlike Twins' learned "lookalike" pairs, which R6 renamed "similar pairs"
ALLOW = [("src/ex/probe/tutor.js", r"^Lookalikes · ")]

REGEX_BEFORE = set("(,=:[!&|?{};+-*%<>~^")
def strip(src):
    out, i, n, q = [], 0, len(src), None
    while i < n:
        c, d = src[i], src[i + 1] if i + 1 < n else ""
        if q:
            out.append(c)
            if c == "\\":
                out.append(d); i += 2; continue
            if c == q:
                q = None
            i += 1; continue
        if c in "\"'`":
            q = c; out.append(c); i += 1; continue
        if c == "/" and d not in "*/":
            # a regex literal (a quote inside it is not a string): copied through unchanged
            j = len(out) - 1
            while j >= 0 and out[j] in " \t\n":
                j -= 1
            if j < 0 or out[j] in REGEX_BEFORE or re.search(r"(return|typeof|case|in|of)$", "".join(out[max(0, j - 6):j + 1])):
                k, cls = i + 1, False
                while k < n and src[k] != "\n":
                    if src[k] == "\\":
                        k += 2; continue
                    if src[k] == "[":
                        cls = True
                    elif src[k] == "]":
                        cls = False
                    elif src[k] == "/" and not cls:
                        break
                    k += 1
                out.append(src[i:k + 1]); i = k + 1; continue
        if c == "/" and d == "*":
            j = src.find("*/", i + 2); i = n if j < 0 else j + 2; continue
        if c == "/" and d == "/":
            j = src.find("\n", i); i = n if j < 0 else j; continue
        out.append(c); i += 1
    return "".join(out)

def files():
    man = json.loads((ROOT / "src/manifest.json").read_text())
    groups = ("core", "engine", "shell", "ex", "boot")
    out = [f for g in groups for f in man.get(g, [])]
    for frag in sorted((ROOT / "src/manifest.d").glob("*.json")):
        fr = json.loads(frag.read_text())
        out += [f for g in groups for f in fr.get(g, [])]
    return [f for f in out if f.startswith(ROOTS)]

def plain_keys():
    src = (ROOT / "src/app/plain.js").read_text(encoding="utf-8")
    m = re.search(r"var WHAT = \{([\s\S]*?)\};", src)
    return re.findall(r"'([^']+)'\s*:", m.group(1)) if m else []

def prose(src):
    """String literals of comment-stripped source that read as player text: a space inside, not an object key. Regex
    literals are skipped (a quote inside one is not a string)."""
    out, i, n = [], 0, len(src)
    while i < n:
        c = src[i]
        if c == "/":
            j = i - 1
            while j >= 0 and src[j] in " \t\n":
                j -= 1
            before = src[j] if j >= 0 else "("
            word = re.search(r"(return|typeof|case|in|of)$", src[max(0, j - 6):j + 1])
            if before in REGEX_BEFORE or word:
                k, cls = i + 1, False
                while k < n and src[k] != "\n":
                    if src[k] == "\\":
                        k += 2; continue
                    if src[k] == "[":
                        cls = True
                    elif src[k] == "]":
                        cls = False
                    elif src[k] == "/" and not cls:
                        break
                    k += 1
                i = k + 1; continue
        c = src[i] if i < n else ""
        if c in "\"'`":
            j, buf = i + 1, []
            while j < n and src[j] != c:
                if src[j] == "\\":
                    buf.append(src[j:j + 2]); j += 2; continue
                buf.append(src[j]); j += 1
            text = "".join(buf)
            k = j + 1
            while k < n and src[k] in " \t":
                k += 1
            tagged = re.search(r"\btag\s*:\s*$", src[max(0, i - 12):i])  # an exercise's registry tag: metadata, not copy
            if " " in text and re.search(r"[A-Za-z]", text) and not (k < n and src[k] == ":") and not tagged:
                out.append((src.count("\n", 0, i) + 1, text))
            i = j + 1; continue
        i += 1
    return out

def main():
    fails = []
    assert [t for _, t in prose("var a = { 'deep recall': 'x y', b: 'secured items' };")] == ["x y", "secured items"]
    assert [t for _, t in prose(strip("var r = /[a'b]/g; var s = 'x y'; // don't\nvar z = a / b; var w = 'p q';"))] == ["x y", "p q"]
    assert "https://x.y" in strip("var a = 'https://x.y'; // a streak") and "streak" not in strip("// a streak\nx")
    fl = files()
    if len(fl) < 40:
        fails.append("only %d files listed" % len(fl))
    for f in fl + ["src/app.html"]:
        text = (ROOT / f).read_text(encoding="utf-8")
        text = re.sub(r"<!--[\s\S]*?-->", "", text) if f.endswith(".html") else strip(text)
        for i, line in enumerate(text.split("\n")):
            for pat in BAD:
                if re.search(pat, line, re.I):
                    fails.append("%s:%d %s :: %s" % (f, i + 1, pat, line.strip()[:110]))
    keys = plain_keys()
    assert "closer lookalikes" in keys, "plain.js WHAT keys not found"
    for f in [x for x in fl if x.startswith(SHELL) and x not in EXEMPT]:
        for ln, text in prose(strip((ROOT / f).read_text(encoding="utf-8"))):
            if any(f == af and re.search(ap, text) for af, ap in ALLOW):
                continue
            if f.startswith("src/engine/") and (any(k in text for k in keys) or any(re.search(r, text) for r in REWRITTEN)):
                continue
            for pat, use in BAN:
                if re.search(pat, text, re.I):
                    fails.append("%s:%d copy %r -> use %s :: %s" % (f, ln, pat, use, text[:100]))
    for x in fails:
        print("FAIL", x)
    print("shell_strings: %d files, %d failed" % (len(fl) + 1, len(fails)))
    return 1 if fails else 0

if __name__ == "__main__":
    sys.exit(main())
