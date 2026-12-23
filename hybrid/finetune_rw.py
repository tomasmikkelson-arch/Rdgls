"""Донавчання переформулювача (етап 2h.5): адаптер LoRA до Qwen3-0.6B. Дані приватні й сюди не входять.
python hybrid/finetune_rw.py <тека моделі HF> <data.jsonl> <куди> [хвилин]
data.jsonl: {turns:[{n,u,a}], text, out:{action,question,from}}, a це назва картки, яку справді показав бот (може бути хибною)."""
import json, os, random, sys, time, torch
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rewrite import prompt, line
from transformers import AutoModelForCausalLM, AutoTokenizer
D, TR, OUT = sys.argv[1:4]; LIM = float(sys.argv[4]) * 60 if len(sys.argv) > 4 else 3600; random.seed(5); torch.manual_seed(5); torch.set_num_threads(int(os.environ.get('THREADS', 4)))
tk = AutoTokenizer.from_pretrained(D); R = [json.loads(l) for l in open(TR) if l.strip()]; EP = int(os.environ.get('EPOCHS', 3)); B = 8; LR = 3e-4
def rough(s): # недбалий набір: без великих літер і розділових знаків
    r = random.random(); return s.lower() if r < .12 else s.lower().replace('?', '').replace(',', '') if r < .25 else s
def ex(x, aug):
    T = [dict(t) for t in x['turns']]
    if aug:
        drop = random.random() < .3
        for t in T: t['u'] = rough(t['u']); t['a'] = '' if drop or random.random() < .1 else t['a']
    p = tk(prompt(T, rough(x['text']) if aug else x['text']), add_special_tokens=False)['input_ids']; o = tk(line(x['out']) + '<|im_end|>', add_special_tokens=False)['input_ids']; return (p + o)[-640:], len(o)
class LoRA(torch.nn.Module): # власний легкий шар: обчислення у bf16, навчаються лише A і B. Готова бібліотека на процесорі займала вдвічі більше пам'яті
    def __init__(s, l, r=16, a=32): super().__init__(); s.l = l; s.A = torch.nn.Parameter(torch.randn(r, l.in_features) / l.in_features ** .5); s.B = torch.nn.Parameter(torch.zeros(l.out_features, r)); s.k = a / r
    def forward(s, x): return s.l(x) + torch.nn.functional.linear(torch.nn.functional.linear(x, s.A.to(x.dtype)), s.B.to(x.dtype)) * s.k
m = AutoModelForCausalLM.from_pretrained(D, dtype=torch.bfloat16); [p.requires_grad_(False) for p in m.parameters()]; LR_ = {}
for i, l in enumerate(m.model.layers):
    for q, ns in ((l.self_attn, ('q_proj', 'k_proj', 'v_proj', 'o_proj')), (l.mlp, ('gate_proj', 'up_proj', 'down_proj'))):
        for n in ns: z = LoRA(getattr(q, n)); setattr(q, n, z); LR_[f"model.layers.{i}.{'mlp' if q is l.mlp else 'self_attn'}.{n}"] = z
P = [x for z in LR_.values() for x in (z.A, z.B)]
def save(): os.makedirs(OUT, exist_ok=True); from safetensors.torch import save_file; save_file({f'{k}.{w}': getattr(z, w).detach().to(torch.float16).contiguous() for k, z in LR_.items() for w in 'AB'}, os.path.join(OUT, 'adapter.safetensors'), {'scale': '2', 'base': 'Qwen/Qwen3-0.6B'})
print('прикладів', len(R), 'параметрів LoRA', sum(p.numel() for p in P), flush=True); steps = len(R) * EP // B; opt = torch.optim.AdamW(P, lr=LR, weight_decay=.01); t0 = time.time(); k = 0; run = []
for ep in range(EP):
    X = [ex(x, ep > 0 or random.random() < .5) for x in R]; o = sorted(range(len(X)), key=lambda i: len(X[i][0]) + random.random() * 50); BT = [o[i:i + B] for i in range(0, len(o), B)]; random.shuffle(BT)
    for b in BT:
        n = max(len(X[i][0]) for i in b); x = torch.zeros(len(b), n, dtype=torch.long); y = torch.full((len(b), n), -100); at = torch.zeros(len(b), n, dtype=torch.long)
        for j, i in enumerate(b): L, c = len(X[i][0]), X[i][1]; v = torch.tensor(X[i][0]); x[j, :L] = v; y[j, L - c:L] = v[L - c:]; at[j, :L] = 1
        pr = max(k / steps, (time.time() - t0) / LIM); [g.__setitem__('lr', LR * min(1, (k + 1) / 15) * max(.03, 1 - pr)) for g in opt.param_groups]
        h = m.model(input_ids=x, attention_mask=at).last_hidden_state[:, :-1]; yy = y[:, 1:]; s = yy != -100; lg = m.lm_head(h[s])
        loss = torch.nn.functional.cross_entropy(lg.float(), yy[s]); loss.backward(); torch.nn.utils.clip_grad_norm_(P, 1.0); opt.step(); opt.zero_grad(set_to_none=True); run.append(loss.item()); k += 1
        if k % 10 == 0: print(f'крок {k}/{steps} втрата {sum(run[-10:]) / 10:.3f} {(time.time() - t0) / 60:.1f} хв', flush=True)
        if time.time() - t0 > LIM: break
    save(); print('епоха', ep + 1, 'збережено', flush=True)
    if time.time() - t0 > LIM: break
