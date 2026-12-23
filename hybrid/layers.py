"""Ранги правильної одиниці без порогів (етап 2h.6): python hybrid/layers.py МОДЕЛІ --e5 e5-ft --gold g1,g2 --out ranks.jsonl o1.jsonl o2.jsonl …
Вхід: вихід layers.mjs. Для кожного режиму N, G, S: ранг найкращої з правильних одиниць серед УСІХ одиниць у трьох пошуках (слова, E5, разом) та перші 20 ID."""
import sys, json, collections; from os.path import dirname, abspath, join; sys.path.insert(0, dirname(abspath(__file__)))
from e5 import E5; from search import Search
opt = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
rd = lambda f: [json.loads(l) for x in f.split(',') for l in open(x) if l.strip()]; key = lambda i: i if '#' in i else '#'.join(i.rsplit('.', 1)); topic = lambda u: u.split('#')[0].replace('F:', 'T:')
if __name__ == '__main__':
    M = sys.argv[1]; s = Search(E5(join(M, opt('--e5', 'e5-ft')), 1), join(M, 'index/units.jsonl'), join(M, 'index')); G = {key(g['id']): g for g in rd(opt('--gold'))}; I = [a for a in sys.argv[2:] if a.endswith('.o')]; o = open(opt('--out'), 'w'); K = collections.defaultdict(list); have = set(s.ids)
    for r in (r for f in I for r in rd(f)):
        g = G.get(r['id']); 
        if r['m'] == 'U' or not g or not r.get('req'): continue
        gold = [u for u in g['gold'] if u in have]; z = {'id': r['id'], 'm': r['m'], 'miss': [u for u in g['gold'] if u not in have]}
        for nm, use, filt, ctx in (('слова', ('bm', 'ng'), True, True), ('E5', ('e5',), True, True), ('разом', ('bm', 'ng', 'e5'), True, True)):
            L = [x[0] for x in s.rank(r['req'], use, 400, filt=filt, ctx=ctx)]; z[nm] = min((L.index(u) + 1 for u in gold if u in L), default=0); T = list(dict.fromkeys(map(topic, L))); z[nm + '_т'] = min((T.index(topic(u)) + 1 for u in gold if topic(u) in T), default=0)
            if nm == 'разом': z['top'] = L[:20]
        o.write(json.dumps(z, ensure_ascii=False) + '\n')
        if gold and g['kind'] in ('fact', 'safety'): K[(r['m'], 'продовження' if g.get('needs_context') else 'самостійні')].append(z)
    for k in sorted(K):
        for nm in ('слова', 'E5', 'разом', 'разом_т'): L = [z[nm] for z in K[k]]; print(*k, len(L), f'{nm:8s}', ' '.join(f'R@{n} {100 * sum(0 < x <= n for x in L) / len(L):.0f}' for n in (1, 5, 10, 20)), 'поза 400:', sum(x == 0 for x in L))
