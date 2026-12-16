"""Write KataGo's human-like network (b18c384nbt-humanv0) as ONNX for the browser.

python tools/goai/export.py KATAGO/python b18c384nbt-humanv0.ckpt human.onnx
KATAGO is a clone of https://github.com/lightvector/KataGo; the checkpoint is from
https://github.com/lightvector/KataGo/releases (models_extra). Then quantise it with tools/goai/quantize.py.

Inputs: spatial [1, 22, 19, 19], global [1, 19], meta [1, 192], as src/engine/kata.ts makes them.
Outputs: policy [1, 362] (the last is the pass), value [1, 3] (win, loss, no result), lead [1],
ownership [1, 361] before tanh, all for the side to move.
"""
import sys

import torch

sys.path.insert(0, sys.argv[1])
from katago.train.load_model import load_model  # noqa: E402

model, _, _ = load_model(sys.argv[2], use_swa=False, device="cpu", pos_len=19, verbose=False)
model.eval()


class Human(torch.nn.Module):
    def __init__(self, m):
        super().__init__()
        self.m = m

    def forward(self, spatial, glob, meta):
        out = self.m.postprocess_output(self.m(spatial, glob, meta))[0]
        return out[0][:, 0, :], out[1], out[10], out[4].reshape(-1, 361)


spatial = torch.zeros(1, 22, 19, 19)
spatial[:, 0] = 1
glob = torch.zeros(1, 19)
meta = torch.zeros(1, 192)
with torch.no_grad():
    torch.onnx.export(Human(model), (spatial, glob, meta), sys.argv[3], input_names=["spatial", "global", "meta"],
                      output_names=["policy", "value", "lead", "ownership"], opset_version=17, dynamo=False)
print("written", sys.argv[3])
