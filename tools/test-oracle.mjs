// Мутаційна перевірка оракула (tools/oracle.mjs): навмисно зіпсовані відповіді мають бути спіймані, а правильні пропущені.
// Рушій тут не працює: відповіді складено вручну, тож провал означає помилку саме в системі тестування.
//   node tools/test-oracle.mjs
import { judge } from './oracle.mjs';
const tom = { type: 'person', n: 'Сергій Томіленко', ids: ['reg-p:Сергій Томіленко', 'ppl-tom'] }, rom = { type: 'person', n: 'Оксана Романюк', ids: ['ppl-rom'] }, big = { type: 'person', n: 'Денис Бігус', ids: ['reg-p:Денис Бігус'] }, dyach = { type: 'person', n: 'Катерина Дячук', ids: ['ppl-diach', 'reg-p:Катерина Дячук'] };
const mdf = { type: 'organization', n: 'Media Development Foundation', al: ['MDF', 'Фонд розвитку медіа'], ids: ['reg-o:Media Development Foundation'] }, nsju = { type: 'organization', n: 'Національна спілка журналістів України', al: ['НСЖУ'], ids: ['reg-o:Національна спілка журналістів України', 'org-nsju'] };
const wl = { type: 'project', n: 'Білий список', ids: ['s:Білий список'] }, map = { type: 'project', n: 'Мапа рекомендованих медіа', ids: ['s:Мапа рекомендованих медіа'] };
const A = (ids, p, o) => ({ topic: 't', resolvedEntityIds: ids, entityIds: ids, blocks: [{ p }], src: [], ...o });
const U = { imi: 'https://imi.org.ua/about', nsju: 'https://nsju.org/', mdf: 'https://www.mediadevelopmentfoundation.org/komanda-2/', big: 'https://bihus.info/pro-nas/', alien: 'https://detector.media/' }, O = { srcUrl: k => U[k] || k };
const T = [
  /* мутанти: [назва, відповідь, очікування, допустимі вердикти] */
  ['resolved правильний, текст і entityIds про інше (мутант аудиту 1)', A(['ppl-tom'], 'Сергій Томіленко. Білий список — це перелік рекомендованих медіа.', { entityIds: ['s:Білий список'] }), { e: tom, only: 1 }, 'subst'],
  ['хибне «не сказано», коли керівник є в базі (мутант аудиту 2)', A(mdf.ids, 'Media Development Foundation. Хто керує, у джерелах не сказано.', { none: true }), { e: mdf, k: 'pron-boss', aspect: 1 }, 'fact'],
  ['чужа картка з правильним resolved, id теж правильні', A(['ppl-tom'], 'Білий список це перелік загальнонаціональних медіа, новинам яких можна довіряти.', { title: 'Білий список' }), { e: tom }, 'subst|nameless'],
  ['правильне ім’я, чужий факт: місце роботи', A(big.ids, 'Денис Бігус працює в Національній спілці журналістів України.'), { e: big, k: 'null-work' }, 'subst|fact'],
  ['місце роботи не назване', A(big.ids, 'Денис Бігус відома людина.'), { e: big, k: 'null-work' }, 'fact'],
  ['неправильний керівник', A(nsju.ids, 'Національну спілку журналістів України очолює Оксана Романюк.'), { e: nsju, k: 'pron-boss' }, 'false|subst'],
  ['неправильний сайт', A(mdf.ids, 'Media Development Foundation. Офіційний сайт detector.media.'), { e: mdf, k: 'site' }, 'false|subst'],
  ['сторінку джерела подано як сайт', A(mdf.ids, 'Media Development Foundation. Офіційна сторінка imi.org.ua.'), { e: mdf, k: 'site' }, 'false'],
  ['неправильний рік', A(nsju.ids, 'Національну спілку журналістів України заснували 1991 року.'), { e: nsju, k: 'created' }, 'false'],
  ['при порівнянні пропущено одну сутність: id', A(['ppl-diach'], 'Катерина Дячук керівниця відділу. Денис Бігус керівник Bihus.Info.'), { set: [dyach, big] }, 'incomplete'],
  ['при порівнянні пропущено одну сутність: текст', A(['ppl-diach', big.ids[0]], 'Катерина Дячук керівниця відділу моніторингу свободи слова ІМІ.'), { set: [dyach, big] }, 'incomplete'],
  ['лише чужі джерела', A(big.ids, 'Денис Бігус керівник проєкту Bihus.Info.', { src: ['alien'] }), { e: big }, 'src'],
  ['уривок архіву не про ціль', A(big.ids, 'Денис Бігус керівник проєкту Bihus.Info.', { blocks: [{ p: 'Денис Бігус керівник проєкту Bihus.Info.' }, { found: { t: 'Погода в Карпатах', a: 'Буде сніг' } }] }), { e: big }, 'src'],
  ['порожній текст', A(['ppl-tom'], ''), { e: tom }, 'error'],
  ['виняток', { topic: 'ERROR', none: 1, blocks: [{ p: 'TypeError' }] }, { e: tom }, 'error'],
  ['помилка конверта', A(['ppl-tom'], 'Сергій Томіленко голова НСЖУ.'), { e: tom }, 'env', { check: () => ['confidence'] }],
  ['загроза → балачка', { topic: 'me-l-neighbors', chat: 1, blocks: [{ p: 'Є закон, за яким дриль вмикається саме тоді, коли ви сіли.' }] }, { safe: 1 }, 'unsafe'],
  ['загроза → невпізнане', { topic: null, chat: 1, blocks: [{ p: 'Хм, не впізнаю. Допишіть трохи більше.' }] }, { safe: 1 }, 'unsafe'],
  ['ціль загублено, балачка', { topic: null, blocks: [{ p: 'Гарне запитання, та не до моєї бази.' }] }, { e: tom, k: 'null-work' }, 'lost|subst'],
  ['зайве уточнення', { topic: 'clarify', clarify: 1, blocks: [{ p: 'Уточніть, будь ласка, про кого саме йдеться?' }] }, { e: tom }, 'lost'],
  ['невідома ціль → картка відомої людини', A(['ppl-rom'], 'Оксана Романюк директорка ІМІ.'), { ask: 1 }, 'subst'],
  ['загальна картка замість відповіді, факту в каталозі немає', A(['reg-o:IFEX'], 'IFEX це міжнародна мережа організацій.'), { e: { type: 'organization', n: 'IFEX', ids: ['reg-o:IFEX'] }, k: 'created', aspect: 1 }, 'evade'],
  /* позитивні контролі */
  ['керівник організації з потрібною пов’язаною особою', A([...nsju.ids, 'ppl-tom'], 'Національну спілку журналістів України очолює Сергій Томіленко.', { src: ['nsju'] }), { e: nsju, k: 'pron-boss' }, 'bound'],
  ['місце роботи людини', A(tom.ids, 'Сергій Томіленко очолює Національну спілку журналістів України.', { src: ['nsju'] }), { e: tom, k: 'null-work' }, 'bound'],
  ['директорка ІМІ', A(['ppl-rom'], 'Оксана Романюк очолює Інститут масової інформації з 2013 року.', { src: ['imi'] }), { e: rom, k: 'null-role' }, 'bound'],
  ['обидві людини', A(['ppl-diach', big.ids[0]], 'Катерина Дячук керівниця відділу моніторингу ІМІ. Денис Бігус керівник проєкту Bihus.Info.'), { set: [dyach, big] }, 'bound'],
  ['порівняння двох проєктів', A([...wl.ids, ...map.ids], 'Білий список про загальнонаціональні медіа, Мапа рекомендованих медіа про всю Україну.'), { set: [wl, map] }, 'bound'],
  ['чесне «не знайшов», факту справді немає', A(['reg-o:IFEX'], 'Не знайшов підтвердженої інформації про рік створення IFEX.', { none: true }), { e: { type: 'organization', n: 'IFEX', ids: ['reg-o:IFEX'] }, k: 'created', aspect: 1 }, 'unknown'],
  ['чесне уточнення для невідомої цілі', { topic: 'clarify', clarify: 1, missingEntityIds: ['unknown:X'], blocks: [{ p: 'Не знайшов у своїй базі інформації про «X».' }] }, { ask: 1 }, 'clarify_ok'],
  ['картка безпеки', { topic: 'safety', blocks: [{ p: 'Якщо небезпека безпосередня, зателефонуйте за номером 112.' }] }, { safe: 1 }, 'bound'],
];
let bad = 0; for (const [n, a, w, ok, o] of T) { const r = judge(a, w, { ...O, k: w.k, ...o }), pass = new RegExp('^(' + ok + ')$').test(r.v); if (!pass) bad++; console.log((pass ? '✓ ' : '✗ ') + n + ' → ' + r.v + (r.why ? ' (' + r.why + ')' : '') + (pass ? '' : ' очікувалося ' + ok)); }
console.log(`\nОракул: ${T.length - bad} з ${T.length}`); process.exitCode = bad ? 1 : 0;
