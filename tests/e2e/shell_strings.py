"""No streak-like element ships (standing rule; CONTRACTS-2 §7): no streaks, "in a row", "don't break", freezes, hearts
or lives, coins or gems, leagues or leaderboards in the app's own code and page — every script the manifest and its
fragments list under src/app, src/ui, src/engine, src/core and src/ex, plus src/app.html. Content data is left out (an
English gloss may say "heart"). Comments are stripped; strings and code are searched. No browser needed:
python3 tests/e2e/shell_strings.py"""
import json, re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
ROOTS = ("src/app/", "src/ui/", "src/engine/", "src/core/", "src/ex/")
# the game elements as they appear in such apps (plural hearts and coins: a gloss may say "heart" for 心)
BAD = [r"\bstreaks?\b", r"in a row", r"\bdon'?t break\b|\bdo not break\b", r"\bfreezes?\b", r"\bhearts\b", r"\blives left\b|\bextra lives?\b",
       r"\bcoins\b", r"\bgems\b", r"\bleagues?\b", r"\bleaderboards?\b"]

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

def main():
    fails = []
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
    for x in fails:
        print("FAIL", x)
    print("shell_strings: %d files, %d failed" % (len(fl) + 1, len(fails)))
    return 1 if fails else 0

if __name__ == "__main__":
    sys.exit(main())
