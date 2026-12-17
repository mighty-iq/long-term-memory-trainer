"""Word for word audio (v2.0, CONTRACTS-5 §1, PLAN-v2 §3): every English practice line and every Piece line (poems,
the speech, the scenes) in several Supertonic 3 English voices (overheard lines in their speaker's voice only), each clip gated on its decoded MP3 by an
open-vocabulary recogniser, packed for the web build (lazy packs) and the single file (compact packs).

Usage (content venv, from the repository root; heavy steps take the machine-wide render lock):
  tmp/venv-content/bin/python tools/content/wfw_audio.py voices          # voice test: every style on a test set
  tmp/venv-content/bin/python tools/content/wfw_audio.py render          # render + gate every clip (resumable)
  tmp/venv-content/bin/python tools/content/wfw_audio.py pack            # write src/audio/wfw-*.js from the cache
  tmp/venv-content/bin/python tools/content/wfw_audio.py pack --check    # fail when the packs differ from the cache

Flow per clip: the line's display text (from src/content/wfw-lines.js through the app's own parser) -> Supertonic 3
(English, 8 steps, a seed per voice, text and attempt; master cached as FLAC by voice, speed, steps, seed and text)
-> the v1.1 processing (trim, 70 Hz high-pass, -16 LUFS, -1.5 dB ceiling; tools/content/audio.py) -> MP3 for both
targets (web: 32 kHz 48 kbps; compact: 16 kHz 24 kbps, 7.5 kHz low-pass) -> both MP3s decoded and transcribed by
Whisper small (English) -> the gate.

The gate (GATE_RULE below): a clip passes when the recogniser hears every word as written: transcript and line are
normalised alike (case, punctuation, contractions, digits as words, a few spelling variants, the cast's names) and
must give the same words, word boundaries aside. A failing clip is rendered once more with another seed; a voice that
still fails is left out for that line (its clip key then falls back to the line's home voice). A line with no passing
clip in any voice stays text-only and is reported. Every shipped clip passed on both decoded MP3s.

Keys: 'en:<line id>' is the line's home voice (its speaker's voice; a Piece's narrator), 'en:<line id>@<voice>' the
same line in another voice. The index file maps keys to web packs and lists each line's voices (M.content.wfwAudio).
"""
import base64
import hashlib
import json
import os
import re
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402

import audio as A  # noqa: E402  (processing, encoding, caches of the v1.1 pipeline)
from common import CACHE, dumps  # noqa: E402

VOICES_DIR = os.path.join(ROOT, "tmp", "voices")
OUT_DIR = os.path.join(ROOT, "src", "audio")
STEPS = 8
SPEED = 0.95  # a touch slower than Supertonic's natural pace: every word must be clear enough to repeat exactly
ATTEMPTS = 2
GATE_VERSION = "wfwgate1"
GATE_RULE = ("every word heard as written: transcript and line normalised alike (case, punctuation, contractions, digits as "
             "words, spelling variants, the cast's names, words that sound the same such as your/you're), word boundaries aside; "
             "word error rate 0 on both decoded MP3s")
WEB = (32000, 48, None)
COMPACT = (16000, 24, 7500)
PACK_LIMIT = 1_000_000
STATE_FILE = os.path.join(CACHE, "wfw-audio.json")
LOCK = "/tmp/machi-heavy-render.lock"

# Styles of Supertonic 3 by median F0 (R8: v0-v4 about 175-210 Hz, v5-v9 about 90-140 Hz). The voice test picks the
# clearest of each group; CAST below is filled from its result (written to the state file and the index header).
FEMALE = ["v0", "v1", "v2", "v3", "v4"]
MALE = ["v5", "v6", "v7", "v8", "v9"]
GENDER = {"ken": "m", "riku": "m", "jun": "m", "sora": "m", "mika": "f", "mari": "f", "emi": "f", "hana": "f", "yuki": "f"}
# narrators of the Pieces (by their author) and speakers who share a scene (they need different voices)
NARRATOR = {"wind": "f", "hope": "f", "gettysburg": "m"}


# ---------------------------------------------------------------- lines (through the app's own parser)
def lines():
    js = r"""
const fs = require('fs'), vm = require('vm'), root = process.argv[1];
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
const load = (r) => vm.runInContext(fs.readFileSync(root + '/' + r, 'utf8'), ctx, { filename: r });
['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/plan.js', 'src/content/wfw-lex.js', 'src/engine/wfw-score.js',
 'src/content/wfw-lines.js', 'src/engine/wfw.js'].forEach(load);
const ix = ctx.M.wfw.index(ctx.M.content), out = [];
ix.lines.forEach((p) => out.push({ id: p.local, text: p.text, who: p.who || '', kind: 'line', band: p.band }));
ix.pieces.forEach((pc) => pc.lines.forEach((p) => out.push({ id: p.local, text: p.text, who: p.who || '', kind: pc.kind, piece: pc.id, band: p.band })));
(ix.over || []).forEach((p) => out.push({ id: p.local, text: p.text, who: p.who || '', kind: 'over', band: 0 }));
process.stdout.write(JSON.stringify(out));
"""
    p = subprocess.run(["node", "-e", js, ROOT], capture_output=True, text=True, check=True)
    return json.loads(p.stdout)


def tts_text(text):
    """What the voice reads: the display text with typographic marks made plain (dashes become pauses)."""
    t = text.replace("\u2019", "'").replace("\u2018", "'").replace("\u201c", '"').replace("\u201d", '"')
    t = re.sub(r"\s*\u2014\s*", ", ", t)
    t = re.sub(r",\s*,", ",", t)
    return re.sub(r"\s+", " ", t).strip().rstrip(",")


# ---------------------------------------------------------------- the recogniser gate
CONTR = {"i've": "i have", "i'm": "i am", "you're": "you are", "isn't": "is not", "don't": "do not", "can't": "can not",
         "won't": "will not", "it's": "it is", "that's": "that is", "we're": "we are", "they're": "they are", "let's": "let us",
         "doesn't": "does not", "didn't": "did not", "aren't": "are not", "wasn't": "was not", "i'll": "i will",
         "you'll": "you will", "we'll": "we will", "there's": "there is", "what's": "what is", "he's": "he is", "she's": "she is",
         "i'd": "i would", "you've": "you have", "we've": "we have", "haven't": "have not", "hasn't": "has not",
         "couldn't": "could not", "shouldn't": "should not", "wouldn't": "would not", "cannot": "can not"}
NUMS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen",
        "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"]
TENS = {"30": "thirty", "40": "forty", "50": "fifty", "60": "sixty", "70": "seventy", "80": "eighty", "90": "ninety"}
SPELL = {"honoured": "honored", "colour": "color", "harbour": "harbor", "favourite": "favorite", "neighbour": "neighbor",
         "grey": "gray", "theatre": "theater", "okay": "ok"}
NAMES = {"hana": ["hannah", "hanna", "hannah's"], "ken": ["kenn"], "mika": ["micah", "mica", "meeka", "mikah"],
         "riku": ["rico", "reiku", "ricu"], "sora": ["zora", "sorah"], "jun": ["june", "joon"], "mari": ["mary", "marie"],
         "emi": ["emmy", "emmie", "amy"], "yuki": ["yukki"]}
_NAME_OF = {v: k for k, vs in NAMES.items() for v in vs}
# words that sound the same: a recogniser cannot tell them apart by ear, so the gate treats them as one (both sides)
SOUND = {"you're": "your", "they're": "there", "their": "there", "it's": "its", "too": "to", "two": "to", "who's": "whose",
         "we're": "were", "hear": "here", "knew": "new", "know": "no", "right": "write", "by": "buy", "bye": "buy",
         "for": "four", "sea": "see", "one": "won", "soar": "sore", "herd": "heard", "whole": "hole", "wait": "weight",
         "piece": "peace", "road": "rode", "rows": "rose", "tail": "tale", "week": "weak", "allowed": "aloud"}
NAME_SOUND = {"ken": ["can"], "emi": ["amy"], "mari": ["mary"], "jun": ["june"]}  # a name and the common word it sounds like


def norm_words(text, names=()):
    """Words of a text for the comparison (both the line and the transcript go through this)."""
    t = text.lower().replace("\u2019", "'").replace("\u2018", "'")
    t = re.sub(r"[\u2014\u2013\-/]", " ", t)
    out = []
    for w in re.findall(r"[a-z0-9']+", t):
        w = w.strip("'")
        if not w:
            continue
        if w in CONTR:
            out.extend(CONTR[w].split())
            continue
        if w.isdigit():
            n = int(w)
            if n <= 20:
                out.append(NUMS[n])
            elif w in TENS:
                out.append(TENS[w])
            else:
                out.append(w)
            continue
        w = SPELL.get(w, w)
        if w in _NAME_OF and _NAME_OF[w] in names:
            w = _NAME_OF[w]
        out.append(w)
    return out


def names_in(text):
    ws = set(norm_words(text))
    return tuple(n for n in NAMES if n in ws)


def by_sound(text, names):
    """Words as they sound: homophones (and a name with the word it sounds like) made one, before contractions expand."""
    t = text.lower().replace("\u2019", "'").replace("\u2018", "'")
    alias = {w: n for n in names for w in NAME_SOUND.get(n, [])}
    out = []
    for w in re.findall(r"[a-z0-9']+", t):
        w = w.strip("'")
        out.append(alias.get(w, SOUND.get(w, w)))
    return norm_words(" ".join(out), names)


def wer(want, got):
    """Word error rate of the transcript against the line, word boundaries aside (0 when the letters agree), also
    comparing words as they sound."""
    nm = names_in(want)
    best = None
    for f in (norm_words, by_sound):
        a, b = f(want, nm), f(got, nm)
        if a == b or "".join(a) == "".join(b):
            return 0.0
        e = _edit(a, b) / max(1, len(a))
        best = e if best is None else min(best, e)
    return best


def _edit(a, b):
    d = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        p = d[:]
        d[0] = i
        for j, cb in enumerate(b, 1):
            d[j] = min(p[j] + 1, d[j - 1] + 1, p[j - 1] + (ca != cb))
    return d[-1]


class Recogniser:
    def __init__(self):
        from faster_whisper import WhisperModel
        self.m = WhisperModel(os.path.join(VOICES_DIR, "whisper-small"), device="cpu", compute_type="int8", cpu_threads=2)

    def hear(self, y, sr):
        import librosa
        a = librosa.resample(np.asarray(y, dtype=np.float32), orig_sr=sr, target_sr=16000) if sr != 16000 else np.asarray(y, dtype=np.float32)
        a = np.concatenate([np.zeros(8000, np.float32), a, np.zeros(8000, np.float32)])
        segs, _ = self.m.transcribe(a, language="en", beam_size=1, temperature=0, condition_on_previous_text=False)
        return " ".join(s.text.strip() for s in segs).strip()


# ---------------------------------------------------------------- rendering
class Engine:
    def __init__(self):
        self.model, self.styles, self.rec, self.meters = None, {}, None, {}
        self.n_synth = self.n_cached = self.n_heard = 0

    def synth(self, style, text, seed):
        from supertonic.loader import load_model, load_voice_style_from_json_file
        if self.model is None:
            self.model = load_model(os.path.join(VOICES_DIR, "supertonic3"), False, intra_op_num_threads=2)
        if style not in self.styles:
            self.styles[style] = load_voice_style_from_json_file(os.path.join(VOICES_DIR, "supertonic3", "voice_styles", style + ".json"))
        np.random.seed(seed)
        w, d = self.model([text], self.styles[style], total_step=STEPS, speed=SPEED, lang="en")
        sr = self.model.sample_rate
        return np.asarray(w[0][:int(d[0] * sr)], dtype=np.float64), int(sr)

    def master(self, style, text, attempt):
        seed = A.seed_of("wfw-en", style, text, SPEED, attempt)
        key = hashlib.sha256(("wfwen1\x00%s\x00%s\x00%s\x00%s\x00%s" % (style, SPEED, STEPS, seed, text)).encode()).hexdigest()
        got = A.cache_read_audio(key)
        if got:
            self.n_cached += 1
            return key, got[0], got[1]
        y, sr = self.synth(style, text, seed)
        A.cache_write_audio(key, y, sr)
        self.n_synth += 1
        return key, y, sr

    def mp3(self, mkey, x, sr, target, compact):
        rate, kbps, cutoff = target
        ek = hashlib.sha256(("wfwenc1\x00%s\x00%s\x00%s\x00%s\x00%s\x00%s\x00%s" % (mkey, A.PROC, rate, kbps, cutoff, sr, compact)).encode()).hexdigest()
        p = A._path(ek, ".mp3")
        if os.path.exists(p):
            return open(p, "rb").read()
        xt = x[int(sr * A.COMPACT_TRIM[0]):len(x) - int(sr * A.COMPACT_TRIM[1])] if compact else x
        data = A.encode(xt, sr, rate, kbps, cutoff)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p + ".tmp", "wb") as fh:
            fh.write(data)
        os.replace(p + ".tmp", p)
        return data

    def heard(self, mp3):
        """Transcript of a decoded MP3 (cached by its bytes)."""
        gk = hashlib.sha256(mp3 + GATE_VERSION.encode()).hexdigest()
        g = A.cache_json(gk, ".json")
        if g:
            return g["heard"]
        if self.rec is None:
            self.rec = Recogniser()
        y = A.decode(mp3, 16000)
        if float(np.abs(y).max()) >= 1.0:
            raise SystemExit("a clip decodes to full scale")
        self.n_heard += 1
        return A.cache_json(gk, ".json", {"heard": self.rec.hear(y, 16000)})["heard"]

    def clip(self, style, line, attempt, both=True):
        """Render, process, encode and gate one clip. Returns a record (mp3 bytes under 'web' and 'compact')."""
        import pyloudnorm
        text = tts_text(line["text"])
        mkey, y, sr = self.master(style, text, attempt)
        meter = self.meters.setdefault(sr, pyloudnorm.Meter(sr))
        x, meta = A.process(y, sr, meter)
        web = self.mp3(mkey, x, sr, WEB, False)
        comp = self.mp3(mkey, x, sr, COMPACT, True) if both else None
        hw = self.heard(web)
        w1 = wer(line["text"], hw)
        hc, w2 = (self.heard(comp), None) if comp is not None and w1 == 0 else (None, None)
        if hc is not None:
            w2 = wer(line["text"], hc)
        ok = w1 == 0 and (not both or w2 == 0)
        words = len(norm_words(line["text"]))
        return {"style": style, "attempt": attempt, "ok": ok, "wer": [round(w1, 3), None if w2 is None else round(w2, 3)], "heard": [hw, hc],
                "dur": meta["dur"], "speech": meta["speech"], "lufs": meta["lufs"], "wps": round(words / max(0.3, meta["speech"]), 2),
                "web": web, "compact": comp, "mkey": mkey}


def locked(fn):
    """Run fn under the machine-wide heavy-render lock (other renders wait; browser tests stay outside it)."""
    import fcntl
    fh = open(LOCK, "w")
    print("waiting for the render lock %s …" % LOCK, flush=True)
    fcntl.flock(fh, fcntl.LOCK_EX)
    try:
        return fn()
    finally:
        fcntl.flock(fh, fcntl.LOCK_UN)
        fh.close()


def load_state():
    return json.load(open(STATE_FILE, encoding="utf-8")) if os.path.exists(STATE_FILE) else {"clips": {}}


def save_state(st):
    os.makedirs(CACHE, exist_ok=True)
    with open(STATE_FILE + ".tmp", "w", encoding="utf-8") as fh:
        fh.write(dumps(st))
    os.replace(STATE_FILE + ".tmp", STATE_FILE)


# ---------------------------------------------------------------- voice test
TEST_IDS = ["e101", "e106", "e111", "e118", "e202", "e206", "e211", "e217", "e221", "e305", "e311", "e316",
            "wind.3", "hope.7", "gettysburg.9", "key.1"]


def voice_test():
    eng, ls = Engine(), {l["id"]: l for l in lines()}
    test = [ls[i] for i in TEST_IDS if i in ls]
    if len(test) < 12:  # ids changed: take a spread of the lines instead
        allv = list(ls.values())
        test = [allv[int(i * len(allv) / 16)] for i in range(16)]
    res = {}
    t0 = time.time()
    for style in FEMALE + MALE:
        rows = [eng.clip(style, l, 1, both=False) for l in test]
        res[style] = {"pass": round(float(np.mean([r["ok"] for r in rows])), 3), "wer": round(float(np.mean([r["wer"][0] for r in rows])), 3),
                      "wps": round(float(np.median([r["wps"] for r in rows])), 2), "fails": [[l["id"], r["heard"][0]] for l, r in zip(test, rows) if not r["ok"]]}
        print("%s pass %.2f wer %.3f words/s %.2f (%.0f s)" % (style, res[style]["pass"], res[style]["wer"], res[style]["wps"], time.time() - t0), flush=True)
    rank = lambda group: sorted(group, key=lambda v: (-res[v]["pass"], res[v]["wer"], v))
    chosen = {"f": rank(FEMALE)[:3], "m": rank(MALE)[:3]}
    st = load_state()
    st["test"] = {"ids": [l["id"] for l in test], "styles": res, "chosen": chosen, "rule": GATE_RULE, "speed": SPEED, "steps": STEPS}
    st["voices"] = chosen
    save_state(st)
    print("chosen: female %s, male %s" % (chosen["f"], chosen["m"]), flush=True)
    return st


# ---------------------------------------------------------------- the cast: a home voice per speaker and Piece
def cast(voices, ls):
    F, Mv = voices["f"], voices["m"]
    home = {}
    fem = [s for s in sorted(GENDER) if GENDER[s] == "f"]
    mal = [s for s in sorted(GENDER) if GENDER[s] == "m"]
    for i, s in enumerate(fem):
        home[s] = F[i % len(F)]
    for i, s in enumerate(mal):
        home[s] = Mv[i % len(Mv)]
    # speakers who share a scene never share a voice
    scenes = {}
    for l in ls:
        if l["kind"] == "scene" and l["who"]:
            scenes.setdefault(l["piece"], set()).add(l["who"])
    for pc, who in sorted(scenes.items()):
        used = set()
        for s in sorted(who):
            if home[s] in used:
                pool = F if GENDER[s] == "f" else Mv
                home[s] = next((v for v in pool if v not in used), home[s])
            used.add(home[s])
    pieces = {pc: (F if g == "f" else Mv)[i % 2] for i, (pc, g) in enumerate(sorted(NARRATOR.items()))}
    return home, pieces


def plan(st):
    ls = lines()
    home, pieces = cast(st["voices"], ls)
    out = []
    for l in ls:
        g = GENDER.get(l["who"]) if l["who"] else NARRATOR.get(l.get("piece"), "f")
        h = home[l["who"]] if l["who"] else pieces.get(l.get("piece"), st["voices"][g][0])
        others = [v for v in st["voices"][g] if v != h] if l["kind"] != "over" else []  # an overheard line: its speaker's voice only
        out.append((l, [h] + others))
    return out, home, pieces


# ---------------------------------------------------------------- full render
def render():
    st = load_state()
    if not st.get("voices"):
        raise SystemExit("run the voice test first (wfw_audio.py voices)")
    eng = Engine()
    todo, home, pieces = plan(st)
    st["cast"] = {"speakers": home, "pieces": pieces}
    t0, n, fails = time.time(), 0, []
    total = sum(len(v) for _, v in todo)
    for l, vs in todo:
        for style in vs:
            k = l["id"] + "|" + style
            old = st["clips"].get(k)
            if old and old.get("text") == l["text"] and old.get("rule") == GATE_VERSION and old.get("ok"):
                n += 1
                continue
            # a clip that failed before is checked again (renders and transcripts are cached; the comparison may have
            # learned a homophone since)
            rec = None
            for attempt in range(1, ATTEMPTS + 1):
                rec = eng.clip(style, l, attempt)
                if rec["ok"]:
                    break
            st["clips"][k] = {"text": l["text"], "rule": GATE_VERSION, "ok": rec["ok"], "attempt": rec["attempt"], "wer": rec["wer"], "heard": rec["heard"],
                              "dur": rec["dur"], "lufs": rec["lufs"], "wps": rec["wps"], "mkey": rec["mkey"]}
            if not rec["ok"]:
                fails.append(k)
            n += 1
            save_state(st)
            if n % 10 == 0:
                print("  clips %d/%d (%.0f s; synth %d, cached %d, heard %d; failed so far %d)" % (n, total, time.time() - t0, eng.n_synth, eng.n_cached, eng.n_heard, len(fails)), flush=True)
    save_state(st)
    bad = [k for k, v in st["clips"].items() if not v["ok"]]
    print("render done: %d clips, %d failed the gate after %d attempts: %s" % (len(st["clips"]), len(bad), ATTEMPTS, bad), flush=True)
    return st


# ---------------------------------------------------------------- packs
HEAD = ("// Generated by tools/content/wfw_audio.py — do not edit by hand.\n"
        "// Speech: Supertonic 3 English voices (Supertone Inc.; model under the BigScience OpenRAIL-M licence, sample code MIT);\n"
        "// machine-generated; clips trimmed, loudness-matched and MP3-encoded; every clip passed the recogniser gate.\n"
        "// Credits: DATA-LICENSES.md and the Sources screen.\n")


def pack_js(obj):
    body = ",\n".join("%s:%s" % (json.dumps(k), json.dumps(v)) for k, v in sorted(obj.items()))
    return (HEAD + "(function (M) { 'use strict';\n"
            "  (M.audioPack || function (o) { M.audioData = Object.assign(M.audioData || {}, o); })({\n" + body + "\n});\n"
            "})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));\n")


def packs_of(groups, data, prefix):
    """groups: [[keys of one line]] in order → ({name: js}, {key: name}); a line never splits, each pack ≤ PACK_LIMIT."""
    out, index, cur, size, n = {}, {}, [], 0, 0

    def flush():
        nonlocal cur, size, n
        if not cur:
            return
        n += 1
        name = "%s%02d" % (prefix, n)
        out[name] = pack_js({k: base64.b64encode(data[k]).decode("ascii") for k in cur})
        for k in cur:
            index[k] = name
        cur, size = [], 0
    for keys in groups:
        gs = sum(len(base64.b64encode(data[k])) + len(k) + 6 for k in keys)
        if cur and size + gs > PACK_LIMIT:
            flush()
        cur += keys
        size += gs
    flush()
    return out, index


def pack(check=False):
    st = load_state()
    if not st.get("clips"):
        raise SystemExit("nothing rendered yet (wfw_audio.py render)")
    eng = Engine()
    todo, home, pieces = plan(st)
    web, comp, groups, lines_out, missing = {}, {}, [], {}, []
    for l, vs in todo:
        ok = [v for v in vs if (st["clips"].get(l["id"] + "|" + v) or {}).get("ok") and st["clips"][l["id"] + "|" + v].get("text") == l["text"]]
        if not ok:
            missing.append(l["id"])
            continue
        keys = []
        for i, v in enumerate(ok):
            c = st["clips"][l["id"] + "|" + v]
            rec = eng.clip(v, l, c["attempt"])  # every step is cached: this only reads the MP3s back (and re-checks the gate)
            if not rec["ok"]:
                raise SystemExit("%s in %s no longer passes the gate" % (l["id"], v))
            k = "en:" + l["id"] + ("" if i == 0 else "@" + v)
            web[k], comp[k] = rec["web"], rec["compact"]
            keys.append(k)
        groups.append(keys)
        lines_out[l["id"]] = ok
    wpacks, windex = packs_of(groups, web, "wfw-")
    cpacks, _ = packs_of(groups, comp, "wfw-c")
    t = st.get("test", {})
    res = t.get("styles", {})
    info = {"voices": st["voices"], "lines": lines_out, "rule": GATE_RULE,
            "test": {v: {"pass": r["pass"], "wer": r["wer"]} for v, r in res.items()}}
    idx = (HEAD.replace("every clip passed the recogniser gate.", "every clip passed the recogniser gate (rule in wfwAudio.rule).") +
           "// Voices chosen by the voice test (pass rate of the gate on %d test lines, then mean word error): female %s, male %s.\n"
           % (len(t.get("ids", [])), ", ".join(st["voices"]["f"]), ", ".join(st["voices"]["m"])) +
           "(function (M) { 'use strict';\n  M.content = M.content || {};\n"
           "  M.content.audioIndex = Object.assign(M.content.audioIndex || {}, " + json.dumps(windex, sort_keys=True) + ");\n"
           "  M.content.wfwAudio = " + json.dumps(info, sort_keys=True) + ";\n"
           "})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));\n")
    files = {os.path.join(OUT_DIR, n + ".js"): js for n, js in list(wpacks.items()) + list(cpacks.items())}
    files[os.path.join(OUT_DIR, "wfw-index.js")] = idx
    frag_path = os.path.join(ROOT, "src", "manifest.d", "w3.json")
    frag = json.load(open(frag_path, encoding="utf-8")) if os.path.exists(frag_path) else {}
    frag["content"] = [x for x in frag.get("content", []) if not x.startswith("src/audio/wfw-")] + ["src/audio/wfw-index.js"]
    frag["audioLazy"] = ["src/audio/%s.js" % n for n in sorted(wpacks)]
    frag["audioCompact"] = ["src/audio/%s.js" % n for n in sorted(cpacks)]
    files[frag_path] = json.dumps(frag, indent=2) + "\n"
    old = sorted(f for f in os.listdir(OUT_DIR) if re.match(r"wfw-(c?\d+|index)\.js$", f))
    stale = [os.path.join(OUT_DIR, f) for f in old if os.path.join(OUT_DIR, f) not in files]
    if check:
        bad = [f for f, js in files.items() if not os.path.exists(f) or open(f, encoding="utf-8").read() != js] + stale
        if bad:
            raise SystemExit("stale Word for word audio files: %s" % [os.path.relpath(f, ROOT) for f in bad])
        print("wfw audio: packs match the cache (%d web, %d compact, %d lines, %d clips)" % (len(wpacks), len(cpacks), len(lines_out), len(web)))
        return
    for f in stale:
        os.remove(f)
    for f, js in files.items():
        with open(f + ".tmp", "w", encoding="utf-8") as fh:
            fh.write(js)
        os.replace(f + ".tmp", f)
    mb = lambda d: sum(len(x.encode()) for x in d.values()) / 1048576
    print("wfw audio: %d lines with audio, %d clips; text only (no voice passed): %s; web %.2f MiB in %d packs, compact %.2f MiB in %d packs"
          % (len(lines_out), len(web), missing or "none", mb(wpacks), len(wpacks), mb(cpacks), len(cpacks)), flush=True)


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "voices":
        locked(voice_test)
    elif cmd == "render":
        locked(render)
    elif cmd == "pack":
        pack(check="--check" in sys.argv)
    else:
        raise SystemExit(__doc__)
