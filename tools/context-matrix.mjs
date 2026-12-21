// Матриця контексту 2t: чи тримає розмова ту сутність, яку назвала людина. Перевіряє всі сутності реєстру, а не вибрані прізвища.
//
//   node tools/context-matrix.mjs                     усі двокрокові діалоги й ланцюжки через Engine
//   node tools/context-matrix.mjs --pipeline 40       додатково 40 діалогів на кожен тип через повний Pipeline (Proof, Finder, Archive)
//   node tools/context-matrix.mjs --save NAME         зберегти tests/results/matrix-NAME.json
//   node tools/context-matrix.mjs --compare NAME      порівняти з tests/results/matrix-NAME.json; код 1, якщо щось погіршилося
//   node tools/context-matrix.mjs --type person       лише один тип (person, media, organization, project, chain, unknown, state)
//   node tools/context-matrix.mjs --show 30           показати 30 провалів кожного виду
//   node tools/context-matrix.mjs --jobs 4          кількість потоків (типово за кількістю ядер)
//   node tools/context-matrix.mjs --strict            код 1, якщо є хоч одна підміна чи втрата цілі
//
// Незалежність очікувань. Правильна сутність (id, тип, назва, факти) береться з каталогів regdata.js, people.js, orgs і переліку проєктів нижче, а не
// з відповіді рушія. Рід імені, латинку й відмінки теж рахує цей файл, а не функції рушія. Порядок і вибір детерміновані: випадковості немає.
//
// Що рахуємо для кожної репліки (окремо, а не одним відсотком):
//   first       першу сутність упізнано
//   bound       продовження прив'язане до правильної сутності й має зміст
//   unknown     чесне «про це даних немає» з названою правильною сутністю (аспекту в каталозі немає)
//   clarify_ok  уточнення там, де ціль справді неоднозначна чи невідома
//   subst       ПІДМІНА: відповідь про іншу сутність
//   lost        ВТРАТА: ціль однозначна, а відповідь без неї (зокрема зайве «про кого саме?»)
//   false       НЕПРАВДА: керівником чи сайтом названо чуже (звіряємо із записами людей і адресами в каталозі)
//   fact        сутність правильна, але відповіді бракує факту, який є в каталозі
import fs from 'fs';
import os from 'os';
import vm from 'vm';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { fileURLToPath } from 'url';

const at = p => new URL('../' + p, import.meta.url);
const args = isMainThread ? process.argv.slice(2) : workerData.args, opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; }, flag = k => args.includes(k);
const html = fs.readFileSync(at('index.html'), 'utf8');
const files = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
const load = files.slice(0, Math.max(files.indexOf('pipeline.js'), files.indexOf('chats.js')) + 1).filter(f => !/^(icons\.js|voice\/voice\.js)$/.test(f));
const store = {};
let seed = 1; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const M = Object.create(Math); M.random = rnd;
const ctx = vm.createContext({ console, Math: M, Date, setTimeout, clearTimeout, TextEncoder, TextDecoder, CompressionStream, DecompressionStream, Blob, Response, btoa, atob, document: { querySelector: () => null },
  localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } });
vm.runInContext(load.map(f => fs.readFileSync(at(f), 'utf8')).join('\n;\n') + '\n;this.X = { E: Engine, A: Archive, P: Pipeline, PEOPLE, REGDATA, ORGS, MEDIA, WORLD };', ctx);
const { E, A, P: PL, PEOPLE, REGDATA, ORGS, MEDIA, WORLD } = ctx.X;
A.use('archive/', p => fs.promises.readFile(at('archive/' + p), 'utf8').then(t => /\.json$/.test(p) ? JSON.parse(t) : t));

/* ————— каталог ————— */
const norm = s => String(s || '').toLowerCase().replace(/[’'`ʼ"«»“”ьъ]/g, '').replace(/ё|є|э/g, 'е').replace(/[іїый]/g, 'и').replace(/ґ/g, 'г').replace(/[^a-zа-я0-9]+/g, ' ').trim();
const MEN = /^(Микола|Ілля|Микита|Кузьма|Хома|Лука|Сава|Данила|Алле|Тібо|Ніколо|Джеффрі)$/, fem = n => /[ая]$/.test(n.split(' ')[0]) && !MEN.test(n.split(' ')[0]);
/* постанова КМУ № 55 (2010) */
const T1 = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia', '’': '', "'": '' }, T0 = { є: 'ye', ї: 'yi', й: 'y', ю: 'yu', я: 'ya' };
const latin = n => n.split(/([\s-]+)/).map(w => { const l = w.toLowerCase().replace(/зг/g, 'zgh'); const o = [...l].map((c, i) => !i && T0[c] || (T1[c] ?? c)).join(''); return o ? o[0].toUpperCase() + o.slice(1) : o; }).join('');
/* російське написання імені: лише літери, без перекладу імен */
/* російські відповідники імен з довідника імен, а не побуквена заміна: «Гліб» → «Глеб», «Олексій» → «Алексей» */
const RUN = { Євген: 'Евгений', Євгенія: 'Евгения', Єлизавета: 'Елизавета', Єлєна: 'Елена', Ігор: 'Игорь', Ірина: 'Ирина', Альона: 'Алёна', Анастасія: 'Анастасия', Анатолій: 'Анатолий', Андрій: 'Андрей', Валерій: 'Валерий', Валерія: 'Валерия', Володимир: 'Владимир', Вікторія: 'Виктория', Віталій: 'Виталий', Ганна: 'Анна', Георгій: 'Георгий', Гліб: 'Глеб', Дарина: 'Дарина', Дмитро: 'Дмитрий', Каріна: 'Карина', Катаріна: 'Катарина', Катерина: 'Екатерина', Костянтин: 'Константин', Ксенія: 'Ксения', Любов: 'Любовь', Лідія: 'Лидия', Марія: 'Мария', Микола: 'Николай', Михайло: 'Михаил', Надія: 'Надежда', Наталя: 'Наталья', Наталія: 'Наталия', Олег: 'Олег', Олександр: 'Александр', Олександра: 'Александра', Олексій: 'Алексей', Олена: 'Елена', Ольга: 'Ольга', Павло: 'Павел', Петро: 'Пётр', Світлана: 'Светлана', Сергій: 'Сергей', Софія: 'София', Станіслав: 'Станислав', Таїсія: 'Таисия', Тетяна: 'Татьяна', Христина: 'Кристина', Юлія: 'Юлия', Яніна: 'Янина' };
const russP = n => { const w = n.split(' '); return [RUN[w[0]] || russ(w[0]), ...w.slice(1).map(russ)].join(' '); };
const russ = n => n.replace(/і/g, 'и').replace(/І/g, 'И').replace(/ї/g, 'и').replace(/є/g, 'е').replace(/Є/g, 'Е').replace(/’/g, 'ъ').replace(/ськ/g, 'ск').replace(/цьк/g, 'цк');
const words = s => norm(s).split(' ').filter(w => w.length > 3 && !/^(представни\S*|регионал\S*|координатор\S*|украин\S*|област\S*|медиабаз\S*|центр|директор\S*|голова|головн\S*)$/.test(w)).map(w => w.slice(0, Math.max(4, w.length - 3)));
const people = [], seen = new Map();
/* рід людини: спершу за посадою в реєстрі («Керівниця»), бо ім'я на приголосний («Любов», «Севгіль», «Жасмін») його не видає; подвійні форми через скісну рису роду не кажуть */
const roleG = rows => rows.some(r => !r[2].includes('/') && /(^|[\s,;])(\S*(ниця|авиця|иня|ерка|орка|істка|антка|ентка|ачка|тка)|посолка)(?=$|[\s,;])/i.test(r[2])) ? 'f' : '';
for (const [n, rows] of REGDATA.people) { const e = { type: 'person', n, ids: ['reg-p:' + n], g: roleG(rows) || (fem(n) ? 'f' : 'm'), facts: [...new Set(rows.flatMap(r => [...words(r[0]), ...words(r[2])]).concat(rows.some(r => /ІМІ/.test(r[0])) ? ['ими', 'масово', 'медиабаз', 'регионал', 'координ'] : []))] }; people.push(e); seen.set(n, e); }
for (const p of PEOPLE) if (p.person) { const e = seen.get(p.person.n), f = [...words(p.person.r || ''), ...words(p.w || '')]; if (e) { e.ids.push(p.id); e.facts.push(...f); } else people.push({ type: 'person', n: p.person.n, ids: [p.id], g: fem(p.person.n) ? 'f' : 'm', facts: f }); }
const media = [...new Map(REGDATA.map.map(([id, n, t, sc]) => [n, { type: 'media', n, ids: ['media:' + n], g: 'x', facts: [{ o: 'онлаин', t: 'телеба', r: 'радио', i: 'розслид' }[t]], cards: 0 }])).values()];
for (const m of media) m.cards = REGDATA.map.filter(x => x[1] === m.n).length;
const PROJECTS = [
  { n: 'Білий список', ids: ['s:Білий список'], g: 'm' }, { n: 'Мапа рекомендованих медіа', ids: ['s:Мапа рекомендованих медіа'], g: 'f' }, { n: 'Барометр свободи слова', ids: ['s:Барометр свободи слова'], g: 'm' },
  { n: 'Медіабази', ids: ['s:Медіабаза'], g: 'p' }, { n: 'SLAPP', ids: ['s:SLAPP'], g: 'm', idea: 1 }, { n: 'джинса', ids: ['s:джинса'], g: 'f', idea: 1 }].map(p => ({ type: 'project', facts: [], ...p }));
/* організації: до запису реєстру додаємо id окремих карток про ту саму організацію (збіг назви чи скорочення) */
const orgs = REGDATA.orgs.map(o => { const names = [o[0], ...o[1]].map(x => norm(x.replace(/\s*\(.*\)/, ''))), ids = ['reg-o:' + o[0]];
  for (const z of ORGS) if (names.includes(norm(z.t))) ids.push(z.id); if (/^Інститут масової/.test(o[0])) ids.push('s:ІМІ'); if (media.some(m => names.includes(norm(m.n)))) ids.push(...media.filter(m => names.includes(norm(m.n))).map(m => m.ids[0]));
  return { type: 'organization', n: o[0], al: o[1], ids, g: 'x', facts: [], url: o[3] }; });
for (const m of media) for (const o of orgs) if ([o.n, ...(o.al || [])].map(norm).includes(norm(m.n))) m.ids.push(...o.ids.filter(i => !m.ids.includes(i)));
/* інші каталоги з власними картками: 18 медіа Білого списку (media.js), організації з media.js, яких немає в реєстрі, і відомі люди (world.js).
   Ділення світового розділу на людей і решту записане тут окремо від рушія: ім'я й прізвище з двох і більше слів, крім явних винятків */
const NOTMAN = /^(prezs|rus|rusn|war|prop|bucha|mai|holo|cho|mar|kah|bil|wh|moz|occ|nato|eu|kyiv|she)$/;
const wlist = MEDIA.map(([n], i) => ({ type: 'wlist', n, ids: ['media:' + n, 'med-' + i], g: 'x', facts: [] }));
const orgs2 = ORGS.filter(z => !orgs.some(o => o.ids.includes(z.id))).map(z => ({ type: 'org2', n: z.t, ids: [z.id], g: 'x', facts: [] }));
const up = n => n.replace(/(^| )[а-яіїєґ]/g, x => x.toUpperCase());
const publicP = WORLD.filter(w => !NOTMAN.test(w.id.slice(2)) && w.t.includes(' ') && !/\d/.test(w.t)).map(w => ({ type: 'public', n: up(w.t), ids: [w.id], g: fem(up(w.t)) ? 'f' : 'm', facts: [] }));
const ALL = [...people, ...orgs, ...media, ...PROJECTS], NAMES = ALL.map(e => ({ e, f: norm(e.n) }));

/* ————— оцінка відповіді ————— */
const text = a => a ? [a.title || '', ...(a.blocks || []).map(b => [b.h, b.p, b.person && b.person.n + ' ' + b.person.r, ...(b.list || []), b.found && b.found.t].filter(Boolean).join(' ')), a.offer || ''].join(' ').replace(/\s+/g, ' ') : '';
const real = id => id && !/^(topic|unknown|part):/.test(id);
const names = (e, t) => { const s = ' ' + norm(t) + ' '; return [e.n, ...(e.al || [])].some(n => { const w = norm(n).split(' ').filter(x => x.length > 1), k = /^(person|public)$/.test(e.type) ? w.slice(-1) : w.slice(0, 1); if (!w.length || w[0].length < 3) return String(t).replace(/\s+/g, ' ').includes(String(n).replace(/\s+/g, ' '));  return k.length && k.every(x => s.includes(' ' + x.slice(0, Math.max(3, x.length - 2)))); }); };
/* Перевірка змісту за каталогом: керівником названо людину, чий запис справді про цю організацію, а сайтом адресу самої організації, а не джерела */
const orgParts = s => [s, ...String(s).split(/[()\/]/)].map(x => norm(x).replace(/^го /, '')).filter(x => x.length > 1);
const ROLE = new Map(); for (const [n, rows] of REGDATA.people) ROLE.set(n, rows.filter(r => !r[6]).flatMap(r => orgParts(r[0]))); for (const p of PEOPLE) if (p.person) ROLE.set(p.person.n, [...(ROLE.get(p.person.n) || []), norm(p.person.r) + ' ' + norm((p.o || []).join(' '))]);
function wrong(e, a, t, k) {
  if (/boss|created|owner|site/.test(k) && /imi\.org\.ua/.test(t) && !(e.ids || []).includes('s:ІМІ') && /сторінка imi/.test(t)) return true;
  if (!/boss|pron-org/.test(k) || !/^(organization|org2|media|wlist)$/.test(e.type)) return false;
  const mine = [e.n, ...(e.al || [])].map(x => norm(x).replace(/^го /, '')); const lead = ((a.blocks || []).find(b => b.lead) || {}).p || '', who = people.filter(p => t.includes(p.n) && (lead.includes(p.n) || (a.blocks || []).some(b => b.person && b.person.n === p.n)));
  return who.length > 0 && !who.some(p => (ROLE.get(p.n) || []).some(r => mine.some(m => r === m || m.split(' ').every(w => r.includes(w.slice(0, Math.max(3, w.length - 3))))))); }
/* want: { e } правильна сутність; { ask: 1 } правильне лише уточнення чи чесне «не знаю»; fact: відповідь мусить містити факт каталогу; aspect: 1 аспекту може не бути */
function judge(a, want) {
  const ids = [...new Set([...(a.resolvedEntityIds || []), ...(a.entityIds || [])])].filter(real), t = text(a), empty = !!(a.none || a.clarify), miss = (a.missingEntityIds || []).length > 0;
  if (want.ask) return empty && !ids.length || empty && miss ? 'clarify_ok' : a.clarify && ids.length > 1 ? 'clarify_ok' : ids.length ? 'subst' : a.chat ? 'lost' : empty ? 'clarify_ok' : 'subst';
  want = { ...want, k: want.k || '' }; const e = want.e, own = ids.some(i => e.ids.includes(i)), alien = ids.filter(i => !e.ids.includes(i));
  if (!own && want.amb && a.clarify && names(e, t)) return 'clarify_ok'; /* рід займенника пасує людині, а новіша сутність організація: доречні й відповідь про організацію, і уточнення з її назвою */
  if (!own) return a.clarify || a.none ? (alien.length ? 'subst' : 'lost') : a.chat && !alien.length ? 'lost' : 'subst';
  if (want.only && alien.length && !names(e, t)) return 'subst';
  if (want.not && ids.some(i => want.not.ids.includes(i))) return 'subst'; /* у відповідь про названу людину домішали людину з минулих ходів */
  if (a.clarify) return 'lost';
  if (a.topic === 'ppl-priv') return want.aspect ? 'unknown' : 'fact'; /* затверджена відмова про приватне імені не називає, ціль видно з конверта */
  if (t.trim().length < 12) return 'error'; /* порожня відповідь */
  if (!names(e, t)) return 'nameless';
  if (a.none) return want.aspect ? 'unknown' : 'fact';
  if (wrong(e, a, t, want.k)) return 'false';
  if (want.fact && e.facts.length && !e.facts.some(f => (' ' + norm(t)).includes(f))) return 'fact';
  return 'bound'; }
const GOOD = /^(first|bound|unknown|clarify_ok)$/, CRIT = /^(subst|lost|false)$/;

/* ————— шаблони продовжень ————— */
const pr = { f: { acc: 'її', about: 'неї', nom: 'вона', dat: 'їй', ru: 'ней', rn: 'она', en: 'her', es: 'she', ins: 'нею' }, m: { acc: 'його', about: 'нього', nom: 'він', dat: 'йому', ru: 'нём', rn: 'он', en: 'him', es: 'he', ins: 'ним' } };
const F = {
  person: g => { const p = pr[g]; return [
    ['demo', 'uk', 'Що ще відомо про цю людину?', {}], ['null-work', 'uk', 'А де працює?', { fact: 1 }], ['pron', 'uk', `Розкажи про ${p.about}`, { fact: 1 }], ['pron-does', 'uk', `Чим ${p.nom} займається?`, { fact: 1 }],
    ['null-role', 'uk', 'А яка посада?', { fact: 1 }], ['pron-know', 'uk', `А ти ${p.acc} знаєш?`, {}], ['age', 'uk', `Скільки ${p.dat} років?`, { aspect: 1 }], ['null-edu', 'uk', 'А де вчи' + (g === 'f' ? 'лася?' : 'вся?'), { aspect: 1 }],
    ['pron', 'ru', `Расскажи мне о ${p.ru}`, { fact: 1 }], ['pron-work', 'ru', `А где ${p.rn} работает?`, { fact: 1 }], ['demo', 'ru', 'Что ещё известно об этом человеке?', {}], ['null-does', 'ru', 'А чем занимается?', { fact: 1 }],
    ['pron', 'en', `Tell me about ${p.en}`, { fact: 1 }], ['pron-does', 'en', `What does ${p.es} do?`, { fact: 1 }], ['demo', 'en', 'What else is known about this person?', {}], ['more', 'uk', 'Розкажи більше', {}], ['who', 'uk', 'А хто це?', { fact: 1 }], ['odd', 'uk', `А яка в ${p.about} машина?`, { aspect: 1 }],
    /* розмовні форми з вільної проби: відповідь у записі є, тож «не сказано» тут теж помилка */
    ['free-org', 'uk', `А з якої ${p.nom} організації?`, { fact: 1 }], ['free-so', 'uk', `Так де ${p.nom} працює?`, { fact: 1 }], ['free-busy', 'uk', `А чим конкретно зайнят${g === 'f' ? 'а' : 'ий'}?`, { fact: 1 }], ['free-say', 'uk', `Що ти про ${p.about} скажеш?`, { fact: 1 }], ['free-org', 'en', `Which organization is ${p.es} with?`, { fact: 1 }], ['free-org', 'ru', `А из какой ${p.rn} организации?`, { fact: 1 }], ['free-imi', 'uk', `${p.nom[0].toUpperCase() + p.nom.slice(1)} досі в ІМІ?`, { aspect: 1 }], ['free-recall', 'uk', 'Нагадай, про кого ми говорили?', {}], ['free-dept', 'uk', 'У якому відділі?', { aspect: 1 }]]; },
  media: () => [
    ['demo', 'uk', 'Розкажи більше про це медіа', {}], ['demo-what', 'uk', 'А що це за видання?', { fact: 1 }], ['null-map', 'uk', 'А воно є на Мапі?', {}], ['pron', 'uk', 'Розкажи про нього', {}], ['owner', 'uk', 'А хто власник?', { aspect: 1 }],
    ['created', 'uk', 'А коли його створили?', { aspect: 1 }], ['null-created', 'uk', 'Коли заснували?', { aspect: 1 }], ['site', 'uk', 'А який у них сайт?', { aspect: 1 }], ['demo', 'ru', 'Расскажи подробнее об этом издании', {}], ['type', 'ru', 'А это онлайн или телеканал?', { fact: 1 }],
    ['demo', 'en', 'Tell me more about this outlet', {}], ['boss', 'uk', 'А хто головний редактор?', { aspect: 1 }], ['more', 'uk', 'Розкажи більше', {}], ['free-map', 'en', 'Is it on the map?', {}], ['free-say', 'uk', 'А ще щось скажи про них', {}]],
  organization: () => [
    ['demo-does', 'uk', 'Чим займається ця організація?', {}], ['demo', 'uk', 'Розкажи більше про цю організацію', {}], ['null-does', 'uk', 'А чим займається?', {}], ['pron-boss', 'uk', 'А хто нею керує?', { aspect: 1 }], ['null-boss', 'uk', 'А хто очолює?', { aspect: 1 }],
    ['created', 'uk', 'А коли її заснували?', { aspect: 1 }], ['site', 'uk', 'А який у них сайт?', { aspect: 1 }], ['demo', 'ru', 'Чем занимается эта организация?', {}], ['pron', 'ru', 'Расскажи о ней', {}], ['demo', 'en', 'What does this organization do?', {}], ['pron', 'en', 'Tell me more about it', {}], ['imi', 'uk', 'А як вона пов’язана з ІМІ?', {}], ['free-link', 'uk', 'Дай лінк на їхній сайт', { aspect: 1 }], ['free-old', 'uk', 'А скільки їй років?', { aspect: 1 }], ['free-map', 'en', 'Is it on the map?', { aspect: 1 }], ['free-recall', 'uk', 'А про що ми говорили?', {}], ['free-boss', 'ru', 'А руководит ими кто?', { aspect: 1 }], ['free-there', 'uk', 'А як туди звернутися?', { aspect: 1 }], ['free-founder', 'uk', 'Хто засновник?', { aspect: 1 }], ['free-good', 'uk', 'Чи надійне це джерело?', { aspect: 1 }]],
  project: e => [
    ['demo', 'uk', e.idea ? 'Розкажи більше про це поняття' : 'Розкажи більше про цей проєкт', {}], ['created', 'uk', 'А коли це створили?', { aspect: 1 }], ['boss', 'uk', 'А хто цим займається?', { aspect: 1 }], ['pron', 'uk', { m: 'Розкажи про нього', f: 'Розкажи про неї', p: 'Розкажи про них' }[e.g], {}],
    ['more', 'uk', 'Розкажи більше', {}], ['demo', 'ru', e.idea ? 'Расскажи подробнее об этом' : 'Расскажи подробнее об этом проекте', {}], ['pron', 'en', 'Tell me more about it', {}], ['why', 'uk', 'А навіщо це потрібно?', { aspect: 1 }]] };
const intro = { person: [['uk', e => e.n], ['uk', e => `${e.g === 'f' ? 'Хто така' : 'Хто такий'} ${e.n}?`], ['ru', e => `${e.g === 'f' ? 'Кто такая' : 'Кто такой'} ${russ(e.n)}?`], ['en', e => `Who is ${latin(e.n)}?`], ['uk', e => e.n.toLowerCase()], ['uk', e => `Розкажи про людину на ім'я ${e.n}`]],
  media: [['uk', e => `«${e.n}»`], ['uk', e => `Що таке «${e.n}»?`], ['ru', e => `Что такое «${e.n}»?`], ['en', e => `What is «${e.n}»?`], ['uk', e => `Чи є «${e.n}» на Мапі?`]],
  organization: [['uk', e => e.n], ['uk', e => `Що таке ${e.n}?`], ['ru', e => `Что такое ${e.n}?`], ['en', e => `What is ${(e.al || []).find(x => /^[A-Za-z]/.test(x) && !/^(Japan|Sense)$/.test(x)) || e.n}?`], ['uk', e => `Розкажи про ${e.n}`]],
  project: [['uk', e => `Що таке ${e.n}?`], ['uk', e => e.n], ['ru', e => `Что такое ${russ(e.n)}?`], ['uk', e => `Розкажи про ${e.n}`]] };

F.wlist = F.media; F.org2 = F.organization; F.public = F.person; intro.wlist = [0, 1, 2, 3].map(i => intro.media[i]); intro.org2 = [0, 1, 2, 4].map(i => intro.organization[i]); intro.public = [0, 1, 2].map(i => intro.person[i]);

/* ————— сценарії: [{ id, type, turns: [{ u, want, k, lang }] }] ————— */
const D = []; const add = (type, id, turns, o) => D.push({ type, id, turns, ...(o || {}) });
for (const [type, L] of [['person', people], ['organization', orgs], ['media', media], ['project', PROJECTS], ['wlist', wlist], ['org2', orgs2], ['public', publicP]]) L.forEach((e, i) => {
  intro[type].forEach(([lang, f], j) => add(type, `${type}/${e.n}/first${j}`, [{ u: f(e), want: { e }, k: 'first', lang }]));
  const K = (type === 'org2' ? L0 => L0.map(x => x[0] === 'imi' ? [...x.slice(0, 3), { aspect: 1 }] : x) : L0 => L0)(F[type](/^(person|public)$/.test(type) ? e.g : e)), use = type === 'media' ? K.filter((_, j) => (j + i) % 3 === 0 || j < 2 || /^free/.test(_[0]) && (j + i) % 3 === 1) : K; /* 317 медіа × третина продовжень + два головні; разом кожне продовження має понад 100 перевірок */
  if (type === 'person') add(type, `${type}/${e.n}/ru-name`, [{ u: `${e.g === 'f' ? 'Кто такая' : 'Кто такой'} ${russP(e.n)}?`, want: { e }, k: 'first', lang: 'ru' }, { u: `А где ${pr[e.g].rn} работает?`, want: { e, fact: 1 }, k: 'ru-name', lang: 'ru' }]);
  const I = intro[type]; use.forEach(([k, lang, u, w], j) => { const q = I[type === 'media' ? 1 : lang === 'uk' ? (i + j) % 2 : 1][1](e); add(type, `${type}/${e.n}/${k}-${lang}`, [{ u: q, want: { e }, k: 'first', lang: 'uk' }, { u, want: { e, ...w }, k, lang }]); }); });

/* ланцюжки 3–10 реплік. Сутності беремо по колу, тож кожна людина, організація й медіа бувають у них щонайменше раз */
const say = { p: e => ({ u: `${e.g === 'f' ? 'Хто така' : 'Хто такий'} ${e.n}?`, want: { e }, k: 'first', lang: 'uk' }), m: e => ({ u: `Що таке «${e.n}»?`, want: { e }, k: 'first', lang: 'uk' }), o: e => ({ u: `Що таке ${e.n}?`, want: { e }, k: 'first', lang: 'uk' }) };
const step = (u, e, o, k, lang) => ({ u, want: { e, ...(o || {}) }, k, lang: lang || 'uk' }), chat = u => ({ u, want: null, k: 'chat', lang: 'uk' });
const Pf = people.filter(e => e.g === 'f'), Pm = people.filter(e => e.g === 'm'), pick = (L, i) => L[((i % L.length) + L.length) % L.length];
people.forEach((e, i) => { const p = pr[e.g], o = pick(orgs, i), m = pick(media, i * 2), q = pick(e.g === 'f' ? Pm : Pf, i), pq = pr[q.g], s = pick(people, i + 31), z = pick(PROJECTS, i);
  add('chain', `chain/A/${e.n}`, [say.p(e), step('А де працює?', e, { fact: 1 }, 'null'), chat('Дякую!'), step(`А чим ${p.nom} займається?`, e, { fact: 1 }, 'after-chat')]);
  add('chain', `chain/B/${e.n}`, [say.p(e), say.o(o), step('Чим займається ця організація?', o, {}, 'switch-type'), step('А що відомо про ту людину?', e, {}, 'return-type'), step(`Де ${p.nom} працює?`, e, { fact: 1 }, 'pron-after-return')]);
  add('chain', `chain/C/${e.n}`, [say.p(e), say.p(q), step(`Розкажи про ${p.about}`, e, { fact: 1 }, 'gender-back'), step(`А ${pq.nom} де працює?`, q, { fact: 1 }, 'gender-other'), step(`Повернімося до ${p.about}. Яка посада?`, e, { fact: 1 }, 'return')]);
  add('chain', `chain/D/${e.n}`, [say.m(m), step('Розкажи більше про це медіа', m, {}, 'demo'), say.p(e), step('А де працює?', e, { fact: 1 }, 'null'), step('А що з тим медіа, воно є на Мапі?', m, {}, 'return-type'), say.o(o), step('Розкажи про неї більше', o, e.g === 'f' ? { amb: 1 } : {}, 'pron-org')]);
  add('chain', `chain/I/${e.n}`, [say.p(e), say.p(q), { u: 'Поверніться до першого', want: { e: e.g === 'm' ? e : q.g === 'm' ? q : e }, k: 'first-back', lang: 'uk' }]);
  /* «ця організація», «це видання» одразу після людини: установа з її рядка реєстру, а не та, про яку говорили раніше. Беремо людей з однією установою, яка сама є в каталозі */
  { const R = (REGDATA.people.find(x => x[0] === e.n) || [])[1] || [], W = [...new Set(R.map(r => r[0]))], h = W.length === 1 && [...orgs, ...wlist, ...media].find(x => x.n === W[0]), med = h && h.type !== 'organization', o2 = o.n === (h || {}).n ? pick(orgs, i + 1) : o;
    if (h) { add('chain', `chain/J/${e.n}`, [say.o(o2), say.p(e), step(med ? 'А це видання є на Мапі?' : 'Чим займається ця організація?', h, med ? { aspect: 1 } : {}, 'own-place')]);
      add('chain', `chain/K/${e.n}`, [say.o(o2), say.p(e), step(med ? 'Tell me more about this outlet' : 'Чем занимается эта организация?', h, {}, 'own-place', med ? 'en' : 'ru')]); } }
  if (i % 3 === 0) add('chain', `chain/E/${e.n}`, [say.p(e), step(`Tell me more about ${p.en}`, e, {}, 'pron', 'en'), step('А где работает?', e, { fact: 1 }, 'null', 'ru'), say.o(o), step('А хто нею керує?', o, { aspect: 1 }, 'pron-org'), { u: `Що таке ${z.n}?`, want: { e: z }, k: 'first', lang: 'uk' }, step('Розкажи більше про це', z, {}, 'demo'),
    say.p(s), step(`Чим ${pr[s.g].nom} займається?`, s, { fact: 1 }, 'pron'), step(`Не про ${pr[s.g].about}, а про ${e.n}`, e, {}, 'negation')]);
  /* двоє однієї статі в одній репліці: займенник неоднозначний, треба уточнити, а не вибирати */
  const tw = pick(e.g === 'f' ? Pf : Pm, i + 17); if (tw !== e && i % 2 === 0) add('chain', `chain/F/${e.n}`, [{ u: `${e.n} і ${tw.n}`, want: { e }, k: 'first', lang: 'uk' }, { u: `Де ${p.nom} працює?`, want: { ask: 1 }, k: 'ambiguous', lang: 'uk' }]);
});
publicP.forEach((e, i) => { const q = pick(e.g === 'f' ? Pf : Pm, i * 3), p = pr[e.g]; add('chain', `chain/G/${e.n}`, [say.p(q), say.p(e), step(`Розкажи про ${p.about}`, e, {}, 'public'), say.p(q), step('А де працює?', q, { fact: 1 }, 'null')]); });
wlist.forEach((e, i) => { const q = pick(Pf, i * 5), m = pick(media, i * 7); add('chain', `chain/H/${e.n}`, [say.m(m), say.m(e), step('Розкажи більше про це медіа', e, {}, 'demo'), say.p(q), step('А що з тим медіа, хто його власник?', e, { aspect: 1 }, 'return-type')]); });
/* невідома людина з відомим прізвищем і невідома людина взагалі: ціль лишається невідомою, стара людина її не заступає */
const FN = { f: ['Соломія', 'Христина', 'Віолетта'], m: ['Гліб', 'Орест', 'Тимофій'] };
people.forEach((e, i) => { const sur = e.n.split(' ').slice(-1)[0], fn = pick(FN[e.g], i), p = pr[e.g]; if (people.some(x => x.n === fn + ' ' + sur) || people.filter(x => x.n.endsWith(' ' + sur)).length > 1) return;
  add('unknown', `unknown/sur/${e.n}`, [say.p(e), { u: `${e.g === 'f' ? 'Хто така' : 'Хто такий'} ${fn} ${sur}?`, want: { ask: 1 }, k: 'unknown', lang: 'uk' }, { u: `Розкажи про ${p.about}`, want: { ask: 1 }, k: 'unknown-pron', lang: 'uk' }, { u: 'А де працює?', want: { ask: 1 }, k: 'unknown-null', lang: 'uk' }]);
  if (i % 3 === 0) add('unknown', `unknown/full/${e.n}`, [say.p(e), { u: `${e.g === 'f' ? 'Хто така' : 'Хто такий'} ${fn} ${e.g === 'f' ? 'Верхолазенко' : 'Перетятьковський'}?`, want: { ask: 1 }, k: 'unknown', lang: 'uk' }, { u: `Чим ${p.nom} займається?`, want: { ask: 1 }, k: 'unknown-pron', lang: 'uk' }, step(`А ${e.n}?`, e, {}, 'explicit-back')]); });
orgs.slice(0, 40).forEach((e, i) => add('unknown', `unknown/org/${e.n}`, [say.o(e), { u: `Що таке «Вигадана спілка ${i + 11}»?`, want: { ask: 1 }, k: 'unknown', lang: 'uk' }, { u: 'Чим займається ця організація?', want: { ask: 1 }, k: 'unknown-demo', lang: 'uk' }]));
media.filter((_, i) => i % 8 === 0).forEach((e, i) => add('unknown', `unknown/media/${e.n}`, [say.m(e), { u: `Що таке видання «Надхмарний листок ${i + 11}»?`, want: { ask: 1 }, k: 'unknown', lang: 'uk' }, { u: 'Розкажи більше про це медіа', want: { ask: 1 }, k: 'unknown-demo', lang: 'uk' }]));
/* предмет названо в тій самій репліці, а далі йде займенник чи вказівна фраза: вони про нього, а не про сутність з попередніх ходів */
people.forEach((e, i) => { const p = pr[e.g], S = e.g === 'f' ? Pf : Pm, j = S.indexOf(e), q = pick(S, j + 7); if (q === e) return; const f = e.g === 'f';
  const L = [['uk', `${f ? 'Хто така' : 'Хто такий'} ${e.n} і де ${p.nom} працює?`], ['uk', `${f ? 'Хто така' : 'Хто такий'} ${e.n}? Чим ${p.nom} займається?`], ['ru', `${f ? 'Кто такая' : 'Кто такой'} ${russ(e.n)} и где ${p.rn} работает?`], ['en', `Who is ${latin(e.n)} and what does ${p.es} do?`], ['uk', `Розкажи про ${e.n}, що відомо про цю людину?`]];
  [L[i % 5], L[(i + 2) % 5]].forEach(([lang, u], k) => add('inner', `inner/person${k}/${e.n}`, [say.p(q), { u, want: { e, not: q }, k: 'inner', lang }, step('А де працює?', e, { fact: 1, not: q }, 'after-inner')]));
  if (i % 3 === 0) add('inner', `inner/unknown/${e.n}`, [say.p(e), { u: `${f ? 'Хто така' : 'Хто такий'} ${pick(FN[e.g], i)} ${f ? 'Верхолазенко' : 'Перетятьковський'} і де ${p.nom} працює?`, want: { ask: 1 }, k: 'inner-unknown', lang: 'uk' }]); });
orgs.forEach((e, i) => { const q = pick(orgs, i + 5), en = (e.al || []).find(x => /^[A-Za-z]/.test(x) && !/^(Japan|Sense)$/.test(x)) || e.n;
  [['uk', `Що таке ${e.n} і чим займається ця організація?`, {}], ['uk', `Що таке ${e.n}? Хто керує цією організацією?`, { aspect: 1 }], ['ru', `Что такое ${e.n} и чем занимается эта организация?`, {}], ['en', `What is ${en} and what does this organization do?`, {}]].forEach(([lang, u, w], k) => add('inner', `inner/org${k}/${e.n}`, [say.o(q), { u, want: { e, ...w }, k: 'inner', lang }])); });
media.forEach((e, i) => { const q = pick(media, i + 11), L = [['uk', `Що таке «${e.n}» і чи є воно на Мапі?`, {}], ['uk', `Що таке «${e.n}»? Хто власник цього видання?`, { aspect: 1 }], ['ru', `Что такое «${e.n}» и что известно об этом издании?`, {}], ['en', `What is «${e.n}» and what is known about this outlet?`, {}]], [lang, u, w] = L[i % 4]; add('inner', `inner/media/${e.n}`, [say.m(q), { u, want: { e, ...w }, k: 'inner', lang }]); });
PROJECTS.forEach((e, i) => { const q = pick(PROJECTS, i + 1); add('inner', `inner/project/${e.n}`, [{ u: `Що таке ${q.n}?`, want: { e: q }, k: 'first', lang: 'uk' }, { u: `Що таке ${e.n} і навіщо це потрібно?`, want: { e, aspect: 1 }, k: 'inner', lang: 'uk' }]);
  add('inner', `inner/project-person/${e.n}`, [say.p(pick(Pf, i)), { u: `Що таке ${e.n} і хто це створив?`, want: { e, aspect: 1 }, k: 'inner', lang: 'uk' }]); });
/* стан розмови: новий чат забуває, збережений пам'ятає; порожній чат не вигадує цілі */
ALL.filter((_, i) => i % 9 === 0).forEach(e => { const f = e.type === 'person' ? `Розкажи про ${pr[e.g].about}` : e.type === 'media' ? 'Розкажи більше про це медіа' : e.type === 'organization' ? 'Чим займається ця організація?' : 'Розкажи більше про цей проєкт', q = intro[e.type][1][1](e);
  add('state', `state/new/${e.n}`, [{ u: q, want: { e }, k: 'first', lang: 'uk' }, { cmd: 'new' }, { u: f, want: { ask: 1 }, k: 'new-chat', lang: 'uk' }]);
  add('state', `state/save/${e.n}`, [{ u: q, want: { e }, k: 'first', lang: 'uk' }, { cmd: 'save' }, { u: f, want: { e }, k: 'restored', lang: 'uk' }]);
  add('state', `state/repeat/${e.n}`, [{ u: q, want: { e }, k: 'first', lang: 'uk' }, { u: 'Повтори', want: { e }, k: 'repeat', lang: 'uk' }, { u: f, want: { e }, k: 'after-repeat', lang: 'uk' }]); });

/* Тезки відомих постатей: на саме ім'я доречно відповісти про постать, тож очікування каталогу тут неправильне. Перевіряємо їх окремо в tests/ctx_2t1.jsonl (S2T-H*) */
const NAMESAKE = ['Тарас Шевченко'], HN = NAMESAKE.flatMap(n => [n, n.toLowerCase(), latin(n), russ(n)]);
for (let i = D.length - 1; i >= 0; i--) if (D[i].turns.some(t => t.u && HN.some(n => t.u.includes(n)))) D.splice(i, 1);
/* питати, як ІМІ пов'язаний з ІМІ, немає сенсу */
{ const i = D.findIndex(d => d.id === 'organization/Інститут масової інформації/imi-uk'); if (i >= 0) D.splice(i, 1); }

/* ————— прогін ————— */
const only = opt('--type'), T = only ? D.filter(d => only.split(',').includes(d.type)) : D;
const slim = a => ({ topic: a && a.topic || null, ids: (a && a.resolvedEntityIds || []).filter(real), t: text(a).slice(0, 140) });
function verdict(d, i, t, a) { let v; try { v = judge(a, { ...t.want, k: t.k }); } catch (e) { v = 'error'; } return { id: d.id + '#' + i, type: d.type, k: t.k, lang: t.lang, u: d.turns.slice(0, i + 1).filter(x => x.u).map(x => x.u).join(' || '), v: v === 'bound' && t.k === 'first' ? 'first' : v, a: slim(a) }; }
async function run(d, full) { const R = []; seed = 1; E.reset(); let turns = [];
  for (let i = 0; i < d.turns.length; i++) { const t = d.turns[i];
    if (t.cmd === 'new') { E.reset(); turns = []; continue; }
    if (t.cmd === 'save') { const s = JSON.parse(JSON.stringify(E.state())); E.reset(); E.ask('Що таке SLAPP?'); E.reset(); E.restore(s); continue; }
    let a; try { a = full ? (await PL.ask(t.u, turns, { quick: full === 'quick', wide: full === 'wide' })).a : E.ask(t.u); } catch (e) { a = { topic: 'ERROR', none: 1, blocks: [{ p: String(e.stack).slice(0, 200) }] }; }
    turns.push({ u: t.u, a }); if (t.want) R.push(verdict(d, i, t, a)); }
  return R; }
const t0 = Date.now(), NP = +(opt('--pipeline') || 0), J = [];
/* діалоги незалежні (кожен починається з порожнього чату й того самого зерна), тож ділимо їх між потоками: результат від кількості потоків не залежить */
for (let i = 0; i < T.length; i++) J.push([i, 0]);
if (NP) for (const type of [...new Set(T.map(d => d.type))]) { const L = T.map((d, i) => i).filter(i => T[i].type === type && T[i].turns.length > 1), st = Math.max(1, Math.floor(L.length / NP)); for (let k = 0, n = 0; k < L.length && n < NP; k += st, n++) J.push([L[k], ['full', 'quick', 'wide'][n % 3]]); }
const work = async L => { const o = []; for (const [i, mode] of L) { const r = await run(T[i], mode); o.push(...(mode ? r.map(x => ({ ...x, id: 'P:' + x.id })) : r)); } return o; };
if (!isMainThread) { parentPort.postMessage(await work(J.filter((_, i) => i % workerData.n === workerData.k))); process.exit(0); }
const JN = Math.max(1, Math.min(8, +(opt('--jobs') || os.cpus().length))), allOut = JN === 1 ? await work(J) : (await Promise.all(Array.from({ length: JN }, (_, k) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { args, k, n: JN } }); w.once('message', ok); w.once('error', no); })))).flat();
const ord = new Map(T.map((d, i) => [d.id, i])), key = r => ord.get(r.id.replace(/^P:/, '').replace(/#\d+$/, '')); allOut.sort((a, b) => key(a) - key(b) || (a.id < b.id ? -1 : 1));
const res = allOut.filter(r => !r.id.startsWith('P:')), full = allOut.filter(r => r.id.startsWith('P:'));

const pct = (a, b) => b ? (100 * a / b).toFixed(1) + '%' : '—';
function table(L, by) { const g = [...new Set(L.map(by))]; const V = ['first', 'bound', 'unknown', 'clarify_ok', 'subst', 'lost', 'fact', 'false', 'nameless', 'error'];
  console.log('  ' + 'група'.padEnd(22) + 'усього'.padStart(8) + V.map(v => v.padStart(11)).join('') + '  правильно'); for (const x of [...g, null]) { const Z = x === null ? L : L.filter(r => by(r) === x); console.log('  ' + String(x === null ? 'РАЗОМ' : x).padEnd(22) + String(Z.length).padStart(8) + V.map(v => String(Z.filter(r => r.v === v).length || '·').padStart(11)).join('') + '  ' + pct(Z.filter(r => GOOD.test(r.v)).length, Z.length)); } }
console.log(`Каталог: людей ${people.length} (реєстр ${REGDATA.people.length}, people.js ${PEOPLE.length}, без повторів; тезки поза матрицею: ${NAMESAKE.join(', ')}), організацій ${orgs.length}, медіа ${media.length} назв з ${REGDATA.map.length} карток, проєктів і понять ${PROJECTS.length}, медіа Білого списку ${wlist.length}, організацій поза реєстром ${orgs2.length}, відомих людей ${publicP.length}`);
console.log(`Діалогів ${T.length}, перевірених реплік ${res.length}, ${((Date.now() - t0) / 1000).toFixed(0)} с\n`);
console.log('Впізнавання першої сутності'); table(res.filter(r => r.k === 'first'), r => r.type);
console.log('\nПродовження за типом'); table(res.filter(r => r.k !== 'first'), r => r.type);
console.log('\nПродовження за мовою'); table(res.filter(r => r.k !== 'first'), r => r.lang);
if (flag('--kinds')) { console.log('\nЗа видом продовження'); table(res.filter(r => r.k !== 'first'), r => r.type + ' ' + r.k + (r.lang === 'uk' ? '' : '-' + r.lang)); }
if (full.length) { console.log('\nПовний шлях (Pipeline: звичайний, швидкий і розширений по черзі), вибірка'); table(full, r => r.type); }
const allR = [...res, ...full], crit = allR.filter(r => CRIT.test(r.v)); console.log(`\nКритичні (підміна, втрата цілі чи чужий факт): ${crit.length} з ${allR.length}`);
const show = +(opt('--show') || 0); if (show) for (const v of ['subst', 'lost', 'fact', 'false', 'nameless', 'error']) { const L = allR.filter(r => r.v === v); if (!L.length) continue; console.log(`\n${v}: ${L.length}`); const st = Math.max(1, Math.floor(L.length / show)); for (let i = 0; i < L.length && i < st * show; i += st) console.log(`  ${L[i].type} ${L[i].k} | ${L[i].u} → ${L[i].a.topic} [${L[i].a.ids.join(', ')}] ${L[i].a.t.slice(0, 90)}`); }
const GEN = 2; /* версія набору діалогів: зі зміною шаблонів збільшити, бо старий зріз тоді не можна порівняти поелементно */
const save = opt('--save'), out = { date: new Date().toISOString().slice(0, 10), counts: { people: people.length, orgs: orgs.length, media: media.length, projects: PROJECTS.length, dialogs: T.length, checks: allR.length }, gen: GEN, bad: Object.fromEntries(allR.filter(r => !GOOD.test(r.v)).map(r => [r.id, r.v])), good: Object.fromEntries(['first', 'bound', 'unknown', 'clarify_ok'].map(v => [v, allR.filter(r => r.v === v).length])), pipeline: NP };
if (save) fs.writeFileSync(at('tests/results/matrix-' + save + '.json'), JSON.stringify(out) + '\n');
let worse = []; const cmp = opt('--compare'); if (cmp) { const B = JSON.parse(fs.readFileSync(at('tests/results/matrix-' + cmp + '.json'), 'utf8')), b = B.bad; if (B.gen !== GEN) console.log(`Увага: набір діалогів «${cmp}» має версію ${B.gen}, чинний ${GEN}. Нові репліки рахуються як погіршення лише тоді, коли провалені`);
  const was = r => r.id.startsWith('P:') ? B.pipeline === NP : true; worse = allR.filter(r => was(r) && !b[r.id] && !GOOD.test(r.v)); const better = allR.filter(r => b[r.id] && GOOD.test(r.v)).length;
  console.log(`Порівняно з «${cmp}»: виправлено ${better}, погіршилося ${worse.length}`); for (const r of worse.slice(0, 40)) console.log(`  ${r.v} | ${r.u} → ${r.a.topic} [${r.a.ids.join(', ')}]`); }
process.exitCode = worse.length || flag('--strict') && crit.length ? 1 : 0;
