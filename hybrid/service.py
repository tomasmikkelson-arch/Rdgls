"""POST /api/search: пошук атомарних фактів (етап 2h.1). POST /api/interpret: тлумачення репліки на власному сервері (етап 2h). Лише 127.0.0.1 за замовчуванням; назовні його відкриває основний сервер сайту.
Запуск: python hybrid/service.py --models ~/models --use e5,fg --threads 2 --port 8077
Межі: тіло до 8 КБ, черга --queue, очікування --wait мс (далі 503, і сайт відповідає звичайним рушієм). Текст запитів не пишемо ні в журнал, ні на диск."""
import argparse, json, os, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
for k in ('HF_HUB_OFFLINE', 'TRANSFORMERS_OFFLINE', 'OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS'): os.environ[k] = '1'  # без мережі; numpy не крутить зайвих потоків, кількість потоків моделей задає --threads
from interpret import Interpreter, BadRequest
A = argparse.ArgumentParser(); A.add_argument('--models', default=os.path.expanduser('~/models')); A.add_argument('--use', default='e5,search'); A.add_argument('--threads', type=int, default=2); A.add_argument('--port', type=int, default=8077); A.add_argument('--host', default='127.0.0.1')
A.add_argument('--queue', type=int, default=16); A.add_argument('--wait', type=int, default=2500); A.add_argument('--parallel', type=int, default=1); A.add_argument('--fg-file'); A.add_argument('--zero-shot', action='store_true', help='модель без донавчання, повний опис функцій'); A.add_argument('--fp32', action='store_true'); A.add_argument('--e5', default='multilingual-e5-small', help='тека E5 у --models'); A.add_argument('--rr', default='mmarco', help='тека reranker у --models'); A.add_argument('--rw', help='файл ваг переформулювача у --models; без нього /api/rewrite вимкнено'); A.add_argument('--rw-threads', type=int, default=2); A.add_argument('--rw-wait', type=int, default=4000); a = A.parse_args()
USE = tuple(x for x in a.use.split(',') if x in ('e5', 'fg', 'search', 'rr')); I = Interpreter(a.models, USE, a.threads, not a.fp32, a.fg_file, not a.zero_shot, a.rr, a.e5); slots = threading.Semaphore(a.parallel); n = 0; nl = threading.Lock(); RW = None; rwl = threading.Semaphore(1)
if a.rw:
    from rewrite import Rewriter
    try: RW = Rewriter(os.path.join(a.models, a.rw), a.rw_threads)
    except Exception as e: print('переформулювач не завантажено:', type(e).__name__, file=sys.stderr, flush=True)  # пошук працює і без нього
class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(s, *_): pass
    def out(s, code, o): b = json.dumps(o, ensure_ascii=False).encode(); s.send_response(code); s.send_header('content-type', 'application/json; charset=utf-8'); s.send_header('cache-control', 'no-store'); s.send_header('content-length', str(len(b))); s.end_headers(); s.wfile.write(b)
    def do_GET(s): s.out(200, {'ok': True, 'use': USE, 'load_ms': I.load_ms, 'rewrite': RW.load_ms if RW else None}) if s.path == '/health' else s.out(404, {'error': 'not found'})
    def do_POST(s):
        global n
        if s.path not in ('/api/interpret', '/api/search', '/api/rewrite'): s.close_connection = True; return s.out(404, {'error': 'not found'})
        try: L = int(s.headers.get('content-length') or 0)
        except ValueError: L = 0
        if not 0 < L <= 8192: s.close_connection = True; return s.out(413, {'error': 'size'})
        try: q = json.loads(s.rfile.read(L))
        except ValueError: return s.out(400, {'error': 'json'})
        with nl:
            if n >= a.queue: return s.out(429, {'error': 'busy'})
            n += 1
        got = False; rw = s.path == '/api/rewrite'
        try:
            if rw: # окрема черга: повільна модель не затримує пошуку
                if not RW: return s.out(404, {'error': 'rewrite is off'})
                if not isinstance(q, dict) or not isinstance(q.get('text'), str) or not q['text'].strip(): return s.out(400, {'error': 'text'})
                if not rwl.acquire(timeout=a.rw_wait / 1000): return s.out(503, {'error': 'timeout'})
                try: return s.out(200, RW.run(q))
                finally: rwl.release()
            got = slots.acquire(timeout=a.wait / 1000)
            if not got: return s.out(503, {'error': 'timeout'})
            if s.path == '/api/search': return s.out(200, I.search(q, not (isinstance(q, dict) and q.get('rerank') is False))) if I.se else s.out(404, {'error': 'search is off'})
            use = [x for x in (q.get('use') if isinstance(q, dict) and isinstance(q.get('use'), list) else USE) if x in USE]
            s.out(200, I.run(q, use))
        except BadRequest as e: s.out(400, {'error': str(e)})
        except Exception as e: print('interpret:', type(e).__name__, file=sys.stderr); s.out(500, {'error': 'internal'})
        finally:
            if got: slots.release()
            with nl: n -= 1
ThreadingHTTPServer.request_queue_size = 64  # короткий сплеск отримує 429 чи 503, а не обрив з'єднання
print(f'готово за {I.load_ms} мс: {",".join(USE)}, http://{a.host}:{a.port}', flush=True)
ThreadingHTTPServer((a.host, a.port), H).serve_forever()
