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
  const out = (r, c, route) => ({ ...r, contract: Contract.check(r.a, c, route) });
  /* уривки зі статей лише доповнюють готову відповідь: її головна думка має лишитися. Якщо готової не було, стаття має бути про ціль плану */
  const lead = a => { const b = (a.blocks || []).find(x => x.lead) || (a.blocks || [])[0]; return b && b.p || ''; }, copy = a => JSON.parse(JSON.stringify(a));
  async function enriched(q, a, hold, c) { const keep = copy(a), top = lead(keep), r = await Archive.enrich(q, a, hold); if (r === a && !r.arch) return r; const v = Contract.check(r, c, 'finder'), same = keep.none || lead(r) === top || !(c.targets.some(t => t.n && !/^s:/.test(t.id))); return v.ok && same ? r : keep; }
  async function ask(text, turns, opts = {}) {
    turns = turns || []; const last = turns[turns.length - 1], prev = last && last.a, plan = Engine.prepare(text);
    if (plan.repeat) { const prev0 = [...turns].reverse().find(t => t && t.a); /* повтор: остання видима відповідь цього чату, без пошуку; працює й після відновлення чи з посилання */
      if (prev0) { const r = JSON.parse(JSON.stringify(prev0.a)); r.repeat = 1; return out({ a: seal(r, 'repeat', plan), via: 'repeat', slow: false, grave: graveOf(r) }, null, 'repeat'); }
      const r = Engine.ask(text, plan); return out({ a: seal(r, 'engine', plan), via: 'engine', slow: false, grave: graveOf(r) }, null, 'engine'); }
    const c0 = Contract.of(plan, text);
    const ex = plan.d && plan.d.expand;
    if (plan.ready && plan.d && plan.d.bind && !plan.d.bind.rel) { /* «А де докази?» після картки: ціль відома, але просять підтвердження, а не ту саму картку вдруге (етап 2h) */
      const c = c0, m = Contract.mask(text, c.targets); if (c.limits.proof && (!plan.d.bind.ref.asp.length || /(^| )(доказ\S*|пидтвердженн\S*|подтвержден\S*|джерел\S*|источник\S*|пруф\S*|proof|evidence|sources?)( |$)/.test(Engine.fold(m))) && Proof.wants(m, turns)) { const z = await Proof.reply(text, turns); if (z && Contract.check(z, c, 'proof').ok) return out({ a: seal(Engine.hear(text, z, 0, plan), 'proof', plan), via: 'proof' }, c, 'proof'); } }
    if (plan.ready) { const a = Engine.ask(text, plan);
      // «подумай ще», «пошукай краще», «tell me more»: довша версія попередньої відповіді й розширений пошук за її запитанням, а не за словами команди
      if (ex && ex !== 'shorten' && !opts.quick && !a.clarify && !a.none && !a.keep) { /* a.keep: відповідь про бота чи за правилом, архів її не доповнює */ const q0 = plan.d.q || a.asked || text, r = Engine.rate(await enriched(q0, Engine.deep(q0, a), true, c0)); return out({ a: seal(r, 'deep', plan), via: 'engine+deep', slow: false, grave: graveOf(r) }, c0, 'deep'); }
      return out({ a: seal(a, 'engine', plan), via: 'engine', slow: false, grave: graveOf(a) }, c0, 'engine'); } // уточнення чи «немає даних»: без пошуку
    const T = plan.d && plan.d.text && !(prev && prev.find) ? plan.query : plan.framed ? plan.base : text; /* продовження вже переписане з назвою предмета: пошук бачить те саме запитання, що й рушій. Без вступу про власну роботу */
    const c = T === text ? c0 : Contract.of(plan, T), live = !c.limits.proof; /* жива ситуація: практична відповідь, а не пошук за словами */
    /* Proof вмикає намір, а не слово у власній назві («Медіа Доказ»). Кожен кандидат проходить ту саму перевірку, що й решта маршрутів */
    const wantsProof = !live && Proof.wants(Contract.mask(T, c.targets), turns), p0 = wantsProof ? await Proof.reply(T, turns) : null, p1 = p0 && Contract.check(p0, c, 'proof').ok ? p0 : null, f0 = p1 || live ? null : await Finder.reply(prev && prev.find ? T : plan.query, prev), got = p1 || (f0 && Contract.check(f0, c, 'finder').ok ? f0 : null);
    if (got) return out({ a: seal(Engine.hear(text, got, 0, plan), isFind(got) ? 'finder' : 'proof', plan), via: isFind(got) ? 'finder' : 'proof' }, c, isFind(got) ? 'finder' : 'proof');
    if (Archive.wants(T, prev)) return out({ a: seal(Engine.hear(text, await Archive.more(prev), 0, plan), 'archive', plan), via: 'archive' }, { ...c, targets: Engine.names(prev.arch && prev.arch.q || '').filter(e => !/^s:/.test(e.id)), aspects: [], period: { years: [] } }, 'archive'); /* «ще» стосується попереднього запитання, тож і цілі беремо з нього */
    const a = Engine.ask(text, plan), grave = graveOf(a), slow = !opts.quick && !a.chat && (!!opts.wide || Engine.unsure(a, T));
    if (a.none && !a.grave && !a.keep) { const z = await Proof.near(T, turns); if (z && Contract.check(z, c, 'proof').ok) return out({ a: seal(Engine.hear(text, z, 1, plan), 'proof', plan), via: 'proof' }, c, 'proof'); }
    const on = a.none && Engine.orgName(T); if (on) { const z = await Finder.reply('знайди «' + on + '»', null); if (z && Engine.fold(JSON.stringify(z.blocks || '')).includes(Engine.fold(on).split(' ').pop().slice(0, 5))) return out({ a: seal(Engine.hear(text, z, 1, plan), 'finder', plan), via: 'finder' }, c, 'finder'); } // невідома організація: шукаємо згадки в архіві ІМІ
    const tq = a.asked || T, r = Engine.rate(await enriched(tq, slow ? Engine.deep(tq, a) : a, !c.limits.archive, c)); // уривки зі статей ІМІ; запитання вже з урахуванням пам'яті розмови
    return out({ a: seal(r, slow ? 'deep' : 'engine', plan), via: r !== a || r.arch ? 'engine+archive' : 'engine', slow, grave }, c, slow ? 'deep' : 'engine');
  }
  // «Інша відповідь», «Коротше», «Докладніше»: перебудовуємо саме prev за його рецептом. Незмінювана відповідь (уточнення, «немає даних», відмова, пошук) дає null
  function again(len, prev) { const a2 = Engine.again(len, prev); if (!a2) return null; if (prev) Archive.keep(prev, a2); return seal(a2, 'again'); }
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
  function restore(turns) {
    if (typeof Policy === 'undefined' || !Array.isArray(turns)) return turns;
    return turns.map(t => { if (!t || !t.a || !t.u) return t; const s = Engine.urgentFix && Engine.urgentFix(t.u, t.a); if (s) return { ...t, a: seal(s, 'restore') }; const d = Policy.decide(t.u); if (!d) return t; const v = Policy.verify(t.a, d);
      return v.replace ? { ...t, a: Engine.render(v.replace, t.u, d) } : t; });
  }
  return { ask, again, replay, restore };
})();
