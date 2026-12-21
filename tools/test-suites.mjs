// Прогін великих наборів запитань (CSV з колонкою «запитання», роздільник «;»).
// Набори лежать у приватному репозиторії, тому шлях до них і до знімка передаємо явно:
//   node tools/test-suites.mjs ../imi-web-parser/redagalus/tests/*.csv --save /шлях/before.json
//   node tools/test-suites.mjs ../imi-web-parser/redagalus/tests/*.csv --compare /шлях/before.json [--waivers /шлях/waivers-suites.json] [--intended /шлях/intended-suites.json]
// --intended: навмисні зміни, що ще чекають погодження (позначка P). Вони не валять прогін, але й не вважаються погодженими
// Кожне запитання ставиться в новому чаті. Знімок: повний id теми, режим, підпис тексту, джерела.
// Код завершення 1, якщо відповідь зникла, змінилася тема чи режим, або (з --strict) текст чи джерела, і в tests/waivers.json (розділ suites) немає погодженої причини.
import fs from 'fs';
import vm from 'vm';

const at = p => new URL('../' + p, import.meta.url);
const html = fs.readFileSync(at('index.html'), 'utf8');
const files = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
const engineFiles = files.slice(0, files.indexOf('engine.js') + 1).filter(f => f !== 'icons.js');
let seed = 1; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const M = Object.create(Math); M.random = rnd; const store = {};
const ctx = vm.createContext({ console, Math: M, Date, setTimeout: () => 0, clearTimeout: () => {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } });
vm.runInContext(engineFiles.map(f => fs.readFileSync(at(f), 'utf8')).join('\n;\n') + '\n;this.E = Engine; this.SRC_ = SRC;', ctx);
const E = ctx.E;

const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const csvs = args.filter((a, i) => /\.csv$/i.test(a) && !/^--/.test(args[i - 1] || ''));
const row = l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ';' && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
const kind = a => !a ? 'none' : a.clarify ? 'clarify' : a.none ? 'none' : 'answer';
const text = a => a ? [a.title || '', ...(a.blocks || []).map(b => [b.h, b.p, b.person && b.person.n + ' ' + b.person.r, ...(b.list || [])].filter(Boolean).join(' ')), a.offer || ''].join(' ') : '';
const sig = s => { let h = 2166136261; for (const c of s.toLowerCase().replace(/\s+/g, ' ').trim()) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h.toString(36); };
const srcs = a => [...new Set((a.src || []).map(k => ctx.SRC_[k] ? ctx.SRC_[k][2] : k))].sort();
const wf = opt('--waivers'); // погодження для приватних наборів лежать поруч із ними, не тут
const waive = (() => { try { return JSON.parse(fs.readFileSync(wf || at('tests/waivers.json'), 'utf8')).suites || {}; } catch { return {}; } })();
const intended = (() => { const f = opt('--intended'); try { return f ? JSON.parse(fs.readFileSync(f, 'utf8')).suites || {} : {}; } catch { return {}; } })();
const snap = {};
for (const f of csvs) {
  const lines = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean), head = row(lines[0]), qi = head.indexOf('запитання');
  for (const l of lines.slice(1)) { const q = row(l)[qi]; if (!q) continue; E.reset(1); seed = 1; let a; try { a = E.ask(q); } catch (e) { a = { topic: 'ERROR', none: 1 }; } snap[q] = { id: a.topic || 'none', mode: kind(a), sig: sig(text(a)), src: srcs(a) }; }
}
const n = Object.keys(snap).length, none = Object.values(snap).filter(v => v.mode === 'none').length;
console.log(`Набори: ${n} запитань, без відповіді ${none}`);
let code = 0;
const cmp = opt('--compare');
if (cmp) { const old = JSON.parse(fs.readFileSync(cmp, 'utf8')), flat = typeof Object.values(old)[0] === 'string';
  // старий формат: "тема|режим" з префіксом теми
  const ko = o => typeof o === 'string' ? o : o.id + '|' + o.mode, kn = v => flat ? v.id.split(':')[0] + '|' + v.mode : v.id + '|' + v.mode, rows = [];
  for (const q of Object.keys(snap)) { const o = old[q], v = snap[q]; if (!o) continue; const why = []; if (ko(o) !== kn(v)) why.push(`${ko(o)} → ${kn(v)}`); if (!flat && o.sig !== v.sig) why.push('текст'); if (!flat && o.src.join(' ') !== v.src.join(' ')) why.push('джерела');
    if (why.length) rows.push({ q, why, lost: !/\|none$/.test(ko(o)) && v.mode === 'none' || v.id === 'ERROR', route: ko(o) !== kn(v), ok: waive[q], pend: !waive[q] && intended[q] }); }
  console.log(`Порівняно зі знімком${flat ? ' (старий формат: тема й режим)' : ''}: змінилося ${rows.length}, втрачено відповідей ${rows.filter(r => r.lost).length}, погоджено ${rows.filter(r => r.ok).length}, навмисні зміни (чекають погодження) ${rows.filter(r => r.pend).length}`);
  for (const r of rows) console.log(`  ${r.lost ? '✗' : r.ok ? '✓' : r.pend ? 'P' : '~'} ${r.q.slice(0, 80).padEnd(80)} ${r.why.join('; ')}${r.ok ? '  [' + r.ok + ']' : r.pend ? '  [чекає погодження: ' + r.pend + ']' : ''}`);
  if (rows.some(r => !r.ok && !(r.pend && !r.lost) && (r.lost || r.route || args.includes('--strict')))) code = 1; }
const save = opt('--save'); if (save) { fs.writeFileSync(save, JSON.stringify(snap, null, 1)); console.log('Збережено ' + save); }
process.exit(code);
