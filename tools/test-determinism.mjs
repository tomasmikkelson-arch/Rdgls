// Детермінізм рушія (етап 2t.2): відповідь залежить лише від розмови, а не від того, що питали в інших розмовах раніше.
//   node tools/test-determinism.mjs [--list]
// Перевірки: холодний і прогрітий контекст, A→B→A, випадкова перестановка незалежних розмов, reset() без очищення варіантів,
// два контексти впереміш, повтор із тим самим зерном. Вихід 1, якщо щось розійшлося. Черга ділиться на 4 частини (через одну розмову),
// кожну перевіряє окремий процес, ~1 хв. Частина k/n окремо: --part k/n
import { spawn } from 'child_process'; import fs from 'fs'; import vm from 'vm'; import path from 'path'; import { fileURLToPath } from 'url';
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
const talk = (X, D, o = {}) => { X.E.reset(o.soft ? 0 : 1); if (!o.keepSeed) X.seed(o.s || 1); return D.map(q => { try { return (z => o.two ? [sig(z), core(z)] : (o.core ? core : sig)(z))(X.E.ask(q)); } catch (e) { return o.two ? ['виняток ' + e.message, 'виняток ' + e.message] : 'виняток ' + e.message; } }); };
const D = []; for (const f of ['ctx_2t1', 'ctx_2t2', 'stab_2s', 'stab_2s_d2', 'stab_2s_d3', 'blind_2t2', 'situ_2t2']) if (fs.existsSync(at(`tests/${f}.jsonl`))) for (const l of fs.readFileSync(at(`tests/${f}.jsonl`), 'utf8').split('\n').filter(Boolean)) { const t = JSON.parse(l).turns.filter(x => typeof x === 'string' && !/^\[/.test(x)); if (t.length) D.push(t); }
const S = fs.readFileSync(at('tests/snapshot_queries.txt'), 'utf8').split('\n').filter(Boolean); for (let i = 0; i < S.length; i += 6) D.push(S[i].split(' > '));
for (const q of ['голова комісії з журналістської етики', 'олена голуб', 'що таке нсжу', 'цедем']) D.push([q]); /* чотири запитання з рев'ю 6449951327 */
const PART = (process.argv.find((x, i) => process.argv[i - 1] === '--part') || '').split('/').map(Number), ORDER = ['прогрітий контекст, та сама черга', 'холодний контекст', 'випадкова перестановка розмов', 'A→B→A', 'новий чат без очищення варіантів: зміст той самий', 'два контексти впереміш', 'повтор із тим самим зерном'];
if (!PART[1]) { const N = 4, t0 = Date.now(), R = await Promise.all([...Array(N)].map((_, k) => new Promise(ok => { let o = ''; const p = spawn(process.execPath, [fileURLToPath(import.meta.url), '--part', `${k + 1}/${N}`], { stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.on('data', x => o += x); p.on('close', code => { try { ok(JSON.parse(o)); } catch { ok({ n: 0, why: { [`частина ${k + 1} не завершилась, код ${code}`]: ['збій процесу'] } }); } }); })));
  const W = {}; for (const r of R) for (const k in r.why) (W[k] = W[k] || []).push(...r.why[k]); const bad = Object.keys(W);
  console.log(`Розмов ${R.reduce((n, r) => n + r.n, 0)} з ${D.length}, ${((Date.now() - t0) / 1000).toFixed(0)} с`); for (const k of new Set([...ORDER, ...bad])) { const L = W[k] || []; console.log(`${L.length ? '✗' : '✓'} ${k}${L.length ? ': ' + L.length : ''}`); if (process.argv.includes('--list')) for (const x of L) console.log('    ' + x); else for (const x of L.slice(0, 4)) console.log('    ' + x); }
  process.exit(bad.length || R.reduce((n, r) => n + r.n, 0) !== D.length ? 1 : 0); }
{ const L = D.filter((_, i) => i % PART[1] === PART[0] - 1); D.length = 0; D.push(...L); }
const why = {}, bad = (k, d, i) => (why[k] = why[k] || []).push(`«${d.slice(0, (i ?? 0) + 1).join(' > ')}»`), diff = (k, d, a, b) => { const i = a.findIndex((x, j) => x !== b[j]); if (i >= 0) bad(k, d, i); };
/* одна й та сама відповідь порівнюється повністю (sig) і за змістом без вибору варіанта тексту (core): прогін один */
const both = (X, d, o) => talk(X, d, { ...o, two: 1 }), full = r => r.map(x => x[0]), mean = r => r.map(x => x[1]);
const W = ctx(), R0 = D.map(d => both(W, d)), ref = R0.map(full), rc = R0.map(mean);
/* прогрітий контекст: друга половина перевірок «та сама черга» й «A→B→A» іде одним проходом: A після сусідньої розмови B має дорівнювати A з першого проходу */
D.forEach((d, i) => diff(i % 2 ? 'A→B→A' : 'прогрітий контекст, та сама черга', d, ref[i], talk(W, d)));
for (let i = 1; i < D.length; i += 2) diff('A→B→A', D[i - 1], ref[i - 1], talk(W, D[i - 1]));
{ const n = 10, st = Math.floor(D.length / n); for (let k = 0; k < n; k++) { const j = Math.min(k * st + k % 7, D.length - 1); diff('холодний контекст', D[j], ref[j], talk(ctx(), D[j])); } }
{ const o = D.map((_, i) => i); let r = 7; for (let i = o.length - 1; i > 0; i--) { r = r * 48271 % 2147483647; const j = r % (i + 1); [o[i], o[j]] = [o[j], o[i]]; } for (const i of o) diff('випадкова перестановка розмов', D[i], ref[i], talk(W, D[i])); }
D.forEach((d, i) => diff('новий чат без очищення варіантів: зміст той самий', d, rc[i], talk(W, d, { core: 1, soft: 1, keepSeed: 1 })));
{ const A = ctx(), B = ctx(), n = Math.min(20, D.length >> 1), a = D.slice(0, n), b = D.slice(n, 2 * n); for (let i = 0; i < n; i++) { A.E.reset(1); A.seed(1); B.E.reset(1); B.seed(1); const p = [], q = []; for (let k = 0; k < Math.max(a[i].length, b[i].length); k++) { if (a[i][k]) p.push(sig(A.E.ask(a[i][k]))); if (b[i][k]) q.push(sig(B.E.ask(b[i][k]))); } diff('два контексти впереміш', a[i], ref[i], p); diff('два контексти впереміш', b[i], ref[n + i], q); } }
for (let i = 0; i < D.length; i += 6) for (const s of [17, 4242]) diff('повтор із тим самим зерном', D[i], talk(W, D[i], { s }), talk(W, D[i], { s }));
process.stdout.write(JSON.stringify({ n: D.length, why }));
