"""Small signed-distance-field toolkit used to sculpt the carved parts."""
import numpy as np
from scipy.interpolate import splprep, splev
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
from shapely import contains_xy
from shapely.geometry import Polygon


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def spline(pts, closed=False, smooth=0.0, n=900):
    p = np.asarray(pts, float)
    if closed:
        p = np.vstack([p, p[:1]])
    k = min(3, len(p) - 1)
    tck, _ = splprep(p.T, s=smooth, per=closed, k=k)
    return np.stack(splev(np.linspace(0, 1, n), tck), 1)


def dense(poly, step):
    """Resample a polyline so that nearest-point queries are accurate."""
    out = []
    for a, b in zip(poly[:-1], poly[1:]):
        m = max(1, int(np.ceil(np.hypot(*(b - a)) / step)))
        out.append(a + (b - a) * np.linspace(0, 1, m, endpoint=False)[:, None])
    out.append(poly[-1:])
    return np.vstack(out)


def poly_sdf(poly, X, Y, step=0.5):
    """Exact-ish signed distance (negative inside) to a closed polygon."""
    poly = np.asarray(poly, float)
    if not np.allclose(poly[0], poly[-1]):
        poly = np.vstack([poly, poly[:1]])
    q = np.stack([X.ravel(), Y.ravel()], 1)
    d, _ = cKDTree(dense(poly, step)).query(q, workers=-1)
    inside = contains_xy(Polygon(poly).buffer(0), q[:, 0], q[:, 1])
    return np.where(inside, -d, d).reshape(X.shape)


def curve_field(curve, X, Y, step=0.5):
    """Distance to an open curve plus the normalised arc parameter of the foot point."""
    c = dense(np.asarray(curve, float), step)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
    d, i = cKDTree(c).query(np.stack([X.ravel(), Y.ravel()], 1), workers=-1)
    return d.reshape(X.shape), s[i].reshape(X.shape), s[-1]


def extrude(d, z, h, r):
    """Extrude 2-D distance d to half thickness h, rounding the rim by radius r."""
    a, b = d + r, np.abs(z) - h + r
    return np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0)) - r


def capsule(P, a, b, ra, rb):
    a, b = np.asarray(a, float), np.asarray(b, float)
    ba = b - a
    t = np.clip(sum((P[i] - a[i]) * ba[i] for i in range(3)) / ba.dot(ba), 0, 1)
    d = np.sqrt(sum((P[i] - a[i] - t * ba[i]) ** 2 for i in range(3)))
    return d - (ra + (rb - ra) * t)


class Grid:
    """Regular sampling of a field: meshing, normals and ambient occlusion."""

    def __init__(self, lo, hi, step):
        self.lo, self.step = np.asarray(lo, float), step
        self.n = np.ceil((np.asarray(hi, float) - self.lo) / step).astype(int) + 1
        self.axes = [self.lo[i] + np.arange(self.n[i]) * step for i in range(3)]

    def mesh(self):
        return np.meshgrid(*self.axes, indexing="ij", sparse=True)

    def sample(self, F, p, order=1):
        return map_coordinates(F, ((p - self.lo) / self.step).T, order=order, mode="nearest")

    def normals(self, F, p, eps=None):
        e = eps or self.step
        g = np.stack([self.sample(F, p + e * np.eye(3)[i]) - self.sample(F, p - e * np.eye(3)[i]) for i in range(3)], 1)
        return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)

    def occlusion(self, F, p, n, rays=96, reach=14.0, seed=3):
        """Cosine-weighted ambient visibility by marching rays through the field."""
        rng = np.random.default_rng(seed)
        i = np.arange(rays) + 0.5
        phi = np.pi * (1 + 5 ** 0.5) * i
        r = np.sqrt(i / rays)
        loc = np.stack([r * np.cos(phi), r * np.sin(phi), np.sqrt(1 - r * r)], 1)
        t = np.cross(n, np.where(np.abs(n[:, :1]) > 0.9, [[0, 1, 0]], [[1, 0, 0]]))
        t /= np.linalg.norm(t, axis=1, keepdims=True)
        b = np.cross(n, t)
        rot = rng.random(len(p)) * 2 * np.pi
        c, s = np.cos(rot)[:, None], np.sin(rot)[:, None]
        t, b = t * c + b * s, b * c - t * s
        vis = np.zeros(len(p))
        hi = self.lo + (self.n - 1) * self.step
        for l in loc:
            d = t * l[0] + b * l[1] + n * l[2]
            dist = np.full(len(p), self.step * 1.5)
            alive = np.ones(len(p), bool)
            hit = np.zeros(len(p))
            for _ in range(28):
                idx = np.where(alive)[0]
                if not len(idx):
                    break
                q = p[idx] + d[idx] * dist[idx, None]
                out = np.any((q < self.lo) | (q > hi), 1) | (dist[idx] > reach)
                f = self.sample(F, q)
                h = (f < self.step * 0.15) & ~out
                hit[idx[h]] = 1 - (dist[idx[h]] / reach) ** 2
                alive[idx[out | h]] = False
                dist[idx] += np.maximum(f * 0.8, self.step * 0.6)
            vis += 1 - hit
        return vis / rays
