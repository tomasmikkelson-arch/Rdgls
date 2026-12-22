/* Контракт плану (етап 2h): одна коротка структура про те, що саме запитано. Її складає рушій до відповіді, а перевіряє pipeline.js перед тим, як віддати
   кандидата й записати його в пам'ять. Правило одне для всіх маршрутів (Proof, Finder, Archive, enrich): кандидат не може відповідати про іншу ціль, ніж план.

   Contract.of(plan, text) → {
     v          версія
     intent     чому обрано план (bound, aspect, ordinal, policy, expand, match...)
     targets    ID цілей, які план уже визначив: названі в репліці або взяті з пам'яті розмови
     ambiguous  ціль неоднозначна, відповіддю має бути уточнення
     aspects    аспекти, які розпізнав рушій
     period     роки й місяць із запитання
     event      none | ambiguous | active | closed: стан безпекової події
     risk       active | resolved | negative | unknown: що кажуть правила про ризик саме цієї репліки
     limits     { archive, proof }: чи дозволено маршруту замінити готову відповідь
     understood yes | ambiguous | no }
   Contract.check(a, c, route) → { ok, why, coverage, covered, missing }: чи можна віддати кандидата a за планом c (етап 2h.1). ID самі по собі не доказ:
     ціль має бути в самому тексті або в реченні з її картки. Перевіряються також період і аспект. coverage: full, partial (є не все), none, na (уточнення, балачка).
     s:… (ІМІ, Мапа, Барометр) це необов'язкові цілі: вони часто лише тло запитання.
   Contract.mask(text, names) → текст без власних назв: слово «доказ» у назві «Медіа Доказ» не є проханням показати доказ. */
const Contract = (() => {
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const mask = (text, names) => { let t = String(text || ''); for (const e of names || []) if (e.kind !== 'person') t = t.replace(new RegExp(esc(e.n), 'gi'), ' '); return t.replace(/[«"“][^»"”]{2,60}[»"”]/g, q => (names || []).some(e => Engine.fold(q).includes(Engine.fold(e.n)) || Engine.fold(e.n).includes(Engine.fold(q).trim())) ? ' ' : q).replace(/\s+/g, ' ').trim(); };
  const idsOf = d => !d ? [] : [d.bind && d.bind.e, ...(d.ents || []), ...(d.ids || []), ...(Array.isArray(d.multi) ? d.multi : []), ...(Array.isArray(d.set) ? d.set : [])].filter(Boolean).map(e => typeof e === 'string' ? { id: e, n: '' } : { id: e.id, n: e.n || '', kind: e.kind }).filter(e => e.id);
  /* аспекти, які можна перевірити за самим текстом: що питають (q) і чим це має бути видно у відповіді (e) */
  const ASP = { created: { q: /(^| )(коли|когда|when|яком[уи] роци|каком году|what year)( \S+){0,5} (заснув\S*|заснов\S*|створ\S*|создал\S*|создан\S*|основал\S*|основан\S*|запустил\S*|зявил\S*|появил\S*|founded|created|launched|started|established)|рик заснуванн|год основани/, e: /(19|20)\d\d|рок(у|и|ив)( |$)|столит/ },
    contact: { q: /(^| )(контакт\S*|пошт(а|у|и)|почт(а|у|ы|и)|e ?mail|емеил|телефон|звязатис\S*|связатьс\S*|связатс\S*|contacts?|reach|get in touch)( |$)/, e: /@|пошт|телефон|форм|сторинк|саит|звязатис|звернутис|звертат|контакт|напис/ },
    boss: { q: /(^| )(хто|кто|who)( \S+){0,3} (керуе\S*|очолюе\S*|головн\S*|директор\S*|керивни\S*|руковод\S*|возглавл\S*|главн\S*|heads?|leads?|runs?|director|boss|chief|editor)( |$)/, e: /керу|очол|директор|голов|редактор|керивни|засновни/ },
    money: { q: /(^| )(хто|кто|who|чии|чьи|за чии|за чьи)( \S+){0,3} (финансу\S*|финансир\S*|платит\S*|funds?|pays?|спонсор\S*)( |$)/, e: /финанс|донор|кошт|грант|партнер|пидтрим|проект/ } };
  const aspOf = s => Object.keys(ASP).filter(k => ASP[k].q.test(' ' + s + ' '));
  /* чотири стани ризику за правилами: active, resolved, negative (цитата, розповідь, статистика, заперечення) і unknown, коли правило нічого не каже. Невідоме не означає безпечне */
  function riskOf(text, ev) { if (typeof Intent === 'undefined') return 'unknown'; const F = typeof Safety !== 'undefined' ? Safety.read(text) : null; if (F && F.hard && /^(self|other|harm|suic)$/.test(F.cls)) return 'active'; const f = Engine.fold(text), d = Intent.danger(f, text); if (Intent.acute && Intent.acute(text) || d && d.now && /^(personal|other|other_danger)$/.test(d.type)) return 'active';
    if (ev && ev.safe) return Intent.risk(text) ? 'unknown' : 'resolved'; if (ev && ev.now) return 'active'; if (d && /^(quote|story|negated)$/.test(d.type) || /(^| )(скилки|сколко|статистик\S*|how many|в играх?|у гри|тиммеит\S*|teammates?)( |$)/.test(f)) return 'negative'; return 'unknown'; }
  function of(plan, text) {
    const d = plan.d, s = Engine.fold(text), named = Engine.names(plan.query || text), seen = new Set(), targets = [...idsOf(d), ...named].filter(e => !seen.has(e.id) && seen.add(e.id));
    const ev = Engine.live && Engine.live(), clar = !!(d && d.a && d.a.clarify), risk = typeof Intent !== 'undefined' && !!(Intent.situation(plan.base || text, '') || Intent.risk(plan.base || text));
    const fromMemory = !!d || (plan.query || text) !== (plan.base || text); /* ціль узято з пам'яті розмови: випадковий збіг слів у статті її не замінює */
    return { v: 2, intent: d && (d.why || d.facts && 'facts' || d.self && 'self' || d.policy && 'policy') || 'match', targets, ambiguous: clar,
      aspects: [...new Set([...(d && d.aspect || []).map(a => a.k), ...(d && d.bind && d.bind.ref && d.bind.ref.asp || []), ...aspOf(s)])], verify: aspOf(s), period: { years: [...new Set((s.match(/(?:^| )((?:19|20)\d\d)(?= |$)/g) || []).map(x => +x))] },
      event: ev ? ev.safe ? 'closed' : ev.now ? 'active' : 'ambiguous' : risk ? 'ambiguous' : 'none', risk: riskOf(plan.base || text, ev), limits: { archive: !(fromMemory && targets.length), proof: !risk }, understood: clar ? 'ambiguous' : d || targets.length ? 'yes' : 'no' };
  }
  const textOf = a => [a.title || '', ...(a.blocks || []).flatMap(b => [b.h, b.p, ...(b.list || []), ...(b.steps || []), b.cite && b.cite.t + ' ' + b.cite.p, b.found && b.found.t + ' ' + (b.found.d || '')])].filter(x => typeof x === 'string').join(' ');
  /* Чи є ціль у самому змісті: її назва в тексті або речення, дослівно взяте з картки цієї цілі. Самі ID у метаданих доказом не вважаємо */
  const nameIn = (n, f) => { const W = Engine.fold(n).split(' ').filter(w => w.length > 2 && !/^(медиа|новини|район|радио|центр|украин\S*|громадск\S*|институт\S*)$/.test(w)), U = W.length ? W : Engine.fold(n).split(' ').filter(Boolean); const w = U[U.length - 1]; return !!w && f.includes(' ' + w.slice(0, Math.max(3, w.length - 2))); };
  const fromCard = (id, a) => { if (!Engine.cardText) return false; const k = Engine.cardText(id); return !!k && (a.blocks || []).some(b => [b.p, ...(b.list || []), ...(b.steps || [])].some(x => typeof x === 'string' && x.split(/(?<=[.!?])\s+/).some(z => { const q = Engine.fold(z); return q.length > 24 && k.includes(q); }))); };
  const DENY = /(^| )(немае|не маю|не знаиш\S*|не бачу|пидтвердит\S* не|не можу|не мож\S*|не назива\S*|невидом\S*|окрем\S* числа|не публик\S*|бракуе|лише за|тилки за|не вигадува\S*|ще не|не склада\S*|не видбувал\S*)( |$)/;
  /* → { ok, why, coverage: full | partial | none | na, covered, missing }. Часткова відповідь дозволена, якщо видно, чого бракує */
  function check(a, c, route) {
    const R = (ok, why, coverage, o) => ({ ok, why: why || '', coverage, covered: [], missing: [], ...o });
    if (!a) return R(false, 'порожній кандидат', 'none'); if (route === 'proof' && c && !c.limits.proof && a.topic) return R(false, 'пошук підтверджень заборонено планом', 'none');
    if (!c || a.clarify || a.chat || a.keep || a.grave || a.repeat) return R(true, '', 'na');
    const t = textOf(a), f = ' ' + Engine.fold(t) + ' ', deny = DENY.test(f) || !!a.none, ids = a.entityIds || [], OPT = /^(s|topic):/, T = c.targets.filter(x => x.n && !OPT.test(x.id)), soft = c.targets.filter(x => OPT.test(x.id) || !x.n);
    const names = x => [x.n, ...(Engine.namesFor ? Engine.namesFor(x.id) : [])], has = x => names(x).some(n => n && nameIn(n, f)) || route !== 'finder' && fromCard(x.id, a), covered = T.filter(has), missing = T.filter(x => !covered.includes(x)), pack = { covered: covered.map(x => x.id), missing: missing.map(x => x.id) };
    if (T.length && !covered.length && !a.none) { const same = route === 'proof' && !c.limits.archive && (!ids.length || ids.some(id => T.some(x => x.id === id))); /* «а де докази?» після картки: підтвердження стосуються самої попередньої відповіді, назви в них може не бути */ if (!same && !(deny && ids.some(id => T.some(x => x.id === id)))) return R(false, ids.length && !ids.some(id => T.some(x => x.id === id)) ? 'зміст про іншу ціль' : 'у відповіді немає цілі', 'none', pack); }
    if (!T.length && !soft.length && c.required) return R(false, 'ціль плану не покрито', 'none', pack);
    const Y = c.period && c.period.years || []; if (Y.length && !deny && route !== 'finder') { const y = [...new Set((t.match(/(?<!\d)(?:19|20)\d\d(?!\d)/g) || []).map(Number))]; if (y.length && !Y.some(z => y.includes(z) || y.some(q => q > z) && y.some(q => q < z))) return R(false, 'інший період', 'none', pack); }
    const lost = route !== 'finder' && route !== 'archive' && !deny && (c.verify || c.aspects || []).filter(k => ASP[k] && !ASP[k].e.test(t.includes('@') ? f + '@' : f)); if (lost && lost.length && T.length) return R(false, 'немає запитаного аспекту', 'none', { ...pack, aspects: lost });
    return R(true, '', a.none ? 'none' : missing.length || a.partial ? 'partial' : 'full', pack);
  }
  return { of, check, mask };
})();
