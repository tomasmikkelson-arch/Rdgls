# Гібридний режим (етап 2h, експеримент)

Рушій Redagalus лишається головним: факти, тексти, джерела, пам'ять і правила безпеки тільки в ньому. Дві невеликі моделі на нашому сервері допомагають зрозуміти, про що запитали. У браузер ваги не потрапляють, на `main` і на сайт цей режим не під'єднано.

| Файл | Що робить |
|---|---|
| `service.py` | `POST /api/interpret`, лише 127.0.0.1, черга, тайм-аут, межі розміру, без журналу запитів |
| `interpret.py` | перевіряє вхід, запускає E5 і FunctionGemma, повертає лише дозволені значення |
| `e5.py`, `train_heads.py` | вектори Multilingual E5 Small, пошук теми в каталозі, легкі класифікатори наміру, аспекту, продовження й безпеки |
| `fgemma.py`, `finetune_fg.py`, `export_gguf.py` | FunctionGemma 270M з обмеженим декодуванням, донавчання на процесорі, запис у GGUF |
| `arbiter.js` | вирішує, чи може підказка змінити відповідь рушія; безпеку й політику не чіпає |
| `adapter.mjs` | повний шлях Pipeline разом із сервісом; будь-який збій дає звичайну відповідь |
| `eval.mjs`, `score.py`, `bench.py` | порівняння чотирьох режимів і заміри |
| `manifest.json`, `fetch.py` | версії, ліцензії, розміри, SHA-256; `--verify` перевіряє без мережі |

## Запуск

```
python -m venv venv && venv/bin/pip install -r hybrid/requirements.txt
venv/bin/python hybrid/fetch.py ~/models                 # один раз, під час розгортання
REDAGALUS_MODELS=~/models node hybrid/export-index.mjs   # каталог тем із бази
venv/bin/python hybrid/service.py --models ~/models --use e5,fg --threads 2
node tools/test-hybrid.mjs                               # перевірки шва, моделі не потрібні
```

## Запит і відповідь

`{v, use, text, prev, target:{id,title}, lexical:[id]}` → `{e5:{topics:[[id,бал]], p, intent, safety, aspect, follow}, fg:{fn, p, topic, topics, aspect, follow, intent, state}, ms}`. Тексту для людини у відповіді немає.
