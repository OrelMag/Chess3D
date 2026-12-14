"""Store Maia-3's weight matrices as int8 (one scale per output column).

python tools/maia/quantize.py maia3_simplified.onnx public/maia/maia3-int8.onnx
Compare the result with the original using tools/maia/compare.mjs.
"""
import sys

import numpy as np
import onnx
from onnx import TensorProto as T, helper, numpy_helper

m = onnx.load(sys.argv[1])
g, head = m.graph, []
for t in list(g.initializer):
    if t.data_type not in (T.FLOAT16, T.FLOAT) or len(t.dims) != 2 or np.prod(t.dims) < 4096:
        continue
    a = numpy_helper.to_array(t).astype(np.float32)
    # scale along the axis that leaves the smaller error
    best = None
    for axis in (0, 1):
        s = np.maximum(np.abs(a).max(1 - axis, keepdims=True) / 127, 1e-9)
        q = np.clip(np.round(a / s), -127, 127)
        err = float(((q * s - a) ** 2).mean())
        if best is None or err < best[0]:
            best = (err, axis, s.ravel().astype(np.float32), q.astype(np.int8))
    _, axis, s, q = best
    n = t.name
    g.initializer.remove(t)
    g.initializer.extend([numpy_helper.from_array(q, n + "_q"), numpy_helper.from_array(s, n + "_s"),
                          numpy_helper.from_array(np.zeros(len(s), np.int8), n + "_z")])
    half = t.data_type == T.FLOAT16
    head.append(helper.make_node("DequantizeLinear", [n + "_q", n + "_s", n + "_z"], [n + "_f" if half else n], axis=axis, name=n + "_dq"))
    if half:
        head.append(helper.make_node("Cast", [n + "_f"], [n], to=T.FLOAT16, name=n + "_cast"))
nodes = list(g.node)
del g.node[:]
g.node.extend(head + nodes)
onnx.save(m, sys.argv[2])
print(len(head), "nodes added")
