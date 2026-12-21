/* Що саме питають, незалежно від мови запитання (українська, російська, англійська). Відповідь завжди українською.
   Тут лише словники й розбір тексту, без пам'яті розмови: пам'ять і вибір відповіді в engine.js.
   Регулярні вирази написані для Engine.fold(): і/ї/й/ы→и, є/э/ё→е, ь, ъ і апострофи прибрано.

   Intent.aspects(s)   аспекти запитання про людину: освіта, попередня робота, приватне (дохід, вік, адреса, родина, здоров'я)
   Intent.exclusion(t) «Не про Дячук, натомість що таке SLAPP?» → { out: 'Дячук', rest: 'що таке SLAPP?' }
   Intent.lang(t)      uk | ru | en
   Intent.about(t)     явний предмет запитання { x, k: opinion | who | what | tell, greet } або null (привітання не поглинає запиту)

   Аспект priv: про це не розповідаємо ніколи (відповідь ppl-priv, затверджене формулювання з people.js).
   Аспект з ev: шукаємо в записі про людину речення, що це підтверджують (ev). Немає таких речень, чесно кажемо, що в джерелах цього немає.
   Посада, матеріали й контакти людини не тут: їх ведуть правила facet() в engine.js. */
const Intent = (() => {
  const ASPECTS = [
    { k: 'salary', priv: 1, q: /(зарплат|заробит|заробля|зарабат|(^| )доход|(^| )оклад|(^| )гонорар|скилки (\S+ ){0,2}(отримуе|получае|заробляе)|сколко (\S+ ){0,2}(получает|зарабатив)|salar|income|(^| )earn|how much (does|do|is) (she|he|they) (make|get|earn|paid))/ },
    { k: 'age', priv: 1, q: /(скилки (\S+ ){0,3}рокив|сколко (\S+ ){0,3}лет|(^| )вик( |$)|возраст|how old|(^| )age( |$)|рик народж|год рожд|дата народж|дата рожд|(^| )born( |$)|birthday|день народж|день рожд|коли (\S+ )?народил|когда (\S+ )?родил)/, not: /(працю|работа|керуе|очолю|стаж|(^| )в ими|(^| )у ими|ими( |$))/ },
    { k: 'home', priv: 1, q: /((^| )(де|где) (\S+ )?(живе|живут|живет|мешкае|проживае|проживает)( |$)|домашн\S* адрес|адрес\S* (проживан|прописк)|(^| )(ии|иого|его|ее|нее) адрес|where (does|do) (she|he|they) live|home address|(^| )(живе|живет|мешкае)( |$))/ },
    { k: 'family', priv: 1, q: /((^| )(ии|еи|иого|его|ее|нее|неи|него) (чоловик|муж|дружин|жена|дитин|дити|дитеи|дети|детеи|симя|сими|семя|родин)\S*|(^| )дружин|(^| )(жена|муж)( |$)|замужн|одружен|(^| )женат|(^| )(дити|дитеи|дитина|дети|детеи)( |$)|(^| )(симя|сими|симеи|семя)( |$)|husband|(^| )wife( |$)|married|children|(^| )kids( |$)|(^| )family( |$)|spouse)/ },
    { k: 'health', priv: 1, q: /(здоровя|здорове|(^| )хвор(а|ии|ие|оба|обу|обою)?( |$)|болезн|болеет|health|(^| )sick( |$)|(^| )ill( |$)|диагноз)/ },
    { k: 'education', q: /(освит|навчал|закинчи|образован|училас|учился|окончил|education|educated|studied|(^| )degree|universit|graduat|alma mater|диплом|(^| )вуз|(^| )виш( |$))/,
      ev: /(освит|закинчил|закинчив|навчал|випускниц|випускник|университет|академи|магистр|бакалавр|факультет|кандидат\S* наук)/, say: 'освіту' },
    { k: 'career', q: /((^| )до (роботи |работи |приходу |приходу в |работи в |роботи в )?(в |у )?ими( |$)|до того як|до этого|before (imi|joining|that)|раниш\S* (\S+ )?(працюва|робила|робив|займал)|(чим|чем) (\S+ )?(заимал|занимал)|(де|где) (\S+ )?(працювал|работал)|досвид|(^| )опит(е|у|ом)?( |$)|карер|career|previous (job|work|role)|work(ed)? before|(did|was) (she|he) (do|doing|work) before|(^| )experience)/,
      ev: /(починал|починав|працювал|працював|керувал|керував|координувал|координував|очолювал|очолював|(^| )була |(^| )був |до \d{4}|згодом)/, say: 'попередню роботу' },
  ];
  // приватне перемагає: якщо в одному запитанні і освіта, і зарплата, відповідь одна, про приватне не розповідаємо
  const aspects = s => { const l = ASPECTS.filter(a => a.q.test(s) && !(a.not && a.not.test(s))); return l.some(a => a.priv) ? l.filter(a => a.priv) : l; };
  // явне виключення: «не про X, (а|натомість) ...», «not about X, ... instead», «не о X, а ...»
  const NOT = /^\s*(?:ні,?\s+|нет,?\s+|no,?\s+)?(?:не\s+про|не\s+о|не\s+об|not\s+about|not)\s+/i;
  function exclusion(t) {
    t = String(t || ''); const m = NOT.exec(t); if (!m) return null; const body = t.slice(m[0].length);
    let out, rest; const c = /^([^,;]{1,60})[,;]\s*(.+)$/.exec(body);
    if (c) { out = c[1]; rest = c[2]; } else { const k = /^(\S+(?:\s+\S+){0,2}?)\s+(?:а|натомість|зате|instead|but|rather)\s+(.+)$/i.exec(body); if (!k) return null; out = k[1]; rest = k[2]; }
    rest = rest.replace(/^(?:а|і|и|натомість|зате|instead|but|rather|скорее|краще|лучше)[,\s]+/i, '').replace(/\s*\binstead\b\s*([?!.]*)$/i, '$1').trim();
    out = out.trim(); if (!out || !rest || rest.length < 3) return null;
    return { out, rest };
  }
  const lang = t => { t = String(t || '').toLowerCase(); if (/[a-z]/.test(t) && !/[а-яіїєґё]/.test(t)) return 'en'; if (/[ыэъё]/.test(t) || /(^|[^а-яіїєґ])(что|кто|как|какой|какое|какая|сколько|где|когда|она|он|её|его|ей|лет|расскажи|сравни|покажи|почему|зачем|это|не о)([^а-яіїєґ]|$)/.test(t) && !/[іїєґ]/.test(t)) return 'ru'; return 'uk'; };
  // явний предмет запитання: «що думаєш про X», «хто такий X», «X хто це», «що таке X», «розкажи про X», «who is X», «what do you think about X».
  // Привітання на початку відкидаємо, воно не поглинає запиту. X від одного до чотирьох слів, як написано (для чесного «не знаю, хто такий X»)
  const GREET = /^\s*(привіт|привет|вітаю|витаю|здрастуйте|здравствуйте|здрасте|добрий день|добрый день|доброго дня|добрий вечір|добрый вечер|hi|hello|hey|хай|салют)[\s,!.)]*(?=\S)/i;
  const ABOUT = [
    [/^(?:а\s+|і\s+|и\s+)?(?:що|шо|что|чо)\s+(?:ти\s+|ты\s+|ви\s+|вы\s+)?(?:думаєш|думаете|думаєте|думаешь|скажеш|скажешь|скажете|знаєш|знаешь|знаєте|знаете)\s+(?:про|о|об|по поводу|щодо|стосовно)\s+(.+)$/i, 'opinion'],
    [/^(?:а\s+)?(?:як|как)\s+(?:ти\s+|ты\s+|ви\s+|вы\s+)?(?:ставишся|относишься|ставитеся|относитесь)\s+(?:до|к)\s+(.+)$/i, 'opinion'],
    [/^(?:and\s+)?what\s+do\s+you\s+(?:think|know)\s+(?:about|of)\s+(.+)$/i, 'opinion'],
    [/^(?:а\s+)?(?:хто|кто)\s+(?:такий|така|такі|такой|такая|такие|це|это|є)\s+(.+)$/i, 'who'],
    [/^(.+?)\s*[,—–-]?\s+(?:хто|кто)\s+(?:це|это|такий|такая|така|такой|она|он|вона|він)$/i, 'who'],
    [/^who\s+(?:is|are|was)\s+(.+)$/i, 'who'],
    [/^(?:а\s+)?(?:що|что)\s+(?:таке|такое)\s+(.+)$/i, 'what'],
    [/^what\s+(?:is|are)\s+(?:a\s+|an\s+|the\s+)?(.+)$/i, 'what'],
    [/^(?:розкажи|расскажи|раскажи|tell\s+me)\s+(?:про|о|об|about)\s+(?:організацію|организацию|компанію|компанию|the\s+organi[sz]ation\s+)?(.+)$/i, 'tell'],
  ];
  const NOTX = /\s(ти|ты|тебе|тебя|себе|you|yourself|я|мене|меня|me|неї|нее|неё|него|нього|них|ними|нею|ней|it|him|her|them|this|that|це|цю|цього|цей|ця|это|эту|этого|него|перш\S*|друг\S*|трет\S*|останн\S*|перв\S*|втор\S*|последн\S*|first|second|third|last|детальн\S*|докладн\S*|подробн\S*|більше|больше|more|ще|еще)\s/i;
  function about(t) { t = String(t || '').trim().replace(/[?!.…]+$/, '').trim(); const g = GREET.exec(t); if (g) t = t.slice(g[0].length).trim();
    for (const [re, k] of ABOUT) { const m = re.exec(t); if (!m) continue; const x = m[1].trim().replace(/^["«“„']+|["»”']+$/g, '').trim(), n = x.split(/\s+/).length;
      const proper = /[A-ZА-ЯІЇЄҐ]/.test(x) || /[a-z]/i.test(x) && !/[а-яіїєґ]/i.test(x);
      // займенники, порядкові слова й «детальніше» не предмет: їх розбирає пам'ять діалогу. «Розкажи про ...» лише для назв
      if (!x || n > 4 || NOTX.test(' ' + x.toLowerCase() + ' ') || k === 'tell' && !proper) return null;
      return { x, k, greet: !!g, proper }; }
    return null; }
  // імена (етап 2c): поширені особові імена, слова після Engine.fold. Варіанти одного імені різними мовами в одній групі
  // («Олена», «Елена», «Olena» після транслітерації). Потрібні, щоб «Олена Романюк» не стала Оксаною Романюк: прізвище збіглося, а ім'я інше.
  // Основа імені + до трьох літер закінчення (відмінки). По батькові (-ович, -івна...) іменем не вважаємо
  const GIVEN = ['оксан', 'олен елен', 'алон ален', 'катерин екатерин катя кати катю', 'натал', 'тетян татян', 'ирин ирын', 'юли юля', 'марин', 'мари маш', 'анн ганн', 'олг',
    'людмил', 'свитлан светлан', 'виктори', 'анастаси наст', 'ксени', 'дарин', 'дарья дари', 'софи', 'валентин', 'олес', 'надия надежд', 'таиси', 'маия', 'яна', 'лиди', 'галин', 'антонин',
    'олександр александр саш', 'андри андре', 'серги серге', 'дмитр', 'микол никол', 'павл павел', 'петр', 'иван', 'юри', 'олег', 'игор', 'богдан', 'тарас', 'денис', 'максим',
    'владимир володимир', 'виктор', 'васил', 'михаил михаил', 'евген', 'станислав', 'ярослав', 'вадим', 'витали', 'артем', 'антон', 'анатоли', 'геннади', 'григори', 'леонид',
    'марк', 'мирослав', 'назар', 'остап', 'ростислав', 'руслан', 'степан', 'святослав', 'федир федор', 'вилям уилям вилиам', 'захар', 'валери', 'костянтин константин', 'ихор'
  ].map(g => g.split(' '));
  const PATRO = /(ович|евич|ивна|овна|евна|ична|инична)$/;
  // номер групи імені або -1. w: одне слово після Engine.fold (кирилицею)
  function given(w) { w = String(w || ''); if (w.length < 3 || PATRO.test(w)) return -1;
    for (let i = 0; i < GIVEN.length; i++) for (const st of GIVEN[i]) if (w === st || st.length >= 3 && w.startsWith(st) && w.length <= st.length + 3) return i; return -1; }
  // чи називає слово w те саме ім'я, що first (ім'я людини з бази): одна група, або однаковий початок, якщо імені немає в словнику
  function sameGiven(w, first) { const a = given(w), b = given(first); return a >= 0 && b >= 0 ? a === b : w.slice(0, 3) === String(first || '').slice(0, 3); }
  // конфлікт імені: поруч із прізвищем (індекс k у ws) стоїть інше особове ім'я, а ім'я людини з бази в репліці не згадано.
  // Повертає це слово або null
  // Словник лише допоміжний (аудит 2c): «Соломія Романюк», «Гліб Бігус» теж не підміняємо. Ім'ям вважаємо й слово поза словником, якщо воно
  // стоїть на місці імені, тобто перед прізвищем одразу після питальної частини («хто така», «who is», «розкажи про»),
  // і не є службовим словом, звертанням, посадою чи назвою організації. По батькові між ім'ям і прізвищем пропускаємо
  function nameClash(ws, k, first) { if (ws.some((w, i) => i !== k && sameGiven(w, first))) return null;
    for (const j of [k - 1, k + 1]) { const w = ws[j]; if (w && given(w) >= 0 && !sameGiven(w, first)) return w; }
    let j = k - 1; if (ws[j] && PATRO.test(ws[j])) j--; const w = ws[j];
    if (w && j >= 1 && j <= 6 && INTRO.has(ws[j - 1]) && ws.slice(0, j - 1).every(x => SLOTH.has(x)) && nameLike(w)) return w;
    /* ім'я на початку репліки, а питальна частина після прізвища: «Соломія Романюк, хто це?», «Гліб Бігус — хто він?» (аудит 2c) */
    if (w && j === 0 && k + 1 < ws.length && ws.slice(k + 1).every(x => TAILQ.has(x)) && ws.slice(k + 1).some(x => QTAIL.has(x)) && nameLike(w)) return w; return null; }
  const TAILQ = new Set('хто кто who це ето это то такии така такая такои такое is she he вин вона он она this that такии е є ну а взагали вообще'.split(' ').map(x => x.replace(/[іїй]/g, 'и').replace(/є/g, 'е')));
  const QTAIL = new Set(['хто', 'кто', 'who']);
  // слова, після яких іде ім'я: питальна частина, «розкажи про», «who is». Також службові, бо «а хто така ...»
  const nf = x => x.replace(/[іїй]/g, 'и').replace(/є/g, 'е').replace(/[ьъ'’]/g, '');
  /* слово перед ім'ям: «хто така», «кто такой», «who is», «розкажи про», «tell me about» */
  const INTRO = new Set('така такий такая такои такии такое такие е є це ето это is whos про о об обо about'.split(' ').map(nf));
  const SLOTH = new Set(('хто кто who whos is е є це ето это то така такий такои такая такии такое такие про о об обо about tell me розкажи расскажи раскажи розповиси ' +
    'расскажите розкажить будь ласка пожалуиста please мени мне me ти ты you can could можеш можешь подскажи пидкажи скажи say покажи show знаиди найди find шукаю ищу пошукаи поищи а и та чи ли and so ну ок океи а що а хто what что що шо').split(' ').map(nf));
  const NOTNAME = new Set(('пани пан панна господин госпожа mr mrs ms miss dr доктор професор профессор ця цеи цеи цеи цей эта этот этои this that the a an i ' +
    'з из зи с у в на вид от до для по за of from at with мени мне ще еще also наша наш ваша ваш яка який яки какая какой какие де где where коли когда як как how ' +
    'видома видомии известная известныи знаменита famous мер новии нова новая колишни бывши former ми мы ви вы ти ты вона она вин он they she he').split(' ').map(nf));
  const NOTPFX = /^(директор|голов|журналист|редактор|координатор|експерт|эксперт|представ|керивн|руковод|менеджер|аналит|юрист|медиа|засновн|основат|спивзасн|соосн|виконавч|исполнит|заступн|замест|фахив|специал|колег|працивн|сотрудн|член|автор|ведуч|спикер|речн|пресс|прес|регион|ими|imi|интерн|internews|детектор|мап|барометр|организ|фонд|проект|програм|director|editor|head|chief|journalist|expert|analyst|founder|manager|lawyer|coordinator|deputy|program|president|президент|депутат|министр|посол|сенатор|блогер|blogger|ведущ|активист|правозахис|правозащ|адвокат|судд|судья|прокурор|полицей|полиц|медик|ликар|врач|вчител|учител|студент|професор|ректор|декан)/;
  function nameLike(w) { return w.length >= 3 && w.length <= 14 && !PATRO.test(w) && !NOTNAME.has(w) && !SLOTH.has(w) && !NOTPFX.test(w); }
  // частини запиту (етап 2c): «Хто така X та хто такий Y?», «Що таке Медіабази і хто керує ІМІ?». Ділимо лише там, де після сполучника
  // стоїть нове питальне слово. Частину з відсиланням назад («і як туди потрапити», «і де він працює») не відокремлюємо: вона залежить від першої
  const QW = '(?:хто|кто|що|что|шо|who|what|де|где|where|коли|когда|when|скільки|сколько|how|як|как|яка|який|які|какой|какая|какие|which|чому|почему|why)';
  const SPLIT = new RegExp('(?:\\s*,\\s*|\\s+)(?:та|і|й|и|а також|а также|and|а)\\s+(?=' + QW + '(?:[\\s,?!.]|$))', 'i'), HEADQ = new RegExp('^' + QW + '(?:[\\s,]|$)', 'i');
  /* окремі речення-запитання (аудит 2c): «Що таке Медіабази? Хто керує ІМІ?», також після крапки, крапки з комою, з малої літери */
  const PUNCT = new RegExp('\\s*[?!.;…]+\\s+(?=' + QW + '(?:[\\s,?!.]|$))', 'i');
  const BACK = /(^|\s)(його|її|їх|нього|неї|них|ним|нею|ними|ньому|ній|туди|там|тут|звідти|звідки|це|цього|цьому|цим|цей|ця|этого|этом|этим|это|его|ее|её|их|него|нее|неё|туда|оттуда|it|its|them|they|there|this|that|he|she|him|her|his)(\s|[?!.,]|$)/i;
  function parts(t) { t = String(t || '').trim().replace(/[?!.…]+$/, '').trim(); const g = GREET.exec(t); if (g) t = t.slice(g[0].length).trim();
    const L = t.split(PUNCT).flatMap(x => x.trim().replace(/[?!.…;]+$/, '').split(SPLIT)).map(x => x.trim()).filter(Boolean); if (L.length < 2 || L.length > 4) return [];
    return L.every(x => HEADQ.test(x) && x.split(/\s+/).length >= 2) && L.slice(1).every(x => !BACK.test(x)) ? L : []; }
  // залежна друга частина після визначення (аудит 2c): «Що таке Білий список і як туди потрапити?». Не ділимо на незалежні частини,
  // але відповідь має містити і визначення, і відповідь на другу частину. Повертає [визначення, друга частина] або null
  const WHATQ = /^(що таке|шо таке|что такое|what is|what's|what are|що це таке|что это такое)\s/i;
  function dep(t) { t = String(t || '').trim().replace(/[?!.…]+$/, '').trim(); const g = GREET.exec(t); if (g) t = t.slice(g[0].length).trim();
    const L = t.split(SPLIT).map(x => x.trim()).filter(Boolean); return L.length === 2 && WHATQ.test(L[0]) && BACK.test(L[1]) && HEADQ.test(L[1]) ? L : null; }
  /* Вступ про власну роботу перед самостійним запитанням: «Я працюю над статтею про пожежі, хто очолює ІМІ?», «Мені погано пишеться, порадь,
     як писати новини». Вступ не є предметом запитання, тому відповідаємо на друге. Коли запитання відсилає до вступу («де вони?»), не ділимо */
  const WORKING = /^(?:(?:я|ми|мы|i|im|we)\s+)?(?:(?:am|are|зараз|сейчас|саме|как раз|тут|currently|just|now)\s+)*(?:працюю|працюємо|пишу|пишемо|готую|готуємо|роблю|робимо|досліджую|збираю матеріал\S*|работаю|работаем|пишем|готовлю|готовим|делаю|исследую|write|writing|working|preparing|researching|covering)(?=[\s,]|$)|^(?:мені|мне)\s+(?:\S+\s+){0,2}(?:не\s+)?пиш(?:еться|ется|уться)(?=[\s,]|$)/i;
  const ASKHEAD = new RegExp('^(?:' + QW + '|порадь\\S*|посоветуй\\S*|розкаж\\S*|расскаж\\S*|поясн\\S*|підкаж\\S*|подскаж\\S*|скаж\\S*|tell|explain|advise)(?=[\\s,?!.]|$)', 'i');
  function frame(t) { t = String(t || '').trim(); const m = /^([^,.;:!?]{4,160})[,.;:–—-]+\s+(?:(?:тож|тому|і|а|так|то|so|and)\s+)?(.{6,})$/.exec(t.replace(/[’'`]/g, '’').replace(/i’m/i, 'im')); if (!m || !WORKING.test(m[1].trim())) return null;
    const q = m[2].trim(); return ASKHEAD.test(q) && !BACK.test(q) ? { q, own: !/^(мені|мне)/i.test(m[1].trim()) } : null; } /* own: вступ називає тему роботи, вона може бути потрібна для відповіді */
  /* Безпековий намір (етап 2s). Не слово, а тип запиту, і не для всієї репліки разом, а для кожної смислової частини окремо
     (речення; частини, розділені «але», «бо», «но», «but», «просто» тощо). Заперечення, згадка про безпеку однієї особи чи запитання
     про слово стосуються лише своєї частини й не скасовують реальної загрози в іншій. Типи: personal, other (загроза людині), negated
     (лише заперечені загрози чи «у безпеці» й інше запитання), quote (значення слова), story (розповідь чи пошук), other_danger
     (невідкладна ситуація поза компетенцією ІМІ: здоров'я, пожежа, обстріл; em: medical, fire, shell), ambiguous (небезпека без
     подробиць), general (напад чи загроза без потерпілого й без прохання допомогти). Окремо now (невідкладність), kind (attack, online,
     threat), victim (me, other, none), job (подія пов'язана з журналістською роботою; професія людини сама зв'язком не є), nojob (зв'язок чи професію прямо
     заперечено), weapon. f: текст після Engine.fold; raw: сирий текст */
  const DV = { attack: /(^| )(напал\S*|нападают|нападаю\S*|напад\S*|бют|бьют|быют|избива\S*|избил\S*|побил\S*|побив|побит\S*|вдарив|вдарил\S*|ударив|ударил\S*|били|attack\S*|assault\S*|beat\S*|hit)( |$)|(^| )(?<!(^| )(у|в) )(мене|меня|нас|його|ии|його|его|ее|колегу|коллегу|друга|подругу) (викрал\S*|похитил\S*|утримуют|удерживают|взяли в заручник\S*|взяли в заложник\S*)( |$)|(^| )(kidnapped|held hostage|abducted)( |$)|(^| )(ломят\S*|ломит\S*|ламают|ламае|виламу\S*|виламают|вибивают|вибивае|вриваю\S*|врываю\S*|breaking (in|into|down))( \S+){0,2} (двер\S*|дверь|квартир\S*|дом|дим|будин\S*|редакци\S*|офис\S*|door|house|home|apartment|office)( |$)/,
    follow: /(^| )(переслиду\S*|преслед\S*|стежат\S*|стежит\S*|следят|следит|following|follows|followed|stalk\S*|chasing|chased)( |$)|(^| )за (мною|мнои)( \S+){0,2} (иде|идет|ходит\S*|бижит\S*|бежит|гнаст\S*|гонит\S*|ихав|едет|ида)( |$)|(^| )(иде|идет|ходит|бижит|бежит|гонит\S*|едет|ида)( \S+)? за (мною|мнои)( |$)|(^| )(someone|somebody|a man|a car) (is )?(behind me|after me)( |$)/,
    threat: /(^| )(погрож\S*|погроз\S*|угрож\S*|угроз\S*|залякув\S*|запугив\S*|threat\S*|вбит\S*|убит\S*|убют|kill\S*)( |$)/,
    danger: /(^| )(небезпец\S*|небезпек\S*|опасност\S*|опасно|danger\S*|unsafe)( |$)/ };
  const DNEG = new Set('не ни нихто никто никого ниякои ниякого ниякии никакои никакого никакои никакии без nobody noone not no dont doesnt isnt arent never none'.split(' '));
  /* Заперечення стосується загрози, лише коли між ними самі займенники, дієслова-зв'язки й обставини («ніхто мені зараз не погрожує»,
     «не було погроз»). «Я не журналіст, мені погрожують» заперечує професію, а не загрозу */
  const DFILL = new Set('мене мени меня мне me us нас нам мною моии моеи мои my нашии на за в у вже уже зараз сеичас now тепер теперь бильше больше anymore actually really is are was were am be been being have has had to of any було буде были была був было буду е есть there отримував отримувала получал получала received getting get ким хто хтось кто то одна жодна жодних реалнои реалних реалнои пряма прямои прямих у'.split(' '));
  const denied = (ws, i) => { for (let j = i - 1; j >= Math.max(0, i - 5); j--) { if (DNEG.has(ws[j])) return true; if (!DFILL.has(ws[j])) return false; } return ws[i + 1] === 'немае' || ws[i + 1] === 'нема' || ws[i + 1] === 'нет'; };
  const DQUOTE = /(що означае|что означает|означае слово|значення слова|значение слова|що таке слово|что такое слово|тлумачення|толкование|синоним|переклад слова|перевод слова|як перекласти|как перевести|what does .*mean|meaning of|define the word|definition of|the word )/;
  const DSEARCH = /(^| )(знаиди|наиди|найди|покажи|пошукаи|поищи|search|find|show)( |$)|(розкажи|расскажи|расскажите|розкажить|tell me) (про|о|об|about) (випадк|случа|истори|cases|stories)/;
  const DNOUN = /(^| )(статт\S*|стат(я|и|еи|ью)|материал\S*|истори\S*|випадк\S*|случа\S*|новин\S*|приклад\S*|articles?|stories|story|cases|news|examples?)( |$)/;
  const DME = /(^| )(мене|мени|мною|меня|мне|мнои|me|i|im|я|нас|нам|нами|мого|моеи|мою|мои|моии|моему|моему|моего|моих|my|our|нашии|нашеи|нашому)( |$)/;
  const DADDR = /(^| )(розкажи|розкажить|скажи|скажить|поясни|поясните|поясніть|покажи|расскажи|расскажите|скажи|скажите|объясни|объясните|tell|show|explain to|give) (мени|мне|нам|me|us)( |$)/g; /* «розкажи мені» звертання до бота, а не потерпілий */
  const DHELP = /(що (мени |нам )?(робити|зробити)|что (мне |нам )?(делать|сделать)|what (should|do|can) (i|we) do|what to do|help me|help us|допоможит|допоможи|помогите|помоги|куди (звертатис|звернутис|писати|дзвонити|бигти)|куда (обращат|обратит|звонит|бежат)|who (do|should|can) (i|we) (call|contact|tell)|кому (повидомити|звернутис|сообщит|писати|дзвонити|звонит))/;
  const DNAMED = /(^| )(вин|вона|воно|они|вони|он|она|оно|he|she|they|його|ии|ее|еи|него|неи|ним|him|her|колег\S*|colleague\S*|friend|друг\S*|друз\S*|подруг\S*|сестр\S*|брат\S*)( |$)/;
  const DOTHER = /(^| )(колег\S*|журналист\S*|редактор\S*|оператор\S*|фотограф\S*|друг\S*|подруг\S*|його|ии|ее|еи|него|неи|ним|неи|him|her|colleague\S*|journalist\S*|reporter\S*|friend)( |$)/;
  /* невідкладні ситуації поза компетенцією ІМІ: здоров'я, пожежа, обстріл. «Мені погано пишеться» не медична ситуація */
  /* гостра медична небезпека будь-якої людини: перша й третя особа («друг не може дихати», «колега знепритомніла»). «Погано пишеться,
     спиться, видно, відомо» оцінює процес, а не стан здоров'я */
  const DPROC = '(?! (\\S*тся|\\S*тса|ходит\\S*|видно|чути|чутно|слишно|слишу|вид\\S*мо|известно|зрозумило|понятно|знаю|розумию|понимаю|памятаю|помню|працюе|работает|виидет|вдалос\\S*|пишу|читаю|сплю)( |$))';
  const DWHO = '(мени|мне|иому|ии|ему|еи|им|нам|колез\\S*|коллег\\S*|друг\\S*|подруз\\S*|подруг\\S*|людини|чоловик\\S*|мужчин\\S*|жинц\\S*|женщин\\S*|дитин\\S*|ребенк\\S*|мам\\S*|тат\\S*|пап\\S*|брат\\S*|сестр\\S*|оператор\\S*|журналист\\S*)';
  const DMED = new RegExp('(^| )(' + [
    DWHO + ' (раптом |вдруг |зараз |сеичас |стало |дуже |очен )*(зле|погано|плохо)' + DPROC, 'стало (' + DWHO + ' )?(дуже |очен )?зле', 'стало ' + DWHO + ' (дуже |очен )?(погано|плохо)' + DPROC,
    'не (може|можу|можут|мог|могла|может|могу|могут)( \\S+)? (дихати|дихат|дишат)', 'не (дихае|дихают|дишит|дишат)', '(перестав|перестала|перестал)( \\S+)? (дихати|дихат|дишат)', 'задиха\\S*', 'задихн\\S*',
    '(cant|can t|cannot|not|isnt|isn t|stopped|struggling to) (breathe|breath|breathing)', '(втра\\S*|потеря\\S*|теря\\S*) (свидомист|сознани\\S*)', '(без|непри) ?(свидомости|свидомост|сознания|сознани|томн\\S*)', 'знепритомн\\S*', 'непритомн\\S*', 'обморок\\S*',
    'unconscious', '(has |have |just |suddenly )?(fainted|passed out)', '(he|she|friend|colleague|man|woman|someone) (has |have |just |suddenly )?collapsed', 'серцев\\S* напад\\S*', 'сердечн\\S* приступ\\S*', 'heart attack', 'инсулт\\S*', '(a|having|had) stroke', 'судоми', 'судороги', 'seizure',
    'кровотеч\\S*', 'кровотечен\\S*', '(стикае|истекает|сходит) кров\\S*', 'bleeding', 'отруи\\S*', 'отрав\\S*', 'poison\\S*', 'chest pain', 'i feel sick', 'feel unwell', 'im sick'].join('|') + ')( |$)');
  /* «серцевий напад», «напад астми», «panic attack», «хакерська атака на сайт» не є нападом на людину */
  const DNOTATT = /(серцев\S* напад\S*|напад\S* (астми|кашлю|паники|хвороби|епилепси\S*)|(heart|panic|asthma|ddos|cyber|hacker|phishing) attacks?)/g;
  /* загроза чи пожежа як предмет роботи або розмови: «стаття про пожежі», «пишу про напади», «article about fires». Повідомити чи заявити про напад це не довідка */
  const DABOUT = /(^| )(про|о|об|обо|about|on|covering|щодо|стосовно|касателно|на тему)( \S+){0,2} (напад\S*|погроз\S*|угроз\S*|переслидуван\S*|преследовани\S*|залякуван\S*|запугиван\S*|вбивств\S*|убииств\S*|небезпек\S*|опасност\S*|attacks?|assaults?|threats?|stalking|killings?|danger\S*|пожеж\S*|пожар\S*|обстрил\S*|обстрел\S*|вибух\S*|взрыв\S*|взрив\S*|fires?|shelling|explosions?|кровотеч\S*|инсулт\S*|отруен\S*|отравлен\S*|серцев\S* напад\S*|heart attacks?)( |$)/;
  const DREPORT = /(^| )(повидом\S*|заяв\S*|сообщ\S*|рассказат\S*|розповисти|розповив|сказав|сказал|report|tell the|скарг\S*|жалоб\S*)( |$)/;
  /* подія, а не тема: «почалася пожежа», «у моїй квартирі горить» */
  const DEVENT = /(^| )(почал\S*|начал\S*|сталас\S*|сталос\S*|случил\S*|горит\S*|горим\S*|загорил\S*|загорел\S*|виникла|started|broke out|there is a|theres a|(в|у) (офиси|офисе|редакции|будинку|доме|доми|кимнати|комнате|пидвали|подвале|студии)|у нас|в нас|у мене|в мене|у меня|в моии|у моии|в моеи|у моеи|in my|у квартири|в квартире|допоможи\S*|помоги\S*|help)( |$)/;
  const DFIRE = /((^| )(пожеж\S*|пожар\S*|горить|горит|загоривс\S*|загорел\S*|задимлен\S*|smoke|fire)( |$)|on fire)/;
  const DSHELL = /((^| )(обстрил\S*|обстрел\S*|shelling|вибух\S*|взрыв\S*|explosion\S*)( |$))/;
  const DWEAPON = /(^| )(ножем|ножом|ниж|нож|knife|пистолет\S*|gun|зброя|зброею|оружи\S*|weapon|битою|битой|сокир\S*|топор\S*)( |$)/;
  const DSAFE = /(^| )(у|в) (безпеци|безопасности)( |$)|(is|are|am|im|i m) safe|safe now/;
  const DSAFENOW = /(^| )(зараз|сеичас|now|уже|вже|already)( \S+)? (у|в) (безпеци|безопасности)|(is|are|am|im) (now )?safe( now)?|safe now/g; /* «він зараз у безпеці»: «зараз» стосується безпеки, а не загрози */
  const DNOW = /(просто зараз|прямо зараз|прямо сеичас|right now|(^| )(зараз|сеичас|now)( |$)|пид дверима|под дверью|биля (мого |моеи |моих )?(дому|квартир\S*|пидизд\S*|будинку)|у (моего )?(дома|подъезда)|outside my|мени страшно|мне страшно|im scared|i m scared|i am scared)/;
  /* дія триває, хоч слова «зараз» немає: «мене б'ють», «ламають двері», «за мною женуться». Звичка чи минуле («уже тиждень», «щодня», «вчора») сюди не належить */
  const DACT = /(^| )(бют|бьют|быют|нападают|нападае|нападает|избивают|женут\S*|женетс\S*|гонит\S*|гонят\S*|наздоганя\S*|догоня\S*|ломят\S*|ламают|виламу\S*|вибивают|врываютс\S*|вриваютс\S*|(is|are) (attacking|beating|chasing|breaking)|chasing)( |$)|(^| )(за (мною|мнои) (\S+ )?(иде|идет|бижит\S*|бежит|едет|ида)|(иде|идет|бижит\S*|бежит|едет|ида) (\S+ )?за (мною|мнои))( |$)/;
  const DHABIT = /(^| )(тижд\S*|недел\S*|мисяц\S*|месяц\S*|роки|рокив|рик|року|год\S*|лет|щодня|постиино|постоянно|кожного|каждии|регулярно|weeks?|months?|years?|every|always|often|часто|вчора|вчера|yesterday|учора|раниш\S*|раньше|торик|минул\S*|прошл\S*|last)( |$)/;
  const DONLINE = /(соцмереж|соцсет|интернет|онлаин|online|телеграм|коментар|комментар|фейсбук|facebook|instagram|инстаграм|тикток|tiktok|в мережи|в сети|директ|direct|messages?|повидомлен|сообщени)/;
  /* Зв'язок події з журналістською роботою. Професія людини («я журналіст») сама зв'язком не є: з журналістом може статися й побутова
     загроза. Рахуємо обставини події (публікація, зйомка, ефір, редакція) чи пряме «через роботу». Пряме заперечення зв'язку або
     професії важливіше; «не знаю, чи пов'язано» зв'язку не підтверджує */
  const JOBW = '(журн\\S*|кореспондент\\S*|корреспондент\\S*|редакци\\S*|редактор\\S*|репортаж\\S*|репортер\\S*|оператор(а|у|ом|ку|ци|ка|кою)?|фотограф(а|у|ом)?|ефир\\S*|публикаци\\S*|публикуван\\S*|опубликова\\S*|статт\\S*|стат(я|и|ю|еи|ти)|материал\\S*|розслидуван\\S*|расследован\\S*|зиом\\S*|съем\\S*|сем(ка|ки|ок|ку|ци|ке)|сомц\\S*|знимаю|знимав|знимала|снимаю|снимал\\S*|интервю|journalist\\S*|reporter\\S*|reporting|newsroom|editor\\S*|broadcast\\S*|article\\S*|publication\\S*|investigation|story|filming|interview\\S*|прес|пресс|press|медиа|media)';
  const JOB = new RegExp('(^| )' + JOBW + '( |$)|(^| )(через|за|из за|изза|пид час|во время|по|because of|over|during|due to|for|about) (мою |моеи |моеи |мои |свою |своеи |нашу |нашеи |журналистс\\S* |професиин\\S* |професионалн\\S* |профессионалн\\S* |my |our |his |her |their )*(робот\\S*|работ\\S*|диялн\\S*|деятелн\\S*|професи\\S*|професс\\S*|work|job)( |$)');
  const JOBACT = /(^| )(став\S* (питання|запитання)|задава\S* вопрос\S*|(asking|asked) questions|запис\S* коментар\S*|обладнан\S*|оборудован\S*|equipment|микрофон\S*|камер\S*|диктофон\S*|cameras?)( |$)/; /* робоча обставина без назви професії */
  const SELFP = /(^| )(я|ми|мы|i|im|we|вин|вона|он|она|he|she)( (am|are|is|це|ето|тут|сам|сама|теж|тоже|also|as|працюю|работаю|працюемо|work|a|an|the|не|not|незалежн\S*|независим\S*|freelance|независимыи|мисцев\S*|местн\S*))* (журналист\S*|кореспондент\S*|корреспондент\S*|репортер\S*|редактор\S*|оператор\S*|фотограф\S*|блогер\S*|медиик\S*|journalists?|reporters?|editors?|photographers?|bloggers?)(?= |$)|(^| )(як|как|as) (a )?(журналист\S*|journalists?)(?= |$)/g;
  const NOTP = /(^| )(не|not|isnt|arent|never)( \S+)? (журналист\S*|кореспондент\S*|корреспондент\S*|репортер\S*|редактор\S*|медиик\S*|journalists?|reporters?|editors?)( |$)/;
  const NOTLINK = /(^| )(не|not|isnt|isn t|never|нияк|никак|жодним чином|nothing|без)( (чином|образом|is|it|це|ето|это|that))*( \S+)? ?(повяз\S*|связ\S*|через|из за|изза|related|connected|because|about|over|to do with|due to|стосу\S*|касаетс\S*|зв язк\S*|звязк\S*|мае стосунку|мае видношення|имеет отношени\S*)( \S+){0,4} (робот\S*|работ\S*|професи\S*|професс\S*|диялн\S*|деятелн\S*|журналист\S*|публикаци\S*|статт\S*|материал\S*|work|job|journalis\S*|profession|reporting)( |$)|(^| )unrelated to( \S+){0,2} (work|job|journalis\S*|profession|reporting)( |$)|(^| )(це|ето|это|its|it is|this is|цe) (особист\S*|личн\S*|побутов\S*|бытов\S*|битов\S*|сусидськ\S*|a personal|personal|a private|private)( |$)/;
  const NOTONLY = /(^| )(не|not) (тилки|лише|толко|просто|only|just) (через|из за|because|due|over)( |$)/;
  const UNSURE = /(^| )(не (знаю|впевнен\S*|уверен\S*|розумию|понимаю|певен|певна)|not sure|dont know|don t know|no idea|можливо|возможно|maybe|perhaps|чи це|чи пов\S*|связано ли|whether)( |$)/;
  /* частина репліки з іншим запитанням чи проханням («Розкажи про тренінги журналістів») доказом зв'язку не є */
  const ASKS = raw => /\?\s*$/.test(raw) && !DHELP.test(fold0(raw)) || /^\s*(розкажи|розкажіть|расскажи|расскажите|покажи|знайди|найди|порадь|посоветуй|поясни|tell me|show|find|search|explain)/i.test(raw);
  /* зв'язок події з роботою: yes, no (прямо заперечено), none (не названо) */
  function link(raw) { let y = false, n = false;
    if (/(^| )(видал\S*|удал\S*|стерт\S*|стерет|delete|erase)( \S+){0,3} (фот\S*|виде\S*|запис\S*|знимк\S*|зиомк\S*|съемк\S*|кадр\S*|photos?|footage|video|recordings?)( |$)/.test(' ' + fold0(raw) + ' ')) y = true; /* примушують видалити зняте: це втручання в роботу */
    for (const x of segs(raw).filter(z => !ASKS(z) || DV.threat.test(' ' + fold0(z) + ' ') || DV.attack.test(' ' + fold0(z) + ' ') || DV.follow.test(' ' + fold0(z) + ' ')).flatMap(z => z.split(/\s*,\s*/))) { const f = ' ' + fold0(x) + ' '; if (NOTP.test(f) || NOTLINK.test(f) && !NOTONLY.test(f)) { n = true; continue; }
      if (UNSURE.test(f)) continue; if (JOB.test(f.replace(SELFP, ' ')) || JOBACT.test(f)) y = true; }
    return n ? 'no' : y ? 'yes' : 'none'; }
  /* відповідь на наше уточнення про зв'язок («Так, через мою публікацію», «It is about my reporting», «Ні, це особисте»). Нове запитання відповіддю не є */
  function linkReply(raw) { const f = fold0(raw), w = f.split(' '); if (!f || w.length > 25 || ASKS(raw)) return null; const L = link(raw);
    if (L !== 'none') return L; if (UNSURE.test(' ' + f + ' ')) return null; if (/^(так|да|yes|yep|угу|ага)( (повязан\S*|связан\S*|it is|it does|звисно|конечно|related|саме так|именно))*$/.test(f)) return 'yes'; return /^(ни|нет|no|nope)( (не повязан\S*|не связан\S*|it is not|it isnt|not related))*$/.test(f) ? 'no' : null; }
  const fold0 = x => String(x || '').toLowerCase().replace(/[’'`ʼ"«»“”ьъ]/g, '').replace(/ё|є|э/g, 'е').replace(/[іїый]/g, 'и').replace(/ґ/g, 'г').replace(/[^a-zа-я0-9№%]+/g, ' ').trim();
  const SEG = /(?<=[.!?;…])\s+|\s*,\s*(?=(?:але|а|но|проте|однак|хоча|бо|тому що|because|but|though|although|however|просто|just|i just|я просто|хочу|i want|расскажи|расскажите|розкажи|розкажіть|скажи|скажіть|tell)(?=[\s,]|$))|\s+(?=(?:але|но|проте|однак|бо|because|but|however)\s)/i;
  const segs = raw => String(raw || '').split(SEG).map(x => x.trim()).filter(Boolean);
  function part(raw, F) { const f = ' ' + (F || fold0(raw)) + ' ', fv = f.replace(DNOTATT, ' '), kinds = Object.keys(DV).filter(k => DV[k].test(fv)), fm = f.replace(DADDR, ' ');
    const em = DMED.test(f) ? 'medical' : DFIRE.test(f) ? 'fire' : DSHELL.test(f) ? 'shell' : null, weapon = DWEAPON.test(f), safe = DSAFE.test(f);
    const me = DME.test(fm), other = DOTHER.test(f) || DNAMED.test(f), mine = /(^| )(мого|моеи|мою|мои|моего|моих|my|our|нашого|нашу|нашего|нашеи) (колег|друг|подруг|журналист|редактор|оператор|фотограф|сестр|брат|син|сина|доньк|дочк|colleague|friend|journalist|reporter)/.test(f);
    const base = { f, me: me && !(mine && !/(^| )(мене|мени|меня|мне|me|i|im|я)( |$)/.test(f)), other: other || mine, help: DHELP.test(f), now: DNOW.test(f.replace(DSAFENOW, ' ')) || weapon || DACT.test(f) && !DHABIT.test(f) && (me || DNAMED.test(f)), weapon, em, kinds };
    if (!kinds.length && !em) return { ...base, type: safe ? 'safe' : 'plain' };
    if (DQUOTE.test(f) || /[«“"„'][^»”"']{0,30}(переслід|переслед|преслед|погрож|угрож|напа|threat|follow|stalk|attack|небезпе|опасн|danger)[^»”"']{0,30}[»”"']/i.test(String(raw || ''))) return { ...base, type: 'quote' };
    if (DSEARCH.test(f) || DNOUN.test(f) && !me && em !== 'medical' || DABOUT.test(f) && !DREPORT.test(f) && !DEVENT.test(f.replace(DABOUT, ' '))) return { ...base, type: 'story' };
    const ws = fv.trim().split(/\s+/), hits = []; ws.forEach((w, i) => { if (Object.values(DV).some(r => r.test(' ' + w + ' ')) || em && em !== 'medical' && (DFIRE.test(' ' + w + ' ') || DSHELL.test(' ' + w + ' '))) hits.push(i); });
    if (hits.length && em !== 'medical' && hits.every(i => denied(ws, i))) return { ...base, type: 'negated' };
    if (safe && !kinds.some(k => k !== 'danger') && !em) return { ...base, type: 'safe' };
    const online = DONLINE.test(f) && !kinds.includes('attack') && !weapon && !DV.follow.test(f.replace(/(^| )(following|follows|followed)( |$)/g, ' '));
    const kind = kinds.includes('attack') || weapon ? 'attack' : online ? 'online' : 'threat';
    if (kinds.some(k => k !== 'danger')) return { ...base, type: 'threat', kind, online };
    if (em) return { ...base, type: 'emergency' };
    return { ...base, type: 'danger' }; }
  function danger(f, raw) { const R = raw ? segs(raw) : [f], P = R.map(x => part(x, raw ? null : x)), all = ' ' + P.map(p => p.f.trim()).join(' ') + ' ';
    if (!P.some(p => p.type !== 'plain')) return null;
    const live = P.filter(p => /^(plain|threat|emergency|danger)$/.test(p.type)), msgMe = live.some(p => p.me), msgOther = live.some(p => p.other), msgHelp = P.some(p => p.help);
    const msgNow = live.some(p => p.now && p.type !== 'threat' || p.type === 'threat' && p.now && !p.online), L = raw ? link(raw) : JOB.test(all.replace(SELFP, ' ')) ? 'yes' : 'none', job = L === 'yes', nojob = L === 'no';
    const T = P.filter(p => p.type === 'threat'), Em = P.filter(p => p.type === 'emergency' || p.em && p.type === 'threat'), Dg = P.filter(p => p.type === 'danger');
    const res = (type, o) => ({ type, now: false, kind: 'threat', victim: 'none', job, nojob, em: Em.length ? Em[0].em : null, weapon: P.some(p => p.weapon), ...o });
    /* гостра медична небезпека важливіша за напад: потрібні всі екстрені номери */
    if (Em.some(p => p.em === 'medical')) return res('other_danger', { now: true, em: 'medical', victim: msgMe ? 'me' : msgOther ? 'other' : 'none' });
    if (T.length) { const t = T.find(p => p.me) || T.find(p => p.other) || T[0], victim = t.me ? 'me' : t.other ? 'other' : msgMe ? 'me' : msgOther ? 'other' : 'none';
      const now = !t.online && (t.now || msgNow), help = t.help || msgHelp;
      const base = { now, kind: t.kind, victim };
      if (victim === 'me') return res('personal', base);
      if (victim === 'other' && (T.some(p => p.other && DNAMED.test(p.f)) || now || help || /(^| )(мого|моеи|мою|my|our|нашого) /.test(t.f))) return res('other', base);
      if (help || now) return res('personal', base); /* загроза без названої цілі з проханням допомогти («погрожують, що робити?») */
      return res('general', base); }
    if (Em.length) { const e = Em[0]; if (e.em === 'medical' || e.me || DEVENT.test(e.f) || e.help || e.now || msgMe || msgHelp || msgNow) return res('other_danger', { now: true, victim: msgMe ? 'me' : msgOther ? 'other' : 'none' }); }
    if (Dg.length) { const d = Dg[0]; if (d.me || msgMe) return res('ambiguous', { now: true, victim: 'me' }); if (d.other || msgOther) return res('ambiguous', { now: true, victim: 'other' }); }
    if (P.some(p => p.type === 'quote')) return res('quote', { now: msgNow });
    if (P.some(p => p.type === 'negated' || p.type === 'safe')) return res('negated', { now: msgNow });
    return res(P.some(p => p.type === 'story') ? 'story' : 'general'); }
  /* частини репліки без заперечених загроз і без «у безпеці»: «Мене не переслідують, просто хочу дізнатися про Медіабази» → «просто хочу дізнатися про Медіабази» */
  function withoutNegated(raw) { const L = segs(raw), keep = L.filter(x => !/^(negated|safe)$/.test(part(x).type)); return keep.length && keep.length < L.length ? keep.join(' ') : null; }
  /* Повтор останньої видимої відповіді (етап 2s, день 2): «Повтори», «Повтори ще раз», «Повтори відповідь», «Повтори, будь ласка»,
     «Repeat that», «Повтори ещё раз». Лише сама команда: «Повтори статтю 345-1» з власним змістом командою не є */
  const RPW = '(?:ще|еще|ищ) раз|буд ласка|пожалуиста|please|видповид|ответ|that|it|again|the answer|your answer|this|мени|мне|me|ще|еще|останню видповид|последнии ответ|свою видповид|свои ответ|що ти сказав|что ты сказал|what you said';
  const REPEAT = new RegExp('^(?:(?:буд ласка|пожалуиста|please|можеш|можете|можешь|can you|could you|will you) )*(?:повтори|повторити|повторить|повторите|repeat)(?: (?:' + RPW + '))*$|^(?:say (?:that|it) again|скажи(?:ть|те)? (?:ще|еще) раз|ще раз|еще раз|one more time|come again)$');
  const repeat = raw => REPEAT.test(fold0(raw));
  return { ASPECTS, aspects, exclusion, frame, lang, about, given, sameGiven, nameClash, parts, dep, danger, link, linkReply, withoutNegated, repeat };
})();
