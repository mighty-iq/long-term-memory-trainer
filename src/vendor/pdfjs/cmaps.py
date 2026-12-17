"""Writes cmaps.js: pdf.js's packed Adobe character maps (pdfjs-dist 6.5.438, folder cmaps/; Adobe licence in
LICENSE-cmaps) as base64 strings on window.MachiPdfCMaps, for the Shelf's PDF import of Chinese, Japanese and Korean
text in fonts without their own Unicode map (src/ui/import.js hands them to pdf.js through a BinaryDataFactory).
Usage: python3 src/vendor/pdfjs/cmaps.py <unpacked pdfjs-dist>/package/cmaps"""
import base64
import json
import os
import sys

src = sys.argv[1]
names = sorted(f for f in os.listdir(src) if f.endswith(".bcmap"))
data = {f[:-6]: base64.b64encode(open(os.path.join(src, f), "rb").read()).decode("ascii") for f in names}
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cmaps.js")
with open(out, "w", encoding="utf-8") as fh:
    fh.write("// pdf.js packed Adobe CMaps (pdfjs-dist 6.5.438, cmaps/*.bcmap), base64; licence: LICENSE-cmaps (Adobe, BSD-style).\n"
             "// Written by src/vendor/pdfjs/cmaps.py; loaded only when a PDF needs a character map.\n"
             "(function () { 'use strict';\n  var g = typeof window !== 'undefined' ? window : globalThis;\n  g.MachiPdfCMaps = ")
    fh.write(json.dumps(data, sort_keys=True, separators=(",", ":")))
    fh.write(";\n})();\n")
print("cmaps.js: %d maps, %d bytes" % (len(data), os.path.getsize(out)))
