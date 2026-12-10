#!/usr/bin/env python3
"""Machi content pipeline (build time only). Writes src/content/*.js and src/audio/pack-XX.js.

Usage (from the repository root, with the content venv — see docs/dev/CONTENT.md):
  tmp/venv-content/bin/python tools/content/build.py            # build and write
  tmp/venv-content/bin/python tools/content/build.py --check    # rebuild in memory, fail if files differ
  tmp/venv-content/bin/python tools/content/build.py --no-audio # data only (fast; for editing sentences)
Output is deterministic: sorted keys, fixed seeds, teaching order; audio clips are cached by input hash."""
import argparse
import datetime
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import CACHE, DATA, OUT_AUDIO, OUT_CONTENT, ROOT, BuildError, read_tsv, rel  # noqa: E402

STAMP = os.path.join(DATA, "stamp.json")


def load_world():
    places = [{"id": c[0], "jp": c[1], "kana": c[2], "en": c[3]} for _, c in read_tsv(os.path.join(DATA, "places.tsv"), 4)]
    people = [{"id": c[0], "jp": c[1], "en": c[2], "hue": int(c[3])} for _, c in read_tsv(os.path.join(DATA, "people.tsv"), 4)]
    return places, people


def build_all(args, stamp):
    import wordfreq
    import accent
    import analyse
    import conj
    import grammar as grammar_mod
    import textcheck
    import freq
    import kana as kana_mod
    import kanji as kanji_mod
    import kvg as kvg_mod
    import pseudo as pseudo_mod
    import sents as sents_mod
    import tts as tts_mod
    import words as words_mod
    from jmdict import JMdict

    report = {"log": [], "flags": {}}
    jd = JMdict()
    ranks = freq.Ranks(freq.load())
    wf = wordfreq.get_frequency_dict("ja", wordlist="large")
    an = analyse.Analysers()
    tts = tts_mod.TTS()
    K = kvg_mod.KanjiVG()
    acc = accent.Accents(an.fugashi, tts)

    words = words_mod.build(jd, ranks, wf, acc, report["log"])
    report["accent"] = dict(acc.stats)
    jm_entries = {w["id"]: jd.entry(w["_jm"]) for w in words}
    forms = conj.build(words, jm_entries, an, tts, report["log"])
    places, people = load_world()
    G = grammar_mod.Grammar()
    ck = textcheck.TextChecker(words, jm_entries, people, an, tts, G)
    sb = sents_mod.Sentences(words, ck, places, people)
    sents, errors = sb.build(report["flags"])
    if errors:
        raise BuildError("sentence errors (%d):\n  " % len(errors) + "\n  ".join(errors))
    import stories as stories_mod
    stories = stories_mod.Stories(words, ck, places, people).build(report["log"])
    for st in stories:
        for ln in st["lines"]:
            if ln["_note"]:
                report["flags"].setdefault("tts", []).append("%s: %s" % (ln["id"], ln["_note"]))
    sents_mod.grammar_examples(G.points, sents, [l for st in stories for l in st["lines"]])
    report["log"] += ck.log
    ear = build_ear(jd, an, words, acc, tts, report["log"])
    import signs as signs_mod
    signs = signs_mod.build(jd, tts, words, report["log"])
    import probe as probe_mod
    probe = probe_mod.build(jd, ranks, wf, words, acc, report["log"])
    texts = ["".join(p["t"] for p in s["parts"]) for s in sents] + [x["jp"] for x in signs] + \
        [m["jp"] for e in ear for m in (e["a"], e["b"])] + [w["lemma"] for w in words] + \
        ["".join(p["t"] for p in l["parts"]) for st in stories for l in st["lines"]] + [st["title"]["jp"] for st in stories]
    probe_mod.build_check(probe, texts)
    kana_items = kana_mod.build(K)
    kanji_items = kanji_mod.build(jd, K, words, report["log"])
    pseudo = pseudo_mod.build(jd, wf, words, kana_items, forms, report["log"])
    return {"jd": jd, "tts": tts, "words": words, "sents": sents, "kana": kana_items, "kanji": kanji_items,
            "places": places, "people": people, "pseudo": pseudo, "report": report, "acc": acc, "forms": forms,
            "grammar": G.points, "ear": ear, "signs": signs, "probe": probe, "stories": stories,
            "voices": stories_mod.voices()}


def build_ear(jd, an, words, acc, tts, log):
    """Ear pairs; pitch pairs are verified on their rendered clips (cached), also in --no-audio builds. The clips are
    rendered in the Ear voice of the voice option (Tohoku F01; Mei for the fixed v1 voice)."""
    import audio as audio_mod
    import ear as ear_mod
    import voices as voices_mod
    from common import kata2hira
    vid = "mei" if voices_mod.option() == "today" else "f01n"

    def render(m):
        njd = audio_mod.frontend_checked(tts, m["_tts"], kata2hira(m["kana"]), m["_acc"], [], m["audio"])
        return audio_mod.render_array(tts, njd, vid, audio_mod.SPEED)
    pairs = ear_mod.Ear(jd, an, words, acc).build(log)
    return ear_mod.verify_pitch(pairs, render, lambda a: a, audio_mod.SR_CHECK, log)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--no-audio", action="store_true")
    ap.add_argument("--voice-gate", action="store_true", help="run only the per-voice gate and print it")
    args = ap.parse_args()
    import emit
    stamp = json.load(open(STAMP, encoding="utf-8")) if os.path.exists(STAMP) else {"version": "0.1.0", "built": None}
    try:
        data = build_all(args, stamp)
        audio = None
        if args.voice_gate:
            import audio as audio_mod
            rend = audio_mod.Renderer(data["tts"])
            print(json.dumps(audio_mod.voice_gate(data, rend, audio_mod.plan(data), data["report"]["log"]), indent=1))
            return
        if not args.no_audio:
            import audio as audio_mod
            audio = audio_mod.build(data, check=args.check)
            if os.environ.get("MACHI_AUDIO_SAMPLE"):
                print(audio["summary"])
                print("dry run: nothing written")
                return
        files = emit.files(data, audio, stamp)
    except BuildError as e:
        print("BUILD FAILED:", e)
        sys.exit(1)
    if args.no_audio:
        files = {k: v for k, v in files.items() if not k.startswith(("src/audio/", "src/content/audio-index", "src/content/voices"))}
    changed = [p for p, text in files.items() if not os.path.exists(os.path.join(ROOT, p)) or
               open(os.path.join(ROOT, p), encoding="utf-8").read() != text]
    if args.check:
        stale_audio = []
        if not args.no_audio:
            present = set()
            for d, _, fs in os.walk(OUT_AUDIO):
                present |= {os.path.relpath(os.path.join(d, f), ROOT) for f in fs}
            stale_audio = sorted(present - set(files))
        if changed or stale_audio:
            print("content check FAILED; stale:", ", ".join(changed + stale_audio))
            sys.exit(1)
        print("content check OK (%d files)" % len(files))
        return
    if changed and stamp.get("built") != today():
        # the content changed: stamp today's UTC date and render again so meta.built matches
        stamp["built"] = today()
        with open(STAMP, "w", encoding="utf-8") as fh:
            fh.write(json.dumps(stamp, ensure_ascii=False, indent=1, sort_keys=True) + "\n")
        files = emit.files(data, audio, stamp)
        if args.no_audio:
            files = {k: v for k, v in files.items() if not k.startswith(("src/audio/", "src/content/audio-index", "src/content/voices"))}
    if not args.no_audio:
        for d, _, fs in os.walk(OUT_AUDIO):
            for f in fs:
                if os.path.relpath(os.path.join(d, f), ROOT) not in files:
                    os.remove(os.path.join(d, f))
    # publish atomically: every file is written aside first, then all are swapped in (others run tests meanwhile)
    staged = []
    for p, text in files.items():
        full = os.path.join(ROOT, p)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        tmp = full + ".tmp-build"
        with open(tmp, "w", encoding="utf-8") as fh:
            fh.write(text)
        staged.append((tmp, full))
    for tmp, full in staged:
        os.replace(tmp, full)
    emit.write_report(data, audio, files)
    import review
    review.write(data)
    print("wrote %d files; report in %s; review sheet in %s" % (len(files), rel(os.path.join(CACHE, "report.md")),
                                                               rel(os.path.join(CACHE, "review.tsv"))))


def today():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")


if __name__ == "__main__":
    main()
