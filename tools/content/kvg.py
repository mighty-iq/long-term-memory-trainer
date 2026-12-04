"""KanjiVG (© Ulrich Apel, CC BY-SA 3.0): stroke paths and component trees, read from the git-ignored clone.
Paths keep KanjiVG's 109×109 coordinate box. For two-character kana units the paths are moved into one box
by our own affine transform (a documented modification)."""
import os
import re
import xml.etree.ElementTree as ET

from common import KANJIVG, BuildError


def _local(tag):
    return tag.rsplit("}", 1)[-1]


def _attr(el, name):
    for k, v in el.attrib.items():
        if _local(k) == name:
            return v
    return None


class KanjiVG:
    def __init__(self, folder=KANJIVG):
        self.folder = folder
        self.cache = {}

    def path_of(self, ch):
        return os.path.join(self.folder, "%05x.svg" % ord(ch))

    def has(self, ch):
        return os.path.exists(self.path_of(ch))

    def load(self, ch):
        if ch in self.cache:
            return self.cache[ch]
        p = self.path_of(ch)
        if not os.path.exists(p):
            raise BuildError("KanjiVG has no file for %s (U+%04X)" % (ch, ord(ch)))
        root = ET.parse(p).getroot()
        strokes_g = None
        for g in root.iter():
            if _local(g.tag) == "g" and (g.get("id") or "").startswith("kvg:StrokePaths"):
                strokes_g = g
                break
        if strokes_g is None:
            raise BuildError("KanjiVG file for %s has no stroke group" % ch)
        # a path that starts with a relative "m" starts at that point (SVG spec), so it is written "M" here
        paths = [re.sub(r"^\s*m", "M", p.get("d")) for p in strokes_g.iter() if _local(p.tag) == "path"]
        tree = self._tree(strokes_g)
        out = {"strokes": paths, "tree": tree}
        self.cache[ch] = out
        return out

    def _tree(self, g):
        """Nested components: {el, pos, children} for groups that carry kvg:element."""
        def walk(node):
            kids = []
            for c in node:
                if _local(c.tag) != "g":
                    continue
                el = _attr(c, "element")
                sub = walk(c)
                if el:
                    kids.append({"el": el, "pos": _attr(c, "position"), "part": _attr(c, "part"), "kids": sub})
                else:
                    kids.extend(sub)
            return kids
        top = walk(g)
        return top

    def components(self, ch):
        """Top-level visible components of a kanji (e.g. 語 → 言, 吾). A single top group naming the kanji
        itself is opened one level. Parts of split components (kvg:part) are merged by element."""
        tree = self.load(ch)["tree"]
        nodes = tree
        if len(nodes) == 1 and nodes[0]["el"] == ch:
            nodes = nodes[0]["kids"]
        out = []
        for n in nodes:
            el = n["el"]
            if el != ch and el not in out:
                out.append(el)
        return out

    def all_components(self, ch):
        """Every element anywhere in the tree (used for visual-twin overlap)."""
        res = []

        def walk(nodes):
            for n in nodes:
                if n["el"] != ch and n["el"] not in res:
                    res.append(n["el"])
                walk(n["kids"])
        walk(self.load(ch)["tree"])
        return res


# ---------------------------------------------------------------- path transform (scale + translate)
TOKEN = re.compile(r"[MmLlHhVvCcSsQqTtZz]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?")
NARGS = {"m": 2, "l": 2, "h": 1, "v": 1, "c": 6, "s": 4, "q": 4, "t": 2, "z": 0}


def _fmt(x):
    s = ("%.2f" % x).rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def transform_path(d, sx, tx, ty):
    """Scale by sx (uniform) and translate by (tx, ty); relative commands are only scaled."""
    toks = TOKEN.findall(d)
    out = []
    i = 0
    cmd = None
    first = True
    while i < len(toks):
        t = toks[i]
        if re.match(r"[A-Za-z]", t):
            cmd = t
            i += 1
            out.append(cmd)
            if cmd in "Zz":
                continue
        elif cmd == "m" and out and out[-1] != "l":
            out.append("l")  # implicit pairs after a leading m are relative line-tos; say so after M
        if cmd is None:
            raise BuildError("bad path: " + d[:40])
        n = NARGS[cmd.lower()]
        args = [float(x) for x in toks[i:i + n]]
        if len(args) < n:
            raise BuildError("bad path args: " + d[:40])
        i += n
        absolute = cmd.isupper() or (first and cmd == "m")
        first = False
        res = []
        if cmd.lower() == "h":
            res = [args[0] * sx + (tx if absolute else 0)]
        elif cmd.lower() == "v":
            res = [args[0] * sx + (ty if absolute else 0)]
        else:
            for k in range(0, n, 2):
                x, y = args[k] * sx, args[k + 1] * sx
                if absolute:
                    x, y = x + tx, y + ty
                res += [x, y]
        if cmd == "m" and absolute:
            # the first pair of an initial 'm' is absolute; write it as M so readers agree
            out[-1] = "M"
        out.append(",".join(_fmt(v) for v in res))
    s = ""
    for part in out:
        if re.match(r"[A-Za-z]", part):
            s += part
        else:
            s += part if s[-1:].isalpha() else " " + part
    return s


def unit_strokes(kvg, chars):
    """Strokes of a kana unit in one 109×109 box: one char as is; two chars side by side at 0.5 scale,
    vertically centred (a small second kana stays small because it is small in its own box)."""
    if len(chars) == 1:
        return list(kvg.load(chars)["strokes"])
    if len(chars) != 2:
        raise BuildError("kana unit too long: " + chars)
    out = []
    for k, ch in enumerate(chars):
        for d in kvg.load(ch)["strokes"]:
            out.append(transform_path(d, 0.5, 54.5 * k, 27.25))
    return out


# ---------------------------------------------------------------- compact paths (rounding without drift)
SEG_PAIRS = {"m": 1, "l": 1, "t": 1, "c": 3, "s": 2, "q": 2}


def _fmtn(x, nd):
    s = ("%.*f" % (nd, x)).rstrip("0").rstrip(".") if nd else "%d" % round(x)
    return "0" if s in ("-0", "", "-") else s


def compact_path(d, nd=1):
    """Write a path with its coordinates rounded to `nd` decimals. Every point is rounded in absolute terms and
    relative values are written from the rounded current point, so errors never add up along a stroke
    (each point moves by at most half a unit of the last decimal). Commands and segments stay as they are."""
    toks = TOKEN.findall(d)
    parts, i, cmd = [], 0, None
    cx = cy = rx = ry = 0.0  # current point: exact and as written
    sx = sy = srx = sry = 0.0  # subpath start: exact and as written
    R = lambda v: round(v, nd)
    while i < len(toks):
        t = toks[i]
        if t.isalpha():
            cmd = t
            i += 1
            parts.append(cmd)
            if cmd in "Zz":
                cx, cy, rx, ry = sx, sy, srx, sry
                continue
        if cmd is None:
            raise BuildError("bad path: " + d[:40])
        low = cmd.lower()
        n = NARGS[low]
        args = [float(x) for x in toks[i:i + n]]
        if len(args) < n:
            raise BuildError("bad path args: " + d[:40])
        i += n
        rel = cmd.islower()
        if low == "h":
            x = args[0] + (cx if rel else 0.0)
            parts.append(_fmtn(R(x) - rx if rel else R(x), nd))
            cx, rx = x, R(x)
            continue
        if low == "v":
            y = args[0] + (cy if rel else 0.0)
            parts.append(_fmtn(R(y) - ry if rel else R(y), nd))
            cy, ry = y, R(y)
            continue
        out = []
        for k in range(0, n, 2):
            x, y = args[k] + (cx if rel else 0.0), args[k + 1] + (cy if rel else 0.0)
            out += [R(x) - rx, R(y) - ry] if rel else [R(x), R(y)]
            ex, ey = x, y
        parts.extend(_fmtn(v, nd) for v in out)
        cx, cy, rx, ry = ex, ey, R(ex), R(ey)
        if low == "m":
            sx, sy, srx, sry = cx, cy, rx, ry
    s = ""
    for p in parts:
        if p.isalpha() or not s or s[-1].isalpha() or p.startswith("-"):
            s += p
        else:
            s += "," + p
    return s


def compact_strokes(strokes, nd=1, limit=0.2):
    """compact_path for every stroke, checked: sampled points may move by at most `limit` units of the 109 box."""
    import numpy as np
    from shapes import sample_path
    out = []
    for d in strokes:
        c = compact_path(d, nd)
        a, b = np.array(sample_path(d)), np.array(sample_path(c))
        if a.shape != b.shape or float(np.abs(a - b).max()) > limit:
            raise BuildError("compacted stroke moved too far: " + d[:40])
        out.append(c)
    return out
