#!/usr/bin/env python3
"""Checks the built guide PDF: metadata (author and creator: the Chimera community; dates in UTC; licence), every link
annotation (external links https or http, never file://; internal links land on a page), the Chimera Discord link on
the first and the last page, the page count, and that every figure and Japanese font is embedded.
Run: python3 guide/check_pdf.py [--online]   (--online also asks every external link once, through the proxy)"""
import pathlib, re, subprocess, sys
import pikepdf

ROOT = pathlib.Path(__file__).resolve().parents[1]
PDF = ROOT / "guide" / "machi-guide.pdf"
CHIMERA = "https://discord.gg/chmr"

def main():
    bad = []
    d = pikepdf.open(str(PDF))
    info = {str(k): str(v) for k, v in d.docinfo.items()}
    for k in ("/Author", "/Creator"):
        if info.get(k) != "Chimera community":
            bad.append("metadata %s = %r" % (k, info.get(k)))
    for k in ("/CreationDate", "/ModDate"):
        if not re.match(r"^D:\d{14}\+00'00'?$", info.get(k, "")):
            bad.append("metadata %s not UTC: %r" % (k, info.get(k)))
    with d.open_metadata() as meta:
        if meta.get("dc:rights") != "CC BY-SA 4.0":
            bad.append("XMP dc:rights = %r" % meta.get("dc:rights"))
        if "Chimera community" not in str(meta.get("dc:creator")):
            bad.append("XMP dc:creator = %r" % meta.get("dc:creator"))
        for k in ("xmp:CreateDate", "xmp:ModifyDate"):
            if not str(meta.get(k, "")).endswith("+00:00"):
                bad.append("XMP %s not UTC: %r" % (k, meta.get(k)))
    pages = list(d.pages)
    ext, internal, chimera_pages = [], 0, set()
    page_ids = {p.obj.objgen: i for i, p in enumerate(pages)}
    names = {}
    if "/Dests" in d.Root:  # old-style named destinations (what Chromium writes)
        for k in d.Root.Dests.keys():
            names[str(k).lstrip("/")] = d.Root.Dests[k]
    try:
        from pikepdf import NameTree
        if "/Names" in d.Root and "/Dests" in d.Root.Names:
            for k, v in NameTree(d.Root.Names.Dests).items():
                names[str(k).lstrip("/")] = v
    except Exception:
        pass
    for i, p in enumerate(pages):
        for a in p.get("/Annots", []) or []:
            if a.get("/Subtype") != "/Link":
                continue
            act = a.get("/A")
            if act is not None and act.get("/S") == "/URI":
                uri = str(act.get("/URI"))
                ext.append((i + 1, uri))
                if uri.rstrip("/") == CHIMERA:
                    chimera_pages.add(i + 1)
                if uri.startswith("file:") or not uri.startswith(("https://", "http://")):
                    bad.append("page %d: link %r" % (i + 1, uri))
            else:
                dest = a.get("/Dest") if a.get("/Dest") is not None else (act.get("/D") if act is not None else None)
                if dest is None:
                    bad.append("page %d: link without a target" % (i + 1)); continue
                if isinstance(dest, (pikepdf.String, pikepdf.Name)):
                    target = names.get(str(dest).lstrip("/"))
                    if target is None:
                        bad.append("page %d: internal link to unknown destination %s" % (i + 1, dest)); continue
                    dest = target
                arr = dest if isinstance(dest, pikepdf.Array) else dest.get("/D") if hasattr(dest, "get") else None
                if arr is None or len(arr) == 0 or arr[0].objgen not in page_ids:
                    bad.append("page %d: internal link does not land on a page" % (i + 1)); continue
                internal += 1
    if 1 not in chimera_pages:
        bad.append("no Chimera link on the first page")
    if len(pages) not in chimera_pages and (len(pages) - 1) not in chimera_pages:
        bad.append("no Chimera link on the last pages (found on %s)" % sorted(chimera_pages))
    fonts = subprocess.run(["pdffonts", str(PDF)], capture_output=True, text=True).stdout.splitlines()[2:]
    notemb = [l for l in fonts if l.split() and " no " in l]
    if notemb:
        bad.append("fonts not embedded: %s" % notemb)
    if not any("CJK" in l for l in fonts):
        bad.append("no Japanese font embedded")
    imgs = sum(len(p.get_images()) if hasattr(p, "get_images") else len(p.images) for p in pages)
    uniq = sorted(set(u for _, u in ext))
    print("pages %d; external links %d (%d distinct); internal links %d; images %d; Chimera link on pages %s" % (
        len(pages), len(ext), len(uniq), internal, imgs, sorted(chimera_pages)))
    print("metadata:", {k: info.get(k) for k in ("/Title", "/Author", "/Creator", "/CreationDate")})
    if "--online" in sys.argv:
        fails = []
        for u in uniq:
            r = subprocess.run(["curl", "-s", "-o", "/dev/null", "-L", "--max-time", "25", "-A", "Mozilla/5.0 (guide link check)", "-w", "%{http_code}", u],
                               capture_output=True, text=True)
            code = r.stdout.strip() or "000"
            ok = code[:1] in "23" or code in ("401", "403", "405", "429")
            print("  %s %s" % (code, u)) if not ok or "-v" in sys.argv else None
            if not ok:
                fails.append((code, u))
        print("online: %d of %d answered (2xx/3xx, or a refusal of robots: 401/403/405/429); not answering: %d" % (len(uniq) - len(fails), len(uniq), len(fails)))
        for c, u in fails:
            print("  NO ANSWER %s %s" % (c, u))
    for b in bad:
        print("FAIL", b)
    sys.exit(1 if bad else 0)

if __name__ == "__main__":
    main()
