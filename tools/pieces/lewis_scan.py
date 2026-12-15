"""The Lewis men from the British Museum's photogrammetry scans of the originals.

The scans are not in this repository (they are large and their licence is CC BY-NC-SA 4.0, see
public/credits.html): download each from the British Museum's Sketchfab page in glTF and unpack it
into SCANS/<name>/scene.gltf, then build with `python tools/pieces/build.py --lewis`.

Each scan is stood level on its base, squared to its footprint, turned to look towards -x (the other
side) and scaled by one factor for the whole set, so the men keep the sizes of the originals relative
to each other.  It is then turned into a signed distance field on the build's grid, so that it is
meshed, budgeted and shaded exactly as the carved sets are: distances near the surface come from
dense samples of the scan, and inside and outside from flooding the grid from its edges.
"""
import functools
import os
import pathlib

import numpy as np
import trimesh
from scipy import ndimage, sparse
from scipy.sparse import csgraph
from scipy.spatial import cKDTree

SCANS = pathlib.Path(os.environ.get("LEWIS_SCANS", "E:/Chess-scans/lewis"))
# folder, the direction the figure looks in the scan (glTF axes, degrees about +y from +x towards +z),
# and its height in the original (mm) where the museum gives it
PIECES = {
    "K": ("king", 90, 96.0),       # BM 1831,1101.78 (MCM3280); height estimated with the queens
    "Q": ("queen", 0, 94.0),       # MCM865
    "B": ("bishop", 45, 93.0),     # MCM5441, standing
    "N": ("knight", 90, 84.0),     # MCM3136
    "R": ("warder", 0, 94.0),      # MCM5346
    "P": ("pawn", 90, 55.3),       # MCM1312
}
CUT = 0.5            # mm taken off the bottom, so that every man stands on a clean flat base
SCALE = 0.915        # the whole set a little under life size, so that the kings fit their squares
COPYRIGHT = "From 3D scans of the Lewis chessmen by The British Museum (sketchfab.com/britishmuseum). CC BY-NC-SA 4.0"
PICTURE = {"P": 1024, "R": 2048, "N": 2048, "B": 2048, "Q": 2048, "K": 2048}   # texels a side of each man's picture
BUDGET = {"P": 20000, "R": 60000, "N": 70000, "B": 64000, "Q": 70000, "K": 70000}


def load(name):
    """The scan's parts put together, each with its node's transform, keeping the texture coordinates
    of every vertex; and the photograph they index (one for the whole scan)."""
    scene = trimesh.load(SCANS / name / "scene.gltf", force="scene")
    V, F, UV, image = [], [], [], None
    for node in scene.graph.nodes_geometry:
        T, gname = scene.graph[node]
        geo = scene.geometry[gname]
        F.append(np.asarray(geo.faces) + sum(len(v) for v in V))
        V.append(trimesh.transform_points(geo.vertices, T))
        UV.append(np.asarray(geo.visual.uv, float))
        image = geo.visual.material.baseColorTexture
    return np.vstack(V), np.vstack(F), np.vstack(UV), image


def level(V):
    """Turns the points so that the plane of the base faces straight down."""
    for _ in range(4):
        h = V[:, 1]
        base = V[h < h.min() + 0.015 * (h.max() - h.min())]
        c = base.mean(0)
        n = np.linalg.svd(base - c)[2][2]
        n = n if n[1] < 0 else -n
        axis = np.cross(n, [0, -1, 0])
        s = np.linalg.norm(axis)
        if s < 1e-6:
            break
        R = trimesh.transformations.rotation_matrix(np.arcsin(min(s, 1)), axis / s)[:3, :3]
        V = V @ R.T
    return V


def square(V, front):
    """Turns about the vertical so that the sides of the footprint run along the axes and the figure
    looks towards -x, and centres the footprint on the origin, its base at y = 0."""
    h = V[:, 1]
    foot = V[h < h.min() + 0.04 * np.ptp(h)][:, [0, 2]]
    # the narrowest box round the footprint: points turned by -a, for a over a quarter turn
    best = min(np.radians(np.arange(0, 90, 0.25)), key=lambda a: np.ptp(foot @ [np.cos(a), np.sin(a)]) * np.ptp(foot @ [-np.sin(a), np.cos(a)]))
    # turning the points by d takes the angle atan2(z, x) to itself + d; the face must end at 180 degrees,
    # and d must keep the box square to the axes
    want = np.pi - np.radians(front)
    d = -best + np.round((want + best) / (np.pi / 2)) * (np.pi / 2)
    c, s = np.cos(d), np.sin(d)
    R = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])
    V = V @ R.T
    h = V[:, 1]
    foot = V[h < h.min() + 0.04 * np.ptp(h)]
    return V - [(foot[:, 0].min() + foot[:, 0].max()) / 2, h.min(), (foot[:, 2].min() + foot[:, 2].max()) / 2]


@functools.lru_cache(maxsize=1)
def placed(piece):
    """The scan of a man stood on the board in the build's space (y up, looking towards -x), in mm,
    with points sampled densely over its surface and their normals."""
    name, front, height = PIECES[piece]
    V, F, UV, image = load(name)
    V = square(level(V), front)
    V *= height * SCALE / V[:, 1].max()
    V[:, 1] -= CUT                      # the scanned rim of the base is ragged: it is cut away below the board
    mesh = trimesh.Trimesh(V, F, process=False)
    if mesh.volume < 0:
        mesh.invert()
    pts, face = trimesh.sample.sample_surface_even(mesh, int(mesh.area / 0.0036), radius=None)
    nrm = mesh.face_normals[face]
    bary = trimesh.triangles.points_to_barycentric(mesh.triangles[face], pts)
    uv = np.einsum("ij,ijk->ik", bary, UV[mesh.faces[face]])
    # the build swaps x and z on output, which mirrors; mirror here so that the men come out as they are
    flip = np.array([1, 1, -1])
    return mesh, pts * flip, nrm * flip, uv, image


def bounds(piece):
    pts = placed(piece)[1]
    return pts.min(0) - 1.0, pts.max(0) + 1.0


def field(piece, g):
    """Signed distance to the scan's surface on the grid g, negative inside."""
    _, pts, nrm, _, _ = placed(piece)
    step = g.step
    # inside and outside: mark every cell the surface passes through, close it a cell wide, flood from outside
    idx = np.round((pts - g.lo) / step).astype(int)
    idx = np.clip(idx, 0, g.n - 1)
    shell = np.zeros(g.n, bool)
    shell[idx[:, 0], idx[:, 1], idx[:, 2]] = True
    shell = ndimage.binary_dilation(shell, iterations=1)
    solid = ndimage.binary_fill_holes(shell)
    F = np.where(solid, -ndimage.distance_transform_edt(solid), ndimage.distance_transform_edt(~solid)).astype(np.float32) * step
    # near the surface: the true distance to the nearest sample, on the side its normal says
    tree = cKDTree(pts)
    band = np.argwhere(np.abs(F) < 4 * step)
    P = g.lo + band * step
    for a in range(0, len(P), 2_000_000):
        q = P[a:a + 2_000_000]
        d, i = tree.query(q, workers=-1)
        side = np.sign(np.einsum("ij,ij->i", q - pts[i], nrm[i]))
        side[side == 0] = 1
        b = band[a:a + 2_000_000]
        F[b[:, 0], b[:, 1], b[:, 2]] = (side * d).astype(np.float32)
    # only the man himself: specks of the scan floating free of him are dropped
    parts, n = ndimage.label(F < 0)
    if n > 1:
        keep = 1 + np.argmax(ndimage.sum(np.ones_like(parts), parts, range(1, n + 1)))
        F[(parts > 0) & (parts != keep)] = step
    # a flat base on the board
    return np.maximum(F, -g.axes[1][None, :, None]).astype(np.float32)


def unwrap(v, t):
    """Lays the surface out flat for a picture: faces are grouped by which of 26 directions they face,
    each group is projected along it, and the groups are packed into one square.  Returns the vertices split
    along the seams (as indices into v), their triangles, their texture coordinates and the texels per mm."""
    mesh = trimesh.Trimesh(v, t, process=False)
    # the faces, edges and corners of a cube: no face leans more than about 30 degrees from its group's direction,
    # so nothing is drawn steeply and smeared
    axes = np.array([d for d in np.ndindex(3, 3, 3) if d != (1, 1, 1)], float) - 1
    axes /= np.linalg.norm(axes, axis=1)[:, None]
    up = np.where(np.abs(axes[:, 1:2]) > 0.9, [[1.0, 0, 0]], [[0, 1.0, 0]])
    across = np.cross(axes, up); across /= np.linalg.norm(across, axis=1)[:, None]
    basis = np.stack([across, np.cross(axes, across)], 1)                 # two directions in each group's plane
    score = mesh.face_normals @ axes.T
    adj = mesh.face_adjacency
    # a few rounds of averaging with the neighbours, so the groups have clean borders and few crumbs
    for _ in range(6):
        acc = score.copy()
        np.add.at(acc, adj[:, 0], score[adj[:, 1]])
        np.add.at(acc, adj[:, 1], score[adj[:, 0]])
        score = acc / (1 + np.bincount(adj.ravel(), minlength=len(t)))[:, None]
    label = score.argmax(1)
    # a face turned well away from its group would fold over the others in the picture: it keeps its own direction
    raw = mesh.face_normals @ axes.T
    turned = raw[np.arange(len(t)), label] < 0.5
    label[turned] = raw[turned].argmax(1)
    same = adj[label[adj[:, 0]] == label[adj[:, 1]]]
    graph = sparse.coo_matrix((np.ones(len(same)), (same[:, 0], same[:, 1])), shape=(len(t), len(t)))
    n, chart = csgraph.connected_components(graph, directed=False)
    # each corner becomes a vertex of its chart
    key = chart[:, None].repeat(3, 1) * len(v) + t
    uniq, inv = np.unique(key.ravel(), return_inverse=True)
    src, tc = uniq % len(v), uniq // len(v)
    T = inv.reshape(-1, 3)
    lab = np.zeros(n, int); lab[chart] = label
    P = np.einsum("ij,ikj->ik", v[src], basis[lab[tc]])                   # mm in the chart's own plane
    # each chart turned to its narrowest box, so they pack closely
    mid = np.zeros((n, 2)); np.add.at(mid, tc, P); mid /= np.bincount(tc, minlength=n)[:, None]
    d = P - mid[tc]
    cov = np.zeros((n, 2, 2)); np.add.at(cov, tc, d[:, :, None] * d[:, None, :])
    angle = 0.5 * np.arctan2(2 * cov[:, 0, 1], cov[:, 0, 0] - cov[:, 1, 1])
    c, s = np.cos(angle)[tc], np.sin(angle)[tc]
    P = np.stack([c * d[:, 0] + s * d[:, 1], -s * d[:, 0] + c * d[:, 1]], 1)
    lo = np.full((n, 2), np.inf); hi = np.full((n, 2), -np.inf)
    np.minimum.at(lo, tc, P); np.maximum.at(hi, tc, P)
    size = hi - lo
    return src, T, P, lo, size, tc


def pack(size, pad, side):
    """Shelf-packs boxes of `size` mm; returns texels per mm and each box's corner in texels."""
    order = np.argsort(-size[:, 1])

    def fit(s):
        x = y = row = 0.0
        at = np.zeros((len(size), 2))
        for i in order:
            w, h = size[i] * s + 2 * pad
            if x + w > side:
                x, y, row = 0.0, y + row, 0.0
            at[i] = x + pad, y + pad
            x, row = x + w, max(row, h)
        return y + row <= side, at
    a, b = 1.0, 200.0
    for _ in range(30):
        m = (a + b) / 2
        a, b = (m, b) if fit(m)[0] else (a, m)
    return a, fit(a)[1]


def bake(piece, v, t, side=2048, pad=3):
    """Gives the re-meshed man a picture of his own, filled from the museum's photograph of the original.
    Returns the split vertices (indices into v), triangles, texture coordinates and the picture."""
    src, T, P, lo, size, tc = unwrap(v, t)
    s, at = pack(size, pad, side)
    px = (P - lo[tc]) * s + at[tc]                                         # texel coordinates of every vertex
    # which triangle covers each texel
    from PIL import Image, ImageDraw
    canvas = Image.new("I", (side, side), 0)
    d = ImageDraw.Draw(canvas)
    for k, tri in enumerate(px[T]):
        d.polygon([tuple(q) for q in tri], fill=k + 1)
    owner = np.asarray(canvas, np.int64) - 1
    yy, xx = np.nonzero(owner >= 0)
    f = owner[yy, xx]
    a, b, c = px[T[f, 0]], px[T[f, 1]], px[T[f, 2]]
    q = np.stack([xx + 0.5, yy + 0.5], 1)
    v0, v1, v2 = b - a, c - a, q - a
    den = v0[:, 0] * v1[:, 1] - v1[:, 0] * v0[:, 1]
    den[np.abs(den) < 1e-12] = 1e-12
    l1 = (v2[:, 0] * v1[:, 1] - v1[:, 0] * v2[:, 1]) / den
    l2 = (v0[:, 0] * v2[:, 1] - v2[:, 0] * v0[:, 1]) / den
    l1, l2 = np.clip(l1, 0, 1), np.clip(l2, 0, 1)
    l0 = np.clip(1 - l1 - l2, 0, 1)
    V = v[src]
    p3 = V[T[f, 0]] * l0[:, None] + V[T[f, 1]] * l1[:, None] + V[T[f, 2]] * l2[:, None]
    _, pts, _, uv, image = placed(piece)
    i = cKDTree(pts).query(p3, workers=-1)[1]
    photo = np.asarray(image.convert("RGB"), np.float32)
    h, w = photo.shape[:2]
    u, tt = uv[i, 0] % 1, uv[i, 1] % 1
    rows, cols = (1 - tt) * (h - 1), u * (w - 1)                          # trimesh keeps texture rows from the bottom
    out = np.zeros((side, side, 3), np.float32)
    for ch in range(3):
        out[yy, xx, ch] = ndimage.map_coordinates(photo[..., ch], [rows, cols], order=1, mode="nearest")
    # spread the edges of every chart outward, so the smaller mipmaps do not bleed the gaps in
    filled = owner >= 0
    _, (iy, ix) = ndimage.distance_transform_edt(~filled, return_indices=True)
    out = out[iy, ix]
    print(f"{piece}: {s:.1f} texels per mm, {T.max() + 1} vertices after the seams, {filled.mean():.0%} of the picture used", flush=True)
    return src, T, px / side, Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
