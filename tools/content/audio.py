"""Audio: render every clip with Open JTalk + HTS voice "Mei", trim, loudness-match, limit peaks to −1 dBFS,
encode MP3 (mono, 22.05 kHz, CBR), check, cache, and pack into src/audio/pack-XX.js classic scripts.

Keys (CONTRACTS §2): kana by sound (k:h:あ, k:k:ティ), words w:0001 (+ w:0001@hi), sentences s:00001.
The build fails when a reading mismatches the intended kana or a decoded clip reaches full scale."""
import base64
import hashlib
import json
import os
import subprocess

import numpy as np

from common import CACHE, BuildError, dumps, hira2kata, kata2hira, morae

SR_OUT = 22050
BITRATE = "32k"  # kana, words, probe words: CBR, as in half 1
LOW_RATE, LOW_CUTOFF = "24k", 8000  # grammar examples, sentences of bands 2–6, every story line (budget; CONTENT.md)
HI_BANDS = (1,)  # words with an @hi clip (half-tone +3); later bands rely on M.audio.has (single file ≤ 30 MiB)
VBR_Q, VBR_CUTOFF = 9, 8000  # tried for sentences: LAME VBR -V9, low-pass held at 8 kHz (off: see VBR_ON)
VBR_ON = False
# Measured (docs/dev/CONTENT.md): on untrimmed test clips VBR -V9 looked 18 % smaller than CBR 32 kbps, but on our
# trimmed clips it averaged 35 kbps (+4 %), so every clip stays CBR 32 kbps. Plain 24 kbps CBR low-passes the
# 4–8 kHz band away (energy ratio 0.09–0.49); forcing its cutoff to 8 kHz keeps the energy (0.80–0.90) but leaves
# spectral holes (log-spectral distance in that band 35 dB vs 22 dB at 32 kbps).
TARGET_LUFS = -20.0
CEILING_DB = -1.0
TOL_LU = 2.0
SPEED = 0.9
HI_TONE = 3.0
PAD_START, PAD_END, FADE = 0.05, 0.08, 0.005
PROC = "v1:%s:%s:%s:%s:%s:%s" % (SR_OUT, BITRATE, TARGET_LUFS, CEILING_DB, PAD_START, PAD_END)
PROC_VBR = "v1:%s:vbr%d-%d:%s:%s:%s:%s" % (SR_OUT, VBR_Q, VBR_CUTOFF, TARGET_LUFS, CEILING_DB, PAD_START, PAD_END)


def is_low(key, fam):
    """Grammar examples, sentences of bands 2–6 and the story lines of every band use LOW_RATE (CONTRACTS-2 §8
    allows a lower speech bitrate for sentences and story lines; the 8 kHz cutoff keeps the band where さ/し/す and
    ち/つ differ). Kana, words, probe words, Ear pairs and the 500 band-1 sentences keep 32 kbps."""
    return (fam in ("gx", "b2", "b3", "b4", "b5", "b6") and key.startswith("s:")) or fam.startswith("st")


def is_vbr(key):
    """Sentences, story lines and Ear clips (CONTRACTS-2 §8 lets them use a lower speech bitrate)."""
    return VBR_ON and (key.startswith(("s:", "sl:", "ea:")) or key.endswith("@slow"))
PACK_LIMIT = 1_000_000  # bytes of JS per pack (≈ 1 MB)
AUDIO_CACHE = os.path.join(CACHE, "audio")


# ---------------------------------------------------------------- signal helpers
def trim(x, sr):
    """Cut leading/trailing silence (10 ms frames 40 dB below the loudest frame), pad, fade."""
    hop = int(sr * 0.01)
    n = len(x) // hop
    if n < 3:
        return x, len(x) / sr
    fr = np.sqrt(np.mean(x[:n * hop].reshape(n, hop) ** 2, axis=1) + 1e-12)
    thr = fr.max() * 10 ** (-40 / 20)
    idx = np.where(fr > thr)[0]
    a, b = idx[0] * hop, (idx[-1] + 1) * hop
    speech = x[a:b].copy()
    f = int(sr * FADE)
    ramp = np.linspace(0, 1, f)
    speech[:f] *= ramp
    speech[-f:] *= ramp[::-1]
    out = np.concatenate([np.zeros(int(sr * PAD_START)), speech, np.zeros(int(sr * PAD_END))])
    return out, (b - a) / sr


def loudness(x, sr, meter):
    dur = len(x) / sr
    xx = np.tile(x, int(np.ceil(1.5 / dur))) if dur < 1.5 else x  # BS.1770 needs 400 ms blocks
    return meter.integrated_loudness(xx)


def limit(x, sr, ceiling):
    """Smooth peak limiter: gain never above what keeps |x| under the ceiling, spread over ±3 ms."""
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g = np.minimum(1.0, ceiling / np.maximum(np.abs(x), 1e-9))
    if g.min() >= 1.0:
        return x, 0.0
    w = int(sr * 0.003) * 2 + 1
    gs = uniform_filter1d(minimum_filter1d(g, size=w), size=w)
    gs = np.minimum(gs, g)
    return x * gs, -20 * np.log10(gs.min())


# ---------------------------------------------------------------- encode / decode
def ffmpeg(args, data):
    p = subprocess.run(["ffmpeg", "-v", "error"] + args, input=data, capture_output=True)
    if p.returncode != 0:
        raise BuildError("ffmpeg failed: " + p.stderr.decode()[:200])
    return p.stdout


def encode(x, sr, vbr=False, low=False):
    rate = ["-q:a", str(VBR_Q), "-cutoff", str(VBR_CUTOFF)] if vbr else \
        (["-b:a", LOW_RATE, "-cutoff", str(LOW_CUTOFF)] if low else ["-b:a", BITRATE])
    return ffmpeg(["-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "pipe:0", "-ar", str(SR_OUT), "-ac", "1",
                   "-c:a", "libmp3lame"] + rate + ["-map_metadata", "-1", "-id3v2_version", "0",
                   "-f", "mp3", "pipe:1"], x.astype(np.float32).tobytes())


def decode(mp3):
    raw = ffmpeg(["-f", "mp3", "-i", "pipe:0", "-f", "f32le", "-ac", "1", "-ar", str(SR_OUT), "pipe:1"], mp3)
    return np.frombuffer(raw, dtype=np.float32)


# ---------------------------------------------------------------- one clip
def render_clip(tts, meter, njd, speed, half_tone, label, low=False):
    labels = tts.pj.make_label(njd)
    vbr = is_vbr(label)
    proc = PROC_VBR if vbr else (PROC.replace(BITRATE, "%s-c%d" % (LOW_RATE, LOW_CUTOFF)) if low else PROC)
    key = hashlib.sha256((proc + "\x00" + str(speed) + "\x00" + str(half_tone) + "\x00" +
                          "\n".join(labels)).encode()).hexdigest()
    mp3p = os.path.join(AUDIO_CACHE, key + ".mp3")
    metap = os.path.join(AUDIO_CACHE, key + ".json")
    if os.path.exists(mp3p) and os.path.exists(metap):
        return open(mp3p, "rb").read(), json.load(open(metap, encoding="utf-8"))
    x, sr = tts.pj.synthesize(labels, speed=speed, half_tone=half_tone)
    if sr != 48000:
        raise BuildError("unexpected sample rate %d" % sr)
    x = np.asarray(x, dtype=np.float64) / 32768.0
    x, speech_dur = trim(x, sr)
    L0 = loudness(x, sr, meter)
    x = x * 10 ** ((TARGET_LUFS - L0) / 20)
    x, gr = limit(x, sr, 10 ** (CEILING_DB / 20))
    L1 = loudness(x, sr, meter)
    peak = 20 * np.log10(np.abs(x).max())
    mp3 = encode(x, sr, vbr, low)
    y = decode(mp3)
    meta = {"label": label, "dur": round(len(x) / sr, 3), "speech": round(speech_dur, 3), "lufs": round(L1, 2),
            "peak": round(float(peak), 2), "peak_dec": round(float(20 * np.log10(np.abs(y).max() + 1e-12)), 2),
            "limit_db": round(float(gr), 2), "bytes": len(mp3)}
    os.makedirs(AUDIO_CACHE, exist_ok=True)
    with open(mp3p, "wb") as fh:
        fh.write(mp3)
    with open(metap, "w", encoding="utf-8") as fh:
        fh.write(dumps(meta))
    return mp3, meta


# ---------------------------------------------------------------- plan of clips
SLOW = 0.7  # @slow variants (Ear pairs)


def plan(data):
    """[(key, text-for-tts, intended reading (hiragana), speed, half_tone, accent or None, group, family)].
    family decides the pack: kana, b1 … b6 (words with their sentences), gx (grammar examples), ear, st1 … st6
    (story lines by band), probe. Packs never mix families (docs/dev/CONTENT.md: which load at start)."""
    clips = []
    seen = set()

    def add(key, text, want, speed, ht, acc, group, fam):
        if key in seen:
            return
        seen.add(key)
        clips.append((key, text, want, speed, ht, acc, group, fam))
    for k in data["kana"]:
        if not k["audio"]:
            continue
        unit = k["audio"].split(":", 2)[2]
        add(k["audio"], hira2kata(unit), kata2hira(unit), SPEED, 0.0, None, "kana", "kana")
    sent_by = {s["id"]: s for s in data["sents"]}
    for w in data["words"]:
        if w["band"] != 1:
            continue
        acc = w["accent"]["n"] if w["accent"] else None
        fam = "b%d" % w["band"]
        for suffix, ht in (("", 0.0), ("@hi", HI_TONE)):
            add(w["audio"] + suffix, w["lemma"], kata2hira(w["kana"]), SPEED, ht, acc, w["id"], fam)
        for sid in w["sents"]:
            s = sent_by[sid]
            add(s["audio"], s["_tts"], s["_reading"], SPEED, 0.0, None, w["id"], fam)
    for s in data["sents"]:
        if s["target"] is None:
            add(s["audio"], s["_tts"], s["_reading"], SPEED, 0.0, None, s["id"], "gx")
    for e in data.get("ear", []):
        for m in (e["a"], e["b"]):
            acc = m.get("_acc")
            add(m["audio"], m["_tts"], kata2hira(m["kana"]), SPEED, 0.0, acc, e["id"], "ear")
            add(m["audio"] + "@slow", m["_tts"], kata2hira(m["kana"]), SLOW, 0.0, acc, e["id"], "ear")
    for pw in data.get("probe", []):
        add(pw["audio"], pw["_tts"], kata2hira(pw["kana"]), SPEED, 0.0, pw.get("_acc"), pw["id"], "probe")
    # later bands: each band's stories, then the next band's words (appending keeps earlier pack names stable)
    stories = data.get("stories", [])
    for band in range(1, 7):
        if band > 1:
            for w in data["words"]:
                if w["band"] == band:
                    acc = w["accent"]["n"] if w["accent"] else None
                    for suffix, ht in (("", 0.0), ("@hi", HI_TONE)):
                        if suffix and band not in HI_BANDS:
                            continue
                        add(w["audio"] + suffix, w["lemma"], kata2hira(w["kana"]), SPEED, ht, acc, w["id"], "b%d" % band)
                    for sid in w["sents"]:
                        s = sent_by[sid]
                        add(s["audio"], s["_tts"], s["_reading"], SPEED, 0.0, None, w["id"], "b%d" % band)
        for st in stories:
            if st["band"] != band:
                continue
            for ln in st["lines"]:
                sp, ht = data["voices"].get(ln["who"] or "", (SPEED, 0.0))
                add(ln["audio"], ln["_tts"], ln["_reading"], sp, ht, None, st["id"], "st%d" % band)
    return clips


def frontend_checked(tts, text, want, acc, log, key):
    """Front-end result whose reading equals `want`; misread single words are given in kana."""
    njd = tts.frontend(text)
    got = tts.reading(njd)
    if got != want:
        alt = want if not text.isascii() else text
        njd2 = tts.frontend(hira2kata(alt) if all("ァ" <= c <= "ヺ" or c == "ー" for c in text) else alt)
        if tts.reading(njd2) != want:
            raise BuildError("%s: TTS reads %s as %s, wanted %s" % (key, text, got, want))
        log.append("%s: TTS read %s as %s; rendered from kana %s" % (key, text, got, alt))
        njd = njd2
    words = [n for n in njd if n["pos"] != "記号"]
    if acc is not None and len(words) == 1 and int(words[0]["acc"]) != acc:
        log.append("%s: accent %s set to the agreed %d (Open JTalk had %s)" % (key, text, acc, words[0]["acc"]))
        njd = tts.with_accent(njd, acc)
    return njd


def build(data, check=False):
    import pyloudnorm
    tts = data["tts"]
    log = data["report"]["log"]
    meter = pyloudnorm.Meter(48000)
    clips = plan(data)
    rendered = {}
    stats = []
    problems = []
    for key, text, want, speed, ht, acc, group, fam in clips:
        njd = frontend_checked(tts, text, want, acc, log, key)
        low = is_low(key, fam)
        mp3, meta = render_clip(tts, meter, njd, speed, ht, key, low)
        if meta["peak"] > CEILING_DB + 0.01 or meta["peak_dec"] >= 0.0:
            problems.append("%s clips (peak %.2f dBFS, decoded %.2f dBFS)" % (key, meta["peak"], meta["peak_dec"]))
        if abs(meta["lufs"] - TARGET_LUFS) > TOL_LU:
            problems.append("%s loudness %.1f LUFS is outside %.0f ± %.0f" % (key, meta["lufs"], TARGET_LUFS, TOL_LU))
        if key.startswith(("s:", "sl:")):
            m = morae("".join(n["pron"].replace("’", "") for n in njd if n["pos"] != "記号"))
            meta = dict(meta, rate=round(m / meta["speech"], 2))
            if not 5.5 <= meta["rate"] <= 8.5:
                log.append("%s speaking rate %.1f morae/s outside 5.5–8.5" % (key, meta["rate"]))
        rendered[key] = mp3
        stats.append((key, group, meta))
    if problems:
        raise BuildError("audio checks failed:\n  " + "\n  ".join(problems))
    packs, index, eager, lazy = pack(clips, rendered)
    return {"packs": packs, "index": index, "eager": eager, "lazy": lazy, "stats": stats,
            "summary": summarise(stats, packs)}


EAGER = ("kana", "b1", "gx", "ear")  # families the Pages build loads at start; the rest load on demand


def pack(clips, rendered):
    """Packs by family in plan order (never mixing families), each ≤ PACK_LIMIT bytes of JS; a group (a word and
    its sentences, a story) never splits. Returns (packs {name: js}, index {key: name}, eager [names], lazy [names])."""
    fams = []
    for key, _, _, _, _, _, group, fam in clips:
        if not fams or fams[-1][0] != fam:
            fams.append((fam, []))
        g = fams[-1][1]
        if not g or g[-1][0] != group:
            g.append((group, []))
        g[-1][1].append(key)
    out, index, eager, lazy, n = {}, {}, [], [], 0
    for fam, groups in fams:
        cur, size = [], 0
        chunks = []
        for group, keys in groups:
            gs = sum(len(base64.b64encode(rendered[k])) + len(k) + 6 for k in keys)
            if cur and size + gs > PACK_LIMIT:
                chunks.append(cur)
                cur, size = [], 0
            cur += keys
            size += gs
        if cur:
            chunks.append(cur)
        for keys in chunks:
            n += 1
            name = "pack-%02d" % n
            obj = {}
            for k in keys:
                obj[k] = base64.b64encode(rendered[k]).decode("ascii")
                index[k] = name
            out[name] = pack_js(obj)
            (eager if fam in EAGER else lazy).append(name)
    return out, index, eager, lazy


def pack_js(obj):
    head = ("// Generated by tools/content/build.py — do not edit by hand.\n"
            "// Speech: Open JTalk (modified BSD) with the HTS voice \"Mei\" by Nagoya Institute of Technology\n"
            "// (CC BY 3.0); clips trimmed, loudness-matched and MP3-encoded. See DATA-LICENSES.md.\n")
    body = ",\n".join("%s:%s" % (json.dumps(k, ensure_ascii=False), json.dumps(v)) for k, v in sorted(obj.items()))
    return (head + "(function (M) { 'use strict';\n"
            "  (M.audioPack || function (o) { M.audioData = Object.assign(M.audioData || {}, o); })({\n" + body + "\n});\n"
            "})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));\n")


def summarise(stats, packs):
    def agg(prefix):
        ms = [m for k, g, m in stats if k.startswith(prefix)]
        if not ms:
            return "none"
        b = [m["bytes"] for m in ms]
        d = [m["dur"] for m in ms]
        return "%d clips, %.1f KB (mean %d B, %.2f s)" % (len(ms), sum(b) / 1024, sum(b) / len(b), sum(d) / len(d))
    rates = [m["rate"] for k, g, m in stats if "rate" in m]
    lim = [m["limit_db"] for k, g, m in stats if m["limit_db"] > 0]
    lufs = [m["lufs"] for k, g, m in stats]
    total_js = sum(len(t.encode()) for t in packs.values())
    return ("kana %s; words %s; @hi %s; sentences %s; MP3 %s mono %d Hz; loudness %.1f–%.1f LUFS; "
            "peaks limited on %d clips (max %.1f dB); sentence rate %.1f–%.1f morae/s (mean %.1f); "
            "%d packs, %.2f MB of JS") % (
        agg("k:"), agg_words(stats, ""), agg_words(stats, "@hi"), agg("s:"), BITRATE, SR_OUT,
        min(lufs), max(lufs), len(lim), max(lim) if lim else 0, min(rates), max(rates), sum(rates) / len(rates),
        len(packs), total_js / 1048576)


def agg_words(stats, suffix):
    ms = [m for k, g, m in stats if k.startswith("w:") and (k.endswith("@hi") if suffix else "@" not in k)]
    b = [m["bytes"] for m in ms]
    d = [m["dur"] for m in ms]
    return "%d clips, %.1f KB (mean %d B, %.2f s)" % (len(ms), sum(b) / 1024, sum(b) / len(b), sum(d) / len(d))
