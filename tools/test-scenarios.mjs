// Відтворюваний прогін Redagalus без інтерфейсу. Той самий код, що й на сайті: скрипти з index.html у тому самому порядку
// до pipeline.js і chats.js, запитання проходять Pipeline.ask() (Proof, Finder, Archive, Engine, розширений пошук, уривки з архіву).
//
//   node tools/test-scenarios.mjs                    усе, порівняння з tests/results/baseline.json
//   node tools/test-scenarios.mjs --compare NAME     порівняти з tests/results/NAME.json
//   node tools/test-scenarios.mjs --save NAME        зберегти tests/results/NAME.json (baseline оновлювати лише з причиною в tests/results/CHANGES.md)
//   node tools/test-scenarios.mjs --engine           сценарії лише через Engine.ask(); сценарії з архівом відкладаються
//   node tools/test-scenarios.mjs --quick            без розширеного пошуку
//   node tools/test-scenarios.mjs --only A11         лише сценарії, чий id починається з A11 (без знімка й системних)
//
// Код завершення 1 (критична регресія), якщо:
//   провалено сценарій з "critical": true або системний тест;
//   сценарій, який раніше проходив, тепер провалений чи відкладений (pass→fail, pass→pending), і в tests/waivers.json немає погодженої причини;
//   у знімку змінилася тема (повний id), режим, текст чи джерела відповіді без погодженої причини, або відповідь зникла;
//   відповідь не пройшла перевірку конверта (Envelope.check): режим, сутності, джерела, причина, впевненість, rankScore;
//   бракує хоча б одного файла архіву, до якого звертався прогін.
import fs from 'fs';
import vm from 'vm';

const at = p => new URL('../' + p, import.meta.url);
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; }, flag = k => args.includes(k);
const html = fs.readFileSync(at('index.html'), 'utf8');
const files = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
const last = Math.max(files.indexOf('pipeline.js'), files.indexOf('chats.js'));
const load = files.slice(0, last + 1).filter(f => !/^(icons\.js|voice\/voice\.js)$/.test(f));
const store = {};
// випадкові варіанти фраз фіксуємо, щоб прогони були порівнюваними
let seed = 1; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const M = Object.create(Math); M.random = rnd;
const ctx = vm.createContext({ console, Math: M, Date, setTimeout, clearTimeout, TextEncoder, TextDecoder, CompressionStream, DecompressionStream, Blob, Response, btoa, atob, document: { querySelector: () => null }, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, key: i => Object.keys(store)[i] ?? null, get length() { return Object.keys(store).length; } } });
vm.runInContext(load.map(f => fs.readFileSync(at(f), 'utf8')).join('\n;\n') + '\n;this.E = Engine; this.A = Archive; this.PL = typeof Pipeline !== "undefined" ? Pipeline : null; this.CH = typeof Chats !== "undefined" ? Chats : null; this.EV = typeof Envelope !== "undefined" ? Envelope : null; this.SRC_ = SRC;', ctx);
const { E, A, PL, CH, EV } = ctx;
const PIPE = !flag('--engine') && !!PL && fs.existsSync(at('archive/index.json'));
const missing = new Set();
const disk = p => fs.promises.readFile(at('archive/' + p), 'utf8').then(t => /\.json$/.test(p) ? JSON.parse(t) : t, e => { if (e.code === 'ENOENT') missing.add(p); throw e; });
if (PIPE) A.use('archive/', disk);

const text = a => a ? [a.title || '', ...(a.blocks || []).map(b => [b.h, b.p, b.person && b.person.n + ' ' + b.person.r, ...(b.list || []), b.found && [b.found.t, b.found.a, ...(b.found.ps || []).map(z => z.p || z)].join(' ')].filter(Boolean).join(' ')), a.offer || ''].join(' ').replace(/\s+/g, ' ').trim() : '';
const kind = a => !a ? 'none' : a.clarify ? 'clarify' : a.none ? 'none' : 'answer';
const fail = e => ({ topic: 'ERROR', none: 1, blocks: [{ p: String(e && e.stack || e).slice(0, 300) }] });
const ask = q => { try { return E.ask(q); } catch (e) { return fail(e); } };
const check = a => EV ? EV.check(a) : []; // перевірка конверта відповіді (envelope.js); до етапу 1.1 її не було
async function step(q, turns) {
  try { if (!PIPE) return { a: ask(q), via: 'engine' }; const { a, via } = await PL.ask(q, turns, { quick: flag('--quick') }); return { a, via }; }
  catch (e) { return { a: fail(e), via: 'error' }; }
}
// стабільний підпис тексту: зміни в тексті відповіді видно навіть тоді, коли тема та сама
const sig = s => { let h = 2166136261; for (const c of s.toLowerCase().replace(/\s+/g, ' ').trim()) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h.toString(36); };
const srcs = a => [...new Set([...(a.src || []).map(k => (ctx.SRC_[k] ? ctx.SRC_[k][2] : k)), ...(a.blocks || []).filter(b => b.found).map(b => b.found.u)].filter(Boolean))].sort();

// ——— перевірки контрольних сценаріїв v1 (функції) ———
const has = (a, re) => re.test(text(a));
const topic = (a, re) => re.test(a.topic || '');
const ent = (a, id) => (a.entityIds || []).includes(id);
const src = a => (a.src || []).length > 0 || (a.blocks || []).some(b => b.found || b.cite);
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

// ——— декларативні перевірки (context_extra, audit_v2, audit_v3) ———
// Кожне очікування стосується репліки turn (за замовчуванням останньої). topic/notTopic: регулярні вирази по повному id;
// entity/notEntity: id у entityIds (сутності, про які у відповіді є зміст); resolved/notResolved: id у resolvedEntityIds (про кого запитання після розбору);
// missing: id у missingEntityIds (названі, але відсутні в джерелах, unknown:Ім'я); requested: id у requestedEntityIds; canVary: чи можна «Інша відповідь»;
// same: номер репліки, з якою збігаються режим, намір і сутності; sameText: номер репліки з тим самим видимим текстом;
// mode/notMode; confidence/notConfidence; intent; reason/notReason; via (хто відповів); has/not: текст; src: є джерела.
function expectOk(x, A, V) {
  const list = x.expect || [{ topic: x.topic, mode: x.mode, has: x.has }], why = [];
  for (const e of list) { const i = e.turn == null ? A.length - 1 : e.turn < 0 ? A.length + e.turn : e.turn, a = A[i], L = v => [].concat(v || []);
    if (!a) { why.push(`немає репліки ${i}`); continue; }
    if (e.topic && !topic(a, new RegExp(e.topic))) why.push(`тема ${a.topic} ≠ ${e.topic}`);
    if (e.notTopic && topic(a, new RegExp(e.notTopic))) why.push(`тема ${a.topic} не має бути ${e.notTopic}`);
    for (const id of L(e.entity)) if (!ent(a, id)) why.push(`немає сутності ${id} (${(a.entityIds || []).join(',')})`);
    for (const id of L(e.notEntity)) if (ent(a, id)) why.push(`зайва сутність ${id}`);
    for (const id of L(e.resolved)) if (!(a.resolvedEntityIds || []).includes(id)) why.push(`не розібрано ${id} (${(a.resolvedEntityIds || []).join(',')})`);
    for (const id of L(e.notResolved)) if ((a.resolvedEntityIds || []).includes(id)) why.push(`зайва розібрана сутність ${id}`);
    for (const id of L(e.missing)) if (!(a.missingEntityIds || []).includes(id)) why.push(`не позначено відсутню ${id} (${(a.missingEntityIds || []).join(',')})`);
    for (const id of L(e.requested)) if (!(a.requestedEntityIds || []).includes(id)) why.push(`не запитано ${id} (${(a.requestedEntityIds || []).join(',')})`);
    if (e.canVary !== undefined && !!a.canVary !== e.canVary) why.push(`canVary ${!!a.canVary} ≠ ${e.canVary}`);
    // same: номер репліки, з якою ця має збігатися за режимом, наміром і всіма списками сутностей (зміна довжини чи варіанта не змінює змісту запиту)
    if (e.same != null) { const b = A[e.same]; if (!b) why.push(`немає репліки ${e.same}`); else { for (const k of ['responseMode', 'intent', 'requestedEntityIds', 'resolvedEntityIds', 'entityIds', 'missingEntityIds']) if (JSON.stringify(a[k] || []) !== JSON.stringify(b[k] || [])) why.push(`${k}: ${JSON.stringify(a[k])} ≠ ${JSON.stringify(b[k])}`); } }
    // sameText: видимий текст той самий, що в репліці N (незмінювана відповідь не підміняється)
    if (e.sameText != null && A[e.sameText] && text(a) !== text(A[e.sameText])) why.push(`текст змінився: «${text(a).slice(0, 80)}»`);
    if (e.mode && !new RegExp('^(' + e.mode + ')$').test(kind(a))) why.push(`режим ${kind(a)} ≠ ${e.mode}`);
    if (e.notMode && new RegExp('^(' + e.notMode + ')$').test(kind(a))) why.push(`режим ${kind(a)} не має бути ${e.notMode}`);
    if (e.confidence && !new RegExp('^(' + e.confidence + ')$').test(a.confidence || '')) why.push(`впевненість ${a.confidence} ≠ ${e.confidence}`);
    if (e.notConfidence && new RegExp('^(' + e.notConfidence + ')$').test(a.confidence || '')) why.push(`впевненість ${a.confidence} не має бути ${e.notConfidence}`);
    if (e.intent && a.intent !== e.intent) why.push(`намір ${a.intent} ≠ ${e.intent}`);
    if (e.reason && !new RegExp('^(' + e.reason + ')$').test(a.reasonCode || '')) why.push(`причина ${a.reasonCode} ≠ ${e.reason}`);
    if (e.notReason && new RegExp('^(' + e.notReason + ')$').test(a.reasonCode || '')) why.push(`причина ${a.reasonCode} не має бути ${e.notReason}`);
    if (e.via && V && !new RegExp('^(' + e.via + ')').test(V[i])) why.push(`відповів ${V[i]} ≠ ${e.via}`);
    for (const h of L(e.has)) if (!has(a, new RegExp(h, 'i'))) why.push(`немає «${h}»`);
    for (const h of L(e.not)) if (has(a, new RegExp(h, 'i'))) why.push(`зайве «${h}»`);
    if (e.src && !src(a)) why.push('немає джерел'); }
  return why;
}

const waive = fs.existsSync(at('tests/waivers.json')) ? JSON.parse(fs.readFileSync(at('tests/waivers.json'), 'utf8')) : {};
const W = k => waive[k] || {};
const scen = fs.readFileSync(at('tests/scenarios_v1.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
for (const f of ['tests/context_extra.jsonl', 'tests/audit_v2.jsonl', 'tests/audit_v3.jsonl', 'tests/audit_v4.jsonl']) if (fs.existsSync(at(f)))
  for (const x of fs.readFileSync(at(f), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))) scen.push({ category: f.includes('audit_v4') ? 'audit-1.2' : f.includes('audit_v3') ? 'audit-1.1' : f.includes('audit') ? 'audit' : 'context+', ...x, decl: 1, expected: x.note || JSON.stringify(x.expect || { topic: x.topic, mode: x.mode, has: x.has }) });

// кроки інтерфейсу в сценаріях: те саме, що робить index.html, тим самим кодом Pipeline і Chats
//   [інша відповідь], [коротше], [докладніше]: Pipeline.again(len, остання відповідь); якщо null, відповідь лишається та сама (інтерфейс нічого не міняє)
//   [розширений] запитання: Pipeline.ask з wide: true (кнопка розширеного пошуку)
//   [зберегти й відкрити]: стан рушія й репліки через JSON, новий рушій, restore (збережений чат)
//   [поділитися]: Chats.pack → unpack → Pipeline.replay (посилання на розмову)
const UI_STEP = /^\[(інша відповідь|коротше|докладніше|розширений|зберегти й відкрити|поділитися)\]\s*(.*)$/;
async function uiStep(k, q, turns) {
  try {
    const lastT = turns[turns.length - 1];
    if (k === 'розширений') { const { a, via } = await PL.ask(q, turns, { wide: true }); turns.push({ u: q, a, d: 1 }); return { a, via: 'wide:' + via }; }
    if (!lastT) return { a: fail('немає попередньої репліки'), via: 'error' };
    if (k === 'зберегти й відкрити') { const st = JSON.parse(JSON.stringify(E.state())), tj = JSON.parse(JSON.stringify(turns)); E.reset(); E.restore(st); turns.splice(0, turns.length, ...tj); return { a: turns[turns.length - 1].a, via: 'restore' }; }
    if (k === 'поділитися') { if (!CH) return { a: fail('chats.js не завантажено'), via: 'error' }; const back = await CH.unpack(await CH.pack(turns)), rep = await PL.replay(back); turns.splice(0, turns.length, ...rep); return { a: rep[rep.length - 1].a, via: 'replay' }; }
    const len = k === 'коротше' ? 's' : k === 'докладніше' ? 'l' : undefined, b = PL.again(len, lastT.a);
    if (!b) return { a: lastT.a, via: 'again:none' };
    lastT.a = b; if (b.len) lastT.n = b.len; return { a: b, via: 'again' };
  } catch (e) { return { a: fail(e), via: 'error' }; }
}

const only = opt('--only'), res = [], bad = []; // bad: порушення конверта
const t0 = Date.now();
for (const s of scen) {
  if (only && !s.id.startsWith(only)) continue;
  E.reset(1); seed = 1;
  if (s.pending || s.pipeline && !PIPE || s.turns.some(t => /^\[/.test(t) && !/^\[новий чат\]/.test(t) && !UI_STEP.test(t)) || s.turns.some(t => UI_STEP.test(t)) && !PIPE || !s.decl && !CHECKS[s.id]) { res.push({ id: s.id, category: s.category, status: 'pending', critical: !!s.critical, expected: s.expected, reason: s.pending || (s.pipeline && !PIPE ? 'потрібен архів (повний шлях)' : 'функціоналу ще немає') }); continue; }
  const A = [], R = [], V = [], turns = [];
  for (let t of s.turns) { if (/^\[новий чат\]/.test(t)) { E.reset(); turns.length = 0; t = t.replace(/^\[новий чат\]\s*/, ''); }
    const ui = UI_STEP.exec(t); let a, via;
    if (ui) ({ a, via } = await uiStep(ui[1], ui[2] || '', turns)); else { R.push(E.refer ? E.refer(t) : t); ({ a, via } = await step(t, turns)); turns.push({ u: t, a }); }
    A.push(a); V.push(via); for (const p of check(a)) bad.push(`${s.id} «${t}»: ${p}`); }
  const why = s.decl ? expectOk(s, A, V) : CHECKS[s.id](A, R) ? [] : ['перевірка не пройдена'];
  res.push({ id: s.id, category: s.category, status: why.length ? 'fail' : 'pass', critical: !!s.critical, expected: s.expected, why, actual: A.map((a, i) => ({ q: s.turns[i], via: V[i], topic: a.topic || null, kind: kind(a), confidence: a.confidence, reason: a.reasonCode, entities: a.entityIds || [], resolved: a.resolvedEntityIds || [], text: text(a).slice(0, 220) })) });
}
const tScen = Date.now() - t0;

// ——— системні тести: ті самі шляхи, що в інтерфейсі, поза звичайною розмовою ———
const SYS = [];
const sys = async (id, note, fn) => { if (only || !PIPE) return; E.reset(1); seed = 1; let why = []; try { why = await fn(); } catch (e) { why = ['виняток: ' + String(e && e.message || e)]; } SYS.push({ id, note, status: why.length ? 'fail' : 'pass', why }); };
const env = (a, tag) => check(a).map(p => `${tag}: ${p}`);
const seq = async qs => { const turns = []; for (const q of qs) { const { a } = await PL.ask(q, turns, { quick: true }); turns.push({ u: q, a }); } return turns; };
await sys('S01', 'Архів недоступний (мережа): відповідь є, без винятку, конверт правильний', async () => {
  A.use('archive/', () => Promise.reject(new Error('offline'))); const why = [];
  try { for (const q of ['Знайди матеріали про SLAPP', 'Хто така Катерина Дячук?', 'Що таке Білий список?', 'Розкажи про другий тур виборів']) { E.reset(1); const { a } = await PL.ask(q, [], {}); if (!a || a.topic === 'ERROR') why.push(`«${q}» без відповіді`); else why.push(...env(a, q)); } }
  finally { A.use('archive/', disk); } return why; });
await sys('S02', 'Розширений пошук (deep): конверт, сутності й джерела зберігаються', async () => {
  const { a } = await PL.ask('Хто така Катерина Дячук?', [], { wide: true }), why = env(a, 'deep');
  if (!a.deep) why.push('немає позначки deep'); if (!(a.entityIds || []).includes('ppl-diach')) why.push('deep загубив ppl-diach'); return why; });
await sys('S03', '«Інша відповідь», «Коротше», «Докладніше» (again): конверт і сутності', async () => {
  const { a } = await PL.ask('Що таке Білий список?', [], { quick: true }), why = [];
  for (const len of [undefined, 's', 'l']) { const b = PL.again(len, a); if (!b) continue; why.push(...env(b, 'again ' + (len || ''))); if (b.topic !== a.topic) why.push(`again ${len} змінив тему ${b.topic}`); if (!(b.entityIds || []).includes('s:Білий список')) why.push(`again ${len} загубив сутність`); }
  return why; });
await sys('S04', 'Стан чату через JSON (збережений чат): пам\'ять про людину з реєстру', async () => {
  const s0 = await seq(['Хто такий Денис Бігус?']), st = JSON.parse(JSON.stringify(E.state())); E.reset(1); await seq(['Що таке Мапа рекомендованих медіа?']); E.restore(st);
  const { a } = await PL.ask('Що робить він?', s0, { quick: true }); return (a.entityIds || []).includes('reg-p:Денис Бігус') ? env(a, 'restore') : ['після відновлення втрачено Бігуса: ' + a.topic]; });
await sys('S05', 'Стан чату через JSON з очікуваним уточненням', async () => {
  const s0 = await seq(['Порівняй Романюк і Дячук', 'Що робить вона?']), st = JSON.parse(JSON.stringify(E.state())); E.reset(1); E.restore(st);
  const { a } = await PL.ask('другу', s0, { quick: true }); return /^ppl-diach/.test(a.topic || '') ? env(a, 'restore') : ['після відновлення уточнення загубилося: ' + a.topic]; });
await sys('S06', 'Пошук в архіві: «покажи ще» дає наступні матеріали', async () => {
  const t = await seq(['Знайди матеріали про SLAPP', 'Покажи ще']), u = x => (x.a.blocks || []).filter(b => b.found).map(b => b.found.u), why = [...env(t[0].a, 'find'), ...env(t[1].a, 'more')];
  if (t[0].a.topic !== 'find' || t[1].a.topic !== 'find') why.push(`теми ${t[0].a.topic}, ${t[1].a.topic}`); if (u(t[1]).some(x => u(t[0]).includes(x))) why.push('друга сторінка повторює першу'); if (!u(t[1]).length) why.push('друга сторінка порожня'); return why; });
await sys('S07', 'Уривки з архіву: «покажи ще статей» продовжує ті самі уривки', async () => {
  const t = await seq(['Що таке SLAPP?']); if (!t[0].a.arch) return ['у відповіді немає уривків з архіву (arch)'];
  const { a } = await PL.ask('Покажи ще статей', t, { quick: true }); return [...env(a, 'archive more'), ...(a.topic === 'archive' ? [] : [`тема ${a.topic}`])]; });
await sys('S08', 'Посилання на розмову: pack → unpack → replay дає ті самі теми, режими й сутності', async () => {
  if (!CH) return ['chats.js не завантажено'];
  const list = [{ u: 'Хто така Катерина Дячук?' }, { u: 'А Оксана Романюк?' }, { u: 'Порівняй їх' }, { u: 'Знайди матеріали про SLAPP' }, { u: 'Що таке Білий список?', n: 's' }, { u: 'Хто складає Білий список?', d: 1 }];
  E.reset(1); const orig = []; for (const t of list) { const { a } = await PL.ask(t.u, orig, { quick: !t.d, wide: !!t.d }); let b = a; if (t.n) b = PL.again(t.n, a) || a; orig.push({ ...t, a: b }); }
  const back = await CH.unpack(await CH.pack(orig)), rep = await PL.replay(back), why = [];
  rep.forEach((t, i) => { const o = orig[i].a, r = t.a, k = x => [x.topic, kind(x), (x.entityIds || []).join(',')].join('|'); if (k(o) !== k(r)) why.push(`«${t.u}»: ${k(o)} → ${k(r)}`); why.push(...env(r, 'replay ' + t.u)); });
  return why; });

await sys('S09', '«Інша відповідь» доступна лише там, де відповідь можна змінити, і не змінює запиту', async () => {
  const why = [];
  for (const qs of [['Що таке Білий список?'], ['Порівняй Катерину Дячук та Дениса Бігуса'], ['Хто така Катерина Дячук?', 'What is her education?'], ['Порівняй Романюк і Дячук', 'Що робить вона?'], ['Знайди матеріали про SLAPP'], ['Привіт'], ['Хто така Катерина Дячук?', 'Яка в неї зарплата?'], ['Що таке Мапа рекомендованих медіа?', 'Коли її створили?']]) {
    E.reset(1); const t = await seq(qs), a = t[t.length - 1].a, tag = qs.join(' > ');
    if (typeof a.canVary !== 'boolean') { why.push(`${tag}: немає canVary`); continue; }
    const b = PL.again(undefined, a);
    if (!a.canVary && b) why.push(`${tag}: незмінювана відповідь (${a.topic}) замінена на ${b.topic}`);
    if (a.canVary && !b) why.push(`${tag}: «Інша відповідь» нічого не дала`);
    if (a.canVary && b) for (const k of ['responseMode', 'intent', 'requestedEntityIds', 'resolvedEntityIds', 'entityIds', 'missingEntityIds']) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) why.push(`${tag}: again змінив ${k}`);
  }
  return why; });

// ——— знімок: повний id теми, режим, підпис тексту, джерела. Лише через Engine.ask(), щоб бути порівнюваним із попередніми ———
const snap = {}, conf = {}, t1 = Date.now();
if (!only) for (const line of fs.readFileSync(at('tests/snapshot_queries.txt'), 'utf8').split('\n').filter(Boolean)) {
  E.reset(1); seed = 1; let a; for (const q of line.split(' > ')) a = ask(q);
  snap[line] = { id: a.topic || 'none', mode: kind(a), sig: sig(text(a)), src: srcs(a), conf: a.confidence };
  conf[a.confidence] = (conf[a.confidence] || 0) + 1; for (const p of check(a)) bad.push(`знімок «${line.slice(0, 50)}»: ${p}`);
}
const tSnap = Date.now() - t1;

// ——— звіт ———
const count = st => res.filter(r => r.status === st).length;
const byCat = {}; for (const r of res) { byCat[r.category] = byCat[r.category] || { pass: 0, fail: 0, pending: 0 }; byCat[r.category][r.status]++; }
console.log(`Режим: ${PIPE ? 'повний шлях, як на сайті (Pipeline.ask: Proof, Finder, Archive, Engine)' : 'лише Engine.ask()'}${EV ? '' : '; перевірки конверта немає (envelope.js не завантажено)'}`);
console.log(`Сценарії: ${count('pass')} успішно, ${count('fail')} провалено, ${count('pending')} відкладено (усього ${res.length})`);
console.log(`  ${'категорія'.padEnd(12)} успішно / провалено / відкладено`); for (const [c, v] of Object.entries(byCat)) console.log(`  ${c.padEnd(12)} ${v.pass} / ${v.fail} / ${v.pending}`);
console.log('\nПРОВАЛЕНО'); if (!count('fail')) console.log('  немає');
for (const r of res.filter(r => r.status === 'fail')) { console.log(`\n✗ ${r.id}${r.critical ? ' [критичний]' : ''}  очікувано: ${r.expected}\n   ${r.why.join('; ')}`); for (const x of r.actual) console.log(`   «${x.q}» → ${x.topic} [${x.kind}/${x.confidence}/${x.reason}] ${x.via} ${x.entities.join(',')} | ${x.text.slice(0, 130)}`); }
console.log('\nВІДКЛАДЕНО: ' + (res.filter(r => r.status === 'pending').map(r => `${r.id}${r.reason === 'функціоналу ще немає' ? '' : ' (' + r.reason + ')'}`).join(', ') || 'немає'));
if (SYS.length) { console.log(`\nСистемні тести: ${SYS.filter(s => s.status === 'pass').length} з ${SYS.length}`); for (const s of SYS) console.log(`  ${s.status === 'pass' ? '✓' : '✗'} ${s.id} ${s.note}${s.why.length ? '\n     ' + s.why.slice(0, 6).join('\n     ') : ''}`); }
const missed = [...missing]; console.log(`\nФайли архіву: відсутніх ${missed.length}${missed.length ? ' (' + missed.slice(0, 5).join(', ') + ')' : ''}`);
if (EV) { console.log(`Перевірка конверта: порушень ${bad.length}`); for (const b of bad.slice(0, 15)) console.log('   ' + b); }
if (!only) { const v = Object.values(snap), none = v.filter(x => x.mode === 'none').length, clar = v.filter(x => x.mode === 'clarify').length;
  console.log(`\nЗнімок: ${v.length} запитань, без відповіді ${none}, уточнень ${clar}. Впевненість: ${Object.entries(conf).map(([k, n]) => k + ' ' + n).join(', ')}`); }
console.log(`Час: сценарії ${(tScen / 1000).toFixed(1)} с, знімок ${(tSnap / 1000).toFixed(1)} с`);

const critical = [...res.filter(r => r.status === 'fail' && r.critical).map(r => r.id), ...SYS.filter(s => s.status === 'fail').map(s => s.id), ...(missed.length ? ['відсутні файли архіву'] : []), ...(bad.length ? [`конверт: ${bad.length} порушень`] : [])];
const cmp = opt('--compare') || (fs.existsSync(at('tests/results/baseline.json')) && !opt('--save') ? 'baseline' : null);
if (cmp) {
  const old = JSON.parse(fs.readFileSync(at(`tests/results/${cmp}.json`), 'utf8'));
  const here = PIPE ? 'pipeline' : 'engine'; if (old.mode && old.mode !== here) { console.log(`\nПОМИЛКА: «${cmp}» знято в режимі ${old.mode}, а цей прогін у режимі ${here}. Порівнюйте однакові режими`); critical.push('порівняння різних режимів'); }
  const was = Object.fromEntries(old.scenarios.map(r => [r.id, r.status]));
  const broke = res.filter(r => was[r.id] === 'pass' && r.status !== 'pass'), fixed = res.filter(r => was[r.id] && was[r.id] !== 'pass' && r.status === 'pass'), fresh = res.filter(r => !was[r.id]);
  console.log(`\nПорівняно з «${cmp}»: виправлено ${fixed.length} (${fixed.map(r => r.id).join(', ')}), погіршилося ${broke.length} (${broke.map(r => `${r.id} pass→${r.status}${W('scenarios')[r.id] ? ' [погоджено: ' + W('scenarios')[r.id] + ']' : ''}`).join(', ')}), нових сценаріїв ${fresh.length}`);
  critical.push(...broke.filter(r => !W('scenarios')[r.id]).map(r => `${r.id} pass→${r.status}`));
  if (!only) {
    // старий формат знімка: "тема|режим" з префіксом теми. Порівнюємо за тим, що в ньому є
    const key = (o, n) => typeof o === 'string' ? [o, n.id.split(':')[0] + '|' + n.mode] : [o.id + '|' + o.mode, n.id + '|' + n.mode];
    const rows = []; for (const q of Object.keys(snap)) { const o = old.snapshot[q], n = snap[q]; if (!o) continue; const [ko, kn] = key(o, n), why = [];
      if (ko !== kn) why.push(`${ko} → ${kn}`); if (typeof o !== 'string') { if (o.sig !== n.sig) why.push('текст'); if (o.src.join(' ') !== n.src.join(' ')) why.push('джерела'); }
      if (why.length) rows.push({ q, why, lost: !/\|none$/.test(ko) && n.mode === 'none' || n.id === 'ERROR', ok: W('snapshot')[q] }); }
    console.log(`Знімок: змінилося ${rows.length} відповідей${typeof Object.values(old.snapshot)[0] === 'string' ? ' (старий знімок: лише тема й режим)' : ' (тема, режим, текст, джерела)'}, втрачено ${rows.filter(r => r.lost).length}, погоджено ${rows.filter(r => r.ok).length}`);
    for (const r of rows) console.log(`   ${r.lost ? '✗' : r.ok ? '✓' : '~'} ${r.q.slice(0, 64).padEnd(64)} ${r.why.join('; ')}${r.ok ? '  [' + r.ok + ']' : ''}`);
    critical.push(...rows.filter(r => r.lost || !r.ok).map(r => 'знімок: ' + r.q.slice(0, 40)));
  }
}
critical.push(...Object.entries(snap).filter(([, v]) => v.id === 'ERROR').map(([q]) => 'помилка: ' + q.slice(0, 40)));
const save = opt('--save');
if (save) { fs.mkdirSync(at('tests/results/'), { recursive: true }); fs.writeFileSync(at(`tests/results/${save}.json`), JSON.stringify({ when: new Date().toISOString(), mode: PIPE ? 'pipeline' : 'engine', scenarios: res, system: SYS, snapshot: snap }, null, 1)); console.log(`\nЗбережено tests/results/${save}.json`); }
if (critical.length) { console.log(`\nКРИТИЧНО (${critical.length}): ${[...new Set(critical)].slice(0, 40).join('; ')}`); process.exit(1); }
console.log('\nКритичних регресій немає.');
process.exit(0);
