// Прогін великих наборів запитань (CSV з колонкою «запитання», роздільник «;»).
// Набори лежать у приватному репозиторії, тому шлях до них і до знімка передаємо явно:
//   node tools/test-suites.mjs ../imi-web-parser/redagalus/tests/*.csv --save /шлях/before.json
//   node tools/test-suites.mjs ../imi-web-parser/redagalus/tests/*.csv --compare /шлях/before.json
// Кожне запитання ставиться в новому чаті. Знімок: тема й тип відповіді. Код завершення 1, якщо щось змінилося з відповіді на «немає відповіді».
import fs from 'fs';
import vm from 'vm';

const at = p => new URL('../' + p, import.meta.url);
const html = fs.readFileSync(at('index.html'), 'utf8');
const files = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
const engineFiles = files.slice(0, files.indexOf('engine.js') + 1).filter(f => f !== 'icons.js');
let seed = 1; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const M = Object.create(Math); M.random = rnd; const store = {};
const ctx = vm.createContext({ console, Math: M, Date, setTimeout: () => 0, clearTimeout: () => {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } });
vm.runInContext(engineFiles.map(f => fs.readFileSync(at(f), 'utf8')).join('\n;\n') + '\n;this.E = Engine;', ctx);
const E = ctx.E;

const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const csvs = args.filter((a, i) => /\.csv$/i.test(a) && !/^--/.test(args[i - 1] || ''));
const row = l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ';' && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
const kind = a => !a ? 'none' : a.clarify ? 'clarify' : a.none ? 'none' : 'answer';
const snap = {};
for (const f of csvs) {
  const lines = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean), head = row(lines[0]), qi = head.indexOf('запитання');
  for (const l of lines.slice(1)) { const q = row(l)[qi]; if (!q) continue; E.reset(); seed = 1; let a; try { a = E.ask(q); } catch (e) { a = { topic: 'ERROR', none: 1 }; } snap[q] = (a.topic || 'none').split(':')[0] + '|' + kind(a); }
}
const n = Object.keys(snap).length, none = Object.values(snap).filter(v => /\|none$/.test(v)).length;
console.log(`Набори: ${n} запитань, без відповіді ${none}`);
let code = 0;
const cmp = opt('--compare');
if (cmp) { const old = JSON.parse(fs.readFileSync(cmp, 'utf8')); const ch = Object.keys(snap).filter(q => old[q] && old[q] !== snap[q]);
  const lost = ch.filter(q => !/\|none$/.test(old[q]) && /\|(none|ERROR)$/.test(snap[q]) || /^ERROR/.test(snap[q]));
  console.log(`Порівняно зі знімком: змінилося ${ch.length}, втрачено відповідей ${lost.length}`);
  for (const q of ch) console.log(`  ${lost.includes(q) ? '✗' : '~'} ${q.slice(0, 80).padEnd(80)} ${old[q]} → ${snap[q]}`);
  if (lost.length) code = 1; }
const save = opt('--save'); if (save) { fs.writeFileSync(save, JSON.stringify(snap, null, 1)); console.log('Збережено ' + save); }
process.exit(code);
