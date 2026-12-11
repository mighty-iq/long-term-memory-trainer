"""Build-time gates for neural clips (v1.1): a recogniser round trip and an accent comparison with Open JTalk.

- Round trip: Whisper small (CTranslate2 int8, hash-pinned by voices_setup.py) transcribes the clip; the transcript is
  turned into kana by Open JTalk's front end and compared with the intended reading (character error rate, CER).
  A clip passes at CER <= CER_MAX (0.20: the accent-exact control voices fail it on 3-7 % of sentences, nearly all
  recogniser slips such as 病院 heard as 要因, and the neural voices on about as many). One kana or a single short word
  is too short for this recogniser, so the gate is applied to sentences and story lines (the neural families).
  Limit: the transcript goes back to kana through Open JTalk's dictionary, so the round trip cannot see a neural voice
  misreading a kanji word (it gives one reading per written word whatever was said). So the build closes that gap at
  the input instead: audio.neural_text() sends the neural voice the kana reading of every kanji word with more than one
  JMdict reading (or a reading outside them); the round trip then only checks that what was meant was heard.
- Accent comparison: the clip's F0 contour (semitones, pyin) is aligned by banded DTW with the contour of the same
  text rendered by the accent-exact voice (Tohoku F01), and the correlation along the path is the score. Measured
  on 30 sentences (tmp notes of builder a11): the score separates two accent-exact voices of the same front end
  (AUC 0.72 own vs mismatched text) but not the neural voices (AUC 0.50-0.53): their intonation follows their
  own prosody model, not the dictionary's accent. So the gate cannot certify accent, only drop the *worst*: a clip
  whose score is below the 10th percentile of its voice's scores on the voice-gate test set (clamped to 0.2-0.6)
  falls back to the accent-exact voice. Words, kana, Ear pairs and probe words never use a neural voice.
"""
import os
import re

import numpy as np

from common import kata2hira

VOICES_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tmp", "voices")
CER_MAX = 0.20  # round trip: edit distance / intended length
ACCENT_PCT = 10  # fall back below this percentile of the voice's own scores
ACCENT_CLAMP = (0.2, 0.6)
_SKIP = re.compile(r"[、。？！?!「」『』（）()・…\s,.\-—~〜]")


def edit(a, b):
    d = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        p = d[:]
        d[0] = i
        for j, cb in enumerate(b, 1):
            d[j] = min(p[j] + 1, d[j - 1] + 1, p[j - 1] + (ca != cb))
    return d[-1]


def to_kana(text):
    """Hiragana reading of recogniser output through Open JTalk's front end (digits and Latin pass through)."""
    import pyopenjtalk as pj
    t = _SKIP.sub("", text)
    if not t:
        return ""
    try:
        return _SKIP.sub("", kata2hira(pj.g2p(t, kana=True)))
    except Exception:
        return t


def cer(want, got):
    want = _SKIP.sub("", want)
    return edit(want, got) / max(1, len(want))


class Recogniser:
    def __init__(self):
        from faster_whisper import WhisperModel
        self.m = WhisperModel(os.path.join(VOICES_DIR, "whisper-small"), device="cpu", compute_type="int8", cpu_threads=2)

    def transcribe(self, y, sr):
        import librosa
        a = librosa.resample(np.asarray(y, dtype=np.float32), orig_sr=sr, target_sr=16000) if sr != 16000 else np.asarray(y, dtype=np.float32)
        a = np.concatenate([np.zeros(8000, np.float32), a, np.zeros(8000, np.float32)])
        segs, _ = self.m.transcribe(a, language="ja", beam_size=1, temperature=0, condition_on_previous_text=False)
        return "".join(s.text for s in segs)

    def check(self, y, sr, want):
        """(cer, heard) of a clip against the intended hiragana reading."""
        heard = self.transcribe(y, sr)
        return cer(want, to_kana(heard)), heard


# ---------------------------------------------------------------- accent
def f0_contour(y, sr):
    """Semitone contour of the voiced stretch (gaps interpolated), mean removed; None if too little voicing."""
    import librosa
    y = librosa.resample(np.asarray(y, dtype=np.float32), orig_sr=sr, target_sr=16000) if sr != 16000 else np.asarray(y, dtype=np.float32)
    f, v, _ = librosa.pyin(y, fmin=70, fmax=500, sr=16000, frame_length=1024, hop_length=320)
    idx = np.where(v & ~np.isnan(f))[0]
    if len(idx) < 8:
        return None
    seg = f[idx[0]:idx[-1] + 1].copy()
    bad = np.isnan(seg) | ~v[idx[0]:idx[-1] + 1]
    seg[bad] = np.interp(np.where(bad)[0], np.where(~bad)[0], seg[~bad])
    st = 12 * np.log2(seg)
    return st - st.mean()


def accent_score(a, b, rad=0.1):
    """Correlation of two contours along their banded-DTW path (1 = same shape), None when a contour is missing."""
    if a is None or b is None:
        return None
    import librosa
    _, wp = librosa.sequence.dtw(a[None, :], b[None, :], metric="euclidean", global_constraints=True, band_rad=rad)
    ia, ib = wp[:, 0][::-1], wp[:, 1][::-1]
    x, y = a[ia], b[ib]
    if x.std() < 1e-6 or y.std() < 1e-6:
        return None
    return float(np.corrcoef(x, y)[0, 1])


def accent_threshold(own):
    """Pass mark: the ACCENT_PCT-th percentile of a voice's own scores, clamped."""
    own = [o for o in own if o is not None]
    if not own:
        return ACCENT_CLAMP[0]
    return float(min(max(np.percentile(own, ACCENT_PCT), ACCENT_CLAMP[0]), ACCENT_CLAMP[1]))
