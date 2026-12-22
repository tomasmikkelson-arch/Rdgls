"""Записує донавчені ваги назад у GGUF: копія вихідного bf16-файлу, у якій замінено лише дані тензорів, далі q8_0.
python hybrid/export_gguf.py <вихідний bf16.gguf> <state.pt | -> <куди без суфікса>    («-»: перевірка, ваги беремо з самого GGUF крізь transformers)"""
import os, shutil, sys, numpy as np, torch, gguf, llama_cpp
SRC, ST, OUT = sys.argv[1:4]
if ST == '-':
    from transformers import AutoModelForCausalLM
    W = AutoModelForCausalLM.from_pretrained(os.path.dirname(os.path.abspath(SRC)), gguf_file=os.path.basename(SRC), dtype=torch.float32).state_dict()
else: W = torch.load(ST, map_location='cpu', weights_only=True)
M = {'attn_q': 'self_attn.q_proj', 'attn_k': 'self_attn.k_proj', 'attn_v': 'self_attn.v_proj', 'attn_output': 'self_attn.o_proj', 'attn_q_norm': 'self_attn.q_norm', 'attn_k_norm': 'self_attn.k_norm', 'ffn_gate': 'mlp.gate_proj', 'ffn_up': 'mlp.up_proj', 'ffn_down': 'mlp.down_proj', 'attn_norm': 'input_layernorm', 'post_attention_norm': 'post_attention_layernorm', 'ffn_norm': 'pre_feedforward_layernorm', 'post_ffw_norm': 'post_feedforward_layernorm'}
def hf(n):
    if n == 'token_embd.weight': return 'model.embed_tokens.weight'
    if n == 'output_norm.weight': return 'model.norm.weight'
    if n == 'output.weight': return 'lm_head.weight'
    _, i, k, w = n.split('.'); return f'model.layers.{i}.{M[k]}.{w}'
big = OUT + '-bf16.gguf'; shutil.copyfile(SRC, big); r = gguf.GGUFReader(SRC); f = np.memmap(big, dtype=np.uint8, mode='r+'); same = n = 0
for t in r.tensors:
    x = W[hf(t.name)].to(torch.float32)
    if 'norm.weight' in t.name: x = x + 1  # GGUF для Gemma зберігає норми як 1+w
    if t.tensor_type == gguf.GGMLQuantizationType.BF16: b = x.to(torch.bfloat16).contiguous().view(torch.uint8).numpy().reshape(-1)
    elif t.tensor_type == gguf.GGMLQuantizationType.F32: b = x.contiguous().numpy().view(np.uint8).reshape(-1)
    else: raise SystemExit('тип ' + str(t.tensor_type))
    assert len(b) == t.n_bytes, t.name; o = t.data_offset; same += bool((f[o:o + t.n_bytes] == b).all()); n += 1; f[o:o + t.n_bytes] = b
f.flush(); print('тензорів', n, 'незмінних', same)
p = llama_cpp.llama_model_quantize_default_params(); p.ftype = llama_cpp.LLAMA_FTYPE_MOSTLY_Q8_0; p.nthread = 2
print('q8_0 код', llama_cpp.llama_model_quantize(big.encode(), (OUT + '-q8_0.gguf').encode(), p)); print([(x, os.path.getsize(OUT + x)) for x in ('-bf16.gguf', '-q8_0.gguf')])
