"""Багатомовний cross-encoder (етап 2h.1): читає репліку й одиницю знання разом і оцінює, чи відповідає одна на іншу. Текстів не пише, мережа не потрібна."""
import os, numpy as np, onnxruntime as ort
from tokenizers import Tokenizer
class Rerank:
    def __init__(s, d, threads=2, quant=True, limit=192):
        o = ort.SessionOptions(); o.intra_op_num_threads = threads; o.inter_op_num_threads = 1; s.file = os.path.join(d, 'onnx_model_qint8_avx512_vnni.onnx' if quant else 'onnx_model_O2.onnx')
        s.s = ort.InferenceSession(s.file, o, providers=['CPUExecutionProvider']); s.t = Tokenizer.from_file(os.path.join(d, 'tokenizer.json')); s.t.enable_truncation(limit, strategy='only_second'); s.t.no_padding(); s.names = {i.name for i in s.s.get_inputs()}
    def __call__(s, q, docs, batch=20):
        o = []
        for i in range(0, len(docs), batch):
            e = s.t.encode_batch([(q, d) for d in docs[i:i + batch]]); n = max(len(x.ids) for x in e); ids = np.full((len(e), n), 1, np.int64); m = np.zeros((len(e), n), np.int64)
            for k, x in enumerate(e): ids[k, :len(x.ids)] = x.ids; m[k, :len(x.ids)] = 1
            f = {'input_ids': ids, 'attention_mask': m}; 
            if 'token_type_ids' in s.names: f['token_type_ids'] = np.zeros_like(ids)
            o.append(s.s.run(None, f)[0].reshape(len(e), -1)[:, 0])
        return np.concatenate(o)
def query(r):
    """репліка з назвами цілей, яких у ній немає; для коротких продовжень ще й попередня репліка"""
    T = [t['title'] for t in r.get('targets', []) if t.get('from') == 'plan'] or [t['title'] for t in r.get('targets', [])][:1]; low = r['text'].lower(); miss = [t for t in T if t.split()[-1][:5].lower() not in low]
    return ((r['prev'] + ' ') if r.get('prev') and len(r['text'].split()) < 8 else '') + ((', '.join(miss) + ': ') if miss else '') + r['text']
doc = lambda u: u['title'] + '. ' + u['text'][:700]
