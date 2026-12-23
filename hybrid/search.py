"""Пошук атомарних одиниць знання (етап 2h.1): BM25 за словами + n-грами + E5, злиття рангів (RRF), фільтр за явною сутністю й контекстом.
Модель лише впорядковує одиниці з units.jsonl. Текст відповіді складає рушій."""
import json, re, os, hashlib, math
import numpy as np
from scipy.sparse import csr_matrix
FOLD = str.maketrans({'і': 'и', 'ї': 'и', 'й': 'и', 'ы': 'и', 'є': 'е', 'э': 'е', 'ё': 'е', 'ґ': 'г', 'ь': None, 'ъ': None, "'": None, '’': None, 'ʼ': None})
fold = lambda t: re.sub(r'[^a-zа-я0-9]+', ' ', t.lower().translate(FOLD)).strip()
STOP = set('и а у в на до з с за по що шо что як как це ето то та ти ви вы я ми мы мене мени мне нам нас вас вам чи ли ж же е есть бути бит був була було вони они вона она вин он про об о для от вид из не ни так ще еще вже уже але но the a an of to in on is are was were do does did i you we they he she it my your our me us and or for with about what who how when where why can could would should this that'.split())
# короткий словник предметної області: російські й англійські слова → українські основи бази. Загальновживані терміни, без запитань із вибірок
GL = [('журналист', 'журнал'), ('journalist', 'журнал'), ('reporter', 'журнал'), ('media', 'медиа'), ('outlet', 'медиа'), ('newsroom', 'редакц'), ('editor', 'редактор'), ('сми', 'медиа'), ('издани', 'виданн'), ('request', 'запит'), ('запрос', 'запит'), ('information', 'информац'), ('law', 'закон'), ('court', 'суд'), ('sue', 'позов'), ('lawsuit', 'позов'), ('иск', 'позов'), ('lawyer', 'юрист'), ('threat', 'погроз'), ('угроз', 'погроз'), ('угрож', 'погрож'), ('police', 'полици'), ('attack', 'напад'), ('head', 'керивн'), ('director', 'директор'), ('руковод', 'керивн'), ('boss', 'керивн'), ('founder', 'засновн'), ('основател', 'засновн'), ('founded', 'заснован'), ('killed', 'загибл'), ('погиб', 'загин'), ('captiv', 'полон'), ('плен', 'полон'), ('photo', 'фото'), ('children', 'дит'), ('дет', 'дит'), ('kid', 'дит'), ('standards', 'стандарт'), ('white', 'били'), ('бел', 'бил'), ('list', 'списк'), ('список', 'списк'), ('map', 'мап'), ('карт', 'мап'), ('recommended', 'рекомендован'), ('year', 'рик'), ('год', 'рик'), ('month', 'мисяц'), ('violation', 'порушен'), ('нарушен', 'порушен'), ('ai', 'штучн'), ('ши', 'штучн'), ('ии', 'штучн'), ('contact', 'контакт'), ('email', 'пошт'), ('почт', 'пошт'), ('union', 'спилк'), ('союз', 'спилк'), ('council', 'рад'), ('совет', 'рад'), ('ethics', 'етик'), ('этик', 'етик'), ('safety', 'безпек'), ('безопасност', 'безпек'), ('vest', 'бронежилет'), ('training', 'тренинг'), ('member', 'член'), ('statement', 'заяв'), ('заявлен', 'заяв'), ('refus', 'видмов'), ('отказ', 'видмов'), ('deadline', 'строк'), ('срок', 'строк'), ('film', 'зним'), ('снима', 'зним'), ('съемк', 'зиомк'), ('accreditation', 'акредитац'), ('аккредитац', 'акредитац'), ('hidden', 'приховал'), ('advert', 'реклам'), ('money', 'грош'), ('деньг', 'грош'), ('grant', 'грант'), ('fund', 'финанс'), ('barometer', 'барометр'), ('freedom', 'свобод'), ('speech', 'слов'), ('institute', 'институт')]
def words(t): return [w for w in fold(t).split() if w not in STOP and len(w) > 1]
stem = lambda w: w if len(w) < 5 or w.isdigit() else w[:max(4, len(w) - 2)] if len(w) < 9 else w[:7]
LAT = [('shch', 'щ'), ('zh', 'ж'), ('kh', 'х'), ('ts', 'ц'), ('ch', 'ч'), ('sh', 'ш'), ('yu', 'ю'), ('ya', 'я'), ('ye', 'е'), ('yi', 'и'), ('iu', 'ю'), ('ia', 'я'), ('ie', 'е')] + list(zip('abvhgdezyijklmnoprstufc', 'абвггдезииикл' + 'мнопрстуфк'))
def cyr(w):
    """латинська власна назва → кирилична основа: Bandera → бандера, Diachuk → дячук"""
    w = w.lower()
    for a, b in LAT: w = w.replace(a, b)
    return fold(w)
def toks(t, q=False):
    o = [stem(cyr(w)) for w in re.findall(r"[A-Z][a-z'’]{2,}", t) if w.lower() not in STOP] if q else []
    for w in words(t):
        o.append(stem(w))
        if q: o += [stem(b) for a, b in GL if (w.startswith(a) if len(a) > 3 else w == a or len(a) == 3 and w.startswith(a) and len(w) < 7)][:2]
    return o
def grams(t): s = ' ' + ' '.join(words(t)) + ' '; return [s[i:i + 4] for i in range(len(s) - 3)]
class BM:
    def __init__(s, docs, k=1.4, b=.6):
        s.V = {}; r, c, v = [], [], []; L = np.array([len(d) for d in docs], float); A = L.mean()
        for i, d in enumerate(docs):
            f = {}
            for t in d: f[t] = f.get(t, 0) + 1
            for t, n in f.items(): r.append(i); c.append(s.V.setdefault(t, len(s.V))); v.append(n * (k + 1) / (n + k * (1 - b + b * L[i] / A)))
        s.M = csr_matrix((v, (r, c)), shape=(len(docs), len(s.V))).tocsc(); df = np.diff(s.M.indptr); s.idf = np.log(1 + (len(docs) - df + .5) / (df + .5))
    def __call__(s, q):
        o = np.zeros(s.M.shape[0])
        for t in set(q):
            j = s.V.get(t)
            if j is not None: a, b = s.M.indptr[j], s.M.indptr[j + 1]; o[s.M.indices[a:b]] += s.M.data[a:b] * s.idf[j]
        return o
W = dict(about=1.3, bm=1.0, ng=.5, e5=2.0, ctx=.6, boost=.25, arch=.6, raw=.6, one=1.0, open=.6, say=0)
class Search:
    def __init__(s, e5, units, cache, extra=None):
        """extra: файл перефразувань {u, topics} навчальної частини; вони лише додаткові запитання до наявних одиниць"""
        s.U = [json.loads(l) for l in open(units)]; s.ids = [u['id'] for u in s.U]; s.at = {k: i for i, k in enumerate(s.ids)}; s.e5 = e5
        s.kind = np.array([u['kind'] for u in s.U]); s.ent = [u['ent'] for u in s.U]; s.names = [fold(u['title']) for u in s.U]
        if extra:
            at = {u['id']: u for u in s.U}
            for x in map(json.loads, open(extra)):
                for g in (x.get('gold') or ['T:' + t for t in x['topics'][:1]]):
                    if g in at: at[g].setdefault('more', []).append(x['u'])
        D = [' '.join([u['title']] * 2 + u['alias'] + u.get('more', []) + [u['text'], u['period']]) for u in s.U]; s.bm = BM([toks(d) for d in D]); s.ng = BM([grams(u['title'] + ' ' + ' '.join(u['alias'][:6] + u.get('more', [])[:12]) + ' ' + u['text'][:300]) for u in s.U])
        P = ['passage: ' + u['title'] + '. ' + u['text'][:900] for u in s.U]; Q = [('query: ' + q, i) for i, u in enumerate(s.U) if u['kind'] in ('topic', 'org', 'stat', 'person') for q in ([u.get('ask') or u['title']] + u['alias'])] + [('query: ' + q, i) for i, u in enumerate(s.U) for q in u.get('more', [])]
        key = hashlib.sha256((e5.sha + json.dumps([P, Q], ensure_ascii=False)).encode()).hexdigest()[:16]; f = os.path.join(cache, f'units-{key}.npz')
        if os.path.exists(f): z = np.load(f); s.P, s.Q = z['P'], z['Q']
        else: s.P, s.Q = e5.embed(P), e5.embed([q for q, _ in Q]); np.savez(f, P=s.P, Q=s.Q)
        s.qi = np.array([i for _, i in Q]); s.pm, s.qm = s.P.mean(0), s.Q.mean(0); n = lambda A: A / np.linalg.norm(A, axis=1, keepdims=True); s.PX, s.QX = n(s.P - s.pm), n(s.Q - s.qm)
    def dense(s, v):
        a, b = v - s.pm, v - s.qm; p = s.PX @ (a / np.linalg.norm(a)); q = np.full(len(s.U), -1.0); np.maximum.at(q, s.qi, s.QX @ (b / np.linalg.norm(b))); s.last = (p, q); return np.maximum(p, .5 * p + .5 * q)
    MODE = 'mix' # типовий вигляд запиту; порівняння чотирьох варіантів: hybrid/variants.py
    def variants(s, r):
        """last: лише остання репліка. ctx: репліка, вона ж із назвами цілей плану, попередня репліка разом із поточною (етапи 2h.1–2h.3). plan і filter: структурований запит зі стану діалогу; mix: структурований запит лише там, де стан діалогу однозначно розв'язав предмет чи період, інакше ctx (етап 2h.4)"""
        mode, d = r.get('variant') or s.MODE, r.get('dialog')
        if mode == 'last': return [(r['text'], 1.0)]
        if mode == 'mix' and d and d['relation'] in ('subject', 'set', 'compare', 'period', 'periods') and all(x['known'] and x['kind'] != 'concept' for x in d['subjects']): return [(r['text'], 1.0), (d['text'], 1.0)]
        if mode in ('plan', 'filter') and d: 
            rel, say = d['relation'], d.get('say'); o = [(r['text'], W[{'new': 'one', 'open': 'one'}.get(rel, 'raw')])]
            if rel != 'new': o.append((d['text'], W['open'] if rel == 'open' and len(words(r['text'])) > 9 else W['open'] * 1.5 if rel == 'open' else 1.0))
            if rel != 'new' and rel != 'open' and say and W['say']: o.append((', '.join(x['n'] for x in d['subjects']) + '. ' + say, W['say']))
            return o
        T = [t['title'] for t in r.get('targets', []) if t.get('title')]; plan = [t['title'] for t in r.get('targets', []) if t.get('from') == 'plan' and t.get('title')]; use = plan or T[:1]; q = r['text']; short = len(words(q)) <= 5; o = [(q, 1.0)]
        miss = [t for t in use if fold(t).split()[-1:] and fold(t).split()[-1][:5] not in fold(q)]
        if miss: o.append((' '.join(miss) + '. ' + q, 1.0 if plan else W['ctx']))
        if r.get('prev') and (short or not plan): o.append((r['prev'] + ' ' + q, W['ctx'] if short else W['ctx'] / 2))
        ab = [x['title'] for x in r.get('about', []) if x.get('title')][:1] # картка, яку людина щойно бачила: коротке продовження зазвичай про неї
        if ab and not plan and fold(ab[0]) not in fold(o[-1][0]) and (short or len(words(q)) <= 9): o.append((ab[0] + '. ' + q, W['ctx'] if short else W['ctx'] / 2))
        return o
    ASPK = dict(boss='boss', role='boss', founder='boss', created='created', since='created', contact='contact', site='contact', money='money', cost='money', count='count')
    def fit(s, S, d):
        """фільтр кандидатів за предметом, атрибутом і періодом структурованого запиту. Одиниця про іншу названу сутність чи інший рік не є кандидатом; одиниця без сутності лишається зі зниженням"""
        S = S.copy(); sub = [x for x in d['subjects'] if x['known'] and x['kind'] != 'concept']; ppl = bool(sub) and all(x['kind'] == 'person' for x in sub); ids = {x['id'] for x in sub}; nm = [fold(x['n']) for x in sub]; proj = [n for x, n in zip(sub, nm) if x['id'].startswith('s:')]; k = s.ASPK.get(d['attribute'])
        for i in np.nonzero(S > 0)[0]:
            u, hay = s.U[i], s.names[i]; own = u['ent'] in ids or any(n and (n in hay or hay and len(hay) > 3 and hay in n) for n in nm)
            if sub and not own:
                own = any(n and n in s.hay(i) for n in nm)
                S[i] *= 1 if own else 0 if s.kind[i] == 'person' and ppl or s.kind[i] in ('org', 'map') and not ppl else .7 # інша людина замість людини, інша установа чи медіа замість установи
            elif sub: S[i] *= 1.25
            if d['period'] and u['period'] and s.kind[i] == 'stat': S[i] *= 1.5 if u['period'][:4] in d['period'] else 0
            if k and u['asp']: S[i] *= 1.25 if u['asp'] == k else .8
        return S
    def hay(s, i):
        h = s.__dict__.setdefault('_hay', {}); 
        if i not in h: h[i] = fold(s.U[i]['title'] + ' ' + ' '.join(s.U[i]['alias'][:6]) + ' ' + s.U[i]['text'][:400])
        return h[i]
    def rank(s, r, use=('bm', 'ng', 'e5'), n=20, vec=None, filt=True, ctx=True):
        V = s.variants(r) if ctx else [(r['text'], 1.0)]; E = vec if vec is not None else s.e5.embed(['query: ' + q for q, _ in V]) if 'e5' in use else [None] * len(V); S = np.zeros(len(s.U)); best = np.zeros(len(s.U)); qs, ps, bc = np.zeros(len(s.U)), np.zeros(len(s.U)), np.zeros(len(s.U))
        txt = fold(r['text']); named = np.array([bool(k) and k in txt for k in s.names]); block = (s.kind == 'map') & ~named
        for (q, w), v in zip(V, E):
            for m in use:
                x = {'bm': lambda: s.bm(toks(q, True)), 'ng': lambda: s.ng(grams(q)), 'e5': lambda: s.dense(v)}[m](); x = np.where(block, -9, x); 
                if m == 'e5': best = np.maximum(best, x * w); ps, qs = np.maximum(ps, s.last[0] * w), np.maximum(qs, s.last[1] * w)
                if m == 'bm': T = {t for t in toks(q)}; z = sum(s.bm.idf[s.bm.V[t]] if t in s.bm.V else 6 for t in T) or 1; bc = np.maximum(bc, w * np.minimum(x / (2 * z), 1.5)) # частка змістових слів запиту, які є в одиниці
                o = np.argsort(-x)[:120]; o = o[x[o] > 0]; S[o] += w * W[m] / (20 + np.arange(len(o)))
        S[s.kind == 'arch'] *= W['arch']
        if filt:
            pl = {t['id'] for t in r.get('targets', []) if t.get('from') == 'plan' and not re.match(r's:|topic:', t['id'])}; tn = [fold(t['title']) for t in r.get('targets', []) if t.get('from') == 'plan' and not re.match(r's:|topic:', t['id'])]
            if pl:
                for i in np.nonzero(S)[0]:
                    own = s.ent[i] in pl or any(k and k in s.names[i] for k in tn)
                    if own: S[i] *= 1 + 2 * W['boost']
                    elif s.kind[i] == 'person' or s.ent[i].startswith('ppl-'): S[i] *= 1 - W['boost']
            near = {x['topic'] for x in r.get('about', [])[:1]} if len(words(r['text'])) <= 7 and not pl else set()
            if near:
                for i in np.nonzero(S)[0]:
                    if s.U[i]['topic'] in near: S[i] *= W['about']
        yrs = set(re.findall(r'\b(20[012]\d)\b', r['text']))
        if yrs:
            for i in np.nonzero(s.kind == 'stat')[0]: S[i] *= 1.5 if s.U[i]['period'][:4] in yrs else .5
        if (r.get('variant') or s.MODE) == 'filter' and r.get('dialog'): S = s.fit(S, r['dialog'])
        o = np.argsort(-S)[:n]; s.sig = {s.ids[i]: (float(qs[i]), float(ps[i]), float(bc[i])) for i in o}; return [(s.ids[i], float(S[i]), float(best[i])) for i in o if S[i] > 0]
