"""Версійоване сховище ваг E5 Small у GitHub Releases. Два незалежні випуски: вихідна модель і донавчена.
python hybrid/release_e5.py pack  <моделі> <дані навчання> <куди>   складає дві теки з файлами, маніфестом, ліцензією та SHA256SUMS
python hybrid/release_e5.py check <тека випуску>                    звіряє розміри й SHA-256
python hybrid/release_e5.py upload <тека випуску>                   створює випуск і завантажує файли (потрібні gh з правом на випуски й MODELS_REPO=власник/репозиторій)
python hybrid/release_e5.py fetch <моделі>                          бере файли з випусків і звіряє їх (потрібен gh із доступом і MODELS_REPO=власник/репозиторій)
python hybrid/release_e5.py restore <моделі> --from <тека>          те саме без мережі: <тека> містить обидві теки випусків, узяті з будь-якого приватного сховища
Дані навчання приватні, тому сховищем має бути лише приватний репозиторій. Браузер ці файли не отримує ніколи."""
import hashlib, json, os, shutil, subprocess, sys, tarfile
H = os.path.dirname(os.path.abspath(__file__)); J = os.path.join; TAGS = {'base': 'e5-small-original-v1', 'ft': 'e5-small-redagalus-v1'}; MF = json.load(open(J(H, 'manifest.json')))
BASE = [('multilingual-e5-small/onnx_model.onnx', 'робоча fp32, ONNX'), ('multilingual-e5-small/onnx_model_qint8_avx512_vnni.onnx', 'робоча int8, ONNX, для AVX512-VNNI'), ('multilingual-e5-small/onnx_tokenizer.json', 'токенізатор'), ('multilingual-e5-small/onnx_config.json', 'налаштування ONNX-версії'), ('multilingual-e5-small/1_Pooling_config.json', 'усереднення векторів'), ('multilingual-e5-small/README.md', 'картка моделі від авторів'), ('e5-pt/model.safetensors', 'ваги PyTorch, з них починається донавчання'), ('e5-pt/config.json', 'налаштування PyTorch-версії')]
FT = [('e5-ft/onnx_model.onnx', 'донавчена fp32, ONNX'), ('e5-ft/onnx_model_qint8_avx512_vnni.onnx', 'донавчена int8, ONNX, робочий варіант'), ('e5-ft/onnx_tokenizer.json', 'токенізатор'), ('e5-ft-pt/model.safetensors', 'донавчені ваги PyTorch, з них можна донавчати далі'), ('e5-ft-pt/config.json', 'налаштування PyTorch-версії'), ('index/units.jsonl', 'одиниці знання, на яких зібрано індекс'), ('index/paraphrases.jsonl', 'запитання до одиниць'), ('index/safety.npz', 'класифікатор небезпеки поверх e5-ft'), ('index/kind.npz', 'класифікатор виду репліки поверх e5-ft')]
CODE = ['finetune_e5.py', 'recall.py', 'search.py', 'e5.py', 'build.py', 'safety_head.py', 'onnx2pt.py', 'e5_delta.py', 'release_e5.py', 'requirements.txt', 'requirements-train.txt', 'manifest.json', 'README.md']
MIT = '''The model weights are derived from "multilingual-e5-small" by Liang Wang, Nan Yang, Xiaolong Huang, Linjun Yang, Rangan Majumder, Furu Wei
(https://huggingface.co/intfloat/multilingual-e5-small, revision %s), published under the MIT License.

MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
''' % MF['models']['multilingual-e5-small']['revision']
def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        while b := f.read(1 << 20): h.update(b)
    return h.hexdigest()
def flat(p): return p.replace('/', '__')  # у випуску немає тек, тому шлях записано в назві
def pack(M, D, O):
    known = {f['path']: f['sha256'] for f in MF['files']}
    for k, files in (('base', BASE), ('ft', FT)):
        d = J(O, TAGS[k]); os.makedirs(d, exist_ok=True); L = []
        if k == 'ft':
            def clean(t): t.uid = t.gid = 0; t.uname = t.gname = ''; t.mtime = 0; return None if '__pycache__' in t.name else t
            with tarfile.open(J(d, 'training.tar'), 'w') as t:
                for c in CODE: t.add(J(H, c), 'code/' + c, filter=clean)
                t.add(D, 'data', filter=clean)
            L.append({'asset': 'training.tar', 'path': 'training.tar', 'note': 'код і дані донавчання; дані приватні'})
        for p, note in files:
            a = J(d, flat(p)); os.path.exists(a) and os.remove(a)
            try: os.link(J(M, p), a)
            except OSError: shutil.copy(J(M, p), a)
            L.append({'asset': flat(p), 'path': p, 'note': note})
        open(J(d, 'LICENSE'), 'w').write(MIT); L.append({'asset': 'LICENSE', 'path': 'LICENSE', 'note': 'MIT'})
        for f in L:
            a = J(d, f['asset']); f['bytes'] = os.path.getsize(a); f['sha256'] = sha(a)
            if known.get(f['path'], f['sha256']) != f['sha256']: sys.exit('не збігається з hybrid/manifest.json: ' + f['path'])
        m = {'tag': TAGS[k], 'model': 'multilingual-e5-small' if k == 'base' else 'e5-ft', 'licence': 'MIT', 'source': MF['models']['multilingual-e5-small'], 'runtime': MF['runtime'], 'files': L}
        if k == 'ft': m |= {'derived_from': TAGS['base'], 'training': MF['training'], 'recipe': 'python hybrid/build.py --models <моделі> --data <data з training.tar> --train; далі навчати з e5-ft-pt через finetune_e5.py --base'}
        json.dump(m, open(J(d, 'manifest.json'), 'w'), ensure_ascii=False, indent=1); open(J(d, 'SHA256SUMS'), 'w').write(''.join(f"{sha(J(d, a))}  {a}\n" for a in sorted([f['asset'] for f in L] + ['manifest.json']))); print(TAGS[k], len(L) + 2, 'файлів', sum(f['bytes'] for f in L), 'байтів')
def check(d):
    bad = 0; S = [l.rstrip('\n').split('  ', 1) for l in open(J(d, 'SHA256SUMS'))]
    for s, a in S: ok = os.path.exists(J(d, a)) and sha(J(d, a)) == s; bad += not ok; print('гаразд' if ok else 'НЕМАЄ АБО ІНШИЙ', a)
    return 1 if bad or not S else 0
def upload(d):
    R = os.environ['MODELS_REPO']; tag = os.path.basename(os.path.normpath(d))
    if subprocess.check_output(['gh', 'api', f'repos/{R}', '--jq', '.private'], text=True).strip() != 'true': sys.exit('репозиторій публічний, а дані навчання приватні')
    if check(d): return 1
    return subprocess.call(['gh', 'release', 'create', tag, '-R', R, '--prerelease', '--title', tag, '--notes', 'E5 Small, ліцензія MIT. Склад і походження в manifest.json, контрольні суми в SHA256SUMS.', *sorted(J(d, f) for f in os.listdir(d))])
def place(d, M):
    """файли випуску на свої місця. Спершу звіряємо всю теку, тож пошкоджена копія нічого не перезапише"""
    if not os.path.exists(J(d, 'SHA256SUMS')): print('немає теки', d); return 1
    if check(d): return 1
    known = {f['path']: f['sha256'] for f in MF['files']}
    for f in json.load(open(J(d, 'manifest.json')))['files']:
        if '/' not in f['path']: continue
        if known.get(f['path'], f['sha256']) != f['sha256']: print('не збігається з hybrid/manifest.json:', f['path']); return 1
        p = J(M, f['path']); os.makedirs(os.path.dirname(p), exist_ok=True); shutil.copy(J(d, f['asset']), p + '.part'); os.replace(p + '.part', p)
    return 0
def restore(M, *a): S = a[a.index('--from') + 1]; return max(place(J(S, t), M) for t in TAGS.values())
def fetch(M):
    R = os.environ['MODELS_REPO']; bad = 0
    for tag in TAGS.values():
        r = json.loads(subprocess.check_output(['gh', 'api', f'repos/{R}/releases/tags/{tag}'])); A = {a['name']: a['id'] for a in r['assets']}; d = J(M, '.release', tag); os.makedirs(d, exist_ok=True)
        for n, i in A.items():
            if not os.path.exists(J(d, n)):
                with open(J(d, n + '.part'), 'wb') as w: subprocess.check_call(['gh', 'api', '-H', 'Accept: application/octet-stream', f'repos/{R}/releases/assets/{i}'], stdout=w)
                os.replace(J(d, n + '.part'), J(d, n))
        bad |= place(d, M)
    return bad
if __name__ == '__main__': a = sys.argv[1:]; sys.exit({'pack': pack, 'check': check, 'upload': upload, 'fetch': fetch, 'restore': restore}[a[0]](*a[1:]) or 0)
