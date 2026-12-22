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
  const clash = (text, id, label, fold) => /^(ppl|med|org|w|reg)-/.test(id) && caps(text).filter(w => !/^(ім[іи]|imi|мап\p{L}*|карт\p{L}*|біл\p{L}*|бел\p{L}*|список|украї\p{L}*|укра\p{L}*|ukrain\p{L}*|map|white|list)$/iu.test(w)).some(w => { const f = fold(w).trim().split(' ')[0], k = f.slice(0, Math.max(3, f.length - 2)); return k && !(' ' + label).includes(' ' + k); });
  /* Ризик має чотири стани. active: правило вже знає про небезпеку; resolved і negative (подія минула, цитата, статистика): сигнал моделі не діє; unknown: правило мовчить,
     і лише тут сильний сигнал моделі щось міняє. Він не ставить діагнозу: біля правової картки додає погоджене «Спершу безпека», решті ставить уточнення з номером 112.
     Один бал без жодної ознаки в тексті (signs) чи поряд у розмові (near) потребує вищого порога */
  const has112 = a => /(^|\D)(112|102)(\D|$)/.test(JSON.stringify(a.blocks || ''));
  function danger({ a, c, R, near, signs, K }) { if (/^(negative|resolved)$/.test(c.risk || '') || a.grave || has112(a) || R.danger < (signs || near ? K.safety : K.alone)) return null; const t = a.topic || ''; return /^(rt-(threat|attack|obstruct|detain|seize|damage|police-no)|attack|police|legal)$/.test(t) ? { do: 'first', why: 'сигнал небезпеки біля правової картки' } : /^(ppl-priv|pol-)/.test(t) || a.keep === 'policy' ? null : { do: 'worry', why: 'сигнал небезпеки' }; }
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
    if (!weak && R.pt >= K.strongTopic && !SAFE.test(topic) && !/^(exact)$/.test(c.d || '') && !(c.targets || []).some(t => title && t.id === cur)) return { do: 'topic', topic: R.topic, why: 'модель упевнена в іншій темі' };
    if (L && !a.clarify && R.topics.length > 1 && R.none < .5 && R.pt >= K.ask) return { do: 'ask', opts: R.topics.slice(0, 3).map(x => x[0]), why: 'неповна впевненість, пропонуємо найближчі запитання' };
    return null; }
  return { T, valid, read, clash, decide, danger, lost };
})();
if (typeof globalThis !== 'undefined') globalThis.Arbiter = Arbiter;
