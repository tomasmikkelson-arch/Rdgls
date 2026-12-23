"""Відновлення змісту репліки (етап 2h.5): невелика локальна модель робить із продовження розмови самостійне запитання.
Модель не відповідає людині, не оцінює фактів, не обирає джерел і не бачить безпекового маршруту. Її результат лише пропозиція: далі його перевіряють rewrite.js (жодних нових назв, дат, чисел і намірів) та рушій.
Без мережі: читає лише локальний файл ваг. Текст запитів нікуди не пише."""
import re, threading, time

SYS = '''Ти готуєш запитання для довідника. Перепиши останню репліку людини так, щоб її було зрозуміло без розмови.
Правила:
- Постав назву предмета замість займенника або додай її, якщо предмет пропущено. Назву бери з розмови дослівно.
- Збережи те, що саме питають, рік чи місяць, заперечення й мову людини.
- Незнайомі імена лишай як є.
- Нічого не додавай від себе: ні фактів, ні дат, ні назв. Не відповідай на запитання.
- keep: репліка й так зрозуміла, починає нову тему, або це подяка чи балачка.
- rewrite: предмет, те, що питають, або період треба взяти з розмови.
- clarify: можливі кілька різних предметів і вибрати не можна.
Відповідь одним рядком: keep, або rewrite [номери реплік людини, з яких узято предмет] запитання, або clarify [номери].'''

# приклади навмисно про вигадані назви, щоб модель не брала звідси справжніх
SHOTS = [
 ([('Хто така Марта Зоріна?', 'Марта Зоріна')], 'а де вона працює', {'action': 'rewrite', 'question': 'Де працює Марта Зоріна?', 'from': [1]}),
 ([('скільки видань у Каталозі Обрій за 2021 рік', 'Каталог Обрій')], 'а роком раніше?', {'action': 'rewrite', 'question': 'Скільки видань у Каталозі Обрій за 2020 рік?', 'from': [1]}),
 ([('Хто редактор Степової хвилі?', 'Степова хвиля'), ('а Гірського вісника?', 'Гірський вісник')], 'хто їх фінансує', {'action': 'rewrite', 'question': 'Хто фінансує Степову хвилю і Гірський вісник?', 'from': [1, 2]}),
 ([('у нас забрали диктофон на засіданні', 'Вилучення техніки'), ('дякую', '')], 'і куди з цим іти?', {'action': 'rewrite', 'question': 'Куди звертатися, якщо забрали диктофон на засіданні?', 'from': [1]}),
 ([('Кто основал Речной канал?', 'Речной канал')], 'Как подать запрос на информацию?', {'action': 'keep', 'question': '', 'from': []}),
 ([('Чим займається фонд Ластівка?', 'Фонд Ластівка'), ('А спілка Калина?', 'Спілка Калина')], 'повернімось до першої, хто нею керує', {'action': 'rewrite', 'question': 'Хто керує фондом Ластівка?', 'from': [1]}),
 ([('Who runs Harbor Post?', 'Harbor Post')], 'and when was it founded', {'action': 'rewrite', 'question': 'When was Harbor Post founded?', 'from': [1]}),
 ([('Що таке замовний матеріал?', 'Замовний матеріал')], 'ні, я не про матеріал, я про Петра Гайового, хто це', {'action': 'keep', 'question': '', 'from': []}),
 ([('Розкажи про Олега Крука', 'Олег Крук'), ('а про Лесю Тиху', 'Леся Тиха')], 'який номер телефону?', {'action': 'clarify', 'question': '', 'from': [1, 2]}),
 ([('Хто така Марта Зоріна?', 'Марта Зоріна')], 'дякую, зрозуміло', {'action': 'keep', 'question': '', 'from': []}),
]
# Модель пише коротку форму «дія [номери] запитання»: удвічі менше кроків, ніж JSON. Об'єкт складає сервер, і все, що не збіглося з формою, стає keep
FORM = re.compile(r'^(keep|clarify(?: \[([\d, ]*)\])?|rewrite \[([\d, ]*)\] (.{4,240}))$')
line = lambda o: o['action'] + (f" [{', '.join(map(str, o['from']))}]" if o['action'] != 'keep' else '') + (' ' + o['question'] if o['question'] else '')
def parse(t):
    m = FORM.match(t.strip().split('\n')[0].strip()); N = lambda x: [int(z) for z in re.findall(r'\d+', x or '')]
    if not m: return None
    return {'action': 'rewrite', 'question': m[4].strip(), 'from': N(m[3])} if m[4] else {'action': m[1].split()[0], 'question': '', 'from': N(m[2])}
cut = lambda s, n: re.sub(r'\s+', ' ', str(s)).strip()[:n]
esc = lambda s: s.replace('<|', '< |')

def talk(history, text):
    """Репліки людини пронумеровано. Від відповіді асистента лише назва картки, і позначено, що це не підтверджено."""
    L = []
    for i, (u, a) in enumerate(history, 1): L.append(f'{i}. Людина: {esc(cut(u, 240))}'); a and L.append(f'   Асистент відповів про: {esc(cut(a, 80))}')
    return '\n'.join(L + [f'Остання репліка: {esc(cut(text, 600))}'])

# запит до донавченої моделі: без довгої інструкції й прикладів, бо завдання вона вже знає. Менше тексту, отже й швидше
ONE = 'Перепиши останню репліку як самостійне запитання.'
def prompt(turns, text): return f"<|im_start|>user\n{ONE}\n{talk([(t.get('u') or '', t.get('a') or '') for t in turns], text)}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n"

class Rewriter:
    def __init__(s, path, threads=2, ctx=2560, shots=None):
        from llama_cpp import Llama
        t = time.perf_counter(); s.m = Llama(model_path=path, n_ctx=ctx, n_threads=threads, n_threads_batch=threads, n_batch=512, verbose=False, seed=1, logits_all=False)
        s.shots = 'rw' not in path.rsplit('/', 1)[-1] if shots is None else shots; s.lock = threading.Lock()
        s.head = f'<|im_start|>system\n{SYS}<|im_end|>\n' + ''.join(f'<|im_start|>user\n{talk(h, u)}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n{line(o)}<|im_end|>\n' for h, u, o in SHOTS)
        s.run({'text': 'дякую', 'turns': [{'n': 1, 'u': 'привіт', 'a': ''}]}); s.load_ms = round((time.perf_counter() - t) * 1000)
    def run(s, q):
        """q: {text, turns:[{n,u,a}]}. Номери реплік у відповіді повертаємо до номерів розмови."""
        T = [t for t in (q.get('turns') or []) if isinstance(t, dict)][-6:]; text = q.get('text'); assert isinstance(text, str) and text.strip()
        P = prompt(T, text) if not s.shots else s.head + f"<|im_start|>user\n{talk([(t.get('u') or '', t.get('a') or '') for t in T], text)}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n"
        with s.lock: t0 = time.perf_counter(); r = s.m.create_completion(P, max_tokens=110, temperature=0, stop=['<|im_end|>', '\n'])
        o = parse(r['choices'][0]['text']) if r['choices'][0]['finish_reason'] == 'stop' else None; bad = o is None; o = o or {'action': 'keep', 'question': '', 'from': []}
        return {**o, 'from': sorted({T[i - 1].get('n', i) for i in o['from'] if 0 < i <= len(T)}), 'ms': round((time.perf_counter() - t0) * 1000), **({'bad': 1} if bad else {})}
