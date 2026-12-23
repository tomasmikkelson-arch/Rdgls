"""Ваги правила fit для арбітра (етап 2h.2): наскільки ймовірно, що права тема кандидата, і наскільки, що права вже готова відповідь рушія.
python hybrid/fit_arbiter.py --dev прогін.jsonl[,…] --gold gold.jsonl[,…] [--val прогін --valgold gold] [--write hybrid/arbiter.js]
Прогін роблять hybrid/eval.mjs --mode units (поле hybrid.Q). Дані лише DEV: розкриті вибірки 2h і 2h.1 та валідаційні запитання. Пороги gain і floor обираємо за перехресною оцінкою по діалогах."""
import sys, json, re, numpy as np; from sklearn.linear_model import LogisticRegression; from sklearn.model_selection import GroupKFold
opt = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
rd = lambda f: [json.loads(l) for x in f.split(',') for l in open(x) if l.strip()]; top = lambda u: u.split('#')[0].split(':', 1)[1]
def load(run, gold, w):
    G = {g['id']: g for g in rd(gold)}; o = []
    for r in rd(run):
        h = r.get('hybrid') or {}; Q = h.get('Q'); g = G.get(r['id'])
        if not Q or not g or not Q['L'] or g['kind'] == 'safety' and g['known'] != 'yes': continue
        t = {top(u) for u in g['gold']}; b = h['base']['topic']; base = b in t if t else Q['base'][-1] == 1
        o.append(dict(id=r['id'], u=r['u'], g=r['id'].split('#')[0], w=w, bx=Q['base'], b=int(bool(base)), bt=b, weak=Q['base'][0], exact=Q['base'][1], why=h.get('why', ''), C=[dict(x=k['x'], y=int(k['topic'] in t or k['id'] in g['gold']), t=k['topic'], id=k['id'], same=k['same']) for k in Q['L']], F=h['F']))
    return o
D = load(opt('--dev'), opt('--gold'), 1.) + (load(opt('--val'), opt('--valgold'), .5) if opt('--val') else []); grp = [d['g'] for d in D]; n = len(D); real = np.array([d['w'] == 1 for d in D])
def fit(T, alpha=1.):
    X = np.array([c['x'] for d in T for c in d['C']]); y = [c['y'] for d in T for c in d['C']]; w = [d['w'] for d in T for c in d['C']]
    a = LogisticRegression(alpha=alpha, max_iter=3000).fit(X, y, sample_weight=w); b = LogisticRegression(alpha=alpha, max_iter=3000).fit(np.array([d['bx'] for d in T]), [d['b'] for d in T], sample_weight=[d['w'] for d in T]); return a, b
pc = [None] * n; pb = np.zeros(n)
for tr, te in GroupKFold(10).split(D, groups=grp):
    a, b = fit([D[i] for i in tr])
    for i in te: pc[i] = a.predict_proba(np.array([c['x'] for c in D[i]['C']]))[:, 1]; pb[i] = b.predict_proba([D[i]['bx']])[0, 1]
W = json.loads(re.search(r'units: \{ w: (\[[^\]]*\])', open('hybrid/arbiter.js').read())[1]); sim = np.array([1 / (1 + np.exp(-np.dot(d['F']['x'], W[:-1]) - W[-1])) for d in D])
print('реплік', n, 'з них живих', int(real.sum()), 'рушій прав у', round(np.mean([d['b'] for d, r in zip(D, real) if r]), 3))
def grid(ws, wg, floor, gain, ex=False):
    r = dict(live=[0, 0, 0, 0], val=[0, 0, 0, 0])
    for i, d in enumerate(D):
        if d['why'] in ('безпекове уточнення', 'правило рушія', 'триває безпекова подія', 'балачка', 'не запитання') or d['exact'] and not ex: continue
        if ex and not d['exact']: continue
        for k, c in enumerate(d['C'][:4]):
            if c['same']: continue
            s = sim[i] if c['t'] == d['F']['topic'] else 0; f = pc[i][k] - pb[i]
            if (s >= ws and f >= wg) if d['weak'] else (pc[i][k] >= floor and f >= gain):
                q = r['live' if d['w'] == 1 else 'val']; q[0] += 1; dl = c['y'] - d['b']; q[1] += dl > 0; q[2] += dl < 0; q[3] += dl == 0 and not c['y']; break
    return r
sh = lambda r: ' | '.join(f'{k}: змін {v[0]} краще {v[1]} гірше {v[2]} обидва не ті {v[3]}' for k, v in r.items())
print('S (лише слабкі, sim .4)      ', sh(grid(.4, -9, 9, 9)))
for ws, wg in ((.4, 0), (.4, .1), (.4, .2), (.4, .3), (.3, .2), (.3, .3), (.3, .4), (.5, .1)): print('слабкі sim', ws, 'fit', wg, sh(grid(ws, wg, 9, 9)))
for fl, g in ((.4, .1), (.4, .2), (.5, .1), (.5, .2), (.5, .3), (.6, .2), (.6, .3), (.7, .2)): print('готові floor', fl, 'gain', g, sh(grid(9, 9, fl, g)))
for fl, g in ((.6, .2), (.7, .2), (.7, .3), (.7, .4), (.7, .5), (.8, .3), (.8, .4)): print('«точний збіг» floor', fl, 'gain', g, sh(grid(9, 9, fl, g, True)))
a, b = fit(D); wa = [round(float(v), 4) for v in [*a.coef_[0], a.intercept_[0]]]; wb = [round(float(v), 4) for v in [*b.coef_[0], b.intercept_[0]]]; print('cand', wa); print('base', wb)
if opt('--write'):
    f = opt('--write'); s = open(f).read(); s2 = re.sub(r'/\*FIT\*/.*?/\*FIT\*/', lambda m: '/*FIT*/{ cand: %s, base: %s, agree: %s, gain: %s, floor: %s, sure: .8, exact: .3 }/*FIT*/' % (json.dumps(wa), json.dumps(wb), opt('--agree'), opt('--gain'), opt('--floor')), s); assert s2 != s; open(f, 'w').write(s2); print('записано')
