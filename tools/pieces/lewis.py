"""A set in the manner of the Lewis chessmen, carved from walrus ivory in the twelfth century.

The men are compact blocks with the figure cut in relief, as the originals are: huge heads with round
drilled eyes, long noses and turned-down mouths; seated kings, queens and bishops filling thrones whose
backs rise to their shoulders and carry interlace; warders shaped like bells behind kite shields; a big
rider on a small pony; and pawns like headstones.  Every man is one distance field built from rounded
blocks, capsules and outlines, with the cuts (eyes, folds, straps, knots) as relief on top.  They are
drawn for this site from the general form of the originals, not traced from any one of them.

Millimetres.  The figure looks towards -x, the way the knight's nose points; y is up and z runs across
the shoulders, his right hand at -z.
"""
import numpy as np

from sdf import poly_sdf, smax, smin, smoothstep, spline

# bounds of each figure and its triangle budget
BOX = {
    "P": ((-12, -0.6, -15), (12, 46, 15), 12000),
    "R": ((-20, -0.6, -18.5), (15, 76, 18.5), 50000),
    "N": ((-29, -0.6, -17), (22, 80, 17), 56000),
    "B": ((-21, -0.6, -23), (19, 86, 23), 56000),
    "Q": ((-21, -0.6, -23), (19, 84, 23), 56000),
    "K": ((-22, -0.6, -23), (19, 88, 23), 56000),
}
TAU = 2 * np.pi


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


def chain(x, y, z, pts, r0, r1, k=0.3):
    """Capsules through a run of points, tapering from r0 to r1."""
    n = len(pts) - 1
    F = None
    for i in range(n):
        ra, rb = r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n
        c = cap(x, y, z, pts[i], pts[i + 1], ra, rb)
        F = c if F is None else smin(F, c, k)
    return F


def ball(x, y, z, c, r):
    return np.sqrt((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2) - r


def rect(u, v, c, h, r):
    """Rounded rectangle in a plane."""
    qu, qv = np.abs(u - c[0]) - h[0] + r, np.abs(v - c[1]) - h[1] + r
    return np.hypot(np.maximum(qu, 0), np.maximum(qv, 0)) + np.minimum(np.maximum(qu, qv), 0) - r


def slab(d2, t, half, r=0.5):
    """A 2-D outline d2 given thickness 2*half along t, its rims rounded."""
    return smax(d2, np.abs(t) - half, r)


def cut(F, d, w, depth):
    """A round-bottomed groove along d = 0 (negative depth raises a bead)."""
    return F + depth * np.exp(-((d / w) ** 2))


def folds(F, u, period, amp, mask, phase=0.0):
    """Rounded tubular folds side by side: ridges at u = phase + k * period."""
    c = np.cos(TAU * (u - phase) / period)
    return F - amp * mask * (np.abs(c) ** 0.6 * np.sign(c) * 0.5 + 0.5)


def tri(t):
    """Triangle wave between 0 and 1, period 1."""
    return np.abs((t % 1) * 2 - 1)


class Views:
    """Outlines drawn in elevation, sampled over the slab of heights being evaluated."""

    def __init__(self, gx, gy, gz):
        self.gx, self.gy, self.gz = gx, gy, gz

    def front(self, pts, smooth=True):        # (z, y), seen from in front
        Z, Y = np.meshgrid(self.gz, self.gy, indexing="ij")
        p = spline(pts, True, n=600) if smooth else np.asarray(pts, float)
        return poly_sdf(p, Z, Y, step=0.04).T[None]

    def side(self, pts, smooth=True):         # (x, y), seen from the figure's left
        X, Y = np.meshgrid(self.gx, self.gy, indexing="ij")
        p = spline(pts, True, n=600) if smooth else np.asarray(pts, float)
        return poly_sdf(p, X, Y, step=0.04)[:, :, None]


# ---- carving shared by the men -------------------------------------------------------
def front_mask(x, xf, depth=2.6):
    """1 on a surface facing -x near the plane x = xf, fading behind it."""
    return smoothstep(xf + depth, xf + depth * 0.4, x)


def face(F, x, y, z, xf, yc, mouth=True, big=1.0, open_mouth=False):
    """The Lewis face on the plane x = xf: round staring eyes ringed by a cut, with drilled pupils,
    brows arched over them, a long straight nose and a small turned-down mouth."""
    m = front_mask(x, xf, 3.4 * big)
    ye, ze = yc + 2.2 * big, 4.3 * big
    for s in (-1, 1):
        r = np.hypot(z - s * ze, (y - ye) * 1.08)
        F = F + m * (0.65 * big * np.exp(-((r - 2.55 * big) / (0.42 * big)) ** 2))       # ring round the eye
        F = F - m * 0.55 * big * np.clip(1 - (r / (2.15 * big)) ** 2, 0, 1) ** 0.5        # the globe
        F = F + m * 1.0 * big * np.exp(-((r / (0.62 * big)) ** 4))                         # drilled pupil
        brow = np.hypot(z - s * ze, y - ye - 0.2 * big) - 3.5 * big                         # arc over the eye
        F = F + m * 0.35 * big * np.exp(-(brow / (0.4 * big)) ** 2) * (y > ye + 1.6 * big)
    # the nose: a long wedge from between the brows, broadening to the nostrils
    nose = cap(x, y, z, (xf + 0.4, yc + 4.8 * big, 0), (xf - 2.3 * big, yc - 3.4 * big, 0), 1.0 * big, 1.9 * big)
    nose = smax(nose, (yc - 4.4 * big) - y, 0.6)
    F = smin(F, nose, 0.9 * big)
    for s in (-1, 1):
        F = cut(F, np.hypot(z - s * 1.3 * big, y - (yc - 3.9 * big)), 0.45 * big, 0.5 * m)
    if mouth:
        my = yc - 6.4 * big
        d = np.hypot(y - (my - 0.09 * z * z / big), np.maximum(np.abs(z) - 3.2 * big, 0))
        F = cut(F, d, (0.9 if open_mouth else 0.42) * big, (1.4 if open_mouth else 0.6) * m)
    return F


def head(x, y, z, c, h):
    """A big head, its face flat and its back round."""
    box = rbox(x, y, z, c, h, min(h) * 0.5)
    e = ell(x, y, z, (c[0] + h[0] * 0.15, c[1], c[2]), (h[0] * 1.08, h[1] * 1.08, h[2] * 1.06))
    return 0.35 * box + 0.65 * e


def interlace(F, u, v, inside, P=8.4, depth=1.2):
    """Square rings woven on two offset grids, as on the backs of the thrones."""
    s, w = 0.3 * P, 0.2 * P
    straps = 0.0
    for o in (0.0, 0.5):
        fu, fv = ((u / P + o) % 1 - 0.5) * P, ((v / P + o) % 1 - 0.5) * P
        ring = np.abs(np.maximum(np.abs(fu), np.abs(fv)) - s)
        straps = np.maximum(straps, np.exp(-((ring / w) ** 6)))
        F = F + inside * 0.3 * np.exp(-((ring / 0.24) ** 2))          # every strap has a line cut along it
    return F + inside * depth * (1 - straps)


def throne(x, y, z, S, back, seat=39.0, pattern="knot"):
    """The seat as one block, posts at its front corners, and a back up to the shoulders.
    Its back carries an interlace knot in a lozenge, or arcades; its sides arcades."""
    F = rbox(x, y, z, (1.5, seat / 2, 0), (15.0, seat / 2, 21.0), 1.4)
    rest = rbox(x, y, z, (14.4, back / 2, 0), (2.2, back / 2, 21.0), 1.2)
    rest = smax(rest, rect(z, y, (0, back / 2), (21.0, back / 2), 3.5), 0.4)
    F = smin(F, rest, 0.5)
    for s in (-1, 1):                                    # posts at the front corners, a knob on each
        post = rbox(x, y, z, (-15.0, (seat + 4) / 2, s * 19.6), (1.6, (seat + 4) / 2, 1.5), 0.6)
        F = smin(F, rbox(x, y, z, (-6, seat / 2, s * 19.8), (9, seat / 2, 1.2), 0.6), 0.4)      # the side carried forward to it
        F = smin(F, smin(post, ball(x, y, z, (-15.0, seat + 4.6, s * 19.6), 1.9), 0.5), 0.4)
    # behind: a raised frame, and inside it the knot or arcades
    behind = smoothstep(15.6, 16.5, x)
    panel = rect(z, y, (0, back / 2 + 1), (18.4, back / 2 - 3.2), 1.5)
    F = cut(F, panel, 0.45, 0.7 * behind)
    inside = behind * smoothstep(0.2, -0.6, panel)
    if pattern == "knot":
        yc = back / 2 + 1
        lozenge = (np.abs(z) + np.abs(y - yc)) - min(18, back / 2 - 3)
        u, v = (z + (y - yc)) / np.sqrt(2), (z - (y - yc)) / np.sqrt(2)
        F = interlace(F, u, v, inside * smoothstep(0.4, -0.4, lozenge))
        F = F + inside * 0.5 * smoothstep(-0.3, 0.3, lozenge)        # the corners outside the lozenge sunk a little
        F = cut(F, lozenge + 0.2, 0.3, 0.3 * inside)
    else:
        for cz in (-12, -4, 4, 12):
            arch = smin(rect(z, y, (cz, back * 0.38), (3.2, back * 0.3), 0.3), np.hypot(z - cz, y - back * 0.68) - 3.2, 0.1)
            F = F + 0.9 * inside * smoothstep(0.4, -0.4, arch)
            F = cut(F, arch, 0.25, 0.25 * inside)
    # the sides: three round-headed arches on shafts
    near = smoothstep(20.1, 20.9, np.abs(z))
    for cx in (-6.5, 1.5, 9.5):
        arch = smin(rect(x, y, (cx, seat * 0.38), (2.9, seat * 0.3), 0.3), np.hypot(x - cx, y - seat * 0.68) - 2.9, 0.1)
        F = F + 0.8 * near * smoothstep(0.4, -0.4, arch)
    F = cut(F, y - (seat - 2.2), 0.4, 0.4 * near)
    return F


def robe(F, x, y, z, xf, top, hem=5.0, width=16.0, feet=True):
    """The skirt falling straight from the knees in tubular folds, a beaded hem, bare toes below."""
    m = front_mask(x, xf, 3.0) * smoothstep(hem, hem + 2, y) * smoothstep(top, top - 4, y) * smoothstep(width, width - 2, np.abs(z))
    F = folds(F, z, 4.4, 0.85, m, 2.2)
    for zi in np.arange(-width + 1.5, width - 1, 1.6):                     # beads along the hem
        F = smin(F, ball(x, y, z, (xf - 0.1, hem, zi), 0.62), 0.3)
    if feet:
        for s in (-1, 1):
            foot = ell(x, y, z, (xf - 0.8, 1.7, s * 4.4), (3.0, 1.7, 2.5))
            for t in (-1.2, 0, 1.2):
                foot = cut(foot, z - s * 4.4 - t, 0.22, 0.3 * smoothstep(xf - 1.5, xf - 3.2, x))
            F = smin(F, foot, 0.7)
    return F


def arm(x, y, z, shoulder, elbow, hand, r=(3.9, 3.5, 3.0), k=1.6):
    return smin(cap(x, y, z, shoulder, elbow, r[0], r[1]), cap(x, y, z, elbow, hand, r[1] - 0.2, r[2]), k)


def cuff(F, x, y, z, a, b, at=0.75, w=0.35, n=2):
    """Bands round a wrist: grooves across the forearm a-b near its end."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = (b - a) / np.linalg.norm(b - a)
    t = (x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]
    L = np.linalg.norm(b - a)
    off = np.sqrt((x - a[0] - t * d[0]) ** 2 + (y - a[1] - t * d[1]) ** 2 + (z - a[2] - t * d[2]) ** 2)
    near = np.exp(-(((off - 3.2) / 1.6) ** 2))
    for i in range(n):
        F = cut(F, t - L * at - i * 0.9, w, 0.4 * near)
    return F


def fist(F, x, y, z, c, r, k=0.8, along=2):
    """A hand closed round something: four fingers cut across it, seen from the front."""
    h = ell(x, y, z, c, r)
    t = (z - c[2]) if along == 2 else (y - c[1])
    span = r[along] * 0.75
    m = smoothstep(c[0] + 0.3, c[0] - r[0] * 0.5, x)
    for i in range(1, 4):
        h = cut(h, t + span - 2 * span * i / 4, 0.24, 0.35 * m)
    return smin(F, h, k)


def body(x, y, z, S, H, back, seat=39.0, pattern="knot"):
    """Throne, skirt, lap and shoulders of a seated man; the head and hands are left to each piece."""
    F = throne(x, y, z, S, back, seat, pattern)
    skirt = rbox(x, y, z, (-8.3, (seat + 1) / 2, 0), (8.3, (seat + 1) / 2, 17.6), 2.2)
    skirt = smin(skirt, rbox(x, y, z, (-8.9, 3, 0), (8.0, 3, 17.6), 1.4), 0.5)       # the hem stands out a little
    lap = rbox(x, y, z, (-4.2, seat - 2, 0), (12.3, 4.2, 17.6), 3.2)
    torso = rbox(x, y, z, (3.0, (seat + H - 7) / 2 - 1, 0), (9.6, (H - 7 - seat) / 2 + 1, 16.8), 5.0)
    torso = smax(torso, y - (H - 4.5) + 0.32 * np.abs(z), 2.5)                       # shoulders falling away from the neck
    F = smin(F, smin(smin(skirt, lap, 1.4), torso, 2.4), 0.5)
    F = robe(F, x, y, z, -16.6, seat - 4, 4.8, 16.5)
    # a groove where the skirt meets each post
    F = cut(F, np.abs(z) - 17.9, 0.35, 0.6 * front_mask(x, -14.5, 6) * smoothstep(seat + 2, seat - 2, y))
    return F


# ---- the men --------------------------------------------------------------------------
def king(x, y, z, S):
    H = 66.5                                  # middle of the face
    F = body(x, y, z, S, H, 47, pattern="knot")
    # long hair falling behind the head onto the shoulders, cut in locks
    hair = 0.5 * rbox(x, y, z, (2.6, H - 5.0, 0), (7.2, 11.0, 11.8), 5.5) + 0.5 * ell(x, y, z, (2.6, H - 4.0, 0), (8.2, 13.0, 12.6))
    hair = smax(hair, -5.0 - x, 1.0)
    hair = cut(hair, np.sin(z * 1.35), 0.45, 0.45 * smoothstep(H + 6, H + 4, y))
    F = smin(F, hair, 1.2)
    # the mantle over the shoulders, its border running down the front
    for s in (-1, 1):
        F = cut(F, np.abs(z - s * 10.5 + s * 0.08 * (y - 40)), 0.4, 0.55 * front_mask(x, -7, 3) * smoothstep(42, 46, y) * smoothstep(H - 8, H - 11, y))
    hd = head(x, y, z, (-3.0, H, 0), (8.2, 10.2, 9.6))
    hd = face(hd, x, y, z, -11.2, H, mouth=False)
    # moustache drooping into a full rounded beard
    beard = ell(x, y, z, (-8.6, H - 7.6, 0), (4.6, 7.8, 9.4))
    beard = smax(beard, y - (H - 3.6) + 0.12 * z * z, 0.8)
    beard = cut(beard, np.sin(z * 2.3 + 0.3 * (y - H)), 0.35, 0.35 * smoothstep(H - 6, H - 8, y))
    hd = smin(hd, beard, 1.0)
    for s in (-1, 1):
        hd = smin(hd, chain(x, y, z, [(-12.6, H - 3.6, s * 0.6), (-12.9, H - 4.6, s * 3.0), (-12.4, H - 6.6, s * 5.0)], 1.05, 0.7), 0.4)
    F = smin(F, hd, 1.0)
    # the crown: a band with a great trefoil at front, back and each side
    F = smin(F, crown_k(x, y, z, -3.0, H + 6.0), 0.6)
    # arms down the sides, forearms along the thighs, and the sword held level in both fists
    sy, sx = 41.6, -17.6
    F = smin(F, arm(x, y, z, (4, H - 10, -13.4), (0.0, 42, -15.4), (-13, sy, -12.8)), 1.8)
    F = smin(F, arm(x, y, z, (4, H - 10, 13.4), (0.0, 42, 15.4), (-13, sy, 11.8)), 1.8)
    F = cuff(F, x, y, z, (0.0, 42, -15.4), (-13, sy, -12.8))
    F = cuff(F, x, y, z, (0.0, 42, 15.4), (-13, sy, 11.8))
    sword = cap(x, y, z, (sx, sy, -10.2), (sx, sy, 17.6), 2.35)                       # the scabbard
    phi = np.arctan2(y - sy, x - sx)
    for sgn in (-1, 1):
        sword = cut(sword, (tri((z + sgn * phi * 1.3) / 5.0) - 0.5) * 5.0, 0.32, 0.5)  # straps wound round it
    sword = smin(sword, ball(x, y, z, (sx, sy, 17.6), 2.6), 0.6)                          # the chape
    sword = smin(sword, rbox(x, y, z, (sx, sy, -10.4), (1.4, 3.2, 0.6), 0.3), 0.3)      # the guard
    sword = smin(sword, cap(x, y, z, (sx, sy, -17.2), (sx, sy, -10.6), 1.5), 0.3)
    sword = smin(sword, ball(x, y, z, (sx, sy, -18.8), 2.5), 0.4)                        # pommel
    F = smin(F, sword, 0.5)
    F = fist(F, x, y, z, (sx + 0.4, sy + 0.4, -13.8), (3.4, 3.2, 3.1))
    F = fist(F, x, y, z, (sx + 0.4, sy + 0.4, 12.4), (3.4, 3.2, 3.1))
    return F


def crown_k(x, y, z, cx, y0):
    """The king's crown: a band 7 mm deep, from which four trefoils rise and turn outward."""
    rr = np.hypot((x - cx) / 9.9, z / 10.5)
    band = smax(np.abs(rr - 1.0) * 10 - 0.75, np.abs(y - y0 - 3.4) - 3.4, 0.4)
    band = cut(band, y - y0 - 0.9, 0.35, -0.3)
    band = cut(band, y - y0 - 5.9, 0.35, -0.3)
    leaves = 1e9
    for t in np.arange(4) * np.pi / 2:
        u, w = (x - cx) * np.cos(t) + z * np.sin(t), -(x - cx) * np.sin(t) + z * np.cos(t)
        R = 10.2 if t % np.pi else 9.9
        out = u + R - 0.1 + 0.16 * np.maximum(y - y0 - 6.8, 0) ** 1.5      # leans outward as it rises
        lobe = np.hypot(w, y - y0 - 10.0) - 2.2
        for s in (-1, 1):
            lobe = np.minimum(lobe, np.hypot(w - s * 3.1, y - y0 - 8.9) - 1.7)        # side lobes curl out
        stem = rect(w, y, (0, y0 + 7.6), (4.4, 1.4), 0.8)
        leaves = np.minimum(leaves, slab(smin(lobe, stem, 0.9), out, 0.8, 0.4))
    return smin(band, leaves, 0.6)


def queen(x, y, z, S):
    H = 63.5
    F = body(x, y, z, S, H, 48, pattern="knot")
    # a veil from under the crown, framing the face and hanging over the shoulders and down the back
    veil = 0.6 * rbox(x, y, z, (0.6, H - 3.5, 0), (10.6, 14.0, 12.4), 5.5) + 0.4 * ell(x, y, z, (0.6, H - 2.5, 0), (11.6, 15.5, 13.4))
    opening = smax(np.hypot(z / 8.2, (y - H) / 10.6) * 8.2 - 8.2, x + 7.0, 0.6)
    veil = smax(veil, -opening, 0.7)
    veil = smax(veil, (H - 17.5) - y, 1.5)
    for zi in (-9.5, -6.5, 6.5, 9.5):
        veil = cut(veil, z - zi, 0.45, 0.45 * smoothstep(H - 2, H - 6, y))
    # falling behind in swags from the nape
    for r in (4.0, 7.0, 10.0):
        veil = cut(veil, np.hypot(z, (y - (H + 1)) * 1.1) - r, 0.4, 0.5 * smoothstep(9.5, 11.0, x) * (y < H + 1))
    F = smin(F, veil, 1.0)
    hd = head(x, y, z, (-3.0, H, 0), (8.0, 10.0, 8.8))
    hd = face(hd, x, y, z, -11.0, H)
    F = smin(F, hd, 0.8)
    # a tall plain crown pierced with holes, its rim nicked
    rr = np.hypot((x + 3.0) / 10.2, z / 10.8)
    crown = smax(np.abs(rr - 1.0) * 10.4 - 0.8, np.abs(y - H - 11.8) - 5.0, 0.4)
    ang = np.arctan2(z, x + 3.0)
    crown = cut(crown, np.hypot(((ang / TAU * 14) % 1 - 0.5) * 4.7, y - H - 14.2), 0.75, 1.6 * (rr > 0.85))
    crown = smax(crown, (y - H - 16.4) + 0.45 * tri(ang / TAU * 28), 0.25)
    crown = cut(crown, y - H - 7.6, 0.35, -0.3)
    F = smin(F, crown, 0.6)
    # the right hand laid flat against her cheek, the arm rising from the elbow on her knee
    elbow = (-9.5, 40.5, -12.4)
    F = smin(F, arm(x, y, z, (4, H - 9, -13.4), (0.0, 42, -15.4), elbow, (3.8, 3.4, 3.4)), 1.6)
    F = smin(F, cap(x, y, z, elbow, (-12.6, H - 6.0, -9.6), 3.0, 2.4), 1.2)
    F = cuff(F, x, y, z, elbow, (-12.6, H - 6.0, -9.6), 0.72, 0.3, 4)
    palm = rbox(x, y, z, (-12.9, H - 0.8, -8.0), (1.5, 5.2, 2.3), 1.2)
    for t in (-1.2, 0, 1.2):
        palm = cut(palm, z + 8.0 - t, 0.22, 0.35 * smoothstep(H - 3, H - 1, y) * smoothstep(-13.5, -14.6, x))
    F = smin(F, palm, 0.6)
    # the left hand holds a drinking horn on her lap
    F = smin(F, arm(x, y, z, (4, H - 9, 13.4), (0.0, 42, 15.4), (-13.5, 42.0, 5.5)), 1.8)
    F = cuff(F, x, y, z, (0.0, 42, 15.4), (-13.5, 42.0, 5.5))
    horn = chain(x, y, z, [(-17.6, 47.4, 3.4), (-17.8, 42.0, 4.0), (-17.6, 36.5, 6.6), (-17.2, 32.5, 9.6), (-16.6, 30.8, 12.4), (-16.2, 31.8, 14.2)], 2.6, 0.45, 0.6)
    horn = smax(horn, y - 47.6, 0.3)                                                          # cut square across the mouth
    horn = smax(horn, -(np.hypot(x + 17.6, z - 3.4) - 1.7) - 2 * np.maximum(46.0 - y, 0) - 0 * y, 0.3)  # and hollow
    horn = cut(horn, y - 46.2, 0.3, -0.35)
    F = smin(F, horn, 0.4)
    F = fist(F, x, y, z, (-15.9, 41.8, 4.4), (3.0, 3.0, 3.1), along=1)
    # the mantle falls over her lap in nested curves
    m = front_mask(x, -16.6, 3.0) * smoothstep(38, 35, y)
    for r in (5.5, 9.5, 13.5):
        F = cut(F, np.hypot(z, (y - 35.5) * 0.9) - r, 0.45, 0.6 * m * (y < 36))
    return F


def bishop(x, y, z, S):
    H = 63.0
    F = body(x, y, z, S, H, 47, pattern="arcade")
    hair = smax(0.5 * rbox(x, y, z, (1.6, H + 1, 0), (8.0, 9.4, 10.2), 5.0) + 0.5 * ell(x, y, z, (1.6, H + 1, 0), (9.0, 10.6, 10.8)), -6.5 - x, 1.0)
    hair = cut(hair, np.sin(z * 1.6), 0.4, 0.4 * smoothstep(H + 7, H + 5, y))
    F = smin(F, hair, 0.8)
    hd = head(x, y, z, (-3.0, H, 0), (8.0, 10.0, 8.9))
    hd = face(hd, x, y, z, -11.0, H)
    F = smin(F, hd, 0.8)
    # the amice, a high roll round the neck, and the chasuble falling to a point over the knees
    F = smin(F, smax(np.abs(np.hypot((x - 1.0) / 9.2, z / 10.6) - 1) * 9.6 - 1.5, np.abs(y - (H - 11.0)) - 1.8, 1.0), 1.0)
    m = front_mask(x, -7.5, 3.0)
    for s in (-1, 1):
        edge = np.abs(z - s * (13.5 - 0.55 * (H - 12 - y)))
        F = cut(F, edge, 0.5, 0.7 * m * smoothstep(H - 11, H - 13, y) * smoothstep(36, 39, y))
    ml = front_mask(x, -16.6, 3.0) * smoothstep(37, 34, y)
    F = cut(F, np.abs(z) * 0.9 - (y - 15) * 0.55, 0.45, 0.7 * ml * (y > 14))                # the chasuble's point on the skirt
    # the mitre: horns before and behind, a band round the brow and one up the front
    m2 = S.side([(-9.8, H + 7.0), (7.6, H + 7.0), (7.4, H + 11.0), (4.8, H + 17.6), (0.0, H + 13.4), (-4.4, H + 17.8), (-8.2, H + 11.0), (-9.6, H + 9.0)])
    f2 = S.front([(-9.6, H + 7.0), (9.6, H + 7.0), (9.4, H + 12.0), (0, H + 18.2), (-9.4, H + 12.0)], smooth=False)
    mitre = smax(m2, f2, 0.6)
    mitre = cut(mitre, y - H - 9.4, 0.4, 0.5)
    mitre = cut(mitre, np.abs(z) - 1.6, 0.35, 0.45 * smoothstep(-6, -8, x) * (y > H + 9.6))
    F = smin(F, mitre, 0.5)
    # the crozier in his left hand, its crook curling before his face
    zc, xc = 6.4, -18.2
    staff = cap(x, y, z, (xc, 0.6, zc), (xc, H - 0.4, zc), 1.25)
    staff = smin(staff, ball(x, y, z, (xc, H - 5.2, zc), 1.9), 0.4)
    ring = np.hypot(np.hypot(z - (zc - 2.4), y - (H - 0.4)) - 2.4, x - xc) - 1.1
    ring = smax(ring, -((y - (H - 0.4)) + (z - (zc - 2.4)) * 0.2) - 2.0 * (z < zc - 2.4), 0.3)
    staff = smin(smin(staff, ring, 0.4), ball(x, y, z, (xc, H - 1.4, zc - 3.6), 1.1), 0.4)
    F = smin(F, staff, 0.4)
    F = smin(F, arm(x, y, z, (4, H - 9, 13.4), (0.0, 42, 15.4), (-14.2, 43.5, zc + 1.0)), 1.8)
    F = cuff(F, x, y, z, (0.0, 42, 15.4), (-14.2, 43.5, zc + 1.0))
    F = fist(F, x, y, z, (xc + 1.0, 43.6, zc + 0.6), (3.2, 3.3, 3.2), along=1)
    # the right hand raised in blessing, two fingers up
    F = smin(F, arm(x, y, z, (4, H - 9, -13.4), (0.0, 42, -15.4), (-13.4, 46.0, -9.4)), 1.8)
    F = cuff(F, x, y, z, (0.0, 42, -15.4), (-13.4, 46.0, -9.4))
    palm = rbox(x, y, z, (-15.6, 48.4, -8.8), (1.4, 3.0, 2.8), 1.2)                                       # palm turned out
    for zi in (-9.5, -7.9):                                                                               # two fingers raised together
        palm = smin(palm, cap(x, y, z, (-15.8, 50.6, zi), (-16.0, 55.6, zi), 0.82, 0.72), 0.15)
    palm = smin(palm, cap(x, y, z, (-15.7, 47.6, -6.2), (-16.2, 50.6, -5.2), 0.85, 0.7), 0.3)            # thumb out
    palm = smin(palm, ell(x, y, z, (-16.5, 50.6, -11.0), (1.3, 1.3, 1.1)), 0.3)                          # the other fingers folded
    F = smin(F, palm, 0.6)
    return F


def rook(x, y, z, S):
    """A warder: a bell of a body, a pointed helm, his kite shield held up to his teeth, sword drawn."""
    front = S.front([(-15.8, 0), (15.8, 0), (14.6, 15), (13.6, 30), (12.8, 40), (12.2, 46), (11.0, 50.4), (8.8, 53.0), (6.0, 54.0),
                     (-6.0, 54.0), (-8.8, 53.0), (-11.0, 50.4), (-12.2, 46), (-12.8, 40), (-13.6, 30), (-14.6, 15)], smooth=False)
    side = S.side([(-12.6, 0), (12.6, 0), (11.9, 15), (11.4, 30), (10.4, 42), (9.2, 49), (7.2, 52.8), (5.0, 54), (-5.0, 54), (-7.2, 52.8),
                   (-9.2, 49), (-10.4, 42), (-11.2, 30), (-12.0, 15)], smooth=False)
    F = smax(smax(front, side, 1.2), -y, 0.5)
    F = cut(F, y - 2.8, 0.4, 0.5)                                                          # the hem
    hd = head(x, y, z, (-2.0, 56.0, 0), (8.3, 9.2, 8.6))
    hd = face(hd, x, y, z, -10.3, 56.4, open_mouth=True)
    F = smin(F, hd, 1.2)
    # helm on a rim, the hair hanging from under it behind in a fringe of locks
    h = 13.6
    d = (np.hypot(x + 1.6, z) - 10.2 * np.clip((75.0 - y) / h, 0, 1)) * h / np.hypot(h, 10.2)
    helm = smax(smax(d, 61.4 - y, 0.4), y - 75.0, 0.8)
    helm = smin(helm, smax(np.hypot(x + 1.6, z) - 10.6, np.abs(y - 62.4) - 1.2, 0.4), 0.3)
    F = smin(F, helm, 0.5)
    locks = smax(rbox(x, y, z, (4.0, 55.0, 0), (6.6, 6.8, 9.8), 1.6), -1.0 - x, 0.6)
    locks = cut(locks, np.sin(np.arctan2(z, x + 1.6) * 16), 0.45, 0.8)
    locks = smax(locks, (48.6 + 0.8 * tri(np.arctan2(z, x + 1.6) * 16 / TAU)) - y, 0.3)
    F = smin(F, locks, 0.5)
    # the kite shield on his left, convex, banded with a cross and a knot where the bands meet
    kite = S.front([(-4.6, 50.2), (-2.0, 52.4), (3.6, 53.4), (9.4, 52.6), (12.6, 49.6), (13.2, 42), (11.6, 30), (8.6, 18), (5.0, 4.0),
                    (2.4, 14), (-1.6, 28), (-3.8, 40)])
    zc = 4.2
    xc = -13.4 - 1.1 * (1 - np.minimum(((z - zc) / 9) ** 2, 1))
    shield = slab(kite, x - xc, 1.15, 0.45)
    face_s = smoothstep(-13.6, -14.8, x)
    shield = cut(shield, kite + 1.3, 0.35, 0.5 * face_s)
    for d0 in (np.abs(z - zc), np.abs(y - 31)):
        shield = cut(shield, d0 - 1.6, 0.3, 0.45 * face_s)
    shield = cut(shield, np.abs(z - zc) - 0.35 * np.sin(y * 2.4), 0.22, 0.35 * face_s * (np.abs(y - 31) > 2.5))
    shield = cut(shield, np.abs(y - 31) - 0.35 * np.sin(z * 2.4), 0.22, 0.35 * face_s * (np.abs(z - zc) > 2.5))
    sq = np.maximum(np.abs(z - zc), np.abs(y - 31))
    for r in (1.2, 2.6):
        shield = cut(shield, sq - r, 0.25, 0.45 * face_s)
    F = smin(F, shield, 0.9)
    for zi in np.arange(-2.6, 3.0, 1.3):                                                    # teeth on the rim
        F = smin(F, rbox(x, y, z, (-12.0, 51.4, zi), (0.9, 1.4, 0.5), 0.3), 0.2)
    # the sword upright in his right fist, before the shield's edge
    a, b = (-15.6, 31.6, -7.4), (-15.6, 55.2, -4.2)
    blade = cap(x, y, z, a, b, 1.6, 0.4)
    blade = smax(blade, np.abs(x + 15.6) - 0.8, 0.3)
    blade = cut(blade, np.abs(z - (a[2] + (y - a[1]) * (b[2] - a[2]) / (b[1] - a[1]))), 0.3, 0.3 * (y > 33) * smoothstep(-15.6, -16.6, x))
    blade = smin(blade, rbox(x, y, z, (-15.4, 31.0, -7.5), (1.1, 0.75, 4.2), 0.35), 0.3)
    blade = smin(blade, ball(x, y, z, (-15.0, 22.6, -7.8), 1.8), 0.3)
    F = smin(F, blade, 0.4)
    F = smin(F, arm(x, y, z, (2, 48, -12.5), (-4.5, 33, -13.0), (-12.6, 27.0, -8.6), (3.6, 3.3, 3.0)), 1.6)
    F = cuff(F, x, y, z, (-4.5, 33, -13.0), (-12.6, 27.0, -8.6), 0.68, 0.3, 3)
    F = fist(F, x, y, z, (-15.0, 26.8, -7.8), (3.0, 3.6, 3.0), along=1)
    return F


def knight(x, y, z, S):
    """A big rider on a small pony, spear across its neck, kite shield on his left."""
    # the plinth, a zigzag cut round it
    F = rbox(x, y, z, (0, 2.3, 0), (20.5, 2.3, 11.4), 0.8)
    edge = smoothstep(10.6, 11.4, np.abs(z)) + smoothstep(19.8, 20.5, np.abs(x))
    F = cut(F, y - (0.9 + 2.6 * tri((x + z) / 3.4)), 0.3, 0.5 * np.minimum(edge, 1))
    # the pony
    horse = ell(x, y, z, (3.5, 15.5, 0), (14.0, 7.8, 7.4))
    for s in (-1, 1):
        for lx, r in ((-10.2, 3.4), (14.0, 3.6)):
            leg = smin(cap(x, y, z, (lx, 12, s * 3.7), (lx - 0.4, 6, s * 3.7), r, 3.0), ell(x, y, z, (lx - 0.8, 5.6, s * 3.6), (3.1, 1.6, 2.7)), 0.6)
            horse = smin(horse, leg, 1.4)
    horse = smin(horse, cap(x, y, z, (-6.0, 18.5, 0), (-12.0, 32.0, 0), 7.2, 5.8), 2.4)       # a thick arched neck
    hd_h = cap(x, y, z, (-14.6, 37.4, 0), (-20.4, 20.8, 0), 5.8, 4.4)                       # a big head, nose down
    horse = smin(horse, smax(hd_h, np.abs(z) - 4.9, 1.2), 1.8)
    for s in (-1, 1):
        horse = smin(horse, cap(x, y, z, (-13.6, 41.6, s * 2.8), (-13.6, 46.6, s * 3.4), 1.6, 0.6), 0.5)
        horse = cut(horse, np.hypot(x + 19.0, y - 30.6), 0.9, -0.9 * smoothstep(3.6, 4.8, s * z))      # eyes
        horse = smin(horse, ball(x, y, z, (-18.4, 26.0, s * 4.8), 1.3), 0.3)                           # rosettes of the bridle
        horse = cut(horse, np.hypot(x + 24.6, y - 19.8), 0.6, 0.9 * smoothstep(1.0, 2.4, s * z))      # nostrils
    horse = cut(horse, np.abs((x + 21.0) * 0.94 + (y - 23.0) * 0.34), 0.3, 0.5 * (y < 26.5) * (y > 18))   # the noseband
    # the forelock hangs over his face like a comb
    fl = S.side([(-15.8, 44.0), (-20.2, 40.0), (-23.4, 32.4), (-20.2, 31.6), (-17.6, 37.0)])
    fore = slab(fl, z, 5.0, 0.5)
    fore = cut(fore, np.sin(z * 3.6), 0.3, 0.55)
    horse = smin(horse, fore, 0.5)
    # the mane, a crest of short locks down the neck
    mane = smax(cap(x, y, z, (-12.0, 43.0, 0), (-3.6, 30.0, 0), 2.8, 2.6), -(y - (31 - 1.3 * (x + 3.6))), 0.6)
    mane = cut(mane, np.sin((x * 0.78 - y * 0.62) * 2.6), 0.3, 0.6)
    horse = smin(horse, mane, 0.6)
    horse = smin(horse, cap(x, y, z, (17.0, 21.0, 0), (18.8, 7.0, 0), 2.6, 1.8), 1.2)          # tail
    F = smin(F, horse, 0.7)
    # the rider: tunic panels hanging down the pony's flanks, legs before them
    rider = 0.5 * rbox(x, y, z, (4.0, 43.0, 0), (6.6, 10.5, 8.6), 4.6) + 0.5 * ell(x, y, z, (4.0, 43.5, 0), (7.4, 12.0, 9.4))
    for s in (-1, 1):
        panel = rbox(x, y, z, (2.6, 19.4, s * 9.0), (10.2, 13.8, 1.6), 1.2)
        m = smoothstep(9.6, 10.4, s * z)
        panel = folds(panel, x, 3.2, 0.5, m * smoothstep(9, 11, y), 1.0)
        panel = cut(panel, y - (7.2 + 1.6 * tri(x / 2.8)), 0.25, 0.4 * m)
        rider = smin(rider, panel, 1.4)
        rider = smin(rider, cap(x, y, z, (3.5, 34.0, s * 8.2), (-5.0, 30.0, s * 9.4), 3.3, 3.0), 1.0)
        rider = smin(rider, cap(x, y, z, (-5.0, 30.0, s * 9.6), (-6.0, 9.0, s * 10.0), 2.8, 2.4), 0.8)
        rider = smin(rider, ell(x, y, z, (-8.0, 7.4, s * 10.0), (3.4, 1.6, 2.1)), 0.5)
    rider = cut(rider, y - 34.0, 0.4, 0.5)                                                   # belt
    hd = head(x, y, z, (2.4, 58.2, 0), (6.6, 7.4, 6.8))
    hd = face(hd, x, y, z, -4.2, 58.6, mouth=False, big=0.78)
    beard = smax(ell(x, y, z, (-2.6, 52.6, 0), (3.6, 6.0, 6.8)), y - 55.6 + 0.1 * z * z, 0.6)
    beard = cut(beard, np.sin(z * 2.8), 0.3, 0.35)
    hd = smin(hd, beard, 0.8)
    rider = smin(rider, hd, 1.0)
    h = 16.0
    d = (np.hypot(x - 2.2, z) - 8.0 * np.clip((79.0 - y) / h, 0, 1)) * h / np.hypot(h, 8.0)
    helm = smax(smax(d, 63.0 - y, 0.4), y - 79.0, 0.8)
    helm = smin(helm, smax(np.hypot(x - 2.2, z) - 8.4, np.abs(y - 64.0) - 1.2, 0.4), 0.3)
    for s in (-1, 1):                                                                         # lappets over the ears
        lap = ell(x, y, z, (3.6, 60.4, s * 6.9), (2.8, 3.0, 0.9))
        lap = cut(lap, np.abs((x - 3.6) - (y - 60.4)), 0.22, 0.3)
        lap = cut(lap, np.abs((x - 3.6) + (y - 60.4)), 0.22, 0.3)
        helm = smin(helm, lap, 0.4)
    rider = smin(rider, helm, 0.5)
    locks = smax(rbox(x, y, z, (7.0, 57.5, 0), (3.6, 5.0, 7.0), 1.2), 3.6 - x, 0.5)
    locks = cut(locks, np.sin(z * 2.4), 0.35, 0.6)
    rider = smin(rider, locks, 0.5)
    F = smin(F, rider, 0.8)
    # the spear in his right fist, crossing the pony's neck
    a, b = np.array([14.0, 26.0, -10.6]), np.array([-21.0, 44.0, -7.0])
    spear = cap(x, y, z, a, b, 1.05)
    tip = b + (b - a) / np.linalg.norm(b - a) * 3.4
    spear = smin(spear, ell(x, y, z, tip, (2.4, 1.6, 0.75)), 0.4)
    F = smin(F, spear, 0.4)
    F = smin(F, arm(x, y, z, (4.2, 50.0, -8.0), (3.6, 40.0, -9.6), (-2.6, 36.4, -10.0), (3.0, 2.8, 2.6), 2.2), 1.8)
    F = cuff(F, x, y, z, (3.6, 40.0, -9.6), (-2.6, 36.4, -10.0), 0.7, 0.3, 2)
    F = fist(F, x, y, z, (-4.6, 35.6, -10.0), (2.9, 3.0, 2.8), along=1)
    # left hand on the reins; the kite shield hung on that side
    F = smin(F, arm(x, y, z, (4.2, 50.0, 8.0), (3.6, 40.0, 9.4), (-6.4, 36.2, 4.4), (3.0, 2.8, 2.6), 2.2), 1.8)
    F = fist(F, x, y, z, (-7.6, 36.0, 3.6), (2.8, 2.8, 2.6), along=1)
    kite = S.side([(-6.4, 55.6), (-2.0, 58.8), (4.0, 59.6), (10.4, 57.8), (12.8, 53.0), (12.2, 44), (9.4, 33), (4.6, 21.0), (0.4, 31), (-4.6, 44)])
    zc = 12.2 + 0.8 * (1 - np.minimum(((x - 3.2) / 9) ** 2, 1))
    shield = slab(kite, z - zc, 0.95, 0.4)
    shield = cut(shield, kite + 1.2, 0.3, 0.45 * smoothstep(12.4, 13.4, z))
    shield = smin(shield, ball(x, y, z, (3.6, 44.0, 13.4), 1.8), 0.4)
    F = smin(F, shield, 0.6)
    return F


def pawn(x, y, z, S):
    """A plain headstone, a little narrower at the top, rounded over."""
    k = 1 - 0.0034 * y                                     # narrower by a tenth at the top
    front = rect(z / k, y, (0, 18.0), (13.2, 26.4), 10.5) * k          # rounded over the top only
    side = rect(x / k, y, (0, 18.0), (9.4, 26.4), 6.0) * k
    F = smax(smax(front, side, 1.0), -y, 0.4)
    # a line cut round the face, inside its edge
    F = cut(F, front + 1.9, 0.3, 0.45 * smoothstep(5.5, 7.5, np.abs(x)) * (y > 2.5))
    return F


FIGURES = {"P": pawn, "R": rook, "N": knight, "B": bishop, "Q": queen, "K": king}
# moves a figure along x so that its base stands centred on the square
SHIFT = {"K": 1.75, "Q": 1.75, "B": 1.75}
for _k, _s in SHIFT.items():
    (_a, _b, _n) = BOX[_k]
    BOX[_k] = ((_a[0] + _s, *_a[1:]), (_b[0] + _s, *_b[1:]), _n)


def field(piece, gx, gy, gz, chunk=20):
    """The distance field on the grid gx x gy x gz, computed a slab of heights at a time."""
    F = np.empty((len(gx), len(gy), len(gz)), np.float32)
    gx = gx - SHIFT.get(piece, 0.0)
    x, z = gx[:, None, None], gz[None, None, :]
    for a in range(0, len(gy), chunk):
        ys = gy[a:a + chunk]
        f = FIGURES[piece](x, ys[None, :, None], z, Views(gx, ys, gz))
        F[:, a:a + chunk] = np.broadcast_to(smax(f, -ys[None, :, None], 0.3), (len(gx), len(ys), len(gz)))
    return F
