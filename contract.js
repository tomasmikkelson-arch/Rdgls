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
     limits     { archive, proof }: чи дозволено маршруту замінити готову відповідь
     understood yes | ambiguous | no }
   Contract.check(a, c, route) → { ok, why }: чи можна віддати кандидата a за планом c. ID самі по собі не доказ: якщо у відповіді є зміст про інші цілі
     або немає назви цілі в самому тексті, кандидата відхиляємо.
   Contract.mask(text, names) → текст без власних назв: слово «доказ» у назві «Медіа Доказ» не є проханням показати доказ. */
const Contract = (() => {
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const mask = (text, names) => { let t = String(text || ''); for (const e of names || []) if (e.kind !== 'person') t = t.replace(new RegExp(esc(e.n), 'gi'), ' '); return t.replace(/[«"“][^»"”]{2,60}[»"”]/g, q => (names || []).some(e => Engine.fold(q).includes(Engine.fold(e.n)) || Engine.fold(e.n).includes(Engine.fold(q).trim())) ? ' ' : q).replace(/\s+/g, ' ').trim(); };
  const idsOf = d => !d ? [] : [d.bind && d.bind.e, ...(d.ents || []), ...(d.ids || []), ...(Array.isArray(d.multi) ? d.multi : []), ...(Array.isArray(d.set) ? d.set : [])].filter(Boolean).map(e => typeof e === 'string' ? { id: e, n: '' } : { id: e.id, n: e.n || '', kind: e.kind }).filter(e => e.id);
  function of(plan, text) {
    const d = plan.d, s = Engine.fold(text), named = Engine.names(plan.query || text), seen = new Set(), targets = [...idsOf(d), ...named].filter(e => !seen.has(e.id) && seen.add(e.id));
    const ev = Engine.live && Engine.live(), clar = !!(d && d.a && d.a.clarify), risk = typeof Intent !== 'undefined' && !!(Intent.situation(plan.base || text, '') || Intent.risk(plan.base || text));
    const fromMemory = !!d || (plan.query || text) !== (plan.base || text); /* ціль узято з пам'яті розмови: випадковий збіг слів у статті її не замінює */
    return { v: 1, intent: d && (d.why || d.facts && 'facts' || d.self && 'self' || d.policy && 'policy') || 'match', targets, ambiguous: clar,
      aspects: [...new Set([...(d && d.aspect || []).map(a => a.k), ...(d && d.bind && d.bind.ref && d.bind.ref.asp || [])])], period: { years: (s.match(/(?:^| )((?:19|20)\d\d)(?= |$)/g) || []).map(x => +x) },
      event: ev ? ev.safe ? 'closed' : ev.now ? 'active' : 'ambiguous' : risk ? 'ambiguous' : 'none', limits: { archive: !(fromMemory && targets.length), proof: !risk }, understood: clar ? 'ambiguous' : d || targets.length ? 'yes' : 'no' };
  }
  const textOf = a => [a.title || '', ...(a.blocks || []).flatMap(b => [b.h, b.p, ...(b.list || []), ...(b.steps || []), b.cite && b.cite.t + ' ' + b.cite.p, b.found && b.found.t + ' ' + (b.found.d || '')])].filter(x => typeof x === 'string').join(' ');
  function check(a, c, route) {
    if (!a) return { ok: false, why: 'порожній кандидат' }; if (!c || !c.targets.length || a.clarify || a.none) return { ok: true, why: '' };
    const T = c.targets, ids = a.entityIds || [], hit = ids.some(id => T.some(t => t.id === id)); if (hit) return { ok: true, why: '' };
    if (ids.length) return { ok: false, why: 'зміст про іншу ціль' };
    if (route === 'finder' || route === 'proof') { const f = ' ' + Engine.fold(textOf(a)) + ' '; return T.some(t => !t.n || Engine.fold(t.n).split(' ').filter(w => w.length > 3).some(w => f.includes(' ' + w.slice(0, Math.max(4, w.length - 2))))) || route === 'proof' && !c.limits.archive ? { ok: true, why: '' } : { ok: false, why: 'у відповіді немає цілі' }; }
    return { ok: true, why: '' };
  }
  return { of, check, mask };
})();
