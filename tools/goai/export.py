"""Write KataGo's human-like network (b18c384nbt-humanv0), or its strongest of the same build, as ONNX for the browser.

python tools/goai/export.py KATAGO/python b18c384nbt-humanv0.ckpt human.onnx
KATAGO is a clone of https://github.com/lightvector/KataGo; the checkpoint is from
https://github.com/lightvector/KataGo/releases (models_extra), or is the model.ckpt in the "Raw Checkpoint" of
kata1-b18c384nbt-s9996604416-d4316597426 on https://katagotraining.org/networks/, which plays to win and knows nothing of
ranks: it is given the metadata all the same, and passes over it, so that one worker runs either. Then quantise it with tools/goai/quantize.py.

Inputs: spatial [1, 22, n, n], global [1, 19], meta [1, 192], as src/engine/kata.ts makes them, cut to the board.
Outputs: policy [1, n*n + 1] (the last is the pass), value [1, 3] (win, loss, no result), lead [1],
ownership [1, n*n] before tanh, all for the side to move.

The board's size is left open, so that a 9x9 board costs a fifth of a 19x19 one rather than all of it: the network is
convolutions and pooling under the board's mask, and gives the same answers whatever the grid around the board.
"""
import sys

import pickle
import types

import torch

sys.path.insert(0, sys.argv[1])
from katago.train import load_model as lm  # noqa: E402
from katago.train.model_pytorch import Model  # noqa: E402

# The checkpoint keeps its training metrics in defaultdicts, which torch's safe loader refuses whatever it is told.
# This unpickler admits only what weights and plain containers need, so nothing in the file can run code.
ALLOWED = {
    ("collections", "OrderedDict"), ("collections", "defaultdict"),
    ("torch._utils", "_rebuild_tensor_v2"), ("torch._utils", "_rebuild_parameter"),
    ("torch", "FloatStorage"), ("torch", "HalfStorage"), ("torch", "BFloat16Storage"), ("torch", "LongStorage"),
    ("torch", "IntStorage"), ("torch", "BoolStorage"), ("torch", "DoubleStorage"), ("torch", "ByteStorage"),
    ("torch", "float32"), ("torch", "float16"), ("torch", "bfloat16"), ("torch", "int64"),
    ("builtins", "dict"), ("builtins", "list"), ("builtins", "set"), ("builtins", "tuple"),
    ("builtins", "float"), ("builtins", "int"), ("builtins", "str"),
}


class Strict(pickle.Unpickler):
    def find_class(self, module, name):
        # the file was written with Python 2's name for the built-in types
        if module == "__builtin__":
            module = "builtins"
        if (module, name) not in ALLOWED:
            raise pickle.UnpicklingError(f"refusing {module}.{name}")
        return super().find_class(module, name)


strict = types.SimpleNamespace(Unpickler=Strict, load=pickle.load, __name__="strict")
state = torch.load(sys.argv[2], map_location="cpu", pickle_module=strict, weights_only=False)
model = Model(state["config"], 19)
model.initialize()
if model.metadata_encoder is None and "swa_model" in state:
    # the average of its last weights, which is what KataGo publishes to play with
    weights = {k.removeprefix("module."): v for k, v in state["swa_model"].items() if k != "n_averaged"}
else:
    weights = lm.load_model_state_dict(state)
model.load_state_dict(weights)
model.eval()


class Human(torch.nn.Module):
    def __init__(self, m):
        super().__init__()
        self.m = m

    def forward(self, spatial, glob, meta):
        if self.m.metadata_encoder is None:
            # added as nothing, or the exporter would leave the input out
            out = self.m.postprocess_output(self.m(spatial, glob))[0]
            return out[0][:, 0, :], out[1], out[10] + 0 * meta.sum(), out[4].flatten(1)
        out = self.m.postprocess_output(self.m(spatial, glob, meta))[0]
        return out[0][:, 0, :], out[1], out[10], out[4].flatten(1)


spatial = torch.zeros(1, 22, 19, 19)
spatial[:, 0] = 1
glob = torch.zeros(1, 19)
meta = torch.zeros(1, 192)
with torch.no_grad():
    torch.onnx.export(Human(model), (spatial, glob, meta), sys.argv[3], input_names=["spatial", "global", "meta"],
                      output_names=["policy", "value", "lead", "ownership"], opset_version=17, dynamo=False,
                      dynamic_axes={"spatial": {2: "rows", 3: "columns"}, "policy": {1: "moves"}, "ownership": {1: "points"}})
print("written", sys.argv[3])
