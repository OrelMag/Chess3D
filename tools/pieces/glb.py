"""Minimal GLB writer: one mesh per piece, AO, wear and the finial packed in COLOR_0 (normalised bytes)."""
import json
import struct

import numpy as np


def write_glb(path, meshes):
    blob, views, acc, ms, nodes = b"", [], [], [], []

    def add(a, ctype, kind, target, norm=False, bounds=False):
        nonlocal blob
        blob += b"\0" * (-len(blob) % 4)
        v = {"buffer": 0, "byteOffset": len(blob), "byteLength": a.nbytes, "target": target}
        blob += a.tobytes()
        views.append(v)
        d = {"bufferView": len(views) - 1, "componentType": ctype, "count": len(a), "type": kind}
        if norm:
            d["normalized"] = True
        if bounds:
            d["min"], d["max"] = a.min(0).tolist(), a.max(0).tolist()
        acc.append(d)
        return len(acc) - 1

    for name, (v, n, t, c) in meshes.items():
        col = np.zeros((len(v), 4), np.uint8)
        col[:, :3], col[:, 3] = np.round(np.clip(c, 0, 1) * 255), 255
        attrs = {
            "POSITION": add(v.astype("<f4"), 5126, "VEC3", 34962, bounds=True),
            "NORMAL": add(n.astype("<f4"), 5126, "VEC3", 34962),
            "COLOR_0": add(col, 5121, "VEC4", 34962, norm=True),
        }
        idx = add(t.astype("<u4").ravel(), 5125, "SCALAR", 34963)
        ms.append({"name": name, "primitives": [{"attributes": attrs, "indices": idx}]})
        nodes.append({"name": name, "mesh": len(ms) - 1})
    blob += b"\0" * (-len(blob) % 4)
    js = json.dumps({
        "asset": {"version": "2.0", "generator": "tools/pieces"}, "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes, "meshes": ms, "accessors": acc, "bufferViews": views, "buffers": [{"byteLength": len(blob)}],
    }).encode()
    js += b" " * (-len(js) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)))
        f.write(struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(blob), 0x004E4942) + blob)
