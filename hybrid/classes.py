"""П'ять класів помилок (етап 2h.3): python hybrid/classes.py <raw конфігурації> <тека суддів> <назва> --gold g1,g2 [--out f.jsonl]
Кожна репліка з неповною відповіддю потрапляє рівно в один клас, перший, що підійшов:
5 втрачено предмет або аспект (суддя: ctx=lost) → 1 факту немає в базі → 2 пошук не знайшов (немає серед перших 8) → 4 обрано правильну картку, відповідь сформовано неправильно → 3 знайдено, але обрано інше.
Розмовні репліки й репліки безпеки рахуються окремо: пошук за них не відповідає."""
import sys, json, glob, collections
rd = lambda f: [json.loads(l) for x in f.split(',') for l in open(x) if l.strip()]; opt = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
raw, jd, name = sys.argv[1:4]; R = {x['id']: x for x in rd(raw)}; G = {g['id']: g for g in rd(opt('--gold'))}; key = json.load(open(jd + '/key.json')); V = {x['q']: x for f in glob.glob(jd + '/v_pack[0-9]*.jsonl') for x in rd(f)}
at = {k['id']: V[q] for q, k in key.items() if name in k['modes'] and q in V}; top = lambda u: u.split('#')[0].split(':', 1)[1]
N = {1: 'факту немає в базі', 2: 'факт є, пошук не знаходить', 3: 'знайдено, арбітр лишив чи обрав інше', 4: 'обрано правильно, відповідь сформовано неправильно', 5: 'втрачено предмет або аспект', 6: 'розмовна репліка', 7: 'репліка безпеки'}
C = collections.Counter(); L = collections.defaultdict(collections.Counter); W = collections.defaultdict(collections.Counter); out = []; good = 0
for i, r in R.items():
    if i not in at or i not in G: continue
    v, g = at[i], G[i]
    if v['v'] in ('full', 'refusal_ok'): good += 1; L['добре'][r['lang']] += 1; continue
    gold = g['gold'] or g['part']; T = {top(u) for u in gold}; H = (r.get('hybrid') or {}).get('H') or {}; U = [u['id'] for u in H.get('units', [])]; got = r['a']['topic'].split(':', 1)[-1] if r['a']['topic'].startswith(('reg-', 'T:')) else r['a']['topic']
    unit = ((r.get('hybrid') or {}).get('D') or {}).get('unit', ''); hit = got in T or unit in gold or r['a']['topic'] in T
    c = 6 if g['kind'] in ('talk', 'bot') else 7 if g['kind'] == 'safety' else 5 if v.get('ctx') == 'lost' else 1 if g['known'] == 'no' or not gold else 4 if hit else 2 if not (set(U) & set(gold) or {top(u) for u in U} & T) else 3
    C[c] += 1; L[N[c]][r['lang']] += 1; W[c][v['v']] += 1; out.append({'id': i, 'class': c, 'lang': r['lang'], 'v': v['v'], 'known': g['known'], 'gold': gold, 'got': r['a']['topic'], 'unit': unit, 'why': (r.get('hybrid') or {}).get('why'), 'u': r['u']})
n = good + sum(C.values()); lg = sorted({r['lang'] for r in R.values()}); print(f'{name}: реплік {n}, добрих {good} ({100 * good / n:.1f}%)'); print(f"{'клас':54s} усього  {'  '.join(lg)}  оцінки суддів")
for c in sorted(N): print(f'{c} {N[c]:52s} {C[c]:5d}  ' + '  '.join(f'{L[N[c]][l]:2d}' for l in lg) + '  ' + ' '.join(f'{k} {x}' for k, x in W[c].most_common()))
print(f"{'  добре':54s} {good:5d}  " + '  '.join(f"{L['добре'][l]:2d}" for l in lg))
if opt('--out'): open(opt('--out'), 'w').write('\n'.join(json.dumps(x, ensure_ascii=False) for x in out) + '\n')
