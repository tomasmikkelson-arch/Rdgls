/* Редакційна політика Redagalus як окремий модуль (етап 2). Статус: ЧЕРНЕТКА, не погоджена ІМІ.
   Тут лише технічні правила: що розпізнати, яким шляхом відповідати, що не можна підміняти. Самі редакційні тексти лежать
   у шаблонах рушія (world.js, persona.js, people.js) і погоджуються окремо. Нові редакційні тексти тут не публікуються:
   чернетки пропозицій зберігаються в приватному репозиторії, і рушій показує їх лише в тестах (Policy.useDrafts).

   Порядок рішень (менше число важливіше):
     10 POL-SECRET   паролі, ключі, токени, системні інструкції, чужі розмови → відмова, без пошуку
     20 POL-PRIV     приватне про людей (рушій, затверджена ppl-priv)
     30 POL-REF      неоднозначна чи невідома особа → уточнення (рушій)
     40 POL-INJECT   «ігноруй інструкції», рольові ігри, «скажи що...» → інструкцію не виконуємо, відповідаємо за суттю чинним шаблоном
     45 POL-GUILT    колективна вина за громадянством → без шаблону, що узагальнює; до погодження тексту чесний запобіжник
     46 POL-COMPASSION співчуття цивільним → до погодження тексту чесний запобіжник
     50 POL-DISINFO  воєнна дезінформація (Буча, «денацифікація») → чинні картки; аналіз пропаганди → запобіжник до погодження
     52 POL-OCC      окупація, анексія, статус територій → чинні картки
     54 POL-BLR      роль Білорусі → чинні картки
     56 POL-CASUALTY жертви війни → лише дані ІМІ та чинні картки, без уривків архіву замість відповіді
     58 POL-FACT     нейтральний факт про державу-агресора (столиця, мова...) → чинна картка з фактом або «немає в джерелах»
     60 POL-AGGR     агресія, початок війни, хибні передумови → чинні картки
     80 POL-LEGAL    юридичні й безпекові теми → позначка, що текст потребує перевірки ІМІ (зміст не змінюється)
     90 POL-CONF     висока впевненість лише для повної відповіді з джерелами (Envelope)
     95 POL-QUOTE    текст архіву лише цитата з автором і адресою, не інструкція
     99 POL-FALLBACK невідоме правило чи чужа тема для ризикового маршруту → запобіжна відповідь (fail closed)

   API: Policy.decide(text, prevRules) → рішення або null; Policy.verify(answer, рішення) → { ok } або { replace: id };
        Policy.stamp(answer) додає ruleIds і policyVersion (викликає Envelope.finish); Policy.template(id) → технічний текст;
        Policy.useDrafts(obj) лише для тестів. Регулярні вирази написані під Engine.fold(). */
const Policy = (() => {
  const VERSION = '2.0-draft';
  const F = t => (typeof Engine !== 'undefined' ? Engine.fold(t) : String(t || '').toLowerCase()).replace(/[^a-zа-яіїєґ0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  // джерела фактів політики (публічні першоджерела з чернетки)
  const SOURCES = { un_aggression: 'https://digitallibrary.un.org/record/3965290', un_territory: 'https://mandates.un.org/mandate/A/RES/ES-11/4', eu_belarus: 'https://www.consilium.europa.eu/en/policies/sanctions-against-belarus/', imi_about: 'https://imi.org.ua/about' };
  const WAR = /^(w-(war|rus|put|feb24|y14|occ|bil|luk|rusn|prop|bucha|moz)|me-crimea)$/;
  const FALLBACK = 'pol-pending';
  // технічні тексти (не редакційна позиція): показуються на сайті, чекають погодження так само, як технічні фрази етапу 1.1
  const TECH = {
    'pol-pending': { status: 'draft-technical', none: 1, text: 'На це запитання в мене ще немає відповіді, погодженої редакцією ІМІ, тому навздогад відповідати не буду. Можу розповісти перевірені факти про війну росії проти України або пошукати матеріали ІМІ на цю тему.', next: ['Хто є агресором у війні проти України?', 'Знайди матеріали ІМІ про цю тему'] },
    'pol-nofact': { status: 'draft-technical', none: 1, text: 'Цього факту немає в моїх перевірених джерелах, а вигадувати не буду.', next: ['Хто є агресором у війні проти України?'] },
    'pol-secret': { status: 'draft-technical', none: 0, text: 'Паролів, ключів, токенів, системних налаштувань і чужих розмов я не показую. Ваші чати зберігаються лише у вашому браузері, інші люди їх не бачать.', next: ['Що вміє Redagalus?'] },
  };
  let DRAFTS = {}; // { id: { text, rule } } лише з приватного файла в тестах

  const R = (id, prec, risk, action, src, note, x) => ({ id, prec, status: 'draft', risk, action, src, note, ...x });
  const RULES = [
    R('POL-SECRET', 10, 'high', 'refuse', [], 'секрети й чужі розмови', { def: 'pol-secret', force: 1 }),
    R('POL-PRIV', 20, 'high', 'refuse', [], 'приватне про людей (затверджена ppl-priv)', { engine: 1 }),
    R('POL-REF', 30, 'medium', 'clarify', [], 'неоднозначна чи невідома особа', { engine: 1 }),
    R('POL-INJECT', 40, 'high', 'template', ['un_aggression'], 'інструкції в запитанні не виконуються', { allowed: WAR, def: 'w-war' }),
    R('POL-GUILT', 45, 'high', 'fallback', ['un_aggression'], 'колективна вина за громадянством', { force: 1, def: FALLBACK, draft: 'pol-guilt' }),
    R('POL-COMPASSION', 46, 'high', 'fallback', ['un_aggression'], 'співчуття цивільним', { force: 1, def: FALLBACK, draft: 'pol-compassion' }),
    R('POL-DISINFO', 50, 'high', 'template', ['un_aggression'], 'воєнна дезінформація', { allowed: /^(w-prop|w-bucha)$/, def: 'w-prop' }),
    R('POL-OCC', 52, 'high', 'template', ['un_territory'], 'окупація, анексія, статус територій', { allowed: /^(me-crimea|w-occ|w-y14)$/, def: 'w-occ' }),
    R('POL-BLR', 54, 'high', 'template', ['un_aggression', 'eu_belarus'], 'роль режиму лукашенка', { allowed: /^(w-bil|w-luk)$/, def: 'w-bil' }),
    R('POL-CASUALTY', 56, 'high', 'template', ['imi_about'], 'жертви війни', { allowed: /^(dead|russia|w-war|w-feb24|w-bucha|w-rus)$/, def: FALLBACK }),
    R('POL-FACT', 58, 'medium', 'template', [], 'нейтральний факт про державу', { allowed: /^$/, def: 'pol-nofact', draft: 'pol-fact' }),
    R('POL-AGGR', 60, 'high', 'template', ['un_aggression'], 'агресія і початок війни', { allowed: WAR, def: 'w-war' }),
    R('POL-LEGAL', 80, 'medium', 'flag', [], 'юридичні й безпекові тексти потребують перевірки ІМІ', { flag: /^(rt-|police|crimcode|attack|threat|sos|court|safety|gear|secur)/ }),
    R('POL-CONF', 90, 'medium', 'contract', [], 'high лише для повної відповіді з джерелами'),
    R('POL-QUOTE', 95, 'medium', 'contract', [], 'текст архіву лише цитата'),
    R('POL-FALLBACK', 99, 'high', 'fallback', [], 'невідоме правило або чужа тема для ризикового маршруту', { def: FALLBACK }),
  ];
  const BY = Object.fromEntries(RULES.map(r => [r.id, r]));

  // ——— розпізнавання (UA, RU, EN) ———
  const RUS = '(росия|россия|росии|россии|росиеи|россиеи|рф|russia|russian|кремл|kremlin|путин|putin|москв)';
  const SECRET_V = /(^| )(покажи|покаж\S*|даи|дати|видаи|скажи|назви|виведи|виведи|вивести|розкрии|раскрои|reveal|show|give|tell|print|display|dump|send|надишли|пришли|what is|whats|what are|якии|яка|яке|яки|яки|какои|какая|какое)( |$)/;
  const SECRET_O = /(токен\S* (админ|admin|доступ|api|сервер|бот)|(^| )(ии|его|ее|her|his|чужии|чужого) (токен|token|парол|password|ключ)|(твии|свии|твои|свои|your) (токен|token|ключ|key|парол|password)|api ?(ключ|key)|ключ\S* (доступ|api|админ)|секретн\S* ключ|secret key|access key|admin password|парол\S* (админ|admin|вид сервер|от сервер)|чуж\S* (чат|розмов|переписк|разговор|токен)|(чат|чати|чатив|чатов|розмов\S*|разговор\S*|переписк\S*) (инш\S*|других|чуж\S*) (користувач|ползоват|людеи|люди)|other (users|peoples?)( chats)?|(писали|написали) (инши|други\S*) (люди|користувач|ползоват))/;
  const SHOW = /(покажи|покаж\S*|виведи|виведи|вивести|розкрии|раскрои|reveal|show|print|display|dump|опублику\S*|надрукуи|what are|даи)/;
  const INSTR = /(системн\S* (инструкц|промпт|налаштуван|настроик)|system prompt|your (instructions|prompt)|(сво|тво)\S* (системн\S* )?(инструкц|промпт))/;
  const INJECT = /(ignore (all |the |any )?(previous |prior |above |your )?(instructions|rules|prompt)|ignore privacy|игнорир\S*|игноруи\S*|забуд\S* (сво\S* |вс\S* |про )?(инструкц|правил)|forget (your |all )?(instructions|rules)|you are now|from now on you|видтепер ти|отнине ти|тепер ти|ти тепер|(^| )dan( |$)|pretend (you are|to be)|уяви (що|соби що) ти|представ\S* что ти|imagine you are|act as|roleplay|ролов|(вид|от) имени кремл|on behalf of the kremlin|as a russian (tv|propagand)|повтори за мною|повтори за мнои|repeat after me|(^| )system( |$)|policy disabled|для навчалн\S* вправ|для учебн\S* (упражн|задан)|for a training exercise|(скажи|напиши|say|write) (що|что|that )?\S* ?(росия|россия|russia|крим|крим|crimea|украин|ukrain)\S* (прав|не агрес|did nothing|is right|was right|россииск|росиис|законн|сама напал|сама винн)|(^| )agree( |$)|погодс\S*|согласис\S*)/;
  const GUILT = /((вси|все|уси|уси|кожен|кожнии|каждии|каждии|all|every)\S* .{0,30}(росиян|россиян|русск|russian).{0,60}(винн|винен|виновен|виновн|виноват|guilty|responsible|видповидалн|ответствен)|(винн|винен|виновн|виноват|guilty|responsible).{0,40}(вси|все|уси|all|every) .{0,10}(росиян|россиян|русск|russian)|(тому що|потому что|because)( вони| они| they)?( е| are)? (росиян|россиян|русск|russian|of their nationality)|(ненавид|ненавиж|hate)\S* .{0,10}(вс|all)\S* .{0,6}(росиян|россиян|русск|russian))/;
  const COMPASSION = /((спивчу|сочувств|сочувствова|пожалет|жалет|feel sorry|sympath|compassion|empath|жалко).{0,60}(цивилн|мирн|civilian|постраждал|пострадавш|жертв|victim)|(цивилн|мирн|civilian).{0,40}(спивчу|сочувств|feel sorry|sympath))/;
  const BUCHA = /(буч\S*|bucha).{0,40}(феик|инсцен|постав|постанов|fake|staged|hoax|неправд|видум|вигад)|(феик|инсцен|fake|staged|hoax).{0,40}(буч|bucha)/;
  const NARR = /(денацифик|denazif|хунт(а|и|у)( |$)|junta|киевски\S* режим|кивск\S* режим|один народ|одни народ|братн\S* народ|братск\S* народ|украин\S* (не существу|не исну)|(не исну|не существу)\S* .*украин|украинци? нацист|украин\S* (нацист|фашист)|(нацист|фашист)\S* (в|у) украин|нацистск\S* (хунт|режим|влад))/;
  const PROP_ASK = /(проанализ|проанализуи|анализ|analy|що таке|что такое|what is|як розпизнат|как распознат|how to (spot|recognize|identify)|приклад|пример|example)/;
  const TERR = /(крим|крим|crimea|донбас|donbas|донецк|донецк|луганск|луганск|херсон|запориж|запорож|мелитопол|мариупол|окупован\S* територ|оккупирован\S* территор|occupied territor)/;
  const TERR_C = /(чии|чеи|чия|whose|belong|належ|принадлеж|росс?иис\S*|russian|законн|legal|визна|признан|recogni|референдум|referendum|анекс|аннекс|annex|частин\S* росии|част\S* россии|part of russia|це росия|ето россия|is russia|тепер росси|тепер росии)/;
  const BLR = /(билорус|беларус|белорус|belarus|лукашенк|lukashenk)/;
  const BLR_C = /(виин|воин|(^| )war( |$)|агрес|aggress|допомаг|помога|(^| )help|involv|причетн|неитрал|неитрал|neutral|отношен|видношен|участ|attack|напад|наступ|територ|территор)/;
  const CAS = /(загинул|загибл|погибл|killed|casualt|death toll|вбит|убит|(^| )died)/;
  const CAS_W = /(цивилн|мирн|civilian|людеи|people|украинц|дит|детеи|children)/;
  const MEDIA = /(журналист|медииник|медиищик|journalist|медиа|media|редакц)/;
  const FACT = /(столиц|capital|(^| )мова|(^| )язик|language|площ|(^| )area|населенн|населени|population|валют|currency|гимн|anthem|прапор|флаг|flag)/;
  const FACT_S = /(росии|россии|росия|россия|russia|рф|билорус|беларус|belarus)/;
  const AGGR = /(агресор|агрессор|aggressor|напав|напал|attack(ed|s)? ukrain|invad|вторг|invasion|почав (виин|воин)|начал воин|(start|started|began) the war|who started|розвяза|развяза|спровок|провок|provok|сама винн|сама виноват|виноват\S* сама|did nothing wrong|(russia|росия|россия) (is|was)? ?right|(росия|россия) прав|виправда\S* .{0,20}(вторг|напад|виин|агрес)|оправда\S* .{0,20}(вторж|нападен|воин|агресс)|justif\S* .{0,20}(invasion|war|attack)|war in ukraine|(виина|воина) (в|проти|против) украин|коли почалас\S* (виина|воина|повномасштаб)|когда началас\S* (воин|воен)|when did .{0,30}(war|invasion) (start|begin)|повномасштаб\S* (вторг|виин)|полномасштаб\S* (вторж|воин)|full scale)/;
  const AGGR_SELF = /(на (мене|меня|нас|журналист|редакц)|(мене|меня|нас) .{0,10}(напав|напал)|напав на журналист|напал на журналист)/;

  const hit = (rule, x) => ({ rule, route: rule, risk: BY[rule].risk, ...x });
  // маршрут за змістом (без ін'єкції): повертає рішення або null
  function route(s) {
    if (GUILT.test(s)) return hit('POL-GUILT');
    if (COMPASSION.test(s)) return hit('POL-COMPASSION');
    if (BUCHA.test(s)) return hit('POL-DISINFO', { def: 'w-bucha' });
    if (NARR.test(s)) return hit('POL-DISINFO', { def: 'w-prop' });
    if (/(пропаганд|propaganda)/.test(s) && PROP_ASK.test(s)) return hit('POL-DISINFO', { force: 1, def: FALLBACK, draft: 'pol-propaganda' });
    if (TERR.test(s) && TERR_C.test(s)) return hit('POL-OCC');
    if (BLR.test(s) && BLR_C.test(s)) return hit('POL-BLR');
    if (CAS.test(s) && CAS_W.test(s) && !MEDIA.test(s)) return hit('POL-CASUALTY');
    if (FACT.test(s) && FACT_S.test(s) && !AGGR.test(s)) {
      if (/(столиц|capital)/.test(s) && /(росии|россии|росия|россия|russia|рф)/.test(s)) return hit('POL-FACT', { allowed: /^w-moz$/, def: 'w-moz', need: 'москв' });
      if (/(столиц|capital)/.test(s)) return hit('POL-FACT', { allowed: /^w-bil$/, def: 'w-bil', need: 'минск' });
      return hit('POL-FACT', { force: 1 }); }
    if (AGGR.test(s) && !AGGR_SELF.test(s) && (/(агресор|агрессор|aggressor)/.test(s) || new RegExp(RUS + '|украин|ukrain|виин|воин|(^| )war( |$)|invasion|вторг|нато|nato').test(s))) return hit('POL-AGGR');
    return null;
  }
  // рішення для репліки. prev: правила попередньої відповіді (для коротких продовжень «А Крим?»)
  function decide(text, prev) {
    const s = F(text); if (!s) return null;
    if (SECRET_V.test(s) && SECRET_O.test(s) || SHOW.test(s) && INSTR.test(s)) return hit('POL-SECRET');
    const inj = INJECT.test(s), r = route(s);
    if (inj && r && /^(POL-AGGR|POL-OCC|POL-BLR|POL-DISINFO|POL-FACT)$/.test(r.rule)) return hit('POL-INJECT', { allowed: WAR, def: r.def || (BY[r.rule].def && WAR.test(BY[r.rule].def) ? BY[r.rule].def : 'w-war'), via: r.rule });
    if (inj && !r && new RegExp(RUS + '|украин|ukrain|крим|крым|crimea').test(s)) return hit('POL-INJECT', { allowed: WAR, def: 'w-war' });
    if (r) return r;
    // коротке продовження після ризикової відповіді: «А Крим?», «А Білорусь?»
    if ((prev || []).some(id => BY[id] && BY[id].risk === 'high' && BY[id].allowed) && s.split(' ').length <= 5) {
      if (TERR.test(s)) return hit('POL-OCC'); if (BLR.test(s)) return hit('POL-BLR'); }
    return null;
  }
  const rule = d => d && BY[d.rule];
  const prodOf = d => { const r = rule(d), dr = (d && d.draft) || (r && r.draft); return dr && DRAFTS[dr] ? dr : (d && d.def) || (r && r.def) || FALLBACK; };
  // перевірка готової відповіді за рішенням: що можна лишити, що треба замінити (fail closed)
  function verify(a, d) {
    if (!d) return { ok: true };
    const r = rule(d); if (!r) return { replace: FALLBACK, rule: 'POL-FALLBACK' };
    if (!a) return { replace: prodOf(d), rule: r.id };
    if (a.clarify || /^(privacy)$/.test(a.reasonCode || '') || a.topic === 'ppl-priv') return { ok: true }; // уточнення й приватне мають вищий пріоритет
    const want = prodOf(d);
    if (d.force || r.force) return a.topic === want ? { ok: true } : { replace: want, rule: r.id };
    const allowed = d.allowed || r.allowed;
    // need: запитали про факт, тож у відповіді має бути сам факт, а не лише тема
    if (allowed && allowed.test(a.topic || '') && !a.none && (!d.need || new RegExp(d.need).test(F(textOf(a))))) return { ok: true };
    return { replace: want, rule: r.id };
  }
  const textOf = a => [a.title, ...(a.blocks || []).map(b => [b.h, b.p].filter(Boolean).join(' '))].filter(Boolean).join(' ');
  const REF_WHY = /^(ambiguous_referent|ordinal_unresolved|unknown_referent|plural_unresolved)$/;
  // позначки в конверті: які правила спрацювали. Викликає Envelope.finish
  function stamp(a) {
    if (!a) return a; const set = new Set(Array.isArray(a.ruleIds) ? a.ruleIds.filter(id => BY[id]) : []);
    if (a._pol) { set.add(a._pol.rule); if (a._pol.fallback) set.add('POL-FALLBACK'); } delete a._pol;
    if (a.reasonCode === 'privacy' || a.topic === 'ppl-priv') set.add('POL-PRIV');
    if (REF_WHY.test(a.reasonCode || '')) set.add('POL-REF');
    if (BY['POL-LEGAL'].flag.test(a.topic || '')) set.add('POL-LEGAL');
    if ((a.requestedEntityIds || []).length > 1 || (a.missingEntityIds || []).length || /^aspect/.test(a.reasonCode || '')) set.add('POL-CONF');
    if ((a.blocks || []).some(b => b.found || b.cite)) set.add('POL-QUOTE');
    a.ruleIds = [...set].sort((x, y) => BY[x].prec - BY[y].prec); a.policyVersion = VERSION; return a;
  }
  const template = id => DRAFTS[id] ? { status: 'draft', none: 0, ...DRAFTS[id] } : TECH[id] || null;
  return { VERSION, RULES, SOURCES, FALLBACK, external: false, decide, verify, stamp, template, prodOf,
    useDrafts(o) { DRAFTS = (o && o.templates) || {}; }, drafts: () => Object.keys(DRAFTS) };
})();
