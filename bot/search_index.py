"""Пошуковий покажчик архіву.

Сторінка не може щоразу читати всі статті, тому бот наперед записує, у яких статтях трапляється кожне слово.
Браузер бере з покажчика кілька маленьких файлів, знаходить найближчі статті й відкриває тільки їхні MD.

Правила fold, stem і shard мають бути такі самі, як в archive.js. Перевірка: node tools/check-stem.mjs
"""
import json
import re

import catalog

SHARDS = 512
ENDS = re.compile(r'(?:ами|ями|ого|ому|ими|ови|ах|ях|ам|ям|ом|ем|им|их|ою|ею|ии|ов|ев|ив|ие|ые|ая|яя|ое|ои|еи|иш|еш|ет|ит|ют|ут|ат|ят|тся|ся|а|я|и|е|о|у|ю)$')
ALT = {'киив': 'киев', 'лвив': 'лвов', 'харкив': 'харков', 'черниги': 'чернигов', 'черниг': 'чернигов', 'миколаи': 'миколаев', 'микола': 'миколаев', 'николае': 'миколаев', 'никола': 'миколаев'}
MAP = str.maketrans({'ё': 'е', 'є': 'е', 'э': 'е', 'і': 'и', 'ї': 'и', 'й': 'и', 'ы': 'и', 'ґ': 'г', **{c: None for c in "’'`ʼ\"«»“”ьъ"}})


def fold(s):
    return re.sub(r'[^a-zа-я0-9]+', ' ', s.lower().translate(MAP)).strip()


def stem(w):
    if w[0].isdigit(): return w if 1 < len(w) < 7 else ''
    if len(w) < 3: return ''
    if w in ALT: return ALT[w]
    t = ENDS.sub('', w)
    if len(t) < 3: t = w[:4]
    t = t[:7]
    return ALT.get(t, t)


def shard(t):
    h = 2166136261
    for c in t: h = ((h ^ ord(c)) * 16777619) & 0xffffffff
    return h % SHARDS


def build(out, items, text_of):
    """items це всі матеріали каталогу, text_of(item) повертає чистий текст статті або порожній рядок.
    Номери статей сталі, тож від запуску до запуску файли майже не змінюються."""
    d = out / 'search'; (d / 'w').mkdir(parents=True, exist_ok=True); (d / 'd').mkdir(exist_ok=True)
    f = d / 'ids.json'; ids = json.loads(f.read_text('utf-8')) if f.exists() else []
    num = {u: i for i, u in enumerate(ids)}; docs, words, boxes, names = {}, {}, {}, {}
    for x in sorted(items, key=lambda x: (x['d'], x['u'])):
        if x['u'] not in num: num[x['u']] = len(ids); ids.append(x['u'])
    for x in items:
        i = num[x['u']]; n = {}
        for t in map(stem, fold(text_of(x)).split()):
            if t: n[t] = n.get(t, 0) + 1
        size = min(sum(n.values()) or 1, 4000); head = {t for t in map(stem, fold(x['t']).split()) if t}
        tags = catalog.tags(x) | ({'text'} if x['f'] else set())
        for g in tags: boxes.setdefault(g, []).append(i)
        if x.get('a'): names.setdefault(re.sub(r'[^a-z0-9-]', '', x['a'][0].lower()), [x['a'][1], 0])[1] += 1
        docs[i] = [x['t'], x['d'], x['k'], x['f'], x['u'], 1 if x.get('m') else 0, (x.get('a') or ['', ''])[1], ' '.join(sorted(g[2:] for g in tags if g[:2] == 'k-'))]
        for t in set(n) | head: # вага BM25 без рідкості слова, рідкість рахує сторінка
            c = n.get(t, 0); v = c * 2.2 / (c + 1.2 * (.4 + .6 * size / 500)) + (2.2 if t in head else 0)
            words.setdefault(t, {})[i] = max(1, round(v * 20))
    parts = [{} for _ in range(SHARDS)]
    for t, p in words.items(): parts[shard(t)][t] = p

    def put(q, s):
        if not q.exists() or q.read_text('utf-8') != s: q.write_text(s, 'utf-8')
    for k, p in enumerate(parts):
        put(d / 'w' / f'{k}.json', '{' + ',\n'.join(json.dumps(t, ensure_ascii=False) + ':[' + ','.join(f'{i},{v}' for i, v in sorted(p[t].items())) + ']' for t in sorted(p)) + '}')
    for c in range(0, len(ids), 100):
        put(d / 'd' / f'{c // 100}.json', '[' + ',\n'.join(json.dumps(docs.get(i, 0), ensure_ascii=False) for i in range(c, min(c + 100, len(ids)))) + ']')
    (d / 't').mkdir(exist_ok=True) # ящики картотеки: мітка -> номери матеріалів
    for g, l in boxes.items(): put(d / 't' / f'{g}.json', '[' + ','.join(map(str, sorted(l))) + ']')
    put(d / 'authors.json', json.dumps(dict(sorted(names.items())), ensure_ascii=False, indent=0))
    put(f, json.dumps(ids, ensure_ascii=False, indent=0)); put(d / 'info.json', json.dumps({'total': len(items), 'texts': len(boxes.get('text', [])), 'shards': SHARDS}))
    return len(words)
