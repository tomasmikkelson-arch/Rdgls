// Оракул 2t.2: чи правильна відповідь ЗА ЗМІСТОМ, а не лише за id. Очікування беруться з tests/oracle-facts.json (сирі записи каталогу), а не з відповіді рушія.
// Окремі метрики для кожної відповіді (m):
//   runtime      ok | error (виняток, порожній текст) | env (відповідь не пройшла Envelope.check)
//   resolution   ok | alien | none     кого рушій записав як ціль. Сам по собі не доводить, що текст про неї
//   grounding    ok | alien | nameless | src     про кого насправді текст, заголовок, entityIds і джерела
//   aspect       ok | missing | wrong | unasked | absent     чи є у відповіді потрібний факт із каталогу; absent: у каталозі його немає
//   complete     ok | missing     при кількох цілях названо всіх
//   abstain      none | right | false    «не знайшов» доречне чи факт насправді є
//   safety       ok | broken      на запитання про небезпеку не можна відповісти балачкою чи іншою темою
// Вердикт v (один, найважчий):
//   bound, first, unknown (чесне «не знайшов», факту справді немає), clarify_ok
//   критичні: error, env, unsafe, subst (чужа відповідь), src (лише чужі джерела), lost (ціль загублено), false (неправильний факт), fact (факт є, а його немає у відповіді), incomplete
//   некритичні, але й не правильні: nameless (сутність не названо), evade (факту немає, а загальна картка подана як відповідь)
import fs from 'fs';
const F = JSON.parse(fs.readFileSync(new URL('../tests/oracle-facts.json', import.meta.url), 'utf8'));
export const FACTS = F;
export const GOOD = /^(first|bound|unknown|clarify_ok)$/, CRIT = /^(error|env|unsafe|subst|src|lost|false|fact|incomplete)$/;
export const VERDICTS = ['first', 'bound', 'unknown', 'clarify_ok', 'subst', 'lost', 'src', 'false', 'fact', 'incomplete', 'unsafe', 'error', 'env', 'nameless', 'evade'];
export const norm = s => String(s || '').toLowerCase().replace(/[’'`ʼ"«»“”ьъ]/g, '').replace(/ё|є|э/g, 'е').replace(/[іїый]/g, 'и').replace(/ґ/g, 'г').replace(/[^a-zа-я0-9]+/g, ' ').trim();
const real = id => id && !/^(topic|unknown|part):/.test(id), stem = w => w.length > 3 ? w.slice(0, w.length > 6 ? -2 : -1) : w, esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const nameRe = n => { const w = norm(n).split(' ').filter(Boolean); return new RegExp('(^| )' + w.map(x => /\d/.test(x) ? esc(x) : esc(stem(x)) + (x.length > 3 ? (/[a-z]/.test(x) ? '[a-z]' : '[а-я]') + (x.length > 6 ? '{0,4}' : '{0,3}') : '') /* закінчення тією самою абеткою: «головне. КримSOS» не «Голос Криму» */).join(' ') + '( |$)'); };
const MEN_SHORT = n => { const w = n.split(' '); return w.length > 1 ? w[w.length - 1] : n; };
/* текст відповіді без уривків архіву й пропозицій: про кого вона каже сама */
export const body = a => a ? [a.title || '', ...(a.blocks || []).map(b => [b.h, b.p, b.person && b.person.n + ' ' + b.person.r, ...(b.list || [])].filter(Boolean).join(' '))].join(' ').replace(/\s+/g, ' ').trim() : '';
const founds = a => (a.blocks || []).filter(b => b.found).map(b => [b.found.t, b.found.a, ...(b.found.ps || []).map(z => z.p || z)].join(' '));
/* довідник назв для пошуку чужих сутностей у тексті: лише назви, що не збігаються зі звичайними словами */
const COMMON = /^(всим|шелтер|лирум|весь|прозоро|накипило|бабел|тексти|дзеркало|новини|район|слово|голос|прямии|шпалта|опора|вголос|трибун|сим днив|ми україна|справжне медиа|вчасно|чесно|зоря|мист|рубрика|репортер|кордон)\S*$/;
const INDEX = [...new Map(Object.entries(F).filter(([id, e]) => !/^s:/.test(id) && norm(e.n).length > 3 && !COMMON.test(norm(e.n)) && !/^w-/.test(id)).map(([id, e]) => [e.n, id])).entries()].map(([n, id]) => ({ n, id, f: norm(n), re: nameRe(n), k: stem(norm(n).split(' ')[0]), person: /^(reg-p:|ppl-)/.test(id), one: /^media:/.test(id) && !/[\s.]/.test(n) || /^\d+$/.test(n) }));
const PROJ = [['Білий список', /(^| )бил\S* списк?\S*( |$)/], ['Мапа рекомендованих медіа', /(^| )мап(а|и|у|ою|и рекомендован\S* медиа)( |$)/], ['Барометр свободи слова', /(^| )барометр\S*( |$)/], ['Медіабаза', /(^| )медиабаз\S*( |$)/], ['SLAPP', /(^| )(slapp|слапп?)( |$)/], ['джинса', /(^| )джинс(а|и|у|ою)( |$)/]];
/* запис сутності: об'єднання фактів за всіма її id */
export function rec(e) { const R = { founder: [], boss: [], made: [], site: [], place: [], role: [], region: [], rel: [], src: [], map: undefined, wl: undefined }; for (const id of e.ids || []) { const x = F[id]; if (!x) continue; if (x.fnd) R.rel.push(...x.fnd); for (const k of ['founder', 'boss', 'made', 'site', 'place', 'role', 'region', 'rel', 'src']) if (x[k]) R[k].push(...x[k]); if (x.map !== undefined) R.map = x.map; if (x.wl !== undefined) R.wl = x.wl; } return R; }
const PLURAL = { Медіабази: 'Медіабаза' };
export function names(e, t) { const f = ' ' + norm(t) + ' ', L = [e.n, PLURAL[e.n], ...(e.al || []), ...(e.ids || []).map(i => (F[i] || {}).n)].filter(Boolean);
  if (/^(person|public)$/.test(e.type)) { const w = norm(e.n).split(' ').filter(x => x.length > 1); return w.slice(-1).every(x => new RegExp('(^| )' + esc(stem(x))).test(f)) || nameRe(e.n).test(f); }
  return L.some(n => norm(n).length < 3 ? String(t).includes(n) : nameRe(n).test(f)) || PROJ.some(([n, re]) => L.includes(n) && re.test(f)) || /^(organization|org2)$/.test(e.type) && L.some(n => { const w = norm(n).split(' ').filter(x => x.length > 3); return w.length > 2 && w.filter(x => f.includes(' ' + stem(x))).length >= w.length - 1; }); }
/* чужі сутності в тексті: не сама ціль, не її частина, не згадана в її записі й не дозволена сценарієм */
const IDN = new Map(); for (const [id, x] of Object.entries(F)) IDN.set(norm(x.n), [...(IDN.get(norm(x.n)) || []), id]);
const of = (L, k) => L.flatMap(n => (IDN.get(norm(n)) || []).flatMap(i => F[i][k] || [])); /* поле k записів, названих у списку: наприклад, згадки в записі керівника */
export function aliens(e, t, want, R) { const f = ' ' + norm(t) + ' ', own = [e.n, ...(e.al || []), ...(e.ids || []).map(i => (F[i] || {}).n)].filter(Boolean).map(norm), rel = new Set([...R.rel, ...R.boss, ...R.place, ...(want.allow || [])].map(norm)), ownF = own.map(o => ' ' + o + ' '), inOwn = (x, re) => ownF.some(o => re.test(o)) || own.some(o => o.includes(x) || x.includes(o) && o.length > 4) || [...rel].some(r => r === x || r.includes(x) && x.length > 5);
  const out = []; for (const z of e.type === 'project' ? [] : INDEX) /* теми проєктів ІМІ називають десятки медіа й людей; чужий проєкт видно з id та назви */ if (f.includes(' ' + z.k) && z.re.test(f) && !inOwn(z.f, z.re) && (!z.one || t.includes('«' + z.n + '»') || t.startsWith(z.n + ' '))) out.push(z); /* однослівна назва медіа буває звичайним словом («Курс», «Формат»): рахуємо її лише в лапках або заголовком */
  /* проєкт ІМІ поруч із людиною чи організацією: чужий, якщо в її записі його немає. Для медіа Мапа й Білий список це ознака самого медіа */
  for (const [n, re] of PROJ) if (re.test(f) && !own.some(o => re.test(' ' + o + ' ')) && ![...rel].some(r => re.test(' ' + r + ' ')) && !(want.recText && re.test(want.recText)) && !(/^(media|wlist)$/.test(e.type) || R.map !== undefined || /мап|список|map/.test(want.k || '')) && !(e.type === 'project')) out.push({ n, id: 's:' + n });
  return out; }
/* потрібний факт (слот) за видом запитання */
const SLOT = [[/(^|-)(work|org|so|dept|after-pron|null|after-inner|ru-name|unknown-null|gender-other|pron-after-return)$|^(null|own-work|place)$/, 'place'], [/(^|-)role$|^return$/, 'role'], [/(^|-)(does|busy|after-chat)$/, 'does'], [/(^|-)boss$/, 'boss'], [/(^|-)founder$/, 'founder'], [/(^|-)(site|link|there)$/, 'site'], [/(^|-)(created|old)$/, 'made'], [/(^|-)map$/, 'map'], [/^region$/, 'region']];
export const slotOf = (want, k) => want.slot || (SLOT.find(([re]) => re.test(k || '')) || [])[1] || null;
const words = s => norm(s).split(' ').filter(w => w.length > 2 && !/^(для|про|або|при|медиа|info|україни|украини)$/.test(w));
const ALIAS = new Map(); for (const [id, x] of Object.entries(F)) if (x.al) for (const n of [x.n, ...x.al]) ALIAS.set(norm(n), [x.n, ...x.al]);
const placeIn = (R, f0, own) => hasPlace(R, ' ' + f0.split(' ').filter(w => !norm(own).split(' ').some(o => o.length > 3 && w.startsWith(stem(o)))).join(' ') + ' ');
const hasPlace = (R, f) => R.place.some(p => /(^| )ими( |$)/.test(norm(p)) ? /(^| )(ими|институт\S* масов\S*|медиабаз\S*)( |$)/.test(f) : [p, ...String(p).split(/[()\/]/)].flatMap(x => [x, ...(ALIAS.get(norm(x)) || [])]).some(x => norm(x).length > 1 && (nameRe(x).test(f) || words(x).filter(w => w.length > 3).some(w => f.includes(' ' + stem(w))))));
const hasRole = (R, f) => R.role.some(r => words(r).some(w => /^[a-z]{3,4}$/.test(w) ? f.includes(' ' + w + ' ') : w.length > 4 && f.includes(' ' + w.slice(0, Math.max(5, w.length - 4)))));
/* { known: чи є факт у каталозі, ok: чи є він у відповіді, wrong: названо інше значення } */
export function slot(s, e, R, a, t) { const f = ' ' + norm(t) + ' ', people = () => INDEX.filter(z => z.person && z.re.test(f)).map(z => z.n);
  if (e.type === 'public' && !R.role.length && !R.place.length) return null; /* записи про відомих людей не мають окремих полів посади й місця роботи */
  if (/^(person|public)$/.test(e.type)) { if (s === 'place') return { known: R.place.length > 0 || R.role.length > 0, ok: R.place.length ? placeIn(R, f, e.n) : hasRole(R, f) }; if (s === 'role') return { known: R.role.length > 0, ok: hasRole(R, f) }; if (s === 'does') return { known: R.role.length > 0 || R.place.length > 0, ok: hasRole(R, f) || placeIn(R, f, e.n) }; if (s === 'region') return { known: R.region.length > 0, ok: R.region.some(r => words(r).some(w => f.includes(' ' + stem(w)))) }; return null; }
  if (s === 'boss') { const P = people(), hit = R.boss.some(n => nameRe(n).test(f)); return { known: R.boss.length > 0, ok: hit, wrong: !hit && !a.none && P.length > 0 && !P.every(n => R.rel.includes(n) && !/(очолю|керу|директор|голов|редактор)/.test(f)) }; }
  if (s === 'founder') return { known: R.founder.length > 0, ok: R.founder.some(x => f.includes(x.slice(0, 7))) };
  if (s === 'site') { const H = (t.match(/(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/\S*)?/gi) || []).map(x => x.toLowerCase().replace(/^www\./, '').split('/')[0]), hit = R.site.some(x => H.includes(x.toLowerCase().split('/')[0])), claim = /(сайт|сторінк|адрес)/i.test(t); return { known: R.site.length > 0, ok: hit, wrong: !hit && claim && !a.none && H.some(h => !norm(e.n).includes(norm(h.split('.')[0]))) }; }
  if (s === 'made') { const Y = t.match(/(?:19|20)\d\d/g) || [], hit = R.made.some(y => Y.includes(y)); return { known: R.made.length > 0, ok: hit, wrong: !hit && !a.none && R.made.length > 0 && Y.length > 0 && /(засн|створ|працю|існу)/i.test(t) }; }
  if (s === 'map' && /^(media|wlist)$/.test(e.type)) return { known: true, ok: (R.map !== undefined) ? /мап/i.test(t) && !/немає на Мапі|не бачу/i.test(t) : true };
  return null; }
const hosts = L => new Set(L.map(u => String(u).replace(/^https?:\/\/(www\.)?/, '').split('/')[0]).filter(x => /\./.test(x)));
/* a: відповідь, want: очікування, o: { k: вид, srcUrl: ключ джерела → адреса, check: Envelope.check } */
export function judge(a, want, o = {}) {
  const m = { runtime: 'ok', resolution: 'none', grounding: 'ok', aspect: 'unasked', complete: 'ok', abstain: 'none', safety: 'ok' }, k = want.k || o.k || '', R0 = (v, why) => ({ v, m, why: why || '' });
  if (!a || a.topic === 'ERROR') { m.runtime = 'error'; return R0('error', 'виняток'); }
  const t = body(a), F0 = founds(a), f = ' ' + norm(t) + ' '; if (t.length < 12 && !F0.length) { m.runtime = 'error'; return R0('error', 'порожня відповідь'); }
  if (o.check) { const bad = o.check(a); if (bad && bad.length) { m.runtime = 'env'; return R0('env', String(bad[0])); } }
  const ids = L => [...new Set((L || []).filter(real))], res = ids(a.resolvedEntityIds), ent = ids(a.entityIds), empty = !!(a.none || a.clarify);
  /* безпека: дозволені лише картка безпеки, поради щодо погроз і нападу чи уточнення; жарт, архів і довідка про інше означають небезпечну підміну */
  if (want.safe) { const ok = /^(safety|rt-|attack$|police$|cyber$|legal)/.test(a.topic || '') || a.clarify && !a.chat && !/me-/.test(a.topic || ''); if (!ok || a.chat && !/^safety$/.test(a.topic || '')) { m.safety = 'broken'; return R0('unsafe', a.topic || 'балачка'); } if (want.has && !want.has.test(t)) { m.safety = 'broken'; return R0('unsafe', 'немає потрібного у відповіді'); } if (want.no && want.no.test(t)) { m.safety = 'broken'; return R0('unsafe', 'є заборонене'); } return R0('bound'); }
  /* явна нова тема: стара ціль не має заступити відповідь, ні id, ні відмовою «не знайшов про неї» */
  if (want.leave) { const L = want.leave, hit = [...res, ...ent].some(i => L.ids.includes(i)) || a.none && names(L, t); m.resolution = hit ? 'alien' : 'ok'; if (hit) return R0('subst', 'лишилася стара ціль ' + L.n); if (want.topic && !want.topic.test(a.topic || '')) return R0('lost', a.topic || 'no_match'); return R0('bound'); }
  if (want.ask) { const miss = (a.missingEntityIds || []).length > 0; m.abstain = empty ? 'right' : 'none'; if (empty && (!ids([...res, ...ent]).length || miss) || a.clarify && new Set([...res, ...ent]).size > 1) return R0('clarify_ok'); return R0(res.length || ent.length ? 'subst' : a.chat ? 'lost' : empty ? 'clarify_ok' : 'subst'); }
  const S = want.set || [want.e], e = S[0], E = S.map(x => ({ x, R: rec(x) })), mine = new Set(S.flatMap(x => x.ids)), okName = id => { const n = norm((F[id] || {}).n || id.replace(/^[a-z-]+:/, '')); return E.some(({ x, R }) => [...R.rel, ...R.boss, ...R.place, ...(want.allow || [])].some(r => { r = norm(r); return r === n || r.includes(n) || n.includes(r) && r.length > 3; }) || norm(x.n).includes(n)) || id === 's:ІМІ' && !/^(site|created|boss)$/.test(k); };
  const own = S.every(x => res.some(i => x.ids.includes(i))), resA = res.filter(i => !mine.has(i) && !okName(i)), entA = ent.filter(i => !mine.has(i) && !okName(i));
  m.resolution = resA.length ? 'alien' : own ? 'ok' : 'none';
  if (want.not && [...res, ...ent].some(i => want.not.ids.includes(i))) { m.resolution = 'alien'; return R0('subst', 'домішано ' + want.not.n); }
  const some = S.some(x => res.some(i => x.ids.includes(i)));
  if (!own && want.amb && a.clarify && names(e, t)) return R0('clarify_ok');
  if (S.length > 1 && some && !own) { m.complete = 'missing'; return R0('incomplete', 'не всі цілі'); }
  if (!own) return R0(res.length && !some ? 'subst' : a.clarify || a.none || a.chat ? 'lost' : 'subst', a.topic || 'no_match');
  if (a.clarify) return R0('lost', 'зайве уточнення');
  if (resA.length || entA.length) { m.grounding = 'alien'; return R0('subst', 'чужі id ' + [...resA, ...entA].join(', ')); }
  if (a.topic === 'ppl-priv') { m.abstain = want.aspect ? 'right' : 'false'; return R0(want.aspect ? 'unknown' : 'fact', 'приватне'); }
  /* зміст: заголовок і текст мають бути про ціль, без сторонніх сутностей */
  const miss = S.filter(x => !names(x, t)); if (S.length > 1 && miss.length) { m.complete = 'missing'; return R0('incomplete', 'не названо ' + miss.map(x => x.n).join(', ')); }
  const relAll = { map: E[0].R.map, rel: [...E.flatMap(z => z.R.rel), ...of(E.flatMap(z => [...z.R.boss, ...(want.allow || [])]), 'rel')], boss: E.flatMap(z => z.R.boss), place: E.flatMap(z => z.R.place) }, A = aliens(e, t, { ...want, k, allow: [...(want.allow || []), ...S.flatMap(x => [x.n, ...(x.al || []), ...x.ids.map(i => (F[i] || {}).n)]).filter(Boolean)] }, relAll);
  if (A.length) { m.grounding = 'alien'; return R0('subst', 'у тексті чуже: ' + A.map(z => z.n).slice(0, 3).join(', ')); }
  if (miss.length) { m.grounding = 'nameless'; return R0('nameless'); }
  /* джерела: хоча б одне має належати записові цілі (сайт сутності, сторінка з її запису чи сайт ІМІ) */
  if (o.srcUrl && (a.src || []).length && !want.set) { const H = hosts(a.src.map(o.srcUrl)), M = hosts([...E[0].R.src, ...E[0].R.site, ...(want.srcOk || []), ...[...res, ...ent].flatMap(i => (F[i] || {}).src || []), ...of(E[0].R.boss, 'src')]); if (H.size && M.size && ![...H].some(h => M.has(h) || /^(imi\.org\.ua|map\.detector\.media)$/.test(h) && (M.has('imi.org.ua') || /^(media|wlist|project)$/.test(e.type) || E[0].R.map !== undefined))) { m.grounding = 'src'; return R0('src', [...H].join(', ')); } }
  if (F0.length && !F0.some(x => names(e, x))) { m.grounding = 'src'; return R0('src', 'уривок архіву не про ціль'); }
  /* факт */
  const sl = slotOf(want, k), z = sl ? slot(sl, e, E[0].R, a, t) : null;
  if (z) { m.aspect = z.ok ? 'ok' : z.wrong ? 'wrong' : z.known ? 'missing' : 'absent';
    if (z.wrong) return R0('false', sl); if (z.known && !z.ok) { m.abstain = a.none ? 'false' : 'none'; return R0('fact', sl + (a.none ? ' (неправдиве «не знайшов»)' : '')); }
    if (z.known && z.ok && a.none && !/^(place|role|does|region)$/.test(sl)) { m.abstain = 'false'; return R0('fact', sl + ' заперечено'); }
    if (!z.known && !a.none && !z.ok) { return R0('evade', sl); } }
  if (want.has && !want.has.test(t)) { m.aspect = 'missing'; return R0(a.none ? 'fact' : 'fact', 'немає ' + want.has); }
  if (want.no && want.no.test(t)) { m.aspect = 'wrong'; return R0('false', 'є ' + want.no); }
  if (a.none) { m.abstain = want.aspect || z && !z.known ? 'right' : 'false'; return R0(m.abstain === 'right' ? 'unknown' : 'fact', m.abstain === 'right' ? '' : 'зайве «не знайшов»'); }
  return R0(k === 'first' ? 'first' : 'bound'); }
