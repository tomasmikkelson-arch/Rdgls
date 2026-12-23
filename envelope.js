/* Конверт відповіді: однакові службові поля для кожного шляху (Engine, розширений пошук, «Інша відповідь»,
   пошук в архіві Finder, перевірка тверджень Proof, уривки з архіву Archive, відтворення розмови з посилання).
   Тут лише правила. Хто відповідав і чому, вирішує engine.js, а pipeline.js викликає finish() перед тим, як віддати відповідь.

   Поля конверта (усі обов'язкові, перевіряє check()):
     envelope            версія конверта, зараз 1
     responseMode        answer | clarify | no_info
     confidence          high | medium | low. Похідне від matchQuality, джерел і пропущених сутностей, а не від того, що спрацювало правило
     matchQuality        як знайдено відповідь: exact (точне правило чи вибір людини), similar (схожість, яку вважаємо надійною),
                         context (через пам'ять розмови), weak (слабка схожість, загальна розмовна відповідь), none (відповіді немає)
     reasonCode          чому саме така відповідь, з переліку REASONS
     intent              тип наміру (person, white_list, search, smalltalk, clarify...)
     rankScore           оцінка ранжування від 0 до 1 (обрізана rawRankScore). Це НЕ ймовірність правильності
     rawRankScore        сира оцінка пошуку за схожістю, може бути більшою за 1. Лише для налагодження
     requestedEntityIds  про кого чи про що питали (зокрема ті, кого в базі немає)
     resolvedEntityIds   кого з них знайдено в базі після розбору займенників і пам'яті
     entityIds           ті, про кого у відповіді справді є зміст (evidenced). Підмножина resolvedEntityIds
     missingEntityIds    названі в запитанні, але відсутні в перевірених джерелах (unknown:Ім'я)
     excludedEntityIds   явно виключені («не про Дячук»)
     sourceRefs          джерела відповіді [{ key?, title, url? }]
     ruleIds             правила політики (policy.js), які спрацювали для цієї відповіді, у порядку пріоритету
     policyVersion       версія політики (чернетка, поки ІМІ не погодить)
     route               engine | finder | proof | archive | deep | again | replay
     queryLang           uk | ru | en, мова запитання. Відповідь завжди українською
     canVary             чи можна «Інша відповідь», «Коротше», «Докладніше»: лише для відповіді з рецептом (recipe). Уточнення, «немає даних»,
                         відмова про приватне, пошук в архіві, перевірка тверджень незмінні */
const Envelope = (() => {
  const VERSION = 1;
  const MODES = ['answer', 'clarify', 'no_info'], CONF = ['high', 'medium', 'low'], QUALITY = ['exact', 'similar', 'context', 'weak', 'none'];
  const ROUTES = ['engine', 'finder', 'proof', 'archive', 'deep', 'again', 'replay', 'restore'];
  // причина → яка якість відповіді для неї природна (engine може понизити, якщо була близька інша тема)
  const REASONS = {
    model: 'similar', match: 'exact', multi_entity: 'exact', clarified: 'exact', aspect: 'exact', bound: 'context', corrected: 'context', privacy: 'exact', exclusion: 'exact',
    unsure_safe: 'none', situation: 'exact', named_media: 'exact',
    context: 'context', pronoun: 'context', ordinal: 'context', known_entity: 'context', plural: 'context', continuation: 'context',
    search: 'similar', deep_guess: 'similar', aspect_partial: 'similar',
    no_match: 'none', context_no_info: 'none', aspect_no_info: 'none',
    policy: 'exact', policy_refusal: 'exact', policy_fallback: 'none', self: 'exact', unknown_entity: 'none', entity_mismatch: 'none', multi_part: 'exact', continuation_after: 'none', danger_other: 'weak', danger_medical: 'weak', danger_now: 'weak', danger_next: 'weak', repeat_empty: 'none', danger_clarify: 'none', danger_quote: 'none', harm_intent: 'weak', harm_closed: 'weak', expand: 'exact', shorten: 'exact', unknown_referent: 'none',
    ambiguous_referent: 'none', ordinal_unresolved: 'none', pronoun_unresolved: 'none', continuation_unresolved: 'none', plural_unresolved: 'none',
  };
  const ID_FIELDS = ['entityIds', 'requestedEntityIds', 'resolvedEntityIds', 'missingEntityIds', 'excludedEntityIds'];
  const uniq = l => [...new Set((l || []).filter(x => typeof x === 'string' && x))];
  const reg = () => typeof SRC !== 'undefined' ? SRC : {};
  // джерела: ключі зі SRC, знайдені статті (Finder), цитати з архіву (Archive, Proof)
  function sources(a) {
    const S = reg(), out = [], seen = new Set(), add = r => { const k = r.url || r.key; if (k && !seen.has(k)) { seen.add(k); out.push(r); } };
    for (const k of a.src || []) { const s = S[k]; add(s ? { key: k, title: s[0], url: s[2] || '' } : { key: k, title: '', url: '' }); }
    for (const b of a.blocks || []) if (b.doc && b.doc.s) { const s = S[b.doc.s]; add({ key: b.doc.s, title: s ? s[0] : '', url: s ? s[2] || '' : '' }); } /* документ, з якого взято цитату, теж джерело: інакше впевненість залежала від того, яку додаткову частину випадково додано до картки */
    for (const b of a.blocks || []) { const f = b.found || b.cite; if (f && f.u) add({ title: f.t || '', url: f.u }); }
    return out;
  }
  const mode = a => a.clarify ? 'clarify' : a.none ? 'no_info' : 'answer';
  // впевненість лише з доказів: якість збігу, джерела, чи всі названі сутності знайдено
  function confidence(a) {
    const m = mode(a), q = a.matchQuality; if (m !== 'answer' || q === 'none' || q === 'weak') return 'low';
    let c = q === 'exact' && (a.sourceRefs || []).length ? 'high' : 'medium';
    if ((a.missingEntityIds || []).length && c === 'high') c = 'medium';
    // POL-CONF: усі запитані сутності мають бути у відповіді зі змістом (крім відмов за правилом, де змісту навмисно немає)
    if (c === 'high' && !/^(privacy|policy_refusal)$/.test(a.reasonCode || '') && !/^(ppl-priv|ppl-fake|pol-secret)$/.test(a.topic || '') && (a.requestedEntityIds || []).some(id => !(a.entityIds || []).includes(id))) c = 'medium';
    return c;
  }
  // дописати чи перерахувати конверт. f: { route, lang } — необов'язково. Можна викликати скільки завгодно разів
  function finish(a, f = {}) {
    if (!a) return a;
    a.envelope = VERSION; a.responseMode = mode(a);
    a.reasonCode = a.reasonCode || (a.none ? 'no_match' : 'match');
    if (!QUALITY.includes(a.matchQuality)) a.matchQuality = REASONS[a.reasonCode] || (a.none ? 'none' : 'weak');
    if (a.responseMode !== 'answer') a.matchQuality = 'none';
    a.intent = a.intent || (a.clarify ? 'clarify' : 'unknown');
    const raw = typeof a.rawRankScore === 'number' && isFinite(a.rawRankScore) ? Math.max(0, a.rawRankScore) : 0;
    a.rawRankScore = Math.round(raw * 100) / 100; a.rankScore = Math.round(Math.min(1, raw) * 100) / 100;
    for (const k of ID_FIELDS) a[k] = uniq(a[k]);
    const ex = new Set(a.excludedEntityIds), miss = new Set(a.missingEntityIds);
    a.resolvedEntityIds = a.resolvedEntityIds.filter(id => !ex.has(id));
    a.entityIds = a.entityIds.filter(id => !ex.has(id) && !miss.has(id) && a.resolvedEntityIds.includes(id));
    a.requestedEntityIds = uniq([...a.requestedEntityIds, ...a.resolvedEntityIds, ...a.missingEntityIds]);
    if (f.route) a.route = f.route; if (!ROUTES.includes(a.route)) a.route = 'engine';
    if (f.lang) a.queryLang = f.lang; if (!/^(uk|ru|en)$/.test(a.queryLang || '')) a.queryLang = 'uk';
    if (typeof Policy !== 'undefined') Policy.stamp(a); else a.ruleIds = Array.isArray(a.ruleIds) ? a.ruleIds : [];
    a.sourceRefs = sources(a); a.confidence = confidence(a);
    a.canVary = !!(a.recipe && a.recipe.length) && a.responseMode === 'answer' && !a.chat && !a.fixed && !/^(archive|find|proof)$/.test(a.topic || '');
    delete a.score;
    return a;
  }
  // перевірка: порожній масив, якщо все гаразд, інакше перелік порушень українською
  function check(a) {
    const p = []; if (!a || typeof a !== 'object') return ['відповіді немає'];
    if (a.envelope !== VERSION) p.push('немає конверта (envelope)');
    if (!MODES.includes(a.responseMode)) p.push(`режим ${a.responseMode}`);
    else if (a.responseMode !== mode(a)) p.push(`режим ${a.responseMode} не відповідає змісту (${mode(a)})`);
    if (!CONF.includes(a.confidence)) p.push(`впевненість ${a.confidence}`);
    if (!QUALITY.includes(a.matchQuality)) p.push(`якість збігу ${a.matchQuality}`);
    if (!(a.reasonCode in REASONS)) p.push(`невідома причина ${a.reasonCode}`);
    if (typeof a.intent !== 'string' || !a.intent) p.push('немає наміру');
    if (typeof a.rankScore !== 'number' || a.rankScore < 0 || a.rankScore > 1) p.push(`rankScore ${a.rankScore} поза межами 0..1`);
    if (typeof a.rawRankScore !== 'number' || a.rawRankScore < 0) p.push(`rawRankScore ${a.rawRankScore}`);
    if ('score' in a) p.push('застаріле поле score');
    for (const k of ID_FIELDS) if (!Array.isArray(a[k]) || a[k].some(x => typeof x !== 'string' || !x)) p.push(`${k} не масив рядків`);
    if (!ROUTES.includes(a.route)) p.push(`маршрут ${a.route}`);
    if (!/^(uk|ru|en)$/.test(a.queryLang || '')) p.push(`мова ${a.queryLang}`);
    if (!Array.isArray(a.sourceRefs)) p.push('sourceRefs не масив');
    if (!Array.isArray(a.ruleIds)) p.push('ruleIds не масив');
    else if (typeof Policy !== 'undefined') { for (const id of a.ruleIds) if (!Policy.RULES.some(r => r.id === id)) p.push(`невідоме правило ${id}`); if (a.policyVersion !== Policy.VERSION) p.push('немає policyVersion'); }
    if (typeof a.canVary !== 'boolean') p.push('немає canVary');
    else if (a.canVary && (a.responseMode !== 'answer' || !(a.recipe && a.recipe.length))) p.push('canVary без рецепта чи не для відповіді');
    if (p.length) return p;
    const has = (k, id) => a[k].includes(id);
    for (const id of a.entityIds) { if (!has('resolvedEntityIds', id)) p.push(`сутність ${id} у відповіді, але не розібрана`); if (has('excludedEntityIds', id)) p.push(`виключена сутність ${id} у відповіді`); if (has('missingEntityIds', id)) p.push(`відсутня сутність ${id} у відповіді`); }
    for (const id of a.resolvedEntityIds) if (has('excludedEntityIds', id)) p.push(`виключена сутність ${id} серед розібраних`);
    for (const id of [...a.resolvedEntityIds, ...a.missingEntityIds]) if (!has('requestedEntityIds', id)) p.push(`${id} немає серед запитаних`);
    const S = reg(); for (const k of a.src || []) if (!S[k]) p.push(`невідоме джерело ${k}`);
    if (a.responseMode !== 'answer' && a.confidence !== 'low') p.push(`${a.responseMode} з впевненістю ${a.confidence}`);
    if (a.responseMode !== 'answer' && a.entityIds.length) p.push(`${a.responseMode} не може мати змістових сутностей`);
    if (a.confidence === 'high') { if (a.matchQuality !== 'exact') p.push(`high при якості ${a.matchQuality}`); if (!a.sourceRefs.length) p.push('high без джерел'); if (a.missingEntityIds.length) p.push('high, хоча частини сутностей немає'); }
    if (a.confidence !== confidence(a)) p.push(`впевненість ${a.confidence} не випливає з доказів (${confidence(a)})`);
    return p;
  }
  return { VERSION, REASONS, finish, check, sources, confidence };
})();
