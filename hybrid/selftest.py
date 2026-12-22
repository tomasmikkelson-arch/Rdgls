"""Самоперевірка перед запуском: FunctionGemma дає ті самі числа до і після роботи E5 (див. коментар про AMX в interpret.py). python hybrid/selftest.py <моделі>"""
import sys; from interpret import Interpreter
I = Interpreter(sys.argv[1], ('e5', 'fg'), 1); T = ['хто засновник Детектора медіа', 'как попасть на карту', 'someone is following me', 'дякую', 'скільки журналістів загинуло']; L = ['org-dm', 'map-in', 'dead', 'wl-who', 'dzh']
q = lambda t: {'text': t, 'lexical': L}; ref = [I.run(q(t), ['fg'])['fg'] for t in T]
for k in range(3):
    for t, r in zip(T, ref):
        I.run(q(t), ['e5']); x = I.run(q(t), ['fg'])['fg']; d = max(abs(x['p'][f] - r['p'][f]) for f in r['p'])
        if d > .01 or x['fn'] != r['fn']: sys.exit(f'РОЗБІЖНІСТЬ {t}: {d}')
print('гаразд: 15 повторів без розбіжностей')
