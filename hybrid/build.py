"""Одна команда для відтворення індексу, класифікатора стану й донавчених моделей (етап 2h.1). Шляхи відносні, зерна сталі, мережа не потрібна.
python hybrid/build.py --models ../models --data ../redagalus/tests/hybrid/2h1/d2q [--train] [--check]
  без прапорців  units.jsonl → paraphrases.jsonl → safety.npz, kind.npz → вектори індексу
  --train        ще й донавчити E5 (e5-ft) і reranker (rr-ft): близько двох годин на 4 ядрах
  --check        нічого не будувати, лише звірити SHA-256 із manifest.json (те саме, що fetch.py --verify)
Дані навчання приватні й лежать у закритому репозиторії. Числа різних процесорів можуть відрізнятися в останніх знаках, тому збіг сум моделей гарантовано лише на тій самій машині; якість перевіряє recall.py."""
import argparse, hashlib, json, os, subprocess, sys
A = argparse.ArgumentParser(); A.add_argument('--models', required=True); A.add_argument('--data', required=True); A.add_argument('--train', action='store_true'); A.add_argument('--check', action='store_true'); A.add_argument('--threads', default='2'); a = A.parse_args()
H = os.path.dirname(os.path.abspath(__file__)); M, D = a.models, a.data; py = sys.executable; run = lambda *c: (print('»', ' '.join(map(str, c)), flush=True), subprocess.run(list(map(str, c)), check=True))
if a.check: sys.exit(subprocess.run([py, H + '/fetch.py', M, '--verify']).returncode)
os.makedirs(M + '/index', exist_ok=True); run('node', H + '/export-index.mjs', M + '/index/catalog.json'); run('node', H + '/units.mjs', M + '/index/units.jsonl')
import shutil; shutil.copy(D + '/paraphrases.jsonl', M + '/index/paraphrases.jsonl')
if a.train: run(py, H + '/finetune_e5.py', M, '--train', D + '/pairs_train.jsonl', '--out', M + '/e5-ft', '--threads', a.threads); run(py, H + '/finetune_rr.py', M, '--train', D + '/pairs_train.jsonl', '--out', M + '/rr-ft', '--threads', a.threads)
e5 = json.load(open(H + '/manifest.json')).get('active', {}).get('e5', 'multilingual-e5-small'); run(py, H + '/safety_head.py', M, '--train', D + '/safety_train.jsonl', '--out', M + '/index/safety.npz', '--e5', e5); run(py, H + '/safety_head.py', M, '--kind', '--train', D + '/kind_train.jsonl', '--out', M + '/index/kind.npz', '--e5', e5)
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest(); [print(f, os.path.getsize(M + '/' + f), sha(M + '/' + f)) for f in ('index/units.jsonl', 'index/paraphrases.jsonl', 'index/safety.npz', 'index/kind.npz')]
