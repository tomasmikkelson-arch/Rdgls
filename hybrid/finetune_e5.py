"""Донавчання E5 Small на парах «репліка, одиниця знання» (етап 2h.1, лише процесор). Негативні приклади: решта пакета й найсхожіші чужі одиниці.
python hybrid/finetune_e5.py <моделі> --train pairs.jsonl --out <тека> [--epochs 2] [--threads 2]"""
import sys, os, time, random, shutil; os.environ['TOKENIZERS_PARALLELISM'] = 'false'; from recall import *; import torch; from transformers import AutoModel; from tokenizers import Tokenizer
def export(net, M, d):
    os.makedirs(d, exist_ok=True); net.eval(); f = join(d, 'onnx_model.onnx'); ex = (torch.ones(2, 16, dtype=torch.long), torch.ones(2, 16, dtype=torch.long))
    class Wr(torch.nn.Module):
        def __init__(s): super().__init__(); s.m = net
        def forward(s, i, a): return s.m(input_ids=i, attention_mask=a).last_hidden_state
    torch.onnx.export(Wr(), ex, f, input_names=['input_ids', 'attention_mask'], output_names=['h'], dynamic_axes={'input_ids': {0: 'b', 1: 'n'}, 'attention_mask': {0: 'b', 1: 'n'}, 'h': {0: 'b', 1: 'n'}}, opset_version=17, dynamo=False)
    from onnxruntime.quantization import quantize_dynamic, QuantType; quantize_dynamic(f, join(d, 'onnx_model_qint8_avx512_vnni.onnx'), weight_type=QuantType.QInt8, per_channel=True); shutil.copy(join(M, 'multilingual-e5-small/onnx_tokenizer.json'), d); print('збережено', d, flush=True)
def main():
    M = sys.argv[1]; torch.set_num_threads(int(opt('--threads', 2))); random.seed(7); torch.manual_seed(7); s = Search(E5(join(M, 'multilingual-e5-small'), 2), join(M, 'index/units.jsonl'), join(M, 'index')); D = []; P = lambda u: 'passage: ' + s.U[s.at[u]]['title'] + '. ' + s.U[s.at[u]]['text'][:600]
    X = [(r['q'], [u for u in r['gold'] if u in s.at]) for r in rd(opt('--train'))]; al = [({'text': q, 'targets': []}, [u['id']]) for u in s.U if u['kind'] == 'topic' for q in u['alias']]; random.shuffle(al); X += al[:500]
    for q, g in X:
        if not g: continue
        t = {topic(x) for x in g}; h = [x[0] for x in s.rank(q, n=16) if topic(x[0]) not in t][:8]; D.append(((q['prev'] + ' ' if q.get('prev') and len(q['text'].split()) < 8 else '') + q['text'], g, h))
    T = Tokenizer.from_file(join(M, 'multilingual-e5-small/onnx_tokenizer.json')); T.enable_truncation(128); T.no_padding(); net = AutoModel.from_pretrained(opt('--base', join(M, 'e5-pt'))); net.train(); B = 24; E = int(opt('--epochs', 2)); N = E * (len(D) // B); print('пар', len(D), 'кроків', N, flush=True)
    for m in [net.embeddings, *net.encoder.layer[:4]]:
        for p in m.parameters(): p.requires_grad = False
    W = [p for p in net.parameters() if p.requires_grad]; o = torch.optim.AdamW(W, lr=2e-5, weight_decay=.01)
    def emb(L): e = T.encode_batch(L); m = max(len(x.ids) for x in e); i = torch.ones(len(L), m, dtype=torch.long); a = torch.zeros(len(L), m, dtype=torch.long); [(i[k].__setitem__(slice(0, len(x.ids)), torch.tensor(x.ids)), a[k].__setitem__(slice(0, len(x.ids)), 1)) for k, x in enumerate(e)]; h = net(input_ids=i, attention_mask=a).last_hidden_state; v = (h * a[..., None]).sum(1) / a.sum(1, keepdim=True); return torch.nn.functional.normalize(v, dim=1)
    step = 0; t0 = time.time(); ls = 0
    for ep in range(E):
        random.shuffle(D)
        for i in range(0, len(D) - B + 1, B):
            K = D[i:i + B]; pos = [random.choice(g) for _, g, _ in K]; neg = [random.choice(h) if h else random.choice(s.ids[:800]) for *_, h in K]; q = emb(['query: ' + x for x, *_ in K]); d = emb([P(u) for u in pos + neg]); S = q @ d.T / .04
            for a in range(B):
                gt = {topic(u) for u in K[a][1]}
                for b, u in enumerate(pos + neg):
                    if a != b and topic(u) in gt: S[a, b] = -1e4 # інша одиниця тієї самої картки не є помилкою
            for z in o.param_groups: z['lr'] = 2e-5 * min(1, (step + 1) / 20) * max(.05, 1 - step / N)
            l = torch.nn.functional.cross_entropy(S, torch.arange(B)); l.backward(); torch.nn.utils.clip_grad_norm_(W, 1.0); o.step(); o.zero_grad(); step += 1; ls = .9 * ls + .1 * l.item() if step > 1 else l.item()
            if step % 10 == 0: print(f'крок {step}/{N} втрата {ls:.3f} {(time.time() - t0) / 60:.1f} хв', flush=True)
    export(net, M, opt('--out'))
if __name__ == '__main__': main()
