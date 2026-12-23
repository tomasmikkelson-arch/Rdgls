"""Тлумачення репліки двома локальними моделями (етап 2h). Повертає лише дозволені значення: id тем із каталогу, намір, аспект, стан події, ймовірності.
Тексту відповіді тут немає. Стану між запитами немає: усе потрібне приходить у самому запиті, тож сесії не можуть перемішатися."""
import json, os, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from e5 import E5, Index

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
    def __init__(s, models, use=('e5', 'fg'), threads=2, quant=True, fg_file=None, short=True, rr_dir='mmarco', e5_dir='multilingual-e5-small'):
        t0 = time.perf_counter(); s.cat = json.load(open(os.path.join(models, 'index/catalog.json')))['topics']; s.ids = {t['id'] for t in s.cat}; s.title = {t['id']: t['t'] for t in s.cat}; s.ent = {t['id']: t['entity'] for t in s.cat}
        s.e5 = s.fg = None
        # Кожна модель живе у власному потоці. onnxruntime і llama.cpp налаштовують матричні регістри AMX один раз на потік і псують їх одне одному: в одному потоці FunctionGemma після E5 дає хибні числа без жодної помилки (перевіряє hybrid/selftest.py)
        s.te, s.tf = ThreadPoolExecutor(1), ThreadPoolExecutor(1)
        if 'e5' in use:
            s.e5 = s.te.submit(E5, os.path.join(models, e5_dir), threads, quant).result(); s.ix = s.te.submit(Index, s.e5, os.path.join(models, 'index/catalog.json'), os.path.join(models, 'index')).result(); s.ix.fit()
            f = os.path.join(models, 'index/heads.npz'); s.heads = Heads(f) if os.path.exists(f) else None
        if 'fg' in use:
            import fgemma; s.fg = s.tf.submit(fgemma.FG, fg_file or os.path.join(models, 'functiongemma-270m-it/ft-q8_0.gguf'), threads, 1536, short).result()
        s.se = s.rr = s.sh = s.kh = None; f, g = os.path.join(models, 'index/safety.npz'), os.path.join(models, 'index/kind.npz')  # стан небезпеки: окремий відкалібрований класифікатор (safety_head.py)
        hd = lambda f: (lambda z: (z['mu'], z['W'], z['b'], [str(x) for x in z['c']]))(np.load(f, allow_pickle=False)) if os.path.exists(f) else None; s.sh, s.kh = hd(f), hd(g)
        if 'search' in use or 'rr' in use:  # пошук атомарних одиниць (етап 2h.1); reranker лише перевпорядковує ті самі 20 кандидатів
            from search import Search; x = os.path.join(models, 'index/paraphrases.jsonl'); s.se = s.te.submit(Search, s.e5, os.path.join(models, 'index/units.jsonl'), os.path.join(models, 'index'), x if os.path.exists(x) else None).result()
        if 'rr' in use:
            from rerank import Rerank; s.rr = s.te.submit(Rerank, os.path.join(models, rr_dir), threads, quant).result()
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

    def search(s, raw, rerank=True, n=20):
        """units: кандидати з трьома оцінками (f злиття рангів, e схожість E5, r reranker); own: оцінка reranker для вже готової відповіді рушія на ту саму репліку"""
        q = clean2(raw); return s.te.submit(s._search, q, rerank and s.rr is not None, n).result()
    def state(s, hd, a, b): mu, W, b0, c = hd; n = lambda v: v / np.linalg.norm(v); l = W @ np.concatenate([n(a - mu), n(b - mu)]) + b0; p = np.exp(l - l.max()); p /= p.sum(); return {k: round(float(x), 4) for k, x in zip(c, p)}
    def _search(s, q, rerank, n):
        from rerank import query, doc; t = [time.perf_counter()]; V = s.se.variants(q); E = s.e5.embed(['query: ' + x for x, _ in V]); C = s.se.rank(q, n=n, vec=E); t.append(time.perf_counter()); U = [s.se.U[s.se.at[c[0]]] for c in C]; R, own = [None] * len(C), None
        if rerank and U:
            o = q['own']; D = [doc(u) for u in U] + ([o['text']] if o['text'] else []); Z = s.rr(query(q), D); R = [round(float(z), 3) for z in Z[:len(U)]]; own = round(float(Z[len(U)]), 3) if o['text'] else None
        t.append(time.perf_counter()); c = s.e5.embed(['query: ' + (q['prev'] or q['text'])])[0] if s.heads else None; h = s.heads(E[0], c) if s.heads else {}
        if s.sh or s.kh: b = s.e5.embed(['query: ' + (q['prev'] + '. ' if q['prev'] else '') + q['text']])[0]; h = {**h, **({'safety': s.state(s.sh, E[0], b)} if s.sh else {}), **({'intent': s.state(s.kh, E[0], b)} if s.kh else {})}
        return {'v': 2, 'safety': h.get('safety', {}), 'intent': h.get('intent', {}), 'units': [{'id': u['id'], 'kind': u['kind'], 'topic': u['topic'], 'ent': u['ent'], 'title': u['title'][:80], 'f': round(c_[1], 5), 'e': round(c_[2], 4), 'r': r_, 'q': round(s.se.sig[u['id']][0], 4), 'p': round(s.se.sig[u['id']][1], 4), 'b': round(s.se.sig[u['id']][2], 4)} for u, c_, r_ in zip(U, C, R)], 'own': own, 'ms': {'search': round(1000 * (t[1] - t[0]), 1), 'rerank': round(1000 * (t[2] - t[1]), 1)}}

def clean2(q):
    """Сувора перевірка структурованого запиту: лише відомі поля, обмежена довжина"""
    if not isinstance(q, dict) or not isinstance(q.get('text'), str) or not q['text'].strip(): raise BadRequest('text')
    if len(q['text']) > MAX_TEXT * 4: raise BadRequest('text too long')
    st = lambda x, n: x[:n] if isinstance(x, str) else ''; ls = lambda x, n: x[:n] if isinstance(x, list) else []; own = q.get('own') if isinstance(q.get('own'), dict) else {}
    return dict(text=q['text'].strip()[:MAX_TEXT], prev=st(q.get('prev'), MAX_PREV), targets=[dict(id=st(t.get('id'), 80), title=st(t.get('title'), 80), **{'from': st(t.get('from'), 8)}) for t in ls(q.get('targets'), 6) if isinstance(t, dict)], about=[dict(topic=st(t.get('topic'), 80), title=st(t.get('title'), 80)) for t in ls(q.get('about'), 2) if isinstance(t, dict)], own=dict(text=st(own.get('text'), 800)), dialog=dlg(q.get('dialog')), variant=q.get('variant') if q.get('variant') in ('last', 'ctx', 'plan', 'filter', 'mix') else '')

def dlg(d):
    """структурований запит (етап 2h.4): предмети, атрибут, роки, тип продовження і стисла самостійна форма"""
    if not isinstance(d, dict) or not isinstance(d.get('text'), str): return None
    st = lambda x, n: x[:n] if isinstance(x, str) else ''
    return dict(text=d['text'][:MAX_TEXT], say=st(d.get('say'), 80), relation=st(d.get('relation'), 12), attribute=st(d.get('attribute'), 20), period=[str(y) for y in (d.get('period') or [])[:4] if isinstance(y, int) and 1900 < y < 2100] if isinstance(d.get('period') or [], list) else [], subjects=[dict(id=st(x.get('id'), 80), n=st(x.get('n'), 80), kind=st(x.get('kind'), 20), known=0 if x.get('known') == 0 else 1) for x in (d.get('subjects') or [])[:4] if isinstance(x, dict)] if isinstance(d.get('subjects') or [], list) else [])
