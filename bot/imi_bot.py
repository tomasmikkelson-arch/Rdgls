#!/usr/bin/env python3
"""Бот архіву Redagalus.

Обходить сайт Інституту масової інформації, зберігає нові матеріали у папку archive
як легкі файли Markdown, розкладає їх за темами та оновлює список archive/index.json,
з якого Redagalus бере свіжі новини.

    python3 bot/imi_bot.py                  звичайний запуск, лише нове
    python3 bot/imi_bot.py --full           пройти розділи до кінця (перше наповнення)
    python3 bot/imi_bot.py --limit 50       не більше 50 нових матеріалів
    python3 bot/imi_bot.py --reindex        перебудувати список без звернень до сайту

Потрібен лише Python 3.9 або новіший, сторонніх пакетів немає.
Сайт ІМІ дозволяє поширювати матеріали за умови збереження джерела,
тому посилання на оригінал є в кожному файлі."""
import argparse, datetime as dt, hashlib, html, json, pathlib, re, sys, time
import urllib.error, urllib.parse, urllib.request, urllib.robotparser
from html.parser import HTMLParser

import catalog
import search_index

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'archive'
BASE = 'https://imi.org.ua'
HOSTS = ('imi.org.ua', 'j-mama.imi.org.ua')
AGENT = 'RedagalusBot/1.0 (+https://github.com/tomasmikkelson-arch/Rdgls)'
PAUSE = 1.0          # секунд між запитами, щоб не навантажувати сайт
NEWS_TEXT_SINCE = '2023-01-01' # новин близько 50 тисяч: у каталозі всі, а повні тексти від цієї дати
RECHECK_DAYS = 45    # свіжі матеріали перевіряємо повторно: раптом їх виправили або зняли

# Розділ сайту й тема за замовчуванням. Важливий порядок: тему дає перший розділ, де бот зустрів матеріал
SECTIONS = [
    ('/monitorings/barometr-svobody-slova', 'barometr'),
    ('/doslidzhennya-standartiv', 'bilyj-spysok'),
    ('/monitorings/doslidzhennya-profesijnyh-standartiv', 'standarty'),
    ('/monitorings/legal-clarifications', 'pravo'),
    ('/monitorings/metodolohiji-doslidzhen-imi', 'metodolohiyi'),
    ('/monitorings/hendernyj-balans', 'hender'),
    ('/monitorings/doslidzhennya-kontentu', 'kontent'),
    ('/monitorings/fakes-and-narratives', 'dezinformatsiya'),
    ('/monitorings/monitoring-soczialnih-merezh', 'sotsmerezhi'),
    ('/monitorings/regionalna-analityka', 'rehiony'),
    ('/monitorings/materialy', 'analityka'),
    ('/monitorings/other', 'analityka'),
    ('/russias-crimes', 'zlochyny-rf'),
    ('/monitorings/monitoryng-fejkiv-ta-naratyviv', 'dezinformatsiya'),
    ('/monitorings/doslidzhennya-dzhynsy', 'dzhynsa'),
    ('/monitorings/monitoryng-prozorosti-media', 'standarty'),
    ('/monitorings/opytuvannya-imi', 'analityka'),
    ('/advices/etyka-ta-standarty', 'etyka'),
    ('/advices/other', 'bezpeka'),
    ('/advices/techno-help', 'tekhno'),
    ('/advices', 'porady'),
    ('/tag/diyalnist-mediabaz', 'mediabazy'),
    ('/blogs', 'blohy'),
    ('/books', 'posibnyky'),
    ('/announcements', 'anonsy'),
    ('/monitorings', 'analityka'),
    ('/news', 'novyny'),
]
# Окремі сторінки, які варто тримати свіжими
PAGES = [
    ('/about', 'pro-imi'), ('/ethics', 'pro-imi'), ('/contacts', 'pro-imi'), ('/mediabaza', 'mediabazy'),
    ('/monitorings/ukrayinski-zhurnalisty-u-poloni-rosiyi-aktualnyj-spysok-i64223', 'zlochyny-rf'),
]
TOPICS = {
    'barometr': 'Барометр свободи слова', 'zlochyny-rf': 'Злочини росії проти медіа', 'vypadky': 'Порушення прав журналістів',
    'bilyj-spysok': 'Білий список', 'mapa': 'Мапа рекомендованих медіа', 'standarty': 'Професійні стандарти', 'dzhynsa': 'Джинса',
    'dezinformatsiya': 'Дезінформація та фейки', 'hender': 'Сексизм і гендерний баланс', 'kontent': 'Дослідження контенту',
    'sotsmerezhi': 'Соцмережі', 'pravo': 'Право і суди', 'slapp': 'SLAPP-позови', 'dostup': 'Доступ до інформації', 'etyka': 'Етика', 'bezpeka': 'Безпека',
    'shi': 'Штучний інтелект', 'tekhno': 'Інструменти', 'porady': 'Поради', 'metodolohiyi': 'Методології', 'mediabazy': 'Медіабази',
    'rehiony': 'Медіа в регіонах', 'analityka': 'Аналітика', 'blohy': 'Блоги', 'novyny': 'Новини', 'posibnyky': 'Посібники', 'anonsy': 'Анонси', 'pro-imi': 'Про ІМІ',
}
# Тема за заголовком точніша за розділ. Перевіряємо згори донизу, перша збіжність перемагає
RULES = [
    ('slapp', r'slapp|слапп'),
    ('barometr', r'барометр|порушень свободи слова|випадк\w+ порушень'),
    ('metodolohiyi', r'^методолог'),
    ('bilyj-spysok', r'біл\w+ спис|найякісніш\w+ (онлайн-)?медіа|прозорих і відповідальних'),
    ('mapa', r'мап\w+ рекомендован|рекомендован\w+ медіа'),
    ('zlochyny-rf', r'злочин\w* (рф|росі)|рф (скоїла|вчинила)|росі\w+ (вбил|обстріл|поранил|вдарил|атак)|обстріл|полон|загинул|загибл|окупант|дрон\w* .*(журналіст|знімальн)|ракетн\w+ удар|депортац'),
    ('shi', r'штучн\w+ інтелект|(^|\W)ші(\W|$)|chatgpt|claude|gemini|нейромереж'),
    ('dzhynsa', r'джинс|замовн\w+ матеріал|прихован\w+ реклам'),
    ('hender', r'сексизм|сексист|гендер|жінк|експерток|фемінітив'),
    ('dezinformatsiya', r'фейк|дезінформац|пропаганд|маніпуляц|наратив'),
    ('dostup', r'доступ\w* до (публічної )?інформац|запит\w* на інформац|відмов\w+ .*(інформац|відповід)'),
    ('vypadky', r'перешкодж|побил|напал|напад|погрож|погроз|розбил|вирвал|не пустил|не допустил|цькув|підпал|обшук|кібератак|зламал|стежен'),
    ('pravo', r'суд\w*|позов|позив|поліц|прокур|закон|адвокат|юрист|верховн\w+ рад|єспл'),
    ('etyka', r'етик|етичн|комісі\w+ з журналістської'),
    ('bezpeka', r'безпек|домедичн|евакуац|мінн|аптечк|бронежилет|кібербезпек'),
    ('mediabazy', r'медіабаз'),
]
RULES = [(k, re.compile(p, re.I)) for k, p in RULES]
KEEP = {'bilyj-spysok', 'metodolohiyi', 'hender', 'barometr', 'pro-imi', 'mediabazy', 'posibnyky', 'anonsy'}  # ці розділи точніші за заголовок

ARTICLE = re.compile(r'^/(news|monitorings|advices|blogs|articles|books|announcements)/([a-z0-9][a-z0-9-]{11,})/?$')
JMAMA = re.compile(r'^/article/[a-z0-9-]{8,}/?$')
SERVICE = {urllib.parse.urlsplit(BASE + p).path.rstrip('/') for p, _ in SECTIONS}


# ---------------------------------------------------------------- мережа
class Net:
    def __init__(self):
        self.last = 0.0; self.count = 0; self.robots = {}

    def allowed(self, url):
        host = urllib.parse.urlsplit(url).netloc
        if host not in self.robots:
            r = urllib.robotparser.RobotFileParser()
            try:
                status, body = self._get(f'https://{host}/robots.txt')
                r.parse(body.splitlines() if status == 200 and '<html' not in body[:500].lower() else [])
            except OSError:
                r.parse([])
            self.robots[host] = r
        return self.robots[host].can_fetch(AGENT, url)

    def _get(self, url):
        wait = PAUSE - (time.monotonic() - self.last)
        if wait > 0: time.sleep(wait)
        req = urllib.request.Request(url, headers={'User-Agent': AGENT, 'Accept': 'text/html', 'Accept-Language': 'uk'})
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                body = r.read(6_000_000); status = r.status; self.final = r.url
        finally:
            self.last = time.monotonic(); self.count += 1
        return status, body.decode('utf-8', 'replace')

    def page(self, url):
        """Повертає (код, текст). Тимчасові збої повторює тричі, відмови сайту поважає."""
        if not self.allowed(url): return 999, ''
        for n in range(3):
            try:
                return self._get(url)
            except urllib.error.HTTPError as e:
                if e.code in (404, 410, 401, 403): return e.code, ''
                if e.code == 429: time.sleep(60)
            except OSError:
                pass
            time.sleep(4 * (n + 1))
        return 0, ''


# ---------------------------------------------------------------- розбір HTML
VOID = {'br', 'img', 'hr', 'meta', 'link', 'input', 'source', 'wbr', 'area', 'base', 'col', 'embed', 'track'}
SKIP = {'script', 'style', 'noscript', 'svg', 'form', 'nav', 'footer', 'header', 'aside', 'button', 'iframe', 'template'}


class Node:
    __slots__ = ('tag', 'attrs', 'kids', 'up')

    def __init__(self, tag, attrs=None, up=None):
        self.tag, self.attrs, self.kids, self.up = tag, attrs or {}, [], up

    def text(self):
        return ''.join(k if isinstance(k, str) else ('' if k.tag in SKIP else k.text()) for k in self.kids)

    def walk(self):
        yield self
        for k in self.kids:
            if not isinstance(k, str): yield from k.walk()


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True); self.root = self.at = Node('root')

    def handle_starttag(self, tag, attrs):
        if tag == 'p' and self.at.tag == 'p': self.at = self.at.up
        if tag == 'li' and self.at.tag == 'li': self.at = self.at.up
        n = Node(tag, {k: v or '' for k, v in attrs}, self.at); self.at.kids.append(n)
        if tag not in VOID: self.at = n

    def handle_startendtag(self, tag, attrs):
        self.at.kids.append(Node(tag, {k: v or '' for k, v in attrs}, self.at))

    def handle_endtag(self, tag):
        n = self.at
        while n and n.tag != tag: n = n.up
        if n and n.up: self.at = n.up

    def handle_data(self, data):
        self.at.kids.append(data)


def parse(text):
    t = Tree(); t.feed(text); return t.root


def clean(s):
    return re.sub(r'[ \t\r\n\u00a0\u200b]+', ' ', s or '').strip()


def links(root, host):
    out = []
    for n in root.walk():
        if n.tag != 'a' or not n.attrs.get('href'): continue
        u = urllib.parse.urlsplit(urllib.parse.urljoin(f'https://{host}/', n.attrs['href'].strip()))
        if u.netloc.replace('www.', '') != host: continue
        path = u.path.rstrip('/')
        ok = JMAMA.match(path) if host.startswith('j-mama') else ARTICLE.match(path) and path not in SERVICE
        if ok: out.append(f'https://{host}{path}')
    return list(dict.fromkeys(out))


def inline(n):
    s = ''
    for k in n.kids:
        if isinstance(k, str): s += k
        elif k.tag in SKIP: continue
        elif k.tag == 'br': s += '\n'
        elif k.tag == 'a' and k.attrs.get('href', '').startswith('http') and clean(k.text()):
            s += f"[{clean(k.text())}]({k.attrs['href']})"
        else: s += inline(k)
    return s


def blocks(n, out):
    """Обходить текст статті й складає абзаци, підзаголовки, списки та цитати."""
    for k in n.kids:
        if isinstance(k, str):
            if len(clean(k)) > 40: out.append(clean(k))
            continue
        if k.tag in SKIP: continue
        if k.tag in ('h2', 'h3', 'h4', 'h5'):
            if clean(k.text()): out.append('## ' + clean(k.text()))
        elif k.tag == 'p':
            s = clean(inline(k))
            if s: out.append(s)
        elif k.tag in ('ul', 'ol'):
            li = [clean(inline(x)) for x in k.kids if not isinstance(x, str) and x.tag == 'li']
            li = [x for x in li if x]
            if li: out.append('\n'.join(('- ' if k.tag == 'ul' else f'{i}. ') + x for i, x in enumerate(li, 1)))
        elif k.tag == 'blockquote':
            s = clean(inline(k))
            if s: out.append('> ' + s)
        elif k.tag == 'table':
            rows = [[clean(c.text()) for c in r.walk() if c.tag in ('td', 'th')] for r in k.walk() if r.tag == 'tr']
            rows = [r for r in rows if any(r)]
            if rows: out.append('\n'.join('| ' + ' | '.join(r) + ' |' for r in rows))
        else: blocks(k, out)
    return out


def article(text, url):
    root = parse(text); meta = {}
    for n in root.walk():
        if n.tag == 'meta':
            k = n.attrs.get('property') or n.attrs.get('name')
            if k and n.attrs.get('content') and k not in meta: meta[k] = clean(n.attrs['content'])
    h1 = next((clean(n.text()) for n in root.walk() if n.tag == 'h1' and clean(n.text())), '')
    title = h1 or re.sub(r'\s*[|–-]\s*(ІМІ|Інститут масової інформації)\s*$', '', meta.get('og:title', ''))
    # тіло статті це вузол, у якому найбільше тексту безпосередньо в абзацах
    best, top = None, 0
    for n in root.walk():
        if n.tag not in ('div', 'article', 'section', 'main'): continue
        s = sum(len(clean(k.text())) for k in n.kids if not isinstance(k, str) and k.tag in ('p', 'ul', 'ol', 'blockquote', 'h2', 'h3'))
        if s > top: best, top = n, s
    body = blocks(best, []) if best else []
    seen, uniq = set(), []
    for b in body:
        if b not in seen: seen.add(b); uniq.append(b)
    while uniq and re.search(r'^(читайте також|поділитися|теги|підпис|долучайтес|підтримай)', uniq[-1], re.I): uniq.pop()
    m = re.search(r'"datePublished"\s*:\s*"(\d{4}-\d\d-\d\d)', text) or re.match(r'(\d{4}-\d\d-\d\d)', meta.get('article:published_time', ''))
    date = m.group(1) if m else ''
    if not date:
        m = re.search(r'(?<![\d.])(\d{1,2})\.(\d{1,2})\.((?:19|20)\d\d)(?!\d)', root.text())
        if m: date = f'{m.group(3)}-{int(m.group(2)):02d}-{int(m.group(1)):02d}'
    tags = [clean(n.text()) for n in root.walk() if n.tag == 'a' and '/tag/' in n.attrs.get('href', '') and clean(n.text())]
    return {'title': title, 'date': date, 'body': '\n\n'.join(uniq), 'tags': list(dict.fromkeys(tags))[:12], 'lead': meta.get('og:description', '')}


# ---------------------------------------------------------------- архів
def topic_of(title, section):
    if section == 'barometr' and CRIMES.search(title): return 'zlochyny-rf' # щомісячні зведення про російські злочини
    if section in KEEP and section != 'mediabazy': return section
    for k, rx in RULES:
        if rx.search(title): return k
    return section


CRIMES = re.compile(r'\d+\s+злочин|злочин\w* (рф|росі\w+)', re.I)
LONG = 90_000 # старі зведення повторюють увесь перелік із 2022 року, тож зберігаємо початок і посилання


def short(art):
    b, old = art['body'], (dt.date.today() - dt.timedelta(days=120)).isoformat()
    if len(b) <= LONG or (art['date'] or old) > old: return b
    return b[:LONG].rsplit('\n\n', 1)[0] + '\n\nТут збережено початок матеріалу. Повний перелік є в оригіналі.'


def quote(s):
    return json.dumps(s, ensure_ascii=False)


def write(url, art, topic, old=None):
    slug = url.rstrip('/').rsplit('/', 1)[1][:90]
    path = OUT / topic / (art['date'][:4] or 'bez-daty') / f"{art['date'] + '-' if art['date'] else ''}{slug}.md"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(f"---\ntitle: {quote(art['title'])}\ndate: {art['date']}\ntopic: {topic}\nurl: {url}\ntags: {json.dumps(art['tags'], ensure_ascii=False)}\nsource: Інститут масової інформації\n{'missing: ' + art['missing'] + chr(10) if art.get('missing') else ''}---\n\n# {art['title']}\n\n{short(art)}\n\nДжерело [imi.org.ua]({url})\n", 'utf-8')
    if old and old != path and old.exists(): old.unlink() # стаття переїхала в іншу тему чи дату, нова копія вже записана
    return path


def read(path):
    s = path.read_text('utf-8'); m = re.match(r'---\n(.*?)\n---\n\n# .*?\n\n(.*)\n\nДжерело ', s, re.S)
    if not m: return None
    d = {}
    for line in m.group(1).splitlines():
        k, _, v = line.partition(': ')
        try: d[k] = json.loads(v) if v[:1] in '["' else v
        except ValueError: d[k] = v
    d['body'] = m.group(2); return d


def plain(s):
    return clean(re.sub(r'\[([^\]]+)\]\([^)]*\)', r'\1', re.sub(r'(?m)^(#+|>|-|\d+\.)\s+', '', s)))


def lead_of(body, n=420):
    """Перші речення статті, без обриву на півслові."""
    ps = [plain(p) for p in body.split('\n\n') if not p.startswith(('#', '|', '-')) and not re.match(r'(Ілюстрація|Фото|Скриншот|Скрін|Колаж|Зображення|Інфографіка)\b', p)]
    text = ' '.join(p for p in ps[:4] if len(p) > 50)
    out = ''
    for s in re.split(r'(?<=[.!?…»])\s+(?=[А-ЯІЇЄҐA-Z«])', text):
        if out and len(out) + len(s) > n: break
        out = (out + ' ' + s).strip()
    return out if len(out) <= n + 200 else out[:n].rsplit(' ', 1)[0] + '…'


def reindex():
    cat = catalog.Catalog(OUT)
    items = []
    for p in sorted(OUT.glob('*/*/*.md')):
        d = read(p)
        if d and d.get('title'): items.append({'t': d['title'], 'd': d.get('date', ''), 'k': d['topic'], 'u': d['url'].replace(BASE, ''), 'f': str(p.relative_to(OUT)), 's': lead_of(d['body']), **({'m': 1} if d.get('missing') else {})})
    items.sort(key=lambda x: x['d'], reverse=True)
    for x in items: # автор і область відомі лише зі списків
        c = cat.rows.get(x['u'], {}); x.update({k: c[k] for k in ('a', 'r') if c.get(k)})
    have = {x['u'] for x in items}
    rest = [{'t': c['t'], 'd': c['d'], 'k': topic_of(c['t'], c['s']), 'u': c['u'], 'f': '', **{k: c[k] for k in ('a', 'r') if c.get(k)}} for c in cat.rows.values() if c['u'] not in have]
    today = dt.date.today().isoformat(); count = {k: sum(x['k'] == k for x in items) for k in TOPICS}
    (OUT / 'index.json').write_text(json.dumps({'updated': today, 'topics': {k: TOPICS[k] for k in TOPICS if count[k]}, 'items': items}, ensure_ascii=False, separators=(',', ':')).replace('},{', '},\n{'), 'utf-8')
    # легкий список для сайту: по кілька останніх матеріалів кожної теми, сталі сторінки позначено g
    fresh, n, fixed = [], {}, {p for p, _ in PAGES}
    for x in items:
        if x.get('m'): continue # зникле з сайту лишається в архіві, але у відповіді не йде
        if x['u'] in fixed: fresh.append({**x, 'g': 1}); continue
        n[x['k']] = n.get(x['k'], 0) + 1
        if n[x['k']] <= 12: fresh.append(x)
    (OUT / 'fresh.json').write_text(json.dumps({'updated': today, 'total': len(items), 'items': fresh}, ensure_ascii=False, separators=(',', ':')), 'utf-8')
    rows = '\n'.join(f'| [{TOPICS[k]}]({k}) | {count[k]} | {next(x["d"] for x in items if x["k"] == k)} |' for k in TOPICS if count[k])
    (OUT / 'README.md').write_text(f'# Архів матеріалів ІМІ\n\nЗбирає бот `bot/imi_bot.py` із сайту [imi.org.ua]({BASE}). Оновлено {today}, повних текстів {len(items)}, усього в каталозі {len(items) + len(rest)}.\n\n| Тема | Матеріалів | Останній |\n| --- | --- | --- |\n{rows}\n\nСайт ІМІ дозволяє відтворювати й поширювати інформацію за умови збереження джерела, тому посилання на оригінал є в кожному файлі. Файли створює бот, вручну їх краще не правити.\n', 'utf-8')
    search_index.build(OUT, items + rest, lambda x: plain(read(OUT / x['f'])['body']) if x['f'] else '')
    return items


def main():
    a = argparse.ArgumentParser(); a.add_argument('--full', action='store_true'); a.add_argument('--limit', type=int, default=200)
    a.add_argument('--minutes', type=int, default=40); a.add_argument('--reindex', action='store_true'); o = a.parse_args()
    OUT.mkdir(exist_ok=True); sp = OUT / 'state.json'
    state = json.loads(sp.read_text('utf-8')) if sp.exists() else {'seen': {}}
    if o.reindex: return print('матеріалів', len(reindex()))
    net, t0, log = Net(), time.monotonic(), {'new': 0, 'changed': 0, 'gone': 0, 'empty': 0, 'failed': 0, 'kept': 0, 'cat': 0}
    late = lambda: time.monotonic() - t0 > o.minutes * 60 or log['new'] >= o.limit
    where = {}
    for p in OUT.glob('*/*/*.md'):
        d = read(p)
        if d: where[d['url']] = (p, d)

    for u in (BASE + '/deceased-journalists', BASE + '/russias-crimes'): # це сторінки-фільтри без тексту
        if u in where: where.pop(u)[0].unlink()

    for u, (p, d) in list(where.items()): # файли, збережені за старими правилами
        if topic_of(d['title'], d['topic']) != d['topic'] or short(d) != d['body']: where[u] = (write(u, d, topic_of(d['title'], d['topic']), p), d)

    def again(url, why): # порожню чи недоступну сторінку пробуємо ще кілька запусків, раптом сайт лежав
        n = int(str(state['seen'].get(url, '')).partition(':')[2] or 0) + 1; state['seen'][url] = f'{why}:{n}'

    def take(url, section, page=False):
        status, text = net.page(url)
        if status in (404, 410):
            # з архіву нічого не видаляємо, лише позначаємо, що на сайті сторінки зараз немає
            if url in where:
                p, d = where[url]
                if not d.get('missing'): d['missing'] = dt.date.today().isoformat(); write(url, d, d['topic'], p); log['gone'] += 1
            else: again(url, 'gone')
            return None
        if status != 200: log['failed'] += 1; return None
        art = article(text, url)
        if not art['title'] or len(art['body']) < (60 if page else 200): 
            log['empty'] += 1
            if url not in where: again(url, 'empty')
            return art
        if page: art['date'] = dt.date.today().isoformat() if url not in where else where[url][1]['date']
        old = where.get(url)
        # сторінка раптом схудла більш ніж удвічі: схоже на збій або злам, тримаємо повну версію
        if old and not page and len(old[1]['body']) > 800 and len(art['body']) < len(old[1]['body']) * .5: log['kept'] += 1; return art
        h = hashlib.sha1((art['title'] + art['body']).encode()).hexdigest()[:12]
        if old and state['seen'].get(url) == h and not old[1].get('missing'): return art
        topic = section if page else topic_of(art['title'], section)
        if page: art['date'] = dt.date.today().isoformat()
        where[url] = (write(url, art, topic, old and old[0]), art); state['seen'][url] = h; log['changed' if old else 'new'] += 1
        return art

    for path, topic in PAGES: take(BASE + path, topic, True)
    # свіже могли виправити або зняти, тож перевіряємо повторно
    edge = (dt.date.today() - dt.timedelta(days=RECHECK_DAYS)).isoformat(); pages = {BASE + p for p, _ in PAGES}
    for url, (p, d) in list(where.items()):
        if (not d.get('date') or d['date'] >= edge) and url not in pages and not o.full and not late(): take(url, d['topic'])

    cat, found, tried, done = catalog.Catalog(OUT), 0, 0, state.setdefault('cat', {})
    want = lambda u: u not in state['seen'] or re.fullmatch(r'(empty|gone)(:[1-4])?', state['seen'][u])

    def walk(path, topic): # список розділу: з нього беремо заголовки, дати, авторів і області
        nonlocal found, tried
        whole = done.get(path) != 'end'; n = done.get(path, 1) if whole else 1 # спершу весь розділ, далі лише нове
        while time.monotonic() - t0 < o.minutes * 60 and n < 5000:
            status, text = net.page(BASE + path + (f'/page/{n}' if n > 1 else '')); tried += 1
            got = catalog.cards(parse(text), lambda p: ARTICLE.match(p) and p not in SERVICE) if status == 200 else []
            found += len(got); fresh = sum(cat.add(c, topic, BASE) for c in got); log['cat'] += fresh
            if status in (404, 410) or status == 200 and not got:
                if whole and n > 1: done[path] = 'end'
                break
            if status != 200: break
            n += 1
            if whole: done[path] = n
            elif not fresh: break
        print(f'{path}: далі сторінка {done.get(path)}, у каталозі {len(cat.rows)}', flush=True)

    def texts(rows): # повні тексти, найновіші спершу
        for c in sorted(rows, key=lambda c: c['d'], reverse=True):
            if late(): return
            if want(BASE + c['u']) and BASE + c['u'] not in where: take(BASE + c['u'], c['s'])

    for path, topic in SECTIONS[:-1]: walk(path, topic)
    texts([c for c in cat.rows.values() if not c['u'].startswith('/news/') and c['s'] not in ('posibnyky', 'anonsy')])
    walk(*SECTIONS[-1])
    texts([c for c in cat.rows.values() if c['u'].startswith('/news/') and c['d'] >= NEWS_TEXT_SINCE])
    cat.save()
    status, text = net.page('https://j-mama.imi.org.ua/')
    for u in links(parse(text), 'j-mama.imi.org.ua') if status == 200 else []:
        if u not in state['seen'] and not late(): take(u, 'pravo')

    items = reindex(); now = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%d %H:%M')
    state['runs'] = ([f"{now} нових {log['new'] + log['cat']}, з них у каталозі {log['cat']}, змінених {log['changed']}, зникло з сайту {log['gone']}, збережено стару версію {log['kept']}, порожніх {log['empty']}, збоїв {log['failed']}, запитів {net.count}, усього {len(items)}"] + state.get('runs', []))[:30]
    sp.write_text(json.dumps(state, ensure_ascii=False, indent=0), 'utf-8'); print(state['runs'][0])
    if tried and not found and not log['new'] : sys.exit('Жодного посилання у списках. Мабуть, сайт змінив верстку або не відповідає, архів не чіпаю.')


if __name__ == '__main__':
    main()
