"""Multilingual E5 Small: семантичний пошук тем і легкий класифікатор намірів поверх його векторів (етап 2h).
Модель лише пропонує кандидатів. Рішення, факти, пам'ять і політика лишаються в Redagalus. Мережа не потрібна."""
import json, os, time, hashlib, re
import numpy as np, onnxruntime as ort
from tokenizers import Tokenizer

class E5:
    def __init__(s, d, threads=2, quant=True):
        o = ort.SessionOptions(); o.intra_op_num_threads = threads; o.inter_op_num_threads = 1
        s.file = os.path.join(d, 'onnx_model_qint8_avx512_vnni.onnx' if quant else 'onnx_model.onnx')
        s.sha = hashlib.sha256(open(s.file, 'rb').read()).hexdigest()  # донавчена модель має те саме ім'я файла, тож кеш векторів прив'язано до вмісту
        s.s = ort.InferenceSession(s.file, o, providers=['CPUExecutionProvider'])
        s.t = Tokenizer.from_file(os.path.join(d, 'onnx_tokenizer.json')); s.t.enable_truncation(256); s.names = {i.name for i in s.s.get_inputs()}
    def embed(s, texts, batch=32):
        out = []
        for i in range(0, len(texts), batch):
            e = s.t.encode_batch(texts[i:i + batch]); n = max(len(x.ids) for x in e)
            ids = np.full((len(e), n), 1, np.int64); m = np.zeros((len(e), n), np.int64)
            for k, x in enumerate(e): ids[k, :len(x.ids)] = x.ids; m[k, :len(x.ids)] = 1
            f = {'input_ids': ids, 'attention_mask': m}
            if 'token_type_ids' in s.names: f['token_type_ids'] = np.zeros_like(ids)
            h = s.s.run(None, f)[0]; v = (h * m[..., None]).sum(1) / m.sum(1, keepdims=True); out.append(v / np.linalg.norm(v, axis=1, keepdims=True))
        return np.concatenate(out).astype(np.float32)

class Index:
    """Дві частини: запитання-перефразування (query: ↔ query:, симетрична схожість) і зміст теми (query: → passage:)."""
    def __init__(s, e5, catalog, cache):
        T = json.load(open(catalog))['topics']; s.ids = [t['id'] for t in T]; s.ent = {t['id']: t['entity'] for t in T}; s.title = {t['id']: t['t'] for t in T}
        Q = [('query: ' + q, i) for i, t in enumerate(T) for q in ([t['t']] + t['q'])]; P = [('passage: ' + t['t'] + '. ' + t['body'], i) for i, t in enumerate(T)]
        key = hashlib.sha256((e5.sha + json.dumps([Q, P], ensure_ascii=False)).encode()).hexdigest()[:16]; f = os.path.join(cache, f'e5-{key}.npz')
        if os.path.exists(f): z = np.load(f); s.Q, s.P = z['Q'], z['P']
        else: s.Q, s.P = e5.embed([q for q, _ in Q]), e5.embed([p for p, _ in P]); os.makedirs(cache, exist_ok=True); np.savez(f, Q=s.Q, P=s.P)
        s.qi = np.array([i for _, i in Q]); s.pi = np.array([i for _, i in P]); s.n = len(T)
        s.entl = [s.ent[i] for i in s.ids]
    def fit(s, lam=1.0):
        """Гребенева регресія теми поверх векторів каталогу (λ і частку 0,6 обрано п'ятикратною перевіркою на самому каталозі, не на контрольній вибірці)"""
        nz = lambda A: A / np.linalg.norm(A, axis=1, keepdims=True); s.mu, s.pm = s.Q.mean(0), s.P.mean(0); s.X, s.PX = nz(s.Q - s.mu), nz(s.P - s.pm)
        Y = np.zeros((len(s.X) + len(s.PX), s.n), np.float32); Y[np.arange(len(s.X)), s.qi] = 1; Y[len(s.X) + np.arange(len(s.PX)), s.pi] = 1
        A = np.vstack([s.X, s.PX]); s.W = np.linalg.solve(A.T @ A + lam * np.eye(A.shape[1]), A.T @ Y).astype(np.float32)
    def topics(s, v, mix=0.6):
        x = v - s.mu; x /= np.linalg.norm(x); y = v - s.pm; y /= np.linalg.norm(y); a = np.full(s.n, -1.0, np.float32); np.maximum.at(a, s.qi, s.X @ x); b = np.zeros(s.n, np.float32); b[s.pi] = s.PX @ y
        return (1 - mix) * (.7 * a + .3 * b) + mix * 1.5 * (x @ s.W)
