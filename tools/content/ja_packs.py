"""Japanese packs of Word for word (v2.1, docs/dev/PLAN-v2.1.md section 5.2): from the written lines to the app's parts.

Source: tools/content/data/ja_packs.txt, one line per row, a header per pack:
  # jtrip | Signs and travel | One short sentence for the card.
  jtrip01 | the express | The express leaves from platform three at ten past nine. | N4 | 急行[きゅうこう]は / 九時十分[くじじゅっぷん]に / 三番線[さんばんせん]から / 出[で]ます。
Fields: id, cue (English, 1 to 4 words), meaning (English), level (N5 to N1 or 'read'), the line with the reading in brackets
after every kanji group and ' / ' between phrase groups. The analyser finds the words; in old Japanese it often cannot, so a
line may set them itself with '·' between words (春[はる]·は / あけぼの。): then these marks alone decide the words.

Output: src/content/packs/ja.js, one pack per header: { id, lang: 'ja', name, blurb, lines: [{ id, cue, en, level, parts, chunks }] }.
parts as in the sentences ({ t, r?, w?, g? }): a word with its endings shares one w; particles carry g 'p' and no w; punctuation has
neither. chunks are [start, end) over the scoring words (src/engine/wfw-score.js jaTokens).

Usage: tmp/venv-content/bin/python tools/content/ja_packs.py [--check] [--table] ; --check fails when the output is stale.
Every reading is compared with the analyser's (SudachiPy, core dictionary); differences are listed as warnings for a person to settle.
Content words are linked to the app's own word list (src/content/words.js, 1,500 words): `known` on a line lists those ids, `new`
the dictionary forms that are not in it. A learner pack may have at most two new words a line, and each needs a gloss: a seventh
field 'word: meaning; word: meaning' after the line. Lines of level 'read' are free of both.
Comment lines right above a row: '// by <id> author『work』 (year)' becomes `src`, '// say <id> <kana>' the spoken reading `say` where the old
spelling would mislead a voice; '// src …' says where the text was taken from and stays in the source.
A part written in kana whose usual kanji spelling differs carries it as `k` (several joined by '|'), so that 時 for とき or 下さい for ください is a spelling, not a miss.
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
SRC = os.path.join(HERE, "data", "ja_packs.txt")
OUT = os.path.join(ROOT, "src", "content", "packs", "ja.js")
KANJI = "\u4e00-\u9fff\u3005\u30f6\u3007"
PUNCT = "、。「」『』・！？…ー　 "
SMALL = "ゃゅょぁぃぅぇぉャュョァィゥェォ"


def hira(s):
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in s)


def parse(text):
    """-> plain text, [(start, end, reading)] per kanji group, [chunk start offsets], [word start offsets] set by hand"""
    plain, groups, cuts, marks = "", [], [0], []
    i = 0
    while i < len(text):
        if text.startswith(" / ", i):
            cuts.append(len(plain))
            i += 3
            continue
        if text[i] == "·":
            marks.append(len(plain))
            i += 1
            continue
        m = re.match("([%s]+)\\[([^\\]]+)\\]" % KANJI, text[i:])
        if m:
            groups.append((len(plain), len(plain) + len(m.group(1)), m.group(2)))
            plain += m.group(1)
            i += m.end()
            continue
        if re.match("[%s]" % KANJI, text[i]):
            raise ValueError("kanji without a reading at: " + text[i:i + 6])
        plain += text[i]
        i += 1
    return plain, groups, cuts, marks


def reading_of(s, e, groups, plain):
    out, k = "", s
    while k < e:
        g = next((x for x in groups if x[0] == k), None)
        if g:
            out += g[2]
            k = g[1]
        else:
            out += plain[k]
            k += 1
    return out


def tokens(plain, groups, cuts, tok, mode):
    """analyser tokens merged where a kanji group or a phrase cut runs across them -> [(start, end, pos, reading)]"""
    out = []
    for m in tok.tokenize(plain, mode):
        out.append([m.begin(), m.end(), m.part_of_speech(), hira(m.reading_form())])
    merged = []
    for t in out:
        if merged:
            p = merged[-1]
            if any(g[0] < p[1] < g[1] for g in groups):
                p[1] = t[1]
                p[3] += t[3]
                continue
        merged.append(t)
    return merged


def by_hand(plain, groups, cuts, marks):
    """words set with '·' (and at phrase cuts and punctuation) -> the same shape as tokens()"""
    out, starts = [], sorted(set(marks) | set(cuts) | {0})
    for k, s in enumerate(starts):
        e = starts[k + 1] if k + 1 < len(starts) else len(plain)
        a = s
        while a < e and plain[a] in PUNCT:
            a += 1
        b = e
        while b > a and plain[b - 1] in PUNCT:
            b -= 1
        if a > s:
            out.append([s, a, ("補助記号",), ""])
        if b > a:
            w = plain[a:b]
            part = w in ("は", "が", "を", "に", "へ", "と", "も", "の", "や", "ぞ", "こそ", "なむ", "か", "より", "まで", "など", "ば", "で", "から", "だに", "さへ", "し")
            out.append([a, b, ("助詞", "係助詞") if part else ("名詞", "普通名詞"), hira(reading_of(a, b, groups, plain))])
        if e > b:
            out.append([b, e, ("補助記号",), ""])
    return out


def word_list():
    """dictionary form and kana -> word id of the app's list"""
    js = open(os.path.join(ROOT, "src", "content", "words.js"), encoding="utf-8").read()
    out = {}
    for m in re.finditer(r'"id":"(w:\d+)","kana":"([^"]+)"(?:,"kanji":\[[^\]]*\])?,"lemma":"([^"]+)"', js):
        out.setdefault(m.group(3), m.group(1))
        out.setdefault(hira(m.group(2)), m.group(1))
    return out


# grammar the app teaches as patterns, not as words
PATTERN = {"すぎる", "過ぎる", "いける", "行ける", "うち", "内", "かける", "掛ける", "くださる", "下さる", "する", "いる", "居る", "ある", "有る", "なる", "成る", "できる", "出来る", "しまう", "おく", "置く", "みる", "ない", "無い", "よう", "こと", "もの", "ため", "とき", "ところ", "まま", "つもり", "はず", "ほう", "これ", "それ", "あれ", "この", "その", "あの"}
FUNCTION = {"助詞", "助動詞", "補助記号", "空白", "接頭辞", "接尾辞", "記号"}


def kanji_form(m, surf):
    """the usual kanji spelling of a word written in kana: ください -> 下さい, とき -> 時; None when there is none"""
    d, n = m.dictionary_form(), m.normalized_form()
    if not re.search("[%s]" % KANJI, n) or re.search("[%s]" % KANJI, d):
        return None
    i = 0
    while i < min(len(d), len(n)) and d[-1 - i] == n[-1 - i]:
        i += 1
    stem, kan = d[:len(d) - i], n[:len(n) - i]
    if not stem or not surf.startswith(stem):
        return None
    return "|".join(k + surf[len(stem):] for k in {"奇麗": ["綺麗", "奇麗"]}.get(kan, [kan]))


def build_line(row, tok, mode, warns, words_app=None):
    f = [x.strip() for x in row.split(" | ")]
    if len(f) not in (5, 6):
        raise ValueError("needs 5 fields (and a gloss field when a word is new): " + row)
    lid, cue, en, level, text = f[:5]
    gloss = f[5] if len(f) > 5 else ""
    plain, groups, cuts, marks = parse(text)
    toks = by_hand(plain, groups, cuts, marks) if marks else tokens(plain, groups, cuts, tok, mode)
    parts, words, n = [], [], 0
    prev = None  # the content word an ending belongs to
    joins = False  # the last part was a prefix
    forms = {} if marks else {m.begin(): kanji_form(m, m.surface()) for m in tok.tokenize(plain, mode)}
    for s, e, pos, rd in toks:
        surf = plain[s:e]
        if all(c in PUNCT for c in surf) or pos[0] in ("補助記号", "空白"):
            parts.append({"t": surf})
            prev = None
            joins = False
            continue
        own = reading_of(s, e, groups, plain)
        if hira(own) != rd and not re.fullmatch("[ぁ-んァ-ヶー]+", surf):
            warns.append("%s: %s read %s, the analyser says %s" % (lid, surf, own, rd))
        ending = pos[0] in ("助動詞",) or (pos[0] == "助詞" and pos[1] == "接続助詞" and surf in ("て", "で", "ば", "ながら", "ても", "でも")) \
            or pos[0] == "接尾辞" or (pos[0] == "動詞" and pos[1] == "非自立可能" and prev and parts and parts[-1].get("g") == "e" and surf not in ("ある", "なる", "する"))
        p = {"t": surf}
        if hira(own) != hira(surf):
            p["r"] = own
        if ending and prev and s not in cuts:
            p["g"] = "e"
            p["w"] = prev
        elif pos[0] == "助詞":
            p["g"] = "p"
            prev = None
        elif joins and s not in cuts:  # お風呂, お湯: the prefix and its word are one word
            p["w"] = prev
        else:
            n += 1
            prev = "%s.%d" % (lid, n)
            p["w"] = prev
        joins = pos[0] == "接頭辞" and p.get("w") == prev and "g" not in p
        if forms.get(s) and p.get("w") and not re.search("[%s]" % KANJI, surf):
            p["k"] = forms[s]
        p["_s"] = s
        parts.append(p)
    # scoring words as src/engine/wfw-score.js groups them, and the phrase groups over them
    sc, last = [], None
    for p in parts:
        if "_s" not in p:
            last = None
            continue
        if p.get("w") and last and last["w"] == p["w"]:
            continue
        last = {"w": p.get("w"), "s": p["_s"]}
        sc.append(last)
    starts = [x["s"] for x in sc]
    chunks = []
    for k, c in enumerate(cuts):
        a = next((i for i, x in enumerate(starts) if x >= c), None)
        if a is None or starts[a] != c:
            # punctuation may stand before the next word
            if a is None or any(ch not in PUNCT for ch in plain[c:starts[a]]):
                raise ValueError("%s: a phrase cut falls inside a word near %s" % (lid, plain[max(0, c - 4):c + 4]))
        chunks.append(a)
    chunks = [[a, (chunks[i + 1] if i + 1 < len(chunks) else len(sc))] for i, a in enumerate(chunks)]
    for p in parts:
        p.pop("_s", None)
    kana = hira("".join(p.get("r", p["t"]) for p in parts if p.get("w") or p.get("g")))
    morae = sum(1 for c in kana if c not in SMALL)
    out = {"id": lid, "cue": cue, "en": en, "level": level, "parts": parts, "chunks": chunks}
    if words_app is not None and level != "read":
        have, new = [], []
        was_number = False
        for m in tok.tokenize(plain, mode):
            after_number, was_number = was_number, m.part_of_speech()[1] == "数詞"
            if m.part_of_speech()[0] in FUNCTION or not m.surface().strip():
                continue
            base, sub = m.dictionary_form(), []
            if base in PATTERN or was_number or (after_number and base == "十分"):  # 三十分: ten minutes, not 'enough'
                continue
            wid = words_app.get(base) or words_app.get(hira(base)) or words_app.get(hira(m.normalized_form())) \
                or (plain[m.begin() - 1:m.begin()] == "お" and words_app.get("お" + base))  # お風呂, お湯 are listed with お
            if not wid:  # a compound: its parts may all be known
                sub = [x for x in m.split(type(mode).A)] if len(m.surface()) > 2 else []
                ids = [words_app.get(x.dictionary_form()) or words_app.get(hira(x.dictionary_form())) for x in sub]
                if len(sub) > 1 and all(ids):
                    have += ids
                    continue
                new.append(base)
            else:
                have.append(wid)
        out["known"] = sorted(set(have))
        if new:
            out["new"] = sorted(set(new))
    if gloss:
        out["gloss"] = [[a.strip() for a in g.split(":", 1)] for g in gloss.split(";") if ":" in g]
    return out, morae, len(sc), plain


def main():
    from sudachipy import dictionary, tokenizer
    tok = dictionary.Dictionary(dict="core").tokenizer()
    mode = tokenizer.Tokenizer.SplitMode.C
    packs, warns, bad = [], [], []
    words_app = word_list()
    seen, opens, notes = {}, {}, {}
    for row in open(SRC, encoding="utf-8"):
        row = row.rstrip("\n")
        m = re.match(r"// (by|say) (\w+) (.+)", row)
        if m:
            notes.setdefault(m.group(2), {})["src" if m.group(1) == "by" else "say"] = m.group(3).strip()
            continue
        if not row.strip() or row.startswith("//"):
            continue
        if row.startswith("# "):
            pid, name, blurb = [x.strip() for x in row[2:].split(" | ")]
            packs.append({"id": pid, "lang": "ja", "name": name, "blurb": blurb, "lines": []})
            continue
        try:
            line, morae, n, plain = build_line(row, tok, mode, warns, words_app)
        except ValueError as e:
            bad.append(str(e))
            continue
        line.update(notes.get(line["id"], {}))
        pk = packs[-1]
        want = "%s%02d" % (pk["id"], len(pk["lines"]) + 1)
        if line["id"] != want:
            bad.append("%s: expected id %s" % (line["id"], want))
        if plain in seen:
            bad.append("%s: same line as %s" % (line["id"], seen[plain]))
        seen[plain] = line["id"]
        op = (pk["id"], plain[:3])
        if op in opens:
            bad.append("%s: opens like %s (%s)" % (line["id"], opens[op], plain[:3]))
        opens[op] = line["id"]
        if len(line["chunks"]) < 3:
            bad.append("%s: needs at least 3 phrase groups" % line["id"])
        if not 14 <= morae <= 60:
            bad.append("%s: %d morae (14 to 60)" % (line["id"], morae))
        if len(line.get("new", [])) > 2:
            bad.append("%s: %d words the app does not teach: %s" % (line["id"], len(line["new"]), " ".join(line["new"])))
        elif line.get("new") and not line.get("gloss"):
            bad.append("%s: new words need a gloss: %s" % (line["id"], " ".join(line["new"])))
        if re.search("[0-9A-Za-z]", plain):
            bad.append("%s: digits or Latin letters" % line["id"])
        pk["lines"].append(line)
        if "--table" in sys.argv:
            print("  %s  %-5s %2d morae %2d words  %s%s" % (line["id"], line["level"], morae, n, plain, "   new: " + " ".join(line["new"]) if line.get("new") else ""))
    for w in warns:
        print("reading: " + w)
    for b in bad:
        print("ERROR " + b)
    for p in packs:
        print("%s (%s): %d lines" % (p["id"], p["name"], len(p["lines"])))
    js = "// Generated by tools/content/ja_packs.py from tools/content/data/ja_packs.txt; do not edit by hand.\n" \
         "// Japanese packs of Word for word (docs/dev/PLAN-v2.1.md section 5.2). Lines written for Machi: CC BY-SA 4.0; classics: public domain.\n" \
         "(function (M) { 'use strict';\n  M.content = M.content || {};\n  (M.content.wfwPacks = M.content.wfwPacks || []).push(\n    " \
         + ",\n    ".join("{ id: %s, lang: 'ja', name: %s, blurb: %s, lines: [\n      " % (json.dumps(p["id"]), json.dumps(p["name"], ensure_ascii=False), json.dumps(p["blurb"], ensure_ascii=False))
                          + ",\n      ".join(json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in p["lines"]) + "] }" for p in packs) \
         + "\n  );\n})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));\n"
    if "--check" in sys.argv:
        old = open(OUT, encoding="utf-8").read() if os.path.exists(OUT) else ""
        if old != js:
            print("STALE: src/content/packs/ja.js differs from the source")
            return 1
    elif not bad:
        open(OUT, "w", encoding="utf-8").write(js)
        print("wrote " + os.path.relpath(OUT, ROOT))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
