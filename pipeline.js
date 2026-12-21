/* Єдиний шлях запитання від тексту до готової відповіді. Ним користуються інтерфейс (send, shared, «Інша відповідь»)
   і тести в Node (tools/test-scenarios.mjs), тож те, що перевіряють тести, і є тим, що бачить людина.
   Тут немає нічого про вигляд: ні DOM, ні анімацій. Інтерфейс отримує відповідь і сам вирішує, як її показати.

   Pipeline.ask(text, turns, { quick, wide }) → { a, via, slow, grave }
     turns: попередні репліки [{ u, a }], як їх зберігає інтерфейс
     quick: без розширеного пошуку; wide: розширений пошук увімкнено кнопкою
     via: хто відповів (proof, finder, archive, engine); slow: показувати картку розширеного пошуку
   Pipeline.again(len, prev) → інша відповідь на ту саму тему або null
   Pipeline.replay(list) → відтворення розмови з посилання: [{ ...t, a }] */
const Pipeline = (() => {
  const isFind = a => !!a && a.topic === 'find';
  async function ask(text, turns, opts = {}) {
    const last = turns && turns[turns.length - 1], prev = last && last.a;
    const got = await Proof.reply(text, turns || []) || await Finder.reply(prev && prev.find ? text : Engine.refer(text), prev);
    if (got) return { a: Engine.hear(text, got), via: isFind(got) ? 'finder' : 'proof' };
    if (Archive.wants(text, prev)) return { a: Engine.hear(text, await Archive.more(prev)), via: 'archive' };
    const a = Engine.ask(text), grave = !!a.grave || SERIOUS.test(a.topic || ''), slow = !opts.quick && !a.chat && (!!opts.wide || Engine.unsure(a, text));
    if (a.none && !a.grave && !a.keep) { const z = await Proof.near(text, turns || []); if (z) return { a: Engine.hear(text, z, 1), via: 'proof' }; }
    const on = a.none && Engine.orgName(text); if (on) { const z = await Finder.reply('знайди «' + on + '»', null); if (z) return { a: Engine.hear(text, z, 1), via: 'finder' }; } // невідома організація: шукаємо згадки в архіві ІМІ
    const tq = a.asked || text, r = Engine.rate(await Archive.enrich(tq, slow ? Engine.deep(tq, a) : a)); // уривки зі статей ІМІ; запитання вже з урахуванням пам'яті розмови
    return { a: r, via: r !== a || r.arch ? 'engine+archive' : 'engine', slow, grave };
  }
  function again(len, prev) { const a2 = Engine.again(len); if (!a2) return null; if (prev) Archive.keep(prev, a2); return a2; }
  // розмова з посилання: ті самі запитання ще раз, з тією самою довжиною й розширеним пошуком, як було
  async function replay(list) {
    Engine.reset(); const turns = [];
    for (const t of list) {
      const last = turns[turns.length - 1], prev = last && last.a;
      const got = await Proof.reply(t.u, turns) || await Finder.reply(prev && prev.find ? t.u : Engine.refer(t.u), prev);
      if (got) { turns.push({ ...t, a: Engine.hear(t.u, got) }); continue; }
      if (Archive.wants(t.u, prev)) { turns.push({ ...t, a: Engine.hear(t.u, await Archive.more(prev)) }); continue; }
      let a = Engine.ask(t.u); if (t.d && !a.chat) a = Engine.deep(a.asked || t.u, a) || a; if (t.n && !a.chat && a.topic && a.len !== t.n) a = Engine.again(t.n) || a;
      turns.push({ ...t, a: Engine.rate(await Archive.enrich(a.asked || t.u, a)) });
    }
    return turns;
  }
  return { ask, again, replay };
})();
