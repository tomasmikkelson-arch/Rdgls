"""Донавчена E5 як різниця з вихідною: зберігаються лише змінені тензори, без втрати точності.
python hybrid/e5_delta.py make    <моделі> <файл різниці>    e5-pt + e5-ft-pt → різниця
python hybrid/e5_delta.py restore <моделі> <файл різниці>    e5-pt + різниця → e5-ft-pt і e5-ft (ONNX fp32 та int8), зі звіркою SHA-256 за hybrid/manifest.json"""
import hashlib, json, os, shutil, sys; from os.path import join, dirname, abspath; import torch; from safetensors.torch import load_file, save_file
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
def make(M, F):
    a, b = load_file(join(M, 'e5-pt/model.safetensors')), load_file(join(M, 'e5-ft-pt/model.safetensors')); d = {k: v.contiguous() for k, v in b.items() if k not in a or a[k].dtype != v.dtype or not torch.equal(a[k], v)}
    save_file(d, F, {'format': 'pt', 'base_sha256': sha(join(M, 'e5-pt/model.safetensors'))}); print(len(d), 'тензорів', os.path.getsize(F), 'байтів', sha(F))
def restore(M, F):
    from transformers import AutoModel; from safetensors import safe_open
    if safe_open(F, 'pt').metadata()['base_sha256'] != sha(join(M, 'e5-pt/model.safetensors')): sys.exit('інша вихідна модель')
    torch.set_num_threads(2); net = AutoModel.from_pretrained(join(M, 'e5-pt')).eval(); sd = net.state_dict(); sd.update(load_file(F)); net.load_state_dict(sd); p = join(M, 'e5-ft-pt'); os.makedirs(p, exist_ok=True)
    save_file({k: v.contiguous().clone() for k, v in net.state_dict().items()}, join(p, 'model.safetensors'), {'format': 'pt'}); shutil.copy(join(M, 'e5-pt/config.json'), p)
    from finetune_e5 import export; export(net, M, join(M, 'e5-ft')); bad = 0
    for f in json.load(open(join(dirname(abspath(__file__)), 'manifest.json')))['files']:
        if f['path'].startswith('e5-ft/'): ok = sha(join(M, f['path'])) == f['sha256']; bad += not ok; print('той самий файл' if ok else 'ІНШІ БАЙТИ', f['path'])
    return bad
if __name__ == '__main__': sys.exit({'make': make, 'restore': restore}[sys.argv[1]](*sys.argv[2:]) or 0)
