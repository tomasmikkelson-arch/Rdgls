"""Ваги злиття на розробницьких даних: python hybrid/tune_search.py <моделі> --e5 e5-ft --req … --gold … --extra …  Вектори рахуються один раз. Вибірка для остаточного заміру сюди не потрапляє."""
import sys, itertools; import search; from recall import *
M = sys.argv[1]; s = Search(E5(join(M, opt('--e5')), 2), join(M, 'index/units.jsonl'), join(M, 'index'), opt('--extra')); G = {g['id']: g for g in rd(opt('--gold'))}; R = [r for r in rd(opt('--req')) if G.get(r['id'], {}).get('gold')]
A = [r for r in R if r['id'][0] == 'H']; B = [r for r in R if r['id'][0] == 'V']; B = B[::max(1, len(B) // 146)][:146]; R = A + B; T = [(i, q) for i, r in enumerate(R) for q, _ in s.variants(r['q'])]; E = s.e5.embed(['query: ' + q for _, q in T], 16); V = [np.array([E[k] for k, (j, _) in enumerate(T) if j == i]) for i in range(len(R))]; print(len(A), len(B), flush=True)
def go(): 
    o = []
    for r, v in zip(R, V): L = list(dict.fromkeys(topic(x[0]) for x in s.rank(r['q'], n=40, vec=v))); g = {topic(x) for x in G[r['id']]['gold']}; o.append(next((i for i, x in enumerate(L) if x in g), 99))
    o = np.array(o); n = len(A); return [round(100 * np.mean(z < k)) for z in (o[:n], o[n:]) for k in (1, 3, 8, 20)]
B0 = dict(search.W)
for ch in [{}, {'e5': 1.5}, {'e5': 2}, {'e5': 3}, {'ng': .2}, {'ng': 0}, {'e5': 2, 'ng': .2}, {'e5': 3, 'ng': .3}, {'ctx': .4}, {'ctx': .8}, {'e5': 2, 'ng': .2, 'ctx': .8}, {'e5': 2, 'ng': .2, 'ctx': .4}, {'arch': .4}, {'boost': .4}]:
    search.W.clear(); search.W.update({**B0, **ch}); print(ch, 'DEV 1/3/8/20', go()[:4], 'відкладені', go()[4:], flush=True)
