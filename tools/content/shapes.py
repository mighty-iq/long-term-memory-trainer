"""Visual similarity of two characters from their KanjiVG stroke paths (build-time check for kanji twins).

Each stroke's SVG path (M/C/S/L commands, absolute or relative) is sampled into points, drawn into a 48×48 grid
with a soft pen, and the two images are compared by cosine similarity after a small blur. Lookalikes such as
未/末 or 土/士 score high; characters that only share a component score lower."""
import re

import numpy as np

N = 48
TOKEN = re.compile(r"[MmCcSsLlZzHhVv]|-?\d*\.?\d+(?:e-?\d+)?")


def sample_path(d, step=0.08):
    pts, cur, start, prev_c2, cmd = [], np.zeros(2), np.zeros(2), None, None
    toks = TOKEN.findall(d)
    i = 0

    def num():
        nonlocal i
        v = float(toks[i])
        i += 1
        return v
    while i < len(toks):
        if re.match(r"[A-Za-z]", toks[i]):
            cmd = toks[i]
            i += 1
            if cmd in "Zz":
                pts.append(start.copy())
                cur = start.copy()
                continue
        rel = cmd.islower()
        c = cmd.upper()
        base = cur if rel else np.zeros(2)
        if c == "M":
            cur = base + np.array([num(), num()])
            start = cur.copy()
            pts.append(cur.copy())
            cmd = "l" if rel else "L"
            prev_c2 = None
        elif c == "L":
            nxt = base + np.array([num(), num()])
            for t in np.arange(step, 1 + 1e-9, step):
                pts.append(cur + (nxt - cur) * t)
            cur, prev_c2 = nxt, None
        elif c in "HV":
            v = num()
            nxt = cur.copy()
            if c == "H":
                nxt[0] = (cur[0] if rel else 0) + v
            else:
                nxt[1] = (cur[1] if rel else 0) + v
            pts.append(nxt)
            cur, prev_c2 = nxt, None
        elif c in "CS":
            if c == "C":
                c1 = base + np.array([num(), num()])
            else:
                c1 = 2 * cur - prev_c2 if prev_c2 is not None else cur.copy()
            c2 = base + np.array([num(), num()])
            p3 = base + np.array([num(), num()])
            for t in np.arange(step, 1 + 1e-9, step):
                pts.append((1 - t) ** 3 * cur + 3 * (1 - t) ** 2 * t * c1 + 3 * (1 - t) * t ** 2 * c2 + t ** 3 * p3)
            cur, prev_c2 = p3, c2
        else:
            raise ValueError("unsupported path command " + cmd)
    return pts


def image(strokes):
    img = np.zeros((N, N))
    for d in strokes:
        for p in sample_path(d):
            x, y = p[0] / 109.0 * (N - 1), p[1] / 109.0 * (N - 1)
            x0, y0 = int(round(x)), int(round(y))
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    xx, yy = x0 + dx, y0 + dy
                    if 0 <= xx < N and 0 <= yy < N:
                        img[yy, xx] = max(img[yy, xx], 1.0 if dx == dy == 0 else 0.6)
    k = np.array([1, 4, 6, 4, 1]) / 16.0
    for _ in range(2):
        img = np.apply_along_axis(lambda r: np.convolve(r, k, mode="same"), 0, img)
        img = np.apply_along_axis(lambda r: np.convolve(r, k, mode="same"), 1, img)
    return img


def similarity(sa, sb, shift=2):
    """Cosine similarity of the blurred images, best over shifts of up to `shift` cells (handwriting-like offsets)."""
    a, b = image(sa), image(sb)
    best = 0.0
    for dx in range(-shift, shift + 1):
        for dy in range(-shift, shift + 1):
            bb = np.roll(np.roll(b, dy, axis=0), dx, axis=1)
            v = float((a * bb).sum() / (np.linalg.norm(a) * np.linalg.norm(bb) + 1e-12))
            best = max(best, v)
    return best
