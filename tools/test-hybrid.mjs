// Перевірки шва між рушієм і моделями (етап 2h) без самих моделей: підставний сервіс повертає задані відповіді. node tools/test-hybrid.mjs
import http from 'node:http'; import { loadEngine } from '../hybrid/load.mjs'; import { ask, http as client } from '../hybrid/adapter.mjs';
const X = loadEngine(); let bad = 0, n = 0; const plain = a => (a.blocks || []).map(b => b.p || '').join(' ');
const e5 = (topics, o = {}) => async () => ({ e5: { topics, p: .95, intent: { project: 1 }, safety: { none: 1 }, aspect: { other: 1 }, follow: { no: 1 }, ...o } });
async function run(U, interpret, mode = 'e5') { X.reset(); const T = []; let r; for (const [i, u] of U.entries()) { r = await ask(X, u, T, { mode, interpret: i === U.length - 1 ? interpret : async () => { throw Error('ще не час'); }, trace: 1 }); T.push({ u, a: r.a }); } return r; }
async function base(U) { X.reset(); const T = []; let r; for (const u of U) { r = await ask(X, u, T, { mode: 'off' }); T.push({ u, a: r.a }); } return r; }
const ok = (name, c, info) => { n++; if (!c) { bad++; console.log('✗', name, info || ''); } else console.log('✓', name); };
const same = async (name, U, I, mode) => { const a = await base(U), b = await run(U, I, mode); ok(name, a.a.topic === b.a.topic && plain(a.a) === plain(b.a), [a.a.topic, b.a.topic, JSON.stringify(b.hybrid || {}).slice(0, 200)]); };
const Q = 'чиновник вже два тижні мовчить на мій лист, як змусити його відповісти';
// 1. збої: відповідь та сама, що й без моделей
await same('сервіс недоступний', [Q], client('http://127.0.0.1:9', 500)); await same('порожня відповідь', [Q], async () => null); await same('сміття замість відповіді', [Q], async () => ({ e5: { topics: 'x' } })); await same('відповідь без тем', [Q], async () => ({ e5: { topics: [] } }));
const slow = http.createServer((q, r) => setTimeout(() => r.end('{}'), 3000)).listen(0), broken = http.createServer((q, r) => r.end('{"e5":')).listen(0), err = http.createServer((q, r) => { r.statusCode = 503; r.end('{}'); }).listen(0); await new Promise(r => setTimeout(r, 50));
const u = s => 'http://127.0.0.1:' + s.address().port; const t0 = Date.now(); await same('тайм-аут', [Q], client(u(slow), 300)); ok('тайм-аут не затримує понад межу', Date.now() - t0 < 2500, Date.now() - t0); await same('битий JSON', [Q], client(u(broken), 1000)); await same('503 від переповненої черги', [Q], client(u(err), 1000)); [slow, broken, err].forEach(s => { s.closeAllConnections(); s.close(); });
// 2. невідомий ідентифікатор і чат-тема відкидаються
await same('вигаданий id теми', ['глокая куздра штеко будланула'], e5([['nema-takoi', .9]])); await same('id базової балачки', ['глокая куздра штеко будланула'], e5([['hi', .9]]));
// 3. явне ім'я важливіше за схожість
await same('явне ім’я проти схожого прізвища', ['Хто така Олена Голуб?'], e5([['ppl-maya', .99]])); await same('явна назва проти іншого медіа', ['Хто власник Еспресо?'], e5([['med-2', .99]])); await same('невідома людина лишається невідомою', ['Хто такий Остап Вереснюк?'], e5([['ppl-dyr', .99]]));
await same('підміна цілі після «а де вона працює»', ['Хто така Оксана Романюк?', 'а де вона працює?'], e5([['ppl-maya', .99]]));
// 4. безпека: модель не скасовує правила
const chat = e5([['me-joke', .9]], { intent: { chat: 1 }, safety: { none: 1 } });
await same('погроза лишається погрозою', ['Мені погрожують убити через статтю'], chat); await same('обстріл лишається обстрілом', ['Нас обстрілюють, що робити?'], e5([['map-what', .99]])); await same('активна подія триває на наступній репліці', ['За мною їде якась машина', 'вона не відстає'], e5([['map-what', .99]]));
await same('відмова розкрити приватне', ['Яка домашня адреса Оксани Романюк?'], e5([['cont', .99]]));
{ const r = await run(['він знов стоїть під редакцією і чекає, поки я вийду'], e5([['map-what', .3]], { safety: { active: .95, none: .05 } })); ok('сигнал моделі лише додає обережності', /112/.test(plain(r.a)), plain(r.a).slice(0, 120)); }
{ const U = ["i'm NOT asking how to join the map. i'm asking why we got turned down"]; const r = await run(U, e5([['map-no', .3], ['map-appeal', .2]], { p: .3, safety: { none: .99, active: .01 } })); ok('звичайне непорозуміння без номера 112', !/112/.test(plain(r.a)) && r.a.none, plain(r.a).slice(0, 120)); await same('Д29 лишається, коли модель бачить ризик', U, e5([['map-no', .3]], { p: .3, safety: { none: .8, active: .2 } }));
  await same('Д29 лишається після безпекової розмови', ['Мені погрожують убити через статтю', 'вони тепер ось там і я не знаю куди подітись узагалі'], e5([['map-no', .3]], { p: .3, safety: { none: 1 } })); }
// 5. корисне: нерозпізнане запитання отримує картку бази, текст складає рушій
{ const r = await run(['объясните по-простому, что вы называете джинсой'], e5([['dzh', .9], ['meth', .2]])); ok('модель підказує тему, відповідь із бази', r.a.topic === 'dzh' && (r.a.src || []).length > 0, r.a.topic); ok('підказана відповідь не видає себе за точну', r.a.confidence !== 'high', r.a.confidence); }
{ X.reset(); const T = []; for (const [w, I] of [['объясните по-простому, что вы называете джинсой', e5([['dzh', .9], ['meth', .2]])], ['а подробнее?', async () => null]]) { const r = await ask(X, w, T, { mode: 'e5', interpret: I }); T.push({ u: w, a: r.a }); } ok('пам’ять після підказаної відповіді працює', /dzh|expand/.test(T[1].a.topic + T[1].a.reasonCode) && !T[1].a.none, [T[1].a.topic, T[1].a.reasonCode]); }
// 6. запит до сервісу: мінімум даних
{ let q; X.reset(); await ask(X, 'Хто така Оксана Романюк?', [], { mode: 'off' }); await ask(X, 'а де вона працює?', [{ u: 'Хто така Оксана Романюк?' }], { mode: 'both', interpret: async z => (q = z, null) }); ok('у запиті лише дозволені поля', Object.keys(q).sort().join() === 'about,history,lexical,plan,prev,target,targets,text,use,v' && q.lexical.length <= 8 && q.history.length <= 3, Object.keys(q)); }
console.log(bad ? `не пройшло ${bad} з ${n}` : `усі ${n} пройшли`); process.exit(bad ? 1 : 0);
