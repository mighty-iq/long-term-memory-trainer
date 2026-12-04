"""Placement pseudowords: phonotactically legal hiragana strings of 2–4 morae that are not words.

Checks (all must pass): absent from every JMdict reading and headword (as hiragana and as katakana),
absent from wordfreq's Japanese list (both scripts), the mora-reversed string is not a word either,
not a word next to a particle (すもうへ, とひじょう), not within kana edit distance 1 of any taught word,
no rude substring, no duplicates.
Generation uses a fixed seed, so the list is the same on every build with the same taught words;
adding words can drop a candidate that became one edit from a taught word, which shifts the list."""
import random

from common import hira2kata, kata2hira
from romaji import to_romaji
from words import edit1

N = 150
SEED = 20261204
CV = {  # mora → weight (common morae weigh more; no ゐゑを, no ぢづ, no rare youon)
    **{m: 3 for m in "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわ"},
    **{m: 1.5 for m in "がぎぐげござじずぜぞだでどばびぶべぼ"},
    **{m: 0.6 for m in "ぱぴぷぺぽ"},
    **{m: 0.5 for m in ["きゃ", "きゅ", "きょ", "しゃ", "しゅ", "しょ", "ちゃ", "ちゅ", "ちょ", "にゃ", "りょ", "ぴょ", "じゃ", "じょ"]},
}
MORAE = sorted(CV)
WEIGHTS = [CV[m] for m in MORAE]
GEM_OK = set("かきくけこさしすせそたちつてとぱぴぷぺぽ")  # っ only before k, s, t, p
RUDE = ["ちん", "まん", "うんこ", "くそ", "しね", "ばか", "あほ", "ぶす", "でぶ", "はげ", "きも", "うざ", "ころ", "おっぱ",
        "せっく", "えろ", "ぱい", "けつ", "しっこ", "へん"]
VOWEL_SAME = {"a": "あ", "i": "い", "u": "う", "e": "え", "o": "お"}
PARTICLES = set("へにをがはのとでもや")


def vowel(m):
    from common import VOWEL_OF
    return VOWEL_OF.get(m[-1])


def make(rng):
    n = rng.choice([2, 3, 3, 4, 4])
    out = []
    while len(out) < n:
        pos, r = len(out), rng.random()
        free = pos > 0 and out[-1] not in ("ん", "っ")
        if free and pos < n - 1 and r < 0.06:
            out.append("ん")
            continue
        if free and pos < n - 1 and r < 0.12:
            nxt = rng.choices(MORAE, WEIGHTS)[0]
            if nxt[0] in GEM_OK:
                out += ["っ", nxt]
                continue
        if free and r < 0.18:
            v = vowel(out[-1])
            out.append({"o": "う", "e": "い"}.get(v, VOWEL_SAME[v]))
            continue
        out.append(rng.choices(MORAE, WEIGHTS)[0])
    return out


def build(jd, wf_surface, words, kana_items):
    kana_forms = {kata2hira(k) for k in jd.all_kana_forms()}
    taught = [kata2hira(w["kana"]) for w in words]
    rng = random.Random(SEED)
    out, seen, tries = [], set(), 0
    while len(out) < N:
        tries += 1
        if tries > 200000:
            raise RuntimeError("pseudoword generator exhausted")
        ms = make(rng)
        s = "".join(ms)
        if s in seen or ms[0] in ("ん", "っ") or ms[-1] == "っ":
            continue
        seen.add(s)
        rev = "".join(reversed(ms))
        bad = False
        for cand in (s, rev):
            if cand in kana_forms or jd.is_word(cand) or jd.is_word(hira2kata(cand)) or \
                    cand in wf_surface or hira2kata(cand) in wf_surface:
                bad = True
        if bad or any(r in s for r in RUDE):
            continue
        stems = []  # a word next to a particle reads as a phrase (すもう+へ, と+ひじょう)
        if len(ms) >= 3 and ms[-1] in PARTICLES:
            stems.append("".join(ms[:-1]))
        if len(ms) >= 3 and ms[0] in PARTICLES:
            stems.append("".join(ms[1:]))
        if any(t in kana_forms or jd.is_word(t) or jd.is_word(hira2kata(t)) or
               t in wf_surface or hira2kata(t) in wf_surface for t in stems):
            continue
        rom = to_romaji(s)
        if any(v * 3 in rom for v in "aiueo") or "eii" in rom or "ouu" in rom:
            continue  # no triple vowels (へいいい, らああ)
        if any(edit1(s, t)[0] or s == t for t in taught):
            continue
        out.append(s)
    return out
