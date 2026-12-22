"""Якість пошуку: python hybrid/recall.py <моделі> --req r.jsonl[,…] --gold g.jsonl[,…] [--by lang]. Рахуються репліки kind=fact|safety з непорожнім gold."""
import sys, json, time, collections; import numpy as np; from os.path import dirname, abspath, join; sys.path.insert(0, dirname(abspath(__file__)))
from e5 import E5; from search import Search
opt = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
rd = lambda f: [json.loads(l) for x in f.split(',') for l in open(x) if l.strip()]; topic = lambda u: u.split('#')[0].replace('F:', 'T:')
def main():
    M = sys.argv[1]; s = Search(E5(join(M, opt('--e5', 'multilingual-e5-small')), 2), join(M, 'index/units.jsonl'), join(M, 'index'), opt('--extra')); G = {g['id']: g for g in rd(opt('--gold'))}; R = [r for r in rd(opt('--req')) if G.get(r['id'], {}).get('gold') and G[r['id']]['kind'] in ('fact', 'safety')]
    print('реплік', len(R)); CF = [('BM25', ('bm',), 0, 0), ('n-грами', ('ng',), 0, 0), ('E5', ('e5',), 0, 0), ('BM25+n-грами', ('bm', 'ng'), 0, 0), ('усі, RRF', ('bm', 'ng', 'e5'), 0, 0), ('E5 + контекст', ('e5',), 0, 1), ('усі + контекст', ('bm', 'ng', 'e5'), 0, 1), ('усі + контекст + сутність', ('bm', 'ng', 'e5'), 1, 1)]
    for lvl, f in (('точна одиниця', lambda u: u), ('картка', topic)):
        print(f'\n{lvl:28s} R@1   R@3   R@8   R@20  MRR   мс')
        for name, use, filt, ctx in (CF[-3:] if '--short' in sys.argv else CF):
            K = collections.Counter(); m = 0; t0 = time.time(); by = collections.defaultdict(list)
            for r in R:
                L = [f(x[0]) for x in s.rank(r['q'], use, 60, filt=filt, ctx=ctx)]; L = list(dict.fromkeys(L)); g = {f(x) for x in G[r['id']]['gold']}; p = next((i for i, x in enumerate(L) if x in g), 99); m += 1 / (p + 1) if p < 99 else 0; by[r['lang']].append(p < 8)
                for k in (1, 3, 8, 20): K[k] += p < k
            n = len(R); print(f'{name:28s}', '  '.join(f'{100 * K[k] / n:4.0f}' for k in (1, 3, 8, 20)), f' {m / n:.2f}  {1000 * (time.time() - t0) / n:4.0f}', ' '.join(f'{k}:{100 * np.mean(v):.0f}' for k, v in sorted(by.items())))
if __name__ == '__main__': main()
