"""Чи обирає reranker краще за злиття рангів на тих самих кандидатах: python hybrid/rrtest.py <моделі> --req … --gold … [--fp32] [--dir mmarco]"""
import sys, time, collections; from recall import *; from rerank import Rerank, query, doc
M = sys.argv[1]; s = Search(E5(join(M, opt('--e5', 'multilingual-e5-small')), 2), join(M, 'index/units.jsonl'), join(M, 'index'), opt('--extra')); RR = Rerank(join(M, opt('--dir', 'mmarco')), 2, '--fp32' not in sys.argv); G = {g['id']: g for g in rd(opt('--gold'))}
R = [r for r in rd(opt('--req')) if G.get(r['id'], {}).get('gold') and G[r['id']]['kind'] in ('fact', 'safety')]; K = collections.Counter(); by = collections.defaultdict(lambda: collections.Counter()); t = 0; n = len(R)
for r in R:
    C = s.rank(r['q'], n=20); g = {topic(x) for x in G[r['id']]['gold']}; D = [s.U[s.at[c[0]]] for c in C]; t0 = time.time(); a = RR(query(r['q']), [doc(u) for u in D]); b = a if '--fast' in sys.argv else RR(r['q']['text'], [doc(u) for u in D]); t += (time.time() - t0) / 2; base = np.array([c[1] for c in C]); z = lambda x: (x - x.mean()) / (x.std() + 1e-6)
    for name, v in (('злиття (без моделі)', base), ('reranker, гола репліка', b), ('reranker + контекст', a), ('reranker + злиття 0.5', z(a) + .5 * z(base)), ('reranker + злиття 1', z(a) + z(base)), ('reranker + злиття 2', z(a) + 2 * z(base))):
        L = list(dict.fromkeys(topic(D[i]['id']) for i in np.argsort(-v))); K[name, 'є'] += bool(g & set(L)); 
        for k in (1, 3, 5): ok = bool(g & set(L[:k])); K[name, k] += ok; by[name][r['lang'], k] += ok
N = collections.Counter(r['lang'] for r in R); print('реплік', n, 'мс на 20 пар', round(1000 * t / n))
for name in dict.fromkeys(k[0] for k in K): print(f'{name:26s}', ' '.join(f'R@{k} {100 * K[name, k] / n:3.0f}' for k in (1, 3, 5)), f"| є серед 20: {100 * K[name, 'є'] / n:.0f} | R@1", ' '.join(f'{l}:{100 * by[name][l, 1] / N[l]:.0f}' for l in sorted(N)))
