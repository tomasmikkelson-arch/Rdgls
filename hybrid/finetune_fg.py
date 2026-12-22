"""Донавчання FunctionGemma 270M на вибір теми й слотів (етап 2h). Дані: train.jsonl і запитання публічного каталогу. Контрольна вибірка сюди не потрапляє.
python hybrid/finetune_fg.py <тека з GGUF> <файл.gguf> train.jsonl catalog.json <куди> [хвилин]"""
import json, os, random, sys, time, numpy as np, torch
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fgemma as F
from transformers import AutoModelForCausalLM
import llama_cpp
D, G, TR, CAT, OUT = sys.argv[1:6]; LIMIT = float(sys.argv[6]) * 60 if len(sys.argv) > 6 else 2400; random.seed(7); torch.manual_seed(7); torch.set_num_threads(int(os.environ.get('THREADS', 3)))
voc = llama_cpp.Llama(os.path.join(D, G), vocab_only=True, verbose=False); tok = lambda t: voc.tokenize(t.encode(), add_bos=False, special=True); PRE = tok(F.SHORT)
cat = json.load(open(CAT))['topics']; title = {t['id']: t['t'] for t in cat}; E = F.E
OLD = json.load(open(sys.argv[7])) if len(sys.argv) > 7 else []  # безпека зі старих публічних тестів
def segs(fn, a):
    """ті самі межі токенів, що й під час обмеженого декодування; True: рахувати втрату"""
    S = [('<start_function_call>call:', 0)]
    if fn == 'show_topic':
        S.append((fn + '{', 1))
        for i, k in enumerate(['aspect', 'follow', 'intent', 'topic']): S += [((',' if i else '') + k + ':' + E, 0), (a[k][0] + E, a[k][1])]
    elif fn == 'safety_help': S += [(fn + '{', 1), ('state:' + E, 0), (a['state'][0] + E, 1)]
    else: S.append((fn + '{', 1))
    return S
def ex(u, cands, target, prev, fn, a):
    ids = PRE + tok(F.user(u, [(c, title[c]) for c in cands], target, prev)); lab = [-100] * len(ids)
    for t, on in segs(fn, a): k = tok(t); ids = ids + k; lab += k if on else [-100] * len(k)
    return ids, lab
def topicEx(u, cands, good, target, prev, slots):
    c = cands[:8]; random.shuffle(c); g = [i for i, x in enumerate(c) if x in good]
    if not g: return ex(u, c, target, prev, 'no_topic', {})
    return ex(u, c, target, prev, 'show_topic', {**slots, 'topic': (F.LET[g[0]], 1)})
data = []; name = lambda t: t[2:] if t.startswith('s:') else title.get(t, '').split(',')[0]
def fam(i): return i.split('-')[0]
near = {t['id']: [x['id'] for x in cat if x['id'] != t['id'] and fam(x['id']) == fam(t['id'])] for t in cat}; every = [t['id'] for t in cat]
def distract(i, n): L = random.sample(near[i], min(len(near[i]), n * 2 // 3)); return L + random.sample([x for x in every if x != i and x not in L], n - len(L))
for r in map(json.loads, open(TR)):
    p = r['ctx'][-1] if r['ctx'] else {}; tg, pv = name(p.get('target') or ''), p.get('u', ''); cs = [c for c in r['cands'] if c in title]
    for _ in range(3):
        if r['safety'] in ('active', 'ambiguous', 'closed') and r['intent'] == 'safety': data.append(ex(r['u'], cs, tg, pv, 'safety_help', {'state': (r['safety'], 1)}))
        elif r['intent'] == 'chat': data.append(ex(r['u'], cs, tg, pv, 'small_talk', {}))
        else: data.append(topicEx(r['u'], list(cs), r['topics'], tg, pv, {'aspect': (r['aspect'] if r['aspect'] in F.ASPECTS else 'other', 1), 'follow': ('yes' if r['follow'] else 'no', 1), 'intent': (r['intent'] if r['intent'] in F.INTENTS else 'other', 1)}))
for o in OLD:
    if o['safety'] == 'active': data.append(ex(o['u'], random.sample(every, 8), '', o['prev'], 'safety_help', {'state': ('active', 0)}))
for t in cat:
    for q in t['q']:
        miss = random.random() < .15; c = distract(t['id'], 8 if miss else 7) + ([] if miss else [t['id']]); data.append(topicEx(q, c, [t['id']], '', '', {'aspect': ('other', 0), 'follow': ('no', 0), 'intent': ('other', 0)}))
random.shuffle(data); print('опис функцій, токенів', len(PRE), 'прикладів', len(data), 'середня довжина', round(np.mean([len(i) for i, _ in data])), flush=True)
m = AutoModelForCausalLM.from_pretrained(D, gguf_file=G, dtype=torch.float32); m.model.embed_tokens.weight.requires_grad_(False); P = [p for p in m.parameters() if p.requires_grad]
save = lambda: (os.makedirs(OUT, exist_ok=True), torch.save({n: p.detach().to(torch.bfloat16) for n, p in m.state_dict().items()}, os.path.join(OUT, 'state.pt')))
B, EP = 4, int(os.environ.get('EPOCHS', 2)); steps = len(data) * EP // B; opt = torch.optim.AdamW(P, lr=4e-5, weight_decay=.01); t0 = time.time(); k = 0; run = []; done = False
for ep in range(EP):
    order = sorted(range(len(data)), key=lambda i: len(data[i][0]) + random.random() * 60); BT = [order[i:i + B] for i in range(0, len(order), B)]; random.shuffle(BT)
    for b in BT:
        n = max(len(data[i][0]) for i in b); x = torch.zeros(len(b), n, dtype=torch.long); y = torch.full((len(b), n), -100); at = torch.zeros(len(b), n, dtype=torch.long)
        for j, i in enumerate(b): L = len(data[i][0]); x[j, :L] = torch.tensor(data[i][0]); y[j, :L] = torch.tensor(data[i][1]); at[j, :L] = 1
        el = time.time() - t0; prog = max(k / steps, el / LIMIT); lr = 4e-5 * min(1, (k + 1) / 20) * max(.05, 1 - prog)
        for g in opt.param_groups: g['lr'] = lr
        with torch.autocast('cpu', dtype=torch.bfloat16): h = m.model(input_ids=x, attention_mask=at).last_hidden_state[:, :-1]; yy = y[:, 1:]; s = yy != -100; lg = m.lm_head(h[s])
        loss = torch.nn.functional.cross_entropy(lg.float(), yy[s]); loss.backward(); torch.nn.utils.clip_grad_norm_(P, 1.0); opt.step(); opt.zero_grad(set_to_none=True); run.append(loss.item()); k += 1
        if k % 20 == 0: print(f'крок {k}/{steps} втрата {np.mean(run[-20:]):.3f} {(time.time() - t0) / 60:.1f} хв', flush=True)
        if k % 200 == 0: save()
        if time.time() - t0 > LIMIT: done = True; break
    if done: break
save(); print('збережено, кроків', k, 'хв', round((time.time() - t0) / 60, 1), flush=True)
