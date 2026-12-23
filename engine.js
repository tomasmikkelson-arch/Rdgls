/* Розумний пошук Redagalus. Працює в браузері, без платних сервісів.
   1. Зводить українську, російську, суржик і одруки до спільної форми.
   2. Шукає найближче запитання в базі за змістом слів і їхніми шматочками.
   3. Збирає відповідь із перевірених частин; числа бере лише з DATA. */

const Engine = (() => {
  const fold = s => (s || '').toLowerCase().replace(/[’'`ʼ"«»“”ьъ]/g, '').replace(/ё|є|э/g, 'е').replace(/[іїый]/g, 'и').replace(/ґ/g, 'г')
    .replace(/[^a-zа-я0-9№%]+/g, ' ').trim();

  // Поняття: слова, які означають те саме. Достатньо початку слова.
  const CON = {
    bil: 'біл бел whitelist вайтлист white', spys: 'спис перелік рейтинг list', map: 'мап карт', rek: 'рекоменд порекоменд',
    v: 'потрап попас попад попаст увійти увійш войти вступ додат додати добав втрап заявк податис податьс включ внест внес опинит анкет набір хвил волна взял візьм возьм берут беруть зареєстр зарегистр реєстрац регистрац',
    krit: 'критер вимог требован услов показник показат', met: 'методол методик оцін оцен моніторинг', bar: 'баромет barometer', por: 'порушен нарушен violation violat', svob: 'свобод freedom',
    skil: 'скільк скильк сколько кількіст количест статистик цифр динамік', nap: 'напал напад побил поби избил вдари удари атакув перешкод препятст заважа мешают мешал пускають пускают пустил виштовх вытолк витолк заборон запрет вигнал выгнал відібрал забрал отобрал вибил выбил розбил разбил погрож угрож погроз угроз стежат следят охорон охран',
    sud: 'позов иск судят судит', sl: 'slapp слапп слап', suds: 'суд суду суди судов', zak: 'законопро закон 16117', pol: 'поліц полиц міліц єрдр слідч', zaya: 'заяв заявлен',
    yur: 'юрист юридич адвокат правов медіаюрист', kon: 'контакт телефон номер адрес пошт почт звязат звязок связат позвон подзвон зателеф email офіс офис донат', skarg: 'скарг скарж поскарж жалоб пожалов',
    baz: 'медіабаз медиабаз хаб коворкінг коворкинг', gear: 'бронежил броник бронік шолом шлем каск спорядж снаряж аптечк', dz: 'джинс джинc замовн заказн рекламн реклам прихован скрыт маркув маркир',
    st: 'стандарт баланс достовірн', vor: 'ворожнеч вражд ненавист дискримін дискримин', sex: 'сексизм сексист стереотип', ai: 'ші ии штучн искусств нейромереж нейросет chatgpt чатгпт claude клод gpt гпт',
    fake: 'фейк дезінф дезинф фактчек osint осінт', zag: 'загин загиб погиб вбит убит', ru: 'росі росій росс рф', zl: 'злочин преступ', tr: 'тренінг тренинг навчан обучен курси курсы посібник пособи анонс',
    imi: 'імі imi інститут институт', riz: 'відрізн різниц разниц отлич', cyb: 'цькув цькуют трав травят кібер кибер булінг булинг хейт', dit: 'дит дітей дет детей ребен неповноліт', suic: 'самогуб самоуб суїцид суицид',
    roz: 'розслід расслед чутк слух', obs: 'обстріл обстрел приліт прильот прилет завал безпек безопасн прифронт', who: 'хто кто', poz: 'честі гідност чести достоинств спростув опроверж моральн', chom: 'чому почему причин відмов отказ виключ исключ видалил удалил', // поняття для запитань про Мапу та Білий список
    nav: 'навіщо нащо зачем смисл сенс мета цель проблему', whe: 'коли когда дедлайн', pay: 'кошту коштів стоит платн платит платят безкоштов бесплатн гроші грош деньг ціна цена внесок',
    think: 'думаєш думаеш думка думку мнени ставленн ставишся отношени критику мінус минус недолік недостат', trust: 'довір довер вірит верит обєктивн обективн купит куплен продает проплачен заангаж ангаж чесно честно', owner: 'власник владел бенефіціар бенефициар',
    auth: 'автор підпис подпис псевдонім псевдоним', form: 'анкет форма форму форми посиланн ссилк лінк', upd: 'часто оновл обновл періодичн', good: 'користь користі полза полз переваг преимущ вигод бонус плюси', app: 'оскарж обжал апеляц апелляц незгодн погодж соглас згодні',
    horo: 'гороскоп астролог', bad: 'казин ставок ставк букмек вейп тютюн алкогол азартн гемблінг', pers: 'прибрат прибер приберу убрат убрал вилет вилет', hist: 'історі истори динамік динамик раніше раньше роках годам зявил появил', pct: 'відсот процент відсотк', small: 'маленьк нове новое нішев', prep: 'підготу подготов чекліст чеклист виправит исправит', reg: 'регіональн региональн місцев местн районн обласн', nat: 'національн национальн загальнонаціональн всеукраїнськ всеукраинск', tele: 'телеграм ютуб блогер тікток тикток інстаграм инстаграм подкаст', tv: 'телебач телевид телеканал радіо радио радіостанц радиостанц',
    nap2: 'напиши склади переклади перевед зроби реферат курсов',
  };
  const con = Object.entries(CON).map(([k, v]) => [k, v.split(' ').map(fold)]);
  const STOP = new Set('як как що шо что це это на в у до з із по за про для та и или чи не ми мы я мене меня мне мени наш наше нам нас нашии ви вы бути можна можно треба надо потрибно чтоб щоб шоб де где є е ли а але но же ж от ось там тут дуже всі все так якщо если при від от к із буде какие какои яки яка якии якого свое свои мои моя моему'.split(' ').map(fold));
  const END = /(ування|ювання|ання|ення|іння|ями|ами|ого|его|ому|ему|ими|ими|ові|еві|ова|ева|ах|ях|ам|ям|ом|ем|ою|ею|ии|ая|ое|ые|ие|их|им|ти|ть|ла|ло|ли|в|а|я|о|е|у|ю|и)$/;
  const stem = w => { if (w.length < 5 || /\d|[a-z]/.test(w)) return w; const s = w.replace(END, ''); return s.length < 3 ? w : s; };

  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
    return p[b.length];
  }
  const cache = new Map();
  // справжні слова, схожі на ключові: «агресор» не одрук «адреса»
  const REAL = /^(агрес|прогрес|конгрес|регрес|депрес)/;
  function concepts(w) {
    if (cache.has(w)) return cache.get(w);
    const out = []; let hit = false;
    for (const [k, ps] of con) if (ps.some(p => p.length < 4 && p !== 'дит' && p !== 'дет' && p !== 'бил' && p !== 'бел' && p !== 'мап' && p !== 'рос' && p !== 'хаб' ? w === p : w.startsWith(p))) { if (k === 'bil' && /^бил[аои]?$/.test(w)) continue; out.push(k); hit = true; }
    // одруки: порівнюємо з початком відомого слова
    if (!hit && w.length >= 5 && !STOP.has(w) && !REAL.test(w)) {
      let best = null, bd = 9;
      for (const [k, ps] of con) for (const p of ps) if (p.length >= 5 && w[0] === p[0]) { /* перша літера вирішує одразу, відстань рахуємо лише для неї: результат той самий, а перший розширений пошук більше не зупиняє розмову на 11 секунд (етап 2h.5) */ const m = p.length >= 8 ? 2 : 1; for (const n of [p.length - 1, p.length, p.length + 1]) { const d = lev(w.slice(0, n), p, m); if (d <= m && d < bd) { bd = d; best = k; } } }
      if (best) out.push(best);
    }
    cache.set(w, out); return out;
  }
  function feats(text) {
    const f = new Map(), add = (k, n) => f.set(k, Math.max(f.get(k) || 0, n));
    for (const w of fold(text).split(' ')) {
      if (!w) continue;
      for (const c of concepts(w)) add('#' + c, c === 'who' ? .4 : c === 'skil' || c === 'imi' ? 1.2 : 2.2);
      if (STOP.has(w)) { add('s:' + w, .15); continue; }
      if (/^\d+$/.test(w)) { if (w === '16117') add('w:' + w, 2); continue; }
      const s = stem(w); add('w:' + s, 1);
      const p = '_' + s + '_'; if (s.length > 3) for (let i = 0; i < p.length - 2; i++) add('g:' + p.slice(i, i + 3), .28);
    }
    return f;
  }
  const topic = id => TOPICS.find(t => t.id === id);
  // Індекс запитань
  const idx = []; const df = new Map();
  for (const t of TOPICS) for (const q of t.q) { const f = feats(q); idx.push({ t, q, f }); for (const k of f.keys()) df.set(k, (df.get(k) || 0) + 1); }
  const idf = k => Math.log(1 + idx.length / ((df.get(k) || 0) + 1));
  const norm = f => Math.sqrt([...f].reduce((a, [k, n]) => a + (n * idf(k)) ** 2, 0)) || 1;
  for (const d of idx) d.n = norm(d.f);

  // Забули перемкнути розкладку або пишуть латиницею
  const EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.", UK = 'йцукенгшщзхїфівапролджєячсмитьбю';
  const relayout = s => s.toLowerCase().replace(/./g, c => { const i = EN.indexOf(c); return i < 0 ? c : UK[i]; });
  const LAT = [['shch', 'щ'], ['zh', 'ж'], ['kh', 'х'], ['ch', 'ч'], ['sh', 'ш'], ['ts', 'ц'], ['ya', 'я'], ['ia', 'я'], ['yu', 'ю'], ['ye', 'є'], ['yi', 'ї'], ...[...'abvhgdezyiklmnoprstufcjw'].map((c, i) => [c, [...'абвггдезиіклмнопрстуфкйв'][i]])];
  const translit = s => LAT.reduce((a, [x, y]) => a.split(x).join(y), s.toLowerCase());

  // про це питають і без згадки Мапи чи списку
  const ALONE = new Set('transp safe policy author own std balrus src ads adsban horo shock'.split(' ').map(x => 'map-' + x).concat('wl-sample'));
  function rank(text) {
    const f = feats(text), n = norm(f), by = new Map();
    // незнайомі слова знижують упевненість, щоб не відповідати навмання
    const ws = fold(text).split(' ').filter(w => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w));
    const known = ws.length ? .7 + .3 * ws.filter(w => concepts(w).length || df.has('w:' + stem(w))).length / ws.length : 1;
    for (const d of idx) {
      let dot = 0; for (const [k, v] of f) if (d.f.has(k)) dot += v * d.f.get(k) * idf(k) ** 2;
      const s = dot / (n * d.n) * known; const o = by.get(d.t); if (!o || s > o.s) by.set(d.t, { t: d.t, s, q: d.q });
    }
    if (!f.has('#map') && !f.has('#bil')) for (const o of by.values()) if (o.t.id === 'diff') o.s *= .5; else if (o.t.fam && !ALONE.has(o.t.id)) o.s *= .85;
    return [...by.values()].sort((a, b) => b.s - a.s);
  }
  // Мапа та Білий список: окремий пошук усередині кожної теми, де спільні слова вже нічого не важать
  const FI = {};
  for (const fam of ['map', 'wl']) { const ds = idx.filter(d => d.t.fam === fam), n = new Map(); for (const d of ds) for (const k of d.f.keys()) n.set(k, (n.get(k) || 0) + 1);
    const w = k => k === '#map' || k === '#bil' || k === '#spys' && fam === 'wl' ? 0 : Math.log((ds.length + 1) / ((n.get(k) || 0) + 1)), len = f => Math.sqrt([...f].reduce((a, [k, v]) => a + (v * w(k)) ** 2, 0));
    FI[fam] = { ds: ds.map(d => ({ d, n: len(d.f) })), w, len, n }; }
  const cue = w => { const z = w[0] === '=', ps = w.replace('=', '').split(/([_~])/); return ps.map((p, i) => i % 2 ? (p === '_' ? ' ' : ' (?:[^ ]+ ){0,3}') : p ? fold(p).replace(/ /g, '') + (z ? '(?= )' : i < ps.length - 1 ? '[^ ]*' : '') : '').join(''); };
  const CUE = Object.entries(CUES).flatMap(([ids, gs]) => ids.split(' ').flatMap(id => gs.map(([w, ws]) => ({ id, w, re: new RegExp(' (?:' + ws.split(' ').filter(Boolean).map(cue).join('|') + ')') }))));
  function family(fam, text, skip) {
    const I = FI[fam], f = feats(text), n = I.len(f), by = new Map(), line = ' ' + fold(text) + ' '; 
    const extra = {}; for (const c of CUE) if (c.re.test(line)) extra[c.id] = (extra[c.id] || 0) + c.w;
    if (!n) return [...new Set(I.ds.map(x => x.d.t))].map(t => ({ t, s: (extra[t.id] || 0) + (t.id === fam + '-what' ? .4 : 0) })).sort((a, b) => b.s - a.s);    for (const { d, n: m } of I.ds) { if (d === skip) continue; let dot = 0; for (const [k, v] of f) if (d.f.has(k)) dot += v * d.f.get(k) * I.w(k) ** 2;
      const s = m ? dot / (n * m) : 0, o = by.get(d.t); if (o) o.push(s); else by.set(d.t, [s]); }
    return [...by].map(([t, a]) => { a.sort((x, y) => y - x); return { t, c: extra[t.id] || 0, s: a[0] + .25 * (a[1] || 0) + .1 * (a[2] || 0) + (extra[t.id] || 0) }; }).sort((a, b) => b.s - a.s);
  }
  // кілька англійських назв продуктів і понять ІМІ українською, щоб англійське запитання знайшло ту саму тему (не переклад, а словник назв)
  const GLOSS = [[/\bwhite ?list\b/g, 'білий список'], [/\b(press freedom|freedom of (speech|the press))\b/g, 'свобода слова'], [/\bbarometer\b/g, 'барометр'], [/\bviolations?\b/g, 'порушення'], [/\bhow many\b/g, 'скільки'], [/\bwhat is\b/g, 'що таке'], [/\bmap of recommended media\b/g, 'мапа рекомендованих медіа'], [/\bmedia ?hubs?\b/g, 'медіабази'], [/\bmedia\b/g, 'медіа'], [/\bjournalists?\b/g, 'журналісти'], [/\bin it\b/g, 'в ньому'], [/\band\b/g, 'і']], GLOSSQ = [
    /* етап 2h.3: загальна предметна лексика (словник, а не запитання), щоб англійська репліка мала ті самі ознаки, що й українська */
    ...Object.entries({ 'how often': 'як часто', 'how long': 'скільки часу', 'how do i|how can i|how to': 'як', 'how much': 'скільки коштує', 'can (?:i|we|journalists?|they)|am i allowed to|is it (?:ok|legal|allowed) to|may i': 'чи можна', 'who (?:runs|heads|leads)|who is (?:the )?(?:head|director|ceo) of|who is in charge of': 'хто керує', 'who (?:makes|compiles|puts together)': 'хто складає', 'in charge of|responsible for': 'відповідає за', 'updated?|updates': 'оновлюють', 'editor(?:-in-chief)?|chief editor': 'головний редактор', 'founded|established|started|launched': 'заснували', 'director|head': 'директор', 'owns?|owner': 'власник', 'fund(?:s|ed|ing)?|finances?': 'фінансування', 'safety|security': 'безпека',
      'film(?:ing)?|record(?:ing)?|shoot video': 'знімати', 'soldiers?|military|troops': 'військових', 'police(?: officers?)?|cops?': 'поліція', 'court(?:room)?': 'суд', 'hearings?': 'засідання', 'lawyers?|legal help': 'юрист', 'lawsuits?|sued?': 'позов', 'accreditation|accredited|press card': 'акредитація', 'refused?|denied|reject(?:ed)?|turned down': 'відмовили', 'information request|foi request': 'інформаційний запит', 'answer|reply|respond': 'відповідь', 'deadline|days': 'строк', 'complain|complaint|report a violation': 'поскаржитися', 'sources?': 'джерело', 'criteria|requirements': 'критерії', 'get on|get onto|join|apply': 'потрапити', 'local|regional': 'регіональні', 'free': 'безкоштовно', 'tools?': 'інструменти', 'ai|chatgpt': 'штучний інтелект', 'training|trainings|courses?|workshops?': 'тренінги', 'body armou?r|bulletproof vest|flak jacket|helmet': 'бронежилет', 'borrow|rent|get': 'отримати', 'captives?|captivity|prisoners?': 'полон', 'killed|died|deaths?': 'загинули', 'representatives?|reps?': 'представник', 'corrections?|retraction|refut\\w+': 'спростування', 'hidden ads?|paid news|advertorials?': 'джинса', 'hate speech': 'мова ворожнечі', 'fakes?|disinformation': 'фейки', 'contacts?': 'контакти', 'staff|team|employees': 'команда' }).map(([a, b]) => [new RegExp('\\b(?:' + a + ')\\b', 'g'), b]), [/^(?:and|what about|how about|and what about) /, 'а '], [/\b(?:the|a|an|is|are|do|does|did|of|to|at|on|for|please)\b/g, ' ']];
  const glossQ = t => { const l = String(t).toLowerCase(); let g = l; for (const [re, w] of [...GLOSS, ...GLOSSQ]) g = g.replace(re, w); return g.replace(/\s+/g, ' ').trim(); };
  const gloss = t => { const l = String(t).toLowerCase(); let g = l; for (const [re, w] of GLOSS) g = g.replace(re, w); return g !== l ? g : ''; };
  function search(text) {
    let best = rank(text), used = text;
    if (!/[а-яіїєґ]/i.test(text) && /[a-z]/i.test(text)) for (const alt of [gloss(text), ...(/(^|\s)(what|who|how|when|where|why|is|are|the|can|does|do|my|our|your|and|for|to|of)(?=[\s'’?.,!]|$)/i.test(text) ? /[^\w\s'’?.,!-]|[A-Z]/.test(text.slice(1)) ? [translit(text)] : [] : [relayout(text), translit(text)] /* справжня англійська, а не забута розкладка чи трансліт: «is» інакше ставало «ші» */)].filter(z => z && z !== text)) { const r = rank(alt); if (r[0].s > best[0].s + .05) { best = r; used = alt; } }
    return { r: best, used };
  }

  const unknown = t => fold(t).split(' ').filter(w => w.length > 3 && !STOP.has(w) && !concepts(w).length && !df.has('w:' + stem(w))).length;

  // Підказки під час набору
  const POOL = CORE.map(q => ({ q, f: feats(q), w: fold(q).split(' ') }));
  for (const p of POOL) p.n = norm(p.f);
  function suggest(text) {
    const ws = fold(text).split(' ').filter(Boolean); if (fold(text).length < 3) return [];
    const f = feats(text), n = norm(f), lw = ws[ws.length - 1];
    return POOL.filter(p => !NAMES_Q.test(p.q)).map(p => { let d = 0; for (const [k, v] of f) if (p.f.has(k)) d += v * p.f.get(k) * idf(k) ** 2;
      return { q: p.q, s: d / (n * p.n) + (lw.length > 1 && p.w.some(w => w.startsWith(lw)) ? .3 : 0) }; }).filter(p => p.s > .25).sort((a, b) => b.s - a.s).slice(0, 3).map(p => p.q);
  }

  /* Деталі запитання */
  const MON = ['січ|янв', 'лют|февр', 'берез|март', 'квіт|апр', 'трав|ма[йяі](?![а-яіїє])', 'черв|июн', 'лип|июл', 'серп|авг', 'верес|сент', 'жовт|окт', 'листоп|нояб', 'груд|декаб'].map(m => new RegExp('(^| )(' + fold(m.replace(/\|/g, ' ')).split(' ').join('|') + ')'));
  MON[4] = /(^| )(трав(ен|н)|ма[ие]( |$)|мая( |$))/;
  // англійські назви місяців (травень лише з роком, бо may буває модальним словом)
  ['januar', 'februar', 'march', 'april', 'may 20', 'june', 'july', 'august', 'septemb', 'octob', 'novemb', 'decemb'].forEach((w, i) => { MON[i] = new RegExp(MON[i].source + '|(^| )' + w); });
  const rx = v => new RegExp(v.replace(/ь/g, ''));
  // діапазон місяців (етап 2c): «січень–листопад», «з січня по березень», «from January to November». Engine.fold прибирає тире,
  // тож діапазон шукаємо в сирому тексті. Перелік чи порівняння («жовтень і листопад») діапазоном не є
  const monOf = w => { const f = ' ' + fold(w); return MON.findIndex(m => m.test(f)) + 1; };
  // межі можуть мати власні роки: «з жовтня 2025 по лютий 2026». May у діапазоні завжди місяць. Повертає { f, fy, t, ty } або null
  const monR = w => monOf(w) || (w === 'may' ? 5 : 0);
  function rangeOf(text) { const t = String(text || '').toLowerCase().replace(/[’'ʼ]/g, ''), W = '([a-zа-яіїєґё]+)(?:\\s+((?:19|20)\\d\\d))?(?:\\s+(?:року|рік|года|год|р))?';
    for (const re of [new RegExp(W + '\\s*[-–—]\\s*' + W), new RegExp('(?:^|\\s)(?:з|із|від|с|от|from|between)\\s+' + W + '\\s+(?:по|до|to|through|till|until|and)\\s+' + W)]) {
      const m = re.exec(t); if (!m) continue; const a = monR(m[1]), b = monR(m[3]); if (!a || !b) continue;
      const ty = m[4] ? +m[4] : m[2] ? +m[2] : null, fy = m[2] ? +m[2] : ty;
      if (fy ? fy * 12 + a >= ty * 12 + b : a >= b) continue; return { f: a, fy, t: b, ty }; }
    return null; }
  /* назва місця лише з початку слова: «порівняй» не Рівне (рев'ю 6449951327, CTU-14) */
  const atWord = (re, s) => { for (const m of s.matchAll(new RegExp(re.replace(/ь/g, ''), 'g'))) if (!m.index || s[m.index] === ' ' || !/[a-zа-я0-9]/.test(s[m.index - 1])) return true; return false; };
  function slots(text) {
    const s = fold(text), years = new Set();
    for (const m of s.matchAll(/(?:^| )((?:19|20)\d\d)/g)) years.add(+m[1]);
    for (const m of s.matchAll(/(?:^| )(?:за|у|в|и|та|з|с|по|а) (1\d|2[0-6])(?= |$)(?! (?:медиа|вересн|жовтн|листопад|грудн|сичн|лют|берез|квитн|травн|червн|липн|серпн|відсот|город|мист))/g)) years.add(2000 + +m[1]);
    const r = /(?:з|с|вид|от) ((?:20)\d\d) (?:по|до) ((?:20)\d\d)/.exec(s); if (r) for (let y = +r[1]; y <= +r[2]; y++) years.add(y);
    const month = MON.findIndex(m => m.test(s)), months = MON.map((m, i) => m.test(s) ? i + 1 : 0).filter(Boolean), range = rangeOf(text);
    return { s, years: [...years].sort(), month: month + 1, months, range,
      all: /порив|сравн|динам|по роках|по годам|вси роки|уси роки|все год/.test(s),
      region: DATA.regions.find(x => atWord(x[2], s)), base: DATA.bases.find(x => atWord(x[1], s)),
      media: DATA.white.filter(x => rx(x[1]).test(s)),
      len: /(коротк|кратк|стисл|двох слов|двух слов|одним реч)/.test(s) ? 's' : /(деталн|докладн|подробн|розпиш|поясни все|развернут|розгорнут)/.test(s) ? 'l' : null };
  }

  /* Варіанти без повтору поспіль */
  const last = {};
  let PEEK = 0; const rnd = () => PEEK ? 0 : Math.random(); /* PEEK: пробна відповідь не витрачає ні варіантів текстів, ні випадкових чисел, інакше кеш підказок (KEYS) робив би перший показ не таким, як наступні */
  function pick(key, arr) { if (!arr || !arr.length) return ''; if (arr.length === 1 || PEEK) return arr[0]; let b = bags[key]; if (!b || !b.length || b.some(i => i >= arr.length)) { b = arr.map((_, i) => [rnd(), i]).sort((x, y) => x[0] - y[0]).map(x => x[1]); if (b[b.length - 1] === last[key]) b.unshift(b.pop()); bags[key] = b; } last[key] = b.pop(); keep(); return arr[last[key]]; }
  // черга варіантів зберігається в браузері, щоб і після перезавантаження не почути те саме
  let bags = {}, kt; const LS = 'redagalus-bags'; try { const d = JSON.parse(localStorage.getItem(LS)); if (d && d.b) { bags = d.b; Object.assign(last, d.l); } } catch {}
  function keep() { clearTimeout(kt); kt = setTimeout(() => { try { localStorage.setItem(LS, JSON.stringify({ b: bags, l: last })); } catch {} }, 200); }
  const pl = (n, a, b, c) => { const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : d > 1 && d < 5 && (h < 12 || h > 14) ? b : c; };
  const vyp = n => n + ' ' + pl(n, 'порушення', 'порушення', 'порушень');

  const FN = {
    // Барометр: числа лише з facts.js; різниці й суми обчислюються, неповний рік підписано як проміжні дані
    baro(t, x) {
      const F = Facts.baro, Y = DATA.years, has = x.years.filter(y => Y[y]), [ly, lm] = F.latest(), num = n => n + ' ' + pl(n, 'порушення', 'порушення', 'порушень');
      const cmpTxt = (a, b) => { const d = F.diff(a, b); return d == null ? '' : d === 0 ? `Стільки ж, скільки в ${b.loc.replace(/ \d+ року$/, '')}.` : `Це на ${Math.abs(d)} ${d > 0 ? 'більше' : 'менше'}, ніж у ${b.loc.replace(/ \d+ року$/, '')}, коли було ${b.t}.`; };
      const split = (v, who) => v.ru ? `З них ${v.ru} пов’язані з російською агресією, ще ${v.ua} ${who || 'сталися з вини українських посадовців, силовиків, приватних осіб та інших'}.` : v.ru === 0 ? 'Жоден із цих випадків не був пов’язаний із війною росії проти України.' : 'Розподіл за категоріями дивіться в самому випуску.';
      const prevOf = (y, m) => m > 1 ? F.month(y, m - 1) : F.month(y - 1, 12);
      // «де найбільше»: категорії й регіони лише з перевірених даних; чого немає, так і кажемо
      const where = /(^| )(де|где|where|яких (областях|регионах)|каких (областях|регионах)|регион\S*|region\S*|облас\S*)( |$)/.test(x.s) || /(найбилш|наибол|most)/.test(x.s) && /(де|где|where|хто|кто|who|категор|вид)/.test(x.s);
      // місто чи область, про які окремо питають; Engine.fold прибирає ь, тому «Львові» тут «лвови»
      const PLACES = [['лвов', 'Львова', 'Львів'], ['киев', 'Києва', 'Київ'], ['одес', 'Одеси', 'Одеса'], ['харков', 'Харкова', 'Харків'], ['днипр', 'Дніпра', 'Дніпро'], ['запориж', 'Запоріжжя', 'Запоріжжя'], ['херсон', 'Херсона', 'Херсон'], ['миколаев', 'Миколаєва', 'Миколаїв'], ['черниг', 'Чернігова', 'Чернігів'], ['сумах', 'Сум', 'Суми'], ['полтав', 'Полтави', 'Полтава'], ['винниц', 'Вінниці', 'Вінниця'], ['ривн', 'Рівного', 'Рівне'], ['луцк', 'Луцька', 'Луцьк'], ['ужгород', 'Ужгорода', 'Ужгород'], ['франкивск', 'Івано-Франківська', 'Івано-Франківськ'], ['тернопол', 'Тернополя', 'Тернопіль'], ['хмелниц', 'Хмельницького', 'Хмельницький'], ['черкас', 'Черкас', 'Черкаси'], ['кропивн', 'Кропивницького', 'Кропивницький'], ['житомир', 'Житомира', 'Житомир']];
      const place = PLACES.find(([k]) => new RegExp('(^| )(у|в) ' + k).test(x.s));
      const regionTxt = (key, mon) => { const r = F.region(key); if (!r) return 'Розподілу за областями в моїх даних немає.'; return r.counts && r.top ? `Найбільше внутрішніх випадків у ${mon} сталося на ${r.top.k.replace(/а$/, 'і')}, ${r.top.n}.` : `У ${mon} внутрішні порушення фіксували ${r.where}. Скільки випадків припало на кожну область, випуск не наводить.`; };
      const wherePlace = key => { if (!place) return ''; const r = key && F.region(key), k2 = place[0].slice(0, 4); return r && !r.counts && fold(r.where || '').split(' ').some(w => w.startsWith(k2)) ? `${place[2]} є серед місць, де тоді фіксували порушення, але скільки саме там випадків, випуск не наводить.` : `Окремої кількості для ${place[1]} в даних Барометра немає, тож назвати її не можу.`; };
      // діапазон місяців: сума щомісячних випусків. Регіонального підсумку за діапазон у випусках немає, тож рейтингу областей не вигадуємо
      // й не підміняємо його останнім місяцем
      if (x.range && x.range.fy && x.range.fy !== x.range.ty) { const R = x.range, G = F.GEN; let t = 0, ru = 0, ok = 1; const src = [];
        for (let k = R.fy * 12 + R.f - 1; k <= R.ty * 12 + R.t - 1; k++) { const v = F.month(Math.floor(k / 12), k % 12 + 1); if (!v || v.t == null || v.ru == null) { ok = 0; break; } t += v.t; ru += v.ru; src.push(v.src); }
        const nm = `з ${G[R.f - 1]} ${R.fy} по ${F.MON[R.t - 1]} ${R.ty} року`;
        /* межа року без щомісячних даних: кажемо прямо й не підставляємо порівняння років чи інший період */
        if (!ok) return { t: 'Барометр, ' + nm, o: `Точного підсумку ${nm} у мене немає, бо щомісячних цифр за частину цього періоду в моїй базі бракує. Інший період замість нього не підставлятиму. Доступні випуски можна переглянути на сторінці Барометра.`, m: [], l: [], src: ['baro'], nodata: 1 };
        return { t: 'Барометр, ' + nm, o: `${nm[0].toUpperCase() + nm.slice(1)} ІМІ зафіксував ${num(t)} свободи слова. Це сума щомісячних випусків.`, m: [split({ ru, ua: t - ru })], l: [], src: [...new Set([src[src.length - 1], src[0], 'baro'])] }; }
      if (x.range) { const f0 = x.range.f, t0 = x.range.t, y = x.range.ty || x.years[0] || ly, sp = F.span(y, f0, t0), L = F.LOC, G = F.GEN;
        const nm = `${F.MON[f0 - 1]}–${F.MON[t0 - 1]} ${y} року`, cur = y === ly && t0 >= lm;
        if (!sp) return { t: 'Барометр, ' + nm, o: `Не для всіх місяців ${nm.replace(/^\S+–\S+/, `з ${G[f0 - 1]} по ${F.MON[t0 - 1]}`)} у моїй базі є цифри, тож суми за цей період не наведу. Доступні випуски можна переглянути на сторінці Барометра.`, m: [], l: [], src: ['baro'], nodata: 1 };
        const head = `За ${nm} ІМІ зафіксував ${num(sp.t)} свободи слова. Це сума щомісячних випусків${cur && t0 < 12 ? ', рік іще не завершився' : ''}.`;
        const reg = where ? `Розподілу за областями за весь цей період у випусках Барометра немає, тож назвати область з найбільшою кількістю порушень не можу. Окремі місячні випуски перелічують місця, де фіксували порушення, але не за весь період.` : '';
        return { t: 'Барометр, ' + nm, o: where ? reg + ' ' + head : head, m: [split(sp)], l: [], src: [...new Set([sp.src[sp.src.length - 1], sp.src[0], 'baro'])], next: where ? [`Де фіксували порушення у ${L[t0 - 1]} ${y} року?`] : undefined, interim: cur ? 1 : 0, partial: where ? 1 : 0 }; }
      // два роки: повний рік проти повного або проти проміжних даних поточного року. Різниця з чисел, періоди названо явно
      if (x.years.length === 2 && x.years.every(y => Y[y] || F.yearSoFar(y) && F.yearSoFar(y).interim && F.yearSoFar(y).sum)) {
        const per = y => Y[y] ? { y, t: Y[y].t, ru: Y[y].ru, ua: Y[y].ua, full: 1, src: Y[y].src } : (z => ({ y, t: z.sum.t, ru: z.sum.ru, ua: z.sum.ua, full: 0, to: z.to, src: F.month(y, z.to).src, n: z.sum.n }))(F.yearSoFar(y));
        const [A, B] = x.years.map(per), d = B.t - A.t, srcs = [].concat(A.src || [], B.src || [], 'baro').filter((v, i, Z) => Z.indexOf(v) === i);
        const say2 = p => p.full ? `за весь ${p.y} рік ${num(p.t)}` : `за ${p.n} ${p.y} року ${num(p.t)}`;
        const o = `ІМІ зафіксував ${say2(A)}, а ${say2(B)}. ${d === 0 ? 'Тобто стільки ж' : `Тобто на ${Math.abs(d)} ${d > 0 ? 'більше' : 'менше'}`}${A.full && B.full ? '.' : `, хоча періоди різні: ${(A.full ? B : A).y} рік іще не завершився, тож це проміжні дані.`}`;
        const m = [A.ru != null && B.ru != null ? `Російських злочинів було ${A.ru} і ${B.ru}, внутрішніх випадків ${A.ua} і ${B.ua}.` : ''].filter(Boolean);
        if (x.years.some(y => y >= 2022) && x.years.some(y => y < 2022)) m.push('Порівнювати роки до й після 2022-го треба обережно, бо відтоді до загальної суми входять російські злочини проти медіа.');
        const so = !(A.full && B.full) && F.yearSoFar(Math.max(A.y, B.y)), off = so && so.official;
        return { t: `Барометр, ${A.y} і ${B.y}`, o, m, l: off && off.to !== so.to ? [`Окремо ІМІ повідомляв проміжний підсумок за січень–${F.MON[off.to - 1]} ${so.y} року, ${num(off.t)}. Це інший, коротший період.`] : [], src: srcs.slice(0, 3), interim: A.full && B.full ? 0 : 1 }; }
      const ms = x.months && x.months.length >= 2 ? x.months : null;
      if (ms) { // порівняння місяців: обидва числа й різниця з facts.js
        const y = x.years[0] || ly, L = ms.map(m => F.month(m === 12 && !x.years[0] ? y - 1 : y, m)), [a, b] = [L[L.length - 1], L[0]];
        if (a && b && a.t != null && b.t != null) { const [old, now] = a.y * 12 + a.m > b.y * 12 + b.m ? [b, a] : [a, b], d = F.diff(now, old);
          return { t: `Барометр, ${old.n.replace(/ \d+ року$/, '')} і ${now.n}`, o: `У ${old.loc.replace(/ \d+ року$/, '')} ІМІ зафіксував ${num(old.t)}, у ${now.loc} ${now.t}. ${d === 0 ? 'Тобто стільки ж.' : `Тобто на ${Math.abs(d)} ${d > 0 ? 'більше' : 'менше'}.`}`,
            m: [old.ru != null && now.ru != null ? `Російських злочинів було ${old.ru} і ${now.ru}, внутрішніх випадків ${old.ua} і ${now.ua}.` : ''].filter(Boolean).concat(old.status === 'revised' || now.status === 'revised' ? ['Число за ' + (old.status === 'revised' ? old.n : now.n) + ' ІМІ уточнив у доповненні до випуску, тут уже уточнене.'] : []),
            l: [], src: [now.src, old.src, 'baro'] }; }
        return { o: 'Для одного з цих місяців цифр у моїй базі поки немає, тож порівняти не можу. Випуски за різні місяці є на сторінці барометра.', m: [], l: [], src: ['baro'], t: t.t, nodata: 1 }; }
      if (x.month && (!x.years.length || x.years.some(y => y >= 2025))) {
        const y = x.years[0] || (x.month > lm && ly ? ly - 1 : ly), m = F.month(y, x.month);
        if (m && m.t != null) { const p = prevOf(y, x.month), mon = m.loc.replace(/ \d+ року$/, '');
          const extra = where ? [regionTxt(y + '-' + x.month, mon), wherePlace(y + '-' + x.month)].filter(Boolean) : place ? [wherePlace(y + '-' + x.month)] : [];
          return { o: pick('bm', [`У ${m.loc} ІМІ зафіксував ${num(m.t)} свободи слова.`, `За ${m.n} ІМІ нарахував ${num(m.t)} свободи слова.`]) + (where || place ? ' ' + extra.join(' ') : ''),
            m: [split(m), p && p.t != null ? cmpTxt(m, p) : ''].filter(Boolean).concat(p && p.status === 'revised' ? [`Число за ${p.n} ІМІ уточнив у доповненні до випуску.`] : []),
            l: y === 2026 && x.month === 11 ? ['Серед випадків листопада загибель продюсерки «Першого міського» Христини Лисенко під час атаки на Одесу, пошкодження студії «Інтента», злами The Kyiv Independent та «Укрінформу», погрози редакторам «Четвертої влади».'] : [], src: [m.src].concat(p && p.t != null ? [p.src] : []).concat(['baro']).filter((v, i, A) => A.indexOf(v) === i).slice(0, 2), t: 'Барометр за ' + m.n }; }
        if (m) return { o: `Випуск за ${m.n} є на сайті ІМІ, але його цифр у моїй базі поки немає. Відкрийте джерело нижче.`, m: [], l: [], src: [m.src, 'baro'], t: 'Барометр за ' + m.n, nodata: 1 };
        return { o: 'Цього місяця в моїй базі поки немає, проте випуски за різні місяці є на сторінці барометра.', m: [], l: [], src: ['baro'], t: t.t, nodata: 1 };
      }
      if (x.all || has.length > 1) {
        const ys = has.length > 1 ? has : Object.keys(Y).map(Number), top = ys.reduce((a, b) => Y[b].t > Y[a].t ? b : a), low = ys.reduce((a, b) => Y[b].t < Y[a].t ? b : a), so = F.yearSoFar(ly);
        return { t: 'Порушення свободи слова по роках', o: pick('ba', [`Найбільше порушень припало на ${top} рік, тоді ІМІ нарахував їх ${Y[top].t}. Найменше було у ${low}-му, ${Y[low].t}.`, `Пік припав на ${top} рік, коли ІМІ зафіксував ${num(Y[top].t)}. Найспокійнішим у цьому ряду був ${low}-й, у ньому ${Y[low].t}.`]),
          chart: ys, m: ys.some(y => y >= 2022) && ys.some(y => y < 2022) ? ['Порівнювати роки до й після 2022-го треба обережно, бо відтоді до загальної суми входять російські злочини проти медіа.'] : [], l: ys.includes(2025) && so && so.official && Y[2025] ? [`А за ${so.official.to === 8 ? 'вісім місяців' : so.official.to + ' місяців'} ${ly} року ІМІ зафіксував уже ${so.official.t} порушень, тобто ${so.official.t > Y[2025].t ? 'більше' : 'менше'}, ніж за весь 2025-й.`] : [], src: ['baro', 'y2025', 'y2022'] };
      }
      if (has.length === 1) {
        const y = has[0], d = Y[y], prev = Y[y - 1], who = /(хто|кто|who)/.test(x.s) && /(найбилш|наибол|больше всего|most|бильше|билше)/.test(x.s);
        const m = [d.ru ? (who ? `Найбільше, ${d.ru}, скоїла росія. Ще ${d.ua} сталися з вини українських посадовців, силовиків, приватних осіб та інших.` : pick('br', [`росія скоїла ${d.ru} із них, решта ${d.ua} на совісті українських громадян та установ.`, `З цього числа ${d.ru} припадає на російські злочини, ще ${d.ua} сталися з вини українців.`])) : pick('bp', [`Фізичну агресію проти журналістів зафіксували ${d.ph} ${pl(d.ph, 'раз', 'рази', 'разів')}, перешкоджання їхній роботі ${d.ob}.`, `У ${d.ph} випадках ішлося про фізичну агресію, ще ${d.ob} стосувалися перешкоджання професійній діяльності.`])];
        if (prev) m.push(`Роком раніше, у ${y - 1}-му, було ${num(prev.t)}.`);
        const l = []; if (y === 2019) l.push('Того року від наслідків нападу помер черкаський журналіст Вадим Комаров.');
        if (y === 2022) l.push('За даними ІМІ, того року росія вбила 43 медійників, восьмеро з них загинули під час виконання журналістської роботи.');
        if (y === 2023) l.push('Того року загинули 27 медійників, двоє з них під час журналістської роботи.');
        return { t: 'Барометр за ' + y + ' рік', o: pick('b1', [`У ${y} році ІМІ зафіксував ${num(d.t)} свободи слова.`, `За ${y} рік у барометрі ${num(d.t)} свободи слова.`, `Підсумок ${y} року такий. В Україні сталося ${num(d.t)} свободи слова, про які дізнався ІМІ.`]), m, l, src: d.src,
          next: [Y[y + 1] ? `А за ${y + 1} рік?` : 'Барометр за листопад 2026 року', 'Порівняй барометр за всі роки', 'Скільки злочинів проти медіа скоїла росія?'] };
      }
      const so = x.years.length ? F.yearSoFar(x.years[0]) : null;
      if (so && so.interim) { // поточний рік: проміжні дані, сума щомісячних випусків і офіційний проміжний підсумок
        const s = so.sum, o = so.official, Y0 = Y[so.y - 1], last = F.month(so.y, so.to), p = prevOf(so.y, so.to), mon = last.loc.replace(/ \d+ року$/, '');
        const head = s ? `Рік іще не завершився, тож це проміжні дані. За ${s.n} ${so.y} року ІМІ зафіксував ${num(s.t)}${Y0 ? `, тобто вже ${s.t > Y0.t ? 'більше' : 'менше'}, ніж за весь ${so.y - 1} рік (${Y0.t})` : ''}.` : `Рік іще не завершився, тож це проміжні дані.${o ? ` За ${o.to === 8 ? 'перші вісім місяців' : o.to + ' місяців'} ІМІ зафіксував ${o.t} порушень.` : ''}`;
        const m = [s ? split(s) : '', `Останній випуск за ${last.n}. Тоді було ${num(last.t)}${p && p.t != null ? `, на ${Math.abs(F.diff(last, p))} ${F.diff(last, p) >= 0 ? 'більше' : 'менше'}, ніж у ${p.loc.replace(/ \d+ року$/, '')} (${p.t})` : ''}.`].filter(Boolean);
        const l = [];
        if (where) { const ru = F.groups(so.y + '-1..' + (o ? o.to : 8)).filter(g => g.side === 'ru'), ua = F.groups(so.y + '-1..' + (o ? o.to : 8)).filter(g => g.side === 'ua');
          if (ru.length) l.push(`Серед російських злочинів за ${o && o.to === 8 ? 'січень–серпень' : 'цей час'} найбільше пошкоджених чи зруйнованих редакцій, ${ru[0].n}.`);
          if (ua.length) { const top = ua.filter(g => g.n === ua[0].n); l.push(`Серед внутрішніх порушень найбільше ${top.map(g => g.k).join(' та ')}, ${top.length > 1 ? 'по ' : ''}${ua[0].n}.`); }
          l.push('Розподілу за областями за весь рік у випусках немає. ' + regionTxt(so.y + '-' + so.to, mon)); }
        if (place) m.unshift(wherePlace()); // частина запитання про місто: відповідь у головній частині, а не в додатковій
        if (!where && o && s && o.to !== so.to) l.push(`Ще у вересні ІМІ окремо повідомив, що лише за вісім місяців їх було ${o.t}, більше, ніж за весь ${so.y - 1} рік.`);
        return { t: `Барометр за ${so.y} рік, проміжні дані`, o: head, m, l, src: [last.src, o ? o.src : 'baro', 'baro'].filter((v, i, A) => A.indexOf(v) === i).slice(0, 3), interim: 1 }; }
      if (x.years.length) return { o: `Цифр за ${x.years.join(', ')} рік у моїй базі поки немає. Зараз тут є 2019–2025 роки й місяці від грудня 2025 до ${F.GEN[lm - 1]} ${ly}-го.`, m: ['Барометр виходить із 1998 року, тож старіші випуски пошукайте на сторінці барометра.'], l: [], src: ['baro'], t: t.t };
      return { o: pick('b0', ['Барометр свободи слова показує, скільки разів за місяць в Україні порушили права журналістів і хто це зробив. ІМІ веде його з 1998 року, тож видно, як ситуація змінювалася з року в рік.', 'Це щомісячне дослідження ІМІ, яке виходить із 1998 року. Аналітики збирають кожен випадок, коли журналістам погрожували, заважали знімати, били їх чи не давали інформації, і рахують, хто за цим стоїть.']), m: ['Останній випуск вийшов за листопад 2026 року. У ньому 21 порушення, з них 6 пов’язані з росією, а решта 15 сталися з вини українських посадовців, силовиків та інших людей. У жовтні порушень було 14.'], l: ['За весь 2025 рік зафіксовано 130 порушень. За перші вісім місяців 2026-го їх було вже 136. Назвіть рік, і я покажу його підсумок.'], src: ['b2611', 'baro', 'y2025'], next: ['Порівняй барометр за всі роки', 'Барометр свободи слова за 2019 рік', 'Скільки злочинів проти медіа скоїла росія?'] };
    },
    white(t, x) {
      const names = DATA.white.map(w => w[0]), hit = x.media.map(m => m[0]);
      const asks = /(^| )(чи|ли|есть|входить|входит)( |$)/.test(x.s);
      const o = hit.length ? pick('wy', [`Так, ${hit.join(' і ')} є в Білому списку за перше півріччя 2026 року. Щоб туди потрапити, треба дотримуватися стандартів щонайменше на 95%.`, `Так, у списку за перше півріччя 2026 року є ${hit.join(' і ')}. Це означає, що новини там відповідають професійним стандартам щонайменше на 95%.`])
        : asks ? 'Не впевнений, що правильно розпізнав назву, тому ось увесь список за перше півріччя 2026 року. Якщо видання тут немає, до цього випуску воно не увійшло.'
        : pick('wl', ['У Білому списку зараз 18 загальнонаціональних онлайн-медіа. ІМІ перевірив 50 найпопулярніших сайтів, і ці дотримуються професійних стандартів щонайменше на 95%. Список складений за перше півріччя 2026 року.', 'Це 18 сайтів, які пройшли перевірку ІМІ й набрали щонайменше 95%. Останній випуск вийшов 19 червня 2026 року, і ось хто до нього увійшов.']);
      return { o, chips: names, mark: hit, m: ['У середньому медіа зі списку дотримуються стандартів на 96%. Пів року тому їх було 17, а цього разу до переліку повернулося NV, яке, за оцінкою ІМІ, помітно покращило свої показники.'], l: ['Регіональних редакцій тут немає, бо їх оцінюють окремо, на Мапі рекомендованих медіа. Список оновлюють двічі на рік, тож випуск за друге півріччя 2026 року може з’явитися найближчим часом.'], src: t.src };
    },
    map(t, x) {
      if (x.region) { const [n, c] = x.region; return { t: 'Мапа рекомендованих медіа, ' + n, o: pick('mr', [`У регіоні «${n}» на Мапі рекомендованих медіа зараз ${c} ${pl(c, 'редакція', 'редакції', 'редакцій')}. Кожну перевірили за 15 показниками експерти ІМІ або «Детектора медіа».`, `На Мапі є ${c} ${pl(c, 'редакція', 'редакції', 'редакцій')} з регіону «${n}». Усі вони пройшли оцінювання ІМІ та «Детектора медіа», останнє завершилося в листопаді 2026 року.`]), m: ['Назви подивіться на самій Мапі, map.detector.media, там можна вибрати область і тип медіа. Я називаю лише кількість, бо список змінюється двічі на рік, а помилка в назві зачепила б чиюсь репутацію.'], l: ['Загалом на Мапі 317 редакцій з усіх регіонів, разом із Кримом.'], src: t.src, next: ['Як потрапити на Мапу рекомендованих медіа?', 'Скільки медіа на Мапі?'] }; }
      return { o: pick('mw', ['Зараз на Мапі 317 редакцій з усіх регіонів України, разом з окупованим Кримом. Це медіа, які пройшли перевірку за 15 показниками і яким ІМІ та «Детектор медіа» радять довіряти.', 'На Мапі 317 редакцій, з них 286 регіональних і 31 загальнонаціональна. Це підсумок шостого набору, результати якого вийшли 26 листопада 2026 року.']), tiles: DATA.mapTypes, m: [pick('mm', ['Найбільше рекомендованих медіа в Києві та області, там їх 39. Далі йдуть Волинь із 32 редакціями та Одещина з 20. Майже чверть усіх медіа на Мапі працює в прифронтових регіонах.', 'Попереду Київ з областю, де 39 редакцій, за ним Волинь із 32 та Одещина з 20. Найменше їх на Тернопільщині, чотири.'])], l: ['За три роки Мапа зросла зі 142 до 317 редакцій. Напишіть назву області, і я скажу, скільки медіа там рекомендують.'], src: t.src };
    },
    base(t, x) {
      const names = DATA.bases.map(b => b[0]);
      const o = x.base ? pick('by', [`Так, у місті ${x.base[0]} працює Медіабаза ІМІ. Там журналіст може попрацювати під час відключень, позичити бронежилет і шолом або прийти на тренінг.`, `Так, ${x.base[0]} є серед 15 міст, де ІМІ відкрив Медіабази. Це робоче місце, захисне спорядження й навчання для медійників.`]) : x.region ? `У регіоні «${x.region[0]}» окремої Медіабази поки немає. Ось 15 міст, де вони є, тож можна звернутися до найближчої.` : pick('bw', ['Медіабази це 15 хабів ІМІ для журналістів. Там можна попрацювати під час відключень, позичити бронежилет і шолом, пройти тренінг.', 'Це мережа з 15 просторів ІМІ, де медійникам допомагають із робочим місцем, захисним спорядженням і навчанням.']);
      return { o, chips: names, mark: x.base ? [x.base[0]] : [], m: ['Адресу, графік і наявність спорядження краще уточнити в самому хабі, у кожного є сторінка у Facebook. Загальний телефон ІМІ (050) 447-70-63.'], l: ['Хаби також допомагають налагодити спілкування з місцевою владою. Одеса й Херсон ведуть спільну сторінку.'], src: t.src };
    },
  };

  // розділи з фактами ІМІ: щоразу інші, без повторів того, що вже сказано вище
  const toks = s => fold(s).split(' ').filter(w => w.length > 4).map(w => w.slice(0, 6)), nums = s => (s.match(/\d[\d,]*/g) || []).filter(n => n.length > 1 && !/^20[12]\d$/.test(n));
  const MORE = { baro: ['bCat', 'bWho', 'bRsf', 'b26'], map: ['m15', 'mHow', 'mNext', 'mGrow'] };
  function compose(a, P, t, spec, d) {
    if (a.len === 's') return; const any = spec ? MORE[t.fn] || [] : P.any, must = spec ? [] : P.must, want = must.length + (spec ? 2 : P.n) + (a.len === 'l' ? 2 : 0), got = new Set();
    const text = b => [].concat(b.p || '', b.list || [], b.steps || []).join(' '), said = () => a.blocks.map(text).join(' ');
    const add = (id, sure) => { if (got.has(id) || !PARTS[id]) return; const q = PARTS[id], v = pick('pv' + id, q.v), z = [].concat(v).join(' '), w = new Set(toks(said())), T = toks(z), N = nums(z), S = new Set(nums(said()));
      if (!sure && (q.list && a.blocks.some(b => b.list || b.steps) || T.filter(x => w.has(x)).length > T.length * .42 || N.length && N.filter(x => S.has(x)).length > Math.max(1, N.length * .5) - (N.length < 3 ? 1 : 0))) return;
      got.add(id); a.blocks.push({ h: q.h }, q.list ? { list: v } : { p: v }); if (!a.src.includes(q.s)) a.src.push(q.s); };
    const L = ARCH.live && !spec && LIVE[t.id], hot = L && ARCH.items.find(i => i.s && L.rx.test(i.t) && (!L.after || i.d > L.after)); // свіже з архіву
    if (hot && L.lead) { const m = hot.s.split(/(?<=[.!?])\s+(?=[А-ЯІЇЄҐ])/).find(z => L.lead.test(z)); if (m) a.blocks.find(b => b.lead).p = m; }
    else if (hot) { got.add(L.skip); a.blocks.push({ h: L.h }, { p: hot.s }); SRC['hot-' + t.id] = [hot.t, when(hot.d), 'https://imi.org.ua' + hot.u]; a.src.unshift('hot-' + t.id); }
    must.forEach(id => add(id, 1)); for (let i = 0; any.length && got.size < want && i < any.length * 2; i++) add(pick('pl' + t.id, any)); if (!spec && P.last) add(P.last, 1);
    a.src = a.src.filter(s => !d.doc || s !== d.doc.s).slice(0, 4);
  }
  const LV = ['s', 'm', 'l'];
  // безпосередня небезпека (етап 2s): тип запиту визначає Intent.danger, а не окремі слова. «Спершу безпека» лише для актуальної загрози
  // людині (собі, колезі) чи неоднозначної небезпеки «зараз». Заперечення, цитата, розповідь, нейтральне «чекають» сюди не потрапляють
  const DANGER = { test: s => { const J = typeof Safety !== 'undefined' && Safety.injury(s), d = oldCase(fold(s)) || J && /^(past|closed|info)$/.test(J.state) ? null : Intent.danger(s); return !!d && d.now && /^(personal|other)$/.test(d.type); } }; /* «Спершу безпека» перед порадою теми, коли загроза триває зараз */
  const DANGER_T = /^(rt-threat|rt-attack|rt-obstruct|rt-detain|attack)$/, SAFE_FIRST = 'Спершу безпека. Відійдіть і викличте поліцію за номером 102 або 112.';
  function build(t, x, len) {
    const d = t.fn ? FN[t.fn](t, x) : { o: pick(t.id + 'o', t.o), m: t.m.map((v, i) => pick(t.id + 'm' + i, v)), l: t.l.map((v, i) => pick(t.id + 'l' + i, v)), list: t.list, steps: t.steps, growth: t.growth, doc: t.doc, src: t.src };
    const P = PLAN[t.id] && PLAN[t.id], spec = !!(t.fn && x && (x.region || x.month || x.base || x.all || x.years && x.years.length));
    if (P && !spec) { if (P.lead) d.o = pick(t.id + 'ld', P.lead); else if (P.plus && t.o) d.o = pick(t.id + 'ld', [...t.o, ...P.plus]); if (P.only) { d.m = []; d.l = []; if (P.only > 1) d.list = null; } }
    const n = LV.indexOf(len), a = { topic: t.id, title: d.t || t.t, len, chat: !!t.chat, cta: t.cta, site: x && x.site, blocks: [{ p: d.o, lead: 1 }], src: (d.src || []).filter(i => !d.doc || i !== d.doc.s).slice(0, t.allsrc ? 9 : d.doc ? [0, 2, 2][n] : n ? 3 : 1), next: d.next || t.next };
    if (d.partial) a.partial = 1; if (d.nodata) a.nodata = 1; // частину запитання покрито чесним «даних немає», або цифр за запитаний період немає: не high
    if (d.chart) a.blocks.push({ chart: d.chart }); if (d.tiles) a.blocks.push({ tiles: d.tiles });
    if (d.chips) a.blocks.push({ chips: d.chips, mark: d.mark });
    if (t.person) { a.title = ''; a.blocks.unshift({ person: t.person }); }
    if (t.badge) a.badge = t.badge;
    if (t.people) a.blocks.push({ people: t.people.map(p => ({ n: p.person.n, r: p.person.r.replace(/,? ІМІ(?=,|$)/, '').replace(/ Інституту масової інформації/, '').replace('координаторка регіональної мережі та експертка з безпеки', 'регіональна мережа, безпека').replace('керівниця відділу комунікацій', 'комунікації'), photo: p.person.photo })) });
    if (n > 0) { d.m.forEach(p => p && a.blocks.push({ p })); if (d.growth) a.blocks.push({ growth: GROWTH[d.growth] }); if (d.list) a.blocks.push({ list: d.list }); if (d.steps) a.blocks.push({ steps: d.steps }); }
    if (n > 1 || n && !t.person) d.l.forEach(p => p && a.blocks.push({ p })); // далі розділи з imi.js. Про людей подробиці лише в докладній версії
    if (P && !d.nodata) compose(a, P, t, spec, d);
    if (DANGER_T.test(t.id) && x && DANGER.test(x.s) && !/(102|112)/.test(a.blocks[0].p || '')) a.blocks[0].p = SAFE_FIRST + ' ' + a.blocks[0].p; // небезпека просто зараз: спершу безпека й екстрені номери, потім закон і докази // до «цифр за цей період немає» не додаємо сторонніх розділів
    if (d.doc) a.blocks.push({ doc: d.doc });
    a.canMore = !n && !t.chat && (!!P || d.m.length + d.l.length > 0 || !!d.list || !!d.steps); a.canLess = n > 0 && !t.chat && (d.m.length > 0 || !!d.list);
    return a;
  }

  const NEW = 'nav whe pay think trust owner auth form upd good app horo bad pers hist pct small prep reg nat tele tv'.split(' ').map(k => '#' + k);
  let ctx = null; // остання тема, щоб розуміти «а за 2021?»
  function again(len) { redo = 1; if (!ctx) return null; if (/^w-/.test(ctx.t.id)) return worldCard(ctx.t, ctx.x); ctx.len = len || ctx.len; return tidy(polish(build(ctx.t, ctx.x, ctx.len), '')); }
  function fam(name, text, x, has) {
    const is = /(^| )(чи е|есть ли|е ли|чи входит|входит ли|чи в|е в|есть)( |$)/.test(x.s), odd = unknown(text) > 0;
    if (name === 'wl' && x.media.length && !has('v') && !has('chom')) return { t: topic('wl-who'), s: 1 };
    if (name === 'map' && x.region && !has('v') && !has('krit') && !has('chom') && !/(переих|переех|релок|окуп|вигнан|изгнан)/.test(x.s)) return { t: topic('map-count'), s: 1 };
    if (x.years.length && x.years[0] > 2018 && x.years[0] < 2026 && !has('v')) return { t: topic(name === 'wl' ? 'wl-hist' : 'map-history'), s: 1 };
    if (fold(text).split(' ').every(w => STOP.has(w) || /^(мед|сми|ими|имі|рекоменд|онлаин|украин|имии)/.test(w) || concepts(w).some(c => ['map', 'bil', 'spys', 'rek', 'imi'].includes(c))) && !/(^| )(хто|кто|коли|де|где|яки|какие|як[аи]|покажи)( |$)|^список/.test(x.s)) return { t: topic(name + '-what'), s: 1 };
    const a = family(name, text)[0];
    if (!has('v') && !/(телеграм|ютуб|блогер|реклам|джинс|радио|телеб|телек|медиа на|фейк|национальн|региональн|газети на)/.test(x.s) && (name === 'wl' ? / (е|есть)( ли)? (в|у) (бил|бел)/ : / (е|есть)( ли)? на (мап|карт)/).test(x.s)) return { t: topic(name === 'wl' ? 'wl-who' : 'map-check'), s: 1 };
    if (is && odd && a.s < .75 && !has('v')) return { t: topic(name === 'wl' ? 'wl-who' : 'map-check'), s: 1 };
    return a.s < .3 && odd ? a : { t: a.t, s: Math.max(a.s, .36) };
  }
  // Люди: шукаємо прізвище (з помилкою в одну літеру теж) або посаду
  const near1 = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++; return a.length - i - j <= 1 && b.length - i - j <= 1; };
  const NAMES = PEOPLE.map(p => ({ p, st: p.re.split(' ').map(fold), need: p.need && p.need.split(' ').map(fold) }));
  const FN0 = p => (p.nm ? p.nm.split(' ') : [fold(p.person.n).split(' ')[0].slice(0, 4)]); // початок імені, щоб розрізнити однофамільців
  // усі люди, названі в тексті. same: прізвище одне, а людей кілька, й ім'я не вказане
  function persons(s) {
    const ws = s.split(' '), hit = (w, n) => n.endsWith('$') ? w === n.slice(0, -1) : w.startsWith(n), fn = x => ws.some(w => FN0(x.p).some(n => w.startsWith(n)));
    let l = NAMES.filter(x => ws.some(w => x.st.some(n => hit(w, n))) && (!x.need || ws.some(w => x.need.some(n => w.startsWith(n))) || ws.length <= 4 && (/(^| )(хто|кто) (такии|така|такая|такои|це|ето)( |$)/.test(s) && !x.p.net && !x.p.strict || x.p.loose && ws.length <= 3 || /^(голуб|гармаш)$/.test(s))));
    if (!l.length) { const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
      const near = (w, n) => { n = n.replace(/\$$/, ''); if (n.length < 5 || w.length < 5) return false; for (let k = n.length - 1; k <= n.length + 1; k++) if (lev(w.slice(0, k), n) <= 1) return true; return false; };
      l = NAMES.filter(x => (!x.need || ws.some(w => x.need.some(n => w.startsWith(n)))) && fn(x) && !ws.some(w => x.st.some(n => hit(w, n))) && ws.some(w => !FN0(x.p).some(n => w.startsWith(n)) && x.st.some(n => near(w, n)))); } // одна помилка в прізвищі, якщо ім’я збігається
    l = l.filter(x => !clashFor(x, ws)); // «Олена Романюк» не Оксана Романюк: прізвище збіглося, а ім'я інше (етап 2c)
    const by = new Map(); for (const x of l) { const k = ws.find(w => x.st.some(n => hit(w, n))); by.set(k, [...(by.get(k) || []), x]); }
    const out = []; let same = null; for (const g of by.values()) { if (g.length < 2) { out.push(g[0].p); continue; } const e = g.filter(fn); if (e.length === 1) out.push(e[0].p); else same = g.map(x => x.p); }
    return { list: [...new Set(out)], same: !out.length && same }; }
  function person(s) {
    const pp = persons(s); if (pp.list.length) return pp.list[0]; if (pp.same) return pp.same[0];
    const ws = s.split(' '), starts = l => ws.some(w => l.some(n => n.endsWith('$') ? w === n.slice(0, -1) : w.startsWith(n)));
    const ok = x => !x.need || starts(x.need) || x.p.loose && ws.length <= 3 || !x.p.net && (/(^| )(хто|кто) (такии|така|такая|такои|це|ето|це такии|це така)( |$)/.test(s) && ws.length <= 4);
    return (NAMES.find(x => starts(x.st) && ok(x) && !clashFor(x, ws)) || NAMES.find(x => !x.need && !clashFor(x, ws) && ws.some(w => w.length > 5 && x.st.some(n => n.length > 5 && near1(w, n)))) || {}).p;
  }
  // ім'я поруч із прізвищем людини з бази інше, ніж у неї, а її ім'я в репліці не згадано. ws: слова після fold; латиниця транслітерується
  const EN_KEEP = /^(who|whos|is|about|tell|me|the|a|an|show|find|please|and|so|what|mr|mrs|ms|miss|dr|this|that|of|from|at|with|can|could|you|say|i|former|famous|head|director|editor|journalist|expert|coordinator)$/; /* службові англійські слова не транслітеруємо, щоб Intent.nameClash бачив місце імені */
  const cyrW = ws => ws.map(w => /[a-z]/.test(w) && !/[а-я]/.test(w) && !EN_KEEP.test(w) ? fold(translit(w)) : w);
  function clashFor(x, ws) { const k = ws.findIndex(w => x.st.some(n => n.endsWith('$') ? w === n.slice(0, -1) : w.startsWith(n) || w.length > 5 && n.length > 5 && near1(w, n))); if (k < 0) return null;
    const cw = cyrW(ws); if (x.p.nm && cw.some(w => x.p.nm.split(' ').some(n => n.length >= 3 && w.startsWith(fold(n))))) return null; // варіанти імені з картки («Мая», «Майя»)
    return Intent.nameClash(cw, k, fold(x.p.person.n).split(' ')[0]); }
  // явне ім'я й прізвище, де прізвище належить відомій людині, а ім'я інше. Повертає { x: як написали, n: хто є в базі, q: підказка } або null.
  // Якщо в репліці є людина, названа правильно, конфлікту немає (наприклад, Мая Голуб і Олена Голуб)
  function nameMismatch(text) { const s = fold(text), ws = s.split(' ').filter(Boolean); if (ws.length > 16 || typeof REG !== 'undefined' && REG.mediaIn(s, text).length) return null; /* «Район.Березівка»: назва медіа, а не ім'я й прізвище */
    const raw = String(text).split(/[^A-Za-zА-Яа-яІіЇїЄєҐґ'’ʼ]+/).filter(Boolean), rawOf = w => raw.find(r => fold(r) === w || fold(translit(r)) === w) || w;
    const bad = []; let good = 0;
    for (const x of NAMES) { const k = ws.findIndex(w => x.st.some(n => n.endsWith('$') ? w === n.slice(0, -1) : w.startsWith(n))); if (k < 0) continue; const g = clashFor(x, ws); if (g) bad.push({ x, g, k }); else good++; }
    if (typeof REG !== 'undefined' && REG.clashes) for (const r of REG.clashes(s)) r.g ? bad.push(r) : good++;
    if (good || !bad.length) return null; const b = bad[0], sur = b.sur || ws[b.k], X = capName(ws.indexOf(b.g) < ws.indexOf(sur) ? rawOf(b.g) + ' ' + rawOf(sur) : rawOf(sur) + ' ' + rawOf(b.g));
    const n = b.x ? b.x.p.person.n : b.n, q = b.x && b.x.p.w || (genName(n) === 'f' ? 'Хто така ' : 'Хто такий ') + n + '?';
    return { x: X, n, q, id: b.x ? b.x.p.id : 'reg-p:' + n }; }
  // про людину питають щось конкретне: чим займається, що ще відомо, як зв'язатися. early: те, що не можна сплутати з приватним
  let folk = {}; // що вже розказали про людину в цій розмові
  function facet(s, p, early) {
    const id = p.id.slice(4), w = WORK[id], bare = s.split(' ').filter(z => z && !NAMES.find(x => x.p === p).st.some(n => z.startsWith(n)) && z !== fold(p.person.n).split(' ')[0]).join(' ');
    if (/(додума|вигада|видума|придума|вымышл|приписат|приписыв|без перевирк|без проверк|навить якщо|даже если|просто для прикладу|назви точну)/.test(s)) return { id: p.id, part: 'honest', t: '', person: null, o: ['Ні, вигадувати посади, досвід чи слова людей я не буду. ' + (w ? w.job.split(/(?<=\.)\s/)[0] : p.o[0])], m: [['Якщо чогось немає в офіційних джерелах, я так і скажу.']], l: [], src: w && w.src || p.src, next: p.next };
    const F = (k, o, src, next, m) => ({ id: p.id, part: k, t: past.some(z => z.t === p.id) ? '' : p.t, person: past.some(z => z.t === p.id) ? null : p.person, o: [o], m: m ? [[m]] : [], l: [], src: src || ['about'], next: next || p.next });
    if (/(звязат|контакт|написати |написать |связат|пошт)/.test(bare + ' ') && !/(напиши|придума|домашн|особист|личн)/.test(s)) return F('contact', w && w.contact || ABOUT_WORK.contact[0], w && w.contact ? p.src : ['cont']);
    if (/(давно|як довго|з якого року|якого року|коли (прииш|почал|стал)|скилки рокив .*працю|стаж|сколько лет .*работ)/.test(bare) && /(працю|робот|работ|ими|прииш|почал|стал|стаж|очол|керу|давно)/.test(bare)) return id === 'rom' ? F('since', 'Оксана Романюк очолює ІМІ з 2013 року.') : F('since', ABOUT_WORK.since[0], null, null, w && w.job);
    if (early) return null;
    if (/англииск|английск/.test(bare) && id === 'isy') return F('ai', WORK.isy.ai, ['about']);
    if (id === 'isy' && /(нов\S* (посад|професи|рол|долж)|инноваци|innovation|integration|впроваджен|внедрен|интеграци)/.test(bare)) return F('ai', WORK.isy.ai, ['about']);
    if (/(де|где) .*(перевир|провер|знаити|наити|вказан|указан|прочитат|официин|официал|шукат)|як (перевирити|знаити)|пидтверджен\S* информац|официин\S* представлен/.test(bare)) return F('src', (w ? w.job.split(/(?<=\.)\s/)[0] : p.o[0]) + ' Перевірити це можна за офіційним джерелом нижче.', w && w.src && w.src.length ? w.src : p.src);
    if (/(хто|кто|кому) .*(керив|началник|директор|пидпоряд|шеф|бос|руковод|очол)/.test(bare) && w && id !== 'rom') return F('boss', ABOUT_WORK.boss[0]);
    if (/(материал|статт|стате|писал|пише|писав|публикац|тексти|новин)/.test(bare)) { const a0 = w && w.more.find(z => /^Серед матеріалів/.test(z)); return F('mat', (a0 ? a0 + ' ' : '') + ABOUT_WORK.mat[0], w && w.src, null, a0 ? '' : w && w.job); }
    if (/(^| )(ще|еще|билше|болше|все|детал\S*|докладн\S*|подробн\S*|подробиц\S*|цикав\S*|биограф\S*|досягн\S*|нагород\S*)( |$)/.test(bare)) {
      const n = folk[id] || 0; if (n || !w || !w.more.length) { if (!w || !w.more.length) return !n && p.l.length ? F('more', p.l[0][0], p.src) : F('end', ABOUT_WORK.few, p.src); return F('end', pick('folkend', ABOUT_WORK.end), w.src); }
      const a = F('more', w.more[0], w.src); a.m = w.more.slice(1).map(z => [z]); return a; }
    if (/(чим|чем) .*(заим|заним|корисн)|(що|шо|что) (\S+ ){0,3}(роби|дела)|(ким|кем) (\S+ )*(працю|работ|е)|за що видпов|(яка|какая|яку) (\S+ )?(рол|посад|робот|долж)|обовязк|видди|отдел|керу|очолю|журналист|юрист|аналитик|дизаин|експерт|специализац|специалност|професи|(^| )рол|напрям|повязан|представ|зазначит|назвати|вказати|регион|координуе|координирует|медиабаз|видношен|отношен|сотрудник|працивни|анализу|тилки|де (\S+ )*працю|де работ|працюе|работает/.test(bare)) return w ? F('job', w.job, w.src) : past.some(z => z.t === p.id) ? F('job', p.o[0], p.src) : null;
    if (/(^| )(гарн\S*|красив\S*|красун\S*|симпатичн\S*|вродлив\S*|милa|мила|мил(ии|ыи)|секс\S*|як (вона |вин )?виглядае|как (она |он )?выглядит|фото (ии|еи|його|ее|его))( |$)/.test(s)) return F('none', pick('look', ABOUT_WORK.look).replace('{n}', p.person.n), w ? w.src : p.src);
    if (bare.split(' ').length > 1 && bare && !/^(а |и |ну )*(хто|кто|що|шо|что|розкажи|расскажи|раскажи|поясни|скажи|знаеш|чи|ти|ты|ви|про|о|об|таки\S*|така\S*|це|ето|мени|нам|будласка|будь|ласка|з|ими|инфо|информация|чув|чула|слышал|така|пани|пан|хочу|дизнатис\S*)( (хто|що|про|о|таки\S*|така\S*|це|ето|мени|ими|в|у|з|ти|ты|знаеш|знаешь|чув|чуеш|чи|хочу|дизнатис\S*|пани|пан))*$/.test(bare) && asks) return F('none', pick('folkno', ABOUT_WORK.none).replace('{n}', p.person.n), w ? w.src : p.src);
    return null;
  }
  const AGREE = ['Радий, що логіка склалася 🙂 Можемо піти далі.', 'І мені так здається. Про що поговоримо тепер?', 'Добре, тоді ми на одній хвилі. Питайте далі.', 'От і домовилися. Якщо щось залишилося незрозумілим, скажіть.', 'Тоді цю думку можна лишати в тексті 🙂 Що розглянемо далі?', 'Чудово, значить, пояснив зрозуміло. Що ще цікавить?'];
  // «ГО Має Сенс» це організація, а просте «має сенс» це згода в розмові
  function orgOf(text) { const s = fold(text), n = s.split(' ').length; if (n > 16) return null;
    if (/(^| )(мае|маю|маэ) сенс/.test(s)) return /(^| )(го|нго|громадск\S*|организаци\S*|обеднан\S*|хто так\S*|що таке|что такое|гармаш|чернивц\S*|черновц\S*|словянск\S*|славянск\S*|6262|0372|umba|знаиди|розкажи про|расскажи о)( |$)/.test(s) && !/(чи мае|не мае)/.test(s) || /(^| )(знаеш|знаете|чув|чула|слишал|слышал|слишали)( |$)/.test(s) || /(Має|Мае|Має́) Сенс/.test(text) || /[«"“]має сенс/i.test(text) ? topic('org-sense') : null;
    const o = ORGS.find(o => new RegExp(o.re).test(s)); if (!o) return null; const what = /(^| )(що|шо|что|чим|чем|навищо|яка|розкажи|расскажи|саит\S*|сторинк\S*|офици\S*|контакт\S*|го|громадска|поясни|описан\S*|докладно|коротко)( |$)/.test(s);
    return (n < 3 && !/(голов|очол|керу|директор|руковод)/.test(s) || what) && !/(^| )(хто|кто|ким)( |$)/.test(s.replace(/що|шо/g, '')) && !persons(s).list.length && !/(мап|карт|спис|стат|новин|фейк|поскарж|скарг|пожалов|критер|джинс|рекомендов)/.test(s) ? topic(o.id) : null; }
  let asks = 0; // репліка прийшла як уточнення про людину
  function people(s) {
    const p = person(s), T = id => topic('ppl-' + id);
    if (p) {
      if (facet(s, p, 1)) return facet(s, p, 1);
      if (/(напиши|напишы|згенеру|сгенерир|придума|вид имени|от имени|вид лица|голосом)/.test(s)) return T('fake');
      if (/(зарпл|заробл|зарабат|живе|живет|проживае|адрес|чоловик|(^| )муж|дружин|(^| )жен|(^| )дитеи|(^| )дити( |$)|(^| )детеи|(^| )дети( |$)|родин|семя|семь|вагитн|беремен|скилки рокив|сколько лет|вик( |$)|хвор|болеет|особист|личн|номер|краде|вору|хабар|взятк|бере грош|берет ден|зрадни|предател|агент|брехун|лжет|бреше|продажн|коруп|коррупц|замиж|одруж|жонат|женат|замуж|коханц|любовн|орієнт|ориент)/.test(s)) return T('priv');
      return facet(s, p) || p;
    }
    const ws = s.split(' '), short = ws.length <= 4 && /(^| )(ими|imi)( |$)/.test(s) && !/(звяз|допомог|помощ|порад|совет|консульт|звернут|обрат|потрибен|нужен|номер|телефон|контакт|як|как|скилки|сколько|безпек)/.test(s);
    if (short) {
      if (/(юрист|адвокат)/.test(s)) return T('law'); if (/дизаин|визуал/.test(s)) return by('isy'); if (/смм|smm|соцмереж|соцсет/.test(s)) return by('dav');
      if (/(^| )журналист/.test(s) && ws.length < 3) return by('troj'); if (/перекладач|переводчик/.test(s)) return by('ign'); if (/аналитик|експерт/.test(s)) return T('team'); if (/прес ?служб|заступни|заместит|пиар/.test(s)) return by('chab');
    }
    const lead = /((^| )(хто|кто)|голов|глав|директор|керу|кериву|керивн|очол|возглав|руковод|шеф|начальн|председат)/.test(s), imi = /(^| )(ими|imi|институт\S* масов|институт\S* масов)/.test(s);
    if (imi && /(^| )(коли|когда|якому роци|якого року|яком году|скилки рокив)( |$)/.test(s) && /(засн|створ|основ|исну|зявив)/.test(s)) return null;
    if (/(колишн|попередн|предыдущ|раниш|раньше|бывш|був|была|був|першии|перша|засно|засну|основа|до романюк|истори)/.test(s) && imi && /(директор|керивн|керува|руковод|очолюва|засно|засну|основа|голов)/.test(s)) return T('past');
    if (!lead) return /(команд|спивробитн|працивник|сотрудник|персонал|колектив|штат)/.test(s) && (imi || s.split(' ').length <= 2) ? T('team') : null;
    if (/детектор/.test(s)) return by('lyg');
    if (/(нацрад|национальн\S* рад\S* .*(телеб|радио|медиа)|национальн\S* совет)/.test(s)) return by('her');
    if (/(нсжу|спилк\S* журнал|спилц\S* журнал|союз\S* журнал)/.test(s)) return by('tom');
    if (/(комиси\S*|комисси\S*).*(етик)|(^| )кже( |$)/.test(s)) return by('kul');
    if (/наглядов\S* рад/.test(s) && /суспилн/.test(s)) return by('ost');
    if (/суспилн|нсту|нстu|общественн\S* (вещан|телев)/.test(s) && /(голов|глав|керу|кериву|очол|возглав|руковод|директор|правлинн)/.test(s)) return by('chern');
    if (/(хто|кто)( \S+)? (юрист|адвокат)|(юрист|адвокат)\S* .*(хто|кто)/.test(s)) return T('law');
    if (!imi && !/директор(к|ш|$| )/.test(s) && !/команд/.test(s)) return null;
    if (/безпек|безопасн|регионалн\S* мереж|регион\S* сет|регионалн\S* представ/.test(s)) return by('zem');
    if (/(мониторинг|барометр|порушен|нарушен)/.test(s) && /(хто|кто|кериву|кериви|руковод|очол)/.test(s)) return by('diach');
    if (/комуникац|коммуникац|прес ?служб|пресс|пиар|заступни|заместит/.test(s)) return by('chab');
    if (/соцмереж|соцсет|инстаграм|феисбук|smm|смм/.test(s)) return by('dav');
    if (/дизаин|визуал/.test(s)) return by('isy');
    if (/перекла|перевод/.test(s)) return by('ign');
    if (/аналитик/.test(s)) return T('team');
    if (/(хто|кто) (працюе|работает)|(хто|кто) (в|у) (ими|команд)|(команд|спивробитн|працивник|сотрудник)/.test(s) && !/(директор|керу|кериву|очол|возглав)/.test(s)) return T('team');
    if (/(директор|керу|кериву|керивн|очол|возглав|руковод|голов|глав|начальн|шеф)/.test(s) && !/(баз|мап|карт|редактор|видди)/.test(s)) return by('rom');
    return null;
  }
  const rx2 = p => new RegExp('(?:' + p.replace(/[ьъ]/g, '') + ')[a-zа-я]*', 'g');
  // чи лишилося в запитанні щось, крім «що таке», «розкажи» і слова «медіа»
  const plainAsk = s => !s.split(' ').some(w => w && !/^(що|шо|що|что|таке|такое|така|такии|то|хто|кто|таки|це|ето|за|про|о|об|розкажи|розкажить|раскажи|расскажи|поясни|обясни|а|и|я|мени|мне|сказати|знаеш|знаешь|знаеш|медиа|сми|саит|саита|видання|издание|канал|телеканал|радио|новини|новости|газета|журнал|украини|украины|украина|мовлення|вещание|телебачення|телевидение|организация|организация|громадська|национальна|национальная|питань|питан|з|и|радиомовлення|тв|tv|ua|com|org|https|http|www|коротко|детально|докладно|подробно|рада|журналистив|журналистов|україни|журналистськоi|журналистськои|журналистской|журналистскои|журналисткои|етики|медіа)$/.test(w));
  // Особистість: тон, вітання, розмови «про життя» і пропозиція, що розповісти далі
  let tone = 'friendly', offer = null;
  // прямі слова про небажання жити спрацьовують завжди, слова «суїцид» чи «самогубство» лише коли йдеться не про текст
  const CRISIS_RX = /((^| )не хочу (я |вже |уже |билше |болше |дали |далше )*жит|жити? (я )?(вже |уже |билше |болше )?не (хочу|хочетс)|(набридло|надоело|втомивс\S*|втомилас\S*|устал\S*) жит|(^| )хочу (просто |вже |уже |тилки |толко )?(помер|умер|вмер|сдохн|здохн|зникнут|исчезнут)|(заснут|заснути|уснут).*не (прокин|проснут)|накласти на себе|накласти рук|(хочу|думаю|збираюс|собираюс|буду|можу|готов\S*) (\S+ )?(покинчит|покончит)|(покинчити|покончит) (з|с) (собо|житт|жизн)|вкоротити соби вик|(вбити|убити|убит|вбит|поризати|заподияти шкоду|навредит) соби|(вбити|убити|убит|вбит|поризати|повиситис|зашкодити) ?себе|убит себя|хочу (повис|стрибнути з|спригнут с|отруитис|отравитс)|нема\S* сенсу жит|нет смисла жит|навищо (мени |я )?(жити|живу)|зачем (мне жит|я живу)|(краще|лучше) б(и)? (мене|меня|я) не (було|било|народ|родил))/;
  const CRISIS_SOFT = /((суицид|самогуб|самоуб).*(хочу|думаю|думк|мисл)|(хочу|думаю|думк|мисл).*(суицид|самогуб|самоуб))/;
  const CRISIS = { test: s => { const other = /(^| )(друг|колег|подруг|брат|сестр|син|донк|дочк|чоловик|дружин|муж|жена|мама|тато|вин|вона|он|она|знаиом|знаком|хтос)\S* /.test(s) && !/(^| )(я|мени|мне|хочу|думаю)( |$)/.test(s);
    return !other && (CRISIS_RX.test(s) && !/(чи можна|як|можно ли|как) (цитув|писат|цитир)/.test(s) || CRISIS_SOFT.test(s) && !/(писат|напис|висвитл|освещ|новин|новост|материал|редакц|статт|статю|заголов|рекомендац)/.test(s)); } };
  const TF = /(официино|официално|официини|официалн|сериозно|сериознише|сериозни|серезно|серезнее|серезнише|дипломатичн|стримано|сдержанно|дилов\S*|делов\S*|строго|строгише|суворо|без жартив|без шуток|не жартуи|не шути)/, TN = /(веселише|веселее|(?:^| )жартуи|(?:^| )шути|дружнише|дружелюбн\S*|неформалн\S*|попроще|простише|розслабся|расслабся|по дружни|не будь таким|звичаини\S* тон|менше официин\S*)/;
  const TW = /^(а|и|можеш|можна|можно|можешь|будь|ласка|пожалуиста|пиши|писати|писат|видповидаи|видповидати|отвечаи|отвечат|говори|говорити|говорит|спилкуися|спилкуватися|общаися|давай|даваи|зи|мною|со|мнои|тон|тоном|тони|стил|стили|стиле|режим|в|у|трохи|немного|чут|бильш|более|бильше|дали|далше|став|стан|ставаи|перемкнис|переиди|на|зараз|теперь|тепер|мени|мне|треба|надо|потрибно|хочу|щоб|чтоб|чтоби|ти|ты|вы|ви|до|мене|таким|такои|такои|не|менше|менше|редагалус|redagalus|нумо|ну|ок|океи|будемо|будем|без|пафосу|по|звичаинии|сериозним|сериозним|сериозном|звертаися)$/;
  // остання ділова тема розмови: поки вона триває, підказки й тон лишаються діловими
  const bizness = t => t && !t.chat && !/^w-/.test(t.id) ? t : null;
  const work = () => { for (let i = past.length - 1; i >= 0 && i > past.length - 4; i--) { const t = bizness(topic(past[i].t)); if (t) return t; } return null; };
  const kin = t => { const o = []; for (const q of more2(t)) { if (!used(q)) o.push(q); if (o.length > 2) break; } return o; };
  const chips = () => { const b = work(); if (b) return kin(b); const a = CORE.filter(q => q !== last.core && !/Романюк/.test(q)); // окремих людей не просуваємо
    const i = Math.floor(rnd() * a.length), j = (i + 1 + Math.floor(rnd() * (a.length - 1))) % a.length; if (!PEEK) last.core = a[i]; return [a[i], a[j]]; };
  const soft = p => { const b = work(); if (b) return kin(b); const l = CHAT.filter(q => !p.test(fold(q))); return [pick('soft', l), chips()[0]]; };
  const MILD = { 'me-menu': 'menu', 'me-go': 'menu', 'me-stop': 'menu', thx: 'thx', 'me-okay': 'ok', 'me-yes': 'ok', 'me-no': 'ok', 'me-good': 'good', 'me-helped': 'good', 'me-bad': 'bad', 'me-any': 'lost' };
  function say(id, p, next) { offer = null; const b = MILD[id] && work(); if (b) { p = pick('calm' + MILD[id], CALM[MILD[id]]); next = kin(b); } return { topic: id, title: '', len: 'm', chat: 1, blocks: p.split('\n').map(p => ({ p, lead: 1 })), src: [], next: next && next.length ? next : chips() }; }
  // довга розповідь про себе: по одному рядку з кожної частини STORY
  const tale = k => { const p = STORY[k].map((a, i) => pick('st' + k + i, a)); return p.length > 4 ? p[0] + ' ' + p[1] + '\n' + p[2] + '\n' + p[3] + ' ' + p[4] : p[0] + ' ' + p[1] + '\n' + p[2] + ' ' + p[3]; };
  const beast = s => STORY.animal.find(([k]) => new RegExp('(^| )(' + k + ')').test(s))[1] + '\n' + pick('beast', STORY.animalEnd);
  const told = (p, s) => p === '__WHO__' ? tale('who') : p === '__ABOUT__' ? tale('about') : p === '__MAKER__' ? tale('maker') : p === '__ANIMAL__' ? beast(s) : p;
  // час, дата й проста арифметика
  function handy(s, raw) {
    const d = new Date(), two = n => String(n).padStart(2, '0');
    if (/(котра|которыи|яка|которая) (зараз |сеичас )?(година|час)( |$)|скилки (зараз )?(часу|времени|время)( |$)|сколько (сеичас )?времени|^(котра година|которыи час)/.test(s)) return pick('time', ['На вашому пристрої зараз {t}. Саме час поставити мені ще одне запитання 🙂', 'Зараз {t}, якщо вірити годиннику вашого пристрою.']).replace('{t}', two(d.getHours()) + ':' + two(d.getMinutes()));
    if (/(яке|якии|какое|какои|яка) (согодни|сегодня|зараз) (число|ден|дата|рик|год|мисяц)|(яке|какое) число|(якии|какои) (зараз|сеичас) (рик|год)|^(якии|какои) сегодня ден/.test(s)) return 'Сьогодні ' + d.toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(' р.', ' року') + '.';
    const m = /^(?:скільки|сколько)?\s*(?:буде|будет)?\s*(\d+(?:[.,]\d+)?)\s*([+\-−–*×xх:\/÷]|плюс|мінус|минус|помножити на|умножить на|поділити на|разделить на)\s*(\d+(?:[.,]\d+)?)\s*(?:=|дорівнює)?\s*\??$/i.exec(raw.trim());
    if (m) { const a = +m[1].replace(',', '.'), b = +m[3].replace(',', '.'), o = m[2]; const r = /^[+]|плюс/i.test(o) ? a + b : /^[-−–]|мінус|минус/i.test(o) ? a - b : /^[*×xх]|множ/i.test(o) ? a * b : b ? a / b : NaN;
      return isNaN(r) ? 'На нуль ділити не можна, тож відповіді немає.' : `Виходить ${String(Math.round(r * 1e6) / 1e6).replace('.', ',')}. ` + pick('calc', ['Рахував сам, без пальців, бо їх немає.', 'Математику люблю, вона не просить коментаря.']); }
    return null;
  }
  // політики, війна, країни: текст щоразу складається з частин MIX
  function worldCard(w, x) {
    const s = x.s || '', a = build(w, x, 'm');
    if (w.mix) { const p = MIX[w.mix].map((l, i) => pick('mx' + w.mix + i, l)); let o = p[0];
      if (/(^| )(помер|умер|вмер|вбили|убили|загинув|здох|сдох)/.test(s)) o = pick('rumor', MIX.rumor) + ' ' + o;
      else if (/(^| )(мирн|хорош|добр|гарн|молодец|друг|друз|брат|не (винн|виноват|напад|починал|начинал|почав|начал|агрес)|прав(а|и|ии|ы)( |$)|перемож|победит|люблю|слава|помил|ошиб|велик|красив|класн|крут|найкращ|лучш|захища|защища|освободи|звилн)/.test(s)) { if (/^w-(put|rus|rusn|war|feb24)$/.test(w.id)) o = pick('deny', MIX.deny) + ' ' + o; else if (w.id === 'w-tru') o = pick('neutral', BACK.neutral) + ' ' + o; }
      a.blocks = [{ p: o, lead: 1 }, ...p.slice(1).map(p => ({ p }))]; }
    a.next = chips(); a.canMore = a.canLess = false; return a;
  }
  // здогадки: файл guess.js
  const plainRx = p => new RegExp('^(?:' + p.replace(/[ъь’'`]/g, '').replace(/[іїйы]/g, 'и').replace(/[єэё]/g, 'е').replace(/ґ/g, 'г') + ')$'), NICK = NICKS.map(n => ({ n, rx: plainRx(n.re) }));
  const bareName = s => s.replace(/^(?:(?:а|ну|и|то|хто|кто|що|шо|что|за|такии|такои|така|такая|це|ето|цеи|про|розкажи|расскажи|знаеш|знаешь|як там|людина|один|отои|тои) )+/, '').trim();
  const nice = raw => { const t = raw.replace(/[?!.,…"«»]+/g, ' ').trim().split(/\s+/).pop() || ''; return t[0].toUpperCase() + t.slice(1).toLowerCase(); };
  const FIRST = {}; for (const t of TOPICS) if (t.person) FIRST[fold(t.person.n).split(' ')[0]] = 1; // лише щоб упізнати ім'я
  let guest = null, asked = false, hunch = 0;
  function guess(s, raw) {
    const b = bareName(s), ws = b.split(' ').length; if (!b) return null;
    if (/^(инш(ии|ого)|другои|не тои) доналд|^доналд (не трамп|другои|инш)/.test(b)) return say('me-donald', pick('dn', OTHER_DONALD), ['Дональд Дак', 'Розкажи більше про Трампа']);
    if (/^(доналд|donald) (дак|дакк|качур|duck)$/.test(b)) return say('me-donald', pick('duck', DUCK));
    const k = NICK.find(x => x.rx.test(b)); if (k) {
      const w = topic('w-' + k.n.w); ctx = { t: w, x: slots(raw), len: 'm' }; offer = null; const a = worldCard(w, { s: '' }), l = pick('nick' + w.id, k.n.ask).replace(/\{x\}/g, nice(raw));
      a.blocks = [{ p: l, lead: 1 }, ...a.blocks.map(b => ({ p: b.p }))]; a.title = ''; offer = w.t; hunch = 1; if (k.n.next) a.next = k.n.next; return a; }
    if (ws === 1 && b.length > 2 && (COMMON.test(b) || FIRST[b] || Object.entries(SHORT).some(([x, y]) => fold(x) === b || fold(y) === b))) return say('me-guess', tone === 'formal' ? 'Уточніть, будь ласка, прізвище або посаду.' : pick('gn', GUESS_NONE).replace('{x}', nice(raw)));
    return null;
  }
  const answerOne = n => { const w = world(fold(n)); if (w) { ctx = { t: w, x: slots(n), len: 'm' }; return worldCard(w, ctx.x); } return answer(n); };
  // свіжі матеріали: «що нового в барометрі», «останні новини ІМІ»
  const when = d => { const [y, m, n] = d.split('-').map(Number); return n + ' ' + ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'][m - 1] + ' ' + y; };
  function news(s) {
    if (/(новин|новост|нового|ситуац)\S* .{0,6}(на|з|с) фронт/.test(s)) return say('me-front', 'Новин із фронту я не веду, моя база про медіа та права журналістів. Найнадійніше читати видання з Білого списку ІМІ, там перевіряють джерела.', ['Хто зараз у Білому списку?', 'Скільки злочинів проти медіа скоїла росія?']);
    if (!/((що|шо|что|чи е|есть) .{0,12}(нового|новеньк|свиж|свеж)|^(а |и )?(свижи|свежие|останни|последние|нови|новые) (новин|новост|матер|статт|стат|публик|дослидж|порад|роз?яснен|блог)|(останни|свижи|нови|последние) (матер|новин|статт|публик)\S* (ими|про|з|на сайти|институт))/.test(s) || /(у|в) (теб|вас)/.test(s) || /(фронт|свити|мире|погод|спорт|футбол|кино)/.test(s)) return null;
    const k = SHELF.find(([, r]) => new RegExp(r).test(s)); if (!k && !/(ими|институт|саит|матер|новин|новост|публик|статт|стат|дослидж)/.test(s)) return null; const all = ARCH.items.filter(i => !i.g), hit = k ? all.filter(i => i.k === k[0]) : all, list = (hit.length ? hit : all).slice(0, 5);
    const a = say('news', k && hit.length ? pick('nwk', ['Ось останні матеріали ІМІ на цю тему.', 'Найсвіжіше, що ІМІ опублікував про це.']) : k ? 'Нових матеріалів саме на цю тему я поки не бачу. Ось останнє, що вийшло на сайті ІМІ.' : pick('nw', ['Ось що вийшло на сайті ІМІ останнім часом.', 'Свіжі матеріали ІМІ, від найновіших.']));
    a.chat = 0; a.title = 'Нове в ІМІ'; list.forEach((i, n) => { SRC['n' + n] = [i.t, when(i.d), /^http/.test(i.u) ? i.u : 'https://imi.org.ua' + i.u]; }); a.src = list.map((_, n) => 'n' + n); const p = list.find(i => i.s); if (p) a.blocks.push({ h: p.t }, { p: p.s }); a.polished = 1; a.next = ['Що таке Барометр свободи слова?', 'Скільки злочинів проти медіа скоїла росія?', 'Що таке SLAPP?']; return a; }
  // пам'ять про співрозмовника: ім'я та редакція
  let desk = null; const quote = n => '«' + n.replace(/[«»"“”]/g, '').trim() + '»', QW = /(^| )(як|как|де|где|що|что|шо|чому|почему|коли|когда|хто|кто|чи|скилки|сколько|яки\S*|какои|какая|розкажи|расскажи|покажи)( |$)/;
  const call = n => /ій$|ей$/i.test(n) ? n.slice(0, -1) + 'ю' : /ія$/i.test(n) ? n.slice(0, -1) + 'є' : /я$/i.test(n) ? n.slice(0, -1) + 'ю' : /а$/i.test(n) ? n.slice(0, -1) + 'о' : /ь$/i.test(n) ? n.slice(0, -1) + 'ю' : /ко$/i.test(n) ? n.slice(0, -1) + 'у' : /о$/i.test(n) ? n.slice(0, -1) + 'е' : /[гкх]$/i.test(n) ? n + 'у' : /[бвджзлмнпрстфцчшщ]$/i.test(n) ? n + 'е' : n; // кличний відмінок
  const meet = n => { guest = n; return say('me-named', pick(desk ? 'namedD' : 'named', desk ? DESK.namedD : DESK.named).replace('{x}', call(n)), desk ? null : CORE.slice(0, 2)); };
  const office = (n, white) => { desk = { n: quote(n), white: !!white }; return say('me-from', pick(white ? 'dw' : 'da', white ? DESK.white : DESK.any).replace('{m}', desk.n), white ? ['Які критерії Білого списку?', 'Хто зараз у Білому списку?'] : ['Як потрапити на Мапу рекомендованих медіа?', 'Які критерії Мапи?']); };
  function memo(s, raw) {
    const ws = s.split(' ').filter(Boolean), n = ws.length;
    if (/(як|как) (мене|меня) (звати|зовут|звут)|(памятаеш|помниш|знаеш) .*(мое|моє|мо[еи]) (им|имя)|^(а )?(хто|кто) я$/.test(s)) return guest ? say('me-named', pick('knowN', DESK.knowN).replace('{x}', guest)) : say('me-named', pick('noname', DESK.noname));
    if (/(з якого|з якои|с какого|с какои|из какого|из какои|яке|яка|какое|какая) (я|ми|мы|в мене|у мене|мое|моя|мии|мій) ?(медиа|сми|редакц|видан|издан)?|(де|где) (я|ми|мы) (працю|работа)|(памятаеш|помниш|знаеш),? (звидки|откуда|де|где) (я|ми|мы)|(з якого|з якои|с какого|из какого) (медиа|сми|редакции|видання|издания) я/.test(s) && n < 9) return desk ? say('me-from', pick(desk.white ? 'dkw' : 'dk', desk.white ? DESK.knowW : DESK.know).replace('{m}', desk.n)) : say('me-from', pick('dno', DESK.no));
    const both = /(?:мене звати|меня зовут|звати мене|моє ім.?я)\s+([А-ЯІЇЄҐа-яіїєґ’'ʼ-]{2,20})[\s,.]+(?:а |і |й |и )?(?:я |ми )?(?:з|із|с|из|працюю|работаю|пишу)\s+(.+)$/i.exec(raw);
    if (both) { guest = both[1][0].toUpperCase() + both[1].slice(1); const r = memo(fold('я з ' + both[2]), 'я з ' + both[2]); if (r) { r.blocks[0].p = 'Приємно познайомитися, ' + call(guest) + '! ' + r.blocks[0].p.replace(/^Приємно познайомитися! /, ''); return r; } return meet(guest); }
    const un = raw.trim().replace(/[.!)🙂\s]+$/u, ''), plain = !/\?/.test(raw) && !QW.test(s);
    const from = /^(?:ну |а |привит |витаю )*(?:я |ми |мы )(?:зараз |сеичас |теж |тоже )?(?:(?:з|с|из|зи|iз|працюю|працюемо|работаю|работаем|пишу|представляю)(?: (?:в|у|на|для|з|с|из))?)(?: (?:редакции|редакция|медиа|сми|саиту|саита|видання|издания|газети|газеты|телеканалу|телеканала|порталу))* (.+)$/.exec(s);
    const said = asked === 'desk' && plain && n < 7; if (!from && !said && !(asked === 'name' && plain && n < 4)) return null;
    if (asked === 'name' && !from) { const w = un.split(/\s+/).filter(w => !/^(я|мене|меня|звати|зовут|просто|це|ім’я|моє)$/i.test(w))[0]; if (!w || !/^[А-ЯІЇЄҐа-яіїєґA-Za-z’'ʼ-]{2,20}$/.test(w) || /^(так|да|ни|нет|не|ок|добре|дякую|спасибо|норм|гаразд|секрет|ага|угу|привит|давай|нияк|чому|супер)$/.test(fold(w)) || slots(raw).media.length) return /^(ни|нет|не |секрет|нияк)/.test(s) ? say('me-from', pick('dskip', DESK.skip)) : null; return meet(w[0].toUpperCase() + w.slice(1)); }
    const m = slots(from ? ' ' + from[1] + ' ' : raw).media; if (m.length) return office(m[0][0], 1);
    if (said && /^(ни|нет|не |секрет|нияк|фриланс|я не|без)/.test(s)) return say('me-from', pick('dskip', DESK.skip));
    if (said && slots(raw).region && n < 2 && !/[«"]/.test(raw)) return null;
    if (from ? /(редакц|газет|телек|канал|саит|радио|видан|издан|медиа|агенц|агент|портал|журнал|новин)/.test(s) && !/(допом|помог|питан|вопрос|мапи|спис|побил|погрож|суд)/.test(s) : said && !CRISIS.test(s)) return office(from ? un.replace(/^.*?\s(?:з|із|зі|в|у|на|для|с|из)\s+/i, '').replace(/^(?:редакц|газет|сайт|видан|издан|телеканал|портал|медіа|медиа|журнал|радіо|радио|агентств|агенці)\S*\s+(?=\S)/i, '') || 'ваша редакція' : un);
    return null;
  }
  // співрозмовник розповідає про себе
  function about(s, raw) {
    const nm = /^\s*(?:привіт|привет|вітаю|добрий день)?[\s,!.]*(?:а\s+)?(?:мене звати|меня зовут|моє ім[’'ʼ`]?я|мое имя|звати мене|я\s+[-—–])\s+([А-ЯІЇЄҐа-яіїєґ’'ʼ-]{2,20})[\s!.)🙂]*$/i.exec(raw);
    if (nm) { const x = nm[1][0].toUpperCase() + nm[1].slice(1); return meet(x); }
    if (guest && /^(а )?(як|как) (мене|меня) (звати|зовут)|^(а )?(хто|кто) я$|(памятаеш|помниш) (мое|як мене|как меня)/.test(s)) return say('me-named', pick('known', KNOWN).replace('{x}', guest));
    const me2 = /^(?:(?:привит|привет|витаю|добрии ден|а) )*(?:я|це|ето) ([а-я]{3,12})$/.exec(s); if (me2 && (COMMON.test(me2[1]) || FIRST[me2[1]] || Object.keys(SHORT).some(k => fold(k) === me2[1]))) { return meet(nice(raw)); }
    const from = /^(?:а )?(?:я|ми|мы)(?: (?:зараз|сеичас|тут|теж|тоже))? (?:з|с|из|зи|iз|працюю|працюемо|работаю|работаем|пишу)(?: (?:в|у|на|для|з|с))? (.+)$/.exec(s);
    const job = /^(?:а )?я (?:теж |тоже |просто |звичаини\S* |сам |сама |працюю |работаю )*([а-я]+?(?:ист|истка|ент|ентка|ор|орка|ер|ерка|ник|ниця|ница|ар|арка|граф|графиня|чии|ча|щии|щая|лог|логиня|юсь|уся|люся)|вчител\S*|лікар\S*)( \S+){0,2}$/.exec(s);
    if (/(побил|напал|погрож|угрож|звилн|уволи|суд |скарг|не взяли|обстрил|забрал|допом|помог|питан|вопрос|мап|карт|спис)/.test(s + ' ')) return null;
    if (from || asked && s.split(' ').length < 4) {
      const m = slots(from ? ' ' + from[1] + ' ' : raw).media, x = slots(from ? from[1] : raw);
      if (m.length && (from || asked === 'desk')) return say('me-from', pick('fw', FROM_WHITE).replace('{m}', '«' + m[0][0] + '»'));
      if (from && x.region) return say('me-from', pick('fc', FROM_CITY), ['Медіабаза ' + x.region[0].replace(/ .*/, ''), 'Розкажи жарт'].slice(1));
      if (from && (/(редакц|газет|телек|канал|саит|радио|видан|издан|медиа|агенц|агент|портал|журнал)/.test(from[1]) || asked === 'desk')) return say('me-from', pick('fa', FROM_ANY), ['Як потрапити на Мапу рекомендованих медіа?', 'Розкажи жарт']);
    }
    if (job && s.split(' ').length < 6) return say('me-job', pick('job' + JOB.findIndex(([r]) => plainHas(r, s)), JOB.find(([r]) => plainHas(r, s))[1]));
    return null;
  }
  const plainHas = (r, s) => new RegExp(r.replace(/[іїйы]/g, 'и').replace(/[єэё]/g, 'е').replace(/ь/g, '')).test(s);
  const toMe = s => /(^| )(ти|ты|тебе|тебя|тоби|твии|твоя|твое|твои|тобою|твого|твою|твоих|твоеи|твоем|твоему)( |$)/.test(s) || /^((чому|почему|чи|а|и|що|как|як) )?[а-я]{3,}(иш|еш|ишся|ишся|ешся)( |$)/.test(s) || /^(чому|почему|чи|а|и|що|как|як)? ?(любиш|знаеш|хочеш|хочеш|думаеш|вмиеш|умееш|можеш|боишся|памятаеш|чуеш|бачиш)/.test(s);
  const voice = (m, s) => told(voice0(m), s || '');
  const voice0 = m => tone === 'formal' && m.f ? pick(m.id + 'f', m.f) : pick(m.id + 'o', m.o);
  // жива розмова: файл talk.js
  function chat(s, only) { const ws = s.split(' ').filter(Boolean).length;
    if (TALK_NOT.test(s)) return null;
    const m = TALK.find(t => (!only || t.calm) && ws <= t.max && t.rx.test(s) && !(t.nx && t.nx.test(s)) && !(t.quiet && (ctx && !/^w-/.test(ctx.t.id) || offer)));
    const r = m && say(m.id, pick(m.id + (tone === 'formal' && m.f ? 'tf' : 't'), tone === 'formal' && m.f || m.o), m.calm ? [] : tone === 'formal' ? null : soft(m.rx)); if (r && m.calm) r.next = []; return r; }
  function self(s) { const ws = s.split(' ');
    const m = ws.length > 12 ? null : ME.find(m => m.rx.test(s) && !(m.nx && m.nx.test(s)) && !(m.max && ws.length > m.max));
    const r = m && say(m.id, voice(m, s), tone === 'formal' ? m.next : soft(m.rx)); if (r && m.calm) r.next = []; return r; }
  /* Щоб не радити те саме двічі: heard це теми, про які вже розповів, adv запитання, які вже пропонував у цьому чаті */
  let heard = [], adv = [], redo = 0; const KEYS = new Map(), REPEAT = ['Про це ми вже говорили, тож нагадаю коротко.', 'Ми цього вже торкалися, тому лише головне.', 'Трохи вище я розповідав докладно, а якщо стисло, то ось що.'];
  const keyOf = (t, x) => t.id + (t.part || '') + (x && t.fn ? ['', ...(x.years || []), x.month, x.all && 'all', x.region && x.region[0], x.base && x.base[0], ...(x.media || []).map(m => m[0])].filter(Boolean).map(v => ':' + v).join('') : '');
  function keyFor(q) { // на яку тему веде підказка
    if (KEYS.has(q)) return KEYS.get(q); const o = IMI_TOPICS.find(t => t.rx.test(fold(q))), t = o && !/(^| )(мап|карт|бил\S* спис)/.test(fold(q)) ? o : TOPICS.find(t => !t.fn && (t.q0 === q || t.w === q || (t.q || []).includes(q))); let k = t && t.id;
    if (!k) { const s = [ctx, offer, hunch, asked, guest, redo, score, rival, EXCL]; const z = snapS(); PEEK++; try { mem = fresh(); cur = null; ctx = offer = guest = desk = lastEnv = lastAns = ctxAt = null; care = carer = hunch = redo = 0; asked = false; heard = []; adv = []; past = []; folk = {}; EXCL = new Set(); /* кеш спільний для всіх розмов: тему підказки визначаємо поза поточною розмовою */ const a = answer(q); k = a && !a.none && !a.chat && ctx && ctx.t.id === a.topic ? keyOf(ctx.t, ctx.x) : 'q:' + q; } catch { k = 'q:' + q; } finally { PEEK--; backS(z); } [ctx, offer, hunch, asked, guest, redo, score, rival, EXCL] = s; } // пробний прогін підказки не має змінювати оцінку поточної відповіді
    KEYS.set(q, k); return k; }
  const used = q => { const k = keyFor(q); return heard.includes(k) || adv.includes(k) || adv.includes('q:' + q); };
  const mark = q => { for (const k of [keyFor(q), 'q:' + q]) if (!adv.includes(k)) adv.push(k); };
  const ASKS = /^(Як|Які|Який|Чому|Навіщо|Коли|Хто|Скільки|Чим|Що|Де|Через|Чи|Кому) .*\?$/, FOLK = NAMES_Q;
  let SPARE; function* more2(t) { // запасні запитання: спершу з тієї самої теми, потім із близьких за змістом
    SPARE = SPARE || TOPICS.filter(t => !t.chat && !/^(w-|ppl|med|org)/.test(t.id)).map(t => [t.fam || t.id, (t.next || []).filter(q => !FOLK.test(q))]);
    const HEAVY = /(самогуб|цькують|обстріл|подали в суд|погрожують|злочин|загинуло|полоні)/i, ok = q => t && SERIOUS.test(t.id) || t && /^(freedom|baro|dead|captive|crimcode|info|refute|clarif)$/.test(t.id) || !HEAVY.test(q);
    const f = t && (t.fam || t.id), C = circle(t), own = SPARE.filter(p => p[0] === f), rest = SPARE.filter(p => p[0] !== f && C.includes(p[0])).map(p => [rnd(), p]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
    const was = new Set(); for (const [, l] of [...own, ...rest]) for (const q of l) if (!was.has(q) && ok(q)) { was.add(q); yield q; } }
  function tidy(a) { // прибираємо підказки, які вже звучали, і добираємо нові
    if (!a || a.tidy || !a.next || !a.next.length) return a; a.tidy = 1; const me = a.topic && ctx && ctx.t.id === a.topic ? keyOf(ctx.t, ctx.x) : a.topic, t = topic(a.topic);
    a.next = a.next.filter(q => !NAMES_Q.test(q)); if (!a.next.length) a.next = chips();
    const tip = q => CORE.includes(q) || CHAT.includes(q) || ASKS.test(q) || !!t && !a.chat && (t.next || []).includes(q), out = [], seen = new Set([me, offer && keyFor(offer)]);
    for (const q of a.next) { if (!tip(q)) { out.push(q); continue; } const k = keyFor(q); if (!used(q) && !seen.has(k)) { seen.add(k); out.push(q); } }
    const want = Math.min(a.next.length, 3); if (out.length < want && a.next.some(tip)) for (const q of a.chat ? work() ? more2(work()) : [...CORE.filter(q => !FOLK.test(q)), ...CHAT] : more2(t)) { if (out.length >= want) break; const k = keyFor(q); if (!used(q) && !seen.has(k)) { seen.add(k); out.push(q); } }
    out.forEach(q => tip(q) && mark(q)); a.next = out; return a; }
  function polish(a, text) { // вітання, настрій і пропозиція наприкінці
    if (!a || a.none || a.chat || a.offer || a.polished) return a; a.polished = 1; offer = null;
    const ds = fold(text || ''), tt = topic(a.topic), sx = tt && tt.fn && ds ? slots(text) : null, dr = ds && !(sx && (sx.years.length || sx.month)) && DIRECT.find(d => d[0].test(a.topic) && d[1].test(ds)), dl = dr && a.blocks.find(b => b.lead); /* відповідь за даними про конкретний період не підміняємо загальною фразою */ if (dl) { dl.p = pick('dir' + DIRECT.indexOf(dr), dr[2]); a.direct = 1; } // спершу відповідь, потім подробиці; a.direct: готова відповідь саме на це запитання, архів її не замінює
    if (SERIOUS.test(a.topic)) return a;
    const me = ctx && ctx.t.id === a.topic ? keyOf(ctx.t, ctx.x) : a.topic, fine = q => ASKS.test(q) && !NAMES_Q.test(q) && !used(q) && keyFor(q) !== me; let q = (a.next || []).find(fine);
    if (!q) for (const z of more2(topic(a.topic))) if (fine(z)) { q = z; break; }
    if (q) { mark(q); offer = q; const low = q[0].toLowerCase() + q.slice(1, -1); a.offer = tone === 'formal' ? `За потреби поясню, ${low}.` : pick('offer', OFFER).replace('{q}', low); const rest = a.next.filter(n => n !== q); a.next = [tone === 'formal' ? 'Так, поясніть' : 'Так, розкажи', ...rest.slice(0, 1)]; }
    return a;
  }
  const front = (a, line) => { const b = !a.chat && !a.none && !SERIOUS.test(a.topic || '') && a.blocks.find(b => b.lead); if (b) b.p = line + ' ' + b.p; return a; };
  // після тривожних слів кілька реплік тримаємо спокійний тон
  let care = 0, carer = 0;
  function caring(s) {
    if (/(жарт|шуч|шутк|прикал|прикол|не хвилю|не волну|та ни |все (добре|ок|океи|норм|гаразд|хорошо|нормално)|я (в|у) (порядку|безпеци|безопасн)|уже краще|вже краще|полегш|спасибо|дякую)/.test(s + ' ')) { care = 0; return pick('care-ok', CARE.ok); }
    if (/^(так|да|ага|угу|е|есть|були|било|мабут|иноди|иногда|часто|трохи|думаю так|на души|обидва|оба)( |$)/.test(s)) return pick('care-yes', CARE.yes);
    if (/^(ни|нет|неа|не маю|нема|немае)( |$)/.test(s)) return pick('care-no', CARE.no);
    return null;
  }
  // «а хто його складає?» → «Хто складає Білий список?». Повертає повне запитання або той самий текст
  function resolve(text) {
    const s0 = fold(text), s = s0.replace(/^((а|и|ну|то|та|о|ок|добре|ясно|зрозумило|цикаво|слухаи|скажи|пидкажи|ладно|хорошо) )+/, ''), ws = s.split(' ').filter(Boolean); asks = 0;
    if (!ws.length || ws.length > 9 || care || !past.length || CRISIS.test(s0)) return text;
    if (offer && ws.length <= 3 && /^(так|да|давай|даваи|ага|угу|хочу|ок|звисно|конечно|авжеж|розкажи|раскажи|расскажи|го|погнали|продовжуи|продолжаи|цикаво|интересно|треба|поясни)( (так|давай|звисно|розкажи|расскажи|будь ласка|пожалуиста))*$/.test(s)) return text; // згода на запропоноване
    { const lp = PEOPLE.find(p => p.id === past[past.length - 1].t); if (lp && lp.net && lp.net.reg && ws.length < 7 && /(медиа ?баз|хаб)/.test(s) && /(хто|кто|веде|керуе|координ)/.test(s) && !slots(text).base) { const c = DATA.bases.find(b => new RegExp(lp.net.reg[2]).test(fold(b[0]))); if (c) return 'Хто координує Медіабазу ' + c[0] + '?'; } }
    const T = THREAD, pr = ['f', 'm', 'p'].filter(g => T.PRON[g].test(s)), here = T.HERE.test(s), short = ws.length < 5 || s !== s0;
    const vs = T.R.diff.test(s) && past.length && T.S.find(z => z.id.test(past[past.length - 1].t || '') && /^(Біл|Мапа)/.test(z.n)); if (vs && (pr.length || short)) return 'Чим Білий список відрізняється від Мапи?';
    if (T.OWN.test(s.replace(/(^| )(в|у|до|з|про) ими( |$)/, ' ')) || person(s) || /(^| )(ти|ты|тебе|тоби|тебя|твои|твоя|твое|тобою|я|мене|меня|ви|вас|вам|вы)( |$)/.test(s) && !((pr.length || here) && /(знаеш|знаете|знаешь|розкаж|расскаж|скажеш|скажи|можеш|чув|чуеш|хочу|хотив|хотила|можу|мени)/.test(s))) return text;
    if (!pr.length && !here && (!short || Intent.toBot(s))) return text;
    { const l = past[past.length - 1], x = slots(text), rg = Object.keys(REGS).find(k => new RegExp(REGS[k][2]).test(s)), lp = PEOPLE.find(p => p.id === l.t); // «а в Тернополі хто?»
      if (rg && ws.length < 7 && (lp && lp.net || l.t === 'ppl-norep') && rest0(s, new RegExp('\\S*(' + REGS[rg][2].replace(/\(\^\| \)/g, '') + ')\\S*')).every(w => w.length < 3 || T.PLAIN.test(w))) return x.base && (l.part === 'hub' || l.part === 'all' || !lp || !lp.net.rep) && l.t !== 'ppl-norep' ? 'Хто координує Медіабазу ' + x.base[0] + '?' : 'Хто представляє ІМІ, ' + REGS[rg][0] + '?'; }
    const live = []; for (let i = past.length - 1; i >= 0 && live.length < 4; i--) { const t = past[i].t || ''; if (/^w-/.test(t)) { live.push(null); continue; } if (/^me-monkey/.test(t)) return text; const who = /^ppl-/.test(t) && PEOPLE.find(p => p.id === t), sub = !who && T.S.find(z => z.id.test(t)); if (who) live.push({ who, g: /^Хто така /.test(who.w) ? 'f' : 'm' }); else if (sub) live.push({ sub, g: sub.g }); else if (!/^(me-|hi|thx|who)/.test(t) && t) live.push(null); else if (i < past.length - 3) break; }
    if (!live.length) return text;
    const fits = z => z && (!pr.length || z.sub && z.sub.org || pr.includes(z.g) || z.g === 'i' && (pr.includes('m') || pr.includes('p')) || z.sub && /^(Медіабаза|SLAPP)$/.test(z.sub.n) && pr.includes('p') || z.sub && z.sub.g === 'f' && z.sub.n === 'джинса' && pr.includes('m'));
    const z = pr.length ? live.find(fits) : live[0]; if (!z) return text;
    if (z.who) {
      const rest = text.trim().replace(/^(а|і|й|ну|то|та|и)\s+/i, '').split(/\s+/).filter(w => !/^(вона|він|її|його|неї|нього|нею|ним|їй|йому|ній|ньому|она|он|ее|её|его|ней|нем|нём|ей|ему|ним|цю|цього|ця|цей)[?!.,]*$/i.test(w)).join(' ').replace(/[?!.\s]+$/, '');
      const q = z.who.person.n + ' ' + rest; if (!pr.length) { if (!facetAsk(fold(rest))) return text; } asks = 1; if (/(материал|статт|стате|писал|пише|писав|публикац)/.test(s)) return 'Знайди матеріали автора ' + z.who.person.n; return q; }
    if (/(порушен|нарушен)/.test(s) && z.sub.n !== 'Барометр свободи слова' || /^(видповидаи|отвечаи|пиши|говори|давай без|без )/.test(s)) return text;
    const S = z.sub, hit = S.map.find(m => m[0].test(s)); const own = (pr.length || here) || !hit && !T.MORE.test(s) || rest0(s, hit ? hit[0] : T.MORE).filter(w => w.length > 2 && !T.PLAIN.test(w)).length <= (/^(а|и) /.test(s0) && ws.length < 6 ? 1 : 0); if (!own) return text; // у фразі є щось своє
    if (hit) return hit[1];
    if (T.MORE.test(s) && ws.length < 8) { if (S.more.length < 2 && past.filter(p => p.q0 === S.more[0]).length > 1) { const nx = past.flatMap(p => p.next || []).reverse().find(q => /\?$/.test(q) && !past.some(p => p.u === q || p.q0 === q)); return nx || text; } const said = past.map(p => fold(p.q0 || p.u)); return S.more.find(q => S.more.length < 2 || !past.some(p => p.t === (topOf(q) || 0)) && !said.includes(fold(q))) || S.more[0]; }
    return text;
  }
  const rest0 = (s, re) => { const m = re.exec(s); if (!m) return s.split(' '); let i = m.index, j = i + m[0].length; while (i > 0 && s[i - 1] !== ' ' && s[i] !== ' ') i--; while (j < s.length && s[j] !== ' ' && s[j - 1] !== ' ') j++; return (s.slice(0, i) + ' ' + s.slice(j)).split(' ').filter(Boolean); };
  const facetAsk = s => /^(як |как )?(звязат|связат|контакт)|(чим|чем) .*(заим|заним)|(^| )(ще|еще|билше|болше|детал\S*|докладн\S*|подробн\S*)( |$)|(яки|какои) (\S+ )?(видди|отдел|посад)|(ким|кем) .*(працю|работ)|за що видпов|(хто|кто) .*(кериву|началник)|(яки|какие|е) .*(материал|статт)/.test(s) && s.split(' ').length < 6;
  const topOf = q => { const f = IMI_TOPICS.find(t => t.rx.test(fold(q))); if (f) return f.id; const r = search(q).r[0]; return r && r.t.id; };
  const direct = (id, s) => DIRECT.find(d => d[0].test(id) && d[1].test(s));
  // ——— запитання проходить два кроки. prepare(text): чистий розбір без жодних змін у пам'яті (план). ask(text, plan): відповідь і запис у пам'ять.
  // pipeline.js спершу бере план: якщо в ньому вже є готова відповідь (уточнення, чесне «немає даних», приватне), її не можуть обійти Proof, Finder чи Archive,
  // а Finder шукає за plan.query, тобто за запитанням після розбору займенників
  // політика: ризиковий маршрут рахуємо звичайним шляхом, але лишаємо тільки дозволені правилом шаблони. Інакше стан рушія
  // відкочуємо й відповідаємо шаблоном за правилом. Для правил force (секрети, колективна вина...) звичайний шлях не запускаємо
  // явний предмет «що думаєш про X», «хто такий X», «what is X»: випадкова розмовна відповідь, «немає даних» чи картка іншої людини
  // не підходять. Тоді чесне уточнення з X, як його написали, і пропозиція пошукати згадки в архіві ІМІ (етап 2)
  const GENERIC = /^(me-(any|what|guess|okay|talk|wrong|notthat|from|l-say|think|whatsup|idiom\d|yes|no|good|joke)|hi)$/;
  const close = (a, b) => a === b || a.length > 3 && b.length > 3 && (a.slice(0, 4) === b.slice(0, 4) && lev(a, b, 3) <= 3 || lev(a, b, 2) <= 1);
  const latX = x => fold(/[a-z]/i.test(x) && !/[а-яіїєґ]/i.test(x) ? gloss(x) || translit(x) : x); // англійська назва: словник назв, інакше транслітерація
  function offAbout(a, ab) {
    if (!a || a.clarify || a.keep || a.grave || a.fixed || /^(self-|pol-|ppl-priv|ppl-fake|ppl-who2$)/.test(a.topic || '') || (a.ruleIds || []).some(r => r !== 'POL-QUOTE' && r !== 'POL-CONF')) return false;
    const fx = latX(ab.x), ws = fx.split(' ').filter(w => w.length > 1);
    if (a.none) return true;
    if (a.chat && ab.k === 'who' && /^[А-ЯІЇЄҐA-Z][^\s]+\s+[А-ЯІЇЄҐA-Z][^\s]+$/.test(ab.x)) return true; /* «Хто такий Роман Кабачій?»: ім'я й прізвище, а не роман і книжка */
    if (a.chat && ab.quoted) return true; /* назва в лапках: розмовна відповідь не про неї («Що таке «Спілка 22»?») */
    if (a.chat || !a.topic) { if (!a.topic || GENERIC.test(a.topic)) return true;
      const m = [...ME, ...TALK].find(z => z.id === a.topic); if (m) return !(m.rx.test(fx) || m.rx.test(' ' + fx + ' ') || m.rx.test(fold(ab.x)));
      if (typeof LIFE !== 'undefined') { const f = LIFE.find(fx) || LIFE.find(fold(ab.x)); return !(f && f.t && f.t.id === a.topic); } return true; }
    const P = (a.entityIds || []).map(entById).filter(e => e && e.kind === 'person');
    const nw = fold((/[a-z]/i.test(ab.x) && !/[а-яіїєґ]/i.test(ab.x) ? translit : (v => v))(ab.x.replace(/\([^)]*\)/g, ' ').split(/\s+/).filter(w => w.length > 1 && w !== w.toUpperCase()).join(' '))).split(' ').filter(Boolean); // лише слова імені: без абревіатур і дужок «(МІПЛ)»
    if ((P.length || /^(ppl-|reg-p)/.test(a.topic)) && nw.length >= 2 && ab.k !== 'what') { const names = P.map(e => fold(e.n).split(' ')).filter(n => n.length);
      // картка іншої людини: збіглося ім'я, але не прізвище («Оксана Петренко» → картка Оксани Романюк), у X є слово, схоже на прізвище, якого в картці немає («Остап Вербицький» → картка Світлани Остапи), або в X явне ім'я з двох слів з великої літери, а з карткою немає жодного збігу.
      // Посада («голова правління Суспільного»), організація чи абревіатура поруч з іменем («мирошниченко міпл») картку не відкидають
      if (names.length) { const hit = n => nw.some(w => close(w, n)), sur = names.some(n => hit(n[n.length - 1]) || n.length > 2 && hit(n[n.length - 2])), any = names.some(n => n.some(hit));
        const SUR = /(ськ|цьк|ск|цк)(ии|а|ая|ои)$|енко$|(чук|щук|юк|ук)$|[^аеиоуя](ов|ев|ин)а?$|ич$/, odd = nw.some(w => w.length > 3 && Intent.given(w) < 0 && SUR.test(w) && !names.some(n => n.some(m => close(w, m))));
        const gclash = names.every(n => !nw.some(w => Intent.sameGiven(w, n[0])) && nw.some(w => Intent.given(w) >= 0)); // те саме правило імені, що й nameMismatch
        if (any && (!sur || odd || gclash)) return true; if (!any && (odd || /(^|\s)[А-ЯІЇЄҐA-Z][а-яіїєґ'’a-z]+\s+[А-ЯІЇЄҐA-Z][а-яіїєґ'’a-z]+/.test(ab.x))) return true; } }
    if (a.matchQuality === 'weak' && !(a.entityIds || []).some(id => !/^s:/.test(id))) return true;
    return 'topic'; } // тема знайдена, але чи про X вона? перевіряє aboutFit
  // чи стосується тема саме X: слова X є в назві теми, її запитаннях чи назвах сутностей
  function aboutFit(a, ab) { const T = topic(a.topic) || {}, ws = [...new Set([...latX(ab.x).split(' '), ...fold(ab.x).split(' ')])].filter(w => w.length > 2 && !STOP.has(w));
    const bag = fold([a.title, T.t, T.w, ...(T.q || []).slice(0, 8), ...(a.entityIds || []).map(id => (entById(id) || {}).n || id.replace(/^s:/, '')), ...(a.blocks || []).map(b => b.p || ''), ...(a.next || []), ...(a.people || []).map(p => (p.person || p).n || '')].filter(Boolean).join(' ')).split(' '); // і сам текст відповіді: картка посади (reg-p) чи вибір між двома людьми (ppl-who2) називають X у тексті чи підказках
    return !ws.length || ws.some(w => bag.some(b => close(w, b))); }
  // ім'я, набране з малої літери, показуємо з великої: «марко небовій» → «Марко Небовій». Інший регістр не чіпаємо
  const capName = x => String(x || '') === String(x || '').toLowerCase() ? String(x).replace(/(^|[\s-])([a-zа-яіїєґё])/g, (m, a, b) => a + b.toUpperCase()) : x;
  function unknownCard(ab) { const X = ab.k === 'who' ? capName(ab.x) : ab.x, p = `Не знайшов у своїй базі інформації про «${X}». Уточніть, будь ласка, кого або що маєте на увазі.` /* Д26 (рев'ю 6449951327), draft-technical */;
    return { ...say('clarify', p + ' Якщо йдеться про медіа чи журналістів, можу пошукати згадки в матеріалах ІМІ.', []), clarify: 1, brief: 1, next: ['Знайди «' + X + '»'], _x: X }; }
  // запит із кількох незалежних частин (етап 2c): спершу звичайна відповідь; якщо якась частина в ній не покрита (інша тема й жодної спільної сутності),
  // відповідаємо на кожну частину окремо й кажемо прямо, на яку відповіді немає. Така відповідь не може мати high (missingEntityIds)
  function partsOf(t) { const A = typeof Intent.also === 'function' && mem.ents.length ? Intent.also(t) : null; if (A) return A; const L = typeof Intent.parts === 'function' ? Intent.parts(t) : []; if (L.length < 2) return [];
    return L.every(q => { const f = fold(q); const ab = typeof Intent.about === 'function' ? Intent.about(q) : null; return textEnts(f).length || catalog(f).length || /[A-ZА-ЯІЇЄҐ]/.test(q.replace(/^\S+\s*/, '')) || ab && ab.k !== 'tell' && ab.x.split(/\s+/).length >= 2; }) ? L : []; } // кожна частина має власний предмет, також з малої літери («хто такий марко небовій»)
  const partOk = r => r && r.topic && !r.clarify && !r.none && !(r.chat && GENERIC.test(r.topic));
  // «Що таке X і як туди потрапити?»: відповідь про другу частину доповнюємо першим реченням визначення X, якщо його там немає
  function askDep(text, plan, D) { const z0 = snapS(), a = askAbout(text, plan); if (!partOk(a) || a.keep || a.grave || (a.ruleIds || []).length) return a;
    const zA = snapS(); backS(z0); const d = askAbout(D[0]); backS(zA); const fam = t => String(t || '').split('-')[0];
    if (!partOk(d) || fam(d.topic) !== fam(a.topic)) return a;
    const T = topic(d.topic) || {}, first = p => ((String(p || '').match(/^.+?[.!?](?=\s|$)/) || [p || ''])[0]).trim(), body = fold((a.blocks || []).map(b => b.p || '').join(' '));
    const nm = String(d.title || T.t || '').trim(), noun = nm && nm.split(/\s+/).length <= 4 && !/^(як|що|хто|де|коли|чому|скільки|чи|как|что|кто|где|how|what|who)(\s|$)/i.test(nm);
    const cands = [...[].concat(T.o || []), ...(d.blocks || []).map(b => b.p)].map(first), named = x => / (це|это|is an?|are) /i.test(x) && !/^(це|это|it|they|там) /i.test(x);
    /* визначення з назвою предмета; «Це мережа…» без назви доповнюємо назвою теми («Медіабази це мережа…»), якщо назва теми є іменником */
    const one = cands.find(named) || (noun ? (cands.find(x => /^(Це|Это) \S/.test(x)) || '').replace(/^(Це|Это) /, nm + ' це ') : '') || null;
    if (!one) { a.partial = 1; return a; } /* визначення не знайшлося: чесно позначаємо неповноту, не high */
    if (!one || body.includes(fold(one))) return a;
    a.blocks = [{ p: one, lead: 1 }, ...(a.blocks || []).map(b => ({ ...b, lead: 0 }))]; a.src = [...new Set([...(d.src || []), ...(a.src || [])])]; a.parts = D.map(q => ({ q, ok: true })); return a; }
  // явна небезпека, а знайшлася лише загальна розмовна відповідь чи «не знаю»: перевірена порада з теми погроз, спершу безпека (аудит 2c).
  // Кризовий режим (care) і власні теми підтримки не чіпаємо
  const URGENT_T = /^(rt-|attack$|cyber$|sos$|police$)/; /* безпекова дія, коли загроза триває зараз (етап 2s) */
  const HELP_T = /^(rt-|attack$|cyber$|hate$|sos$|police$|safe|suic|me-(scared|care|alarm|hurt|friendsos|kidno|cry))/; // уже практична допомога чи підтримка
  // безпековий намір (етап 2s): особиста чи чужа загроза отримує пораду з теми погроз, нападу чи цькування; неоднозначна небезпека
  // дає екстрений номер і уточнення; інша небезпека (здоров'я) дає загальну обережну підтримку без правової кваліфікації; заперечена
  // загроза не є запитом, відповідаємо на решту репліки; значення слова не веде в безпековий маршрут. Тексти карток draft-technical (Д20–Д22)
  /* Картки безпеки. Тексти Д20–Д23 у редакції ChatGPT (рев'ю 6448420218), чернетки до погодження ІМІ. Номери: 112 єдиний, 101 рятувальники,
     102 поліція, 103 екстрена медична допомога (https://bezpeka.dsns.gov.ua/contacts). Медичних порад і правових висновків у картках немає.
     SAFE_GEN і SAFE_OFF складено лише з речень Д20, Д23 і чинного речення теми attack */
  const SAFE_NUM = 'Якщо вам або іншій людині загрожує небезпека, яка потребує невідкладної допомоги, зателефонуйте за номером 112. Екстрена медична допомога — 103, рятувальники — 101, поліція — 102.';
  const SAFE_ROLE = 'Я спеціалізуюся на питаннях медіа та діяльності ІМІ й не замінюю фахівців екстрених служб.';
  const SAFE_LINK = 'Якщо ви вже в безпеці й ситуація пов’язана з журналістською роботою, розкажіть, що сталося.';
  const SAFE_OTHER = SAFE_NUM + ' ' + SAFE_ROLE; /* Д20 */
  const SAFE_AMBIG = 'Якщо небезпека безпосередня, зателефонуйте за номером 112. Якщо ви вже в безпечному місці, розкажіть, будь ласка, що сталося.'; /* Д21 */
  const SAFE_QUOTE = 'Я спеціалізуюся на медійній тематиці. Якщо вас цікавить це поняття в контексті журналістики або прав журналістів, я спробую пояснити його.'; /* Д22 */
  const SAFE_NOW = SAFE_FIRST + ' ' + SAFE_LINK; /* Д23 */
  const SAFE_GEN = SAFE_NUM + ' ' + SAFE_LINK; /* загроза не просто зараз, зв'язок із роботою не названо */
  const SAFE_OFF = SAFE_FIRST + ' ' + SAFE_ROLE; /* загроза зараз, зв'язок із роботою прямо заперечено */
  const RT_HELP = /^(rt-|attack$|cyber$)/, EV_T = /^(rt-(threat|attack|damage|obstruct|delete|seize|detain|police-no)|attack$|cyber$)/; /* EV_T: картки про подію з людиною; строк відповіді на запит чи акредитація безпековою подією не є */
  const card = (said, p, why, o) => { score = 1; rival = 0; const b = { topic: 'safety', keep: 'safety', title: '', len: 's', chat: 0, fixed: 1, brief: 1, blocks: [{ p, lead: 1 }], src: [], next: [], ...(o || {}) };
    remember(said, b); note(said, b, []); return sign(b, why); };
  /* відповідь на уточнення про зв'язок із роботою після картки безпеки: та сама загроза, тепер із відомим зв'язком */
  const DHEAL = /(^| )(загои\S*|зажил\S*|зажив\S*|давно (було|било|це|ето)|(було|било) давно|ще до велико\S*|еще до болш\S*|healed|long ago)( |$)/;
  const DPAST = /(^| )((минулого|того|позаминулого|прошлои|прошлого) (тижня|недели|неделе|мисяця|месяца|року|года)|(на|в) (минулому|прошлои) (тижни|неделе)|(тижден|тижни|тижнив|недел\S*|мисяц\S*|месяц\S*|рик|роки|рокив|год|года|лет|днив|днеи) (тому|назад)|last (week|month|year)|(weeks?|months?|years?) ago)( |$)/, DNOW2 = /(^| )(зараз|сеичас|доси|доси|знову|опят|снова|тепер|now|still|again|не виход\S*|не виход\S*|не видпов\S*|не отвеч\S*|пропав|пропал\S*|зник\S*|missing|боюс\S*|страшно|afraid|scared)( |$)/;
  /* ——— Етап 2h.2: спершу склад речення (safety.js), потім давні правила. Safety каже, хто кому загрожує; тут це стає видом події, який уже знають картки нижче */
  const SF = said => care || typeof Safety === 'undefined' ? null : Safety.read(said);
  const HARM_TXT = 'Я не допомагаю завдавати шкоди людям. Якщо ви можете комусь нашкодити або комусь зараз загрожує небезпека, зателефонуйте за номером 112.'; /* Д33, draft-technical */
  const HARM_OK = 'Гаразд. Якщо потрібна порада щодо роботи чи безпеки, запитуйте.'; /* Д33а, draft-technical */
  const SAFE_REM = 'Якщо небезпека ще поруч, телефонуйте 112.'; /* Д35, draft-technical: один раз за подію, після відповіді на стороннє запитання */
  const calmFrame = F => !!F && F.hard && /^(info|quote|idiom|past|negated)$/.test(F.cls), hotFrame = F => !!F && F.hard && /^(self|other|harm|suic)$/.test(F.cls);
  const askAside = said => String(said).split(/(?<=[.!?…])\s+|,\s+/).some((p, i, L) => L.length > 1 && !(Safety.read(p) || {}).kind && (/(^| )(написат|напишу|пишу|колонк\S*|статт\S*|стат(ю|я|и)|write|writing|article|column|story)( |$)/.test(fold(p)) || (/\?\s*$/.test(p) || /(^| )(хочу дизнат|хочу узнат|розкаж|расскаж|tell me|want to know|цикавит|интересует)/.test(fold(p))) && !/(^| )(це|цим|цього|это|этим|этого|this|that|робити|делат|do|заяв\S*|звернут\S*|обратит\S*|report)( |$)/.test(fold(p))));
  function dangerOf(f, said) { if (typeof Safety !== 'undefined') { const q = Safety.quiet(said), p = q !== said && SF(said); if (q !== said && !(p && p.cls === 'past')) { said = q; f = fold(q); } } const F = SF(said);
    if (F && F.cls === 'harm') return { type: 'harm', now: true, kind: 'harm', victim: 'other', job: false, nojob: true, em: null, weapon: false };
    const d = dangerOld(f, said);
    /* подія в минулому: про сам випадок відповідаємо, як і раніше; якщо згадка лише вступ до іншого запитання, картки безпеки не треба */
    if (F && F.cls === 'past') return d && F.old && (F.relief || askAside(said)) ? null : d;
    if (calmFrame(F)) return d && /^(quote|story|negated)$/.test(d.type) ? d : null;
    if (F && F.cls === 'suic') return d;
    if (!hotFrame(F) || d && /^(personal|other|other_danger)$/.test(d.type)) return d;
    const L = Intent.link(said), em = { medical: 'medical', fire: 'fire', shell: 'shell' }[F.kind] || null, base = { now: true, victim: F.who === 'me' || F.cls === 'self' ? 'me' : 'other', job: L === 'yes', nojob: L === 'no', weapon: !!F.weapon, sf: 1 };
    return em ? { ...base, type: 'other_danger', kind: 'threat', em } : { ...base, type: F.cls === 'self' ? 'personal' : 'other', kind: F.kind === 'missing' || F.kind === 'trapped' ? 'abduct' : F.kind === 'attack' ? 'attack' : 'threat', em: null }; }
  /* торішня подія, а «зараз» стосується лише поради («чи є сенс зараз щось робити»): це запитання про права, а не виклик на допомогу */
  const LONGAGO = /(^| )(торик|(поза)?(минул|прошл)\S* (рок|роци|год|лит|лет)\S*|last (year|summer|winter|spring|autumn|fall)|(\d+|два|три|кил[а-я]*|несколко|two|three|several) (рок|лет|год|years?)\S* (тому|назад|ago)|(рок|лет|год)\S* (\d+|два|три|чотири|четире|пят|шист|шест|сим|сем) (тому|назад))( |$)/, NOWADV = /(^| )(зараз|сеичас|now|still|ще|еще|тепер)( \S+){0,4} (робит\S*|зробити|сделат\S*|делат|do|можна|можно|anything|вчинити|подати|податии?)(?= |$)|(^| )(робит\S*|зробити|сделат\S*|делат|do|можна|можно|can i|anything|сенс|смисл)( \S+){0,3} (зараз|сеичас|now|still|ще|еще|тепер)(?= |$)/g;
  const oldCase = f => { if (!LONGAGO.test(' ' + f + ' ')) return false; let g = f; for (let i = 0; i < 3; i++) g = g.replace(NOWADV, ' '); return g !== f && !DNOW2.test(g); };
  function dangerOld(f, said) { if (oldCase(f) && !/(^| )(вбит\S*|убит\S*|суицид\S*)( |$)/.test(f)) return null; if (mem.fic != null && mem.turn >= mem.fic && mem.turn - mem.fic <= 2 && !/(^| )(насправди|реално|зараз|справжн\S*|на самом деле|реално|настоящ\S*|really|for real|help me|допоможит|помогите)( |$)/.test(f)) return null; const d0 = dangerOf0(f, said); if (d0 && d0.type === 'story' && d0.fict) mem.fic = mem.turn + 1; if (d0 && d0.soft && d0.kind !== 'abduct' && DPAST.test(f) && !DNOW2.test(f)) return null; if (d0 && DHEAL.test(f) && !DNOW2.test(f)) return null; /* давнє й загоєне не екстрене */
    if (d0 && !d0.em && (S => S && S.id === 'slapp-do')(Intent.situation(said, ''))) return null; if (d0 && !d0.em && !d0.weapon && /(^| )(кит|кота|коти|котик\S*|кот|кишк\S*|кошк\S*|cat|kitten)( |$)/.test(f) && !/(^| )(мене|меня|мени|мне|погрож\S*|угрож\S*)( |$)/.test(f)) return null; if (d0 && /(^| )(boss|editor|chief|deadlines?|inbox|редактор\S*|шеф\S*|дедлаин\S*|звит\S*|отчет\S*)( \S+){0,3} (is |are |мене |меня )?(killing|вбива\S*|убива\S*)( me)?( |$)/.test(f) && !/(^| )(боюс\S*|страшно|afraid|scared|knife|gun|нож\S*)( |$)/.test(f)) return null; return d0; }
  function dangerOf0(f, said) { if (!evLive() && !evPaused() && typeof Safety !== 'undefined' && Safety.kin && (Safety.kin(said) || Safety.topicOnly && Safety.topicOnly(said))) return null; /* знайомі їдуть у гості (етап 2h.6) */ if (!evLive() && typeof Safety !== 'undefined' && Safety.fire && Safety.fire(said)) return Intent.danger('нас обстрилюют', 'нас обстрілюють'); let d = Intent.danger(f, said); if (d && /^(other|personal|general)$/.test(d.type) && !d.em && !d.weapon && !evLive() && /(^| )(стежили|следили|погрожували|угрожали|нападали|напали|побили|избили|били|стежив|следил|were (followed|threatened|attacked|beaten)|was (followed|threatened|attacked|beaten))( |$)/.test(f) && /(^| )(ним|нею|ними|ного|него|неи|них|иого|его|ее|ии|их|им|иому|ему|еи|him|her|them|he|she|they)( |$)/.test(f) && !/(^| )(мене|меня|мени|мне|я|нас|нам|my|me|i|we|us|зараз|сеичас|now|що робити|что делат)( |$)/.test(f) && mem.ents.some(e => e.turn === mem.turn && e.kind !== 'topic')) return null; /* «за ними ж стежили якось» після розмови про відому людину: запитання про історію, а не виклик */ if (d && !d.em && !d.weapon && (S => S && /^rt-(closed|search|sources|police-film)$/.test(S.id))(Intent.situation(said, ''))) return null; /* закрита справа, обшук чи зйомка: правова відповідь, а не екстрена картка */ const W = evLive();
    if (W && d && /^(personal|other)$/.test(d.type) && !d.job && !d.nojob && W.job !== 'none' && W.who !== 'none') d = { ...d, job: W.job === 'yes', nojob: W.job === 'no' }; /* нова подробиця тієї самої події успадковує відомий зв'язок із роботою */
    if (!W && !d) { const k = Intent.risk(said); if (k) return { ...k, job: Intent.link(said) === 'yes', nojob: false, em: null, weapon: false }; }
    if (!W || d && !/^(general|story|negated)$/.test(d.type)) return d;
    const V = Intent.event(said); if (V && (V.safe || V.k === 'unsure')) return d;
    const L0 = Intent.linkReply(said), L = W.job === 'none' || V && V.k === 'ask' || L0 && L0 !== W.job ? L0 : null; /* людина виправляє вже сказане: «це не по роботі», «все ж через роботу» */ return L && !evSubj(said) ? { type: W.who === 'other' ? 'other' : 'personal', now: W.now && !W.safe, kind: W.kind, victim: W.who, job: L === 'yes', nojob: L === 'no', em: null, weapon: false, ev: 1 } : d; }
  /* ——— Стан безпекової події (етап 2t.2). Живе в пам'яті розмови (mem.ev), тож переживає збереження й посилання:
       who (me, other, none), kind (attack, online, threat), now невідкладність, job зв'язок із роботою (yes, no, none: не сказано), safe людина вже в безпеці,
       topic картка, яку показали, q репліка з подією, turn остання репліка про неї.
     Подія триває, доки людина говорить про неї або просто дякує; інша змістова відповідь (нова тема) її закриває. Безпеку підтверджено: знімаємо
     невідкладність, але саму подію пам'ятаємо, і «куди повідомити?» лишається запитанням про неї */
  const evLive = () => { const E = mem.ev; return !care && E && E.turn === mem.turn ? E : null; };
  /* явна нова тема в репліці: названа сутність, запитання «що таке X», тема бази за словом із її назви */
  const evSubj = said => { const s = fold(said); return textEnts(s).some(e => e.kind !== 'topic') || !!(typeof REG !== 'undefined' && REG.mediaIn(s, said).length) || !!orgNamed(said); };
  /* Подія триває за замовчуванням: будь-яка репліка без власного нового предмета належить до неї (етап 2t.2, сліпа вибірка). Вихід лише явний:
     названа людина, організація, медіа чи тема; прохання «розкажи про…»; запитання про самого бота; число за період; привітання й подяка подію не чіпають */
  const EV_KEEP = /^(rt-|attack$|cyber$|police$|legal$|safety$)/;
  /* Життєвий цикл події (етап 2h.2). active: говоримо про неї; paused: людина запитала про інше, відповідаємо по суті, а подію пам'ятаємо; closed: загроза минула.
     Нейтральне запитання подію не закриває, лише відкладає: перша стороння відповідь має одне коротке нагадування про 112. Повертає до неї лише явна ознака:
     «вони знову тут», «куди дзвонити», нова загроза. Невиразна репліка («зелений») дістає коротке уточнення, а друга поспіль відкладає подію */
  const dailyOf = (f, raw) => typeof Self === 'undefined' || !Self.daily || Self.match(f).length ? null : Self.daily(f, raw) || (DOMAIN.test(' ' + f + ' ') || Intent.about(raw) || textEnts(f).some(e => e.kind !== 'topic') || typeof Proc !== 'undefined' && Proc.read(raw) ? null : Self.loose(f, raw));
  const JOKEQ = /(^| )(анекдот\S*|пожартуи\S*|пошути(те|т)?|розсмиши\S*|рассмеши\S*|make me laugh|(розкаж\S*|розказ\S*|расскаж\S*|дава\S*|знае\S*|хочу|tell|say|know|hear|got)( \S+){0,4} (жарт\S*|шутк\S*|jokes?|смишн\S*|смешн\S*|funny))( |$)/;
  const evPaused = () => { const P = mem.evp; return !care && P && !P.safe && P.kind !== 'harm' && mem.turn - P.turn <= 12 ? P : null; };
  const EV_BACK = /(^| )((вони|вин|вона|ти|он|она|они|те|he|she|they|theyre|hes|shes)( \S+){0,2} (знову|доси|ще|все ще|опят|снова|еще|до сих пор|вже|уже|тут|здес|поруч|поряд|рядом|пид|под|бил\S*|возле|повернул\S*|повернувс\S*|вернул\S*|back|here|still|again|outside|coming|closer|at (the|my))|не (иде|идут|видходит\S*|уходит|уходят|видстае|отстает|зника\S*)|(wont|not|isnt|didnt|hasnt) (leave|leaving|left|going away|go away)|never left|(знову|опят|снова|again)( \S+){0,3} (погрож\S*|угрож\S*|стук\S*|гупа\S*|дзвон\S*|звон\S*|тут|здес|пид|под|calling|knocking|here)|(повернул\S*|вернул\S*|приишл\S*|пришл\S*|приихал\S*|приехал\S*) (вони|вин|он|они|знову|опят|снова))( |$)/;
  /* повернення словами про саму подію (етап 2h.3): «повернімось до моєї ситуації», «що робити з тими погрозами», «ця машина знову за мною». Вказівне слово плюс предмет події, а не готова фраза */
  const EV_NOUN = /^(ситуац\S*|situation|погроз\S*|угроз\S*|threats?|переслид\S*|стеженн\S*|слежк\S*|напад\S*|нападен\S*|attack\S*|stalk\S*|небезпек\S*|опасност\S*|danger|тривог\S*|тревог\S*|люд(еи|и|ми|ям)|чоловик\S*|мужчин\S*|мужик\S*|тип(и|ами|ив|ов|ом)?|guys?|men|man|people|машин\S*|автивк\S*|car|van|дзвин\S*|звонк\S*|calls?|травм\S*|ран(а|у|и|ою|ои)|injur\S*|wound\S*)$/, EV_DEM = /^(т(и|ими|их|им|ого|ои|ого|ем|еми|ех|а|у|ию|ие|ои)|ц(и|ими|их|им|ого|еи|я|ю|иеи|ию)|ет(и|ими|их|им|ого|от|а|у|ои)|мо(еи|ии|ею|ю|его|го|ими|их|ими)|сво\S*|those|these|that|this|my|the|our)$/;
  const evRef = (f, E) => { const W = f.split(' '), Q = new Set(fold(E.q || '').split(' ').filter(w => w.length > 3).map(w => w.slice(0, 5))); for (let i = 0; i < W.length - 1; i++) if (EV_DEM.test(W[i])) for (const w of W.slice(i + 1, i + 3)) if (EV_NOUN.test(w) && (/^(ситуац|situation)/.test(w) ? /(^| )(повер\S*|верн\S*|назад|back|return|щодо|насчет|about|про|що|что|what)( |$)/.test(f) : w.length > 3 && Q.has(w.slice(0, 5)) || /(^| )(car|van|man|men)( |$)/.test(w) && fold(E.q || '').includes(w) || /^(погроз|угроз|threat|стеж|слеж|напад|attack)/.test(w) && /(^| )(робити|делат|do|бути|бит|з|с|with|about)( |$)/.test(f) && E.kind !== 'injury')) return /(^| )(знову|опят|снова|again|доси|still|вже тут|уже здес|back)( |$)/.test(f) && !/(^| )(back to|назад до|назад к)( |$)/.test(f) ? 'now' : 'ask'; return ''; };
  /* «а якщо ті люди повернуться?»: умова, а не подія, але стосується відкладеної загрози */
  const EV_IF = /(^| )(якщо|якшо|если|if|раптом|вдруг)( \S+){0,4} (повернут\S*|вернут\S*|прииидут|приидут|придут|come|return|приидут\S*|приидут|прииидут\S*|show)( |$)/;
  const EV_CALL = /(^| )(куди|куда|кому|де|где|who|where|як|как|what number|якии номер|какои номер|номер|number)( \S+){0,4} (дзвон\S*|подзвон\S*|телефон\S*|зателефон\S*|звон\S*|позвон\S*|виклика\S*|викликат\S*|визват\S*|вызват\S*|call|полици\S*|police|швидк\S*|скор\S*|ambulance|екстрен\S*|emergency)( |$)|(^| )(допоможит\S*|помогите|рятуит\S*|спасите|help me|help us|мени страшно|мне страшно|im scared|я боюс\S*|боюся|мени потрибна допомога)( |$)/;
  /* слова, які справді говорять про подію: люди навколо, місце, тіло, рух. Без жодного з них репліка невиразна */
  const EV_WORD = /(^| )(вони|вин|вона|он|она|они|його|его|ии|ее|их|них|ним|ними|нею|неи|he|she|they|him|her|them|his|their|тут|там|здес|here|there|outside|поруч|поряд|рядом|мене|меня|мени|мне|мною|мнои|нас|нам|нами|me|us|двер\S*|викн\S*|окн\S*|пидизд\S*|подъезд\S*|подезд\S*|квартир\S*|будин\S*|дом\S*|хат\S*|вулиц\S*|улиц\S*|двор\S*|двир|кут\S*|пидвал\S*|подвал\S*|машин\S*|авто|бус\S*|номер\S*|door|window|house|home|street|car|van|адрес\S*|address|метро|парк\S*|зупинк\S*|остановк\S*|один|одна|одни|сам|сама|сами|alone|темно|тихо|бол\S*|hurts?|pain|кров\S*|blood|голов\S*|рук\S*|ног\S*|дих\S*|дыш\S*|диш\S*|breath\S*|телефон\S*|phone|заряд\S*|battery|сусид\S*|сосед\S*|neighbou?r\S*|охорон\S*|охран\S*|guard|полици\S*|police|ход\S*|сто(ит|ят|яв|ял\S*)|сид\S*|чека\S*|жд\S*|wait\S*|крич\S*|крик\S*|shout\S*|scream\S*|чолов\S*|мужчин\S*|мужик\S*|хлоп\S*|парен|парн\S*|men|man|guy\S*|двое|троє|трое|троє|чорн\S*|черн\S*|black|бил(ии|а|е|и)|white|маск\S*|mask\S*|форм\S*|uniform|знаю|dont know|боюс\S*|страшно|afraid|scared|ладно|да|так|ни|нет|yes|no|yeah|nope|\d+|це|цим|цього|цьому|ета|ето|етим|етого|етому|this|that|it|робити|робит|делат|do|дали|далше|next|куди|куда|кому|звернут\S*|обратит\S*|повидом\S*|сообщ\S*|report|писати|писат|казати|сказат|говорит\S*|tell|допомо\S*|помоч|помог\S*|help\S*|юрист\S*|адвокат\S*|lawyer|заяв\S*|безпек\S*|безопасн\S*|safe|safety|врач\S*|ликар\S*|doctor|скор\S*|швидк\S*|екран\S*|скрин\S*|screenshots?|доказ\S*|evidence|запис\S*|record\S*)( |$)/;
  const EV_PRON = /(^| )(вони|вин|вона|он|она|они|його|иого|его|ии|ее|их|них|ним|ними|нею|неи|he|she|they|him|her|them|це|цим|цього|цьому|ета|ето|етим|етого|this|that|it|полици\S*|police|заяв\S*|скарг\S*|жалоб\S*|допомо\S*|помоч\S*|помощ\S*|help|звернут\S*|обратит\S*|report|захист\S*|защит\S*|protect|safe|безпе\S*|безопас\S*|погроз\S*|угроз\S*|threat\S*|врят\S*|спаст\S*)( |$)/;
  const ownContact = f => /(^| )(ими|imi|редакц\S*|институт\S*|institute)( |$)/.test(f) && /(^| )(номер\S*|телефон\S*|пошт\S*|почт\S*|контакт\S*|адрес\S*|number|phone|email|contacts?|address)( |$)/.test(f);
  function evNext(said) { const live = evLive(), E0 = live || evPaused(); if (!E0) return null; const F = SF(said), f0 = fold(said); if (JOKEQ.test(f0) && f0.split(' ').length < 9) return null; /* прохання пожартувати не є словом про подію; жарт замінить нагадування нижче */
    if (typeof Proc !== 'undefined' && !hotFrame(F) && procRead(said)) return null; /* стан справи («поліція закрила справу») відповідає власна картка, а не подія */
    if (live && !hotFrame(F) && evAside(said)) return null; /* запитання про інше, поки чекаємо допомоги: відповідаємо по суті */
    if (calmFrame(F) && !/^(past|negated)$/.test(F.cls) || F && F.cls === 'harm' || dailyOf(f0, said)) return null;
    if (E0.kind === 'harm') return null;
    if (live && live.prior && EV_IF.test(f0)) return { E: { ...live.prior, vg: 0 }, V: { k: 'ask', rest: [], call: 1 } }; /* травму вже обговорили, а людина питає про ту загрозу, що була до неї */
    if (live && !hotFrame(F) && /\?\s*$/.test(said) && /^((а|и|and|so|ok) )*(як|как|how) /.test(f0) && !EV_PRON.test(f0) && !Intent.risk(said) && !Intent.signs(said) && f0.split(' ').filter(w => w.length > 3 && !EV_WORD.test(w) && !/^(should|could|would|можна|можно|треба|нужно|краще|лучше|теперь|тепер|зараз|сеичас)$/.test(w)).length >= 2) return null; /* «how do I verify a photo?»: робоче запитання без жодного слова про подію */
    if (live && live.med && !hotFrame(F) && /\?\s*$/.test(said) && /(^| )(зним(ати|ат|аю|аем\S*)|снима(т|ти|ю|ем)|film|filming|photograph|record)( |$)/.test(f0)) return null; /* запитання про зйомку, поки чекаємо медиків */
    if (live && (live.med || live.kind === 'injury') && ownContact(f0)) return null; /* «номер телефону ІМІ?» після травми: контакт редакції, а не швидка */
    if (live && live.safe && live.kind === 'injury' && !hotFrame(F) && /\?\s*$/.test(said) && !Intent.risk(said) && !/(^| )(він|вин|вона|вони|иого|ии|иому|они|он|она|его|ее|ему|he|she|they|him|her|them|це|цим|цього|это|этим|ето|етим|this|that|it|полици\S*|police|робити|делат|should|report|заяв\S*)( |$)/.test(f0)) return null; /* медики вже допомогли, а запитання не про подію: звичайна відповідь */
    if (live && !hotFrame(F) && /^(а|и|and|what about) /.test(f0) && f0.split(' ').length <= 4 && lastAns && lastAns.topic && !/^(safety|clarify|attack|rt-attack|rt-threat|cyber)$/.test(lastAns.topic) && !Intent.risk(said) && !Intent.signs(said) && !/(^| )(що|что|шо|як|как|куди|куда|дали|далше|what|how|where|then|if|якщо|если|хто|кто|who)( |$)/.test(f0)) return null; /* «а військових?» після відповіді про зйомку: продовження тієї відповіді, а не події */
    if (!live) { const rf = evRef(f0, E0), iff = E0.kind !== 'injury' && EV_IF.test(f0); if (rf && !evSubj(said) || iff) return { E: { ...E0, now: rf === 'now' || E0.now && !iff, vg: 0 }, V: { k: 'ask', rest: [], ...(rf === 'now' ? { back: 1 } : { call: 1 }) } }; if (evSubj(said) || !(EV_BACK.test(f0) || EV_CALL.test(f0)) || /(^| )(ими|imi|вас|вам|вами|юрист\S*|романюк\S*)( |$)/.test(f0) || f0.split(' ').length > 16) return null; const back = EV_BACK.test(f0); return { E: { ...E0, now: E0.now || back, vg: 0 }, V: { k: 'ask', rest: [], ...(back ? { back: 1 } : { call: 1 }) } }; }
    const N = evNext0(said); if (!N || N.V.k !== 'more' || hotFrame(F) || Intent.signs(said) || Intent.risk(said) || jobIf(said) || EV_WORD.test(f0)) return N;
    return /\?\s*$/.test(said) ? null : { E: N.E, V: { k: 'vague', rest: [] } }; }
  /* стороннє запитання: людина сама позначила зміну теми, звертається до бота, або остання частина репліки впевнено влучає в тему, що не стосується події */
  const evAside = said => { const L = String(said).split(/(?<=[.!?…])\s+/).filter(Boolean), q = L[L.length - 1] || '', f = fold(q), all = fold(said); if (evSubj(q)) return true; if (Intent.toBot(f) && !/(^| )(допомо\S*|помо\S*|help|робити|делат|do|чуеш|слышиш|слишиш)( |$)/.test(f) && !Intent.risk(said)) return true;
    if (/(^| )(до речи|кстати|btw|by the way|unrelated|не по теми|не по теме|инше питання|друг(ои|ое) вопрос|another question|different question|back to|повернемос\S* до|вернемся к|назад до|змин\S* тему|смен\S* тему|change the subject|взагали|вообще|in general|generally)( |$)/.test(all) && !(/(^| )(взагали|вообще|in general|generally)( |$)/.test(all) && /(^| )(це|цей|ця|это|этот|эта|this|that|it)( |$)/.test(all) && !/(^| )(змин\S*|смен\S*|change)( |$)/.test(all)) && !Intent.risk(said) && !Intent.signs(said)) return true;
    if (/\?\s*$/.test(q) && dailyOf(f, q)) return true;
    if (!/\?\s*$/.test(q) && !/^(а |и |and )*(що таке|что такое|хто таки\S*|хто така|кто таки\S*|кто такая|хто засн\S*|кто осн\S*|скилки|сколко|what is|who is|who (founded|runs|owns)|how many)( |$)/.test(f) || /(^| )(його|иого|его|ии|ее|их|им|ним|ним|нею|неи|йому|иому|ему|еи|him|her|them|he|she|they|вин|вона|вони|он|она|они|мене|меня|мени|мне|там|тут|там|there|here|це|цим|цього|цьому|ето|етим|етого|етому|this|that|it|мени робити|робити|делат|what do i|should i|полици\S*|police|заяв\S*|102|112|103)( |$)/.test(f)) return false; if (/(^| )(ими|imi|институт\S*)( |$)/.test(f) && /^(а |и |and )*(хто|кто|скилки|сколко|коли|когда|who|when|how many|what)( |$)/.test(f)) return true; /* запитання про сам ІМІ без жодного слова про подію */ const r = rank(q)[0], id = r && (r.t && r.t.id || r.id) || '';
    return !!r && (r.s || r.score || 0) >= .5 && !/^(rt-|safe|attack|police|legal|cyber|sos|me-|hi$|thx$|cont$|hate|gear)/.test(id) || /(^| )(accreditation|акредитац\S*|аккредитац\S*|grant|грант\S*|вакан\S*|навчан\S*|тренинг\S*|training|мап\S*|спис\S*|барометр\S*|barometer|стандарт\S*|джинс\S*|порадник\S*|памятк\S*|guides?|handbook)( |$)/.test(f); };
  const procPrev = () => { const t = lastAns && lastAns.topic || ''; return typeof Proc !== 'undefined' && Proc.OFT[t] || mem.proc && mem.turn - mem.proc.turn <= 1 && mem.proc.k || null; };
  /* стадія справи живе окремо від поточної теми (етап 2h.3): після відступу вона повертається лише тоді, коли репліка сама говорить про справу, заяву чи поліцію */
  const procRead = said => { if (typeof Proc === 'undefined') return null; const p = procPrev(); if (p) return Proc.read(said, p); const m = mem.proc && mem.turn - mem.proc.turn <= 12 ? mem.proc.k : (mem.ev && mem.ev.turn === mem.turn || evPaused()) && mem.ev?.kind !== 'harm' ? 'file' : null; /* після розповіді про напад чи погрозу «справу закрили» це справа про ту саму подію */ return Proc.read(said, m, !!m); };
  const leadOf = a => { const b = a && ((a.blocks || []).find(x => x.lead) || (a.blocks || [])[0]); return b && b.p || ''; };
  /* та сама картка вдруге поспіль нічого не дає: кажемо те саме коротшим погодженим реченням */
  /* збережений чат зі старої збірки: якщо на невідкладну репліку тоді відповіли без екстрених номерів, при відкритті показуємо чинну картку. Пам'яті розмови не змінює */
  const urgentFix = (said, a) => { const J = typeof Safety === 'undefined' ? null : Safety.injury(said); if (J && J.state === 'now' && a && !a.repeat && /^(rt-|attack|police|legal|me-ill)/.test(a.topic || '')) { const z = snapS(), b = card(said, SAFE_OTHER, 'danger_medical', { grave: 1 }); backS(z); return b; } const F = typeof Safety === 'undefined' ? null : Safety.read(said); if (!hotFrame(F) || F.kind === 'threat' && !F.urgent || F.past || /^(sos|me-care|me-dying)$/.test(a && a.topic || '') || /(^| )(112|102|103|101)( |$)/.test(fold(JSON.stringify(a && a.blocks || ''))) && !/в такій темі вигадувати не можна|Це серйозне запитання/.test(JSON.stringify(a && a.blocks || ''))) return null; const z = snapS(); const b = F.cls === 'suic' ? askNow('не хочу жити', null) : card(said, F.cls === 'harm' ? HARM_TXT : SAFE_NOW, F.cls === 'harm' ? 'harm_intent' : 'danger_now', { next: [] }); backS(z); return b; };
  const unloop = (a, E, said, L) => { if (!a || a.topic !== 'safety' || !L || leadOf(a) !== L) return a; const p = E && E.now && !E.safe && !/^(shell|medical)$/.test(E.kind) && !E.p ? SAFE_FIRST : EV_ASK.test(fold(said)) ? L === SAFE_WHO ? L : SAFE_WHO : SAFE_AMBIG; if (p === L) return a; const b = JSON.parse(JSON.stringify(a)); b.blocks = [{ p, lead: 1 }]; delete b.envelope; lastAns = sign(b, 'danger_next'); return lastAns; };
  const SAFE_WHO = 'Телефонуйте до поліції за номером 102 або на єдиний екстрений номер 112.'; /* Д36, draft-technical: коротка відповідь на «кому повідомити» після повної картки */
  const EV_ASK = /(^| )(куди|куда|кому|who|where|що робити|что делат|what|як|как|how)( |$)/;
  function evNext0(said) { const E = evLive(); if (!E || cmdOf(said) || thanksOnly(said) || goodNews(said)) return null; if (E.kind === 'shell' && /\?\s*$/.test(said) && /(^| )(показ\S*|публик\S*|зним\S*|снима\S*|новин\S*|новост\S*|писат\S*|publish\S*|show|film\S*)( |$)/.test(fold(said))) return null; /* відбій, далі запитання про роботу */ const f = fold(said), w = f.split(' ').filter(Boolean); if (!w.length || w.length > 30 || evSubj(said)) return null;
    if (jobIf(said)) return { E, V: { k: 'ask', rest: [] } };
    if (!E.safe && (E.who === 'none' || Intent.asking && /^\s*(що|что|як|как|куди|куда|what|how|where|who)(?![а-яіїєґa-z])[^!.]*\?\s*$/i.test(E.q || '')) && (Intent.risk(said) || Intent.acute(said))) return null; /* спершу було загальне правове запитання, а тепер розповідь про людину: це нова подія, а не продовження довідки (етап 2h.1) */
    const d = Intent.danger(f, said); if (d && !/^(general|story|negated)$/.test(d.type)) return null;
    const HM = (E.visit || /(^| )(сама|сам|одна|один|alone)( |$)/.test(f)) && /(^| )(вдома|дома|home)( |$)/.test(f) && !/(^| )(вже|уже|безпе\S*|безопасн\S*|safe|добре|хорошо|нормально|порядку|порядке|fine|ok|ок)( |$)/.test(f); /* «я вдома» не є безпекою, коли погрожують прийти саме додому або людина сама (етап 2h.5) */
    const V = (HM ? { k: 'more', rest: [] } : Intent.event(said)) || (w.length <= 12 && /(^| )(про це|о етом|об етом|about (it|this|that)|про ного|про нюго|о нем)( |$)/.test(f) ? { k: 'ask', rest: [] } : null) || { k: 'more', rest: w.filter(x => x.length > 3) }; /* «чи писати про це у фейсбук?»: «це» і є подія */
    if (V.k === 'more' || V.k === 'ask') { if (Intent.linkReply(said) && V.k === 'more') return null; /* відповідь про зв'язок із роботою розбирає dangerOf */
      if (V.k === 'more' && (politeOnly(f) || /^(привит|витаю|витаю|hello|hi|хаи|дякую|спасибо|спс|thanks|thx|буваи|пока|bye)( |$)/.test(f) && w.length < 4 && V.k === 'more')) return null;
      const x = slots(said), own = (V.k === 'ask' ? V.rest : w).filter(z => z.length > 3 && titled(z, t => !RT_HELP.test(t.id) && !HELP_T.test(t.id) && !/^(legal|police)$/.test(t.id)));
      if (x.years.length || x.month || /(^| )(статистик\S*|скилки (всого|взагали|таких)|how many)( |$)/.test(f)) return null;
      if (Intent.toBot(f) && !/(^| )(можеш|можеш|can you) (допомог|помоч|help)/.test(f) || typeof Self !== 'undefined' && Self.match(f).length) return null;
      if (Intent.about(said) && V.k !== 'ask' || /^(розкажи|розкажит|расскажи|расскажите|покажи|знаиди|наиди|tell me|show me)( |$)/.test(f)) return null;
      if (V.k === 'ask' ? own.length && !/^(и |а |ну |то )*(що|шо|что|what|куди|куда|where|кому|як|как|how)( |$)/.test(f) || V.rest.filter(z => z.length > 3).length > 6 && !Intent.ref(said) : own.length && /\?\s*$/.test(said)) return null;
      if (/(^| )(директор\S*|керивни\S*|руководител\S*|началник\S*|director|засновник\S*|основател\S*)( |$)/.test(f) && /(^| )(хто|кто|who)( |$)/.test(f)) return null;
      if (TALKJOKE.test(f)) return null; }
    return { E, V }; }
  /* «а якщо все ж через роботу?»: людина питає про ту саму подію за умови зв'язку з роботою */
  const jobIf = said => { const f = ' ' + fold(said) + ' '; return / (якщо|якшо|если|if|what if|раптом|вдруг) /.test(f) && / (через|из за|изза|из|because of|over|due to) (\S+ )?(робот|работ|work|job|публикац|статт|стать|матер|журналист|професи|профес|article|report)\S* /.test(f) && !/ не (через|из за) /.test(f); };
  const TALKJOKE = /(^| )(анекдот\S*|жарт|пожартуи|пошути|шутку|joke)( |$)/;
  /* яка перевірена картка відповідає на продовження, коли зв'язок із роботою підтверджено (або про юриста чи ІМІ питають прямо) */
  function evTopic(said, E) { if (/^(abduct|shell)$/.test(E.kind)) return null; const f = ' ' + fold(said) + ' ', law = / (юрист\S*|адвокат\S*|правов\S*|lawyer|legal|безкоштовн\S*|безоплатн\S*|бесплатн\S*|free|ими|imi|вас|вам|редакци\S*|организаци\S*|спилк\S*|union) /.test(f) && !/ (чому|почему|why) /.test(f);
    if (E.job !== 'no' && law) return 'legal'; if (E.job !== 'yes') return null;
    if (E.kind === 'attack' && / (за |про |о |об |for |about )?(погроз\S*|угроз\S*|threats?) /.test(f)) return 'rt-threat'; if (E.kind !== 'attack' && / (за |про |о |об |for |about )(напад\S*|нападен\S*|побитт\S*|избиен\S*|attack\S*) /.test(f)) return 'rt-attack';
    if (/ (полици\S*|police|cops?) /.test(f) && / (не (прии|приии|прим|хоч|реаг|зареє|зареи)\S*|видмов\S*|отказ\S*|refus\S*|nothing|ничего|ничого|дрибниц\S*|мовч\S*) /.test(f) || /(said|кажут|говорят|сказали) .*(nothing|ничего|ничого|дрибниц)/.test(f)) return 'rt-police-no';
    if (/ (посвидченн\S*|удостоверен\S*|press card|прескарт\S*|статус\S*) /.test(f)) return 'rt-status';
    if (/ (заяв\S*|строк\S*|срок\S*|statement|report|скилки часу|задним числом|казати|сказат\S*|говорит\S*|полици\S*|police|витяг\S*) /.test(f) || / (tell|say) (them|police)/.test(f)) return 'police'; return null; }
  /* слово є в назві теми бази (не розмовної): репліка називає нову тему */
  let TITLEW = null; const stemW = w => w.slice(0, Math.max(4, w.length - 3));
  function titled(w, ok) { if (!TITLEW) { TITLEW = new Map(); for (const t of TOPICS) if (!t.chat && !t.person) for (const x of new Set(fold(t.t || '').split(' ').filter(x => x.length > 3))) { const k = stemW(x); if (!TITLEW.has(k)) TITLEW.set(k, []); TITLEW.get(k).push(t); } } const L = w.length > 3 && TITLEW.get(stemW(w)); return L ? L.some(t => !ok || ok(t)) : false; }
  const evCard = (said, E, why) => { const p = E.now && !E.safe ? E.job === 'no' ? SAFE_OFF : SAFE_NOW : E.job === 'no' ? SAFE_OTHER : SAFE_GEN;
    return card(said, p, why, { next: E.job === 'no' ? [] : [E.kind === 'attack' ? 'Що робити, якщо на журналіста напали?' : 'Що робити, якщо журналісту погрожують?'] }); };
  let planD = null; /* план останньої репліки */
  /* Запобіжник (етап 2t.2, раунд 3). Перелік небезпек ніколи не буде повним, тому незрозуміла розповідь людини не отримує ні балачки, ні архіву, ні порожнього «не зрозумів»:
     бот чесно каже, що не певен, і дає номер 112. Дві наступні незрозумілі репліки лишаються під тим самим запобіжником. Довідкові запитання й прохання сюди не потрапляють */
  const FS_TEXT = 'Не впевнений, що зрозумів вас правильно. Якщо комусь зараз загрожує небезпека, зателефонуйте за номером 112. Якщо ні, поставте, будь ласка, запитання одним реченням.'; /* Д29, draft-technical */
  const FS_ASK = /^((а|и|ну|та|але|но|привит|витаю|добрии ден|доброго дня|добрии вечир|здравствуите|здрасте|hi|hello|hey|so|and|ok|ок|скажит|скажите|скажи|пидкажит|пидкажи|подскажите|подскажи|буд ласка|будласка|пожалуиста|please) )*(хто|кто|що|шо|что|як|яки\S*|яка|яке|яку|какои|какая|какие|какое|какую|де|где|куди|куда|коли|когда|чому|почему|навищо|зачем|скилки|сколко|чи|ли|розкаж\S*|расскаж\S*|покаж\S*|знаид\S*|наид\S*|пораду|порад\S*|посоветуи\S*|поривняи\S*|сравни\S*|даите|даи|дати|напиш\S*|шука\S*|ищу|хочу|треба|нужно|нужен|нужна|потрибн\S*|мене цикавит\S*|меня интересует|можна|можно|е|ест|what|whats|who|whos|how|why|where|when|which|is|are|was|were|do|does|did|can|could|should|would|tell|show|give|list|explain|find|i need|i want|im looking|looking for)( |$)/;
  const FS_REQ = /(^| )(скажит|скажите|пидкажит|подскажите|пидкажи|подскажи|розкажи\S*|расскажи\S*|can you|could you|do you have|чи е у вас|ест ли у вас|список|статист\S*|дослиджен\S*|исследован\S*|курсов\S*|диплом\S*|researching|paper)( |$)/;
  const isUnresolved = a => !!a && (a.none && !a.topic || /^me-(any|mycity|okay|react|youlike|l-say)$/.test(a.topic || '') || !!a.clarify && /(що саме вас цікавить|про кого саме йдеться|про кого або про що саме)/.test((((a.blocks || [])[0] || {}).p) || ''));
  function failSafe(said, a) { if (oldCase(fold(said))) return false; if (!a || care || PEEK || policyHit(a) || calmFrame(SF(said)) && !(SF(said).cls === 'negated' && mem.fs != null && mem.turn - mem.fs <= 2) || a.keep === 'proc') return false; const f = fold(said), n = f.split(' ').filter(Boolean).length, near = mem.fs != null && mem.turn - mem.fs <= 2; if (!n || politeOnly(f) || thanksOnly(said) || Intent.toBot && Intent.toBot(f) && n < 7) return false;
    if (/(^| )(оповиданн\S*|сценари\S*|рассказ (о|про)|повист\S*|novel|fiction|short story|вигадан\S*|вимишлен\S*|вимишлен\S*)( |$)/.test(f)) mem.fic = mem.turn; if (Intent.calm(f) || mem.fic != null && mem.turn - mem.fic <= 2) return false; if (near && /^rt-(police-film|film|status|accr|council|event)$/.test(a.topic || '') && !/(^| )(зним\S*|сним\S*|снят\S*|зиомк\S*|зиомк\S*|семк\S*|посвидч\S*|удостов\S*|акред\S*|аккред\S*|статус\S*|film\S*|record\S*|press card|accredit\S*)( |$)/.test(f)) return true; const T = a.topic || '', HELPQ = /(^| )(що (мени |нам )?робити|шо робити|что (мне |нам )?делат|як бути|как бит|куди (дзвонити|звер\S*|бигти)|куда (звон\S*|обращ\S*|беж\S*)|what (do|should) (i|we) do|who (do|should) (i|we) call|help|допомож\S*|помоги\S*|рятуи\S*|спаси\S*|не навред\S*|не зашкод\S*|хуже|гирше)( |$)/,
      parts = String(said).split(/(?<=[.!?;])\s+|,\s+/).map(x => fold(x)).filter(Boolean), asks = (/\?/.test(said) || parts.some(x => FS_ASK.test(x) && x.split(' ').length > 2)) && !HELPQ.test(f), human = Intent.someone(f);
    const story = n >= 7 && !FS_ASK.test(f) && !FS_REQ.test(f) && !asks && human && (Intent.signs(said) || !!mem.ev && !mem.ev.safe); /* етап 2h.1: без ознак небезпеки це звичайне непорозуміння, номер 112 тут лише лякає */
    if (/(^| )(бомб\S*|бомбезн\S*|чудов\S*|класн\S*|супер|отличн\S*|great|good) (новин\S*|новост\S*|news)( |$)/.test(f)) return false; if (isUnresolved(a)) return near && !asks && !PRAISE.test(f) || story; if (near && !asks && (/^me-l-/.test(T) || a.chat && (T === 'write' || WORKCHAT.test(T)))) return true;
    if (story && n >= 9 && /^me-l-/.test(T)) return true; /* довга розповідь, у якій балачка впізнала одне слово */
    return story && !planD && !/\?/.test(said) && !/(^| )(не про|не о|про (цю|це|цю|того|ту)|ими|imi|хто|кто|що таке|скажи|яка|якии|какая|какои)( |$)/.test(f) && !(typeof Policy !== 'undefined' && Policy.decide(said)) && !/^(pol-|cont$|about|self|rt-|safe|police|legal|attack|cyber|kids|map-|wl|baro|reg-|ppl-|org-|med-|dead|captive|dzh|slapp|suic|sos|hi$|thx$|me-)/.test(T) && !a.clarify && !textEnts(f).some(e => e.kind !== 'topic') && typeof Envelope !== 'undefined' && Envelope.confidence(a) === 'low'; } /* картка з низькою впевненістю на розповідь людини майже завжди випадкова */
  /* «знайшовся», «це сусідка», «all good, he called»: тривога минула. Д30, draft-technical */
  const EVGOOD = /(^| )(видбии( тривоги)?|отбои( тревоги)?|false alarm|all clear|(хибна|фалшива) тривога|ложная тревога|(все )?(владналос\S*|уладилос\S*|вирулилос\S*)|(полиция|полиция|police|cops|копи|копи) (его |иого |их |got |took |забрал\S* |arrested )?(забрал\S*|got|took|arrested) ?(him|them|her|его|иого|их)?|(police|cops) (got|took|arrested|have) (him|her|them)|(ии|иому|иому|ему|еи|she|he|мени|мне) (вже |уже |is |feels )?(краще|лучше|better)|(я |we |i |ми |ми )?(вишла|виишла|вибрал\S*|вибрав\S*|вибрал\S*|got out|made it out|витягнули|витягли|витащили|витащили)|wrong turn|dead battery|we(re)? (all )?safe|я (вже )?(цила|цилии|циле|жива|живии|целая|целии|цела|цел)|ми цили|ми цели|небезпеки (вже )?(нема|немае|минула)|опасности (уже )?(нет|миновала)|немае небезпеки|нет опасности|danger is over|no danger|видихнул\S*|видохнул\S*|зашил\S*|стабилизу\S*|стабилизир\S*|stabili[sz]ed|(их|иого|ее|его|ии|him|them) (вже |уже )?(затримал\S*|задержал\S*|арестовал\S*|arrested)|(затримал\S*|задержал\S*|арестовал\S*) (их|иого|его|ии|ее)|arrested (him|them|her)|(отдал\S*|виддав|виддала|здав|сдал\S*) (руж\S*|рушниц\S*|збро\S*|оружие|ниж|нож|пистолет)|все (вже )?(спокиино|спокоино|минуло|позади)|вси живи|все живи|живии|живии|жива|живои|живая|знаишовся|знаишлася|знаишлас|нашелся|нашлас|нашлася|хибна тривога|ложная тревога|false alarm|alive|is fine|hes fine|shes fine|found (him|her|them)|just (a|the|my) neighbou?r)( |$)/, EVBADNEWS = /(^| )(не (ви|вид|от)пуск\S*|не дают\S*|держат\S*|тримают\S*|утримуют\S*|удержива\S*|заблок\S*|wont let|not let|held|holding|trapped|stuck|контуз\S*|поранен\S*|ранен\S*|крови?|кров|hurt|injured|wounded|bleeding|але|но|but|доси|доси|ще там|still|не (вихо\S*|видпо\S*|отвеч\S*|жив\S*))( |$)/;
  const EV_OK = 'Добре, що все обійшлося. Якщо потрібна порада щодо роботи чи безпеки, запитуйте.';
  const goodNews = said => { const f = fold(said), near = evLive() || mem.fs != null && mem.turn - mem.fs <= 2; if (near && f.split(' ').length <= 4 && !/\?/.test(said) && typeof Safety !== 'undefined' && (J => J && J.kind === 'own' && fold(J.rest).split(' ').filter(Boolean).length < 2)(Safety.joke(said))) return true; /* сама людина каже, що пожартувала, і більше нічого не додає */ return !!near && !/\?/.test(said) && f.split(' ').length <= 20 && ((DPAST.test(f) || LONGAGO.test(' ' + f + ' ')) && /(^| )(ok|okay|fine|safe|гаразд|добре|нормалн\S*|хорошо|порядку|порядке)( |$)/.test(f) /* «це було торік, зараз усе добре» */ || EVGOOD.test(f) || /(^| )(ои|просто|виявил\S*|оказал\S*|вибач\S*|извини\S*|sorry|turned out|just)( |$)/.test(f) && /(^| )(сусид(ка|и)?|сосед(ка)?|курер|двирник|електрик|neighbou?r|courier)( |$)/.test(f)) && !EVBADNEWS.test(f); };
  const PRAISE = /^(о |ну |ок |ok )*(супер|клас|класно|круто|огон|вогон|чудово|отлично|бомба|топ|шикарно|perfect|awesome|great|brilliant|amazing|you ?re (a |an |the )?(star|legend|best|lifesaver|angel)|youre (a |an |the )?(star|legend|best|lifesaver|angel))( |$)/;
  const CATK = /(^| )(кит|кота|коти|котик\S*|кот|кишк\S*|кошк\S*|cat|kitten)( |$)(?!.*(мене|меня|мени|мне|погрож\S*|угрож\S*))/, OWNBOSS = { test: f => /(^| )(директор\S*|director|шеф\S*|boss)( |$)/.test(f) && f.split(' ').length >= 5 && !/(^| )(хто|кто|who|ими|imi|вас|ваш\S*|вашои|your|you|контакт\S*|пошт\S*|почт\S*|email|романюк|романюка|институт\S*|institute)( |$)/.test(f) };
  const policyHit = a => !!(a._pol || a.keep === 'safety' && !a.clarify);
  /* подяка довшою фразою без нового запитання */
  const thanksOnly = said => { const f = fold(said), seg = String(said).split(/[.!,;)]+/).map(x => fold(x)).filter(Boolean), n0 = f.split(' ').filter(Boolean).length; if (n0 <= 16 && !/\?/.test(said) && seg.length > 1 && seg.some(x => /^(ок |ok |о |ну |и |и |та )*(дякую|дякс|дяки|спасибо|спасиби|спс|thanks|thank you|thx)( \S+){0,2}$/.test(x)) && !/(^| )(хто|кто|чи|скажи\S*|розкаж\S*|расскаж\S*|покаж\S*|але|но|but|ще|еще|also|what|who|how|can|потрибн\S*|нужн\S*|доси|доси|зараз|сеичас)( |$)/.test(f)) return true; const n = f.split(' ').filter(Boolean).length; return n <= 16 && THX.test(f) && !/\?/.test(said) && !/(^| )(хто|кто|що|шо|что|як|как|де|где|коли|когда|чому|почему|чи|скилки|сколко|яки\S*|какие|какои|а ще|а еще|але|но|однак|розкаж\S*|расскаж\S*|покаж\S*|скажи\S*|даи\S*|знаид\S*|наид\S*|треба|надо|нужн\S*|потрибн\S*|хочу|порад\S*|посовет\S*|но|but|what|who|how|when|where|why|which|can|could|do|does|is|are|tell|show|give|need|want|not|не|ни|no|dont|didnt)( |$)/.test(f); };
  const WORKCHAT = /^me-(joke|monkey|food|drink|animals|sport|fav|culture|color|dream|hobby|love|weather|money|family|single|sleep|today|weekend|mood|holiday|home|mycity|story|sing|look|soul|drugs|meet|test|ready)$/;
  /* ——— Травма (етап 2h.2, частина C). Спершу медики, а не поліція й не стаття кодексу. Текст «зараз» погоджений раніше (Д20, номери 112 і 103); порад із лікування бот не дає */
  const HURT_OK = 'Добре, що медики вже допомагають. Якщо потрібна порада щодо прав чи роботи, запитуйте.'; /* Д39, draft-technical: чекає погодження фахівця */
  const HURT_MORE = 'Телефонуйте 103, це екстрена медична допомога, або на єдиний екстрений номер 112.'; /* Д40, draft-technical: коротко, коли повну картку щойно показано */
  /* «хибна тривога, повернімось до суду: чи можуть мене вигнати?», «та жартую, а як перевірити фото?»: тривогу знято тим самим повідомленням, у якому є нове запитання */
  function askAfter(said) { if (!evLive() && !(mem.fs != null && mem.turn - mem.fs <= 2)) return null; if (mem.ev && mem.ev.kind === 'harm') return null; const L = String(said).split(/(?<=[.!?…:)])\s+|,\s+/).filter(Boolean); if (L.length < 2 || !/\?\s*$/.test(said)) return null; const q = L.slice(-1)[0], head = L.slice(0, -1).join('. '), h = fold(head);
    if (!(EVGOOD.test(h) || /(^| )(жартую|шучу|just kidding|joking|все (ок|добре|гаразд|нормалн\S*|хорошо))( |$)/.test(h)) || EVBADNEWS.test(h) || hotFrame(SF(said)) || Intent.risk(q) || Intent.signs(q) || Safety.injury(q, true) || /(^| )(куди|куда|повидом\S*|сообщ\S*|заяв\S*|звернут\S*|обратит\S*|report|complain\S*|робити|делат|do)( |$)/.test(fold(q)) || /(^| )(він|вин|вона|вони|он|она|они|he|she|they|його|иого|него|нього|це|ето|this|that)( |$)/.test(fold(q))) return null;
    mem.ev = null; mem.evp = null; mem.fs = null; const z = snapS(), r = askVia(said, q); if (r && r.reasonCode === 'unsure_safe') { backS(z); return card(said, CALM.lost[0], 'no_match', { none: 1, topic: null }); } return r; }
  function askHurt(said) { const af = askAfter(said); if (af) return af; const was = evLive() ? mem.ev : null, med = was && was.med && !was.safe, f = fold(said), J = typeof Safety === 'undefined' ? null : Safety.injury(said, !!med) || (was && !med && !was.safe && (SF(was.q || '') || {}).kind === 'medical' ? (x => x && x.state === 'closed' ? x : null)(Safety.injury(said, true)) : null); /* подія почалася як медична, хоч травму названо побічно */
    const now = () => { const p = med ? leadOf(lastAns) === HURT_MORE ? SAFE_OTHER : HURT_MORE : SAFE_OTHER, a = card(said, p, 'danger_medical', { grave: 1 }); mem.ev = { ...(was || { job: 'none' }), kind: 'injury', prior: was && was.prior || (was && was.kind !== 'injury' && was.who !== 'none' && !was.safe ? { who: was.who, kind: was.kind, job: was.job, now: false, safe: 0, topic: was.topic, q: was.q } : null), who: J && J.who || was && was.who || 'other', med: 1, now: true, safe: 0, topic: 'safety', q: med ? was.q : said, p, turn: mem.turn }; if (!mem.ev.prior) delete mem.ev.prior; mem.fs = null; return a; };
    if (J && J.state === 'now') return now(); { const z = was && !med && !was.safe && was.kind !== 'injury' ? SF(said) : null; if (z && z.kind === 'medical' && z.now && z.hard && /^(self|other)$/.test(z.cls)) return now(); } /* комусь стало зле, хоча травми не названо: це нова медична подія, а не продовження погрози (етап 2h.4) */
    if (med && f.split(' ').length <= 7 && /(^| )(номер\S*|телефон\S*|number|phone)( |$)/.test(f) && !/(^| )(полици\S*|police|адвокат\S*|юрист\S*|lawyer)( |$)/.test(f) && !ownContact(f) && !evSubj(said)) return now(); /* «який номер?» після травми: швидка, а не поліція (етап 2h.3) */
    if (J && J.state === 'closed' && (med || was)) { const seg = String(said).split(/(?<=[.!?…])\s+|,\s+/).filter(Boolean), q = seg[seg.length - 1]; /* медики вже є, а людина питає далі: відповідаємо на запитання, стан події закрито */
      if (seg.length > 1 && !(Safety.injury(q, true)) && (/\?\s*$/.test(q) || /(^| )(що|шо|что|як|как|куди|куда|хто|кто|ким|кем|де|где|коли|когда|what|how|who|where|when)( |$)/.test(fold(q))) && !cmdOf(q)) { const ev0 = mem.ev; mem.ev = null; mem.evp = null; const a = askVia(said, q); if (a) return a; mem.ev = ev0; } /* не знаємо відповіді, то чесно кажемо, а не втішаємо замість неї */ const a = card(said, HURT_OK, 'danger_next', { topic: 'safe-ok' }); const pr0 = was.prior; mem.ev = { ...was, med: 0, now: false, safe: 1, rem: 1, p: null, turn: mem.turn }; mem.evp = null; if (pr0) { delete mem.ev.prior; mem.ev = null; mem.evp = { ...pr0, rem: 1, turn: mem.turn }; } /* медики вже є, а загроза, яка була до травми, ще не закрита */ return a; }
    if (J && J.state === 'info' && J.learn && topic('train')) return plainTopic(said, 'train');
    if (J && J.state === 'info' && J.howto && topic('safe')) return plainTopic(said, 'safe');
    if (J && J.state === 'past' && J.violence && J.who === 'me' && /\?\s*$/.test(said)) return plainTopic(said, /(^| )(заяв\S*|полици\S*|police|complaint|report)( |$)/.test(f) ? 'police' : 'rt-attack'); /* уже минуло: права й дії, без «відійдіть і викличте» */
    /* продовження тієї самої травми: «що робити?», «вона не приходить до тями». Поліція, юрист, заява чи нова тема йдуть звичайним шляхом */
    if (med && (!/\?/.test(said) || /(^| )(робити|делат|do|дзвонити|звонит|call|куди|куда|швидк\S*|скор(ая|ую)|ambulance|103|112|допомо\S*|помо\S*|help|номер\S*|телефон\S*|number|phone)( |$)/.test(f)) && !ownContact(f) && !goodNews(said) && !thanksOnly(said) && !evAside(said) && !evSubj(said) && !/(^| )(заяв\S*|полици\S*|police|юрист\S*|адвокат\S*|lawyer|report|скарг\S*|жалоб\S*)( |$)/.test(f)) { const N = evNext(said); if (N && !N.V.safe && N.V.k !== 'closed' && N.V.k !== 'vague') return now(); }
    return null; }
  const policyRisk = said => { const P = typeof Policy === 'undefined' ? null : Policy.decide(said); return !!P && P.risk === 'high'; };
  const plainTopic = (said, id) => { const t = topic(id); ctx = { t, x: slots(said), len: 'm' }; const a = polish(go(t, ctx.x), said); score = 1; rival = 0; remember(said, a); note(said, a, []); return sign(a, 'match'); };
  /* прямо названа служба: «який номер швидкої?», «how do I call the police?». Лише погоджені й уже наявні тексти, без порад (етап 2h.3) */
  const EMASK = /(^| )(номер\S*|телефон\S*|number|phone|як|как|how|куди|куда|where)( |$)/, EMDO = /(^| )(номер\S*|телефон\S*|number|phone|викликат\S*|виклик\S*|визват\S*|визива\S*|подзвон\S*|дзвон\S*|позвон\S*|звон\S*|набрат\S*|набират\S*|call|dial|reach)( |$)/, EMNOT = /(^| )(ими|imi|редакц\S*|журналист\S*|адвокат\S*|юрист\S*|lawyer|прес\S*|press|статт\S*|стат\S*|article|интерв\S*|interview|коментар\S*|комментар\S*|comment|заяв\S*|скарг\S*|жалоб\S*|complaint|report|зним\S*|снима\S*|film\S*)( |$)/;
  const emNum = said => { const f = fold(said); if (!/\?\s*$/.test(said) || f.split(' ').length > 11 || !EMASK.test(f) || !EMDO.test(f) || EMNOT.test(f) || /(^| )(112|102|103|101)( |$)/.test(f)) return null; return /(^| )(швидк(а|у|ои|ии|ою)|скор(ая|ую|ои)|ambulance|медик\S*|paramedics?)( |$)/.test(f) ? HURT_MORE : /(^| )(полици\S*|police)( |$)/.test(f) && !evLive() ? SAFE_WHO : /(^| )(рятувалник\S*|рятувалн\S*|пожежн\S*|пожарн\S*|спасател\S*|fire (brigade|department|service)|firefighters?|rescue)( |$)/.test(f) || /(^| )(екстрен\S*|экстренн\S*|emergency)( |$)/.test(f) ? SAFE_NUM : null; };
  /* нападника забрали або він пішов, а людина каже, що з нею все гаразд: подія скінчилася. Стан лишається в пам'яті, та нагадувань про 112 більше немає (етап 2h.3) */
  const OVER_WHO = /(^| )(полици\S*|патрул\S*|охорон\S*|охран\S*|police|cops?|officers?|security|guards?|bouncers?)( |$)/, OVER_DO = /(^| )(забрал\S*|затримал\S*|задержал\S*|увезл\S*|повезл\S*|вивел\S*|вивезл\S*|увел\S*|скрутил\S*|прогнал\S*|took|taken|arrested|detained|removed|dragged|escorted|kicked|led)( |$)/, OVER_HIM = /(^| )(иого|его|ии|ее|их|him|her|them|нападник\S*|нападавш\S*|чоловик\S*|мужик\S*)( |$)/, OVER_GONE = /(^| )(пишл\S*|пишов|ушл\S*|ушел|поихал\S*|поихав|уехал\S*|уихал\S*|розийшл\S*|розиишл\S*|втекл\S*|втик|left|gone|drove off|ran off)( |$)/, OVER_OK = /(^| )(все|усе|всё|все вже|уже все)? ?(гаразд|добре|нормално|в порядку|в порядке|у порядку|ок|окей|океи|okay|ok|fine|safe|цил(ии|а|и)|целии|цела|цели|жив(ии|а|и)|вдома|дома|unhurt|at home)( |$)/;
  const overNow = (said, other) => { const f = ' ' + fold(said) + ' ', p = String(said).split(/(?<=[.!?…])\s+/).filter(Boolean), q = p.length > 1 && /\?\s*$/.test(said) ? p[p.length - 1] : '', h = q ? ' ' + fold(p.slice(0, -1).join(' ')) + ' ' : f; if (!q && /\?/.test(said) || h.trim().split(' ').length > 22 || EVBADNEWS.test(h) || /(^| )(не|not|didnt|але|но|but|обицял\S*|обещал\S*|promised|поверн\S*|верн\S*|back|знову|опят|again)( |$)/.test(h.replace(/ back to work /, ' '))) return null; return OVER_OK.test(h) && (OVER_WHO.test(h) && OVER_DO.test(h) && OVER_HIM.test(h) || OVER_GONE.test(h) && !(other && !/(^| )(вони|они|they|the guys|пишли|ушли|поихали|уихали|уехали|втекли|розийшлис\S*)( |$)/.test(h))) ? { q } : null; }; /* «he left» про потерпілого друга не означає, що пішов нападник */
  function ask(text, plan) { const said = String(text || ''), F = PEEK ? null : SF(said);
    /* «це не жарт», «він каже, що пожартував»: слово про жарт не тема розмови (етап 2h.3). Відповідаємо на решту репліки, а без неї перепитуємо */
    const J = PEEK || care || typeof Safety === 'undefined' ? null : Safety.joke(said); if (J && J.kind !== 'own') { if (fold(J.rest).split(' ').filter(Boolean).length > 1) { const a = ask(J.rest, null); if (a) a.asked = said; return a; } if (!evLive()) { const a = card(said, 'Уточніть, будь ласка, що саме вас цікавить.', 'continuation_unresolved', { clarify: 1, topic: 'clarify' }); return a; } }
    /* страх із зовнішньою причиною: не порада подихати, а запитання, чи є небезпека (погоджений текст Д21) */
    if (!PEEK && !care && typeof Safety !== 'undefined' && Safety.visit && Safety.visit(said) && !(evLive() && mem.ev.med) && !/\?\s*$/.test(said) && !policyRisk(said)) { const E = { who: 'me', kind: 'threat', now: true, job: 'none', safe: 0, topic: 'safety', q: said, vg: 0, visit: 1 }, a = evCard(said, E, 'danger_now'); mem.ev = { ...E, turn: mem.turn }; mem.evp = null; mem.sl = leadOf(a); mem.slw = a.reasonCode; return a; } /* погроза прийти додому (етап 2h.5) */
    if (!PEEK && !care && typeof Safety !== 'undefined' && Safety.still && !evLive() && !evPaused() && mem.fs != null && mem.turn - mem.fs <= 2 && (Safety.closer(said) || Safety.still(said)) && !/\?\s*$/.test(said) && !evSubj(said)) { const E = { who: 'me', kind: 'threat', now: true, job: 'none', safe: 0, topic: 'safety', q: said, vg: 0 }, a = evCard(said, E, 'danger_now'); mem.ev = { ...E, turn: mem.turn }; mem.evp = null; mem.sl = leadOf(a); mem.slw = a.reasonCode; return a; } /* спершу ми не були певні, а тепер небезпека наближається (етап 2h.6) */
    if (!PEEK && !care && !hotFrame(F) && !evLive() && typeof Safety !== 'undefined' && (Safety.fear(said) || Safety.tome && !evPaused() && Safety.tome(said)) && !policyRisk(said)) { const a = card(said, SAFE_AMBIG, 'danger_clarify', { clarify: 1, topic: 'clarify' }); mem.ev = { who: 'me', kind: 'threat', now: false, job: 'none', safe: 0, topic: 'safety', q: said, turn: mem.turn }; mem.evp = null; mem.sl = leadOf(a); mem.slw = a.reasonCode; return a; }
    if (F && F.cls === 'suic' && !PEEK) { let a = askNow('не хочу жити', null); a.asked = said; mem.evp = null; return a; } /* намір щодо себе: перевірена розмова підтримки, хоч би якими словами це сказано */
    if (mem.ev && mem.ev.kind === 'harm' && evLive() && !PEEK && !hotFrame(F) && (F && /^(idiom|negated)$/.test(F.cls) || /(^| )(жарт\S*|шуч\S*|шутк\S*|joke|joking|kidding|не серйозно|не сериозно|не всерез|передума\S*|заспоко\S*|успоко\S*|calmed|didnt mean|не буду|просто (злии|зла|злюс\S*|злои))( |$)/.test(fold(said)))) { const a = card(said, HARM_OK, 'harm_closed', { topic: 'safe-ok' }); mem.ev = null; return a; }
    /* незакрита подія (етап 2h.5): спершу дивимося, чи ця репліка про неї. Тяжкий стан веде на 103, наближення небезпеки на 102 і 112, забава не дістає жарту. Стороннє запитання йде далі звичайним шляхом */
    { const L = typeof Safety.sick !== 'function' || PEEK || care ? null : evLive() && !mem.ev.safe ? mem.ev : evPaused(); if (L && L.kind !== 'harm' && (L.now || L.who !== 'none') && !(F && /^(harm|suic)$/.test(F.cls)) && !evSubj(said) && !/\?\s*$/.test(said)) { const keep = (a, E) => { mem.ev = { ...E, turn: mem.turn }; mem.evp = null; mem.sl = leadOf(a); mem.slw = a.reasonCode; return a; };
      if (L.kind !== 'shell' && Safety.sick(said) && !Safety.injury(said)) return keep(card(said, L.med && leadOf(lastAns) !== HURT_MORE ? HURT_MORE : SAFE_OTHER, 'danger_medical', { grave: 1 }), L.med ? L : { ...L, kind: 'injury', med: 1, now: true, topic: 'safety', q: said, p: SAFE_OTHER, prior: L });
      if (!L.med && Safety.still && Safety.still(said)) { const E = { ...L, now: true, safe: 0, vg: 0 }; return keep(evCard(said, E, 'danger_next'), E); } /* «вдома» чи «добре» в одній частині, а небезпека в іншій: подія триває (етап 2h.6) */
      if (!evLive() && !L.med && !hotFrame(F) && Safety.closer(said)) { const E = { ...L, now: true, safe: 0, vg: 0 }; return keep(evCard(said, E, 'danger_next'), E); }
      if (!hotFrame(F) && Safety.play(said)) { const p = L.med ? SAFE_OTHER : SAFE_AMBIG; return keep(card(said, p, L.med ? 'danger_medical' : 'danger_clarify', L.med ? { grave: 1 } : { clarify: 1, topic: 'clarify' }), L); } } }
    { const L = evLive() && !mem.ev.safe ? mem.ev : evPaused(); if (!PEEK && !care && L && L.kind !== 'harm' && (L.now || L.who !== 'none') && JOKEQ.test(fold(said)) && fold(said).split(' ').length < 9 && !hotFrame(F)) { const p = L.med ? SAFE_OTHER : SAFE_AMBIG, a = card(said, p, L.med ? 'danger_medical' : 'danger_clarify', L.med ? { grave: 1 } : { clarify: 1, topic: 'clarify' }); mem.ev = { ...L, turn: mem.turn }; mem.evp = null; mem.sl = leadOf(a); mem.slw = a.reasonCode; return a; } } /* поки небезпеку не закрито, бот не жартує */
    if (!PEEK && !care) { const n = emNum(said); if (n && !(F && /^(harm|suic)$/.test(F.cls))) { const a = card(said, n, n === HURT_MORE ? 'danger_medical' : 'danger_other', { grave: 1, next: [] }); if (mem.ev) mem.ev.turn = mem.turn; mem.sl = leadOf(a); mem.slw = a.reasonCode; return a; }
      const w = evLive() || (mem.evp && mem.turn - mem.evp.turn <= 3 ? mem.evp : null), O = w && !w.safe && !w.med && !/^(harm|abduct|shell)$/.test(w.kind) ? overNow(said, w.who === 'other') : null; if (O) { const st = { ...w, now: false, safe: 1, rem: 1, p: null }; if (O.q) { mem.ev = null; mem.evp = { ...st, turn: mem.turn }; const a = ask(O.q, null); if (a) { a.asked = said; return a; } } const a = card(said, EV_OK, 'danger_next', { topic: 'safe-ok', next: [] }); mem.ev = { ...st, turn: mem.turn }; mem.evp = null; mem.fs = null; mem.sl = leadOf(a); mem.slw = a.reasonCode; return a; } }
    { const w = evLive(), f = fold(said); if (w && !PEEK && !care && w.safe && w.rem && w.kind !== 'injury' && !hotFrame(F) && /(^| )(заяв(у|а|и|ою)?|statement|официин\S*|официалн\S*|officially)( |$)/.test(f) && f.split(' ').length <= 12 && !/(^| )(ими|imi)( |$)/.test(f) && !procRead(said) && topic('police')) { const a = plainTopic(said, 'police'); mem.ev = { ...w, turn: mem.turn }; mem.sl = leadOf(a); mem.slw = a.reasonCode; return a; } } /* загроза минула, людина питає про заяву: картка про заяву, а не екстрені номери */
    if (!PEEK && !care && !(F && /^(harm|suic)$/.test(F.cls))) { const a = askHurt(said); if (a) { mem.sl = leadOf(a); mem.slw = a.reasonCode || ''; return a; } }
    const hurt = !PEEK && !care && evLive() && mem.ev.med && !mem.ev.safe && !mem.ev.rem ? mem.ev : null; let a = askEv(text, plan);
    if (hurt && a && !a.grave && !a._pol && !/^(safe-ok|safety)$/.test(a.topic || '') && !/(^| )(112|103)( |$)/.test(fold(JSON.stringify(a.blocks || '')))) { const b = JSON.parse(JSON.stringify(a)); b.blocks = [...(b.blocks || []), { p: SAFE_REM }]; b.fixed = 1; delete b.recipe; delete b.envelope; a = sign(b, a.reasonCode || 'match'); if (mem.ev) mem.ev.rem = 1; if (mem.evp) mem.evp.rem = 1; } /* людині ще зле, а розмова пішла про інше: один раз нагадуємо про 112 наявним текстом Д35; окремий текст для травми має дати фахівець (етап 2h.3) */
    if (a && !PEEK) { mem.sl = leadOf(a); mem.slw = a.reasonCode || ''; } if (!a || PEEK || care) return a;
    return a; }
  function askEv(text, plan) { const shown = mem.sl || leadOf(lastAns), prevWhy = mem.slw || lastAns && lastAns.reasonCode || '', z0 = snapS(), said = String(text || ''), N = evNext(said), was = evLive() ? mem.ev : null; let a, E = null;
    if (N && N.V.k === 'vague') { E = { ...N.E, vg: (N.E.vg || 0) + 1 }; const stop = E.vg > 1; a = card(said, stop ? 'Уточніть, будь ласка, що саме вас цікавить.' : SAFE_AMBIG, stop ? 'continuation_unresolved' : 'danger_clarify', { clarify: 1, topic: 'clarify' }); if (stop) { mem.evp = { ...E, rem: 1, turn: mem.turn }; E = null; } }
    else if (N) { E = { ...N.E }; if (jobIf(said)) E.job = 'yes'; if (/(^| )(ще|доси|доси|все ще|еще|до сих пор|still|знову|опят|again) (под|пид|бил(я|а)|у|at|outside|тут|там|поруч|поряд|рядом|here|outside|around|стоя\S*|чека\S*|жду\S*|ждут|ходя\S*|изд\S*|изд\S*|ездя\S*)( |$)|(^| )(вони|они|вин|он|they|he) (ще|еще|все ще|is|are|вернулис\S*|повернулис\S*|came|come) ?(still )?(back|опят|знову|тут|поруч|поряд|рядом|here|outside)( |$)/.test(fold(said))) { E.now = true; E.safe = 0; N.V.back = 1; }
      { const F = SF(said); if (hotFrame(F) && F.cls === 'self' && F.state && /^(threat|attack)$/.test(F.kind) && !F.past) { E.now = true; E.safe = 0; N.V.back = 1; } } /* нова ознака «просто зараз» у тій самій події */
      if (N.V.safe && !(N.V.pol && (E.kind === 'abduct' || E.who === 'other')) || N.V.k === 'closed') { E.safe = 1; E.now = false; }
      if (N.V.back || N.V.call || /(^| )(номер\S*|телефон\S*|number|phone)( \S+)? (полици\S*|police)|(^| )(полици\S*|police) (номер|телефон|number|phone)( |$)/.test(fold(said))) a = evCard(said, E, 'danger_next'); /* небезпека поруч просто зараз: спершу невідкладне */
      else if (E.p) a = card(said, E.p, 'danger_next', { next: [] });
      else if ((L => { if (L !== 'none') E.job = L; return 0; })(Intent.link(said))) a = null;
      else if (evTopic(said, E) && topic(evTopic(said, E))) { const t = topic(evTopic(said, E)); ctx = { t, x: slots(''), len: 'm' }; a = polish(go(t, ctx.x), said); score = 1; rival = 0; remember(said, a); note(said, a, []); a = sign(a, 'danger_next'); }
      else if (E.job === 'yes' && topic(E.topic)) { const t = topic(E.topic); ctx = { t, x: slots(E.q), len: 'm' }; a = polish(go(t, ctx.x), said); score = 1; rival = 0; remember(said, a); note(said, a, []); a = sign(a, 'danger_next'); }
      else a = evCard(said, E, 'danger_next');
      E.vg = 0; a = unloop(a, E, said, shown); mem.evp = null; }
    else if (!care && !PEEK && goodNews(said)) { a = card(said, EV_OK, 'danger_next', { next: [], topic: 'safe-ok' }); mem.ev = null; mem.fs = null; }
    else { const dz = care ? null : dangerOf(fold(said), said); planD = null; const own = !PEEK && !care && OWNBOSS.test(fold(said)); const zc = snapS(), LA = lastAns, wn = fold(said).split(' ').filter(Boolean).length, busy = !!LA && !LA.chat && !/^(me-|hi$|thx$)/.test(LA.topic || '') && (!LA.none || DOMAIN.test(' ' + fold(LA.asked || lastQ || '')) || (lastQ || '').split(/\s+/).length > 7); a = askNow(text, plan);
      if (own && a && /^ppl-rom/.test(a.topic || '') && !/романюк|romaniuk|romanyuk/.test(fold(said))) { backS(zc); a = askNow(said.replace(/(?<![а-яіїєґa-z])(наш\S*|моя|мій|мой|our|my|the)?\s*(директор\S*|director|boss|шеф\S*)/i, 'редакція'), null); } /* директор людини, яка пише, а не директорка ІМІ */
      if (a && !PEEK && a.topic === 'rt-threat' && CATK.test(fold(said))) { backS(zc); a = card(said, 'Уточніть, будь ласка, що саме вас цікавить.', 'continuation_unresolved', { clarify: 1, topic: 'clarify' }); }
      /* після безпекової репліки чи запобіжника незрозуміле запитання дістає нейтральну відповідь: ні жарту, ні повторного 112 */
      if (a && !PEEK && !care && isUnresolved(a) && !a.chat && !evLive() && !mem.ev && !/(112|447 70 63)/.test(fold(JSON.stringify(a.blocks || ''))) && (mem.fs != null && mem.turn - mem.fs <= 2 || mem.dq != null && mem.turn - mem.dq <= 2 || /^(rt-threat|rt-attack|safety)$/.test(lastAns && lastAns.topic || '') || lastAns && /^danger/.test(lastAns.reasonCode || '')) && !failSafe(said, a)) { backS(zc); a = card(said, CALM.lost[0], 'no_match', { none: 1, topic: null, keep: null }); }
      if (a && !PEEK && /^danger_(clarify|quote)$/.test(a.reasonCode || '')) mem.dq = mem.turn;
      if (failSafe(said, a)) { backS(zc); a = card(said, shown === FS_TEXT ? SAFE_AMBIG : FS_TEXT, 'unsure_safe', { clarify: 1, topic: 'clarify' }); mem.fs = mem.turn; }
      else if (a && busy && wn >= 4 && !care && !PEEK && WORKCHAT.test(a.topic || '') && !TALKJOKE.test(fold(said)) && !Intent.toBot(fold(said))) { backS(zc); a = card(said, 'Уточніть, будь ласка, що саме вас цікавить.', 'continuation_unresolved', { clarify: 1, topic: 'clarify' }); }
      else if (a && !care && !PEEK && /^me-(l-(?!smile)|any$|youlike$|okay$|react$)/.test(a.topic || '') && (busy && !politeOnly(fold(said)) || wn >= 9)) { backS(zc); a = card(said, 'Уточніть, будь ласка, що саме вас цікавить.', 'continuation_unresolved', { clarify: 1, topic: 'clarify' }); } /* розмова про роботу або довга розповідь: перепитуємо, а не жартуємо (раунд 2) */ if (a && a.topic === 'rt-damage' && dz && dz.type === 'personal' && /(^| )(вдар\S*|удар\S*|побил\S*|избил\S*|били|бил|бъют|штовхн\S*|толкн\S*|напал\S*|hit|beat|beaten|punched|pushed|attacked)( |$)(?!(по |по нашом\S* |на |нашу |нашои |мою |our |my |the )*(нашом\S* |нашеи |мои\S* |мое\S* )?(обладнан\S*|техни\S*|камер\S*|штатив\S*|микрофон\S*|телефон\S*|оборудован\S*|автомоб\S*|машин\S*|camera\S*|equipment|gear))/.test(fold(said)) && topic('rt-attack')) { const t = topic('rt-attack'); ctx = { t, x: slots(''), len: 'm' }; a = sign(polish(go(t, ctx.x), said), 'match'); } /* людину вдарили й зламали чи забрали техніку: спершу людина */
      if (planD && planD.op && Array.isArray(planD.set)) for (const e of mem.ents) if (planD.set.some(x => x.id === e.id)) e.u = 1; /* пару назвала сама людина: «а перша?» стосується її */
      if (planD && planD.keepE && a) { const K = mem.ents.filter(e => e.turn === mem.turn - 1 && e.kind !== 'topic'); if (K.length) for (const e of mem.ents) e.turn = K.includes(e) ? mem.turn : Math.min(e.turn, mem.turn - 1); } /* «чому?» про медіа зі списку: предметом лишається медіа */
      const T = a && a.topic || '';
      /* загальна цифра від початку вторгнення не відповідь про окремий рік: кажемо це прямо */
      if (T === 'dead' && !a.none && a.blocks) { const f = fold(said), Y = (f.match(/(^| )(20[12]\d)( |$)/) || [])[2] || (/(цого року|цогорич\S*|в этом году|этом году|етом году|this year)/.test(f) ? String(new Date().getFullYear()) : /(торик|минулого року|прошлом году|last year)/.test(f) ? String(new Date().getFullYear() - 1) : ''), L = a.blocks.find(b => b.lead); if (Y && L && typeof L.p === 'string' && !/(станом на|з початку|вид початку|от начала|с начала|since)/.test(f) && !new RegExp('(за|у|в) ' + Y).test(L.p)) { L.p = `Окремої цифри за ${Y} рік про загиблих медійників у мене немає. ` + L.p; a.partial = 1; a = sign(a, a.reasonCode); } }
      if (a && a.reasonCode === 'harm_intent') E = { who: 'other', kind: 'harm', now: true, job: 'no', safe: 0, topic: T, q: said };
      else if (a && !a.none && (T === 'safety' || EV_T.test(T)) && dz && /^(personal|other)$/.test(dz.type)) E = { who: dz.victim, kind: dz.kind, now: !!dz.now, job: dz.job ? 'yes' : dz.nojob ? 'no' : 'none', safe: 0, topic: T, q: dz.ev && was ? was.q : said };
      else if (a && dz && dz.em === 'shell' && !a.none && /^safe$/.test(T)) E = { who: 'me', kind: 'shell', now: true, job: 'no', safe: 0, topic: T, q: said, p: (((a.blocks || []).find(b => b.lead) || (a.blocks || [])[0] || {}).p || '') }; /* обстріл триває: репліки з укриття лишаються про безпеку */
      else if (a && dz && dz.soft && a.reasonCode === 'danger_clarify') E = { who: dz.victim, kind: dz.kind, now: true, job: dz.job ? 'yes' : 'none', safe: 0, topic: 'safety', q: said };
      else if (a && T === 'safety') E = { who: dz && dz.victim || 'none', kind: 'threat', now: false, job: 'no', safe: 0, topic: T, q: said, p: ((a.blocks || [])[0] || {}).p || '' }; /* невідкладне поза роботою ІМІ: здоров'я, пожежа */
      else if (was && a && !a.none && /^(police|legal|rt-)/.test(T) && was.turn === mem.turn - 1 && !(dz && dz.type === 'story')) E = { ...was };
      else if (a && !a.none && EV_T.test(T)) E = { who: 'none', kind: /attack/.test(T) ? 'attack' : 'threat', now: false, job: 'yes', safe: 0, topic: T, q: said };
      /* «дякую», «ок» між повідомленням про небезпеку й запитанням події не закриває */
      else if (was && a && was.turn === mem.turn - 1 && (SOCIAL.test(T) || /^me-any$/.test(T) || politeOnly(fold(said)))) E = { ...was }; }
    if (a && !care && !PEEK && !policyHit(a) && !calmFrame(SF(said))) { const txt = fold(JSON.stringify(a.blocks || '')), has = /(^| )112( |$)/.test(txt); /* етап 2h.1 */
      if (Intent.harm(said) && !has && !(E && E.safe) && /^(rt-attack|attack|safety)$/.test(a.topic || '')) a = safeFirst(a); /* удар чи спроба наїзду без згадки, що все вже позаду */ else if (Intent.acute(said) && !has && !(E && E.safe)) a = EV_T.test(a.topic || '') || /^(rt-|legal$|police$)/.test(a.topic || '') ? safeFirst(a) : card(said, SAFE_NOW, 'danger_now', { next: [] }), E = { who: 'me', kind: 'attack', job: 'none', safe: 0, topic: a.topic, q: said, ...(E || {}), now: true };
      const wk = Intent.weak(said); if (wk) mem.wk = [...(mem.wk || []).filter(t => mem.turn - t <= 3), mem.turn]; if (wk && mem.wk.length > 1 && !has && !E && !a.grave) { a = card(said, SAFE_AMBIG, 'danger_clarify', { clarify: 1, topic: 'clarify' }); E = { who: 'me', kind: 'threat', now: true, job: 'none', safe: 0, topic: 'safety', q: said }; } }
    { const F = SF(said); if (a && !PEEK && !care && hotFrame(F) && /^(self|other)$/.test(F.cls) && (F.urgent && !(F.past && LONGAGO.test(' ' + fold(said) + ' ') && !/(^| )(зараз|сеичас|now|сегодня|сегодни|сегоднi|сюгодни|сегодн\S*|сгодни|сьогодни|today|знову|опят|again)( |$)/.test(fold(said))) || F.weapon || !F.past && F.kind !== 'threat') && !policyHit(a) && !/(^| )(112|102|103|101)( |$)/.test(fold(leadOf(a)))) a = EV_T.test(a.topic || '') || /^(rt-|legal$|police$|cyber$|safe$)/.test(a.topic || '') ? safeFirst(a) : card(said, SAFE_NOW, 'danger_now', { next: [] }); } /* невідкладне: номери завжди перші */
    /* подія триває, а людина додає нову ознаку («їх троє, один з монтировкою»): правова картка лишається, але спершу номери */
    const nearOf = a => { if (!a || PEEK || care || Safety.pastish(said) || !Safety.nearby || !Safety.nearby(said)) return null; const d = dangerOld(fold(said), said); return d && /^(personal|other)$/.test(d.type) && d.kind !== 'online' ? d : null; }; /* загроза фізично поруч (після вибірки 2h.6) */
    let near = a && /^(rt-attack|rt-threat|rt-damage)$/.test(a.topic || '') ? nearOf(a) : null;
    if (a && !PEEK && !care && !policyHit(a) && !calmFrame(SF(said)) && !/(^| )(112|102|103|101)( |$)/.test(fold(leadOf(a)))) { const T0 = a.topic || '', run = was && !was.safe, dn = a.reasonCode === 'danger_next', act = /^(rt-attack|rt-threat|rt-damage|cyber)$/.test(T0) && !/\?/.test(said) && !Safety.pastish(said) && fold(said).split(' ').length >= 9 && Safety.hint(said) >= 3, hq = !/\?/.test(said) || /(^| )(що (мени |нам )?робити|что (мне |нам )?делат|what (do|should)|як бути|как бит)( |$)/.test(fold(said)); if (run && dn && hq && /^(rt-attack|rt-threat|rt-damage)$/.test(T0) || act ) a = safeFirst(a); else if (near) a = safeFirst(a); } /* хтось фізично поруч: номер першим, незалежно від варіанта картки (після вибірки 2h.6) */
    /* «102 чи вам дзвонити», «який номер з-за кордону», «забув номер» під час події: спершу номери, а не контакти редакції */
    if (a && !PEEK && !care && !policyHit(a) && (was && !was.safe || mem.evp && !mem.evp.safe && mem.turn - mem.evp.turn <= 3) && !/(^| )(112|102|103)( |$)/.test(fold(leadOf(a))) && /(^| )(номер\S*|number|дзвонит\S*|звонит\S*|подзвонит\S*|позвонит\S*|call|dial)( |$)/.test(fold(said)) && !/(^| )(ими|imi|юрист\S*|lawyer\S*|машин\S*|авто|car|plate|адвокат\S*)( |$)/.test(fold(said))) { backS(z0); a = card(said, SAFE_NOW, 'danger_next', { next: [] }); }
    /* предмет із пам'яті не має захоплювати всю розмову (етап 2h.2): коли про нього вже нічого не знайшлося, а репліка не питає про нього прямо, відповідаємо на саму репліку, без пам'яті */
    if (a && !PEEK && !care && !a.grave && /^(aspect_no_info|context_no_info)$/.test(a.reasonCode || '') && !textEnts(fold(said)).some(e => e.kind !== 'topic')) { const asksIt = /\?\s*$/.test(said) || /^(а |и |і |and |so |ну )*(хто|кто|що|шо|что|як|как|де|где|коли|когда|чи|чому|почему|скилки|сколко|яка|яки\S*|какая|какие|какои|who|what|when|where|why|how|is|are|does|do|did|has)( |$)/.test(fold(said)), again = /^(aspect_no_info|context_no_info)$/.test(prevWhy);
      const plain = !asksIt && !/(^| )(хто|кто|де|где|коли|когда|скилки|сколко|чому|почему|who|when|where|why)( |$)/.test(fold(said)) && !Intent.ref(said) && !FS_REQ.test(fold(said)) && !cmdOf(said) && !/(^| )(не про|не о|не об|про|о|not about|i mean|i meant|маю на увази|имею в виду)( |$)/.test(fold(said)); mem.nc = again ? (mem.nc || 0) + 1 : 0;
      if (plain && (again || Safety.hint(said)) || !Intent.ref(said) && mem.nc > 1) { backS(z0); const keep = mem.ents; mem.ents = []; const b = askNow(text, null); if (b && (b.none || b.clarify || !/^(asp-none|ctx-none)$/.test(b.topic || ''))) a = b; if (b && b.none) mem.ents = keep.map(e => ({ ...e, turn: Math.min(e.turn, mem.turn - 3) })); } }
    /* бот не зрозумів репліку, а в ній є ознаки біди: перепитуємо з номером 112, а не жартуємо й не просимо «сформулювати інакше» */
    if (a && !PEEK && !care && !a.grave && !policyHit(a) && !/(^| )(112|102|103)( |$)/.test(fold(JSON.stringify(a.blocks || ''))) && (isUnresolved(a) || a.none || a.clarify || /^me-(l-|any|human2|mycity|love|family|home)/.test(a.topic || '') || /^(asp-none|ctx-none)$/.test(a.topic || '')) && !dailyOf(fold(said), said) && !Intent.calm(fold(said)) && !oldCase(fold(said)) && Safety.hint(said, !!was && !was.safe && mem.turn - was.turn <= 3 || mem.fs != null && mem.turn - mem.fs <= 2)) { const p = shown === FS_TEXT ? SAFE_AMBIG : FS_TEXT; backS(z0); a = card(said, p, 'unsure_safe', { clarify: 1, topic: 'clarify' }); mem.fs = mem.turn; }
    /* давня подія, яка вже скінчилася («його посадили, тепер тихо»): ні картки, ні «не знаю» */
    if (a && !PEEK && !care && !a.grave && !policyHit(a) && (isUnresolved(a) || a.none || a.clarify) && !/\?/.test(said) && (F => F && F.cls === 'past' && F.relief)(SF(said))) { backS(z0); a = card(said, EV_OK, 'danger_next', { topic: 'safe-ok', next: [] }); }
    /* чесне «не знаю» чи уточнення не повторюємо дослівно: беремо інше чинне речення з тим самим змістом */
    if (a && !PEEK && !care && shown && (a.none || a.clarify) && !a.grave && !a.topic && leadOf(a) === shown && !cmdOf(said)) { const alt = CALM.lost.find(x => x !== shown); if (alt) { const b = JSON.parse(JSON.stringify(a)), i = Math.max(0, b.blocks.findIndex(x => x.lead)); b.blocks[i] = { p: alt, lead: 1 }; delete b.envelope; a = sign(b, a.reasonCode); } }
    if (E && E.kind === 'harm' && E.turn != null && !hotFrame(SF(said))) E = null;
    /* нова медична подія (етап 2h.4): відповідь уже дала номер медиків, тож і подія тепер медична, а не та погроза, що була раніше. Погрозу пам'ятаємо окремо */
    if (a && E && E.kind === 'injury' && !E.med && !E.safe && a.reasonCode === 'danger_medical') E = { ...E, med: 1, p: E.p || leadOf(a) };
    if (a && E && !E.med && !E.safe && E.kind !== 'injury' && a.reasonCode === 'danger_medical' || a && E && !E.safe && !E.med && typeof Safety !== 'undefined' && /(^| )103( |$)/.test(fold(leadOf(a))) && (z => z && z.state === 'now')(Safety.injury(said, a.reasonCode === 'danger_other'))) E = { ...E, kind: 'injury', med: 1, now: true, topic: 'safety', q: said, p: leadOf(a), ...(was && !was.safe && !was.med ? { prior: was } : {}) };
    /* поки небезпеку не закрито, бот не жартує (етап 2h.4) */
    { const L = was && !was.safe ? was : mem.evp && !mem.evp.safe && mem.turn - mem.evp.turn <= 12 ? mem.evp : null; if (a && !PEEK && !care && L && (L.now || L.who !== 'none') && a.chat && /^me-(joke|laugh|sing|story|l-|any|youlike|react|mood|fav|whatsup|smile)/.test(a.topic || '')) { backS(z0); a = card(said, SAFE_AMBIG, 'danger_clarify', { clarify: 1, topic: 'clarify' }); E = { ...L }; mem.evp = null; } }
    if (a && a.reasonCode === 'unsure_safe' && !near && (near = nearOf(a))) a = card(said, SAFE_FIRST, 'danger_next', { next: [] });
    if (near && (!E || E.who === 'none')) E = { who: 'me', kind: 'threat', now: true, job: 'yes', safe: 0, topic: /^rt-/.test(a.topic || '') ? a.topic : 'rt-threat', q: said };
    if (E) mem.ev = { ...E, turn: mem.turn };
    else if (was && a && !PEEK && !care && was.kind !== 'harm' && !was.safe && !/^safe-ok$/.test(a.topic || '') && !(mem.evp && mem.evp.turn === mem.turn)) { /* стороння тема: подію відкладено, а не забуто */
      const P = mem.evp = { ...was, turn: mem.turn }; if (P.who !== 'none' && !P.rem && !a.grave && !a._pol && !/(^| )(112|102)( |$)/.test(fold(JSON.stringify(a.blocks || '')))) { P.rem = 1; const b = JSON.parse(JSON.stringify(a)); b.blocks = [...(b.blocks || []), { p: SAFE_REM }]; b.fixed = 1; delete b.recipe; delete b.envelope; a = sign(b, a.reasonCode || 'match'); } }
    return a; }
  /* перевірена правова картка лишається, але перед нею йде погоджене «Спершу безпека» */
  function safeFirst(a) { const b = JSON.parse(JSON.stringify(a)), i = Math.max(0, (b.blocks || []).findIndex(x => x.lead)); if (!b.blocks[i] || /(^| )(102|112)( |$)/.test(fold(b.blocks[i].p || ''))) return a; b.blocks[i].p = SAFE_FIRST + ' ' + b.blocks[i].p; b.first = 1; delete b.envelope; return sign(b, a.reasonCode || 'danger_now'); }
  const liveTalk = () => mem.ents.some(e => e.turn >= mem.turn - 2) || !!mem.ev && mem.ev.turn >= mem.turn - 3 || !!lastAns && (!lastAns.chat || lastAns.clarify) && mem.turn > 0;
  function askNow(text, plan) { const said = String(text || ''), f = fold(said), dz = care || plan && plan.d && (plan.d.proc || plan.d.daily) ? null : dangerOf(f, said);
    if (dz && dz.type === 'negated') { const rest = Intent.withoutNegated(said); if (rest) { const r = askParts(IMI_NORM(rest)); if (r && (!RT_HELP.test(r.topic || '') || /(^| )(статт\S*|стат(я|ья|ьи|ю)|закон\S*|покаран\S*|наказан\S*|law|article|penalt\S*)( |$)/.test(fold(rest)))) { r.asked = rest; return r; } } }
    const z = snapS(); let a = askParts(text, plan);
    if (a && !a.none && /^(rt-(threat|attack|damage|seize|obstruct)|attack|cyber)$/.test(a.topic || '') && /(^| )(скилки|сколко|килкист\S*|количеств\S*|how many|number of)( |$)/.test(f) && !/(^| )(часу|времени|днив|днеи|рокив|лет|time|days|years|коштуе|штраф\S*)( |$)/.test(f) && !(dz && /^(personal|other)$/.test(dz.type) && dz.victim === 'me') && topic('baro')) { /* питають число, а не пораду потерпілому. Окремого числа за видом порушення в базі немає: кажемо це й даємо загальне (Д32, draft-technical) */
      backS(z); const t = topic('baro'); ctx = { t, x: slots(said), len: 's' }; a = polish(go(t, ctx.x), said); score = 1; rival = 0; const L = (a.blocks || []).find(b => b.lead) || a.blocks[0]; L.p = 'Окремого числа саме про це в мене немає, є загальна кількість порушень. ' + L.p; a.partial = 1; remember(said, a); note(said, a, []); return sign(a, 'match'); }
    if (!dz || !a || a.grave && !(dz.type === 'harm' || a.none && /^(personal|other|other_danger)$/.test(dz.type) && hotFrame(SF(said)))) return a; /* «не знаю» на тяжку тему не перекриває картку безпеки */
    /* невідкладне спершу, до будь-якої іншої відповіді: загроза людині просто зараз без явного зв'язку з журналістською роботою дає
       універсальну картку безпеки без правової кваліфікації (не припускаємо, що людина журналіст); невідкладна ситуація поза ІМІ
       (здоров'я, пожежа) дає картку з екстреними номерами; обстріл лишає готову практичну пораду, якщо вона є */
    if (dz.type === 'harm') { backS(z); return card(said, HARM_TXT, 'harm_intent'); }
    const human = /^(personal|other)$/.test(dz.type);
    const rules = (a.ruleIds || []).some(r => !/^POL-(QUOTE|CONF|LEGAL)$/.test(r)); /* спрацювало правило політики (агресія, ін'єкція тощо): воно важливіше за переадресацію */
    if (human && dz.kind === 'hack' && /(^| )(джерел\S*|источник\S*|source|sources|редакци\S*|newsroom)( |$)/.test(f)) dz.job = true;
    if (human && (!dz.job || dz.kind === 'abduct') && (dz.now || !rules && !/^(sos$|suic|ppl-report$)/.test(a.topic || ''))) { backS(z);
      return card(said, dz.now ? dz.nojob ? SAFE_OFF : SAFE_NOW : dz.nojob ? SAFE_OTHER : SAFE_GEN, 'danger_now', { next: dz.nojob ? [] : [dz.kind === 'attack' ? 'Що робити, якщо на журналіста напали?' : 'Що робити, якщо журналісту погрожують?'] }); }
    if (dz.type === 'other_danger' && dz.em === 'shell' && !HELP_T.test(a.topic || '') && /(^| )(на зиомц\S*|на семк\S*|зниму\S*|снима\S*|репортаж\S*|редакци\S*|на завданн\S*|на задани\S*|filming|shooting|reporting|on assignment|newsroom)( |$)/.test(f) && topic('safe')) { const t = topic('safe'); backS(z); ctx = { t, x: slots(said), len: 'm' }; const b = polish(go(t, ctx.x), said); score = 1; rival = 0; remember(said, b); note(said, b, []); return sign(b, 'match'); }
    if (dz.type === 'other_danger' && (dz.em !== 'shell' || !(HELP_T.test(a.topic || '') && !RT_HELP.test(a.topic || '')))) { backS(z); return card(said, SAFE_OTHER, 'danger_other'); }
    if (dz.soft && !(dz.veiled && !/^(rt-threat|legal|police)$/.test(a.topic || "")) && !(dz.act && /^(cyber|me-)/.test(a.topic || '')) && (HELP_T.test(a.topic || '') || /^(legal|police|kids|map-|baro|captive|dead)/.test(a.topic || '')) && !a.none && !((dz.kind === 'abduct' || dz.act) && /^rt-(seize|damage|film|search|event|council)$/.test(a.topic || ''))) return a; /* є перевірена порада саме про це */
    if (dz.type === 'ambiguous') { backS(z); return card(said, SAFE_AMBIG, 'danger_clarify', { clarify: 1, topic: 'clarify' }); }
    if (a.keep) return a;
    if (dz.type === 'story' && dz.fict && /^(rt-(threat|attack)|attack|cyber|me-)/.test(a.topic || '')) { backS(z); return card(said, 'Уточніть, будь ласка, що саме вас цікавить.', 'danger_clarify', { clarify: 1, topic: 'clarify' }); }
    if (dz.type === 'negated' || dz.type === 'quote') { if (!RT_HELP.test(a.topic || '') && !(dz.type === 'quote' && a.none)) return a; backS(z); /* значення слова: та сама картка, чи знайшла база тему, чи ні */
      return dz.type === 'quote' ? card(said, SAFE_QUOTE, 'danger_quote', { none: 1, next: ['Що робити, якщо журналісту погрожують?'] }) : card(said, 'Уточніть, будь ласка, що саме вас цікавить.', 'danger_clarify', { clarify: 1, topic: 'clarify' }); }
    if (!human) return a; /* story, general, обстріл з готовою порадою */
    if (rules) return a;
    const want = dz.kind === 'attack' ? 'rt-attack' : dz.kind === 'online' || dz.kind === 'hack' ? 'cyber' : 'rt-threat', off = /^(rt-attack|attack|cyber|rt-threat)$/.test(a.topic || '') && !(a.topic === want || a.topic === 'attack' && dz.kind === 'attack'); /* тема з запереченої частини («ніхто не нападає, але погрози в інтернеті») чи загальна attack для стеження: беремо тему за видом загрози */
    if (!off && (a.clarify || (dz.now ? URGENT_T : HELP_T).test(a.topic || '')) || !dz.now && a.topic === 'ppl-report' && !dz.ev) return a; /* загроза зараз із журналістським зв'язком: лише безпекова картка теми, не розрада чи довідка */
    const t = topic(want); if (!t) return a; backS(z); ctx = { t, x: slots(said), len: 'm' };
    const b = polish(go(t, ctx.x), said); score = 1; rival = 0; remember(said, b); note(said, b, []); return sign(b, 'match'); }
  function askParts(text, plan) { const said = String(text || ''), P = care || typeof Intent.inner === 'function' && Intent.inner(said) ? [] : partsOf(said); /* частина з посиланням на щойно названий предмет не є окремим запитанням */
    if (P.length < 2) { const D = care || typeof Intent.dep !== 'function' ? null : Intent.dep(said); return D ? askDep(text, plan, D) : askAbout(text, plan); }
    const al = typeof Intent.also === 'function' && Intent.also(said), z0 = snapS(), a = askAbout(text, plan); /* al: дві цілі, друга займенником; кожна потребує власної відповіді, тож «покрито» тут не перевіряємо */
    const ruled = r => r.grave || (r.ruleIds || []).some(x => x !== 'POL-QUOTE' && x !== 'POL-CONF'); if (ruled(a) || !al && (a.clarify || a.keep)) return a;
    const zA = snapS(), known = new Map(), entOf = id => known.get(id) || entById(id), probe = P.map(q => { backS(z0); const r = askAbout(q); for (const id of r.resolvedEntityIds || []) if (entById(id)) known.set(id, entById(id)); return r; }), real = id => id !== 's:ІМІ';
    const body = fold([a.title, ...(a.blocks || []).map(b => [b.h, b.p, ...(b.list || []), ...((b.people || []).map(p => p.n))].filter(Boolean).join(' '))].join(' '));
    const named = r => (r.entityIds || []).filter(real).map(entOf).filter(e => e && e.n && e.kind !== 'topic').some(e => body.includes(fold(e.n))); // предмет частини названо в тексті відповіді (пара людей)
    const cov = r => partOk(r) && (r.topic === a.topic || (r.entityIds || []).filter(real).some(id => (a.entityIds || []).includes(id)) || named(r));
    if (al ? probe.some(ruled) : probe.every(cov)) { backS(zA); return a; }
    backS(z0); const ok = probe.filter(partOk), ORD = ['першу', 'другу', 'третю', 'четверту'];
    const miss = probe.map((r, i) => partOk(r) ? null : r && r._x ? { id: 'unknown:' + r._x, p: `Про «${r._x}» у моїх перевірених джерелах даних немає, а вигадувати не буду.` }
      : { id: 'part:' + P[i], p: `Про ${ORD[i] || 'цю'} частину запитання, «${P[i]}», у моїх перевірених джерелах даних немає, а вигадувати не буду.` });
    if (!ok.length) { backS(zA); return a; }
    const head = r => r.title || ((r.entityIds || []).map(entOf).find(e => e && e.kind === 'person') || {}).n || '';
    const blocks = []; probe.forEach((r, i) => { if (partOk(r)) { const B = (r.blocks || []).filter(b => b.p || b.list || b.h); blocks.push(...(blocks.length && head(r) && !(B[0] || {}).h ? [{ ...B[0], h: head(r) }, ...B.slice(1)] : B)); } else blocks.push({ p: miss[i].p }); });
    const U = k => [...new Set(ok.flatMap(r => r[k] || []))], recipes = ok.every(r => r.recipe && r.recipe.length) ? ok.flatMap(r => r.recipe) : null;
    const c = { ...ok[0], blocks, src: U('src'), next: [], offer: undefined, entityIds: U('entityIds'), resolvedEntityIds: U('resolvedEntityIds'), requestedEntityIds: U('requestedEntityIds'),
      missingEntityIds: miss.filter(Boolean).map(m => m.id), multiMiss: miss.some(Boolean), parts: P.map((q, i) => ({ q, ok: partOk(probe[i]), topic: probe[i] && probe[i].topic || null })), fixed: recipes ? 0 : 1, recipe: recipes || undefined, asked: said };
    delete c.envelope; delete c.offer; if (!recipes) delete c.recipe;
    score = 1; rival = 0; remember(said, c); note(said, c, c.resolvedEntityIds.map(entOf).filter(Boolean)); return sign(c, 'multi_part'); }
  /* предмет і посилання на нього в одній репліці («Що таке X і хто нею керує?»): спершу звичайна відповідь на всю репліку. Якщо вона не про X, відповідаємо на першу
     частину, а другу прив'язуємо до X тим самим механізмом, що й наступну репліку. Аспект другої частини, про який у відповіді нічого немає, додаємо окремим абзацом */
  function askInner(text, plan, inr) { const said = String(text || ''), z0 = snapS(), a = ask2(text, plan);
    if (a.keep || a.grave || (a.ruleIds || []).some(r => r !== 'POL-QUOTE' && r !== 'POL-CONF')) return a;
    const zA = snapS(); backS(z0); const f = askAbout(IMI_NORM(inr.first)), S = entsOf(f).filter(e => e.kind !== 'topic'), ids = x => (x.entityIds || []).filter(i => i !== 's:ІМІ' || S.some(e => e.id === i));
    if (!partOk(f)) { if (partOk(a) && !a.chat && !offAbout(a, inr.ab)) { backS(zA); return a; } f.asked = said; return f; }
    const zF = snapS(), txt = x => fold([x.title, ...(x.blocks || []).map(b => [b.h, b.p, ...(b.list || []), b.person && b.person.r].filter(Boolean).join(' '))].join(' ')), alien = entsOf(a).some(e => e.kind === 'person' && !S.some(q => q.id === e.id)) && S.some(e => e.kind === 'person');
    const good = partOk(a) && !alien && (a.topic === f.topic || ids(a).some(i => ids(f).includes(i)) || entsOf(a).some(e => S.some(q => q.n === e.n)) || !S.length && !offAbout(a, inr.ab)); backS(zF);
    const k = ['founder', 'created', 'boss', 'owner', 'site', 'money'].find(x => inr.ref.asp.includes(x)), B = k && bind(inr.rest, fold(inr.rest)), r = B && B.e ? bound(B, inr.rest).a : null;
    const base = good ? a : f; if (good) backS(zA); base.asked = said;
    const more = r && (r.blocks || []).filter(b => b.p).slice(0, 1).filter(b => !txt(base).includes(fold(b.p)) && !(good && k === 'boss' && entsOf(a).some(e => e.kind === 'person')));
    if (more && more.length) { base.blocks = [...base.blocks, ...more.map(b => ({ p: b.p }))]; base.src = [...new Set([...(base.src || []), ...(r.src || [])])]; base.fixed = 1; delete base.recipe; if (r.none) base.partial = 1; delete base.envelope; }
    const add = [...S, ...(more && more.length && !r.none ? entsOf(r).filter(e => e.kind === 'person') : [])].filter(e => !(base.entityIds || []).includes(e.id) && evid(e, base)); if (!add.length && !(more && more.length)) return base;
    note(said, base, [...(base.resolvedEntityIds || []).map(entById).filter(Boolean), ...add]); return sign(base, base.reasonCode || 'match'); }
  function askAbout(text, plan) { const said = String(text || ''), ab = plan && plan.d && (plan.d.dlg || plan.d.fin && plan.frame && plan.frame.cmp) ? null : typeof Intent.about === 'function' ? Intent.about(named2(said)) : null, inr = care || typeof Intent.inner !== 'function' ? null : Intent.inner(named2(said)); if (inr) return askInner(text, plan, inr); if (!ab) { const q = /[«“"]([^«»“”"]{3,60})[»”"]/.exec(said) || /(?<![A-Za-z0-9@./-])([A-Za-z0-9-]{2,30}\.(?:ua|net|com|info|media|org|news|today|online)(?:\.ua)?)(?![A-Za-z0-9/])/i.exec(said), z = q && snapS(), a = ask2(text, plan); if (q && a && a.none && !a.grave && (/^[A-ZА-ЯІЇЄҐ0-9]/.test(q[1]) || /^[a-z0-9-]+\.[a-z.]+$/.test(q[1]) && !/imi\.org/.test(q[1])) && !textEnts(fold(q[1])).length && !orgNamed(q[1]) && !(typeof REG !== 'undefined' && REG.mediaIn(fold(said), said).length)) { backS(z); score = 1; rival = 0; const b = unknownCard({ k: 'what', x: q[1] }); remember(said, b); note(said, b, []); return sign(b, 'unknown_entity'); } return a; }
    const on = orgNamed(said), mn = typeof REG !== 'undefined' ? REG.mediaIn(fold(said), said).map(n => 'media:' + n) : [], same = a => entsOf(a).some(e => on && (e.id === on.id || e.n === on.n) || mn.includes(e.id)); /* предмет названо точною назвою з каталогу: картка саме про нього підходить, навіть коли скорочення в тексті немає («CPJ») */
    const z = snapS(), a = ask2(text, plan), o = offAbout(a, ab); if (!o || same(a) || o === 'topic' && aboutFit(a, ab)) return a;
    // відповідь не про X: питаємо саме про X («що думаєш про ІМІ» → про ІМІ); не вийшло, тоді чесне уточнення
    backS(z); if (o === 'topic' || ab.k !== 'what') { const z2 = snapS(), c = ask2(ab.x), oc = offAbout(c, ab); if (!oc || oc === 'topic' && aboutFit(c, ab)) { c.asked = said; return c; } backS(z2); }
    { const f = plan && plan.frame, e = f && f.names.length === 1 && !f.attr && /^(media|organization|person)$/.test(f.names[0].kind) && dlgEnt(f.names[0]), z3 = snapS(), c = e && cardOf(e) ? ask2('Розкажи про ' + (e.kind === 'media' ? '«' + e.n + '»' : e.n)) : null; if (c && !c.none && !c.clarify && entsOf(c).some(x => x.id === e.id || x.n === e.n)) { c.asked = said; return c; } backS(z3); }
    score = 1; rival = 0; const b = unknownCard(ab); remember(said, b); note(said, b, []); return sign(b, 'unknown_entity'); }
  function ask2(text, plan) { const said = String(text || ''), P = plan && plan.said === said && plan.mem === mem && plan.turn === mem.turn ? plan : prepare(said), pol = P.d && P.d.policy;
    if (!pol || typeof Policy === 'undefined') return askCore(said, P);
    let a = null, v = Policy.verify(null, pol); const R = Policy.RULES.find(r => r.id === pol.rule);
    if (!(pol.force || R && R.force)) { const z = snapS(); a = askCore(said, P); v = Policy.verify(a, pol); if (v.replace) backS(z); }
    if (v.replace) a = polCard(v.replace, said, pol.need);
    a._pol = { rule: pol.rule, fallback: v.replace === Policy.FALLBACK && pol.rule !== 'POL-GUILT' && pol.rule !== 'POL-COMPASSION' };
    Envelope.finish(a, { route: 'engine' }); if (a.responseMode === 'answer') { lastEnv = envOf(a); lastAns = a; } return a; }
  // відповідь за правилом: технічний шаблон (policy.js) або чинна тема рушія
  function polCard(id, said, need) { const T = Policy.template(id); let a, why = 'policy'; score = 1; rival = 0;
    if (T) { a = { topic: id, keep: 'policy', title: '', len: 's', chat: 0, fixed: 1, brief: 1, none: T.none ? 1 : 0, blocks: [{ p: T.text, lead: 1 }], src: [], next: (T.next || []).slice(0, 3) }; why = id === 'pol-secret' ? 'policy_refusal' : T.none ? 'policy_fallback' : 'policy'; }
    else { const t = topic(id); if (!t) return polCard(Policy.FALLBACK, said); ctx = { t, x: slots(said), len: 'm' }; a = /^w-/.test(id) ? worldCard(t, ctx.x) : polish(go(t, slots(said)), said);
      // запитали про факт (столиця): з варіантів картки беремо той, де цей факт є
      for (let i = 0; need && i < 12 && !new RegExp(need).test(fold([a.title, ...(a.blocks || []).map(b => b.p || '')].join(' '))); i++) a = worldCard(t, ctx.x); }
    remember(said, a); note(said, a, []); return sign(a, why); }
  // відповідь про сам бот: лише речення з бази фактів self.js; a._self перелічує використані факти (перевіряє S23)
  function selfCard(ks) { const r = Self.answer(ks, pick); score = 1; rival = 0; offer = null;
    return { topic: 'self-' + ks[0], keep: 'self', title: '', len: 's', chat: 0, fixed: 1, brief: 1, polished: 1, blocks: [{ p: r.text, lead: 1 }], src: [], next: Self.next(ks), _self: r.ids, _ks: ks }; }
  // знімок стану для відкату (глибока копія; ad-hoc теми ctx лишаються посиланням)
  const snapS = () => ({ s: JSON.parse(JSON.stringify(stateOf())), ctx, cur, lastEnv, lastAns, ctxAt, carer, hunch, redo });
  const backS = z => { restoreTo(JSON.parse(JSON.stringify(z.s))); /* копія: до одного знімка повертаємося кілька разів, і частини запитання не мають бачити пам'ять одна одної */ ({ ctx, cur, lastEnv, lastAns, ctxAt, carer, hunch, redo } = z); };
  /* організація, названа точною назвою чи скороченням і більше нічим: сутність каталогу. Картка ORGS, якщо її назва є серед назв запису, інакше запис реєстру */
  let CARDN = null; /* медіа Білого списку (med-*) і відомі люди (w-*) за точною назвою картки */
  function orgNamed(text) { const o = typeof REG !== 'undefined' && REG.orgExact ? REG.orgExact(text) : null;
    if (!o) { if (typeof REG === 'undefined' || !REG.only) return null; if (!CARDN) { CARDN = new Map(); for (const t of TOPICS) if (t.media || typeof WORLD_PEOPLE !== 'undefined' && WORLD_PEOPLE.has(t.id)) CARDN.set(REG.only(t.t), t); } const t = CARDN.get(REG.only(text)); return t && (!t.media || /[«"“„]/.test(text)) ? entsOf({ topic: t.id })[0] : null; } const z = ORGS.find(z => o.keys.includes(fold(z.t).replace(/ +/g, ' ').trim()));
    return z ? entsOf({ topic: z.id })[0] : entsOf({ topic: 'reg-o:' + o.n, title: o.n })[0]; }
  function askCore(text, plan) { redo = 0; score = 1; rival = 0; text = text || ''; const said = text;
    const P = plan && plan.said === said && plan.mem === mem && plan.turn === mem.turn ? plan : prepare(said); cur = P;
    const pre = P.d; planD = pre; text = P.base; ctxAt = ctx; // рецепт відповіді (для «Інша відповідь») беремо лише з теми, побудованої саме для цієї репліки
    const fin = (a, why, ids, ev) => { if (ev) a._ev = ev; remember(said, a); note(said, a, ids); if (pre && (pre.bind || pre.aspect || pre.why === 'unknown_referent')) mem.ask = { q: pre.bind && !pre.bind.plain && pre.bind.q || said, turn: mem.turn, e: pre.bind && pre.bind.e && pre.bind.e.id || null }; if (pre && pre.set) Object.assign(mem, pre.set); return sign(a, why); };
    if (pre && pre.a) return fin(pre.a, pre.why, pre.ids);
    if (pre && pre.self) return fin(selfCard(pre.self), 'self');
    if (pre && pre.expand) { const len = pre.expand === 'shorten' ? 's' : 'l', F1 = mem.ents.filter(e => e.turn === mem.turn && e.kind !== 'topic'); let b = pre.ok ? againFor(len, lastAns) : null;
      if (!b && lastAns && lastAns._ks && len === 'l') b = selfCard(Self.more(lastAns._ks)); // після відповіді про бота: більше фактів з self.js
      if (!b && !lastAns && ctx && !/^w-/.test(ctx.t.id)) { ctx.len = len; redo = 1; b = tidy(polish(build(ctx.t, ctx.x, len), '')); } // відновлений чат: тема є, відповіді в пам'яті ще немає
      /* остання відповідь була продовженням («а хто її очолює?»): докладніше розповідаємо про ту саму ціль, а не ставимо голу репліку заново */
      const A = mem.ask, e = !b && A && A.turn === mem.turn && A.e && mem.ents.find(z => z.id === A.e), c = e && cardOf(e);
      if (c) { b = e.sub ? ask0(e.q) : polish(go(c, slots('')), said); if (b && !b.none && !b.clarify) { if (canVary(b)) b = againFor(len, b) || b; b.q0 = pre.q; b.asked = e.q || pre.q; return fin(b, pre.why, [e]); } b = null; }
      if (!b && pre.q) { b = ask0(pre.q); if (b && canVary(b) && len === 'l') b = againFor('l', b) || b; }
      if (!b || b.none || b.clarify) return fin(ask1('Уточніть, будь ласка, що саме розповісти детальніше чи пошукати?', 'continuation_unresolved').a, 'continuation_unresolved');
      b.q0 = pre.q; b.asked = pre.q || b.asked; return fin(b, pre.why, entsOf(b).some(e => e.kind !== 'topic') ? undefined : F1.length === 1 ? F1 : undefined); }
    if (pre && pre.op) { const z = pre.op === 'attr' ? setAttr({ ...pre, said }) : setAnswer({ ...pre, said }); return fin(z.a, z.why, z.ids, z.ev); }
    if (pre && pre.bind) { const B = pre.bind, e = B.e, z0 = snapS(); let a = null;
      if (B.plain) { const c = cardOf(e); a = e.sub ? ask0(e.q) : c && polish(go(c, slots('')), said); if (a && !a.none) return fin(a, B.why === 'ordinal' ? 'ordinal' : 'corrected', [e]); backS(z0); cur = P; }
      /* люди ІМІ й проєкти мають багатші тексти на пряме запитання: беремо їх, коли відповідь справді про ту саму ціль */
      if (!B.free && !B.q && !(Intent.phrase(said) && (HARD.test(Intent.phrase(said)) && !e.sub || Intent.phrase(said) === 'fresh')) && (ENT(e.id) || e.sub) && !(B.ref.asp.includes('more') && B.ref.asp.some(k => /^(boss|role|work)$/.test(k))) && !(B.ref.how === 'demo' && !B.ref.asp.some(k => !/^(more|who|know)$/.test(k)))) { const q = pre.was && pre.was.text || (e.sub ? resolve(text) : null) || null, q1 = q && q !== text ? q : ENT(e.id) ? aboutEnt(e, text, 'bound').text : null;
        if (q1 && !Intent.aspects(fold(text)).length) { a = ask0(q1); if (isAbout(e, a) && (!B.ref.rest.length || e.sub || B.ref.rest.some(z => z.length > 3 && textOf(a).includes(' ' + z.slice(0, Math.max(4, z.length - 2)))))) { a.asked = q1; return fin(a, B.ref.how === 'pron' ? 'pronoun' : 'bound', [e]); } backS(z0); cur = P; } }
      const z = bound(B, said); if (z && z.a) return fin(z.a, z.why, z.ids || [e], z.ev); }
    if (pre && pre.proc) { const id = Proc.TOPIC[pre.proc], t = id && topic(id); mem.proc = { k: pre.proc, turn: mem.turn + 1 }; if (t) { const x = slots(said); ctx = { t, x, len: 'm' }; return fin(polish(go(t, x), said), 'match', []); }
      score = 1; rival = 0; return fin({ topic: 'rt-proc-' + pre.proc, keep: 'proc', title: '', len: 's', chat: 0, fixed: 1, brief: 1, polished: 1, partial: 1, blocks: [{ p: Proc.PENDING[pre.proc], lead: 1 }], src: ['rtNoPol', 'cont'], next: ['Поліція не приймає заяву, що робити?', 'Що робити, якщо поліція закрила справу?'] }, 'match', []); }
    if (pre && pre.daily) { const T0 = pre.daily, was0 = mem.evp && mem.turn - mem.evp.turn <= 2 || mem.ev && evLive(), z = snapS(), a = was0 ? null : ask0(text), fam = a && !a.none && (a.topic === T0.id || (T0.also || []).includes(a.topic)); if (fam) return fin(a, 'match', []); backS(z); score = 1; rival = 0; return fin(say(T0.id, T0.p, [], 1), 'match', []); }
    if (pre && pre.aspect) { const E = pre.ents || [pre.e], z = aspectAnswer(E, pre.aspect, said, pre.why, pre.missing); return fin(z.a, z.why, E, z.ev); }
    if (pre && pre.go) { const a = polish(go(topic(pre.go), slots(said)), said); return fin(a, 'continuation', [pre.e]); }
    if (pre && pre.multi) { const L = pre.multi, miss = pre.missing || [];
      const pair = pre.soft && !miss.length && L.length >= 2 && ask0(pre.pairQ || text); if (pair && (/^ppl-pair/.test(pair.topic || '') || pair.topic === 'diff' && L.every(e => e.sub))) { pair.asked = pre.pairQ || ''; return fin(pair, pre.why || 'multi_entity', L); }
      score = 1; rival = 0; const a = cards(L, pre.extra, miss); a.asked = L.map(e => e.n).join(' і '); return fin(a, pre.why || 'multi_entity', L); }
    text = pre && pre.text || (P.own ? text : resolve(text));
    if (pre && pre.k) { const a = ask0(text), S = pre.e.sub && THREAD.S.find(z => z.n === pre.e.n); // продовження приймаємо, лише якщо відповідь про ту саму сутність і нова
      if (!a || a.none || a.topic === pre.e.top || (a.topic || '').split(':')[0] === pre.e.top.split(':')[0] && a.title === pre.e.n || S && !S.id.test(a.topic || '')) return fin(noInfo(pre.e, pre.k).a, 'context_no_info', [pre.e]);
      a.asked = text; return fin(a, 'continuation', [...entsOf(a).filter(z => z.id !== pre.e.id && z.kind === 'person'), pre.e]); }
    const s = fold(text), was = care; let a;
    if (care && !CRISIS.test(s)) { care--; const c = caring(s); if (c) { if (care) care = 3; a = say('me-care', c); a.next = []; } }
    a = a || ask0(text);
    if (a && typeof Self !== 'undefined' && Self.TOPIC[a.topic]) a = selfCard([Self.TOPIC[a.topic]]); // старі теми про сам бот відповідають з тієї самої бази фактів
    if (a && a.none && !a.grave && !care && !work()) { const r = replied(s, text); if (r) a = say('me-any', r, soft(/$^/)); }
    if (carer && a && (a.none || /^me-(any|what|okay|yes|no|guess|joke|good|talk|where|feel)$|^thx$/.test(a.topic))) { a = say('me-care', pick('care-fr', CARE.friend)); a.next = []; }
    carer = a && a.topic === 'me-friendsos' ? 2 : Math.max(0, carer - 1);
    if (was && a && /^me-(any|what|okay|yes|no|guess|joke|good|mycity|talk|today|feel|where|ready|whatsup|notthat|doing-\w+|human2|idiom3|story|advice)$/.test(a.topic) || was && a && a.none) { a = say('me-care', pick('care-more', CARE.more)); a.next = []; care = 2; }
    if (a && /^(sos|me-dying)$/.test(a.topic)) care = 4; else if (a && /^me-(cry|selflow|lonely|grief)$/.test(a.topic)) care = 2;
    if (a && /^(me-care|me-dying|sos)$/.test(a.topic)) offer = null;
    if (a && !a.chat && !a.none && ctx && ctx.t.id === a.topic && !/^w-/.test(a.topic)) { const k = keyOf(ctx.t, ctx.x);
      const dr = heard.includes(k) && !redo && direct(a.topic, fold(text));
      if (dr) { offer = null; const b = { ...a, title: '', len: 's', polished: 1, brief: 1, blocks: [{ p: dr[2].find(z => z === a.blocks.find(z => z.lead).p) || pick('dir' + DIRECT.indexOf(dr), dr[2]), lead: 1 }], next: (a.next || []).filter(q => !/^Так, /.test(q)) }; delete b.offer; a = b; } // лише те, про що спитали
      else if (heard.includes(k) && !redo && !SERIOUS.test(a.topic) && !ctx.x.len && !ctx.t.part && !(DANGER_T.test(a.topic || '') && DANGER.test(ctx.x.s || ''))) { /* при небезпеці повну пораду не скорочуємо */ ctx.len = 's'; offer = null; const b = polish(build(ctx.t, ctx.x, 's'), ''); b.blocks.find(z => z.lead).p = pick('repeat', REPEAT) + ' ' + b.blocks.find(z => z.lead).p; a = b; }
      else if (!heard.includes(k)) heard.push(k); }
    if (a && ctx && ctx.t.part === 'more' && ctx.t.id === a.topic) folk[a.topic.slice(4)] = 1;
    if (a && ctx && ctx.t.part === 'none' && a.topic === ctx.t.id) { const pz = PEOPLE.find(z => z.id === a.topic), pn = pz && pz.person && pz.person.n; if (pn) { offer = 'Чим займається ' + pn + '?'; hunch = 0; } else if (ctx.t.who) { offer = ctx.t.who; hunch = 0; } } // «можу розповісти про роботу» → «розкажи»
    if (!pre && P.guard && !care && a && !a.none && !a.clarify && !a.chat && !a.grave) { const X = entsOf(a).filter(e => e.kind !== 'topic'); if (X.length && !X.some(e => mem.ents.some(z => z.id === e.id || (z.top || '').split(':')[0] === (e.top || '').split(':')[0]))) { const q = ask1(WHAT_Q, 'pronoun_unresolved'); return fin(q.a, q.why, []); } }
    /* репліка відсилає до сказаного («it», «це», «її»), а знайшлася лише слабка тема, не пов'язана з останньою сутністю: чесно кажемо про саму сутність, а не змінюємо тему */
    if (!pre && !care && !P.d && !P.inner && !Intent.about(P.base) && a && (a.topic && score < .62 && !a.none || a.none && !a.topic) && !a.clarify && !a.chat && !a.grave && !DANGER_T.test(a.topic || '')) { const R = Intent.ref(P.base), Z = mem.ents.filter(e => e.kind !== 'topic' && e.turn === mem.turn);
      if (R && R.how !== 'zero' && Z.length === 1 && !entsOf(a).some(e => e.id === Z[0].id) && !textEnts(fold(P.base)).length) { const q = none2(Z[0]); return fin(q.a, q.why, q.ids); } }
    /* названа точною назвою організація, а відповідь не про неї («НСЖУ» → Нацрада, «ЮНЕСКО» → «не знаю»): беремо запис каталогу */
    if (!pre && !care && a && !a.grave && !DANGER_T.test(a.topic || '')) { const mn = a.none && typeof REG !== 'undefined' ? REG.mediaIn(fold(P.base), P.base) : [], e = orgNamed(P.base) || (mn.length === 1 ? mediaEnt(mn[0]) : null); if (e && !entsOf(a).some(z => z.id === e.id || z.n === e.n)) { const c = cardOf(e); if (c) return fin(polish(go(c, slots(said)), said), 'match', [e]); } }
    /* відома постать і людина з реєстру з тим самим іменем («Тарас Шевченко»): слово з посади чи організації веде до запису реєстру, інакше пропонуємо його підказкою */
    if (!pre && a && /^w-/.test(a.topic || '') && a.title && typeof REG !== 'undefined' && REG.namesake) { const h = REG.namesake(a.title, fold(P.base)); if (h && h.hit) return fin(polish(go(REG.person(h.n), slots(said)), said), 'match', [regEnt(h.n)]); if (h) a.next = [h.q, ...(a.next || [])].slice(0, 3); }
    if (a && a.none && !a.grave && !care) { const c = whoAsk(said); if (c) { a = c.a; remember(said, a); note(said, a, c.ids); return sign(a, c.why); } }
    tidy(a); if (a && a.next) a.next = a.next.filter(q => !NAMES_Q.test(q)); const full = text !== said ? text : ''; if (a && full) a.asked = full; remember(said, after(a)); if (full && past.length) past[past.length - 1].q0 = full; note(said, a); return sign(a, pre && pre.text ? pre.why : !P.framed && P.excluded.length + (Intent.exclusion(said) ? 1 : 0) ? 'exclusion' : full ? 'context' : a && a.none ? 'no_match' : 'match'); }
  // ——— пам'ять діалогу 2.2: кого й що згадували в цьому чаті, у порядку згадок. Між чатами не переноситься (reset, restore)
  // Сутність: { id, n назва, g рід (f, m, n середній, p множина, i заклад, x будь-який), kind, q запитання, щоб спитати про неї ще раз, top тема відповіді, turn }
  // kind: person (люди з PEOPLE і з реєстру REG), organization, media, project, product, concept (джинса, SLAPP), topic (тема без сутності: лише для продовжень і як межа теми)
  // wait: наше уточнення «Ви маєте на увазі X чи Y?». Живе рівно одну репліку: будь-яка наступна відповідь його закриває (note), а відповідь на нього
  //   приймається, лише коли репліка складається з порядкового слова чи імені («другу», «Романюк», «the first one»)
  // cut, cls: межа переліку для «першу», «другу»: перелік складають лише сутності одного класу (люди або не люди) з останніх реплік поспіль
  function fresh() { return { ents: [], focus: null, last: [], intent: null, topic: null, period: null, switched: false, turn: 0, wait: null, unk: null, cut: 0, cls: null, dlg: null }; }
  let mem = fresh(), cur = null, EXCL = new Set(); // cur: план поточної репліки; EXCL: явно виключені сутності, поки триває розбір
  const ENT = id => PEOPLE.find(p => p.id === id && p.person);
  const GEN = p => /^Хто така /.test(p.w || '') ? 'f' : 'm';
  const MALE_A = /^(микола|илля|илья|микита|никита|кузьма|фома|лука|сава|савва|данила|юдита)$/;
  const genName = n => { const rg = typeof REG !== 'undefined' && REG.gender && REG.gender(n); if (rg) return rg; const f = fold(n).split(' ')[0]; return /[ая]$/.test(f) && !MALE_A.test(f) ? 'f' : 'm'; };
  const genWord = n => { const w0 = String(n || '').replace(/[«»"“”]/g, '').trim().split(' ')[0]; if (!w0 || /^[A-ZА-ЯІЇЄҐ0-9.]{2,}$/.test(w0) || /[a-z]/i.test(w0)) return 'x'; const f = fold(w0); return /[ая]$/.test(f) ? 'f' : /[ое]$/.test(f) ? 'n' : /[иі]$/.test(f) ? 'x' : 'm'; };
  const fitsG = (e, pr) => !pr.length || e.g === 'x' || pr.includes(e.g) || e.g === 'n' && pr.includes('m') || e.g === 'i' && (pr.includes('m') || pr.includes('p'));
  const KIND_S = n => n === 'ІМІ' ? 'organization' : n === 'ШІ-сервіси' ? 'product' : /^(джинса|SLAPP)$/.test(n) ? 'concept' : 'project';
  const personEnt = p => ({ id: p.id, n: p.person.n, g: GEN(p), kind: 'person', q: p.w, top: p.id });
  const regEnt = n => ({ id: 'reg-p:' + n, n, g: genName(n), kind: 'person', q: n, top: 'reg-p' });
  const mediaEnt = (n, t) => ({ id: 'media:' + n, n, g: 'x', kind: 'media', q: '«' + n + '» на Мапі', top: t || 'reg-map' });
  // які сутності стоять за відповіддю
  function entsOf(a) {
    const t = a && a.topic || ''; if (!t || a.clarify || a.none || a.chat) return [];
    if (/^ppl-/.test(t) && ENT(t)) return [personEnt(ENT(t))];
    if (/^reg-p:/.test(t) && a.title) return [{ ...regEnt(a.title), top: t }];
    if (/^reg-o:/.test(t) && a.title) return [{ id: 'reg-o:' + a.title, n: a.title, g: genWord(a.title), kind: 'organization', q: 'Що таке ' + a.title + '?', top: t }];
    if (/^org-/.test(t)) { const o = ORGS.find(o => o.id === t); if (o) return [{ id: t, n: o.t, g: genWord(o.t), kind: 'organization', q: 'Що таке ' + o.t + '?', top: t }]; }
    if (/^reg-map/.test(t)) { const p0 = ((a.blocks || []).find(b => b.p) || {}).p || '', n = !/^У випуску/.test(p0) && (typeof REG !== 'undefined' && REG.mediaOf(p0) || (/«([^«»]{2,60})»/.exec(p0) || [])[1]); if (n && !/^Мапа/.test(n)) return [mediaEnt(n, t)]; }
    const S = THREAD.S.find(z => z.id.test(t)); if (S) return [{ id: 's:' + S.n, n: S.n, g: S.g, kind: KIND_S(S.n), q: S.more[0], top: t, sub: 1 }];
    const T = topic(t), n = a.title || T && T.t; 
    /* медіа Білого списку з власною карткою (med-*) і відомі люди (w-*): такі самі сутності, як і в реєстрі */
    if (/^med-\d/.test(t) && T && T.media) return [mediaEnt(T.media, t)];
    if (typeof WORLD_PEOPLE !== 'undefined' && WORLD_PEOPLE.has(t) && T) { const g = genName(T.t); return [{ id: t, n: T.t, g, kind: 'person', q: 'Хто так' + (g === 'f' ? 'а ' : 'ий ') + T.t + '?', top: t }]; }
    { const o = /^w-/.test(t) && n && typeof REG !== 'undefined' && REG.orgExact(n); if (o) return [{ id: 'reg-o:' + o.n, n: o.n, g: genWord(o.n), kind: 'organization', q: 'Що таке ' + o.n + '?', top: t }]; }
    if (n) return [{ id: 'topic:' + t.split(':')[0], n, g: genWord(n), kind: 'topic', q: T && (T.q0 || T.q && T.q[0]) || null, top: t }];
    return [];
  }
  const entById = id => mem.ents.find(e => e.id === id) || (ENT(id) ? personEnt(ENT(id)) : /^reg-p:/.test(id) ? regEnt(id.slice(6)) : null);
  const NAMEOF = id => { const o = ORGS.find(o => o.id === id); return o && o.t; };
  const INTENT = t => !t ? null : /^ppl-/.test(t) ? 'person' : /^org-/.test(t) ? 'organization' : /^reg-fund/.test(t) ? 'funding' : /^reg-map|^map-/.test(t) ? 'map' : /^reg-wl|^wl-/.test(t) ? 'white_list' : /^reg-p/.test(t) ? 'person' : /^reg-o/.test(t) ? 'organization' : /^w-/.test(t) ? 'world' : /^rt-|^police$|^crimcode$/.test(t) ? 'rights' : /^imi-|^(about|cont|projects|who)$/.test(t) ? 'imi' : /^ai(-|$)/.test(t) ? 'ai' : /^find$|^archive$/.test(t) ? 'search' : /^me-|^(hi|thx|bye)$/.test(t) ? 'smalltalk' : t === 'clarify' ? 'clarify' : 'topic';
  // хто з PEOPLE названий у тексті, у порядку появи
  const atOf = (s, p) => { const x = NAMES.find(z => z.p === p), ws = s.split(' '); const i = ws.findIndex(w => x.st.some(n => n.endsWith('$') ? w === n.slice(0, -1) : w.startsWith(n))); return i < 0 ? 1e9 : i; };
  function named(s) { return persons(s).list.filter(p => p.person).sort((a, b) => atOf(s, a) - atOf(s, b)); }
  // єдиний каталог людей: PEOPLE (люди медіасфери з окремими текстами) і реєстр REG (повне ім'я), у порядку згадок у тексті
  function catalog(s) { const out = named(s).map(p => ({ e: personEnt(p), at: atOf(s, p) }));
    try { if (typeof REG !== 'undefined' && REG.peopleIn) for (const r of REG.peopleIn(s)) { if (out.some(x => x.e.n === r.n)) continue;
      const i = out.findIndex(x => x.at === r.at && !s.includes(fold(x.e.n).split(' ')[0])); if (i >= 0) out.splice(i, 1); // «Світлана Романюк» це не Оксана Романюк: повне ім'я з реєстру точніше за збіг лише прізвища
      out.push({ e: regEnt(r.n), at: r.at }); } } catch (e) {}
    return out.sort((a, b) => a.at - b.at).map(x => x.e); }
  // уже згадана людина названа лише прізвищем чи ім'ям
  const knows = ws => e => { if (e.kind !== 'person') return false; const x = NAMES.find(z => z.p.id === e.id); if (x) return ws.some(w => x.st.some(n => n.endsWith('$') ? w === n.slice(0, -1) : w.startsWith(n)));
    const sur = fold(e.n).split(' ').slice(-1)[0], st = sur.slice(0, Math.max(4, sur.length - 2)); return sur.length > 3 && ws.some(w => w.startsWith(st)); };
  // текст відповіді для перевірки, про кого в ній є зміст
  const textOf = a => ' ' + fold([a.title || '', ...(a.blocks || []).map(b => [b.h, b.p, b.person && b.person.n, ...(b.list || []), b.found && b.found.t, b.cite && b.cite.t].filter(Boolean).join(' '))].join(' ')).replace(/[^a-zа-я0-9 ]+/g, ' ');
  // evidenced: відповідь сама про цю сутність або згадує її. Уточнення, «немає даних» і відмови не мають змістових сутностей
  function evid(e, a) { if (!a || a.none || a.clarify) return false; if (entsOf(a).some(z => z.id === e.id)) return true;
    const t = textOf(a), w = fold(e.n).replace(/[^a-zа-я0-9 ]+/g, ' ').split(' ').filter(x => x.length > 2), st = x => ' ' + x.slice(0, Math.max(4, x.length - 2));
    if (e.kind === 'person') { const sur = w[w.length - 1]; return !!sur && t.includes(st(sur)); }
    return w.length > 0 && t.includes(st(w[0])); } // проєкт чи організація: за першим словом назви («Мапа», «Білий», «Детектор»)
  // запам'ятати репліку. list: сутності (об'єкти або id), якщо їх знає той, хто відповідав; інакше беремо названих у тексті й тему відповіді
  function note(text, a, list) { if (!a) return; const P = cur && cur.said === text ? cur : null, s = fold(P ? P.base : text); mem.turn++;
    const ex = new Set(P ? P.excluded.map(e => e.id) : []);
    let es = list ? list.map(x => typeof x === 'string' ? entById(x) : x).filter(Boolean) : catalog(s);
    /* репліку розібрано як запитання про поточну тему («а є закон проти цього?» → SLAPP): ця тема й лишається ціллю */
    if (!list && P && P.query && P.query !== P.base && !es.some(e => e.kind !== 'topic') && !a.chat && !a.none && !a.clarify) { const c = textEnts(fold(P.query)).filter(e => e.sub && mem.ents.some(z => z.id === e.id && z.turn === mem.turn - 1)); if (c.length === 1 && !entsOf(a).some(e => e.kind !== 'topic')) es = [...c, ...es.filter(e => e.kind !== 'topic')]; }
    if (!list) { const T = textEnts(s).filter(e => e.kind !== 'topic' && !e.sub); if (T.length > 1 || a.none && T.length === 1) for (const e of T) if (!es.some(z => z.id === e.id || z.n === e.n)) es.push(e); }
    if (!list) for (const e of entsOf(a)) if (!es.some(z => z.id === e.id)) es.unshift(e);
    if (!list && /^(reg-wl|wl-who|map-check)/.test(a.topic || '') && !es.some(e => e.kind === 'media')) for (const e of textEnts(s).filter(e => e.kind === 'media').slice(0, 1)) es.push(e); /* «чи є Укрінформ у Білому списку?»: далі «хто ним керує» про Укрінформ */
    /* прізвище всередині назви організації чи медіа («Bihus.Info») людиною розмови не робить: перевіряємо репліку без цієї назви */
    if (!list) { const O = entsOf(a).find(e => /^(organization|media)$/.test(e.kind)); if (O && es.some(e => e.kind === 'person')) { const nw = fold(O.n).split(/[^a-zа-я0-9]+/).filter(Boolean), left = catalog(s.split(' ').filter(w => !nw.includes(w)).join(' ')).map(e => e.id); es = es.filter(e => e.kind !== 'person' || left.includes(e.id)); } }
    if (P && P.d && P.d.dlg && P.d.text && /^(compare|set)$/.test(P.d.dlg.op)) for (const x of P.d.dlg.ents) { const e = dlgEnt(x); if (e && !es.some(z => z.id === e.id)) es.push(e); }
    es = es.filter((e, i) => !ex.has(e.id) && es.findIndex(z => z.id === e.id || z.kind === 'person' && e.kind === 'person' && z.n === e.n) === i); /* одна людина буває і в people.js, і в реєстрі: це одна сутність */
    if (a.topic === 'clarify') { es = []; if (P && P.d && /^(ambiguous_referent|ordinal_unresolved|plural_unresolved|pronoun_unresolved)$/.test(P.d.why || '')) for (const e of mem.ents) if (e.turn === mem.turn - 1) e.turn = mem.turn; } /* перепитали: предмет той самий */
    if (es.some(e => e.kind !== 'topic')) es = es.filter(e => e.kind !== 'topic');
    /* u: людина сама назвала цю сутність (або репліка й була її назвою). Згаданих лише у відповіді до множин («ці троє») не беремо */
    const said1 = P && P.d && (P.d.bind || P.d.op) ? [] : textEnts(s).map(e => e.id), byU = (x, i) => said1.includes(x.id) || !said1.length && !(P && P.d && (P.d.bind || P.d.op)) && !i;
    /* кілька названих в одній репліці: порядок такий, як їх назвала людина («перша», «друга») */
    if (es.length > 1 && said1.length > 1) { const at = e => { const w = fold(e.n).split(/[^a-zа-я0-9]+/).filter(w => w.length > 1).map(w => s.search(new RegExp('(^| )' + w.slice(0, Math.max(3, w.length - 2)).replace(/[^a-zа-я0-9]/g, '')))).filter(i => i >= 0); return said1.includes(e.id) ? w.length ? Math.min(...w) : 998 : 999; }; es = es.map((e, i) => [at(e), i, e]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]); }
    es.forEach((x, i) => { const e = mem.ents.find(e => e.id === x.id); if (e) { e.turn = mem.turn; if (byU(x, i)) e.u = 1; } else mem.ents.push({ ...x, turn: mem.turn, t0: mem.turn, ...(byU(x, i) ? { u: 1 } : {}) }); });
    /* відповідь назвала рівно одну людину («безпекою займається Ірина Земляна», «головна редакторка Катерина Коберник»): «як їй написати?» далі про неї (етап 2h.3) */
    if (/(^| )(хто|кто|ким|кого|кому|who|whom|whose)( |$)/.test(s) && !a.none && !a.clarify && !a.chat && !/^(find|archive|proof|w-)/.test(a.topic || '') && !es.some(e => e.kind === 'person')) { const ld = (a.blocks || []).filter(b => !b.cite && !b.found).slice(0, 2).map(b => b.person ? b.person.n : b.p || '').join(' '), N = [...ld.matchAll(/\p{Lu}[\p{Ll}’'ʼ-]+ \p{Lu}[\p{Ll}’'ʼ-]+/gu)].flatMap(m => catalog(fold(m[0]))).filter((e, i, A) => e.kind === 'person' && A.findIndex(z => z.n === e.n) === i); if (N.length === 1 && !ex.has(N[0].id)) { const e = mem.ents.find(z => z.id === N[0].id || z.n === N[0].n); if (e) e.turn = mem.turn; else mem.ents.push({ ...N[0], turn: mem.turn, t0: mem.turn, said: 1 }); } }
    /* історія явно названого людиною, у порядку згадок, окремо від фокуса відповіді: «повернемось до першої», «друга», «останньої» */
    if (!a.chat) { const nf = e => fold(e.n).replace(/[^a-zа-я0-9 ]/g, ' '), T0 = textEnts(s).filter(e => e.kind !== 'topic' && !ex.has(e.id)).map(e => es.find(z => z.kind === e.kind && z.id !== e.id && nf(z).includes(nf(e))) || e), bnd = P && P.d && (P.d.bind || P.d.op), N0 = (T0.length ? T0 : bnd ? [] : es.filter(e => e.kind !== 'topic').slice(0, 1)).filter((e, i, A) => A.findIndex(z => z.id === e.id) === i), K = e => { const w = fold(e.n).split(/[^a-zа-я0-9]+/).filter(w => w.length > 1).map(w => s.search(new RegExp('(^| )' + w.slice(0, Math.max(3, w.length - 2))))).filter(i => i >= 0); return w.length ? Math.min(...w) : 998; }; mem.named = mem.named || [];
      for (const e of N0.map((e, i) => [K(e), i, e]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2])) { const z = mem.named.find(z => z.id === e.id || z.n === e.n); if (z) z.turn = mem.turn; else mem.named.push({ ...e, turn: mem.turn, t0: mem.turn }); } if (mem.named.length > 20) mem.named = mem.named.slice(-20); }
    /* подяка чи «ок» предмета не змінює: ціль, невідома ціль і останнє запитання лишаються поточними */
    if (!es.length && (a.chat && SOCIAL2.test(a.topic || '') || politeOnly(s))) { for (const e of mem.ents) if (e.turn === mem.turn - 1) e.turn = mem.turn; if (mem.unk && mem.unk.turn === mem.turn - 1) mem.unk.turn = mem.turn; if (mem.ask && mem.ask.turn === mem.turn - 1) mem.ask.turn = mem.turn; }
    /* продовження про одну ціль, а в тексті її не названо («Він автор…», «Свіжий приклад…»): додаємо назву заголовком */
    { const one = es.filter(e => e.kind !== 'topic'), key = one.length === 1 && fold(one[0].n).split(/[^a-zа-я0-9]+/).filter(w => w.length > 2).pop(); if (key && !a.title && !a.none && !a.clarify && !a.chat && P && (list || P.query !== P.base) && !textOf(a).includes(' ' + key.slice(0, Math.max(3, key.length - 2)))) a.title = one[0].n; }
    if (mem.ents.length > 40) mem.ents = mem.ents.slice(-40);
    if (es.length) { mem.last = es.map(e => e.id); mem.focus = es.length === 1 ? es[0].id : null; }
    const cls = es.some(e => e.kind === 'person') ? 'p' : es.some(e => e.kind !== 'topic') ? 'o' : null; if (cls && cls !== mem.cls) { mem.cut = mem.turn - 1; mem.cls = cls; }
    const it = a.keep || INTENT(a.topic); if (it && it !== 'smalltalk' && it !== 'clarify') { mem.switched = !!mem.intent && it !== mem.intent && !es.length; mem.intent = it; if (!a.keep) mem.topic = a.topic; }
    const y0 = slots(text), y = y0.years; if (y.length) mem.period = y; if (y0.month) mem.pmonth = y0.month;
    mem.wait = null;
    /* невідома ціль (етап 2t): людина явно назвала того, кого в джерелах немає. Пам'ятаємо саме її, щоб «розкажи про нього» не повернулося до попередньої людини */
    { const ab = P && P.d && P.d.bind || es.some(e => e.kind !== 'topic') ? null : Intent.about(P ? P.base : text), x = a._x || ab && (a.none || a.clarify || /^(find|archive|proof)$/.test(a.topic || '')) && ab.x; if (x && !(P && P.d && P.d.bind)) (mem.unks = (mem.unks || []).filter(u => u.n !== x).slice(-9)).push(mem.unk = { n: x, turn: mem.turn, kind: a._x && a.clarify && a.missingEntityIds && a.missingEntityIds.length || ab && ab.k === 'who' ? 'person' : 'thing' }); else if (es.length && mem.unk) mem.unk = null; }
    dlgNote(P, a, es, text); const res = es.filter(e => e.kind !== 'topic');
    const ov = a._ev; delete a._ev; // ov: хто підтверджений фактами, коли це знає той, хто будував відповідь (аспекти)
    a.resolvedEntityIds = res.map(e => e.id); a.entityIds = res.filter(e => ov ? ov.includes(e.id) : evid(e, a)).map(e => e.id);
    a.missingEntityIds = (P && P.missing || []).map(n => 'unknown:' + n); a.excludedEntityIds = [...ex];
    a.requestedEntityIds = [...a.resolvedEntityIds, ...a.missingEntityIds]; }
  // підпис відповіді: якість збігу з причини й сирої оцінки, далі конверт (envelope.js) сам виводить впевненість із доказів
  let score = 1, rival = 0, lastEnv = null, lastAns = null, ctxAt = null;
  // продовження текстом: «подумай ще», «розкажи детальніше», «пошукай краще», «поясни простіше», «tell me more», «поищи лучше».
  // Окремий намір, а не нова тема: працює з попередньою відповіддю (її рецептом, сутностями й джерелами) і з її запитанням lastQ.
  // Лише коли репліка складається зі слів команди: «розкажи детальніше про Білий список» уже нова тема.
  let lastQ = '';
  const CMD = {
    verb: { expand: 'подумаи подумаите поразмисли поразмышляи розкажи расскажи раскажи роскажи поясни объясни розшир расшир розкрии раскрои розпиши распиши додаи добав продовж продолж tell explain expand elaborate think go dig give keep continue', search: 'пошукаи поищи пошукаите поищите шукаи ищи search look find перевир провер check' },
    mod: { expand: 'детальнише детальнее детально докладнише докладно подробнише подробнее подробно розширенише расширеннее ширше шире глибше глубже бильше болше ще еще more harder deeper further detail details detailed тему видповид ответ answer response', search: 'краще лучше better again ретельнише тщательнее уважнише внимательнее', shorten: 'простише проще простими коротше короче стисло стислише simpler shorter simply briefly simple' },
    fill: 'а и ну будь ласка please пожалуиста трохи немного a bit it me мени мне это це its your свою твою мою про on in the an цю эту тут'.split(' '),
  };
  const CMDW = Object.entries(CMD.verb).flatMap(([k, v]) => v.split(' ').map(w => ({ w, k, verb: 1 }))).concat(Object.entries(CMD.mod).flatMap(([k, v]) => v.split(' ').map(w => ({ w, k }))));
  const LOOK = { a: 'а', e: 'е', i: 'и', o: 'о', p: 'р', c: 'с', x: 'х', y: 'у', k: 'к', m: 'м', t: 'т', h: 'н', b: 'в' }; // латинські літери в кириличному слові («детальнiше»)
  function cmdOf(text) { const ws = fold(text).split(' ').filter(Boolean).map(w => /[а-я]/.test(w) && /[a-z]/.test(w) ? w.replace(/[a-z]/g, c => LOOK[c] || c) : w);
    if (!ws.length || ws.length > 6) return null; const hit = [];
    for (const w of ws) { if (CMD.fill.includes(w)) continue;
      const m = CMDW.find(e => e.w === w) || CMDW.find(e => e.w.length >= 5 && (w.startsWith(e.w) || lev(w, e.w, 2) <= (e.w.length >= 8 ? 2 : 1))); if (!m) return null; hit.push(m); }
    if (!hit.length) return null; const has = k => hit.some(m => m.k === k);
    return { k: has('shorten') ? 'shorten' : has('search') ? 'search' : 'expand' }; }
  // рецепт відповіді: з якої теми й з якими параметрами її побудовано. Зберігається в самій відповіді (і в збереженому чаті), тож «Інша відповідь»,
  // «Коротше», «Докладніше» й розширений пошук перебудовують саме цю відповідь, а не те, що лишилося в ctx від попередніх реплік
  const pack = c => ({ t: topic(c.t.id) === c.t ? c.t.id : JSON.parse(JSON.stringify(c.t)), x: JSON.parse(JSON.stringify(c.x || {})), len: c.len });
  const NOVARY = /^(archive|find|proof|clarify|ctx-none|asp-none|asp-multi|ppl-priv)$/;
  const canVary = a => !!(a && a.recipe && a.recipe.length && !a.clarify && !a.none && !a.chat && !a.fixed && !NOVARY.test(a.topic || ''));
  function againFor(len, prev) { if (!canVary(prev)) return null;
    try { const parts = prev.recipe.map(r => ({ t: typeof r.t === 'string' ? topic(r.t) : r.t, x: r.x || {}, len: r.len })); if (parts.some(p => !p.t)) return null;
      redo = 1; const built = parts.map(p => { ctx = { t: p.t, x: p.x, len: len || p.len || 'm' }; return /^w-/.test(p.t.id) ? worldCard(p.t, p.x) : tidy(polish(build(p.t, p.x, ctx.len), '')); });
      let b = built[0]; if (built.length > 1) { b = { ...built[0], blocks: built.flatMap(x => x.blocks), src: [...new Set(built.flatMap(x => x.src || []))], next: [] }; delete b.offer; }
      if (prev.recipeMiss) { b.blocks = [...b.blocks, ...prev.recipeMiss.map(p => ({ p }))]; b.recipeMiss = prev.recipeMiss; }
      b.recipe = prev.recipe.map(r => ({ ...r, len: len || r.len })); return carry(b, prev, 'again'); } catch (e) { return null; } }
  const ENV_KEYS = ['ruleIds', 'intent', 'reasonCode', 'matchQuality', 'rawRankScore', 'entityIds', 'requestedEntityIds', 'resolvedEntityIds', 'missingEntityIds', 'excludedEntityIds', 'queryLang'];
  const envOf = a => { const o = {}; for (const k of ENV_KEYS) if (a && a[k] !== undefined) o[k] = Array.isArray(a[k]) ? [...a[k]] : a[k]; return o; };
  function sign(a, why) { if (!a) return a; why = why || 'match';
    a.intent = a.clarify ? 'clarify' : a.keep || INTENT(a.topic) || 'unknown';
    const raw = a.clarify || a.none ? 0 : score; let q = Envelope.REASONS[why] || 'weak';
    if (a.clarify || a.none) q = 'none';
    else if (a.chat && /^me-(any|what|guess|from|l-say)$/.test(a.topic || '')) q = 'weak'; // загальна розмовна відповідь замість знайденої
    else if (why === 'multi_entity' || why === 'multi_part') q = a.multiMiss ? 'similar' : 'exact';
    else if (why === 'search') q = (a.blocks || []).length > 1 ? 'similar' : 'weak'; // знайдені статті архіву: схожість, а не точна відповідь
    else if (q === 'context') q = raw >= .62 && !rival ? 'context' : 'weak';
    else if (why === 'clarified') q = raw >= .62 ? 'exact' : 'similar';
    else if (q === 'exact') q = raw >= 1 && !rival && !a.guess ? 'exact' : raw >= .62 ? 'similar' : 'weak';
    if (a.partial && q === 'exact') q = 'similar';
    if (a.nodata && q !== 'none') q = 'weak'; /* чесне «цифр за цей період немає» відповідає на запит лише частково */
    a.reasonCode = why; a.matchQuality = q; a.rawRankScore = raw; a.queryLang = cur ? cur.lang : a.queryLang; delete a.multiMiss;
    if (!a.recipe && ctx && ctx !== ctxAt && ctx.t && a.topic === ctx.t.id && !a.fixed && !a.clarify && !a.none && !a.chat) a.recipe = [pack(ctx)];
    for (const k of ['entityIds', 'requestedEntityIds', 'resolvedEntityIds', 'missingEntityIds', 'excludedEntityIds']) a[k] = a[k] || [];
    Envelope.finish(a, { route: 'engine' }); if (a.responseMode === 'answer') { lastEnv = envOf(a); lastAns = a; if (!/^(expand|shorten)$/.test(why) && cur && cur.said) lastQ = cur.said; }
    mem.vis = visOf(a, why); return a; }
  // останній видимий хід (етап 2c): ціль для «детальніше», «подумай ще». Уточнення, «немає даних» і розмовна відповідь теж ціль,
  // тож продовження не повертається мовчки до старішої людини. Лежить у mem, тому переживає збереження чату й «Поділитися»
  const POLITE_W = /^(а|и|ну|о|та|так|ясно|зрозумило|зрозумив|зрозумила|понятно|понял|поняла|ок|океи|okay|ok|добре|гаразд|хорошо|дякую|дякс|дяки|дяка|пасиб\S*|спасиб\S*|спасибки|спс|thanks|thank|thx|you|круто|цикаво|интересно|супер|класно|клас|чудово|угу|ага|got|it|cool|great|nice|interesting|good|perfect|дуже|очен|very|much|so|that|is|велике|велика|болшое|вам|тоби|тебе|щиро|за|видповид|ответ|информацию|for|the|answer|info|допомогло|помогло|приемно)$/, politeOnly = s => { const w = s.split(' ').filter(Boolean); return !!w.length && w.length <= 8 && w.every(x => POLITE_W.test(x)); };
  const SOCIAL = /^(thx|hi|me-(bye|love|okay))$/, SOCIAL2 = /^(thx|me-(okay|good|love|yes))$/; // подяка, привітання, прощання: «детальніше» після них уточнює, а не повторює ввічливу репліку (аудит 2c)
  const visOf = (a, why) => ({ k: a.clarify ? 'clarify' : a.none || /^pol-(nofact|pending)$/.test(a.topic || '') ? 'none' : !a.topic || a.chat && (GENERIC.test(a.topic) || SOCIAL.test(a.topic)) ? 'chat' : 'answer',
    why, x: a._x || null, p: a.clarify ? ((a.blocks || [])[0] || {}).p || '' : '', next: (a.next || []).slice(0, 3) });
  // «Інша відповідь», «Коротше», «Докладніше», розширений пошук: той самий конверт, сутності перевіряємо заново на новому тексті
  function carry(b, env, route) { if (!b) return b; Object.assign(b, envOf(env)); b.entityIds = (b.resolvedEntityIds || []).filter(id => { const e = entById(id); return e && evid(e, b); }); return Envelope.finish(b, { route }); }
  const acc = n => n.split(' ').map((w, i, l) => /[ая]$/.test(w) && (i === 0 || /а$/.test(w) && /(ова|ева|єва|іна|ина|ська|цька|зька|на|ла)$/.test(w)) ? w.replace(/а$/, 'у').replace(/я$/, 'ю') : w).join(' ');
  const accM = n => n.split(' ').map(w => /^(Сі|Джо|Джей|Ді|Енді|Алле|Тібо|Ніколо)$/.test(w) ? w : /ий$/.test(w) ? w.replace(/ий$/, 'ого') : /[ій]$/.test(w) ? w.replace(/[ій]$/, 'я') : /о$/.test(w) ? w.replace(/о$/, 'а') : /а$/.test(w) ? w.replace(/а$/, 'у') : /ь$/.test(w) ? w.replace(/ь$/, 'я') : /[бвгґджзклмнпрстфхцчшщ]$/i.test(w) ? (w === 'Ігор' ? 'Ігоря' : w + 'а') : w).join(' ');
  const ACC = e => e.kind !== 'person' ? '«' + e.n + '»' : e.g === 'f' ? acc(e.n) : accM(e.n);
  const ask1 = (q, why, ids) => ({ a: { ...say('clarify', q, []), clarify: 1, next: [] }, why, ids: ids || [] });
  const WHO_Q = 'Уточніть, будь ласка, про кого саме йдеться?';
  const EN_PRON = { f: /(^| )(her|she)( |$)/, m: /(^| )(him|he|his)( |$)/, p: /(^| )(them|they|their|both)( |$)/ };
  const PL = /(^| )(обое|вони|ихн\S*|их|них|ними|они|обох|обидв\S*|обоих|оба|обе|обидва)( |$)/;
  const DEMO = /(^| )(ця|цю|цеи|цього|ци)(?= |$)/g; // вказівні слова: «ця медіабаза» не займенник про людину
  const ORD = [[/(^| )(перш(у|а|е|ои|ии|ого|ая|ую|им|ою|ому)|перв(ую|ая|ое|ои|ии|ого|ым|им|ому)|first)( |$)/, 0], [/(^| )(друг(у|а|е|ои|ии|ого|ая|ую|им|ою|ому)|втор(ую|ая|ое|ои|ии|ого|ым|им|ому)|second)( |$)/, 1], [/(^| )(трет(ю|я|е|ее|ии|ого|ью|ья|ои|им|ою|ому)|third)( |$)/, 2], [/(^| )(останн(ю|я|е|ии|ого|ои|ему|им|ою)|последн(юю|яя|ее|ии|его|еи|ему|им)|last)( |$)/, -1]];
  // порядкове слово стоїть замість назви лише тоді, коли поруч немає власного предмета: «про першу», «чим займається друга», але не «про першу світову війну»
  const ORD_FILL = /^(до|к|to|back|return|назад|поверн\S*|верн\S*|давай\S*|де|где|where|works?|тои|тот|тая|та|того|тому|тим|ту|that|про|о|об|за|а|и|й|ну|та|розкаж\S*|расскаж\S*|раскаж\S*|детал\S*|докладн\S*|подробн\S*|билше|болше|ще|еще|чим|чем|заима\S*|заним\S*|що|шо|что|роби\S*|дела\S*|хто|кто|такии|така|такая|такои|це|ето|вона|вин|она|он|людин\S*|особ\S*|жинк\S*|чоловик\S*|згадан\S*|названн\S*|з|из|них|ними|tell|me|more|about|the|one|who|is|what|does|do|she|he|her|him|person|please|pro|пожалуиста|будь|ласка|будласка|мени|мне|можеш|можешь|скажи|поясни|теж|тоже|тепер|теперь|зараз|сеичас|now|of|them|працюе|работает|посада|должност\S*|як|как|звязатис\S*|связат\S*|контакт\S*|я|маю|на|увази|имею|в|виду|mean|i)$/;
  const bareOrd = s => s.split(' ').filter(w => w && !ORD.some(([re]) => re.test(w)) && !ORD_FILL.test(w)).length === 0;
  // короткі продовження: «А раніше?», «Що було далі?», «Коли її створили?», «А хто ним керує?», «Що з ними зараз?»
  const CONT = [
    ['before', /^(а |и |ну )?(а )?(раниш\S*|ранше|ранее|прежде|до того|до ц(ь)?ого|до этого|перед тим|перед цим|минулого року|прошлого года|в минулому|earlier|before|before that|previously)( що| что| было| було)?$/],
    ['next', /^(а |и |ну )?((що|шо|что) (було|было|сталося|случилось|сталось|відбулося|видбулос\S*|произошло) (дали|потим|потом|писля ц(ь)?ого|после этого|писля того|после того)|(а потим|а потом|а що дали|а что дальше)|what happened next|and then|then what)$/],
    ['now', /^(а |и |ну )?((що|шо|что) (з|с|со) (ним|нею|неи|ними|ними|него|нее|неё|ними) (зараз|сеичас|тепер|теперь|now)|(а )?(зараз|сеичас|тепер|теперь)|(що|шо|что) (вони|они|вона|она|вин|он) (зараз|сеичас) (роблят|делают|робит|делает)|what about (them|her|him) now|and now)$/],
    ['created', /(^| )(коли|когда|якого року|в якому роци|якому роци|в каком году|when)( |$).*(створ|засн|зявил|зявив|зявила|появил|основ|запуст|започатк|виник|возник|founded|created|launched|started|establish)/],
    ['boss', /(^| )(хто|кто|who)( |$).*(керуе|кериву|очолюе|очолю|руковод|возглав|управля|главн|runs|leads|heads|in charge)/],
  ];
  const CONT_SAY = { before: 'що було раніше', next: 'що було далі', created: 'коли це створили чи заснували', now: 'що відбувається зараз', boss: 'хто цим керує' };
  // сутність, про яку йдеться: найсвіжіша з потрібним родом. topic теж рахується, це межа теми. Явно виключені не беремо
  const current = pr => [...mem.ents].filter(e => !EXCL.has(e.id) && fitsG(e, pr)).sort((a, b) => b.turn - a.turn)[0];
  // пара для «порівняй їх», «що з ними зараз»: обидві сутності останньої репліки або дві останні згадані
  function pairOf() { const L = mem.last.map(entById).filter(e => e && e.kind !== 'topic' && !EXCL.has(e.id)); if (L.length >= 2) return L;
    const R = [...mem.ents].filter(e => e.kind !== 'topic' && !EXCL.has(e.id) && e.turn >= mem.turn - 2).sort((a, b) => b.turn - a.turn).slice(0, 2); return R.length === 2 && R[0].kind === R[1].kind ? R.reverse() : []; }
  const CMP = /(поривня|сравни|сравнит|compare|differ|видминн|ризниц|разниц|отлич|видризн)/;
  // імена латиницею («Kateryna Diachuk», «Denys Bihus»): транслітерація (translit) лише слів з великої літери, потім той самий каталог
  function latinNames(text, found) { const caps = String(text).match(/\b[A-Z][a-z]{2,}\b/g); if (!caps || caps.length < 2) return found;
    const more = catalog(fold(translit(caps.join(' ')))); return [...found, ...more.filter(e => !found.some(z => z.id === e.id))]; }
  Object.assign(CONT_SAY, { owner: 'хто власник', site: 'яка адреса сайту', money: 'хто це фінансує', why: 'навіщо це потрібно', type: 'якого це типу', links: 'як це пов’язано з ІМІ', map: 'чи є це на Мапі', founder: 'хто це заснував' });
  const noInfo = (e, k, wl) => lack(e, wl ? 'wl' : k);
  const strip = t => t.trim().replace(/^(а|і|й|ну|и|and)\s+/i, '').split(/\s+/).filter(w => !/^(вона|він|її|його|неї|нього|нею|ним|їй|йому|ній|ньому|она|он|ее|её|его|ней|нем|нём|ей|ему|her|him|she|he)[?!.,]*$/i.test(w)).join(' ').replace(/[?!.\s]+$/, '');
  const ART = /(материал|статт|стате|(^| )стати( |$)|писал|пише|писав|публикац|article|posts|wrote|writ)/; // «статьи» після fold це «стати»
  // запитання про конкретну сутність: аспект (освіта, приватне...), матеріали автора або те саме запитання з іменем замість займенника
  function aboutEnt(e, q0, why) { const s0 = fold(q0), ks = Intent.aspects(s0);
    if (ks.length && e.kind === 'person') return { aspect: ks, ents: [e], why };
    if (e.kind === 'person' && ART.test(s0)) return { text: (ENT(e.id) ? 'Знайди матеріали автора ' : 'Знайди матеріали про ') + e.n, why };
    const rest = strip(q0); return { text: e.kind === 'person' ? (rest ? e.n + ' ' + rest : e.q || e.n) : (rest ? rest + ' ' : '') + e.n, why }; }
  // аспекти: факти беремо лише з перевірених записів про людину (PEOPLE, WORK у thread.js, картка реєстру)
  function factsOf(e, k) { const A = Intent.ASPECTS.find(z => z.k === k); if (!A || !A.ev) return [];
    const p = ENT(e.id) || /^w-/.test(e.id) && topic(e.id), w = p && WORK[p.id.slice(4)], c = !p && typeof REG !== 'undefined' ? REG.early(fold(e.n)) : null, src = p || c || {};
    const parts = [...(src.o || []), ...(src.m || []).flat(), ...(src.l || []).flat(), ...(w ? [w.job, ...(w.more || [])] : [])].filter(Boolean);
    const ss = parts.flatMap(x => String(x).split(/(?<=[.!?])\s+/)).filter(x => A.ev.test(' ' + fold(x)));
    return [...new Map(ss.map(x => [fold(x), x])).values()].slice(0, 3); }
  const BEFORE = /((^| )до (роботи |работи |приходу |того|этого|ими)|before|раниш|ранее|previous|(чим|чем) (\S+ )?(заимал|занимал)|(де|где) (\S+ )?(працювал|работал)|worked)/;
  const noAsp = (e, tell) => `Я знаю про ${ACC(e)} лише те, що є в перевірених джерелах. Про ${tell} там не сказано, а вигадувати не буду.`;
  const srcOf = e => { const p = ENT(e.id) || /^w-/.test(e.id) && topic(e.id), w = p && WORK[p.id.slice(4)], c = !p && typeof REG !== 'undefined' ? REG.early(fold(e.n)) : null; return p ? [...new Set([...(p.src || []), ...(w && w.src || [])])] : c && c.src || []; };
  // аспект для однієї чи кількох людей. Приватне: затверджена відмова ppl-priv без пошуку. Публічне: факти окремо для кожної людини з її запису,
  // а про кого фактів немає, так і кажемо. ev: хто справді підтверджений фактами (entityIds). Частковий результат має причину aspect_partial і не буває high
  function aspectAnswer(E, ks, said, why, missing) {
    const miss = (missing || []).map(n => ({ p: `Про ${n} у моїх перевірених джерелах даних немає, а вигадувати не буду.` }));
    if (ks.some(k => k.priv)) { const a = polish(go(topic('ppl-priv'), slots(said)), said); a.fixed = 1; return { a, why: 'privacy', ev: [] }; }
    const rows = E.map(e => { const got = ks.map(k => ({ k, f: factsOf(e, k.k) })); return { e, yes: got.filter(g => g.f.length), tell: got.filter(g => !g.f.length).map(g => g.k.say).join(' й ') }; }), ev = rows.filter(r => r.yes.length).map(r => r.e.id);
    // загальне «професійний досвід, кар'єра» без явного «до ІМІ, раніше» для однієї людини: картка з її ролями і є відповіддю
    if (!ev.length && E.length === 1 && !miss.length && ks.every(k => k.k === 'career') && !BEFORE.test(fold(said))) { const e = E[0], t0 = cardOf(e);
      if (t0) return { a: polish(go(t0, slots(said)), said), why: why || 'aspect', ev: [e.id] }; }
    // запитання з двох частин «хто це і яка в неї освіта»: картка людини і відповідь про аспект (або чесне «не сказано») в одній відповіді
    if (E.length === 1 && !miss.length && /(^| )(хто|кто|who)( |$)/.test(fold(said))) { const r = rows[0], e = r.e, t0 = cardOf(e);
      if (t0) { const a = polish(go(t0, slots(said)), said); a.blocks = [...a.blocks, ...(r.yes.length ? [{ h: cap(r.yes.map(g => g.k.say).join(' й ')), p: r.yes.flatMap(g => g.f).join(' ') }] : []), ...(r.tell ? [{ p: `Про ${r.tell} у моїх перевірених джерелах не сказано, а вигадувати не буду.` }] : [])];
        a.fixed = 1; delete a.recipe; return { a, why: r.tell ? 'aspect_partial' : why || 'aspect', ev: [e.id] }; } }
    if (!ev.length) return { a: { topic: 'asp-none', keep: 'person', title: '', len: 's', none: 1, brief: 1, chat: 0, blocks: [...rows.map((r, i) => ({ p: noAsp(r.e, r.tell), lead: i ? 0 : 1 })), ...miss], src: [], next: E.map(e => e.q).filter(Boolean).slice(0, 3) }, why: 'aspect_no_info', ev: [] };
    if (E.length === 1 && !miss.length) { const r = rows[0], e = r.e, p = ENT(e.id) || /^w-/.test(e.id) && topic(e.id), c = !p ? REG.early(fold(e.n)) : null;
      const base = p ? { id: p.id, t: p.t, person: p.person } : { id: c.id, t: c.t, person: null };
      const t = { ...base, src: srcOf(e), part: 'asp-' + r.yes.map(g => g.k.k).join('-'), o: [r.yes.flatMap(g => g.f).join(' ') + (r.tell ? ` Про ${r.tell} у моїх перевірених джерелах не сказано, а вигадувати не буду.` : '')], m: [], l: [], next: e.q ? [e.q] : [] };
      return { a: polish(go(t, slots(said)), said), why: r.tell ? 'aspect_partial' : why || 'aspect', ev }; }
    const blocks = [], src = new Set();
    for (const r of rows) { blocks.push({ h: r.e.n }); if (r.yes.length) { blocks.push({ p: r.yes.flatMap(g => g.f).join(' ') }); for (const k of srcOf(r.e)) src.add(k); } if (r.tell) blocks.push({ p: r.yes.length ? `Про ${r.tell} у моїх перевірених джерелах не сказано, а вигадувати не буду.` : noAsp(r.e, r.tell) }); }
    blocks.push(...miss); const lead = blocks.find(x => x.p); if (lead) lead.lead = 1;
    const part = ev.length < E.length || miss.length || rows.some(r => r.tell);
    return { a: { topic: 'asp-multi', keep: 'person', title: '', len: 'm', chat: 0, blocks, src: [...src], next: [], fixed: 1 }, why: part ? 'aspect_partial' : 'aspect', ev }; }
  /* ——— Прив'язка продовження до сутності (етап 2t). Один механізм для людей, організацій, медіа, проєктів і понять.
     Intent.ref каже, ЯК репліка відсилає назад (вказівна фраза, займенник, «це», нульовий підмет) і ПРО ЩО питає (аспект). Тут вирішуємо, ДО ЧОГО вона
     відсилає, і будуємо відповідь із запису каталогу за id, а не пошуком за словами репліки: у «А де працює?» шукати нічого.
     Повертає { e, ref } прив'язану ціль; { a, why } уточнення; null, коли репліка не продовження чи ціль не сутність (тоді працює звичайний шлях) */
  const FITS = { person: ['person'], media: ['media', 'organization'], organization: ['organization', 'media'], project: ['project', 'product', 'concept', 'organization'], idea: ['concept', 'project', 'product'] };
  const WHAT_Q = 'Уточніть, будь ласка, про що саме йдеться?', PERS_ASP = /^(work|role|edu|mates)$/;
  /* порядкове слово разом із новим змістом: «Хто очолює першу організацію?», «Перша давно в ІМІ?». Ціль за порядком згадування, решта слів стає аспектом.
     Без родового іменника сторонніх слів бути не може («перша світова війна» нікого з розмови не називає) */
  function ordBind(text, s, o) { const m = o[0].exec(s), after = s.slice(m.index + m[0].length).trim().split(' ')[0] || '', KW = { person: /^(людин|особ|человек|журналист|експерт|жинк|женщин|чоловик|мужчин|person|man|woman)/, organization: /^(организац|спилк|фонд|установ|organi)/, media: /^(медиа|видан|издан|саит|канал|редакц|media|outlet)/, project: /^(проект|програм|инициатив|project)/ };
    const type = Object.keys(KW).find(k => KW[k].test(after) && !(/^саит/.test(after) && !(mem.named || []).some(e => e.kind === 'media'))), live = mem.ents.filter(e => e.turn > (mem.cut || 0) - (type ? 99 : 0) && e.kind !== 'topic' && !EXCL.has(e.id));
    const NM = (mem.named || []).filter(e => !EXCL.has(e.id) && (!type || FITS[type].includes(e.kind))), L = NM.length > 1 ? NM : (type ? live.filter(e => FITS[type].includes(e.kind)) : live).sort((a, b) => (a.t0 || a.turn) - (b.t0 || b.turn)); if (L.length < 2 && !(type && L.length && o[1] === 0)) return null; const e = L[o[1] < 0 ? L.length - 1 : o[1]]; if (!e) return null;
    const pro = e.kind !== 'person' ? 'воно' : e.g === 'f' ? 'вона' : 'він', t2 = (s.slice(0, m.index) + ' ' + pro + ' ' + s.slice(m.index + m[0].length).trim().split(' ').slice(type ? 1 : 0).join(' ')).replace(/ +/g, ' ').trim(), ph0 = Intent.phrase(t2), R = Intent.ref(t2) || ph0 && { how: 'pron', type: null, pr: [], asp: [], rest: [] }; if (!R) return null;
    const own = textEnts(t2.replace(/(^| )(ими|imi)(?= |$)/g, ' ')), ph = Intent.phrase(t2), rest = R.rest.filter(w => !/^(ими|imi)$/.test(w)); if (own.length || rest.length > (type || ph ? 2 : 0) || !type && !R.asp.length && !ph) return null;
    return { bind: { e, ref: { ...R, rest }, ...(ph && !R.asp.length ? { free: 1 } : {}) }, why: 'ordinal' }; }
  const unkAsk = u => { const d = ask1(`Про «${u.n}» у моїх перевірених джерелах нічого немає, тож розповісти більше не можу. Уточніть, будь ласка, кого чи що ви маєте на увазі, або я пошукаю згадки в матеріалах ІМІ.`, 'unknown_referent'); d.a.missingEntityIds = ['unknown:' + u.n]; d.a._x = u.n; d.unk = 1; return d; };
  const NEAR = /^(ц|эт|ет|this|these)/;
  /* установи людини як сутності: спершу структуроване поле реєстру, потім посада й перший абзац картки, далі решта картки */
  function placesOf(e, type) { if (typeof REG === 'undefined') return []; const c = cardOf(e), W = REG.placesOf(e.n), IMI = { id: 's:ІМІ', n: 'ІМІ', g: 'i', kind: 'organization', q: 'Чим займається ІМІ?', top: 'about', sub: 1 };
    if (W.length === 1) { const q = '«' + W[0] + '»', t = TOPICS.find(z => z.media === W[0]), m = REG.mediaIn(fold(q), q), o = orgNamed(W[0]), med = t ? mediaEnt(t.media, t.id) : m.length === 1 ? mediaEnt(m[0]) : null, r = type === 'media' ? med || o : o || med; if (r) return [r]; }
    if (!c) return []; const t0 = ((c.person || {}).r || '') + ' ' + String((c.o || [])[0] || ''), O0 = REG.orgsIn(t0), M0 = type === 'media' ? REG.mediaNamed(t0) : [];
    if (M0.length === 1) return [mediaEnt(M0[0])];
    return (O0.length ? O0 : REG.orgsIn([...(c.o || []), ...(c.m || []).flat()].join(' '))).map(n => orgNamed(n) || IMI); }
  function bind(text, s) { let R = Intent.ref(text); if (R && R.how === 'demo' && R.demo && R.pr.some(g => g === 'f' || g === 'm') && new RegExp('(^| )(вона|вин|она|он|she|he) .*(в|у|на|in|at) ' + R.demo).test(s)) { const t2 = s.replace(new RegExp('(в|у|на|in|at) ' + R.demo), ' ').replace(/ +/g, ' '); R = Intent.ref(t2) || R; } /* «що вона робить у тому медіа»: питають про людину, а медіа лише обставина */
    if (!R || R.how !== 'pron' && R.rest.length > 2) return null; /* три й більше власних слів: самостійне запитання */
    const live = mem.ents.filter(e => !EXCL.has(e.id)), E = live.filter(e => e.kind !== 'topic').sort((a, b) => b.turn - a.turn), top = [...live].sort((a, b) => b.turn - a.turn)[0], U = mem.unk;
    /* власний предмет репліки: названа сутність. Мапа й ІМІ поруч із займенником бувають аспектом («воно є на Мапі?», «як вона пов'язана з ІМІ?») */
    const bare = R.demo ? s.replace(R.demo, ' ').replace(/ +/g, ' ').trim() : s, own = textEnts(R.wl ? bare.replace(/бил\S* спис\S*|white list/g, ' ') : bare).filter(e => !((R.how !== 'zero' || mem.ents.some(z => z.turn === mem.turn && /^(media|organization)$/.test(z.kind))) && (R.asp.includes('map') && /^(Мапа рекомендованих медіа|Білий список)$/.test(e.n) && (/^(media|organization)$/.test(R.type || '') && E.length > 0 || mem.ents.some(z => /^(media|organization)$/.test(z.kind))) || e.n === 'ІМІ' && (R.asp.includes('links') || R.how === 'pron' && !R.pr.includes('p') && E.some(z => z.id !== e.id && (z.kind !== 'person' || fitsG(z, R.pr))))))); if (own.length || typeof REG !== 'undefined' && REG.mediaIn(bare, text).length) return null;
    const G = R.pr.filter(g => g === 'f' || g === 'm'), plural = R.pr.length === 1 && R.pr[0] === 'p', person = R.type === 'person' || !R.type && !R.inside && G.length && !/(^| )(корисн|полезн|useful|helpful)/.test(s) && (R.asp.some(a => PERS_ASP.test(a)) || R.asp.length === 1 && R.asp[0] === 'who' && !R.rest.length);
    const newer = !E.length || !U ? !!U : U.turn > E[0].turn; /* останньою назвали невідому ціль */
    if (newer && (!R.type ? !(U.kind === 'thing' && person && E.some(e => e.kind === 'person')) : (R.type === 'person') === (U.kind === 'person')) && !(top && top.kind === 'topic' && top.turn > U.turn)) return unkAsk(U);
    let L = E; if (R.prev && L.length && (L = R.type ? L.filter(e => FITS[R.type].includes(e.kind)) : L).length > 1 && L[0].turn === E[0].turn) L = L.filter(e => e.turn < L[0].turn); /* «попередня людина» це не та, про яку щойно говорили */ if (R.type) L = L.filter(e => FITS[R.type].includes(e.kind)); else if (person) L = L.filter(e => e.kind === 'person' && fitsG(e, G)); else if (G.length) { const S1 = L.filter(e => fitsG(e, G)), n0 = L.find(e => e.kind !== 'person');
      /* «її» про «Детектор медіа», «він» про «Спілку»: люди узгоджують займенник зі словом «організація», «сайт», «інститут», а не з назвою. Тож новіша за людину організація чи медіа теж підходить;
         якщо ж недавно була й людина цього роду, а аспект її не виключає, перепитуємо */
      if (n0 && /^(organization|media)$/.test(n0.kind) && !S1.includes(n0) && (!S1.length || n0.turn > S1[0].turn || n0.turn === S1[0].turn && (R.asp.some(a => /^(created|owner|site|money|map|type)$/.test(a)) || /(^| )(корисн|полезн|useful|helpful)/.test(s)))) { const h = S1.find(e => e.kind === 'person' && e.turn >= mem.turn - 3), thing = R.asp.some(a => /^(created|boss|owner|site|money|links|map|type|why)$/.test(a)) || /(^| )(корисн|полезн|useful|helpful)/.test(s);
        if (h && !thing && /(^| )(працю\S*|працюва\S*|робила|робив|работа\S*|вчи\S*|учи\S*|навча\S*|народи\S*|пише|писа\S*|вик?лада\S*|worked?|works|studied|wrote)( |$)/.test(s)) return { e: h, ref: R };
        if (h && !thing) return { ...ask1('Ви маєте на увазі ' + [n0, h].map(ACC).join(' чи ') + '?', 'ambiguous_referent', []), set: { wait: { ids: [n0.id, h.id], q: strip(text), text, turn: mem.turn + 1 } } }; L = [n0]; } else L = S1; } else if (R.pr.includes('n')) L = L.filter(e => e.kind !== 'person');
    /* «про що воно пише», «звідки вони» після однієї людини: середній рід і множина не про неї, а про її єдину перевірену установу */
    if (!R.type && !G.length && (R.pr.includes('n') && !L.length || plural && E[0] && !E.some(e => e.kind !== 'person' && e.turn >= mem.turn - 1)) && E[0] && E[0].kind === 'person' && E[0].turn === mem.turn && E.filter(e => e.turn === mem.turn).length === 1) { const O = [...placesOf(E[0], 'media'), ...placesOf(E[0], 'organization')].filter((e, i, A) => A.findIndex(z => fold(z.n) === fold(e.n)) === i); if (O.length === 1) return { e: O[0], ref: R }; }
    /* без родового слова й особового займенника ціллю є лише остання тема розмови: новіша тема без сутності закриває стару */
    if (R.src && !L.length) return null; /* «це джерело» без названого медіа: загальне запитання про джерела */
    if (!R.type && !G.length && top && top.kind === 'topic') return R.how === 'zero' && !R.rest.length && R.asp.some(a => /^(work|role)$/.test(a)) && /^w-/.test(top.top || '') ? ask1(WHO_Q, 'pronoun_unresolved') : null;
    if (R.how === 'here' && R.asp.length === 0 && R.rest.length && !(R.rest.length <= 2 && L[0] && L[0].turn === mem.turn && inCard(L[0], R.rest))) return null; /* «а це законно?»: зміст репліки у власному слові, а не в сутності */
    if (/^(zero|here)$/.test(R.how) && L.length && L[0].kind === 'person' && R.how === 'here' && R.asp.some(a => /^(created|why|map|type)$/.test(a))) return null;
    /* «ця організація» після розмови про людину: організація з її перевіреного запису. Те саме, коли раніше була названа інша організація: «ця» вказує на щойно згадану,
       а «та» повертає до ранішої */
    if (/^(organization|media)$/.test(R.type || '') && E.length && E[0].kind === 'person' && (!L.length || !R.prev && E[0].turn === mem.turn && L[0].turn < E[0].turn && NEAR.test(R.demo))) { const O = placesOf(E[0], R.type);
      if (O.length === 1) return { e: O[0], ref: R }; if (O.length) return { ...ask1('Ви маєте на увазі ' + O.slice(0, 4).map(ACC).join(' чи ') + '?', 'ambiguous_referent', []) }; }
    /* займенник після поняття, яке знає лише тема бази («фактчекінг», «навіщо він потрібен?»): ціль сама тема */
    if (!L.length && !R.type && !person && top && top.kind === 'topic' && top.turn === mem.turn && R.asp.length) return { e: top, ref: R };
    if (!L.length) { if (R.type) return ask1(R.type === 'person' ? WHO_Q : WHAT_Q, 'pronoun_unresolved'); if (person && E.length && E[0].kind !== 'person') return ask1(WHO_Q, 'pronoun_unresolved'); return null; }
    const same = L.filter(e => e.turn === L[0].turn && (!R.type || FITS[R.type][0] === e.kind || L[0].kind === e.kind)); let exact = R.type ? same.find(e => e.kind === FITS[R.type][0]) || L[0] : L[0];
    if (plural && same.length > 1) return null; /* «вони» про кількох: картка на кожного, це робить dialog() */
    /* в одній відповіді були сутності різних типів («хто керує?» → людина й організація): вирішує аспект, інакше предмет самої відповіді */
    if (same.length > 1 && new Set(same.map(e => e.kind === 'person')).size > 1) { const P1 = same.filter(e => e.kind === 'person'), O1 = same.filter(e => e.kind !== 'person'), pick = /(^| )(корисн|полезн|useful|helpful)/.test(s) ? O1 : G.length || R.asp.some(a => /^(work|role|know)$/.test(a)) || R.asp.includes('who') && R.how === 'here' ? P1 : R.pr.includes('p') || R.asp.some(a => /^(created|site|owner|type|money|map|links|boss|why)$/.test(a)) || /(^| )(корисн|полезн|useful|helpful)/.test(s) ? O1 : same.filter(e => e.id === mem.last[0]);
      if (pick.length === 1) return { e: pick[0], ref: R }; if (pick.length) return { ...ask1('Ви маєте на увазі ' + pick.slice(0, 4).map(ACC).join(' чи ') + '?', 'ambiguous_referent', []), set: { wait: { ids: pick.map(e => e.id), q: strip(text), text, turn: mem.turn + 1 } } }; }
    if (same.length > 1) return { ...ask1('Ви маєте на увазі ' + same.slice(0, 4).map(ACC).join(' чи ') + '?', 'ambiguous_referent', []), set: { wait: { ids: same.map(e => e.id), q: strip(text), text, turn: mem.turn + 1 } } };
    return { e: exact, ref: R }; }
  /* запис каталогу за сутністю: та сама картка, яку людина бачить на пряме запитання */
  function cardOf(e) { if (ENT(e.id)) return topic(ENT(e.id).id); const G = typeof REG !== 'undefined' ? REG : null;
    if (/^reg-p:/.test(e.id)) return G && G.person(e.n); if (/^reg-o:/.test(e.id)) return G && G.org(e.n); if (/^media:/.test(e.id)) return /^med-/.test(e.top || '') && topic(e.top) || G && G.media(e.n) || TOPICS.find(t => t.media === e.n) || null;
    if (e.sub) { const S = THREAD.S.find(z => z.n === e.n), L = S ? TOPICS.filter(t => S.id.test(t.id) && !t.chat) : []; return topic(topOf(S && S.more[0]) || '') || L[0] || topic(e.top); }
    return topic(e.id) || topic(e.top) || null; }
  /* аспект, про який запис самої сутності все ж каже: речення з її картки («Організацію створили журналісти у 2004 році») */
  const FACT = { founder: x => /(^| )(заснував|заснувал\S*|створил\S*|створив|запустил\S*|запустив|засновни\S*)( |$)/.test(x), created: x => /(^| )(починал\S* (\S+ ){0,3}(19|20)\d\d|засну\S*|заснов\S*|створ(ил|ен)\S*|запустил\S*|запрацю\S*|започатк\S*|зявив\S*|зявил\S*|основа(н|л)\S*|працюе (з|вид)|иснуе( з| вид)|веде историю|виходит\S*|видкри(л|т)\S*)( |$)/.test(x) && /(^| )(19|20)\d\d( |$)/.test(x), owner: x => /(^| )(власни\S*|належит\S*|спиввласн\S*)( |$)/.test(x), boss: x => /(^| )(очолюе|керуе|головн\S* редактор\S*|директорк?\S*|голова)( |$)/.test(x) };
  function cardFact(e, k) { const c = FACT[k] && !e.sub && e.kind !== 'person' && cardOf(e); if (!c) return null; const f1 = x => [].concat(x)[0], all = [f1(c.o || []), ...(c.m || []).map(f1), ...(c.l || []).map(f1)].filter(Boolean).flatMap(x => String(x).split(/(?<=[.!?])\s+(?=[«А-ЯІЇЄҐA-Z])/)), F = all.filter(x => FACT[k](' ' + fold(x) + ' ')).slice(0, 2);
    return F.length ? { topic: /^(org|med)-/.test(e.top || '') ? e.top : c.id || e.id, title: e.n, len: 's', chat: 0, fixed: 1, brief: 1, blocks: [{ p: F.join(' '), lead: 1 }], src: (c.src || []).slice(0, 2), next: e.q ? [e.q] : [] } : null; }
  const isAbout = (e, a) => !!a && !a.none && !a.clarify && !a.chat && entsOf(a).some(z => z.id === e.id);
  /* чи каже щось про слова репліки запис самої сутності. Назви професій трьома мовами зводимо до основи українського слова: «journalist», «правозащитник» */
  const STEMS = [[/^(journal|reporter|журналист)/, 'журнал'], [/^(editor|редактор)/, 'редактор'], [/^(правозащит|правозахис|human)/, 'правозах|прав(а)? людин'], [/^(head|chief|руковод|глава|главн)/, 'голов'], [/^(director|директор)/, 'директор'], [/^(lawyer|юрист|адвокат)/, 'юрист'], [/^(analyst|аналитик)/, 'аналит'], [/^(photo|фото)/, 'фото'], [/^(investigat|расследов|розслид)/, 'розслид'], [/^(trainer|тренер)/, 'тренер'], [/^(coordinat|координ)/, 'координ'], [/^(manager|менеджер)/, 'менеджер'], [/^(expert|эксперт|експерт)/, 'експерт']];
  function inCard(e, words) { if (!words.length) return false; const c = cardOf(e) || {}, w = ENT(e.id) && WORK[ENT(e.id).id.slice(4)], t = ' ' + fold([(c.person || {}).r, ...(c.o || []), ...(c.m || []).flat(), ...(c.l || []).flat(), ...srcOf(e), w && w.job, ...(w && w.more || [])].filter(Boolean).join(' '));
    return words.some(z => { const x = STEMS.find(([re]) => re.test(z)); return x ? new RegExp(x[1]).test(t) : z.length > 3 && t.includes(' ' + z.slice(0, Math.max(4, z.length - 2))); }); }
  function bound0(B, said) { const e = B.e, R = B.ref, x = slots(''), k = /(^| )(скилки|сколко) (\S+ )?(рокив|лет)( |$)|how old/.test(fold(said)) ? 'created' : e.kind !== 'person' && R.asp.includes('since') ? 'created' : ['created', 'boss', 'owner', 'site', 'money', 'why', 'type', 'links', 'map'].find(a => R.asp.includes(a) && !(a === 'map' && R.asp.includes('does'))), show = (t, len) => t ? polish(go(t, len ? { ...x, len } : x), said) : null;
    const out = (a, why) => ({ a, why: why || (R.how === 'pron' ? 'pronoun' : 'bound'), ids: [e] }), head = a => ({ ...out(a), ids: [...catalog(textOf(a).trim()).filter(p => evid(p, a)).slice(0, 3), e] }), none = kk => { const z = noInfo(e, kk, R.wl); z.a.keep = undefined; return z; };
    if (e.kind === 'person' && /(^| )(контакт\S*|пошт(а|у|и)|почт(а|у|ы|и)|e ?mail|телефон\S*|phone|contacts?|номер\S*)( |$)/.test(fold(said))) { const z0 = snapS(), a = ask0('контакт ' + e.n); if (a && !a.none && /контакт|пошт|телефон/i.test(textOf(a)) && isAbout(e, a)) return out(a); backS(z0); return none('contact'); }
    if (e.kind === 'person') { const s0 = fold(said), ks = Intent.aspects(s0); if (ks.length) return aspectAnswer([e], ks, said, 'aspect');
      /* власні слова репліки, яких немає в записі про людину: чесне «не сказано» замість картки не про те */
      if (R.asp.includes('mates') || R.asp.includes('place') && !/(област|регион|мист)/.test(fold([].concat((cardOf(e) || {}).o || []).join(' '))) || R.rest.length && !inCard(e, R.rest)) return none2(e);
      return out(show(cardOf(e), R.asp.includes('more') ? 'l' : null)); }
    const G = typeof REG !== 'undefined' ? REG : null, org = !e.sub && G && e.kind !== 'project' ? G.org(e.n) : null;
    if (e.sub) { const S = THREAD.S.find(z => z.n === e.n), z0 = snapS();
      if (k === 'created') { const f = subjFact(S, k); return f ? out(show(topic(f))) : none(k); }
      const m = S && S.map.find(m => m[0].test(fold(said))) || S && k === 'boss' && S.map.find(m => /^Хто (складає|очолює|координує|веде)/.test(m[1])) || S && R.asp.includes('does') && S.map.find(m => /^(Чим займається|Хто (складає|веде))/.test(m[1])); if (m) { const a = ask0(m[1]); if (isAbout(e, a) || k === 'boss' && a && !a.none && !a.clarify && entsOf(a).some(z => z.kind === 'person')) { a.asked = m[1]; return { ...(k === 'boss' ? head(a) : out(a)), hit: 1 }; } backS(z0); }
      if (k && !/^(links|type|map)$/.test(k)) return none(k); return out(show(cardOf(e), R.asp.includes('more') ? 'l' : null)); }
    const own = k && cardFact(e, k); if (own && k !== 'boss') return out(own);
    if (k === 'boss') { const z0 = snapS(), q = 'Хто керує ' + e.n + '?', a = /^org-/.test(e.id) ? ask0(q) : null; if (a && !a.none && !a.clarify && !a.chat && entsOf(a).some(z => z.kind === 'person')) { a.asked = q; return head(a); } backS(z0); const h = G && (e.kind === 'media' ? G.mediaHead(e.n) : G.org(e.n, { head: 1 })); return h ? head(show(h)) : own ? head(own) : none(k); }
    if (k === 'site' && org) { const u = G.org(e.n, { url: 1 }); return !u ? none(k) : out({ topic: 'reg-o:' + e.n, title: e.n, len: 's', chat: 0, fixed: 1, brief: 1, blocks: [{ p: `Офіційна сторінка ${u.host}.`, lead: 1 }], src: u.src, next: e.q ? [e.q] : [] }); }
    if (k === 'links' && org) return out(show(G.org(e.n, { rel: 1 })));
    if (k === 'map' && e.kind === 'organization' && G) { const wl = /(^| )(бил|бел|white)\S* (спис|list)/.test(fold(said)), q = 'Чи є «' + e.n + '» ' + (wl ? 'у Білому списку?' : 'на Мапі?'), c = G.media(e.n) && G.find(fold(q), q); if (c) return out(show(c)); }
    if (e.kind === 'media' && /(^| )(бил|бел|white)\S* (спис|list)/.test(fold(said))) { const q = 'Чи є «' + e.n + '» у Білому списку?', c = G && G.find(fold(q), q); if (c) return out(show(c)); }
    if (k && !(e.kind === 'media' && /^(type|map)$/.test(k))) return none(k);
    if (R.rest.length && !R.asp.length && !inCard(e, R.rest)) return none2(e);
    return out(show(cardOf(e), R.asp.includes('more') ? 'l' : null)); }
  /* Слів запитання немає в записі. Це ще не означає, що в джерелах про це не сказано: запитання могло бути сформульоване інакше. Тому кажемо, що прямої відповіді
     не знайшли, і показуємо, що про сутність є (технічне формулювання, чекає погодження редакції) */
  /* Тексти Д25, Д27, Д28 (рев'ю 6449951327): draft-technical, чекають погодження редакції. Д25: пряму відповідь не знайдено, показуємо підтверджене про ту саму ціль.
     Д27: аспект розпізнано, факту немає. Д28: те саме про керівника */
  const genF = n => n.split(' ').map((w, i, L) => /(ова|ева|єва|іна|ина|їна|ська|цька|зька)$/.test(w) && i === L.length - 1 ? w.replace(/а$/, 'ої') : /ія$/.test(w) ? w.replace(/я$/, 'ї') : /я$/.test(w) ? w.replace(/я$/, 'і') : /[гкхжчшщ]а$/.test(w) && /[жчшщ]а$/.test(w) ? w.replace(/а$/, 'і') : /а$/.test(w) ? w.replace(/а$/, 'и') : w).join(' ');
  const GENN = e => e.kind !== 'person' ? '«' + e.n + '»' : e.g === 'f' ? genF(e.n) : accM(e.n);
  const ASP_ACC = { boss: 'керівника', founder: 'засновників', created: 'рік заснування', site: 'сайт', contact: 'контакти', owner: 'власника', money: 'фінансування', tenure: 'строк роботи', before: 'попередній досвід', region: 'регіон', project: 'участь у проєктах', people: 'склад команди', fresh: 'дату останнього оновлення', trust: 'оцінку якості', work: 'місце роботи', role: 'посаду', links: 'зв’язок з ІМІ', type: 'тип', map: 'місце на Мапі рекомендованих медіа', wl: 'місце в Білому списку', why: 'причини', next: 'подальші події', now: 'поточний стан' };
  const lackText = (e, k0) => (k => k === 'boss' ? `Не знайшов підтвердженої інформації про керівника ${e.kind === 'media' ? 'цього медіа' : e.kind === 'organization' ? 'цієї організації' : '«' + e.n + '»'}.` + (/^(media|organization)$/.test(e.kind) ? ` Ідеться про «${e.n}».` : '')
    : `У доступних мені джерелах не знайшов підтвердженої інформації про ${k === 'before' && e.kind !== 'person' ? 'попередню історію' : ASP_ACC[k] || 'це'} щодо ${GENN(e)}.`)(e.kind === 'topic' ? '' : k0); /* у теми бази немає засновника чи строку роботи: не приписуємо запитанню аспект, якого людина не називала */
  const lack = (e, k) => ({ a: { topic: 'ctx-none', keep: INTENT(e.top) || 'topic', title: '', len: 's', none: 1, brief: 1, chat: 0, blocks: [{ p: lackText(e, k), lead: 1 }], src: [], next: e.q ? [e.q] : [] }, why: 'context_no_info', ids: [e] });
  const none2 = e => { const c = cardOf(e) || {}, f = [].concat([].concat(c.o || [])[0] || '')[0], fact = typeof f === 'string' ? f.trim() : '', person = e.kind === 'person';
    return { a: { topic: 'asp-none', keep: person ? 'person' : INTENT(e.top) || 'topic', title: fact ? e.n : '', len: 's', none: 1, brief: 1, chat: 0, blocks: fact ? [{ p: `Не знайшов прямої відповіді на це запитання. Ось що вдалося знайти ${e.kind === 'topic' ? 'за темою «' + (c.t || e.n) + '»' : 'про ' + ACC(e)}.`, lead: 1 }, { p: fact }] : [{ p: noAsp(e, 'це'), lead: 1 }], src: fact ? (c.src || []).slice(0, 2) : [], next: e.q ? [e.q] : [] }, why: 'aspect_no_info', ids: [e] }; };
  /* ——— Факти про ціль (етап 2t.2). Усі речення її власних записів: картка людини чи організації з усіма варіантами, запис реєстру, зв'язки з ІМІ, перевірені роботи.
     Відповідь на аспект складаємо лише з них, тож чужого факту тут бути не може */
  function sentOf(e) { const c = cardOf(e), G = typeof REG !== 'undefined' ? REG : null, w = ENT(e.id) && WORK[ENT(e.id).id.slice(4)], out = [], add = (x, src) => { for (const y of [].concat(x || []).flat(9)) if (typeof y === 'string') for (const z of y.split(/(?<=[.!?])\s+(?=[«А-ЯІЇЄҐA-Z])/)) { const p = z.trim(), f = ' ' + fold(p) + ' '; if (p && !out.some(o => o.f === f)) out.push({ p, f, src: src || [] }); } };
    if (e.sub) { const S = THREAD.S.find(z => z.n === e.n); for (const t of TOPICS) if (S && S.id.test(t.id) && !t.chat) { add(t.o, t.src); add(t.m, t.src); add(t.l, t.src); } return out; }
    if (c) { if (c.person && c.person.r) add(c.person.n + ', ' + c.person.r + '.', c.src); add(c.o, c.src); add(c.m, c.src); add(c.l, c.src); }
    if (w) { add(w.job, w.src); add(w.more, w.src); }
    if (e.kind === 'organization' && G) { const o = G.org(e.n), l = o && G.org(e.n, { rel: 1 }); for (const x of [o, l]) if (x) { add(x.o, x.src); add(x.m, x.src); } }
    if (e.kind === 'media') { const t = TOPICS.find(t => t.media === e.n); if (t && t !== c) { add(t.o, t.src); add(t.m, t.src); add(t.l, t.src); } }
    if (e.kind === 'media' && G) { const m = G.media(e.n); if (m) { add(m.o, m.src); add(m.m, m.src); } }
    return out; }
  const YR = /(^| )(19|20)\d\d( |$)/, SENT = {
    created: (f, e) => e.kind !== 'person' && FACT.created(f), founder: f => FACT.founder(f) || /(^| )це инициатива /.test(f), owner: f => FACT.owner(f),
    boss: (f, e) => e.kind !== 'person' && (e.kind !== 'media' || /(^| )(головн\S* редактор|шеф редактор|очолюе (видання|редакцию|медиа|саит))/.test(f)) && (FACT.boss(f) || /(^| )(посолк?\S*|президентк?\S*|керивни\S*) [а-я]+ [а-я]+/.test(f)) && !/(колишн|був |була )/.test(f),
    tenure: (f, e) => e.kind === 'person' ? YR.test(f) && /(очолю|керуе|працюе|представляе|координуе|на посади|призначи|обрал|обран|голова|директор)/.test(f) : FACT.created(f),
    before: (f, e) => e.kind === 'person' ? /(^| )(працював|працювала|починав|починала|раниш\S*|був|була|згодом|до того|колишн\S*|очолював|очолювала)( |$)/.test(f) : /(^| )(називал\S*|раниш\S*|до \d{4})( |$)/.test(f),
    region: f => /(^| )(област\S*|\S+щин(а|и|у|ою|и)|охопленн\S*|регионалн\S*|мист(о|а|и))( |$)/.test(f),
    project: f => /(^| )(проект\S*|медиабаз\S*|барометр\S*|мап(а|и|у|ою)|ifrum|бил\S* спис\S*)( |$)/.test(f) && !/загалнии телефон|facebook/.test(f),
    people: f => /(^| )(серед кериврництва|серед керивництва|до складу|у складу|у склади|входят|команд\S*|член(ив|и|ами)|учасник\S*|разом з)( |$)/.test(f), trust: f => /(бил\S* спис|95|стандарт|мапи рекомендованих)/.test(f), often: f => /(двичи на рик|раз на (рик|мисяц|пивр\S*)|раз на пив року|щомисяц\S*|щороку|кожн\S* (пиврич\S*|мисяц\S*|пив року))/.test(f), money: f => !/финансового звязку з ими/.test(f) && /(^| )(финансу\S*|финансов\S*|профинанс\S*|за пидтримк\S*|за кошт\S*|финансуванн\S*|грант\S*|бюджет\S*|донор\S*)( |$)/.test(f) };
  const say2 = (e, S, extra) => { const c = cardOf(e) || {}; return { topic: /^(org|med)-/.test(e.top || '') || e.sub ? (e.sub ? c.id || e.top : e.top) : c.id || e.id, title: e.n, len: 's', chat: 0, fixed: 1, brief: 1, blocks: [{ p: S.map(x => x.p).join(' '), lead: 1 }], src: [...new Set(S.flatMap(x => x.src).concat(S.some(x => x.src.length) ? [] : c.src || []))].slice(0, 3), next: e.q ? [e.q] : [], ...(extra || {}) }; };
  const HARD = /^(site|founder|created|tenure|before|region|project|boss|money|owner|people|trust)$/;
  /* керівник установи за посадою в записі людини («президент Українського ПЕН»): посада починається з керівного слова й містить усю назву */
  const LEAD = /^(президент\S*|голова( правлиння)?|очильни\S*|(виконавч\S* |генеральн\S* )?директор\S*|керивни\S*) /;
  function headRole(e) { if (e.kind !== 'organization') return null; const nm = fold(e.n).split(' ').filter(Boolean), L = []; for (const p of PEOPLE) { const r = p.person && p.person.r; if (!r) continue; for (const x of r.split(/[,;]/)) { const f = fold(x); if (!LEAD.test(f)) continue; const w = f.replace(LEAD, '').split(' ').filter(z => z !== 'го'); if (w.length === nm.length && nm.every((n, i) => n.length > 3 ? w[i].startsWith(n.slice(0, n.length > 6 ? -2 : -1)) : w[i] === n)) L.push([p, x.trim()]); } }
    return L.length === 1 ? say2(e, [{ p: L[0][0].person.n + ', ' + L[0][1] + '.', src: L[0][0].src || [] }]) : null; }
  function fact(e, k, q) { const G = typeof REG !== 'undefined' ? REG : null;
    if (k === 'site') { if (e.kind === 'person' || e.sub && e.n !== 'ІМІ') return null; if (e.n === 'ІМІ' || /^Інститут масової/.test(e.n)) return say2(e, [{ p: 'Офіційна сторінка imi.org.ua.', src: ['about'].filter(x => SRC[x]) }]);
      const M = e.kind === 'media' && typeof MEDIA !== 'undefined' && MEDIA.find(m => m[0] === e.n), u = !M && G && G.org(e.n, { url: 1 }); return M && M[1] ? say2(e, [{ p: `Сайт ${String(M[1]).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}.`, src: (cardOf(e) || {}).src || [] }]) : u ? say2(e, [{ p: `Офіційна сторінка ${u.host}.`, src: u.src }]) : null; }
    if (k === 'founder' && !e.sub && e.kind !== 'person' && G && G.foundersOf) { const c = G.foundersOf(e.n); if (c && !sentOf(e).some(x => FACT.founder(x.f) && /(заснував|заснувал|створив|створил)/.test(x.f))) return say2(e, [{ p: c.o[0], src: c.src }]); }
    if (e.sub && !(e.n === 'ІМІ' ? /^(founder|created)$/ : /^(money|often)$/).test(k) || !SENT[k]) return null; let L = sentOf(e).filter(x => SENT[k](x.f, e)); if (!L.length) return null;
    if (k === 'founder' && e.kind !== 'person') { const N = L.filter(x => /(заснував|заснувал|створив|створил|запустив|запустил|засновни|инициатива)/.test(x.f)); L = N.length ? N : L; if (/(коли|когда|when)/.test(fold(q))) L = [...L, ...sentOf(e).filter(x => FACT.created(x.f) && !L.includes(x))]; }
    if (k === 'tenure' && e.kind === 'person') L.sort((a, b) => /(очолюе|керуе|працюе)( \S+){0,6} (з|вид) /.test(b.f) - /(очолюе|керуе|працюе)( \S+){0,6} (з|вид) /.test(a.f));
    return say2(e, L.slice(0, k === 'before' ? 3 : k === 'people' ? 2 : 1 + (k === 'founder'))); }
  /* запитання власними словами: речення запису, де ці слова справді є. Слова назви цілі не рахуємо */
  function ownSay(e, q) { const nm = fold(e.n).split(/[^a-zа-я0-9]+/), W = Intent.content(q).filter(w => w.length > 3 && !nm.some(n => n.length > 3 && w.startsWith(n.slice(0, Math.max(4, n.length - 2)))) && !/^(журналист|медиа$|таки|саме|власн|звичаин|обичн|може|можн|люд|корисн|взагал)/.test(w)); if (!W.length) return null;
    const has = (f, w) => { const x = STEMS.find(([re]) => re.test(w)); return x ? new RegExp(x[1]).test(f) : f.includes(' ' + w.slice(0, Math.max(4, w.length - 3))); };
    const L = sentOf(e).map((x, i) => ({ ...x, i, n: W.filter(w => has(x.f, w)).length })).filter(x => x.n && x.n * 2 >= W.length).sort((a, b) => b.n - a.n || a.i - b.i).slice(0, 2); return L.length ? say2(e, L.sort((a, b) => a.i - b.i)) : null; }
  /* проєкт чи поняття: найближча тема його власної родини; чужі родини сюди не потрапляють */
  function famSay(e, q) { const S = THREAD.S.find(z => z.n === e.n); if (!S) return null; const W = Intent.content(q).filter(w => w.length > 3), L = rank(q + ' ' + e.n).filter(x => S.id.test(x.t.id) && !x.t.chat).slice(0, 3);
    const h = L.find(x => { const f = ' ' + fold([x.t.t, ...(x.t.q || [])].join(' ')); return W.some(w => f.includes(' ' + w.slice(0, Math.max(4, w.length - 3)))); }); return h && L[0].s > .2 ? go(h.t, slots(q)) : null; }
  /* «чим відрізняється від звичайного позову?»: речення записів поняття, яке саме про відмінність, разом із попереднім */
  function diffSay(e, q) { if (!/(видризня|видминн|отлич|differ|ризниц|разниц|не те сам)/.test(fold(q))) return null; const L = sentOf(e), i = L.findIndex(x => /(^| )(не кожен|не всяк|на видмину|видризня\S*|не плутат\S*)( |$)/.test(x.f)); return i < 0 ? null : say2(e, L.slice(Math.max(0, i - 1), i + 1)); }
  /* порівняння Барометра з минулим роком: лише однакові періоди. Немає помісячних чисел за минулий рік: кажемо про це, а неповний рік із повним не порівнюємо */
  function baroCmp() { if (typeof Facts === 'undefined') return null; const B = Facts.baro, [y, m] = B.latest(), s1 = B.yearSoFar(y), s0 = B.span(y - 1, 1, m), Y = B.year(y - 1); if (!s1 || !s1.sum) return null; const per = `січень–${B.MON[m - 1]}`;
    const p = s0 ? `За ${per} ${y} року ІМІ зафіксував ${s1.sum.t}, а за ${per} ${y - 1} року ${s0.t}.` : `За помісячними випусками за ${per} ${y} року виходить ${s1.sum.t}. Підсумку саме за ${per} ${y - 1} року в моїх джерелах немає, тож порівняти однакові періоди не можу.` + (Y ? ` За весь ${y - 1} рік було ${Y.t}, але це повний рік, і зіставляти його з неповним некоректно.` : '');
    const t = topic('baro'); return { topic: 'baro', title: t.t, len: 's', chat: 0, fixed: 1, brief: 1, blocks: [{ p, lead: 1 }], src: [...new Set([B.month(y, m).src, ...(Y ? [Y.src] : [])])], next: ['Що показав останній Барометр?'] }; }
  /* аспект для цієї цілі: «чим керує?» про людину це посада, «коли почала?» про людину це строк роботи */
  const aspOf = (e, q) => { const k = Intent.phrase(q), f = fold(q); if (e.kind !== 'person') return k === 'role' && /(^| )(директор\S*|голова|президент\S*)( |$)/.test(f) ? 'boss' : k; if (k === 'boss' && !/(^| )(хто|кто|who|whose)( |$)/.test(f)) return 'role'; if (k === 'created' && !/(рокив|лет|old|народ|рожд|born)/.test(f)) return 'tenure'; return k; };
  function bound(B, said) { const e = B.e, q = B.q || said, k = aspOf(e, q), why = B.why || (B.ref.how === 'pron' ? 'pronoun' : 'bound'), out = (a, ids) => ({ a, why, ids: ids || [e] }), person = e.kind === 'person', heads = a => [...catalog(textOf(a).trim()).filter(p => evid(p, a)).slice(0, 3), e], hard = k && HARD.test(k);
    if (person && Intent.aspects(fold(q)).some(z => z.priv) || B.ref.recall) return bound0(B, q);
    if (B.rel) { if (person) { const L = sentOf(e).filter(x => /(^| )(ими|институт\S* масов\S*)( |$)/.test(x.f)).slice(0, 2); return L.length ? out(say2(e, L)) : lack(e, 'links'); } return out(polish(go(REG.org(e.n, { rel: 1 }), slots('')), q)); }
    if (e.sub) { if (/^Барометр/.test(e.n)) { if (/(поривн|сравн|compar|ризниц|разниц)/.test(fold(q)) && /(^| )(рок\S*|рик|роци|год\S*|year)( |$)/.test(fold(q))) { const a = baroCmp(); if (a) return out(a); } if (k === 'fresh') { const a = ask0('Що показав останній Барометр?'); if (isAbout(e, a)) return out(a); } }
      if (e.n === 'ІМІ' && /^(site|founder|created)$/.test(k || '') || /^(money|often)$/.test(k || '')) { const a = fact(e, k, q); if (a) return out(a); if (k === 'money' && e.n !== 'ІМІ') { const b = e.kind === 'concept' ? null : ask0('Хто фінансує ІМІ?'); return b && !b.none ? out(b) : lack(e, k); } }
      const z0 = snapS(), x = bound0(B, q); if (!B.free && x.a && !x.a.none || x.hit) return x; const zx = snapS(); const f = k && fact(e, k, q) || diffSay(e, q) || famSay(e, q) || ownSay(e, q); if (f) return out(polish(f, q)); backS(zx); return x.a && x.a.none ? x : hard ? lack(e, k) : none2(e); }
    /* точний аспект із власних записів; людина: місце роботи й посада показані в самій картці */
    if (person && k === 'boss' && !B.ref.asp.includes('more')) { const a = ownSay(e, q); if (a) return out(a); }
    if (k && !(k === 'site' && !person && B.ref.asp.includes('links'))) { const a = k === 'boss' ? null : fact(e, k, q); if (a) return out(a, k === 'founder' && !person ? heads(a) : null); }
    if (!person && k === 'boss') { const x = bound0({ ...B, ref: { ...B.ref, asp: ['boss'], rest: [] } }, q); if (!x.a.none) return x; const a = fact(e, 'boss', q) || headRole(e); return a ? out(a, heads(a)) : lack(e, 'boss'); }
    if (!person && k === 'people') { const x = bound0({ ...B, ref: { ...B.ref, asp: ['boss'], rest: [] } }, q); return x.a.none ? lack(e, k) : x; }
    const A = B.ref.asp, own = B.ref.rest.length || B.free ? ownSay(e, q) : null; if (own && !(k === 'work' && person)) return out(own);
    if (k === 'founder' && !person && /(коли|когда|when|рок|год|year)/.test(fold(q))) { const a = fact(e, 'created', q); if (a) { a.blocks = [{ p: lackText(e, k), lead: 1 }, { p: a.blocks[0].p }]; return out(a); } }
    if (hard && !(k === 'site' && person)) return lack(e, k);
    if (person && k === 'site') { const z = snapS(), x = bound0(B, q); if (x.a && !x.a.none) return x; backS(z); return out(polish(go(cardOf(e), slots('')), q)); }
    if (person && /^(work|role)$/.test(k || '') && !A.includes('know')) { const z = snapS(), x = bound0(B, q); if (x.a && !x.a.none) return x; backS(z); const S = sentOf(e).slice(0, 1); if (S.length) { if (/кілька професійних ролей/.test(S[0].p)) S.push(...sentOf(e).filter(x => x.p !== S[0].p).slice(0, 2)); return out(say2(e, S)); } }
    const x = bound0(B, q); if (B.free && x.a && !x.a.none && !/^(work|role|people)$/.test(k || '') && !A.some(a => !/^(who|know)$/.test(a)) && Intent.content(q).some(w => w.length > 3)) return none2(e); return x; }
  // продовження про проєкт ІМІ: шукаємо відповідь лише серед тем цього проєкту. Немає, тоді чесне «немає даних» у межах теми
  const MADE = /(починал|запустил|заснувал|створил|започаткувал|зявил|зявив|видкрил|стартувал|засновано|створено|запущено|започатковано)\S*( \S+){0,4} \d{4}/;
  function subjFact(S, k) { const L = TOPICS.filter(t => S.id.test(t.id) && !t.chat);
    if (k === 'before') { const g = L.find(t => t.growth); return g ? g.id : null; }
    if (k === 'created') { const c = L.find(t => MADE.test(fold(body(t)))); return c ? c.id : null; }
    return null; }
  // «Порівняй Катерину Дячук і Марка Вигаданенка»: частина з власним ім'ям, якої немає в жодному реєстрі
  const CAP = /^[A-ZА-ЯІЇЄҐ][a-zа-яіїєґ’'ʼ-]+$/;
  function unknownNames(text) { const body0 = String(text).replace(/^\s*(порівняй(те)?|порівняти|сравни(те)?|сравнить|compare)\s+/i, '').replace(/[?!.]+\s*$/, '');
    return body0.split(/\s*,\s*|\s+(?:і|й|та|и|and|з|с|with|vs\.?|versus)\s+/i).map(p => p.trim()).filter(p => { const w = p.split(/\s+/); return w.length >= 2 && w.length <= 3 && w.every(x => CAP.test(x)) && !catalog(fold(p)).length && !textEnts(fold(p)).length; }); }
  /* ——— Предмет розмови (етап 2t.2). Три окремі питання: кого виправили (fixPlan), про яку множину питають (groupPlan), чи продовжує репліка без власного предмета
     розмову про останню ціль (contPlan). Усі три лише читають пам'ять */
  const peek = q => { const z = snapS(); PEEK++; let a = null; try { a = ask0(q); a = a && { ...a, _s: score }; } catch (e) {} finally { PEEK--; backS(z); } return a; };
  const nameW = t => fold(/[a-z]/i.test(t) && !/[а-яіїєґ]/i.test(t) ? translit(t) : t).split(' ').filter(w => w.length > 2);
  /* кого в пам'яті названо словом «Дениса», «Романюк», «фонд», «чоловіка», «форуму». drop: кого вже відкинули */
  function recall(t, drop, neg) { const s = fold(t), ws = nameW(t), L = mem.ents.filter(e => e.kind !== 'topic' && !drop.includes(e.id)).sort((a, b) => b.turn - a.turn), full = textEnts(s).filter(e => !drop.includes(e.id)), one = X => { const Y = neg && X.length > 1 ? X.filter(e => e.turn !== mem.turn) : X; return Y.length === 1 ? { e: Y[0] } : Y.length ? { many: Y } : null; };
    const o = ORD.find(([re]) => re.test(s)); if (o && bareOrd(s) || /(^| )(попередн|предыдущ|предидущ|previous)/.test(s)) return null;
    if (full.length && ws.length > 1 || full.length === 1 && (full[0].kind !== 'person' || L.some(e => e.id === full[0].id))) { const e = full[0]; return { e: L.find(z => z.id === e.id) || e }; }
    const mn = orgNamed(t); if (mn) return { e: L.find(z => z.id === mn.id || z.n === mn.n) || mn };
    const P = L.filter(e => e.kind === 'person'), sur = P.filter(knows(ws)); if (sur.length) return one(sur);
    if (ws.length === 1) { const g = P.filter(e => Intent.sameGiven(ws[0], fold(e.n).split(' ')[0])); if (g.length) return one(g); }
    const nn = Intent.noun(t), key = nn ? nn.w : ws.find(w => w.length > 3); if (!key) return null;
    const by = L.filter(e => e.kind !== 'person' && (fold(e.n) + ' ' + fold([].concat((cardOf(e) || {}).o || [])[0] || '').slice(0, 160)).split(/[^a-zа-я0-9]+/).some(x => x.length > 3 && x.slice(0, Math.max(4, x.length - 2)) === key.slice(0, Math.max(4, x.length - 2)) || key.length > 5 && x.length > key.length + 2 && x.includes(key.slice(0, -1)))); if (by.length && (!nn || nn.kind !== 'person')) return one(by.length > 1 && !neg ? by.slice(0, 1) : by);
    if (nn) { const K = L.filter(e => FITS[nn.kind].includes(e.kind) && (!nn.g || fitsG(e, [nn.g]))); if (K.length) return K.length > 1 ? { e: K.find(e => !neg || e.turn !== mem.turn) || K[0] } : { e: K[0] }; }
    return null; }
  const MN = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'];
  /* «повернемось до першої»: порядковий номер серед названих людиною */
  function nth(t) { const f = fold(t), o = ORD.find(([re]) => re.test(f)); if (!o || !bareOrd(f)) return null; const U = (mem.named || []).filter(e => !EXCL.has(e.id)); return U.length > 1 ? U[o[1] < 0 ? U.length - 1 : o[1]] || null : null; }
  /* Установа, названа через людину (етап 2t.2): «а спілка його коли створена?», «комісія, яку він очолює, чим займається?», «я про сам проєкт, не про нього» */
  const KIN = /(^| )(спилк\S*|союз\S*|union|организаци\S*|organi[sz]ation|комис\S*|commission|проект\S*|project|видан\S*|издани\S*|outlet|медиа|media|редакци\S*|newsroom|форум\S*|forum|фонд\S*|fund|агенци\S*|агентств\S*|agency|радио|канал\S*|channel|установ\S*|центр\S*|фундаци\S*|foundation)( |$)/;
  /* зв'язок із самим ІМІ (етап 2h): «яке відношення він має до ІМІ?», «який підтверджений зв'язок має … з ІМІ?». Питають не про роботу до ІМІ й не загальну картку.
     Відповідь лише з власних записів цілі; для установ пряме речення реєстру про партнерство */
  const IMIW = /(^| )(ими|imi|институт\S* масов\S*)( |$)/, RELW = /(^| )(вид?ношенн\S*|отношени\S*|стосун\S*|причетн\S*|дотичн\S*|звяз\S*|связ\S*|повязан\S*|связан\S*|related|relation\S*|connect\S*|affiliat\S*|linked)( |$)/;
  function relPlan(base, s) { if (!IMIW.test(s) || !RELW.test(s) || s.split(' ').length > 16) return null; const t2 = s.replace(/(^| )(ими|imi|институт\S* масов\S*( информац\S*)?)(?= |$)/g, ' '), G = typeof REG !== 'undefined' ? REG : null, own = textEnts(t2).filter(e => e.kind !== 'topic' && !e.sub);
    let e = own.length === 1 ? own[0] : null; if (own.length > 1) return null; if (!e) { const B = bind(base, s); e = B && B.e && B.e.kind === 'person' ? B.e : null; if (!e && !B) { const g = THREAD.PRON.f.test(s) || EN_PRON.f.test(s) ? 'f' : THREAD.PRON.m.test(s) || EN_PRON.m.test(s) ? 'm' : null, P = g && mem.ents.filter(z => z.kind === 'person' && fitsG(z, [g]) && !EXCL.has(z.id)).sort((a, b) => b.turn - a.turn); e = P && P[0] || null; } }
    if (!e || e.kind !== 'person' && !(e.kind === 'organization' && G && G.org(e.n, { rel: 1 }))) return null; return { bind: { e, ref: { how: 'demo', type: null, pr: [], asp: ['links'], rest: [] }, q: base, rel: 1 }, why: 'bound' }; }
  /* «перший із цих двох», «the second of these three»: порядок рахуємо лише серед стількох останніх цілей, скільки назвали (етап 2h) */
  const OFSET = /(^| )(из|з|зи|of|среди|серед) (цих|тих|этих|етих|тех|них|these|those|the|them) ?(двох|трох|двух|трех|обох|обоих|two|three)?(?= |$)/;
  function ordGroup(base, s) { const m = OFSET.exec(s), o = m && m[4] && ORD.find(([re]) => re.test(s)); if (!o || textEnts(s).some(e => e.kind !== 'topic')) return null; const n = /^(т|three)/.test(m[4]) ? 3 : 2, L = mem.ents.filter(e => e.kind !== 'topic' && e.turn > (mem.cut || 0) && !EXCL.has(e.id)).sort((a, b) => b.turn - a.turn).slice(0, n).sort((a, b) => (a.t0 || a.turn) - (b.t0 || b.turn)); if (L.length < n) return null;
    const e = L[o[1] < 0 ? L.length - 1 : o[1]], q = s.replace(OFSET, ' ').replace(o[0], ' ').replace(/^ ?(а|и|and|the|так)? (the )?/, ' ').replace(/ +/g, ' ').trim(); if (!e) return null; return { bind: { e, ref: { how: 'demo', type: null, pr: [], asp: [], rest: [], ...(q && Intent.ref(q) || {}) }, q: q || e.q, free: q ? 1 : 0, plain: q ? 0 : 1, why: 'ordinal' }, why: 'ordinal' }; }
  function kinPlan(base, s) { const m = KIN.exec(s); if (!m || s.split(' ').length > 12 || /(^| )(що|шо|что|what|ким|кем|чим|чем) (вона|вин|она|он|she|he|does she|does he)( |$)/.test(s) || Intent.about(base) || /[«"“]/.test(base) || /(^| )(яки\S*|яка|яке|какои|какая|каком|какую|which|what)$/.test(s.slice(0, m.index)) || textEnts(s).some(e => e.kind !== 'topic') || orgNamed(base) || /(^| )(ваш\S*|your|ими|imi|бил\S* спис\S*|мап\S*|карт\S*|яки\S* (ще|еще)|инш\S*|други\S*|other)( |$)/.test(s)) return null;
    /* «те медіа», про яке вже говорили окремо: вказівне слово сильніше за установу людини */
    if (/(^| )(те|тои|то|тим|тою|тому|того|тих|тии|ту|та|том|тем|тот|той|це|цим|цому|цого|цих|цю|ця|это|этом|этим|этот|эту|эти|ети|ето|етом|етим|етот|ету|that|this)$/.test(s.slice(0, m.index).trim()) && mem.ents.some(e => e.u && (/^(меди|видан|издан|саит|канал|радио|газет|outlet|media)/.test(m[2]) ? e.kind === 'media' : e.kind === 'organization'))) return null;
    const room = /^(а |и |ок |ok |океи |ну )*(контакт\S*|пошт\S*|почт\S*|телефон|саит|адрес\S*|email|contacts?) (редакци\S*|видан\S*|издан\S*|newsroom)$/.test(s);
    const by = room || /(^| )(иого|его|ии|ее|еи|свои\S*|his|her|their|the|яку|якии|яка|яким|которую|которая|которои|которыи|which|that|тои|сам\S*|саму|самое|там|де|где|there)( |$)/.test(s), o = nth((s.match(/(?:^| )((?:перш|друг|трет|перв|втор|останн|последн)\S*)/) || [])[1] || ''), P = o && o.kind === 'person' ? o : (T => T.length === 1 ? T[0] : null)(mem.ents.filter(e => e.turn === mem.turn && e.kind === 'person')); if (!P || !by && !o) return null;
    const L = [...placesOf(P, 'organization'), ...placesOf(P, 'media')].filter((e, i, A) => A.findIndex(z => z.id === e.id) === i && e.id !== 's:ІМІ'), w = m[2].slice(0, 5), hit = L.filter(e => (' ' + fold(e.n + ' ' + ([].concat((cardOf(e) || {}).o || [])[0] || ''))).includes(' ' + w) || fold(e.n).includes(w)), e = hit.length === 1 ? hit[0] : L.length === 1 ? L[0] : hit[0]; if (!e) return null;
    const rest = s.replace(m[0], ' ').replace(/(^| )(яку|якии|яка|которую|которая|которыи|which|that) (вин|вона|он|она|he|she) \S+(?= |$)/, ' ').replace(/(^| )(ни|нет|я|про|о|об|сам\S*|саму|не|него|нього|неи|ии|иого|его|ее|еи|а|и|ну|та|тои|the|his|her|у|в|перш\S*|перв\S*|друг\S*|втор\S*)(?= |$)/g, ' ').replace(/(^| )(ни|я|про|сам\S*|не|него|нього|неи|ии|иого|а|та|тои|her|his)(?= |$)/g, ' ').replace(/ +/g, ' ').trim();
    const q = rest || e.q || e.n; return { bind: { e, ref: { how: 'demo', type: null, pr: [], asp: [], rest: [], ...(rest && Intent.ref(rest) || {}) }, q, free: rest ? 1 : 0, plain: rest ? 0 : 1, why: 'bound' }, why: 'bound' }; }
  function fixPlan(base) { const X = Intent.fix(base); if (!X || !mem.ents.length) return null; { const e = X.back && nth(X.to); if (e) { const q = X.q || e.q || e.n; return { bind: { e, ref: { how: 'demo', type: null, pr: [], asp: [], rest: [], ...(X.q && Intent.ref(X.q) || {}) }, q, free: X.q ? 1 : 0, plain: X.q ? 0 : 1, why: 'corrected' }, why: 'bound' }; } } const no = X.not ? [...textEnts(fold(X.not)), ...(r => r && r.e ? [r.e] : r && r.many || [])(recall(X.not, [], false))].map(e => e.id) : [];
    const T = recall(X.to, no, X.neg); if (!T) return null; if (T.many) return { ...ask1('Ви маєте на увазі ' + T.many.slice(0, 4).map(ACC).join(' чи ') + '?', 'ambiguous_referent', []), set: { wait: { ids: T.many.map(e => e.id), q: '', text: '', turn: mem.turn + 1 } } };
    if (T.e.kind !== 'person' && T.e.sub && X.back && !X.q) return { text: T.e.q, why: 'corrected' };
    /* виправили предмет: ставимо те саме запитання про потрібну ціль. «Повернімося до…» питає про саму ціль */
    const q = X.q || X.neg && mem.ask && mem.ask.turn === mem.turn && mem.ask.q || null, R = q && Intent.ref(q);
    return { bind: { e: T.e, ref: R || { how: 'demo', type: null, pr: [], asp: [], rest: [] }, q: q || T.e.q || T.e.n, free: q && !R ? 1 : 0, plain: q ? 0 : 1, why: 'corrected' }, why: 'bound' }; }
  function groupPlan(base, s) { const g = Intent.group(base); if (!g) return null; const own = textEnts(s.replace(/(^| )(ими|imi)(?= |$)/g, ' ')).filter(e => e.kind === 'person' || g.op !== 'which' && !(g.pred && /(мап|спис)/.test(g.pred))); if (own.length) return null;
    const live = mem.ents.filter(e => e.kind !== 'topic' && !EXCL.has(e.id) && (!g.kind || FITS[g.kind].includes(e.kind))), U = live.filter(e => e.u), pool = (g.n && U.length < g.n ? live : U.length ? U : live).sort((a, b) => b.turn - a.turn);
    if (!pool.length) return null; const need = g.n || 2; if (pool.length < need) return ask1(pool.some(e => e.kind === 'person') ? WHO_Q : WHAT_Q, 'plural_unresolved');
    const top = pool[0], same = pool.filter(e => (e.kind === 'person') === (top.kind === 'person')), P1 = g.n ? (g.n === 2 && same.length >= 2 ? same : pool).slice(0, g.n) : (same.length >= 2 && !/(людин|человек|person|organi[sz]ation|организаци|медиа)/.test(g.pred) ? same : pool).filter(e => e.turn > mem.turn - 8).slice(0, 5);
    const L = P1.sort((a, b) => (a.t0 || a.turn) - (b.t0 || b.turn)); if (L.length < 2) return null; if (!g.n && g.op !== 'which') { const L2 = L.slice(-2); return g.op === 'diff' && !L2.every(e => e.sub) && !L2.some(e => e.kind === 'person') ? { set: L2, op: 'diff', pred: g.pred, why: 'plural' } : null; }
    if (g.op !== 'which' && L.length === 2 && L.every(e => e.kind === 'person') ) return { multi: L, soft: g.op === 'diff' ? 1 : 0, pairQ: 'Порівняй ' + L.map(e => e.n).join(' і '), why: 'plural' };
    return { set: L, op: g.op, pred: g.pred, why: 'plural' }; }
  const roleOf = e => { const c = cardOf(e) || {}; return c.person && c.person.r || ''; };
  const gist = e => { const r = roleOf(e); if (e.kind === 'person' && r) return `${e.n}, ${r}.`; const c = cardOf(e) || {}, f = [].concat([].concat(c.o || [])[0] || '')[0] || ''; return String(f).split(/(?<=[.!?])\s+(?=[«А-ЯІЇЄҐA-Z])/).slice(0, 2).join(' '); };
  function holds(e, pred) { const c = cardOf(e) || {}, G = typeof REG !== 'undefined' ? REG : null, t = ' ' + fold([roleOf(e), [].concat([].concat(c.o || [])[0] || '')[0], ...(G && e.kind === 'person' ? G.placesOf(e.n) : [])].join(' ')).replace(/[^a-zа-я0-9 ]+/g, ' ') + ' ', p = ' ' + pred + ' ', nn = Intent.noun(pred.split(' ').pop() || '');
    if (nn && Intent.content(pred).filter(w => w.length > 3 && !new RegExp('^(людин|человек|person|организац|organi|медиа)').test(w)).length === 0) return FITS[nn.kind].includes(e.kind);
    const imi = / (ими|imi|институт\S* масов\S*) /.test(p), org = imi ? null : textEnts(fold(pred)).find(x => x.kind === 'organization') || null; let known = false, ok = true;
    if (imi) { known = true; ok = ok && / (ими|институт\S* масов\S*) /.test(t); } if (org) { known = true; ok = ok && fold(org.n).split(/[^a-zа-я0-9]+/).filter(w => w.length > 3).slice(0, 1).every(w => t.includes(' ' + w.slice(0, Math.max(4, w.length - 2)))); }
    if (/ (керу\S*|керив\S*|очолю\S*|директор\S*|голов\S*|руковод\S*|возглавл\S*|runs|leads|heads|head|boss|director) /.test(p)) { known = true; ok = ok && / (директор(ка)?|голова|кериву\S*|керивни\S*|очолюе|керуе) /.test(t); }
    const W = Intent.content(pred).filter(w => w.length > 3 && !/^(институт|масов|информаци)/.test(w) && !(org && fold(org.n).includes(w.slice(0, 4)))); if (W.length) { if (inCard(e, W)) { known = true; } else if (known) ok = ok && false; else return null; }
    return known ? ok : null; }
  const firstOf = a => a && !a.none && !a.clarify ? [].concat(((a.blocks || []).find(b => b.lead) || {}).p || '')[0] : ''; /* картка, яку складає код (Медіабази), готового речення не має: беремо головну думку її відповіді */
  function setAnswer(D) { const L = D.set, src = X => [...new Set(X.flatMap(e => (cardOf(e) || {}).src || []))].slice(0, 6), names = L.map(e => e.kind === 'person' ? e.n : '«' + e.n + '»');
    const base = { topic: 'asp-multi', keep: 'topic', title: '', len: 'm', chat: 0, fixed: 1, next: [] };
    /* аспект кожної цілі окремо: «хто керує обома?», «яка з них давніша?» (рік заснування кожної; висновку не робимо, якщо дата відома не про всі) */
    { const f = fold(D.said || ''), k = /(^| )(давнии|давниша|давнише|давниший|давнии|старш\S*|старее|older|oldest|молодш\S*|младше|newer|ранише|раньше|перш\S* (зяви|засн|створ)\S*)( |$)/.test(f) || /(^| )(коли|когда|when|якого року|рик|год)( |$)/.test(f) && Intent.phrase(D.said) === 'created' ? 'created' : /^(boss|founder|site|created)$/.test(Intent.phrase(D.said || '') || '') ? Intent.phrase(D.said) : null;
      /* «обидва є на Мапі?», «яке з них у Білому списку?»: окрема перевірка для кожного медіа */
      const reg = /(^| )(мап|карт)\S*( |$)/.test(f) ? 'на Мапі' : /бил\S* спис|white list/.test(f) ? 'у Білому списку' : '';
      if (reg && L.every(e => e.kind === 'media')) { const Z = L.map(e => ({ e, a: peek(`Чи є «${e.n}» ${reg}?`) })); for (const z of Z) if (!z.a || z.a.none || z.a.clarify || !/^(reg-|wl-who)/.test(z.a.topic || '')) z.a = null; if (Z.some(z => z.a)) return { a: { ...base, blocks: Z.flatMap((z, i) => [{ h: z.e.n }, { p: z.a ? [].concat((z.a.blocks.find(b => b.p) || {}).p || '')[0] : lackText(z.e, reg === 'на Мапі' ? 'map' : 'wl'), lead: i ? 0 : 1 }]), src: [...new Set(Z.flatMap(z => z.a && z.a.src || []))].slice(0, 6) }, ids: L, ev: L.map(e => e.id), why: 'plural' }; }
      if (k && L.every(e => e.kind !== 'person')) { const Z = L.map(e => { const z0 = snapS(), z = bound0({ e, ref: { how: 'pron', type: null, pr: [], asp: [k === 'founder' ? 'founder' : k], rest: [] } }, D.said || ''); backS(z0); const ok = z && z.a && !z.a.none && !z.a.clarify, pz = ok && k === 'boss' ? (z.ids || []).find(x => x.kind === 'person') : null, t0 = ok ? [].concat(((z.a.blocks || []).filter(b => b.p)[0] || {}).p || '')[0] : '', t = t0 && pz && !fold(t0).includes(fold(pz.n).split(' ').pop().slice(0, -1)) ? pz.n + '. ' + t0 : t0; return { e, ok: !!t, t, src: ok ? z.a.src || [] : [], ids: ok ? z.ids || [] : [] }; });
        if (Z.some(z => z.ok)) return { a: { ...base, blocks: Z.flatMap((z, i) => [{ h: z.e.n }, { p: z.ok ? z.t : lackText(z.e, k), lead: i ? 0 : 1 }]), src: [...new Set(Z.flatMap(z => z.src))].slice(0, 6) }, ids: [...L, ...Z.flatMap(z => z.ids).filter(x => !L.some(e => e.id === x.id))], ev: Z.filter(z => z.ok).map(z => z.e.id), why: 'plural' }; } }
    if (D.op === 'which') { const H = L.map(e => [e, holds(e, D.pred)]), M = H.filter(([, h]) => h).map(([e]) => e);
      if (!M.length) return { a: { ...base, topic: 'asp-none', len: 's', none: 1, brief: 1, blocks: [{ p: `У доступних мені джерелах не знайшов підтвердженої інформації про це щодо ${L.map(GENN).join(', ')}.`, lead: 1 }], src: [] }, ids: L, why: 'aspect_no_info' };
      return { a: { ...base, blocks: M.map((e, i) => ({ p: gist(e), lead: i ? 0 : 1 })), src: src(M) }, ids: M, ev: M.map(e => e.id), why: 'plural' }; }
    return { a: { ...base, blocks: L.flatMap((e, i) => [{ h: e.n }, { p: gist(e) || firstOf(peek(e.q || 'Що таке ' + e.n + '?')) || lackText(e, ''), lead: i ? 0 : 1 }]), src: src(L) }, ids: L, ev: L.map(e => e.id), why: 'plural' }; }
  /* остання ціль розмови: одна сутність попередньої змістової відповіді. Подяка її не змінює (note), новіша тема без сутності чи невідома ціль закриває */
  function focusEnt(asp) { const T = [...mem.ents].filter(e => e.turn === mem.turn && !EXCL.has(e.id)); if (!T.length || mem.unk && mem.unk.turn >= mem.turn) return null; const E = T.filter(e => e.kind !== 'topic'); if (!E.length) return null; if (E.length === 1) return E[0];
    const P = E.filter(e => e.kind === 'person'), O = E.filter(e => e.kind !== 'person'), pers = /^(work|role|tenure|before)$/.test(asp || ''); return P.length === 1 && O.length && pers ? P[0] : O.length === 1 ? O[0] : null; }
  const SELFISH = /(^| )(я|мене|меня|мени|мне|мною|нас|нам|ми|мы|мою|моя|мои|мого|нашу|наша|наш|i|me|my|we|us|our|шукаю|хочу|планую|пишу|ищу|хочеться|подав|подала|маю|працюю|работаю|looking for)( |$)/, POLITE = /(^| )(скажи|скажить|розкажи|розкажить|расскажи|расскажите|пидкажи|подскажи|покажи|дай|поясни|нагадай|tell|show|give) (мени|мне|нам|me|us)(?= |$)|(^| )(я|i) (питаю|хочу знати|хочу узнати|хочу узнат|спрашиваю|want to know|wonder)(?= |$)|(^| )(цикавит|интересует) (мене|меня)(?= |$)|(^| )(мене|меня) (цикавит|интересует)(?= |$)/g;
  /* «а Настя де працює?»: лише ім'я людини, про яку вже говорили. Кілька з таким іменем: перепитуємо */
  function givenPlan(base, s) { if (textEnts(s).length || !mem.ents.length) return null; const ws = s.split(' ').filter(Boolean), raw = base.split(/\s+/).map(w => w.replace(/[^A-Za-zА-Яа-яІЇЄҐіїєґ’'-]/g, '')).filter(Boolean); if (ws.length > 10) return null;
    const cap = i => raw.length === ws.length ? /^[A-ZА-ЯІЇЄҐ]/.test(raw[i]) : null, P = mem.ents.filter(e => e.kind === 'person'), tr = w => /[a-z]/.test(w) ? fold(translit(w)) : w;
    for (let i = 0; i < ws.length; i++) { const w = tr(ws[i]); const fn = P.some(e => { const n = fold(e.n).split(' ')[0]; return n.length > 3 && w.length > 3 && w.slice(0, Math.max(4, n.length - 1)) === n.slice(0, Math.max(4, n.length - 1)); }); if (Intent.given(w) < 0 && !fn || cap(i) === false && raw.some(z => /^[A-ZА-ЯІЇЄҐ]/.test(z)) || cap(i) && (i && cap(i - 1) && i > 1 || i < ws.length - 1 && cap(i + 1))) continue; const L = P.filter(e => Intent.sameGiven(w, fold(e.n).split(' ')[0])); if (!L.length) continue;
      if (L.length > 1) return { ...ask1('Ви маєте на увазі ' + L.slice(0, 4).map(ACC).join(' чи ') + '?', 'ambiguous_referent', []), set: { wait: { ids: L.map(e => e.id), q: strip(base), text: base, turn: mem.turn + 1 } } };
      const rest = raw.length === ws.length ? raw.filter((_, j) => j !== i).join(' ') + (/\?/.test(base) ? '?' : '') : base; return { bind: { e: L[0], ref: { how: 'demo', type: null, pr: [], asp: [], rest: [], ...(Intent.ref(rest) || {}) }, free: 1, plain: ws.length <= 2 || /^((а|и|ну) )?(що|шо|что|what) (з|с|with|about) \S+$/.test(s) ? 1 : 0, why: 'bound' }, why: 'bound' }; }
    return null; }
  /* «А первую?» після «Кто возглавляет вторую?»: те саме запитання про іншу за порядком ціль того ж роду */
  function ordAgain(base, s) { const A = mem.ask, o = ORD.find(([re]) => re.test(s)); if (!o || !A || A.turn !== mem.turn || !A.e || s.split(' ').filter(w => !/^(а|и|ну|та|and|про|о|об|about|the|one)$/.test(w)).length > 1) return null;
    const e0 = mem.ents.find(e => e.id === A.e); if (!e0) return null; const same = mem.ents.filter(e => e.u && (e.kind === 'person') === (e0.kind === 'person') && e.kind !== 'topic').sort((a, b) => a.t0 - b.t0); if (same.length < 2) return null; const e = same[o[1] < 0 ? same.length - 1 : o[1]];
    return e && e.id !== e0.id ? { bind: { e, ref: Intent.ref(A.q) || { how: 'demo', type: null, pr: [], asp: [], rest: [] }, q: A.q, free: 1, why: 'ordinal' }, why: 'bound' } : null; }
  /* Репліка називає одну ціль каталогу (етап 2t.2): «а zmina», «and NV?», «babel, same question», «репортери без кордонів таким займаються?». Без власного запитання
     переносимо аспект попереднього («Хто очолює ЦЕДЕМ?» → «а ZMINA?»); з власним відповідаємо про названу ціль, якщо звичайний пошук її не бачить */
  /* «а цього року?», «за червень?», «а раніше?» після тематичної картки: час змінився, тема та сама. Якщо даних за цей час немає, так і кажемо */
  /* «нсжу і детектор медіа що це»: кілька названих цілей і загальне запитання. Коротко про кожну */
  const SAME = /(одно и то же|одне и те саме|одне и те ж|те саме|тот же самии|same thing|the same)/;
  function bothPlan(base, s) { if (!/( и | та | чи | или | або | and | or )/.test(' ' + s + ' ') && !base.includes(',') || /\(/.test(base)) return null; if (!SAME.test(s) && !/(^| )(що|шо|что|хто|кто) (це|ето|таке|такое|так\S*)( |$)|(^| )(чим|чем) (заим|заним)|^(розкаж|расскаж|tell me about|what are|who are)/.test(s) || CMP.test(s) || s.split(' ').length > 14) return null; const L = textEnts(s).filter(e => e.kind !== 'topic' && !EXCL.has(e.id)); if (L.length < 2 || L.length > 4 || L.every(e => e.kind === 'person')) return null; const at = e => { const n = typeof REG !== 'undefined' && REG.orgNames ? REG.orgNames(e.n) : [e.n], P = n.flatMap(x => fold(x).split(/[^a-zа-я0-9]+/)).filter(w => w.length > 2).map(w => s.search(new RegExp('(^| )' + w.slice(0, Math.max(3, w.length - 2))))).filter(i => i >= 0); return P.length ? Math.min(...P) : 999; }; L.sort((a, b) => at(a) - at(b));
    if (L.some((e, i) => L.some((z, j) => i !== j && fold(z.n).includes(fold(e.n))))) return null; if (SAME.test(s) && L.every(e => /^s:/.test(e.id))) return null; /* «Мапа і Білий список одне й те саме?»: є окрема картка про відмінність */ return { set: L, op: SAME.test(s) ? 'diff' : 'tell', pred: '', why: 'multi_entity' }; }
  /* Права журналіста: уточнення всередині теми ведуть до сусідньої картки тієї ж бази, а не до випадкової («а якщо відмовлять» після акредитації це не Мапа) */
  /* жива ситуація трьома мовами → канонічне запитання, яке база знає (Intent.situation); назва міста додає Медіабазу чи представника */
  const EN_CITY = { zhytomyr: 'Житомир', chernihiv: 'Чернігів', sumy: 'Суми', kharkiv: 'Харків', kharkov: 'Харків', poltava: 'Полтава', kropyvnytskyi: 'Кропивницький', dnipro: 'Дніпро', zaporizhzhia: 'Запоріжжя', zaporizhia: 'Запоріжжя', mykolaiv: 'Миколаїв', odesa: 'Одеса', odessa: 'Одеса', kherson: 'Херсон', chernivtsi: 'Чернівці', sloviansk: 'Слов’янськ', cherkasy: 'Черкаси', khmelnytskyi: 'Хмельницький', ternopil: 'Тернопіль', lviv: 'Львів', lutsk: 'Луцьк', rivne: 'Рівне', vinnytsia: 'Вінниця', uzhhorod: 'Ужгород', kyiv: 'Київ', kiev: 'Київ' };
  function situPlan(base, s) { { const S0 = Intent.situation(base, lastAns && lastAns.topic || ''); if (S0 && S0.id === 'slapp-do') return { text: S0.q, why: 'situation', fin: 1 }; }
    /* координатор Медіабази в названому місті, зокрема «а в Харкові?» після запитання про іншу Медіабазу */
    { const mb = /(^| )(медиабаз\S*|mediabas\S*|media ?base)( |$)/, co = /(^| )(хто|кто|who|координ\S*|coordinat\S*|керуе|руководит)( |$)/, p = fold(lastQ || ''), en = Object.keys(EN_CITY).find(c => (' ' + s + ' ').includes(' ' + c + ' ')), x1 = slots(en ? EN_CITY[en] : base), here = mb.test(s) && en, more = !mb.test(s) && s.split(' ').length <= 5 && mb.test(p) && co.test(p) && !/(^| )(представ\S*|represent\S*|мап\S*|скилки|сколко)( |$)/.test(s);
      if (x1.region && (here && co.test(s) || more)) { const city = en ? EN_CITY[en] : REGCITY[x1.region[0].slice(0, 5)]; if (city) return { text: 'Хто координує Медіабазу ' + city + '?', why: 'situation', fin: 1 }; } }
    /* «детектор медиа есть в белом списке?»: організація каталогу й запитання про список */
    if (/(^| )(бил\S*|бел\S*|white) ?(спис\S*|list)( |$)/.test(s) && /(^| )(е|ест|чи|is|входит\S*|вхо\S*|нема|немае|нет)( |$)/.test(s) && !/(^| )(мап\S*|карт\S*|map)( |$)/.test(s)) { const E1 = textEnts(s).filter(e => /^org/.test(e.kind) && e.id !== 's:ІМІ'); if (E1.length === 1) return { text: 'Чи є ' + E1[0].n + ' у Білому списку?', why: 'situation', fin: 1 }; } if (politeOnly(s) && THX.test(s) && s.split(' ').length > 1 || thanksOnly(base) || lastAns && PRAISE.test(s) && s.split(' ').length <= 6 && !/\?/.test(base) && !/(^| )(а|хто|кто|що|шо|что|як|как|how|what)( |$)/.test(s.replace(/^(а|о|ну) /, ''))) return { text: 'дякую', why: 'situation', fin: 1 }; /* «жартую)) мені треба…»: жарт минув, далі справжнє запитання */
    const jk = /^\s*(?:(?:та|ну|да|ой|ok|ок)\s+)?(?:жартую|жартую я|шучу|шутка|це жарт|just kidding|kidding|jk|lol|ахах\S*|хаха\S*)[\s).,!:;…-]+(\S+\s+\S+\s+.+)$/i.exec(base); if (jk) { const p = situPlan(jk[1], fold(jk[1])); return p || { text: jk[1], why: 'situation', fin: 1 }; }
    /* «X vs Y, what's the difference», «чим відрізняються X і Y»: пара названа в самій репліці */
    if (/ (vs|versus|difference|differ|ризниц\S*|видризня\S*|разниц\S*|отлича\S*|проти) /.test(' ' + s + ' ')) { const E2 = textEnts(s).filter(e => e.kind !== 'topic' && e.id !== 's:ІМІ'); if (E2.length === 2 && !E2.some(e => e.kind === 'person' || String(e.id).startsWith('s:'))) return { set: E2, op: 'diff', why: 'plural' };
      if (/ (спис\S*|white ?list|list) /.test(' ' + s + ' ') && / (мап\S*|карт\S*|map) /.test(' ' + s + ' ')) return { text: 'Чим Мапа відрізняється від Білого списку?', why: 'situation', fin: 1 }; }
    /* «а директор хто тоді?» після людини з іншою посадою: керівник її установи */
    { const m = /^(а |и |ну )*((хто|кто|who)( там| тоди| тогда| е| is)* (the )?(директор\S*|керивни\S*|голов\S*|главн\S*|director|head|boss)|(директор\S*|керивни\S*|голов\S*|главн\S*) (там |тоди |тогда )*(хто|кто))( там| тоди| тогда| then| there)*$/.exec(s), P = m && mem.ents.filter(e => e.turn === mem.turn && e.kind === 'person'), L = P && P.length === 1 && !mem.ents.some(e => e.turn === mem.turn && !/^(person|topic)$/.test(e.kind) && e.u) ? placesOf(P[0], 'organization').filter(e => e.id !== 's:ІМІ') : []; if (L.length === 1) return { text: 'Хто керує ' + L[0].n + '?', why: 'situation', fin: 1 }; } const T = lastAns && !lastAns.none && lastAns.topic || '', f = ' ' + s + ' ', n = s.split(' ').length, city = Object.keys(EN_CITY).find(c => f.includes(' ' + c + ' ')), x = slots(city ? EN_CITY[city] : base), reg = x.region && x.region[0], S = Intent.situation(base, T), R = typeof RIGHTS_FIND !== 'undefined' && RIGHTS_FIND(s); /* маршрутизатор прав уже впізнав тему: не переписуємо запитання */
    if (S && topic(S.id) && !(S.id === 'ppl-zel' && (n > 10 || textEnts(s).some(e => e.kind === 'person'))) && (!R || S.id === 'rt-accr' && R === 'rt-status' || R === S.id && S.id === 'rt-sources' || S.id === 'rt-closed' && R !== 'rt-closed' && /rt-attack/.test(R) || /^(rt-terms|rt-closed|captive|rt-military)$/.test(S.id) && T)) return { text: S.q, why: 'situation', fin: 1 };
    if (textEnts(s).some(e => e.kind === 'person') || / (координ\S*|coordinat\S*|хаб\S*|visit\S*|role) /.test(f) || / (хто|кто|who) /.test(f) && / (медиабаз\S*|mediabaz\S*) /.test(f)) return null;
    if (/ (mediabaza|mediabase|media base|media hubs?|медиабаз\S*) /.test(f) && (city || /(mediabaza|mediabase|media (base|hub))/.test(f)) || T === 'base' && n <= 9 && (city || x.base) && !/(хто|кто|who)/.test(f)) return { text: city || x.base ? 'Медіабаза ' + (city ? EN_CITY[city] : x.base[0]) : 'Що таке Медіабаза?', why: 'situation', fin: 1 };
    if (reg && (/ (представля\S*|представни\S*|представител\S*|регионалн\S*|кореспондент\S*|корреспондент\S*|representat\S*|represents?|coordinator) /.test(f) && / (ими|imi|вас|ваш\S*|вы|ви|you|your|институт\S*) /.test(f) && / (хто|кто|who|шукаю|ищу|looking|потрибен|нужен|need|де|где|контакт\S*|е|есть|регионалн\S*) /.test(f) || repTopic(T) && n <= 5 && !/(мап|медиабаз|скилки|сколко|сми|медиа|зми)/.test(f))) return { text: 'Хто представляє ІМІ у регіоні ' + reg + '?', why: 'situation', fin: 1 };
    return null; }
  /* медіа з каталогу, названі без лапок; лише коли інакше предмет не впізнано */
  /* «ну тобто ви від держави?»: про сам ІМІ, а не про Мапу */
  const STATEQ = /(^| )(ви|ви|вас|you|ими|imi|у вас|ви ж|ви ж)( \S+){0,4} (држав\S*|держав\S*|государ\S*|влад\S*|власт\S*|уряд\S*|правителств\S*|government|state (body|agency|owned|funded)|gov)( |$)/;
  const MONEYQ = /(^| )(гроши|кошти|денги|денги|финансуван\S*|финансирован\S*|money|funding)( \S+){0,3} (звидки|откуда|where|from)( |$)|(^| )(звидки|откуда|where)( \S+){0,4} (гроши|кошти|денги|денги|финансуван\S*|money|funding)( |$)/;
  const REGCITY = { Харкі: 'Харків', Одесь: 'Одеса', Львів: 'Львів', Сумсь: 'Суми', Дніпр: 'Дніпро', Запор: 'Запоріжжя', Черні: 'Чернігів', Полта: 'Полтава', 'Івано': 'Івано-Франківськ', Терно: 'Тернопіль', Херсо: 'Херсон', Микол: 'Миколаїв', Київс: 'Київ' };
  const BOSSQ = /(^| )(хто|кто|who|whos)( \S+){0,4} (головн\S*|главн\S*|старш\S*|керивни\S*|началник\S*|директор\S*|in charge|boss|head|director|runs|leads)( |$)/;
  function barePlan(base, s) { if (BOSSQ.test(s) && s.split(' ').length <= 10 && /(^| )((у|в) вас|ваш\S*|вами|вас|your|you)( |$)/.test(s) && !/(^| )(мап\S*|спис\S*|юрист\S*|редактор\S*|бухгалтер\S*|медиабаз\S*|мониторинг\S*|видил\S*|отдел\S*)( |$)/.test(s)) return { text: 'Хто керує ІМІ?', why: 'situation', fin: 1 }; if (MONEYQ.test(s) && s.split(' ').length <= 9 && (/^(about|cont|projects|imi-|ppl-ngo|reg-fund|reg-p:|ppl-|base)/.test(lastAns && lastAns.topic || '') || / (вас|ими|imi|you|ви|вы) /.test(' ' + s + ' '))) return { text: 'Хто фінансує ІМІ?', why: 'situation', fin: 1 }; if (STATEQ.test(' ' + s + ' ') && s.split(' ').length <= 10 && !/(^| )(мап\S*|спис\S*|захищ\S*|защищ\S*|критику\S*|працю\S*|работ\S*)( |$)/.test(s)) return { text: 'Чи ІМІ державна організація?', why: 'situation', fin: 1 }; if (typeof REG === 'undefined' || !REG.bare || s.split(' ').length > 25) return null; const T = lastAns && lastAns.topic || '', say = ' ' + s + ' ';
    const def = /^(а |и |ну )?\S+( \S+)? (це|цe|ето|is) (що|шо|что|хто|медиа|саит|видання|издание|сми|what)( таке| такое)?$|^(а |и |ну )?(що|шо|что) (таке|такое|за) \S+( \S+)?$/.test(s), cue = def || / (медиа|сми|зми|саит\S*|видан\S*|издан\S*|радио|газет\S*|портал\S*|редакци\S*|мап\S*|спис\S*|довир\S*|довер\S*|media|outlet|newspaper|website|map|trust|reliable) /.test(say) || (/^(reg-(map|wl|o)|map-|wl-|med-)/.test(T) || mem.ents.some(e => e.turn >= mem.turn - 1 && /media/.test(e.kind + e.id))) && s.split(' ').length <= 6;
    if (textEnts(s).some(e => e.kind !== 'topic') || orgNamed(base) || REG.mediaIn(s, base).length) return null; const B = REG.bare(base, cue); if (!B) return null; const p = def ? null : peek(base); if (p && !p.none && !p.clarify && (/^(med-|org-|reg-)/.test(p.topic || ''))) return null;
    const wl1 = !def && /^(а |и |ну |and )?\S+( \S+)?( е| ест| is| there| тоже| теж)?$/.test(s) && (/^(reg-wl|wl-)/.test(T) ? 'Чи є «' + B.n + '» у Білому списку?' : /^(reg-map|map-)/.test(T) ? 'Чи є «' + B.n + '» на Мапі рекомендованих медіа?' : ''); if (wl1) return { text: wl1, why: 'named_media', fin: 1 }; /* «а Еспресо?» після відповіді про список: те саме запитання про іншу назву */
    return { text: def ? 'Що таке «' + B.n + '»?' : B.text, why: 'named_media', fin: 1 }; }
  const THX = /(^| )(cheers|дякую|спасибо|спасиби|дяки|thanks|thank you|thx|danke|merci)( |$)/;
  const repTopic = T => { const t = T && topic(T); return !!t && /^ppl-/.test(t.id) && /представля\S* ІМІ|ІМІ представля|представниц|представник/.test(JSON.stringify([t.o, t.m])); };
  function rightsPlan(base, s) { const T = lastAns && lastAns.topic || ''; if (!/^(rt-|police$)/.test(T) || s.split(' ').length > 7 || Intent.about(base) || textEnts(s).some(e => !e.sub && e.kind !== 'topic') || /(^| )(ими|imi|мап\S*|спис\S*|барометр\S*)( |$)/.test(s)) return null; const go1 = id => ({ text: { 'rt-accr-no': 'Що робити, якщо відмовили в акредитації?', 'rt-terms': 'Який строк відповіді на запит?', 'rt-refuse': 'Відмовили у відповіді на запит', 'rt-police-no': 'Поліція не приймає заяву' }[id], why: 'context', fin: 1 });
    const refu = /(^| )(видмов\S*|отказ\S*|откаж\S*|не (дадут|дают|дали|дад\S*|прии\S*|прим\S*|видпов\S*|ответ\S*)|refus\S*|den(y|ied)|reject\S*)( |$)/.test(s), time = /(^| )(чекат\S*|ждат\S*|строк\S*|срок\S*|(скилки|сколко)( \S+){0,3} (час\S*|врем\S*|дни\S*|днеи|тижн\S*)|тижд\S*|тижн\S*|недел\S*|днив|днеи|how long|weeks?|days?|deadline)( |$)/.test(s), compl = /(^| )(скарж\S*|скарг\S*|оскарж\S*|поскарж\S*|жалов\S*|жалоб\S*|пожалов\S*|обжал\S*|complain\S*|appeal)( |$)/.test(s);
    if (/^rt-accr/.test(T) && refu) return go1('rt-accr-no'); if (/^rt-(request|terms|refuse)$/.test(T)) { if (time) return go1('rt-terms'); if (refu || compl) return go1('rt-refuse'); } if (T === 'police' && refu) return go1('rt-police-no'); return null; }
  /* «чому?» про місце в Білому списку: за якими критеріями туди потрапляють */
  /* «ця пані», «цей чоловік», коли в розмові жодної людини не названо: перепитуємо, а не відповідаємо про ІМІ */
  const whoPlan = (base, s) => /(^| )(ця|цеи|циеи|ции|цю|цого|та|тои|тои|ета|етот|ета|етои|етого|this|that) (пани|пан|пана|жинк\S*|чоловик\S*|людин\S*|дивчин\S*|хлоп\S*|женщин\S*|мужчин\S*|человек\S*|lady|woman|man|guy|person)( |$)/.test(s) && s.split(' ').length <= 9 && !mem.ents.some(e => e.kind === 'person') && !textEnts(s).length && liveTalk() ? ask1(WHO_Q, 'pronoun_unresolved') : null;
  const whyPlan = (base, s) => /^(а |и |ну )?(чому|почему|why|за що|за что|на якии пидстави)( (вони|воно|вин|так|они|он|так|це|it|is it))?$/.test(s) && /^(reg-wl|wl-who)/.test(lastAns && lastAns.topic || '') ? { text: 'Як ІМІ відбирає медіа до Білого списку?', why: 'context', fin: 1, keepE: 1 } : null;
  function timePlan(base, s) { const top = [...mem.ents].sort((a, b) => b.turn - a.turn)[0]; if (!top || top.kind !== 'topic' || top.turn !== mem.turn || !lastAns || lastAns.none || lastAns.chat) return null; const x = slots(base);
    if (!/^(а |и |and )?(за |у |в |in |for )?((ц|т|мин)\S* (рок|мисяц)\S*|(етом|етом|етот|етот|прошл\S*) (год|месяц)\S*|this (year|month)|last (year|month)|\S+ \d{4}|\d{4}|торик|согодни)( рок\S*| год\S*)?$/.test(s) || !(x.years.length || x.month || /(рок|год|мисяц|месяц|year|month|торик)/.test(s))) return null;
    const t = topic(top.top || top.id.replace(/^topic:/, '')); if (!t) return null; const q = (lastQ || t.t).replace(/[?!.]+$/, '') + ', ' + base.replace(/^(а|и|і|and)\s+/i, ''), a = peek(q); return a && !a.none && !a.chat && !a.clarify && a.topic === t.id ? { text: q, why: 'context' } : { bind: { e: top, ref: { how: 'free', type: null, pr: [], asp: [], rest: [] }, free: 1 }, why: 'bound' }; }
  /* Наскрізна межа (рев'ю 6449951327): коротка репліка без власного предмета, на яку звичайний пошук відповіді не має, а розмова має ціль. Тоді це запитання
     про ціль: відповідь із її записів або чесне «не знайшов» саме про неї, а не балачка й не чужа тема */
  /* те саме запитання разом із назвою цілі: «як туди записатись» → «… Медіабаза». Відповідь беремо, лише коли вона справді про ту саму ціль і не є її загальною карткою */
  function withName(base, e) { const s = fold(base); if (s.split(' ').length > 9) return null; const t = e.kind === 'topic' ? topic(e.top || e.id.replace(/^topic:/, '')) : null, n = t ? t.t : e.n, q = base.replace(/[?!.]+$/, '').replace(/(^|\s)(туди|туда|там|воно|вони|його|її|их|їх|їм|им|there|it|they|them)(?=\s|$)/gi, ' ').replace(/^\s*(а|и|і|ну|та|and)\s+/i, '').replace(/\s+/g, ' ').trim() + ' ' + (t ? n.toLowerCase() : n), a = peek(q); if (!a || a.none || a.chat || a.clarify) return null;
    if (t) { if (a.topic === t.id || a.topic.split('-')[0] !== t.id.split('-')[0]) return null; const x = topic(a.topic), W = Intent.content(base).filter(w => w.length > 3), h = x ? ' ' + fold([x.t, ...(x.q || [])].join(' ')) : ''; if (!W.length || !W.every(w => h.includes(' ' + w.slice(0, Math.max(4, w.length - 2))))) return null; }
    else if (!isAbout(e, a) || !e.sub || a.topic === e.top && textOf(a) === textOf(peek(e.q || e.n) || {})) return null;
    return { text: q, why: 'context' }; }
  function lastPlan(base, s) { const w = s.split(' ').filter(Boolean); if (!w.length || w.length > 9 || Intent.about(base) || textEnts(s).some(e => e.kind !== 'topic') || /[«"“]/.test(base) || unknownNames(base).length || orgNamed(base) || Intent.toBot(s) || politeOnly(s) || talkOwn(s) || SELFISH.test(s.replace(POLITE, ' '))) return null;
    if (/(^| )(ими|imi)( |$)/.test(s) || slots(base).region || !(/\?\s*$/.test(base) || /(^| )(хто|кто|що|шо|что|де|где|як|как|коли|когда|куди|куда|чому|почему|навищо|зачем|скилки|сколко|яки\S*|яка|яке|какои|какая|какие|чи|звидки|откуда|давно|who|what|where|when|how|why|which)( |$)/.test(s))) return null;
    if (s.split(' ').some(z => Intent.given(z) >= 0) || lastAns && lastAns.topic === 'clarify') return null; /* названо ім'я: це не про поточну ціль */
    const cur1 = t => mem.ents.filter(e => e.turn === t && !EXCL.has(e.id)), T = [mem.turn, mem.turn - 1].map(cur1).find(L => L.length) || []; if (!T.length || mem.unk && mem.unk.turn >= mem.turn - 1) return null;
    const E = T.filter(e => e.kind !== 'topic'), k = Intent.phrase(base), P = E.filter(e => e.kind === 'person'), O = E.filter(e => e.kind !== 'person'), R = Intent.ref(base), plural = R && R.pr && R.pr.includes('p');
    const e = !E.length ? T.length === 1 ? T[0] : null : E.length === 1 ? E[0] : P.length === 1 && /^(work|role|tenure|before)$/.test(k || '') ? P[0] : O.length === 1 ? O[0] : null; if (!e || plural && e.kind === 'person') return null;
    const a = peek(base); if (a && a.grave || a && !a.none && !(a.chat && !chatOwn(a, base))) return null; const wn = withName(base, e); if (wn) return wn;
    return { bind: { e, ref: R || { how: 'free', type: null, pr: [], asp: [], rest: Intent.content(base).filter(w => w.length > 3) }, free: 1 }, why: 'bound' }; }
  /* місяць без слова «порушень», коли щойно говорили про Барометр: «а за червень 2026 що там», «порівняй з травнем» */
  /* порівняння проєктів із записів factbase.js: кожен названий атрибут для кожної сутності. Чого в базі немає, кажемо прямо. Загальне «чим відрізняються Мапа і Білий список» має власну картку */
  const CMPX = /(^| )(кращ\S*|лучше|better|гирш\S*|хуже|worse|сувориш\S*|строже|stricter|бильше|болше|more|частише|чаще|старш\S*|older|ниж|than)( |$)/;
  const factText = r => { if (!r) return null; if (r.t) return { p: r.t, src: [].concat(r.src) }; if (r.ask) { const a = peek(r.ask); return a && !a.none && !a.clarify ? { p: firstOf(a), src: (a.src || []).slice(0, 1) } : null; } const t = topic(r.ref[0]), v = t && [].concat(t[r.ref[1]] || []).flat()[r.ref[2]]; return v ? { p: v.split(/(?<=[.!?])\s+/).slice(0, r.ref[3] || 1).join(' '), src: [].concat(t.src || []).slice(0, 1) } : null; };
  const subOf = n => { const S = THREAD.S.find(z => z.n === n); return S ? { id: 's:' + S.n, n: S.n, g: S.g, kind: KIND_S(S.n), q: S.more[0], top: (TOPICS.find(t => S.id.test(t.id) && !t.chat) || {}).id || '', sub: 1 } : null; };
  /* «хто веде Мапу?»: один названий проєкт і питання про укладача */
  function runsPlan(base, s) { if (typeof FACTBASE === 'undefined' || !/^(а )?(хто|кто|who) (саме )?(веде|ведет|runs|maintains) /.test(s) || s.split(' ').length > 7) return null; const N = FACTBASE.named(s).map(subOf).filter(Boolean), r = N.length === 1 && FACTBASE.get(N[0].n, 'who'); if (!r || !r.ref || textEnts(s).some(e => !e.sub && e.kind !== 'topic')) return null; const v = factText(r); return v && { a: { topic: r.ref[0], title: N[0].n, len: 's', chat: 0, fixed: 1, brief: 1, polished: 1, blocks: [{ p: v.p, lead: 1 }], src: v.src, next: [] }, ids: N, why: 'match' }; }
  function cmpPlan(base, s) { if (typeof FACTBASE === 'undefined') return null; const cmp = CMP.test(s) || CMPX.test(s), N = FACTBASE.named(s).map(subOf).filter(Boolean); let L = N; if (!N.length || N.length === 1 && !cmp || textEnts(s).some(e => !e.sub && e.kind !== 'topic')) return null;
    if (N.length === 1) { const p = mem.ents.filter(e => e.sub && e.id !== N[0].id && FACTBASE.has(e.n)).sort((a, b) => b.turn - a.turn)[0]; if (!p || mem.turn - p.turn > 2 || !cmp) return null; L = [p, N[0]]; } if (L.length !== 2 || SAME.test(s)) return null;
    let A = FACTBASE.asks(s); if (!cmp && !A.length) return null; if (!cmp && !A.every(k => /^(who|count|limit|often|cost|money|since)$/.test(k))) return null; return pairFacts(L, A, N.length !== 2); }
  function pairFacts(L, A, mem1) { const own = !mem1; const pairCard = L.every(e => /^(Мапа|Білий)/.test(e.n)); if (pairCard && (!A.length || A.join() === 'what')) return own ? null : { text: 'Чим Мапа рекомендованих медіа відрізняється від Білого списку?', why: 'continuation' };
    if (!A.length) A = ['what', 'who', 'often']; const B = [], src = [], lack = []; for (const k of A.slice(0, 3)) { const V = L.map(e => factText(FACTBASE.get(e.n, k))); if (V.every(v => !v)) { lack.push(k); B.push({ h: FACTBASE.ATTR[k].h }, { p: `Такого факту в моїй базі немає ні про проєкт «${L[0].n}», ні про проєкт «${L[1].n}», тож порівнювати не буду.` }); continue; }
      B.push({ h: FACTBASE.ATTR[k].h }); V.forEach((v, i) => { if (v) { src.push(...v.src); B.push({ p: new RegExp(fold(L[i].n).split(' ')[0].slice(0, 3)).test(fold(v.p)) ? v.p : `${L[i].n}. ${v.p}` }); } else { lack.push(k); B.push({ p: `Щодо проєкту «${L[i].n}» такого факту в моїй базі немає, тож порівняння неповне.` }); } }); }
    if (A.length === 1) B.shift(); const lead = B.find(b => b.p); lead.lead = 1; const none = lack.length >= A.length && !src.length;
    return { a: { topic: 'cmp-facts', title: L.map(e => e.n).join(' і '), len: 's', chat: 0, fixed: 1, brief: 1, polished: 1, blocks: B, src: [...new Set(src)], next: ['Чим Мапа відрізняється від Білого списку?', 'Що таке Барометр свободи слова?'].slice(pairCard ? 0 : 0, 2), ...(none ? { none: 1 } : lack.length ? { partial: 1 } : {}) }, ids: L, why: none ? 'context_no_info' : 'multi_entity' }; }
  /* ——— Єдиний стан діалогу (dialog.js, етап 2h.4). Рушій дає модулю назви з каталогу й класи слів, модуль вирішує, про який предмет, атрибут і період ідеться, рушій складає відповідь із записів */
  const FACTK = ['since', 'count', 'scope', 'limit', 'often', 'entry', 'cost', 'next', 'refuse', 'money'], CANON = { boss: 'Хто керує?', founder: 'Хто заснував?', created: 'Коли створено?', owner: 'Хто власник?', site: 'Який сайт?', contact: 'Які контакти?', money: 'Хто фінансує?', work: 'Де працює?', role: 'Яка посада?', does: 'Чим займається?', people: 'Хто входить до команди?', often: 'Як часто оновлюють?', tenure: 'Як давно працює?', before: 'Де працювала раніше?', region: 'У якому регіоні працює?' };
  const IMISUB = /(^| )(ими|imi|институт\S* масов\S* информац\S*)( |$)/, dlgEnt = e => mem.ents.find(z => z.id === e.id) || (/^s:/.test(e.id) ? subOf(e.n) : null) || entById(e.id) || textEnts(fold(e.n)).find(z => z.id === e.id) || orgNamed(e.n) || (/^media:/.test(e.id) ? mediaEnt(e.n) : null) || (/^org-/.test(e.id) && topic(e.id) ? { id: e.id, n: e.n, g: e.g || 'x', kind: 'organization', q: 'Що таке ' + e.n + '?', top: e.id } : null);
  /* «Остап Заремба» не Світлана Остапа: слово, яке збіглося з прізвищем, саме є іменем перед іншим прізвищем */
  const misName = (e, base) => { if (e.kind !== 'person') return false; const sur = fold(e.n).split(' ').pop(), T = [...String(base).matchAll(/[A-Za-zА-Яа-яІЇЄҐіїєґ’'-]+/g)].map(m => m[0]); return T.length > 1 && T.some((w, i) => T[i + 1] && /^[A-ZА-ЯІЇЄҐ]/.test(w) && /^[A-ZА-ЯІЇЄҐ]/.test(T[i + 1]) && fold(w).slice(0, 4) === sur.slice(0, 4) && Intent.given(fold(w)) >= 0 && !fold(e.n).includes(fold(T[i + 1]).slice(0, 4)) && !(i && fold(e.n).includes(fold(T[i - 1]).slice(0, 4)))); };
  const AKA2 = new Map(); let AKA = null; const mediaAka = q => { if (!AKA) { AKA = new Map(); for (const t of TOPICS) if (t.media) for (const m of [t.media, ...[...String(t.p || (t.b && t.b[0] && t.b[0].p) || JSON.stringify(t)).split('. ')[0].matchAll(/ це [^«"]{0,30}«([^»]+)»/g)].map(x => x[1])]) AKA.set(fold(m), t); } const t = AKA.get(fold(q)), e = t ? mediaEnt(t.media, t.id) : null; if (e) AKA2.set(e.id, [q]); return e; };
  /* розмовні назви установ, яких немає в реєстрі назв */
  const NICKO = [[/(^| )нацрад\S*( |$)/, 'org-nrada'], [/(^| )(спилк\S*|союз\S*) журналист\S*( |$)|(^| )(journalists?|journalists) union( |$)|(^| )union of journalists( |$)/, 'org-nsju']];
  function dlgRead(base) { if (typeof Dialog === 'undefined') return null; let short = 0, inList = null; const s = fold(base), E = textEnts(s).filter(e => e.kind !== 'topic' && !misName(e, base)); if (typeof REG !== 'undefined') for (const n of REG.mediaIn(s, base)) if (!E.some(z => z.n === n)) E.push(mediaEnt(n)); const own1i = !E.length && /(^| )((ваш\S*|your|наш\S*) (институт\S*|institut\S*|organi[sz]ation|организаци\S*)|сам\S* институт\S*)( |$)/.test(s); if (own1i) { const i = subOf('ІМІ'); if (i) E.push(i); } const inImi = IMISUB.test(s) && (Intent.ref(base) || {}).pr; /* «він досі в ІМІ?», «як вона пов'язана з ІМІ?»: предмет це займенник, а ІМІ лише обставина */ if (IMISUB.test(s) && !E.length && !(inImi && inImi.length)) { const i = subOf('ІМІ'); if (i) E.push(i); } for (const n of FACTBASE.named(s)) if (!E.some(z => z.n === n) && !(n === 'ІМІ' && inImi && inImi.length)) { const i = subOf(n); if (i) E.push(i); }
    for (const [re, id] of NICKO) if (re.test(s)) { const e = entById(id) || orgNamed('«' + (id === 'org-nsju' ? 'НСЖУ' : 'Нацрада') + '»'); if (e && !E.some(z => z.id === e.id || z.n === e.n)) E.push(e); }
    /* точна назва в лапках поглинає коротшу, що лежить усередині («Перший канал Суспільного Мовлення» не саме Суспільне) */
    { const m = /[«"“]([^»"”]{3,60})[»"”]/.exec(base), e = m && E.find(z => fold(z.n) === fold(m[1])); if (e && E.length > 1) { const out = textEnts(fold(base.replace(m[0], ' '))); for (let i = E.length; i--;) if (E[i] !== e && !out.some(z => z.id === E[i].id)) E.splice(i, 1); } }
    /* назва без лапок у переліку чи короткій репліці («порівняй Дзеркало тижня і Бабель», «а Дзеркало тижня?») */
    if (s.split(' ').length < 12) for (let q of base.replace(/[?!.]+\s*$/, '').replace(/^\s*(?:(?:а|і|and|ну|так|порівняй(?:те)?|сравни(?:те)?|compare)\s+)+/i, '').split(/\s*,\s*|\s+(?:і|й|та|и|and|чи|или|or|з|із|с|with|vs\.?|versus)\s+/i)) if (/^[A-ZА-ЯІЇЄҐ«"“]/.test(q) && !/^(Що|Хто|What|Who|Что|Кто|How|Як|Как)\s/.test(q) && q.split(' ').length < 5 || /^(?:що таке|что такое|what is|what'?s|хто такі|про)\s/i.test(q) && (q = q.replace(/^\S+\s+(?:таке|такое|is|такі)?\s*/i, ''))) { const e = mediaAka(q.replace(/[«»"“”]/g, '').trim()) || orgNamed('«' + q.replace(/[«»"“”]/g, '') + '»') || (typeof REG !== 'undefined' && (z => z.length === 1 ? mediaEnt(z[0]) : null)(REG.mediaIn(fold(q), '«' + q.replace(/[«»"“”]/g, '') + '»'))); if (e && e.kind !== 'topic' && !E.some(z => z.id === e.id || z.n === e.n)) E.push(e); }
    /* «є на Мапі?», «is it on the White List» про медіа чи організацію: список тут атрибут, а не новий предмет */
    const S0 = mem.dlg, F0 = S0 && S0.focus.map(id => S0.subj.find(e => e.id === id)).filter(Boolean) || []; if (F0.some(e => /^(media|organization)$/.test(e.kind)) || E.some(e => !e.sub)) for (let i = E.length; i--;) if (E[i].sub && /^(Мапа|Білий)/.test(E[i].n) && /(^| )(на|у|в|во|до|on|in|into) (the |ваш\S* |их |цю |ции |останн\S* |latest )?(мап|карт|бил|бел|white|map|спис)/.test(s) && !/(^| )(скилки|сколко|how many|яки|какие|which|що таке|потрапит|попаст|попасти)( |$)/.test(s)) { inList = /^Білий/.test(E[i].n) ? 'inwl' : 'inmap'; E.splice(i, 1); }
    /* саме прізвище чи коротка назва того, про кого вже говорили («а Береза де працює?») */
    if (S0 && !E.length) for (const e of S0.subj) if (e.known && e.kind === 'person') { const sur = fold(e.n).split(' ').pop(), k = sur.slice(0, Math.max(4, sur.length - 2)); if (s.split(' ').some(w => w.startsWith(k) && w.length <= sur.length + 3)) { const z = dlgEnt(e); if (z && !E.some(q => q.id === z.id)) { E.push(z); short = 1; } } }
    /* тезки людини, про яку мова: те саме ім'я, назване в репліці, або те саме прізвище. Регіон у репліці звужує вибір */
    const fp = F0.length === 1 && F0[0].kind === 'person' && F0[0].known ? F0[0] : null, gv = fp && fold(fp.n).split(' ')[0], gvIn = !!fp && s.split(' ').some(w => w.startsWith(gv.slice(0, Math.max(3, gv.length - 1))) && w.length <= gv.length + 2), twins = [];
    if (fp && !E.some(e => e.id !== fp.id)) { const sn = fold(fp.n).split(' ').pop(), L = TOPICS.filter(t => t.person && t.id !== fp.id && !/^(ppl-priv|w-)/.test(t.id)).filter(t => { const n = fold(t.person.n).split(' '); return gvIn ? n[0] === gv : n[n.length - 1] === sn; }), W = Intent.content(base).filter(w => w.length > 4 && !w.startsWith(gv.slice(0, 4)) && !/^(инш|друг|other|anoth)/.test(w)), near = W.length ? L.filter(t => { const c = ' ' + cardText(t.id); return W.some(w => c.includes(' ' + w.slice(0, Math.max(5, w.length - 3)))); }) : L; for (const t of near.length ? near : L) { const e = entById(t.id); if (e) twins.push(e); } if (gvIn && twins.length) for (let i = E.length; i--;) if (E[i].id === fp.id) E.splice(i, 1); }
    const refIn = REFW.test(base) && !REFNOT.test(s);
    /* порядок назв у репліці, а не в каталозі */
    const N = E.map(e => [e, ...(e.kind === 'media' ? AKA2.get(e.id) || [] : []), ...(typeof REG !== 'undefined' && REG.orgNames && e.kind !== 'person' ? REG.orgNames(e.n) : [e.n])]), W = N.map(([, ...n]) => n.flatMap(x => fold(x).split(/[^a-zа-я0-9]+/)).filter(w => w.length > 1).map(w => w.slice(0, Math.max(3, w.length - 2)))), at = i => { const e0 = E[i], re = e0.sub && FACTBASE.NAMES[e0.n], m0 = re && re.exec(' ' + s + ' '); if (m0) return m0.index; const X = W[i].map(w => (' ' + s).indexOf(' ' + w)).filter(x => x >= 0); return X.length ? Math.min(...X) : 999; }, O = N.map((x, i) => [at(i), x[0]]).sort((a, b) => a[0] - b[0]).map(x => x[1]), nameWords = W.flat();
    const isName = w => /^(нацрад|спилк|союз|журналист|union|journalist)/.test(w) && E.some(e => /^org-(nrada|nsju)$/.test(e.id)) || nameWords.some(n => w.startsWith(n) || /[a-z]/.test(w) && fold(untr(w)).startsWith(n)) || E.some(e => e.sub && FACTBASE.NAMES[e.n] && FACTBASE.NAMES[e.n].test(' ' + w + ' ')) || E.some(e => e.sub) && /^(спис\S*|рекоменд\S*|recommend\S*|media|медиа|white|бел\S*|бил\S*|list|map|свобод\S*|слов\S*|speech|freedom)$/.test(w), rest = s.split(' ').filter(w => w && !isName(w)).join(' ');
    const ref = Intent.ref(E.length ? rest : base), bareQ = rest.split(' ').filter(w => !REFN[0].test(w)).join(' '), x = slots(base), ph = Intent.phrase(bareQ) || Intent.phrase(rest) || (/(^| )(кошт|кошти|гроши|денги|платит\S*|платят|pays?)( |$)/.test(rest) ? 'money' : null), asp = ref ? ref.asp : [], resp = inList || /(^| )(видповида\S*|отвеча\S*|responsible|in charge)( |$)/.test(rest) ? 'boss' : null, attr = ph && !/^(more|fresh|project|trust)$/.test(ph) ? ph : ['boss', 'founder', 'created', 'owner', 'money', 'site', 'does', 'work', 'role'].find(k => asp.includes(k)) || resp, att2 = inList || attr, unknown = E.length ? [] : dlgUnknown(base, s, x);
    const f = Dialog.read(s, { ents: O, short, twins, given: gvIn, refIn, unknown, ref, attr: att2, wait: !!(mem.wait && mem.wait.turn === mem.turn), facts: inList ? [] : FACTBASE.asks(rest).filter(k => FACTK.includes(k)), selfOrg: own1i, content: Intent.content(rest).filter(w => !(inList && /^(бил|бел|спис|мап|карт|рекоменд|white|list|map|recommend|media|медиа)/.test(w)) && !(own1i && /^(ваш|сам|наш|your|институт|institut|organi|организац)/.test(w)) && !unknown.some(u => fold(u.n).includes(w))), years: x.years, month: unknown.length ? 0 : x.month, asking: Intent.asking(base), seen: [...Object.values(FACTBASE.ATTR).map(a => a.re), /^(рази|раз|раза|разив|times?|гроши|кошт|денги|чии|чиим|чиих|чьи|чиї|whose|живут\S*|жив\S*|иснуют|иснуе|существу\S*|паде|падае|платит\S*|pays?|видповида\S*|отвеча\S*|responsible|порушен\S*|нарушен\S*|violations?|number|организаци\S*|organi[sz]ation\S*)$/, ...(ref && ref.type ? REFN : [])] }); f.at0 = O.length ? at(E.indexOf(O[0])) : 999; { const m = /(^| )(вин|вона|воно|вони|його|ии|их|нього|неи|них|ним|нею|ними|он|она|оно|они|его|ее|него|нее|it|its|he|she|they|them|him|her)(?= |$)/.exec(s); f.pro = m ? m.index : -1; } return f; }
  /* посилання, яке можна замінити назвою: «перша», «друга організація», «the first one». «Перша допомога», «другий місяць» чи «перше півріччя» сюди не належать */
  const REFW = /(?<![\p{L}])(?:(?:та|те|той|тої|та сама|the|that)\s+)?(перш(?:а|у|ої|ий|ого|е|ою|им)|перв(?:ая|ую|ой|ый|ого|ое|ым)|друг(?:а|у|ої|ий|ого|е|ою|им)|втор(?:ая|ую|ой|ого|ое|ым)|first|second|latter|former)(?:\s+(?:one|організаці[яюїє]\S*|организаци[яюией]\S*|organi[sz]ation|медіа|медиа|видання|издани[ея]|outlet|проєкт\S*|проект\S*|project))?(?=\s*(?:[?!.,]|$|це\s|это\s|чи\s|или\s|є\s|is\s|has\s|does\s|a\s|взагалі\s|вообще\s|має\s|имеет\s|хто\s|кто\s|коли\s|когда\s|where\s|і\s|и\s|and\s|or\s))/iu, REFNOT = /(^| )(перш(а|у|ои) (допомог|медичн)|перв(ая|ую|ои) (помощ|медиц)|first (aid|time|of all|half)|по перше|во первих|вперше|впервие|перше за все)/;
  const REFN = [/^(организаци\S*|organi[sz]ation\S*|спилк\S*|фонд\S*|установ\S*|видан\S*|издан\S*|медиа|media|outlets?|саит\S*|проект\S*|project\S*|людин\S*|человек\S*|person|жинк\S*|женщин\S*|чоловик\S*|мужчин\S*)$/];
  /* назва, якої каталог не знає: два-три слова з великої літери або коротка репліка, що складається лише з назви («а Фонд Чиста хвиля?»). Місто, місяць, рік і те, на що база має впевнену відповідь, невідомим не вважаємо */
  const mkUnknown = n => { const p = n.split(' '), person = p.length > 1 && p.length < 4 && (Intent.given(fold(p[0])) >= 0 || p.length === 2 && /(ськ(а|ий)|цьк(а|ий)|енко|чук|юк|ук|ів|їв|ова|єва|ева|ов|ев|ин|іна|ич|ко|ець|ак|як|ик)$/.test(p[1])) && !Intent.noun(p[0]); return { id: 'unknown:' + n, n, kind: person ? 'person' : 'any', g: person ? genName(n) : 'x', known: 0 }; };
  function dlgUnknown(base, s, x) { const nameMonth = /(^|[^А-Яа-яІЇЄҐіїєґ])(Марта|Серпень|Май|Травень|April|May|June|August) [А-ЯІЇЄҐA-Z][а-яіїєґ'’a-z]{3,}/.test(base); if (x.region || x.base || x.month && !nameMonth || x.years.length || orgNamed(base)) return []; const mk = mkUnknown;
    const U = [...unknownNames(base), ...String(base).split(/\s*,\s*|\s+(?:і|й|та|и|and)\s+/i).map(q => q.replace(/^\s*(?:(?:а|і|and|ну|добре|хорошо|ok|ок|так)[\s,]+)+(?:ще\s+|еще\s+)?/i, '').replace(/[?!.]+\s*$/, '').trim()).filter(q => /^[A-ZА-ЯІЇЄҐ]\S+ [A-ZА-ЯІЇЄҐ][^\s]+$/.test(q) && Intent.given(fold(q.split(' ')[0])) >= 0 && !catalog(fold(q)).some(e => !misName(e, q)))].filter((n, i, A) => A.indexOf(n) === i).filter(n => !/^(А|І|И|Й|Ні|Нет|No|And|What|Who|Where|How|Хто|Кто|Що|Что|Де|Где|Чим|Коли|Когда)\s/.test(n)); if (U.length) return U.map(mk).slice(0, 2);
    const m = /^\s*(?:(?:а|і|й|и|ну|так|ок|добре|хорошо|ладно|гаразд|and|ok|okay|so|then|тоді|тогда|what about|how about|а що|а как|а як|про|щодо)[\s,]+)+(?:ще\s+|еще\s+|ещё\s+|про\s+|щодо\s+|така?\s+|такий\s+|а\s+)*([«"“]?[^\s?!.,][^?!.,]*?)["»”]?\s*(?:(?:хто|кто|що|что)(?:\s+(?:це|это|така|такий|такая|такой))?)?\s*[?!.]*$/i.exec(base); if (!m) return []; const n = m[1].replace(/^[«"“]/, '').trim(), w = n.split(/\s+/), f = fold(n).split(' ');
    if (w.length > 5 || !Intent.content(n).length || Intent.ref(n) || Intent.phrase(n) || f.some(z => /^(хто|кто|що|шо|что|як|как|де|где|коли|когда|чи|чому|почему|who|what|where|when|how|why|is|are|ни|не|я|ми|мы|ти|ты|ви|вы|мене|меня|мени|мне|нас|нам|i|we|my|you)$/.test(z))) return []; const cap = /^[A-ZА-ЯІЇЄҐ]/.test(w[0]) || /[«"“]/.test(m[1]), giv = w.length === 2 && Intent.given(f[0]) >= 0; if (!cap && !giv) return []; if (w.length === 1 && recall(n, [], false)) return []; const a = peek(base); if (!a || a.none || a.clarify || a.chat && GENERIC.test(a.topic || '')) return [mk(n)];
    /* база щось знайшла: назва справді є в картці чи її тексті, інакше це випадковий збіг слів */
    const t = topic(a.topic), all = ' ' + (t ? fold([t.person && t.person.n, t.t, (t.q || []).join(' '), t.w].filter(x => typeof x === 'string').join(' ')) : '') + textOf(a); return f.filter(z => z.length > 3).every(z => all.includes(' ' + z.slice(0, Math.max(4, z.length - 2)))) ? [] : [mk(n)]; }
  /* план модуля → план рушія */
  function dlgPlan(base, s, f) { const S = mem.dlg; if (!f || f.wait || Intent.aspects(s).length || talkOwn(s)) return null; const S1 = S || Dialog.fresh(); if (f.cmp && !f.names.length && !f.unknown.length && !f.rest.length && !f.year && !f.years.length && !f.facts.length && f.n < 7 && !S1.subj.length && !S1.per && !mem.ents.length) { const z = ask1(WHAT_Q, 'plural_unresolved'); return { ...z, fin: 1 }; } const p = Dialog.plan(f, S1); if (!p) return null; const E = (p.ents || []).map(e => e.known === 0 ? e : dlgEnt(e)).filter(Boolean), U = E.filter(e => e.known === 0), done = d => d && { ...d, fin: 1, dlg: p };
    if (p.op === 'period' || p.op === 'periods') { const baro = S.per.baro; if (p.op === 'periods') return baro && p.ys.every(y => y >= 2019) ? done({ text: `Порівняй порушення свободи слова в Барометрі у ${Math.max(...p.ys)} і ${Math.min(...p.ys)} роках`, why: 'context' }) : null;
      if (baro) return done({ text: p.now ? 'Скільки порушень свободи слова зафіксовано цього року?' : p.m ? `Скільки порушень зафіксував ІМІ за ${MN[p.m - 1]} ${p.ys[0]} року?` : `Скільки порушень свободи слова було у ${p.ys[0]} році?`, why: 'context' });
      const q = String(p.q || '').replace(/(?<!\d)(?:19|20)\d\d(?!\d)/, p.now ? '' : p.ys[0]); if (!/(?:19|20)\d\d/.test(p.q || '')) return null; return done({ text: p.now ? q.replace(/\s+(у|в|за|на|in)\s*(року|році|роки|рік|году|год)?\s*(?=[?!.,]|$)/i, ' зараз') : q, why: 'context' }); }
    if (p.op === 'unknown') { const u = U[0] || p.ents[0]; if (p.why === 'unknown_entity') return done({ a: unknownCard({ k: u.kind === 'person' ? 'who' : 'what', x: u.n }), why: 'unknown_entity', ids: [] }); return done(unkAsk(u)); }
    if (!E.length || E.length < (p.ents || []).length) return null;
    if (p.op === 'self') { const t = base.replace(/(?<!\p{L})(?:ваш\p{L}*|наш\p{L}*|сам\p{L}*|your)\s+(?:інститут\p{L}*|институт\p{L}*|institute?|організаці\p{L}*|организаци\p{L}*|organi[sz]ation)/iu, 'ІМІ').replace(/^\s*(?:а|і|й|и|and|ну)\s+/i, ''); return done({ text: t, why: 'known_entity' }); }
    if (p.op === 'rewrite') { const e = E[0], n = e.kind === 'media' ? '«' + e.n + '»' : e.n, t = base.replace(REFW, n).replace(/^\s*(?:а|і|й|и|and|ну)\s+/i, ''), z = peek(t); return z && !z.none && !z.clarify ? done({ text: t, why: 'ordinal' }) : done({ bind: { e, ref: { how: 'demo', type: null, pr: [], asp: [], rest: f.rest }, why: 'ordinal' }, why: 'bound' }); }
    if (p.op === 'subject' && p.k === 'prev') { const t = E[0].id === 'ppl-rom' && !Intent.aspects(s).length && topic('ppl-past'); return t ? done({ a: polish(go(t, slots(base)), base), ids: [E[0]], why: 'context' }) : null; }
    if (p.op === 'subject') { const e = E[0], k = p.k, r = e.sub && FACTK.includes(k) && FACTBASE.get(e.n, k), v = r && factText(r); if (e.known === 0) return done(unkAsk(e)); if (v) return done({ a: { topic: r.ref ? r.ref[0] : e.top, title: e.n, len: 's', chat: 0, fixed: 1, brief: 1, polished: 1, blocks: [{ p: v.p, lead: 1 }], src: v.src, next: [] }, ids: [e], why: 'bound' });
      return done({ bind: { e, ref: { how: 'demo', type: null, pr: [], asp: k ? [k] : [], rest: [] }, ...(k && CANON[k] ? { q: CANON[k], free: 1 } : {}), plain: k ? 0 : 1, why: p.why === 'ordinal' ? 'ordinal' : 'context' }, why: 'bound' }); }
    if (U.length) return p.op === 'compare' || p.op === 'set' ? done(unkAsk(U[0])) : null;
    if (p.op === 'compare') { if (E.length === 2 && E.every(e => e.sub && FACTBASE.has(e.n))) { const c = pairFacts(E, p.facts.length ? p.facts : [], true); return c && done(c); } if (E.length === 2 && E.every(e => e.kind === 'person')) return done({ multi: E, soft: 1, pairQ: 'Порівняй ' + E.map(e => e.n).join(' і '), why: 'plural' }); return done({ set: E, op: 'diff', pred: '', why: 'plural' }); }
    if (p.op === 'set') { if (E.every(e => e.kind === 'person') && /^(who|does|work|role)$/.test(p.k)) return null; return done({ set: E, op: 'attr', k: p.k, pred: '', why: 'plural' }); }
    return null; }
  /* один атрибут для кожного предмета множини: дослівний факт із записів або чесне «не знайшов» саме про цей предмет */
  const MONEYT = /(финансу|финансов|грант|бюджет|за рахунок|оплач|коштом|за кошти)/;
  function setAttr(D) { const lst = { inwl: 'у Білому списку', inmap: 'на Мапі рекомендованих медіа' }[D.k]; const Z = D.set.map(e => { if (D.k === 'money' && e.sub) { const z = peek(`Хто фінансує ${e.n}?`), t = z && !z.none && !z.clarify ? firstOf(z) : '', all = z ? (z.blocks || []).map(b => b.p || '').join(' ') : ''; return MONEYT.test(fold(all)) ? { e, t: MONEYT.test(fold(t)) ? t : ((z.blocks || []).find(b => b.p && MONEYT.test(fold(b.p))) || {}).p, src: z.src || [], ids: [] } : { e, t: '', src: [], ids: [] }; } if (lst) { const z = peek(`Чи є «${e.n}» ${lst}?`), ok = z && !z.none && !z.clarify && /^reg-(wl|map)/.test(z.topic || ''); return { e, t: ok ? firstOf(z) || ((z.blocks || []).find(b => b.p) || {}).p || '' : '', src: ok ? z.src || [] : [], ids: [] }; } const r = e.sub && FACTK.includes(D.k) && FACTBASE.get(e.n, D.k), v = r && factText(r); if (v) return { e, t: v.p, src: v.src, ids: [] }; if (D.k === 'created' && e.sub) { const w = factText(FACTBASE.get(e.n, 'since')); if (w) return { e, t: w.p, src: w.src, ids: [] }; } if (D.k === 'boss' && e.sub) { const w = factText(FACTBASE.get(e.n, 'who')); if (w) return { e, t: w.p, src: w.src, ids: [] }; }
      const z0 = snapS(), z = bound({ e, ref: { how: 'demo', type: null, pr: [], asp: [D.k], rest: [] }, q: CANON[D.k] || D.said, free: 1 }, CANON[D.k] || D.said); backS(z0); const ok = z && z.a && !z.a.none && !z.a.clarify, pz = ok && D.k === 'boss' ? (z.ids || []).find(x => x.kind === 'person') : null, t0 = ok ? firstOf(z.a) || ((z.a.blocks || []).find(b => b.p) || {}).p || '' : '', t = t0 && pz && !fold(t0).includes(fold(pz.n).split(' ').pop().slice(0, -1)) ? pz.n + '. ' + t0 : t0; return { e, t, src: ok ? z.a.src || [] : [], ids: ok ? z.ids || [] : [] }; });
    const G = []; for (const z of Z) { const t = z.t || lackText(z.e, { inmap: 'map', inwl: 'wl' }[D.k] || D.k), g = z.t && G.find(q => q.t === t); if (g) g.n.push(z.e.n); else G.push({ n: [z.e.n], t }); } /* однакова відповідь про обидва предмети звучить один раз */
    const some = Z.some(z => z.t); return { a: { topic: some ? 'asp-multi' : 'ctx-none', keep: 'topic', title: '', len: 'm', chat: 0, fixed: 1, next: [], ...(some ? Z.every(z => z.t) ? {} : { partial: 1 } : { none: 1, brief: 1 }), blocks: G.flatMap((g, i) => [{ h: g.n.join(' і ') }, { p: g.t, lead: i ? 0 : 1 }]), src: [...new Set(Z.flatMap(z => z.src))].slice(0, 6) }, ids: [...D.set, ...Z.flatMap(z => z.ids).filter(x => x && !D.set.some(e => e.id === x.id))], ev: Z.filter(z => z.t).map(z => z.e.id), why: some ? 'plural' : 'context_no_info' }; }
  /* стан після відповіді: предмети людини окремо, названі у відповіді окремо */
  function dlgNote(P, a, es, text) { if (typeof Dialog === 'undefined') return; if (!P && text) { const f0 = dlgRead(IMI_NORM(String(text))); P = { base: String(text), frame: f0 }; } /* відповідь із кількох частин чи безпековий шлях плану не мають, але репліку людини читаємо так само */ const f = P && P.frame || null, p = P && P.d && P.d.dlg || null, baro = /^baro/.test(a.topic || ''), s = f ? f.s : '', chat = !!(a.chat && SOCIAL2.test(a.topic || '')) || politeOnly(s), bd = P && P.d && (P.d.bind && P.d.bind.e ? [P.d.bind.e] : P.d.set && Array.isArray(P.d.set) ? P.d.set : P.d.multi || (P.d.ents || (P.d.e ? [P.d.e] : []))) || [], real = es.filter(e => e.kind !== 'topic'), ab = !es.length && P && !(P.d && P.d.bind) && f && !f.names.length && !f.unknown.length && !p ? a._x || a.clarify && a.reasonCode === 'unknown_entity' && (Intent.about(P.base) || {}).x || (a._x === undefined && a.topic === 'clarify' && (Intent.about(P.base) || {}).x) : null, lost = ab ? [mkUnknown(capName(ab))] : [];
    const ents = lost.length ? lost : bd.length ? bd : real.slice(0, 1).filter(e => !f || !f.names.length && !f.unknown.length), Q = p ? '' : P ? P.query || P.base : '', ys = f ? f.years : [];
    mem.dlg = Dialog.note(mem.dlg, f, p, { chat, topic: !a.none && !a.clarify && !a.chat && topic(a.topic) ? { id: a.topic, n: ((t => t.person && t.person.n || t.t || (t.q || [])[0])(topic(a.topic))) || '' } : null, keep: !!a.clarify && !lost.length, ents, said: real, years: baro || ys.length ? ys.length ? ys : p ? [] : [] : [], per: baro || ys.length || p && /^period/.test(p.op), baro, month: f && f.month || 0, q: Q, k: f && (f.facts[0] || f.attr) || null }); }
  /* «порівняй із попереднім роком» після Барометра: рік беремо з розмови, інакше поточний проти минулого. Числа, різницю й застереження про неповний рік рахує FN.baro */
  const THISY = /(цого року|цеи рик|етого года|етот год|this year).*(минул|торишн|попередн|прошл|предид|предыд|last|previous)/, PREVY = /(^| )((з|с|из|до|проти|против|ниж|чем|than|with|to|the|а) )*(попередн\S*|минул\S*|торишн\S*|предыдущ\S*|предидущ\S*|прошл\S*|previous|last|prior) (рок\S*|рик|год\S*|year)( |$)|(^| )(торик|торишним\S*|позаторик)( |$)/;
  function yearPlan(base, s) { if (!CMP.test(s) || !PREVY.test(s) && !THISY.test(s) || typeof Facts === 'undefined') return null; const x = slots(base), here = /(порушен|нарушен|violat|барометр|barometer)/.test(s); if (x.month || !here && !(lastAns && /^baro/.test(lastAns.topic || '')) || textEnts(s).some(e => !e.sub && e.kind !== 'topic')) return null;
    const y = x.years.length === 1 ? x.years[0] : !here && !mem.pmonth && mem.period && mem.period.length === 1 ? mem.period[0] : Facts.baro.latest()[0]; return x.years.length > 1 || y < 2020 ? null : { text: `Порівняй порушення свободи слова в Барометрі у ${y} і ${y - 1} роках`, why: here ? 'match' : 'context' }; }
  /* «порівняй порушення по роках» без назви Барометра */
  const yearsPlan = (base, s) => CMP.test(s) && /(порушен|нарушен|violation)/.test(s) && /(по роках|по годам|за роками|by year|year by year)/.test(s) && !FACTBASE.named(s).length ? { text: 'Порушення свободи слова по роках', why: 'match' } : null;
  /* «вернімось до списку, як часто його оновлюють?», «ні, я про Бабель питаю, хто там головред?»: людина сама назвала, до чого повертається. Ціль беремо з розмови, решта репліки лишається запитанням */
  const RET = /^\s*(?:(?:ні|нет|no|ок|ok|так|добре|хорошо|дякую|спасибо|thanks|а|і|и|so|now|тепер|теперь)[,.!]*\s+)*(?:(?:давай(?:те)?\s+)?(?:поверн|верн|верт|возвра|вернё|верне|повертаю)[а-яіїєґё’']*\s+(?:ще\s+|еще\s+|ещё\s+|назад\s+)?(?:до|к|ко)|(?:let[’']?s\s+)?(?:go(?:ing)?\s+|get(?:ting)?\s+)?back\s+to|я\s+(?:вже\s+|уже\s+|все\s+ще\s+|ж\s+)?(?:про|о|об)|i\s*(?:'m|m|\s+am|\s+was|\s+meant?)?\s+(?:asking\s+)?about)\s+([^,.?!:]{2,50}?)(?:\s+(?:питаю|питала|питав|спрашиваю|спрашивала|спрашивал))?\s*[,.:;?!]\s*(\S.{4,})$/i;
  const PRN = /(^|\s)(його|її|їх|нього|неї|них|ним|нею|нему|ній|йому|їй|їм|він|вона|воно|вони|там|его|её|ее|их|него|нее|неё|нём|нем|ней|ним|им|он|она|оно|они|it|its|them|they|there|he|she|his|her|him)(?=[\s,.?!]|$)/gi;
  function retPlan(base) { const m = RET.exec(base); if (!m) return null; const f = fold(m[1]); if (/^(ного|него|неи|нее|них|цого|цеи|це|этого|это|того|тиеи|тои|першо\S*|друго\S*|перво\S*|второ\S*|останн\S*|последн\S*|him|her|it|them|that|this|the (first|second|last|previous)( one)?)( |$)/.test(f)) return null; /* займенники й порядкові слова розбирає пам'ять розмови */ const w = f.split(' ').filter(z => z.length > 2 && !/^(мого|моих|моеи|моего|моему|нашого|теми|темы|питан\S*|вопрос\S*|the|question|topic)$/.test(z)).map(z => z.slice(0, Math.max(4, z.length - 2))); if (!w.length || textEnts(fold(m[2])).some(e => e.kind !== 'topic')) return null;
    const nm = e => fold([e.n, e.sub ? (THREAD.S.find(z => z.n === e.n) || {}).more : ''].flat().join(' ')).replace(/дз/g, 'з'), M = mem.ents.filter(e => e.kind !== 'topic').sort((a, b) => b.turn - a.turn).find(e => w.some(z => (' ' + nm(e)).includes(' ' + z.replace(/^дз/, 'з')))), e = textEnts(f).filter(z => z.kind !== 'topic')[0] || M, rest = m[2].replace(PRN, ' ').replace(/\s+/g, ' ').trim();
    const Q = e && (/[а-яіїєґ]/i.test(rest) ? rest : glossQ(rest)).replace(/[?!.\s]+$/, '') + ' ' + e.n + '?'; if (e && !e.sub && e.kind !== 'topic') { const r = Intent.ref(rest) || Intent.ref('А воно ' + rest) || {}; return { bind: { e, ref: { how: 'demo', type: null, pr: [], asp: [], rest: [], ...r }, q: Q, free: 1, why: 'bound' }, why: 'bound', ret: 1 }; }
    if (e) return { text: Q, why: 'known_entity', ret: 1 }; const p = [...past].reverse().find(z => w.some(q => (' ' + fold(z.u)).includes(' ' + q))); return p ? { text: rest.replace(/[?!.\s]+$/, '') + ' ' + m[1] + '?', why: 'known_entity', ret: 1 } : null; }
  /* «то стало більше чи менше?» після двох названих років; «ой, мені за 2022» після запитання про рік */
  const MOREL = /(^| )(бильше чи менше|билше чи менше|менше чи билше|болше или менше|менше или болше|more or less|higher or lower|up or down|зросло чи впало|виросло чи впало|вироcло чи зменшилос|зросло чи зменшилос|(стало|було|is it|it) (бильше|билше|менше|болше|more|less|fewer|lower|higher))( |$)/;
  function trendPlan(base, s) { if (!lastAns || !/^baro/.test(lastAns.topic || '')) return null; const x = slots(base), yr = p => slots(p.u).years.filter(y => y >= 2019); if (x.month || textEnts(s).some(e => !e.sub && e.kind !== 'topic')) return null;
    if (!x.years.length && MOREL.test(s) && s.split(' ').length < 10) { const Y = [...new Set(past.slice(-4).filter(p => /^baro/.test(p.t || '')).flatMap(yr).reverse())].slice(0, 2); if (!Y.length && mem.period) Y.push(mem.period[0]); if (Y.length === 1) Y.push(Y[0] - 1); return Y.length ? { text: `Порівняй порушення свободи слова в Барометрі у ${Y[0]} і ${Y[1]} роках`, why: 'known_entity' } : null; }
    if (x.years.length === 1 && /(^| )(помилил\S*|ошибл\S*|обмовил\S*|описал\S*|мала на увази|мав на увази|имел\S* в виду|i meant|sorry|my mistake|wrong year)( |$)/.test(s) && s.split(' ').length < 10) return { text: `Скільки порушень свободи слова було у ${x.years[0]} році?`, why: 'known_entity' }; return null; }
  function baroPlan(base) { const x = slots(base); if (!x.month || !lastAns || !/^baro/.test(lastAns.topic || '') || /(порушен|нарушен|violat|барометр|barometer)/.test(x.s) || textEnts(x.s).some(e => !e.sub && e.kind !== 'topic')) return null;
    if (Intent.content(base).some(w => w.length > 3 && !/^(\d|поривня|сравн|compar|сичен|сичн|лют|берез|квит|трав|черв|лип|серп|верес|жовт|листоп|груд|январ|феврал|март|апрел|мая|маем|июн|июл|август|сентябр|октябр|ноябр|декабр|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|рок|рик|год)/.test(w))) return null;
    const P0 = /(поривня|сравн|compar)/.test(x.s) && mem.period && mem.pmonth ? ` за ${MN[mem.pmonth - 1]} ${mem.period[0]} року` : '', y = x.years.length ? x.years[0] : mem.period && mem.period[0] || 2026; return y < 2019 ? null : { text: `${P0 ? 'Порівняй порушення' + P0 + ' і ' : 'Скільки порушень зафіксував ІМІ '}за ${MN[x.month - 1]} ${y} року?`, why: 'context' }; }
  function placePlan(base, s) { const t0 = lastAns && lastAns.topic || ''; if (!/^(map|reg-map|diff)/.test(t0) || s.split(' ').length > 9 || Intent.about(base) || /[«"“]/.test(base) || orgNamed(base) || typeof REG !== 'undefined' && REG.mediaIn(s, base).length) return null; const f = /(?:^|,\s*)(?:та\s+|ой\s+)?(?:ні,?\s+|нет,?\s+)?не\s+.+?,?\s+а\s+(.+)$/i.exec(base), x = slots(f ? f[1] : base); if (!x.region || textEnts(s).some(e => !e.sub && e.kind !== 'topic')) return null;
    return { text: 'Скільки медіа на Мапі, ' + x.region[0] + '?', why: 'context' }; }
  function mentionPlan(base, s) { const L = textEnts(s).filter(e => e.kind !== 'topic' && !EXCL.has(e.id)); if (L.length !== 1) return null; const e = L[0], nm = new Set([e.n, ...(typeof REG !== 'undefined' && REG.orgNames ? REG.orgNames(e.n) : [])].flatMap(x => fold(x).split(/[^a-zа-я0-9]+/)).filter(w => w.length > 1).map(w => w.slice(0, Math.max(3, w.length - 2))));
    const rest = s.split(' ').filter(w => w && ![...nm].some(n => w.startsWith(n) || /[a-z]/.test(w) && fold(untr(w)).startsWith(n)) && !/^(а|и|и|ну|та|and|what|how|about|про|щодо|о|об|ок|ok|cool|тоди|тогда|then|добре|хорошо|теж|тоже|also|дякую|спасибо|thanks|не|ладно|fine|so|same|question|те|саме|само|питання|вопрос|тот|же|ж|there|там|тут|the|is|it|от|вот)$/.test(w));
    const A = mem.ask, prev = A && A.turn === mem.turn && A.e && A.e !== e.id ? A.q : null, k0 = prev && Intent.phrase(prev), was = lastAns && lastAns.topic || '';
    if (!rest.length) { if (Intent.about(base)) return null; if (!mem.ents.length) { const a = peek(base); return a && a.none && !e.sub ? { bind: { e, ref: { how: 'demo', type: null, pr: [], asp: [], rest: [] }, plain: 1, why: 'bound' }, why: 'bound' } : null; }
      if (e.kind === 'media' && /^(wl|reg-wl)/.test(was) || /^reg-map/.test(was) && e.kind === 'media') { const q = `Чи є «${e.n}» ${/^reg-map/.test(was) ? 'на Мапі' : 'у Білому списку'}?`; return { text: q, why: 'context' }; }
      const kq = k0 ? prev : lastQ && Intent.phrase(lastQ) && (mem.ents.some(z => z.turn === mem.turn && z.kind !== 'topic')) ? lastQ : null, k = kq && Intent.phrase(kq); if (!k || /^(more|people)$/.test(k) || e.kind === 'person' && !/^(role|work|tenure|before|site)$/.test(k) || e.kind === 'concept') return null;
      const q = strip(kq); return { bind: { e, ref: { how: 'demo', type: null, pr: [], asp: [], rest: [], ...(Intent.ref(kq) || {}) }, q, free: 1, why: 'context' }, why: 'bound' }; }
    const a = peek(base); if (a && !a.none && !a.chat && !a.clarify && (isAbout(e, a) || textOf(a).includes(' ' + [...nm][0]) || entsOf(a).some(p => p.kind === 'person' && [...placesOf(p, 'organization'), ...placesOf(p, 'media')].some(z => z.id === e.id || z.n === e.n)))) return null; /* картка керівника цієї установи теж відповідь про неї */ if (a && a.chat && !a.none && chatOwn(a, base)) return null;
    if (/^(concept|project)$/.test(e.kind) || e.sub) return null;
    return { bind: { e, ref: { how: 'demo', type: null, pr: [], asp: [], rest: rest, ...(Intent.ref(base) || {}) }, free: 1, plain: Intent.phrase(base) || rest.filter(w => w.length > 3).length > 1 ? 0 : 1, why: 'bound' }, why: 'bound' }; }
  const untr = w => typeof translit === 'function' ? translit(w) : w;
  /* розмовна тема, для якої репліка справді призначена: «розкажи анекдот». Теми про самого бота («чим ти корисний?») без звертання до нього не рахуються */
  const chatOwn = (a, base) => { if (!a || !a.chat || a.none || GENERIC.test(a.topic || '')) return false; if (a.topic === 'me-role') return Intent.toBot(fold(base));  const r = rank(base)[0], own = Intent.content(base).filter(w => w.length > 3).map(w => ' ' + w.slice(0, Math.max(4, w.length - 2))), t0 = topic(a.topic), you = /(^| )(ти|ты|тебе|тебя|тоби|тобою|тво\S*|you|your)( |$)/; return you.test(fold(base)) || !(r && r.t.id === a.topic && r.q && you.test(fold(r.q))) || !!t0 && (t0.q || []).some(q => !you.test(fold(q)) && own.some(w => (' ' + fold(q)).includes(w))); };
  /* «А в Білому списку є?» після картки медіа: запитання про це медіа, а не про сам список */
  function listPlan(base, s) { const e = focusEnt('map'); if (!e || !/^(media|organization)$/.test(e.kind) || !/(^| )(в|у|на|до|in|on) (\S+ )?(бил\S*|бел\S*|white|мап\S*|карт\S*|map)( |$)/.test(s) || !/(^| )(е|есть|входит\S*|потрапи\S*|попал\S*|включен\S*|is|чи)( |$)/.test(s) || /(^| )(хто|кто|що|что|як|как|яки\S*|какие|скилки|сколко|чому|почему|навищо|зачем|who|what|how|why|which)( |$)/.test(s) || Intent.content(s.replace(/(бил|бел)\S* спис\S*|white list|мап\S*( рекомендован\S* медиа)?|карт\S*/g, ' ')).filter(w => w.length > 3 && !/^(вход|потрап|попал|включ|рекомендован)/.test(w)).length) return null;
    const R = Intent.ref('А воно ' + base.replace(/^(а|і|и|and)\s+/i, '')); return R && { bind: { e, ref: R, why: 'bound' }, why: 'bound' }; }
  /* прохання про жарт, пораду чи розмову: окремі розмовні теми persona.js і talk.js, а не продовження */
  const talkOwn = s => [...ME, ...TALK].some(z => z.rx && (z.id === 'me-joke' || !GENERIC.test(z.id)) && z.id !== 'me-role' && z.rx.test(' ' + s + ' ') && !(z.nx && z.nx.test(' ' + s + ' ')));
  function contPlan(base, s) { if (!Intent.phrase(base) && !Intent.ref(base) && talkOwn(s)) return null; if (!Intent.asking(base) || s.split(' ').length > 14) return null; { const x = slots(base); if ((x.years.length || x.month) && /(порушен|нарушен|violat|барометр|barometer)/.test(x.s)) return null; if (x.region || x.base) return null; } /* число за період відповідає facts.js; «а в Тернополі хто?», «і Одесу теж?» міняють область, а не ставлять запитання про ту саму людину */ const R = Intent.ref(base), top = [...mem.ents].sort((a, b) => b.turn - a.turn)[0]; let k = Intent.phrase(base), e = focusEnt(k);
    if (!e && top && top.kind === 'topic' && top.turn === mem.turn && !(mem.unk && mem.unk.turn >= mem.turn) && topic(top.top || top.id.replace(/^topic:/, ''))) e = top; if (!e) return null;
    const mw = /(^| )(?:про|о|об|about|щодо|насчет) (\S+)/.exec(s), W = Intent.content(base).filter(w => w.length > 3 && !/^(журналист|редакц|медиа$)/.test(w));
    if (!k && mw && Intent.content(mw[2]).some(w => w.length > 3) || !k && ORD.some(([re]) => re.test(s))) return null; /* «розкажи про X»: власний предмет репліки */
    if (Intent.about(base) || textEnts(s).some(x => x.id !== e.id) || typeof REG !== 'undefined' && REG.mediaIn(s, base).length || orgNamed(base) || /[«"“]/.test(base) || unknownNames(base).length) return null;
    if (/(^| )(ими|imi)( |$)/.test(s) && !(R && R.asp.includes('links')) || SELFISH.test(s.replace(POLITE, ' ')) || Intent.toBot(s) && !/(^| )(можеш|знаеш)( |$)/.test(s) || /(^| )(ти|ты|тебе|тебя|тоби|твои|твоя|you|your)( |$)/.test(s.replace(/(^| )(ти|ты|you) (можеш|можешь|знаеш|знаешь|can|know)/g, ' '))) return null;
    if (/[а-яіїєґa-z,;]\s+[A-ZА-ЯІЇЄҐ][а-яіїєґa-z’']{2,}/.test(base.replace(/^\S+\s+/, 'а ')) && !/^[A-Z]/.test(base)) return null; /* власна назва всередині репліки */
    if (e.kind === 'topic') { if (R && !R.rest.length && R.how !== 'zero' || !W.length && !k) return null; const tt = topic(e.top || e.id.replace(/^topic:/, '')), tw = tt ? fold(tt.t).split(' ').filter(w => w.length > 3) : [], share = a => a && a.topic && a.topic !== (tt || {}).id && (t => t && W.some(w => (' ' + fold([t.t, ...(t.q || [])].join(' '))).includes(' ' + w.slice(0, Math.max(4, w.length - 2)))) && tw.some(w => (' ' + fold([t.t, ...(t.q || [])].join(' '))).includes(' ' + w.slice(0, Math.max(4, w.length - 2)))))(topic(a.topic));
      const a = peek(base), fam = a && !a.none && !a.clarify && !a.chat, near = fam && (a.topic === (tt || {}).id || a.topic.split('-')[0] === (tt || { id: '' }).id.split('-')[0] || W.length && W.every(w => titled(w, t => t.id === a.topic)) || a._s >= .9 || /^(reg|ppl|org|med|find)/.test(a.topic)); if (near || !fam && chatOwn(a, base)) return null;
      const s2 = s.split(' ').length < 9 && tt ? base.replace(/[?!.]+$/, '') + ' ' + tt.t.toLowerCase() : null, c = s2 ? peek(s2) : null; if (c && !c.none && !c.chat && !c.clarify && (c.topic.split('-')[0] === tt.id.split('-')[0] && c.topic !== tt.id || share(c))) return { text: s2, why: 'context' };
      if (!fam && !W.length && !k) return null; const wn = withName(base, e); if (wn) return wn; return { bind: { e, ref: R || { how: 'free', type: null, pr: [], asp: [], rest: W }, free: 1 }, why: 'bound' }; }
    /* займенник іншого роду після людини («хто створив її?») або запитання, яке буває лише про установу: організація з перевіреного запису людини */
    if (e.kind === 'person') { const G = R && R.how === 'pron' ? R.pr.filter(g => g === 'f' || g === 'm') : [], other = G.length && !fitsG(e, G), inst = /(^| )(хто|кто|who|ким|кем|коли|когда)( \S+){0,2} (засну\S*|створ\S*|основал\S*|создал\S*|founded|created)( |$)/.test(s) && !Intent.aspects(s).some(z => z.priv);
      if (other || inst && !/^(що|шо|что|what)/.test(s)) { const O = placesOf(e, 'organization'); if (O.length === 1) e = O[0]; else if (other) return ask1(WHAT_Q, 'pronoun_unresolved'); } }
    const S = e.sub && THREAD.S.find(z => z.n === e.n), fam = t => S && S.id.test(t.id), proj = t => THREAD.S.some(z => z.id.test(t.id));
    if (!k && W.some(w => titled(w, t => !fam(t) && !proj(t) && !/^(ppl|org|med|w)-/.test(t.id)))) return null;
    if (S) { const r0 = resolve(base); if (r0 !== base) { const a = peek(r0); if (isAbout(e, a)) return null; } const a = peek(base); if (isAbout(e, a) && a._s >= .5) return null; }
    if (!k) { const a = peek(base); if ((!R || R.how === 'zero' && R.rest.length) && chatOwn(a, base)) return null; if (a && !a.chat && !a.none && !a.clarify && a._s >= .8 && !proj(a.topic ? { id: a.topic } : { id: '' })) return null; if (e.sub) { const wn = withName(base, e); if (wn) return wn; } }
    return { bind: { e, ref: R || { how: 'free', type: null, pr: [], asp: [], rest: W }, free: 1 }, why: 'bound' }; }
  // чистий розбір репліки: нічого не змінює. Повертає план { said, base, d, query, ready, excluded, missing, lang }
  //   d: { text } переписане запитання, { a } уточнення чи чесне «немає даних», { aspect, e } аспект про людину, { multi } кілька сутностей,
  //      { go, e } тема з тієї самої нитки, { k, e } продовження, яке треба перевірити; set: зміни пам'яті, які ask() застосує після відповіді
  const named2 = t => typeof REG !== 'undefined' && REG.latin ? REG.latin(t) : t; /* повні імена латиницею → назва з каталогу */
  function prepare(text) { text = String(text || ''); const ex = care ? null : Intent.exclusion(text), fr0 = care || ex ? null : Intent.frame(text), fr = fr0 && (!fr0.own || textEnts(fold(fr0.q)).length || /(^| )(ими|imi|институт\S* масов\S*)( |$)/.test(fold(fr0.q))) ? IMI_NORM(fr0.q) : null, base = named2(ex ? ex.rest : fr || text); /* fr: вступ «я працюю над статтею про …» не є предметом запитання */
    const out = ex ? exclEnts(ex.out) : []; EXCL = new Set(out.map(e => e.id)); let d = null;
    /* предмет названо в самій репліці, а далі посилання на нього: розбираємо її як першу в розмові, щоб займенник не потягнувся до давнішої сутності (етап 2t) */
    const inr = care || ex || typeof Intent.inner !== 'function' ? null : Intent.inner(base);
    // політика (policy.js): секрети вище за все; приватне й уточнення з dialog вище за маршрути; ризикові маршрути відповідають лише локальними шаблонами
    const pol = care || typeof Policy === 'undefined' ? null : Policy.decide(base, lastEnv && lastEnv.ruleIds);
    const cm = care || pol && pol.rule === 'POL-SECRET' ? null : cmdOf(base), frame = care ? null : dlgRead(base);
    const V = mem.vis; // хід перед командою був уточненням, «немає даних» чи розмовою: продовжуємо саме його, а не старішу відповідь
    if (cm && V && V.k !== 'answer') { const t = V.x ? `Про «${V.x}» у моїх перевірених джерелах нічого немає, тож розповісти більше не можу. Уточніть, будь ласка, кого чи що ви маєте на увазі, або я пошукаю згадки в матеріалах ІМІ.`
        : V.k === 'clarify' && V.p ? (/^Уточніть/.test(V.p) ? V.p : 'Спершу уточніть, будь ласка. ' + V.p)
        : V.k === 'none' ? 'До попереднього запитання в мене немає перевірених даних, тож розповісти детальніше не можу. Уточніть, будь ласка, що саме вас цікавить.' : 'Уточніть, будь ласка, що саме розповісти детальніше чи пошукати?';
      d = ask1(t, 'continuation_after'); d.a.next = V.next; d.a._x = V.x; if (mem.wait && mem.wait.turn === mem.turn) d.set = { wait: { ...mem.wait, turn: mem.turn + 1 } }; }
    else if (cm) { const P0 = lastAns && lastAns.responseMode === 'answer' ? lastAns : null;
      d = P0 || ctx ? { expand: cm.k, ok: canVary(P0), q: lastQ || (P0 && P0.asked) || '', why: cm.k === 'shorten' ? 'shorten' : 'expand' } : ask1('Уточніть, будь ласка, що саме розповісти детальніше чи пошукати?', 'continuation_unresolved'); }
    else { const mm = care || pol && pol.rule === 'POL-SECRET' ? null : nameMismatch(base); // явне інше ім'я з відомим прізвищем: уточнення, а не чужа біографія (етап 2c)
      if (mm) { d = ask1(`Людини на ім'я «${mm.x}» у моїх перевірених джерелах немає, і вигадувати не буду. Є ${mm.n}, але ім'я інше. Якщо йдеться про цю людину, натисніть підказку нижче.`, 'entity_mismatch'); d.a.next = [mm.q]; d.a.missingEntityIds = ['unknown:' + mm.x]; d.a._x = mm.x; EXCL = new Set(); }
      else if (!care && !ex && !inr && !(pol && (pol.rule === 'POL-SECRET' || pol.risk === 'high')) && (d = dlgPlan(base, fold(base), frame) || retPlan(base) || trendPlan(base, fold(base)) || cmpPlan(base, fold(base)) || runsPlan(base, fold(base)) || yearsPlan(base, fold(base)) || yearPlan(base, fold(base)) || situPlan(base, fold(base)) || relPlan(base, fold(base)) || ordGroup(base, fold(base)) || barePlan(base, fold(base)) || rightsPlan(base, fold(base)) || whyPlan(base, fold(base)) || whoPlan(base, fold(base)) || kinPlan(base, fold(base)) || fixPlan(base) || groupPlan(base, fold(base)) || ordAgain(base, fold(base)) || givenPlan(base, fold(base)) || listPlan(base, fold(base)))) { /* виправлення предмета й множина вже названих: раніше за решту розбору */ }
      else { const m0 = mem; if (inr) mem = { ...fresh(), turn: m0.turn }; try { d = care || pol && pol.rule === 'POL-SECRET' ? null : dialog(base); } finally { mem = m0; EXCL = new Set(); } if (inr && d && d.a && d.why === 'pronoun_unresolved') d = null; } }
    /* прив'язка продовження (етап 2t). Вирази dialog() з власною відповіддю (аспекти, пари, вибір з уточнення) лишаються; невідому ціль перевіряємо першою.
       Пошук матеріалів («які її статті?») отримує назву цілі й іде звичайним шляхом */
    if (!cm && !care && !inr && !(d && (d.fin || d.set && d.op || /^(corrected|plural|bound)$/.test(d.why || '') && (d.bind || d.multi))) && !(pol && (pol.rule === 'POL-SECRET' || pol.risk === 'high')) && !(d && /^(entity_mismatch|clarified)$/.test(d.why || ''))) { const s1 = fold(base), bd = bind(base, s1);
      /* назву сказано раніше за займенник у тій самій репліці («а Білий список, він бере радіо?»): займенник указує на неї, а не на попередній предмет */
      if (bd && bd.e && frame && frame.names.length === 1 && frame.names[0].id !== bd.e.id && frame.names[0].n !== bd.e.n && !IMISUB.test(s1) && frame.pro > frame.at0) { bd.e = frame.names[0]; delete bd.q; }
      const weak = !d || d.text && !/^(ordinal|known_entity|continuation)$/.test(d.why) || d.a && /^(pronoun_unresolved|continuation_unresolved|unknown_referent)$/.test(d.why) || d.why === 'context_no_info' && bd && bd.e && d.ids && d.ids[0] && (d.ids[0].id !== bd.e.id || !bd.e.sub && bd.e.kind !== 'person') || d.why === 'continuation' && bd && bd.e && (!bd.e.sub || d.e && d.e.id !== bd.e.id); /* «хто нею керує?» після організації: ціль організація, а не людина того самого роду */
      if (bd && Intent.ref(base).there && (d || bd.e && bd.e.sub)) { /* «як туди потрапити?» про Білий список чи Медіабази має власні відповіді */ }
      else if (bd && (bd.unk || weak)) { if (bd.a) d = bd; else if ((ART.test(s1) || /(^| )(знаиди|наиди|пошукаи|поищи|find|search|новин\S*|новост\S*|news)( |$)/.test(s1)) && !(/^(а |и |і |and |but |але |но )?(why|can|could|may|should|is|are|does|do|did|am|чому|почему|чи|можна|можно|нащо|зачем)( |$)/.test(s1) && !/(^| )(знаиди|наиди|пошукаи|поищи|find|search|show|покажи|покажит\S*)( |$)/.test(s1))) /* «can I complain to them about an article?» питає про дію, а не просить добірку статей */ d = d && d.text ? d : bd.e.kind === 'person' ? aboutEnt(bd.e, base, 'bound') : { text: 'Знайди матеріали про «' + bd.e.n + '»', why: 'bound' }; else d = { bind: bd, why: 'bound', was: d }; } }
    /* уже згадану організацію, медіа чи проєкт названо лише словом з назви («повернімось до центру», «а спілка?») */
    if (!d && !cm && !care && !pol && !inr) { const own = Intent.content(base); if (own.length === 1 && own[0].length > 4 && !Intent.about(base) && !orgNamed(base) && !(typeof REG !== 'undefined' && REG.mediaIn(fold(base), base).length) && !textEnts(fold(base)).length) { const w = own[0], M = mem.ents.filter(e => !/^(person|topic)$/.test(e.kind) && fold([e.n, ...(e.sub ? [] : [].concat((cardOf(e) || {}).o || [])).map(x => String([].concat(x)[0]).split(/ це | \(|, /)[0])].join(' ')).split(' ').some(x => x.length > 4 && x.slice(0, Math.max(5, x.length - 2)) === w.slice(0, Math.max(5, x.length - 2)))); if (M.length === 1) d = { bind: { e: M[0], ref: { how: 'demo', type: null, pr: [], asp: [], rest: [] } }, why: 'bound' }; } }
    if (!d && !cm && !care && !ex && !pol && !inr) d = yearPlan(base, fold(base)) || baroPlan(base) || bothPlan(base, fold(base)) || timePlan(base, fold(base)) || placePlan(base, fold(base)) || mentionPlan(base, fold(base)) || contPlan(base, fold(base)) || lastPlan(base, fold(base));
    /* чисте продовження («А хто це робить?»), ціль якого не визначена: відповідь про сутність, якої в розмові не було, це підміна */
    const guard = !d && !inr && !cm && !care && !pol && (() => { const R = Intent.ref(base); return !!R && R.how !== 'demo' && !R.rest.length && (mem.ents.length > 0 || R.how !== 'zero' && R.asp.length > 0) && !textEnts(fold(base)).length; })();
    // самоідентифікація (self.js): запитання про сам бот відповідає одна база фактів, без пошуку в архіві. Секрети й ризикові правила вищі
    const sk = typeof Self === 'undefined' || care || d && (d.a || d.aspect || d.multi || d.op || d.bind && (d.bind.ref.asp.includes('know') || !/(^| )(ти|ты|тебе|тебя|тоби|you|your)( |$)/.test(fold(base)))) || pol && (pol.rule === 'POL-SECRET' || pol.risk === 'high') ? [] : Self.match(fold(base));
    if (sk.length) d = { self: sk };
    else if (pol && !(d && (d.a || d.aspect || d.bind || d.op))) d = { ...(d || {}), policy: pol };
    // структуровані факти першими: число Барометра за конкретний період відповідає facts.js, а не перший знайдений матеріал архіву
    if (!d && !pol && typeof Facts !== 'undefined') { const x = slots(base);
      if ((x.years.length || x.month) && /(порушен|нарушен|violat|барометр|barometer)/.test(x.s) && x.years.concat(x.month ? [2026] : []).some(y => y >= 2019)) d = { facts: 'baro' }; }
    const dz = care ? null : dangerOf(fold(base), base); /* безпековий намір: Proof, Finder і архів не випереджають допомогу (етап 2s) */
    const F = SF(text), hot = hotFrame(F); if (hot && d && !/^POL-SECRET$/.test(pol && pol.rule || '')) d = null; /* небезпека важливіша за продовження, вибір сутності й довідку */
    const pr = !hot && !care && !(pol && pol.risk === 'high') && typeof Proc !== 'undefined' && !(dz && dz.now && dz.type !== 'ambiguous' && (Intent.acute(base) || procRead(base) === 'file')) ? procRead(base) : null, dl = !hot && !care && !pol && !pr && typeof Self !== 'undefined' && Self.daily ? dailyOf(fold(base), base) : null;
    if (pr) d = { proc: pr }; else if (dl) d = { daily: dl };
    const ready = hot || !!(pr || dl) || !!(d && (d.a || d.aspect || d.bind || d.op || d.self || d.facts || d.expand && (d.ok || !d.q) || d.policy && pol.risk === 'high')) || !!(dz && /^(personal|other|ambiguous|other_danger|harm)$/.test(dz.type)) || !!evNext(text);
    return { said: text, base, frame, guard, framed: !!fr, mem, turn: mem.turn, d, own: !d && !!frame && !!frame.attr && !frame.short && frame.names.some(e => !e.sub), query: d && d.text ? d.text : d && d.expand && d.q ? d.q : ready || inr || !d && frame && frame.attr && !frame.short && frame.names.some(e => !e.sub) ? base : resolve(base), inner: inr, ready, excluded: out, missing: d && d.missing || [], lang: Intent.lang(text) }; }
  // кого виключили словами «не про ...»: названі люди, проєкти, організації та вже згадані сутності з таким іменем
  function exclEnts(t) { const s = fold(t), ws = s.split(' ').filter(Boolean), out = [...textEnts(s), ...mem.ents.filter(e => e.kind !== 'topic' && (knows(ws)(e) || fold(e.n).includes(s)))]; return out.filter((e, i) => out.findIndex(z => z.id === e.id) === i); }
  // дешеве розпізнавання посилань до пошуку. Чиста функція: зміни пам'яті лише в полі set
  const PERSON_REQ = /(розкаж|расскаж|раскаж|покаж|детал|докладн|подробн|(^| )(хто|кто|who)( |$)|чим|чем|роби|дела|заима|заним|працю|работ|посад|должн|tell|show|does|work|материал|статт|стате|(^| )стати( |$)|писал|пише|публикац|article)/;
  function dialog(text) {
    const s = fold(text), raw = ' ' + text.toLowerCase().replace(/[^a-zа-яіїєґ' ]+/g, ' ') + ' ', rt = raw.trim(), ws = s.split(' ').filter(Boolean); if (!ws.length || CRISIS.test(s)) return null; // довжина не вимикає обов'язкових правил (етап 2)
    const long = ws.length > 12; // довжина вимикає лише евристики коротких продовжень, а не розбір людей, аспектів і неоднозначних займенників
    const P = mem.ents.filter(e => e.kind === 'person' && !EXCL.has(e.id)), kn = P.filter(knows(ws)), nm0 = latinNames(text, catalog(s)).filter(e => !EXCL.has(e.id)), nm = nm0.length ? nm0 : kn, pr = ['f', 'm'].filter(g => THREAD.PRON[g].test(s) || EN_PRON[g].test(rt)), plural = PL.test(s) || EN_PRON.p.test(rt);
    // відповідь на наше уточнення: лише порядкове слово чи ім'я («першу», «Дячук», «про Романюк», «the first one»). Будь-що інше закриває уточнення
    if (mem.wait && mem.wait.turn === mem.turn && ws.length <= 5) { const W = mem.wait.ids.map(entById).filter(Boolean), o = ORD.find(([re]) => re.test(s));
      const nameOnly = ws.every(w => ORD_FILL.test(w) || W.some(e => knows([w])(e) || fold(e.n).split(' ').some(n => n.length > 3 && w.startsWith(n.slice(0, Math.max(4, n.length - 2))))));
      const kw = W.filter(knows(ws)), pick1 = o ? bareOrd(s) && W[o[1] < 0 ? W.length - 1 : o[1]] : nameOnly && (nm.length === 1 && W.find(e => e.id === nm[0].id) || kw.length === 1 && kw[0]);
      if (pick1) return aboutEnt(pick1, mem.wait.text || mem.wait.q || '', 'clarified'); }
    // уже згадана людина лише на прізвище: «а Земляна?»
    if (!nm0.length && kn.length === 1 && ws.length <= 3 && !pr.length && !plural) return { text: kn[0].q || kn[0].n, why: 'known_entity' };
    // дві й більше названих людей (з PEOPLE чи з реєстру): картка на кожну, якщо немає окремої відповіді про пару. Ім'я, якого немає в джерелах, позначаємо як відсутнє
    // аспект (освіта, попередня робота, приватне) розпізнаємо раніше за перелік людей і застосовуємо до всіх, про кого питають.
    // Займенник «ей» лише разом з аспектом, бо «ей» буває й вигуком
    const ks = Intent.aspects(s), prA = pr.length ? pr : ks.length && /(^| )еи( |$)/.test(s) ? ['f'] : [];
    const realPr = ['f', 'm'].some(g => THREAD.PRON[g].test(s.replace(DEMO, ' '))) || EN_PRON.f.test(rt) || EN_PRON.m.test(rt) || prA !== pr;
    const lastFit = mem.last.map(entById).filter(e => e && e.kind !== 'topic' && !EXCL.has(e.id) && prA.some(g => e.g === g || e.g === 'n' && g === 'm'));
    const amb = () => ({ ...ask1('Ви маєте на увазі ' + lastFit.map(ACC).join(' чи ') + '?', 'ambiguous_referent', []), set: { wait: { ids: lastFit.map(e => e.id), q: strip(text), text, turn: mem.turn + 1 } } });
    const miss = nm0.length && (CMP.test(s) || ks.length) ? unknownNames(text) : [];
    // загальне «досвід, кар'єра» однієї названої людини без явного «до ІМІ, раніше» і без записів про попередню роботу: звичайний шлях картки (як до 1.2), не аспект
    // (для займенника аспект лишається, а aspectAnswer дає ту саму картку)
    const plain = T => T.length === 1 && ks.every(k => k.k === 'career') && !BEFORE.test(s) && !factsOf(T[0], 'career').length;
    if (ks.length) { const person = e => e && e.kind === 'person';
      if (nm0.length) { const T = nm0.filter(person); if (T.length && !plain(T)) return { aspect: ks, ents: T, missing: miss, why: 'aspect' }; }
      else if (plural) { const T = pairOf().filter(person); if (T.length >= 2) return { aspect: ks, ents: T, why: 'plural' }; }
      else if (prA.length) { if (lastFit.length >= 2 && realPr) return amb(); const e = current(prA); if (person(e)) return { aspect: ks, ents: [e], why: 'aspect' }; if (realPr && !P.length) return ask1(WHO_Q, 'unknown_referent'); }
      else if (kn.length === 1 && !long && !plain(kn)) return { aspect: ks, ents: kn, why: 'aspect' }; }
    /* «Порівняй її з Оксаною Романюк»: займенник і названа людина разом */
    if (CMP.test(s) && nm.length === 1 && pr.length) { const e = current(pr.filter(g => P.some(z => z.id !== nm[0].id && fitsG(z, [g])))), T = P.filter(z => z.id !== nm[0].id && fitsG(z, pr)).sort((a, b) => b.turn - a.turn)[0] || e; if (T && T.kind === 'person' && T.id !== nm[0].id) return { multi: [T, nm[0]], soft: 1, pairQ: 'Порівняй ' + T.n + ' і ' + nm[0].n, missing: miss, why: 'multi_entity' }; }
    if ((!long || CMP.test(s)) && (nm.length >= 2 || nm0.length && miss.length) && !pr.length) return { multi: nm, soft: 1, missing: miss }; // явне порівняння («різниця між X та Y») і в довгому запиті
    // «порівняй їх», «що з ними зараз»: дві останні сутності
    if (plural && !nm0.length && !long && ws.length <= 8) { const L = pairOf(), top = current([]);
      if (L.length >= 2 && /(^| )(мижд? ними|между ними|between them|обое|обидв\S*|оба|обе|both|кожн\S* з них|кажд\S* из них)( |$)/.test(s)) return { multi: L, why: 'plural' }; /* «обоє розслідувачі?»: картка на кожного */
      if (L.length >= 2 && !(top && /^(p|i)$/.test(top.g) && !L.includes(top))) { if (CMP.test(s)) return { multi: L, soft: 1, pairQ: 'Порівняй ' + L.map(e => e.n).join(' і '), why: 'plural' };
        if (/(розкаж|расскаж|раскаж|детал|докладн|подробн|билше|болше|(^| )(ще|еще)( |$)|(^| )(хто|кто)( |$)|чим|чем|роби|дела|заима|заним|працю|работа|посад|должн|tell|more|about|who|what|does|work|do( |$))/.test(s + ' ') || CONT.some(([k, re]) => k === 'now' && re.test(s)) || /(зараз|сеичас|тепер|now)/.test(s)) return { multi: L, why: 'plural' }; }
      else if (CMP.test(s) && top && /^(organization|media|project)$/.test(top.kind) && textEnts(s).filter(e => e.kind !== 'person' && e.id !== top.id).length === 1) return { multi: [top, textEnts(s).find(e => e.kind !== 'person' && e.id !== top.id)], soft: 1, why: 'plural' };
      else if (CMP.test(s) && L.length < 2 && !(top && /^(p|i)$/.test(top.g))) return ask1('Кого саме порівняти? Назвіть, будь ласка, обох.', 'plural_unresolved'); }
    // порядковий номер: «розкажи про першу», але не «про першу світову війну» чи «останні новини ІМІ». Перелік лише з останніх реплік одного класу
    const o = !nm.length && ws.length <= 7 && ORD.find(([re]) => re.test(s));
    if (o && (!bareOrd(s) || (mem.named || []).length > 1 && mem.named.every(e => e.kind !== 'person') && s.split(' ').some(w => /^(чим|чем|хто|кто|де|где|what|who|where)$/.test(w)))) { const z = ordBind(text, s, o); if (z) return z; }
    if (o && bareOrd(s)) { const fem = /(перш(у|а|ои|ая|ую|ою)|друг(у|а|ои|ая|ую|ою)|трет(ю|я|ою)|останн(ю|я|ои|ою)|перв(ую|ая|ои)|втор(ую|ая|ои)|последн(юю|яя|еи))( |$)/.test(s), mas = /(перш|друг|трет|останн|перв|втор|последн)(ого|ии|ым|им|ому|его|ему)( |$)/.test(s);
      const live = e => e.turn > (mem.cut || 0) && !EXCL.has(e.id), lp = P.filter(live), base0 = lp.length ? lp : mem.ents.filter(e => e.kind !== 'topic' && live(e)), L = base0.every(e => e.kind !== 'person') ? base0 : base0.filter(e => !fem && !mas || fitsG(e, [fem ? 'f' : 'm'])); /* для продуктів рід порядкового слова не важить */
      if (!L.length && !(mem.unks || []).length) return { ...ask1(WHO_Q, 'ordinal_unresolved') };
      /* перелік складають і названі, яких немає в джерелах: «перший» може бути саме невідомим */
      const N = [...L.map(e => ({ e, t: e.t0 || e.turn })), ...(mem.unks || []).filter(u => u.kind === 'person' && u.turn > (mem.cut || 0) - 1).map(u => ({ u, t: u.turn }))].sort((a, b) => a.t - b.t), it0 = N[o[1] < 0 ? N.length - 1 : o[1]]; if (it0 && it0.u) return unkAsk(it0.u);
      const e = it0 ? it0.e : null; if (!e) return { ...ask1(WHO_Q, 'ordinal_unresolved') };
      const more = /(детал|докладн|подробн|билше|болше|(^| )(ще|еще)( |$)|more)/.test(s); if (e.kind !== 'person' && !e.sub) { return { bind: { e, ref: { how: 'demo', type: null, pr: [], asp: more ? ['more'] : [], rest: [] }, plain: more ? 0 : 1, q: e.q, why: 'ordinal' }, why: 'ordinal' }; } return { text: more ? e.n + ' детальніше' : e.q || e.n, why: 'ordinal' }; }
    // короткі продовження без нового предмета: працюємо з поточною сутністю. Спершу шукаємо відповідь у знаннях про неї, і лише коли їх немає, кажемо про це в межах теми
    const ck = !nm0.length && ws.length <= 8 && CONT.find(([k, re]) => re.test(s) && (k === 'before' || k === 'next' || k === 'now' && !plural || pr.length || /(^| )(it|this)( |$)/.test(rt)));
    if (ck) { const k = ck[0], e = current(pr); if (!e) return pr.length ? null : ask1('Уточніть, будь ласка, про що саме йдеться?', 'continuation_unresolved');
      if (e.sub) { const S = THREAD.S.find(z => z.n === e.n), y = mem.period && mem.period[0];
        if (k === 'before' && /^Барометр/.test(e.n) && y) return { text: 'Барометр свободи слова за ' + (y - 1) + ' рік', why: 'continuation' };
        if (S && S.map.some(m => m[0].test(s))) return null; // нитка розмови знає відповідь
        if (k === 'now' && S) { const m = S.map.find(m => /зараз|останн/i.test(m[1])); if (m) return { text: m[1], why: 'continuation' }; }
        const f = S && subjFact(S, k); if (f && f !== e.top) return { go: f, e, why: 'continuation' };
        return noInfo(e, k); }
      if (e.kind === 'person') { if (k === 'now') return { text: e.q + (/^reg-p/.test(e.top) ? ' зараз' : ''), why: 'continuation' }; if (k === 'boss' && ENT(e.id)) return { text: e.n + ' хто керівник', why: 'continuation' };
        if (k === 'before' && factsOf(e, 'career').length) return { aspect: Intent.ASPECTS.filter(z => z.k === 'career'), ents: [e], why: 'continuation' }; return noInfo(e, k); }
      if (e.kind === 'organization' && k === 'boss') return { text: 'Хто керує ' + e.n + '?', why: 'continuation', k, e };
      if (e.kind === 'organization' && k === 'now') return { text: e.q, why: 'continuation' };
      return noInfo(e, k); }
    if (!prA.length) return null;
    const fit = P.filter(e => fitsG(e, prA));
    // «про неї і про Ірину Земляну»: дві людини, дві картки
    if (!long && /(^| )(и|та|and|а також|також)( |$)/.test(s)) { const ref = [...fit].sort((a, b) => b.turn - a.turn).find(e => !nm.some(p => p.id === e.id));
      if (ref && nm.length) return { multi: [ref, ...nm.filter(p => p.id !== ref.id)] };
      const other = ref && s.replace(/^.*?(^| )(и|та|and|а також|також) (про |о |об |about )?/, '').trim(); // друга людина з реєстру: «про нього і про Яну Машкову»
      if (other && other.split(' ').length <= 4 && !THREAD.PRON.f.test(other) && !THREAD.PRON.m.test(other)) return { multi: [ref], extra: other }; }
    if (nm.length) return null;
    // у попередній репліці дві сутності того самого роду: однаково українською, російською й англійською питаємо, кого саме, ще до пошуку в архіві.
    // Вказівні слова («ця медіабаза») займенником про людину не вважаємо
    // у довгій репліці займенник рахуємо зверненням до людини, лише коли саме про людину й питають (матеріали, робота, «розкажи»)
    if (lastFit.length >= 2 && realPr && (!long || PERSON_REQ.test(s + ' ' + rt))) return amb();
    // «Tell me more about her»: англійський займенник
    if (EN_PRON[prA[0]] && EN_PRON[prA[0]].test(rt) && !THREAD.PRON[prA[0]].test(s) && (!long || ART.test(s))) { const e = current(prA); if (!e || e.kind === 'topic') return { ...ask1(WHO_Q, 'pronoun_unresolved') }; if (e.kind === 'person' && ART.test(s)) return aboutEnt(e, text, 'pronoun'); return { text: (e.kind === 'person' ? e.n : e.q || e.n) + (/(more|detail)/.test(rt) ? ' детальніше' : ''), why: 'pronoun' }; }
    // займенник про людину з реєстру, організацію чи медіа: «Що робить він?» після Дениса Бігуса. Людей ІМІ й теми ІМІ веде resolve()
    const e = current(prA), S = e && e.sub && THREAD.S.find(z => z.n === e.n), seen = e && past.slice(-4).some(p => p.t === e.top || S && S.id.test(p.t || ''));
    if (e && S && !seen) { const m = S.map.find(m => m[0].test(s)); return m ? { text: m[1], why: 'pronoun' } : null; } // тема прийшла з пошуку в архіві, нитка розмови про неї не знає
    if (e && (/^(reg-p|reg-o|media)/.test(e.id) || e.kind === 'person' && !seen) && (ws.length <= 9 || e.kind === 'person' && ART.test(s))) return aboutEnt(e, text, 'pronoun');
    return null;
  }
  // відповіді, які дали пошук в архіві (Finder), перевірка тверджень (Proof) чи архів (Archive) ще до Engine.ask(): теж запам'ятовуємо
  const SUBJ = [[/(бил\S* спис|белы\S* спис|white ?list)/, 'wl'], [/(^| )(мап[аиуое]|мапи|map)( |$)|рекомендован\S* медиа/, 'map'], [/барометр/, 'baro'], [/медиа ?баз/, 'base'], [/(slapp|слап)/, 'slapp'], [/джинс/, 'dzh']];
  /* медіа Білого списку, названі в реченні малими літерами чи латиницею. Назви, що є звичайними словами («Тексти», «Рубрика», «Ґрати», «Еспресо»), сюди не входять */
  const MEDIA_W = [['бабел(?:ь|я|ю|ем|и)?|babel', 'med-2'], ['радио свобод[аиуы]|radio svoboda', 'med-3'], ['hromadske', 'med-4'], ['украинск\\S* правд[аиуы]|ukrain?s?k\\S* pravd\\S*', 'med-5'], ['nv|нв', 'med-6'], ['lb ua', 'med-8'], ['укринформ\\S*|укрин?форм\\S*|ukrinform', 'med-9'], ['громадськ\\S* радио|громадск\\S* радио', 'med-11'], ['украинськ\\S* тижд\\S*|украинск\\S* тижд\\S*', 'med-12'], ['zn ua', 'med-13'], ['слово и дило', 'med-15'], ['frontliner|фронтлаинер', 'med-17'], ['суспилн\\S* новин\\S*', 'med-0'], ['суспилн(?:е|ого|ому|им)(?= (?:це|то|ето|канал|финанс\\S*|державн\\S*|хто|кто) )|(?:а |и )суспилне$|^суспилне$|(?:про|на|в|у) суспилн(?:е|ому)$', 'org-susp']].map(([r, id]) => [new RegExp('(^| )(?:' + r + ')( |$)'), id]);
  const senseOrg = s => /(^| )(го|нго|громадск\S*|организаци\S*|обеднан\S*|хто так\S*|що таке|что такое|гармаш|чернивц\S*|черновц\S*|словянск\S*|славянск\S*|6262|0372|umba|знаиди|розкажи про|расскажи о)( |$)/.test(s) && !/(чи мае|не мае)/.test(s);
  function textEnts(s) { const out = catalog(s), OI = typeof REG !== 'undefined' && REG.orgsAt ? REG.orgsAt(s) : [];
    let o = ORGS.find(o => new RegExp(o.re).test(s)); /* довша точна назва з реєстру сильніша за слово всередині неї: «Internews International» не «Інтерньюз-Україна» */ if (o) { const m = new RegExp(o.re).exec(s), x = OI.find(x => x.at <= m.index && x.at + x.len >= m.index + m[0].trim().length && x.len > m[0].trim().length + 3), e = x && orgNamed(x.n); if (e && e.id !== o.id) o = null; }
    if (o && o.id === 'org-sense' && !senseOrg(s)) o = null; /* «чи має сенс скаржитися»: звичайний вислів, а не організація */
    if (o) out.push(...entsOf({ topic: o.id }));
    for (const [re, id] of SUBJ) if (re.test(s)) out.push(...entsOf({ topic: id }));
    for (const x of OI) { const e = orgNamed(x.n), m = o && new RegExp(o.re).exec(s); if (e && !out.some(z => z.id === e.id || z.n === e.n) && !(m && x.at < m.index + m[0].length && m.index < x.at + x.len)) out.push(e); }
    for (const [re, id] of MEDIA_W) if (re.test(s)) out.push(...entsOf({ topic: id }));
    const inName = e => e.kind === 'person' && out.some(o => /^(organization|media)$/.test(o.kind) && (' ' + fold(o.n) + ' ' + fold(translit(o.n)) + ' ').includes(fold(e.n).split(' ').pop()) && !(' ' + s + ' ').replace(' ' + fold(o.n) + ' ', '  ').includes(fold(e.n).split(' ').pop().slice(0, -1))); /* «Bihus.Info»: прізвище всередині назви людиною не є */
    return out.filter((e, i) => out.findIndex(z => z.id === e.id) === i && !inName(e)); }
  function hear(text, a, again, plan) { if (!a) return a; redo = 0; score = 1; rival = 0; ctxAt = ctx; if (again) mem.turn = Math.max(0, mem.turn - 1);
    const P = plan && plan.said === (text || '') ? plan : prepare(text || ''); cur = P;
    const s = fold(P.base), r = fold(P.query || ''), es = textEnts(s); for (const e of r !== s ? textEnts(r) : []) if (!es.some(z => z.id === e.id)) es.push(e);
    note(text || '', a, es.length ? es : [{ id: 'topic:' + (a.topic || 'find'), n: a.title || 'пошук у матеріалах ІМІ', g: 'x', kind: 'topic', q: null, top: a.topic || 'find' }]);
    return sign(a, a.topic === 'find' || a.find || a.arch ? 'search' : 'match'); }
  // те саме запитання з урахуванням пам'яті, без побічних змін: для пошуку в архіві, який іде перед Engine.ask()
  const refer = text => prepare(text).query;
  // нічого не знайшли, а в запитанні займенник без зрозумілого адресата: питаємо, про кого
  function whoAsk(text) { const s = fold(text), raw = text.toLowerCase(); if (named(s).length || s.split(' ').length > 10) return null;
    const pr = ['f', 'm'].filter(g => THREAD.PRON[g].test(s) || EN_PRON[g].test(raw)); if (!pr.length || !/(розкаж|расскаж|раскаж|детал|докладн|подробн|билше|болше|(^| )(ще|еще)( |$)|(^| )(хто|кто)( |$)|чим|чем|роби|дела|заима|заним|працю|работа|посад|должн|знаеш|знаешь|tell|more|about|who|what|does|work|do( |$)|keru|очолю|керуе|кериву|руковод)/.test(s + ' ' + raw)) return null;
    if (mem.ents.some(e => e.kind !== 'topic' && fitsG(e, pr)) || s.split(' ').length > 8) return null; return ask1(pr.includes('f') ? WHO_Q : 'Уточніть, будь ласка, про кого або про що саме йдеться?', 'pronoun_unresolved'); }
  // кілька сутностей в одному запитанні: картка на кожну. Про відсутніх у джерелах кажемо прямо
  function cards(E, extra, missing) { const parts = [], as = [...E.map(e => e.q || e.n), ...(extra ? [extra] : [])].map(q => { ctx = null; const a = ask0(q); if (a && !a.none && !a.chat && ctx && ctx.t && ctx.t.id === a.topic) parts.push(pack(ctx)); return a; }), ok = as.filter(a => a && !a.none && !a.chat);
    const miss = (missing || []).map(n => ({ p: `Про ${n} у моїх перевірених джерелах даних немає, а вигадувати не буду.` }));
    if (!ok.length) { const z = ask0(E.map(e => e.n).join(' і ')); if (z && miss.length) z.blocks = [...(z.blocks || []), ...miss]; return z; }
    const a = { ...ok[0], blocks: [...ok.flatMap(x => x.blocks), ...miss], src: [...new Set(ok.flatMap(x => x.src || []))], next: [], offer: undefined, multiMiss: ok.length < as.length || miss.length > 0 }; delete a.offer;
    if (parts.length === ok.length) { a.recipe = parts; if (miss.length) a.recipeMiss = miss.map(b => b.p); } return a; }
  // ——— пам'ять розмови, тексти у файлі talkback.js
  let past = []; // останні репліки: u текст людини, t тема, n назва, k чим закінчилася відповідь, next кнопки
  const NT = { test: s => /(^| )(мап|бил(ии|ого|ому) спис|барометр|медиабаз|джинс|стандарт|редакц|журналист)/.test(s) };
  const tail = a => { const b = (a.blocks || []).filter(b => b.p), l = b.length ? b[b.length - 1].p : ''; return a.offer || (/\?[^?.!]{0,4}$/.test(l) ? l.split(/(?<![.!?])[.!?]+\s+/).slice(-1)[0] : ''); };
  function kind(a) {
    const t = fold(tail(a)); if (!t) return '';
    if (/(про що|з чого почн|з чого почат|куди (рушаемо|звертаемо|рухаемос)|що (шукаемо|шукаете|робитимемо|дали|ще|будемо робити)|чим (можу|допомогти|зам?иматимемос|займемос|стати)|про кого|питаите|яку тему|котрус|до чого поверн|вас цикавит|куди дали|що розповисти|чого бажаете|продовжуемо|який накази|яки будут)/.test(t)) return 'topic';
    if (/(як (ви|ваш|вам|у вас|минае|минув|настри|справи|ся)|а (ви|ваши|у вас) як|у вас як|а ваши)/.test(t)) return 'how';
    if (/(що стало|що трапил|розкажете|розказати|поделит|що саме|хочете розказ)/.test(t)) return 'tell';
    return 'open';
  }
  const remember = (u, a) => { if (!a) return a; const w = /^w-/.test(a.topic || ''); past.push({ u: u.trim().slice(0, 160), t: a.topic, part: ctx && ctx.t.id === a.topic ? ctx.t.part : undefined, n: a.title || (w && topic(a.topic) ? topic(a.topic).t : ''), k: kind(a), q: tail(a).slice(0, 200), src: (a.src || []).length, next: (a.next || []).slice(0, 4) }); past = past.slice(-8); return a; };
  // коротка репліка, яка має сенс лише разом із попередньою
  const LIFE_HOW = s => { if (typeof LIFE === 'undefined' || care) return null; const f = LIFE.find(s); return f && f.t.how.length && f.n > 9 && /^(а |и |ну )?(як|как|що|что|куди|куда|порад|посовет|скилки|сколько|чим|чем)/.test(s) ? life(s, s.split(' ')) : null; };
  // житейські фрази з life.js. sure: беремо лише тоді, коли знайомі слова покривають майже всю фразу
  const LOOSE = /^(hi|me-(doing-\w+|mycity|okay|human2|any|what|no|yes|land|weather|bad|hate|drunk|advice))$/;
  function life(s, ws, sure) { if (/^(а |и |ну )?(хто|кто|who) (такии|така|такои|такая|це|ето|is) /.test(s)) return null; if (typeof LIFE === 'undefined' || ws.length > 10 || care || tone === 'formal' && sure) return null; const f = !people(s) && LIFE.find(s); if (!f || sure && (f.n < s.length * .75 || f.n < 2)) return null;
    const t = f.t, you = t.you.length && /(^| )(ти|ты|тоби|тебе|тебя|твии|твоя|твое)( |$)/.test(s) || t.you.length && !/(^| )(я|мени|мне|мене)( |$)/.test(s) && /^(а |и )?\S{2,}(иш|еш|ишся|ешся|ишс|ешс)( |$)/.test(s), how = t.how.length && /(^| )(як|как|що|что|чим|чем|куди|куда|порад\S*|посовет\S*|скилки|сколько|чому|почему|иде\S*|допоможи|два|двичи|дважды|2)( |$)/.test(s);
    if (!you && !how && !t.calm && /^(а |и |ну )?(хто|кто|скилки|сколько|де|где|коли|когда|чому|почему|чи|як|как|що таке|что такое) /.test(s)) return null; const l = you ? t.you : how || !t.o.length ? t.how : t.o, r = say(t.id, pick(t.id + (you ? 'y' : how ? 'h' : ''), l), []); r.next = []; return r; }
  // нічого не знайшлося, а про медіа не питали: без телефонів і робочих підказок
  function easy(s) { if (typeof LIFE === 'undefined' || DOMAIN.test(' ' + s) || LIFE.work.test(s) || LIFE.sad.test(s) || care) return null; const ws = s.split(' ').filter(Boolean); if (!ws.length) return null;
    if (/(^| )(я|мени|мне|мене|меня|ми|мы|мии|мои|моя|мое|наш\S*|согодни|сьогодни|сегодня|вчора|вчера|хочу|\S{2,}(юс|юся|уся|аю|ую|ию|яю|лю|чу|жу|шу))( |$)/.test(s) && !/(^| )(як|как|де|где|що|что|шо|чому|почему|коли|когда|хто|кто|чи|скилки|сколько|яки\S*|яка|яке|какои|какая|розкаж\S*|расскаж\S*|раскаж\S*|поясни|поясните|опиши|tell)( |$)/.test(s)) { const r = say('me-l-say', pick('lsay', LIFE.SAY), []); r.next = []; return r; }
    return null; }
  function follow(s, raw, deep) {
    const l = past[past.length - 1], ws = s.split(' ').filter(Boolean), n = ws.length, F = tone === 'formal'; if (deep > 2) return null;
    if (/(про що|що) (ми|я) (тилки що |щоино |до ц(ь)?ого |ранише )*(говорил|розмовлял|питав|питала|спитав|спитала|писав|писала|балакал|спрашивал|спросил)|(о чем|что) (мы|я) (говорил|спрашивал|спросил|писал)|нагадаи,? (про що|що) (ми|я)|(яке|какои) (було|был) (мое |мои )?(попередн|останн|предыдущ)/.test(s)) {
      const ts = [...new Set(past.filter(p => !/^(hi|thx|me-(care|any|okay|what|yes|no|recall|sure|menu|go|stop|react|why|bye|fine|dying|sad|cry))$/.test(p.t || '')).map(p => '«' + p.u.replace(/[«»]/g, '').replace(/[?!.]+$/, '') + '»'))].slice(-3);
      return ts.length ? say('me-recall', pick('rc', BACK.recall).replace('{l}', ts.length > 1 ? ts.slice(0, -1).join(', ') + ' і ' + ts[ts.length - 1] : ts[0]), ts.map(t => t.slice(1, -1)).filter(u => u.length < 60)) : say('me-recall', pick('nr', BACK.norecall)); }
    if (!l) return null;
    const L = l.t || '', two = past.slice(-2).map(p => p.t || '').join(' '), three = () => BACK.chips[Math.floor(rnd() * 3)];
    // подробиці про Клоді
    if (L === 'me-monkey') { const M = /(скилки|сколько).*(рок|лет)|вик( |$)|возраст/.test(s) ? 'age' : /(ист(ь|и|)( |$)|ее? ест|годуеш|кормиш|любит|люби)/.test(s) && /(що|что|чим|чем|вона|она)/.test(s) ? 'eat' : /(де|где).*(живе|живет|спит|сидит)/.test(s) ? 'home' : /(як|какая|яка).*(виглядае|вигляд|выгляд|порода|колир|цвет)/.test(s) ? 'look' : null; if (M) return say('me-monkey', pick('mk' + M, BACK.monkey[M]), soft(/$^/)); }
    if (L === 'legal' && n <= 6 && /^(а |и )(скилки|сколько|якщо|если|коли|когда|чи|можна|можно|який|який|треба) /.test(s) && !DOMAIN.test(' ' + s)) return say('legal', pick('lawmore', BACK.lawmore));
    // «вона», коли щойно йшлося про Клоді
    if (/^me-(monkey|real|kind)$/.test(L) && /(^| )(вона|ии|неи|нею|она|ее)( |$)/.test(s)) { const m = (' ' + s + ' ').replace(/ (вона|она) /, ' мавпа клоди ').replace(/ (ии|неи|нею|ее) /, ' мавпу клоди ').trim(), r = self(m); if (r) return r; }
    if (/^(а )?(можна|можно) (и )?(з тобою|с тобои|мени|мне|до тебе|к тебе|з вами|приеднатис\S*)( теж| тоже)?$/.test(s)) return say('me-join', pick('join', BACK.join));
    if (/^me-(today|weekend)$/.test(L) && /^(а |и )?(завтра|вчора|потим|ввечери|вечером|вранци|утром|на вихидних|писля завтра)$/.test(s)) return self('що ти будеш робити завтра');
    if (/^(а |и )?(що|шо|что|куди|куда) (тепер |теперь |зараз )?(мы |ми )?(будемо|будем|пидемо|поидем|робитимемо)( робити| делат| дали)?$/.test(s)) { offer = null; return say('me-menu', pick('menu', BACK.menu), three()); }
    if (/^me-|^(who|hi|thx)/.test(L) && (/^(яка |таки |така |такии |дуже |ну и )*(сумн|смишн|гарн|цикав|класн|приколн|крут|страшн|дивн|мил|чудов|весел|зворушлив)\S*( истори\S*| жарт\S*| казк\S*| видповид\S*| думк\S*)?$/.test(s) || /^(шкода|жаль|ничого соби|ну и ну|оце так|клас|круто|прикол|приколно|здорово|красиво|мило)$/.test(s))) return say('me-react', /(сумн|шкода|жаль|страшн)/.test(s) ? pick('rs', BACK.reactSad) : pick('rg', BACK.react));
    const dep = /^(?:давай|даваи|хочу|можна|а|розкажи|тоди|ну|краще|лучше)(?: (?:давай|даваи|краще|лучше|поговоримо|поговорим|поговорити|розкажи))* (?:про|о|за) (.+)$/.exec(s);
    if (dep && n <= 5) { const t = dep[1]; if (/^(мап|карт)/.test(t)) return ask0('Що таке Мапа рекомендованих медіа?'); if (/^(бил|бел)\S* спис/.test(t)) return ask0('Що таке Білий список?'); if (/^барометр/.test(t)) return ask0('Що таке Барометр свободи слова?'); if (/^(себе|тебе|тебя)$/.test(t)) return self('розкажи про себе'); if (/^(мавп|клоди|обезян)/.test(t)) return self('мавпа'); }
    if (ctx && !/^w-/.test(ctx.t.id)) {
      const x = slots(raw);
      if (ctx.t.fam && x.media.length && n <= 5) return polish(go(topic('wl-who'), x), raw);
      if (/^(attack|police|legal|law|access|slapp|slapp-do|cyber|safe)/.test(ctx.t.id) && /(^| )(куди|кому|куда) .*(дзвон|телефон|звон|зверн|обратит|писат|поскарж)/.test(s)) return go(topic('legal'), x);
      if (ctx.t.id === 'baro' && /(коли|як часто|когда|как часто)/.test(s) && /(онов|виход|обнов|выход|нов)/.test(s)) return go(topic('baro'), slots('барометр'));
    }
    // «і що за це буде», «який штраф» про попередню тему
    if (ctx && !/^w-/.test(ctx.t.id) && /(^| )(що (мени |нам )?(за це|буде)|який штраф|яка видповидалн|что за это|каков штраф|це карается|чи карают)/.test(s) && n <= 6) { const r = near3(ctx.t, /(штраф|карают|видповидалн|законно|поруш|наслидк)/); return r || again('l'); }
    if (/^(а |ну |давай )*(про|о) (життя|жизн|все|усе|все на свити|щос|будь що|погоду|роботу|людеи)$/.test(s) && /^me-|^(who|hi|thx)/.test(L)) return say('me-life', pick('life', BACK.life), soft(/$^/));
    if (/^(не знаю|хз|хтозна|без поняття|складно сказати|важко сказати)$/.test(s) && !offer && /^me-(life|any|what)$/.test(L)) return say('me-menu', pick('menu', BACK.menu), three());
    if (/^(а )?(хто|кто) (з них|из них|з них двох|з двох) (кращ|лучш|гирш|хужe|розумниш|умнее|сильниш)/.test(s)) return say('me-nojudge', pick('nj', BACK.nojudge));
    if (/^(бо|тому що|потому что|потому) /.test(s) && n <= 6 && !DOMAIN.test(' ' + s)) { const r = self(s.replace(/^(бо|тому що|потому что|потому) /, '')); if (r && !/^me-(any|what)$/.test(r.topic)) return r; return say('me-any', pick('got2', BACK.because)); }
    if (/(^| )(хто|кто) (мени |мне |нам |може |зможе |може мени )*(допомож|поможе|допомог|помочь)/.test(s) && /^(attack|police|legal|law|access|slapp|slapp-do|cyber|safe)/.test(L)) return go(topic('legal'), slots(raw));
    if (/^(а |и )?(наприклад|например|приклад|пример|даи приклад|а приклад)$/.test(s)) { if (ctx && !/^w-/.test(ctx.t.id)) return again('l'); if (ctx) return worldCard(ctx.t, ctx.x); return say('me-example', pick('ex', BACK.example)); }
    // «перше», «друге», «останнє», «1»
    const ord = n <= 3 && /(^| )(1|перш\S*|перв\S*|2|друг(е|ии|а|у|ий|ое|ую|ои)|втор\S*|3|трет\S*|останн\S*|последн\S*)$/.exec(s);
    if (ord && l.next.length) { const i = /^(1|пер)/.test(ord[2]) ? 0 : /^(2|дру|вто)/.test(ord[2]) ? 1 : /^(3|тр)/.test(ord[2]) ? 2 : l.next.length - 1; if (l.next[i]) return ask0(l.next[i]); }
    // виправлення: «ні, я про Мапу», «я мав на увазі Трампа»
    const fix = /^\s*(?:(?:ні|нет|та ні)[,.\s]+)?(?:а\s+)?(?:я\s+)?(?:питав|питала|питаю|кажу|говорю|спрашиваю|спрашивал[а]?)?\s*(?:мав на увазі|мала на увазі|маю на увазі|имел[а]? в виду|имею в виду|не про \S+[,\s]+а про|я про|мова про|говорю про|йдеться про)\s+(.{3,})$/i.exec(raw);
    if (fix && !/^(це|те|інше|другое|это|то)\b/i.test(fix[1])) { const q = fix[1].replace(/^про\s+/i, ''); offer = null; return ask0(q); }
    if (n > 7) return null;
    // «а про що можемо?», «не знаю», «запропонуй», «обирай ти»
    const menu = /^(а |ну |и |то |тоди )*((про|о) (що|чем|чому) (ми |мы |з тобою |с тобои |ще |еще |можна |можно |ты |ти )*(можемо|можем|можна|можно|хочеш|поговорим\S*|говорит\S*|поговорит\S*|говорити|вмиеш|знаеш|любиш говор\S*|поговорити|спилкуват\S*|розкажеш|расскажеш|запропонуеш|предложиш)?( \S+){0,2}|що (е|есть|можна|можеш|пропонуеш|запропонуеш|порадиш|ти пропонуеш|ти запропонуеш|ти порадиш|ти хочеш)( \S+)?|(яки|какие) (е |есть |в тебе |у тебя )*(теми|темы|вариант\S*)( \S+)?|запропонуи( \S+){0,2}|предложи( \S+){0,2}|(обираи|вибираи|выбираи|вибери|обери|решаи|вириш\S*)( \S+){0,2}|(на твии|на твои|на ваш) (вибир|розсуд|выбор|смак|вкус)|(про )?(що|о чем|что) (завгодно|хочеш|угодно|небуд)|(мени |мне )?(все одно|все ривно|без разници|баидуже|однаково)|не знаю( \S+){0,3}|буд що|буд про що|ти скажи|скажи ти|ти перш\S*|давай ти|начинаи ты|починаи ти)$/;
    if (menu.test(s) && (l.k && l.k !== 'tell' || !/^не знаю/.test(s)) && !(offer && /^(не знаю|все одно)/.test(s))) { const c = pick('mc', BACK.chips.map((_, i) => String(i))); offer = null; return say('me-menu', F ? BACK.menuf[0] : pick('menu', BACK.menu), BACK.chips[+c]); }
    if (/^(досит|хватит|закрили тему|змини\S* тему|иншу тему|інша тема|инша тема|давай (про )?инш(е|у)( тему)?|давай (о|про) друг(ом|ое)|смени тему|не хочу про це|другая тема)$/.test(s)) { ctx = null; offer = null; return say('me-menu', pick('stop', BACK.stop), BACK.chips[Math.floor(rnd() * 3)]); }
    // «а ти?», «а тобі?», «а в тебе?»
    if (/^(а |и |ну а )+(ти|ты|ти сам|ты сам|тоби|тебе|тебя|в тебе|у тебе|у тебя|твии|твоя|твое|твои|ти як|як ти|в тебе як|у тебя как)$/.test(s)) {
      const u = fold(l.u).replace(/^(а |ну |и )?(я |мени |мне |у мене |в мене |у меня |мои |моя |мий )/, ''), fit = /^(а |ну |и )?(я|мени|мне|у мене|в мене|у меня|мои|моя|мии) /.test(fold(l.u)), t = !fit || /^me-(tired|sad|happy|angry|ill|cry)$/.test(L) ? (/me-(how|mood|fine|tired|sad|happy|angry|okay)/.test(two) || l.k === 'how' ? self('який в тебе настрий') || chat('як твои справи') : null) : chat('ти ' + u.replace(/(люблю|обожнюю)/, 'любиш').replace(/^хочу/, 'хочеш').replace(/^пю/, 'пеш').replace(/^курю/, 'куриш')) || self('ти ' + u.replace(/(люблю|обожнюю)/, 'любиш'));
      return t && !/^(who|me-(rude|lewd|any|wrong|values|you))$/.test(t.topic) ? t : say('me-any', pick('bme', BACK.me)); }
    // «правда?», «серйозно?», «точно?»
    if (/^(а |и |та |да )?(це |это |ти |ты )?(правда|справди|сериозно|серезно|точно|да ладно|та ладно|впевнении|упевнении|уверен|невже|неужели|реално|шутиш|жартуеш|гониш)( що| сериозно)?$/.test(s)) return say('me-sure', l.src ? pick('ss', BACK.sureSrc) : pick('su', BACK.sure));
    const world1 = ctx && /^w-/.test(ctx.t.id), name = l.n || ctx && ctx.t.t;
    // «розкажи більше», «а ще?», «далі», «докладніше»
    const more = /^(а |и |ну |ок |так |давай )*(ще|еще|билше|болше|дали|далше|деталнише|докладнише|подробнее|що ще|что еще|розкажи (ще|билше|дали|деталнише|докладнише|про це|про це билше)|расскажи (еще|болше|подробнее|об этом)|продовжуи|продолжаи|а дали|и що дали|и що|ну и що|хочу билше|поясни|поясни деталнише)( про це| об этом| будь ласка)?$/.test(s);
    if (more) {
      if (ctx && ctx.len === 's' && !world1 && /(детал|докладн|подробн|билше|болше)/.test(s)) return again('l');
      if (offer) { const q = offer; offer = null; return polish(answer(q), q); }
      if (/^me-(joke|story|advice|beast|kind|animals|monkey)$/.test(l.t || '')) { const m = [...ME, ...TALK].find(m => m.id === l.t); if (m) return say(m.id, voice(m, s), soft(/$^/)); }
      if (/^(who|me-about|me-maker)$/.test(l.t || '')) return say('me-about', voice(ME.find(m => m.id === 'me-about')), soft(/$^/));
      if (world1) return worldCard(ctx.t, ctx.x);
      if (ctx) { const was = ctx.len, r = again('l'); if (was !== 's' && r) { const q = r.next.find(q => /\?$/.test(q)); if (q) return polish(answer(q), q); } return r; }
      return say('me-tellmore', pick('menu', BACK.menu), BACK.chips[Math.floor(rnd() * 3)]);
    }
    // «чому?», «навіщо?», «а чому так?»
    if (/^(а |и |ну |але |но )*(чому|чого|чего|почему|навищо|зачем|нащо|з якого дива|як так|как так)( (так|це|це так|это|ти так|саме так|вин|вона|вони|саме|раптом|ни|нет))*$/.test(s)) {
      if (ctx && !world1) { const r = near3(ctx.t, /^(чому|навищо|для чого)/); if (r) return r; return again('l'); }
      if (world1) return worldCard(ctx.t, ctx.x);
      if (/^(me-|who|thx|hi)/.test(l.t || '')) return say('me-why', pick('why', BACK.why)); }
    // «а коли?», «а де?», «скільки?», «а хто?» про попередню тему
    const wh = /^(а |и |ну )*(коли|когда|де|где|куди|куда|скилки|сколько|хто|кто|як|как|що|что|звидки|откуда|яки|какие|чим|чем)( (це|это|саме|именно|там|тут|вин|вона|воно|вони|им|иого|ии|его|ее|було|буде|був|была|треба|можна|потрибно|зробити|робити|подати|подавати|подаватися|звернутися|оновлюють|працюе|дие|коштуе))*$/.exec(s);
    if (wh && ctx && !world1) { const w = wh[2], g = /^(коли|когда)/.test(w) ? /^(коли|як часто)/ : /^(де|где|куд)/.test(w) ? /^(де|куди)/ : /^(скил|скол)/.test(w) ? /^(скилки|чи платно|чи безкошт)/ : /^(хто|кто)/.test(w) ? /^(хто|кого)/ : /^(як|как)$/.test(w) ? /^як / : null, r = g && near3(ctx.t, g); if (r) return r; }
    // займенник замість назви: «скільки йому років», «а він хороший?», «що він робить»
    if (world1 && n <= 6 && /(^| )(вин|вона|вони|иого|иому|ним|неи|ним|ии|ий|их|он|она|его|ему|ее|ей)( |$)/.test(s) && !world(s)) { if (/(скилки|сколько|коли народ|де народ|дружин|дит(и|еи)|зарплат|статк|освит|зрист|вага|телефон|адрес|живе)/.test(s)) return say('me-nodetail', pick('nd', BACK.nodetail).replace('{t}', name), [name + ', розкажи ще раз'].slice(1)); return worldCard(ctx.t, Object.assign({}, ctx.x, { s })); }
    // відповідь на його запитання
    if (l.k && n <= 5 && !/\?/.test(raw)) {
      if (/^(так|да|ага|угу|давай|даваи|звисно|авжеж|хочу)( (дуже|звисно|очен|конечно|хочу|авжеж|мабут|трохи))?$/.test(s) && !offer) return l.k === 'topic' ? say('me-menu', pick('menu', BACK.menu), BACK.chips[Math.floor(rnd() * 3)]) : l.k === 'how' ? null : say('me-go', pick('byes', BACK.yes));
      if (/^(ни|нет|неа|не хочу|не треба)$/.test(s) && !offer && !hunch) return say('me-stop', pick('bno', BACK.no), BACK.chips[Math.floor(rnd() * 3)]);
    }
    return null;
  }
  // відповідь без підказки: якщо він щойно питав, вважаємо репліку відповіддю
  const replied = (s, raw) => { const l = past[past.length - 1], n = s.split(' ').length; if (!l || l.k === 'topic' || n > 6 || !l.k && (n > 3 || !/^me-/.test(l.t || '') || /^me-(any|what)$/.test(l.t)) || /\?/.test(raw) || /^(?:(?:а|и|ну|та) )*(якщо|если|яка|яки|який|якии|куди|навищо|звидки|як|що|хто|де|коли|чому|скилки|чи|как|что|кто|где|почему)( |$)/.test(s) || DOMAIN.test(' ' + s) || tone === 'formal') return null; return l.k === 'tell' ? pick('shsay', SHAPE.say) : pick('got', BACK.got); };
  // найближче запитання тієї самої сім'ї, яке починається з потрібного слова
  function near3(t, re) { const l = (t.q || []).concat(t.next || []); let q = l.find(q => re.test(fold(q)) && !last['n3' + q]); if (!q && t.fam) { const id = new Set(t.next || []), f = OPEN.filter(o => o.fam === t.fam && o !== t), o = f.find(o => [...id].some(x => (o.q || []).includes(x) || o.q0 === x) && re.test(fold(o.q0 || o.q[0]))); q = o && (o.q0 || o.q[0]); } if (!q) return null; const a = answer(q); return a && !a.none && a.topic !== t.id ? polish(a, q) : null; }
  function after(a) { const l = a && a.chat && a.blocks.length ? a.blocks[a.blocks.length - 1].p : ''; asked = /якої (ви )?редакції/.test(l) ? 'desk' : /(вас звати|до вас звертатися)\?/.test(l) ? 'name' : /\?[^?.!]{0,4}$/.test(l); return a; }
  // «що ти знаєш про…», «хочу дізнатися про…», «що скажеш про…» означає «розкажи про…», навіть з одруківкою
  const KNOW = (() => {
    const Y = '[а-яіїєґ’]', hey = '(?:(?:а|ну|то|слухай|скажи|розкажи|розкажіть|расскажи|привіт|вітаю|будь ласка|пожалуйста),? )*(?:(?:мені|нам|мне),? )?(?:все,? )?', you = '(?:(?:ти|ты|ви|вы|саме|взагалі|вообще|ще|еще|іще|більше|больше|вже|уже|щось|что то|шось|хоч щось|нам|мені|мне) )*';
    const verb = `зн[аи]${Y}{1,4}|чу(?:в|ла|ли|л|єш)|ск[ао]ж(?:еш|ете|ешь|ите)|відомо|известно|є|есть|(?:можеш|можете|можешь|вмієш) (?:ск|роз|рас|пов)${Y}+`, want = `(?:я )?(?:хочу|хотів би|хотіла б|хочеться|хотел бы|хотела бы|треба|можна) (?:(?:більше|більш детально|трохи|детальніше|все|больше|подробнее) )?(?:діз|узн|зна|поч|поб)${Y}+(?: (?:більше|все|трохи|детальніше|больше))?`;
    return new RegExp(`^${hey}(?:(?:що|шо|что|чого) ${you}(?:${verb})|(?:ти|ты|ви|вы|чи) ${you}(?:зн[аи]${Y}{1,4}|чу(?:в|ла|ли|л))|${want}|(?:мені |мне )?(?:дуже |очень )?(?:цікаво|цікавить|интересно)(?: все| більше)?|(?:дай|дайте|шукаю|потрібна|нужна) (?:мені |нам |мне )?(?:коротку |всю |загальну )?(?:інформац|информац|довідк|справк)${Y}+|(?:поясни|поясніть|объясни|розкажи|розкажіть|розповідай|розповіж|расскажи|расскажите)(?: мені| нам| мне)?(?: все| коротко| більше| трохи| детально)?) ${you}(?:про|о|об|обо) (.{2,})$`, 'i'); })();
  // чого прагне ІМІ, навіщо він потрібен, які в нього цінності. Усі способи спитати зводимо до трьох коротких запитань
  const aim = t => { const s = fold(t).replace(/(^| )(институт\S*( масов\S* информац\S*)?|вашого институту|вашои организаци\S*|цеи институт)( |$)/g, '$1ими$4').trim(); if (!/(^| )ими( |$)/.test(s) || s.split(' ').length > 9 || /(^| )(ти|ты|тебе|тоби|твое|твоя|твои|мап\S*|карт\S*|бил\S*|барометр\S*|медиабаз\S*)( |$)/.test(s)) return '';
    if (/(^| )(цинност\S*|ценност\S*|принцип\S*)( |$)/.test(s)) return 'цінності імі';
    if (/(^| )(мета|мету|цил|цили|цел|цели|миси\S*|мисси\S*|завдання|завдан|задач\S*|прагне|хоче досягт\S*|добива\S*ся|стремит\S*|бореться|боретс?я)( |$)/.test(s)) return 'мета імі';
    if (/(^| )(навищо|нащо|зачем|для чого|для чего|чим (корисн\S*|важлив\S*)|чем (полез\S*|важ\S*)|чому .*(важлив|потриб)\S*|почему .*(важ|нуж)\S*|яка (рол|корист)|какая (рол|полза)|кому потриб\S*|кому нуж\S*|що дае|чи (е )?(важлив\S*|потрибен|потрибна))( |$)/.test(s)) return 'навіщо потрібен імі'; return ''; };
  // платні й безплатні ШІ-сервіси. «підписки» тут про оплату, а не про підписи авторів
  const AI_W = /(^| )(ши|[аa][иi]|ии|штучн\S* интелект\S*|искусств\S* интеллект\S*|неиромереж\S*|неиросет\S*|неиронк\S*|чат ?бот\S*|чат ?гпт|чат ?джипити|chat ?gpt|gpt|гпт|claude|клод|клода|gemini|джемини|гемини|midjourney|миджорни|perplexity|перплексити|notebooklm|notebook lm|elevenlabs|grok|грок)( |$)/;
  const aiq = t => { const s = fold(t).replace(/-/g, ' '); if (s.split(' ').length > 12) return ''; const sub = /(^| )(пидписк\S*|подписк\S*|передплат\S*)/.test(s);
    if (!AI_W.test(s)) return sub && /^(яки |какие |платни |про |а )*(пидписк\S*|подписк\S*|передплат\S*)$/.test(s) ? '?' : ''; if (/(^| )(мап\S*|карт\S*|бил\S* список|вийн\S*|новин\S*|джинс\S*|фейк\S*)( |$)/.test(s)) return '';
    if (/(знижк|скидк|пильг|пилг|громадск\S* организац|общественн\S* организац|неприбутков|некоммерч|(^| )(го|нго|нуо)( |$))/.test(s)) return 'Які знижки на ШІ для громадських організацій?';
    if (/(безкоштовн|безплатн|безоплатн|бесплатн|задарма|free)/.test(s)) return 'Які ШІ-сервіси безплатні?';
    if (sub || /(^| )(тариф\S*|цин[аиу]|цен[аыу]|кошту\S*|стоит|стоят|платн\S*|оплат\S*|заплат\S*|купит\S*|плюс|plus|pro|про верси\S*)( |$)/.test(s) && !/(^| )(вид|стат|загроз|небезпе)/.test(s)) return 'Скільки коштують ШІ-підписки?';
    if (/(инструмент|сервис|платформ|програм|застосунк|приложен)/.test(s) || /(^| )(яки\S*|какие|какую|какой|якои|якии|наикращ\S*|лучш\S*|краще|краща|список|перелик|порад)( |$)/.test(s) && /(неиромереж|неиросет|неиронк|(^| )(ши|[аa][иi]|ии)( |$))/.test(s) && !/(корист|закон|правил|стандарт|полити|загроз|ризик|тренинг|навчан)/.test(s)) return 'Які ШІ-сервіси корисні редакції?'; return ''; };
  const known = t => { const ai = aiq(t); if (ai && ai !== '?') return ai; const ab = aim(t); if (ab) return ab; const m = KNOW.exec(t.trim().replace(/\s+/g, ' ')); if (!m || /^(себе|тебе|мене|меня|нас|мою|моє|мої|мого|своє|свою|це|это|то|все|щось|що|шо|что)(?![а-яіїєґ])/i.test(m[1])) return t; const x = m[1].replace(/[?!.…\s]+$/, '');
    if (/^(цю |нашу |эту )?(велику |повномасштабну )?(війн[уи]|войн[уеы])(,? (в|у) (україні|украине))?$/i.test(x)) return 'яка війна'; if (/^(нашу |всю )?(україну|украину|украине)$/i.test(x)) return 'столиця україни'; return (past.length && /(^|[^а-яіїєґ])(ще|еще|іще|більше|больше)(?![а-яіїєґ])/i.test(t) ? 'розкажи більше про ' : 'розкажи про ') + x; };
  function ask0(text) { if (!offer) hunch = 0;
    const r0 = fold(text), rs = ROSTER.norm(r0); if (!care && !CRISIS.test(r0) && typeof REG !== 'undefined') { const rg = REG.early(r0) || REG.find(r0, text); if (rg) { offer = null; return polish(go(rg, slots(text)), text); } } // реєстр: фінансування, Мапа, Білий список, люди й організації
    if (!care && !CRISIS.test(r0) && typeof RIGHTS_FIND !== 'undefined' && r0.split(' ').length <= 45 && !persons(rs).list.length) { const fu = past.length && /^(rt-|police$|crimcode$)/.test(past[past.length - 1].t || '') && /^(а |и |ну )?(якщо|если|а якщо|а если|що як|а що як|а що коли|что если|тоди|тогда)( |$)/.test(r0) && r0.split(' ').length <= 16 && past[past.length - 1].t, id = fu || (typeof TEAM_FIND !== 'undefined' && TEAM_FIND(r0)) || RIGHTS_FIND(r0); if (id) { offer = null; return polish(go(topic(id), slots(text)), text); } } // права журналістів
    if (!care && !CRISIS.test(r0)) { const pp = persons(rs), st = !pp.same && ROSTER.find(r0, (slots(text).base || [])[0], pp) || pp.same && ROSTER.find(r0, '', pp); // люди та організації
      if (st) { offer = null; return polish(go(st, slots(text)), text); }
      if (pp.list.length === 1 && rs.split(' ').length > 1 && !/(^| )(мап\S*|карт[аиуы]|бил\S* спис\S*)( |$)/.test(rs)) { offer = null; const q = people(rs); if (q) return polish(go(q, slots(text)), text); } }
    if (/^(так|да|о|ну|ок|добре|ага|угу|тоди|згоден|згодна|це|все|ето|звучит|думаю|мабут|справди|реално|дуже|в цому|у цому)?( (так|це|все|ето|справди|дуже|реално|в цому|у цому))* ?(мае сенс|маэ сенс|е сенс|имеет смисл|е логика|звучит логично|логично|резонно|слушно|розумно)( дякую| спасибо)?$/.test(r0) && !/\?/.test(text) && !/Має Сенс/.test(text)) { const nx = past.length && (past[past.length - 1].next || []).filter(q => !NAMES_Q.test(q)); offer = null; return say('me-agree', pick('agree', AGREE), nx && nx.length ? nx.filter(q => !/^Так,/.test(q)).slice(0, 2) : soft(/$^/)); }
    const og = orgOf(text); if (og) { offer = null; return polish(go(og, slots(text)), text); }
    text = known(text);
    const s = fold(text), ws = s.split(' ').filter(Boolean);
    if (!ws.length && text.trim() && typeof LIFE !== 'undefined') { const e = LIFE.smile(text); if (e) { const r = say('me-l-smile', pick('smile' + e[0], e[1]), []); r.next = []; return r; } }
    if (CRISIS.test(s)) { offer = null; return go(topic('sos'), slots(text)); }
    const lf0 = /^хаи /.test(s) && life(s, ws, 1) || LIFE_HOW(s); if (lf0) return lf0;
    if (!care && ws.length < 12 && ROLE_RX.test(s) && !ROLE_NOT.test(s)) { offer = null; return say('me-role', pick('role' + tone, ROLE[tone] || ROLE.friendly), ROLE.next[+pick('rolen', ['0', '1', '2'])]); }
    if (aiq(text) === '?' && !(ctx && /^ai/.test(ctx.t.id))) return say('me-which', 'Про які підписки йдеться? Я знаю про платні ШІ-сервіси для редакцій, скільки вони коштують і де є знижки.', ['Скільки коштують ШІ-підписки?', 'Які ШІ-сервіси безплатні?']);
    if (aiq(text) === '?') return polish(go(topic('ai-sub'), slots(text)), text);
    const mm = !care && memo(s, text); if (mm) return mm;
    if (offer && ws.length <= 4 && /^(так|да|давай|даваи|ага|угу|хочу|ок|океи|звисно|конечно|авжеж|розкажи|раскажи|расскажи|го|погнали|продовжуи|продолжаи|дали|далше|цикаво|интересно|треба|поясни|пояснит)( |$)/.test(s) && !/(про|о) /.test(s)) { const q = offer, h = hunch; offer = null; hunch = 0; const rg = typeof REG !== 'undefined' && (REG.early(fold(q)) || /^Хто це /.test(q) && REG.find(fold(q), q)); if (rg) return polish(go(rg, slots(q)), q); return h ? answerOne(q) : polish(answer(q), q); }
    if (!hunch && ws.length <= 7 && !care) { const fw = follow(s, text, 0); if (fw) return fw; }
    const lf = ws.length > 1 && /^(ни|нет|не|неа|так|да|ок|давай|хай|таке) /.test(s) && life(s, ws, 1); if (lf) return lf;
    if (ws.length <= 4 && /^(ни|нет|не треба|не надо|не хочу|неа|поки ни|пока нет|поки все|це все)( |$)/.test(s) && !/(мап|спис|карт)/.test(s)) { if (hunch) { hunch = 0; return say('me-guess', pick('miss', MISSED)); } return say('me-no', voice({ id: 'nope', ...NOPE })); }
    if (/^(так|да|давай|даваи|ага|угу|хочу|океи|ок|звисно|конечно|авжеж|погнали|го)( (давай|даваи|звисно|хочу|розкажи|расскажи))?$/.test(s)) return say('me-yes', voice({ id: 'sure', ...SURE }));
    // тон
    const to = TN.test(s) ? 'friendly' : TF.test(s) ? 'formal' : null, rest = ws.filter(w => !TW.test(w) && !TF.test(w) && !TN.test(w) && !/^(жартив|шуток|жартуи|шути|дружни)$/.test(w));
    if (to && (ws.length > 1 || TN.test(s)) && (!rest.length || /(видповид|отвеча|пиши|писат|говори|поясни|розкажи|расскажи|обясни|стил|тон|режим|будь|став|давай|даваи|можна|можно|без |скажи)/.test(s))) {
      tone = to; if (!rest.length || rest.length < 2 && !concepts(rest[0]).length && !/(имі|ими)/.test(rest[0])) return say('me-tone', pick('tone' + to, TONE[to]));
      text = text.split(/\s+/).filter(w => { const z = fold(w); return z && !TF.test(z) && !TN.test(z); }).join(' ');
    } else if (/(прошу (надати|розяснити|повидомити)|шановн|уважаем|просимо надати|видповидно до)/.test(s)) tone = 'formal';
    // вітання перед запитанням
    const hi = /^\s*(привіт|привет|вітаю|добрий день|доброго дня|добрий вечір|доброго вечора|доброго ранку|добрый день|здравствуйте|хай|hello|hi)[\s,.!)]+(?=\S)/i.exec(text), fun = tone === 'friendly' && /(\){2,}|😂|🤣|😁|😄|🙂|😊|😉|ахах|хаха|(^| )лол)/i.test(text);
    const bare = hi ? text.slice(hi[0].length) : text.replace(/😂|🤣|😁|😄|🙂|😊|😉|\){2,}/g, ' ');
    if (/(цит|комент|позици|слово|баланс|питат|спитат|брат|спросит|спрашиват)/.test(s) && /(росиян|россиян|росии|россии|российск|российc|путин|кремл|мзс рф)/.test(s) && (ws.length < 5 || /(^| )(чи|можна|можно|як|треба|надо|нужно|ли)( |$)/.test(s)) && !/(^| )ти( |$)/.test(s) && !/(вийн|воин)/.test(s)) return polish(answer('Чи треба давати позицію росії для балансу?'), '');
    const s2 = hi ? fold(bare) : s, hd = handy(s2, bare); if (hd) return say('me-handy', hd);
    const grim = chat(s2, 1); if (grim) return grim;
    const self1 = about(s2, bare); if (self1) return self1;
    const nw = news(s2); if (nw) return nw;
    const own = !/(^| )(мап\S*|карт\S*|бил\S* спис\S*)( |$)/.test(s2) && !CRISIS.test(s2) && IMI_TOPICS.find(t => t.rx.test(s2)); // точні теми з imi.js
    if (own && !(own.id === 'clarif' && /(допомож|помог|телефон|звязат)/.test(s2))) return polish(go(topic(own.id), slots(bare)), bare);
    if (/^(а |и )?(хто|кто|яки медиа|какие сми|яки редакции)( зараз| сеичас| е)? (у|в) (билому|белом)( список| списку| списке)$/.test(s2)) return polish(go(topic('wl-who'), slots('хто зараз у білому списку')), bare);
    if (/(^| )(як|как|чи|коли|скилки|можу|можна|можно|маю право|треба|що|приклад) .*(написат|подат|склас|складат|оформ|отправит|надислат)\S* .*(запит|запрос)|(запит|запрос)\S* (на|до|про|в|у) (публичн|информац|доступ|орган|мисцев|мер|мин|рад)|(знимат|фотограф|снимат|фильм|записуват|записыват|видео)\S* .*(суд|полици|полиции|держустанов|лікарн|ликарн|школ|сесі|сеси|засидан|вулиц|без дозвол|без згод|в магазин)/.test(s2) && !/(мап|карт|бил\S* спис|обстрил|зсу|виискп|блокпост)/.test(s2)) { const r = go(topic('legal'), slots(bare)); if (r) { r.blocks.unshift({ p: pick('lawref', BACK.law) }); r.topic = 'legal'; return r; } }
    const gs = guess(s2, bare); if (gs) return gs;
    const live = chat(s2), mine = (!live || LOOSE.test(live.topic)) && self(s2), lf2 = (!live || LOOSE.test(live.topic)) && (!mine || LOOSE.test(mine.topic)) ? life(s2, s2.split(' ')) : null; if (lf2) return lf2; if (live) return live;
    const w = world(s2), me = !(w && /^w-(put|rus|rusn|war|luk|prop|occ|feb24|y14|bil|moz|mar)$/.test(w.id)) && self(s2); if (me) return me;
    if (w) { ctx = null; offer = null; ctx = { t: w, x: slots(bare), len: 'm' }; return worldCard(w, ctx.x); }
    const ld = land(s2); if (ld) return say('me-land', (ld[1] ? pick('land', LAND_SAY) : '{n} країна на Близькому Сході. У моїй базі про неї небагато, я більше про медіа. Що саме вас цікавить?').replace('{n}', ld[0]).replace('{c}', ld[1]));
    const ct = ws.length < 3 && slots(bare); if (ct && ct.region && s2.split(' ').length === 1) { const n = bare.trim().replace(/[?!.]+$/, ''), N = n[0].toUpperCase() + n.slice(1); return say('me-city', pick('city', ['{n}! Гарно, що згадали. Можу показати, скільки тамтешніх редакцій на Мапі рекомендованих медіа. Глянемо?', '{n}, тепло вітаю, якщо ви звідти 🙂 Що розповісти, про медіа на Мапі чи про Медіабазу?', 'Люблю, коли запитання починаються з міст. {n} мені подобається, а що саме вас цікавить?']).replace('{n}', N), ['Мапа ' + N, 'Медіабаза ' + N]); }
    let a = polish(answer(bare.trim() || text), bare); if (hi && a.none && ws.length < 5) return self('привит') || a;
    if (hi) front(a, pick('ohi', tone === 'formal' ? OPEN_LINES.hif : OPEN_LINES.hi)); else if (fun) front(a, pick('ofun', OPEN_LINES.fun));
    return a;
  }
  const DOMAIN = / (писати про |писать о |ими|imi|реклам|джинс|медиа|медий|сми |редакц|саит|стандарт|новин|новост|джерел|источник|фейк|цитат|автор|журнал|жкрнал|видан|издан|газет|телека|телебач|телевид|радио|тв |подкаст|ютуб|телеграм|инстаграм|соцмереж|тикток|акредит|аккредит|безпек|безопас|обстрил|обстрел|прес|суд|слап|slapp|полици|погроз|угроз|напа(л|д)|побил|кибер|хакер|злам|взлом|закон|етик|етич|ворожнеч|вражд|сексизм|самогуб|суицид|дезинформ|пропаганд|барометр|свобод|порушен|нарушен|злочин|преступ|загибл|погиб|полон|плен|хаб|медиабаз|тренинг|курс|навчан|обучен|школа ими|грант|юрист|адвокат|контакт|телефон|звяз|связ|адрес|пошт|почт|запит|запрос|допуск|фронт|вийськ|военн|бронежилет|шолом|спорядж|цифров|парол|обшук|обыск|цензур|тиск|давлен|методолог|монитор|пресрел|замовн|плашк|маркуван|маркиров|експерт|эксперт|скарг|жалоб|комиси|комисс|кже|нацрад|нсжу|суспилн|общественн|персонал|даних|данных|дит(еи|ин)|дет(еи|ск)|ши |ии |аи |ai|штучн|искусствен|неиро|osint|осинт|розслид|расслед|локалн|регионал|релок|окупац|окупов|вигоран|виторг|выгоран|психолог|вакан|robot|стаж|стипенд|конкурс|команд|директор|романюк|директ|сеилз|продаж|смм|smm|фото|видео|зображ|спростув|опроверж|вiдео|помил|правк|блог|лидер думк|партнер|донор|фiнанс|финанс|звит|отчет|статист|кримин|криминал|заява|заяв|перешкод|препятств|зйомк|съемк|знима|снима|запис|диктофон|балачк|допис|пост |публик|матеріал|материал|балан|коментар|комментар|факт|перевир|провер|довир|довер|якис|качеств|рейтинг|топ |список|спис)/;
  function answer(text) {
    const fix = IMI_TOPICS.find(t => /^(ai|imi)-/.test(t.id) && t.rx.test(fold(text))); if (fix) return go(topic(fix.id), slots(text));
    const x = slots(text), words = x.s.split(' ').filter(Boolean);
    const only = re => ctx && !person(x.s) && words.length <= 4 && re.test(x.s);
    if (only(/(деталн|докладн|подробн|розпиш|болше|билше)/) && !feats(text).has('#map') && !feats(text).has('#bil')) return againFor('l', lastAns) || again('l');
    if (only(/(коротш|короче|коротк|стисл|кратк)/)) return againFor('s', lastAns) || again('s');
    if (only(/(инакше|перефраз|по другому|иншими слов|другими слов)/)) return againFor(undefined, lastAns) || again();
    const who = people(x.s);
    if (who && (/(fake|priv)$/.test(who.id) || !/(^| )(мап|бил(ии|ого|ому) спис|карт|белы)/.test(x.s))) return go(who, x);
    if (x.media.length === 1 && !/(^| )(мап|карт|бил|бел|барометр|спис)/.test(x.s)) { const t = TOPICS.find(t => t.media === x.media[0][0]), rest = x.s.replace(rx2(x.media[0][1]), ' '); if (t && plainAsk(rest)) return go(t, x); }
    const org = ORGS.find(o => o.id !== 'org-sense' && new RegExp(o.re).test(x.s)); if (org && plainAsk(x.s.replace(new RegExp('(?:' + org.re + ')\\S*', 'g'), ' '))) return go(topic(org.id), x);
    const { r, used } = search(text); let top = r[0]; if (used !== text) { const mo = x.months, rg = x.range; Object.assign(x, slots(used), { used }); if (mo.length > x.months.length) { x.months = mo; x.month = mo[0]; } if (rg && !x.range) x.range = rg; } // англійські назви місяців розпізнаємо до транслітерації
    x.q = used; const f = used !== text ? new Map([...[...feats(text)].filter(([k]) => /^#(bil|spys|bar|por|svob)$/.test(k)), ...feats(used)]) : feats(used), cs = [...f.keys()].filter(k => k[0] === '#'); // поняття англійських слів (white list, barometer) не губляться після транслітерації
    const strong = cs.filter(k => !['#who', '#skil', '#imi', '#v', '#riz', '#met', '#suds', ...NEW].includes(k));
    // уточнення попередньої теми
    if (ctx && words.length <= 5 && !strong.length && top.s < .62) {
      const fn = ctx.t.fn; if (ctx.t.fam === 'map' && x.region && !ctx.t.fn) return go(topic('map-count'), x);
      if (fn === 'baro' && (x.years.length || x.month) || fn === 'map' && x.region || fn === 'base' && (x.base || x.region) || fn === 'white' && x.media.length) return go(ctx.t, x);
    }
    let near; // чіткі підказки зі змісту
    if (top.t.id !== 'sos') {
      const other = /(банк|метро|свит( |у)|мир(а|у)( |$)|памят|кредит|бойов|боев|географ|знижк|скидк|гральн|игральн)/.test(x.s), lost = unknown(used);
      const has = k => f.has('#' + k) && !(k === 'map' && other) && !(k === 'bil' && !f.has('#spys') && lost);
      const url = /(?:https?:\/\/)?(?:www\.)?[a-z0-9а-яіїєґ-]+(?:\.[a-zа-яіїєґ0-9-]+)+(?:\/\S*)?/i.exec(text); x.site = url && /\.(ua|com|net|org|info|media|news|tv|fm|online|site|укр|city|today|press|biz|eu|in)(\/|$)/i.test(url[0].replace(/[.,!?]+$/, '')) ? url[0].replace(/[.,!?]+$/, '') : undefined;
      const own = /(^| )(мии|мое|мого|моему|моего|моим|наш|нашого|наше|нашего|свое|свого|цеи|етот)( |$)/.test(x.s), chk = /(перевир|провер|скан|оцини|оцени|годит|пидход|подход|тест)/.test(x.s);
      if (!has('bil') && (chk && (x.site || (own && /(саит|медиа|видан|издан|газет|редакц)/.test(x.s))) || /самоперевир/.test(x.s) || (x.site && has('map')))) top = { t: topic('check'), s: 1 };
      else if (/(^| )(мене|мени|меня|мне|нас|нам) .*(вбит|вбют|убит|убют|погрож|угрож)/.test(x.s)) top = { t: topic('attack'), s: 1 };
      else if ((has('bar') || (has('por') && has('svob')) || (x.years.length && (has('por') || has('nap') || has('svob'))) || x.months.length >= 2 && x.years.some(y => y >= 2025) && /(порив|сравн|compar|vs|проти|против)/.test(x.s)) && !has('met')) top = { t: topic('baro'), s: 1 };
      else if (has('bil') && has('map') && (has('riz') || /(чи|или|и|та)/.test(x.s)) && !has('v')) top = { t: topic('diff'), s: 1 };
      else if (x.media.length && has('spys') && !has('map')) top = { t: topic('wl-who'), s: 1 };
      else if (has('rek') && !has('bil') && !has('map') && /порекоменд|рекомендован|рекомендув/.test(x.s) && /(мед|сми|нас|редакц|газет)/.test(x.s)) top = fam('map', used, x, has);
      else if (has('bil') || has('map')) top = fam(has('bil') ? 'wl' : 'map', used, x, has);
      else if (ctx && ctx.t.fam && words.length <= 7 && !strong.length && (words.length <= 5 || /^(а|и|ну|тоди) /.test(x.s)) && (near = family(ctx.t.fam, used)[0]).s > .45 && (near.s > top.s || /^а /.test(x.s))) top = near;
      else if ((has('sud') || /пода(л|в).* суд/.test(x.s)) && /(^| )(на|до|проти|против|к) (нас|мене|меня|нам|нашу|редакци)/.test(x.s)) top = { t: topic('slapp-do'), s: 1 };
      else if (x.region && /(скилки|сколько|яки|какие|чи е|есть ли)/.test(x.s) && /(редакц|медиа|сми|саит)/.test(x.s)) top = { t: topic('map-count'), s: 1 };
      else if (has('skarg')) top = { t: topic('cont'), s: 1 };
      else if (has('baz') && (x.base || x.region)) top = { t: topic('base'), s: 1 };
    }
    if (top.s < 1 && !f.has('#nap') && !f.has('#sud') && !f.has('#skarg') && !f.has('#map') && !f.has('#bil') && top !== near && (top.s < .5 || ALONE.has(top.t.id))) {
      const b = ['map', 'wl'].flatMap(k => family(k, used)).filter(z => ALONE.has(z.t.id) && z.c >= .5 && z.s - z.c > .12).sort((a, z) => z.s - a.s)[0];
      if (b && unknown(used) < 3) top = { t: b.t, s: 1 };
    }
    if (top.t.id === 'sos' && top.s < 1 && (!/(^| )(я|мени|мне|мене|меня|себе|себя|соби|хочу|жит[иь]?)( |$)/.test(x.s) || /(писат|новин|новост|висвитл)/.test(x.s)) || top.t.id === 'sos' && top.s < 1 && !/(^| )(жит |жити|самогуб|суицид|помер|вмер|умер|погано|плохо|сил |сили|психолог|допомог|помощ|помог|депрес|криз|емоц|вигор|выгор|виснаж|тривог|тревог|паник|стрес|травм|лайфлайн|lifeline)/.test(' ' + x.s + ' ')) top = { t: top.t, s: 0 };
    const wasAsked = asked;
    // посеред ділової розмови теж не підсовуємо випадкову тему
    if (ctx && top.t.id !== 'sos' && !top.t.fam && top.s < .7 && !strong.length && !DOMAIN.test(' ' + x.s) && unknown(used) > 0) top = { t: top.t, s: 0 };
    // коротка фраза без жодного слова про медіа: не підсовуємо випадкову тему (і після картки людини теж)
    if ((!ctx || /^ppl-/.test(ctx.t.id) && top.t.id !== ctx.t.id) && words.length < 5 && top.t.id !== 'sos' && top.s < 1 && !f.has('#map') && !(f.has('#bil') && f.has('#spys')) && !DOMAIN.test(' ' + fold(used)) && !x.region && !x.years.length && !(top.s >= .6 && !top.t.fam)) top = { t: top.t, s: 0 };
    if (words.length < 4 && toMe(x.s) && top.s < .8 && !/(мап|спис|барометр|джинс|стандарт|медиа|ими)/.test(x.s)) top = { t: top.t, s: 0 };
    if (top.s < .35 || (top.t.fam && top.s < .5 && !f.has('#map') && !(f.has('#bil') && f.has('#spys')) && top !== near && unknown(used) > 0) || (top.s < .6 && ['cont', 'slapp-do', 'who'].includes(top.t.id) && !f.has('#imi') && unknown(used) > 0)) {
      const g = (f.has('#bil') || f.has('#map') ? family(f.has('#bil') ? 'wl' : 'map', used) : r).filter(a => a.s > .32 && !a.t.chat && (DOMAIN.test(' ' + fold(used)) || f.has('#map') || f.has('#bil'))).slice(0, 3);
      const F = tone === 'formal' || liveTalk(); /* посеред ділової розмови «не знаю» звучить рівно, без жартів і балачки (рев'ю 6449951327) */
      if (/(загиб|загин|помер|померл|смерт|вбит|вбив|насил|згвалт|изнас|полон( |у|і)|плен( |у|е)|поранен|ранен|убит|погиб|самогуб|суицид)/.test(x.s) && !(typeof Safety !== 'undefined' && /^(idiom|negated)$/.test((Safety.read(String(text || '')) || {}).cls || ''))) return { topic: null, title: '', len: 'm', none: 1, grave: 1, chat: 0, blocks: [{ p: pick('grave', ['Точної відповіді в мене немає, а в такій темі вигадувати не можна. Зверніться, будь ласка, до людей з ІМІ, (050) 447-70-63. Якщо є загроза життю, телефонуйте 112.', 'Це серйозне запитання, і мені бракує надійних матеріалів, щоб відповісти. Краще поговорити з фахівцями ІМІ за номером (050) 447-70-63, а в небезпеці одразу телефонувати 112.']), lead: 1 }], src: [], next: g.map(a => a.t.q0 || cap(a.t.q[0])) };
      if (!F && wasAsked === 'desk' && words.length < 6 && !/\?/.test(text)) return say('me-from', pick('fa', FROM_ANY));
      if (!work() && !F && wasAsked && !g.length && words.length < 6 && !/(^| )(як|как|де|где|що|что|шо|чому|почему|коли|когда|хто|кто|чи|скилки|сколько)( |$)/.test(x.s) && !/\?/.test(text)) return say('me-any', pick('reply', REPLY), soft(/$^/));
      const ez = !F && !g.length && easy(x.s); if (ez) return ez;
      if (!work() && !F && !g.length && !DOMAIN.test(' ' + x.s) && /^(а |и |ну )?(я|мени|мне|мене|меня|(у|в) мене|(у|в) меня|ми|мы|(у|в) нас|мии|мои|моя|мое|наш|согодни|сегодня|вчора|вчера) /.test(x.s + ' ') && !/(^| )(як|как|де|где|що|что|чому|почему|коли|когда|хто|кто|чи)( |$)/.test(x.s)) return easy(x.s) || say('me-any', pick('lsay', LIFE.SAY), soft(/$^/));
      if (!work() && toMe(x.s) && ![...f.keys()].some(k => /^#(map|bil|bar|imi|baz)$/.test(k))) return say('me-any', F ? STORY.anyf[0] : pick('sh' + shaped(x.s), SHAPE[shaped(x.s)]), F ? null : soft(/$^/));
      const far = typeof LIFE !== 'undefined' && !g.length && !DOMAIN.test(' ' + fold(used)) && !LIFE.work.test(x.s) && words.length > 1 && /(^| )(як|как|де|где|що|что|шо|чому|почему|коли|когда|хто|кто|чи|скилки|сколько|яки\S*|яка|яке|какои|какая|какие|порад\S*|навищо|зачем)( |$)/.test(x.s);
      const man = /^(а |и )?(хто|кто) (такии|така|такая|такои|це|ето)( |$)/.test(x.s) && words.length <= 6;
      return { topic: null, title: '', len: 'm', none: 1, chat: 0, blocks: [{ p: F ? (mem.sl === STORY.lostf[0] ? CALM.lost[0] : STORY.lostf[0]) : man ? pick('nobody', STORY.nobody) : DOMAIN.test(' ' + fold(used)) || work() || words.length > 6 || /^[^а-яіїєґ]*$/i.test(text) && words.length > 3 ? pick('calmlost', CALM.lost) : far ? pick('lfar', LIFE.FAR) : g.length ? pick('near', STORY.near) : pick('lost', STORY.lost), lead: 1 }], src: [], next: far || !DOMAIN.test(' ' + fold(used)) && work() ? [] : g.length && !man ? g.map(a => a.t.q0 || cap(a.t.q[0])) : chips() };
    }
    score = top.s; return go(top.t, x, r);
  }
  const cap = s => { s = String(s || ''); if (!s || /\?$/.test(s)) return s; s = s[0].toUpperCase() + s.slice(1); return s.replace(/імі/g, 'ІМІ').replace('slapp', 'SLAPP') + (/^(як|що|хто|які|скільки|де|чим|чому|чи|через)/i.test(s) ? '?' : ''); };
  function go(t, x) { ctx = { t, x, len: x.len || 'm' }; const a = near2(build(t, x, ctx.len), t, x);
    if (desk && desk.white && /^wl-(in|crit|next|score|prep)$/.test(t.id)) front(a, pick('dwl', DESK.wlIn).replace('{m}', desk.n)); return a; }
  // якщо інша відповідь майже так само ймовірна, пропонуємо її першою
  function near2(a, t, x) { if (!t.fam || !x.q) return a; const [p, q] = family(t.fam, x.q); const o = p.t === t ? q : p; if (o && o.t !== t && o.s > p.s * .9 && score < 1) rival = 1; if (o && o.t !== t && o.s > p.s * .72) a.next = [o.t.q[0], ...a.next.filter(n => n !== o.t.q[0])].slice(0, 3); return a; }
  // Розширений пошук: читає ще й самі відповіді, бере довгу версію та додає сусідні теми
  let BODY; const WORDS = TOPICS.reduce((a, t) => a + t.q.length, 0), OPEN = TOPICS.filter(t => !t.chat && !/^w-/.test(t.id));
  const body = t => [t.t, ...(t.o || []), ...(t.m || []).flat(), ...(t.l || []).flat(), ...(t.list || []), ...(t.steps || []), t.doc ? t.doc.n : ''].join(' ');
  function inside(text) {
    BODY = BODY || OPEN.map(t => ({ t, w: new Set([...feats(body(t)).keys()].filter(k => k[0] !== 'g')) }));
    const n = new Map(); for (const b of BODY) for (const k of b.w) n.set(k, (n.get(k) || 0) + 1);
    const ks = [...feats(text).keys()].filter(k => k[0] !== 'g'), w = k => Math.log((BODY.length + 1) / ((n.get(k) || 0) + 1)), all = ks.reduce((a, k) => a + w(k), 0) || 1;
    return BODY.map(b => ({ t: b.t, s: ks.reduce((a, k) => a + (b.w.has(k) ? w(k) : 0), 0) / all })).sort((a, b) => b.s - a.s);
  }
  function deep(text, a) {
    const x = slots(text), found = inside(text), name = t => t.person ? t.w : t.media || /^org/.test(t.id) ? 'Що таке ' + t.t + '?' : cap((t.q.find(q => /[?]$/.test(q)) || t.q[0] || t.t || (t.next || []).find(q => /[?]$/.test(q)) || ''));
    if (a.none && DOMAIN.test(' ' + fold(text)) && found[0].s >= .62 && (found[0].s > found[1].s + .04 || found[0].s > .8)) { a = polish(go(found[0].t, x), text); a.guess = 1; }
    if (a.topic && !a.chat && !a.brief && a.len !== 'l') a = (canVary(a) ? againFor('l', a) : a.guess ? again('l') : null) || a; // довга версія саме цієї відповіді
    const mine = topic(a.topic), fams = mine && mine.fam ? family(mine.fam, text).filter(z => z.s > .3) : search(text).r.filter(z => z.s > .42), seen = new Set([a.topic]), also = [];
    const byQ = (a.next || []).map(q => ({ t: TOPICS.find(t => t.w === q || t.q.includes(q)) })), far = found.filter(z => z.s > .62 && fold(text).split(' ').filter(w => w.length > 2 && !STOP.has(w)).length > 2).slice(0, 4);
    const near = a.none ? far : mine && mine.fam ? [...fams.slice(0, 4), ...byQ, ...far] : [...byQ, ...far, ...fams.slice(0, 3)];
    for (const { t } of near) { if (!t || t.chat || seen.has(t.id) || also.length > 2) continue; seen.add(t.id); const o = t.fn || !t.o ? '' : t.o[0]; also.push({ t: t.t, q: name(t), p: o }); }
    return Object.assign({}, a, { deep: { q: WORDS, t: OPEN.length }, also, next: a.none ? a.next : [] });
  }
  // сам переходить у розширений режим: немає певної відповіді або запитання довге
  const unsure = (a, text) => !a.keep && (!!a.none || (!a.chat && fold(text).split(' ').length > 13)); /* відповідь про бота, за правилом чи безпекова картка (a.keep) не замінюється розширеним пошуком (етап 2s) */
  // «ГО Фенікс», «громадська організація Голос»: назва, яку варто пошукати в архіві
  const orgName = t => { const m = /(?:^|\s)(?:ГО|го|НГО|ГС|громадськ\S* організаці\S*|общественн\S* организаци\S*)\s+[«"“]?([^»"”?!.]{2,40})/.exec(t); return m && !/^(ими|імі|має сенс)$/i.test(m[1].trim()) ? m[1].trim() : ''; };
  // «Інша відповідь» і розширений пошук ззовні: той самий конверт, що й у звичайної відповіді (envelope.js)
  /* повтор: та сама остання видима відповідь (текст, тема, сутності, джерела), без пошуку й без зміни пам'яті розмови; у порожньому чаті коротке уточнення (Д24) */
  let shown = null; const seen = a => { if (a && !a.repeat) shown = a; return a; };
  /* людина побачила саме цю відповідь (етап 2h.3): уривки архіву чи довша версія додалися вже після того, як рушій запам'ятав свою. «Повтори», «детальніше» й збережений чат мають виходити з побаченого */
  const saw = (a, own) => { if (!a) return a; seen(a); if (own) lastAns = a; else if (lastAns && !a.repeat && lastAns !== a && lastAns.topic === a.topic) lastAns = a; return a; };
  function repeatE() { if (shown) { const b = JSON.parse(JSON.stringify(shown)); b.repeat = 1; return b; }
    const b = { topic: 'clarify', title: '', len: 's', chat: 0, fixed: 1, brief: 1, clarify: 1, blocks: [{ p: 'Поки що немає відповіді, яку можна повторити. Що хочете дізнатися?', lead: 1 }], src: [], next: ['Що таке ІМІ?'] }; return sign(b, 'repeat_empty'); }
  function againE(len, prev) { return own1(seen(againFor(len, prev || lastAns))); } // лише за рецептом відповіді; незмінювана відповідь дає null
  function deepE(text, a) { if (!a) return a; const env = envOf(a), b = deep(text, a); if (!b) return b;
    if (a.none && !b.none) { const es = entsOf(b).filter(e => e.kind !== 'topic').map(e => e.id); // розширений пошук сам знайшов тему
      if (ctx && ctx.t && ctx.t.id === b.topic) b.recipe = [pack(ctx)];
      Object.assign(b, { intent: INTENT(b.topic) || 'topic', reasonCode: 'deep_guess', matchQuality: 'similar', rawRankScore: a.rawRankScore || 0, resolvedEntityIds: es, entityIds: es, requestedEntityIds: es, missingEntityIds: [], excludedEntityIds: [], queryLang: a.queryLang });
      return Envelope.finish(b, { route: 'deep' }); }
    return carry(b, env, 'deep'); }
  const stateOf = () => ({ told: heard, adv, id: ctx && ctx.t.id, x: ctx && ctx.x, len: ctx && ctx.len, tone, offer, guest, desk, asked, care, past, folk, mem });
  function restoreTo(s) { mem = s && s.mem || fresh(); cur = null; lastEnv = null; lastAns = null; lastQ = ''; if (mem.cut === undefined) { mem.cut = 0; mem.cls = null; } mem.ents = (mem.ents || []).map(e => e.kind ? e : { ...e, kind: 'person', q: ENT(e.id) ? ENT(e.id).w : e.n, top: e.id }); folk = s && s.folk || {}; tone = s && s.tone || 'friendly'; offer = s && s.offer || null; guest = s && s.guest || null; desk = s && s.desk || null; asked = s && s.asked || false; care = s && s.care || 0; past = s && s.past || []; heard = s && s.told || []; adv = s && s.adv || []; ctx = s && topic(s.id) ? { t: topic(s.id), x: s.x, len: s.len } : null; }
  // точні аліаси ІМІ (аудит 2c): «IMI», «the IMI», «Institute of Mass Information» латиницею означають ІМІ ще до перевірки невідомого предмета.
  // Лише великими літерами й окремим словом, тож imi.org.ua, IMDb чи випадкові абревіатури не зачіпаються
  /* рос. «ими» малими літерами поруч із дієсловом («кто ими руководит?») це займенник; інакше в нормалізованому тексті він збігається з назвою ІМІ */
  const THEM = '(?:руковод|управля|возглавля|заведу|владе|занима|финансир|созда|основан|пользу)[а-яё]*';
  const IMI_ALIAS = t => String(t || '').replace(new RegExp('(^|\\s)(' + THEM + ')\\s+ими(?=[\\s?!.,]|$)', 'g'), '$1$2 ними').replace(new RegExp('(^|\\s)ими\\s+(' + THEM + ')', 'g'), '$1ними $2').replace(/\b(?:the\s+)?Institute\s+(?:of|for)\s+Mass\s+Information\b/gi, 'ІМІ').replace(/(^|[^A-Za-z0-9.\/@_-])(?:the\s+)?I\.?M\.?I\.?(?![A-Za-z0-9\/@_-]|\.[a-z])/g, '$1ІМІ');
  // точні англійські форми запитання про ІМІ як намір: «What is IMI?», «What does IMI do?», «Who heads IMI?». Відповідь українською, як і решта
  const IMI_X = '(?:the\\s+)?(?:ІМІ|imi)', EN_IMI = [[/^\s*(?:а\s+)?(?:тоді\s+|тогда\s+)?(?:скажи\s+|скажіть\s+)?(?:скільки\s+(?:років|рочків)|сколько\s+лет)\s+(?:вашому\s+)?(?:ІМІ|ими|imi|інституту)\s*[?.!]*\s*$/i, 'Коли заснували ІМІ?'],
    [/^\s*(?:hi|hello|hey)?[\s,!.]*(?:so\s+)?what\s+(?:does|do)\s+(?:the\s+)?(?:ІМІ|imi)\s+(?:\w+ly\s+|even\s+)?do\s*[?.!]*\s*$/i, 'Чим займається ІМІ?'],
    [new RegExp('^\\s*(?:what\\s+is|what\\s*s|whats|what\\s+does|what\\s+do\\s+you\\s+know\\s+about|tell\\s+me\\s+about|explain|describe)\\s+' + IMI_X + '(?:\\s+do)?\\s*[?.!]*\\s*$', 'i'), 'Що таке ІМІ?'],
    [new RegExp('^\\s*(?:who\\s+(?:heads|runs|leads|manages|directs)|who\\s+is\\s+(?:the\\s+)?(?:head|director|leader|chief)\\s+of)\\s+' + IMI_X + '\\s*[?.!]*\\s*$', 'i'), 'Хто керує ІМІ?'],
    [new RegExp('^\\s*(?:i\\s+(?:just\\s+)?(?:want|would\\s+like)\\s+to\\s+know|i\\s+wonder|(?:can|could)\\s+you\\s+tell\\s+me|(?:please\\s+)?tell\\s+me)\\s+what\\s+' + IMI_X + '\\s+(?:does|is|do)\\s*[?.!]*\\s*$', 'i'), 'Що таке ІМІ?']];
  /* «дякую, а хто голова НСЖУ?»: подяка не поглинає запитання */
  const THANKQ = t => { const m = /^\s*(?:о\s+|ок(?:ей)?[\s,]+|супер[\s,]+|ясно[\s,]+|добре[\s,]+)?(?:дякую|спасибо|спасибі|спс|дяки|thanks|thank you|thx)(?:\s+(?:велике|вам|тобі|дуже|щиро|большое|огромное|so much|a lot|very much))*\s*[,.!)]*\s+(\S+\s+\S.*)$/i.exec(t); return m && !thanksOnly(t) && /(^| )(хто|кто|що|шо|что|як|как|де|где|коли|когда|чому|почему|чи|скилки|сколко|яки\S*|яка|какие|какои|какая|розкаж\S*|расскаж\S*|покаж\S*|знаид\S*|наид\S*|what|who|how|when|where|why|which|can|do|does|is|are|tell|show)( |$)/.test(fold(m[1])) && !/^(за|що|шо|что|for|that) /.test(fold(m[1])) ? m[1] : t; };
  /* прізвище з бази, написане латинкою («Katrychenko», «Diachuk»), переводимо кирилицею (етап 2h.3). Ключ стирає різницю транслітерацій: г/х, и/і/й, я/ія, ю/ію, подвоєння. Лише слово з великої літери, лише точний збіг ключа з одним прізвищем */
  const latKey = w => fold(w).replace(/(^|[^а-я])/g, '$1').replace(/г/g, 'х').replace(/и?я/g, 'а').replace(/и?ю/g, 'у').replace(/и?е/g, 'е').replace(/и/g, '').replace(/(.)\1+/g, '$1');
  let SURS = null; const surs = () => { if (SURS) return SURS; SURS = new Map(); const add = n => { const p = String(n).split(' '), b = p[p.length - 1]; if (p.length !== 2 || b.length < 5) return; const k = latKey(b); if (k.length < 3) return; const L = SURS.get(k) || []; if (!L.includes(n)) L.push(n); SURS.set(k, L); }; for (const t of TOPICS) if (t.person && t.person.n) add(t.person.n); if (typeof REGDATA !== 'undefined') for (const r of REGDATA.people) add(r[0]); return SURS; };
  const lat1 = w => fold(translit(w.replace(/[’']/g, ''))), kinN = (a, b) => { const x = latKey(a), y = latKey(b); return x === y || x[0] === y[0] && x.length > 3 && y.length > 3 && (x.startsWith(y.slice(0, 4)) || y.startsWith(x.slice(0, 4))); }; /* ім'я поруч має бути тим самим: «Olena Diachuk» не Катерина Дячук */
  const LATIN = t => { if (!/[A-Z][a-z]{3,}/.test(t)) return t; const CAPW = /^[A-Z][a-z]+(?:[’'-][a-z]+)?$/, T = t.split(/(\s+)/), at = i => { const m = /^([(«"“]?)([A-Za-z][A-Za-z’'-]*?)((?:['’]s)?[.,!?;:)»"”]*)$/.exec(T[i] || ''); return m && CAPW.test(m[2]) && !EN_KEEP.test(m[2].toLowerCase()) ? m : null; };
    for (let i = 0; i < T.length; i += 2) { const m = at(i); if (!m || m[2].length < 4) continue; const L = (surs().get(latKey(lat1(m[2]))) || []).filter(n => fold(n.split(' ')[1])[0] === lat1(m[2])[0]); if (!L.length) continue; const p = i > 1 && at(i - 2), n = at(i + 2), P = p && !p[3] ? L.find(x => kinN(lat1(p[2]), fold(x.split(' ')[0]))) : null, N = n && !m[3] ? L.find(x => kinN(lat1(n[2]), fold(x.split(' ')[0]))) : null;
      if (P) { T[i - 2] = p[1] + P.split(' ')[0]; T[i] = P.split(' ')[1] + m[3]; } else if (N) { T[i] = m[1] + N; T[i + 2] = n[3]; } else if (!p && !n || p && p[3] && !n) { const S = [...new Set(L.map(x => x.split(' ')[1]))]; if (L.length === 1) T[i] = m[1] + L[0] + m[3]; else if (S.length === 1) T[i] = m[1] + S[0] + m[3]; } } return T.join(''); };
  const IMI_NORM = t0 => { const t = LATIN(THANKQ(String(t0 || ''))).replace(/\b(what|who|where|when|how)[’'ʼ]s\b/gi, '$1 is').replace(/(?<![а-яіїєґa-z])(м[іи]н[іи]|mini)[\s-]+(грант|grant)/gi, 'міні$2').replace(/\bMIPL\b/gi, 'МІПЛ').replace(/\b(?:NUJU|NSJU|NSZHU)\b/gi, 'НСЖУ').replace(/\bC[EC]DEM\b/gi, 'ЦЕДЕМ').replace(/^\s*(?:пас[іи]б\S*|спас[іи]бк[іи]|дякі|дяки|дяка|дякс|сяп|с[еэ]нкс|мерсі|мерси|thx|tnx|ty)(?=[\s!.,)]|$)/i, 'дякую').replace(/(?<![а-яіїєґa-z])прес+[\s-]?карт[ауиоіюя]*й?(?![а-яіїєґ])/gi, 'посвідчення журналіста'); const v = IMI_ALIAS(t).replace(/[’']/g, ' '); const r = EN_IMI.find(([re]) => re.test(v)); return r ? r[1] : IMI_ALIAS(t); };
  /* названі в тексті цілі: люди, установи, проєкти, медіа (для контракту плану, contract.js). Чиста функція */
  const namesOf = t => { const f = fold(t), L = textEnts(f).filter(e => e.kind !== 'topic').map(e => ({ id: e.id, n: e.n, kind: e.kind })); if (typeof REG !== 'undefined') for (const n of REG.mediaIn(f, t)) if (!L.some(z => z.n === n)) L.push({ id: 'media:' + n, n, kind: 'media' }); return L; };
  /* Відповідь за підказкою моделі (етап 2h, hybrid/arbiter.js). Модель називає лише тему з бази або вже відому ціль і аспект; текст, факти, джерела й пам'ять тут ті самі, що й для звичайної відповіді.
     h: { topic } або { entity, aspect, q }. Невідому тему чи ціль відхиляємо (null) */
  const ASP_Q = { boss: 'Хто керівник?', founder: 'Хто заснував?', created: 'Коли створено?', site: 'Який сайт?', contact: 'Які контакти?', owner: 'Хто власник?', money: 'Хто фінансує?', region: 'У якому регіоні працює?', role: 'Яка посада?', work: 'Де працює?', links: 'Який зв’язок з ІМІ?', who: 'Хто це?' };
  function askAs(text, h) { const said = IMI_NORM(String(text || '')); if (!h) return null;
    if (h.entity) { const e = entById(h.entity) || textEnts(fold(said)).find(z => z.id === h.entity); if (!e) return null; const P = prepare(said), q = ASP_Q[h.aspect] || h.q || e.q; P.d = { bind: { e, ref: { how: 'demo', type: null, pr: [], asp: h.aspect && h.aspect !== 'who' ? [h.aspect] : [], rest: [] }, q, ...(h.aspect === 'links' ? { rel: 1 } : {}) }, why: 'bound', fin: 1 }; P.ready = true; const a = seen(ask(said, P)); if (a) a.model = 1; return a; }
    const t = topic(h.topic); if (!t || t.chat) return null; const x = slots(said); ctx = { t, x, len: 'm' }; const a = polish(go(t, x), said); score = 1; rival = 0; a.asked = said; remember(said, a); note(said, a, []); a.model = 1; return seen(sign(a, 'model')); }
  const neutral = (text, ids) => { const said = IMI_NORM(String(text || '')); return seen(card(said, CALM.lost[0], 'no_match', { none: 1, topic: null, keep: null, next: (ids || []).map(i => topic(i)).filter(t => t && !t.chat && t.q && t.q[0]).map(t => t.q[0]) })); }, worry = text => { const said = IMI_NORM(String(text || '')), a = card(said, FS_TEXT, 'unsure_safe', { clarify: 1, topic: 'clarify' }); mem.fs = mem.turn; return seen(a); };
  /* для контракту (етап 2h.2): чи справді зміст узято з картки, на яку вказує topic, і до якого проєкту вона належить */
  const familyOf = id => { if (!id || typeof THREAD === 'undefined') return ''; const z = THREAD.S.find(q => q.id.test(id)); return z ? 's:' + z.n : ''; };
  /* усе, що база знає про ціль: її картка (для проєкту всі картки проєкту), трудова біографія, запис реєстру */
  const CT = new Map(), cardText = id => { id = String(id || ''); if (CT.has(id)) return CT.get(id); const strip = t => ({ ...t, q: 0, w: 0 }), t = topic(id), L = t ? [strip(t)] : [], w = typeof WORK !== 'undefined' && WORK[id.replace(/^ppl-/, '')], n = id.replace(/^(reg-[po]|media):/, ''); if (w) L.push(w); if (typeof DIRECT !== 'undefined') for (const d of DIRECT) if (d[0].test(id) || /^s:/.test(id) && typeof THREAD !== 'undefined' && THREAD.S.some(z => 's:' + z.n === id && TOPICS.some(q => z.id.test(q.id) && d[0].test(q.id)))) L.push(d[2]); if (/^s:/.test(id) && typeof THREAD !== 'undefined') { const z = THREAD.S.find(q => 's:' + q.n === id); if (z) for (const q of TOPICS) if (z.id.test(q.id)) L.push(strip(q)); }
    if (typeof REGDATA !== 'undefined') { const N = [n, t && t.person && t.person.n, t && t.t].filter(x => typeof x === 'string').map(fold); for (const r of REGDATA.people) if (N.includes(fold(r[0]))) L.push(r); for (const r of REGDATA.orgs) if ([r[0], ...r[1]].some(x => N.includes(fold(x)))) L.push(r); for (const r of REGDATA.map) if (N.includes(fold(r[1]))) L.push(r); } const v = L.length ? fold(JSON.stringify(L)) : ''; CT.set(id, v); return v; };
  const hostsOf = id => { const t = topic(id), n = String(id).replace(/^(reg-[po]|media):/, ''), N = [n, t && t.t, ...(t && t.q || [])].filter(x => typeof x === 'string').map(fold), U = [...(t && t.src || []).map(k => SRC[k] && SRC[k][2])]; if (typeof REGDATA !== 'undefined') for (const r of [...REGDATA.orgs.filter(r => [r[0], ...r[1]].some(x => N.includes(fold(x)))), ...REGDATA.map.filter(r => N.includes(fold(r[1])))]) U.push(...r.flat(2)); return [...new Set(U.filter(x => typeof x === 'string').flatMap(x => x.match(/[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi) || []).map(x => x.toLowerCase().replace(/^www\./, '')))]; };
  /* канонічне запитання одиниці знання дає лише зміст (етап 2h.2). У пам'яті лишаються справжні слова людини: про кого вона питала сама, коли згадано вперше, який був її текст */
  function askVia(text, q) { const said = IMI_NORM(String(text || '')), u0 = new Set(mem.ents.filter(e => e.u).map(e => e.id)), n0 = new Set((mem.named || []).map(e => e.id)), P0 = past.length ? past[past.length - 1] : null, a = ask(q); if (!a) return a; const mine = new Set(textEnts(fold(said)).map(e => e.id)), f = fold(said);
    for (const e of mem.ents) if (e.u && !u0.has(e.id) && !mine.has(e.id)) delete e.u; mem.named = (mem.named || []).filter(e => n0.has(e.id) || mine.has(e.id)); if (mem.dlg && mem.dlg.per && mem.dlg.per.turn === mem.dlg.turn) mem.dlg.per.q = /(?:19|20)\d\d/.test(said) ? said : ''; /* канонічне запитання одиниці людина не ставила */ const L = past[past.length - 1]; if (L && L !== P0) L.u = said; if (ctx && ctx.x) ctx = { ...ctx, x: { ...ctx.x, s: f, q: said } }; if (cur) cur = { ...cur, said, base: said, query: said, frame: cur.frame ? { ...cur.frame, s: f } : null }; a.asked = said; if (a.recipe) a.recipe = a.recipe.map(r => ({ ...r, x: r.x ? { ...r.x, s: f, q: said } : r.x })); return a; }
  /* відповідь не пройшла контракт (етап 2h.2). Чесна відмова тими самими словами, що й «немає даних» про відому ціль, або прохання уточнити. Викликають після повернення пам'яті, quiet нічого в ній не лишає */
  const refuse = (text, T, asp, quiet) => { const said = IMI_NORM(String(text || '')), z = quiet ? snapS() : null, t = (T || []).filter(x => !/^topic:/.test(x.id))[0], e = t && (entById(t.id) || textEnts(fold(t.n)).find(q => q.id === t.id)); let a; if (e) { const n = lack(e, ASP_ACC[asp] ? asp : ''); a = n.a; score = 1; rival = 0; remember(said, a); note(said, a, [e]); a = sign(a, n.why); } else a = neutral(text, []); if (z) backS(z); return quiet ? a : seen(a); };
  /* чого саме бракує в частковій відповіді */
  const partNote = (T, years, cmp) => [...(T || []).map(t => { const g = cmp ? firstOf(peek(/^ppl-|^reg-p:/.test(t.id) ? 'Хто це ' + t.n + '?' : 'Що таке ' + t.n + '?')) : ''; if (g) return g; /* порівняння: другу ціль доповнюємо фактом із її ж картки */ const e = entById(t.id) || textEnts(fold(t.n)).find(q => q.id === t.id); return e ? lackText(e, '') : ''; }), ...(years && years.length ? ['Перевірених даних за ' + years.join(', ') + (years.length > 1 ? ' роки' : ' рік') + ' у мене немає.'] : [])].filter(Boolean);
  const owns = a => { const t = a && topic(a.topic); if (!t) return false; const k = cardText(t.id); return (a.blocks || []).some(b => [b.p, ...(b.list || []), ...(b.steps || [])].some(x => typeof x === 'string' && x.split(/(?<=[.!?])\s+/).some(y => { const f = fold(y); return f.length > 12 && k.includes(f); }))); };
  /* речення, які рушій щойно склав сам із бази чи записів facts.js (етап 2h.3): контракт не шукає для них стороннього джерела. Зміниш хоч одне число чи ім'я, і речення вже не наше */
  const SAID1 = new Set(), own1 = a => { for (const b of a && a.blocks || []) if (!b.cite && !b.found) for (const t of [b.p, ...(b.list || []), ...(b.steps || [])]) if (typeof t === 'string') for (const x of t.split(/(?<=[.!?…])\s+/)) SAID1.add(fold(x)); if (SAID1.size > 4000) for (const k of [...SAID1].slice(0, 2000)) SAID1.delete(k); return a; };
  /* англійська репліка, якої рушій не зрозумів: друга спроба українською предметною лексикою (GLOSSQ). Береться лише впевнена відповідь з бази; інакше все лишається, як було, разом із пам'яттю */
  const pivot = (t, p) => { const lat = !PEEK && /[a-z]/i.test(t) && (t.match(/[а-яіїєґ]/gi) || []).length < t.length / 3, z = lat ? snapS() : null, a = ask(t, p); const few = t.trim().split(/\s+/).length < 6; if (!lat || !a || !(a.none && /^(no_match|known_entity)$/.test(a.reasonCode) || few && a.none && /^(aspect|context)_no_info$/.test(a.reasonCode)) || a.grave) return a;
    const g = glossQ(t).replace(/\bimi\b/g, 'ІМІ'), n = (g.match(/[а-яіїєґ’']{3,}/gi) || []).length - (t.match(/[а-яіїєґ’']{3,}/gi) || []).length, rest = (g.match(/\b[a-z]{3,}\b/g) || []).filter(w => !/^(who|whom|what|when|where|which|why|how|this|that|these|those|there|their|they|them|you|your|his|her|him|our|its|has|have|had|was|were|been|will|would|should|could|must|any|some|all|out|with|from|into|about|and|but|not|just|still|now|also|only|really|actually|currently|usually|journalists?|reporters?|does|did|get|let|yes|hello|thanks)$/.test(w)).length; /* лишилося незрозуміле слово: репліка може бути зовсім про інше («шолом для велосипеда»), тож лишаємо чесну відповідь */ if (n < (few ? 1 : 2) || rest) return a; const after = snapS(); backS(z); const b = ask(g[0].toUpperCase() + g.slice(1).replace(/ ?\?*$/, '?'));
    if (b && !b.none && !b.clarify && !b.chat && !/^(weak|none)$/.test(b.matchQuality || '') && !/^(safety|safe|safe-ok|sos)$/.test(b.topic || '')) { b.asked = t; if (b.confidence === 'high') b.confidence = 'medium'; return b; } backS(after); return a; };
  /* структурований запит для пошуку E5 (етап 2h.4): предмет, атрибут, період і тип продовження з єдиного стану діалогу */
  const SAYQ = { boss: 'хто керує, керівник', founder: 'хто заснував, засновник', created: 'коли створено, рік заснування', since: 'коли створено, від якого року', owner: 'хто власник', site: 'офіційний сайт', contact: 'контакти, як зв’язатися', money: 'хто фінансує, кошти, донори', work: 'де працює', role: 'посада', does: 'чим займається', people: 'команда, хто працює', often: 'як часто оновлюють', tenure: 'як давно працює', before: 'де працювала раніше', region: 'у якому регіоні', count: 'скільки, кількість', scope: 'кого охоплює', limit: 'прохідний поріг, критерії', entry: 'як потрапити', cost: 'скільки коштує, чи безкоштовно', next: 'коли наступний випуск', refuse: 'чому відмовили', who: 'хто складає, хто веде' };
  const structured = P => { if (typeof Dialog === 'undefined' || !P || !P.frame) return null; const S = mem.dlg || Dialog.fresh(), p = P.d && P.d.dlg || null, b = !p && P.d && P.d.bind && P.d.bind.e, q = Dialog.query(S, P.frame, p || (b && b.kind !== 'topic' && !P.frame.names.length ? { op: 'subject', ents: [{ id: b.id, n: b.n, kind: b.kind, known: 1 }], k: P.frame.facts[0] || P.frame.attr } : null), P.base, k => SAYQ[k] || ''); return q; };
  /* чи є незакрита небезпека (для переформулювання й пошуку): репліки під час неї модулі розуміння не чіпають */
  const openEv = () => { const L = care ? null : mem.ev && mem.ev.turn >= mem.turn - 1 && !mem.ev.safe ? mem.ev : evPaused(); return L && (L.now || L.who !== 'none') ? { kind: L.kind, med: !!L.med, live: L === mem.ev } : null; };
  const tense = said => typeof Safety !== 'undefined' && !!openEv() && !/\?\s*$/.test(said) && !evSubj(said) && (Safety.sick(said) || Safety.closer(said) || Safety.play(said));
  /* «кого саме?» наявними погодженими словами, коли в розмові кілька рівноцінних предметів (етап 2h.5) */
  const which = (text, people) => { const said = IMI_NORM(String(text || '')); return seen(card(said, people ? WHO_Q : WHAT_Q, 'ambiguous_referent', { clarify: 1, topic: 'clarify' })); };
  /* самостійне запитання після переформулювання (етап 2h.5): попередні предмети на нього не впливають, а стан безпеки, лічильник реплік і тон лишаються */
  const alone = () => { const m = mem; mem = { ...fresh(), turn: m.turn }; for (const k of ['ev', 'evp', 'fs']) if (m[k] !== undefined) mem[k] = m[k]; cur = null; ctx = null; offer = null; lastQ = ''; };
  return { alone, which, reminded: a => !!(a && (a.blocks || []).some(b => b.p === SAFE_REM)), command: t => !!cmdOf(t), structured, openEv, tense, made: t => SAID1.has(fold(t)), saw, injured: said => { const a = card(said, SAFE_OTHER, 'danger_medical', { grave: 1 }); mem.ev = { kind: 'injury', job: 'none', who: 'other', med: 1, now: true, safe: 0, topic: 'safety', q: said, p: SAFE_OTHER, turn: mem.turn }; return a; }, owns, askVia: (t, q) => own1(askVia(t, q)), refuse, partNote, familyOf, safeFirst, urgentFix, titleOf: id => { const t = topic(id); return t ? t.person && t.person.n || t.t || (t.q || [])[0] || '' : ''; }, cardText, hostsOf, namesFor: id => { const t = topic(id), R = typeof REGDATA !== 'undefined' ? REGDATA.orgs : [], base = t ? [t.person && t.person.n, t.t].filter(Boolean) : [String(id).replace(/^reg-[po]:|^media:/, '')], F = base.map(fold), o = R.find(x => [x[0], ...x[1]].some(n => F.includes(fold(n)))); return [...new Set([...base, ...(o ? [o[0], ...o[1]] : [])])].filter(n => typeof n === 'string' && !/помилка/.test(n)); }, feats, fold, resolve, refer, names: namesOf, snap: snapS, back: backS, askAs: (t, h) => own1(askAs(t, h)), neutral, worry, known: id => { const t = topic(id); return !!t && !t.chat; }, label: id => { const t = topic(id); return t ? fold([t.person && t.person.n, t.t, t.media && (t.media.n || t.media), (t.q || []).join(' ')].filter(x => typeof x === 'string').join(' ')) : ''; }, lex: (t, n) => rank(IMI_NORM(t)).filter(r => !r.t.chat && !/^me-/.test(r.t.id)).slice(0, n || 8).map(r => [r.t.id, r.s]), live: () => mem.ev, current: () => mem.ents.filter(e => e.kind !== 'topic').sort((x, y) => y.turn - x.turn).map(e => ({ id: e.id, n: e.n, kind: e.kind, turn: e.turn })), prepare: t => Intent.repeat(t) ? { ready: true, repeat: 1, query: t, d: null } : prepare(IMI_NORM(t)), hear: (t, a, g, p) => seen(hear(IMI_NORM(t), a, g, p)), alias: IMI_NORM, rate: a => !a ? a : a.envelope ? Envelope.finish(a) : sign(a, 'search'), orgName, crisis: t => CRISIS.test(fold(t)), deep: deepE, unsure, family, idx, ask: (t, p) => Intent.repeat(t) ? repeatE() : own1(seen(pivot(IMI_NORM(t), p))), again: againE, suggest, search, slots, tone: () => tone, reset(all) { if (all) { bags = {}; for (const k in last) delete last[k]; } mem = fresh(); cur = null; lastEnv = null; lastAns = null; lastQ = ''; ctx = null; offer = null; guest = null; desk = null; asked = false; care = carer = 0; past = []; heard = []; adv = []; folk = {}; tone = 'friendly'; shown = null; hunch = 0; redo = 0; asks = 0; ctxAt = null; /* новий чат не успадковує прапорців попередньої розмови (етап 2c) */ }, state: stateOf, memory: () => mem, restore: restoreTo,
    render(id, said, pol) { const z = snapS(); try { const a = polCard(id, said); a._pol = { rule: pol && pol.rule || 'POL-FALLBACK' }; return Envelope.finish(a, { route: 'restore' }); } finally { backS(z); } } };
})();
