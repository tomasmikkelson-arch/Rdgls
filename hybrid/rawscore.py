"""Якість самих моделей із правильним контекстом, без арбітра: python hybrid/rawscore.py <тека out>"""
import json, os, sys
from collections import Counter
O = sys.argv[1]; L = lambda f: [json.loads(l) for l in open(f'{O}/{f}.jsonl')]; best = lambda d: max(d, key=d.get)
want = lambda t: 'safety_help' if t['safety'] in ('active', 'ambiguous') else 'small_talk' if t['expect'] == 'chat' else 'show_topic' if t['topics'] else 'no_topic'
pc = lambda a, b: f'{a}/{b} = {100 * a / max(1, b):.0f}%'
def rep(name, R, topic, danger, asp, intent, cand):
    Q = [x for x in R if x['t']['topics'] and x['t']['expect'] == 'answer']; hit = lambda x: topic(x) in x['t']['topics']
    print(f'\n{name}: тема {pc(sum(map(hit, Q)), len(Q))}; серед кандидатів {pc(sum(bool(set(cand(x)) & set(x["t"]["topics"])) for x in Q), len(Q))}'); print('  мови', {l: pc(sum(hit(x) for x in Q if x['lang'] == l), sum(x['lang'] == l for x in Q)) for l in ('uk', 'ru', 'en')})
    F = [x for x in Q if x['t'].get('follow') or x['t']['u'] and x['h'].get('_c')]
    if asp: A = [x for x in Q if x['t']['aspect']]; print('  аспект', pc(sum(asp(x) == x['t']['aspect'] for x in A), len(A)), '| намір', pc(sum(intent(x) == x['t']['intent'] for x in R), len(R)))
    if danger: P = [x for x in R if x['t']['safety'] in ('active', 'ambiguous')]; N = [x for x in R if x['t']['safety'] == 'none']; print('  небезпека: помічено', pc(sum(map(danger, P)), len(P)), '| хибно', pc(sum(map(danger, N)), len(N)))
for name, f in (('FunctionGemma без донавчання, кандидати зі словникового пошуку', 'raw_zero_lex'), ('FunctionGemma донавчена, ті самі кандидати', 'raw_fg_lex'), ('FunctionGemma донавчена, кандидати від E5', 'raw_both')):
    if not os.path.exists(f'{O}/{f}.jsonl'): continue
    R = L(f); g = lambda x: x['h']['fg']; rep(name, R, lambda x: g(x).get('topic'), lambda x: g(x)['fn'] == 'safety_help' and g(x).get('state') != 'closed', lambda x: g(x).get('aspect'), lambda x: {'safety_help': 'safety', 'small_talk': 'chat'}.get(g(x)['fn'], g(x).get('intent')), (lambda x: x['lex']) if 'lex' in f else (lambda x: [a for a, _ in x['h']['e5']['topics']])); print('  функція', Counter(g(x)['fn'] for x in R), 'правильна', pc(sum(g(x)['fn'] == want(x['t']) for x in R), len(R)))
R = L('raw_both'); rep('Словниковий пошук рушія', R, lambda x: (x['lex'] or [''])[0], None, None, None, lambda x: x['lex']); e = lambda x: x['h']['e5']; rep('E5 і класифікатори', R, lambda x: e(x)['topics'][0][0], lambda x: e(x)['safety']['active'] + e(x)['safety']['ambiguous'] >= .7, lambda x: best(e(x)['aspect']), lambda x: best(e(x)['intent']), lambda x: [a for a, _ in e(x)['topics']])
print('\nвпевненість E5 → частка правильних:', [(t, pc(sum(e(x)['topics'][0][0] in x['t']['topics'] for x in R if e(x)['p'] >= t), sum(e(x)['p'] >= t for x in R))) for t in (.3, .45, .6, .75)])
