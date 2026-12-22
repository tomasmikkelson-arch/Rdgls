"""Правило «чи варта одиниця більше за готову відповідь рушія» (етап 2h.1): логістична регресія над ознаками Arbiter.features.
python hybrid/fit_pick.py --mode rr --dev прогін.jsonl --gold gold.jsonl[,…] [--val прогін --valgold gold] [--write hybrid/arbiter.js]
Дані лише DEV: стара вибірка 2h (розкрита) і відкладені запитання до фактів. Пороги обираємо за перехресною оцінкою по діалогах: слабка відповідь замінюється, коли точність не менша за --pw, готова лише за --ps."""
import sys, json, re; import numpy as np; from sklearn.linear_model import LogisticRegression; from sklearn.model_selection import GroupKFold, cross_val_predict
opt = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
rd = lambda f: [json.loads(l) for x in f.split(',') for l in open(x) if l.strip()]; top = lambda u: u.split('#')[0].split(':', 1)[1]
def load(run, gold, w):
    G = {g['id']: g for g in rd(gold)}; o = []
    for r in rd(run):
        F = r['hybrid'].get('F'); g = G.get(r['id'])
        if not F or not g or g['kind'] == 'safety' and g['known'] != 'yes': continue
        t = {top(u) for u in g['gold']}; ok = F['topic'] in t or F['id'] in g['gold']; o.append(dict(id=r['id'], x=F['x'], y=int(ok), base=int(r['hybrid']['base']['topic'] in t), weak=F['x'][-3], same=F['x'][-2], w=w, any=bool(t), u=r['u'], unit=F['id'], bt=r['hybrid']['base']['topic']))
    return o
D = load(opt('--dev'), opt('--gold'), 1.0); V = load(opt('--val'), opt('--valgold'), .5) if opt('--val') else []; A = D + V
X = np.array([a['x'] for a in A]); y = np.array([a['y'] for a in A]); w = np.array([a['w'] for a in A]); g = [a['id'].split('#')[0] for a in A]
c = LogisticRegression(alpha=1 / 2, max_iter=3000); p = np.zeros(len(A))
for tr, te in GroupKFold(8).split(X, y, g): c.fit(X[tr], y[tr], sample_weight=w[tr]); p[te] = c.predict_proba(X[te])[:, 1]
print(opt('--mode'), 'DEV', len(D), 'val', len(V), 'кандидат правильний', round(np.mean([a['y'] for a in D]), 3), 'рушій', round(np.mean([a['base'] for a in D]), 3))
n = len(D); d = np.arange(len(A)) < n; res = {}
for nm, wk in (('слабка', 1), ('готова', 0)):
    m = d & np.array([a['weak'] == wk and not a['same'] for a in A]); print(f' {nm} відповідь рушія: {m.sum()} реплік, із них рушій правий {sum(A[i]["base"] for i in np.where(m)[0])}, перший кандидат правий {y[m].sum()}')
    for t in (.2, .3, .4, .5, .6, .7, .8, .9):
        s = m & (p >= t); k = int(s.sum()); lost = sum(A[i]['base'] and not A[i]['y'] for i in np.where(s)[0]); print(f'  p≥{t}: замін {k}, правильних {int(y[s].sum())} ({100 * y[s].mean() if k else 0:.0f}%), втрачено добрих {lost}')
c.fit(X, y, sample_weight=w); W = [round(float(v), 4) for v in list(c.coef_[0]) + [c.intercept_[0]]]; print(' ваги', W)
if opt('--write'):
    f = opt('--write'); s = open(f).read(); m = opt('--mode'); s2 = re.sub(r'(/\*TU\*/\{.*?' + m + r': \{ w: )(null|\[[^\]]*\])(, mix: )[\d.]+(, weak: )[\d.]+(, strong: )[\d.]+', lambda q: q[1] + json.dumps(W) + q[3] + opt('--mix', '1') + q[4] + opt('--weak', '.5') + q[5] + opt('--strong', '.9'), s, count=1); assert s2 != s; open(f, 'w').write(s2); print(' записано')
