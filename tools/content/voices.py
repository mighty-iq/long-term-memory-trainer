"""Voices of the audio pipeline (v1.1): engines, the voice registry, the cast and the one switch that picks it.

Engines
- "hts": Open JTalk front end (accent from the dictionary) + an HTS voice: Mei (pyopenjtalk's bundled voice) or
  Tohoku F01 (neutral, happy, sad). Accent-exact: the clip sounds the accent that the front end (and the verified
  word list) says.
- "neural": Supertonic 3 (ONNX, CPU). Natural prosody, no accent control: only used for sentences and story lines,
  and only where the recogniser and accent gates pass; a failing clip falls back to its accent-exact voice.

The switch (one line in data/voice_option.txt, or the env var MACHI_VOICE_OPTION):
- "mixed"   (recommended, rendered first) kana, words, Ear pairs and probe words in Tohoku F01 (the @hi variant of a
            word is Mei, a second real talker); sentences and story lines in neural voices, one voice per recurring
            story character, sentences rotating through the cast; accent-exact fallbacks.
- "classic" accent-exact voices only: Tohoku F01 (three styles) and Mei for everything, characters by voice and style.
- "today"   the v1 voice fixed: Mei, the v1 speaking rates and half-tone shifts per character.
"""
import os

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
VOICES_DIR = os.path.join(ROOT, "tmp", "voices")
OPTION_FILE = os.path.join(HERE, "data", "voice_option.txt")
OPTIONS = ("mixed", "classic", "today")

# id -> record. credit: key into CREDITS below. hts: voice file (None = Mei).
VOICES = {
    "mei": {"engine": "hts", "label": "Mei", "credit": "mei", "file": None},
    "f01n": {"engine": "hts", "label": "Tohoku F01 (neutral)", "credit": "tohoku", "file": "tohoku-f01/tohoku-f01-neutral.htsvoice"},
    "f01h": {"engine": "hts", "label": "Tohoku F01 (happy)", "credit": "tohoku", "file": "tohoku-f01/tohoku-f01-happy.htsvoice"},
    "f01s": {"engine": "hts", "label": "Tohoku F01 (sad)", "credit": "tohoku", "file": "tohoku-f01/tohoku-f01-sad.htsvoice"},
}
for _i in range(10):
    VOICES["st%d" % _i] = {"engine": "neural", "label": "Supertonic 3 style %d" % _i, "credit": "supertonic", "style": "v%d" % _i}

CREDITS = {
    "mei": {"name": "HTS voice \"Mei\"", "licence": "CC BY 3.0", "url": "https://www.mmdagent.jp",
            "text": "HTS voice \"Mei\", copyright (c) 2009-2013 Nagoya Institute of Technology, Department of Computer "
                    "Science, released by the MMDAgent Project Team (CC BY 3.0). Audio processed (trimmed, "
                    "loudness-matched, compressed)."},
    "tohoku": {"name": "HTS voice \"Tohoku F01\"", "licence": "CC BY 4.0", "url": "https://creativecommons.org/licenses/by/4.0/",
               "text": "Speech synthesised with the HTS voice tohoku-f01, copyright (c) 2015 Intelligent Communication "
                       "Network Laboratory, Tohoku University, CC BY 4.0 (https://github.com/icn-lab/htsvoice-tohoku-f01). "
                       "Audio processed (trimmed, loudness-matched, compressed)."},
    "supertonic": {"name": "Supertonic 3", "licence": "BigScience OpenRAIL-M (model); sample code MIT (Supertone Inc.)",
                   "url": "https://huggingface.co/Supertone/supertonic-3",
                   "text": "Sentence and story audio in this app was synthesised with Supertonic 3 (Supertone Inc.; model "
                           "under the BigScience OpenRAIL-M licence, sample code MIT). This audio is machine-generated. "
                           "Audio processed (trimmed, loudness-matched, compressed)."},
}

# speaker -> (rate, half-tone) of the v1 voice: the "today" option and every fallback to Mei
V1_SPEAKERS = {"yuki": (0.92, 1.5), "ken": (0.88, -3.0), "mika": (0.94, 2.5), "riku": (0.90, -2.0), "aya": (0.90, 0.5),
               "nao": (0.88, -1.5), "emi": (0.93, 3.0), "taku": (0.86, -4.0), "mari": (0.91, 1.0), "jun": (0.89, -2.5)}


def option():
    o = os.environ.get("MACHI_VOICE_OPTION")
    if not o and os.path.exists(OPTION_FILE):
        o = open(OPTION_FILE, encoding="utf-8").read().strip()
    o = o or "mixed"
    if o not in OPTIONS:
        raise SystemExit("voice option %r is not one of %s" % (o, OPTIONS))
    return o


# ---------------------------------------------------------------- engines
class Engines:
    """Lazy engine handles. HTS voices share Open JTalk's front end and labels; synthesis returns float64 in [-1, 1]."""

    def __init__(self):
        self._hts, self._neural, self._styles = {}, None, {}

    def hts(self, vid):
        import pyopenjtalk as pj
        if vid not in self._hts:
            f = VOICES[vid]["file"]
            self._hts[vid] = None if f is None else pj.HTSEngine(os.path.join(VOICES_DIR, f).encode())
        return self._hts[vid]

    def synth_hts(self, vid, labels, speed, half_tone=0.0):
        import pyopenjtalk as pj
        eng = self.hts(vid)
        if eng is None:
            x, sr = pj.synthesize(labels, speed=speed, half_tone=half_tone)
        else:
            eng.set_speed(speed)
            x = eng.synthesize(labels)
            sr = eng.get_sampling_frequency()
            if half_tone:
                raise ValueError("half-tone shifts are only used with Mei")
        return np.asarray(x, dtype=np.float64) / 32768.0, int(sr)

    def synth_neural(self, vid, text, speed, steps, seed):
        from supertonic.loader import load_model, load_voice_style_from_json_file
        if self._neural is None:
            self._neural = load_model(os.path.join(VOICES_DIR, "supertonic3"), False, intra_op_num_threads=2)
        style = VOICES[vid]["style"]
        if style not in self._styles:
            self._styles[style] = load_voice_style_from_json_file(os.path.join(VOICES_DIR, "supertonic3", "voice_styles", style + ".json"))
        np.random.seed(seed)
        w, d = self._neural([text], self._styles[style], total_step=steps, speed=speed, lang="ja")
        sr = self._neural.sample_rate
        return np.asarray(w[0][:int(d[0] * sr)], dtype=np.float64), int(sr)


def credits_used(opt=None):
    """Credit ids of the voices the option may use (the Sources screen's licence rows follow it)."""
    opt = opt or option()
    return {"today": {"mei"}, "classic": {"mei", "tohoku"}, "mixed": {"mei", "tohoku", "supertonic"}}[opt]
