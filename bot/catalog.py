"""Каталог сайту ІМІ: кожен матеріал, навіть без збереженого тексту, з датою, автором, областю й мітками.

Мітки працюють як ящики картотеки. Матеріал лежить одразу в кількох, а пошук бере їхній перетин:
  k-baro      вид матеріалу (перелік у KINDS)
  y2019       рік, про який матеріал, а якщо він не названий, рік виходу
  m2019-07    місяць      h2024-2  півріччя      q2024-3  квартал
  r-odesa     область     a-ім'я   автор або авторка
"""
import datetime as dt
import json
import re
import urllib.parse

KINDS = {'baro': 'Барометр свободи слова', 'baroyear': 'Підсумки барометра', 'crimes': 'Зведення злочинів росії', 'wl': 'Білий список', 'map': 'Мапа рекомендованих медіа',
         'method': 'Методологія', 'law': 'Роз’яснення юристів', 'advice': 'Порада', 'study': 'Дослідження', 'blog': 'Блог', 'news': 'Новина', 'book': 'Посібник', 'announce': 'Анонс', 'interview': 'Інтерв’ю', 'slapp': 'SLAPP', 'dzhynsa': 'Джинса', 'hender': 'Гендер', 'fakes': 'Дезінформація'}
MONTHS = [(1, r'січ[енія]\w*'), (2, r'лют(?:ий|ого|ому|им)'), (3, r'берез[енія]\w*'), (4, r'квіт[енія]\w*'), (5, r'трав[енія]\w*'), (6, r'черв[енія]\w*'), (7, r'лип[енія]\w*'), (8, r'серп[енія]\w*'), (9, r'верес[енія]\w*'), (10, r'жовт[енія]\w*'), (11, r'листопад\w*'), (12, r'груд[енія]\w*')]
MONTHS = [(n, re.compile(r'\b' + p + r'\b', re.I)) for n, p in MONTHS]
DATE = re.compile(r'(?<![\d.])(\d{1,2})\.(\d{1,2})\.((?:19|20)\d\d)(?!\d)')
REGION = re.compile(r'/news/ukraine/([a-z-]+?)(?:-region)?/?$')
AUTHOR = re.compile(r'/publication-author/([^/?#]+)/?$')


def cards(root, article, host='imi.org.ua'):
    """Картки зі сторінки списку: {url, t, d, a: [slug, ім'я], r: [області]}."""
    out, count = [], {}
    heads = [n for n in root.walk() if n.tag in ('h2', 'h3') and n.text().strip()]
    for h in heads:
        n = h
        while n: count[id(n)] = count.get(id(n), 0) + 1; n = n.up
    for h in heads:
        box = h
        while box.up and count[id(box.up)] == 1: box = box.up
        u = a = None; r = []
        for n in box.walk():
            if n.tag != 'a' or not n.attrs.get('href'): continue
            href = urllib.parse.urljoin(f'https://{host}/', n.attrs['href'].strip()); p = urllib.parse.urlsplit(href)
            if p.netloc.replace('www.', '') != host: continue
            path = p.path.rstrip('/'); x = AUTHOR.search(path); y = REGION.search(path)
            if x: a = a or [urllib.parse.unquote(x.group(1)), ' '.join(n.text().split())]
            elif y: r.append(y.group(1))
            elif article(path): u = u or f'https://{host}{path}'
        if not u: continue
        m = DATE.search(box.text())
        out.append({'u': u, 't': ' '.join(h.text().split()), 'd': f'{m.group(3)}-{int(m.group(2)):02d}-{int(m.group(1)):02d}' if m else '', 'a': a, 'r': sorted(set(r))})
    return out


class Catalog:
    """Рядки каталогу за роками, archive/catalog/2019.json. Нічого не видаляє, лише додає й уточнює."""
    def __init__(self, out):
        self.dir = out / 'catalog'; self.rows = {}
        for f in sorted(self.dir.glob('*.json')) if self.dir.exists() else []:
            for x in json.loads(f.read_text('utf-8')): self.rows[x['u']] = x

    def add(self, c, topic, base):
        u = c['u'].replace(base, ''); old = self.rows.get(u)
        if not old: self.rows[u] = {'u': u, 't': c['t'], 'd': c['d'], 's': topic, **({'a': c['a']} if c['a'] else {}), **({'r': c['r']} if c['r'] else {})}; return 1
        if c['t']: old['t'] = c['t']
        if c['d'] and not old.get('d'): old['d'] = c['d']
        if c['a'] and not old.get('a'): old['a'] = c['a']
        if c['r']: old['r'] = sorted(set(old.get('r', [])) | set(c['r']))
        return 0

    def save(self):
        self.dir.mkdir(parents=True, exist_ok=True); years = {}
        for x in self.rows.values(): years.setdefault(x['d'][:4] or 'bez-daty', []).append(x)
        for y, l in years.items():
            s = '[' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in sorted(l, key=lambda x: (x['d'], x['u']))) + ']'; f = self.dir / f'{y}.json'
            if not f.exists() or f.read_text('utf-8') != s: f.write_text(s, 'utf-8')


def kinds(t, url, topic):
    k = set()
    if re.search(r'барометр', t, re.I) and not re.search(r'блогосф', t, re.I) and any(p.search(t) for _, p in MONTHS): k.add('baro')
    if re.search(r'(порушен\w* свобод\w* слова|стан\w* свобод\w* слова)', t, re.I) and re.search(r'((19|20)\d\d|піврічч|квартал)', t) and not re.search(r'карантин', t) and 'baro' not in k and not any(p.search(t) for _, p in MONTHS): k.add('baroyear')
    if re.search(r'\d+\s+(медійн\w+\s+)?злочин\w*', t, re.I) and re.search(r'(рф|росі\w)', t, re.I): k.add('crimes')
    if re.search(r'біл\w+ спис|стали найякісніш', t, re.I): k.add('wl')
    if re.search(r'мап\w+ рекомендован|мап\w+ (регіональних )?якісн', t, re.I): k.add('map')
    if re.search(r'^методолог', t, re.I) or topic == 'metodolohiyi': k.add('method')
    if re.search(r'slapp|слапп', t, re.I): k.add('slapp')
    if re.search(r'джинс|замовн\w+ матеріал', t, re.I) or topic == 'dzhynsa': k.add('dzhynsa')
    if topic == 'hender' or re.search(r'сексизм|гендер|фемінітив', t, re.I): k.add('hender')
    if topic == 'dezinformatsiya' or re.search(r'фейк|дезінформац', t, re.I): k.add('fakes')
    if re.search(r'інтерв[’\'`ʼ]ю', t, re.I): k.add('interview')
    if topic == 'pravo' and not url.startswith('/news/'): k.add('law')
    k.add({'news': 'news', 'advices': 'advice', 'blogs': 'blog', 'books': 'book', 'announcements': 'announce', 'article': 'advice'}.get(url.split('/')[1] if url.startswith('/') else 'article', 'study'))
    return k


def period(t, d):
    """Який час описує матеріал. Без прямої згадки в заголовку це дата виходу."""
    y, m = (int(d[:4]), int(d[5:7])) if len(d) >= 7 else (0, 0); out = set()
    ys = [int(x) for x in re.findall(r'(?<!\d)((?:19|20)\d\d)(?!\d)', t) if 1995 <= int(x) <= dt.date.today().year + 1]
    ms = [n for n, p in MONTHS if p.search(t)]
    half = re.search(r'(перш|друг)\w+ півріч', t, re.I); quart = re.search(r'(перш|друг|трет|четверт)\w+ квартал', t, re.I)
    yy = ys[-1] if ys else y - 1 if ms and m and ms[-1] > m else y - 1 if half and half.group(1).lower() == 'друг' and m < 6 and y else y
    if not yy: return out
    out.add(f'y{yy}'); out.update(f'y{v}' for v in ys)
    if ms: out.update(f'm{yy}-{n:02d}' for n in ms)
    if half: out.add(f"h{yy}-{1 if half.group(1).lower() == 'перш' else 2}")
    if quart: out.add(f"q{yy}-{['перш', 'друг', 'трет', 'четверт'].index(quart.group(1).lower()) + 1}")
    if not ms and not half and not quart and not ys and m: out.add(f'm{y}-{m:02d}')
    return out


def tags(x):
    """Усі мітки матеріалу x: t заголовок, d дата, u адреса, k тема, a автор, r області."""
    out = period(x['t'], x['d']) | {'k-' + k for k in kinds(x['t'], x['u'], x['k'])} | {'r-' + r for r in x.get('r', [])}
    if x.get('a'): out.add('a-' + re.sub(r'[^a-z0-9-]', '', x['a'][0].lower()))
    return out
