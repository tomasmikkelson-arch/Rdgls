"""Заміри сервісу: холодний старт, перший запит, p50/p95, пік пам'яті, процесорний час, одночасні користувачі.
python hybrid/bench.py <моделі> <запити.jsonl> --use e5,fg --threads 2 [--n 60] [--conc 1,2,5,10]   → один рядок JSON"""
import argparse, json, os, subprocess, sys, threading, time, urllib.request
P = argparse.ArgumentParser(); P.add_argument('models'); P.add_argument('queries'); P.add_argument('--use', default='e5,fg'); P.add_argument('--threads', type=int, default=2); P.add_argument('--n', type=int, default=60); P.add_argument('--path', default='/api/interpret'); P.add_argument('--rr', default='mmarco'); P.add_argument('--e5', default='multilingual-e5-small'); P.add_argument('--conc', default='1,2,5,10'); P.add_argument('--port', type=int, default=8091); P.add_argument('--fg-file'); P.add_argument('--fp32', action='store_true'); a = P.parse_args()
Q = [json.loads(l) for l in open(a.queries)]; pct = lambda L, p: round(sorted(L)[min(len(L) - 1, int(len(L) * p))], 1)
t0 = time.time(); s = subprocess.Popen([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'service.py'), '--models', a.models, '--use', a.use, '--threads', str(a.threads), '--port', str(a.port), '--rr', a.rr, '--e5', a.e5, '--wait', '60000', '--queue', '64'] + (['--fg-file', a.fg_file] if a.fg_file else []) + (['--fp32'] if a.fp32 else []), stdout=subprocess.PIPE, text=True); s.stdout.readline(); up = time.time() - t0
def st(): t = open(f'/proc/{s.pid}/status').read(); g = lambda k: int(t.split(k + ':')[1].split()[0]) // 1024; c = open(f'/proc/{s.pid}/stat').read().rsplit(')', 1)[1].split(); return g('VmHWM'), g('VmRSS'), (int(c[11]) + int(c[12])) / os.sysconf('SC_CLK_TCK')
def one(q):
    t = time.perf_counter()
    try:
        with urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{a.port}{a.path}', json.dumps(q).encode(), {'content-type': 'application/json'}), timeout=120) as r: r.read(); ok = r.status == 200
    except Exception: ok = False
    return (time.perf_counter() - t) * 1000, ok
time.sleep(.3); R = {'use': a.use, 'threads': a.threads, 'fp32': a.fp32, 'cold_start_s': round(up, 2), 'rss_after_load_mb': st()[1], 'first_ms': round(one(Q[0])[0], 1), 'conc': {}}
try:
    for c in map(int, a.conc.split(',')):
        L, lk, it, bad = [], threading.Lock(), iter(range(a.n)), [0]; c0, w0 = st()[2], time.time()
        def work():
            while True:
                with lk: i = next(it, None)
                if i is None: return
                ms, ok = one(Q[i % len(Q)])
                with lk: L.append(ms); bad[0] += not ok
        T = [threading.Thread(target=work) for _ in range(c)]; [t.start() for t in T]; [t.join() for t in T]; w = time.time() - w0
        R['conc'][c] = {'p50': pct(L, .5), 'p95': pct(L, .95), 'max': round(max(L), 1), 'rps': round(a.n / w, 1), 'cpu_ms_per_req': round((st()[2] - c0) / a.n * 1000), 'errors': bad[0]}
    R['peak_rss_mb'] = st()[0]
finally: s.terminate(); s.wait()
print(json.dumps(R, ensure_ascii=False))
