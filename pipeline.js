/* Єдиний шлях запитання від тексту до готової відповіді. Ним користуються інтерфейс (send, shared, «Інша відповідь»)
   і тести в Node (tools/test-scenarios.mjs), тож те, що перевіряють тести, і є тим, що бачить людина.
   Тут немає нічого про вигляд: ні DOM, ні анімацій. Інтерфейс отримує відповідь і сам вирішує, як її показати.

   Порядок: спершу Engine.prepare(text), чистий план без змін у пам'яті. Якщо в плані вже є готова відповідь (уточнення «кого саме»,
   чесне «немає даних», приватне), її віддаємо одразу: Proof, Finder і Archive не можуть її обійти. Інакше Finder шукає за plan.query,
   тобто за запитанням після розбору займенників і виключень. Кожна відповідь виходить звідси з конвертом (envelope.js, Envelope.finish).

   Pipeline.ask(text, turns, { quick, wide }) → { a, via, slow, grave }
     turns: попередні репліки [{ u, a }], як їх зберігає інтерфейс
     quick: без розширеного пошуку; wide: розширений пошук увімкнено кнопкою
     via: хто відповів (proof, finder, archive, engine); slow: показувати картку розширеного пошуку
   Продовження текстом («подумай ще», «детальніше», «поясни простіше»): Engine.prepare розпізнає окремий намір expand/search/shorten.
     Відповідь будується з попередньої (рецепт, сутності, джерела), а пошук іде за попереднім запитанням plan.query, не за словами команди.
   Pipeline.again(len, prev) → інша відповідь на ту саму тему або null
   Pipeline.replay(list) → відтворення розмови з посилання: [{ ...t, a }]
   Pipeline.restore(turns) → збережений чат після перевірки політики: відповідь, яка порушує правило для свого запитання
     (наприклад, уривки архіву на ризикове запитання з чату до етапу 2), замінюється шаблоном за правилом. Решта лишається як була.
   Політика (policy.js) спрацьовує ще в Engine.prepare: ризиковий маршрут робить план готовим, тому Proof, Finder, Archive
   і розширений пошук його не підміняють, а Engine.ask перевіряє результат за правилом. */
const Pipeline = (() => {
  const isFind = a => !!a && a.topic === 'find';
  const seal = (a, route, plan) => Envelope.finish(a, { route, lang: plan && plan.lang });
  const graveOf = a => !!a.grave || SERIOUS.test(a.topic || '');
  /* Етап 2h.1: план один на всю репліку, і кожна гілка повертає висновок перевірки (contract). Кандидат пошуку, який не пройшов перевірку, поступається
     готовій відповіді рушія. Відповідь самого рушія не блокуємо, а лише позначаємо: невідповідність видно в contract.ok і в тестах */
  /* Етап 2h.2: контракт керує, а не лише позначає. need це стислий план, за яким відповідь перевірено: з ним again, replay, repeat і restore звіряють те саме */
  const need = c => c ? { v: c.v, text: c.text, org: c.org, targets: c.targets, memory: c.memory, compare: c.compare, pick: c.pick, aspects: c.aspects, verify: c.verify, period: c.period, event: c.event, risk: c.risk, limits: c.limits } : null;
  const out = (r, c, route) => { const v = r.contract || Contract.check(r.a, c, route); if (c && r.a && !r.a.need) r.a.need = need(c); if (Engine.saw) Engine.saw(r.a); /* у пам'яті лишається те, що людина побачила */ return { ...r, contract: v }; };
  /* Відповідь рушія за планом c. Не пройшла: часткову доповнюємо чесним поясненням, чого бракує, чужу відкидаємо разом зі слідом у пам'яті (z це пам'ять до репліки) */
  function guard(text, a, c, route, z) { let v = Contract.check(a, c, route); if (v.ok) return { a, v };
    if (v.coverage === 'partial' || v.years && v.years.length < c.period.years.length) { const L = Engine.partNote(c.targets.filter(t => (v.missing || []).includes(t.id)), v.years, c.compare); if (L.length) { const b = copy(a), i = Math.max(0, (b.blocks || []).findIndex(x => x.lead)); b.blocks.splice(c.compare ? b.blocks.length : i + 1, 0, ...L.map(p => ({ p }))); if (c.compare) for (const k of ['entityIds', 'resolvedEntityIds', 'requestedEntityIds']) b[k] = [...new Set([...(b[k] || []), ...c.targets.map(t => t.id)])]; b.partial = 1; let w = Contract.check(b, c, route); if (w.ok && w.coverage === 'partial' && !w.missing.length) { delete b.partial; w = Contract.check(b, c, route); } if (w.ok) return { a: b, v: w, rejected: { ...v, fixed: 1 } }; } }
    if (c.risk === 'injury') { Engine.back(z); const b = Engine.injured(text); return { a: b, v: Contract.check(b, c, route), rejected: v, shown: a }; }
    if (c.risk === 'active') { const b = Engine.safeFirst(copy(a)); return { a: b, v: Contract.check(b, c, route), rejected: v }; }
    Engine.back(z); if (v.aspects && c.targets.length === 1) { const b = Engine.askAs(text, { entity: c.targets[0].id, aspect: v.aspects[0] }), w = b && !b.none && !b.clarify && Contract.check(b, c, route); if (w && w.ok) return { a: b, v: w, rejected: { ...v, fixed: 1 } }; Engine.back(z); } /* ціль відома, загубився лише аспект: питаємо рушій саме про нього */
    const b = Engine.refuse(text, c.targets, (c.aspects || [])[0]); return { a: b, v: Contract.check(b, c, 'engine'), rejected: v, shown: a }; }
  /* уривки зі статей лише доповнюють готову відповідь: її головна думка має лишитися. Якщо готової не було, стаття має бути про ціль плану */
  const lead = a => { const b = (a.blocks || []).find(x => x.lead) || (a.blocks || [])[0]; return b && b.p || ''; }, copy = a => JSON.parse(JSON.stringify(a));
  /* наступна сторінка архіву: кожна знайдена стаття має спільне змістовне слово із запитом, або це чесне «більше немає» */
  const onTopic = (a, q) => { const W = Engine.fold(q).split(' ').filter(w => w.length > 3 && !/^(писав|писали|писал\S*|матер\S*|статт\S*|стат\S*|новин\S*|новост\S*|розкаж\S*|расскаж\S*|знаид\S*|наид\S*|about|what|wrote|article\S*|скилки|сколко|якии|яких|какие)$/.test(w)).map(w => w.slice(0, 5)), I = (a.blocks || []).filter(b => b.found || b.cite); if (!I.length) return !(a.blocks || []).some(b => /\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}+/u.test(b.p || '')); return !W.length || I.some(b => { const f = Engine.fold(JSON.stringify(b.found || b.cite)); return W.some(w => f.includes(w)); }); };
  async function enriched(q, a, hold, c) { const keep = copy(a), top = lead(keep), r = await Archive.enrich(q, a, hold); if (r === a && !r.arch) return r; const v = Contract.check(r, { ...c, base: Engine.fold((keep.blocks || []).map(b => [b.h, b.p, ...(b.list || []), ...(b.steps || [])].filter(x => typeof x === 'string').join(' ')).join(' ')) }, 'finder'), same = keep.none || lead(r) === top || !(c.targets.some(t => t.n && !/^s:/.test(t.id))); return v.ok && same ? r : keep; }
  async function ask(text, turns, opts = {}) {
    turns = turns || []; const z0 = Engine.snap(); const last = turns[turns.length - 1], prev = last && last.a, plan = Engine.prepare(text);
    if (plan.repeat) { const prev0 = [...turns].reverse().find(t => t && t.a); /* повтор: остання видима відповідь цього чату, без пошуку; працює й після відновлення чи з посилання */
      if (prev0 && (!prev0.a.need || Contract.check(prev0.a, prev0.a.need, 'engine').ok)) { const r = JSON.parse(JSON.stringify(prev0.a)); r.repeat = 1; return out({ a: seal(r, 'repeat', plan), via: 'repeat', slow: false, grave: graveOf(r) }, null, 'repeat'); }
      const r = Engine.ask(text, plan); return out({ a: seal(r, 'engine', plan), via: 'engine', slow: false, grave: graveOf(r) }, null, 'engine'); }
    const c0 = Contract.of(plan, text);
    const ex = plan.d && plan.d.expand;
    if (plan.ready && plan.d && plan.d.bind && !plan.d.bind.rel) { /* «А де докази?» після картки: ціль відома, але просять підтвердження, а не ту саму картку вдруге (етап 2h) */
      const c = c0, m = Contract.mask(text, c.targets); if (c.limits.proof && (!plan.d.bind.ref.asp.length || /(^| )(доказ\S*|пидтвердженн\S*|подтвержден\S*|джерел\S*|источник\S*|пруф\S*|proof|evidence|sources?)( |$)/.test(Engine.fold(m))) && Proof.wants(m, turns)) { const z = await Proof.reply(text, turns); if (z && Contract.check(z, c, 'proof').ok) return out({ a: seal(Engine.hear(text, z, 0, plan), 'proof', plan), via: 'proof' }, c, 'proof'); } }
    if (plan.ready) { const g = guard(text, Engine.ask(text, plan), c0, 'engine', z0), a = g.a;
      // «подумай ще», «пошукай краще», «tell me more»: довша версія попередньої відповіді й розширений пошук за її запитанням, а не за словами команди
      if (ex && !g.rejected && ex !== 'shorten' && !opts.quick && !a.clarify && !a.none && !a.keep) { /* a.keep: відповідь про бота чи за правилом, архів її не доповнює */ const q0 = plan.d.q || a.asked || text, r = Engine.rate(await enriched(q0, Engine.deep(q0, a), true, c0)); return out({ a: seal(r, 'deep', plan), via: 'engine+deep', slow: false, grave: graveOf(r) }, c0, 'deep'); }
      return out({ a: seal(a, 'engine', plan), via: 'engine', slow: false, grave: graveOf(a), rejected: g.rejected, shown: g.shown }, c0, 'engine'); } // уточнення чи «немає даних»: без пошуку
    const T = plan.d && plan.d.text && !(prev && prev.find) ? plan.query : plan.framed ? plan.base : text; /* продовження вже переписане з назвою предмета: пошук бачить те саме запитання, що й рушій. Без вступу про власну роботу */
    const c = T === text ? c0 : Contract.of(plan, T), tense = !!Engine.tense && Engine.tense(text) /* незакрита небезпека й репліка про неї чи забава: ні пошуку, ні архіву (етап 2h.5) */, live = !c.limits.proof || tense; /* жива ситуація: практична відповідь, а не пошук за словами */
    /* Proof вмикає намір, а не слово у власній назві («Медіа Доказ»). Кожен кандидат проходить ту саму перевірку, що й решта маршрутів */
    const wantsProof = !live && !(plan.d && plan.d.ret) && Proof.wants(Contract.mask(T, c.targets), turns), p0 = wantsProof ? await Proof.reply(T, turns) : null, p1 = p0 && Contract.check(p0, c, 'proof').ok ? p0 : null, f0 = p1 || live ? null : await Finder.reply(prev && prev.find ? T : plan.query, prev), got = p1 || (f0 && Contract.check(f0, c, 'finder').ok ? f0 : null);
    if (got) return out({ a: seal(Engine.hear(text, got, 0, plan), isFind(got) ? 'finder' : 'proof', plan), via: isFind(got) ? 'finder' : 'proof' }, c, isFind(got) ? 'finder' : 'proof');
    if (!tense && Archive.wants(T, prev)) { const q0 = prev.arch && prev.arch.q || '', cm = { ...c, text: 'знаиди материали ' + Engine.fold(q0), targets: Engine.names(q0).filter(e => !/^s:/.test(e.id)), aspects: [], verify: [], period: { years: [] } }, m = await Archive.more(prev), okm = Contract.check(m, cm, 'archive').ok && onTopic(m, q0); /* «ще» стосується попереднього запитання, тож і цілі беремо з нього. Перевіряємо до того, як записати в пам'ять */
      return out({ a: seal(okm ? Engine.hear(text, m, 0, plan) : Engine.refuse(text, cm.targets), okm ? 'archive' : 'engine', plan), via: okm ? 'archive' : 'engine' }, cm, okm ? 'archive' : 'engine'); }
    const g = guard(text, Engine.ask(text, plan), c, 'engine', z0), a = g.a; if (g.rejected && !g.rejected.fixed) return out({ a: seal(a, 'engine', plan), via: 'engine', slow: false, grave: graveOf(a), rejected: g.rejected, shown: g.shown }, c, 'engine');
    if (Engine.reminded && Engine.reminded(a)) return out({ a: seal(a, 'engine', plan), via: 'engine', slow: false, grave: graveOf(a), rejected: g.rejected }, c, 'engine'); /* небезпека ще відкрита: коротка відповідь по суті й нагадування наприкінці, без довгих додатків з архіву (етап 2h.6) */
    const grave = graveOf(a), slow = !opts.quick && !a.chat && (!!opts.wide || Engine.unsure(a, T));
    if (a.none && !a.grave && !a.keep) { const z = await Proof.near(T, turns); if (z && Contract.check(z, c, 'proof').ok) return out({ a: seal(Engine.hear(text, z, 1, plan), 'proof', plan), via: 'proof' }, c, 'proof'); }
    const on = a.none && Engine.orgName(T); if (on) { const z = await Finder.reply('знайди «' + on + '»', null); if (z && Engine.fold(JSON.stringify(z.blocks || '')).includes(Engine.fold(on).split(' ').pop().slice(0, 5)) && Contract.check(z, { ...c, text: 'знаиди матеріали ' + c.text }, 'finder').ok) return out({ a: seal(Engine.hear(text, z, 1, plan), 'finder', plan), via: 'finder' }, c, 'finder'); } // невідома організація: шукаємо згадки в архіві ІМІ
    const tq = a.asked || T, r = Engine.rate(await enriched(tq, slow ? Engine.deep(tq, a) : a, !c.limits.archive, c)); // уривки зі статей ІМІ; запитання вже з урахуванням пам'яті розмови
    return out({ a: seal(r, slow ? 'deep' : 'engine', plan), via: r !== a || r.arch ? 'engine+archive' : 'engine', slow, grave, rejected: g.rejected }, c, slow ? 'deep' : 'engine');
  }
  // «Інша відповідь», «Коротше», «Докладніше»: перебудовуємо саме prev за його рецептом. Незмінювана відповідь (уточнення, «немає даних», відмова, пошук) дає null
  function again(len, prev) { const z = Engine.snap(), a2 = Engine.again(len, prev); if (!a2) return null; if (prev && prev.need) { if (!Contract.check(a2, prev.need, 'again').ok) { Engine.back(z); return null; } a2.need = prev.need; } /* варіант про інше не показуємо й у пам'яті не лишаємо */ if (prev) Archive.keep(prev, a2); return seal(a2, 'again'); }
  // розмова з посилання: ті самі запитання тим самим шляхом, з тією самою довжиною й розширеним пошуком, як було
  async function replay(list) {
    Engine.reset(); const turns = [];
    for (const t of list) {
      let { a } = await ask(t.u, turns, { quick: !t.d, wide: !!t.d });
      if (t.n && !a.chat && a.topic && a.len !== t.n) a = again(t.n, a) || a;
      turns.push({ ...t, a: seal(a, 'replay') });
    }
    return turns;
  }
  /* збережена відповідь: з планом перевіряємо повністю; старішу, без плану, лише за іменем чи назвою в самому запитанні */
  function stale(t) { const a = t.a; let c = a.need, v = null; if (c) v = Contract.check(a, c, 'engine'); else { if (a.none || a.clarify || a.chat || a.keep || a.grave || !Array.isArray(a.blocks)) return null; const T = Engine.names(t.u).filter(e => e.kind === 'person'); if (T.length !== 1) return null; c = { targets: T, memory: [], aspects: [], verify: [], period: { years: [] }, risk: 'unknown', event: 'none', text: '', limits: { proof: true, archive: true } }; v = Contract.check(a, c, 'engine'); if (v.why !== 'у відповіді немає цілі') return null; }
    if (v.ok) return null; const b = Engine.refuse(t.u, c.targets, (c.aspects || [])[0], 1); b.need = need(c); return b; }
  function restore(turns) {
    if (typeof Policy === 'undefined' || !Array.isArray(turns)) return turns;
    return turns.map(t => { if (!t || !t.a || !t.u) return t; const k = stale(t); if (k) return { ...t, a: seal(k, 'restore') }; const s = Engine.urgentFix && Engine.urgentFix(t.u, t.a); if (s) return { ...t, a: seal(s, 'restore') }; const d = Policy.decide(t.u); if (!d) return t; const v = Policy.verify(t.a, d);
      return v.replace ? { ...t, a: Engine.render(v.replace, t.u, d) } : t; });
  }
  return { ask, again, replay, restore, need };
})();
