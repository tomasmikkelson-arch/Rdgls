/* Реєстр: Мапа рекомендованих медіа 2026-II (317 карток), Білий список 2026-I (18), люди та ролі, організації, фінансування ІМІ.
   Дані в regdata.js. Тут лише правила відповіді.
   REG.early(s) — повне ім'я людини з реєстру (до загального пошуку людей).
   REG.peopleIn(s) — усі люди з реєстру, названі повним ім'ям (для запитань про кількох людей).
   REG.find(s, text) — фінансування, Мапа, Білий список, організації, люди за прізвищем. Повертає картку-тему або null. */
const REG = (() => {
  const D = REGDATA, F = t => Engine.fold(t), U = 'https://map.detector.media/';
  const lc = s => /^[A-ZА-ЯІЇЄҐ]{2}/.test(s) ? s : s[0].toLowerCase() + s.slice(1);
  const host = u => u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0];
  const S = (t, d, u) => { const k = 'rg:' + u; SRC[k] = [t, d, u]; return k; }; // ключ з адреси: у збереженому чаті той самий ключ завжди означає те саме джерело
  const SRCKEY = {}; const src = (t, u, d = D.date) => SRCKEY[u] || (SRCKEY[u] = S(t, d, u));
  const card = (id, t, o, m = [], l = [], s = [], next = []) => ({ id: id + ':' + String(Array.isArray(o) ? o[0] : o).slice(0, 48), t, q: [], o: Array.isArray(o) ? o : [o], m: m.map(x => Array.isArray(x) ? x : [x]), l: (l.length ? l : /^reg-p/.test(id) && t ? ['Більше перевірених відомостей про це в мене немає, а вигадувати не буду.'] : []).map(x => Array.isArray(x) ? x : [x]), src: s, next, reg: 1 });
  const TYPE = { o: 'онлайн-медіа', t: 'телебачення', r: 'радіо', i: 'центр розслідувань' };
  const MAPQ = /(^| )(мап\S*|карт[аиуеы]|карти|картц\S*|map|рекомендован\S*|членств\S*|медиапрофил\S*)( |$)|map:\s*\d|map\.detector/;
  const WLQ = /(^| )(бил\S* спис\S*|бел\S* спис\S*|white list|whitelist)( |$)/;

  /* ---------- підготовка (ледачо, бо Engine.fold з'являється пізніше) ---------- */
  let ready = 0, MAP, WL, PP, OR, SUR;
  let IMIP = new Set();
  const prep = () => { if (ready) return; ready = 1;
    MAP = D.map.map(([id, n, t, sc]) => ({ id, n, t, sc, f: F(n.replace(/[«».,:!?’'"]/g, ' ')).replace(/ +/g, ' ').trim() }));
    WL = D.wl.map(n => ({ n, f: F(n.replace(/[«».,]/g, ' ')).replace(/ +/g, ' ').trim() }));
    IMIP = new Set(PEOPLE.filter(p => p.person && /ІМІ|Інститут\S* масової|Медіабаз/.test(p.person.r || '')).map(p => p.person.n)); /* працівники ІМІ, а не всі, хто має картку */
    const known = new Set(PEOPLE.map(p => p.person && p.person.n).filter(Boolean));
    PP = D.people.map(([n, rows]) => { const w = F(n).split(' '); return { n, rows, first: w[0], sur: w[w.length - 1], all: w, known: known.has(n) }; });
    SUR = {}; for (const p of PP) (SUR[p.sur] = SUR[p.sur] || []).push(p);
    for (const p of PEOPLE) if (p.person) { const w = F(p.person.n).split(' '), s = w[w.length - 1]; if (!(SUR[s] || []).some(x => x.n === p.person.n)) (SUR[s] = SUR[s] || []).push({ n: p.person.n, known: 1, rows: [] }); }
    OR = D.orgs.map(o => ({ n: o[0], al: [...o[1], ...(/^КримSOS/.test(o[0]) ? ['Кримсос'] : [])].map(a => a.replace(/\s*\(помилка\)/, '')), typo: o[1].filter(a => /помилка/.test(a)).map(a => F(a.replace(/\s*\(помилка\)/, ''))), cat: o[2], url: o[3], what: o[4], st: o[5], k: o[6] }))
      .map(o => ({ ...o, keys: [o.n, ...o.al, ...(/^[^ ]+\.(info|media|ua)$/i.test(o.n) ? [o.n.split('.')[0]] : [])].map(a => F(a.replace(/[«».,]/g, ' ')).replace(/ +/g, ' ').trim()).filter(k => k.length > 1) }));
  };

  /* ---------- імена ---------- */
  const NICK = { лида: 'лидия', лида: 'лидия', настя: 'анастасия', наталя: 'наталия', наталия: 'наталия', катя: 'катерина', саша: 'олександра', оля: 'олга', таня: 'тетяна', юля: 'юлия', маша: 'мария', денис: 'денис', thibaut: 'тибо', katarina: 'катарина', asier: 'асер' };
  const ALIAS = { mathernova: 'матернова', maternova: 'матернова', матернова: 'матернова', bruttin: 'брюттен', бруттен: 'брюттен', брутен: 'брюттен', брюттен: 'брюттен', santillan: 'лузуриага', сантилян: 'лузуриага', сантилиан: 'лузуриага', сантилян: 'лузуриага', сантилиян: 'лузуриага', сантилян: 'лузуриага', dorhout: 'дорхаут', bihus: 'бигус', бигус: 'бигус', musaieva: 'мусаева', мусаева: 'мусаева' };
  const surHit = (w, s) => { w = ALIAS[w] || w; if (/сантил/.test(w)) w = 'лузуриага'; if (w === s) return 1; if (s.length >= 5) return w.length <= s.length + 3 && w.startsWith(s.slice(0, s.length - (/[аяоеи]$/.test(s) ? 1 : 0))); return s.length >= 3 && (w === s + 'а' || w === s + 'у' || w === s + 'ом' || w === s + 'е'); };
  /* різномовні форми одного імені («Глеб» і «Гліб», «Светлана» і «Світлана») звіряємо за спільним довідником імен Intent.given */
  const firstHit = (ws, f) => { if (typeof Intent !== 'undefined' && Intent.given) { const g = Intent.given(NICK[f] || f); if (g >= 0 && ws.some(w => Intent.given(NICK[w] || w) === g)) return true; } f = NICK[f] || f; return ws.some(w => { w = NICK[w] || w; return w.length >= 3 && f.length >= 3 && w.slice(0, 3) === f.slice(0, 3); }); };
  const LAT = { 'olena dub': 'олена дуб', 'nataliya vygovska': 'наталия виговска', 'natalia vygovska': 'наталия виговска', 'mariia kucherenko': 'мария кучеренко', 'maria kucherenko': 'мария кучеренко', 'asier santillan': 'асер лузуриага', 'asier santillán': 'асер лузуриага', 'katarina mathernova': 'катарина матернова', 'katarína mathernová': 'катарина матернова', 'thibaut bruttin': 'тибо брюттен', 'yevhen zaslavskyi': 'евген заславскии', 'lidiia khaustova': 'лидия хаустова', 'oleksandra pylypenko': 'олександра пилипенко' };
  const lat = s => { s = s.replace(/á/g, 'a'); for (const k in LAT) if (s.includes(k)) s = s.replace(new RegExp(k + '(s|’s|\'s)?( |$)'), LAT[k] + ' '); return s.trim(); };
  const people = (s, need1) => { prep(); s = lat(s); const ws = s.split(' '), out = [];
    for (const p of PP) { if (!ws.some(w => surHit(w, p.sur))) continue; const full = firstHit(ws.filter(w => !surHit(w, p.sur)), p.first) || /сантил|лузуриаг/.test(s) && /асер|асьер|асиер/.test(s);
      if (!full && clashOf(ws, p)) continue; // «Микола Бігус» не Денис Бігус: ім'я поруч із прізвищем інше (етап 2c)
      out.push({ p, full }); }
    return need1 ? out.filter(x => x.full) : out; };
  /* Ім'я латиницею: спільний ключ звучання для української назви й будь-якої поширеної транслітерації («Hlib Husiev», «Hlib Gusev», «Oleksii», «Oleksiy»).
     Зіставляємо повне ім'я (ім'я й прізвище поруч, у будь-якому порядку) з усіма людьми каталогів і підставляємо українську форму, далі працює звичайний розбір */
  const ROM = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'i', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ю: 'iu', я: 'ia' };
  const soundKey = w => [...w.toLowerCase().normalize('NFC')].map(c => c in ROM ? ROM[c] : /[а-яіїєґьъ’'ʼ]/.test(c) ? '' : c).join('').normalize('NFD').replace(/[^a-z]/g, '')
    .replace(/shch|sch/g, 'S').replace(/zh/g, 'Z').replace(/kh/g, 'h').replace(/ts|tz/g, 'c').replace(/ch/g, 'C').replace(/sh/g, 'S').replace(/ph/g, 'f').replace(/w/g, 'v').replace(/x/g, 'ks').replace(/g/g, 'h').replace(/[yj]/g, 'i').replace(/(.)\1+/g, '$1').replace(/i+(?=[aeou])/g, '').replace(/i$/, '');
  let LN = null; const latNames = () => { if (LN) return LN; LN = new Map(); const add = n => { const w = n.split(' ').map(soundKey); for (const k of w.length > 2 ? [[w[0], w[1]], [w[0], w[w.length - 1]], w] : [w]) { const a = k.join(' '); if (!LN.has(a)) LN.set(a, n); else if (LN.get(a) !== n) LN.set(a, ''); } };
    for (const n of new Set([...PP.map(p => p.n), ...PEOPLE.map(p => p.person && p.person.n).filter(Boolean)])) add(n); return LN; };
  const CAPL = /[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÿ'’ʼ-]+(?: [A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÿ'’ʼ-]+)+/g;
  /* Назва медіа без лапок (контрольна вибірка, раунд 1): «Про Цукр можна детальніше?», «LIGA.net можно доверять?», «а люк?». Однозначні назви (крапка, латиниця, цифра,
     внутрішня велика літера, два слова) упізнаємо в будь-якому регістрі. Назва, що збігається зі звичайним словом, потребує підказки: велика літера не на початку речення
     або розмова про медіа (cue). Повертає { n, text } з назвою в лапках або null */
  const PLAIN = /^(всим|вист|формат|тексти|букви|курс|е|змист|мост|мист|рубрика|репортер|видбудова|новинар|трибун|панорама|вчасно|вгору|гард|прихист|шелтер|нуш|нзл|кордон|интент|грунт|гривна|ворскла|шпалта|махала|острив|остров|сила правди|слово правди|море людеи|нове життя|на межи|сим днив|точка сходу|мисто и ричка|вчасни новини|справжне медиа|локатор медиа|медиа доказ|вилне радио|у полтави|украинскии тиждень|украинскии тижден)$/;
  let BARE = null;
  function bare(text, cue) { text = String(text || ''); if (/[«"“„]/.test(text)) return null; prep(); const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!BARE) BARE = [...MAP, ...WL.filter(w => !MAP.some(m => m.f === w.f))].filter(m => m.n.length > 1 && !/[«"(]/.test(m.n)).sort((a, b) => b.n.length - a.n.length).map(m => { const one = !/\s/.test(m.n), odd = /[.\dA-Za-z#]/.test(m.n) || /[а-яіїєґ][А-ЯІЇЄҐ]/.test(m.n), plain = PLAIN.test(m.f) || m.n.length < 3, st = one && /^[А-Яа-яІіЇїЄєҐґ'’]+$/.test(m.n) && m.n.length > 3 ? esc(m.n.replace(/[аяоеєиіїйуюьАЯ]$/, '')) + '[а-яіїєґ]{0,3}' : esc(m.n).replace(/['’]/g, "['’]?").replace(/\\\.\s*/g, '\\.\\s?');
      return { m, strong: odd && !/^\d+$/.test(m.n) || !one && !plain, plain, re: new RegExp('(?<![A-Za-zА-Яа-яІіЇїЄєҐґ0-9.])(' + st + ')(?![A-Za-zА-Яа-яІіЇїЄєҐґ0-9]|\\.[a-z])', 'i') }; });
    const t0 = text.replace(/^[\s,]*(а|і|й|и|ну|та|and)\s+/i, '');
    for (const b of BARE) { const x = b.re.exec(text); if (!x) continue; const w = x[1], cap = /^[A-ZА-ЯІЇЄҐ#0-9]/.test(w), first = t0.startsWith(w), exact = w === b.m.n;
      const ok = b.strong ? true : b.plain ? cue && cap && !first && exact : cap && (!first || cue || text.trim().split(/\s+/).length > 2) || cue; if (!ok) continue;
      return { n: b.m.n, text: text.slice(0, x.index) + '«' + b.m.n + '»' + text.slice(x.index + w.length) }; }
    return null; }
  const latin = text => { text = String(text || ''); if (!/[A-Za-z]{3}/.test(text)) return text; prep(); const M = latNames();
    return text.replace(CAPL, run => { const w = run.split(' '); for (const n of [3, 2]) for (let i = 0; i + n <= w.length; i++) { const L = w.slice(i, i + n), k = L.map(x => soundKey(x.replace(/['’]s$/, ''))), hit = M.get(k.join(' ')) || n === 2 && M.get(k[1] + ' ' + k[0]); if (hit) return [...w.slice(0, i), hit, ...w.slice(i + n)].join(' '); } return run; }); };
  /* репліка називає організацію каталогу точною назвою чи скороченням і більше нічого («ЮНЕСКО», «Що таке Уряд Японії?», «What is CPJ?») */
  const ONLY = /^(?:а |и |ну |привит |hello |hi )*(?:(?:що таке|що це таке|що це|что такое|что это|що за|что за|хто таки\S*|кто таки\S*|хто це|розкаж\S*(?: мени)?(?: билше)? про|расскаж\S*(?: мне)?(?: о| об| про)|tell me(?: more)? about|what is|whats|who is|who are|знаеш(?: про)?|ти знаеш(?: про)?) )?(?:the |таке )?/;
  const GENERIC = /^(japan|сич|sense)$/; /* скорочення, що збігаються зі звичайним словом чи країною, самі по собі організації не називають */
  const plainF = text => F(String(text).replace(/[«»"“”„.,?!]/g, ' ')).replace(/ +/g, ' ').trim(), only = text => plainF(text).replace(ONLY, '').trim(); /* репліка без вступу «що таке», «розкажи про» */
  const orgExact = text => { prep(); const f = plainF(text), x = only(text), o = !x || GENERIC.test(x) ? null : OR.find(z => z.keys.includes(x) || z.keys.includes(f)); return o && !/^Інститут масової/.test(o.n) && !(/^[а-яіїєґ\s]+$/.test(String(text).trim()) && x === 'мае сенс') ? { n: o.n, keys: o.keys } : null; };
  const clashOf = (ws, p) => typeof Intent !== 'undefined' && Intent.nameClash ? Intent.nameClash(ws.map(w => NICK[w] || w), ws.findIndex(w => surHit(w, p.sur)), NICK[p.first] || p.first) : null;
  // для Engine: люди з реєстру, чиє прізвище названо, і чи конфліктує ім'я поруч ({ n, k, g })
  const clashes = s => { prep(); s = lat(s); const ws = s.split(' '); return PP.filter(p => !p.known && ws.some(w => surHit(w, p.sur))).map(p => ({ n: p.n, k: ws.findIndex(w => surHit(w, p.sur)), sur: ws.find(w => surHit(w, p.sur)), g: firstHit(ws.filter(w => !surHit(w, p.sur)), p.first) ? null : clashOf(ws, p) })); };

  /* ---------- люди: окремі тексти там, де джерела розходяться або є пастка ---------- */
  const SP = {
    'Лідія Хаустова': p => card('reg-p', p.n, ['Лідія Хаустова зараз Media and Communications Officer, тобто фахівчиня з медіа та комунікацій, у Prosper Global.'],
      ['У 2024 році ІМІ називав її головною редакторкою слов’янського сайту 6262, але це історична роль. Директоркою медіанапряму ГО «Має Сенс», до якого входять 6262 і 0372, є Олександра Пилипенко.', 'Сама Лідія Хаустова описує себе як журналістку, редакторку й сторітелерку з понад десятирічним досвідом.'], [],
      [src('Лідія Хаустова, публічний профіль LinkedIn', 'https://www.linkedin.com/in/lidia-khaustova/'), src('Як релокований сайт Слов’янська 6262 працює з Чернівців, ІМІ', 'https://imi.org.ua/blogs/yak-relokovanyj-informatsijnyj-sajt-slov-yanska-6262-pratsyuye-z-chernivtsiv-dlya-audytoriyi-i63074', '15.08.2024')]),
    'Олександра Пилипенко': p => card('reg-p', p.n, ['Олександра Пилипенко Director of Media Department, тобто директорка медіанапряму ГО «Має Сенс». До цього напряму входять сайт Чернівців 0372 і сайт Слов’янська 6262.'],
      ['Так її представляє ІМІ у своїх матеріалах, зокрема в липні 2026 року. У публікації ГО «Має Сенс» за листопад 2026 року її також названо головною редакторкою 6262 і 0372.'], [],
      [src('Від дефіциту кадрів до нових проєктів, ІМІ', 'https://imi.org.ua/blogs/vid-defitsytu-kadriv-do-novyh-proyektiv-yak-zminyuyetsya-mediarynok-bukovyny', '10.07.2026'), src('ГО «Має Сенс», новина про Медіабазу Чернівці', 'https://sense.ngo/news/vid-ideyi-do-zapisu-u-mediabazi-chernivci-studenti-vchilisya-stvoryuvati-podkasti', 'листопад 2026')]),
    'Катаріна Матернова': p => card('reg-p', p.n, ['Катаріна Матернова посолка Європейського Союзу в Україні з вересня 2023 року.'],
      ['У 2026 році вона знайомилася з роботою Медіабаз ІМІ у Полтаві та Харкові. Мережу Медіабаз фінансує Європейський Союз як інституція, а не посолка особисто.'], [],
      [src('EEAS, сторінка посла ЄС в Україні', 'https://www.eeas.europa.eu/delegations/ukraine/ambassador%E2%80%99s-corner_en'), src('Посолка ЄС ознайомилася з діяльністю Медіабази Полтава, ІМІ', 'https://imi.org.ua/news/posolka-yes-v-ukrayini-katarina-maternova-oznayomylasya-z-diyalnistyu-mediabaza-poltava', '24.09.2026')]),
    'Алле Дорхаут': p => card('reg-p', p.n, ['Алле Дорхаут посол Королівства Нідерландів в Україні. Так його названо в матеріалі ІМІ від 21 квітня 2026 року.'],
      ['Тоді він коментував грантову програму ІМІ для 45 медіа, яку фінансує Міністерство закордонних справ Нідерландів. Чи обіймає він посаду й нині, я окремо не перевіряв.'], [],
      [src('45 медіа отримають гранти від ІМІ за підтримки МЗС Нідерландів', 'https://imi.org.ua/news/45-media-otrymayut-granty-vid-imi-za-pidtrymky-mzs-niderlandiv', '21.04.2026')]),
    'Асьєр Сантільян Лузуріага': p => card('reg-p', p.n, ['Асьєр Сантільян Лузуріага керує напрямом європейської інтеграції, врядування, верховенства права та громадянського суспільства в Представництві ЄС в Україні.'],
      ['8 грудня 2026 року він відвідав Медіабазу ІМІ в Чернівцях і говорив з місцевими журналістами. Він не посол ЄС і не донор ІМІ особисто.'], [],
      [src('Представник ЄС відвідав Медіабазу ІМІ у Чернівцях', 'https://imi.org.ua/news/predstavnyk-yes-vidvidav-mediabazu-imi-u-chernivtsyah-pro-shcho-govoryly-z-zhurnalistamy', '14.12.2026')]),
  };
  const orgShow = o => o.replace(/\s*\([^)]*\)/g, '').trim();
  SP['Марія Кучеренко'] = p => card('reg-p', p.n, ['Марія Кучеренко має кілька професійних ролей, і джерела описують їх окремо.'],
    ['2 листопада 2026 року ІМІ назвав її координаторкою Медіабази Слов’янськ, а 14 грудня 2026 року комунікаційною менеджеркою Медіабази Чернівці. Коли змінилася роль, у джерелах не сказано.', 'На сайті ГО «Має Сенс» вона програмна директорка UMBA, менеджерка з комфорту та членкиня наглядової ради з 22 січня 2025 року.'], [],
    [src('SMM без вигорання, ІМІ', 'https://imi.org.ua/advices/smm-bez-vygorannya-yak-redaktsiyam-vesty-kilka-sotsmerezh-i-ne-perevantazhuvaty-komandu', '02.11.2026'), src('Представник ЄС відвідав Медіабазу ІМІ у Чернівцях', 'https://imi.org.ua/news/predstavnyk-yes-vidvidav-mediabazu-imi-u-chernivtsyah-pro-shcho-govoryly-z-zhurnalistamy', '14.12.2026'), src('ГО «Має Сенс», про нас', 'https://sense.ngo/about_us')]);
  const roleLine = (r, n) => { const o = orgShow(r[0]); return `${lc(r[2])}${o && !r[2].includes(o.split(/[ /]/)[0]) ? ' (' + o + ')' : ''}${r[3] && !/Україна/.test(r[3]) && !r[2].includes(r[3]) && !o.includes(r[3]) ? ', ' + r[3] : ''}`; };
  function personCard(p, s) {
    if (SP[p.n]) return SP[p.n](p);
    let rows = p.rows; const byOrg = rows.filter(r => orgIn(s, r[0])), byRow = byOrg.length ? byOrg : rows.filter(r => rowIn(s, r[0])); if (byRow.length) rows = byRow;
    const cur = rows.filter(r => !r[6]), old = rows.filter(r => r[6]);
    const o = cur.length ? `${p.n} це ${roleLine(cur[0])}.` : `За сторінкою ${host(old[0][4])}, ${p.n} ${roleLine(old[0])}. Це історична роль, чинну посаду я окремо не перевіряв.`;
    const m = []; if (cur.length > 1) m.push('Також ' + cur.slice(1).map(r => roleLine(r)).join('; ') + '.');
    if (old.length && cur.length) m.push('В історичних джерелах є ще роль ' + old.map(r => roleLine(r)).join('; ') + ', але чинною я її не називаю.');
    const hs = [...new Set(rows.map(r => host(r[4])))]; m.push(`Дані з офіційних сторінок (${hs.join(', ')}), перевірено ${D.date}.`);
    const SAME = { 'Дмитро Баркар': 'Це та сама людина, що працює в ІМІ медіааналітиком.', 'Павло Лісниченко': 'Це та сама людина, що представляє ІМІ в Кіровоградській області й координує мережу Медіабаз.' };
    if (SAME[p.n] && byOrg.length && !byOrg.some(r => /ІМІ/.test(r[0]))) { const ss = [...new Set(rows.map(r => src((r[0] || host(r[4])) + ', ' + host(r[4]), r[4], r[5])))]; return card('reg-p', p.n, [o + ' ' + SAME[p.n]], m, [], ss, []); }
    const twin = IMIP.has(p.n) && byOrg.length && !byOrg.some(r => /ІМІ/.test(r[0])) ? [`Зверніть увагу, в ІМІ працює людина з таким самим ім’ям. Що це та сама особа, джерела не стверджують, тому ролі я не поєдную.`] : [];
    return card('reg-p', p.n, [o], twin.length ? [twin[0], ...m] : m, [], [...new Set(rows.map(r => src((r[0] || host(r[4])) + ', ' + host(r[4]), r[4], r[5])))], []);
  }
  /* Чи названо в тексті саме цю організацію. Лише повна назва чи скорочення з запису, а не окреме слово: інакше «Foundation» зводило Thomson Foundation з MDF,
     а «цифрової безпеки» з «Репортерами без кордонів» (етап 2t.1) */
  const partsOf = org => [...new Set([org, ...String(org).split(/[()\/]/), ...(/^[^ ]{7,}[- ]Україна$/i.test(org) ? [org.replace(/[- ]Україна$/i, '')] : [])].map(x => plainF(x).replace(/^го /, '')).filter(x => x.length > 2 || x === 'nv'))].filter(x => !/^(ими|медиабаза?|медиабази)$/.test(x));
  const orgIn = (s, org) => { const P = partsOf(org), t = ' ' + plainF(s) + ' '; if (P.some(k => new RegExp('(^| )' + stem(k) + '( |$)').test(t))) return true; const og = orgFind(plainF(s)); return !!og && og.o.keys.some(k => P.includes(k)); };
  /* чинні керівники за записами про людей: посада самої організації, а не відділу чи іншої установи */
  /* людину вже названо повністю, тож організацію чи напрям її ролі досить впізнати за окремим словом («комісія «Честь професії»», «у сфері SMM»). Для пошуку самої організації цього замало, там діє orgIn */
  const rowIn = (s, org) => { const k = F(org.replace(/[«»().,/]/g, ' ')).split(' ').filter(w => w.length > 2 && !/^(ими|медиабаз\S*|го|центр|прав|людини|за|та|для|media|медиа|ua|info|инфо|фонд|україни|украини|ukraine|ukrainian|international|в|у|и|з)$/.test(w)); return k.some(w => new RegExp('(^| )' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(s)); };
  const FEMROLE = /(^|[\s,;])(\S*(ниця|авиця|иня|ерка|орка|істка|антка|ентка|ачка|тка)|посолка)(?=$|[\s,;])/i;
  const TOPROLE = /^(виконавч\S* директор\S*|директор(ка)?( з \d{4} року)?$|голова(?=$|,| орган| правл| нсжу| го( |$))|засновниц\S* та голова|генеральн\S* секретар|головн\S* редактор\S*|шеф-редактор\S*$|керівни\S* проєкту)/i;
  const headRows = keys => { const L = []; for (const p of PP) for (const r of p.rows) if (!r[6] && TOPROLE.test(r[2]) && partsOf(r[0]).some(k => keys.includes(k))) L.push([p, r]); return L; };

  /* ---------- організації ---------- */
  const REL = {
    'Репортери без кордонів': 'RSF, або «Репортери без кордонів», міжнародна організація, що захищає свободу преси. ІМІ її український партнер, а за звітом 2025 року RSF дала 6,43% бюджету ІМІ. Разом з українськими організаціями RSF ініціювала Міжнародний фонд відновлення українських медіа (IFRUM).',
    'IFEX': 'IFEX це міжнародна мережа організацій, які захищають свободу вираження поглядів. ІМІ входить до цієї мережі.',
    'Міжнародний фонд відновлення українських медіа': 'IFRUM це ініціатива RSF разом з АНРВУ, «Детектором медіа», DII-Ukraine, ІМІ, Львівським медіафорумом, MDF, «Вікном Відновлення» і Суспільним. Участь у фонді не означає, що він фінансує ІМІ.',
    'Європейський Союз': 'Європейський Союз фінансує окремі проєкти ІМІ, зокрема Мапу рекомендованих медіа та мережу регіональних хабів «Медіабаза».',
    'Представництво ЄС в Україні': 'Представництво ЄС в Україні це дипломатична місія Європейського Союзу. Його посолка Катаріна Матернова. Фінансування проєктів ІМІ йде від ЄС як інституції, а не від окремих дипломатів.',
    'Міністерство закордонних справ Нідерландів': 'МЗС Нідерландів фінансує грантовий проєкт ІМІ 2026 року, за яким 45 незалежних медіа отримають підтримку. Це один проєкт, а не весь бюджет ІМІ.',
    'n-ost': 'n-ost разом з Європейським Союзом підтримує медіашколу для початківців «Медіабаза.Журфак», яку запускали ІМІ та Медіабаза. Це підтримка конкретного проєкту.',
    'ЮНЕСКО': 'У жовтні 2026 року ЮНЕСКО передало ІМІ обладнання для безпеки й роботи журналістів. Це матеріальна допомога за підтримки уряду Японії, а не грошовий грант.',
    'Уряд Японії': 'Уряд Японії підтримав передачу обладнання від ЮНЕСКО для ІМІ у жовтні 2026 року. Прямим грошовим донором ІМІ я його не називаю.',
    'Міністерство культури України': 'Мінкультури було партнером передачі обладнання від ЮНЕСКО для ІМІ у жовтні 2026 року. Донором ІМІ воно не є.',
    'Меморіальний фонд Курта Шорка': 'Меморіальний фонд Курта Шорка підтримав ІМІ у 2023 році внеском на безпеку й захист прав журналістів. Це історичний факт, а не чинне фінансування. Окремо ІМІ відзначали премією цього фонду.',
    'USAID': 'USAID згадується серед тих, хто підтримував програму ІМІ у 2015 році, у «Хроніці свободи 2015». Підтвердження, що USAID фінансує ІМІ зараз, у моїх джерелах немає.',
    'National Endowment for Democracy': 'NED згадується серед тих, хто підтримував програму ІМІ у 2015 році, у «Хроніці свободи 2015». Підтвердження, що NED фінансує ІМІ зараз, у моїх джерелах немає.',
    'Детектор медіа': '«Детектор медіа» це медійна громадська організація й портал. Разом з ІМІ вона створює Мапу рекомендованих медіа, де ІМІ перевіряє сайти, а «Детектор медіа» радіо й телебачення.',
    'Media Development Foundation': 'Media Development Foundation (MDF), або Фонд розвитку медіа, це українська організація, яка розвиває та підтримує медіа. Її виконавчий директор Євген Заславський. MDF також серед учасників IFRUM.',
    'Internews International': 'Internews International це міжнародна мережа. Підтверджений зв’язок у неї є з MDF у проєкті FAIR Media Ukraine, а не з ІМІ як донора.',
    'Internews Network': 'Internews Network це міжнародна медійна організація. Її не слід плутати з українською ГО «Інтерньюз-Україна». У річному звіті ІМІ за 2025 рік Internews названо серед партнерів і донорів, частка 0,23% бюджету.',
    'Український ПЕН': 'Український ПЕН це культурна та правозахисна організація. Разом з ІМІ він вручає премію імені Георгія Ґонґадзе.',
    'Organized Crime and Corruption Reporting Project': 'OCCRP це міжнародна мережа журналістів-розслідувачів. Її партнерський центр в Україні «Слідство.Інфо».',
  };
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), stem = k => k.split(' ').map(w => w.length > 4 ? esc(w.slice(0, -1)) + '\\S{0,3}' : esc(w)).join(' ');
  /* організація каталогу, названа будь-де в репліці, будь-яким регістром (етап 2t.2). Скорочення, що збігаються зі звичайним словом чи надто короткі, самі не рахуються */
  const LOOSE = /^(japan|сич|sense|ес|eu|ned|ims|irf|ccl|дм|dm|зміна|змина|мае сенс|iмi|ими|imi|уряд японии|internews)$/;
  /* російські назви тих самих установ: слова, що різняться */
  const RUORG = [[/гражданск(их|ие|ого|ая|ои)/g, 'громадянських'], [/прав(а|о)? человека/g, 'прав людини'], [/репортеры? без границ|репортери? без границ\S*/g, 'репортери без кордонів'], [/репортер(ов|ам|ами) без границ/g, 'репортери без кордонів'], [/национальн\S* союз\S* журналистов( украины)?/g, 'нсжу'], [/львовск\S* медиафорум/g, 'львивськии медиафорум'], [/комис+и\S* по журналистск\S* этик\S*/g, 'кже']];
  const orgsAt = s0 => { prep(); const s = RUORG.reduce((x, [a, b]) => x.replace(a, F(b)), s0), out = []; for (const o of OR) { if (/^Інститут масової/.test(o.n)) continue; for (const k of [...o.keys, ...(/^[а-яa-z]{8,} \S+$/.test(F(o.n).replace(/-/g, ' ')) && /-/.test(o.n) ? [F(o.n).split(/[ -]/)[0]] : [])]) { if (k.length < 3 || LOOSE.test(k)) continue; const m = new RegExp('(^| )' + stem(k) + '( |$)').exec(s); if (m) { out.push({ n: o.n, at: m.index, len: k.length }); break; } } } return out.sort((a, b) => a.at - b.at || b.len - a.len).filter((x, i, L) => !L.some((y, j) => j !== i && y.at <= x.at && y.at + y.len >= x.at + x.len && y.len > x.len)); };
  const orgFind = s => { prep(); let best = null; for (const o of OR) for (const k of o.keys) { const re = new RegExp('(^| )' + stem(k) + '( |$)'); if (re.test(s) && (!best || k.length > best.k.length)) best = { o, k, typo: o.typo.includes(k) }; } return best; };
  function orgCard(o, typo, relq) {
    const rel = REL[o.n], cand = o.k === 'c';
    if (relq && !rel && !cand && /^Інститут масової/.test(o.n)) return null;
    const lead = (typo ? 'Мабуть, ви мали на увазі RSF. ' : '') + (rel || `${o.n} це ${lc(o.cat)}.`);
    const m = []; if (!rel && cand) m.push('Зв’язку цієї організації з ІМІ в перевірених джерелах не підтверджено, тому про співпрацю чи фінансування я нічого не стверджую.');
    if (!(rel && /ІМІ/.test(rel)) && !cand && relq) m.push(rel && /IFRUM/.test(rel) ? 'ІМІ теж серед учасників IFRUM. Іншого підтвердженого партнерства чи фінансового зв’язку з ІМІ в моїх джерелах немає.' : /IFRUM/.test(o.what + o.st) ? 'І ця організація, і ІМІ серед учасників Міжнародного фонду відновлення українських медіа (IFRUM). Іншого підтвердженого партнерства чи фінансового зв’язку з ІМІ в моїх джерелах немає.' : 'Підтвердженого партнерства чи фінансового зв’язку з ІМІ в моїх перевірених джерелах немає, тому я його не стверджую.');
    if (!rel && !cand && host(o.url) !== 'imi.org.ua') m.push(`Напрями й команду можна перевірити на офіційній сторінці ${host(o.url)}.`);
    const head = headRows(o.keys);
    if (head.length && !/Заславськ/.test(lead)) m.push('Серед керівництва ' + head.slice(0, 3).map(([p, r]) => p.n + ', ' + lc(r[2])).join('; ') + '.');
    return card('reg-o', o.n, [lead], m, [], [src(o.n, o.url)], []);
  }
  const HEADQ = /(^| )(хто|кто)? ?(очолю\S*|керуе|керив\S*|руковод\S*|директор\S*|голов(а|и|у|ою)|главн\S*|возглав\S*|шеф)( |$)/;
  function orgHead(o, s) {
    const top = headRows(o.keys);
    const ex = top.filter(([, r]) => /виконавч/i.test(r[2]));
    const L = (ex.length ? ex : top).slice(0, 3); if (!L.length) return null;
    const o1 = L.map(([p, r]) => `${lc(r[2])} ${p.n}`).reduce((a, x, i, A) => i ? a + (i === A.length - 1 ? ' і ' : ', ') + x : x, '');
    return card('reg-o', o.n, [`У ${o.al[0] && o.al[0].length < 8 ? o.al[0] : o.n} ${o1}.`], [`Так зазначено на офіційній сторінці ${host(L[0][1][4])}, перевірено ${D.date}.`], [], [src(o.n + ', команда', L[0][1][4])], []);
  }

  /* ---------- фінансування ІМІ ---------- */
  const REF = 'Інститут масової інформації — громадська організація. Окремі проєкти ІМІ фінансуються, зокрема, Європейським Союзом та Міністерством закордонних справ Нідерландів. Детальніше про діяльність і фінансування — у розділі «Звіти» на офіційній сторінці: https://imi.org.ua/about.';
  const MONEY = /(гроши|грошеи|грошики|деньг|денг\S*|бабк|финанс\S*|донор\S*|спонсор\S*|хто плат\S*|кто плат\S*|за чии (кошт|счет|рахунок)|за чеи счет|на ч(ии|ьи|и) (гроши|деньги|кошти)|кошт(и|ив)|бюджет\S*|на грантах|fund\S*|financ\S*|donor\S*|звит\S* фин|финансов\S* звит\S*|сплачу|утриму\S*|содерж\S*)( |$)/;
  const IMIQ = /(^| )(ими|imi|институт\S* мас\S*|инстит\S* масс\S*|цеи го|этои организац\S*|этот институт|цю го|институт|организации)( |$)/;
  const NOTGRANT = /(для медиа|для редакц|отримат\S*|получит\S*|подат\S*|заявк\S*|конкурс\S*|мож\S* (отримат|получит)|видает|дае гранти|выдает)/;
  const DON = [
    [/(^| )(ес|еу|eu|европеиськ\S* союз\S*|евросоюз\S*|европеиск\S* союз\S*)( |$)/, 'eu'], [/(нидерланд\S*|голланд\S*|netherland\S*|dutch)/, 'nl'],
    [/(японии|япония|японию|япони\S*|japan)/, 'jp'], [/(юнеско|unesco)/, 'jp'], [/(минкулт\S*|министерств\S* култур\S*)/, 'jp'], [/n-?ost/, 'nost'], [/(журфак)/, 'nost'],
    [/(^| )(usaid|юсаид|ю ес аид|агенц\S* сша)/, 'usaid'], [/(^| )(ned|нед)( |$)|national endowment/, 'ned'], [/(шорк|schork)/, 'kurt'],
    [/(internews|интерн\S*юз)/, 'r:Internews'], [/(fcdo|британ\S*|великобритан\S*|сполучен\S* королив\S*|англи\S*)/, 'r:FCDO'], [/(sigrid|rausing|сигрид|раусинг)/, 'r:The Sigrid Rausing Trust'], [/(чех\S*|czech)/, 'r:МЗС Чеської Республіки'], [/(freedom house|фридом хаус)/, 'r:Freedom House'], [/(еврокомис\S*|европеиськ\S* комис\S*|европеиск\S* комис\S*)/, 'eu'], [/(iwpr|institute for war)/, 'p:Institute for War & Peace Reporting (IWPR)'], [/(people in need|(^| )pin( |$)|люди в нужд)/, 'p:People in Need (PIN)'], [/(^| )(drl|держдеп\S*|госдеп\S*)( |$)/, 'us'], [/(^| )sida( |$)|шведськ\S* агенц/, 'cand:Sida'], [/(^| )ims( |$)|international media support/, 'cand:IMS'], [/(bbc|би би си|бибиси|media action)/, 'bbc'], [/(^| )eed( |$)|european endowment/, 'cand:EED'],
    [/(^| )fpu( |$)|free press unlimited/, 'cand:Free Press Unlimited'], [/(^| )(мфв|irf)( |$)|видроджен/, 'p:Фонд «Відродження»'], [/(сорос|soros|open society)/, 'p:Open Society Foundations'], [/(^| )irex( |$)/, 'cand:IREX'],
    [/(^| )(rsf|rfs|репортер\S* без кордон\S*|репортер\S* без границ)/, 'rsf'], [/(ifrum|фонд\S* видновлен\S*)/, 'ifrum'],
    [/(матернов\S*|mathernov\S*)/, 'mat'], [/(дорхаут|dorhout)/, 'dor'], [/(сантил\S*|лузуриаг\S*)/, 'asier'],
    [/(^| )(сша|америк\S*|usa|американ\S*)( |$)/, 'us'], [/(^| )(росси\S*|роси[ияюе]\S*|кремл\S*|путин\S*)/, 'ru'],
  ];
  const ETH = 'https://imi.org.ua/ethics';
  const IMIS = src('Хто ми, ІМІ (розділ «Звіти»)', 'https://imi.org.ua/about', '19.12.2026');
  const F_EU = [src('ІМІ та ДМ промоніторять 362 редакції на Мапу рекомендованих медіа', 'https://imi.org.ua/news/imi-ta-dm-promonitoryat-362-redaktsiyi-na-mapu-rekomendovanyh-media', '22.09.2026'), src('Посолка ЄС ознайомилася з діяльністю Медіабази Полтава', 'https://imi.org.ua/news/posolka-yes-v-ukrayini-katarina-maternova-oznayomylasya-z-diyalnistyu-mediabaza-poltava', '24.09.2026')];
  const F_NL = src('45 медіа отримають гранти від ІМІ за підтримки МЗС Нідерландів', 'https://imi.org.ua/news/45-media-otrymayut-granty-vid-imi-za-pidtrymky-mzs-niderlandiv', '21.04.2026');
  const F_JP = src('ЮНЕСКО передало ІМІ обладнання для безпеки і роботи журналістів', 'https://imi.org.ua/news/yunesko-peredalo-imi-obladnannya-dlya-bezpeky-i-roboty-zhurnalistiv-v-umovah-vijny', '12.10.2026');
  const F_NOST = src('ІМІ та Медіабаза запускають медіашколу «Медіабаза.Журфак»', 'https://imi.org.ua/announcements/imi-ta-mediabaza-zapuskayut-mediashkolu-dlya-pochatkivtsiv-mediabaza-zhurfak');
  const F_2015 = src('Хроніка свободи 2015, ІМІ', 'https://imi.org.ua/wp-content/uploads/2017/06/Hronika-Svobody-2015.pdf', '2015');
  const F_IFRUM = src('RSF оголосили грантовий конкурс для українських медіа', 'https://imi.org.ua/announcements/rsf-ogolosyly-grantovyj-konkurs-na-e150-tysyach-dlya-ukrayinskyh-media');
  const R25 = src('Річний звіт ІМІ за 2025 рік, с. 3, 15–16', 'https://imi.org.ua/wp-content/uploads/2026/08/imi-annual-report-2025.pdf', 'серпень 2026');
  const SH = [['Єврокомісія', '54,95'], ['FCDO', '11,54'], ['The Sigrid Rausing Trust', '11,14'], ['Reporters Sans Frontières', '6,43'], ['Посольство США в Україні', '6,18'], ['n-ost', '4,72'], ['МЗС Чеської Республіки', '3,55'], ['Freedom House', '1,06'], ['Internews', '0,23']];
  const share = n => (SH.find(x => x[0] === n) || [])[1];
  const SHARES = 'За річним звітом ІМІ за 2025 рік найбільша частка бюджету від Єврокомісії, 54,95%. Далі FCDO (11,54%), The Sigrid Rausing Trust (11,14%), Reporters Sans Frontières (6,43%), Посольство США в Україні (6,18%), n-ost (4,72%), МЗС Чеської Республіки (3,55%), Freedom House (1,06%) та Internews (0,23%).';
  const fc = (o, m, s) => card('reg-fund', 'Фінансування ІМІ', [o], m ? [m] : [], [], s || [IMIS], []);
  function funding(s, text) {
    const imiCtx = IMIQ.test(s) || /(^| )(медиабаз|медиа баз)/.test(s) || /^(хто|кто|звидки|откуда|за чии|чим|на що|who|imi|яки|какие)/.test(s) && s.split(' ').length <= 6;
    const d = DON.find(([re]) => re.test(s)), money = MONEY.test(s);
    if (/(звит|отчет|report)/.test(s) && /(линк|посилан|ссылк|кинь|скинь|дай)/.test(s) && !/(мап|бил\S* спис|барометр|монитор)/.test(s)) return fc('Звіти ІМІ зібрані в розділі «Звіти» на сторінці https://imi.org.ua/about. Найновіший оприлюднений річний звіт там за 2025 рік.', null, [IMIS]);
    if (!money && !(d && /(финансу|спонсор|донор|плат|грош|деньг|фундую|дае гроши|дают деньги|подтрим|пидтрим|вплива|влия)/.test(s))) return null;
    if (NOTGRANT.test(s) && !/(ими|imi)( |$)/.test(s.replace(NOTGRANT, ''))) return null;
    if (!imiCtx && !d) return null;
    const pct = /(видсот|процент|%|частк\S*|доля|долю|скилки .*(бюджет|грош|деньг|денег)|сколько .*(бюджет|денег)|яка сума|какая сума|сума|сумм|бюджет\S*|наибил\S*|наибол\S*|найбил\S*|найбол\S*)/.test(s), yr = (s.match(/(19|20)\d\d/) || [])[0];
    if (pct && (!yr || yr === '2025')) { const k = d && d[1], nm = k === 'eu' ? 'Єврокомісія' : k === 'rsf' ? 'Reporters Sans Frontières' : k === 'nost' ? 'n-ost' : k === 'us' ? 'Посольство США в Україні' : k && /^r:/.test(k) ? k.slice(2) : null, v = nm && share(nm);
      if (v) return fc(`За річним звітом ІМІ за 2025 рік частка ${nm === 'Єврокомісія' ? 'Єврокомісії' : nm} становила ${v}% бюджету.`, 'Загальний бюджет ІМІ у 2025 році 61 820 530,24 грн. Дані зі сторінки 16 звіту. За інші роки таких цифр у мене немає.', [R25]);
      if (k && k !== 'mat' && k !== 'dor' && k !== 'asier' && k !== 'ru') return fc(`У фінансовій звітності ІМІ за 2025 рік ${nm || 'цього донора'} окремим рядком із часткою не названо, тож відсотка я не наводжу.`, SHARES, [R25]);
      if (!k) return fc(SHARES, 'Загальний бюджет ІМІ у 2025 році 61 820 530,24 грн. Дані зі сторінки 16 річного звіту. Ще дві дрібні позиції, Media Action LTD (BBC) і пожертви, у звіті зверстано так, що їхні частки я не можу точно зіставити, тому їх не називаю.', [R25]); }
    if (pct && yr && yr !== '2025') return fc(`За ${yr} рік цифр бюджету в мене немає, а вигадувати їх не буду. Розподіл за джерелами я маю лише зі звіту за 2025 рік.`, 'Звіти ІМІ зібрані в розділі «Звіти» на сторінці imi.org.ua/about.');
    if (/(независим\S*|незалежн\S*|влия\S*|вплива\S*|диктуют|диктуе|замовля\S*|заказыва\S*)/.test(s)) return fc('ІМІ пише в редакційних стандартах, що жодні донорські організації не мають впливу на редакційну політику його видання. Цю політику формує сама громадська організація.', 'Фінансують ІМІ донори, які поділяють його цінності. Окремі проєкти, зокрема, підтримують Європейський Союз і МЗС Нідерландів.', [src('Редакційні стандарти ІМІ', ETH, '19.12.2026')]);
    const y = s.match(/(19|20)\d\d/);
    if (!d && !y && /(звит|отчет|report)/.test(s) && /(линк|посилан|ссылк|кинь|скинь|дай|де |где |покаж|show|link)/.test(s)) return fc('Звіти ІМІ зібрані в розділі «Звіти» на сторінці https://imi.org.ua/about. Найновіший оприлюднений річний звіт там за 2025 рік.', null, [IMIS]);
    if (y && y[0] === '2025' && !d) return fc('За річним звітом ІМІ загальний бюджет у 2025 році становив 61 820 530,24 грн. ' + SHARES.replace('За річним звітом ІМІ за 2025 рік найбільша', 'Найбільша'), 'На початку 2025 року ІМІ одномоментно втратив майже 85% бюджету через зупинку американського фінансування, так пише директорка Оксана Романюк у звіті.', [R25]);
    if (y && y[0] === '2024' && !d) return fc('У річному звіті ІМІ за 2024 рік розподілу бюджету за джерелами в тексті немає, тому цифр за 2024 рік я не назву.', 'У звіті згадано партнерів, зокрема IFEX, «Репортерів без кордонів» і Freedom House. Детальніше в розділі «Звіти» на imi.org.ua/about.', [src('Річний звіт ІМІ за 2024 рік', 'https://imi.org.ua/wp-content/uploads/2025/10/imi-annual-report-2024.pdf', 'жовтень 2025')]);
    if (y && !d || /(звит\S*|отчет\S*|report\S*)/.test(s) && !d)
      return fc(y ? `За ${y[0]} рік цифр фінансування в мене немає, тож я їх не вигадуватиму. Подивіться річний звіт ІМІ за цей рік у розділі «Звіти» на imi.org.ua/about.` : 'Фінансові та річні звіти ІМІ зібрані в розділі «Звіти» на офіційній сторінці imi.org.ua/about. Найновіший оприлюднений річний звіт там за 2025 рік.',
        'Окремі проєкти ІМІ фінансують, зокрема, Європейський Союз і Міністерство закордонних справ Нідерландів. Повного переліку донорів я не наводжу.');
    if (d) { const k = d[1];
      if (k === 'eu') return /(вси|все|усi|уси|усе|весь|повнистю|полностью|тильки|лише|только|единствен\S*|один)/.test(s) ? fc('Ні, не всі. Європейський Союз фінансує окремі проєкти ІМІ, зокрема Мапу рекомендованих медіа та мережу Медіабаз, але є й інші донори. Наприклад, грантову програму для 45 медіа у 2026 році фінансує МЗС Нідерландів.', 'За річним звітом за 2025 рік частка Єврокомісії становила 54,95% бюджету, решту дали інші донори.', [...F_EU, F_NL, R25]) :
        fc('Так, Європейський Союз фінансує окремі проєкти ІМІ. Серед них Мапа рекомендованих медіа та мережа регіональних хабів «Медіабаза».', 'За річним звітом ІМІ за 2025 рік частка Єврокомісії становила 54,95% бюджету. Це найбільше джерело того року.', [...F_EU, R25]);
      if (k === 'nl') return fc('Так, Міністерство закордонних справ Нідерландів фінансує грантовий проєкт ІМІ 2026 року, за яким 45 незалежних медіа отримають підтримку.', 'Це один проєкт, а не весь бюджет ІМІ.', [F_NL]);
      if (k === 'jp') return fc('У жовтні 2026 року ЮНЕСКО передало ІМІ обладнання для безпеки й роботи журналістів за підтримки уряду Японії та в партнерстві з Міністерством культури України.', 'Це матеріальна допомога, а не грошовий грант. Тому ні Японію, ні Мінкультури прямими донорами ІМІ я не називаю.', [F_JP]);
      if (k === 'nost') return fc('Медіашколу «Медіабаза.Журфак» підтримують Європейський Союз і n-ost. Це фінансування конкретного проєкту, а не всього ІМІ.', null, [F_NOST]);
      if (k === 'usaid' || k === 'ned') return fc(`${k === 'usaid' ? 'USAID' : 'NED'} згадується серед тих, хто підтримував програму ІМІ у 2015 році. Це історичний факт. Що ${k === 'usaid' ? 'USAID' : 'NED'} фінансує ІМІ зараз, у моїх джерелах не підтверджено.`, 'У річному звіті ІМІ за 2025 рік USAID серед джерел фінансування не названо.', [F_2015, IMIS]);
      if (k === 'kurt') return fc('Меморіальний фонд Курта Шорка підтримав ІМІ у 2023 році внеском на безпеку й захист прав журналістів. Це історичний факт, а не чинне фінансування.', null, [IMIS]);
      if (k === 'rsf') return fc('Так, RSF, «Репортери без кордонів», серед джерел фінансування ІМІ. За річним звітом за 2025 рік їхня частка становила 6,43% бюджету.', 'RSF також партнер ІМІ і разом з українськими організаціями, серед яких і ІМІ, ініціювала фонд IFRUM.', [R25, F_IFRUM]);
      if (k === 'us') return fc('За річним звітом ІМІ за 2025 рік Посольство США в Україні дало 6,18% бюджету, а Бюро демократії, прав людини і праці Держдепу США (DRL) названо серед партнерів і донорів.', 'Водночас на початку 2025 року ІМІ одномоментно втратив майже 85% бюджету через зупинку американського фінансування, так пише директорка Оксана Романюк. Про фінансування від США після 2025 року даних у мене немає.', [R25]);
      if (k === 'bbc') return fc('Media Action LTD (BBC) згадано у фінансовій звітності ІМІ за 2025 рік як невелике джерело. Його точну частку у звіті зверстано нечітко, тому я її не називаю.', null, [R25]);
      if (k.startsWith('r:')) { const n = k.slice(2), v = share(n); return fc(`Так, ${n}${n === 'FCDO' ? ', британське Міністерство закордонних справ, у справах Співдружності та розвитку,' : ''} серед джерел фінансування ІМІ. За річним звітом за 2025 рік частка становила ${v}% бюджету.`, 'Ці дані стосуються 2025 року. Про інші роки цифр у мене немає.', [R25]); }
      if (k.startsWith('p:')) return fc(`${k.slice(2)} названо серед партнерів і донорів ІМІ в річному звіті за 2025 рік. Окремої частки бюджету у звіті для нього не вказано.`, null, [R25]);
      if (k === 'ifrum') return fc('ІМІ один з учасників фонду IFRUM разом з RSF і ще сімома українськими організаціями. Участь у фонді не означає, що він фінансує ІМІ.', null, [F_IFRUM]);
      if (k === 'mat') return fc('Ні, Катаріна Матернова особисто ІМІ не фінансує. Вона посолка ЄС в Україні з вересня 2023 року, а окремі проєкти ІМІ фінансує Європейський Союз як інституція, зокрема мережу Медіабаз.', null, [F_EU[1]]);
      if (k === 'dor') return fc('Ні, Алле Дорхаут особисто ІМІ не фінансує. Грантовий проєкт для 45 медіа фінансує Міністерство закордонних справ Нідерландів, а посол коментував його як представник країни.', null, [F_NL]);
      if (k === 'asier') return fc('Ні, Асьєр Сантільян Лузуріага особисто ІМІ не фінансує. Він представник Представництва ЄС, а фінансування окремих проєктів ІМІ йде від Європейського Союзу як інституції.', null, F_EU);
      if (k === 'ru') return fc('Ні. Жодних даних про російське фінансування ІМІ немає, а сам ІМІ з 2014 року документує злочини росії проти журналістів.', 'Підтверджені донори окремих проєктів ІМІ, зокрема, Європейський Союз і МЗС Нідерландів.', [IMIS]);
      if (k.startsWith('cand:')) return fc(`Що ${k.slice(5)} фінансує ІМІ, у перевірених джерелах не підтверджено, тому я цього не стверджую. Історична участь, навіть якщо вона була, не означає чинного гранту.`, 'Окремі проєкти ІМІ фінансують, зокрема, Європейський Союз і МЗС Нідерландів. Повніше в розділі «Звіти» на imi.org.ua/about.', [IMIS]);
    }
    return fc(REF, null, [IMIS]);
  }

  /* ---------- Мапа ---------- */
  const typeQ = s => /(тб|телеканал\S*|телебач\S*|телевид\S*|tv)( |$)/.test(s) ? 't' : /(^| )(радио\S*|радиостанц\S*)( |$)/.test(s) ? 'r' : /(онлаин|сайт\S*|интернет)/.test(s) ? 'o' : /(розслидув\S*|расследов\S*)/.test(s) ? 'i' : /(загальнонац\S*|общенац\S*|национал\S*|всеукр\S*)/.test(s) ? 'n' : /(регионал\S*|местн\S*|мисцев\S*|локал\S*)/.test(s) ? 'rg' : '';
  const mapIn = (s, raw) => { prep(); const id = (s.match(/map:\s*(\d+)/) || s.match(/(^| )(id|ид|айди) ?(\d+)/) || [])[1] || (s.match(/(^| )(id|ид|айди) ?(\d+)/) || [])[3]; if (id) return MAP.filter(m => m.id === +id);
    let best = []; for (const m of MAP) { if (m.f.length < 2 || !m.f.includes(' ') && raw !== undefined && !String(raw).includes(m.n)) continue; const re = new RegExp('(^| )' + m.f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '( |$)'); if (re.test(s)) { if (!best.length || m.f.length > best[0].f.length) best = [m]; else if (m.f === best[0].f) best.push(m); } } return best; };
  const MS = () => [src('Мапа рекомендованих медіа', U, '20.12.2026'), src('317 редакцій увійшли до Мапи рекомендованих медіа в другому півріччі 2026 року', 'https://imi.org.ua/news/317-redaktsij-uvijshly-do-mapy-rekomendovanyh-media-v-drugomu-pivrichchi-2026-roku')];
  const sc = m => m.sc === 'n' ? 'загальнонаціональне' : 'регіональне';
  function mapCard(L, s) {
    if (L.length > 1) { const k = typeQ(s.replace(/онлаин-?медиа/, 'онлаин')); const T = k && L.filter(m => m.t === k); if (T && T.length) L = T; }
    if (L.length > 1) return card('reg-map', 'Мапа рекомендованих медіа', [`На Мапі рекомендованих медіа ${L.length} картки з назвою «${L[0].n}», ${L.map(m => TYPE[m.t]).join(' і ')}. Обидві у випуску ${D.mapEd}.`], [L.map(m => `Картка ${m.id}, ${TYPE[m.t]}, охоплення ${sc(m)}.`).join(' ') + ' Уточніть, будь ласка, яка з них вас цікавить.'], [], MS(), []);
    const m = L[0], prof = /(медиапрофил\S*|профил\S*|що за медиа|что за медиа|охоплен\S*|тип|яке це|какое это|де|где|регион\S*|област\S*)/.test(s);
    return card('reg-map', 'Мапа рекомендованих медіа', [`Так, «${m.n}» є на Мапі рекомендованих медіа у випуску ${D.mapEd}. Це ${TYPE[m.t]}, охоплення ${sc(m)}.`],
      [`Номер картки ${m.id}, її можна знайти на map.detector.media.` + (WL.some(w => w.f === m.f) ? ` Це медіа також є в Білому списку ІМІ ${D.wlEd}.` : '') + (prof ? ' Сайту, області й власників цієї картки в мене ще немає, тож їх не називаю.' : '')], [], MS(), ['Як потрапити на Мапу рекомендованих медіа?']);
  }
  function mapCount(k) { prep(); const n = k === 'n' ? MAP.filter(m => m.sc === 'n').length : k === 'rg' ? MAP.filter(m => m.sc === 'r').length : MAP.filter(m => m.t === k).length;
    const w = { o: 'онлайн-медіа', t: 'телеканалів', r: 'радіостанцій', i: 'центрів розслідувань', n: 'загальнонаціональних медіа', rg: 'регіональних медіа' }[k];
    return card('reg-map', 'Мапа рекомендованих медіа', [`У випуску ${D.mapEd} на Мапі рекомендованих медіа ${n} ${w}.`], [`Усього на Мапі 317 карток. За типом це 258 онлайн-медіа, 27 телеканалів, 23 радіостанції та 9 центрів розслідувань. За охопленням 31 загальнонаціональне медіа і 286 регіональних.`], [], MS(), []); }

  /* ---------- Білий список ---------- */
  const WS = () => [SRC.wl ? 'wl' : src('Білий список ІМІ за перше півріччя 2026 року', 'https://imi.org.ua/monitorings/bilyj-spysok-imi-za-pershe-pivrichchya-2026-roku-uvijshly-18-media', '19.06.2026')];
  function wlCard(s) { prep();
    let hit = null; for (const w of WL) { const re = new RegExp('(^| )' + w.f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '( |$)'); if (re.test(s) && (!hit || w.f.length > hit.f.length)) hit = w; }
    if (!hit) return null;
    const after = s.split(hit.f)[1] || '', reg = after.match(/^ ?(захид|схид|пивден\S*|пивнич\S*|били\S* церкв\S*|киив|днипро|одеса|львив|харкив|запориж\S*)/);
    if (reg) { const full = (MAP.find(m => m.f.startsWith(hit.f + ' ' + reg[1].slice(0, 4))) || {}).n || `${hit.n}. ${reg[1][0].toUpperCase() + reg[1].slice(1)}`;
      return card('reg-wl', 'Білий список ІМІ', [`Ні, «${full}» у Білому списку ${D.wlEd} немає. Там є «${hit.n}», але це окремий бренд, і його оцінку не можна переносити на регіональну версію.`], [`До Білого списку за перше півріччя 2026 року увійшли 18 загальнонаціональних онлайн-медіа.`], [], WS(), []); }
    return card('reg-wl', 'Білий список ІМІ', [`Так, «${hit.n}» є в Білому списку ІМІ за перше півріччя 2026 року (${D.wlEd}).`], [`Усього до цього випуску увійшли 18 загальнонаціональних онлайн-медіа, які найкраще дотримуються професійних стандартів.`], [], WS(), ['Хто зараз у Білому списку?']);
  }

  return {
    early(s) { if (s.split(' ').length > 30) return null; const L = people(s, 1).filter(x => !x.p.known || x.p.rows.some(r => !/ІМІ/.test(r[0]) && rowIn(s, r[0])) || lat(s) !== s);
      if (!L.length) return null; const p = L.sort((a, b) => b.p.n.length - a.p.n.length)[0].p;
      if (/(^| )(гарн\S*|красив\S*|красун\S*|симпатичн\S*|вродлив\S*|секс\S*|як (вона |вин )?виглядае|как (она |он )?выглядит)( |$)/.test(s)) return { ...card('reg-p', '', [ABOUT_WORK.look[Math.random() * ABOUT_WORK.look.length | 0].replace('{n}', p.n)], [], [], [], []), part: 'none', who: 'Хто це ' + p.n + '?' };
      if (MONEY.test(s) || /(финансу|спонсор|донор|плат)/.test(s)) { const f = funding(s, s); if (f) return f; }
      if (/(зараз|досих|до сих|сеичас|теперь|тепер|досі|доси|ще |чинн|актуал)/.test(s) && p.rows.some(r => r[6]) && !SP[p.n]) { const c = personCard(p, s); c.o = ['Чинною я можу назвати лише роль з поточного джерела. ' + c.o[0]]; return c; }
      return personCard(p, s); },
    find(s, text) { prep(); const ws = s.split(' ').length; if (ws > 30) return null;
      const f = funding(s, text); if (f) return f;
      if (/(^| )0372( |$)/.test(s) && /(^| )6262( |$)/.test(s) && /(один|одно|те сам|тот же|однаков|рязни|ризни|видриз|отлича)/.test(s)) return card('reg-o', 'ГО «Має Сенс»', ['Ні, це два різні сайти. 0372 це сайт Чернівців, а 6262 сайт Слов’янська.'], ['Обидва входять до медіанапряму ГО «Має Сенс», яким керує Олександра Пилипенко.'], [], [src('ГО «Має Сенс», новина про Медіабазу Чернівці', 'https://sense.ngo/news/vid-ideyi-do-zapisu-u-mediabazi-chernivci-studenti-vchilisya-stvoryuvati-podkasti', 'листопад 2026')], []);
      if (WLQ.test(s) || /(^| )бс 2026/.test(s)) { const w = wlCard(s); if (w) return w; }
      if (/(не потрап\S*|нема\S* на мап|не на мап|поза мап\S*|вне карт\S*|нет на карт\S*|не входит|нема\S* в мап)/.test(s) && /(якисн|неякисн|погане|погани|поган\S*|плох\S*|качеств\S*|довир|доверя|фе(и|й)?к\S*|недостовир\S*|ненадиин\S*)/.test(s))
        return card('reg-map', 'Мапа рекомендованих медіа', ['Ні, такого висновку робити не можна. Якщо медіа немає на Мапі, це означає лише, що його не оцінювали або воно поки не пройшло оцінювання. Про якість це нічого не каже.'], ['Мапа показує тих, кого перевірили і рекомендують. Відсутність у ній не є негативною оцінкою.'], [], MS(), ['Як потрапити на Мапу рекомендованих медіа?']);
      { const qn = [...String(text).matchAll(/«([^«»]{1,60})»/g)].map(m => F(m[1].replace(/[«».,:!?’'"]/g, ' ')).replace(/ +/g, ' ').trim()); // назва в лапках
        if (qn.length && !WLQ.test(s) && !people(s, 1).length) { const A = mapIn(s, text), L = MAP.filter(m => qn.includes(m.f)); const L0 = L.filter(m => m.f === (L.sort((a, b) => b.f.length - a.f.length)[0] || {}).f), B = A.length && L0.length && A[0].f.includes(L0[0].f) && A[0].f.length > L0[0].f.length ? A : L0.length ? L0 : A.filter(m => qn.some(q => q.includes(m.f) && m.f.length > 3)); if (B.length && (A.length || L.length)) return mapCard(B, s + ' профил'); } }
      if (MAPQ.test(s) && !WLQ.test(s)) { const L = mapIn(s, text); if (L.length) return mapCard(L, s);
        const k = typeQ(s); if (k && /(скилки|сколько|кил\S*ст\S*|скилкох)/.test(s) && !/(област\S*|регион\S* |у [а-я]+ (области|обл))/.test(s.replace(/регионал\S*/g, ''))) return mapCount(k); }
      if (ws <= 4 && !MAPQ.test(s)) { const L = mapIn(s, text); if (L.length && L[0].f.length >= 4 && s.replace(/^(а |и |що таке |что такое |що за |что за |ти знаеш |знаеш )/, '').replace(/\?/g, '').trim() === L[0].f && (L[0].f.includes(' ') || String(text).includes(L[0].n))) return mapCard(L, s); }
      const og = orgFind(s), relq = /(звяз\S*|повяз\S*|связ\S*|спивпрац\S*|сотрудни\S*|партнер\S*)/.test(s), spec = og && /(network|international)/.test(og.k); if (og && !/Має Сенс/.test(og.o.n) && !(/^(Європейський Союз|ЮНЕСКО|Міністерство культури України|Уряд Японії)$/.test(og.o.n) && !relq && ws <= 4 && !/(^| )(ими|imi)( |$)/.test(s)) && !MAPQ.test(s) && !WLQ.test(s) && (relq || spec || !ORGS.some(o => o.re && new RegExp(o.re).test(s))) && !/^(институт мас\S* информ\S*|ими|imi)$/.test(og.k)) { if (HEADQ.test(s)) { const h = orgHead(og.o, s); if (h) return h; const c = ws <= 6 && orgCard(og.o, og.typo, relq); if (c) { c.o = ['Хто керує цією організацією, у моїх перевірених джерелах не сказано. ' + c.o[0]]; return c; } }
        if (ws <= 5 || /(що таке|что такое|хто так\S*|кто так\S*|розкажи|расскажи|звяз\S*|связ\S*|партнер\S*|спивпрац\S*|сотрудни\S*|повяз\S*|относ\S*|входят\S*|входит\S*|учасник\S*|член\S*|склад\S*|чим заим\S*|чем заним\S*)/.test(s) || og.typo) return orgCard(og.o, og.typo, relq); }
      if (/^(а |и )?(хто|кто|who) /.test(s)) { let best = null, n = 0; // «хто програмна директорка UMBA?»
        const og1 = orgFind(plainF(s)), own = new Set((og1 ? og1.o.keys.join(' ') : '').split(' ').map(w => w.slice(0, 5))), sr = ' ' + plainF(s).split(' ').filter(w => !own.has(w.slice(0, 5))).join(' '); /* слова з назви організації («…за права людини») не є назвою посади («юристка з міжнародного права») */
        for (const p of PP) for (const r of p.rows) { if (r[6] || /ІМІ/.test(r[0]) || !orgIn(s, r[0]) || !rowIn(s, r[0])) continue; const t = F(r[2]).split(/[ ,;()]+/).filter(w => w.length > 4 && !/^(медиа|україн|украин)/.test(w)).filter(w => sr.includes(' ' + w.slice(0, 5))).length; if (t > n) { n = t; best = [p]; } else if (t && t === n && best && !best.includes(p)) best.push(p); }
        if (best && best.length === 1 && n >= 1) return personCard(best[0], s); }
      if (ws <= 9 && !MAPQ.test(s)) { const L = people(s).filter(x => !x.p.known); if (L.length) { const sur = L[0].p.sur, same = (SUR[sur] || []);
        if (L.every(x => !x.full) && same.some(x => x.known)) return null; // прізвище людини з ІМІ: відповідає загальна картка
        if (L.every(x => !x.full) && same.length > 1) return card('reg-p', '', [`Людей з прізвищем ${same[0].n.split(' ').slice(-1)[0]} у моїх джерелах кілька, ${same.map(p => p.n).join(' і ')}. Кого саме ви маєте на увазі? Напишіть, будь ласка, ім’я.`], [], [], [], []);
        const full = L.find(x => x.full); if (full || L.length === 1) return personCard((full || L[0]).p, s); } }
      return null; },
    /* картка за точною назвою з каталогу, без пошуку в тексті (етап 2t): продовження розмови вже знає свою сутність */
    /* рід за посадою в реєстрі («Керівниця», «Посолка»): ім'я на приголосний («Любов», «Севгіль») його не видає. Подвійні форми через скісну риску роду не кажуть */
    gender(n) { prep(); const p = PP.find(x => x.n === n); return p && p.rows.some(r => !r[2].includes('/') && FEMROLE.test(r[2])) ? 'f' : null; },
    person(n) { prep(); const p = PP.find(x => x.n === n); return p ? personCard(p, '') : null; },
    org(n, o = {}) { prep(); const x = OR.find(z => z.n === n) || OR.find(z => z.keys.includes(F(String(n).replace(/[«».,]/g, ' ')).replace(/ +/g, ' ').trim())); if (!x) return null; if (o.head) return orgHead(x, ''); if (o.url) return host(x.url) === 'imi.org.ua' && !/^Інститут масової/.test(x.n) ? null : { host: host(x.url), src: [src(x.n, x.url)], n: x.n }; return orgCard(x, 0, o.rel ? 1 : 0); },
    media(n) { prep(); const L = MAP.filter(m => m.n === n); return L.length ? mapCard(L, '') : null; },
    latin, bare, orgExact, orgsAt, only, orgNames: n => { prep(); const o = OR.find(z => z.n === n); return o ? [o.n, ...o.al] : [n]; },
    mediaHead(n) { prep(); const L = headRows([plainF(n)]); return L.length ? card('reg-o', n, [`У «${n}» ${L.slice(0, 2).map(([p, r]) => lc(r[2]) + ' ' + p.n).join(' і ')}.`], [`Так зазначено на офіційній сторінці ${host(L[0][1][4])}, перевірено ${D.date}.`], [], [src(n + ', команда', L[0][1][4])], []) : null; },
    /* засновники установи: рядки реєстру, де посада прямо це називає */
    foundersOf(n) { prep(); const o = OR.find(z => z.n === n), keys = o ? o.keys : [plainF(n)], L = []; for (const p of PP) for (const r of p.rows) if (/засновни/i.test(r[2]) && partsOf(r[0]).some(k => keys.includes(k))) L.push([p, r]); if (!L.length) return null; const N = [...new Set(L.map(([p]) => p.n))];
      return card('reg-o', n, [`Серед ${/спів/i.test(L[0][1][2]) ? 'співзасновників' : 'засновників'} «${n}» ${N.length > 1 ? N.slice(0, -1).join(', ') + ' і ' + N[N.length - 1] : N[0]}.`], [`Так зазначено на офіційній сторінці ${host(L[0][1][4])}, перевірено ${D.date}.`], [], [src(n + ', команда', L[0][1][4])], []); },
    /* установи з рядків реєстру про людину (структуроване поле, а не текст картки) */
    placesOf(n) { prep(); const p = PP.find(z => z.n === n); return p ? [...new Set(p.rows.map(r => r[0]))] : []; },
    mediaNamed(t) { prep(); const f = ' ' + F(String(t).replace(/[«»"“”.,()?!]/g, ' ')).replace(/ +/g, ' ') + ' '; return [...new Set(MAP.filter(m => m.f.length > 3 && f.includes(' ' + m.f + ' ') && String(t).includes(m.n)).map(m => m.n))]; },
    /* які організації каталогу названі в тексті запису (для «ця організація» після картки людини) */
    orgsIn(t) { prep(); const f = ' ' + F(String(t).replace(/[«»"“”.,()?!]/g, ' ')).replace(/ +/g, ' ') + ' '; return OR.filter(o => o.keys.some(k => k.length > 2 && !GENERIC.test(k) && new RegExp('(^| )' + stem(k) + '( |$)').test(f))).map(o => o.n); },
    namesake(n, s) { prep(); const p = PP.find(p => p.n === n); if (!p) return null; const r = p.rows.find(r => !r[6]) || p.rows[0], w = F(r[0] + ' ' + r[2]).split(/[^a-zа-я0-9]+/).filter(x => x.length > 4); return { n, hit: orgIn(s, r[0]) || s.split(' ').some(x => x.length > 4 && !p.all.some(y => x.startsWith(y.slice(0, 4))) && w.some(y => y.slice(0, 6) === x.slice(0, 6))), q: `${n}, ${orgShow(r[0]).replace(/^.*\(([^)]+)\)$/, '$1')}` }; },
    /* яке медіа Мапи назване в тексті картки: найдовша назва в лапках (назви з внутрішніми лапками теж) */
    mediaOf(t) { prep(); return MAP.filter(m => String(t).includes('«' + m.n + '»')).map(m => m.n).sort((a, b) => b.length - a.length)[0] || null; },
    /* медіа Мапи, назване в лапках чи точною назвою: для пам'яті розмови */
    mediaIn(s, text) { prep(); const q = [...String(text).matchAll(/[«"“]([^«»"“”]{1,60}(?:"[^«»]{1,40}")?)[»"”]/g), ...String(text).matchAll(/«([^«»]{1,40}«[^«»]{1,40}»[^«»]{0,20})»/g)].map(m => F(m[1].replace(/[«».,:!?’'"]/g, ' ')).replace(/ +/g, ' ').trim()); return [...new Set(MAP.filter(m => q.includes(m.f) || m.f === s).map(m => m.n))]; },
    // усі люди з реєстру, названі в тексті повним ім'ям (латиницею досить прізвища, якщо воно в реєстрі одне), крім тих, хто є в PEOPLE (їх знає engine). at: номер слова, щоб зберегти порядок згадок
    clashes,
    peopleIn(s) { prep(); const t = lat(s).split(' '), en = /[a-z]{3}/.test(s); return people(s).filter(x => !x.p.known && (x.full || en && (SUR[x.p.sur] || []).length === 1)).map(x => ({ n: x.p.n, at: Math.max(0, t.findIndex(w => surHit(w, x.p.sur))) })); },
    stats() { prep(); return { map: MAP.length, wl: WL.length, people: PP.length, roles: PP.reduce((a, p) => a + p.rows.length, 0), orgs: OR.length }; },
  };
})();
