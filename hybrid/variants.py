"""Порівняння чотирьох виглядів запиту до E5 (етап 2h.4): python hybrid/variants.py <моделі> --req r.jsonl[,…] --gold g.jsonl[,…] [--e5 e5-ft]
last: лише остання репліка; ctx: контекстний пошук 2h.3; plan: структурований план; filter: план і фільтр кандидатів. Модель, індекс, ваги злиття й пороги однакові."""
import sys, json, collections; import numpy as np; from os.path import dirname, abspath, join; sys.path.insert(0, dirname(abspath(__file__)))
from e5 import E5; from search import Search; from interpret import clean2
opt = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
rd = lambda f: [json.loads(l) for x in f.split(',') for l in open(x) if l.strip()]; topic = lambda u: u.split('#')[0].replace('F:', 'T:')
M = sys.argv[1]; s = Search(E5(join(M, opt('--e5', 'e5-ft')), 2), join(M, 'index/units.jsonl'), join(M, 'index')); G = {g['id']: g for g in rd(opt('--gold'))}
R = [r for r in rd(opt('--req')) if G.get(r['id'], {}).get('gold') and G[r['id']]['kind'] in ('fact', 'safety')]; out = open(opt('--out'), 'w') if opt('--out') else None
part = {'усі': lambda r: True, 'потребують контексту': lambda r: G[r['id']].get('needs_context'), 'самостійні': lambda r: not G[r['id']].get('needs_context'), 'контекст, уже без рушія': lambda r: G[r['id']].get('needs_context') and (r['q'].get('dialog') or {}).get('relation') not in (None, 'new')}
res = {}; VS = (opt('--v') or 'last,ctx,plan,filter').split(',')
from search import W
for kv in filter(None, (opt('--w') or '').split(',')): W[kv.split('=')[0]] = float(kv.split('=')[1])
for v in VS:
    for r in R:
        q = clean2({**r['q'], 'variant': v}); L = [x[0] for x in s.rank(q, n=60)]; T = list(dict.fromkeys(topic(x) for x in L)); g = set(G[r['id']]['gold']); gt = {topic(x) for x in g}
        a = next((i for i, x in enumerate(L) if x in g), 99); b = next((i for i, x in enumerate(T) if x in gt), 99); res[v, r['id']] = (a, b)
        if out: out.write(json.dumps({'id': r['id'], 'v': v, 'u': r['q']['text'], 'dialog': (r['q'].get('dialog') or {}).get('text'), 'unit': a, 'topic': b, 'top': L[:3], 'gold': sorted(g)}, ensure_ascii=False) + '\n')
for name, f in part.items():
    X = [r['id'] for r in R if f(r)]; print(f'\n{name}: {len(X)}\n{"":8s} картка R@1  R@3  R@8  MRR | одиниця R@1  R@8')
    for v in VS:
        a = np.array([res[v, i] for i in X]) if X else np.zeros((0, 2)); m = lambda c, k: 100 * np.mean(a[:, c] < k); print(f'{v:8s}        {m(1, 1):4.0f} {m(1, 3):4.0f} {m(1, 8):4.0f}  {np.mean(np.where(a[:, 1] < 99, 1 / (a[:, 1] + 1), 0)):.2f} |         {m(0, 1):4.0f} {m(0, 8):4.0f}')
