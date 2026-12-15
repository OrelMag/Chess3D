"""The knight: an original sculpt after the Elgin-marbles horse of the 1849 pattern.

Everything is traced in side elevation (five units per photo pixel, y down, nose to the left) and given
depth by rounded extrusions; the carver's gouge marks are a relief field on top.
"""
import numpy as np
from scipy.ndimage import gaussian_filter

from profiles import KNIGHT_SEAT, MM
from sdf import capsule, curve_field, extrude, poly_sdf, smax, smin, smoothstep, spline

PX = 5.0            # trace pixels per profile pixel
X0, Y0 = 587.5, 1510  # turning axis and seat line
S = MM / PX

HEAD = [(690, 186), (600, 192), (500, 206), (400, 223), (300, 239), (205, 256), (163, 280), (140, 316), (131, 355),
        (121, 395), (133, 424), (166, 447), (172, 480), (186, 520), (212, 547), (245, 582), (284, 606), (312, 593),
        (342, 571), (386, 565), (428, 588), (454, 628), (482, 654), (545, 665), (625, 656), (702, 626), (770, 572),
        (815, 502), (838, 420), (862, 350), (905, 290), (860, 222), (780, 190)]
BODY = [(565, 1960), (290, 1940), (225, 1700), (186, 1530), (176, 1490), (150, 1405), (142, 1345), (162, 1295),
        (174, 1235), (172, 1150), (203, 1040), (258, 940), (338, 838), (420, 758), (485, 697), (600, 560), (720, 430),
        (810, 300), (870, 215), (940, 215), (985, 300), (1000, 420), (985, 600), (960, 740), (925, 850), (895, 960),
        (872, 1080), (872, 1170), (888, 1270), (905, 1350), (925, 1420), (925, 1500), (925, 1700), (900, 1930)]
MANE_OUT = [(640, 184), (690, 132), (735, 94), (800, 86), (870, 105), (930, 145), (975, 187), (1012, 240), (1046, 310),
            (1060, 400), (1062, 520), (1055, 640), (1032, 740), (1002, 850), (975, 925), (950, 1005), (935, 1080),
            (931, 1160), (940, 1230), (962, 1310), (1000, 1378), (1040, 1438), (1042, 1466)]
MANE_IN = [(985, 1488), (900, 1480), (900, 1420), (884, 1350), (868, 1270), (855, 1170), (855, 1080), (875, 970),
           (910, 850), (945, 740), (970, 620), (975, 480), (968, 340), (940, 265), (880, 225), (800, 205), (700, 200)]


def gouge(D, d, width, depth, k=2.0):
    """Round-bottomed cut of given half width (negative depth raises a bead)."""
    return D - depth * np.exp(-np.abs(d / width) ** k * 1.2)


def bump(D, X, Y, c, a, b, ang, amount):
    t = np.radians(ang)
    u, v = (X - c[0]) * np.cos(t) + (Y - c[1]) * np.sin(t), -(X - c[0]) * np.sin(t) + (Y - c[1]) * np.cos(t)
    return D + amount * np.exp(-((u / a) ** 2 + (v / b) ** 2) ** 1.5)


def soften(d, width, pitch):
    """Smooths the ridge a distance field has along its middle, leaving the outline alone."""
    return d + (gaussian_filter(d, width / pitch) - d) * smoothstep(-0.6 * width, -2.2 * width, d)


def taper(curve, X, Y, lo=0.25, hi=0.25):
    d, s, L = curve_field(spline(curve, n=200), X, Y)
    t = s / L
    return d, smoothstep(0, lo, t) * smoothstep(1, 1 - hi, t), t


def field(gx, gy, gz):
    """SDF in mm.  gx: along the board with the nose at -x, gy: up, gz: thickness."""
    X, Y = np.meshgrid(gx / S + X0, Y0 - (gy / MM - KNIGHT_SEAT) * PX, indexing="ij")
    half, mirror = np.unique(np.round(np.abs(gz), 6), return_inverse=True)  # both flanks are alike
    z = (half / S)[None, None, :]
    e = lambda a: a[:, :, None]

    pitch = (gx[1] - gx[0]) / S
    dh = soften(poly_sdf(spline(HEAD, True), X, Y), 26, pitch)
    db = soften(poly_sdf(spline(BODY, True), X, Y), 44, pitch)
    dm = poly_sdf(np.vstack([spline(MANE_OUT, n=600), spline(MANE_IN, n=600)]), X, Y)

    # ---- relief of the head -------------------------------------------------
    H = np.zeros_like(X)
    H = bump(H, X, Y, (655, 500), 150, 112, -20, 26)   # jowl
    H = bump(H, X, Y, (455, 520), 80, 46, 14, -16)     # hollow before it
    H = bump(H, X, Y, (543, 304), 34, 26, 10, -20)      # corners of the socket
    H = bump(H, X, Y, (672, 304), 40, 32, 0, -27)
    H = bump(H, X, Y, (735, 300), 50, 26, 0, -8)       # temple
    for pts, w, dep in [
        ([(512, 282), (552, 250), (612, 240), (668, 272)], 17, -22),               # brow
        ([(262, 322), (390, 336), (510, 336)], 19, 11),                            # under the nasal bone
        ([(325, 366), (470, 355), (640, 381), (822, 372)], 15, -19),               # facial crest
        ([(330, 394), (430, 399), (545, 396)], 11, 13),
        ([(322, 421), (430, 426), (550, 412)], 12, -11),                           # muscles of the cheek
        ([(330, 450), (430, 460), (545, 442)], 12, 13),
        ([(312, 492), (420, 494), (530, 500)], 15, -12),
        ([(205, 372), (262, 366), (322, 384), (336, 430), (322, 486)], 10, 10),    # round the mouth
        ([(136, 402), (190, 418), (250, 412), (306, 418)], 10, -8),                # lips
        ([(196, 528), (250, 530), (318, 505)], 10, -8),
    ]:
        d, w8, _ = taper(pts, X, Y)
        H = gouge(H, d, w, dep * w8)
    r = np.hypot((X - 602) / 1.75, (Y - 290) + (X - 602) * 0.16)   # the eye stands out, as on the horse of Selene
    H += 12 * np.clip(1 - (r / 17) ** 2, 0, 1) ** 0.7
    for pts, w, dep in [
        ([(560, 297), (578, 272), (604, 264), (630, 271), (650, 290)], 8, -12),    # upper lid
        ([(562, 300), (584, 314), (610, 315), (644, 296)], 7, -7),                 # lower lid
    ]:
        d, w8, _ = taper(pts, X, Y, 0.15, 0.15)
        H = gouge(H, d, w, dep * w8)
    u, v = (X - 210) * 0.94 + (Y - 298) * 0.34, (Y - 298) * 0.94 - (X - 210) * 0.34
    n = np.hypot(u / 1.35, v)
    H += 8 * np.exp(-((n - 27) / 16) ** 2) * (1 + 0.5 * np.clip(u / 30, -1, 1))   # flared nostril
    H -= 36 * np.exp(-(n / 14) ** 2.4)

    hh = np.interp(X, [120, 160, 230, 330, 480, 640, 780, 860], [72, 88, 98, 108, 138, 160, 156, 142])
    hh *= 1 - 0.16 * smoothstep(400, 200, Y)           # narrower over the brow
    jaw = smoothstep(470, 530, Y) * smoothstep(420, 330, X)
    hh = hh * (1 - 0.2 * jaw)                           # the lower lip is slighter
    full = 0.82 + 0.14 * np.maximum(jaw, smoothstep(300, 170, X))      # muzzle and chin are round, not sawn
    head = extrude(e(dh), z, e(hh), e(hh * full)) - e(H * smoothstep(3, -32, dh))

    lips = [(60, 450), (165, 450), (215, 457), (262, 445), (300, 437), (319, 455), (306, 480), (262, 492), (215, 500),
            (185, 514), (60, 520)]
    dl = poly_sdf(spline(lips, True), X, Y)
    core = poly_sdf([(262, 400), (345, 400), (345, 540), (262, 540)], X, Y)
    head = smax(head, -np.maximum(e(dl), -extrude(e(core), z, e(hh - 34), 14)), 13)
    teeth = poly_sdf([(170, 430), (290, 426), (290, 452), (222, 468), (176, 464)], X, Y)
    notch = 6 * np.exp(-(((X - 170) % 26 - 13) / 3.6) ** 2)
    head = np.minimum(head, extrude(e(teeth), z, e(hh - 24), e(hh * 0.4)) + e(notch))

    # ---- neck and breast ----------------------------------------------------
    B = np.zeros_like(X)
    for pts, w, dep in [
        ([(895, 520), (820, 720), (735, 890), (690, 1060), (690, 1200), (720, 1330)], 100, 27),   # the long hollow
        ([(862, 350), (846, 450), (806, 552), (724, 636), (612, 678), (490, 680)], 15, 22),      # behind the jaw
        ([(492, 702), (612, 712), (735, 668), (822, 580), (860, 480)], 13, -11),
        ([(500, 722), (620, 738), (752, 694), (842, 602)], 11, 13),
        ([(560, 760), (480, 840), (405, 945), (345, 1050), (300, 1140)], 19, 16),       # the jugular groove
    ]:
        d, w8, _ = taper(pts, X, Y, 0.35, 0.45 if w > 60 else 0.25)
        B = gouge(B, d, w, dep * w8)
    B = bump(B, X, Y, (470, 1180), 200, 250, 10, 20)
    hb = np.interp(Y, [200, 412, 588, 712, 836, 1012, 1224, 1401, 1510], [122, 126, 133, 164, 216, 288, 342, 368, 372])
    hb = hb - 60 * smoothstep(712, 1012, X) * smoothstep(1510, 1120, Y)
    body = extrude(e(db), z, e(hb), e(np.clip(hb * 0.93, 18, 318))) - e(B * smoothstep(0, -46, db))
    # the breast, which the other player looks at: two muscles with a groove down between them
    front = smoothstep(440, 250, X)
    groove = e(front * smoothstep(1000, 1160, Y) * smoothstep(1500, 1390, Y)) * np.exp(-(z / 30) ** 2)
    muscle = e(front * np.exp(-((Y - 1265) / 140) ** 2)) * np.exp(-((z - 140) / 82) ** 2)
    body = body + 15 * groove - 13 * muscle
    seat = np.sqrt((X[:, :, None] - X0) ** 2 + z ** 2) - 402 - 0.75 * np.maximum(e(Y0 - Y), 0)
    body = smax(body, seat, 20)

    # ---- mane ---------------------------------------------------------------
    mid = spline([(660, 188), (735, 145), (825, 145), (912, 180), (975, 262), (1014, 350), (1020, 480), (1012, 630),
                  (985, 760), (952, 890), (918, 1000), (898, 1100), (896, 1200), (915, 1310), (950, 1400), (1005, 1470)], n=700)
    _, s, L = curve_field(mid, X, Y)
    rng = np.random.default_rng(1849)                  # no two strokes of the V-tool are alike
    cuts = np.cumsum(rng.uniform(23, 30, 90))
    depth = rng.uniform(0.75, 1.1, 90)
    skew = s + 0.10 * curve_field(spline(MANE_IN, n=600), X, Y)[0]
    k = np.abs(skew[..., None] - cuts).argmin(-1)
    gap = np.abs(skew - cuts[k])
    M = -11 * depth[k] * np.exp(-(gap / 5) ** 1.5)
    lock = np.clip(gap / 13, 0, 1)
    hm = np.interp(s / L, [0, 0.08, 0.2, 0.6, 1], [44, 58, 80, 88, 74]) + 4 * lock
    mane = extrude(e(dm - M * 0.3), z, e(hm), 24) - e(M)

    f = smin(head, body, 10)
    f = smin(f, mane, 8)

    # ---- ears, laid back ----------------------------------------------------
    P = (X[:, :, None], Y[:, :, None], z)
    leaf = poly_sdf(spline([(690, 238), (752, 198), (850, 186), (940, 203), (1006, 238), (935, 264), (850, 284), (765, 280)], True), X, Y)
    out = np.interp(X, [690, 860, 1006], [112, 150, 126])       # they stand away from the poll, tips turned in
    ear = extrude(e(leaf), z - e(out), 34, 32)
    f = smin(f, ear, 12)
    f = smax(f, -smin(capsule(P, (800, 262, 186), (885, 250, 198), 5, 19), capsule(P, (885, 250, 198), (978, 239, 166), 19, 4), 9), 6)
    return (f * S)[:, :, mirror]
