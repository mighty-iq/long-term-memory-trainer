"""Shared paths and helpers for the Machi content pipeline (build time only; nothing here ships).

Paths are resolved from the repository root. Downloaded third-party data live in git-ignored folders
under tmp/ and are only ever *read* here (never imported or executed)."""
import hashlib
import json
import os
import sys
import unicodedata

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "data")
TMP = os.path.join(ROOT, "tmp")
CACHE = os.path.join(TMP, "content-cache")
KANJIVG = os.path.join(TMP, "kanjivg", "repo", "kanji")
KANJIUM_ACCENTS = os.path.join(TMP, "kanjium", "repo", "data", "source_files", "raw", "accents.txt")
OUT_CONTENT = os.path.join(ROOT, "src", "content")
OUT_AUDIO = os.path.join(ROOT, "src", "audio")


def site_file(*parts):
    """Locate a file inside an installed package of the running venv (e.g. jamdict_data/jamdict.db)."""
    for p in sys.path:
        cand = os.path.join(p, *parts)
        if os.path.exists(cand):
            return cand
    raise FileNotFoundError(os.path.join(*parts))


def rel(path):
    return os.path.relpath(path, ROOT)


# ---------------------------------------------------------------- kana helpers
SMALL_KANA = set("ゃゅょぁぃぅぇぉゎャュョァィゥェォヮ")


def kata2hira(s):
    return "".join(chr(ord(ch) - 0x60) if "ァ" <= ch <= "ヶ" else ch for ch in s)


def hira2kata(s):
    return "".join(chr(ord(ch) + 0x60) if "ぁ" <= ch <= "ゖ" else ch for ch in s)


def is_kanji(ch):
    return ("一" <= ch <= "鿿") or ch == "々" or ("㐀" <= ch <= "䶿")


def is_kana(ch):
    return ("ぁ" <= ch <= "ゖ") or ("ァ" <= ch <= "ヺ") or ch in "ー・"


def has_kanji(s):
    return any(is_kanji(c) for c in s)


def morae(kana):
    """Mora count of a kana string (small ゃゅょ etc. do not count; っ, ん, ー do)."""
    return sum(1 for ch in kana if is_kana(ch) and ch not in SMALL_KANA and ch != "・")


VOWEL_OF = {}
for _row, _v in (("あかさたなはまやらわがざだばぱぁゃゎ", "a"), ("いきしちにひみりぎじぢびぴぃ", "i"),
                 ("うくすつぬふむゆるぐずづぶぷぅゅゔ", "u"), ("えけせてねへめれげぜでべぺぇ", "e"),
                 ("おこそとのほもよろをごぞどぼぽぉょ", "o")):
    for _c in _row:
        VOWEL_OF[_c] = _v
VOWEL_KANA = {"a": "あ", "i": "い", "u": "う", "e": "え", "o": "お"}


def long_collapse(kana):
    """Normalise vowel length for reading comparisons: hiragana, ー spelled out as the vowel, and
    o+う / e+い written as long vowels. Applied to *both* sides of a comparison, so it is symmetric."""
    s = kata2hira(kana).replace("’", "").replace("'", "")
    out = []
    for ch in s:
        if ch == "ー" and out:
            v = VOWEL_OF.get(out[-1])
            out.append(VOWEL_KANA[v] if v else ch)
            continue
        if out:
            v = VOWEL_OF.get(out[-1])
            if ch == "う" and v in ("o", "u"):
                out.append(VOWEL_KANA[v]); continue
            if ch == "い" and v == "e":
                out.append("え"); continue
        out.append(ch)
    return "".join(out)


def nfc(s):
    return unicodedata.normalize("NFC", s)


# ---------------------------------------------------------------- deterministic output
def dumps(obj):
    """Compact, deterministic JSON (sorted keys, no ASCII escaping)."""
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def js_module(comment_lines, assignments):
    """A classic script that attaches data to M.content (CONTRACTS §0, §2).
    assignments: list of (dotted name under M, python value)."""
    head = "".join("// " + line + "\n" for line in comment_lines)
    body = []
    for name, value in assignments:
        body.append("  M.%s = %s;\n" % (name, dumps(value)))
    return (head + "(function (M) { 'use strict';\n  M.content = M.content || {};\n" + "".join(body) +
            "})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));\n")


def sha(*parts):
    h = hashlib.sha256()
    for p in parts:
        h.update((p if isinstance(p, str) else dumps(p)).encode("utf-8"))
        h.update(b"\x00")
    return h.hexdigest()


def read_tsv(path, ncols=None):
    """Rows of a tab-separated data file; '#' starts a comment line; blank lines skipped."""
    rows = []
    with open(path, encoding="utf-8") as fh:
        for n, line in enumerate(fh, 1):
            line = line.rstrip("\n")
            if not line.strip() or line.lstrip().startswith("#"):
                continue
            cols = [c.strip() for c in line.split("\t")]
            if ncols and len(cols) < ncols:
                cols += [""] * (ncols - len(cols))
            rows.append((n, cols))
    return rows


class BuildError(Exception):
    pass
