#!/usr/bin/env python3
"""Build guide/machi-guide.pdf from guide/parts/*.html (assembled into guide/guide.html) with headless Chromium.
Two passes so the table of contents carries page numbers. Run as: TZ=UTC python3 guide/build.py
(--html: assemble guide/guide.html only, without rendering the PDF)
Checks every internal link target; sets PDF metadata (author and creator: Chimera community; dates in UTC)."""
import os, re, sys, json, subprocess, pathlib, datetime, html
os.environ["TZ"] = "UTC"
import time; time.tzset()
ROOT = pathlib.Path(__file__).resolve().parents[1]
G = ROOT / "guide"
PARTS = sorted((G / "parts").glob("*.html"))
OUT_HTML = G / "guide.html"; OUT_PDF = G / "machi-guide.pdf"

def content_version():
    m = json.loads((ROOT / "src/manifest.json").read_text())
    return m.get("version", "0")

def release():
    m = json.loads((ROOT / "src/manifest.json").read_text())
    return m.get("release", "")

def sync_refs():
    """Rewrite the reference list in parts/10a-refs.html from refs.json (one source for keys, texts, links and read
    levels). Returns the number of references."""
    refs = json.loads((G / "refs.json").read_text(encoding="utf-8"))
    part = G / "parts" / "13a-refs.html"
    t = part.read_text(encoding="utf-8")
    a, b = t.index('<ol class="refs">'), t.index("</ol>", t.index('<ol class="refs">'))
    items = ['<li id="r-%s">%s <a class="rl" href="%s">%s</a><span class="read">%s</span></li>' % (r["key"], r["text"], r["url"], html.escape(r["url"], quote=False), r["read"]) for r in refs]
    new = t[:a] + '<ol class="refs">\n' + "\n".join(items) + "\n" + t[b:]
    if new != t:
        part.write_text(new, encoding="utf-8")
    return len(refs)

XREF = re.compile(r'\b([Cc]hapters?|[Ss]ections?) (\d+)(?:\.(\d+))?\b')

def autolink(text):
    """Make every "chapter N" and "section N.M" in the body a link to its heading (when that heading exists). Headings,
    the contents list and text already inside a link are left alone."""
    ids = set(re.findall(r'id="([^"]+)"', text))
    out, pos = [], 0
    for m in re.finditer(r'<(a|h1|h2|title|style|script)\b.*?</\1>', text, re.S):
        out.append(_link(text[pos:m.start()], ids)); out.append(m.group(0)); pos = m.end()
    out.append(_link(text[pos:], ids))
    return "".join(out)

def _link(chunk, ids):
    def rep(m):
        target = "s%s-%s" % (m.group(2), m.group(3)) if m.group(3) else "sec%s" % m.group(2)
        return '<a class="xref" href="#%s">%s</a>' % (target, m.group(0)) if target in ids else m.group(0)
    # only in text, never inside a tag's attributes
    return re.sub(r'(^|>)([^<]+)', lambda t: t.group(1) + XREF.sub(rep, t.group(2)), chunk)

def assemble(pages=None, built=None):
    text = "".join(p.read_text(encoding="utf-8") for p in PARTS)
    items = []
    for m in re.finditer(r'<h([12]) id="([^"]+)">(.*?)</h\1>', text, re.S):
        lvl, i, inner = m.group(1), m.group(2), m.group(3)
        label = re.sub(r"<span class=\"no\">(.*?)</span>", r"\1 ", inner)
        label = re.sub(r"<[^>]+>", "", label).strip()
        items.append((int(lvl), i, html.unescape(label) if False else label))
    toc = ['<section class="toc"><h1 id="contents" style="border-top:3pt solid #1E2140">Contents</h1><ol>']
    for lvl, i, label in items:
        pg = (pages or {}).get(i, "")
        toc.append(f'<li class="l{lvl}"><a href="#{i}"><span class="t">{label}</span><span class="pg">{pg}</span></a></li>')
    toc.append("</ol></section>")
    text = autolink(text)
    text = text.replace("<!--TOC-->", "\n".join(toc))
    text = text.replace("__BUILT__", built).replace("__CONTENTV__", content_version()).replace("__RELEASE__", release())
    text += "\n</body>\n</html>\n"
    return text, items

def render(html_path, pdf_path):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        pg.goto(html_path.as_uri(), wait_until="load")
        pg.evaluate("document.fonts.ready")
        pg.pdf(path=str(pdf_path), format="A4", print_background=True, prefer_css_page_size=True, outline=True, tagged=True)
        b.close()

def page_map(pdf, items):
    import pdfplumber, logging
    logging.getLogger("pdfminer").setLevel(logging.ERROR)
    pages = {}
    with pdfplumber.open(str(pdf)) as d:
        lines = [[re.sub(r"\s+", " ", l).strip() for l in (pg.extract_text() or "").split("\n")] for pg in d.pages]
    # the contents list sits before the first chapter: look for headings only on pages after the contents pages
    start = 0
    for n, ls in enumerate(lines):
        if "Contents" in ls[:3]: start = n + 1
    while start < len(lines) and any(re.match(r"^\d+ ", l) and l.endswith(tuple("0123456789")) and "." not in l[:3] and len(l) > 25 and False for l in lines[start]): start += 1
    first = next((n for n in range(start, len(lines)) if "1 What Machi trains" in lines[n][:4] or "1What Machi trains" in lines[n][:4]), start)
    for lvl, i, label in items:
        key = re.sub(r"\s+", " ", label).strip(); alt = re.sub(r"^(\d+)\s", r"\1", key)
        for n in range(first, len(lines)):
            if key in lines[n] or alt in lines[n]:
                pages[i] = n + 1; break
    return pages, len(lines)

def set_meta(pdf, built_dt):
    import pikepdf
    with pikepdf.open(str(pdf), allow_overwriting_input=True) as d:
        for k in list(d.docinfo.keys()): del d.docinfo[k]
        stamp = built_dt.strftime("D:%Y%m%d%H%M%S+00'00'")
        d.docinfo["/Title"] = "Machi: the player's guide"
        d.docinfo["/Author"] = "Chimera community"
        d.docinfo["/Creator"] = "Chimera community"
        d.docinfo["/Producer"] = "Chimera community (Chromium PDF output)"
        d.docinfo["/Subject"] = "Player's guide to Machi, built by the Chimera community on Discord: https://discord.gg/chmr. Licence CC BY-SA 4.0."
        d.docinfo["/Keywords"] = "Machi, long-term memory, Japanese, Word for word, the Shelf, Chimera"
        d.docinfo["/CreationDate"] = stamp; d.docinfo["/ModDate"] = stamp
        with d.open_metadata(set_pikepdf_as_editor=False) as meta:
            for k in list(meta.keys()): del meta[k]
            meta["dc:title"] = "Machi: the player's guide"
            meta["dc:creator"] = ["Chimera community"]
            meta["dc:rights"] = "CC BY-SA 4.0"
            meta["xmp:CreatorTool"] = "Chimera community"
            meta["xmp:CreateDate"] = built_dt.strftime("%Y-%m-%dT%H:%M:%S+00:00")
            meta["xmp:ModifyDate"] = built_dt.strftime("%Y-%m-%dT%H:%M:%S+00:00")
            meta["pdf:Producer"] = "Chimera community (Chromium PDF output)"
        d.save(str(pdf))

def check_links(htmltext):
    ids = set(re.findall(r'id="([^"]+)"', htmltext))
    bad = [h for h in re.findall(r'<a [^>]*href="#([^"]+)"', htmltext) if h not in ids]
    ext = re.findall(r'<a [^>]*href="([^"#][^"]*)"', htmltext)
    badext = [u for u in ext if not u.startswith(("https://", "http://"))]
    if bad or badext:
        sys.exit(f"broken links: internal {sorted(set(bad))}, other {sorted(set(badext))}")
    unused = [i for i in re.findall(r'id="(r-[^"]+)"', htmltext) if f'href="#{i}"' not in htmltext]
    if unused: print("references not cited in the text:", unused)
    return ext

def check_figs(htmltext):
    missing = [s for s in re.findall(r'<img [^>]*src="([^"]+)"', htmltext) if not (G / s).exists()]
    if missing:
        sys.exit("missing figures (run: TZ=UTC python3 guide/figures.py): %s" % missing)

def main():
    nrefs = sync_refs()
    built_dt = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0)
    built = built_dt.strftime("%Y-%m-%d %H:%M")
    text, items = assemble(None, built)
    OUT_HTML.write_text(text, encoding="utf-8")
    check_links(text)
    check_figs(text)
    if "--html" in sys.argv:  # quick: assemble guide.html only (for the claim checker), no PDF
        print(f"guide.html assembled; headings: {len(items)}; references: {nrefs}")
        return
    render(OUT_HTML, OUT_PDF)
    pages, n1 = page_map(OUT_PDF, items)
    text, items = assemble(pages, built)
    OUT_HTML.write_text(text, encoding="utf-8")
    render(OUT_HTML, OUT_PDF)
    pages2, n2 = page_map(OUT_PDF, items)
    if pages2 != pages:  # the contents page numbers moved something: one more pass
        text, items = assemble(pages2, built); OUT_HTML.write_text(text, encoding="utf-8"); render(OUT_HTML, OUT_PDF)
        pages2, n2 = page_map(OUT_PDF, items)
    set_meta(OUT_PDF, built_dt)
    missing = [i for _, i, _ in items if i not in pages2]
    print(f"pages: {n2}; headings located: {len(pages2)}/{len(items)}; missing: {missing}; references: {nrefs}")

if __name__ == "__main__":
    main()
