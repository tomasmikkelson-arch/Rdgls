/* Пошук по архіву статей ІМІ без мовної моделі.
   Бот (bot/search_index.py) наперед записує, у яких статтях є кожне слово. Тут ми беремо слова із запитання,
   знаходимо найближчі статті, відкриваємо їхні MD-файли й дістаємо абзаци, які відповідають найкраще.
   Текст абзаців не змінюємо, під кожним стоїть посилання на оригінал.
   Правила fold, stem і shard такі самі, як у search_index.py, змінювати треба в обох місцях. */
const Archive = (() => {
  const SHARDS = 512, ENDS = /(?:ами|ями|ого|ому|ими|ови|ах|ях|ам|ям|ом|ем|им|их|ою|ею|ии|ов|ев|ив|ие|ые|ая|яя|ое|ои|еи|иш|еш|ет|ит|ют|ут|ат|ят|тся|ся|а|я|и|е|о|у|ю)$/;
  const ALT = { киив: 'киев', лвив: 'лвов', харкив: 'харков', черниги: 'чернигов', черниг: 'чернигов', миколаи: 'миколаев', микола: 'миколаев', николае: 'миколаев', никола: 'миколаев' };
  const fold = s => s.toLowerCase().replace(/[’'`ʼ"«»“”ьъ]/g, '').replace(/[ёєэ]/g, 'е').replace(/[іїйы]/g, 'и').replace(/ґ/g, 'г').replace(/[^a-zа-я0-9]+/g, ' ').trim();
  const stem = w => { if (/^\d/.test(w)) return w.length > 1 && w.length < 7 ? w : ''; if (w.length < 3) return ''; if (ALT[w]) return ALT[w]; let t = w.replace(ENDS, ''); if (t.length < 3) t = w.slice(0, 4); t = t.slice(0, 7); return ALT[t] || t; };
  const shard = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619) >>> 0; return h % SHARDS; };
  const stems = s => fold(s).split(' ').filter(Boolean).map(stem).filter(Boolean);

  // службові слова запитання і російські слова, яким у статтях відповідають інші
  const STOP = new Set(fold('як які який яка яке що шо чи хто кто где де коли когда чому почему скільки сколько чим кому кого про для або или та и це это цей ця той така такий такое є есть був була було були быть бути буде мені мне мене меня нам нас вам вас ваш наш мій моя моє свій він вона вони они його её їх ти ты ви вы ми мы на з із зі від від по за до при над під через после після перед якщо если щоб чтобы коли також тоже ще еще вже уже дуже очень можна можно треба надо нужно потрібно можеш можешь хочу хочеш знаєш знаешь знати знать розкажи расскажи розповідай скажи покажи поясни объясни напиши дай знайди найди пошукай шукаю будь ласка пожалуйста приклад приклади пример примеры таке такое означає значит робити делать зробити сделать трапилось сталося случилось відомо известно писали писал писало пише пишуть пишут писати писать стаття статті статью статьи матеріал матеріали материал материалы новина новини новость новости імі ими інститут масової інформації взяти взять отримати получить існує бувають буває працює работает потрібні потрібна останні последние зараз сейчас який якого якої всі все весь багато много україні украине україна украина').split(' '));
  const RU = [['преступлен', 'злочин'], ['угроз', 'погроз'], ['угрож', 'погрож'], ['нападен', 'напад'], ['обыск', 'обшук'], ['обиск', 'обшук'], ['запрет', 'заборон'], ['запрещ', 'заборон'], ['убит', 'вбит'], ['убийств', 'вбивств'], ['погиб', 'загиб'], ['пленн', 'полонен'], ['плен', 'полон'], ['избил', 'побил'], ['избит', 'побит'], ['женщин', 'жинк'], ['мужчин', 'чоловик'], ['иск', 'позов'], ['увол', 'звилн'], ['слежк', 'стежен'], ['давлен', 'тиск'], ['школн', 'шкилн'], ['ребен', 'дитин'], ['дети', 'дити'], ['детеи', 'дитеи'], ['сайт', 'саит'], ['выбор', 'вибор'], ['власт', 'влад'], ['местн', 'мисцев'], ['доступ', 'доступ'], ['отказ', 'видмов'], ['врем', 'час'], ['ошиб', 'помилк'], ['источник', 'джерел'], ['издан', 'видан'], ['газет', 'газет'], ['опрос', 'опитуван'], ['исследован', 'дослиджен'], ['совет', 'порад'], ['искусствен', 'штучн'], ['интеллект', 'интелект'], ['скрыт', 'прихован'], ['заказн', 'замовн'], ['нарушен', 'порушен'], ['прекра', 'припин'], ['стрел', 'стриля'], ['обстрел', 'обстрил'], ['взлом', 'злам'], ['хакер', 'хакер']];
  const tr = w => { for (const [a, b] of RU) if (w.startsWith(a)) return b + w.slice(a.length); return w; };
  const ONE = { ши: 'штучн', аи: 'штучн', ai: 'штучн', нс: 'надзвич', впо: 'переселенц', рф: 'росиян' }; // скорочення
  const terms = q => [...new Set(fold(q).split(' ').filter(w => w && !STOP.has(w)).map(w => stem(ONE[w] || tr(w))).filter(Boolean))].slice(0, 10);
  // слова, які в статтях заміняють одне одне
  const SAME = 'штраф оштрафували оштрафувати оштрафований|загибель загинув загинула загинули загиблий загиблих вбитий вбили вбила вбивство|полон полонений полонених|побили побиття побитий|напад напали нападник|знімати зйомка знімання|джинса замовний замовні замовність|погрози погрожували погрожував погроза|переселенці переселенців переміщені переміщених|звільнення звільнили звільнений|затримали затримання затриманий|обшук обшуки обшукали|стеження стежили|вигорання виснаження|вибори виборчий виборча|самогубство суїцид|діти дітей дитина неповнолітні|жінки жінок експертки|росіяни росія російська рф'.split('|').map(g => [...new Set(g.split(' ').flatMap(stems))]);
  const kin = t => [t, ...SAME.filter(g => g.includes(t)).flat().filter(x => x !== t)];

  // де лежить архів, вказано в <meta name="redagalus-archive">
  const meta = typeof document !== 'undefined' && document.querySelector('meta[name="redagalus-archive"]');
  let root = meta ? meta.content.replace(/[^/]*$/, '') : '', load = p => fetch(root + p).then(r => { if (!r.ok) throw Error(r.status); return /\.json$/.test(p) ? r.json() : r.text(); });
  const memo = new Map(), get = p => { if (!memo.has(p)) memo.set(p, load(p).catch(e => { memo.delete(p); throw e; })); return memo.get(p); };

  /* Цитати пропаганди зі статей про дезінформацію не можна показувати окремо від пояснення,
     тому з таких матеріалів беремо тільки початок, а абзаци з цими словами пропускаємо всюди. */
  const PROP = /(хунт|київськ\S* режим|киевск\S* режим|нацист|неонаци|укронац|укрофаш|денацифік|спецоперац|[«“" ]сво[»”" .,]|лднр|народн\S* республік|русофоб|київських бойовик|бандерівц)/i, TOLD = /^(dezinformatsiya|sotsmerezhi)$/;
  const JUNK = /^(ілюстрація|фото|скрін|скриншот|колаж|зображення|інфографіка|графіка|відео|джерело|читайте|також читайте|нагада|раніше |довідка|матеріал(и)? (підготов|створен)|публікаці|підтрима|долуча|підпис|авторк?а? |юрист(ка)? імі|моніторинг (здійсн|провод)|проєкт (реаліз|здійсн)|цей (матеріал|проєкт)|англійська версія|telegram|сам текст|ці(єї)? публікаці)/i;
  // абзац починається зі слова, яке без попереднього незрозуміле
  const LOOSE = /^(Так|Тож|Тому|Отже|Але|Проте|Водночас|Також|Він|Вона|Вони|Це|Цей|Ця|Ці|Таким|Такі|Таке|Така|Крім того|Однак|Натомість|Йдеться|Далі|Втім|При цьому|Про це|За його|За її|Ще |Інш)/;
  const tidy = s => s.replace(/!?\[([^\]]*)\]\((?:[^()]|\([^)]*\))*\)/g, '$1').replace(/\*+|__/g, '').replace(/\s+/g, ' ').trim();

  function passages(md, told) {
    const body = md.replace(/^---[\s\S]*?\n---\n/, '').replace(/\nДжерело \[[\s\S]*$/, '').split(/\n{2,}/), out = []; let head = '';
    for (const raw of body) {
      if (/^\s*# /.test(raw)) continue; if (/^#+ /.test(raw)) { head = tidy(raw.replace(/^#+ /, '')); continue; }
      if (/^\|/.test(raw)) continue; const list = /^(-|\d+\.) /.test(raw);
      if (list) { if (/^- \[[^\]]+\]\([^)]*\)$/.test(raw.split('\n')[0])) continue; raw.split('\n').forEach(l => { const p = tidy(l.replace(/^(-|\d+\.) /, '')); if (p.length > 110) out.push({ p, head }); }); continue; }
      const p = tidy(raw.replace(/^> /gm, '')); if (p.length < 70 || JUNK.test(p) || /:$/.test(p) && p.length < 160) continue;
      if (told && out.length > 1) break; out.push({ p, head, at: out.length });
    }
    return out.filter(x => !PROP.test(x.p));
  }
  // довгий абзац скорочуємо цілими реченнями навколо найкращого місця
  function cut(p, has, max = 620) {
    if (p.length <= max) return p; const s = p.split(/(?<=[.!?…»”])\s+(?=[А-ЯІЇЄҐA-Z«“0-9–])/); if (s.length < 2) return p.length <= max * 1.5 ? p : '';
    const v = s.map(x => has(x)); let i = v.indexOf(Math.max(...v)), j = i, len = s[i].length;
    while (true) { const n = j + 1 < s.length && len + s[j + 1].length < max ? 1 : 0, b = !n && i && len + s[i - 1].length < max ? 1 : 0; if (n) len += s[++j].length + 1; else if (b) len += s[--i].length + 1; else break; }
    const r = s.slice(i, j + 1).join(' '); return r.length <= max * 1.5 ? r : '';
  }
  const alike = (a, b) => { const A = new Set(stems(a)), B = new Set(stems(b)); let n = 0; A.forEach(x => B.has(x) && n++); return n / (Math.min(A.size, B.size) || 1); };
  const age = d => (Date.now() - Date.parse(d || '2015-01-01')) / 3.156e10;

  /* q запитання, skip адреси вже показаних статей, max скільки знайти, near текст готової відповіді, щоб не повторювати її */
  async function search(q, { skip = [], max = 3, near = '', strict = .62, sure = 0 } = {}) {
    const T = terms(q); if (!T.length) return [];
    const K = T.map(kin), files0 = [...new Set(K.flat().map(shard))], [{ total }, ...parts] = await Promise.all([get('search/info.json'), ...files0.map(n => get('search/w/' + n + '.json'))]), P = t => parts[files0.indexOf(shard(t))][t] || [];
    const post = K.map(g => { if (g.length < 2) return P(g[0]); const m = new Map(); g.forEach((t, n) => { const p = P(t); for (let i = 0; i < p.length; i += 2) m.set(p[i], Math.max(m.get(p[i]) || 0, p[i + 1] * (n ? .85 : 1))); }); return [...m].flat(); }), idf = post.map(p => Math.log(1 + (total - p.length / 2 + .5) / (p.length / 2 + .5))), all = idf.reduce((a, b) => a + b, 0), S = new Map();
    if (T.length === 1 && idf[0] < 1.6) return []; // одне надто загальне слово нічого не каже
    post.forEach((p, k) => { for (let i = 0; i < p.length; i += 2) { const o = S.get(p[i]) || { s: 0, c: 0 }; o.s += idf[k] * p[i + 1] / 20; o.c += idf[k]; S.set(p[i], o); } });
    const rank = [...S].map(([i, o]) => ({ i, c: o.c / all, s: o.s * Math.pow(o.c / all, 1.5) })).filter(x => x.c >= strict).sort((a, b) => b.s - a.s).slice(0, 40); if (!rank.length) return [];
    const ch = [...new Set(rank.map(x => x.i / 100 | 0))], D = Object.fromEntries(await Promise.all(ch.map(async c => [c, await get('search/d/' + c + '.json')])));
    const years = (q.match(/\b(19|20)\d\d\b/g) || []);
    const best = rank.map(x => { const m = D[x.i / 100 | 0][x.i % 100]; return m && { ...x, t: m[0], d: m[1], k: m[2], f: m[3], u: m[4], off: m[5] }; }).filter(x => x && x.f && !x.off && !skip.includes(x.u) && x.k !== 'pro-imi');
    best.forEach(x => { x.s *= years.length ? years.some(y => x.d.startsWith(y) || x.t.includes(y)) ? 1.3 : .5 : .5 + .5 * Math.exp(-age(x.d) / (x.k === 'pravo' ? 2.5 : 4)); });
    best.sort((a, b) => b.s - a.s); const top = best.slice(0, max + 3), files = await Promise.all(top.map(x => get(x.f).catch(() => '')));
    const num = /(скільки|сколько|цифр|статистик|кількіст|відсот|процент|штраф|сум[аиу]|кошту|стоит|розмір)/i.test(q), sum = /(штраф|сум[аиу]|кошту|стоит|зарплат|збитк)/i.test(q), cov = h => K.reduce((a, g, i) => a + (g.some(t => h.has(t)) ? idf[i] : 0), 0) / all, found = [];
    top.forEach((x, n) => {
      const title = new Set(stems(x.t)), has = s => cov(new Set(stems(s))), inTitle = cov(title); let win = null;
      for (const z of passages(files[n], TOLD.test(x.k))) {
        const h = has(z.p), hh = z.head ? has(z.head) : 0, v = h + .3 * hh + .25 * inTitle + (z.at === 0 ? .12 : z.at === 1 ? .05 : 0) + (num && /\d/.test(z.p) ? .15 : 0) + (sum && /\d[\d\s,]*(тис|млн|млрд|грн|гривень|неоподатк|%)/.test(z.p) ? .45 : 0) - (/^[“«"]|^(Питання|Запитання)\b/.test(z.p) ? .35 : LOOSE.test(z.p) ? .12 : 0);
        if (h < (inTitle > .6 ? .2 : .45)) continue; if (!win || v > win.v) win = { v, h, ...z };
      }
      if (!win || sure && win.h < .85 && inTitle < .5) return; const p = cut(win.p, has); if (!p || p.length < 70) return;
      found.push({ t: x.t, d: x.d, k: x.k, u: /^http/.test(x.u) ? x.u : 'https://imi.org.ua' + x.u, id: x.u, p, h: win.h, it: inTitle, v: win.v * (.6 + .4 * x.s / top[0].s) });
    });
    found.sort((a, b) => b.v - a.v); const out = [];
    for (const z of found) { if (out.length >= max || z.v < found[0].v * .62) break; if (near && alike(z.p, near) > .6 || out.some(o => alike(o.p, z.p) > .6)) continue; out.push(z); }
    if (sure && out.length === 1 && T.length < 4 && out[0].it < .3) out.length = 0; // випадковий збіг слів
    out.cov = s => cov(new Set(stems(s))); return out;
  }

  const ASK = { slapp: 'Що таке SLAPP?', pravo: 'Як зв’язатися з юристами ІМІ?', barometr: 'Що таке Барометр свободи слова?', vypadky: 'Що написати в заяві до поліції?', 'zlochyny-rf': 'Скільки злочинів проти медіа скоїла росія?', dezinformatsiya: 'Як відрізнити фейк від правди?', dzhynsa: 'Що таке джинса?', hender: 'Що таке мова ворожнечі?', mapa: 'Що таке Мапа рекомендованих медіа?', 'bilyj-spysok': 'Що таке Білий список?', standarty: 'Які стандарти журналістики перевіряє ІМІ?', etyka: 'Які стандарти журналістики перевіряє ІМІ?', bezpeka: 'Де взяти бронежилет для журналіста?', shi: 'Як використовувати ШІ в редакції?', dostup: 'Як зв’язатися з юристами ІМІ?', mediabazy: 'Де є Медіабази?' };
  const LEAD = ['Готової відповіді на це в мене немає, тож я пошукав в архіві ІМІ. Ось що там написано.', 'Про це писали на сайті ІМІ. Наводжу уривки зі статей, повний текст відкривається за посиланням.', 'Пошукав у статтях ІМІ й знайшов таке.', 'Окремої відповіді я не готував, але в матеріалах ІМІ про це є. Найближче до вашого запитання ось що.'], MORE = ['Ось що ще є в архіві ІМІ на цю тему.', 'Знайшов іще кілька статей про це.', 'Є й інші матеріали ІМІ, дивіться.'];
  const any = a => a[Math.floor(Math.random() * a.length)], cite = z => ({ cite: { t: z.t, d: z.d, u: z.u, p: z.p, old: z.k === 'pravo' && z.d < '2023-03-31' ? 1 : 0 } }), BTN = 'Покажи ще з архіву', HEAD = 'Зі статей ІМІ';
  // практична допомога журналістові (погрози, напад, перешкоджання, вилучення техніки…): перевірена порада лишається першою, уривки статей лише додаються після неї (аудит 2c)
  const HELP = /^(rt-|attack$|sos$|police$|cyber$|safe)/;
  const QUIET = /^(sos|suic|attack|police|cyber|captive$|dead$|news|check|cont|about|who|gear|me-|w-|ppl|med-|org-|reg-fund)/, soon = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r([]), ms))]).catch(() => []);

  function answer(list, q, skip, lead) { const ids = [...skip, ...list.map(z => z.id)]; return { topic: 'archive', title: '', len: 'm', none: 0, chat: 0, blocks: [{ p: lead, lead: 1 }, ...list.map(cite)], src: [], arch: { q, skip: ids }, next: [BTN, ...new Set(list.map(z => ASK[z.k]).filter(Boolean))].slice(0, 3) }; }
  // додає до готової відповіді уривки зі статей або складає з них відповідь, якщо готової немає
  const enrich = (text, a, hold) => enrich0(text, a, hold).catch(() => a); // hold: ціль уже визначено планом, уривки лише доповнюють відповідь
  // збій архіву не заважає звичайній відповіді
  async function enrich0(text, a, hold) {
    if (a && /^(about|cont|projects|imi-\S+|ai-\S+)$/.test(a.topic)) return a; // про сам інститут відповідаємо власним текстом, випадкова цитата тут тільки заважає
    if (!root || !a || a.chat || a.brief || a.grave || !a.none && QUIET.test(a.topic || '')) return a;
    if (a.none && /^\s*(а |і |и )?(хто|кто) (так|це|эт)/i.test(text)) return a; // про людей розповідаємо лише перевірене
    /* розповідь від першої особи чи уривок діалогу не пошуковий запит: випадковий збіг слів у статті тут шкодить (етап 2t.2) */
    if (a.none) { const f = ' ' + fold(text) + ' ', n = f.trim().split(' ').length, T = terms(text), asks = /\?/.test(text) || / (що|шо|что|хто|кто|як|как|де|где|коли|когда|чому|почему|чи|скилки|сколко|сколько|яки\S*|какои|какие|розкаж\S*|расскаж\S*|покаж\S*|статт\S*|стать\S*|матер\S*|новин\S*|новост\S*|what|who|how|why|where|when|which|is|are|do|does|can|tell|show|about|про|об) /.test(f);
      if (n >= 3 && T.length < 2 || !asks && / (я|ми|мене|мени|мени|нам|нас|мы|мне|меня|мии|моя|мого|наш\S*|вин|вона|вони|он|она|они|це|ето|i|we|my|me|our|us|he|she|they|it|its) /.test(f)) return a; }
    if (a.none) { const l = await soon(search(text, { max: 3, sure: 1 }), 6000); return l.length ? answer(l, text, [], any(LEAD)) : a; }
    const t = TOPICS.find(t => t.id === a.topic), q = terms(text).length > 1 ? text : (t && t.t) || text, near = a.blocks.map(b => b.p || (b.list || b.steps || []).join(' ') || '').join(' ');
    let l = await soon(search(q, { max: 2, near, strict: q === text ? .7 : .8, sure: q !== text }), 3500); if (!l.length) return a;
    // готова відповідь не про те, що спитали, а стаття саме про це: тоді головною стає стаття
    const z = l[0], said = l.cov((a.title || '') + ' ' + near); if (!(hold && (a.entityIds || []).length) && q === text && !/^reg-/.test(a.topic || '') && (said < .6 || a.topic === 'clarif') && z.it >= .5 && z.h >= .6 && (a.topic === 'legal' || !SERIOUS.test(a.topic)) && !HELP.test(a.topic || '') && !a.direct) return answer(l, q, [], any(LEAD));
    const fresh = /^(wl-|map-|diff|projects)/.test(a.topic) ? .6 : /^(baro|russia|freedom)/.test(a.topic) ? 1.1 : 0; const cov = l.cov; if (fresh) l = l.filter(z => age(z.d) < fresh); if (!l.length) return a;
    const lead = a.blocks.findIndex(b => b.lead), top = q === text && l[0].h >= .7 && lead >= 0 && cov(a.blocks[lead].p) < .7 && !HELP.test(a.topic || '') && !(a.parts && a.parts.length > 1); /* у практичній допомозі й у складеній відповіді з кількох частин статті йдуть після порад, а не між частинами (етап 2s) */ // точніший уривок ставимо вище
    a.blocks.splice(top ? lead + 1 : a.blocks.length, 0, { h: HEAD }, ...l.map(cite)); if (top && a.blocks[lead + l.length + 2] && a.blocks[lead + l.length + 2].p) a.blocks.splice(lead + l.length + 2, 0, { h: 'Що ще варто знати' }); a.arch = { q, skip: l.map(z => z.id) }; return a;
  }
  // «покажи ще»: prev це попередня відповідь, у якій були уривки
  const wants = (text, prev) => root && prev && prev.arch && (prev.topic === 'archive' || /(архів|стат)/i.test(text)) && /^(покажи |знайди |дай )?(ще|іще|еще|больше|більше)( (щось|що-небудь|статей|статті|матеріалів|прикладів|приклади|з архіву|уривків|статьи|статей))*[.!?]*$|^що ще (є|писали)/i.test(text.trim());
  async function more(prev) { const { q, skip } = prev.arch, l = await soon(search(q, { skip, max: 3 }), 6000); return l.length ? answer(l, q, skip, any(MORE)) : { topic: 'archive', title: '', len: 'm', blocks: [{ p: 'Більше на цю тему в архіві нічого не знайшов. Спробуйте уточнити запитання, назвіть місто, рік або редакцію.', lead: 1 }], src: [], next: [] }; }
  // коли ту саму відповідь кажемо інакше, уривки лишаються
  const keep = (from, to) => { if (from.arch && to.len !== 's') { to.blocks.push(...from.blocks.filter(b => b.cite || b.h === HEAD)); to.arch = from.arch; } return to; };
  return { parts: { get, fold, stem, stems, terms, kin, shard, passages, cut, tidy, safe: t => !PROP.test(t) }, ready: () => !!root, enrich, keep, wants, more, search, terms, fold, stem, shard, use(dir, fn) { root = dir; load = fn; memo.clear(); } };
})();
