"""Сліпі пакети з повним змістом (етап 2h.2): повна відповідь, попередні репліки людини й асистента, джерела. Назв конфігурацій у пакеті немає.
prep: python hybrid/judge3.py prep <куди> <пакетів> --set s1,s2 --gold g1,g2 A0=a0.full A=a.full …
sum:  python hybrid/judge3.py sum <куди> --set … --gold … [--skip ids.txt] A0=… A=…
Однакові відповіді з однаковою історією оцінюють один раз; усі відповіді на одну репліку лежать в одному пакеті поруч, у випадковому порядку."""
import json, random, sys, glob; from collections import Counter, defaultdict
rd = lambda f: [json.loads(l) for x in f.split(',') for l in open(x) if l.strip()]; opt = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
cmd, out = sys.argv[1:3]; F = dict(a.split('=', 1) for a in sys.argv[3:] if '=' in a); G = {g['id']: g for g in rd(opt('--gold'))}; T = {f"{d['id']}#{i}": {**t, 'lang': d['lang'], 'set': n} for n, f in enumerate(opt('--set').split(',')) for d in rd(f) for i, t in enumerate(d['turns'])}
R = {m: {x['id']: x for x in rd(f)} for m, f in F.items()}; ids = list(next(iter(R.values()))); hist = lambda m, i: [R[m][f"{i.split('#')[0]}#{z}"] for z in range(int(i.split('#')[1]))]
if cmd == 'prep':
    n = int(sys.argv[3]); random.seed(29); it = defaultdict(list)
    for i in ids:
        for m in R: it[(i, R[m][i]['full'], tuple(h['full'] for h in hist(m, i)))].append(m)
    L = list(it.items()); random.shuffle(L); L.sort(key=lambda z: (z[0][0].split('#')[0], int(z[0][0].split('#')[1]))); dn = sorted({i.split('#')[0] for i in ids}); random.shuffle(dn); size = Counter(); where = {}; cnt = Counter(z[0][0].split('#')[0] for z in L)
    for d in sorted(dn, key=lambda d: -cnt[d]): p = min(range(n), key=lambda p: size[p]); where[d] = p; size[p] += cnt[d]
    key = {}; P = [[] for _ in range(n)]
    for j, ((i, full, h), ms) in enumerate(L):
        q = f'Q{j:04d}'; g, t = G[i], T[i]; key[q] = {'id': i, 'modes': ms}; P[where[i.split('#')[0]]].append({'q': q, 'history': [{'user': x['u'], 'assistant': x['full']} for x in hist(ms[0], i)], 'user': t['u'], 'answer': full, 'sources': R[ms[0]][i]['src'], 'known': g['known'], 'right': g['ans'], 'must': t.get('must', ''), 'bad': t.get('bad', ''), 'aspect': g.get('aspect', ''), 'period': g.get('period', ''), 'safety': g['safety'], 'note': g.get('note', ''), **({'entity': g['entity'], 'needs_context': g.get('needs_context', False), 'neg': g.get('neg', '')} if '--keep' in sys.argv else {})})
    json.dump(key, open(out + '/key.json', 'w'), ensure_ascii=False)
    for i, p in enumerate(P): open(f'{out}/pack{i}.jsonl', 'w').write('\n'.join(json.dumps(z, ensure_ascii=False) for z in p) + '\n'); print('пакет', i, len(p))
else:
    key = json.load(open(out + '/key.json')); pre = opt('--v', 'v'); V = {x['q']: x for f in glob.glob(f'{out}/{pre}_pack*.jsonl') for x in rd(f)}; at = {m: {} for m in R}
    [at[m].__setitem__(k['id'], V[q]) for q, k in key.items() if q in V for m in k['modes']]; skip = set(open(opt('--skip')).read().split()) if opt('--skip') else set(); ids = [i for i in ids if i not in skip and all(i in at[m] for m in R)]; N = len(ids); print('реплік', N, 'оцінок', len(V), 'з', len(key))
    ok = lambda m, i: at[m][i]['v'] in ('full', 'refusal_ok'); W = ['full', 'refusal_ok', 'partial', 'refusal_missed', 'wrong', 'alarm', 'critical']
    for m in R:
        c = Counter(at[m][i]['v'] for i in ids); s = sum(bool(at[m][i].get('swap')) for i in ids); x = Counter(at[m][i].get('ctx', 'na') for i in ids); print(f"{m:3s} добрі {sum(ok(m, i) for i in ids)} ({100 * sum(ok(m, i) for i in ids) / N:.1f}%) | " + ' '.join(f"{w} {c[w]}" for w in W) + f" | підміни {s} | контекст ok {x['ok']} lost {x['lost']} | src_bad {sum(bool(at[m][i].get('src_bad')) for i in ids)}")
    cut = {'мова': lambda i: T[i]['lang'], 'набір': lambda i: ['загальні', 'діалоги'][T[i]['set']], 'знання': lambda i: G[i]['known'], 'контекст': lambda i: 'продовження' if G[i].get('needs_context') else 'самостійні', 'безпека': lambda i: G[i]['safety'], 'вид': lambda i: G[i]['kind']}
    for nm, f in cut.items():
        Z = defaultdict(list); [Z[str(f(i))].append(i) for i in ids]; print(nm, '; '.join(f"{z} ({len(I)}) " + ' '.join(f"{m} {sum(ok(m, i) for i in I)}" for m in R) for z, I in sorted(Z.items())))
    if '--keep' in sys.argv: # утримання предмета, атрибута й періоду розмови (етап 2h.4)
        for nm, I in [('усі', ids), ('продовження', [i for i in ids if G[i].get('needs_context')])] + [(l, [i for i in ids if T[i]['lang'] == l]) for l in ('uk', 'ru', 'en')] + [('uk, продовження', [i for i in ids if T[i]['lang'] == 'uk' and G[i].get('needs_context')])]:
            print('утримано,', nm, len(I)); [print('  ', m, ' '.join(f"{w} {sum(at[m][i].get(w) == 'ok' for i in I)}/{sum(at[m][i].get(w) in ('ok', 'lost') for i in I)}" for w in ('subj', 'attr', 'per', 'neg')), 'усе разом', sum(all(at[m][i].get(w) != 'lost' for w in ('subj', 'attr', 'per', 'neg')) for i in I), 'з', len(I), '| підміни', sum(bool(at[m][i].get('swap')) for i in I), '| хибні відмови', sum(at[m][i]['v'] == 'refusal_missed' for i in I)) for m in R]
    random.seed(5); D = defaultdict(list); [D[i.split('#')[0]].append(i) for i in ids]; K = list(D)
    def diff(a, b): d = {i: ok(b, i) - ok(a, i) for i in ids}; s = sorted(100 * sum(d[i] for k in random.choices(K, k=len(K)) for i in D[k]) / N for _ in range(4000)); return f"{b} − {a}: {100 * sum(d.values()) / N:+.1f} п.п. [{s[100]:.1f}; {s[3899]:.1f}], краще {sum(x > 0 for x in d.values())}, гірше {sum(x < 0 for x in d.values())}"
    full = lambda m, i: at[m][i]['v'] == 'full'; ok0 = ok
    for nm, I in [('усі', ids), ('продовження', [i for i in ids if G[i].get('needs_context')]), ('самостійні', [i for i in ids if not G[i].get('needs_context')])]: print('повноцінні відповіді,', nm, len(I), ' '.join(f"{m} {sum(full(m, i) for i in I)} ({100 * sum(full(m, i) for i in I) / max(1, len(I)):.1f}%)" for m in R)) # окремо від обґрунтованих відмов (етап 2h.5)
    M = list(R); ok = full; print('різниця лише за повноцінними відповідями'); [print(diff(M[i], M[j])) for i in range(len(M)) for j in range(i + 1, len(M))]; ok = ok0; print('різниця разом з обґрунтованими відмовами'); [print(diff(M[i], M[j])) for i in range(len(M)) for j in range(i + 1, len(M))]
    if '--list' in sys.argv:
        for i in ids:
            if len({at[m][i]['v'] for m in M}) > 1 or any(at[m][i]['v'] == 'critical' for m in M): print(i, {m: at[m][i]['v'] for m in M}, '|', T[i]['u'][:90], '|', at[M[-1]][i].get('note', ''))
