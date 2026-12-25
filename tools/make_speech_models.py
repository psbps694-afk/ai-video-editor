"""Puts Hindi-trained Whisper-base weights into the word-timing ONNX export of Whisper-base, then shrinks them to 8 bit.
usage: make_speech_models.py base.safetensors tuned.safetensors ts_dir out_dir
  base  = openai/whisper-base (Apache-2.0)            ts_dir = onnx-community/whisper-base_timestamped, float .onnx files
  tuned = Oriserve/Whisper-Hindi2Hinglish-Swift (Apache-2.0)  or  collabora/whisper-base-hindi (CC-BY-4.0)"""
import sys, os, numpy as np, onnx
from onnx import numpy_helper as nh
from safetensors.torch import load_file
from onnxruntime.quantization import quantize_dynamic, QuantType
base, tuned, ts, out = sys.argv[1:5]; os.makedirs(out, exist_ok=True)
B = {k: v.float().numpy() for k, v in load_file(base).items()}; F = {k: v.float().numpy() for k, v in load_file(tuned).items()}
F = {(k if k in B else 'model.' + k): v for k, v in F.items()}
sig = lambda a: (a.shape, a.ravel()[:: max(1, a.size // 64)][:64].round(5).tobytes())
idx = {}
for k, v in B.items():
    idx.setdefault(sig(v), (k, 0))
    if v.ndim == 2: idx.setdefault(sig(v.T), (k, 1))
def graphs(g):
    yield g
    for n in g.node:
        for a in n.attribute:
            if a.HasField('g'): yield from graphs(a.g)
for f in ('encoder_model', 'decoder_model_merged'):
    m = onnx.load(f'{ts}/{f}.onnx'); used = set(); miss = []
    for g in graphs(m.graph):
        for t in g.initializer:
            if t.data_type != 1 or np.prod(t.dims) < 200: continue
            a = nh.to_array(t); hit = idx.get(sig(a))
            if not hit: miss.append((t.name, tuple(t.dims))); continue
            k, tr = hit; assert np.allclose(B[k].T if tr else B[k], a, atol=1e-4), k
            n = F[k].T if tr else F[k]; assert n.shape == a.shape, (k, n.shape, a.shape); t.CopyFrom(nh.from_array(np.ascontiguousarray(n).astype(np.float32), t.name)); used.add(k)
    print(f, 'swapped', len(used), 'unmatched', miss[:8]); p = f'/tmp/{f}.onnx'; onnx.save(m, p); ops = {n.op_type for g in graphs(m.graph) for n in g.node}
    quantize_dynamic(p, f'{out}/{f}_quantized.onnx', weight_type=QuantType.QUInt8, op_types_to_quantize=[o for o in ('MatMul', 'Gather', 'Attention', 'EmbedLayerNormalization') if o in ops], extra_options={'EnableSubgraph': True}); print(os.path.getsize(f'{out}/{f}_quantized.onnx') / 1e6, 'MB')
# the word table is stored once as 8 bit and shared with the last layer (saves about 100 MB)
p = f'{out}/decoder_model_merged_quantized.onnx'; m = onnx.load(p); top = m.graph; N = onnx.helper.make_node
name, W = next((t.name, nh.to_array(t)) for g in graphs(top) for t in g.initializer if t.data_type == 1 and tuple(t.dims) == (51865, 512)); eq, es, ez = name + '_quantized', name + '_scale', name + '_zero_point'; assert any(t.name == eq for t in top.initializer)
for gi, g in enumerate(graphs(top)):
    nodes = []; turned = set()
    for n in g.node:
        o = n.output[0] if n.output else ''
        if n.op_type == 'Gather' and n.input[0] == name:
            n.input[0] = eq; n.output[0] = o + '_u8'; nodes += [n, N('DequantizeLinear', [o + '_u8', es, ez], [o])]
        elif n.op_type == 'Transpose' and n.input[0] == name: n.input[0] = eq; turned.add(o); nodes.append(n)
        elif n.op_type == 'MatMul' and n.input[1] in turned:
            k = f'last{gi}_'; nodes += [N('DynamicQuantizeLinear', [n.input[0]], [k + 'x', k + 's', k + 'z']), N('MatMulInteger', [k + 'x', n.input[1], k + 'z', ez], [k + 'i']), N('Cast', [k + 'i'], [k + 'f'], to=1), N('Mul', [k + 's', es], [k + 'm']), N('Mul', [k + 'f', k + 'm'], [o])]
        else: assert name not in n.input, n.op_type; nodes.append(n)
    del g.node[:]; g.node.extend(nodes); keep = [onnx.TensorProto.FromString(t.SerializeToString()) for t in g.initializer if t.name != name]; del g.initializer[:]; g.initializer.extend(keep)
# both halves of the decoder hold the same tables: keep one copy
import hashlib; one = {}
for g in list(graphs(top))[1:]:
    ren = {}; keep = []
    for t in g.initializer:
        if len(t.raw_data) < 1000: keep.append(onnx.TensorProto.FromString(t.SerializeToString())); continue
        h = hashlib.sha1(t.raw_data + str((t.data_type, tuple(t.dims))).encode()).hexdigest()
        if h not in one: q = onnx.TensorProto.FromString(t.SerializeToString()); q.name = 'w_' + h[:12]; one[h] = q
        ren[t.name] = one[h].name
    del g.initializer[:]; g.initializer.extend(keep)
    for n in g.node:
        for i, x in enumerate(n.input):
            if x in ren: n.input[i] = ren[x]
for g in graphs(top): del g.value_info[:]
top.initializer.extend(one.values())
use = {x for g in graphs(top) for n in g.node for x in n.input} | {o.name for g in graphs(top) for o in g.output}; keep = [onnx.TensorProto.FromString(t.SerializeToString()) for t in top.initializer if t.name in use]; del top.initializer[:]; top.initializer.extend(keep)
for t in sorted(top.initializer, key=lambda t: -t.ByteSize())[:4]: print(t.name, t.data_type, tuple(t.dims), t.ByteSize() // 1000)
onnx.save(m, p); print('final', os.path.getsize(p) / 1e6, 'MB')
