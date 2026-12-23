"""Експеримент масштабування індексу (етап 2h.3): що буде з пошуком, пам'яттю й швидкістю, коли бази стане в 2, 5, 20 разів більше.
python hybrid/scale.py <моделі> --archive archive/index.json --req r.jsonl --gold g.jsonl --work <тека> [--e5 e5-ft] [--sizes 1,2,5,20] [--embed лише порахувати вектори]
Постійну базу не змінює: усе пише в --work. Додані одиниці трьох видів, id починається з X:
  X:a  справжні статті архіву ІМІ, яких в індексі немає (заголовок і анотація)
  X:n  «близнюки» карток: той самий текст про вигадану сутність або інший рік. Найважчий випадок: майбутня база матиме багато схожих карток
  X:s  синтетика для останнього розміру: заголовок однієї статті, текст іншої, вектор складено з двох справжніх векторів із шумом. Для якості пошуку це лише наближення, для пам'яті й швидкості різниці немає"""
import sys, json, os, time, re, random, collections, hashlib, resource; import numpy as np; from os.path import dirname, abspath, join; sys.path.insert(0, dirname(abspath(__file__)))
from e5 import E5; from search import Search, fold
opt = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
rd = lambda f: [json.loads(l) for x in f.split(',') for l in open(x) if l.strip()]
card = lambda u: u.split('#')[0].replace('F:', 'T:')
SUR = 'Вербенський Кропивний Залужняк Мостепан Дібровчук Терешня Луговенко Смерічко Полинюк Яворовецький'.split(); NAM = 'Богдана Мирослав Зоряна Любомир Орися Тимофій Соломія Северин Уляна Лукаш'.split()
MED = ['Стожари', 'Вежа Медіа', 'Перший рядок', 'Крайнеба', 'Новий обрій', 'Дзвін-інфо', 'Слобідський час', 'Терен', 'Південна хвиля', 'Маяк новин']
def twins(U, n, rnd):
    """близнюк: інша власна назва в заголовку й тексті, інший рік. Решта слів ті самі"""
    B = [u for u in U if u['kind'] in ('topic', 'person', 'org', 'stat', 'map') and len(u['text']) > 40]; o = []
    while len(o) < n:
        u = B[len(o) % len(B)]; k = rnd.randrange(10); t, x, al = u['title'], u['text'], list(u['alias'][:4]); N = NAM[k] + ' ' + SUR[rnd.randrange(10)]; M = MED[rnd.randrange(10)]
        P = [w for w in re.findall(r'[А-ЯІЇЄҐ][а-яіїєґ’]+ [А-ЯІЇЄҐ][а-яіїєґ’]+', t + ' ' + x)][:3]; Q = re.findall(r'«([^»]{3,30})»', t + ' ' + x)[:2]
        def sub(s):
            for p in P: s = s.replace(p, N)
            for q in Q: s = s.replace(q, M)
            return re.sub(r'\b(20[12]\d)\b', lambda m: str(int(m[1]) - 11), s)
        t2, x2 = sub(t), sub(x)
        if t2 == t: t2 = t + ' (' + M + ')'
        o.append({**u, 'id': f'X:n{len(o)}', 'topic': f'x-n{len(o)}', 'ent': 'x:' + N, 'title': t2, 'text': x2, 'alias': [sub(a) + ' ' + M for a in al], 'period': '', 'src': []})
    return o
def extra(U, arch, big, seed=7):
    rnd = random.Random(seed); have = {u['id'][2:] for u in U if u['id'].startswith('A:')}; A = [z for z in json.load(open(arch))['items'] if z['u'] not in have and z.get('s') and len(z['s']) > 60]; rnd.shuffle(A)
    R = [{'ent': '', 'asp': '', 'period': z['d'][:4], 'alias': [], 'src': [z['u']], 'id': f'X:a{i}', 'kind': 'arch', 'topic': 'x-' + z['k'], 'title': z['t'], 'date': z['d'], 'text': z['s'][:400]} for i, z in enumerate(A)]
    T = twins(U, len(U) // 2, rnd); return R, T, rnd
def mix(U, R, T, k):
    """k разів від постійного обсягу. Чверть доданого, але не більше ніж є, це близнюки, решта справжні статті"""
    need = int(len(U) * (k - 1)); a = min(len(T), need // 4); return U + T[:a] + R[:need - a], max(0, need - a - len(R))
class Emb:
    """вектори за текстом із файла, щоб кожен розмір не рахувати наново"""
    def __init__(s, e5, f): s.e5, s.f, s.sha = e5, f, e5.sha; z = np.load(f, allow_pickle=False) if os.path.exists(f) else None; s.V = z['V'] if z is not None else np.zeros((0, 384), np.float32); s.at = {k: i for i, k in enumerate(z['K'])} if z is not None else {}
    key = staticmethod(lambda t: hashlib.sha1(t.encode()).hexdigest()[:20])
    def embed(s, X):
        K = [s.key(x) for x in X]; miss = list({k: i for i, k in enumerate(K) if k not in s.at}.values()); new = 0 # однакові тексти рахуємо раз
        for b in range(0, len(miss), 512):
            part = miss[b:b + 512]; order = sorted(part, key=lambda i: len(X[i])); v = s.e5.embed([X[i] for i in order]); base = len(s.V); s.V = np.vstack([s.V, v])
            for j, i in enumerate(order): s.at[K[i]] = base + j
            new += len(part)
            if len(X) > 50: s.save()
        return s.V[[s.at[k] for k in K]]
    def save(s): K = [None] * len(s.at); [K.__setitem__(i, k) for k, i in s.at.items()]; np.savez(s.f + '.tmp.npz', K=np.array(K), V=s.V); os.replace(s.f + '.tmp.npz', s.f)
rss = lambda: next(int(l.split()[1]) / 1024 for l in open('/proc/self/status') if l.startswith('VmRSS'))
def main():
    M, W = sys.argv[1], opt('--work'); os.makedirs(W, exist_ok=True); U = rd(join(M, 'index/units.jsonl')); R, T, rnd = extra(U, opt('--archive'), 1); S = [float(x) for x in opt('--sizes', '1,2,5,20').split(',')]
    e = Emb(E5(join(M, opt('--e5', 'e5-ft')), int(opt('--threads', '3'))), join(W, 'emb.npz'))
    PF = join(M, 'index/paraphrases.jsonl'); PF = PF if os.path.exists(PF) else None # ті самі додаткові запитання, що й у службі
    if '--write' in sys.argv: L, _ = mix(U, R, T, float(opt('--write'))); d = join(W, 'index'); os.makedirs(d, exist_ok=True); open(join(d, 'units.jsonl'), 'w').writelines(json.dumps(u, ensure_ascii=False) + '\n' for u in L); print('записано', len(L), join(d, 'units.jsonl')); return
    if '--embed' in sys.argv: k = float(opt('--embed')); L, _ = mix(U, R, T, k); Search(e, tmp(W, L), W, PF); e.save(); print('вектори готові', len(e.at)); return
    G = {g['id']: g for g in rd(opt('--gold'))}; Q = [r for r in rd(opt('--req')) if G.get(r['id'], {}).get('gold') and G[r['id']]['kind'] in ('fact', 'safety')]; out = []; base = None
    print(f'реплік {len(Q)}\n{"одиниць":>8s} {"МБ":>6s} {"мс":>6s}  R@1 R@3 R@8   uk@1 ru@1 en@1  зайве@1 (близнюк/стаття/синтетика)  зайве на місці правильного')
    for k in S:
        m0 = rss(); L, syn = mix(U, R, T, k)
        if syn: # векторів і текстів бракує: складаємо
            v = e.embed(['passage: ' + u['title'] + '. ' + u['text'][:900] for u in R]); g = np.random.default_rng(3); a, b = g.integers(0, len(R), syn), g.integers(0, len(R), syn); w = g.uniform(.35, .65, (syn, 1)).astype(np.float32); z = w * v[a] + (1 - w) * v[b] + g.normal(0, .008, (syn, v.shape[1])).astype(np.float32); z /= np.linalg.norm(z, axis=1, keepdims=True); N = [{**R[a[i]], 'id': f'X:s{i}', 'topic': f'x-s{i}', 'text': R[b[i]]['text']} for i in range(syn)]
            K = [e.key('passage: ' + u['title'] + '. ' + u['text'][:900]) for u in N]; n0 = len(e.V); e.V = np.vstack([e.V, z]); [e.at.setdefault(q, n0 + i) for i, q in enumerate(K)]; L = L + N
        t0 = time.time(); s = Search(e, tmp(W, L), W, PF); t1 = time.time() - t0; [os.remove(join(W, f)) for f in os.listdir(W) if re.match(r'units-.*\.npz', f)]
        V = [e.e5.embed(['query: ' + q for q, _ in s.variants(r['q'])]) for r in Q]; t0 = time.time(); X = [s.rank(r['q'], n=60, vec=v) for r, v in zip(Q, V)]; ms = 1000 * (time.time() - t0) / len(Q); H = collections.Counter(); by = collections.defaultdict(list); top = []
        for r, x in zip(Q, X):
            c = list(dict.fromkeys(card(i[0]) for i in x)); g = {card(i) for i in G[r['id']]['gold']}; p = next((i for i, y in enumerate(c) if y in g), 99); by[r['lang']].append(p == 0); top.append((x[0][0], p == 0))
            for q in (1, 3, 8): H[q] += p < q
        n = len(Q); ex = collections.Counter(t[0][:3] for t in top if t[0].startswith('X:')); base = base or top; lost = sum(b[1] and t[0].startswith('X:') for b, t in zip(base, top)); vec = (s.P.nbytes + s.Q.nbytes) * 2 / 1e6; o = {'units': len(L), 'k': k, 'rss_mb': round(rss()), 'vec_mb': round(vec), 'build_s': round(t1, 1), 'rank_ms': round(ms, 1), **{f'R{q}': round(100 * H[q] / n, 1) for q in (1, 3, 8)}, **{l: round(100 * float(np.mean(v)), 1) for l, v in by.items()}, 'extra1': dict(ex), 'lost_to_extra': lost, 'n': n}; out.append(o)
        print(f"{o['units']:8d} {o['vec_mb']:6d} {o['rank_ms']:6.1f}  {o['R1']:4.0f} {o['R3']:4.0f} {o['R8']:4.0f}   {o.get('uk', 0):4.0f} {o.get('ru', 0):4.0f} {o.get('en', 0):4.0f}  {sum(ex.values()):4d} ({ex['X:n']}/{ex['X:a']}/{ex['X:s']})  {lost}", flush=True); del s
    json.dump(out, open(join(W, 'scale.json'), 'w'), ensure_ascii=False, indent=1)
def tmp(W, L): f = join(W, 'units.tmp.jsonl'); open(f, 'w').writelines(json.dumps(u, ensure_ascii=False) + '\n' for u in L); return f
if __name__ == '__main__': main()
