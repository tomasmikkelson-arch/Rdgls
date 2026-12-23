"""Донавчання переформулювача (етап 2h.5): адаптер LoRA до Qwen3-0.6B. Дані приватні й сюди не входять.
python hybrid/finetune_rw.py <тека моделі HF> <data.jsonl> <куди> [хвилин]
data.jsonl: {turns:[{n,u,a}], text, out:{action,question,from}}, a це назва картки, яку справді показав бот (може бути хибною)."""
import json, os, random, sys, time, torch
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rewrite import prompt, line
from transformers import AutoModelForCausalLM, AutoTokenizer; from peft import LoraConfig, get_peft_model
D, TR, OUT = sys.argv[1:4]; LIM = float(sys.argv[4]) * 60 if len(sys.argv) > 4 else 3600; random.seed(5); torch.manual_seed(5); torch.set_num_threads(int(os.environ.get('THREADS', 4)))
tk = AutoTokenizer.from_pretrained(D); R = [json.loads(l) for l in open(TR) if l.strip()]; EP = int(os.environ.get('EPOCHS', 3)); B = 8; LR = 2e-4
def rough(s): # недбалий набір: без великих літер і розділових знаків
    r = random.random(); return s.lower() if r < .12 else s.lower().replace('?', '').replace(',', '') if r < .25 else s
def ex(x, aug):
    T = [dict(t) for t in x['turns']]
    if aug:
        drop = random.random() < .3
        for t in T: t['u'] = rough(t['u']); t['a'] = '' if drop or random.random() < .1 else t['a']
    p = tk(prompt(T, rough(x['text']) if aug else x['text']), add_special_tokens=False)['input_ids']; o = tk(line(x['out']) + '<|im_end|>', add_special_tokens=False)['input_ids']; return (p + o)[-640:], len(o)
m = AutoModelForCausalLM.from_pretrained(D, dtype=torch.bfloat16); m = get_peft_model(m, LoraConfig(r=16, lora_alpha=32, lora_dropout=.05, target_modules=['q_proj', 'k_proj', 'v_proj', 'o_proj', 'gate_proj', 'up_proj', 'down_proj'], task_type='CAUSAL_LM'))
P = [p for p in m.parameters() if p.requires_grad]
for p in P: p.data = p.data.float()
print('прикладів', len(R), 'параметрів LoRA', sum(p.numel() for p in P), flush=True); steps = len(R) * EP // B; opt = torch.optim.AdamW(P, lr=LR, weight_decay=.01); t0 = time.time(); k = 0; run = []
for ep in range(EP):
    X = [ex(x, ep > 0 or random.random() < .5) for x in R]; o = sorted(range(len(X)), key=lambda i: len(X[i][0]) + random.random() * 50); BT = [o[i:i + B] for i in range(0, len(o), B)]; random.shuffle(BT)
    for b in BT:
        n = max(len(X[i][0]) for i in b); x = torch.zeros(len(b), n, dtype=torch.long); y = torch.full((len(b), n), -100); at = torch.zeros(len(b), n, dtype=torch.long)
        for j, i in enumerate(b): L, c = len(X[i][0]), X[i][1]; v = torch.tensor(X[i][0]); x[j, :L] = v; y[j, L - c:L] = v[L - c:]; at[j, :L] = 1
        pr = max(k / steps, (time.time() - t0) / LIM); [g.__setitem__('lr', LR * min(1, (k + 1) / 15) * max(.03, 1 - pr)) for g in opt.param_groups]
        with torch.autocast('cpu', dtype=torch.bfloat16): h = m.base_model.model.model(input_ids=x, attention_mask=at).last_hidden_state[:, :-1]; yy = y[:, 1:]; s = yy != -100; lg = m.base_model.model.lm_head(h[s])
        loss = torch.nn.functional.cross_entropy(lg.float(), yy[s]); loss.backward(); torch.nn.utils.clip_grad_norm_(P, 1.0); opt.step(); opt.zero_grad(set_to_none=True); run.append(loss.item()); k += 1
        if k % 10 == 0: print(f'крок {k}/{steps} втрата {sum(run[-10:]) / 10:.3f} {(time.time() - t0) / 60:.1f} хв', flush=True)
        if time.time() - t0 > LIM: break
    m.save_pretrained(OUT); print('епоха', ep + 1, 'збережено', flush=True)
    if time.time() - t0 > LIM: break
