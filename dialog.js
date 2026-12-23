/* Стан діалогу (етап 2h.4). Одна структура, у якій окремо лежить те, про що говорить ЛЮДИНА, і те, що назвав у відповіді бот.
   Модуль не знає ні карток, ні текстів відповідей: рушій дає йому назви з каталогу, а він каже, про що ця репліка. Увесь стан це звичайний JSON у mem.dlg, тож переживає збереження чату.

   Стан
     subj    предмети людини за порядком першої згадки: { id, n, kind, g, known, t0, turn }. Невідома назва теж предмет: known: 0, id 'unknown:Назва'
     said    сутності, які назвав бот: { …, turn }. Предмета розмови вони не замінюють, але «він» чи «вона» може вказувати на них
     focus   id предметів останньої змістової репліки людини, у її порядку
     group   { ids, mode: 'compare' | 'both', turn }: множина, яку обговорюють разом. mode compare: ідеться про порівняння
     ask     питання, що стоїть на порядку денному: { k: атрибут, q: самостійний текст, turn }
     topic   { id, n, turn }: поняття чи тема останньої картки («Відмова в доступі»), коли власної назви предмета немає
     per     { ys: [роки в порядку розмови], m: місяць, q: запитання з роком, turn }: показник і періоди, про які йшлося
     turn    номер репліки

   Dialog.read(text, D) → розбір репліки { names, unknown, attr, ord, other, plural, pron, type, cmp, more, back, shift, years, now, rest, n }
     D: { ents, unknown, ref, phrase, facts, content, years, month, asking }. rest: слова, яких граматика продовжень не пояснює. Коли вони є, репліка самостійна.
   Dialog.plan(f, S) → рішення або null (репліка самостійна чи її вже добре розбирає рушій)
     { op: subject | set | compare | period | periods | unknown, ents, k, ys, q, why, kind }
   Dialog.note(S, f, p, X) → новий стан після відповіді. X: { ents: предмети за рушієм, said: сутності з відповіді, years, month, q, k, chat, miss }
   Dialog.query(S, f, p) → структурований запит для пошуку E5: { subjects, attribute, period, relation, text } */
const Dialog = (() => {
  const fresh = () => ({ subj: [], said: [], focus: [], group: null, ask: null, per: null, turn: 0 });
  const R = (...w) => new RegExp('(^| )(' + w.join('|') + ')(?= |$)');
  /* Словник класів слів трьома мовами (текст після Engine.fold). Це частини мови продовжень, а не готові фрази: новий порядок чи сполучення слів окремого правила не потребує */
  const L = {
    ord: [[R('перш(?:а|у|е|ии|ого|ои|ою|ому|им)', 'перв(?:ая|ую|ое|ии|ого|ои|ому|им)', 'first(?: one)?', 'former'), 0], [R('друг(?:а|у|е|ии|ого|ои|ою|ому|им)', 'втор(?:ая|ую|ое|ои|ого|ому|им)', 'second(?: one)?'), 1], [R('трет(?:я|ю|е|ии|ого|ои|ому|им|ья|ье)', 'third(?: one)?'), 2], [R('останн(?:я|ю|е|ии|ього|ого|ои|ому|им)', 'последн(?:яя|юю|ее|ии|его|еи|ему|им)', 'latter', 'last one'), -1]],
    other: R('инш(?:а|у|е|ии|ого|ои|ому|им|ою)', 'друг(?:ая|ую|ои|ого|ое|ому) из них', 'ин(?:ая|ую|ои|ое)', '(?:the )?other(?: one)?'),
    cmp: R('поривня\\S*', 'сравн\\S*', 'compar\\S*', 'versus', 'vs', 'ризниц\\S*', 'разниц\\S*', 'видминн\\S*', 'differ\\S*', 'р?изнят\\S*', 'ризнит\\S*', 'видризня\\S*', 'отлича\\S*', 'отличи\\S*'),
    size: [[R('обидв\\S*', 'обох', 'обое', 'оба', 'обе', 'обоих', 'обеих', 'both', '(?:ци|цих|ети|етих|these|those|the) (?:дви|два|двох|две|двух|two)'), 2], [R('(?:ци|цих|ети|етих|вси|всих|усих|все|всех|these|those|all|the) (?:три|трьох|трох|трех|three)', 'трьох', 'трех', 'троих', 'трое', 'all three'), 3], [R('чотир\\S*', 'четыр\\S*', 'all four'), 4]],
    another: R('ще одн\\S*', 'есче одн\\S*', 'еще одн\\S*', 'еще есть', 'друг(?:ую|ая|ои|ого|а|у|ии)', 'another', 'other', 'инш\\S*'),
    more: R('билш\\S*', 'бильш\\S*', 'болш\\S*', 'менш\\S*', 'гирш\\S*', 'хуж\\S*', 'краще', 'лучше', 'more', 'less', 'fewer', 'worse', 'better', 'higher', 'lower', 'зросл\\S*', 'виросл\\S*', 'впал\\S*', 'упал\\S*', 'up', 'down', 'changed?', 'зминил\\S*', 'изменил\\S*'),
    year: R('рок\\S*', 'рик', 'рики', 'рикив', 'год', 'года', 'году', 'годом', 'годах', 'годи', 'годов', 'лет', 'years?', 'перио?д\\S*', 'periods?'), prev: R('раниш\\S*', 'ранше', 'ранее', 'попередн\\S*', 'предид\\S*', 'предыдущ\\S*', 'перед', 'до', 'earlier', 'before', 'previous', 'prior', 'preceding'), next: R('пизниш\\S*', 'позже', 'позднее', 'наступн\\S*', 'следующ\\S*', 'через', 'писля', 'после', 'later', 'next', 'following', 'after'),
    now: R('зараз', 'сеичас', 'тепер', 'теперь', 'нини', 'сегодня', 'сьогодни', 'сегодни', 'now', 'today', 'currently', 'цього року', 'цого року', 'в этом году', 'в етом году', 'this year'), num: [[R('два', 'две', 'дви', 'two', 'пару'), 2], [R('три', 'three'), 3]],
    own: R('що таке', 'шо таке', 'хто таки\\S*', 'хто така', 'що за', 'что такое', 'кто таки\\S*', 'кто такая', 'кто такои', 'что за', 'what is', 'what are', 'who is', 'who are', 'розкаж\\S*', 'розповид\\S*', 'расскаж\\S*', 'tell me'),
    pred: R('(?:до|перед|before) (?:неи|нею|ним|нього|него|нее|неё|her|him)'),
    lead: R('директор\\S*', 'голова', 'головн\\S*', 'главн\\S*', 'редактор\\S*', 'главред\\S*', 'головред\\S*', 'керивни\\S*', 'руководител\\S*', 'heads?', 'director', 'chief', 'editor', 'boss', 'шеф'),
    back: R('повер\\S*', 'верн\\S*', 'вертаи\\S*', 'возвра\\S*', 'назад', 'back', 'return'),
    plural: R('вони', 'они', 'их', 'ихн\\S*', 'них', 'ними', 'им', 'обидв\\S*', 'обидва', 'обидви', 'обох', 'обое', 'оба', 'обе', 'обоих', 'обеих', 'they', 'them', 'their', 'both', 'these two', 'those two', 'ци два', 'ци дви', 'цих двох', 'етих двух', 'ети два', 'ети две', 'кожн\\S*', 'кажд\\S*', 'each'), between: R('миж ними', 'между ними', 'between them', 'з них', 'из них', 'of them', 'of the two', 'з двох', 'из двух') };
  const GLUE = new Set('from than якщо если if whether а и и ну та але но or and або чи или ли же ж то тоди тогда так ок ok добре хорошо дякую спасибо thanks thank you стосовно щодо про о об за на у в во з из с со до к от вид по для той тот те ту та ту the a an of to in on at for with about is are was were be been do does did has have had by there here so then now what who when where how which that this than it its lets let us s вони они це ето цеи ця ци це етот ета ети було була був били був бил била било буде есть е чим чем як как що шо что хто кто коли когда де где яка якии яке яки какая какои какое какие скилки сколко саме именно взагали вообще сама сам само самои самого теж тоже ще еще вже уже и миж между них ними из себе зараз сеичас тепер теперь please скажи мени мне будь ласка пожалуиста вийшло виходит получается tell me show give between один одна одне one ones часто often того тои наскилки насколко многи many much багато'.split(' '));
  const TYPE = { organization: ['organization', 'media'], media: ['media', 'organization'], person: ['person'], project: ['project', 'product', 'concept', 'organization'], idea: ['concept', 'project', 'product'] };
  const isP = e => e.kind === 'person', alike = (a, b) => isP(a) === isP(b);

  function read(s, D) { const f = { names: D.ents || [], unknown: D.unknown || [], n: s.split(' ').filter(Boolean).length }, r = D.ref || {};
    f.attr = D.attr || null; if (f.attr === 'role' && f.names.length && !f.names.some(isP) && L.lead.test(s)) f.attr = 'boss'; /* «хто директор ЦЕДЕМ» питає про керівника установи, а не про посаду */ /* «чим займається» про установу чи проєкт це діяльність, а не посада */ if (f.attr === 'role' && f.names.length && !f.names.some(isP)) f.attr = 'does'; f.facts = D.facts || []; f.type = r.type || null; f.pron = (r.pr || []).filter(g => g !== 'p'); f.how = r.how || null; f.cmp = L.cmp.test(s); f.more = L.more.test(s); f.back = L.back.test(s);
    const o = L.ord.find(([re]) => re.test(s)); f.ord = o ? o[1] : null; { const w = o && (o[0].exec(s) || [''])[0].trim(); f.ordG = !w || !/^(перш|перв|друг|втор|трет|останн|последн)/.test(w) ? null : /(а|у|ои|ою|я|ю|ая|ую|еи)$/.test(w) ? 'f' : /(ии|ого|ому|им|еи|ем|ему|его)$/.test(w) ? 'm' : null; } f.own = L.own.test(s); f.refIn = !!D.refIn; f.other = L.other.test(s) && !(o && o[1] === 1 && !L.between.test(s)); f.plural = L.plural.test(s) || L.between.test(s);
    f.years = D.years || []; f.month = D.month || 0; f.year = L.year.test(s); f.now = L.now.test(s); const k = (L.num.find(([re]) => re.test(s)) || [0, 1])[1];
    f.shift = !f.years.length && f.year && !f.plural && !(/(^| )(ци|цих|ети|етих|these|those|обидва|the) (два|дви|две|двох|двух|two|both|роки|рокив|года|years)( |$)/.test(s)) ? L.prev.test(s) ? -k : L.next.test(s) ? k : 0 : 0;
    /* слова, яких граматика не пояснює: власний зміст репліки */
    const seen = [L.cmp, L.more, L.back, L.year, L.prev, L.next, L.now, L.plural, L.between, L.other, ...L.ord.map(x => x[0]), ...L.num.map(x => x[0]), ...(D.seen || [])];
    f.rest = (D.content || []).filter(w => !GLUE.has(w) && !/^\d+$/.test(w) && !seen.some(re => re.test(w))); f.asking = !!D.asking; f.short = !!D.short; f.wait = !!D.wait; f.twins = D.twins || []; f.given = !!D.given; f.prev = L.pred.test(s); f.self = !!D.selfOrg; f.which = /(^| )(хто|кто|якии|яка|яке|котр\S*|котор\S*|какая|какои|какое|which|who)( \S+)? (з|из|of) (них|цих|етих|them|these|those|двох|двух|the)( |$)/.test(s); f.size = (L.size.find(([re]) => re.test(s)) || [0, 0])[1]; f.s = s; return f; }

  const by = (S, id) => S.subj.find(e => e.id === id) || S.said.find(e => e.id === id) || null, ents = (S, ids) => ids.map(id => by(S, id)).filter(Boolean);
  /* множина для «вони», «різниця», «перша»: спершу названа разом чи порівнювана, інакше два останні предмети людини одного класу */
  function groupOf(S, type, one) { const G = S.group && S.turn - S.group.turn < 6 ? ents(S, S.group.ids) : [], fit = X => type ? X.filter(e => (TYPE[type] || []).includes(e.kind)) : X, newer = S.group && S.subj.some(e => e.t0 > S.group.t0 && !S.group.ids.includes(e.id)); if (fit(G).length > 1 && !newer) return fit(G);
    const U = fit(S.subj).filter(e => S.turn - e.turn < 6).sort((a, b) => b.turn - a.turn || b.t0 - a.t0), top = U[0]; if (!top || top.turn < S.turn - 1 || one && top.pl) return []; /* «Що таке Медіабази? … Скільки їх?»: назва сама в множині, тож «їх» це вона */ const two = U.filter(e => alike(e, top)).slice(0, 2); return two.length === 2 ? two.sort((a, b) => a.t0 - b.t0 || S.subj.indexOf(a) - S.subj.indexOf(b)) : []; }
  /* порядок згадування: усередині множини, якщо її обговорюють, інакше серед усіх предметів людини */
  function nth(S, f) { const T = f.type, G = S.group && S.group.turn >= S.turn - 2 ? groupOf(S, T) : [], all = S.subj.filter(e => !T || (TYPE[T] || []).includes(e.kind)), X = G.length > 1 ? G : !T && S.focus.length ? all.filter(e => alike(e, by(S, S.focus[0]) || e)) : all; if (X.length < 2) return null; /* рід порядкового слова звужує людей: «до першого» після жінки й чоловіка це чоловік */ if (f.ordG && X.every(isP)) { const Z = X.filter(e => !e.g || e.g === 'x' || e.g === f.ordG); if (Z.length && Z.length < X.length) return Z[f.ord < 0 ? Z.length - 1 : f.ord] || (Z.length === 1 ? Z[0] : null); } return X[f.ord < 0 ? X.length - 1 : f.ord] || null; }
  const periods = S => S.per && S.turn - S.per.turn < 4 ? S.per : null;

  /* посаду питають про людину; про установу, медіа чи проєкт те саме слово означає діяльність */
  function plan(f, S) { const p = plan0(f, S); if (p && p.k === 'role' && p.ents && p.ents.length && !p.ents.some(isP)) p.k = 'does'; return p; }
  function plan0(f, S) { if (!S || f.n > 16) return null; const P = periods(S), closed = !f.rest.length, last = P && P.ys[P.ys.length - 1], focus = ents(S, S.focus), live = P && P.turn >= Math.max(0, ...focus.map(e => e.turn));
    /* тезка: «ні, я про іншу Ірину», «другая Катерина, которая в Николаеве» */
    if (f.twins.length === 1 && (f.given ? f.other || f.ord === 1 || L.another.test(f.s) : closed && f.other && !(S.group && S.group.turn >= S.turn - 1) && S.subj.filter(isP).length < 2)) return { op: 'subject', ents: f.twins, k: f.attr && f.attr !== 'role' ? f.attr : null, why: 'ordinal' };
    if (f.self && f.names.length === 1) return f.attr && /^(created|boss|does)$/.test(f.attr) ? { op: 'subject', ents: f.names, k: f.attr, why: 'known_entity' } : { op: 'self', ents: f.names, k: f.attr || f.facts[0] || null, why: 'known_entity' };
    /* «а до неї хто був?»: людина з розмови, хай названа й самим ботом, а питають про попередника */
    if (f.prev && !f.names.length && !f.unknown.length && f.n < 9) { const p = focus.length === 1 && isP(focus[0]) ? focus[0] : [...S.said].reverse().find(e => isP(e) && e.turn >= S.turn - 1); if (p) return { op: 'subject', ents: [p], k: 'prev', why: 'context' }; }
    /* порядкове слово чи «інша» всередині самостійного запитання: посилання замінюємо назвою, решту читає рушій */
    if (!closed && f.refIn && !f.names.length && !f.unknown.length && f.n < 17) { const e = f.ord !== null ? nth(S, f) : null; if (e) return e.known ? { op: 'rewrite', ents: [e], k: f.attr || f.facts[0] || null, why: 'ordinal' } : { op: 'unknown', ents: [e], k: f.attr, why: 'unknown_referent' }; }
    if (!closed) return null; const none = !f.names.length && !f.unknown.length;
    /* період: зсув відносно року розмови, повернення до «зараз», різниця двох років */
    if (none && live) {
      if (f.shift && !f.cmp && !f.more) return { op: 'period', ys: [last + f.shift], m: P.m, q: P.q, why: 'context' };
      if ((f.cmp || f.more) && !f.month && !f.pron.length && !f.type && !(f.plural && !f.year && S.group && S.group.turn >= P.turn)) { const Y = f.years.length === 2 ? f.years : f.years.length === 1 ? [last, f.years[0]] : f.shift ? [last, last + f.shift] : P.ys.slice(-2); const Z = Y.length === 1 ? [Y[0], Y[0] - 1] : Y; return Z[0] !== Z[1] ? { op: 'periods', ys: Z, q: P.q, why: 'context' } : null; }
      if (f.years.length === 1 && !f.month && !f.attr && !f.facts.length && f.years[0] !== last && !P.baro) return { op: 'period', ys: f.years, q: P.q, why: 'context' };
      if (f.now && !f.attr && !f.years.length && !f.pron.length && !f.type && !f.plural && !f.facts.length) return { op: 'period', ys: [], now: 1, q: P.q, why: 'context' }; }
    /* названо невідомий предмет: питають про нього, а не про попереднього знайомого */
    if (f.unknown.length === 1 && !f.names.length) return { op: 'unknown', ents: [f.unknown[0]], k: f.attr, why: 'unknown_entity' };
    /* дві цілі названо в самій репліці, просять порівняти */
    if (f.names.length === 2 && f.cmp && !f.attr && !f.facts.length && f.names.every(e => !e.sub && !isP(e))) return { op: 'compare', ents: f.names, facts: [], k: null, why: 'plural' };
    if (!none) { /* назва без власного запитання: запитання те саме, предмет новий */
      if (f.names.length === 1 && !f.attr && !f.facts.length && !f.cmp && !f.plural && f.ord === null && !f.own && S.ask && S.ask.turn >= S.turn - 1 && S.ask.k && !S.focus.includes(f.names[0].id)) { const e = f.names[0], prev = focus[0]; if (prev && (alike(prev, e) || !isP(e))) return { op: 'subject', ents: [e], k: S.ask.k, carry: 1, why: 'context' }; }
      if (f.names.length === 1 && (f.short || S.turn && f.names[0].kind === 'organization' && f.attr === 'boss') && f.attr && !f.facts.length && !f.cmp) return { op: 'subject', ents: [f.names[0]], k: f.attr, why: 'context' };
      return null; }
    const k = f.facts[0] || f.attr || null;
    /* порядкове слово чи «інша»: предмет із названих людиною */
    if (f.other && !f.plural) { const G = groupOf(S, f.type), F = S.focus.length === 1 ? S.focus[0] : null, X = G.filter(e => e.id !== F); if (G.length === 2 && F && X.length === 1) return { op: 'subject', ents: X, k: k || S.ask && S.ask.k || null, carry: k ? 0 : 1, why: 'ordinal' }; }
    if (f.ord !== null && !f.year) { const e = nth(S, f); if (e) return e.known ? { op: 'subject', ents: [e], k: k || (!f.back && S.ask && S.ask.turn >= S.turn - 1 ? S.ask.k : null), carry: k ? 0 : 1, why: 'ordinal' } : { op: 'unknown', ents: [e], k, why: 'unknown_referent' }; }
    /* множина: «вони», «між ними», або порівняльне запитання всередині порівняння */
    const cmpLive = S.group && S.group.mode === 'compare' && S.group.turn >= S.turn - 1;
    if (f.which && !f.cmp || f.size > 2 || f.shift && !f.plural) return null; if (f.plural || f.cmp && !f.pron.length && !f.type || cmpLive && f.facts.length && !f.pron.length && !f.type) { const G = groupOf(S, f.type, f.plural && !f.cmp && !f.size); if (G.length > 1) { if (f.cmp || cmpLive && !f.plural) return { op: 'compare', ents: G, facts: f.facts, k, why: 'plural' }; if (k) return { op: 'set', ents: G, k, facts: f.facts, why: 'plural' }; } }
    /* займенник чи нульовий підмет, а останній предмет людини невідомий */
    if (focus.length === 1 && !focus[0].known && (f.how && (f.pron.length || f.how !== 'here' || k))) { const u = focus[0], g = f.pron.filter(x => x === 'f' || x === 'm'), clash = g.length && isP(u) && u.g && !g.includes(u.g), ty = f.type && !(TYPE[f.type] || []).includes(u.kind) && u.kind !== 'any'; if (!clash && !ty) return { op: 'unknown', ents: [u], k, why: 'unknown_referent' }; }
    return null; }

  /* Стан після відповіді. Предметом стає те, що назвала людина або до чого вона відіслала; назване лише у відповіді йде в said */
  function note(S0, f, p, X) { const S = JSON.parse(JSON.stringify(S0 || fresh())); S.turn++; const t = S.turn; if (X.chat) { /* подяка чи балачка нитки не рвуть */ for (const e of S.subj) if (e.turn === t - 1) e.turn = t; for (const z of ['group', 'ask', 'per', 'topic']) if (S[z] && S[z].turn === t - 1) S[z].turn = t; return S; }
    const pl = e => { const w = (e.n || '').toLowerCase().split(' ')[0].replace(/[іїй]/g, 'и').replace(/є/g, 'е').replace(/[ь’']/g, ''); return !isP(e) && /[ая]$/.test(w) && w.length > 4 && !!f && new RegExp('(^| )' + w.slice(0, -1).replace(/[^\p{L}]/gu, '') + 'и( |$)').test(f.s) ? 1 : 0; }, put = (A, e) => { const z = A.find(q => q.id === e.id || q.n === e.n); if (z) { z.turn = t; z.pl = pl(e); if (e.known && !z.known) Object.assign(z, e, { turn: t, t0: z.t0 }); return z; } const o = { id: e.id, n: e.n, kind: e.kind, g: e.g || 'x', known: e.known === 0 ? 0 : 1, t0: t, turn: t, pl: pl(e) }; A.push(o); return o; };
    const own = [], add = e => { if (e && e.kind !== 'topic' && !own.some(z => z.id === e.id)) own.push(e); }; for (const e of [...(f ? f.names : []), ...(f ? f.unknown : [])]) add(e); if (p && p.ents) for (const e of p.ents) add(e); if (!own.length) for (const e of X.ents || []) add(e);
    const ids = own.map(e => put(S.subj, e).id); if (X.order && ids.length > 1) ids.sort((a, b) => X.order(by(S, a)) - X.order(by(S, b)));
    for (const e of X.said || []) if (!ids.includes(e.id) && e.kind !== 'topic') put(S.said, e);
    if (ids.length) S.focus = ids; else if (!X.keep) S.focus = [];
    if (ids.length > 1) { const same = S.group && S.group.ids.length === ids.length && S.group.ids.every(i => ids.includes(i)); S.group = { ids: same ? S.group.ids : ids, mode: p && p.op === 'compare' || f && f.cmp ? 'compare' : same ? S.group.mode : 'both', turn: t, t0: same ? S.group.t0 : t }; }
    else if (S.group && ids.length === 1 && S.group.ids.includes(ids[0])) S.group.turn = t; /* говорять про одного з пари: пара ще жива */
    const k = p && p.k || X.k || null; if (k) S.ask = { k, turn: t }; else if (ids.length && S.ask) S.ask = null;
    if (X.topic) S.topic = { ...X.topic, turn: t }; else if (S.topic && X.keep) S.topic.turn = t;
    if (X.per) { const Y = p && p.ys && p.ys.length ? p.ys : X.years || []; if (Y.length) { const old = S.per && S.per.turn >= t - 3 ? S.per.ys : []; S.per = { ys: [...old.filter(y => !Y.includes(y)), ...(p && p.op === 'periods' ? [...Y].reverse() : Y)].slice(-4), m: X.month || 0, q: X.q || S.per && S.per.q || '', baro: X.baro ? 1 : 0, turn: t }; } else if (S.per) S.per.turn = t; }
    if (S.subj.length > 24) S.subj = S.subj.slice(-24); if (S.said.length > 16) S.said = S.said.slice(-16); return S; }

  /* Структурований запит для E5: предмет, атрибут, період і тип продовження окремими полями, а text це їх стисла самостійна форма */
  function query(S, f, p, text, say) { const named = p && p.ents || f && f.names.length && f.names || f && f.unknown.length && f.unknown || [], ref = !!(p || f && (f.how || f.plural || f.ord !== null || f.other)), top = S.topic && S.turn - S.topic.turn < 3 ? S.topic : null, F = named.length ? named : ref ? ents(S, S.focus) : [], E = F.length ? F : top ? [{ id: 'topic:' + top.id, n: top.n, kind: 'concept', known: 1 }] : [];
    const k = p && p.k || f && (f.attr || f.facts[0]) || null, ys = p && p.ys || f && f.years.length && f.years || (named.length || !ref && !(f && f.year) ? [] : S.per && S.per.turn >= S.turn - 1 ? S.per.ys.slice(-1) : []);
    /* new: предмет названо в самій репліці або розмови ще не було; follow: репліка відсилає до попередньої; open: предмета не названо й відсилання немає, тож тема розмови лише підказка */
    const rel = p ? p.op : named.length || !E.length ? 'new' : ref ? 'follow' : 'open', fresh2 = E.filter(e => !F.length || !text.toLowerCase().includes(e.n.toLowerCase().slice(0, Math.max(4, e.n.length - 2))));
    return { subjects: E.map(e => ({ id: e.id, n: e.n, kind: e.kind, known: e.known === 0 ? 0 : 1 })), attribute: k, period: ys, relation: rel, say: k && say ? say(k) : '', text: rel === 'new' ? text : [fresh2.map(e => e.n).join(' і '), ys.length && !f.years.length ? ys.join(', ') + ' рік' : '', text].filter(Boolean).join('. ') }; }
  return { fresh, read, plan, note, query, groupOf, L };
})();
