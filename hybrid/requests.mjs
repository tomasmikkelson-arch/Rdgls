// Структуровані запити до пошуку для вибірки: node hybrid/requests.mjs --in a.jsonl[,b] --out r.jsonl. Пам'ять розмови веде справжній рушій, повний шлях Pipeline
import fs from 'node:fs'; import { loadEngine } from './load.mjs'; import { request } from './adapter.mjs';
const opt = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; }, X = loadEngine(), out = [];
for (const d of opt('--in').split(',').flatMap(f => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)))) { X.reset(); const T = []; for (const [i, t] of d.turns.entries()) { const u = t.u; out.push({ id: d.id + '#' + i, lang: d.lang, group: d.group, q: (() => { const z = X.E.snap(), pl = X.E.prepare(u), q = request(X.E, u, T, 'e5', null, pl); X.E.back(z); return q; })() }); const r = await X.P.ask(u, T); T.push({ u, a: r.a }); } }
fs.writeFileSync(opt('--out'), out.map(x => JSON.stringify(x)).join('\n') + '\n'); console.log(out.length);
