"""Build public/models/staunton.glb:  python tools/pieces/build.py [PIECES] [--fast] [--dubrovnik | --german | --lewis]"""
import pathlib
import sys

import fast_simplification
import numpy as np
from skimage.measure import marching_cubes

import dubrovnik
import german
import knight
import lewis_scan
import profiles
from glb import write_glb
from profiles import KNIGHT_SEAT, MM
from sdf import Grid, extrude, poly_sdf, smax, smin

OUT = pathlib.Path(__file__).resolve().parents[2] / "public" / "models"
FAST = "--fast" in sys.argv
# a second or third set, drawn in millimetres in a module of its own
OTHER = dubrovnik if "--dubrovnik" in sys.argv else german if "--german" in sys.argv else None
LEWIS = "--lewis" in sys.argv
SEGMENTS = 112
# height (profile px) above which a piece is carved, and its triangle budget
CARVED = {"R": (270, 14000), "N": (None, 72000), "B": (254, 16000), "Q": (360, 18000), "K": (523, 8000)}
CARVED = {k: (a and a * MM, n) for k, (a, n) in CARVED.items()}
FINIAL = {}                # height above which the wood is that of the other side
SEAT, KNIGHT_TOP, sculpt = KNIGHT_SEAT * MM, 63, knight.field
if OTHER:
    CARVED, FINIAL, SEAT, KNIGHT_TOP, sculpt = OTHER.CARVED, OTHER.FINIAL, OTHER.KNIGHT_SEAT, OTHER.KNIGHT_TOP, OTHER.knight_field


def outline(piece):
    return profiles.outline(piece, 0.15, OTHER.PROFILES, OTHER.SCALE) if OTHER else profiles.outline(piece)


def half_profile(piece):
    return profiles.half_profile(outline(piece))


def turned_field(piece, g):
    """Distance to the solid of revolution, sampled on a 2-D table then swept."""
    poly = outline(piece)
    x, y, z = g.mesh()
    rmax = float(np.hypot(max(abs(g.axes[0][0]), abs(g.axes[0][-1])), max(abs(g.axes[2][0]), abs(g.axes[2][-1])))) + 1
    rs = np.arange(0, rmax, g.step / 2)
    R, Y = np.meshgrid(rs, g.axes[1], indexing="ij")
    T = poly_sdf(poly, R, Y, step=0.02)
    r = np.sqrt(x * x + z * z)[:, 0, :] / (g.step / 2)
    i = np.clip(r.astype(int), 0, len(rs) - 2)
    f = (r - i)[:, None, :]
    return T[i].transpose(0, 2, 1) * (1 - f) + T[i + 1].transpose(0, 2, 1) * f


def carve(piece, F, g):
    if OTHER:
        return OTHER.carve(piece, F, g)
    x, y, z = g.mesh()
    a, r = np.arctan2(z, x), np.sqrt(x * x + z * z)
    px = MM
    if piece == "R":       # six embrasures sawn through the battlement
        for k in range(3):
            t = np.pi * k / 3 + np.pi / 6
            across = np.abs(x * np.sin(t) - z * np.cos(t)) - 6.8 * px
            F = smax(F, -np.maximum(across, 304 * px - y), 1.4 * px)
    if piece == "Q":       # ten scallops filed into the coronet, meeting in points
        n = 10
        b = (a + np.pi / n) % (2 * np.pi / n) - np.pi / n
        u, v = r * np.sin(b), y - 424.5 * px
        cyl = np.hypot(u, v) - 22 * px
        F = smax(F, -np.maximum(cyl, 52 * px - r), 0.9 * px)
    if piece == "B":       # the mitre's open cleft: a round-bottomed channel falling towards the player (+x)
        arc = [(-14 + 15 * np.cos(t), 315 + 15 * np.sin(t)) for t in np.linspace(np.pi, 2 * np.pi, 24)]
        cleft = np.array([(-29, 460), *arc, (-7, 395), (-9, 460)]) * px
        fall = y + 0.38 * (np.clip(x, -55 * px, 55 * px) + 45 * px)
        lo, hi = fall.min() - 1, fall.max() + 1
        hs, zs = np.arange(lo, hi, g.step / 2), g.axes[2]
        d = poly_sdf(cleft, *np.meshgrid(zs, hs, indexing="ij"), step=0.02)
        i = (fall - lo) / (g.step / 2)
        j = np.clip(i.astype(int), 0, len(hs) - 2)
        kz = np.broadcast_to(np.arange(len(zs)), np.broadcast_shapes(F.shape))
        j, i = np.broadcast_to(j, F.shape), np.broadcast_to(i, F.shape)
        F = smax(F, -(d[kz, j] * (1 - (i - j)) + d[kz, j + 1] * (i - j)), 1.2 * px)
    if piece == "K":       # square-armed cross with a nib, facing the player
        c = 547.0
        quarter = []
        for k in range(4):
            q = np.pi / 2 * k
            rot = np.array([[np.cos(q), -np.sin(q)], [np.sin(q), np.cos(q)]])
            w, o = (11.2, 22.4) if k % 2 else (15.8, 18.2)
            quarter.extend(rot @ np.array(p) for p in [(-w, o), (w, o), (9.2, 8)][::-1])
        Z, Y = np.meshgrid(g.axes[2], g.axes[1], indexing="ij")
        d = poly_sdf(np.array(quarter) * px + [0, c * px], Z, Y, step=0.02).T[None]
        F = smin(F, extrude(d, np.abs(x), 6.2 * px, 1.4 * px), 1 * px)
        nib = np.sqrt(x * x + z * z + (y - 569.5 * px) ** 2) - 6.2 * px
        F = smin(F, nib, 1.5 * px)
    return F


def revolve(piece, g, F, top=None):
    p = half_profile(piece)
    if top is not None:
        k = np.where(p[:, 1] > top)[0][0]
        a, b = p[k - 1], p[k]
        p = np.vstack([p[:k], a + (b - a) * (top - a[1]) / (b[1] - a[1])])
    t = np.gradient(p, axis=0)
    th = np.arange(SEGMENTS + 1) / SEGMENTS * 2 * np.pi
    V = np.stack([p[:, None, 0] * np.cos(th), np.repeat(p[:, None, 1], len(th), 1), p[:, None, 0] * np.sin(th)], 2)
    tl = np.maximum(np.hypot(t[:, 0], t[:, 1]), 1e-9)
    nr, ny = t[:, 1] / tl, -t[:, 0] / tl
    N = np.stack([nr[:, None] * np.cos(th), np.repeat(ny[:, None], len(th), 1), nr[:, None] * np.sin(th)], 2)
    i, j = np.meshgrid(np.arange(len(p) - 1), np.arange(SEGMENTS), indexing="ij")
    q = lambda a, b: (a * len(th) + b).ravel()
    T = np.concatenate([np.stack([q(i, j), q(i + 1, j), q(i + 1, j + 1)], 1), np.stack([q(i, j), q(i + 1, j + 1), q(i, j + 1)], 1)])
    V, N = V.reshape(-1, 3), N.reshape(-1, 3)
    area = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1)
    return V, N, T[area > 1e-9]


def carved_mesh(F, g, budget, above):
    k = max(0, int((above - g.lo[1]) / g.step) - 1) if above else 0
    sub = F[:, k:, :]
    v, t, _, _ = marching_cubes(sub, 0.0, spacing=(g.step,) * 3)
    v = v + g.lo + [0, k * g.step, 0]
    if len(t) > budget:
        v, t = fast_simplification.simplify(v.astype(np.float32), t.astype(np.int32), target_count=budget, agg=4)
    v = v.astype(float)
    for _ in range(2):     # settle decimated vertices back on the true surface
        n = g.normals(F, v)
        v -= n * np.clip(g.sample(F, v), -0.1, 0.1)[:, None]
    n = g.normals(F, v)
    c = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    if np.mean(np.einsum("ij,ij->i", c, n[t[:, 0]]) < 0) > 0.5:
        t = t[:, ::-1]
    return v, n, t


def figure(piece):
    """A Lewis man, from the scan of an original: its distance field is meshed and shaded like a carving."""
    lo, hi = lewis_scan.bounds(piece)
    g = Grid(lo, hi, 0.3 if FAST else 0.17)
    F = lewis_scan.field(piece, g)
    v, n, t = carved_mesh(F, g, lewis_scan.BUDGET[piece], None)
    # the faces, beards and strapwork are in the museum's photograph more than in the scanned shape: the man wears it
    src, t, uv, picture = lewis_scan.bake(piece, v, t, 1024 if FAST else lewis_scan.PICTURE[piece])
    return g, F, [(v[src], n[src], t)], uv, picture


def build(piece):
    if LEWIS:
        g, F, parts, uv, picture = figure(piece)
        return (*finish(piece, g, F, parts), uv, picture)
    p = outline(piece)
    R, top = p[:, 0].max() + 0.8, p[:, 1].max() + 0.8
    if piece == "K":
        top = 96
    if piece == "N":
        top = KNIGHT_TOP
    step = 0.3 if FAST else 0.2
    g = Grid([-R, -0.6, -R], [R, top, R], step)
    parts = []
    if piece == "N":
        F = np.minimum(turned_field("N", g), 1e9)
        K = sculpt(*g.axes)
        F = np.minimum(F, K)
        parts.append(revolve("N", g, F))
        fine = Grid([-19.5, SEAT - 0.5, -15], [19.5, KNIGHT_TOP, 15], 0.2 if FAST else 0.1)
        Kf = sculpt(*fine.axes)
        parts.append(carved_mesh(Kf, fine, CARVED["N"][1], None))
    else:
        F = carve(piece, turned_field(piece, g), g)
        cut = CARVED.get(piece)
        parts.append(revolve(piece, g, F, cut[0] if cut else None))
        if cut:
            r = max(np.abs(half_profile(piece)[half_profile(piece)[:, 1] > cut[0]][:, 0]).max(), 4.4, getattr(OTHER, "REACH", {}).get(piece, 0)) + 0.5
            fine = Grid([-r, cut[0] - 0.5, -r], [r, top, r], 0.14 if FAST else 0.09)
            Ff = carve(piece, turned_field(piece, fine), fine)
            parts.append(carved_mesh(Ff, fine, cut[1], cut[0]))
    return finish(piece, g, F, parts)


def finish(piece, g, F, parts):
    V, N, T, base = [], [], [], 0
    for v, n, t in parts:
        V.append(v), N.append(n), T.append(t + base)
        base += len(v)
    V, N, T = np.vstack(V), np.vstack(N), np.vstack(T)
    ao = g.occlusion(F, V + N * 0.02, N, rays=32 if FAST else 128)
    # exposed arrises: where the field opens up behind the surface the lacquer wears paler
    e = 0.7
    wear = np.clip(0.5 + (g.sample(F, V - N * e) + e) * 0.9 - (e - g.sample(F, V + N * e)) * 0.9, 0, 1)
    # knight looks up the board (-z), everything else is indifferent
    Q = lambda a: np.stack([a[:, 2], a[:, 1], a[:, 0]], 1)
    print(f"{piece}: {len(V)} verts {len(T)} tris  h={V[:,1].max():.1f}mm  ao {ao.min():.2f}-{ao.max():.2f}", flush=True)
    finial = V[:, 1] > FINIAL.get(piece, 1e9)
    return Q(V), Q(N), T[:, ::-1], np.stack([ao, wear, finial], 1)


if __name__ == "__main__":
    want = next((a for a in sys.argv[1:] if not a.startswith("-")), "PNBRQK")
    OUT.mkdir(parents=True, exist_ok=True)
    name = ("lewis.glb" if LEWIS else f"{OTHER.__name__}.glb" if OTHER else "staunton.glb") if want == "PNBRQK" and not FAST else f"_{want}.glb"
    write_glb(OUT / name, {k: build(k) for k in want}, lewis_scan.COPYRIGHT if LEWIS else None)
    print("wrote", OUT / name, (OUT / name).stat().st_size // 1024, "KB")
