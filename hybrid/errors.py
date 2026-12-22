"""Причини помилок по репліках (етап 2h.1): python hybrid/errors.py <тека 2h> <тека diag> [--search файл ранжування]
Кожна невдала відповідь рушія (режим A етапу 2h, сліпі судді) потрапляє рівно в один клас, перший, що підійшов:
немає знання → розмовна репліка → oracle теж не відповів повністю → втрачено контекст → правильна картка, але не те з неї → правильна картка була серед кандидатів, обрано іншу → картки не було серед кандидатів."""
import sys, json, glob, collections
H, D = sys.argv[1:3]; L = lambda f: [json.loads(l) for l in open(f) if l.strip()]
G = {g['id']: g for f in 'ab' for g in L(f'{D}/gold_{f}.jsonl')}; R = {x['id']: x for x in L(f'{D}/req_old.jsonl')}; A = {x['id']: x for x in L(f'{H}/out/A.jsonl')}; OV = {x['id']: x['v'] for x in L(f'{D}/oracle_verdicts.jsonl')}
key = json.load(open(H + '/judge/key.json')); V = [{x['q']: x for f in glob.glob(f'{H}/judge/j{n}_pack?.jsonl') for x in L(f)} for n in (1, 2)]; at = {k['id']: q for q, k in key.items() if 'A' in k['modes']}
top = lambda u: u.split('#')[0].split(':', 1)[1]; good = {'full', 'refusal_ok'}; C = collections.Counter(); RM = collections.Counter(); K = collections.Counter(); out = open(D + '/errors.jsonl', 'w')
for i, g in G.items():
    v = [V[n][at[i]] for n in (0, 1)]
    if all(x['v'] in good for x in v): C['добра відповідь'] += 1; continue
    gt = {top(u) for u in g['gold']}; a = A[i]['a']; miss = v[0]['v'] == 'refusal_missed'
    c = 'немає знання в базі' if g['known'] == 'no' or not g['gold'] and g['kind'] in ('fact', 'safety') else 'розмовна репліка чи про бота' if g['kind'] in ('talk', 'bot') else 'картки замало навіть з oracle' if OV.get(i) not in ('full', None) and i not in ('HA-01#0', 'HA-08#1', 'HA-31#2', 'HB-16#2') else 'втрачено контекст' if g['needs_context'] and any(x['ctx'] == 'lost' for x in v) else 'правильна картка, не той факт' if a['topic'] in gt else 'обрано не того кандидата' if gt & set(R[i]['q']['lexical']) else 'картки немає серед кандидатів'
    C[c] += 1; RM[c] += miss; K[c, g['known']] += 1; out.write(json.dumps({'id': i, 'class': c, 'verdict': [x['v'] for x in v], 'gold': g['gold'], 'got': a['topic'], 'old_label_ok': g['old_ok']}, ensure_ascii=False) + '\n')
print('усього', len(G), '| неправильна стара розмітка', sum(not g['old_ok'] for g in G.values())); print(f"{'клас':34s} реплік | з них «відмова, хоча відповідь є»")
for c, n in C.most_common(): print(f'{c:34s} {n:4d} | {RM[c]}', {k[1]: x for k, x in K.items() if k[0] == c})
