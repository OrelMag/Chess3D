"""A set in the manner of the Lewis chessmen, carved from walrus ivory in the twelfth century.

The men are compact blocks with the figure cut in relief, as the originals are: huge heads set straight
on round shoulders, with round drilled eyes, long noses and turned-down mouths; seated kings, queens and
bishops filling low thrones whose backs carry interlace; warders shaped like flattened bells behind kite
shields; a big rider whose tunic hangs over a small pony to the ground; and pawns like headstones.
Every body is the meeting of an outline seen from in front with one seen from the side (`mass`), its
edges rounded off as a carver's would be, with arms, hands and the cuts (eyes, folds, straps, knots) as
relief on top.  The warder's and the knight's outlines were measured off photographs of the originals;
none of the men is a copy of any one of them.

Millimetres.  The figure looks towards -x, the way the knight's nose points; y is up and z runs across
the shoulders, his right hand at -z.
"""
import numpy as np

from sdf import poly_sdf, smax, smin, smoothstep, spline

# bounds of each figure and its triangle budget
BOX = {
    "P": ((-11, -0.6, -14), (11, 46, 14), 14000),
    "R": ((-17, -0.6, -19), (15, 76, 19), 56000),
    "N": ((-28, -0.6, -15), (24, 82, 15), 64000),
    "B": ((-23, -0.6, -24), (20, 86, 24), 64000),
    "Q": ((-24, -0.6, -25), (20, 84, 25), 64000),
    "K": ((-26, -0.6, -25), (20, 85, 25), 70000),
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


def interlace(F, u, v, inside, P=6.6, depth=1.2):
    """Square rings on every other square of a grid, each overlapping its four neighbours, as in the
    knots on the backs of the thrones; a line runs along the middle of every strap."""
    a, w = 0.66 * P, 0.11 * P
    d = 1e9
    iu, iv = np.floor(u / P), np.floor(v / P)
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            cu, cv = iu + i, iv + j
            dd = np.abs(np.maximum(np.abs(u - (cu + 0.5) * P), np.abs(v - (cv + 0.5) * P)) - a)
            d = np.where((cu + cv) % 2 == 0, np.minimum(d, dd), d)
    straps = np.exp(-((d / w) ** 6))
    F = F + inside * 0.3 * np.exp(-((d / 0.2) ** 2))
    return F + inside * depth * (1 - straps)


def mass(S, fp, sp, r=2.5, k=3.0):
    """A block as the carver cut it: the outline seen from in front meets the one seen from the side,
    every edge between them rounded off."""
    return smax(S.front(fp, smooth=False) + r, S.side(sp, smooth=False) + r, k) - r


def throne(F, x, y, z, top=46.0, front=-13.0, back=17.6, half=23.6, pattern="knot"):
    """A low throne round the figure: a back panel and two side panels up to the elbows, their
    front posts standing proud. The back carries a knot of interlace in a lozenge, or arcades;
    the sides arcades on shafts."""
    T = rbox(x, y, z, (back - 2.2, top / 2, 0), (2.2, top / 2, half), 1.0)
    for s in (-1, 1):
        T = smin(T, rbox(x, y, z, ((front + back) / 2, top / 2, s * (half - 1.5)), ((back - front) / 2, top / 2, 1.5), 0.8), 0.4)
        post = rbox(x, y, z, (front + 1.4, (top + 1.4) / 2, s * (half - 1.6)), (1.4, (top + 1.4) / 2, 1.6), 0.5)
        T = smin(T, post, 0.3)
    T = cut(T, y - (top - 2.4), 0.35, 0.35 * smoothstep(half - 0.6, half - 0.1, np.abs(z)))      # a rail along the top of each side
    # behind: a raised frame, and inside it the knot or arcades
    behind = smoothstep(back - 0.6, back + 0.1, x)
    panel = rect(z, y, (0, top / 2 + 0.6), (half - 2.6, top / 2 - 2.6), 1.2)
    T = cut(T, panel, 0.4, 0.6 * behind)
    inside = behind * smoothstep(0.2, -0.6, panel)
    if pattern == "knot":
        yc = top / 2 + 0.6
        lozenge = (np.abs(z) + np.abs(y - yc)) - min(half - 3.0, top / 2 - 2.8)
        u, v = (z + (y - yc)) / np.sqrt(2), (z - (y - yc)) / np.sqrt(2)
        T = interlace(T, u, v, inside * smoothstep(0.4, -0.4, lozenge), P=5.8, depth=1.4)
        T = T + inside * 0.45 * smoothstep(-0.3, 0.3, lozenge)
        T = cut(T, lozenge + 0.2, 0.3, 0.3 * inside)
    else:
        for cz in (-13.5, -4.5, 4.5, 13.5):
            arch = smin(rect(z, y, (cz, top * 0.4), (3.3, top * 0.3), 0.3), np.hypot(z - cz, y - top * 0.7) - 3.3, 0.1)
            T = T + 0.8 * inside * smoothstep(0.4, -0.4, arch)
            T = cut(T, arch, 0.25, 0.25 * inside)
    # the outer face of each side: round-headed arches
    near = smoothstep(half - 0.6, half - 0.05, np.abs(z))
    span = back - 2.6 - (front + 3.0)
    for i in range(3):
        cx = front + 3.0 + span * (i + 0.5) / 3
        arch = smin(rect(x, y, (cx, top * 0.36), (span / 6 - 1.0, top * 0.28), 0.3), np.hypot(x - cx, y - top * 0.64) - (span / 6 - 1.0), 0.1)
        T = T + 0.7 * near * smoothstep(0.4, -0.4, arch)
    return smin(F, T, 0.6)


def robe(F, x, y, z, xf, top, hem=5.0, width=16.0, period=4.6, feet=True):
    """The skirt falling straight from the knees in tubular folds, a beaded hem, toes below."""
    # broad folds of differing widths, each a tube lying in the cloth, leaning a little as it falls
    rng = np.random.default_rng(int(width * 10 + top))
    zs = np.linspace(-width + period / 2, width - period / 2, int(round(2 * width / period)))
    zs = zs + rng.uniform(-0.25, 0.25, len(zs)) * period
    for zi in zs:
        r = rng.uniform(0.34, 0.5) * period
        lean = rng.uniform(-0.04, 0.04)
        t0 = top - rng.uniform(0.5, 3.5)
        tube = cap(x, y, z, (xf + r * 0.55, t0, zi), (xf + r * 0.4, hem + 1.2, zi + lean * (t0 - hem)), r * 0.75, r * 1.05)
        F = smin(F, tube, 0.6)
    for zi in np.arange(-width + 1.2, width - 0.8, 1.55):                    # beads along the hem
        F = smin(F, ball(x, y, z, (xf - 0.2, hem, zi), 0.6), 0.3)
    if feet:
        for s in (-1, 1):
            foot = ell(x, y, z, (xf - 0.6, 1.6, s * 4.6), (2.8, 1.6, 2.6))
            for t in (-1.2, 0, 1.2):
                foot = cut(foot, z - s * 4.6 - t, 0.22, 0.3 * smoothstep(xf - 1.2, xf - 3.0, x))
            F = smin(F, foot, 0.6)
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


def fist(F, x, y, z, c, r, k=0.8, along=2, n=4):
    """A hand closed round something: fingers cut across it, seen from the front."""
    h = ell(x, y, z, c, r)
    t = (z - c[2]) if along == 2 else (y - c[1])
    span = r[along] * 0.8
    m = smoothstep(c[0] + 0.3, c[0] - r[0] * 0.5, x)
    for i in range(1, n):
        h = cut(h, t + span - 2 * span * i / n, 0.26, 0.4 * m)
    return smin(F, h, k)


def seated(S, x, y, z, base=20.6, shoulder=56.0, chest=-11.5, lap=36.0, knee=-17.4):
    """The body of a seated man as one block: a skirt to the ground, the lap, a chest set back,
    round shoulders and the back filling the throne."""
    # the shoulders fall away from the head like the shoulders of a bottle
    half = [(base, 40), (base - 0.4, 45), (base - 1.6, 48.5), (base - 3.6, 51.5), (base - 6.2, 54.0), (base - 8.8, shoulder - 0.4), (base - 10.6, shoulder + 1.0)]
    fp = [(-base, 0), (base, 0)] + half + [(-a, b) for a, b in half[::-1]]
    sp = [(knee + 0.2, 0), (15.6, 0), (15.6, 44), (14.6, 48), (12.4, 52), (9.4, shoulder), (6.6, shoulder + 1.4), (-7.6, shoulder + 1.4),
          (chest + 0.5, shoulder - 4), (chest, 44), (chest - 1.0, lap + 4.0), (knee + 0.6, lap + 1.6), (knee, lap - 2.0),
          (knee + 0.8, lap - 6.0), (knee + 0.8, 5), (knee, 3), (knee - 0.2, 0)]
    return mass(S, fp, sp, 2.2, 7.0)


def head_block(S, x, y, z, xf, back, y0, y1, half, chin=6.0):
    """A big head cut as a block: a flat face, the hair round its sides and back; the chin rounded under."""
    fp = [(-chin, y0), (chin, y0), (half - 1.4, y0 + 3.0), (half - 0.2, y0 + 8.0), (half, y1), (-half, y1), (-(half - 0.2), y0 + 8.0), (-(half - 1.4), y0 + 3.0)]
    sp = [(xf + 0.2, y0), (xf + 4.0, y0 - 0.5), (back - 3.0, y0 + 3.0), (back, y0 + 9.0), (back, y1), (xf, y1), (xf, y0 + 6.0)]
    block = mass(S, fp, sp, 2.6, 2.6)
    cx, cy = (xf + back) / 2, (y0 + y1) / 2
    e = ell(x, y, z, (cx + 0.8, cy, 0), ((back - xf) / 2 + 1.6, (y1 - y0) / 2 + 1.6, half + 1.4))
    return smax(0.3 * block + 0.7 * e, block - 0.4, 1.0)


def king(x, y, z, S):
    F = seated(S, x, y, z)
    F = throne(F, x, y, z, 46.0, pattern="knot")
    # the mantle over the shoulders, its border running down the front to the lap, beaded on his right
    m = front_mask(x, -11.5, 3.0) * smoothstep(40, 43, y) * smoothstep(55.5, 53.0, y)
    for s in (-1, 1):
        edge = z - s * (8.8 + 0.12 * (56 - y))
        F = cut(F, np.abs(edge) - 1.1, 0.32, 0.5 * m)
    for yi in np.arange(42.0, 54.0, 1.6):
        F = smin(F, ball(x, y, z, (-11.8, yi, -(8.8 + 0.12 * (56 - yi))), 0.5), 0.25)
    # the head: face flat to the front, hair down its sides and onto the shoulders
    xf = -14.8
    hd = head_block(S, x, y, z, xf, 7.8, 49.0, 76.6, 11.0, chin=6.5)
    side = np.maximum(smoothstep(7.6, 8.6, np.abs(z)), smoothstep(-9.0, -6.0, x))   # the hair: beside the face and all round behind
    hd = cut(hd, np.abs(z) - 8.1, 0.4, 0.7 * front_mask(x, xf, 4.0) * smoothstep(51, 54, y))
    phi = np.arctan2(z, x + 3.4)
    hd = cut(hd, np.sin(phi * 24), 0.4, 0.4 * side * smoothstep(50, 53, y) * smoothstep(72, 70, y))      # locks of hair
    hd = face(hd, x, y, z, xf, 64.6, mouth=False, big=0.84)
    # moustache drooping to a full beard, cut in wavy strands
    beard = ell(x, y, z, (xf + 1.6, 55.6, 0), (2.8, 6.4, 7.6))
    beard = smax(beard, y - 59.6 + 0.05 * z * z, 0.8)
    beard = cut(beard, np.sin(z * 2.2 + 0.35 * np.sin((y - 50) * 0.8)), 0.32, 0.4 * smoothstep(58.6, 57.4, y))
    hd = smin(hd, beard, 1.0)
    for s in (-1, 1):
        hd = smin(hd, chain(x, y, z, [(xf - 1.3, 60.6, s * 0.7), (xf - 1.4, 60.0, s * 2.6), (xf - 0.9, 57.8, s * 4.6)], 0.95, 0.65), 0.35)
    F = smin(F, hd, 1.2)
    F = smin(F, crown_k(x, y, z, -3.6, 71.4, 11.2, 11.6), 0.5)
    # upper arms down the sides, forearms forward along the thighs, the sword held level in both fists
    sy, sx = 37.2, -19.4
    for s in (-1, 1):
        a, e, h = (-2.0, 49.0, s * 14.2), (-4.0, 40.6, s * 16.4), (-15.6, sy + 1.0, s * 17.0)
        F = smin(F, arm(x, y, z, a, e, h, (3.0, 3.6, 3.3)), 1.6)
        F = cuff(F, x, y, z, e, h, 0.8)
    sword = cap(x, y, z, (sx, sy, -14.2), (sx, sy, 21.6), 2.9)                         # the scabbard
    phi = np.arctan2(y - sy, x - sx)
    sword = cut(sword, (tri((z + phi * 2.4) / 8.4) - 0.5) * 8.4, 0.4, 0.55)              # a strap wound round it
    sword = smin(sword, smax(cap(x, y, z, (sx, sy, 20.4), (sx, sy, 23.0), 3.3), np.abs(z - 21.8) - 1.2, 0.3), 0.3)   # the chape
    sword = smin(sword, rbox(x, y, z, (sx, sy, -14.6), (1.6, 3.6, 0.7), 0.3), 0.3)     # the guard
    sword = smin(sword, cap(x, y, z, (sx, sy, -21.0), (sx, sy, -14.8), 1.7), 0.3)       # the grip
    sword = smin(sword, ball(x, y, z, (sx, sy, -22.2), 2.6), 0.4)                       # pommel
    F = smin(F, sword, 0.5)
    F = fist(F, x, y, z, (sx + 0.6, sy + 0.9, -17.6), (3.5, 3.8, 3.3))
    F = fist(F, x, y, z, (sx + 0.6, sy + 0.9, 17.4), (3.5, 3.8, 3.3))
    F = robe(F, x, y, z, -17.0, sy - 3.0, 5.0, 19.0, 4.8)
    return F


def crown_k(x, y, z, cx, y0, rx=9.9, rz=10.5):
    """The king's crown: a band 6 mm deep, from which four trefoils rise and turn outward."""
    rr = np.hypot((x - cx) / rx, z / rz)
    band = smax(np.abs(rr - 1.0) * rx - 0.75, np.abs(y - y0 - 3.0) - 3.0, 0.4)
    band = cut(band, y - y0 - 0.9, 0.35, -0.3)
    band = cut(band, y - y0 - 5.2, 0.35, -0.3)
    leaves = 1e9
    for t in np.arange(4) * np.pi / 2:
        u, w = (x - cx) * np.cos(t) + z * np.sin(t), -(x - cx) * np.sin(t) + z * np.cos(t)
        R = rz if t % np.pi else rx
        out = u + R - 0.1 + 0.16 * np.maximum(y - y0 - 6.0, 0) ** 1.5      # leans outward as it rises
        lobe = np.hypot(w, y - y0 - 9.6) - 2.4
        for s in (-1, 1):
            lobe = np.minimum(lobe, np.hypot(w - s * 3.4, y - y0 - 8.4) - 1.9)        # side lobes curl out
        stem = rect(w, y, (0, y0 + 6.8), (4.8, 1.4), 0.8)
        leaves = np.minimum(leaves, slab(smin(lobe, stem, 0.9), out, 0.8, 0.4))
    return smin(band, leaves, 0.6)


def queen(x, y, z, S):
    F = seated(S, x, y, z, base=20.2, shoulder=54.5)
    F = throne(F, x, y, z, 45.0, pattern="knot")
    xf = -14.4
    # the veil: from under the crown it frames the face, falls over the shoulders and down the back in swags
    hood = head_block(S, x, y, z, xf + 1.6, 9.4, 46.0, 75.0, 12.4, chin=10.0)
    opening = smax(np.hypot(z / 7.6, (y - 62.2) / 10.4) * 7.6 - 7.6, x - (xf + 4.5), 0.8)
    hood = smax(hood, -opening, 0.8)
    for zi in (-10.4, -8.6, 8.6, 10.4):
        hood = cut(hood, np.abs(z) - np.abs(zi) - 0.08 * (62 - y), 0.38, 0.4 * front_mask(x, xf + 1.6, 4.0) * smoothstep(48, 52, y))
    for r in (3.5, 6.5, 9.5, 12.5):                       # the swags behind, hanging from the nape
        hood = cut(hood, np.hypot(z, (y - 70.5) * 1.15) - r, 0.42, 0.5 * smoothstep(8.0, 10.0, x) * (y < 70.5))
    F = smin(F, hood, 1.2)
    hd = head_block(S, x, y, z, xf, 6.0, 51.0, 74.0, 8.6, chin=5.4)
    hd = face(hd, x, y, z, xf, 63.4, big=0.84)
    F = smin(F, hd, 0.8)
    # a tall crown pierced with holes, its rim nicked
    rr = np.hypot((x + 3.2) / 11.2, z / 11.8)
    crown = smax(np.abs(rr - 1.0) * 11.2 - 0.85, np.abs(y - 78.0) - 4.6, 0.4)
    crown = smin(crown, smax(rr * 11.2 - 11.0, np.abs(y - 75.0) - 1.5, 0.6), 0.4)       # filled where the head is
    ang = np.arctan2(z, x + 3.2)
    crown = cut(crown, np.hypot(((ang / TAU * 12) % 1 - 0.5) * 5.6, y - 79.6), 0.8, 1.8 * (rr > 0.85))
    crown = smax(crown, (y - 82.4) + 0.5 * tri(ang / TAU * 24), 0.25)
    crown = cut(crown, y - 74.4, 0.35, -0.3)
    F = smin(F, crown, 0.6)
    # her right hand laid flat against her cheek, the forearm rising from the elbow on her knee
    elbow, wrist = (-11.0, 41.0, -14.6), (-15.2, 55.0, -11.6)
    F = smin(F, cap(x, y, z, (-3.0, 49.0, -14.0), elbow, 3.0, 3.6), 1.6)
    F = smin(F, cap(x, y, z, elbow, wrist, 3.4, 2.8), 1.4)
    F = cuff(F, x, y, z, elbow, wrist, 0.6, 0.3, 5)
    palm = rbox(x, y, z, (-15.8, 61.2, -9.8), (1.5, 5.8, 2.7), 1.3)
    for t in (-1.3, 0, 1.3):
        palm = cut(palm, z + 9.8 - t, 0.24, 0.4 * smoothstep(58, 60, y) * smoothstep(-15.8, -17.0, x))
    F = smin(F, palm, 0.7)
    # her left hand holds a drinking horn on her lap
    F = smin(F, arm(x, y, z, (-2.0, 49.0, 14.0), (-4.0, 40.6, 16.2), (-15.0, 41.6, 7.0), (3.0, 3.6, 3.2)), 1.6)
    F = cuff(F, x, y, z, (-4.0, 40.6, 16.2), (-15.0, 41.6, 7.0), 0.8)
    horn = chain(x, y, z, [(-19.6, 47.0, 4.4), (-19.8, 42.0, 5.0), (-19.4, 36.5, 7.6), (-18.8, 32.6, 10.6), (-18.2, 31.0, 13.2), (-17.8, 32.2, 15.0)], 2.6, 0.5, 0.6)
    horn = smax(horn, y - 47.2, 0.3)
    horn = cut(horn, y - 45.8, 0.3, -0.35)
    F = smin(F, horn, 0.4)
    F = fist(F, x, y, z, (-18.0, 41.6, 5.6), (3.0, 3.4, 3.2), along=1)
    # the mantle falls over her lap in nested curves; the skirt below in folds
    F = robe(F, x, y, z, -17.0, 30.0, 5.0, 18.6, 5.6)
    m = front_mask(x, -17.4, 3.0) * smoothstep(40, 37, y) * smoothstep(22, 25, y)
    for r in (4.5, 8.5, 12.5, 16.5):
        F = cut(F, np.hypot(z, (y - 38.5) * 0.85) - r, 0.5, 0.75 * m * (y < 38.5))
    return F


def bishop(x, y, z, S):
    F = seated(S, x, y, z, base=19.0, shoulder=55.0, chest=-11.0)
    F = throne(F, x, y, z, 42.0, half=22.4, pattern="arcade")
    xf = -14.0
    hd = head_block(S, x, y, z, xf, 7.0, 52.0, 74.0, 9.0, chin=6.0)
    side = np.maximum(smoothstep(7.0, 7.8, np.abs(z)), smoothstep(-8.0, -5.0, x))
    phi = np.arctan2(z, x + 3.4)
    hd = cut(hd, np.sin(phi * 26), 0.38, 0.4 * side * smoothstep(54, 57, y) * smoothstep(72, 70, y))   # hair in locks beside the face
    hd = face(hd, x, y, z, xf, 64.0, big=0.84)
    F = smin(F, hd, 0.9)
    # the amice, a high roll round the neck
    F = smin(F, smax(np.abs(np.hypot((x + 2.0) / 10.4, z / 11.6) - 1) * 10.4 - 1.6, np.abs(y - 52.6) - 1.8, 1.0), 1.0)
    # the chasuble: its edges fall from the shoulders to a point over the knees
    m = front_mask(x, -11.0, 3.0) * smoothstep(54, 51, y) * smoothstep(36, 39, y)
    for s in (-1, 1):
        F = cut(F, np.abs(z - s * (13.6 - 0.62 * (52 - y))), 0.5, 0.7 * m)
    ml = front_mask(x, -17.0, 3.0) * smoothstep(36, 33, y)
    F = cut(F, np.abs(z) * 0.85 - (y - 12.0) * 0.6, 0.5, 0.75 * ml * (y > 11))
    for zi in np.arange(-16.0, 16.5, 2.0):                                            # dots along the hem of the alb
        F = cut(F, np.hypot(z - zi, y - 6.6), 0.4, 0.5 * front_mask(x, -17.0, 2.0))
    F = robe(F, x, y, z, -17.0, 27.0, 4.6, 18.0, 6.0, feet=True)
    # the mitre: horns before and behind, seen from the side; a band round the brow and one up the front
    m2 = S.side([(-12.6, 73.0), (6.4, 73.0), (6.0, 77.0), (3.2, 84.4), (-2.6, 79.6), (-7.6, 84.6), (-11.4, 77.0)], smooth=False)
    f2 = S.front([(-9.6, 73.0), (9.6, 73.0), (9.0, 78.0), (0, 84.8), (-9.0, 78.0)], smooth=False)
    mitre = smax(m2 + 0.8, f2 + 0.8, 0.8) - 0.8
    mitre = cut(mitre, y - 75.2, 0.4, -0.5)
    mitre = cut(mitre, np.abs(z) - 1.5, 0.35, 0.5 * smoothstep(-6, -8, x) * (y > 75.6))
    F = smin(F, mitre, 0.5)
    # the crozier in his left hand, its crook curling beside his face
    zc, xc = 7.6, -19.4
    yk = 61.6
    staff = cap(x, y, z, (xc, 0.4, zc), (xc, yk - 2.4, zc), 1.35)
    staff = smin(staff, ball(x, y, z, (xc, yk - 6.6, zc), 2.0), 0.4)
    crook = np.hypot(np.hypot(z - (zc - 2.4), y - yk) - 2.6, x - xc) - 1.2
    crook = smax(crook, -((y - yk) + (z - (zc - 2.4)) * 0.2) - 2.0 * (z < zc - 2.4), 0.3)
    staff = smin(smin(staff, crook, 0.4), ball(x, y, z, (xc, yk - 1.2, zc - 4.0), 1.2), 0.4)
    F = smin(F, staff, 0.4)
    F = smin(F, arm(x, y, z, (-2.0, 49.0, 13.6), (-4.0, 40.6, 15.6), (-16.0, 44.0, zc + 1.0), (3.0, 3.5, 3.1)), 1.6)
    F = cuff(F, x, y, z, (-4.0, 40.6, 15.6), (-16.0, 44.0, zc + 1.0), 0.8)
    F = fist(F, x, y, z, (xc + 1.2, 44.2, zc + 0.4), (3.2, 3.5, 3.2), along=1)
    # the right hand raised in blessing, two fingers up
    F = smin(F, arm(x, y, z, (-2.0, 49.0, -13.6), (-4.0, 40.6, -15.6), (-14.4, 46.0, -9.4), (3.0, 3.5, 3.1)), 1.6)
    F = cuff(F, x, y, z, (-4.0, 40.6, -15.6), (-14.4, 46.0, -9.4), 0.8)
    # the palm turned out, index and middle fingers raised side by side and parted, the thumb out
    # towards his chest, the other two fingers curled down over the palm
    palm = rbox(x, y, z, (-16.4, 48.4, -9.0), (1.4, 3.0, 3.2), 1.2)
    fingers = 1e9
    for zi in (-10.2, -8.0):
        fingers = np.minimum(fingers, cap(x, y, z, (-16.6, 50.4, zi), (-16.8, 55.6, zi), 0.82, 0.72))
    palm = smin(palm, fingers, 0.3)
    palm = cut(palm, np.abs(z + 9.1) + 0.0 * y, 0.28, 0.6 * smoothstep(51.0, 52.4, y))          # the parting between them
    palm = smin(palm, cap(x, y, z, (-16.4, 47.4, -6.2), (-16.9, 50.2, -4.6), 0.9, 0.75), 0.3)
    curled = cap(x, y, z, (-17.6, 49.6, -12.2), (-17.6, 47.6, -11.4), 0.95, 0.9)
    curled = smin(curled, cap(x, y, z, (-17.8, 49.2, -10.6), (-17.8, 47.2, -10.0), 0.9, 0.85), 0.2)
    palm = smin(palm, curled, 0.3)
    F = smin(F, palm, 0.6)
    return F


def rook(x, y, z, S):
    """A warder: a bell of a body, a pointed helm, his kite shield held up to his teeth, sword drawn.
    The outlines are measured off photographs of a warder from in front and from the side."""
    fh = [(14.6, 0), (17.2, 2.4), (16.5, 7.4), (16.0, 14.8), (15.1, 22.0), (15.2, 30.0), (15.6, 37.0), (15.3, 42.0), (14.6, 46.8),
          (13.4, 49.4), (11.2, 51.6), (9.4, 53.4)]
    front = S.front([(a, b) for a, b in fh] + [(-a, b) for a, b in fh[::-1]], smooth=False)
    side = S.side([(-10.6, 0), (10.6, 0), (12.6, 2.4), (12.6, 7.4), (12.2, 17.3), (11.4, 27.1), (11.3, 42.0), (10.9, 49.4), (9.0, 53.4),
                   (-6.6, 53.4), (-7.0, 49.4), (-7.4, 42.0), (-8.6, 27.1), (-10.6, 12.3), (-12.4, 2.4)], smooth=False)
    F = smax(front + 1.6, side + 1.6, 5.0) - 1.6
    F = smax(F, -y, 0.5)
    F = cut(F, y - 2.8, 0.4, 0.5)                                                          # the hem
    # the head, hair hanging in locks beside the face onto the shoulders
    hd = head_block(S, x, y, z, -8.6, 8.4, 47.0, 62.0, 9.2, chin=5.6)
    side_h = smoothstep(5.8, 6.8, np.abs(z))
    hd = cut(hd, np.abs(z) - 6.2, 0.4, 0.7 * front_mask(x, -8.6, 3.0) * smoothstep(48, 51, y))
    hd = cut(hd, np.sin(y * 1.7), 0.35, 0.35 * side_h * smoothstep(-4, -7, x))
    hd = face(hd, x, y, z, -8.6, 55.4, open_mouth=True, big=0.78)
    F = smin(F, hd, 1.2)
    # a conical helm, the apex leaning back a little, on a rim
    tip = np.array([1.6, 74.2])
    h = tip[1] - 60.8
    yy = np.clip((tip[1] - y) / h, 0, 1)
    cxh = tip[0] + (-0.6 - tip[0]) * yy
    d = (np.hypot(x - cxh, z / 1.04) - 9.4 * yy ** 0.88) * 0.75
    helm = smax(smax(d, 60.8 - y, 0.4), y - tip[1] + 0.3, 1.4)
    helm = cut(helm, y - 62.4, 0.4, -0.35)                                   # a band round its foot
    F = smin(F, helm, 0.5)
    # behind, a fringe of hair combed straight down from under the helm
    locks = smax(rbox(x, y, z, (5.0, 55.2, 0), (4.6, 5.6, 8.6), 1.4), 2.0 - x, 0.6)
    locks = cut(locks, np.sin(np.arctan2(z, x + 0.6) * 18), 0.45, 0.8)
    locks = smax(locks, (49.8 + 0.8 * tri(np.arctan2(z, x + 0.6) * 18 / TAU)) - y, 0.3)
    F = smin(F, locks, 0.5)
    # the kite shield before his left side, convex, banded with a cross and a knot where the bands meet
    kite = S.front([(-3.0, 51.6), (2.0, 53.2), (8.0, 53.0), (12.6, 51.0), (14.4, 46.0), (14.0, 36.0), (11.8, 24.0), (8.4, 12.0), (5.0, 3.0),
                    (2.0, 12.0), (-1.2, 26.0), (-2.8, 40.0)])
    zc = 6.2
    xc = -10.2 - 1.3 * (1 - np.minimum(((z - zc) / 9.5) ** 2, 1)) + 0.06 * (y - 30) * (y > 30)
    shield = slab(kite, x - xc, 1.1, 0.45)
    face_s = smoothstep(-10.6, -11.8, x)
    shield = cut(shield, kite + 1.3, 0.35, 0.5 * face_s)
    for d0 in (np.abs(z - zc), np.abs(y - 30)):
        shield = cut(shield, d0 - 1.6, 0.3, 0.45 * face_s)
    sq = np.maximum(np.abs(z - zc), np.abs(y - 30))
    for r in (1.2, 2.6):
        shield = cut(shield, sq - r, 0.25, 0.45 * face_s)
    F = smin(F, shield, 0.9)
    for zi in np.arange(-2.4, 2.6, 1.2):                                                    # teeth on the rim
        F = smin(F, rbox(x, y, z, (-9.2, 51.2, zi), (0.8, 1.2, 0.45), 0.3), 0.2)
    # the sword upright in his right fist, before the shield's edge
    a, b = (-12.4, 29.6, -5.4), (-12.4, 58.0, -2.6)
    blade = cap(x, y, z, a, b, 1.8, 0.5)
    blade = smax(blade, np.abs(x + 12.4) - 0.85, 0.3)
    blade = cut(blade, np.abs(z - (a[2] + (y - a[1]) * (b[2] - a[2]) / (b[1] - a[1]))), 0.3, 0.3 * (y > 31) * smoothstep(-12.4, -13.4, x))
    blade = smin(blade, rbox(x, y, z, (-12.2, 29.0, -5.5), (1.1, 0.8, 4.4), 0.35), 0.3)
    blade = smin(blade, ball(x, y, z, (-12.0, 21.0, -5.8), 1.9), 0.3)
    F = smin(F, blade, 0.4)
    F = smin(F, arm(x, y, z, (0.0, 46.0, -13.0), (-4.0, 32.0, -13.6), (-10.2, 25.6, -7.2), (3.6, 3.4, 3.1)), 1.6)
    F = cuff(F, x, y, z, (-4.0, 32.0, -13.6), (-10.2, 25.6, -7.2), 0.7, 0.3, 3)
    F = fist(F, x, y, z, (-12.0, 25.0, -5.8), (3.0, 3.8, 3.2), along=1)
    # his robe falls in a few long folds at the sides
    m = smoothstep(12.0, 13.5, np.abs(z)) * smoothstep(48, 44, y) * smoothstep(3, 6, y)
    F = folds(F, x, 5.2, 0.7, m, 1.0)
    return F


def knight(x, y, z, S):
    """A big rider on a small pony, both one block: his tunic hangs down its flanks to a zigzag hem,
    the pony's head comes out before him under a comb of forelock, his spear across its neck and
    a kite shield on his left.  The outline is measured off a photograph of a knight from the side."""
    # the pony's body under the rider's tunic, down to the ground
    low = S.side([(-17.2, 0), (16.6, 0), (21.6, 2.6), (21.0, 8.0), (19.6, 16.0), (18.6, 21.4), (17.6, 24.0), (15.6, 27.0), (12.6, 29.6),
                  (-12.0, 30.4), (-15.6, 26.0), (-16.4, 16.0), (-17.2, 8.0), (-18.8, 2.6)], smooth=False)
    lowf = S.front([(-11.0, 0), (11.0, 0), (11.6, 2.6), (11.0, 14.0), (10.2, 26.0), (8.0, 31.0), (-8.0, 31.0), (-10.2, 26.0), (-11.0, 14.0), (-11.6, 2.6)], smooth=False)
    F = smax(low + 1.6, lowf + 1.6, 4.0) - 1.6
    # the zigzag cut round the hem
    F = cut(F, y - (1.0 + 2.6 * tri((x + z) / 3.4)), 0.32, 0.55 * smoothstep(1.0, 6.0, y + 3) * (y < 4.5))
    # the tunic's skirt hangs straight down each flank in folds, a border along its edge
    for s in (-1, 1):
        m = smoothstep(9.0, 10.6, s * z) * smoothstep(6.0, 9.0, y) * smoothstep(31, 27, y) * smoothstep(12, 9, np.abs(x + 2.0))
        F = folds(F, x, 3.6, 0.7, m, 0.6)
        F = cut(F, np.abs(np.abs(x + 2.0) - 12.6), 0.35, 0.5 * smoothstep(9.0, 10.6, s * z) * smoothstep(30, 26, y))
    # the rider: a column from the saddle to the shoulders
    rider = S.side([(-9.6, 26.0), (9.6, 26.0), (9.0, 34.0), (8.6, 40.0), (7.6, 44.0), (8.2, 52.0), (7.4, 56.4), (-6.4, 56.4), (-8.4, 50.0),
                    (-9.2, 40.0), (-10.4, 31.0)], smooth=False)
    riderf = S.front([(-10.4, 26.0), (10.4, 26.0), (10.0, 44.0), (9.4, 50.6), (7.6, 54.0), (5.4, 56.4), (-5.4, 56.4), (-7.6, 54.0), (-9.4, 50.6), (-10.0, 44.0)], smooth=False)
    rider = smax(rider + 1.6, riderf + 1.6, 4.0) - 1.6
    rider = cut(rider, y - 33.6, 0.4, 0.5)                                                  # belt
    F = smin(F, rider, 1.4)
    hd = head_block(S, x, y, z, -8.0, 7.4, 47.0, 60.0, 7.4, chin=4.8)
    hd = face(hd, x, y, z, -8.0, 56.4, mouth=False, big=0.7)
    beard = smax(ell(x, y, z, (-7.4, 50.6, 0), (2.4, 5.2, 5.6)), y - 53.4 + 0.1 * z * z, 0.6)
    beard = cut(beard, np.sin(z * 2.8), 0.3, 0.35)
    hd = smin(hd, beard, 0.8)
    F = smin(F, hd, 1.0)
    # the tall conical helm, the hair hanging in a fringe beneath it behind, lappets over the ears
    tip = np.array([0.4, 80.0])
    h = tip[1] - 58.6
    yy = np.clip((tip[1] - y) / h, 0, 1)
    cxh = tip[0] + (-1.2 - tip[0]) * yy
    d = (np.hypot(x - cxh, z / 0.96) - 8.6 * yy ** 0.7) * 0.75
    helm = smax(smax(d, 58.6 - y, 0.4), y - tip[1] + 0.5, 1.5)
    helm = cut(helm, y - 60.4, 0.4, -0.35)                                   # a band round its foot
    for s in (-1, 1):
        lap = ell(x, y, z, (1.6, 55.6, s * 7.4), (2.8, 3.2, 0.9))
        lap = cut(lap, np.abs((x - 1.6) - (y - 55.6)), 0.22, 0.3)
        lap = cut(lap, np.abs((x - 1.6) + (y - 55.6)), 0.22, 0.3)
        helm = smin(helm, lap, 0.4)
    F = smin(F, helm, 0.5)
    locks = smax(rbox(x, y, z, (5.2, 54.6, 0), (3.2, 4.4, 7.0), 1.2), 2.6 - x, 0.5)
    locks = cut(locks, np.sin(z * 2.4), 0.35, 0.6)
    F = smin(F, locks, 0.5)
    # the pony's head before him, nose down, a comb of forelock over its brow
    ph = S.side([(-9.0, 44.0), (-15.0, 46.0), (-19.6, 45.0), (-24.0, 41.6), (-25.4, 36.0), (-25.0, 28.0), (-24.4, 22.0), (-22.6, 19.0),
                 (-18.6, 18.6), (-16.6, 22.0), (-13.4, 28.0), (-9.6, 31.0)])
    wz = 4.0 + 1.4 * smoothstep(24, 40, y)                                   # the face narrows to the muzzle
    pony = smax(ph + 1.4, np.abs(z) - wz + 1.4, 1.6) - 1.4
    pony = smin(pony, smax(cap(x, y, z, (-9.0, 31.0, 0), (-16.0, 41.0, 0), 5.6, 5.0), np.abs(z) - 5.6, 1.0), 1.4)   # the neck
    for s in (-1, 1):
        on = smoothstep(3.4, 4.6, s * z)
        pony = cut(pony, np.hypot(x + 19.4, y - 37.0) - 1.3, 0.4, 0.6 * on)                          # eyes ringed by a cut
        pony = cut(pony, np.hypot(x + 19.4, y - 37.0), 0.5, 0.5 * on)
        pony = cut(pony, np.hypot(x + 19.6, y - 28.6) - 1.4, 0.35, 0.5 * on)                         # a rosette of the bridle
        pony = cut(pony, np.hypot(x + 23.4, y - 21.6), 0.6, 0.8 * smoothstep(1.4, 2.6, s * z))      # nostrils
        pony = smin(pony, cap(x, y, z, (-15.2, 45.0, s * 3.0), (-14.6, 49.4, s * 3.0), 1.7, 0.9), 0.6)   # ears
    pony = cut(pony, np.abs((x + 22.6) * 0.94 + (y - 25.0) * 0.34), 0.3, 0.5 * (y < 29.0) * (y > 19))      # noseband
    pony = cut(pony, np.abs((x + 17.6) * 0.6 - (y - 34.0) * 0.8), 0.3, 0.5 * (y < 40.0) * (y > 24))      # cheek strap
    fl = S.side([(-15.4, 45.0), (-17.0, 50.6), (-21.6, 50.0), (-25.4, 46.6), (-27.0, 41.0), (-24.0, 40.0), (-20.0, 43.6)])   # the forelock fanned up like a comb
    ang = np.arctan2(y - 42.0, x + 18.0)
    fore = cut(slab(fl, z, 1.8, 0.5), np.sin(ang * 22), 0.3, 0.5)
    pony = smin(pony, fore, 0.5)
    mane = smax(cap(x, y, z, (-15.0, 44.6, 0), (-8.0, 36.0, 0), 2.6, 2.4), -(y - (35.0 - 1.2 * (x + 8.0))), 0.6)
    mane = cut(mane, np.sin((x * 0.78 - y * 0.62) * 2.6), 0.3, 0.6)
    pony = smin(pony, mane, 0.6)
    F = smin(F, pony, 1.0)
    # the spear in his right fist, crossing the pony's neck
    a, b = np.array([18.0, 22.0, -11.4]), np.array([-23.0, 45.0, -6.4])
    spear = cap(x, y, z, a, b, 1.05)
    tipp = b + (b - a) / np.linalg.norm(b - a) * 3.2
    dirn = (b - a) / np.linalg.norm(b - a)
    spear = smin(spear, smax(cap(x, y, z, b, b + dirn * 6.4, 1.9, 0.2), np.abs(z - (b[2] + (x - b[0]) * dirn[2] / dirn[0])) - 0.7, 0.3), 0.3)
    F = smin(F, spear, 0.4)
    F = smin(F, arm(x, y, z, (1.0, 52.0, -9.2), (1.0, 41.0, -10.6), (-3.6, 36.4, -10.6), (3.0, 2.8, 2.6), 2.0), 1.6)
    F = cuff(F, x, y, z, (1.0, 41.0, -10.6), (-3.6, 36.4, -10.6), 0.7, 0.3, 2)
    F = fist(F, x, y, z, (-5.0, 35.4, -10.2), (2.9, 3.1, 2.8), along=1)
    # left hand on the reins; the kite shield hung on that side
    F = smin(F, arm(x, y, z, (1.0, 52.0, 9.2), (1.0, 41.0, 10.4), (-7.0, 37.0, 5.2), (3.0, 2.8, 2.6), 2.0), 1.6)
    F = fist(F, x, y, z, (-8.4, 37.0, 4.4), (2.8, 2.8, 2.6), along=1)
    kite = S.side([(-11.6, 54.6), (-6.0, 57.6), (1.0, 58.4), (7.6, 56.6), (9.8, 52.0), (9.0, 43.0), (6.0, 33.0), (1.0, 20.0), (-3.6, 31.0), (-9.6, 44.0)])
    zc = 11.6 + 0.8 * (1 - np.minimum(((x + 1.0) / 10) ** 2, 1))
    shield = slab(kite, z - zc, 0.95, 0.4)
    shield = cut(shield, kite + 1.2, 0.3, 0.45 * smoothstep(11.8, 12.8, z))
    shield = smin(shield, ball(x, y, z, (-1.0, 44.0, 12.8), 1.8), 0.4)
    F = smin(F, shield, 0.6)
    return F


def pawn(x, y, z, S):
    """A headstone, a little narrower at the top and rounded over, its edges chamfered, a line cut
    round its faces just inside the edge."""
    k = 1 - 0.0032 * y
    front = rect(z / k, y, (0, 19.0), (12.0, 25.6), 11.4) * k
    side = rect(x / k, y, (0, 19.0), (8.6, 25.6), 7.2) * k
    F = smax(smax(front, side, 2.2), -y, 0.4)
    # the edges chamfered: an octagon in plan
    F = smax(F, (np.abs(x) + np.abs(z)) * 0.7071 - 13.4 * k, 1.0)
    F = smax(F, -y, 0.4)
    m_face = smoothstep(5.5, 7.5, np.abs(x)) * (y > 2.5)
    F = cut(F, front + 2.0, 0.32, 0.45 * m_face)
    F = cut(F, y - 4.0, 0.32, 0.4 * m_face)
    return F


FIGURES = {"P": pawn, "R": rook, "N": knight, "B": bishop, "Q": queen, "K": king}
# moves a figure along x so that its base stands centred on the square
SHIFT = {"K": 1.2, "Q": 1.2, "B": 1.5, "N": -0.8}
for _k, _s in SHIFT.items():
    (_a, _b, _n) = BOX[_k]
    BOX[_k] = ((_a[0] + _s, *_a[1:]), (_b[0] + _s, *_b[1:]), _n)


def field(piece, gx, gy, gz, chunk=20):
    """The distance field on the grid gx x gy x gz, computed a slab of heights at a time."""
    F = np.empty((len(gx), len(gy), len(gz)), np.float32)
    gx = gx - SHIFT.get(piece, 0.0)
    # the build swaps x and z, which mirrors the figure: z is turned over here so that hands, swords and
    # shields come out on the sides they are on in the originals
    x, z = gx[:, None, None], -gz[None, None, :]
    for a in range(0, len(gy), chunk):
        ys = gy[a:a + chunk]
        f = FIGURES[piece](x, ys[None, :, None], z, Views(gx, ys, -gz))
        F[:, a:a + chunk] = np.broadcast_to(smax(f, -ys[None, :, None], 0.3), (len(gx), len(ys), len(gz)))
    return F
