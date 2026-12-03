"""Morphological analysers used as build-time gates (R4 1.8): fugashi + unidic-lite (UniDic 2.1.2) and
SudachiPy + SudachiDict core (mode C). Neither judges grammar; they only show which content words a
sentence contains and where the word boundaries fall."""
CONTENT_POS_SUDACHI = {"名詞", "動詞", "形容詞", "形状詞", "副詞", "連体詞", "代名詞", "感動詞", "接続詞", "接頭辞", "接尾辞"}


class Analysers:
    def __init__(self):
        import fugashi
        from sudachipy import Dictionary, SplitMode
        self.fugashi = fugashi.Tagger()
        self.sudachi = Dictionary(dict="core").create()
        self.mode = SplitMode.C

    def fu(self, text):
        """[(start, end, surface, pos1, pos2, lemma, kana)] from fugashi/UniDic."""
        out, pos = [], 0
        for t in self.fugashi(text):
            s = t.surface
            start = text.index(s, pos) if s else pos
            ft = t.feature
            out.append((start, start + len(s), s, ft.pos1, ft.pos2, ft.lemma or "", ft.kana or ""))
            pos = start + len(s)
        return out

    def su(self, text):
        """[(start, end, surface, pos1, dictionary_form, reading, oov)] from SudachiPy, mode C."""
        out = []
        for m in self.sudachi.tokenize(text, self.mode):
            out.append((m.begin(), m.end(), m.surface(), m.part_of_speech()[0], m.dictionary_form(),
                        m.reading_form(), m.is_oov()))
        return out
