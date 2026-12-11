"""Audio (v1.1): render every clip with its cast voice, gate the neural ones, process, encode for two targets, pack.

Flow per clip
  plan() -> route() picks the voice (voices.py: mixed / classic / today) and an accent-exact fallback
  -> master render (cached, native rate, 16-bit FLAC)           [HTS voices: labels from the checked front end;
                                                                  neural: Supertonic text + seed]
  -> neural clips: recogniser round trip + accent comparison (gates.py, cached next to the master); a clip that
     fails either, or whose voice failed its voice gate, is replaced by its fallback render
  -> process: trim, 70 Hz high-pass, −16 LUFS, −1.5 dB ceiling
  -> encode (cached): "web" (lazy packs: sentences and stories 48 kbps at 32 kHz, words and kana 40 kbps at 24 kHz)
                      and "compact" (single file: words and kana 32 kbps at 22.05 kHz, sentences and stories
                      24 kbps at 16 kHz); MP3 only
  -> packs per target (≤ 1 MB of JS each, never mixing families) and a manifest of what voiced each clip.

Keys (CONTRACTS §2): kana by sound (k:h:あ), words w:0001 (+ @hi), sentences s:00001, story lines sl:SS-EE-n,
Ear ea:NN:a|b (+ @slow), probe words p:001. The build fails when a reading mismatches the intended kana, a
decoded clip reaches full scale, a clip is missing, or a clip has no licence row."""
import base64
import hashlib
import json
import os
import subprocess
import time

import numpy as np

import voices as V
from common import CACHE, BuildError, dumps, hira2kata, kata2hira, morae

SPEED = 0.9
SLOW = 0.7  # @slow variants (Ear pairs)
HI_BANDS = (1,)  # words with an @hi clip; later bands rely on M.audio.has (single file ≤ 30 MiB)
TARGET_LUFS = -16.0
CEILING_DB = -1.5
HP_HZ = 70.0
TOL_LU = 2.0
PAD_START, PAD_END, FADE = 0.05, 0.08, 0.005
NEURAL_STEPS = 8
LINE_ACCENT_MIN = 0.15  # story lines: accent score below this falls back (character continuity; sentences use the voice's mark)
COMPACT_TRIM = (0.02, 0.04)  # seconds cut from the pads of compact clips (the single file must stay ≤ 30 MiB)
COMPACT_SKIP = ("ec",)  # families left out of the compact packs: echo story lines are text-only in the single file
PROC = "v4:lufs%s:ceil%s:hp%s:pads%s,%s" % (TARGET_LUFS, CEILING_DB, HP_HZ, PAD_START, PAD_END)
# (sample rate, kbps, lowpass cutoff or None) per target and class; words = kana, words, Ear, probe
TARGETS = {
    "web": {"word": (24000, 40, None), "sent": (32000, 48, None)},
    "compact": {"word": (22050, 32, None), "sent": (16000, 24, 7500)},
}
SR_CHECK = 22050  # decoded for the clip checks and the Ear pitch check
PACK_LIMIT = 1_000_000  # bytes of JS per pack (≈ 1 MB)
EAGER = ("kana", "b1", "gx", "ear")  # families the Pages build loads at start; the rest load on demand
AUDIO_CACHE = os.path.join(CACHE, "audio2")
STEPS_FILE = os.path.join(CACHE, "voice-gates.json")


class Clip:
    __slots__ = ("key", "text", "want", "speed", "ht", "acc", "group", "fam", "who", "kind")

    def __init__(self, key, text, want, speed, ht, acc, group, fam, who=None, kind="sent"):
        self.key, self.text, self.want, self.speed, self.ht, self.acc = key, text, want, speed, ht, acc
        self.group, self.fam, self.who, self.kind = group, fam, who, kind

    @property
    def cls(self):
        return "sent" if self.kind in ("sent", "line") else "word"


# ---------------------------------------------------------------- plan of clips
def plan(data):
    """Clips in pack order. Families decide the pack: kana, b1 … b6 (words with their sentences), gx (grammar
    examples), ear, st1 … st6 (story lines by band), probe. Packs never mix families."""
    clips, seen = [], set()

    def add(key, text, want, speed, ht, acc, group, fam, who=None, kind="sent"):
        if key in seen:
            return
        seen.add(key)
        clips.append(Clip(key, text, want, speed, ht, acc, group, fam, who, kind))
    for k in data["kana"]:
        if not k["audio"]:
            continue
        unit = k["audio"].split(":", 2)[2]
        add(k["audio"], hira2kata(unit), kata2hira(unit), SPEED, 0.0, None, "kana", "kana", kind="kana")
    sent_by = {s["id"]: s for s in data["sents"]}

    def word_clips(w, fam):
        acc = w["accent"]["n"] if w["accent"] else None
        add(w["audio"], w["lemma"], kata2hira(w["kana"]), SPEED, 0.0, acc, w["id"], fam, kind="word")
        if w["band"] in HI_BANDS:
            add(w["audio"] + "@hi", w["lemma"], kata2hira(w["kana"]), SPEED, 0.0, acc, w["id"], fam, kind="hi")
        for sid in w["sents"]:
            s = sent_by[sid]
            add(s["audio"], s["_tts"], s["_reading"], SPEED, 0.0, None, w["id"], fam)
    for w in data["words"]:
        if w["band"] == 1:
            word_clips(w, "b1")
    for s in data["sents"]:
        if s["target"] is None:
            add(s["audio"], s["_tts"], s["_reading"], SPEED, 0.0, None, s["id"], "gx")
    for e in data.get("ear", []):
        for m in (e["a"], e["b"]):
            acc = m.get("_acc")
            add(m["audio"], m["_tts"], kata2hira(m["kana"]), SPEED, 0.0, acc, e["id"], "ear", kind="ear")
            add(m["audio"] + "@slow", m["_tts"], kata2hira(m["kana"]), SLOW, 0.0, acc, e["id"], "ear", kind="slow")
    for pw in data.get("probe", []):
        add(pw["audio"], pw["_tts"], kata2hira(pw["kana"]), SPEED, 0.0, pw.get("_acc"), pw["id"], "probe", kind="probe")
    stories = data.get("stories", [])
    for band in range(1, 7):
        if band > 1:
            for w in data["words"]:
                if w["band"] == band:
                    word_clips(w, "b%d" % band)
        for st in stories:
            if st["band"] != band or st.get("echo"):
                continue
            for ln in st["lines"]:
                sp, ht = data["voices"].get(ln["who"] or "", (SPEED, 0.0))
                add(ln["audio"], ln["_tts"], ln["_reading"], sp, ht, None, st["id"], "st%d" % band, who=ln["who"] or "", kind="line")
    # echo stories (field echo: 1) come last in their own family "ec", so every earlier pack keeps its name
    for st in stories:
        if st.get("echo"):
            for ln in st["lines"]:
                sp, ht = data["voices"].get(ln["who"] or "", (SPEED, 0.0))
                add(ln["audio"], ln["_tts"], ln["_reading"], sp, ht, None, st["id"], "ec", who=ln["who"] or "", kind="line")
    return clips


# ---------------------------------------------------------------- cast and routing
def read_cast():
    """data/cast.tsv: `narration|<speaker>` -> neural voice; `sentences` -> comma-separated rotation; per option."""
    from common import DATA, read_tsv
    path = os.path.join(DATA, "cast.tsv")
    cast = {"speakers": {}, "sentences": []}
    for _, c in read_tsv(path, 2):
        if c[0] == "sentences":
            cast["sentences"] = [x for x in c[1].split(",") if x]
        else:
            cast["speakers"][c[0]] = c[1]
    return cast


# classic cast: accent-exact voices only (F01 has no half-tone shift: it varies by style and rate; Mei by half-tone)
CLASSIC = {"": "f01n", "yuki": "f01h", "ken": "mei", "mika": "f01h", "riku": "mei", "aya": "f01n", "nao": "mei",
           "emi": "f01h", "taku": "mei", "mari": "f01n", "jun": "mei"}


class Route:
    __slots__ = ("voice", "speed", "ht", "fallback", "fspeed", "fht")

    def __init__(self, voice, speed, ht, fallback=None, fspeed=None, fht=0.0):
        self.voice, self.speed, self.ht = voice, speed, ht
        self.fallback, self.fspeed, self.fht = fallback, fspeed, fht


def route(clip, opt, cast, passed):
    """Primary voice and accent-exact fallback of a clip. `passed`: neural voices that passed their voice gate."""
    if opt == "today":
        return Route("mei", clip.speed, clip.ht)
    if clip.kind in ("kana", "word", "ear", "slow", "probe"):
        return Route("f01n", clip.speed, 0.0)
    if clip.kind == "hi":
        return Route("mei", clip.speed, 0.0)
    who = clip.who or ""
    if opt == "classic":
        v = CLASSIC.get(who, "f01n") if clip.kind == "line" else ("f01n", "mei")[int(clip.key.split(":")[1]) % 2]
        return Route(v, clip.speed, clip.ht if v == "mei" else 0.0)
    # mixed: neural voices, accent-exact fallback
    if clip.kind == "line":
        nv = cast["speakers"].get(who or "narration")
        if nv not in passed:
            nv = next((x for x in cast["sentences"] if x in passed), None)
        return Route(nv, clip.speed, 0.0, "mei", clip.speed, clip.ht) if nv else Route("mei", clip.speed, clip.ht)
    pool = [x for x in cast["sentences"] if x in passed]
    if not pool:
        return Route("f01n", clip.speed, 0.0)
    return Route(pool[int(clip.key.split(":")[1]) % len(pool)], clip.speed, 0.0, "f01n", clip.speed, 0.0)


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


def highpass(x, sr):
    from scipy.signal import butter, sosfilt
    return sosfilt(butter(2, HP_HZ, "hp", fs=sr, output="sos"), x)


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


def process(x, sr, meter):
    """Master → clip: trim, high-pass, loudness, ceiling. Returns (x, meta)."""
    x, speech_dur = trim(np.asarray(x, dtype=np.float64), sr)
    x = highpass(x, sr)
    L0 = loudness(x, sr, meter)
    x = x * 10 ** ((TARGET_LUFS - L0) / 20)
    x, gr = limit(x, sr, 10 ** (CEILING_DB / 20))
    L1 = loudness(x, sr, meter)
    for _ in range(6):  # peaky clips lose loudness in the limiter: add the missing gain and limit again
        if L1 >= TARGET_LUFS - 0.3:
            break
        x = x * 10 ** ((TARGET_LUFS - L1) / 20)
        x, g2 = limit(x, sr, 10 ** (CEILING_DB / 20))
        gr = max(gr, g2)
        L1 = loudness(x, sr, meter)
    return x, {"dur": round(len(x) / sr, 3), "speech": round(speech_dur, 3), "lufs": round(L1, 2),
               "peak": round(float(20 * np.log10(np.abs(x).max() + 1e-12)), 2), "limit_db": round(float(gr), 2)}


# ---------------------------------------------------------------- encode / decode
def ffmpeg(args, data):
    p = subprocess.run(["ffmpeg", "-v", "error"] + args, input=data, capture_output=True)
    if p.returncode != 0:
        raise BuildError("ffmpeg failed: " + p.stderr.decode()[:200])
    return p.stdout


def encode(x, sr, rate, kbps, cutoff=None):
    extra = ["-cutoff", str(cutoff)] if cutoff else []
    return ffmpeg(["-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "pipe:0", "-ar", str(rate), "-ac", "1",
                   "-c:a", "libmp3lame", "-b:a", "%dk" % kbps] + extra + ["-map_metadata", "-1", "-id3v2_version", "0",
                   "-f", "mp3", "pipe:1"], x.astype(np.float32).tobytes())


def decode(mp3, rate=SR_CHECK):
    raw = ffmpeg(["-f", "mp3", "-i", "pipe:0", "-f", "f32le", "-ac", "1", "-ar", str(rate), "pipe:1"], mp3)
    return np.frombuffer(raw, dtype=np.float32)


def resample(x, sr, rate):
    from scipy.signal import resample_poly
    from math import gcd
    g = gcd(int(sr), int(rate))
    return resample_poly(x, int(rate) // g, int(sr) // g)


# ---------------------------------------------------------------- caches
def _path(key, ext):
    return os.path.join(AUDIO_CACHE, key[:2], key + ext)


def cache_read_audio(key):
    import soundfile as sf
    p = _path(key, ".flac")
    if not os.path.exists(p):
        return None
    y, sr = sf.read(p, dtype="float64")
    return y, sr


def cache_write_audio(key, y, sr):
    import soundfile as sf
    p = _path(key, ".flac")
    os.makedirs(os.path.dirname(p), exist_ok=True)
    peak = float(np.abs(y).max()) if len(y) else 0.0
    if peak > 0.98:
        y = y * (0.98 / peak)
    tmp = p + ".tmp"
    sf.write(tmp, y, sr, subtype="PCM_16", format="FLAC")
    os.replace(tmp, p)


def cache_json(key, ext, obj=None):
    p = _path(key, ext)
    if obj is None:
        return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else None
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p + ".tmp", "w", encoding="utf-8") as fh:
        fh.write(dumps(obj))
    os.replace(p + ".tmp", p)
    return obj


def seed_of(*parts):
    return int(hashlib.sha256("\x00".join(str(x) for x in parts).encode()).hexdigest()[:8], 16)


class Renderer:
    """Master renders (cached) of one text in one voice."""

    def __init__(self, tts):
        self.tts, self.eng = tts, V.Engines()
        self.recogniser = None
        self.n_synth = self.n_cached = 0

    def hts(self, vid, njd, speed, ht=0.0):
        labels = self.tts.pj.make_label(njd)
        key = hashlib.sha256(("hts2\x00%s\x00%s\x00%s\x00" % (vid, speed, ht) + "\n".join(labels)).encode()).hexdigest()
        got = cache_read_audio(key)
        if got:
            self.n_cached += 1
            return key, got[0], got[1]
        y, sr = self.eng.synth_hts(vid, labels, speed, ht)
        cache_write_audio(key, y, sr)
        self.n_synth += 1
        return key, y, sr

    def neural(self, vid, text, speed):
        key = hashlib.sha256(("neural2\x00%s\x00%s\x00%s\x00%s" % (vid, speed, NEURAL_STEPS, text)).encode()).hexdigest()
        got = cache_read_audio(key)
        if got:
            self.n_cached += 1
            return key, got[0], got[1]
        y, sr = self.eng.synth_neural(vid, text, speed, NEURAL_STEPS, seed_of(vid, text, speed))
        cache_write_audio(key, y, sr)
        self.n_synth += 1
        return key, y, sr

    def gate(self, mkey, y, sr, want, ref_key, ref_y, ref_sr):
        """Round trip and accent score of a neural master (cached beside it)."""
        import gates as G
        gk = hashlib.sha256((mkey + "\x00" + ref_key + "\x00gate2").encode()).hexdigest()
        g = cache_json(gk, ".json")
        if g:
            return g
        if self.recogniser is None:
            self.recogniser = G.Recogniser()
        c, heard = self.recogniser.check(y, sr, want)
        a = G.accent_score(G.f0_contour(y, sr), G.f0_contour(ref_y, ref_sr))
        return cache_json(gk, ".json", {"cer": round(c, 3), "heard": heard, "accent": None if a is None else round(a, 3)})


# ---------------------------------------------------------------- voice gate (per neural voice)
def voice_gate(data, rend, clips, log):
    """Which neural voices may be cast: each is rendered on a fixed test set of sentences and must pass the round trip
    at a rate not far below the accent-exact control's and keep its accent scores above the mismatch level.
    Cached in tmp/content-cache/voice-gates.json by the test set and the thresholds."""
    import gates as G
    sents = [c for c in clips if c.kind == "sent" and c.fam != "gx"]
    n = 40
    test = [sents[int(i * len(sents) / n)] for i in range(n)]
    sig = hashlib.sha256((PROC + "|" + ",".join(c.key for c in test) + "|%s|%s|%s|%s" % (G.CER_MAX, G.ACCENT_CLAMP, G.ACCENT_PCT, NEURAL_STEPS)).encode()).hexdigest()[:16]
    if os.path.exists(STEPS_FILE):
        old = json.load(open(STEPS_FILE, encoding="utf-8"))
        if old.get("sig") == sig:
            return old
    refs = {}
    for c in test:
        njd = frontend_checked(rend.tts, c.text, c.want, c.acc, [], c.key)
        refs[c.key] = (njd,) + rend.hts("f01n", njd, c.speed)
    from common import kata2hira as k2h  # noqa: F401
    ctrl_ok = 0
    out = {"sig": sig, "test": [c.key for c in test], "voices": {}}
    ref_f0 = {k: G.f0_contour(v[2], v[3]) for k, v in refs.items()}
    for vid, rec in V.VOICES.items():
        if rec["engine"] != "neural":
            continue
        rows = []
        for c in test:
            njd, rkey, ry, rsr = refs[c.key]
            mkey, y, sr = rend.neural(vid, c.text, c.speed)
            gg = cache_json(hashlib.sha256((mkey + "\x00vg2").encode()).hexdigest(), ".json")
            if not gg:
                if rend.recogniser is None:
                    rend.recogniser = G.Recogniser()
                cr, heard = rend.recogniser.check(y, sr, c.want)
                gg = cache_json(hashlib.sha256((mkey + "\x00vg2").encode()).hexdigest(), ".json", {"cer": round(cr, 3), "heard": heard})
            rows.append((c.key, gg["cer"], G.f0_contour(y, sr)))
        own = [G.accent_score(r[2], ref_f0[r[0]]) for r in rows]
        cross = [G.accent_score(rows[i][2], ref_f0[test[(i + k) % n].key]) for i in range(n) for k in (1, 7, 13)]
        rate = float(np.mean([r[1] <= G.CER_MAX for r in rows]))
        own_v = [o for o in own if o is not None]
        out["voices"][vid] = {"pass_rate": round(rate, 3), "cer_mean": round(float(np.mean([r[1] for r in rows])), 3),
                              "accent_own": round(float(np.mean(own_v)), 3) if own_v else None,
                              "accent_cross": round(float(np.mean([c for c in cross if c is not None])), 3) if any(c is not None for c in cross) else None,
                              "accent_min": round(G.accent_threshold(own), 3)}
        print("voice gate %s: round-trip pass %.2f, accent own %.2f, pass mark %.2f" % (vid, rate, out["voices"][vid]["accent_own"] or 0,
                                                                                    out["voices"][vid]["accent_min"]), flush=True)
    # control: the accent-exact voice through the same recogniser on the same texts
    ctrl = []
    for c in test:
        njd, rkey, ry, rsr = refs[c.key]
        gg = cache_json(hashlib.sha256((rkey + "\x00vg2").encode()).hexdigest(), ".json")
        if not gg:
            if rend.recogniser is None:
                rend.recogniser = G.Recogniser()
            cr, heard = rend.recogniser.check(ry, rsr, c.want)
            gg = cache_json(hashlib.sha256((rkey + "\x00vg2").encode()).hexdigest(), ".json", {"cer": round(cr, 3), "heard": heard})
        ctrl.append(gg["cer"] <= G.CER_MAX)
    out["control_pass_rate"] = round(float(np.mean(ctrl)), 3)
    bar = max(0.80, out["control_pass_rate"] - 0.10)
    out["bar"] = round(bar, 3)
    for vid, r in out["voices"].items():
        r["ok"] = bool(r["pass_rate"] >= bar)
    os.makedirs(CACHE, exist_ok=True)
    with open(STEPS_FILE, "w", encoding="utf-8") as fh:
        fh.write(dumps(out))
    log.append("voice gate: control (accent-exact voice) round-trip pass %.2f, bar %.2f; passed: %s; failed: %s" % (
        out["control_pass_rate"], bar, ",".join(v for v, r in out["voices"].items() if r["ok"]) or "none",
        ",".join(v for v, r in out["voices"].items() if not r["ok"]) or "none"))
    return out


# ---------------------------------------------------------------- front end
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


_READINGS = {}


def neural_text(jd, njd, text):
    """Text for the neural voice (N1). The recogniser gate turns its transcript into kana with Open JTalk, so it cannot
    see a neural voice misreading a kanji word. So every kanji word whose written form has more than one reading in
    JMdict, or whose reading here is not among them, is sent in kana (hiragana of the front end's reading); other
    words keep their kanji (prosody cues). Returns (text for the voice, number of words replaced)."""
    from common import has_kanji
    out, n = [], 0
    for nd in njd:
        surf = nd["string"]
        if nd["pos"] == "記号" or not has_kanji(surf):
            out.append(surf)
            continue
        if surf not in _READINGS:
            rs = set()
            for r in jd.c.execute("select distinct k.text from Kana k join Kanji j on j.idseq = k.idseq where j.text = ?", (surf,)):
                rs.add(kata2hira(r[0]))
            _READINGS[surf] = rs
        rs, got = _READINGS[surf], kata2hira(nd["read"])
        if len(rs) > 1 or (rs and got not in rs):
            out.append(got)
            n += 1
        else:
            out.append(surf)
    return "".join(out), n


def render_array(tts, njd, vid, speed, ht=0.0):
    """Processed float clip at SR_CHECK for checks inside the content build (Ear pitch pairs); not cached as MP3."""
    import pyloudnorm
    rend = tts.__dict__.setdefault("_a11_renderer", Renderer(tts))
    _, y, sr = rend.hts(vid, njd, speed, ht)
    x, _ = process(y, sr, pyloudnorm.Meter(sr))
    return resample(x, sr, SR_CHECK)


# ---------------------------------------------------------------- build
def build(data, check=False):
    import gates as G
    import pyloudnorm
    t0 = time.time()
    tts = data["tts"]
    log = data["report"]["log"]
    opt = V.option()
    cast = read_cast()
    clips = plan(data)
    full = clips
    sample = int(os.environ.get("MACHI_AUDIO_SAMPLE", "0") or 0)
    if sample > 1:  # dry run on every n-th clip (the build then writes nothing)
        clips = clips[::sample]
    rend = Renderer(tts)
    meters = {}
    passed, vg = set(), None
    if opt == "mixed":
        vg = voice_gate(data, rend, full, log)
        passed = {v for v, r in vg["voices"].items() if r["ok"]}
        used = {v for v in list(cast["speakers"].values()) + cast["sentences"]}
        if not used <= set(V.VOICES):
            raise BuildError("cast.tsv names unknown voices: %s" % sorted(used - set(V.VOICES)))
        check_cast(data, cast, passed)
    master, enc, manifest, stats, problems = {}, {t: {} for t in TARGETS}, {}, [], []
    ref_cache = {}
    n_kana = 0
    n_fb = {"round trip": 0, "accent": 0, "voice": 0}
    for i, c in enumerate(clips):
        njd = frontend_checked(tts, c.text, c.want, c.acc, log, c.key)
        r = route(c, opt, cast, passed)
        ent = {"v": r.voice, "e": V.VOICES[r.voice]["engine"], "f": c.fam}
        if ent["e"] == "neural":
            ntext, nrep = neural_text(data["jd"], njd, c.text)
            n_kana += bool(nrep)
            mkey, y, sr = rend.neural(r.voice, ntext, r.speed)
            rkey, ry, rsr = rend.hts("f01n", njd, r.speed)
            g = rend.gate(mkey, y, sr, c.want, rkey, ry, rsr)
            amin = vg["voices"][r.voice]["accent_min"]
            if c.kind == "line":  # a character keeps one voice across a story: only grossly unrelated contours fall back
                amin = min(amin, LINE_ACCENT_MIN)
            why = None
            if g["cer"] > G.CER_MAX:
                why = "round trip"
            elif g["accent"] is not None and g["accent"] < amin:
                why = "accent"
            ent.update({"cer": g["cer"], "acc": g["accent"]})
            if why:
                n_fb[why] += 1
                ent.update({"v": r.fallback, "e": "hts", "fb": why})
                mkey, y, sr = rend.hts(r.fallback, njd, r.fspeed, r.fht)
        else:
            mkey, y, sr = rend.hts(r.voice, njd, r.speed, r.ht)
        meter = meters.setdefault(sr, pyloudnorm.Meter(sr))
        x, meta = process(y, sr, meter)
        if meta["peak"] > CEILING_DB + 0.01:
            problems.append("%s peak %.2f dBFS above the ceiling" % (c.key, meta["peak"]))
        if abs(meta["lufs"] - TARGET_LUFS) > TOL_LU:
            problems.append("%s loudness %.1f LUFS is outside %.0f ± %.0f" % (c.key, meta["lufs"], TARGET_LUFS, TOL_LU))
        if c.kind in ("sent", "line"):
            m = morae("".join(n["pron"].replace("’", "") for n in njd if n["pos"] != "記号"))
            meta["rate"] = round(m / meta["speech"], 2)
            if not 5.0 <= meta["rate"] <= 9.0:
                log.append("%s speaking rate %.1f morae/s outside 5.0–9.0 (%s)" % (c.key, meta["rate"], ent["v"]))
        for tname, tcls in TARGETS.items():
            if tname == "compact" and c.fam in COMPACT_SKIP:
                continue
            xt = x[int(sr * COMPACT_TRIM[0]):len(x) - int(sr * COMPACT_TRIM[1])] if tname == "compact" else x
            rate, kbps, cutoff = tcls[c.cls]
            ek = hashlib.sha256(("enc2\x00%s\x00%s\x00%s\x00%s\x00%s\x00%s" % (mkey, PROC, rate, kbps, cutoff, sr)).encode()).hexdigest()
            p = _path(ek, ".mp3")
            if os.path.exists(p):
                mp3 = open(p, "rb").read()
            else:
                mp3 = encode(xt, sr, rate, kbps, cutoff)
                os.makedirs(os.path.dirname(p), exist_ok=True)
                with open(p + ".tmp", "wb") as fh:
                    fh.write(mp3)
                os.replace(p + ".tmp", p)
            enc[tname][c.key] = mp3
            if tname == "web":
                dec = decode(mp3, rate)
                if float(np.abs(dec).max()) >= 1.0:
                    problems.append("%s decodes to full scale" % c.key)
        ent["lufs"], ent["dur"] = meta["lufs"], meta["dur"]
        manifest[c.key] = ent
        stats.append((c.key, c.group, dict(meta, voice=ent["v"], bytes=len(enc["web"][c.key]), cbytes=len(enc["compact"].get(c.key, b"")))))
        if (i + 1) % 200 == 0:
            print("  clips %d/%d (%.0f s, rendered %d, cached %d)" % (i + 1, len(clips), time.time() - t0, rend.n_synth, rend.n_cached), flush=True)
    if problems:
        raise BuildError("audio checks failed:\n  " + "\n  ".join(problems[:20]))
    missing = [c.key for c in clips if c.key not in enc["web"] or (c.key not in enc["compact"] and c.fam not in COMPACT_SKIP)]
    if missing:
        raise BuildError("clips missing: %s" % missing[:10])
    packs, index, eager, lazy = pack(clips, enc["web"], "pack")
    cpacks, cindex, ceager, clazy = pack([c for c in clips if c.fam not in COMPACT_SKIP], enc["compact"], "pack", start=0)
    log.append("audio: %d neural clips had kanji words sent in kana (N1)" % n_kana)
    log.append("audio: option %s; %d clips; fallbacks to the accent-exact voice: %s; rendered %d, cached %d; %.0f s" % (
        opt, len(clips), n_fb, rend.n_synth, rend.n_cached, time.time() - t0))
    return {"packs": packs, "index": index, "eager": eager, "lazy": lazy,
            "cpacks": cpacks, "ceager": ceager, "clazy": clazy, "cindex": cindex, "manifest": manifest, "option": opt, "vg": vg,
            "clips": [(c.key, c.group, c.fam, c.kind) for c in clips], "stats": stats, "fallbacks": n_fb,
            "summary": summarise(stats, packs, cpacks, manifest, n_fb, opt)}


def check_cast(data, cast, passed):
    """Every story: its speakers and the narrator have different neural voices (where the cast says neural)."""
    for st in data["stories"]:
        vs = {}
        for who in [""] + list(st["who"]):
            v = cast["speakers"].get(who or "narration")
            if v is None:
                raise BuildError("cast.tsv has no voice for %s" % (who or "narration"))
            if v in vs.values():
                raise BuildError("story %s: %s shares voice %s with another speaker" % (st["id"], who or "narration", v))
            vs[who] = v


def pack(clips, rendered, prefix, start=0):
    """Packs by family in plan order (never mixing families), each ≤ PACK_LIMIT bytes of JS; a group (a word and its
    sentences, a story) never splits. Returns (packs {name: js}, index {key: name}, eager [names], lazy [names])."""
    fams = []
    for c in clips:
        if not fams or fams[-1][0] != c.fam:
            fams.append((c.fam, []))
        g = fams[-1][1]
        if not g or g[-1][0] != c.group:
            g.append((c.group, []))
        g[-1][1].append(c.key)
    out, index, eager, lazy, n = {}, {}, [], [], start
    for fam, groups in fams:
        cur, size, chunks = [], 0, []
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
            name = "%s-%02d" % (prefix, n)
            obj = {k: base64.b64encode(rendered[k]).decode("ascii") for k in keys}
            for k in keys:
                index[k] = name
            out[name] = pack_js(obj)
            (eager if fam in EAGER else lazy).append(name)
    return out, index, eager, lazy


def pack_js(obj):
    head = ("// Generated by tools/content/build.py — do not edit by hand.\n"
            "// Speech: Open JTalk (modified BSD) with the HTS voices \"Mei\" (CC BY 3.0, Nagoya Institute of Technology)\n"
            "// and \"Tohoku F01\" (CC BY 4.0, Tohoku University), and Supertonic 3 (OpenRAIL-M; machine-generated);\n"
            "// clips trimmed, loudness-matched and MP3-encoded. Credits: DATA-LICENSES.md and the Sources screen.\n")
    body = ",\n".join("%s:%s" % (json.dumps(k, ensure_ascii=False), json.dumps(v)) for k, v in sorted(obj.items()))
    return (head + "(function (M) { 'use strict';\n"
            "  (M.audioPack || function (o) { M.audioData = Object.assign(M.audioData || {}, o); })({\n" + body + "\n});\n"
            "})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));\n")


def summarise(stats, packs, cpacks, manifest, n_fb, opt):
    by = {}
    for k, v in manifest.items():
        by[v["v"]] = by.get(v["v"], 0) + 1
    sizes = {n: sum(len(t.encode()) for t in p.values()) / 1048576 for n, p in (("web", packs), ("compact", cpacks))}
    rates = [m["rate"] for k, g, m in stats if "rate" in m]
    return ("option %s; clips per voice %s; fallbacks %s; JS: web %.2f MiB in %d packs, compact %.2f MiB in %d packs; "
            "sentence rate %.1f–%.1f morae/s (mean %.1f)") % (opt, dict(sorted(by.items())), n_fb, sizes["web"], len(packs),
                                                              sizes["compact"], len(cpacks), min(rates), max(rates), sum(rates) / len(rates))
