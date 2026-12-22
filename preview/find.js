/* Пошук матеріалів ІМІ: «знайди барометр за липень 2019», «білий список за друге півріччя 2024», «статті про Одесу за 2023 рік».
   Бот ставить кожному матеріалу мітки (bot/catalog.py): вид, рік, місяць, півріччя, область, автор.
   Тут із запитання дістаємо ті самі мітки, беремо їх перетин, а решту слів шукаємо в покажчику. */
const Finder = (() => {
  const { get, fold, stem, stems, terms, kin, shard, passages } = Archive.parts;
  const MN = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'], MG = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
  const KIND = [ // порядок важливий, перша збіжність перемагає; g форма для заголовка
    ['baroyear', /(пидсумк|ричн|итог|годов)\S* .{0,24}(барометр|свобод)|барометр.{0,24}(пидсумк|ричн|итог)/, 'Підсумки барометра', 'підсумків'],
    ['baro', /(^| )б[ао]р[оа]м[еи]т\S*|порушен\S* свобод\S* слова|нарушен\S* свобод\S* слова/, 'Барометр свободи слова', 'Барометра'],
    ['crimes', /(зведен\S* |отчет\S* )?(злочин|преступлен)\S* .{0,24}(рф|росии|росия|россии|россия|проти (медиа|журнал)|против (медиа|журнал|сми))|зведен\S* злочин/, 'Зведення злочинів росії проти медіа', 'зведень'],
    ['wl', /(^| )б(и|е)л\S* списк?\S*/, 'Білий список', 'Білого списку'],
    ['map', /(^| )(мап|карт)\S* .{0,16}(медиа|рекоменд|сми|редакц)|рекомендован\S* медиа/, 'Мапа рекомендованих медіа', 'новин Мапи'],
    ['method', /методолог/, 'Методології ІМІ', 'методологій'], ['slapp', /(^| )(slapp|слапп?)\S*/, 'Матеріали про SLAPP', 'матеріалів про SLAPP'],
    ['dzhynsa', /(^| )джинс\S*|замовн\S* матер/, 'Матеріали про джинсу', 'матеріалів про джинсу'], ['hender', /гендер|сексизм|феминитив/, 'Гендерні моніторинги', 'гендерних моніторингів'], ['fakes', /фейк|дезинформ/, 'Матеріали про дезінформацію', 'матеріалів про дезінформацію'],
    ['law', /(роз?яснен|разяснен)\S*( юрист)?|юридичн\S* (порад|матер|стат)/, 'Роз’яснення юристів', 'роз’яснень'], ['interview', /интервю/, 'Інтерв’ю', 'інтерв’ю'], ['book', /посибник|пособи|пидручник|книг\S* (ими|для)/, 'Посібники ІМІ', 'посібників'], ['announce', /(^| )анонс/, 'Анонси', 'анонсів'],
    ['blog', /(^| )(блог|колонк)\S*/, 'Блоги', 'блогів'], ['advice', /(^| )(порад|совет|рекомендаци)\S*/, 'Поради', 'порад'], ['study', /дослиджен|исследован|мониторинг|(^| )(звит|отчет)\S*/, 'Дослідження й моніторинги', 'досліджень'], ['news', /(^| )(новин|новост)\S*/, 'Новини', 'новин'],
  ];
  const TOP = new Set(['baroyear', 'baro', 'crimes', 'wl', 'map', 'method', 'book', 'announce']); // для них період або «знайди» досить без інших слів
  const STRONG = /(^| )(знаид|знаит|наид|наит|пошука|поищ|пошук|поиск|шукаю|ищу|отыщ|видшука|посилан|ссылк|линк|скин|скинут|кин(ь|и|)( |$)|пришли|надишли|видкрии|откро)\S*/, WEAK = /(^| )(даи|дати|покаж|потриб|нужн|треба|надо|хочу|де|где|маеш|маете)\S*/, NOUN = /^(\S+ ){0,2}(материал\S*|стат(тя|ти|тю|тею|теи|еи|я|ю|и)(?= |$)|публикац\S*|випуск\S*)/, ASKS = /^(а |и |ну )*(чи|як|яки\S*|яка|яке|якою|що|шо|чому|навищо|скилки|хто|коли|куди|какои|какая|какие|когда|кто|почему|зачем|сколько|что)( |$)/;
  const NOT = /(анкет|форм[ауи]|заявк|напиши|правил|скилки|сколько|поривн|сравн|чому|почему|навищо|зачем|як (потрап|подат|стат|працю|робит)|как (попаст|подат|стат|работ)|що таке|что такое|що це|хто так|кто так|бронежилет|шолом|каск|психолог|номер телефон|контакт|адрес)/;
  const FILL = new Set(fold('то те той тот как який которые котрі где де зі найди найти знайди знайти пошукай пошук поиск поищи шукаю ищу посилання ссылка ссылку ссылки лінк линк скинь скинути кинь пришли надішли відкрий открой дай дати покажи показати потрібен потрібна потрібні нужен нужна нужны треба надо хочу маєш є матеріал матеріали матеріалу материал материалы материалов статтю статті стаття статей статью статья статьи публікація публікації публикации публикацию текст архів архіві архив архиве випуск випуски выпуск номер барометр барометра барометри барометре місяць месяц місяця месяца рік року році год года году роки роках годах півріччя полугодие квартал квартале перше перший другий друге первое второе третій третий четвертий самий саме самое найновіший найсвіжіший новий нові новые новый свіжий свіжі свежий свежие останній останнього останню останні последний последнюю последние торік торішній минулий минулого прошлый прошлого цього этого сайт сайті сайте будь ласка пожалуйста мені мне автор автора авторка авторки написав написала напиши про по за від которий який якийсь какой який що яка щось также есть там где-то вийшов вышел опублікували свобода свободи слова порушення порушень дослідження досліджень моніторинг моніторинги моніторингу новина новини новин новости новость порада поради підсумки підсумків підсумок річний річні итоги итог блог блоги анонс анонси посібник посібники інтерв’ю звіт звіти отчет роз’яснення юристів юриста білий білого білому списку список списка белый белого мапа мапи мапу карта рекомендованих медіа').split(' '));
  const lev = (a, b) => { const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const q = d[j]; d[j] = Math.min(q + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } } return d[b.length]; };
  const typo = s => s.split(' ').map(w => w.length > 5 && w.length < 11 && !/^(барометр|параметр)/.test(w) && lev(w.slice(0, 8), 'барометр') < 3 ? 'барометр' : w).join(' ');
  const REG = { 'АР Крим': 'crimea', Вінниц: 'vinnytsia', Волин: 'volyn', Дніпропетр: 'dnipropetrovsk', Донец: 'donetsk', Житомир: 'zhytomyr', Закарпат: 'zakarpattia', Запоріз: 'zaporizhzhia', 'Івано': 'ivano-frankivsk', Київ: 'kyiv', Кіровоград: 'kirovohrad', Луган: 'luhansk', Львів: 'lviv', Миколаїв: 'mykolaiv', Одес: 'odesa', Полтав: 'poltava', Рівнен: 'rivne', Сум: 'sumy', Терноп: 'ternopil', Харків: 'kharkiv', Херсон: 'kherson', Хмельн: 'khmelnytskyi', Черкас: 'cherkasy', Чернівец: 'chernivtsi', Чернігів: 'chernihiv' };
  const slug = n => { const k = Object.keys(REG).find(k => n.startsWith(k) || n.includes(k)); return k && REG[k]; };
  const CITY = [['chernivtsi', /черн(и|о)в(ц|ец)|буковин/], ['chernihiv', /черниг(и|о)в/], ['odesa', /одес/], ['lviv', /льв(и|о)в/], ['kharkiv', /харк(и|о)в/], ['kherson', /херсон/], ['zaporizhzhia', /запор(и|о)ж/], ['mykolaiv', /(микола|никола)[ие]в/], ['dnipropetrovsk', /(^| )дн(и|е)пр/], ['poltava', /полтав/], ['sumy', /(^| )сум(и|ы|ах|ськ|ск|щин)/], ['rivne', /(^| )р(и|о)вн(е|о|ен|еш)/], ['volyn', /волин|луцьк|луцк/], ['ternopil', /терноп/], ['khmelnytskyi', /хмельн/], ['zhytomyr', /житом/], ['vinnytsia', /винни/], ['cherkasy', /черкас/], ['kirovohrad', /кропивниц|кировогр/], ['zakarpattia', /закарп|ужгород/], ['ivano-frankivsk', /франк(и|о)вс?ь?к/], ['donetsk', /донец|донеч|(^| )славянськ|краматорс/], ['luhansk', /луган/], ['crimea', /(^| )к(ри|ры)м/], ['kyiv', /(^| )ки(и|е)в/]];
  const NAME = Object.fromEntries('елена-олена алексей-олексій александр-олександр александра-олександра екатерина-катерина владимир-володимир николай-микола сергей-сергій ирина-ірина анна-ганна евгений-євген евгения-євгенія дмитрий-дмитро андрей-андрій юрий-юрій виталий-віталій анастасия-анастасія наталья-наталія светлана-світлана ольга-ольга михаил-михайло виктория-вікторія алена-альона'.split(' ').map(x => x.split('-').map(y => stem(fold(y)))));
  const TOWN = { chernivtsi: 'Чернівці', chernihiv: 'Чернігів', odesa: 'Одеса', lviv: 'Львів', kharkiv: 'Харків', kherson: 'Херсон', zaporizhzhia: 'Запоріжжя', mykolaiv: 'Миколаїв', dnipropetrovsk: 'Дніпро', poltava: 'Полтава', sumy: 'Суми', rivne: 'Рівне', volyn: 'Волинь', ternopil: 'Тернопіль', khmelnytskyi: 'Хмельницький', zhytomyr: 'Житомир', vinnytsia: 'Вінниця', cherkasy: 'Черкаси', kirovohrad: 'Кропивницький', zakarpattia: 'Закарпаття', 'ivano-frankivsk': 'Івано-Франківськ', donetsk: 'Донеччина', luhansk: 'Луганщина', crimea: 'Крим', kyiv: 'Київ' };
  const two = n => String(n).padStart(2, '0'), on = (n, a, b, c) => { const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : d > 1 && d < 5 && (h < 12 || h > 14) ? b : c; };

  /* з тексту в мітки. prev це розбір попереднього пошуку, щоб зрозуміти «а за серпень?» */
  function parse(text, prev) {
    const s = typo(fold(text)), now = new Date(), x = Engine.slots(text), p = { text, kind: null, y: null, m: 0, h: 0, q: 0, last: 0, region: null, rest: [] };
    const k = KIND.find(k => k[1].test(s)); if (k) p.kind = k[0];
    const ny = x.years.filter(y => y >= 1995 && y <= now.getFullYear() + 1); p.y = ny.length ? ny[ny.length - 1] : null; p.ys = ny; p.m = x.month;
    const num = /(?:^|[^\d.])(0?[1-9]|1[0-2])[.\/-]((?:19|20)\d\d)(?!\d)|(?:^|\D)((?:19|20)\d\d)-(0[1-9]|1[0-2])(?!\d)/.exec(text); if (num) { p.m = +(num[1] || num[4]); p.y = +(num[2] || num[3]); p.ys = [p.y]; }
    if (/(^| )(торик|торишн\S*|минул\S* рок\S*|минул\S* рик|прошл\S* год\S*)/.test(s)) p.y = p.y || now.getFullYear() - 1;
    if (/(цього року|цеи рик|этом году|етом году|этого года|етого года|поточн\S* рок)/.test(s)) p.y = p.y || now.getFullYear();
    if (/(минул\S* мисяц|прошл\S* месяц)/.test(s)) { const d = new Date(now.getFullYear(), now.getMonth() - 1); p.m = d.getMonth() + 1; p.y = d.getFullYear(); }
    const h = /(перш|перв|друг|втор|(?:^| )1|(?:^| )2)\S* (пивричч|пивроку|полугод)/.exec(s); if (h) p.h = /перш|перв|1/.test(h[1]) ? 1 : 2;
    const q = /(перш|перв|друг|втор|трет|четверт|(?:^| )[1-4])\S* квартал/.exec(s); if (q) p.q = /перш|перв|1/.test(q[1]) ? 1 : /друг|втор|2/.test(q[1]) ? 2 : /трет|3/.test(q[1]) ? 3 : 4;
    p.last = /(^| )(останн|наинов|наисвиж|свиж|последн|свеж|новии|новый|новыи|новеньк)\S*/.test(s) ? 1 : 0; p.region = x.region ? slug(x.region[0]) : null;
    /* «пришли с обыском», «вже скинула»: дія в минулому, а не прохання надіслати (етап 2t.2) */
    const s1 = (' ' + s + ' ').replace(/ (скину|кину|видкри|скидува|скидыва|надисла|надишл)(в|ла|ло|ли|л)(?= )/g, ' ').replace(/ пришли(?= (к|ко|с|со|из|за|в|во|на|до|от|без|домои|сюда|двое|трое|какие|каки\S*|неизвестн\S*|люди|мужчин\S*|полиц\S*|мент\S*|военн\S*|силовик\S*|и|а|ночю|вчера|сегодня|сеичас|утром) )/g, ' ').replace(/ (они|вони|люди|двое|трое|полици\S*|полицеиски\S*|мент\S*|военн\S*|силовик\S*|гост\S*|ответ\S*|писма|уже|сеичас|нам|мужчин\S*) пришли(?= )/g, ' ').trim();
    const strong = STRONG.test(s1) && !/^(чи|ли) (?!мож)/.test(s) && !(/посилан|ссылк|линк/.test(s) && !/^(посилан|ссылк|линк)|(^| )(даи|дати|скин|кин|пришли|надишли|потриб|нужн|треба|надо|хочу|де|где|е|есть|маеш|маете|знаид|наид|шука|ищу)\S* (\S+ ){0,2}(посилан|ссылк|линк)/.test(s)), noun = NOUN.test(s), weak = WEAK.test(s), time = !!(p.y || p.m || p.h || p.q); p.by = /(^| )(автор(ка|ки|а|у|ом)?|написа(в|ла|л|ли))( |$)/.test(s);
    const w = !p.region && CITY.find(c => c[1].test(s)); if (w) p.region = w[0];
    // слова, які лишилися: назви, міста, прізвища, теми
    p.rest = [...new Set(s.split(' ').filter(w => w && !FILL.has(w) && !/^\d+$/.test(w) && !(x.month && new RegExp('^(' + fold(MN[x.month - 1]).slice(0, 4) + '|янв|фев|мар|апр|ма[ия]|июн|июл|авг|сен|окт|ноя|дек|лип|черв)').test(w))))];
    if (k) p.rest = p.rest.filter(w => !k[1].test(' ' + w) && !(p.kind === 'crimes' && /^(злочин|преступ|росия|росии|россии|рф|проти|против|зведен)/.test(w)));
    p.rest = terms(p.rest.join(' ').replace(/росси(я|и|ю|ею|иск)/g, 'роси$1')); if (p.kind === 'news' && p.region && p.rest.length === 1) { p.word = [stem(fold(TOWN[p.region]))]; p.rest = []; } if (p.kind === 'method') { if (/(^| )мап/.test(s)) p.rest.push(stem('мапи')); if (/бил\S* спис/.test(s)) p.rest.push(stem('оцинки')); }
    if (p.kind === 'baro' && !p.m && /^а за \d+ рик$/.test(s)) return null;
    if (!time && !p.kind && !strong && !noun && prev) return null;
    // «а за серпень?», «а 2020?», «липень»: беремо вид і слова з попереднього пошуку
    if (prev && time && !p.kind && !p.rest.length && s.split(' ').length < 6) { const z = { ...prev, text, skip: 0, last: 0 }; if (p.y) { z.y = p.y; z.ys = p.ys; if (!p.m && !/(^| )(а|и) /.test(s + ' ')) z.m = 0; } if (p.m) { z.m = p.m; z.h = z.q = 0; } if (p.h) { z.h = p.h; z.m = z.q = 0; } if (p.q) { z.q = p.q; z.m = z.h = 0; } if (p.y && !p.m && !p.h && !p.q && prev.m && s.split(' ').length < 4) z.m = prev.m; return z; }
    if (p.m && !p.y) { const pub = new Date(now.getFullYear(), p.m, 1); p.y = pub <= now ? now.getFullYear() : now.getFullYear() - 1; p.ys = [p.y]; p.guess = 1; }
    if (/(анкет|форм[ауи]( |$)|заявк)/.test(s) || (NOT.test(s) || ASKS.test(s)) && !strong && !(p.kind === 'baro' && p.m)) return null;
    const ok = p.kind === 'baro' && (p.m || p.q || p.h || p.y && (strong || noun || weak || p.y < 2019) || p.last || strong)
      || p.kind && p.kind !== 'baro' && TOP.has(p.kind) && (strong || time || (p.last || noun) && !p.rest.length)
      || strong && (p.kind || p.rest.length) || noun && (time || p.rest.length) && (weak || /(^| )про /.test(s) || time) || p.kind && time && (p.rest.length || p.region || /^(law|study|news|blog|advice|interview|slapp|dzhynsa|hender|fakes)$/.test(p.kind)) || p.by && p.rest.length && (noun || strong || p.kind)
      || p.kind && noun && /(^| )про /.test(s) || /^(book|interview|method)$/.test(p.kind) && p.rest.some(w => w !== stem('досліджень')) || /^(dzhynsa|hender|fakes|slapp)$/.test(p.kind) && p.rest.length && KIND.find(k => k[0] === 'study')[1].test(s)
      || /^(\S+ ){0,2}(новин|новост)\S* (про|о) /.test(s) && p.rest.length || p.kind === 'news' && p.region && p.rest.length < 2 && s.split(' ').length < 6;
    // «статті Надії Кучер»: пошук лише тоді, коли таке ім’я справді є серед авторів
    const named = !ok && noun && p.rest.length === 2 && !p.kind && s.split(' ').length < 5;
    if (!ok && !named) return null; p.sure = strong || noun; p.need = named || p.by && !strong && !(noun && /(^| )про /.test(s)); return p;
  }

  const box = t => get('search/t/' + t + '.json').catch(() => []), meta = async ids => { const c = [...new Set(ids.map(i => i / 100 | 0))], D = Object.fromEntries(await Promise.all(c.map(async n => [n, await get('search/d/' + n + '.json')]))); return ids.map(i => { const m = D[i / 100 | 0][i % 100]; return m && { i, t: m[0], d: m[1], k: m[2], f: m[3], u: m[4], off: m[5], a: m[6], kinds: (m[7] || '').split(' ') }; }).filter(Boolean); };
  const near = (a, b) => a === b || a.length > 2 && a.slice(0, 3) === b.slice(0, 3) && Math.abs(a.length - b.length) < 3; // Надії й Надія
  const both = (a, b) => { const B = new Set(b); return a.filter(x => B.has(x)); };

  async function find(p) {
    const boxes = []; let who = null, many = 0;
    if (p.rest.length && (p.by || p.sure || p.kind)) { // прізвище автора чи авторки серед слів запиту
      const A = await get('search/authors.json').catch(() => ({})), full = Object.entries(A).map(([k, [n, c]]) => ({ k, n, c, w: stems(n) }));
      const rest = p.rest; p.rest = rest.map(w => NAME[w] && !full.some(a => a.w[0] === w && rest.includes(a.w[a.w.length - 1])) ? NAME[w] : w);
      const hit = full.filter(a => a.w.length > 1 && p.rest.includes(a.w[a.w.length - 1]) && (p.by || p.rest.some(w => near(w, a.w[0])) || p.rest.length === 1)).sort((a, b) => b.w.filter(w => p.rest.includes(w)).length - a.w.filter(w => p.rest.includes(w)).length || b.c - a.c)[0];
      if (hit && hit.c > 1) { who = hit; p.rest = p.rest.filter(w => !hit.w.includes(w) && !near(w, hit.w[0])); } else p.rest = rest;
    }
    if (p.kind) boxes.push(p.kind === 'baro' && !p.m && p.y ? [...await box('k-baro'), ...await box('k-baroyear')] : await box('k-' + p.kind));
    if (who) boxes.push(await box('a-' + who.k));
    if (p.y) boxes.push(p.m ? await box(`m${p.y}-${two(p.m)}`) : p.h ? [...await box(`h${p.y}-${p.h}`), ...(p.kind === 'wl' || p.kind === 'map' ? [] : (await Promise.all([1, 2, 3, 4, 5, 6].map(n => box(`m${p.y}-${two(n + (p.h - 1) * 6)}`)))).flat())] : p.q ? [...await box(`q${p.y}-${p.q}`), ...(await Promise.all([1, 2, 3].map(n => box(`m${p.y}-${two(n + (p.q - 1) * 3)}`)))).flat()] : p.ys.length > 1 ? (await Promise.all(p.ys.map(y => box('y' + y)))).flat() : await box('y' + p.y));
    let ids = boxes.length ? boxes.reduce(both) : null; if (ids) ids = [...new Set(ids)];
    const T = p.rest; let out;
    if (T.length) {
      const K = T.map(kin), F = [...new Set(K.flat().map(shard))], [{ total }, ...S] = await Promise.all([get('search/info.json'), ...F.map(n => get('search/w/' + n + '.json'))]), P = t => S[F.indexOf(shard(t))][t] || [], Q = new Map(), keep = ids && new Set(ids);
      const idf = K.map(g => Math.log(1 + total / (1 + g.reduce((a, t) => a + P(t).length / 2, 0)))), all = idf.reduce((a, b) => a + b, 0) || 1;
      K.forEach((g, n) => { const m = new Map(); g.forEach((t, j) => { const l = P(t); for (let i = 0; i < l.length; i += 2) m.set(l[i], Math.max(m.get(l[i]) || 0, l[i + 1] * (j ? .85 : 1))); }); m.forEach((v, i) => { if (keep && !keep.has(i)) return; const o = Q.get(i) || { s: 0, c: 0 }; o.s += idf[n] * Math.min(v, 110) / 20; o.c += idf[n]; Q.set(i, o); }); });
      const reg = p.region ? new Set(await box('r-' + p.region)) : null;
      const rank = [...Q].map(([i, o]) => ({ i, c: o.c / all, s: o.s * Math.pow(o.c / all, 2) * (reg && reg.has(i) ? 1.25 : 1) })).filter(x => x.c > (T.length > 2 ? .6 : .72)).sort((a, b) => b.s - a.s).slice(0, 60);
      const M = new Map((await meta(rank.map(x => x.i))).map(m => [m.i, m]));
      out = rank.filter(x => M.has(x.i)).map(x => { const m = M.get(x.i), h = new Set(stems(m.t)), it = K.reduce((a, g, n) => a + (g.some(t => h.has(t)) ? idf[n] : 0), 0) / all, old = (Date.now() - Date.parse(m.d || '2010-01-01')) / 3.156e10; return { ...m, it, s: x.s * (1 + 1.2 * it) * (m.f ? 1 : .85) * (p.y ? 1 : p.last ? .15 + Math.exp(-old / 1.2) : .6 + .4 * Math.exp(-old / 4)) }; }).sort((a, b) => b.s - a.s);
      const best = out[0] && out[0].s; out = out.filter(x => x.s > best * .3);
    } else if (ids) {
      // матеріалів тисячі, а номери йдуть не за датою: беремо місяці від найсвіжішого, доки не набереться досить
      if (ids.length > 400 && !p.y && !p.region) { many = ids.length; const all = ids, d = new Date(); let l = []; for (let k = 0; k < 24 && l.length < 60; k++) { const [y, m] = step(d.getFullYear(), d.getMonth() + 1, -k); l = l.concat(both(await box(`m${y}-${two(m)}`), all)); } if (l.length) ids = [...new Set(l)]; }
      out = await meta(ids.sort((a, b) => a - b).slice(-400)); if (p.region) { const reg = new Set(await box('r-' + p.region)), w = p.region; const a = out.filter(x => reg.has(x.i)); if (p.word) out = [...a, ...(await find({ ...p, rest: p.word, word: 0 })).out.filter(x => x.it)]; else if (a.length) out = a; }
      // спершу підсумки року, потім випуски за датою
      out.sort((a, b) => (p.kind === 'baro' && !p.m && p.y ? b.kinds.includes('baroyear') - a.kinds.includes('baroyear') : 0) || (b.d > a.d ? 1 : b.d < a.d ? -1 : 0)); if (p.m && p.kind === 'baro') out.sort((a, b) => /^Барометр/.test(b.t) - /^Барометр/.test(a.t));
    } else out = [];
    const seen = new Set(); out = out.filter(x => { const n = fold(x.t).replace(/ (оновлено|виправлено|доповнено)$/, '') + x.d; if (seen.has(n)) return false; seen.add(n); return true; });
    return { out, who, many };
  }

  // короткий опис: початок матеріалу й абзац з головною цифрою
  const some = (p, max) => { if (p.length <= max) return p; const s = p.split(/(?<=[.!?…”»])\s+(?=[А-ЯІЇЄҐA-Z«“0-9])/); let r = ''; for (const z of s) { if (r.length > 60 && r.length + z.length > max) break; r += (r ? ' ' : '') + z; } return r.length > max * 1.6 ? r.slice(0, max).replace(/\s+\S*$/, '') + '…' : r; };
  const MAIN = /(зафіксува|зафіксован|нарахува|сталося|становить|увійшли|ввійшли|потрапил|скоїла|вчинила)[^.]{0,90}\d|\d+ (випад|порушен|злочин|медіа|редакц)/i;
  const TOTAL = /\d+ (випадк\S*|порушен\S*)( \S+){0,3} (порушен\S* )?(свобод|прав)/i;
  async function about(x, n) {
    if (!x.f) return []; const ps = passages(await get(x.f).catch(() => ''), /^(dezinformatsiya|sotsmerezhi)$/.test(x.k)).map(z => z.p).filter(z => !/^(Такими|Такі|Про це) (є|свідчать)/.test(z) || z.length > 170); if (!ps.length) return [];
    const r = [some(ps[0], n > 1 ? 460 : 240)]; if (n > 1) { const tot = x.kinds.includes('baro') && !TOTAL.test(r[0]) && ps.slice(1, 16).find(z => TOTAL.test(z)), z = tot || !/\d+ (випад|порушен|злочин|медіа|редакц)/i.test(r[0]) && ps.slice(1, 9).find(z => MAIN.test(z)) || ps[1]; if (z) r.push(some(z, 420)); } return r;
  }

  const said = p => { const b = p.kind && KIND.find(k => k[0] === p.kind); return (b ? b[2] : 'Матеріали') + when(p); };
  const when = p => p.m ? ` за ${MN[p.m - 1]} ${p.y} року` : p.h && p.y ? ` за ${p.h === 1 ? 'перше' : 'друге'} півріччя ${p.y} року` : p.q && p.y ? ` за ${['перший', 'другий', 'третій', 'четвертий'][p.q - 1]} квартал ${p.y} року` : p.ys && p.ys.length > 1 ? ` за ${p.ys.join(' і ')} роки` : p.y ? ` за ${p.y} рік` : '';
  const any = a => a[Math.floor(Math.random() * a.length)], label = x => { const k = KIND.find(k => x.kinds.includes(k[0]) && k[0] !== 'news'); return { baro: 'Барометр', baroyear: 'Підсумки', crimes: 'Злочини росії', wl: 'Білий список', map: 'Мапа медіа', method: 'Методологія', law: 'Роз’яснення', slapp: 'SLAPP', dzhynsa: 'Джинса', hender: 'Гендер', fakes: 'Дезінформація', interview: 'Інтерв’ю', book: 'Посібник', announce: 'Анонс', blog: 'Блог', advice: 'Порада', study: 'Дослідження' }[k ? k[0] : ''] || (x.kinds.includes('baroyear') ? 'Підсумки' : x.u.startsWith('/news') ? 'Новина' : ''); };
  const tidy = t => t.replace(/\s+[—–-]\s+ІМІ$/, '').replace(/\s+\|\s+[А-ЯІЇЄҐ][\p{L}’'-]+ [А-ЯІЇЄҐ][\p{L}’'-]+(, .{3,60})?$/u, '');
  const card = (x, ps) => ({ found: { t: tidy(x.t), d: x.d, a: x.a, l: label(x), ps, u: /^http/.test(x.u) ? x.u : 'https://imi.org.ua' + x.u, ...(x.off ? { off: 1 } : {}) } });
  const step = (y, m, n) => { const d = new Date(y, m - 1 + n); return [d.getFullYear(), d.getMonth() + 1]; };

  function tips(p, out, more) {
    const t = []; if (more) t.push('Покажи ще');
    if (p.kind === 'baro' && p.m) { const now = new Date(); for (const n of [-1, 1]) { const [y, m] = step(p.y, p.m, n); if (new Date(y, m, 1) <= now) t.push(`Барометр за ${MN[m - 1]} ${y} року`); } t.push(`Знайди підсумки барометра за ${p.y} рік`); }
    else if (p.kind === 'baro' && p.y) t.push(`Знайди підсумки барометра за ${p.y - 1} рік`, 'Порівняй барометр за всі роки');
    else if (p.kind === 'baro') { const x = out[0] && /за (\S+) (\d{4})/.exec(out[0].t), m = x ? MN.indexOf(x[1]) : -1; if (m >= 0) { const [y, n] = step(+x[2], m + 1, -1); t.push(`Барометр за ${MN[n - 1]} ${y} року`); } t.push('Порівняй барометр за всі роки'); }
    else if (p.kind === 'baroyear') t.push(...(p.y ? [`Знайди підсумки барометра за ${p.y - 1} рік`] : []), 'Порівняй барометр за всі роки');
    else if (p.kind === 'wl') t.push('Хто зараз у Білому списку?', p.y ? `Знайди Білий список за ${p.y - 1} рік` : 'Які критерії Білого списку?');
    else if (p.kind === 'map') t.push('Що таке Мапа рекомендованих медіа?'); else if (p.kind === 'crimes') t.push('Скільки злочинів проти медіа скоїла росія?');
    return [...new Set(t)].slice(0, 3);
  }

  async function run(p) {
    const asked = [...p.rest]; let { out, who, many } = await find(p); if (p.need && !who) return null; if (!out.length && p.kind === 'baroyear' && p.y) { p = { ...p, kind: 'baro' }; ({ out, who, many } = await find(p)); } const skip = p.skip || 0, n = p.m && p.kind === 'baro' ? 1 : 4, base = { topic: 'find', title: '', len: 'm', none: 0, chat: 0, src: [], find: { ...p, rest: asked, skip: skip + n } };
    if (p.kind === 'baro' && !p.m && !p.y && !p.rest.length && !skip) out = out.slice(0, p.last || p.sure ? 1 : 4);
    if (!out.length) {
      // точного випуску немає: чесно кажемо й показуємо найближчі
      if (p.kind && TOP.has(p.kind) && p.y) {
        const all = (await meta(await box('k-' + p.kind))).filter(x => x.d).sort((a, b) => a.d < b.d ? -1 : 1), at = `${p.y}-${two(p.m || (p.h === 1 ? 7 : 12))}-28`, l = all.filter(x => x.d <= at).slice(-1), r = all.filter(x => x.d > at).slice(0, 2), near = [...l, ...r].slice(0, 2);
        if (near.length) return { ...base, find: undefined, blocks: [{ p: `${said(p)} в архіві не знайшов. ${all[0].d > at ? `Найдавніший випуск, який є на сайті ІМІ, датований ${day(all[0].d)}.` : 'Ось найближчі за датою випуски.'}`, lead: 1 }, ...await Promise.all(near.map(async x => card(x, await about(x, 1))))], next: p.kind === 'baro' ? ['Знайди останній барометр', 'Порівняй барометр за всі роки'] : tips({ ...p, y: 0 }, near) };
      }
      if (!p.sure) return null;
      return { ...base, find: undefined, blocks: [{ p: skip ? 'Це все, що знайшлося за цим запитом. Спробуйте інший рік або інші слова.' : any(['За цим запитом у матеріалах ІМІ нічого не знайшов. Спробуйте одне-два головні слова, рік або прізвище автора.', 'Такого матеріалу в архіві не бачу. Перевірте назву чи рік або напишіть тему простішими словами.']), lead: 1 }], next: ['Знайди останній барометр', 'Що нового в ІМІ?'] };
    }
    const part = out.slice(skip, skip + n); if (!part.length) return { ...base, find: undefined, blocks: [{ p: 'Це все, що знайшлося за цим запитом. Спробуйте інший рік або інші слова.', lead: 1 }], next: [] };
    base.find.skip = skip + part.length;
    const more = out.length > skip + n, cnt = Math.max(out.length, many || 0), f = part[0], exact = p.kind === 'baro' && p.m || part.length === 1;
    const lead = skip ? any(['Ось наступні.', 'Ідемо далі за списком.', 'Ще кілька матеріалів.']) : exact ? (p.kind === 'baro' && !p.rest.length && !when(p) ? `Найсвіжіший випуск. ${tidy(f.t)}.` : p.kind && !p.rest.length ? any([`Знайшов. ${said(p)}.`, `Ось, будь ласка. ${said(p)}.`, `Є такий матеріал. ${said(p)}.`]) : any(['Знайшов один матеріал.', 'Ось що знайшлося.']))
      : who && !p.rest.length ? `${who.n}, матеріали на сайті ІМІ${when(p)}. Усього ${cnt}${cnt === 400 ? ' або більше' : ''}, ось найновіші.`
      : p.rest.length && !who && Math.max(...out.slice(0, 8).map(x => x.it || 0)) < .34 ? 'У заголовках таких слів немає, але в текстах вони трапляються. Ось найближче.'
      : any([`${p.kind ? said(p) + '. Знайшов' : 'За вашим запитом' + when(p) + ' знайшов'} ${cnt > 59 ? 'понад ' + (cnt > 399 ? 400 : 60) : cnt} ${on(cnt > 59 ? 60 : cnt, 'матеріал', 'матеріали', 'матеріалів')}, спершу ${p.rest.length ? 'найближчі за змістом' : 'найновіші'}.`, `Знайшлося ${cnt > 59 ? 'понад ' + (cnt > 399 ? 400 : 60) : cnt} ${on(cnt > 59 ? 60 : cnt, 'матеріал', 'матеріали', 'матеріалів')}${when(p)}. Ось ${p.rest.length ? 'найближчі до запиту' : 'найсвіжіші'}.`]);
    const note = p.guess && exact ? ` Рік ви не назвали, тож узяв останній, ${p.y}-й.` : '';
    return { ...base, blocks: [{ p: lead + note, lead: 1 }, ...await Promise.all(part.map(async (x, i) => card(x, await about(x, exact || !i && !skip ? 2 : 1))))], next: tips(p, out, more) };
  }
  const day = d => { const [y, m, n] = d.split('-').map(Number); return `${n} ${MG[m - 1]} ${y} року`; };

  // відповідь або null, якщо це не пошук: тоді відповідає Engine
  async function reply(text, last) {
    if (!Archive.ready()) return null; const prev = last && last.find;
    try {
      if (prev && /^(покажи |дай |а )?(ще|іще|еще|далі|дальше|наступні|больше|більше)( (щось|матеріали|матеріалів|статті|статей|з архіву))?[.!?]*$/i.test(text.trim())) return await run(prev);
      const p = parse(text, prev); if (p) await get('search/t/k-baro.json'); // міток ще немає, відповість Engine
      return p ? await Promise.race([run(p), new Promise(r => setTimeout(() => r(null), 9000))]) : null;
    } catch { return null; }
  }
  return { reply, parse, run, find, about, tidy };
})();
