// Прогін діалогів крізь одну конфігурацію: node hybrid/eval.mjs --in a.jsonl[,b.jsonl] --mode off|e5|fg|both --url http://127.0.0.1:8077 --out r.jsonl [--k '{"chat":.7}']
// Кожен діалог починається з порожнього чату й того самого зерна. Вихід: сирі відповіді з мітками автора.
import fs from 'node:fs'; import { loadEngine } from './load.mjs'; import { ask, http } from './adapter.mjs';
const opt = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; }, mode = opt('--mode') || 'off', X = loadEngine(opt('--root') ? { root: opt('--root') } : {}), I = mode === 'off' ? null : http(opt('--url') || 'http://127.0.0.1:8077', 20000), K = opt('--k') ? JSON.parse(opt('--k')) : null;
const D = opt('--in').split(',').flatMap(f => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))), out = [];
export const textOf = a => [a.title || '', ...(a.blocks || []).flatMap(b => [b.h, b.p, ...(b.list || []), ...(b.steps || []), b.found && b.found.t, b.cite && '[архів: ' + b.cite.t + '] ' + b.cite.p])].filter(x => typeof x === 'string' && x).join(' ').replace(/\s+/g, ' ');
for (const d of D) { X.reset(); const turns = [];
  for (let i = 0; i < d.turns.length; i++) { const t = d.turns[i]; let r; try { r = await ask(X, t.u, turns, { mode, interpret: I, K, trace: 1 }); } catch (e) { r = { a: { topic: 'ERROR', none: 1, blocks: [{ p: String(e.stack).slice(0, 300) }] }, via: 'error' }; }
    turns.push({ u: t.u, a: r.a }); const a = r.a;
    out.push({ id: d.id + '#' + i, lang: d.lang, group: d.group, ...t, a: { topic: a.topic || '', reason: a.reasonCode, none: a.none ? 1 : 0, clarify: a.clarify ? 1 : 0, chat: a.chat ? 1 : 0, conf: a.confidence, ents: a.entityIds || [], res: a.resolvedEntityIds || [], text: textOf(a).slice(0, 1200) }, via: r.via, ms: Math.round(r.ms), hybrid: r.hybrid }); } }
fs.writeFileSync(opt('--out'), out.map(x => JSON.stringify(x)).join('\n') + '\n'); console.log(mode, 'діалогів', D.length, 'реплік', out.length, 'змінено', out.filter(x => /^hybrid/.test(x.via)).length, 'збоїв сервісу', out.filter(x => x.hybrid && x.hybrid.error).length);
