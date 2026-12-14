"""A set in the manner of the 1950 Dubrovnik chessmen: low wide drums, no cross and no mitre.

The turned profiles are drawn for this site from the usual dimensions of such sets (king 95 mm),
and the knight is an original sculpt, not a copy of the one carved for the Olympiad.
Everything is in millimetres.  "L" and "S" mean what they mean in profiles.py.
"""
import numpy as np

from knight import bump, gouge, soften, taper
from sdf import curve_field, extrude, poly_sdf, smax, smin, smoothstep, spline

SCALE = 1.0
KNIGHT_SEAT = 17.5
KNIGHT_TOP = 67
TOP = {}
# height above which a piece is carved, and its triangle budget
CARVED = {"R": (40, 12000), "N": (None, 60000), "Q": (59, 26000)}
# height above which the wood is that of the other side
FINIAL = {"B": 65.9}


def drum(R, h, ridge):
    """Foot, groove, the wide drum and the ridge on its shoulder, which the stem then leaves."""
    k = R / 21
    return [("L", 20.0 * k, 0), ("L", 20.6 * k, 0.5), ("S", (20.9 * k, 1.5), (20.6 * k, 2.8)), ("L", 19.8 * k, 3.5), ("L", 19.8 * k, 4),
            ("S", (20.7 * k, 5.6), (21 * k, h * 0.42), (20.3 * k, h * 0.65), (18.2 * k, h * 0.86), (ridge + 0.9, h)),
            ("L", ridge + 0.5, h + 0.2), ("S", (ridge + 0.6, h + 1), (ridge - 0.4, h + 1.7))]


def collar(y, r, stem, head):
    """A disc with a smaller ring on it."""
    return [("S", (r * 0.82, y + 0.5), (r, y + 1.8), (r * 0.9, y + 3.0), (head + 1.9, y + 4.1)), ("L", head + 1.4, y + 4.5),
            ("S", (head + 2.0, y + 5.3), (head + 1.3, y + 6.3)), ("L", head, y + 6.8)]


def ball(y, r, neck):
    """A ball of radius r round height y on a thin neck."""
    a = np.linspace(-np.arccos(neck / r), np.pi / 2, 14)
    return [("L", neck, y + r * np.sin(a[0])), ("S", *[(r * np.cos(t), y + r * np.sin(t)) for t in a[1:]])]


PROFILES = {
    "P": [*drum(16.4, 13.2, 9.6), ("S", (7.9, 18.2), (6.2, 22.4), (5.5, 26.4)), ("L", 5.5, 27),
          ("S", (8.2, 27.5), (9.8, 28.8), (8.8, 30), (5.4, 31.4)), *ball(39.4, 7.5, 4.6)],
    "R": [*drum(18.4, 15, 12.8), ("S", (11.4, 20.6), (10.1, 27), (9.8, 33), (10.1, 36.6)), ("S", (11.4, 38), (12.9, 39.4)),
          ("L", 13.2, 40.4), ("L", 13.2, 52), ("L", 10.3, 52), ("L", 10.1, 47.4), ("S", (5, 47), (0, 46.9))],
    "N": [*drum(18.4, 14.4, 12.6), ("L", 12.2, KNIGHT_SEAT), ("L", 0, KNIGHT_SEAT)],
    "B": [*drum(18, 15, 10.8), ("S", (8.6, 21), (6.7, 28), (5.9, 35), (5.9, 39.6)), ("L", 6, 40), *collar(40, 10.8, 6, 5.6),
          ("S", (6.5, 49.5), (8.3, 54), (9.2, 58), (8.7, 61.6), (6.6, 64.3), (3.4, 65.5)), ("L", 2.7, 65.8), *ball(69.6, 4.2, 2.5)],
    "Q": [*drum(20, 17.4, 13.2), ("S", (10.6, 25), (8.3, 33), (7.3, 41), (7.2, 47.4)), ("L", 7.3, 48), *collar(48, 12.4, 7.3, 6.9),
          ("S", (7.5, 58), (9.6, 62), (12.0, 65.4), (12.9, 68.6), (12.2, 71)), ("S", (11, 71.9), (9.9, 71.8)),
          ("S", (8.8, 73.2), (6, 75), (3.4, 75.8)), ("L", 2.9, 76.1), *ball(80.4, 4.5, 2.7)],
    "K": [*drum(21, 18.4, 14), ("S", (11.2, 26), (8.8, 35), (7.7, 44), (7.5, 52.4)), ("L", 7.6, 53), *collar(53, 13.2, 7.6, 7.7),
          ("S", (8.6, 63.6), (10.6, 71), (13.1, 79.6)), ("S", (13.4, 80.8), (12.8, 81.7)), ("S", (9, 83.1), (4.6, 84)),
          ("L", 4.1, 84.7), *ball(90.1, 4.9, 2.9)],
}


def carve(piece, F, g):
    x, y, z = g.mesh()
    a, r = np.arctan2(z, x), np.sqrt(x * x + z * z)
    if piece == "R":       # five embrasures sawn through the parapet
        for k in range(5):
            t = 2 * np.pi * k / 5 + 0.3
            along = x * np.cos(t) + z * np.sin(t)
            across = np.abs(x * np.sin(t) - z * np.cos(t)) - 1.5
            F = smax(F, -np.maximum(np.maximum(across, 47.6 - y), 5 - along), 0.25)
    if piece == "Q":       # flutes scooped out round the crown
        n = 10
        b = (a + np.pi / n) % (2 * np.pi / n) - np.pi / n
        u, w, v = r * np.sin(b), r * np.cos(b) - 14.9, y - 68.6
        scoop = (np.sqrt((u / 3.5) ** 2 + (w / 4.3) ** 2 + (v / 5.4) ** 2) - 1) * 3.4
        F = smax(F, -scoop, 0.3)
    return F


# ---- the knight, in side elevation: nose to the left, y up ----------------------
HEAD = [(-3.0, 62.2), (-6.4, 60.6), (-8.6, 57.0), (-11.2, 52.6), (-14.2, 48.0), (-16.6, 44.4), (-17.2, 41.4), (-15.8, 39.0),
        (-13.2, 38.0), (-10.8, 38.8), (-8.4, 39.4), (-5.4, 37.8), (-1.6, 38.2), (2.0, 41.4), (4.0, 46.6), (4.0, 53.0), (1.6, 59.0)]
NECK = [(-11.6, 14), (-12.4, 19), (-12.7, 23.5), (-11.6, 28), (-8.9, 32), (-6.0, 35.4), (-4.6, 39.5), (-5.6, 47), (-6.0, 55),
        (-4.0, 61.2), (0.4, 62.2), (5.2, 59.8), (9.0, 55.0), (11.2, 48.6), (11.9, 41), (11.5, 33), (11.0, 26), (11.4, 20), (12.0, 14)]
CREST = [(-3.6, 62.0), (0.8, 62.6), (5.6, 60.2), (9.4, 55.4), (11.7, 48.8), (12.4, 41), (12.0, 33), (11.5, 26.6), (11.7, 21.6)]
EAR = [(-5.6, 59.4), (-8.0, 62.0), (-9.2, 65.6), (-6.2, 65.2), (-2.6, 63.4), (-0.8, 60.8), (-3.2, 58.8)]


def knight_field(gx, gy, gz):
    """Distance in mm.  gx: along the board with the nose at -x, gy: up, gz: thickness."""
    X, Y = np.meshgrid(gx, gy, indexing="ij")
    half, mirror = np.unique(np.round(np.abs(gz), 6), return_inverse=True)  # both flanks are alike
    z = half[None, None, :]
    e = lambda a: a[:, :, None]
    pitch = gx[1] - gx[0]
    near = lambda pts: poly_sdf(spline(pts, True), X, Y, step=0.03)
    dh, dn = soften(near(HEAD), 1.3, pitch), soften(near(NECK), 2.0, pitch)

    # ---- head: broad planes, few cuts ---------------------------------------
    H = np.zeros_like(X)
    H = bump(H, X, Y, (-2.4, 45.6), 6.4, 6.4, 0, 1.1)        # the round cheek
    H = bump(H, X, Y, (-9.6, 46.8), 4.2, 2.4, 55, -0.9)      # hollow before it
    H = bump(H, X, Y, (-6.6, 55.2), 2.6, 1.7, 35, -1.0)      # socket
    for pts, w, dep in [
        ([(-9.4, 55.0), (-7.6, 57.6), (-4.6, 57.6), (-2.6, 55.6)], 0.8, -0.9),                                  # brow
        ([(-16.6, 41.2), (-14.4, 41.0), (-12.2, 41.5), (-10.4, 42.7)], 0.42, 1.1),                               # mouth
        ([(-7.4, 41.4), (-8.4, 45.2), (-6.8, 49.6), (-3.2, 51.8), (0.6, 50.6), (2.6, 47.2)], 0.5, 0.75),        # edge of the cheek
        ([(-13.4, 47.4), (-11.2, 50.6), (-9.4, 53.4)], 0.8, 0.5),                                               # beside the nose
    ]:
        d, w8, _ = taper(pts, X, Y, 0.2, 0.2)
        H = gouge(H, d, w, dep * w8)
    r = np.hypot((X + 6.7) / 1.45, (Y - 55.1) - (X + 6.7) * 0.25)
    H += 1.15 * np.clip(1 - (r / 1.05) ** 2, 0, 1) ** 0.6     # eye
    n = np.hypot((X + 14.8) / 1.3, Y - 44.2)
    H += 0.4 * np.exp(-((n - 1.5) / 0.7) ** 2) - 1.5 * np.exp(-(n / 0.85) ** 2.4)   # nostril
    hh = np.interp(X, [-17, -14, -10, -5, 1, 4], [4.0, 4.9, 5.6, 7.2, 7.8, 7.4]) * (1 - 0.14 * smoothstep(50, 60, Y))
    head = extrude(e(dh), z, e(hh), e(hh * 0.72)) - e(H * smoothstep(0.1, -1.4, dh))

    # ---- neck ---------------------------------------------------------------
    B = np.zeros_like(X)
    for pts, w, dep in [
        ([(5.4, 55.0), (7.6, 48.0), (7.6, 40), (6.6, 32), (6.4, 24)], 0.55, 1.1),                               # where the mane begins
        ([(-7.2, 33.6), (-2.6, 34.6), (2.4, 37.6), (5.0, 42.6)], 1.6, 0.8),                                     # under the jaw
    ]:
        d, w8, _ = taper(pts, X, Y, 0.15, 0.2)
        B = gouge(B, d, w, dep * w8)
    B = bump(B, X, Y, (-6.5, 23.5), 5.5, 6.5, 0, 0.8)         # breast
    hn = np.interp(Y, [14, 18, 24, 32, 42, 52, 62], [11.9, 11.6, 10.4, 8.6, 7.4, 6.6, 5.6])
    neck = extrude(e(dn), z, e(hn), e(hn * 0.86)) - e(B * smoothstep(0, -1.2, dn))
    neck = smax(neck, np.sqrt(X[:, :, None] ** 2 + z ** 2) - 12.3 - 0.35 * np.maximum(e(Y - KNIGHT_SEAT), 0), 1.0)

    # ---- mane: one row of broad locks along the crest --------------------------
    line = spline(CREST, n=800)
    dm, s, L = curve_field(line, X, Y, step=0.03)
    tooth = (s % (L / 15)) / (L / 15)                          # rises slowly, falls at once
    wide = (1.5 + 0.75 * tooth ** 1.4) * smoothstep(0, 0.1, s / L) ** 0.5 * (1 - 0.45 * smoothstep(0.85, 1, s / L))
    cut = 0.45 * np.exp(-(np.minimum(tooth, 1 - tooth) * (L / 15) / 0.36) ** 2)
    hm = np.interp(s / L, [0, 0.15, 0.6, 1], [2.2, 3.2, 4.2, 4.6])
    mane = extrude(e((dm - wide) * 0.85), z, e(hm), 1.7) + e(cut)

    f = smin(smin(neck, head, 0.9), mane, 1.6)
    leaf = poly_sdf(spline(EAR, True), X, Y, step=0.03)
    ear = extrude(e(leaf), z - 3.5, 1.7, 1.3)
    d, w8, _ = taper([(-4.4, 60.4), (-6.2, 62.4), (-7.9, 64.4)], X, Y, 0.2, 0.2)
    ear = ear + e(0.9 * np.exp(-(d / 0.6) ** 2) * w8) * smoothstep(3.6, 4.6, z)      # its shell
    return smin(f, ear, 0.8)[:, :, mirror]
