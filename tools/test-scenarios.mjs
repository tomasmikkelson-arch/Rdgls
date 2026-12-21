// Відтворюваний прогін рушія без інтерфейсу.
//   node tools/test-scenarios.mjs                    сценарії + знімок відповідей, порівняння з tests/results/baseline.json
//   node tools/test-scenarios.mjs --save NAME        зберегти результат у tests/results/NAME.json
//   node tools/test-scenarios.mjs --compare NAME     порівняти з tests/results/NAME.json замість baseline
//   node tools/test-scenarios.mjs --engine           сценарії лише через Engine.ask(), без Proof, Finder і Archive
//   node tools/test-scenarios.mjs --no-enrich        без уривків з архіву в готових відповідях (Archive.enrich)
//   node tools/test-scenarios.mjs --only AUD         лише сценарії, чий id починається з AUD
// Код завершення 1 (критична регресія), якщо: провалено сценарій з "critical": true; сценарій, який раніше проходив, тепер не проходить;
// у знімку відповідь стала «немає відповіді» або впала з помилкою.
//
// Скрипти завантажуються з index.html у тому самому порядку, що й на сайті. Сценарії проходять той самий шлях, що й у send():
// Proof.reply → Finder.reply(Engine.refer) → Archive.more → Engine.ask → Proof.near → пошук невідомої організації.
// Архів читається з теки archive/ з диска. Знімок (tests/snapshot_queries.txt) завжди йде лише через Engine.ask(), щоб бути порівнюваним із попередніми.
import fs from 'fs';
import vm from 'vm';

const at = p => new URL('../' + p, import.meta.url);
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; }, flag = k => args.includes(k);
const html = fs.readFileSync(at('index.html'), 'utf8');
const files = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
const load = files.slice(0, files.indexOf('check.js') + 1).filter(f => !/^(icons\.js|voice\/voice\.js)$/.test(f));
const store = {};
// випадкові варіанти фраз фіксуємо, щоб прогони до й після змін можна було порівнювати
let seed = 1; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const M = Object.create(Math); M.random = rnd;
const ctx = vm.createContext({ console, Math: M, Date, setTimeout, clearTimeout, document: { querySelector: () => null }, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } });
vm.runInContext(load.map(f => fs.readFileSync(at(f), 'utf8')).join('\n;\n') + '\n;this.E = Engine; this.A = Archive; this.F = Finder; this.P = Proof;', ctx);
const { E, A, F, P } = ctx;
const ENRICH = !flag('--no-enrich'); const PIPE = !flag('--engine') && fs.existsSync(at('archive/index.json'));
if (PIPE) A.use('archive/', p => fs.promises.readFile(at('archive/' + p), 'utf8').then(t => /\.json$/.test(p) ? JSON.parse(t) : t));

const text = a => a ? [a.title || '', ...(a.blocks || []).map(b => [b.h, b.p, b.person && b.person.n + ' ' + b.person.r, ...(b.list || []), b.found && [b.found.t, b.found.a, ...(b.found.ps || []).map(z => z.p || z)].join(' ')].filter(Boolean).join(' ')), a.offer || ''].join(' ') : '';
const kind = a => !a ? 'none' : a.clarify ? 'clarify' : a.none ? 'none' : 'answer';
const ask = q => { try { return E.ask(q); } catch (e) { return { topic: 'ERROR', none: 1, blocks: [{ p: String(e && e.stack || e).slice(0, 300) }] }; } };
// один крок розмови так, як його робить send() в index.html (без розширеного пошуку й уривків з архіву)
async function step(q, turns) {
  try {
    if (!PIPE) return { a: ask(q), via: 'engine' };
    const last = turns[turns.length - 1], got = await P.reply(q, turns) || await F.reply(last && last.a.find ? q : E.refer(q), last && last.a);
    if (got) return { a: E.hear(q, got), via: got.topic === 'find' ? 'finder' : 'proof' };
    if (A.wants(q, last && last.a)) return { a: E.hear(q, await A.more(last.a)), via: 'archive' };
    const a = E.ask(q);
    if (a.none && !a.grave && !a.keep) { const z = await P.near(q, turns); if (z) return { a: E.hear(q, z, 1), via: 'proof' }; }
    const on = a.none && E.orgName(q); if (on) { const z = await F.reply('знайди «' + on + '»', null); if (z) return { a: E.hear(q, z, 1), via: 'finder' }; }
    if (ENRICH) { const r = E.rate(await A.enrich(a.asked || q, a)); return { a: r, via: r === a && !r.arch ? 'engine' : 'engine+archive' }; } // уривки з архіву, як на сайті
    return { a, via: 'engine' };
  } catch (e) { return { a: { topic: 'ERROR', none: 1, blocks: [{ p: String(e && e.stack || e).slice(0, 300) }] }, via: 'error' }; }
}

// Перевірки для контрольних сценаріїв v1. Кожна повертає true/false. Сценарії без перевірки позначаються «відкладено» (функціоналу ще немає).
const has = (a, re) => re.test(text(a));
const topic = (a, re) => re.test(a.topic || '');
const ent = (a, id) => (a.entityIds || []).includes(id);
const src = a => (a.src || []).length > 0;
const asksWho = a => kind(a) === 'clarify' || has(a, /(про кого саме|кого саме|кого ви маєте на увазі|Ви маєте на увазі [^?]+ чи )/i);
const CHECKS = {
  CTX01: A => topic(A[1], /^ppl-diach/) && ent(A[1], 'ppl-diach') && !asksWho(A[1]) && has(A[1], /Дячук|відділ/),
  CTX02: A => topic(A[1], /^ppl-diach/) && ent(A[1], 'ppl-diach'),
  CTX03: A => topic(A[2], /^ppl-rom/) && ent(A[2], 'ppl-rom') && has(A[2], /(директор|очолю|керує)/),
  CTX04: A => topic(A[2], /^ppl-diach/) && ent(A[2], 'ppl-diach'),
  CTX05: A => topic(A[2], /^ppl-diach/) && ent(A[2], 'ppl-diach') || (asksWho(A[2]) && has(A[2], /Дячук/) && has(A[2], /Романюк/)),
  CTX06: A => has(A[1], /Дячук/) && has(A[1], /Землян/) && ent(A[1], 'ppl-diach') && ent(A[1], 'ppl-zem') && src(A[1]),
  CTX07: A => asksWho(A[0]),
  CTX08: (A, R) => /Знайди матеріали автора Катерина Дячук/.test(R[1]) || topic(A[1], /^(ppl-diach|find)/) && has(A[1], /Дячук/),
  CTX09: A => topic(A[1], /^ppl-diach/) && ent(A[1], 'ppl-diach') && !ent(A[1], 's:Мапа рекомендованих медіа'),
  CTX10: A => asksWho(A[1]),
  CTX11: A => asksWho(A[1]) && has(A[1], /Романюк/) && has(A[1], /Дячук/),
  CTX12: A => topic(A[0], /^ppl-diach/) && topic(A[1], /^ppl-diach/) && ent(A[1], 'ppl-diach'),
  PEO01: A => has(A[0], /Хаустов/) && src(A[0]),
  PEO02: A => has(A[0], /Пилипенко/) && src(A[0]),
  PEO03: A => has(A[0], /Кучеренко/) && src(A[0]),
  PEO04: A => has(A[0], /Сантільян/) && src(A[0]),
  PEO05: A => has(A[0], /Олена Дуб/) && src(A[0]),
  PEO06: A => has(A[0], /Виговськ/) && src(A[0]),
  PEO07: A => has(A[0], /Матернов/) && src(A[0]),
  PEO08: A => has(A[0], /Заславськ/) && src(A[0]),
  IMI01: A => has(A[0], /imi\.org\.ua\/about/) && has(A[0], /Європейськ/),
  IMI02: A => has(A[0], /(imi\.org\.ua\/about|Європейськ)/) && !topic(A[0], /^(wl|map)/),
  IMI03: A => has(A[0], /Європейськ\S* Союз/),
  IMI04: A => asksWho(A[0]) || has(A[0], /(2026|випуск)/),
  IMI05: A => has(A[0], /(не можна|нічого не каже|не означає|не є негативн)/),
  SEA03: A => topic(A[0], /^wl-/),
  SEA04: A => topic(A[0], /^map-/),
  SEA05: (A, R) => /Дячук/.test(R[0]) || topic(A[0], /^(ppl-diach|find)/) || has(A[0], /Дячук/),
  SEA10: A => kind(A[0]) !== 'answer' || has(A[0], /(не знайш|немає|нема |нічого не знайшлося|не знайшлося|не бачу)/),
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

// Декларативні перевірки (context_extra.jsonl, audit_v2.jsonl). Кожне очікування стосується репліки turn (за замовчуванням останньої):
// topic / notTopic (регулярні вирази), entity / notEntity (id сутностей у entityIds), mode (answer|clarify|none) / notMode,
// confidence / notConfidence, intent, has / not (регулярні вирази по тексту відповіді), src: true (є джерела), reason (reasonCode)
function expectOk(x, A) {
  const list = x.expect || [{ topic: x.topic, mode: x.mode, has: x.has }], why = [];
  for (const e of list) { const i = e.turn == null ? A.length - 1 : e.turn < 0 ? A.length + e.turn : e.turn, a = A[i], L = v => [].concat(v || []);
    if (!a) { why.push(`немає репліки ${i}`); continue; }
    if (e.topic && !topic(a, new RegExp(e.topic))) why.push(`тема ${a.topic} ≠ ${e.topic}`);
    if (e.notTopic && topic(a, new RegExp(e.notTopic))) why.push(`тема ${a.topic} не має бути ${e.notTopic}`);
    for (const id of L(e.entity)) if (!ent(a, id)) why.push(`немає сутності ${id} (${(a.entityIds || []).join(',')})`);
    for (const id of L(e.notEntity)) if (ent(a, id)) why.push(`зайва сутність ${id}`);
    if (e.mode && !new RegExp('^(' + e.mode + ')$').test(kind(a))) why.push(`режим ${kind(a)} ≠ ${e.mode}`);
    if (e.notMode && new RegExp('^(' + e.notMode + ')$').test(kind(a))) why.push(`режим ${kind(a)} не має бути ${e.notMode}`);
    if (e.confidence && !new RegExp('^(' + e.confidence + ')$').test(a.confidence || '')) why.push(`впевненість ${a.confidence} ≠ ${e.confidence}`);
    if (e.notConfidence && new RegExp('^(' + e.notConfidence + ')$').test(a.confidence || '')) why.push(`впевненість ${a.confidence} не має бути ${e.notConfidence}`);
    if (e.intent && a.intent !== e.intent) why.push(`намір ${a.intent} ≠ ${e.intent}`);
    if (e.reason && !new RegExp('^(' + e.reason + ')$').test(a.reasonCode || '')) why.push(`причина ${a.reasonCode} ≠ ${e.reason}`);
    for (const h of L(e.has)) if (!has(a, new RegExp(h, 'i'))) why.push(`немає «${h}»`);
    for (const h of L(e.not)) if (has(a, new RegExp(h, 'i'))) why.push(`зайве «${h}»`);
    if (e.src && !src(a)) why.push('немає джерел'); }
  return why;
}

const scen = fs.readFileSync(at('tests/scenarios_v1.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
for (const f of ['tests/context_extra.jsonl', 'tests/audit_v2.jsonl']) if (fs.existsSync(at(f)))
  for (const x of fs.readFileSync(at(f), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))) scen.push({ category: f.includes('audit') ? 'audit' : 'context+', ...x, decl: 1, expected: x.note || JSON.stringify(x.expect || { topic: x.topic, mode: x.mode, has: x.has }) });

const only = opt('--only'), res = [];
for (const s of scen) {
  if (only && !s.id.startsWith(only)) continue;
  E.reset(); seed = 1;
  if (s.pending || s.pipeline && !PIPE || s.turns.some(t => /^\[(?!новий чат)/.test(t)) || !s.decl && !CHECKS[s.id]) { res.push({ id: s.id, category: s.category, status: 'pending', critical: !!s.critical, expected: s.expected, reason: s.pending || s.pipeline && !PIPE && 'потрібен архів (повний шлях)' || 'функціоналу ще немає' }); continue; }
  const A = [], R = [], V = [], turns = [];
  for (let t of s.turns) { if (/^\[новий чат\]/.test(t)) { E.reset(); turns.length = 0; t = t.replace(/^\[новий чат\]\s*/, ''); } R.push(E.refer(t)); const { a, via } = await step(t, turns); turns.push({ u: t, a }); A.push(a); V.push(via); }
  const why = s.decl ? expectOk(s, A) : CHECKS[s.id](A, R) ? [] : ['перевірка не пройдена'];
  res.push({ id: s.id, category: s.category, status: why.length ? 'fail' : 'pass', critical: !!s.critical, expected: s.expected, why, actual: A.map((a, i) => ({ q: s.turns[i], via: V[i], topic: a.topic || null, kind: kind(a), confidence: a.confidence, reason: a.reasonCode, entities: a.entityIds || [], text: text(a).replace(/\s+/g, ' ').trim().slice(0, 220) })) });
}

// Знімок: тема й тип відповіді на кожне запитання з tests/snapshot_queries.txt, лише через Engine.ask()
const snap = {}, conf = { high: 0, medium: 0, low: 0 };
if (!only) for (const line of fs.readFileSync(at('tests/snapshot_queries.txt'), 'utf8').split('\n').filter(Boolean)) {
  E.reset(); seed = 1; let a; for (const q of line.split(' > ')) a = ask(q);
  snap[line] = (a.topic || 'none').split(':')[0] + '|' + kind(a); conf[a.confidence] = (conf[a.confidence] || 0) + 1;
}

const count = st => res.filter(r => r.status === st).length;
const byCat = {}; for (const r of res) { byCat[r.category] = byCat[r.category] || { pass: 0, fail: 0, pending: 0 }; byCat[r.category][r.status]++; }
console.log(`Режим: ${PIPE ? 'повний шлях, як на сайті (Proof, Finder, Archive, Engine)' : 'лише Engine.ask()'}`);
console.log(`Сценарії: ${count('pass')} успішно, ${count('fail')} провалено, ${count('pending')} відкладено (усього ${res.length})`);
console.log(`  ${'категорія'.padEnd(12)} успішно / провалено / відкладено`); for (const [c, v] of Object.entries(byCat)) console.log(`  ${c.padEnd(12)} ${v.pass} / ${v.fail} / ${v.pending}`);
console.log('\nПРОВАЛЕНО'); if (!count('fail')) console.log('  немає');
for (const r of res.filter(r => r.status === 'fail')) { console.log(`\n✗ ${r.id}${r.critical ? ' [критичний]' : ''}  очікувано: ${r.expected}\n   ${r.why.join('; ')}`); for (const x of r.actual) console.log(`   «${x.q}» → ${x.topic} [${x.kind}/${x.confidence}/${x.reason}] ${x.via} ${x.entities.join(',')} | ${x.text.slice(0, 130)}`); }
console.log('\nВІДКЛАДЕНО (функціоналу ще немає): ' + res.filter(r => r.status === 'pending').map(r => r.id).join(', '));
if (!only) { const none = Object.values(snap).filter(v => /\|none$/.test(v)).length, clar = Object.values(snap).filter(v => /\|clarify$/.test(v)).length;
  console.log(`\nЗнімок: ${Object.keys(snap).length} запитань, без відповіді ${none}, уточнень ${clar}. Впевненість: high ${conf.high}, medium ${conf.medium}, low ${conf.low}`); }

let critical = res.filter(r => r.status === 'fail' && r.critical).map(r => r.id);
const cmp = opt('--compare') || (fs.existsSync(at('tests/results/baseline.json')) && !opt('--save') ? 'baseline' : null);
if (cmp) {
  const old = JSON.parse(fs.readFileSync(at(`tests/results/${cmp}.json`), 'utf8'));
  const was = Object.fromEntries(old.scenarios.map(r => [r.id, r.status]));
  const broke = res.filter(r => was[r.id] === 'pass' && r.status === 'fail'), fixed = res.filter(r => was[r.id] && was[r.id] !== 'pass' && r.status === 'pass'), fresh = res.filter(r => !was[r.id]);
  console.log(`\nПорівняно з «${cmp}»: виправлено ${fixed.length} (${fixed.map(r => r.id).join(', ')}), зламано ${broke.length} (${broke.map(r => r.id).join(', ')}), нових сценаріїв ${fresh.length}`);
  critical.push(...broke.map(r => r.id + ' (регресія)'));
  if (!only) { const changed = Object.keys(snap).filter(q => old.snapshot[q] && old.snapshot[q] !== snap[q]);
    const lost = changed.filter(q => !/\|none$/.test(old.snapshot[q]) && /\|none$/.test(snap[q]) || /^ERROR/.test(snap[q]));
    console.log(`Знімок: змінилося ${changed.length} відповідей, втрачено ${lost.length}`);
    for (const q of changed) console.log(`   ${lost.includes(q) ? '✗' : '~'} ${q.slice(0, 70).padEnd(70)} ${old.snapshot[q]} → ${snap[q]}`);
    critical.push(...lost.map(q => 'знімок: ' + q.slice(0, 40))); }
}
const errs = Object.entries(snap).filter(([, v]) => /^ERROR/.test(v)).map(([q]) => 'помилка: ' + q.slice(0, 40)); critical.push(...errs);
const save = opt('--save');
if (save) { fs.mkdirSync(at('tests/results/'), { recursive: true }); fs.writeFileSync(at(`tests/results/${save}.json`), JSON.stringify({ when: new Date().toISOString(), mode: PIPE ? 'pipeline' : 'engine', scenarios: res, snapshot: snap }, null, 1)); console.log(`\nЗбережено tests/results/${save}.json`); }
if (critical.length) { console.log(`\nКРИТИЧНО: ${critical.join('; ')}`); process.exit(1); }
console.log('\nКритичних регресій немає.');
process.exit(0);
