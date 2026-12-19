// Звіряє правила пошуку в archive.js і bot/search_index.py на словах з архіву: node tools/check-stem.mjs [файл-архіву.md ...]
import fs from 'node:fs'; import vm from 'node:vm'; import { execFileSync } from 'node:child_process';
const at = p => new URL('../' + p, import.meta.url), A = vm.runInThisContext(fs.readFileSync(at('archive.js'), 'utf8') + ';Archive');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(new URL(e.name + '/', d)) : e.name.endsWith('.md') ? [new URL(e.name, d)] : []);
const words = [...new Set(walk(at('archive/')).flatMap(f => A.fold(fs.readFileSync(f, 'utf8')).split(' ')))].filter(Boolean);
const py = JSON.parse(execFileSync('python3', ['-c', 'import sys,json;sys.path.insert(0,sys.argv[1]);import search_index as s;w=json.load(sys.stdin);print(json.dumps([[s.fold(x),s.stem(x),s.shard(s.stem(x))] for x in w]))', at('bot').pathname], { input: JSON.stringify(words), maxBuffer: 1 << 28 }));
const bad = words.filter((w, i) => A.fold(w) !== py[i][0] || A.stem(w) !== py[i][1] || A.shard(A.stem(w)) !== py[i][2]);
console.log(words.length, 'слів, розбіжностей', bad.length, bad.slice(0, 10)); process.exit(bad.length ? 1 : 0);
