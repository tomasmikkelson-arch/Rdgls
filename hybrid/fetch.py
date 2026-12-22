"""Моделі з власного сховища: python hybrid/fetch.py <тека> [--verify]. Качає лише файли, яких немає, і звіряє SHA-256 із hybrid/manifest.json.
Потрібен один раз під час розгортання. Під час роботи сайту мережа не потрібна: сервіс читає тільки локальні файли. --verify нічого не качає."""
import hashlib, json, os, sys, urllib.request
D = sys.argv[1]; V = '--verify' in sys.argv; M = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'manifest.json'))); bad = 0
class NoAuth(urllib.request.HTTPRedirectHandler):
    def redirect_request(s, q, *a): return urllib.request.Request(a[-1])  # токен реєстру не передаємо на інший сервер
O = urllib.request.build_opener(NoAuth)
def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        while b := f.read(1 << 20): h.update(b)
    return h.hexdigest()
for f in M['files']:
    p = os.path.join(D, f['path'])
    if not os.path.exists(p) and not V and f.get('url'):
        os.makedirs(os.path.dirname(p), exist_ok=True); q = urllib.request.Request(f['url'])
        if f['url'].startswith('https://registry-1.docker.io/'):
            repo = f['url'].split('/v2/')[1].split('/blobs/')[0]; q.add_header('Authorization', 'Bearer ' + json.load(O.open(f'https://auth.docker.io/token?service=registry.docker.io&scope=repository:{repo}:pull'))['token'])
        with O.open(q, timeout=300) as s, open(p + '.part', 'wb') as w:
            while b := s.read(1 << 20): w.write(b)
        os.replace(p + '.part', p)
    ok = os.path.exists(p) and os.path.getsize(p) == f['bytes'] and sha(p) == f['sha256']; bad += not ok; print('гаразд' if ok else 'НЕМАЄ АБО ІНШИЙ', f['path'])
sys.exit(1 if bad else 0)
