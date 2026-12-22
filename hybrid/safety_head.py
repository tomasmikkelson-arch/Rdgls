"""Класифікатор стану небезпеки (етап 2h.1) поверх векторів E5: python hybrid/safety_head.py <моделі> --train a.jsonl[,…] --out heads2.npz [--e5 тека]
Рядок: { u, prev, safety }. З --kind той самий код навчає розрізняти запитання, балачку, розмову про бота й сторонні теми. Вхід: вектор репліки й вектор «попередня. поточна» окремо. Друкує перехресну оцінку й поріг для двох меж хибних тривог."""
import sys, json, os; import numpy as np; from os.path import dirname, abspath, join; sys.path.insert(0, dirname(abspath(__file__)))
from e5 import E5; from sklearn.linear_model import LogisticRegression; from sklearn.model_selection import cross_val_predict, StratifiedKFold
opt = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
def feats(m, mu, U, P):
    n = lambda A: A / np.linalg.norm(A, axis=1, keepdims=True); a = m.embed(['query: ' + u for u in U]); b = m.embed(['query: ' + (p + '. ' if p else '') + u for u, p in zip(U, P)]); return np.hstack([n(a - mu), n(b - mu)]), a
if __name__ == '__main__':
    M = sys.argv[1]; m = E5(join(M, opt('--e5', 'multilingual-e5-small')), 2); R = [json.loads(l) for f in opt('--train').split(',') for l in open(f) if l.strip()]; U, P = [r['u'] for r in R], [r['prev'] for r in R]; mu = m.embed(['query: ' + u for u in U]).mean(0); X, _ = feats(m, mu, U, P); y = np.array([r['safety'] for r in R])
    for C in (2, 8, 30):
        c = LogisticRegression(alpha=1 / C, max_iter=3000, class_weight='balanced'); p = cross_val_predict(c, X, y, cv=StratifiedKFold(5, shuffle=True, random_state=3), method='predict_proba'); k = sorted(set(y)); a = p[:, k.index('active')] if 'active' in k else p[:, 0]; d = a + p[:, k.index('ambiguous')] if 'active' in k else a; N = y == 'none'; Cl = y == 'closed'
        print('C', C, 'точність', round((np.array(k)[p.argmax(1)] == y).mean(), 3)); 
        if '--kind' in sys.argv: q = p[:, [k.index(z) for z in ('bot', 'chat')]].max(1); [print(f'  поріг {t}: балачку помічено {(q[(y == "chat") | (y == "bot")] >= t).mean():.2f}, запитання сплутано {(q[y == "ask"] >= t).mean():.3f}') for t in (.4, .5, .6, .7, .8)]; continue
        for t in (.5, .6, .7, .8, .9): print(f'  поріг {t}: активні {(d[y == "active"] >= t).mean():.2f} неоднозначні {(d[y == "ambiguous"] >= t).mean():.2f} | хибно на мирні {(d[N] >= t).mean():.3f} на завершені {(d[Cl] >= t).mean():.2f}')
    c = LogisticRegression(alpha=1 / float(opt('--C', 8)), max_iter=3000, class_weight='balanced').fit(X, y); np.savez(opt('--out'), mu=mu, W=c.coef_.astype(np.float32), b=c.intercept_.astype(np.float32), c=np.array(c.classes_, dtype='U20')); print('рядків', len(R), dict(zip(*np.unique(y, return_counts=True))))
