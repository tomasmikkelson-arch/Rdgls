// Незалежні очікувані факти для оракула (tools/oracle.mjs). Читає сирі записи каталогів (regdata.js, people.js, media.js, network.js, world.js, registry.js)
// і записує tests/oracle-facts.json: для кожної сутності сайт, керівники, роки створення, місце роботи, посада, регіон, ключі власних джерел
// і назви, які запис справді згадує. Відповіді рушія тут не беруть участі. Файл заморожений: той самий для старого й нового коду,
// оновлювати лише разом із каталогом і переглядати різницю очима.
//
//   node tools/oracle-facts.mjs            показати, що змінилося б
//   node tools/oracle-facts.mjs --write    записати
import fs from 'fs';
import vm from 'vm';
const at = p => new URL('../' + p, import.meta.url), html = fs.readFileSync(at('index.html'), 'utf8');
const files = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]), load = files.slice(0, files.indexOf('engine.js') + 1).filter(f => !/^(icons\.js|voice\/voice\.js)$/.test(f));
const ctx = vm.createContext({ console, Math, Date, setTimeout, clearTimeout, document: { querySelector: () => null }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } });
vm.runInContext(load.map(f => fs.readFileSync(at(f), 'utf8')).join('\n;\n') + '\n;this.X = { PEOPLE, REGDATA, ORGS, MEDIA, WORLD, TOPICS, REG, WORK: typeof WORK !== "undefined" ? WORK : {}, SRC };', ctx);
const { PEOPLE, REGDATA, ORGS, MEDIA, WORLD, TOPICS, REG, WORK, SRC } = ctx.X;
const norm = s => String(s || '').toLowerCase().replace(/[’'`ʼ"«»“”ьъ]/g, '').replace(/ё|є|э/g, 'е').replace(/[іїый]/g, 'и').replace(/ґ/g, 'г').replace(/[^a-zа-я0-9]+/g, ' ').trim();
const flat = c => c ? [...[].concat(c.o || []), ...(c.m || []).flat(), ...(c.l || []).flat()].filter(x => typeof x === 'string') : [];
const sent = L => L.flatMap(x => x.split(/(?<=[.!?])\s+(?=[«А-ЯІЇЄҐA-Z])/));
const host = u => String(u).replace(/^https?:\/\/(www\.)?/, '').split('/')[0];
const srcU = L => [...new Set((L || []).map(k => SRC[k] && SRC[k][2] || k))];
/* керівник саме цієї установи, а не відділу: структуроване поле реєстру або речення «Її виконавчий директор …», «Очолює … …» */
const TOP = /^(виконавч\S* директор\S*|директор(ка)?( з \d{4} року)?$|голова(?=$|,| орган| правл| нсжу| го( |$))|засновниц\S* та голова|генеральн\S* секретар|головн\S* редактор\S*|шеф-редактор\S*$|керівни\S* проєкту)/i;
const NAME = '([А-ЯІЇЄҐ][а-яіїєґ’\']+(?:-[А-ЯІЇЄҐ][а-яіїєґ’\']+)? [А-ЯІЇЄҐ][а-яіїєґ’\']+(?:-[А-ЯІЇЄҐ][а-яіїєґ’\']+)?)';
const HEAD = new RegExp('(?:очолює|очолював|керує|керівни\\S*|директор(?:ка)?|голова|посолка?|редактор(?:ка)?|президент(?:ка)?)(?: [а-яіїєґ’]+){0,4} ' + NAME + '|' + NAME + '(?: [а-яіїєґ’]+){0,2} (?:очолює|керує|голова|директор)', 'g');
const MADE = /(засну|заснов|створ(ил|ен)|запусти|запрацю|започатк|зявив|зявил|працюе (з|вид)|иснуе (з|вид)|виходит|видкри|веде историю)/;
const parts = org => [org, ...String(org).split(/[()\/]/)].map(x => norm(x).replace(/^го /, '')).filter(x => x.length > 1);
const out = {};
const put = (id, o) => { const e = out[id] = out[id] || { n: o.n }; for (const k of ['site', 'boss', 'founder', 'made', 'place', 'role', 'region', 'src']) if (o[k] && o[k].length) e[k] = [...new Set([...(e[k] || []), ...o[k]])]; if (o.text) e.text = [...new Set([...(e.text || []), ...o.text])]; if (o.map !== undefined) e.map = o.map; if (o.wl !== undefined) e.wl = o.wl; if (o.al && o.al.length) e.al = o.al; };
const facts = (txt, own) => { const S = sent(txt), f = { boss: [], made: [], founder: S.filter(x => /(засновни|заснував|заснували|створили|створив|запустили)/i.test(x)).flatMap(x => x.match(/засновни\S*|заснува\S*|створи(?:в|ли)|запустили/gi) || []).map(norm) }; for (const x of S) { for (const m of x.matchAll(HEAD)) { const n = m[1] || m[2]; if (n && !norm(own).includes(norm(n))) f.boss.push(n); } if (MADE.test(' ' + norm(x))) for (const y of x.match(/(?:19|20)\d\d/g) || []) f.made.push(y); } return f; };
for (const [n, rows] of REGDATA.people) { const cur = rows.filter(r => !r[6]), L = cur.length ? cur : rows; put('reg-p:' + n, { n, place: L.map(r => r[0]), role: L.map(r => r[2]), region: L.map(r => r[3]).filter(Boolean), text: flat(REG.person(n)), src: rows.map(r => r[4]).concat(srcU((REG.person(n) || {}).src)) }); }
for (const p of PEOPLE) if (p.person) { const w = WORK[p.id.slice(4)] || {}, r = out['reg-p:' + p.person.n]; put(p.id, { n: p.person.n, role: [p.person.r || ''], region: (String(p.person.r).match(/[А-ЯІЇЄҐ][а-яіїєґ’-]+ (?:область|області)/g) || []), place: r ? r.place : [], text: [p.person.r || '', ...flat(p), w.job, ...(w.more || [])].filter(Boolean), src: srcU([...(p.src || []), ...(w.src || [])]).concat(r ? r.src : []) }); if (r) put('reg-p:' + p.person.n, { n: p.person.n, text: out[p.id].text, src: out[p.id].src, role: out[p.id].role }); }
const HP = PEOPLE.filter(p => p.person && /^(голова|директорк?|виконавч\S* директор|головн\S* редактор|керівни\S* проєкту)/i.test(p.person.r || ''));
const heads = keys => [...REGDATA.people.filter(([, rows]) => rows.some(r => !r[6] && TOP.test(r[2]) && parts(r[0]).some(k => keys.includes(k)))).map(x => x[0]),
  ...HP.filter(p => { const r = ' ' + norm(p.person.r) + ' '; return keys.some(k => k.length > 3 && r.includes(' ' + k.split(' ').map(w => w.length > 4 ? w.slice(0, -2) : w.length > 3 ? w.slice(0, 3) : w)[0]) && k.split(' ').filter(w => w.length > 3).every(w => r.includes(' ' + w.slice(0, Math.max(3, w.length - 2))))); }).map(p => p.person.n)];
for (const o of REGDATA.orgs) { const T = flat(REG.org(o[0])), keys = [o[0], ...o[1]].map(x => norm(x)), f = facts(T, o[0]); put('reg-o:' + o[0], { n: o[0], al: o[1].filter(x => !/помилка/.test(x)), site: /^https?:/.test(o[3]) && (host(o[3]) !== 'imi.org.ua' || /^Інститут масової/.test(o[0])) ? [host(o[3])] : [], boss: [...heads(keys), ...f.boss], made: f.made, founder: f.founder, text: [...T, ...flat(REG.org(o[0], { rel: 1 })), o[2], o[4], o[5]].filter(Boolean).map(String), src: [o[3], ...srcU((REG.org(o[0]) || {}).src)] }); }
for (const z of ORGS) { const T = flat(z), f = facts(T, z.t); put(z.id, { n: z.t, boss: [...heads([norm(z.t)]), ...f.boss], made: f.made, founder: f.founder, text: T, src: srcU(z.src) }); }
MEDIA.forEach(([n, site, ...r], i) => { const T = r.flat(9).filter(x => typeof x === 'string'), f = facts(T, n); put('media:' + n, { n, site: [site], boss: n === 'Суспільне Новини' ? [] /* запис називає голову всього Суспільного, а не цієї служби */ : [...heads([norm(n)]), ...f.boss], made: f.made, founder: f.founder, text: T, src: [site], wl: REGDATA.wl.includes(n) }); });
for (const [id, n, t, s] of REGDATA.map) put('media:' + n, { n, boss: heads([norm(n)]), map: id, wl: REGDATA.wl.includes(n), text: [], src: [] });
const S = { 'Білий список': /^(wl-|reg-wl)/, 'Мапа рекомендованих медіа': /^(map-|reg-map)/, 'Барометр свободи слова': /^baro/, 'Медіабаза': /^base/, 'SLAPP': /^slapp/, 'джинса': /^dzh/ };
for (const [n, re] of Object.entries(S)) { const L = TOPICS.filter(t => re.test(t.id) && !t.chat), T = L.flatMap(flat); put('s:' + n, { n, text: T, src: srcU(L.flatMap(t => t.src || [])) }); }
for (const w of WORLD) { put(w.id, { n: w.t, text: flat(w), src: srcU(w.src) }); const o = REGDATA.orgs.find(o => norm(o[0]) === norm(w.t)); if (o) put('reg-o:' + o[0], { n: o[0], text: flat(w), src: srcU(w.src) }); }
{ const L = TOPICS.filter(t => /^(about|imi-|cont$|projects$|reg-fund|ppl-team|join)/.test(t.id) && !t.chat); put('s:ІМІ', { n: 'ІМІ', al: ['Інститут масової інформації'], text: L.flatMap(flat), src: ['https://imi.org.ua/', ...srcU(L.flatMap(t => t.src || []))], site: ['imi.org.ua'], boss: ['Оксана Романюк'], made: ['1995', '1996'], founder: ['заснували'] }); }
const PROJ = [['Білий список', /(^| )бил\S* списк?\S*( |$)/], ['Мапа рекомендованих медіа', /(^| )мап(а|и|у|ою|и рекомендован\S* медиа)( |$)/], ['Барометр свободи слова', /(^| )барометр\S*( |$)/], ['Медіабаза', /(^| )медиабаз\S*( |$)/], ['SLAPP', /(^| )(slapp|слапп?)( |$)/], ['джинса', /(^| )джинс(а|и|у|ою)( |$)/]];
/* згадки: назви інших сутностей, які запис справді містить. Лише вони допустимі у відповіді про цю сутність без окремого дозволу сценарію */
const N = [...new Set(Object.values(out).map(e => e.n))].filter(n => norm(n).length > 3 && (/\s/.test(n) || /[.A-ZА-ЯІЇЄҐ]/.test(n.slice(1)) || norm(n).length > 6)).map(n => [n, new RegExp('(^| )' + norm(n).split(' ').map(w => w.length > 3 ? w.slice(0, w.length > 6 ? -2 : -1) + '\\S{0,4}' : w).join(' ') + '( |$)')]);
for (const e of Object.values(out)) { const t = norm((e.text || []).join(' ')) + ' ' + norm([...(e.place || []), ...(e.role || [])].join(' ')); e.rel = [...N.filter(([n, re]) => n !== e.n && re.test(t)).map(x => x[0]), ...PROJ.filter(([n, re]) => n !== e.n && re.test(t)).map(x => x[0])].filter((n, i, L) => L.indexOf(n) === i); delete e.text; }
const s = '{\n' + Object.entries(out).map(([k, v]) => JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n}\n', F = at('tests/oracle-facts.json'), old = fs.existsSync(F) ? fs.readFileSync(F, 'utf8') : '';
if (process.argv.includes('--write')) { fs.writeFileSync(F, s); console.log('записано', Object.keys(out).length, 'сутностей'); } else { const A = new Set(old.split('\n').map(x => x.replace(/,$/, ''))), D = s.split('\n').filter(x => !A.has(x.replace(/,$/, ''))); console.log(D.length ? 'відрізняється рядків: ' + D.length + '\n' + D.slice(0, 40).join('\n') : 'без змін'); process.exitCode = D.length ? 1 : 0; }
