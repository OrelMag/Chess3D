"""A set in the manner of the Lewis chessmen, carved in the twelfth century.

Every man is a figure, so nothing here is turned: each is a distance field built from rounded blocks,
capsules and outlines, with the carver's cuts (eyes, pleats, arcades) as shallow relief on top.
The figures are drawn for this site, not traced from the originals.  Millimetres; the figure looks
towards -x, which is the way the knight's nose points; y is up and z runs across its shoulders.
"""
import numpy as np

from sdf import poly_sdf, smax, smin, smoothstep, spline

# bounds of each figure and its triangle budget
BOX = {
    "P": ((-14, -0.6, -16), (14, 48, 16), 14000),
    "R": ((-15.5, -0.6, -20), (17, 76, 20), 46000),
    "N": ((-24, -0.6, -14), (22, 78, 14), 50000),
    "B": ((-22, -0.6, -21), (21, 87, 21), 50000),
    "Q": ((-21, -0.6, -21), (21, 84, 21), 50000),
    "K": ((-21, -0.6, -21), (21, 89, 21), 50000),
}


# ---- primitives ---------------------------------------------------------------------
def rbox(x, y, z, c, h, r):
    qx, qy, qz = np.abs(x - c[0]) - h[0] + r, np.abs(y - c[1]) - h[1] + r, np.abs(z - c[2]) - h[2] + r
    out = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2 + np.maximum(qz, 0) ** 2)
    return out + np.minimum(np.maximum(qx, np.maximum(qy, qz)), 0) - r


def ell(x, y, z, c, r):
    u, v, w = (x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]
    k0 = np.sqrt(u * u + v * v + w * w)
    k1 = np.sqrt((u / r[0]) ** 2 + (v / r[1]) ** 2 + (w / r[2]) ** 2)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def cap(x, y, z, a, b, ra, rb=None):
    rb = ra if rb is None else rb
    ba = np.subtract(b, a, dtype=float)
    pa = (x - a[0], y - a[1], z - a[2])
    t = np.clip((pa[0] * ba[0] + pa[1] * ba[1] + pa[2] * ba[2]) / ba.dot(ba), 0, 1)
    return np.sqrt((pa[0] - t * ba[0]) ** 2 + (pa[1] - t * ba[1]) ** 2 + (pa[2] - t * ba[2]) ** 2) - (ra + (rb - ra) * t)


def ball(x, y, z, c, r):
    return np.sqrt((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2) - r


def seg(u, v, a, b):
    """Distance in a plane to the segment a-b."""
    bu, bv = b[0] - a[0], b[1] - a[1]
    t = np.clip(((u - a[0]) * bu + (v - a[1]) * bv) / (bu * bu + bv * bv), 0, 1)
    return np.hypot(u - a[0] - t * bu, v - a[1] - t * bv)


def rect(u, v, c, h, r):
    """Rounded rectangle in a plane."""
    qu, qv = np.abs(u - c[0]) - h[0] + r, np.abs(v - c[1]) - h[1] + r
    return np.hypot(np.maximum(qu, 0), np.maximum(qv, 0)) + np.minimum(np.maximum(qu, qv), 0) - r


def helmet(x, y, z, c, r, y0, apex):
    """A conical helm on a rim, its point a little rounded."""
    h = apex - y0
    d = (np.hypot(x - c[0], z - c[1]) - r * np.clip((apex - y) / h, 0, 1)) * h / np.hypot(h, r)
    cone = smax(smax(d, y0 - y, 0.4), y - apex, 0.6)
    rim = smax(np.hypot(x - c[0], z - c[1]) - r - 0.45, np.abs(y - y0 - 1.2) - 1.3, 0.4)
    return smin(cone, rim, 0.3)


def cut(F, d, w, depth):
    """A round-bottomed groove along d = 0 (negative depth raises a bead)."""
    return F + depth * np.exp(-((d / w) ** 2))


class Views:
    """Outlines drawn in elevation and plan, sampled over the slab being evaluated."""

    def __init__(self, gx, gy, gz):
        self.gx, self.gy, self.gz = gx, gy, gz

    def front(self, pts, smooth=True):        # (z, y), seen from in front
        Z, Y = np.meshgrid(self.gz, self.gy, indexing="ij")
        p = spline(pts, True, n=500) if smooth else pts
        return poly_sdf(p, Z, Y, step=0.04).T[None]

    def side(self, pts, smooth=True):         # (x, y), seen from the figure's left
        X, Y = np.meshgrid(self.gx, self.gy, indexing="ij")
        p = spline(pts, True, n=500) if smooth else pts
        return poly_sdf(p, X, Y, step=0.04)[:, :, None]


# ---- what the figures share ---------------------------------------------------------
def plinth(x, y, z, hx, hz, cx=0.0):
    return rbox(x, y, z, (cx, 1.4, 0), (hx, 1.4, hz), 1.0)


def eyes(F, x, y, z, front, yc, zc, big=1.0):
    """Wide staring eyes under a heavy brow, cut into the flat of the face."""
    near = smoothstep(front + 3.2, front + 1.2, x)
    for s in (-1, 1):
        u, v = (z - s * zc) / big, (y - yc) / big
        socket = np.exp(-((u / 2.3) ** 2 + (v / 1.45) ** 2) ** 2)
        globe = np.exp(-((u / 1.55) ** 2 + (v / 0.95) ** 2) ** 2)
        pupil = np.exp(-((u / 0.42) ** 2 + (v / 0.42) ** 2))
        F = F + near * big * (0.95 * socket - 0.62 * globe + 0.32 * pupil)
    brow = np.exp(-(((y - yc - 2.5 * big) / (0.75 * big)) ** 2)) * smoothstep(6.5 * big, 4.5 * big, np.abs(z))
    return F - near * 0.35 * brow


def face(F, x, y, z, front, yc, nose=True, mouth=True, big=1.0):
    """Eyes, a long wedge of nose and a straight mouth on a face whose plane is x = front."""
    F = eyes(F, x, y, z, front, yc + 1.8 * big, 3.3 * big, big)
    if nose:
        F = smin(F, cap(x, y, z, (front + 0.2, yc + 3.4 * big, 0), (front - 1.3 * big, yc - 2.6 * big, 0), 0.9 * big, 1.6 * big), 0.8)
    if mouth:
        near = smoothstep(front + 2.5, front + 0.8, x)
        F = cut(F, np.hypot(y - (yc - 5.0 * big), np.maximum(np.abs(z) - 2.6 * big, 0)), 0.42, 0.55 * near)
    return F


def pleats(F, x, z, y, front, zs, top, bottom=4.0, depth=0.6):
    near = smoothstep(front + 2.5, front + 0.6, x) * smoothstep(bottom, bottom + 3, y) * smoothstep(top, top - 3, y)
    for zi in zs:
        F = cut(F, z - zi, 0.5, depth * near)
    return F


def throne(x, y, z, S, back):
    """A box seat, its back rising behind the shoulders, the sides carved as arcades."""
    seat = rbox(x, y, z, (3, 17, 0), (13.5, 15.5, 18), 2.0)
    slab = rect(z, y, (0, back / 2), (18, back / 2), 7.0)
    F = smin(seat, smax(slab, np.abs(x - 13.9) - 2.8, 0.8), 1.0)
    # two round-headed arches sunk into each side of the seat, and three across the back
    near = smoothstep(16.2, 17.6, np.abs(z))
    for cx in (-4.5, 6.5):
        arch = smin(rect(x, y, (cx, 12.5), (3.6, 7.5), 0.3), np.hypot(x - cx, y - 20) - 3.6, 0.1)
        F = F + 0.9 * near * smoothstep(0.4, -0.4, arch)
    behind = smoothstep(15.6, 16.6, x)
    for cz in (-10.5, 0, 10.5):
        arch = smin(rect(z, y, (cz, 13.5), (3.8, 9), 0.3), np.hypot(z - cz, y - 22.5) - 3.8, 0.1)
        F = F + 0.9 * behind * smoothstep(0.4, -0.4, arch)
    # above them, on the back of the back, diagonal straps woven in a lattice inside a raised frame
    panel = rect(z, y, (0, (33 + back - 3.5) / 2), (14.6, (back - 3.5 - 33) / 2), 4.5)
    P = 4.6
    u, v = (z + y) / np.sqrt(2), (z - y) / np.sqrt(2)
    du, dv = np.abs((u % P) - P / 2), np.abs((v % P) - P / 2)
    strap = np.maximum(np.exp(-(du / 0.75) ** 4), np.exp(-(dv / 0.75) ** 4))
    inside = smoothstep(0.3, -0.5, panel)
    F = F + behind * inside * 0.75 * (1 - strap) + behind * 0.5 * np.exp(-((panel + 1.1) / 0.45) ** 2)
    # a roll moulding round the seat's edge
    F = cut(F, y - 30.2, 0.45, 0.5 * smoothstep(15.5, 17.8, np.maximum(np.abs(z), -x * 1.3 - 2.5)))
    return F


def seated(x, y, z, S, head, back):
    """Throne, robed body and head of a seated figure; the hands are left to each piece."""
    F = smin(plinth(x, y, z, 19.4, 19.4), throne(x, y, z, S, back), 0.6)
    robe = rbox(x, y, z, (-8.5, 17, 0), (5.8, 14.8, 13.2), 3.0)
    lap = rbox(x, y, z, (-3, 31, 0), (11.2, 4.3, 13.6), 3.5)
    torso = rbox(x, y, z, (3.8, 46, 0), (7.8, 13, 12), 6.0)
    shoulders = cap(x, y, z, (3.2, 55.5, -10.5), (3.2, 55.5, 10.5), 4.6)
    neck = cap(x, y, z, (2, head - 15, 0), (1, head - 9, 0), 4.6)
    body = smin(smin(smin(robe, lap, 1.6), smin(torso, shoulders, 2.0), 1.8), neck, 1.5)
    for s in (-1, 1):
        body = smin(body, ell(x, y, z, (-15.4, 4.2, s * 5.0), (4.3, 2.5, 3.1)), 0.8)
    body = pleats(body, x, z, y, -14.3, (-9.5, -5, -1.5, 1.5, 5, 9.5), 26.0)
    return smin(F, smin(body, skull(x, y, z, head), 1.2), 0.9)


def skull(x, y, z, H, c=-0.5, k=1.0):
    """A long head, flat in the face and round behind."""
    return 0.5 * rbox(x, y, z, (c, H, 0), (7.8 * k, 9.4 * k, 8.2 * k), 4.0 * k) + 0.5 * ell(x, y, z, (c + 0.6 * k, H, 0), (8.6 * k, 10.2 * k, 8.6 * k))


def locks(x, y, z, c, H, r, front, low, below, n=22):
    """Hair from the crown of the head, falling in grooved locks from under the crown or mitre at y = below."""
    hair = smax(ell(x, y, z, (c + 0.9, H + 0.4, 0), (r[0], r[1], r[2])), front - x, 1.0)
    hair = smax(hair, low - y, 2.0)
    return cut(hair, np.sin(np.arctan2(z, x - c - 1) * n), 0.5, 0.35 * smoothstep(below, below - 2, y))


def arm(x, y, z, shoulder, elbow, hand, r=(4.3, 3.9, 3.1)):
    return smin(cap(x, y, z, shoulder, elbow, r[0], r[1]), cap(x, y, z, elbow, hand, r[1] - 0.2, r[2]), 1.0)


def fist(F, x, y, z, c, r, k=0.9, fingers=3, axis=1):
    """A hand closed round something, the fingers cut as grooves across it."""
    h = ell(x, y, z, c, r)
    t = (y - c[1]) if axis == 1 else (z - c[2])
    span = r[axis] * 0.8
    for i in range(1, fingers + 1):
        h = cut(h, t + span - 2 * span * i / (fingers + 1), 0.28, 0.35 * smoothstep(c[0] + 0.5, c[0] - r[0] * 0.6, x))
    return smin(F, h, k)


def crown(x, y, z, cx, y0, r, tall):
    """A band with four trefoils standing on it, one to each side."""
    band = smax(np.abs(np.hypot(x - cx, z) - r + 0.9) - 0.9, np.abs(y - y0 - 1.6) - 1.6, 0.35)
    band = cut(band, y - y0 - 1.6, 0.3, -0.25)
    leaf = 1e9
    for t in np.arange(4) * np.pi / 2:
        u, w = (x - cx) * np.cos(t) + z * np.sin(t), -(x - cx) * np.sin(t) + z * np.cos(t)
        uu = u + r - 0.9          # zero on the band, positive inward
        tre = ball(uu, y, w, (0, y0 + 3.2 + tall, 0), 1.35 * tall ** 0.3)
        for s in (-1, 1):
            tre = smin(tre, ball(uu, y, w, (0, y0 + 2.4 + tall * 0.6, s * 1.6), 1.0 * tall ** 0.3), 0.4)
        tre = smin(tre, rbox(uu, y, w, (0, y0 + 2.6, 0), (0.75, 1.8, 0.7), 0.3), 0.5)
        leaf = np.minimum(leaf, tre)
    return smin(band, leaf, 0.4)


# ---- the men --------------------------------------------------------------------------
def king(x, y, z, S):
    H = 71.5
    F = seated(x, y, z, S, H, 62)
    # hair to the shoulders, two plaits down the back, a forked beard
    hair = locks(x, y, z, -0.5, H, (9.2, 11.0, 9.4), -6.2, H - 9, H + 6.6)
    for s in (-1, 1):
        plait = cap(x, y, z, (1.8, H - 2, s * 8.0), (4.0, H - 19, s * 10.6), 2.6, 2.1)
        plait = cut(plait, np.sin((y + s * z * 0.6) * 2.3), 0.35, 0.35)
        hair = smin(hair, plait, 1.0)
    F = smin(F, hair, 0.6)
    F = face(F, x, y, z, -8.3, H, mouth=False)
    beard = smax(S.front([(-6.6, H - 2.6), (6.6, H - 2.6), (5.6, H - 9), (2.6, H - 14), (0, H - 15.2), (-2.6, H - 14), (-5.6, H - 9)]),
                 smax(np.abs(x + 6.4) - 3.3, -0.5 - (y - H + 15.2 + (x + 9.8) * 0.8), 0.5), 0.8)
    beard = pleats(beard, x, z, y, -9.6, (-3.2, -1.6, 0, 1.6, 3.2), H - 5.5, H - 15, 0.45)
    F = smin(F, beard, 0.7)
    for s in (-1, 1):
        F = smin(F, cap(x, y, z, (-9.5, H - 3.4, s * 0.5), (-9.1, H - 4.6, s * 4.4), 0.75, 0.6), 0.4)
    F = smin(F, crown(x, y, z, -0.3, H + 6.4, 9.3, 1.5), 0.5)
    # the sword across his knees: grip in the right hand, the blade under the left
    sword = rbox(x, y, z, (-15.6, 35.2, 4.6), (0.65, 1.9, 13.4), 0.4)
    sword = cut(sword, y - 35.2, 0.35, 0.3 * smoothstep(-15.4, -16.2, x))
    sword = smin(sword, cap(x, y, z, (-15.6, 35.2, -14.8), (-15.6, 35.2, -9.0), 1.25), 0.3)
    sword = smin(sword, rbox(x, y, z, (-15.6, 35.2, -8.6), (1.2, 3.8, 0.65), 0.35), 0.3)
    sword = smin(sword, ball(x, y, z, (-15.6, 35.2, -16.3), 1.9), 0.3)
    F = smin(F, sword, 0.4)
    F = smin(F, arm(x, y, z, (2.5, 57, -11.8), (0.5, 44, -14.2), (-12, 37.6, -12)), 1.2)
    F = smin(F, arm(x, y, z, (2.5, 57, 11.8), (0.5, 44, 14.2), (-12, 37.6, 8.6)), 1.2)
    F = fist(F, x, y, z, (-14.6, 36.6, -12), (3.3, 2.8, 3.1), axis=2)
    F = fist(F, x, y, z, (-14.4, 36.6, 8.6), (3.3, 2.8, 3.3), axis=2)
    return F


def queen(x, y, z, S):
    H = 67.5
    F = seated(x, y, z, S, H, 60)
    # a veil over the head and shoulders that frames the face
    hood = rbox(x, y, z, (0.2, H + 0.6, 0), (9.2, 10.2, 9.8), 6.0)
    opening = smax(np.hypot(z / 6.6, (y - H + 1) / 8.8) * 6.6 - 6.6, x + 4.5, 0.6)
    hood = smax(hood, -opening, 0.6)
    hood = smin(hood, rbox(x, y, z, (3.6, H - 11, 0), (6.4, 6.5, 11.6), 4.6), 2.0)
    for zi in (-7.5, -4, 4, 7.5):                                    # folds falling over the shoulders
        hood = cut(hood, z - zi * (1 + 0.02 * (H - y)), 0.5, 0.45 * smoothstep(H - 4, H - 10, y))
    F = smin(F, hood, 0.7)
    F = face(F, x, y, z, -8.3, H)
    F = smin(F, crown(x, y, z, 0.2, H + 7.6, 9.7, 0.9), 0.5)
    # right hand to the cheek, the left holding up the right elbow
    F = smin(F, arm(x, y, z, (2.5, 57, -11.8), (-6.5, 44, -11.6), (-9.6, H - 4, -9.0), (4.2, 3.7, 3.0)), 1.2)
    F = fist(F, x, y, z, (-10.2, H - 1.5, -8.4), (2.8, 4.2, 2.6), 0.7, 4, axis=1)
    F = smin(F, arm(x, y, z, (2.5, 57, 11.8), (1, 44, 14.2), (-8.6, 42.2, -5.0)), 1.2)
    F = fist(F, x, y, z, (-9.0, 43.0, -7.6), (3.0, 2.7, 3.6), 0.8, axis=2)
    # a girdle and a lozenge brooch
    F = cut(F, y - 37.4, 0.5, -0.45 * smoothstep(-2, -4.5, x))
    F = smin(F, rbox(x, y, z, (-4.5, 55.5, 0), (0.8, 1.6, 1.6), 0.6), 0.5)
    return F


def bishop(x, y, z, S):
    H = 65.5
    F = seated(x, y, z, S, H, 58)
    hair = locks(x, y, z, -0.5, H - 0.6, (9.0, 10.4, 9.2), -6.4, H - 7, H + 6.2)
    F = smin(F, hair, 0.6)
    F = face(F, x, y, z, -8.3, H)
    # the mitre: horns before and behind, a band round the brow and one up the middle
    m = S.side([(-8.8, H + 6.6), (8.8, H + 6.6), (8.0, H + 11), (5.4, H + 17.8), (2.8, H + 15.4), (0, H + 14.6), (-2.8, H + 15.4), (-5.4, H + 17.8), (-8.0, H + 11)])
    mitre = smax(m, np.abs(z) - 8.0 + 0.42 * np.maximum(y - H - 7.5, 0), 0.6)
    mitre = smin(mitre, smax(np.hypot(x + 0.3, z) - 9.0, np.abs(y - H - 7.4) - 1.5, 0.4), 0.5)
    mitre = cut(mitre, z, 0.45, -0.45 * smoothstep(H + 8.6, H + 9.4, y))
    F = smin(F, mitre, 0.5)
    # a crozier in the left hand
    staff = cap(x, y, z, (-16.2, 2.6, 12), (-16.2, 73.7, 12), 1.25)
    tube = np.hypot(np.hypot(x + 20.0, y - 77.6) - 4.0, z - 12) - 1.2
    staff = smin(smin(staff, tube, 0.5), ball(x, y, z, (-20.0, 77.6, 12), 1.5), 0.6)
    staff = smin(staff, ball(x, y, z, (-16.2, 72.8, 12), 1.9), 0.5)
    F = smin(F, staff, 0.4)
    F = smin(F, arm(x, y, z, (2.5, 57, 11.8), (0.5, 45, 14.4), (-12.6, 44, 12)), 1.2)
    F = fist(F, x, y, z, (-15.6, 44, 12), (3.0, 3.5, 3.0))
    # the right hand raised in blessing
    F = smin(F, arm(x, y, z, (2.5, 57, -11.8), (-1, 45, -14.2), (-11, 51, -8.6)), 1.2)
    F = smin(F, ell(x, y, z, (-12.2, 53.6, -8.2), (2.2, 3.4, 2.6)), 0.7)
    for zi in (-9.0, -7.4):
        F = smin(F, cap(x, y, z, (-12.4, 55.6, zi), (-12.8, 60.0, zi), 0.75, 0.65), 0.4)
    # the chasuble falls in a point over the lap; an orphrey runs up it
    near = smoothstep(-2.2, -4.4, x)
    for s in (-1, 1):
        F = cut(F, seg(z, y, (s * 10.5, 57), (0, 35.5)), 0.45, 0.6 * near)
    F = cut(F, np.abs(z) - 2.2, 0.38, 0.4 * near * smoothstep(35, 38, y) * smoothstep(57, 54, y))
    return F


def rook(x, y, z, S):
    """A warder on foot behind his kite shield, biting its rim, his sword drawn."""
    F = plinth(x, y, z, 15.2, 16.6, 0.5)
    robe = rbox(x, y, z, (0.6, 26, 0), (9.6, 24, 12.4), 5.5)
    robe = smin(robe, cap(x, y, z, (2, 46, -10.5), (2, 46, 10.5), 5.0), 2.0)
    robe = smin(robe, cap(x, y, z, (1.5, 47, 0), (0.5, 53, 0), 4.2), 1.5)
    for s in (-1, 1):
        robe = smin(robe, ell(x, y, z, (-9.0, 4, s * 5), (3.5, 2.2, 3)), 0.7)
    robe = pleats(robe, x, z, y, -9.0, (-11, 11), 24, 4, 0.5)
    robe = pleats(robe, -x, z, y, -10.2, (-8, -4, 0, 4, 8), 44, 4, 0.55)        # and down his back
    F = smin(F, robe, 0.7)
    head = skull(x, y, z, 57.5, -1.8, 0.86)
    head = face(head, x, y, z, -9.2, 58.2, nose=False, mouth=False, big=0.95)
    F = smin(F, head, 1.2)
    F = smin(F, helmet(x, y, z, (-2.0, 0), 7.9, 62.2, 74.5), 0.5)
    F = smin(F, rbox(x, y, z, (-10.1, 59.0, 0), (0.7, 4.1, 1.0), 0.4), 0.4)   # nasal
    # the shield, a little convex, with a raised rim and a boss
    kite = S.front([(-10.6, 52.6), (-8.6, 54.9), (0, 55.8), (8.6, 54.9), (10.6, 52.6), (10.3, 44), (8.2, 34), (4.6, 23), (0, 12.5),
                    (-4.6, 23), (-8.2, 34), (-10.3, 44)])
    xc = -11.0 - 0.9 * (1 - np.minimum((z / 11) ** 2, 1))
    shield = smax(kite, np.abs(x - xc) - 1.1, 0.4)
    shield = cut(shield, kite + 1.5, 0.42, 0.5 * smoothstep(-11.5, -12.5, x))
    shield = smin(shield, ball(x, y, z, (-12.0, 36, 0), 2.6), 0.6)
    F = smin(F, shield, 0.8)
    for zi in (-2.1, -0.7, 0.7, 2.1):          # teeth on the rim
        F = smin(F, ell(x, y, z, (-10.6, 55.6, zi), (0.85, 1.25, 0.55)), 0.25)
    # left hand over the shield's edge; the right holds the sword upright
    F = smin(F, arm(x, y, z, (1.5, 47, 11.5), (0, 38, 13.8), (-8.6, 49, 11.2)), 1.2)
    F = fist(F, x, y, z, (-10.8, 50, 10.6), (2.9, 3.2, 2.6))
    F = smin(F, arm(x, y, z, (1.5, 47, -11.5), (0, 37.5, -14.6), (-5.0, 39.4, -14.0)), 1.2)
    sword = rbox(x, y, z, (-6.6, 55, -14.2), (0.7, 12.4, 1.9), 0.35)
    sword = smax(sword, (y - 67.4) + np.abs(z + 14.2) * 1.6, 0.3)
    sword = smin(sword, rbox(x, y, z, (-6.6, 42.4, -14.2), (3.4, 0.7, 1.0), 0.35), 0.3)
    sword = smin(sword, cap(x, y, z, (-6.6, 35.6, -14.2), (-6.6, 42, -14.2), 1.2), 0.3)
    sword = smin(sword, ball(x, y, z, (-6.6, 34.6, -14.2), 1.7), 0.3)
    F = smin(F, sword, 0.4)
    F = fist(F, x, y, z, (-6.6, 39.0, -14.0), (2.8, 3.2, 2.8))
    return F


def knight(x, y, z, S):
    """A rider on a short sturdy horse, spear upright, his shield on his left."""
    F = plinth(x, y, z, 20.5, 12.6)
    horse = ell(x, y, z, (2, 18.5, 0), (13, 7.4, 6.8))
    horse = smin(horse, ell(x, y, z, (-8, 20, 0), (5, 6.5, 5.6)), 2.0)
    for s in (-1, 1):
        for a, b, ra in (((-7, 15, s * 3.4), (-7.8, 3.4, s * 3.4), 3.0), ((10.5, 15, s * 3.4), (11.2, 3.4, s * 3.4), 3.3)):
            leg = smin(cap(x, y, z, a, b, ra, 2.5), ell(x, y, z, (b[0] - 0.4, 3.8, b[2]), (3.1, 1.6, 2.8)), 0.6)
            horse = smin(horse, leg, 1.6)
    horse = smin(horse, cap(x, y, z, (-6, 21, 0), (-12, 31.5, 0), 6.0, 4.6), 2.2)
    horse = smin(horse, cap(x, y, z, (-13, 33, 0), (-20.0, 24.4, 0), 4.5, 3.4), 1.6)
    for s in (-1, 1):
        horse = smin(horse, cap(x, y, z, (-12.6, 35.6, s * 1.9), (-12.2, 39.4, s * 2.3), 1.1, 0.45), 0.5)
        horse = cut(horse, np.hypot(x + 16.0, y - 31.6), 0.9, -0.8 * smoothstep(3.0, 4.2, s * z))      # eyes
        horse = cut(horse, np.hypot(x + 22.2, y - 25.6), 0.6, 0.7 * smoothstep(1.0, 2.2, s * z))      # nostrils
    mane = cap(x, y, z, (-4.2, 27.6, 0), (-10.6, 37.0, 0), 2.4, 2.0)
    mane = cut(mane, np.sin((y + x * 0.7) * 1.9), 0.4, 0.4)
    horse = smin(horse, mane, 1.0)
    horse = smin(horse, cap(x, y, z, (14.2, 22, 0), (17.0, 8.5, 0), 2.4, 1.5), 1.2)
    horse = cut(horse, np.hypot(np.maximum(np.abs(x - 3) - 6, 0), y - 25.6), 0.4, -0.45 * smoothstep(5.6, 6.6, np.abs(z)))   # saddle cloth
    F = smin(F, horse, 0.8)
    # the rider
    rider = rbox(x, y, z, (4, 37, 0), (5.6, 9.6, 7.2), 4.0)
    for s in (-1, 1):
        rider = smin(rider, cap(x, y, z, (3.5, 29, s * 6.8), (-3.5, 25.5, s * 7.8), 3.2, 3.0), 1.0)
        rider = smin(rider, cap(x, y, z, (-3.5, 25.5, s * 7.8), (-1.8, 13.6, s * 7.8), 2.9, 2.4), 0.8)
        rider = smin(rider, ell(x, y, z, (-3.6, 13.0, s * 7.8), (3.0, 1.6, 2.1)), 0.5)
    rider = smin(rider, cap(x, y, z, (3.6, 44, -7), (3.6, 44, 7), 3.6), 1.6)
    head = skull(x, y, z, 51.4, 3.0, 0.66)
    head = face(head, x, y, z, -2.4, 51.4, nose=False, mouth=True, big=0.72)
    rider = smin(rider, head, 1.0)
    rider = smin(rider, helmet(x, y, z, (2.8, 0), 6.1, 55.0, 66.0), 0.4)
    rider = smin(rider, rbox(x, y, z, (-3.2, 52.4, 0), (0.6, 3.0, 0.85), 0.35), 0.3)
    F = smin(F, rider, 0.9)
    # kite shield on the left side, over the arm
    kite = S.side([(-3.2, 48.2), (3.8, 50.0), (10.6, 48.2), (11.2, 41), (8.6, 31), (3.8, 20.5), (-0.8, 31), (-3.4, 41)])
    zc = 9.6 + 0.6 * (1 - np.minimum(((x - 3.8) / 7.5) ** 2, 1))
    shield = smax(kite, np.abs(z - zc) - 0.95, 0.35)
    shield = cut(shield, kite + 1.3, 0.4, 0.45 * smoothstep(10.4, 11.2, z))
    shield = smin(shield, ball(x, y, z, (3.8, 39, 10.6), 2.0), 0.5)
    F = smin(F, smin(shield, cap(x, y, z, (3.6, 44, 7), (2.5, 38, 8.6), 3.2), 1.2), 0.6)
    # the right hand grips the spear
    F = smin(F, arm(x, y, z, (3.6, 44, -7), (3.2, 36.5, -9.6), (-1.6, 36.6, -8.8), (3.4, 3.1, 2.7)), 1.0)
    spear = cap(x, y, z, (-3.8, 11.5, -8.8), (-3.8, 70.5, -8.8), 1.05)
    spear = smin(spear, ell(x, y, z, (-3.8, 73.6, -8.8), (0.8, 3.6, 1.7)), 0.4)
    F = smin(F, spear, 0.4)
    F = fist(F, x, y, z, (-3.8, 36.4, -8.8), (2.7, 3.1, 2.7))
    return F


def pawn(x, y, z, S):
    """An octagonal stone that narrows as it rises, its top rounded like a headstone."""
    a, b = 10.6 - 0.05 * y, 12.2 - 0.06 * y
    c = (a + b) * 0.62
    oct_ = np.maximum(np.maximum(np.abs(x) - a, np.abs(z) - b), (np.abs(x) + np.abs(z)) / np.sqrt(2) - c)
    top = rect(z, y, (0, 22), (14, 24.6), 9.5)
    edge = rect(x, y, (0, 22), (12, 24.6), 4.5)
    F = smax(smax(oct_, top, 0.8), edge, 0.8)
    F = smin(F, rbox(x, y, z, (0, 1.6, 0), (12.2, 1.6, 13.8), 1.0), 1.2)
    F = cut(F, y - 6.0, 0.45, 0.6)
    F = cut(F, y - 33.5, 0.45, 0.5)
    # a cross-hatched band between the grooves, as on several of the pawns
    lattice = np.minimum(np.abs(np.sin((y + z * 0.9) * 0.9)), np.abs(np.sin((y - z * 0.9) * 0.9)))
    F = cut(F, lattice, 0.25, 0.3 * smoothstep(7.5, 9, y) * smoothstep(12.5, 11, y))
    return F


FIGURES = {"P": pawn, "R": rook, "N": knight, "B": bishop, "Q": queen, "K": king}


def field(piece, gx, gy, gz, chunk=24):
    """The distance field on the grid gx x gy x gz, computed a slab of heights at a time."""
    F = np.empty((len(gx), len(gy), len(gz)), np.float32)
    x, z = gx[:, None, None], gz[None, None, :]
    for a in range(0, len(gy), chunk):
        ys = gy[a:a + chunk]
        F[:, a:a + chunk] = np.broadcast_to(FIGURES[piece](x, ys[None, :, None], z, Views(gx, ys, gz)), (len(gx), len(ys), len(gz)))
    return F
