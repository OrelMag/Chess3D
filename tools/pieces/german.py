"""The German Knight pattern: the plain Staunton No. 6 of German clubs and tournaments, king 95 mm.

Pot-shaped bases on a flat plinth, a ridge where the stem begins, three rings under the heads, and a knight that is
sawn rather than carved: flat flanks, planed chest and cheeks, a drilled ring for an eye and a mane of straight saw cuts.
The outlines were measured, every millimetre of height, on a photograph of such a set taken square on; the shapes are
drawn here for this site.  Everything is in millimetres.  "L" and "S" mean what they mean in profiles.py.
"""
import numpy as np

from sdf import extrude, poly_sdf, smax, smin, smoothstep, spline

SCALE = 1.0
KNIGHT_SEAT = 21.3
KNIGHT_TOP = 71
# height above which a piece is carved, and its triangle budget
CARVED = {"R": (41.6, 12000), "N": (None, 72000), "B": (46.2, 14000), "Q": (62.5, 18000), "K": (78.6, 9000)}
FINIAL = {}
# how far a carved part reaches from the axis, where that is further than the turned body
REACH = {"K": 7.9}


def plinth(r, h, step):
    """The flat foot, and the step in to the pot, which begins at radius `step`."""
    return [("L", r - 0.25, 0), ("L", r, 0.35), ("L", r, h - 0.45), ("S", (r - 0.15, h - 0.1), (r - 0.5, h)), ("L", step + 0.1, h + 0.25), ("L", step, h + 0.6)]


def bead(r, lo, hi, a, b):
    """A round ring of radius r between two heights, on wood of radius a below it and b above."""
    d = hi - lo
    return [("L", a, lo), ("S", (r - 0.14 * d - 0.25, lo + 0.1 * d), (r, lo + 0.48 * d), (r - 0.14 * d - 0.25, hi - 0.1 * d), (b, hi))]


def ball(y, r, neck, flat=1.0):
    """A ball of radius r round height y, pressed to `flat` of its height."""
    a = np.linspace(-np.arccos(neck / r), np.pi / 2, 16)
    return [("L", neck, y + flat * r * np.sin(a[0])), ("S", *[(r * np.cos(t), y + flat * r * np.sin(t)) for t in a[1:]])]


PROFILES = {
    "P": [*plinth(14.3, 5.2, 13.2), ("S", (13.9, 7.6), (14.05, 8.8), (13.3, 10.6), (11.1, 12.5), (9.2, 14.1), (8.7, 15.3)), ("S", (8.95, 16.6), (8.6, 17.6), (7.2, 18.3)),
          ("S", (5.9, 20.1), (5.1, 22.6), (4.65, 25.0)), ("L", 4.65, 25.3), ("S", (8.3, 25.9), (9.4, 27.1)), ("S", (8.5, 28.4), (6.4, 29.8), (4.7, 30.6)), *ball(39.1, 9.3, 4.4)],
    "R": [*plinth(15.6, 5.2, 14.7), ("S", (15.3, 7.8), (15.45, 9.0), (14.9, 10.7), (13.2, 12.5), (12.05, 14.0), (11.9, 15.0)), ("S", (12.5, 16.7), (12.4, 17.7), (11.6, 18.3)),
          ("S", (9.7, 20.9), (8.3, 24.3), (7.5, 27.6), (7.05, 30.4), (6.9, 33.0), (7.2, 35.8)), ("L", 7.3, 36.2), ("S", (8.1, 36.6), (8.4, 37.6), (8.6, 38.3)),
          ("S", (9.4, 38.8), (10.8, 39.5)), ("L", 11.0, 40.0), ("L", 11.0, 40.9), ("L", 10.75, 41.1), ("L", 11.2, 41.4), ("L", 11.15, 53), ("L", 8.6, 53), ("L", 8.4, 49.6), ("S", (4, 49.2), (0, 49.1))],
    "N": [*plinth(16.1, 5.2, 14.9), ("S", (15.8, 7.4), (16.05, 9.2), (15.5, 11.2), (13.6, 13.4), (11.7, 14.9), (11.0, 16.2)), ("S", (11.2, 18.0), (12.4, 19.2), (12.5, 19.9), (12.0, 20.6)),
          ("L", 11.2, 20.8), ("L", 11.2, KNIGHT_SEAT), ("L", 0, KNIGHT_SEAT)],
    "B": [*plinth(15.9, 5.2, 14.9), ("S", (15.4, 7.6), (15.65, 8.9), (15.2, 10.9), (13.6, 12.9), (11.8, 14.7), (10.9, 16.6)), ("S", (11.2, 18.4), (11.75, 19.4), (11.3, 20.3)),
          ("S", (9.0, 22.0), (7.1, 25.1), (5.7, 28.6), (5.2, 32.2), (5.25, 34.4)), *bead(11.1, 34.7, 39.9, 5.4, 8.0), *bead(8.75, 40.0, 42.3, 7.9, 6.4),
          *bead(7.0, 42.6, 45.3, 6.2, 6.6), ("S", (8.4, 46.6), (10.0, 49.2), (10.75, 52.3), (10.4, 54.6), (9.2, 57.7), (7.4, 60.8), (5.4, 63.5)), ("L", 3.9, 65.1), *ball(67.2, 4.35, 3.7, 0.58)],
    "Q": [*plinth(17.8, 5.2, 16.8), ("S", (17.5, 8.6), (17.65, 10.0), (17.2, 11.8), (15.5, 14.8), (13.0, 17.4), (12.15, 19.6)), ("S", (12.7, 21.4), (13.35, 22.6), (12.8, 23.5)),
          ("S", (10.4, 25.6), (8.4, 29.3), (7.0, 33.7), (6.15, 38.2), (6.1, 42.0), (6.7, 44.8)), *bead(12.4, 45.4, 50.9, 7.4, 9.3), *bead(10.2, 51.0, 53.7, 9.2, 7.6),
          *bead(8.45, 53.8, 57.0, 7.5, 7.1), ("S", (7.4, 59.4), (7.9, 61.6), (9.1, 63.9), (10.9, 65.5)), ("S", (12.6, 66.3), (12.9, 67.2), (12.2, 68.2)), ("L", 7.7, 68.7),
          ("S", (7.0, 70.1), (5.8, 72.0), (4.1, 73.8), (2.5, 74.6)), ("L", 2.3, 74.8), *ball(77.4, 3.4, 2.2)],
    "K": [*plinth(17.9, 5.2, 16.7), ("S", (17.4, 8.6), (17.65, 10.6), (17.2, 12.5), (15.6, 15.4), (13.2, 18.0), (12.3, 20.2)), ("S", (12.8, 22.4), (13.6, 23.8), (13.0, 24.8)),
          ("S", (10.6, 26.6), (8.5, 30.1), (7.0, 33.8), (6.0, 38.2), (5.75, 41.8), (6.1, 44.9)), *bead(12.75, 45.5, 51.3, 7.0, 9.7), *bead(10.8, 51.4, 54.6, 9.6, 8.2),
          *bead(9.15, 54.7, 57.8, 8.1, 8.0), ("S", (8.6, 60.2), (9.9, 64.0), (11.5, 68.6), (12.8, 72.4)), ("S", (12.95, 73.5), (12.4, 75.1), (10.9, 76.3), (8.2, 77.3)),
          ("L", 5.0, 77.9), ("S", (4.7, 78.3), (4.95, 79.3), (4.6, 80.2)), ("L", 3.9, 80.5), ("L", 3.7, 82.3), ("L", 0, 82.3)],
}


def carve(piece, F, g):
    x, y, z = g.mesh()
    a, r = np.arctan2(z, x), np.sqrt(x * x + z * z)
    if piece == "R":       # six narrow saw cuts through a thin wall
        for k in range(6):
            t = np.pi * k / 3 + np.pi / 6
            along = x * np.cos(t) + z * np.sin(t)
            across = np.abs(x * np.sin(t) - z * np.cos(t)) - 0.8
            F = smax(F, -np.maximum(np.maximum(across, 50.2 - y), 4 - along), 0.15)
    if piece == "B":       # one slanting saw cut, straight down into the head
        c, q = np.cos(np.radians(33)), np.sin(np.radians(33))
        across = np.abs((z - 2.9) * c - (y - 59.4) * q) - 0.8
        depth = (z - 2.9) * q + (y - 59.4) * c
        F = smax(F, -np.maximum(np.maximum(across, -4.7 - depth), z * 0 + y - 66.4), 0.12)
        # the button on top is left whole
        F = np.minimum(F, (np.sqrt((r / 4.35) ** 2 + ((y - 67.2) / 2.52) ** 2) - 1) * 2.5)
    if piece == "Q":       # nine shallow bites round the rim of the coronet
        n = 9
        b = (a + np.pi / n) % (2 * np.pi / n) - np.pi / n
        u, w = r * np.sin(b), r * np.cos(b)
        bite = np.sqrt((u / 3.2) ** 2 + ((w - 14.3) / 2.6) ** 2 + ((y - 67.4) / 4.0) ** 2) - 1
        F = smax(F, -bite * 2.9, 0.25)
    if piece == "K":       # the cross: one sawn plate, notched above and below the arms
        half = [(0, 80.0), (3.9, 80.2), (4.9, 81.2), (4.9, 81.9), (3.9, 82.8), (3.7, 83.1), (7.1, 83.2), (7.4, 83.6), (7.4, 88.6), (7.0, 89.1), (3.6, 89.2),
                (4.3, 90.3), (4.6, 91.8), (4.4, 93.0), (3.6, 94.2), (2.2, 94.9), (0, 95.0)]
        plate = np.array(half + [(-p, q) for p, q in half[-2:0:-1]])
        Z, Y = np.meshgrid(g.axes[2], g.axes[1], indexing="ij")
        d = poly_sdf(plate, Z, Y, step=0.02).T[None]
        F = smin(F, extrude(d, np.abs(x), 3.3, 0.55), 0.5)
    return F


# ---- the knight, in side elevation: nose to the left, y up ----------------------
BACK = [(12.0, 21.3), (13.5, 23.8), (14.7, 27), (15.3, 31), (15.6, 37), (15.7, 45), (15.5, 51), (14.5, 55), (12.6, 58.4), (9.6, 62), (5.4, 66.1), (0.2, 69.8)]
FACE = [(-0.5, 69.4), (-0.8, 64.5), (-2.4, 63.9), (-5.3, 64.2)]
NOSE = [(-5.3, 64.2), (-6.6, 61.2), (-8.9, 57.6), (-11.9, 54.4), (-16.2, 51.8)]
MUZZLE = [(-16.2, 51.8), (-16.7, 50.4), (-16.4, 46.6), (-15.4, 45.2), (-13.4, 43.8), (-11.0, 43.9)]
JAW = [(-11.0, 43.9), (-10.8, 45.4), (-7.4, 45.6), (-4.4, 45.1), (-2.1, 44.4)]
CHEST = [(-2.1, 44.4), (-16.0, 23.8), (-11.6, 21.3)]


def knight_field(gx, gy, gz):
    """Distance in mm.  gx: along the board with the nose at -x, gy: up, gz: thickness."""
    X, Y = np.meshgrid(gx, gy, indexing="ij")
    half, mirror = np.unique(np.round(np.abs(gz), 6), return_inverse=True)  # both flanks are alike
    z = half[None, None, :]
    e = lambda a: a[:, :, None]
    line = np.vstack([spline(BACK, n=300), FACE, spline(NOSE, n=120), spline(MUZZLE, n=120), spline(JAW, n=120), CHEST])
    d = poly_sdf(line, X, Y, step=0.03)

    def inside(a, b):
        """How far a point lies to the inner side of the line from a to b."""
        a, b = np.array(a, float), np.array(b, float)
        n = np.array([a[1] - b[1], b[0] - a[0]]) / np.hypot(*(b - a))
        return (X - a[0]) * n[0] + (Y - a[1]) * n[1]

    # how thick the wood is, from the middle to a flank: planed flat, leaning together towards the ears, slighter at the
    # muzzle, with broad planes cut off the edges: down the chest from the throat, down the back, and beside the nose
    wide = np.interp(Y, [21, 27, 44, 58, 70], [12.0, 11.7, 9.5, 7.6, 5.4])
    # the cheek is planed towards the muzzle from an upright edge just before the eye
    wide = smin(wide, np.interp(X, [-16.5, -12, -5.4, 0], [4.4, 5.9, 8.5, 12]) + 30 * smoothstep(43.6, 40, Y), 0.3)
    chest = inside(CHEST[0], CHEST[1]) + 40 * smoothstep(43.4, 47, Y)
    back = -poly_sdf(np.vstack([[(12.0, -60)], spline(BACK, n=300), [(-60, 69.8), (-60, -60)]]), X, Y, step=0.05)
    nose = -poly_sdf(np.vstack([[(-5.3, 90), (60, 90), (60, -60), (-16.8, -60), (-16.8, 49.5)], spline(NOSE, n=120)[::-1]]), X, Y, step=0.05)
    # the plane leaves the chest a little round, so that it does not mirror the window like glass
    chest = chest + 0.9 * np.exp(-((chest - 4.5) / 3.6) ** 2)
    # at the throat the chest is as wide as the neck, and the planes begin from nothing
    breast = np.interp(Y, [21, 26, 44.4], [2.8, 3.6, 9.6])
    for room, edge, slope in [(chest, breast, 0.95), (back, 5.2, 1.2), (nose, 3.4, 1.15)]:
        wide = smin(wide, edge + slope * np.maximum(room, -2), 0.35)

    # the mane: straight saw cuts side by side in the flank, running out below
    cut = np.zeros_like(X)
    for i in range(8):
        off = np.abs(X - (8.6 + 1.42 * i - (58 - Y) * 0.38)) * 0.93
        end = 43.5 - 0.8 * i
        cut = np.maximum(cut, 0.8 * np.clip(1 - off / 0.56, 0, 1) * smoothstep(end - 1.5, end + 5, Y))
    n = np.hypot(X + 2.2, Y - 59.9)
    cut += 0.75 * np.exp(-((n - 2.3) / 0.32) ** 2) + 0.8 * smoothstep(0.55, 0.3, n)                    # the eye, a drilled ring
    cut += 1.3 * smoothstep(0.8, 0.45, np.hypot(X + 15.0, Y - 49.6))                                     # the nostril
    f = smax(e(d), (z - e(wide - cut)) * 0.8, 0.3)
    # the corners at the back are turned away towards the round of the base
    turn = np.interp(Y, [21, 24, 28, 37, 50], [12.4, 13.9, 15.6, 18.8, 30]) + 4 * smoothstep(0, -6, X)
    f = smax(f, (np.sqrt(X[:, :, None] ** 2 + z ** 2) - e(turn)) * 0.85, 0.4)

    mouth = np.maximum(np.abs(Y - 46.0 - (X + 15) * 0.42) - 0.28, X + 13.2)
    f = smax(f, -e(mouth) * np.ones_like(z), 0.12)
    # a wedge is cut out between the ears, and their fronts are hollowed
    wedge = (z - 0.2 - e(np.maximum(Y - 63.8, 0)) * 0.5) * 0.9
    f = smax(f, -np.maximum(wedge, e(np.maximum(63.8 - Y, X - 6.0))), 0.2)
    # slanted planes leave the field steeper than a distance, and the wear on the arrises is read off distances
    f = f.astype(np.float32)
    steep = np.sqrt(sum(np.gradient(f, axis, axis=i) ** 2 for i, axis in enumerate((gx, gy, half))))
    f = f / np.clip(steep, 0.6, 2.5)
    return f[:, :, mirror]
