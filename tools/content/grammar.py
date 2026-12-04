"""Grammar points (data/grammar.tsv) and the rules that find them in a segmented sentence.

A sentence is segmented into spans (sents.py): taught words (with the conjugated form they appear in), names,
and free tokens (particles, copula, punctuation). Every free token must be recognised here as a grammar point
(or punctuation), and every conjugated word ending maps to one; the sentence's level is the highest stage used.
The tags go on parts as g:'g:NN' (CONTRACTS-2 §8)."""
import os

from common import DATA, BuildError, read_tsv

PUNCT = set("。、？！「」")
# verbs whose 〜ませんか is a plain negative question, never an invitation (知りませんか = do you know?)
NOT_INVITE = {"ある", "いる", "知る", "分かる", "できる", "見える", "聞こえる", "要る", "違う", "足りる", "困る"}
# free-token sequences that form one grammar unit (one part): surface → rule key
MERGE = [("じゃなかったです", "cop:janakatta"), ("じゃないです", "cop:janaidesu"), ("じゃなかった", "cop:janakatta_plain"),
         ("でしょう", "cop:deshou"), ("でした", "cop:deshita"), ("だった", "cop:datta"),
         ("じゃない", "cop:janai"), ("けれど", "p:kedo")]
FORM_RULE = {  # conjugated ending (conj.py form id) → rule key
    "masu": "v:masu", "masen": "v:masen", "mashita": "v:mashita", "masendeshita": "v:masendeshita",
    "mashou": "v:mashou", "te": "v:te", "ta": "v:ta", "nai": "v:nai", "nakatta": "v:nakatta", "tai": "v:tai",
    "takunai": "v:tai", "takatta": "v:tai", "teiru": "v:teiru", "teimasu": "v:teiru", "teimashita": "v:teiru",
    "teimasen": "v:teiru", "teita": "v:teiru", "teinai": "v:teiru", "nakute": "v:nai", "dict": "v:dict",
    "kunai": "a:kunai", "katta": "a:katta", "kunakatta": "a:katta", "kute": "a:kute", "ku": "a:ku",
}
RULE_POINT = {
    "p:は": "g:01", "cop:です": "g:02", "p:か": "g:03", "p:の": "g:04", "p:も": "g:05", "cop:janaidesu": "g:06",
    "cop:janakatta": "g:06", "p:ね": "g:07", "p:よ": "g:08",
    "v:masu": "g:09", "v:masen": "g:10", "v:mashita": "g:11", "v:masendeshita": "g:12", "cop:deshita": "g:13",
    "p:を": "g:14", "p:に": "g:15", "p:で": "g:16", "p:へ": "g:17", "p:と": "g:18", "p:から": "g:19",
    "p:まで": "g:20", "p:が": "g:21", "p:や": "g:22", "cop:な": "g:23",
    "v:mashou": "g:25", "v:masenka": "g:26", "v:te": "g:27", "v:tekudasai": "g:28", "v:teiru": "g:29",
    "v:tai": "g:30", "a:kunai": "g:31", "a:katta": "g:32", "a:kute": "g:33", "cop:で": "g:33", "a:ku": "g:34",
    "cop:に": "g:34",
    "v:dict": "g:35", "v:nai": "g:36", "v:ta": "g:37", "v:nakatta": "g:38", "cop:だ": "g:39", "cop:datta": "g:39",
    "cop:janai": "g:39", "cop:janakatta_plain": "g:39", "p:kara_because": "g:40", "p:kedo": "g:41",
    "p:to_quote": "g:42", "p:to_say": "g:24", "v:temoii": "g:43", "p:より": "g:44", "v:mae": "g:45", "cop:deshou": "g:46",
}


def load():
    pts = []
    for n, c in read_tsv(os.path.join(DATA, "grammar.tsv"), 6):
        gid, stage, kind, name, en, form = c[:6]
        if kind not in ("particle", "form", "pattern"):
            raise BuildError("grammar.tsv line %d: kind %s" % (n, kind))
        p = {"id": gid, "stage": int(stage), "kind": kind, "name": name, "en": en, "rank": len(pts) + 1, "examples": []}
        if form:
            p["form"] = form
        pts.append(p)
    ids = [p["id"] for p in pts]
    if len(set(ids)) != len(ids) or set(RULE_POINT.values()) - set(ids):
        raise BuildError("grammar.tsv ids do not match the rules")
    return pts


class Grammar:
    def __init__(self):
        self.points = load()
        self.by_id = {p["id"]: p for p in self.points}

    def stage(self, gid):
        return self.by_id[gid]["stage"]

    @staticmethod
    def merge_free(spans):
        """Join free-token runs that form one unit (でし+た → でした, じゃ+ない+です → じゃないです)."""
        out, i = [], 0
        while i < len(spans):
            sp = spans[i]
            if sp[0] == "free":
                done = False
                for surf, key in MERGE:
                    j, acc = i, ""
                    while j < len(spans) and spans[j][0] == "free" and len(acc) < len(surf):
                        acc += spans[j][3][2]
                        j += 1
                    if acc == surf and key:
                        t = spans[i][3]
                        tok = (spans[i][1], spans[j - 1][2], surf, "助動詞", "merged", key, "")
                        out.append(("free", spans[i][1], spans[j - 1][2], tok))
                        i = j
                        done = True
                        break
                if done:
                    continue
            out.append(sp)
            i += 1
        return out

    def classify(self, spans, k):
        """Rule key for free span k, or None when it is not grammar we teach."""
        sp = spans[k]
        t = sp[3]
        surf, pos1, pos2, lemma = t[2], t[3], t[4], t[5]
        prev = spans[k - 1] if k > 0 else None
        nxt = spans[k + 1] if k + 1 < len(spans) else None
        if pos2 == "merged":
            return lemma
        prev_word = prev[3][2] if prev and prev[0] == "word" else None
        nxt_word = nxt[3][2] if nxt and nxt[0] == "word" else None
        if pos1 == "助詞":
            if surf == "と" and nxt_word and nxt_word["lemma"] == "思う":
                return "p:to_quote"
            if surf == "と" and nxt_word and nxt_word["lemma"] == "言う":
                return "p:to_say"
            if surf == "から" and pos2 == "接続助詞":
                return "p:kara_because"
            if surf in ("けど", "けれど") or (surf == "が" and pos2 == "接続助詞"):
                return "p:kedo"
            if surf in ("は", "か", "の", "も", "ね", "よ", "を", "に", "で", "へ", "と", "から", "まで", "が", "や", "より"):
                if surf == "で" and pos2 == "接続助詞":
                    return None  # the で of 読んで belongs to the verb span
                return "p:" + surf
            return None
        if pos1 == "助動詞":
            if lemma.startswith("です") and surf == "です":
                return "cop:です"
            if surf == "な" and prev_word and prev_word["pos"] == "na-adj":
                return "cop:な"
            if surf == "で" and prev_word and prev_word["pos"] == "na-adj":
                return "cop:で"
            if surf == "に" and prev_word and prev_word["pos"] == "na-adj":
                return "cop:に"
            if surf == "だ":
                return "cop:だ"
            return None
        return None

    def form_rule(self, spans, k, form_id):
        """Rule key for the ending of a conjugated word span (patterns need the following spans)."""
        nxt = spans[k + 1] if k + 1 < len(spans) else None
        n2 = spans[k + 2] if k + 2 < len(spans) else None
        key = FORM_RULE.get(form_id)
        if form_id == "masen" and spans[k][3][2]["lemma"] not in NOT_INVITE and nxt and nxt[0] == "free" and \
                nxt[3][2] == "か" and \
                (k + 2 >= len(spans) or (n2[0] == "free" and n2[3][2] in PUNCT)):
            return "v:masenka"
        if form_id == "te" and nxt and nxt[0] == "word" and nxt[3][2]["lemma"] == "ください":
            return "v:tekudasai"
        if form_id == "te" and nxt and nxt[0] == "free" and nxt[3][2] == "も" and n2 and n2[0] == "word" and \
                n2[3][2]["lemma"] == "いい":
            return "v:temoii"
        if form_id == "dict" and nxt and nxt[0] == "word" and nxt[3][2]["lemma"] == "前":
            return "v:mae"
        return key

    def point(self, key):
        return RULE_POINT.get(key)
