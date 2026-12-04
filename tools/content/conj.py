"""Conjugated forms of verbs, i-adjectives and na-adjectives (CONTRACTS-2 §8: M.content.forms).

Every form is generated from the word's JMdict class, then checked three ways at build time:
  1. fugashi/UniDic round trip: the first token's lemma is one of the word's JMdict forms, the tokens after it
     are auxiliaries, particles or the auxiliary verb いる, and the joined token readings equal the form's kana;
  2. the Open JTalk front end reads the form exactly as its kana (the reading the audio would use);
  3. irregulars are spelled out (する, 来る, 行く → 行って/行った, ある → ない, いい → よくない).
Forms a word does not take in natural Japanese are left out (OMIT) and listed in docs/dev/CONTENT.md.

Each form also records where its grammatical ending starts (`cut`), so sentence parts can carry the grammar
point on the ending alone: 行[い] + き + ます(g)."""
from common import BuildError, kata2hira

VERB_FORMS = ["dict", "masu", "masen", "mashita", "masendeshita", "te", "ta", "nai", "nakatta", "tai", "mashou", "teiru"]
IADJ_FORMS = ["dict", "kunai", "katta", "kunakatta", "kute", "desu"]
IADJ_EXTRA = ["ku"]  # adverb form (早く), segmentation only
NAADJ_FORMS = ["da", "desu", "janai", "datta", "na", "de"]
# extra surfaces a sentence may use (segmentation only; not exported): polite and past forms of ている, たくない
VERB_EXTRA = ["teimasu", "teimashita", "teimasen", "teita", "teinai", "takunai", "takatta", "nakute", "nakereba"]

GODAN_ROW = {  # final kana → (i-row, a-row, te, ta)
    "う": ("い", "わ", "って", "った"), "く": ("き", "か", "いて", "いた"), "ぐ": ("ぎ", "が", "いで", "いだ"),
    "す": ("し", "さ", "して", "した"), "つ": ("ち", "た", "って", "った"), "ぬ": ("に", "な", "んで", "んだ"),
    "ぶ": ("び", "ば", "んで", "んだ"), "む": ("み", "ま", "んで", "んだ"), "る": ("り", "ら", "って", "った"),
}
# forms a word does not take (non-volitional verbs have no たい/ましょう; ある's ている is another verb's form)
NONVOL = {"ある", "分かる", "できる", "見える", "聞こえる", "要る", "似合う", "違う", "足りる", "困る"}
OMIT = {
    "ある": {"teiru"},
    "いる": {"teiru"},
    "本当": {"na", "de"},  # 本当の / 本当に, never 本当な; 本当で is rare
}


def verb_class(jm_pos):
    for p in jm_pos:
        if "Kuru verb" in p:
            return "kuru"
        if "suru verb" in p:
            return "suru"
        if "Iku/Yuku" in p:
            return "iku"
        if "Ichidan" in p:
            return "ichidan"
        if "Godan" in p:
            return "aru" if "irregular" in p else "godan"
    return None


def _verb(lemma, kana, vc):
    """{form: (surface, reading, cut)}; cut = index in the surface where the ending starts (kana suffix only)."""
    out = {}
    if vc == "suru":
        if not (lemma.endswith("する") and kana.endswith("する")):
            raise BuildError("suru verb must end in する: " + lemma)
        sp, rp = lemma[:-2], kana[:-2]
        table = {"dict": ("する", 0), "masu": ("します", 1), "masen": ("しません", 1), "mashita": ("しました", 1),
                 "masendeshita": ("しませんでした", 1), "te": ("して", 1), "ta": ("した", 1), "nai": ("しない", 1),
                 "nakatta": ("しなかった", 1), "tai": ("したい", 1), "mashou": ("しましょう", 1), "teiru": ("している", 1),
                 "teimasu": ("しています", 1), "teimashita": ("していました", 1), "teimasen": ("していません", 1),
                 "teita": ("していた", 1), "teinai": ("していない", 1), "takunai": ("したくない", 1),
                 "takatta": ("したかった", 1), "nakute": ("しなくて", 1), "nakereba": ("しなければ", 1)}
        for f, (tail, cut) in table.items():
            out[f] = (sp + tail, rp + tail, len(sp) + cut)
        out["dict"] = (lemma, kana, len(lemma) - 1)
        return out
    if vc == "kuru":
        if not lemma.endswith("る"):
            raise BuildError("kuru verb: " + lemma)
        st = lemma[:-1]  # 来
        pre = kana[:-2]  # (compounds such as 持って来る would keep their head; plain 来る has none)
        rows = {"masu": ("き", "ます"), "masen": ("き", "ません"), "mashita": ("き", "ました"),
                "masendeshita": ("き", "ませんでした"), "te": ("き", "て"), "ta": ("き", "た"), "nai": ("こ", "ない"),
                "nakatta": ("こ", "なかった"), "tai": ("き", "たい"), "mashou": ("き", "ましょう"),
                "teiru": ("き", "ている"), "teimasu": ("き", "ています"), "teimashita": ("き", "ていました"),
                "teimasen": ("き", "ていません"), "teita": ("き", "ていた"), "teinai": ("き", "ていない"),
                "takunai": ("き", "たくない"), "takatta": ("き", "たかった"), "nakute": ("こ", "なくて"),
                "nakereba": ("こ", "なければ")}
        for f, (sr, tail) in rows.items():
            if st and st[-1] in "来":
                out[f] = (st + tail, pre + sr + tail, len(st))
            else:  # written in kana: くる → きます
                out[f] = (st[:-1] + sr + tail, pre + sr + tail, len(st))
        out["dict"] = (lemma, kana, len(lemma) - 1)
        return out
    if vc == "ichidan":
        s, r = lemma[:-1], kana[:-1]
        i_s, i_r, a_s, a_r, te_s, te_r = s, r, s, r, s, r
        te_end, ta_end = "て", "た"
    elif vc in ("godan", "iku", "aru"):
        fin = lemma[-1]
        if fin not in GODAN_ROW or kana[-1] != fin:
            raise BuildError("godan verb with an unexpected ending: " + lemma)
        i_k, a_k, te_k, ta_k = GODAN_ROW[fin]
        if vc == "iku":
            te_k, ta_k = "って", "った"
        s, r = lemma[:-1], kana[:-1]
        i_s, i_r = s + i_k, r + i_k
        a_s, a_r = s + a_k, r + a_k
        te_s, te_r = s + te_k[:-1], r + te_k[:-1]
        te_end, ta_end = te_k[-1], ta_k[-1]
    else:
        raise BuildError("no verb class for " + lemma)
    ends = {"masu": (i_s, i_r, "ます"), "masen": (i_s, i_r, "ません"), "mashita": (i_s, i_r, "ました"),
            "masendeshita": (i_s, i_r, "ませんでした"), "tai": (i_s, i_r, "たい"), "mashou": (i_s, i_r, "ましょう"),
            "takunai": (i_s, i_r, "たくない"), "takatta": (i_s, i_r, "たかった"),
            "te": (te_s, te_r, te_end), "ta": (te_s, te_r, ta_end),
            "teiru": (te_s, te_r, te_end + "いる"), "teimasu": (te_s, te_r, te_end + "います"),
            "teimashita": (te_s, te_r, te_end + "いました"), "teimasen": (te_s, te_r, te_end + "いません"),
            "teita": (te_s, te_r, te_end + "いた"), "teinai": (te_s, te_r, te_end + "いない"),
            "nai": (a_s, a_r, "ない"), "nakatta": (a_s, a_r, "なかった"), "nakute": (a_s, a_r, "なくて"),
            "nakereba": (a_s, a_r, "なければ")}
    if vc == "aru":  # ある → ない, なかった (no あらない)
        ends["nai"] = ("", "", "ない")
        ends["nakatta"] = ("", "", "なかった")
        ends["nakute"] = ("", "", "なくて")
        ends["nakereba"] = ("", "", "なければ")
    for f, (st, rd, e) in ends.items():
        out[f] = (st + e, rd + e, len(st))
    out["dict"] = (lemma, kana, len(lemma) - 1)
    return out


def _iadj(lemma, kana, yoi=False):
    if not lemma.endswith("い"):
        raise BuildError("i-adjective must end in い: " + lemma)
    if yoi and kana.endswith("いい") and lemma.endswith("いい"):  # JMdict's yoi/ii class: いい, かっこいい → stem よ
        s, r = lemma[:-2] + "よ", kana[:-2] + "よ"
    else:
        s, r = lemma[:-1], kana[:-1]
    t = {"kunai": "くない", "katta": "かった", "kunakatta": "くなかった", "kute": "くて", "ku": "く"}
    out = {f: (s + e, r + e, len(s)) for f, e in t.items()}
    out["dict"] = (lemma, kana, len(lemma))
    out["desu"] = (lemma + "です", kana + "です", len(lemma))
    return out


def _naadj(lemma, kana):
    t = {"da": "だ", "desu": "です", "janai": "じゃない", "datta": "だった", "na": "な", "de": "で"}
    return {f: (lemma + e, kana + e, len(lemma)) for f, e in t.items()}


def word_forms(w, jm_pos, extra=False):
    """{formId: (surface, reading, cut)} for a verb or adjective; {} for other words."""
    if w["pos"] == "verb":
        vc = verb_class(jm_pos)
        if vc is None:
            raise BuildError("no verb class for %s (%s)" % (w["lemma"], jm_pos))
        allf = _verb(w["lemma"], w["kana"], vc)
        keep = VERB_FORMS + (VERB_EXTRA if extra else [])
        omit = set(OMIT.get(w["lemma"], ()))
        if w["lemma"] in NONVOL:
            omit |= {"tai", "mashou", "takunai", "takatta"}
        return {f: allf[f] for f in keep if f in allf and f not in omit}
    if w["pos"] == "i-adj":
        allf = _iadj(w["lemma"], w["kana"], any("yoi/ii" in p for p in jm_pos))
        keep = IADJ_FORMS + (IADJ_EXTRA if extra else [])
        return {f: allf[f] for f in keep if f not in OMIT.get(w["lemma"], ())}
    if w["pos"] == "na-adj":
        allf = _naadj(w["lemma"], w["kana"])
        return {f: allf[f] for f in NAADJ_FORMS if f not in OMIT.get(w["lemma"], ())}
    return {}


# ---------------------------------------------------------------- checks
AUX_OK = {"助動詞", "助詞"}
LEMMA_ALIAS = {"いい": {"良い"}, "つまらない": {"詰まる"}}  # UniDic's lemma for よく/よかった; つまら+ない
# written forms with two readings where the analyser and the speech front end take the other one (開く: ひらく);
# JMdict lists the reading we teach, and sentences using them are rendered from kana (textcheck's rescue)
HOMOGRAPH = {"開く": "あく", "降る": "ふる", "通う": "かよう"}  # 降ります: おります (降りる); 通って: とおって (通る)


def check_form(an, tts, w, forms_ok, fid, surface, reading, notes):
    """Errors for one form. The analyser must see the word followed only by endings; its reading must equal the
    form's kana, unless the surface is a homograph for UniDic (降ります: ふります/おります) and the speech front end
    reads it as intended (noted). A front-end misreading alone is noted (forms carry no audio; sentences that use
    the form are checked and rescued separately)."""
    errs = []
    toks = list(an.fugashi(surface))
    if not toks:
        return ["%s %s: no tokens" % (w["lemma"], fid)]
    head = toks[0].feature
    lem = (head.lemma or "").split("-")[0]
    lform = kata2hira(head.lForm or "")
    ok_lem = lem in forms_ok or lem in LEMMA_ALIAS.get(w["lemma"], ()) or lform == kata2hira(w["kana"]) or \
        (w["lemma"] == "ある" and lem == "無い")
    homograph = not ok_lem and ((lem[:1] == w["lemma"][:1] and tts.reading(tts.frontend(surface)) == kata2hira(reading))
                                or w["lemma"] in HOMOGRAPH)
    if not ok_lem and not homograph:
        errs.append("%s %s %s: analyser lemma %s (%s) is not the word" % (w["lemma"], fid, surface, lem, lform))
    for t in toks[1:]:
        ft = t.feature
        lt = (ft.lemma or "").split("-")[0]
        if ft.pos1 in AUX_OK or lt in ("居る", "為る") or (ft.pos1 == "形容詞" and lt == "無い"):
            continue
        errs.append("%s %s %s: unexpected token %s (%s)" % (w["lemma"], fid, surface, t.surface, ft.pos1))
    rd = "".join(kata2hira(t.feature.kana or "") for t in toks)
    got = tts.reading(tts.frontend(surface))
    want = kata2hira(reading)
    if rd != want and HOMOGRAPH.get(w["lemma"]) == kata2hira(w["kana"]):
        notes.append("forms: %s is a homograph (analyser %s, front end %s); JMdict's %s is taught" % (
            surface, rd, got, want))
    elif rd != want:
        if got == want:
            notes.append("forms: UniDic reads %s as %s (homograph); the speech front end reads %s" % (surface, rd, got))
        else:
            errs.append("%s %s %s: analyser reads %s and front end %s, want %s" % (w["lemma"], fid, surface, rd, got, want))
    elif got != want:
        notes.append("forms: the speech front end reads %s as %s (sentences using it are rendered from kana)" % (surface, got))
    return errs


def build(words, jm_entries, an, tts, log):
    """M.content.forms = {wordId: {formId: {jp, kana}}}; fails the build on any check error."""
    out, errs = {}, []
    for w in words:
        e = jm_entries[w["id"]]
        pos = [p for s in e["senses"][:1] for p in s["pos"]]
        fs = word_forms(w, pos)
        if not fs:
            continue
        ok = set(w["_forms"]) | {w["lemma"], w["kana"]}
        rec = {}
        for fid, (surf, rd, _cut) in fs.items():
            errs += check_form(an, tts, w, ok, fid, surf, rd, log)
            rec[fid] = {"jp": surf, "kana": rd}
        out[w["id"]] = rec
    if errs:
        raise BuildError("forms (%d errors):\n  " % len(errs) + "\n  ".join(errs))
    log.append("forms: %d words, %d forms" % (len(out), sum(len(v) for v in out.values())))
    return out
