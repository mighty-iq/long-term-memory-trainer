"""Open JTalk (pyopenjtalk-plus, HTS voice "Mei") front end and synthesis.

The reading check and the audio use the same front-end result: frontend() → reading() is compared with
the intended kana, then make_label() + synthesize() render exactly what was checked (pyopenjtalk.tts does
run_frontend → make_label → synthesize internally, with the same defaults)."""
import copy

from common import kata2hira

PUNCT = set("、。？！?!「」『』（）()・…　 ")


class TTS:
    def __init__(self):
        import pyopenjtalk
        self.pj = pyopenjtalk
        self.version = pyopenjtalk.version.__version__ if hasattr(pyopenjtalk, "version") else "?"

    def frontend(self, text):
        return self.pj.run_frontend(text)

    @staticmethod
    def reading(njd):
        """Orthographic reading (hiragana) of the whole text, punctuation removed (particle は stays は)."""
        out = []
        for n in njd:
            if n["pos"] == "記号" and all(c in PUNCT or c == "、" for c in n["read"]):
                continue
            out.append(n["read"])
        return "".join(c for c in kata2hira("".join(out)) if c not in PUNCT)

    @staticmethod
    def with_accent(njd, acc):
        """Copy of a one-word front-end result with its accent nucleus set to `acc`."""
        njd = copy.deepcopy(njd)
        words = [n for n in njd if n["pos"] != "記号"]
        words[0]["acc"] = acc
        return njd

    def render(self, njd, speed, half_tone=0.0):
        labels = self.pj.make_label(njd)
        x, sr = self.pj.synthesize(labels, speed=speed, half_tone=half_tone)
        return x, sr
