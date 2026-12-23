/* Етап 2h.5, P0. Регресія 2h.4: порівняння двох років у різному порядку слів. Роки беремо з facts.js, а не вписуємо в тест: node tools/test-years.mjs [корінь] [--list] */
import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : path.join(path.dirname(fileURLToPath(import.meta.url)), '..')), list = process.argv.includes('--list');
const { loadEngine } = await import(pathToFileURL(path.join(root, 'hybrid/load.mjs'))); const X = loadEngine({ root }), Y = []; for (let y = 2015; y < 2035; y++) { const v = X.run(`Facts.baro.year(${y})`); if (v && v.t && v.full !== false) Y.push([y, v.t]); }
const full = Y.slice(0, 4), P = []; for (const a of full) for (const b of full) if (a[0] < b[0]) P.push([a, b]);
const ASK = [(a, b) => `порівняйте ${a} і ${b} по порушеннях`, (a, b) => `порівняй порушення за ${b} та ${a} роки`, (a, b) => `${a} і ${b}, де порушень більше?`, (a, b) => `а якщо порівняти ${a} з ${b} по порушеннях свободи слова`, (a, b) => `сравни ${a} и ${b} по нарушениям`, (a, b) => `сравните нарушения за ${a} и ${b} год`, (a, b) => `compare ${a} and ${b} violations`, (a, b) => `violations in ${a} vs ${b}`];
const txt = a => JSON.stringify(a.blocks || ''), bad = []; let n = 0, all = 0; const has = (a, v) => new RegExp('(^|\\D)' + v + '(\\D|$)').test(txt(a));
async function talk(U) { X.reset(); const T = []; let a; for (const u of U) { a = (await X.P.ask(u, T)).a; T.push({ u, a }); } return a; }
const t = (U, a, ok) => { all++; if (ok) n++; else bad.push(U.join(' | ') + ' → ' + (a.reasonCode || '') + ' ' + txt(a).slice(0, 90)); };
for (const [[a, va], [b, vb]] of P) for (const f of ASK) { const u = f(a, b), r = await talk([u]); t([u], r, !r.clarify && !r.none && has(r, va) && has(r, vb)); }
for (const [[a, va], [b, vb]] of P) for (const f of [ASK[0], ASK[4], ASK[6]]) for (const pre of ['хто така Оксана Романюк', 'що таке Білий список']) { const u = f(a, b), r = await talk([pre, u]); t([pre, u], r, !r.clarify && !r.none && has(r, va) && has(r, vb)); }
for (const [[a, va], [b, vb]] of P.slice(0, 5)) for (const u of [`а ${a} і ${b}?`, `і ${b} з ${a} порівняй`]) { const pre = 'скільки порушень було у ' + Y[Y.length - 1][0] + ' році', r = await talk([pre, u]); t([pre, u], r, has(r, va) && has(r, vb)); }
/* дзеркальні: порівняння без предмета лишається уточненням, порівняння медіа не стає роками */
for (const u of ['порівняй', 'порівняйте їх', 'сравни', 'compare them']) { const r = await talk([u]); t([u], r, !!r.clarify || !!r.none); }
if (list) console.log(bad.join('\n')); console.log(n === all ? `усі ${all} пройшли` : `не пройшли ${all - n} з ${all}`); process.exit(n === all ? 0 : 1);
