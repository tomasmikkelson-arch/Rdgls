"""Складає робочу модель переформулювача: Qwen3-0.6B (ваги з вихідного сховища) + приватний адаптер → GGUF. Результат відтворюваний: та сама база й той самий адаптер дають той самий файл.
python hybrid/merge_rw.py <вихідний bf16.gguf> <тека HF> <adapter.safetensors> <куди без суфікса> [q8_0|q4_k_m]"""
import os, shutil, sys, numpy as np, torch, gguf, llama_cpp; from safetensors.torch import load_file; from safetensors import safe_open
SRC, HF, AD, OUT = sys.argv[1:5]; T = sys.argv[5] if len(sys.argv) > 5 else 'q8_0'; W = load_file(os.path.join(HF, 'model.safetensors')); A = load_file(AD); k = float(safe_open(AD, 'pt').metadata()['scale'])
M = {'attn_q': 'self_attn.q_proj', 'attn_k': 'self_attn.k_proj', 'attn_v': 'self_attn.v_proj', 'attn_output': 'self_attn.o_proj', 'ffn_gate': 'mlp.gate_proj', 'ffn_up': 'mlp.up_proj', 'ffn_down': 'mlp.down_proj'}
big = OUT + '-bf16.gguf'; shutil.copyfile(SRC, big); r = gguf.GGUFReader(SRC); f = np.memmap(big, dtype=np.uint8, mode='r+'); same = n = 0
for t in r.tensors:
    p = t.name.split('.')
    if p[0] != 'blk' or p[2] not in M: continue
    h = f'model.layers.{p[1]}.{M[p[2]]}'; w = W[h + '.weight'].to(torch.float32); b = lambda x: x.to(torch.bfloat16).contiguous().view(torch.uint8).numpy().reshape(-1); assert t.tensor_type == gguf.GGMLQuantizationType.BF16, t.name
    o = t.data_offset; same += bool((f[o:o + t.n_bytes] == b(w)).all()); n += 1; f[o:o + t.n_bytes] = b(w + k * (A[h + '.B'].to(torch.float32) @ A[h + '.A'].to(torch.float32)))
f.flush(); assert same == n, 'GGUF і тека HF це різні ваги'; print('шарів змінено', n)
q = llama_cpp.llama_model_quantize_default_params(); q.ftype = {'q8_0': llama_cpp.LLAMA_FTYPE_MOSTLY_Q8_0, 'q4_k_m': llama_cpp.LLAMA_FTYPE_MOSTLY_Q4_K_M}[T]; q.nthread = 4; o = f'{OUT}-{T}.gguf'
print('код', llama_cpp.llama_model_quantize(big.encode(), o.encode(), q), os.path.getsize(o)); os.remove(big)
