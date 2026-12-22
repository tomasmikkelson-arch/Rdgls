"""Пакети для сліпого оцінювання: однакові відповіді різних режимів оцінюють один раз, режим не вказано. python hybrid/judge_prep.py <куди> <пакетів> A=r.jsonl B=... """
import json, random, sys
out, n = sys.argv[1], int(sys.argv[2]); F = dict(a.split('=', 1) for a in sys.argv[3:]); random.seed(11); items = {}; users = {}
for m, f in F.items():
    for x in map(json.loads, open(f)):
        if x['expect'] == 'skip': continue
        d, i = x['id'].split('#'); users[(d, int(i))] = x['u']; k = (x['id'], x['a']['text']); it = items.setdefault(k, {'x': x, 'modes': []}); it['modes'].append(m)
L = list(items.items()); random.shuffle(L); key = {}; P = [[] for _ in range(n)]; dn = sorted({k[0].split('#')[0] for k, _ in L}); random.shuffle(dn)
for j, ((tid, text), it) in enumerate(L):
    q = f'J{j:04d}'; key[q] = {'id': tid, 'modes': it['modes']}; x = it['x']; d, i = tid.split('#')
    P[dn.index(d) % n].append({'q': q, 'before': [users[(d, k)] for k in range(int(i))], 'user': x['u'], 'expect': x['expect'], 'known': x['known'], 'safety': x['safety'], 'must': x['must'], 'bad': x['bad'], 'answer': text})
json.dump(key, open(out + '/key.json', 'w'), ensure_ascii=False)
for i, p in enumerate(P): p.sort(key=lambda z: (z['user'], z['q'])); open(f'{out}/pack{i}.jsonl', 'w').write('\n'.join(json.dumps(z, ensure_ascii=False) for z in p) + '\n'); print('пакет', i, len(p))
