"""Донавчання cross-encoder на парах «репліка, одиниця знання» (етап 2h.1, лише процесор).
python hybrid/finetune_rr.py <моделі> --train a.jsonl[,b] --out <тека> [--epochs 2] [--threads 3] [--cat 700]
Кожні 150 кроків стан пишеться в <тека>.ckpt; повторний запуск продовжує з нього
Рядок навчання: { q: структурований запит, gold: [одиниці] }. Негативні приклади дає сам пошук: це саме ті кандидати, з яких модель обиратиме. Вектори слів заморожено."""
import sys, time, random, os, json; os.environ['TOKENIZERS_PARALLELISM'] = 'false'; from recall import *; from rerank import query, doc; import torch; from transformers import AutoModelForSequenceClassification
def main():
    M = sys.argv[1]; torch.set_num_threads(int(opt('--threads', 3))); random.seed(7); torch.manual_seed(7); s = Search(E5(join(M, 'multilingual-e5-small'), 2), join(M, 'index/units.jsonl'), join(M, 'index')); X = []
    for r in rd(opt('--train')):
        g = {topic(x) for x in r['gold']}
        if g: X.append((query(r['q']), r['q'], g, set(r['gold'])))
    C = [(q, {'text': q, 'targets': []}, {u['id']}, {u['id']}) for u in s.U if u['kind'] == 'topic' for q in u['alias']]; random.shuffle(C); X += C[:int(opt('--cat', 300))]; D = []
    for q, r, g, ge in X:
        L = [x[0] for x in s.rank(r, n=24)]; pos = [u for u in ge if u in s.at] or [u for u in g if u in s.at]; neg = [u for u in L if topic(u) not in g]
        if pos and neg: D.append((q, pos, neg))
    print('прикладів', len(D), flush=True); from tokenizers import Tokenizer; T = Tokenizer.from_file(join(M, 'mmarco/tokenizer.json')); T.enable_truncation(128, strategy='only_second'); T.no_padding()
    net = AutoModelForSequenceClassification.from_pretrained(join(M, 'mmarco')); net.train()
    for m in [net.base_model.embeddings, *net.base_model.encoder.layer[:int(opt('--freeze', 4))]]:
        for p in m.parameters(): p.requires_grad = False
    E = int(opt('--epochs', 2)); P = [p for p in net.parameters() if p.requires_grad]; o = torch.optim.AdamW(P, lr=3e-5, weight_decay=.01); N = E * len(D) // 4; t0 = time.time(); step = 0; ls = 0; CK = opt('--out') + '.ckpt'; skip = 0
    if os.path.exists(CK): c = torch.load(CK, weights_only=False); net.load_state_dict(c['net']); o.load_state_dict(c['opt']); skip = c['step']; ls = c['ls']; print('продовжую з кроку', skip, flush=True)
    for e in range(E):
        random.shuffle(D)
        for i in range(0, len(D) - 3, 4):
            B = []
            for q, pos, neg in D[i:i + 4]: n = neg[:6] if random.random() < .5 else random.sample(neg[:20], min(6, len(neg[:20]))); n = (n + random.choices(s.ids[:800], k=6))[:5]; B += [(q, doc(s.U[s.at[u]])) for u in [random.choice(pos)] + n]
            if step < skip: step += 1; continue # ті самі випадкові вибори, без обчислень
            e_ = T.encode_batch(B); m = max(len(x.ids) for x in e_); ids = torch.ones(len(B), m, dtype=torch.long); a = torch.zeros(len(B), m, dtype=torch.long)
            for k, x in enumerate(e_): ids[k, :len(x.ids)] = torch.tensor(x.ids); a[k, :len(x.ids)] = 1
            for gparam in o.param_groups: gparam['lr'] = 3e-5 * min(1, (step + 1) / 40) * max(.05, 1 - step / N)
            z = net(input_ids=ids, attention_mask=a).logits.view(4, 6); l = torch.nn.functional.cross_entropy(z, torch.zeros(4, dtype=torch.long)); l.backward(); torch.nn.utils.clip_grad_norm_(P, 1.0); o.step(); o.zero_grad(); step += 1; ls = .95 * ls + .05 * l.item() if step > 1 else l.item()
            if step % 25 == 0: print(f'крок {step}/{N} втрата {ls:.3f} {(time.time() - t0) / 60:.1f} хв', flush=True)
            if step % 150 == 0: torch.save({'net': net.state_dict(), 'opt': o.state_dict(), 'step': step, 'ls': ls}, CK + '.part'); os.replace(CK + '.part', CK)
    d = opt('--out'); os.makedirs(d, exist_ok=True); net.eval(); ex = (torch.ones(2, 16, dtype=torch.long), torch.ones(2, 16, dtype=torch.long)); f = join(d, 'onnx_model_O2.onnx')
    class W(torch.nn.Module):
        def __init__(s): super().__init__(); s.m = net
        def forward(s, i, a): return s.m(input_ids=i, attention_mask=a).logits
    torch.onnx.export(W(), ex, f, input_names=['input_ids', 'attention_mask'], output_names=['logits'], dynamic_axes={'input_ids': {0: 'b', 1: 'n'}, 'attention_mask': {0: 'b', 1: 'n'}, 'logits': {0: 'b'}}, opset_version=17, dynamo=False)
    from onnxruntime.quantization import quantize_dynamic, QuantType; quantize_dynamic(f, join(d, 'onnx_model_qint8_avx512_vnni.onnx'), weight_type=QuantType.QInt8, per_channel=True); import shutil; shutil.copy(join(M, 'mmarco/tokenizer.json'), d); print('збережено', d, flush=True)
if __name__ == '__main__': main()
