// Детермінізм рушія (етап 2t.2): відповідь залежить лише від розмови, а не від того, що питали в інших розмовах раніше.
//   node tools/test-determinism.mjs [--list]
// Перевірки: холодний і прогрітий контекст, A→B→A, випадкова перестановка незалежних розмов, reset() без очищення варіантів,
// два контексти впереміш, повтор із тим самим зерном. Вихід 1, якщо щось розійшлося. ~30 с.
import fs from 'fs'; import vm from 'vm'; import path from 'path'; import { fileURLToPath } from 'url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), at = f => path.join(ROOT, f);
const html = fs.readFileSync(at('index.html'), 'utf8'), files = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
const SRC = files.slice(0, files.indexOf('pipeline.js') + 1).filter(f => !/^(icons\.js|voice\/voice\.js)$/.test(f)).map(f => fs.readFileSync(at(f), 'utf8')).join('\n;\n') + '\n;this.E = Engine;';
const script = new vm.Script(SRC);
/* кожен контекст має власний генератор випадкових чисел (mulberry32), щоб чергування контекстів його не змінювало */
function ctx() { const st = {}; let seed = 1; const M = Object.create(Math); M.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const c = vm.createContext({ console, Math: M, Date, setTimeout: () => 0, clearTimeout() {}, TextEncoder, TextDecoder, document: { querySelector: () => null }, localStorage: { getItem: k => st[k] ?? null, setItem: (k, v) => { st[k] = String(v); }, removeItem: k => { delete st[k]; } } });
  script.runInContext(c); return { E: c.E, seed: s => { seed = s; } }; }
const sig = a => JSON.stringify([a.topic, a.responseMode, a.confidence, a.reasonCode, a.resolvedEntityIds, a.title, a.blocks, a.offer, a.next, a.src]);
const core = a => JSON.stringify([a.topic, a.responseMode, a.confidence, a.reasonCode, a.resolvedEntityIds, a.missingEntityIds]); /* зміст без вибору варіанта тексту */
const talk = (X, D, o = {}) => { X.E.reset(o.soft ? 0 : 1); if (!o.keepSeed) X.seed(o.s || 1); return D.map(q => { try { return (o.core ? core : sig)(X.E.ask(q)); } catch (e) { return 'виняток ' + e.message; } }); };
const D = []; for (const f of ['ctx_2t1', 'ctx_2t2', 'stab_2s', 'stab_2s_d2', 'stab_2s_d3', 'blind_2t2']) if (fs.existsSync(at(`tests/${f}.jsonl`))) for (const l of fs.readFileSync(at(`tests/${f}.jsonl`), 'utf8').split('\n').filter(Boolean)) { const t = JSON.parse(l).turns.filter(x => typeof x === 'string' && !/^\[/.test(x)); if (t.length) D.push(t); }
const S = fs.readFileSync(at('tests/snapshot_queries.txt'), 'utf8').split('\n').filter(Boolean); for (let i = 0; i < S.length; i += 6) D.push(S[i].split(' > '));
for (const q of ['голова комісії з журналістської етики', 'олена голуб', 'що таке нсжу', 'цедем']) D.push([q]); /* чотири запитання з рев'ю 6449951327 */
const why = {}, bad = (k, d, i) => (why[k] = why[k] || []).push(`«${d.slice(0, (i ?? 0) + 1).join(' > ')}»`), diff = (k, d, a, b) => { const i = a.findIndex((x, j) => x !== b[j]); if (i >= 0) bad(k, d, i); };
const t0 = Date.now(), W = ctx(), ref = D.map(d => talk(W, d));
D.forEach((d, i) => diff('прогрітий контекст, та сама черга', d, ref[i], talk(W, d)));
{ const n = 40, st = Math.floor(D.length / n); for (let k = 0; k < n; k++) { const i = k * st + (k % 4 === 0 ? D.length - 1 - k * st - k % 7 : 0), j = Math.min(Math.max(i, 0), D.length - 1); diff('холодний контекст', D[j], ref[j], talk(ctx(), D[j])); } }
{ const o = D.map((_, i) => i); let r = 7; for (let i = o.length - 1; i > 0; i--) { r = r * 48271 % 2147483647; const j = r % (i + 1); [o[i], o[j]] = [o[j], o[i]]; } for (const i of o) diff('випадкова перестановка розмов', D[i], ref[i], talk(W, D[i])); }
for (let i = 0; i + 1 < D.length; i += 2) { const a = talk(W, D[i]); talk(W, D[i + 1]); diff('A→B→A', D[i], a, talk(W, D[i])); }
{ const rc = D.map(d => talk(W, d, { core: 1 })); D.forEach((d, i) => diff('новий чат без очищення варіантів: зміст той самий', d, rc[i], talk(W, d, { core: 1, soft: 1, keepSeed: 1 }))); }
{ const A = ctx(), B = ctx(), x = [], y = []; const a = D.slice(0, 60), b = D.slice(60, 120); for (let i = 0; i < 60; i++) { A.E.reset(1); A.seed(1); B.E.reset(1); B.seed(1); const p = [], q = []; for (let k = 0; k < Math.max(a[i].length, b[i].length); k++) { if (a[i][k]) p.push(sig(A.E.ask(a[i][k]))); if (b[i][k]) q.push(sig(B.E.ask(b[i][k]))); } diff('паралельні контексти', a[i], ref[i], p); diff('паралельні контексти', b[i], ref[60 + i], q); } }
for (let i = 0; i < D.length; i += 3) for (const s of [17, 4242]) diff('повтор із тим самим зерном', D[i], talk(W, D[i], { s }), talk(W, D[i], { s }));
const K = Object.keys(why); console.log(`Розмов ${D.length}, ${((Date.now() - t0) / 1000).toFixed(0)} с`);
for (const k of ['прогрітий контекст, та сама черга', 'холодний контекст', 'випадкова перестановка розмов', 'A→B→A', 'новий чат без очищення варіантів: зміст той самий', 'паралельні контексти', 'повтор із тим самим зерном']) { console.log(`${why[k] ? '✗' : '✓'} ${k}${why[k] ? `: розійшлося ${why[k].length}` : ''}`); for (const x of (why[k] || []).slice(0, process.argv.includes('--list') ? 99 : 8)) console.log('    ' + x); }
process.exitCode = K.length ? 1 : 0;
