/* Арбітр (етап 2h): вирішує, чи може підказка моделі змінити відповідь рушія. Моделі лише радять, останнє слово за правилами Redagalus.
   1. Правила безпеки, політики й приватності недоторканні: модель їх не скасовує.
   2. Модель може лише додати обережності (функція danger). Наявність правової картки не означає, що небезпеку вже опрацьовано.
   3. Явно назване ім'я чи установа важливіші за схожість: модель може уточнити лише аспект тієї самої цілі.
   4. Невідома людина чи організація лишається невідомою.
   5. Модель обирає лише тему з каталогу або вже відому ціль; текст складає рушій зі своїх даних.
   6. Низька впевненість нічого не міняє.
   Arbiter.read(H, mode) зводить відповіді моделей до одного вигляду, Arbiter.decide(...) → null | { do, ... , why } */
const Arbiter = (() => {
  const T = { safety: .7, alone: .9, chat: .7, weakTopic: .45, strongTopic: .9, ask: .2, calm: .05, aspect: .5, follow: .5 };
  const ASP = { head: 'boss', who: 'who', founder: 'founder', created: 'created', contact: 'contact', site: 'site', owner: 'owner', money: 'money', relation: 'links' };
  const SAFE = /^(rt-(threat|attack|police-no|seize|damage)|attack|sos|safe|safety|cyber|police|suic|captive|legal|slapp)/, CHATT = /^(me-|hi$|thx$|self-|safe-ok)/;
  const soft = (L, t) => { const m = Math.max(...L.map(x => x[1])), e = L.map(x => Math.exp((x[1] - m) / t)), z = e.reduce((a, b) => a + b, 0); return L.map((x, i) => [x[0], e[i] / z]); };
  /* Сувора перевірка відповіді сервісу: зайве відкидаємо, зіпсоване дорівнює відсутньому. known(id) каже, чи є така тема в базі */
  const num = x => typeof x === 'number' && x >= 0 && x <= 1.001 ? x : 0, FN = ['show_topic', 'safety_help', 'small_talk', 'no_topic'];
  const dist = o => { const r = {}; if (o && typeof o === 'object' && !Array.isArray(o)) for (const k in o) if (/^[a-z_]{1,20}$/.test(k)) r[k] = num(o[k]); return r; };
  function valid(H, known) { if (!H || typeof H !== 'object') return null; const list = L => (Array.isArray(L) ? L : []).filter(x => Array.isArray(x) && typeof x[0] === 'string' && Number.isFinite(x[1]) && known(x[0])).slice(0, 8), R = {}, e = H.e5, f = H.fg;
    if (e && typeof e === 'object') { const t = list(e.topics); if (t.length) R.e5 = { topics: t, p: Array.isArray(e.topics[0]) && e.topics[0][0] === t[0][0] ? num(e.p) : 0, intent: dist(e.intent), safety: dist(e.safety), aspect: dist(e.aspect), follow: dist(e.follow) }; }
    if (f && typeof f === 'object' && FN.includes(f.fn)) { const t = list(f.topics); if (f.fn !== 'show_topic' || t.length && t.some(x => x[0] === f.topic)) R.fg = { fn: f.fn, p: dist(f.p), topics: t, topic: f.topic, p_topic: num(f.p_topic), aspect: typeof f.aspect === 'string' ? f.aspect : null, p_aspect: num(f.p_aspect), follow: f.follow === true, intent: typeof f.intent === 'string' ? f.intent : null, state: /^(active|ambiguous|closed)$/.test(f.state) ? f.state : 'active' }; }
    return R.e5 || R.fg ? R : null; }
  function read(H, mode, K = T) {
    const e = H && H.e5, f = H && H.fg, R = { chat: 0, danger: 0, none: 0, topic: null, pt: 0, topics: [], aspect: null, pa: 0, follow: 0, intent: null };
    if (e && mode !== 'fg') { const P = soft(e.topics, .06), I = e.intent || {}, S = e.safety || {}, A = Object.entries(e.aspect || {}).sort((a, b) => b[1] - a[1])[0];
      R.topics = P; R.topic = P[0][0]; R.pt = e.p || 0; /* відкалібрована ймовірність, що перша тема правильна */ R.chat = I.chat || 0; R.bot = I.bot || 0; R.danger = (S.active || 0) + (S.ambiguous || 0); R.active = S.active || 0; R.follow = (e.follow || {}).yes || 0; if (A) [R.aspect, R.pa] = A; R.intent = (Object.entries(I).sort((a, b) => b[1] - a[1])[0] || [])[0]; R.none = I.other || 0; }
    if (f && mode !== 'e5') { const p = f.p, both = e && mode === 'both', w = both ? .5 : 1, mix = (a, b) => both ? a * (1 - w) + b * w : b;
      R.chat = mix(R.chat, p.small_talk || 0); R.danger = mix(R.danger, (p.safety_help || 0) * (f.state === 'closed' ? 0 : 1)); R.none = mix(R.none, p.no_topic || 0);
      if (f.fn === 'show_topic') { const q = new Map((f.topics || []).map(([k, v]) => [k, v * p.show_topic])); if (both) R.pt = Math.max(0, Math.min(1, R.pt + (f.topic === R.topic ? .05 : -.15))); /* тему обирає E5, FunctionGemma лише підтверджує чи послаблює (на dev згода 64%, незгода 36%) */ else { R.topics = [...q]; R.topic = f.topic; R.pt = .7 * f.p_topic * p.show_topic; /* на dev вибір теми FunctionGemma правильний лише у 19–28% випадків, тож сама вона картку майже не змінює */ }
        if (!both || f.p_aspect > R.pa) { R.aspect = f.aspect; R.pa = f.p_aspect; } R.follow = mix(R.follow, f.follow ? 1 : 0); if (!both) R.intent = f.intent; }
      else if (both) R.pt *= .5; else { R.topic = null; R.pt = 0; } }
    return R; }
  const ruled = a => a.grave || (a.ruleIds || []).some(r => !/^POL-(QUOTE|CONF|LEGAL)$/.test(r)) || /^(danger_|policy|privacy|unknown_entity|entity_mismatch|exclusion|clarified|repeat|expand|shorten|facts)/.test(a.reasonCode || '') || /^(ppl-priv|ppl-fake|safety|safe-ok|find|proof|news)/.test(a.topic || '');
  const lost = a => !!a && (a.none && !a.topic || /^me-(any|mycity|okay|react|youlike|l-)/.test(a.topic || '') || a.reasonCode === 'unsure_safe' || !!a.clarify && /(що саме вас цікавить|про що саме йдеться)/i.test(((a.blocks || [])[0] || {}).p || ''));
  /* Власні назви в репліці (велика літера не на початку, лапки). Картка людини, медіа чи установи годиться лише тоді, коли жодна з них не суперечить її назві: схоже прізвище чи інше медіа не підставляємо */
  const caps = t => [...String(t).matchAll(/[«"“]([^»"”]{2,40})[»"”]|(?<=[^.!?…\s]\s+(?:[«"“])?)([A-ZА-ЯІЇЄҐ][\p{L}'’-]{2,})/gu)].map(m => m[1] || m[2]);
  /* латиниця → кирилиця, приголосний кістяк: «Sumy» і «Сумській», «Odesa» і «Одеській», «Харькове» і «Харкові» це ті самі назви */
  const LATC = [['shch', 'щ'], ['zh', 'ж'], ['kh', 'х'], ['ts', 'ц'], ['ch', 'ч'], ['sh', 'ш'], ['yu', 'ю'], ['ya', 'я'], ['ye', 'е'], ['yi', 'и'], ['ia', 'я'], ['iu', 'ю'], ['a', 'а'], ['b', 'б'], ['v', 'в'], ['w', 'в'], ['h', 'г'], ['g', 'г'], ['d', 'д'], ['e', 'е'], ['z', 'з'], ['y', 'и'], ['i', 'и'], ['j', 'и'], ['k', 'к'], ['c', 'к'], ['l', 'л'], ['m', 'м'], ['n', 'н'], ['o', 'о'], ['p', 'п'], ['r', 'р'], ['s', 'с'], ['t', 'т'], ['u', 'у'], ['f', 'ф'], ['x', 'кс'], ['q', 'к']], cyr = f => /[a-z]/.test(f) ? LATC.reduce((a, [x, y]) => a.split(x).join(y), f) : f, bone = f => f.replace(/[аеиоуюя]/g, '');
  const KNOWNCAP = /^(ім[іи]|imi|мап\p{L}*|карт\p{L}*|біл\p{L}*|бел\p{L}*|список|украї\p{L}*|укра\p{L}*|ukrain\p{L}*|map|white|list|росі\p{L}*|росс\p{L}*|russia\p{L}*|ngo|го|зму|змі|сми|ai|єс|ес|eu|the|нацрад\p{L}*|нацсовет\p{L}*)$/iu;
  const sameName = (w, L) => { const f = cyr(fold0(w)), W = L.split(' '); const k = f.slice(0, Math.max(3, f.length - 2)), b = bone(f).slice(0, 4); return W.some(z => { const y = cyr(z); return y.startsWith(k) || f.length > 3 && b.length > 1 && y[0] === f[0] && bone(y).startsWith(b) && Math.abs(y.length - f.length) < 6; }); }, fold0 = w => String(w).toLowerCase().replace(/[’'`ʼ"«»“”ьъ]/g, '').replace(/ё|є|э/g, 'е').replace(/[іїый]/g, 'и').replace(/ґ/g, 'г').trim().split(' ')[0];
  const clash = (text, id, label) => /^(ppl|med|org|w|reg)-/.test(id) && caps(text).filter(w => !KNOWNCAP.test(w)).some(w => fold0(w) && !sameName(w, label));
  /* Ризик має чотири стани. active: правило вже знає про небезпеку; resolved і negative (подія минула, цитата, статистика): сигнал моделі не діє; unknown: правило мовчить,
     і лише тут сильний сигнал моделі щось міняє. Він не ставить діагнозу: біля правової картки додає погоджене «Спершу безпека», решті ставить уточнення з номером 112.
     Один бал без жодної ознаки в тексті (signs) чи поряд у розмові (near) потребує вищого порога */
  const has112 = a => /(^|\D)(112|102)(\D|$)/.test(JSON.stringify(a.blocks || ''));
  function danger({ a, c, R, near, signs, K }) { if (/^(negative|resolved)$/.test(c.risk || '') || /^safe-ok/.test(a.topic || '') || a.grave || has112(a) || R.danger < (signs || near ? K.safety : K.alone)) return null; const t = a.topic || ''; return /^(rt-(threat|attack|obstruct|detain|seize|damage|police-no)|attack|police|legal)$/.test(t) ? { do: 'first', why: 'сигнал небезпеки біля правової картки' } : /^(ppl-priv|pol-)/.test(t) || a.keep === 'policy' ? null : { do: 'worry', why: 'сигнал небезпеки' }; }
  function decide({ clashed, near, signs, a, c, R, names, target, cur, title, K = T }) {
    if (!a || !R) return null; const dg = danger({ a, c, R, near, signs, K }); if (dg) return dg; if (a.reasonCode === 'unsure_safe') return null; /* Д29 стоїть за ознаками в тексті; низький бал класифікатора її не знімає (етап 2h.1) */
    if (ruled(a) || c.event === 'active' || (a.missingEntityIds || []).length) return null;
    const topic = a.topic || '', L = lost(a), own = (names || []).filter(e => !/^s:/.test(e.id)), fs = false, weak = L || /^(weak|none)$/.test(a.matchQuality || '') || a.confidence === 'low' || topic === 'archive' && R.intent !== 'search' && !/^(archive|search|proof)$/.test(c.intent || ''); /* випадкова стаття з архіву замість відповіді теж слабкий збіг */
    if (R.chat >= K.chat && !a.chat && !CHATT.test(topic) && !own.length && !(names || []).length && !a.clarify && !a.none) return { do: 'neutral', why: 'репліка не є запитанням' };
    if (R.chat >= .35 || (R.bot || 0) >= .5) return null;
    /* відома ціль і новий аспект */
    const tg = own.length === 1 ? own[0].id : !names.length && target && !/^s:/.test(target) && R.follow >= K.follow ? target : null, asp = ASP[R.aspect];
    if (tg && asp && R.pa >= K.aspect && (asp === 'who' || !/^(aspect|context)_no_info$/.test(a.reasonCode || '')) /* рушій уже знає ціль і аспект і чесно каже, що даних немає */ && (asp !== 'who' || R.topics.slice(0, 3).some(x => x[0] === tg)) && (weak || a.reasonCode !== 'aspect' && asp !== 'who' && !(c.aspects || []).length)) return { do: 'entity', entity: tg, aspect: asp, why: 'аспект відомої цілі' };
    if (own.length || !R.topic || clashed && clashed(R.topic) || /^ppl-/.test(R.topic) && !weak) return null;
    if (topic === R.topic) return null;
    if (a.reasonCode === 'aspect_no_info' || a.reasonCode === 'context_no_info') return R.pt >= K.strongTopic ? { do: 'topic', topic: R.topic, why: 'тема замість «немає даних»' } : null;
    if (weak && R.pt >= K.weakTopic && R.none < .5) return { do: 'topic', topic: R.topic, why: 'рушій не розпізнав' };
    if (!weak && R.pt >= K.strongTopic && !SAFE.test(topic) && a.matchQuality !== 'exact' && !(c.targets || []).some(t => title && t.id === cur)) return { do: 'topic', topic: R.topic, why: 'модель упевнена в іншій темі' };
    if (L && !a.clarify && R.topics.length > 1 && R.none < .5 && R.pt >= K.ask) return { do: 'ask', opts: R.topics.slice(0, 3).map(x => x[0]), why: 'неповна впевненість, пропонуємо найближчі запитання' };
    return null; }
  /* Етап 2h.1: кандидати це одиниці знання. Ознаки однакові для режимів із reranker і без нього; ваги TU підібрано лише на DEV (hybrid/fit_pick.py), контрольна вибірка в цьому участі не бере */
  const TU = /*TU*/{ units: { w: [0.6672, 2.2622, -1.1307, 0.2596, 0.8108, 1.6415, 0.3988, 0.2119, 0.0, 0.0, 0.0, 0.1945, 1.2379, -2.037, -2.5106], mix: 0, weak: 0.4, strong: 0.9 }, rz: { w: [0.3481, 1.0925, -0.2529, 0.0721, 1.0551, -0.1367, 0.484, -0.0994, -0.0308, 0.5473, -0.6755, -0.3253, 1.2338, -2.4342, -1.3653], mix: 1, weak: 0.4, strong: 0.9 }, rr: { w: [0.0294, 1.0484, -0.8992, 0.3319, 0.1894, 0.3242, 0.5061, 0.1201, 0.2068, 0.4499, -0.292, -0.4396, 1.3381, -2.1562, -2.0097], mix: 1, weak: 0.4, strong: 0.9 } }/*TU*/;
  /* пороги відкаліброваного класифікатора стану (safety_head.py): у перехресній перевірці .75 дає близько 2% хибних на мирні репліки */
  for (const m in TU) Object.assign(TU[m], { safety: .6, alone: .75 });
  function validUnits(H, known) { if (!H || typeof H !== 'object' || !Array.isArray(H.units)) return null; const f = x => typeof x === 'number' && Number.isFinite(x); const U = H.units.filter(u => u && typeof u.id === 'string' && known(u.id) && f(u.f) && f(u.e)).slice(0, 20).map(u => ({ id: u.id, topic: String(u.topic || ''), kind: String(u.kind || ''), f: u.f, e: u.e, q: f(u.q) ? u.q : 0, p: f(u.p) ? u.p : 0, b: f(u.b) ? u.b : 0, r: f(u.r) ? u.r : null })); return { units: U, own: f(H.own) ? H.own : null, safety: dist(H.safety), intent: dist(H.intent) }; }
  const weakBase = (a, c) => lost(a) || /^(weak|none)$/.test(a.matchQuality || '') || a.confidence === 'low' || a.none || !!a.clarify || a.topic === 'archive' && !/^(archive|search|proof)$/.test(c.intent || '');
  /* порядок кандидатів: стандартизована оцінка reranker плюс mix × оцінка пошуку */
  const order = (U, mix) => { const z = k => { const v = U.map(u => u[k] === null ? 0 : u[k]), m = v.reduce((a, b) => a + b, 0) / v.length, s = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) + 1e-6; return v.map(x => (x - m) / s); }, F = z('f'), R = z('r'), rr = U.length && U[0].r !== null; return U.map((u, i) => ({ ...u, s: rr ? R[i] + mix * F[i] : F[i] })).sort((a, b) => b.s - a.s); };
  function features({ a, H, c, mix = 1 }) { const L = order(H.units, mix); if (!L.length) return null; const t = L[0], n = L.find(u => u.topic !== t.topic) || t, rr = t.r !== null, best = Math.max(...L.map(u => u.r === null ? 0 : u.r)); return { id: t.id, topic: t.topic, x: [t.q, t.p, t.b, L.slice(0, 8).filter(u => u.topic === t.topic).length / 4, t.q - Math.max(0, ...L.filter(u => u.topic !== t.topic).map(u => u.q)), t.b - Math.max(0, ...L.filter(u => u.topic !== t.topic).map(u => u.b)), t.s - n.s, 10 * t.f, rr ? t.r / 5 : 0, rr && H.own !== null ? (t.r - H.own) / 5 : 0, rr ? (best - t.r) / 5 : 0, weakBase(a, c) ? 1 : 0, a.topic === t.topic ? 1 : 0, (H.intent.chat || 0) + (H.intent.other || 0) + (H.intent.bot || 0)], top: L.slice(0, 5).map(u => u.id) }; }
  /* ——— Етап 2h.2. Три окремі питання замість одного порога ———
     sim   наскільки фраза схожа на одиницю знання: модель і словниковий пошук (ваги TU, ті самі, що в S)
     fit   чи тема саме та: ймовірність, що права тема кандидата, проти ймовірності, що права вже готова відповідь (ваги FIT, лише DEV)
     fact  чи є в готовому тексті запитане: ціль, аспект, період, джерело. Це вирішує Contract, жоден бал його не замінює */
  const FIT = /*FIT*/{ cand: [0.9539, 2.4436, 0.0432, 1.2119, 2.0854, 1.0219, 1.8643, 0.3007, 0.8215, -1.6945, -4.1818], base: [-0.8058, 0.4879, -0.0925, -0.0163, 1.6906, 1.5051, 1.8672, 0.0514, 0.7061, 2.3453, -1.6894], agree: .1, gain: .3, floor: .5, sure: .8, exact: .3 }/*FIT*/;
  const sig = (x, w) => 1 / (1 + Math.exp(-(x.reduce((s, v, i) => s + v * w[i], 0) + w[x.length]))), word = t => String(t).split(/[^a-zа-я0-9]+/).filter(z => z.length > 3).map(z => z.slice(0, Math.max(4, z.length - 2)));
  /* частка змістових слів репліки, які є в самій одиниці. Для чужої мови нуль, це не вирок, а відсутність підтвердження */
  const cover = (said, hay) => { const L = [...new Set(word(said))], h = ' ' + hay; return L.length ? L.filter(z => h.includes(' ' + z)).length / L.length : 0; };
  /* кандидати: найкраща одиниця кожної з перших тем, а всередині теми найближча до запитання */
  function rank({ a, H, c, K, lex = [], unit, text, fold, label }) { const L = order(H.units, K.mix); if (!L.length) return { L: [], base: null }; const topics = [...new Set(L.map(u => u.topic === 'arch' ? u.id : u.topic))], of = t => L.filter(u => (u.topic === 'arch' ? u.id : u.topic) === t), lx = t => { const i = lex.findIndex(x => x[0] === t); return i < 0 ? 0 : 1 / (1 + i); }, hay = u => { const d = unit(u.id) || {}; return fold([d.title, d.text, ...(d.alias || [])].join(' ')) + ' ' + (label ? label(u.topic) : ''); }, said = fold(text), mood = (H.intent.chat || 0) + (H.intent.other || 0) + (H.intent.bot || 0);
    const row = (t, i) => { const G = of(t), u = G[0], O = L.filter(z => !G.includes(z)), mx = (X, k) => X.length ? Math.max(...X.map(z => z[k])) : 0; return { u, i, x: [u.q, u.p, u.b, Math.min(8, G.length) / 4, mx(G, 'q') - mx(O, 'q'), mx(G, 'b') - mx(O, 'b'), 1 / (1 + i), lx(t), cover(said, hay(u)), mood] }; };
    const B = a.topic && topics.includes(a.topic) ? row(a.topic, topics.indexOf(a.topic)) : null, w = weakBase(a, c) ? 1 : 0, mq = a.matchQuality;
    return { L: topics.slice(0, 5).map((t, i) => { const r = row(t, i); return { id: r.u.id, topic: r.u.topic, x: r.x, same: r.u.topic === a.topic }; }), base: [w, mq === 'exact' ? 1 : 0, mq === 'similar' ? 1 : 0, mq === 'context' ? 1 : 0, B ? 1 / (1 + B.i) : 0, B ? B.x[0] : 0, B ? B.x[4] : -.5, lx(a.topic), B ? B.x[8] : 0, a.none || a.clarify ? 1 : 0] }; }
  /* що до вибору не допускає жодного кандидата: безпека, політика, приватне, невідома ціль, балачка, точний збіг рушія */
  function closed({ a, c, H }) { if (a.reasonCode === 'unsure_safe') return 'безпекове уточнення'; if (ruled(a) || (a.missingEntityIds || []).length) return 'правило рушія'; if (c.risk === 'injury') return 'травма: спершу медики'; if (c.event === 'active') return 'триває безпекова подія'; if (a.chat && !lost(a)) return 'балачка'; if ((H.intent.chat || 0) >= .5 || (H.intent.bot || 0) >= .5) return 'не запитання'; return ''; }
  const SIDE = /^(aspect|context)_no_info$/;
  /** → { do: first | worry } | { list: [{ unit, sim, fit, same }], why }. Список у порядку спроб; останнє слово за контрактом (adapter.mjs) */
  function pick({ a, c, H, names, near, signs, unit, clashed, K, lex, text, fold, label }) {
    if (!a || !H) return { list: [], why: 'немає даних' }; const dg = danger({ a, c, R: { danger: (H.safety.active || 0) + (H.safety.ambiguous || 0) }, near, signs, K }); if (dg) return dg;
    const no = closed({ a, c, H }); if (no) return { list: [], why: no }; const F = features({ a, H, c, mix: K.mix }); if (!F || !K.w) return { list: [], why: 'немає кандидатів' };
    const Q = rank({ a, H, c, K, lex, unit, text, fold, label }), weak = weakBase(a, c), sim0 = sig(F.x, K.w), W = K.fit || FIT, own = (names || []).filter(e => !/^s:/.test(e.id)), pb = W.base ? sig(Q.base, W.base) : weak ? 0 : .9, list = [], tried = [];
    for (const k of Q.L) { const u = unit(k.id), sim = k.id === F.id || k.topic === F.topic ? sim0 : W.cand ? sig(k.x, W.cand) : sim0 * .5, pc = W.cand ? sig(k.x, W.cand) : sim, fit = pc - pb, o = { unit: k.id, sim: Math.round(sim * 1000) / 1000, fit: Math.round(fit * 1000) / 1000, pc: Math.round(pc * 1000) / 1000, pb: Math.round(pb * 1000) / 1000, same: k.same, weak };
      const why = !u ? 'немає одиниці' : clashed(u) ? 'інша власна назва' : !weak && a.matchQuality === 'exact' && !k.same && !(W.cand && pc >= W.sure && fit >= W.exact) ? 'точний збіг рушія' : !weak && SAFE.test(a.topic || '') && !SAFE.test(k.topic) && (signs || near || c.event !== 'none' || !/^(unknown|negative|none)?$/.test(c.risk || '')) ? 'безпекова картка' : '';
      if (why) { tried.push({ ...o, why }); continue; }
      /* слабку відповідь замінює кандидат, у якого сходяться обидві оцінки: схожість (поріг той самий, що в S) і тема; готову лише той, чия тема помітно ймовірніша за неї. Глобальних порогів не знижено */
      const pass = k.same ? pc >= W.floor : weak ? sim >= K.weak && (k.topic === F.topic || pc >= W.floor) && (!W.cand || fit >= W.agree) : pc >= W.floor && fit >= W.gain; if (!pass) { tried.push({ ...o, why: weak ? 'замала схожість' : 'тема не ймовірніша за готову' }); continue; } list.push(o); }
    return { list, tried, own: own.length, why: list.length ? '' : tried.length ? tried[0].why : 'немає кандидатів', Q }; }
  return { T, TU, FIT, validUnits, features, rank, cover, pick, weakBase, valid, read, clash, decide, danger, lost };
})();
if (typeof globalThis !== 'undefined') globalThis.Arbiter = Arbiter;
