"""Store the Go network's weights as int8, one scale per output channel, to make the download a quarter.

python tools/goai/quantize.py human.onnx public/kata/human-sized.onnx
Like tools/maia/quantize.py, but convolutions (four-dimensional weights) are scaled per output channel too.
"""
import sys

import numpy as np
import onnx
from onnx import TensorProto as T, helper, numpy_helper

m = onnx.load(sys.argv[1])
g, head = m.graph, []
for t in list(g.initializer):
    if t.data_type != T.FLOAT or len(t.dims) not in (2, 4) or np.prod(t.dims) < 4096:
        continue
    a = numpy_helper.to_array(t).astype(np.float32)
    if a.ndim == 4:
        # Conv weights are [out, in, h, w]: scale along the output channels
        axes = (0,)
    else:
        axes = (0, 1)
    best = None
    for axis in axes:
        other = tuple(i for i in range(a.ndim) if i != axis)
        s = np.maximum(np.abs(a).max(other, keepdims=True) / 127, 1e-9)
        q = np.clip(np.round(a / s), -127, 127)
        err = float(((q * s - a) ** 2).mean())
        if best is None or err < best[0]:
            best = (err, axis, s.ravel().astype(np.float32), q.astype(np.int8))
    _, axis, s, q = best
    n = t.name
    g.initializer.remove(t)
    g.initializer.extend([numpy_helper.from_array(q, n + "_q"), numpy_helper.from_array(s, n + "_s"),
                          numpy_helper.from_array(np.zeros(len(s), np.int8), n + "_z")])
    head.append(helper.make_node("DequantizeLinear", [n + "_q", n + "_s", n + "_z"], [n], axis=axis, name=n + "_dq"))
nodes = list(g.node)
del g.node[:]
g.node.extend(head + nodes)
onnx.save(m, sys.argv[2])
print(len(head), "weights stored as int8")
