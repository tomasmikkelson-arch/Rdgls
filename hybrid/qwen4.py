"""Дослід: Qwen3.5-4B Q4_K_M без донавчання, лише локально, без режиму міркувань.
POST /api/rewrite  {text, turns}        той самий запит і формат, що й у rewrite.py (етап 2h.5)
POST /api/answer   {q, talk:[[репліка, тема відповіді]], facts:[…]} відповідь лише за наданими фактами: «[номери] текст» або «[0]», коли факту немає
Запуск: python hybrid/qwen4.py --model ФАЙЛ.gguf --port 8094 --threads 4. Текстів запитів не пише."""
import argparse, json, os, re, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rewrite as RW

SYS = '''Ти довідка Інституту масової інформації. Відповідай на запитання лише за пронумерованими фактами.
Правила:
- Спершу в квадратних дужках номери фактів, з яких узято відповідь, потім сама відповідь.
- Якщо факти не відповідають на запитання, напиши лише [0]. Схожий факт про іншу людину, організацію чи рік не підходить.
- Якщо відповідь є лише на частину запитання, дай її та скажи, чого у фактах немає.
- Не додавай нічого від себе: ні імен, ні чисел, ні дат, ні порад, ні припущень.
- Якщо запитання стверджує хибне, виправ за фактами.
- Розмова потрібна лише для того, щоб зрозуміти, про кого чи про що йдеться. Подяка чи зауваження без запитання: [0].
- Одне або два короткі речення мовою запитання.'''
SHOTS = [ # назви вигадано
 (['Марта Зоріна, редакторка «Степової хвилі».', '«Степову хвилю» заснував Олег Крук.', 'Каталог Обрій: у 2021 році 40 видань.'], 'Хто заснував «Степову хвилю»?', '[2] «Степову хвилю» заснував Олег Крук.'),
 (['Марта Зоріна, редакторка «Степової хвилі».', 'Каталог Обрій: у 2021 році 40 видань.'], 'Скільки видань було в Каталозі Обрій у 2019 році?', '[0]'),
 (['Harbor Post is a newspaper in Rivne.', 'Марта Зоріна, редакторка «Степової хвилі».'], 'Is Marta Zorina the editor of Harbor Post and when was it founded?', '[2] No, Marta Zorina is the editor of «Степова хвиля». The founding year of Harbor Post is not in my data.'),
 (['Каталог Обрій: у 2021 році 40 видань.', 'Каталог Обрій: у 2022 році 55 видань.'], 'В 2022 году в Каталоге Обрий стало больше изданий, чем в 2021?', '[1, 2] Да, в 2022 году в Каталоге Обрий 55 изданий, а в 2021 было 40.'),
 (['Марта Зоріна, редакторка «Степової хвилі».', 'Леся Тиха, редакторка «Гірського вісника».'], 'а в гірського хто', '[2] Редакторка «Гірського вісника» Леся Тиха.', [('Хто редактор Степової хвилі?', 'Степова хвиля')]),
 (['Марта Зоріна, редакторка «Степової хвилі».'], 'ясно, дякую, цього досить', '[0]', [('Хто редактор Степової хвилі?', 'Степова хвиля')]),
]
esc = RW.esc; cut = RW.cut
def ask(facts, q, talk=()):
    T = [f'Людина: {esc(cut(u, 200))}' + (f' (відповідь була про: {esc(cut(a, 60))})' if a else '') for u, a in talk][-3:]
    return 'Факти:\n' + '\n'.join(f'{i}. {esc(cut(f, 420))}' for i, f in enumerate(facts, 1)) + ('\nРозмова до цього:\n' + '\n'.join(T) if T else '') + f'\nЗапитання: {esc(cut(q, 600))}'
turn = lambda u, a=None: f'<|im_start|>user\n{u}<|im_end|>\n<|im_start|>assistant\n' + ('<think>\n\n</think>\n\n' if a is None else f'{a}<|im_end|>\n')
FORM = re.compile(r'^\s*\[([\d,\s]+)\]\s*(.*)$', re.S)

class Q:
    def __init__(s, path, threads, ctx=4096):
        from llama_cpp import Llama
        t = time.perf_counter(); s.m = Llama(model_path=path, n_ctx=ctx, n_threads=threads, n_threads_batch=threads, n_batch=512, verbose=False, seed=1); s.lock = threading.Lock()
        s.heads = {'rewrite': f'<|im_start|>system\n{RW.SYS}<|im_end|>\n' + ''.join(turn(RW.talk(h, u), RW.line(o)) for h, u, o in RW.SHOTS), 'answer': f'<|im_start|>system\n{SYS}<|im_end|>\n' + ''.join(turn(ask(x[0], x[1], x[3] if len(x) > 3 else ()), x[2]) for x in SHOTS)}
        s.st = {} # стан після незмінного початку: архітектура гібридна, частковий відкат кешу неможливий
        for k, h in s.heads.items(): s.m.reset(); s.m.eval(s.m.tokenize(h.encode(), special=True, add_bos=False)); s.st[k] = s.m.save_state()
        s.load_ms = round((time.perf_counter() - t) * 1000)
    def gen(s, k, body, n, stop):
        with s.lock:
            t = time.perf_counter(); s.m.load_state(s.st[k]); P = s.m.tokenize(s.heads[k].encode(), special=True, add_bos=False) + s.m.tokenize(body.encode(), special=True, add_bos=False)
            o = []; first = 0; text = ''; fin = 'length'; E = s.m.token_eos()
            for tok in s.m.generate(P, temp=0.0, repeat_penalty=1.0, reset=True):
                if not o: first = time.perf_counter() - t
                if tok == E or s.m.token_is_eog(tok) if hasattr(s.m, 'token_is_eog') else tok == E: fin = 'stop'; break
                o.append(tok); text = s.m.detokenize(o).decode('utf-8', 'ignore')
                if any(x in text for x in stop): fin = 'stop'; break
                if len(o) >= n: break
        return {'text': text, 'fin': fin, 'n_in': len(P) - len(s.st[k].input_ids[:s.st[k].n_tokens]), 'n_out': len(o), 'first_ms': round(first * 1000), 'ms': round((time.perf_counter() - t) * 1000)}
    def rewrite(s, q):
        T = [t for t in (q.get('turns') or []) if isinstance(t, dict)][-6:]; r = s.gen('rewrite', turn(RW.talk([(t.get('u') or '', t.get('a') or '') for t in T], q['text'])), 110, ['\n'])
        o = RW.parse(r['text']) if r['fin'] == 'stop' else None; bad = o is None; o = o or {'action': 'keep', 'question': '', 'from': []}
        return {**o, 'from': sorted({T[i - 1].get('n', i) for i in o['from'] if 0 < i <= len(T)}), **{k: r[k] for k in ('ms', 'first_ms', 'n_in', 'n_out')}, **({'bad': r['text'][:200]} if bad else {})}
    def answer(s, q):
        F = [str(f) for f in q['facts']][:10]; r = s.gen('answer', turn(ask(F, q['q'], [(str(t[0]), str(t[1])) for t in q.get('talk') or []])), 200, ['<|im_end|>']); m = FORM.match(r['text']); N = [int(x) for x in re.findall(r'\d+', m[1])] if m else []
        return {'use': [n for n in N if 0 < n <= len(F)], 'text': (m[2] if m else r['text']).strip(), 'none': bool(m) and not any(0 < n <= len(F) for n in N), **({'bad': 1} if not m or r['fin'] != 'stop' else {}), **{k: r[k] for k in ('ms', 'first_ms', 'n_in', 'n_out')}}

if __name__ == '__main__':
    A = argparse.ArgumentParser(); A.add_argument('--model', required=True); A.add_argument('--port', type=int, default=8094); A.add_argument('--threads', type=int, default=4); A.add_argument('--queue', type=int, default=16); A.add_argument('--wait', type=int, default=120000); a = A.parse_args(); M = Q(a.model, a.threads); slot = threading.Semaphore(1); n = 0; nl = threading.Lock()
    class H(BaseHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'
        def log_message(s, *_): pass
        def out(s, c, o): b = json.dumps(o, ensure_ascii=False).encode(); s.send_response(c); s.send_header('content-type', 'application/json; charset=utf-8'); s.send_header('content-length', str(len(b))); s.end_headers(); s.wfile.write(b)
        def do_GET(s): s.out(200, {'ok': True, 'load_ms': M.load_ms})
        def do_POST(s):
            global n
            L = int(s.headers.get('content-length') or 0)
            if not 0 < L <= 32768: s.close_connection = True; return s.out(413, {'error': 'size'})
            try: q = json.loads(s.rfile.read(L))
            except ValueError: return s.out(400, {'error': 'json'})
            f = {'/api/rewrite': M.rewrite, '/api/answer': M.answer}.get(s.path)
            if not f: return s.out(404, {'error': 'not found'})
            with nl:
                if n >= a.queue: return s.out(429, {'error': 'busy'})
                n += 1
            got = slot.acquire(timeout=a.wait / 1000)
            try: s.out(200, f(q)) if got else s.out(503, {'error': 'timeout'})
            except Exception as e: print('qwen4:', type(e).__name__, e, file=sys.stderr, flush=True); s.out(500, {'error': type(e).__name__})
            finally:
                if got: slot.release()
                with nl: n -= 1
    print(f'готово за {M.load_ms} мс', flush=True); ThreadingHTTPServer(('127.0.0.1', a.port), H).serve_forever()
