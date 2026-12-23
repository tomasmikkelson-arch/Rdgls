# Гібридний режим (етапи 2h і 2h.1, експеримент)

**Етап 2h.1.** FunctionGemma призупинено: код і опис лишаються, у замірах вона участі не бере. E5 шукає серед атомарних фактів, а не цілих карток.

| Файл 2h.1 | Що робить |
|---|---|
| `units.mjs` | складає індекс: картка, окремий факт, людина, організація, медіа, запис Барометра, порада з архіву. Текст дослівно з бази |
| `search.py` | BM25, n-грами й E5, злиття рангів, контекст розмови, перевага явно названої сутності |
| `rerank.py` | багатомовний cross-encoder, впорядковує ті самі 20 кандидатів |
| `safety_head.py` | відкалібрований класифікатор стану небезпеки поверх векторів E5 |
| `render.mjs` | складає відповідь за одиницею; модель тексту не пише |
| `oracle.mjs` | дає рушієві вже правильну одиницю: чи здатен він відповісти |
| `recall.py`, `rrtest.py`, `errors.py`, `judge2.py` | якість пошуку, reranker, класи помилок, сліпе оцінювання |
| `fit_pick.py` | правило, коли одиниця краща за готову відповідь. Лише на розробницьких даних |
| `tune_search.py` | ваги злиття, лише на розробницьких даних |
| `build.py` | одна команда для відтворення індексу, класифікатора й моделей |

**Підсумок.** Режим `units` (пошук без reranker) кращий за рушій на закритій вибірці. Режими `rz` і `rr` (вихідний і донавчений reranker) пошуку не поліпшили. На сайт нічого не під'єднано.

`POST /api/search`: `{text, prev, targets, about, own:{text}}` → `{units:[{id, f, e, r}], own, safety, intent, ms}`.

```
python hybrid/build.py --models ../models --data <приватні дані>
python hybrid/service.py --models ../models --use e5,search --e5 e5-ft --threads 1
node hybrid/eval.mjs --in діалоги.jsonl --mode units --out r.jsonl
```

## Етап 2h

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

## Збереження ваг E5

Моделі працюють лише на сервері, браузер їх не отримує.

| Що | Команда |
|---|---|
| Скласти випуски `e5-small-original-v1` і `e5-small-redagalus-v1` | `python hybrid/release_e5.py pack <моделі> <дані> <куди>` |
| Перевірити SHA-256 | `python hybrid/release_e5.py check <тека>` |
| Завантажити в GitHub Releases (потрібне право на випуски) | `MODELS_REPO=власник/репозиторій python hybrid/release_e5.py upload <тека>` |
| Відновити без мережі з теки, узятої з приватного сховища | `python hybrid/release_e5.py restore <моделі> --from <тека>` |
| Узяти з випусків | `MODELS_REPO=… python hybrid/release_e5.py fetch <моделі>` |
| Відновити донавчену модель із різниці (57 МБ) | `python hybrid/e5_delta.py restore <моделі> <різниця>` |
| Отримати ваги PyTorch з ONNX | `python hybrid/onnx2pt.py <моделі> <тека ONNX> <куди>` |
| Донавчати далі | `python hybrid/finetune_e5.py <моделі> --base <моделі>/e5-ft-pt --train … --out …` |

Дані навчання приватні, тому сховищем має бути приватний репозиторій: `upload` відмовляється працювати з публічним. Вихідну модель можна взяти й напряму: `fetch.py` качає закріплену ревізію та звіряє суми.
