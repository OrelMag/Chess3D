"""White-balances a room photograph:  python tools/rooms/balance.py in.hdr out.hdr R,G,B [chroma]

A camera set for daylight sees lamplight as deep orange; eyes adapt to it.  The average
colour of the room is brought to R,G,B (only the ratios count) without changing its
brightness, and `chroma` below 1 draws the single colours towards that average tint.
Needs numpy only.
"""
import sys

import numpy as np

WEIGHT = np.array([0.2126, 0.7152, 0.0722])


def read(path):
    data = open(path, "rb").read()
    end = data.index(b"\n\n") + 2
    stop = data.index(b"\n", end)
    _, h, _, w = data[end:stop].split()
    h, w, at = int(h), int(w), stop + 1
    out = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        assert data[at] == data[at + 1] == 2, "only run-length encoded files"
        at += 4
        for c in range(4):
            x = 0
            while x < w:
                n = data[at]
                if n > 128:
                    out[y, x : x + n - 128, c] = data[at + 1]
                    x, at = x + n - 128, at + 2
                else:
                    out[y, x : x + n, c] = np.frombuffer(data, np.uint8, n, at + 1)
                    x, at = x + n, at + 1 + n
    return out[..., :3] * np.exp2(out[..., 3:].astype(float) - 136)


def write(path, rgb):
    h, w, _ = rgb.shape
    top = np.maximum(rgb.max(2), 1e-30)
    e = np.floor(np.log2(top)) + 1
    px = np.concatenate([np.clip(rgb * np.exp2(8 - e)[..., None], 0, 255), (e + 128)[..., None]], 2).astype(np.uint8)
    out = bytearray(b"#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n" % (h, w))
    for row in px:
        out += bytes([2, 2, w >> 8, w & 255])
        for line in row.T:
            x, plain = 0, bytearray()
            cuts = np.flatnonzero(np.diff(line)) + 1
            for run in np.split(line, cuts):
                if len(run) < 4:
                    plain += run.tobytes()
                    continue
                for i in range(0, len(plain), 128):
                    out += bytes([len(plain[i : i + 128])]) + plain[i : i + 128]
                plain = bytearray()
                for i in range(0, len(run), 127):
                    out += bytes([128 + len(run[i : i + 127]), run[0]])
            for i in range(0, len(plain), 128):
                out += bytes([len(plain[i : i + 128])]) + plain[i : i + 128]
    open(path, "wb").write(out)


if __name__ == "__main__":
    src, dst, want = sys.argv[1:4]
    chroma = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
    a = read(src)
    area = np.sin((np.arange(len(a)) + 0.5) / len(a) * np.pi)[:, None, None]  # rows near the poles are small
    mean = (a * area).sum((0, 1)) / (area.sum() * a.shape[1])
    want = np.array([float(v) for v in want.split(",")])
    want /= want @ WEIGHT
    b = a * want / mean * (mean @ WEIGHT)
    light = (b @ WEIGHT)[..., None]
    # lamps and lit doorways were too bright for the camera, so their colour is wrong: they get the tint alone
    chroma = chroma * np.clip(2 - light / (4 * (mean @ WEIGHT)), 0, 1)
    b = np.maximum(want * light * (1 - chroma) + b * chroma, 0)
    print("mean", mean.round(3), "->", ((b * area).sum((0, 1)) / (area.sum() * a.shape[1])).round(3))
    write(dst, b)
