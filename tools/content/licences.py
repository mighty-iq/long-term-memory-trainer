"""Licence records for the in-app Sources screen (M.content.meta.licences) and DATA-LICENSES.md.
Attribution texts follow each source's own request (R4 Q1); keep them in step with DATA-LICENSES.md."""

LICENCES = [
    {
        "name": "JMdict/EDICT and KANJIDIC2",
        "licence": "CC BY-SA (EDRDG licence; the copy used was issued under CC BY-SA 3.0, adaptations under 4.0)",
        "url": "https://www.edrdg.org/edrdg/licence.html",
        "attribution": "This app uses the JMdict/EDICT and KANJIDIC dictionary files. These files are the property of "
                       "the Electronic Dictionary Research and Development Group, and are used in conformance with the "
                       "Group's licence. Project pages: https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project "
                       "and https://www.edrdg.org/wiki/index.php/KANJIDIC_Project. Used here: readings and English glosses "
                       "(shortened), kanji meanings and readings. JMdict data version: {jmdict}.",
    },
    {
        "name": "KanjiVG",
        "licence": "CC BY-SA 3.0 (adaptations under CC BY-SA 4.0)",
        "url": "https://kanjivg.tagaini.net",
        "attribution": "Stroke order and component data from KanjiVG, copyright Ulrich Apel, CC BY-SA 3.0. Modified: "
                       "stroke paths extracted and their coordinates rounded to one decimal; two-character kana units "
                       "scaled into one box. Kanji lookalikes were checked against the shapes of these paths.",
    },
    {
        "name": "wordfreq",
        "licence": "CC BY-SA 4.0 (data); Apache-2.0 (code, build time only)",
        "url": "https://github.com/rspeer/wordfreq",
        "attribution": "Word frequencies derived from wordfreq by Robyn Speer (CC BY-SA 4.0), which uses Wikipedia, "
                       "OpenSubtitles 2018 (https://www.opensubtitles.org), OSCAR, Twitter and Reddit data. Used here: "
                       "frequency ranks, re-counted by UniDic lemma.",
    },
    {
        "name": "UniDic 2.1.2 (unidic-lite)",
        "licence": "BSD 3-clause (one of UniDic's three licence options)",
        "url": "https://clrd.ninjal.ac.jp/unidic/",
        "attribution": "Copyright (c) 2011-2013, The UniDic Consortium. All rights reserved. Used at build time for "
                       "lemma counts and as one of three pitch-accent votes.",
    },
    {
        "name": "kanjium",
        "licence": "CC BY-SA 4.0",
        "url": "https://github.com/mifunetoshiro/kanjium",
        "attribution": "The pitch accent notation was provided in part by Uros O. through his free database kanjium "
                       "(used as one of three accent votes).",
    },
    {
        "name": "Open JTalk and its dictionary",
        "licence": "Modified BSD",
        "url": "https://open-jtalk.sourceforge.net",
        "attribution": "Japanese speech synthesised with Open JTalk (modified BSD; copyright Nagoya Institute of "
                       "Technology), run through pyopenjtalk-plus (MIT). Dictionary: copyright (c) 2009 Nara Institute "
                       "of Science and Technology, and (c) 2011-2017 The UniDic Consortium (BSD).",
    },
    {
        "name": "HTS voice \"Mei\"",
        "licence": "CC BY 3.0",
        "url": "https://www.mmdagent.jp",
        "credit": "mei",
        "attribution": "Voice: HTS voice \"Mei\", copyright (c) 2009-2013 Nagoya Institute of Technology, Department of "
                       "Computer Science, released by the MMDAgent Project Team (CC BY 3.0). Some audio in this app was "
                       "rendered with this voice and then trimmed, loudness-matched and encoded as MP3.",
    },
    {
        "name": "HTS voice \"Tohoku F01\"",
        "licence": "CC BY 4.0",
        "url": "https://github.com/icn-lab/htsvoice-tohoku-f01",
        "credit": "tohoku",
        "attribution": "Voice: HTS voice tohoku-f01 (neutral, happy and sad styles), copyright (c) 2015 Intelligent "
                       "Communication Network (Ito-Nose) Laboratory, Tohoku University, CC BY 4.0 "
                       "(https://creativecommons.org/licenses/by/4.0/). Audio rendered with it was trimmed, "
                       "loudness-matched and encoded as MP3 (changes made).",
    },
    {
        "name": "Supertonic 3",
        "licence": "BigScience OpenRAIL-M (model); MIT (sample code)",
        "url": "https://huggingface.co/Supertone/supertonic-3",
        "credit": "supertonic",
        "attribution": "Sentence and story audio was synthesised with Supertonic 3 by Supertone Inc. (model under the "
                       "BigScience OpenRAIL-M licence, sample code MIT). This audio is machine-generated. Each clip "
                       "passed a recogniser check at build time and was trimmed, loudness-matched and encoded as MP3.",
    },
    {
        "name": "Machi sentences, stories, word list and scenes",
        "licence": "CC BY-SA 4.0",
        "url": "https://creativecommons.org/licenses/by-sa/4.0/",
        "attribution": "Example sentences, stories and their questions, translations, word selection and order, "
                       "glosses, grammar points, minimal pairs, signs, held-out probe words, places, characters and "
                       "pseudowords were written or chosen for Machi by the Chimera community and are shared under "
                       "CC BY-SA 4.0.",
    },
]


def licences(jmdict_label, credits=None):
    """Records for the Sources screen; voice records (those with a "credit") only for voices the option uses."""
    out = []
    for rec in LICENCES:
        rec = dict(rec)
        if "credit" in rec:
            if credits is not None and rec.pop("credit") not in credits:
                continue
            rec.pop("credit", None)
        rec["attribution"] = rec["attribution"].replace("{jmdict}", jmdict_label)
        out.append(rec)
    return out
