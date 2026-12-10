"""Fetch and verify the voice assets of the v1.1 audio pipeline into tmp/voices/ (never committed).

    tmp/venv-content/bin/pip install supertonic==1.3.1 faster-whisper==1.2.1 librosa soundfile   # once
    tmp/venv-content/bin/python tools/content/voices_setup.py [--check]

What it builds (every file is checked against a SHA-256 pin below; a mismatch stops the run):
- tmp/voices/tohoku-f01/      HTS voice Tohoku F01 (CC BY 4.0), git clone at a pinned commit.
- tmp/voices/supertonic3/     Supertonic 3 ONNX model (BigScience OpenRAIL-M) reassembled from the npm packages
                              @3sln/donki-lle-voice-multi, -2, -3 (v0.1.1), which carry the converted weights as
                              base64 modules (HF, GitHub assets and similar hosts are refused in the build container).
- tmp/voices/whisper-small/   Whisper small (CTranslate2 int8, MIT) from @skillninja/shortmovie-telop-model-p0..p3,
                              used only as a recogniser gate at build time; never shipped.
Weights stay in tmp/; only their SHA-256 pins and credits are committed (voices_credits.json via audio.py)."""
import base64
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
VOICES = os.path.join(ROOT, "tmp", "voices")

TOHOKU_REPO = "https://github.com/icn-lab/htsvoice-tohoku-f01.git"
TOHOKU_COMMIT = "8e3306021db135c265f5eda5f062dc489707ddf8"
TOHOKU_PINS = {
    "tohoku-f01-neutral.htsvoice": "ded6acb4243b93cc50896199d67b00a7c487662bfcdcd3f9f30a4fb0444b0b46",
    "tohoku-f01-happy.htsvoice": "6bf9559a0757c5250165de40dda034a7e95504f3a3ce4abce58532cee1040cc0",
    "tohoku-f01-sad.htsvoice": "1c76d4d5646c46e13410651c4232b95af8b878e67afd370a605b5de792ba17ee",
    "tohoku-f01-angry.htsvoice": "c246afac0d41ada4010db80ca673b6b51cb8e16e9f3a47487d0df3d2ca5b7ec8",
    "COPYRIGHT.txt": "f7f7a1a696f062704825fcc495d330beeeac8c0ed38d8f5bdd8e90bdc3471c95",
}

ST_PKGS = {
    "@3sln/donki-lle-voice-multi": ("0.1.1", "e4044a7b662183de4bd55fe46a262adef92b0399469bb70f868edc4513613f7a"),
    "@3sln/donki-lle-voice-multi-2": ("0.1.1", "f5e5ab0102ed807fd0698db6ad8a15d210de0b024843886f32651bfc0e720b3d"),
    "@3sln/donki-lle-voice-multi-3": ("0.1.1", "03e4d097a97ac66523c5d5540efb6eb0653378e1e80b0dd34f3ba6df8da9bef9"),
}
ST_PINS = {
    "duration_predictor.onnx": "c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db",
    "text_encoder.onnx": "c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff",
    "tts.json": "42078d3aef1cd43ab43021f3c54f47d2d75ceb4e75f627f118890128b06a0d09",
    "unicode_indexer.bin": "8402ca48e5189a8950138580b0fff64db6f072f24ac07cd54ba8b2fbb9883b30",
    "vector_estimator.onnx": "20cd86fa5c6effedfda0e7cffe5b0569ca401c440a0c3a1d72bf39286c0db3fd",
    "vocoder.onnx": "e923d60f53f95eb1ce235f1dc33ec56d9c057823c96fa6f8acf98f32b0da6152",
    "voice.bin": "67d5209b0ee8ce6c74105ffbe12fe6a7628aea3b4ba2fcb308a4a67938a93ce8",
}
ST_DERIVED_PINS = {  # written from the pinned files above (voice.bin, unicode_indexer.bin)
    "unicode_indexer.json": "9bf7346e43883a81f8645c81224f786d43c5b57f3641f6e7671a7d6c493cb24f",
    "v0.json": "ae0d3a45110c6456f88a1f287eb898acffd2ef30e0cba435c7b17d2d52833028",
    "v1.json": "51248df529621117acfad164d88d8a6efa76884fdabeff600f106c12a21c9a36",
    "v2.json": "2f3d63a962c4d7013a469276a759008cb8e9f4592c3bc19874f509b344f01b12",
    "v3.json": "3c1b454c73d86f26d84f0eac2695326443a373659efb9863312f1d1bfd7b3843",
    "v4.json": "46e91e046d821d9851648402ae167b0aff4b36a233631ebb4300ee70a70e81d7",
    "v5.json": "18034aa433eca836e77bf0c6695953e0ccdecc09b56df51e7698ba55cf35c35b",
    "v6.json": "d07c40366a9da010e6e8dd67bbfc9e0d1a0071883c52e265f6b3105d490d9dd6",
    "v7.json": "39a6e1bea0089a8cac7af1462cd97a90ee9320859b17941ad321dc50d8f94d40",
    "v8.json": "1a3f9ba257c1b23f5ab65cc1755a262390c4335dcf587b77f00e991b0ca54d9c",
    "v9.json": "505c4d5687201710b9b242617c4faa2e832afbb96f502244cb918de182fdd032",
}

WH_PKGS = {
    "@skillninja/shortmovie-telop-model-p0": ("1.0.0", "fa47647b37726f851bfd700316c299ed1c5eb831a7a16dfabb42de400a3f3f30"),
    "@skillninja/shortmovie-telop-model-p1": ("1.0.0", "41ce9d149b26dedda1f1166b20fee00bb9fdb495ddffe4809003228e2a935628"),
    "@skillninja/shortmovie-telop-model-p2": ("1.0.0", "c97fc109637fde95ad42432577cc11fcbdb360dc56bd05df39d441c0823b0708"),
    "@skillninja/shortmovie-telop-model-p3": ("1.0.0", "55f47072d32af52b5777a3cef2615396264cf692ab089f3d49b339ecc458be36"),
}
WH_PINS = {
    "model.bin": "ca732cb1379efc49417d028465f543d83a39de2c61f3027678de103dc404ce73",
    "config.json": "b55496ac7940a7ae47d2c01eab40edfd8701feec1229d9cce3b40014383fb828",
    "preprocessor_config.json": "9b5cd03a36fbb8a627c64d98a5b5b126ead95a77720723944487311f0110b666",
    "tokenizer.json": "27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566",
    "vocabulary.json": "5ad28279db5e546349708b9a74736e2c018737ac5a600f1048f1f26c99b85b47",
}


def sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def verify(folder, pins):
    bad = [n for n, want in pins.items() if not os.path.exists(os.path.join(folder, n)) or sha(os.path.join(folder, n)) != want]
    return bad


def run(cmd, cwd):
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if p.returncode != 0:
        raise SystemExit("failed: %s\n%s" % (" ".join(cmd), p.stderr[-400:]))
    return p.stdout


def npm_pack(name, ver, want, dest):
    """npm pack into a new empty folder, check the tarball hash, unpack with a path check; returns the package dir."""
    d = os.path.join(dest, name.replace("/", "_").replace("@", ""))
    pkg = os.path.join(d, "package")
    if os.path.isdir(pkg):
        return pkg
    os.makedirs(d, exist_ok=True)
    run(["npm", "pack", "%s@%s" % (name, ver), "--silent"], d)
    tgz = [f for f in os.listdir(d) if f.endswith(".tgz")][0]
    got = sha(os.path.join(d, tgz))
    if got != want:
        raise SystemExit("%s: tarball hash %s does not match the pin %s" % (name, got, want))
    with tarfile.open(os.path.join(d, tgz)) as tf:
        for m in tf.getmembers():
            if m.name.startswith("/") or ".." in m.name.split("/") or not (m.isfile() or m.isdir()):
                raise SystemExit("unsafe path in " + tgz)
        tf.extractall(d, filter="data")
    return pkg


def setup_tohoku():
    out = os.path.join(VOICES, "tohoku-f01")
    if not verify(out, TOHOKU_PINS):
        return out
    shutil.rmtree(out, ignore_errors=True)
    run(["git", "clone", "--quiet", TOHOKU_REPO, out], VOICES)
    run(["git", "-C", out, "checkout", "--quiet", TOHOKU_COMMIT], VOICES)
    bad = verify(out, TOHOKU_PINS)
    if bad:
        raise SystemExit("Tohoku F01 files differ from the pins: %s" % bad)
    return out


def setup_supertonic():
    out = os.path.join(VOICES, "supertonic3")
    onnx_dir, vs_dir = os.path.join(out, "onnx"), os.path.join(out, "voice_styles")
    have = {k: v for k, v in ST_PINS.items() if k != "voice.bin"}
    have["unicode_indexer.json"] = ST_DERIVED_PINS["unicode_indexer.json"]
    if not verify(onnx_dir, have) and not verify(vs_dir, {k: v for k, v in ST_DERIVED_PINS.items() if k.startswith("v")}):
        return out
    dl = os.path.join(VOICES, "dl")
    pkgs = {n: npm_pack(n, v, h, dl) for n, (v, h) in ST_PKGS.items()}
    src = open(os.path.join(pkgs["@3sln/donki-lle-voice-multi"], "voice.js"), encoding="utf-8").read()
    j = json.loads(src[src.index("export default ") + len("export default "):].rstrip().rstrip(";"))
    work = os.path.join(out, "raw")
    os.makedirs(work, exist_ok=True)
    for name, f in j["files"].items():
        b = b""
        for part in f["parts"]:
            m = re.match(r"(@3sln/[^@]+)@[\d.]+/c/(\d+\.js)$", part)
            text = open(os.path.join(pkgs[m.group(1)], "c", m.group(2)), encoding="utf-8").read()
            b += base64.b64decode(re.search(r'export default "([^"]*)"', text).group(1))
        if len(b) != f["size"]:
            raise SystemExit("%s: size %d, expected %d" % (name, len(b), f["size"]))
        with open(os.path.join(work, name), "wb") as fh:
            fh.write(b)
    bad = verify(work, ST_PINS)
    if bad:
        raise SystemExit("Supertonic files differ from the pins: %s" % bad)
    os.makedirs(onnx_dir, exist_ok=True)
    os.makedirs(vs_dir, exist_ok=True)
    for n in ST_PINS:
        if n != "voice.bin":
            shutil.copy(os.path.join(work, n), os.path.join(onnx_dir, n))
    idx = np.fromfile(os.path.join(work, "unicode_indexer.bin"), dtype="<i4")
    with open(os.path.join(onnx_dir, "unicode_indexer.json"), "w") as fh:
        fh.write(json.dumps(idx.tolist()))
    b = np.fromfile(os.path.join(work, "voice.bin"), dtype="<f4")[12:]
    ttl = b[:10 * 50 * 256].reshape(10, 50, 256)
    dp = b[10 * 50 * 256:].reshape(10, 8, 16)
    for i in range(10):
        with open(os.path.join(vs_dir, "v%d.json" % i), "w") as fh:
            json.dump({"style_ttl": {"dims": [1, 50, 256], "data": ttl[i].reshape(1, 50, 256).tolist(), "type": "float32"},
                       "style_dp": {"dims": [1, 8, 16], "data": dp[i].reshape(1, 8, 16).tolist(), "type": "float32"}}, fh)
    bad = verify(vs_dir, {k: v for k, v in ST_DERIVED_PINS.items() if k.startswith("v")}) + \
        verify(onnx_dir, {"unicode_indexer.json": ST_DERIVED_PINS["unicode_indexer.json"]})
    if bad:
        raise SystemExit("derived Supertonic files differ from the pins: %s" % bad)
    return out


def setup_whisper():
    out = os.path.join(VOICES, "whisper-small")
    if not verify(out, WH_PINS):
        return out
    dl = os.path.join(VOICES, "dl")
    os.makedirs(out, exist_ok=True)
    parts = []
    for i, (n, (v, h)) in enumerate(WH_PKGS.items()):
        pkg = npm_pack(n, v, h, dl)
        parts.append(open(os.path.join(pkg, "model.bin.part%d" % i), "rb").read())
        for f in ("config.json", "preprocessor_config.json", "tokenizer.json", "vocabulary.json"):
            if os.path.exists(os.path.join(pkg, f)):
                shutil.copy(os.path.join(pkg, f), os.path.join(out, f))
    with open(os.path.join(out, "model.bin"), "wb") as fh:
        fh.write(b"".join(parts))
    bad = verify(out, WH_PINS)
    if bad:
        raise SystemExit("Whisper files differ from the pins: %s" % bad)
    return out


def main():
    os.makedirs(VOICES, exist_ok=True)
    if "--check" in sys.argv:
        ok = not verify(os.path.join(VOICES, "tohoku-f01"), TOHOKU_PINS) and \
            not verify(os.path.join(VOICES, "whisper-small"), WH_PINS) and \
            not verify(os.path.join(VOICES, "supertonic3", "onnx"), {k: v for k, v in ST_PINS.items() if k != "voice.bin"})
        print("voice assets verified" if ok else "voice assets missing or changed")
        sys.exit(0 if ok else 1)
    for fn in (setup_tohoku, setup_supertonic, setup_whisper):
        print(fn.__name__, "->", os.path.relpath(fn(), ROOT))
    print("voice assets verified")


if __name__ == "__main__":
    main()
