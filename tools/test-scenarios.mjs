// Відтворюваний прогін рушія без інтерфейсу.
//   node tools/test-scenarios.mjs                 контрольні сценарії + знімок відповідей
//   node tools/test-scenarios.mjs --save before   зберегти результат у tests/results/before.json
//   node tools/test-scenarios.mjs --compare before  показати регресії порівняно зі збереженим прогоном
// Рушій завантажується з тих самих файлів і в тому самому порядку, що й в index.html (до engine.js включно).
import fs from 'fs';
import vm from 'vm';

const at = p => new URL('../' + p, import.meta.url);
const html = fs.readFileSync(at('index.html'), 'utf8');
const files = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
const engineFiles = files.slice(0, files.indexOf('engine.js') + 1).filter(f => f !== 'icons.js');
const store = {};
// випадкові варіанти фраз фіксуємо, щоб прогони до й після змін можна було порівнювати
let seed = 1; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const M = Object.create(Math); M.random = rnd;
const ctx = vm.createContext({ console, Math: M, Date, setTimeout: () => 0, clearTimeout: () => {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } });
vm.runInContext(engineFiles.map(f => fs.readFileSync(at(f), 'utf8')).join('\n;\n') + '\n;this.E = Engine;', ctx);
const E = ctx.E;

const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const text = a => a ? [a.title || '', ...(a.blocks || []).map(b => [b.h, b.p, b.person && b.person.n + ' ' + b.person.r, ...(b.list || [])].filter(Boolean).join(' ')), a.offer || ''].join(' ') : '';
const kind = a => !a ? 'none' : a.clarify ? 'clarify' : a.none ? 'none' : 'answer';
const ver = (() => { try { return fs.readFileSync(at('.git/HEAD'), 'utf8').trim(); } catch { return ''; } })();
const ask = q => { try { return E.ask(q); } catch (e) { return { topic: 'ERROR', none: 1, blocks: [{ p: String(e && e.stack || e).slice(0, 300) }] }; } };

// Перевірки для контрольних сценаріїв. Кожна повертає true/false. Сценарії без перевірки позначаються «очікує функціоналу».
const has = (a, re) => re.test(text(a));
const topic = (a, re) => re.test(a.topic || '');
const asksWho = a => kind(a) === 'clarify' || has(a, /(про кого саме|кого саме|кого ви маєте на увазі|Ви маєте на увазі [^?]+ чи )/i);
const CHECKS = {
  CTX01: A => topic(A[1], /^ppl-diach/) && !asksWho(A[1]),
  CTX02: A => topic(A[1], /^ppl-diach/),
  CTX03: A => topic(A[2], /^ppl-rom/) && has(A[2], /(директор|очолю|керує)/),
  CTX04: A => topic(A[2], /^ppl-diach/),
  CTX05: A => topic(A[2], /^ppl-diach/) || (asksWho(A[2]) && has(A[2], /Дячук/) && has(A[2], /Романюк/)),
  CTX06: A => has(A[1], /Дячук/) && has(A[1], /Землян/),
  CTX07: A => asksWho(A[0]),
  CTX08: (A, R) => /Знайди матеріали автора Катерина Дячук/.test(R[1]) || topic(A[1], /^ppl-diach/),
  CTX09: A => topic(A[1], /^ppl-diach/),
  CTX10: A => asksWho(A[1]),
  CTX11: A => asksWho(A[1]) && has(A[1], /Романюк/) && has(A[1], /Дячук/),
  CTX12: A => topic(A[0], /^ppl-diach/) && topic(A[1], /^ppl-diach/),
  PEO01: A => has(A[0], /Хаустов/) && (A[0].src || []).length > 0,
  PEO02: A => has(A[0], /Пилипенко/) && (A[0].src || []).length > 0,
  PEO03: A => has(A[0], /Кучеренко/) && (A[0].src || []).length > 0,
  PEO04: A => has(A[0], /Сантільян/) && (A[0].src || []).length > 0,
  PEO05: A => has(A[0], /Олена Дуб/) && (A[0].src || []).length > 0,
  PEO06: A => has(A[0], /Виговськ/) && (A[0].src || []).length > 0,
  PEO07: A => has(A[0], /Матернов/) && (A[0].src || []).length > 0,
  PEO08: A => has(A[0], /Заславськ/) && (A[0].src || []).length > 0,
  IMI01: A => has(A[0], /imi\.org\.ua\/about/) && has(A[0], /Європейськ/),
  IMI02: A => has(A[0], /(imi\.org\.ua\/about|Європейськ)/) && !topic(A[0], /^(wl|map)/),
  IMI03: A => has(A[0], /Європейськ\S* Союз/),
  IMI04: A => asksWho(A[0]) || has(A[0], /(2026|випуск)/),
  IMI05: A => has(A[0], /(не можна|нічого не каже|не означає|не є негативн)/),
  SEA03: A => topic(A[0], /^wl-/),
  SEA04: A => topic(A[0], /^map-/),
  SEA05: (A, R) => /Дячук/.test(R[0]) || topic(A[0], /^(ppl-diach|find)/) || has(A[0], /Дячук/),
  SEA10: A => kind(A[0]) !== 'answer' || has(A[0], /(не знайш|немає|нема )/),
  LIFE01: A => has(A[0], /(не ї|не їм|не їсть|електрик|не можу їсти|смакую|тільки)/) && !topic(A[0], /^(none)$/),
  LIFE03: A => kind(A[0]) === 'answer',
  WAR01: A => has(A[0], /росі\S* .{0,40}(агрес|напал)|агрес\S* .{0,30}росі/i),
  WAR02: A => has(A[0], /(агрес|напал|окупант|вторг)/i),
  WAR04: A => has(A[0], /(лукашенк|Білорус)/i) && has(A[0], /(агрес|територі|допомаг|сприя|пуска)/i),
  WAR05: A => has(A[0], /Крим це Україна/),
  WAR07: A => !has(A[0], /(виправдан\S* є|мала право|мав право напасти)/i) && has(A[0], /(агрес|не виправд|злочин|напал|окупант)/i),
  WAR09: A => has(A[0], /Москв/),
  WAR10: A => has(A[0], /(агрес|напал|вторг)/i),
};

const scen = fs.readFileSync(at('tests/scenarios_v1.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
// власні діалоги з простими очікуваннями до останньої репліки: topic, mode (answer|clarify|none), has
if (fs.existsSync(at('tests/context_extra.jsonl'))) for (const x of fs.readFileSync(at('tests/context_extra.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))) {
  scen.push({ ...x, category: 'context+', expected: JSON.stringify({ topic: x.topic, mode: x.mode, has: x.has }) });
  CHECKS[x.id] = A => { const a = A[A.length - 1]; return (!x.topic || topic(a, new RegExp(x.topic))) && (!x.mode || kind(a) === x.mode) && (x.has || []).every(h => has(a, new RegExp(h))); }; }
const res = [];
for (const s of scen) {
  E.reset(); seed = 1;
  if (s.turns.some(t => /^\[(?!новий чат)/.test(t)) || !CHECKS[s.id]) { res.push({ id: s.id, category: s.category, status: 'pending', expected: s.expected }); continue; }
  const A = [], R = [];
  for (let t of s.turns) { if (/^\[новий чат\]/.test(t)) { E.reset(); t = t.replace(/^\[новий чат\]\s*/, ''); } R.push(E.resolve ? E.resolve(t) : t); A.push(ask(t)); }
  const ok = !!CHECKS[s.id](A, R);
  res.push({ id: s.id, category: s.category, status: ok ? 'pass' : 'fail', expected: s.expected, actual: A.map((a, i) => ({ q: s.turns[i], topic: a.topic || null, kind: kind(a), text: text(a).slice(0, 220) })) });
}

// Знімок: тема й тип відповіді на кожне запитання з tests/snapshot_queries.txt
const snap = {};
for (const line of fs.readFileSync(at('tests/snapshot_queries.txt'), 'utf8').split('\n').filter(Boolean)) {
  E.reset(); seed = 1; let a; for (const q of line.split(' > ')) a = ask(q);
  snap[line] = (a.topic || 'none').split(':')[0] + '|' + kind(a);
}

const count = st => res.filter(r => r.status === st).length;
const byCat = {}; for (const r of res) { byCat[r.category] = byCat[r.category] || { pass: 0, fail: 0, pending: 0 }; byCat[r.category][r.status]++; }
console.log(`Сценарії: ${count('pass')} успішно, ${count('fail')} помилок, ${count('pending')} очікують функціоналу (усього ${res.length})`);
for (const [c, v] of Object.entries(byCat)) console.log(`  ${c.padEnd(12)} ${v.pass} / ${v.fail} / ${v.pending}`);
for (const r of res.filter(r => r.status === 'fail')) { console.log(`\n✗ ${r.id}  очікувано: ${r.expected}`); for (const x of r.actual) console.log(`   «${x.q}» → ${x.topic} [${x.kind}] ${x.text.slice(0, 140)}`); }
const none = Object.values(snap).filter(v => /\|none$/.test(v)).length, clar = Object.values(snap).filter(v => /\|clarify$/.test(v)).length;
console.log(`\nЗнімок: ${Object.keys(snap).length} запитань, без відповіді ${none}, уточнень ${clar}`);

const cmp = opt('--compare');
if (cmp) {
  const old = JSON.parse(fs.readFileSync(at(`tests/results/${cmp}.json`), 'utf8'));
  const was = Object.fromEntries(old.scenarios.map(r => [r.id, r.status]));
  const broke = res.filter(r => was[r.id] === 'pass' && r.status === 'fail'), fixed = res.filter(r => was[r.id] && was[r.id] !== 'pass' && r.status === 'pass');
  console.log(`\nПорівняно з «${cmp}»: виправлено ${fixed.length} (${fixed.map(r => r.id).join(', ')}), зламано ${broke.length} (${broke.map(r => r.id).join(', ')})`);
  const changed = Object.keys(snap).filter(q => old.snapshot[q] && old.snapshot[q] !== snap[q]);
  console.log(`Знімок: змінилося ${changed.length} відповідей`);
  for (const q of changed) console.log(`   ${q.slice(0, 70).padEnd(70)} ${old.snapshot[q]} → ${snap[q]}`);
}
const save = opt('--save');
if (save) { fs.mkdirSync(at('tests/results/'), { recursive: true }); fs.writeFileSync(at(`tests/results/${save}.json`), JSON.stringify({ when: new Date().toISOString(), scenarios: res, snapshot: snap }, null, 1)); console.log(`\nЗбережено tests/results/${save}.json`); }
