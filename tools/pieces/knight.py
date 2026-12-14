"""The knight: an original sculpt after the Elgin-marbles horse of the 1849 pattern.

Everything is drawn in side elevation (pixels, y down, nose to the left) and given
depth by rounded extrusions; the carver's gouge marks are a relief field on top.
"""
import numpy as np

from profiles import KNIGHT_SEAT, MM
from sdf import capsule, curve_field, extrude, poly_sdf, smax, smin, smoothstep, spline

PX = 2.83          # elevation pixels per profile pixel
X0, Y0 = 372, 905  # turning axis and seat line
S = MM / PX

HEAD = [(462, 190), (425, 176), (380, 171), (320, 176), (240, 188), (172, 186), (135, 194), (104, 216), (86, 242),
        (84, 268), (91, 292), (92, 318), (93, 340), (112, 356), (136, 366), (146, 386), (168, 400), (194, 392),
        (222, 378), (252, 377), (280, 391), (308, 416), (340, 442), (378, 459), (418, 461), (455, 446), (484, 418),
        (508, 380), (535, 325), (548, 268), (520, 215)]
BODY = [(360, 1180), (200, 1160), (172, 1000), (160, 890), (130, 812), (100, 744), (97, 700), (112, 642), (152, 578),
        (208, 518), (268, 468), (322, 428), (390, 370), (450, 300), (490, 235), (535, 190), (590, 190), (622, 240),
        (634, 330), (622, 430), (592, 530), (556, 620), (538, 690), (545, 755), (570, 820), (584, 890), (576, 1000),
        (540, 1160)]
MANE_OUT = [(440, 186), (462, 168), (486, 132), (512, 115), (546, 122), (584, 152), (622, 196), (648, 246),
            (662, 310), (663, 380), (650, 462), (626, 546), (594, 628), (574, 690), (576, 738), (606, 780),
            (652, 818), (673, 846), (674, 872)]
MANE_IN = [(590, 886), (566, 838), (530, 776), (512, 716), (522, 636), (556, 548), (588, 452), (604, 350),
           (596, 266), (570, 222), (520, 206), (470, 204)]


def gouge(D, d, width, depth, k=2.0):
    """Round-bottomed cut of given half width (negative depth raises a bead)."""
    return D - depth * np.exp(-np.abs(d / width) ** k * 1.2)


def bump(D, X, Y, c, a, b, ang, amount):
    t = np.radians(ang)
    u, v = (X - c[0]) * np.cos(t) + (Y - c[1]) * np.sin(t), -(X - c[0]) * np.sin(t) + (Y - c[1]) * np.cos(t)
    return D + amount * np.exp(-((u / a) ** 2 + (v / b) ** 2) ** 1.5)


def taper(curve, X, Y, lo=0.25, hi=0.25):
    d, s, L = curve_field(spline(curve, n=200), X, Y)
    t = s / L
    return d, smoothstep(0, lo, t) * smoothstep(1, 1 - hi, t), t


def field(gx, gy, gz):
    """SDF in mm.  gx: along the board with the nose at -x, gy: up, gz: thickness."""
    X, Y = np.meshgrid(gx / S + X0, Y0 - (gy / MM - KNIGHT_SEAT) * PX, indexing="ij")
    z = np.abs(gz / S)[None, None, :]
    e = lambda a: a[:, :, None]

    dh = poly_sdf(spline(HEAD, True), X, Y)
    db = poly_sdf(spline(BODY, True), X, Y)
    dm = poly_sdf(np.vstack([spline(MANE_OUT, n=600), spline(MANE_IN, n=600)]), X, Y)

    # ---- relief of the head -------------------------------------------------
    H = np.zeros_like(X)
    H = bump(H, X, Y, (262, 296), 72, 26, 12, -18)     # hollow of the cheek
    H = bump(H, X, Y, (250, 246), 88, 12, -4, 10)      # facial crest
    H = bump(H, X, Y, (238, 214), 80, 10, -6, -5)
    H = bump(H, X, Y, (340, 318), 60, 17, 20, 13)      # cheekbone
    H = bump(H, X, Y, (410, 386), 82, 64, -18, 16)     # jowl
    H = bump(H, X, Y, (414, 392), 44, 32, -18, -13)
    H = bump(H, X, Y, (430, 300), 44, 24, 20, -8)
    H = bump(H, X, Y, (418, 218), 44, 18, 8, -9)       # temple
    H = bump(H, X, Y, (218, 340), 34, 15, 18, -6)
    ex, ey = 338, 256
    r = np.hypot((X - ex) / 1.12, Y - ey)
    H += 9 * np.exp(-(r / 52) ** 4)                    # orbit
    H = gouge(H, r - 29, 5, 12)
    H += np.where(r < 28, 8 * np.sqrt(np.clip(1 - (r / 28) ** 2, 0, 1)), 0)
    H = gouge(H, r - 10, 2.6, 4)
    for pts, w, dep in [
        ([(288, 262), (304, 226), (338, 212), (372, 222), (394, 254)], 7, -10),    # brow
        ([(374, 274), (392, 306), (412, 342)], 5, 9),
        ([(470, 300), (488, 346), (482, 396), (452, 432), (410, 446)], 9, 9),
        ([(200, 268), (206, 298), (204, 330), (190, 356)], 6, -8),                # fold behind the mouth
        ([(216, 264), (224, 300), (220, 336)], 6, 8),
        ([(98, 276), (126, 281), (160, 288), (192, 298)], 5, -5),                 # upper lip
        ([(118, 349), (146, 358), (178, 360)], 5, -4),
        ([(150, 186), (172, 206), (196, 222)], 6, 5),
    ]:
        d, w8, _ = taper(pts, X, Y)
        H = gouge(H, d, w, dep * w8)
    n = np.hypot((X - 138) * 0.9 + (Y - 240) * 0.35, (Y - 240) * 0.95 - (X - 138) * 0.2)
    H += 9 * np.exp(-((n - 22) / 10) ** 2)             # flared nostril
    H -= 20 * np.exp(-(n / 13) ** 3)

    hh = np.interp(X, [80, 110, 160, 230, 330, 420, 500, 560], [40, 50, 56, 63, 84, 92, 88, 80])
    hh *= 1 - 0.16 * smoothstep(300, 180, Y)           # narrower over the brow
    head = extrude(e(dh), z, e(hh), e(np.clip(hh * 0.72, 10, 60))) - e(H * smoothstep(2, -20, dh))

    lips = [(40, 291), (96, 292), (130, 296), (164, 303), (184, 313), (193, 327), (188, 342), (172, 348), (140, 344),
            (112, 336), (84, 331), (40, 330)]
    dl = poly_sdf(spline(lips, True), X, Y)
    core = poly_sdf([(112, 270), (230, 270), (230, 380), (112, 380)], X, Y)
    head = smax(head, -np.maximum(e(dl), -extrude(e(core), z, e(hh - 22), 8)), 5)
    teeth_up = poly_sdf([(95, 280), (170, 290), (170, 319), (160, 321), (97, 313)], X, Y)
    teeth_lo = poly_sdf([(100, 326), (158, 333), (158, 352), (104, 346)], X, Y)
    notch = 5 * np.exp(-(((X - 108 + 8.5) % 17 - 8.5) / 2.2) ** 2)
    front = np.where(X[:, :, None] < 103, 5 * np.exp(-((z % 15 - 0.0) / 2.2) ** 2) + 5 * np.exp(-((z % 15 - 15) / 2.2) ** 2), 0)
    for t, h in ((teeth_up, hh - 9), (teeth_lo, hh - 12)):
        head = np.minimum(head, extrude(e(t), z, e(h), 5) + np.maximum(e(notch), front))

    # ---- neck and breast ----------------------------------------------------
    B = np.zeros_like(X)
    for pts, w, dep in [
        ([(532, 400), (488, 478), (440, 566), (404, 650), (392, 742), (404, 806)], 27, 26),
        ([(586, 420), (556, 520), (508, 628), (484, 716), (492, 806), (520, 856)], 19, 17),
        ([(512, 400), (462, 486), (404, 586), (352, 700), (330, 800)], 20, -9),
        ([(246, 496), (300, 520), (366, 524), (428, 504)], 6, 9),
        ([(276, 468), (330, 492), (386, 494), (436, 474)], 6, 9),
        ([(306, 444), (352, 466), (400, 470)], 5, 7),
    ]:
        d, w8, _ = taper(pts, X, Y)
        B = gouge(B, d, w, dep * w8)
    B = bump(B, X, Y, (232, 690), 96, 130, 22, 12)
    hb = np.interp(Y, [180, 300, 400, 470, 540, 640, 760, 860, 905], [70, 72, 76, 94, 124, 164, 194, 208, 210])
    hb = hb - 34 * smoothstep(470, 640, X) * smoothstep(900, 700, Y)
    body = extrude(e(db), z, e(hb), e(np.clip(hb * 0.93, 10, 180))) - e(B * smoothstep(0, -26, db))
    seat = np.sqrt((X[:, :, None] - X0) ** 2 + z ** 2) - 219 - 0.75 * np.maximum(e(Y0 - Y), 0)
    body = smax(body, seat, 14)

    # ---- mane ---------------------------------------------------------------
    mid = spline([(452, 186), (500, 160), (545, 168), (600, 212), (630, 290), (634, 380), (616, 476), (580, 578),
                  (548, 660), (542, 730), (578, 800), (640, 866)], n=700)
    _, s, L = curve_field(mid, X, Y)
    rng = np.random.default_rng(1849)                  # no two strokes of the V-tool are alike
    cuts = np.cumsum(rng.uniform(19, 26, 60))
    depth = rng.uniform(0.75, 1.1, 60)
    skew = s + 0.10 * curve_field(spline(MANE_IN, n=600), X, Y)[0]
    k = np.abs(skew[..., None] - cuts).argmin(-1)
    gap = np.abs(skew - cuts[k])
    M = -7.5 * depth[k] * np.exp(-(gap / 3.6) ** 1.5)
    lock = np.clip(gap / 10, 0, 1)
    hm = np.interp(s / L, [0, 0.08, 0.2, 0.6, 1], [26, 34, 46, 50, 42]) + 3 * lock
    mane = extrude(e(dm - M * 0.28), z, e(hm), 13) - e(M)

    f = smin(head, body, 6)
    f = smin(f, mane, 5)

    # ---- ears, laid back ----------------------------------------------------
    P = (X[:, :, None], Y[:, :, None], z)
    ear = smin(capsule(P, (474, 258, 70), (552, 243, 84), 18, 25), capsule(P, (552, 243, 84), (642, 202, 74), 25, 5), 12)
    f = smin(f, ear, 7)
    f = smax(f, -smin(capsule(P, (498, 262, 98), (560, 238, 112), 4, 12), capsule(P, (560, 238, 112), (626, 210, 87), 12, 3), 6), 4)
    return f * S
