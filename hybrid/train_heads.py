"""Навчає лінійні класифікатори (намір, безпека, аспект, продовження) поверх векторів E5 на train.jsonl. python hybrid/train_heads.py models train.jsonl"""
import json, os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e5 import E5, Index
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_predict, GroupKFold
M, F = sys.argv[1:3]; OLD = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else []; m = E5(M + '/multilingual-e5-small', 4); ix = Index(m, M + '/index/catalog.json', M + '/index'); R = [json.loads(l) for l in open(F)]; ti = ix.title
def ctx(r):
    c = r['ctx'][-1] if r['ctx'] else None; t = c and c.get('target') or ''; name = t[2:] if t.startswith('s:') else ti.get(t, '').split(',')[0]; return name, (c or {}).get('u', '')[:200]
C = [ctx(r) for r in R]; V = m.embed(['query: ' + r['u'] for r in R]); W = m.embed(['query: ' + (n + '. ' if n else '') + (p + '. ' if p else '') + r['u'] for r, (n, p) in zip(R, C)])
if OLD: OV, OW = m.embed(['query: ' + o['u'] for o in OLD]), m.embed(['query: ' + (o['prev'][:200] + '. ' if o['prev'] else '') + o['u'] for o in OLD])
mu = ix.Q.mean(0); nz = lambda a: a / np.linalg.norm(a, axis=1, keepdims=True); X = np.hstack([nz(V - mu), nz(W - mu)]); out = {'mu': mu}; g = [r['family'] for r in R]
for k, y in {'intent': [r['intent'] for r in R], 'safety': [r['safety'] for r in R], 'aspect': [r['aspect'] or 'other' for r in R], 'follow': ['yes' if r['follow'] else 'no' for r in R]}.items():
    y = np.array(y); Z, G = X, g
    if k == 'safety' and OLD: Z = np.vstack([X, np.hstack([nz(OV - mu), nz(OW - mu)])]); y = np.array(list(y) + [o['safety'] for o in OLD]); G = g + ['o%d' % i for i in range(len(OLD))]
    c = LogisticRegression(alpha=1/8, max_iter=2000, class_weight='balanced' if k == 'safety' else None); p = cross_val_predict(c, Z, y, cv=GroupKFold(5), groups=G); print(k, 'перехресна точність', round((p == y).mean(), 3), 'класів', len(set(y)))
    if k == 'safety': print('  небезпека: повнота', round((p[y != 'none'] != 'none').mean(), 3), 'хибні', round((p[y == 'none'] != 'none').mean(), 3))
    c.fit(Z, y); w, b, cl = c.coef_, c.intercept_, c.classes_
    if len(cl) == 2: w, b = np.vstack([-w / 2, w / 2]), np.array([-b[0] / 2, b[0] / 2])
    out['W_' + k], out['b_' + k], out['c_' + k] = w.astype(np.float32), b.astype(np.float32), np.array(cl, dtype='U20')
np.savez(M + '/index/heads.npz', **out)
