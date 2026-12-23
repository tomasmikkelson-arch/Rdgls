"""Відновлює ваги PyTorch з ONNX fp32, щоб донавчати модель далі: python hybrid/onnx2pt.py <моделі> <тека з onnx_model.onnx> <куди>.
Назви шарів беруться з вихідної моделі, результат перевіряється: вектори ONNX і PyTorch мають збігтися."""
import sys, os, shutil, numpy as np, onnx, torch, onnxruntime as ort; from onnx import numpy_helper; from os.path import join; from safetensors.torch import save_file; from transformers import AutoModel; from tokenizers import Tokenizer
M, S, O = sys.argv[1:4]; net = AutoModel.from_pretrained(join(M, 'e5-pt')).eval(); sd = net.state_dict(); g = onnx.load(join(S, 'onnx_model.onnx')).graph; I = {i.name: numpy_helper.to_array(i) for i in g.initializer}; new = {}; left = []
# експорт перейменовує матриці лінійних шарів на onnx::MatMul_N і транспонує, але назва вузла лишається шляхом шару
node = {'.'.join(n.name.split('/')[2:-1]) + '.weight': n.input[1] for n in g.node if n.op_type == 'MatMul' and n.input[1] in I}
for k, v in sd.items():
    a = I.get('m.' + k)
    if a is None and k in node: a = I[node[k]].T
    if a is None: left.append(k); new[k] = v; continue
    assert a.shape == tuple(v.shape), k; new[k] = torch.tensor(np.ascontiguousarray(a)).to(v.dtype)
assert all(k.startswith('pooler.') or 'position_ids' in k for k in left), left
print('перенесено', len(sd) - len(left), 'з', len(sd), 'лишилися вихідні', left); net.load_state_dict(new); T = Tokenizer.from_file(join(M, 'multilingual-e5-small/onnx_tokenizer.json')); s = ort.InferenceSession(join(S, 'onnx_model.onnx'), providers=['CPUExecutionProvider']); worst = 0
for t in ['query: хто очолює ІМІ', 'query: как подать заявление в полицию', 'passage: Media freedom barometer 2024, monthly report of the institute']:
    i = np.array([T.encode(t).ids]); a = np.ones_like(i); x = s.run(None, {'input_ids': i, 'attention_mask': a})[0]; y = net(input_ids=torch.tensor(i), attention_mask=torch.tensor(a)).last_hidden_state.detach().numpy(); worst = max(worst, float(abs(x - y).max()))
print('найбільша різниця', worst); assert worst < 1e-3, 'вектори не збігаються'
os.makedirs(O, exist_ok=True); save_file({k: v.contiguous().clone() for k, v in new.items()}, join(O, 'model.safetensors'), {'format': 'pt'}); shutil.copy(join(M, 'e5-pt/config.json'), O); print('збережено', O)
