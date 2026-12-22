"""Тлумачення репліки двома локальними моделями (етап 2h). Повертає лише дозволені значення: id тем із каталогу, намір, аспект, стан події, ймовірності.
Тексту відповіді тут немає. Стану між запитами немає: усе потрібне приходить у самому запиті, тож сесії не можуть перемішатися."""
import json, os, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from e5 import E5, Index
import fgemma

MAX_TEXT, MAX_PREV, MAX_CANDS = 600, 200, 8

class BadRequest(ValueError): pass

def clean(q, ids):
    """Сувора перевірка входу. Невідомі id відкидаємо, решту полів ігноруємо"""
    if not isinstance(q, dict) or not isinstance(q.get('text'), str) or not q['text'].strip(): raise BadRequest('text')
    if len(q['text']) > MAX_TEXT * 4: raise BadRequest('text too long')
    t = q.get('target') or {}; lx = q.get('lexical') or []
    if not isinstance(t, dict) or not isinstance(lx, list): raise BadRequest('shape')
    return dict(text=q['text'].strip()[:MAX_TEXT], prev=str(q.get('prev') or '')[:MAX_PREV], target=str(t.get('id') or '')[:80], title=str(t.get('title') or '')[:80], lexical=[x for x in lx if isinstance(x, str) and x in ids][:MAX_CANDS])

class Heads:
    """Лінійні класифікатори поверх векторів E5, навчені на train.jsonl (hybrid/train_heads.py)"""
    def __init__(s, f): z = np.load(f, allow_pickle=False); s.mu = z['mu']; s.cal = z['cal'] if 'cal' in z.files else None; s.h = {k[2:]: (z[k], z['b_' + k[2:]], [str(x) for x in z['c_' + k[2:]]]) for k in z.files if k.startswith('W_')}
    def feat(s, v, c): n = lambda a: a / np.linalg.norm(a); return np.concatenate([n(v - s.mu), n(c - s.mu)])
    def __call__(s, v, c):
        x = s.feat(v, c); out = {}
        for k, (W, b, cl) in s.h.items(): l = W @ x + b; p = np.exp(l - l.max()); p /= p.sum(); out[k] = {a: round(float(q), 4) for a, q in zip(cl, p)}
        return out

class Interpreter:
    def __init__(s, models, use=('e5', 'fg'), threads=2, quant=True, fg_file=None, short=True):
        t0 = time.perf_counter(); s.cat = json.load(open(os.path.join(models, 'index/catalog.json')))['topics']; s.ids = {t['id'] for t in s.cat}; s.title = {t['id']: t['t'] for t in s.cat}; s.ent = {t['id']: t['entity'] for t in s.cat}
        s.e5 = s.fg = None
        # Кожна модель живе у власному потоці. onnxruntime і llama.cpp налаштовують матричні регістри AMX один раз на потік і псують їх одне одному: в одному потоці FunctionGemma після E5 дає хибні числа без жодної помилки (перевіряє hybrid/selftest.py)
        s.te, s.tf = ThreadPoolExecutor(1), ThreadPoolExecutor(1)
        if 'e5' in use:
            s.e5 = s.te.submit(E5, os.path.join(models, 'multilingual-e5-small'), threads, quant).result(); s.ix = s.te.submit(Index, s.e5, os.path.join(models, 'index/catalog.json'), os.path.join(models, 'index')).result(); s.ix.fit()
            f = os.path.join(models, 'index/heads.npz'); s.heads = Heads(f) if os.path.exists(f) else None
        if 'fg' in use: s.fg = s.tf.submit(fgemma.FG, fg_file or os.path.join(models, 'functiongemma-270m-it/ft-q8_0.gguf'), threads, 1536, short).result()
        s.load_ms = round((time.perf_counter() - t0) * 1000)
    def run(s, q, use):
        q = clean(q, s.ids); t0 = time.perf_counter(); r = {'v': 1, 'models': []}; cands = q['lexical']
        if 'e5' in use and s.e5:
            ctx = (q['title'] + '. ' if q['title'] else '') + (q['prev'] + '. ' if q['prev'] else ''); V = s.te.submit(s.e5.embed, ['query: ' + q['text'], 'query: ' + (q['title'] + ': ' if q['title'] else '') + q['text'], 'query: ' + ctx + q['text']]).result()
            H = s.heads(V[0], V[2]) if s.heads else {}; fol = H.get('follow', {}).get('yes', 0) if q['title'] else 0
            fol = fol if q['title'] else H.get('follow', {}).get('yes', 0) if q['prev'] else 0; S = (1 - fol) * s.ix.topics(V[0]) + fol * .5 * (s.ix.topics(V[1]) + s.ix.topics(V[2]))
            if q['target'] and fol > .5: S = S + .12 * fol * np.array([e == q['target'] for e in s.ix.entl])
            o = np.argsort(-S)[:MAX_CANDS]; F = [S[o[0]], S[o[0]] - S[o[1]], float(bool(q['lexical']) and q['lexical'][0] == s.ix.ids[o[0]]), fol]; p = 1 / (1 + np.exp(-(s.heads.cal[:4] @ np.array(F) + s.heads.cal[4]))) if s.heads and s.heads.cal is not None else 0
            r['e5'] = {'topics': [[s.ix.ids[i], round(float(S[i]), 4)] for i in o], 'p': round(float(p), 4), **H, 'ms': round((time.perf_counter() - t0) * 1000, 1)}; r['models'].append('e5'); cands = [s.ix.ids[i] for i in o]
        if 'fg' in use and s.fg:
            f = s.tf.submit(s.fg.interpret, q['text'], [(c, s.title[c]) for c in cands], q['title'], q['prev']).result()
            r['fg'] = f; r['models'].append('fg')
        r['ms'] = round((time.perf_counter() - t0) * 1000, 1); return r
