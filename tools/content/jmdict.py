"""Read-only access to JMdict and KANJIDIC2 (EDRDG) through the SQLite file shipped in jamdict-data.

Only these fields are used: JMdict written forms, readings, priority tags, part of speech, misc tags (uk) and
English glosses; KANJIDIC2 literal, stroke count, grade, frequency, on/kun readings and English meanings.
Third-party index codes (SKIP etc.) are never read (R4 1.3)."""
import os
import sqlite3

from common import kata2hira, site_file

COMMON_TAGS = {"news1", "ichi1", "spec1", "spec2", "gai1"}


DEFAULT_LABEL = "jamdict-data 1.5 (compiled 2021-04-17)"


class JMdict:
    """MACHI_JMDICT_DB points at a freshly imported database (EDRDG refresh, docs/dev/CONTENT.md);
    MACHI_JMDICT_LABEL then names its version for the Sources screen."""

    def __init__(self):
        self.path = os.environ.get("MACHI_JMDICT_DB") or site_file("jamdict_data", "jamdict.db")
        self.label = os.environ.get("MACHI_JMDICT_LABEL") or DEFAULT_LABEL
        self.db = sqlite3.connect("file:" + self.path + "?mode=ro", uri=True)
        self.c = self.db.cursor()

    # ------------------------------------------------------------ entries
    def ids_for(self, text):
        ids = [r[0] for r in self.c.execute("select distinct idseq from Kanji where text=?", (text,))]
        ids += [r[0] for r in self.c.execute("select distinct idseq from Kana where text=?", (text,)) if r[0] not in ids]
        return ids

    def entry(self, idseq):
        c = self.c
        kanji = [(r[0], r[1]) for r in c.execute("select ID, text from Kanji where idseq=? order by ID", (idseq,))]
        kana = [(r[0], r[1]) for r in c.execute("select ID, text from Kana where idseq=? order by ID", (idseq,))]
        pri = set()
        for kid, _ in kanji:
            pri |= {r[0] for r in c.execute("select text from KJP where kid=?", (kid,))}
        for kid, _ in kana:
            pri |= {r[0] for r in c.execute("select text from KNP where kid=?", (kid,))}
        senses = []
        for (sid,) in c.execute("select ID from Sense where idseq=? order by ID", (idseq,)).fetchall():
            senses.append({
                "pos": [r[0] for r in c.execute("select text from pos where sid=?", (sid,))],
                "misc": [r[0] for r in c.execute("select text from misc where sid=?", (sid,))],
                "gloss": [r[0] for r in c.execute("select text from SenseGloss where sid=? and lang='eng' order by rowid", (sid,))],
                "stagk": [r[0] for r in c.execute("select text from stagk where sid=?", (sid,))],
                "stagr": [r[0] for r in c.execute("select text from stagr where sid=?", (sid,))],
                "src": [(r[0], r[1]) for r in c.execute("select text, lang from SenseSource where sid=?", (sid,))],
            })
        # POS carries over to following senses when unspecified (JMdict convention)
        last = []
        for s in senses:
            if s["pos"]:
                last = s["pos"]
            else:
                s["pos"] = last
        return {"id": idseq, "kanji": [t for _, t in kanji], "kana": [t for _, t in kana], "pri": pri,
                "common": bool(pri & COMMON_TAGS), "senses": senses}

    def find(self, written, kana=None):
        """Entries whose written form (kanji or kana) is `written`, best first: matching kana reading,
        then common, then lowest idseq."""
        out = []
        for i in self.ids_for(written):
            e = self.entry(i)
            if kana is not None and kata2hira(kana) not in [kata2hira(k) for k in e["kana"]]:
                continue
            out.append(e)
        out.sort(key=lambda e: (not e["common"], e["id"]))
        return out

    def is_word(self, text):
        """True if `text` is any JMdict headword (kanji or kana form) — used to reject pseudowords."""
        r = self.c.execute("select 1 from Kana where text=? limit 1", (text,)).fetchone()
        if r:
            return True
        return bool(self.c.execute("select 1 from Kanji where text=? limit 1", (text,)).fetchone())

    def all_kana_forms(self):
        return {r[0] for r in self.c.execute("select text from Kana")}

    # ------------------------------------------------------------ kanji
    def kanji(self, ch):
        c = self.c
        row = c.execute("select ID, stroke_count, grade, freq from character where literal=?", (ch,)).fetchone()
        if not row:
            return None
        cid, strokes, grade, freq = row
        on, kun, meanings = [], [], []
        for (gid,) in c.execute("select ID from rm_group where cid=? order by ID", (cid,)).fetchall():
            for r_type, value in c.execute("select r_type, value from reading where gid=? order by rowid", (gid,)):
                if r_type == "ja_on" and value not in on:
                    on.append(value)
                elif r_type == "ja_kun" and value not in kun:
                    kun.append(value)
            for (value, lang) in c.execute("select value, m_lang from meaning where gid=? order by rowid", (gid,)):
                if (lang or "") in ("", "en") and value not in meanings:
                    meanings.append(value)
        return {"ch": ch, "strokes": strokes, "grade": grade, "freq": freq, "on": on, "kun": kun, "meanings": meanings}

    def meta(self):
        return dict(self.c.execute("select key, value from meta").fetchall())
