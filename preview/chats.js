/* Чати людини. Усе зберігається лише в її браузері (localStorage), на сервер нічого не йде.
   Кожен чат окремим записом: redagalus-chat-<id>, а список для панелі у redagalus-chats. */
const Chats = (() => {
  const LIST = 'redagalus-preview-chats', ONE = 'redagalus-preview-chat-', MAX = 100;
  const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const raw = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const del = k => { try { localStorage.removeItem(k); } catch {} };
  const list = () => (Array.isArray(get(LIST)) ? get(LIST) : []).filter(c => c && c.id).sort((a, b) => b.at - a.at);
  const works = (() => { const ok = raw('redagalus-preview-try', 1); del('redagalus-preview-try'); return ok; })();
  // не вистачає місця: прибираємо найстаріші чати, але ніколи не той, що пишемо
  const put = (k, v, id) => { while (!raw(k, v)) { const old = list().filter(c => c.id !== id).pop(); if (!old) return false; drop(old.id); } return true; };
  function save(c) { // c: {id, title, named, turns, ctx}
    if (!works || !c.turns.length) return false;
    c.at = Date.now(); if (!put(ONE + c.id, c, c.id)) return false;
    const l = list().filter(x => x.id !== c.id); l.unshift({ id: c.id, title: c.title, at: c.at });
    l.splice(MAX).forEach(x => del(ONE + x.id)); return put(LIST, l, c.id);
  }
  function drop(id) { del(ONE + id); raw(LIST, list().filter(c => c.id !== id)); }
  function rename(id, title) { const c = get(ONE + id); if (!c) return; c.title = title; c.named = 1; raw(ONE + id, c); raw(LIST, list().map(x => x.id === id ? { ...x, title } : x)); }
  // повертаємо щойно видалений чат на місце, з тією самою датою
  function back(c) { put(ONE + c.id, c, c.id); raw(LIST, [...list().filter(x => x.id !== c.id), { id: c.id, title: c.title, at: c.at }]); }
  const load = id => { const c = get(ONE + id); return c && Array.isArray(c.turns) && c.turns.length ? c : null; };
  const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* Посилання на розмову. У ньому лише запитання, відповіді Redagalus щоразу складає сам із бази.
     Тому посилання коротке, а підробити чужу відповідь від імені ІМІ через нього не можна. */
  const pipe = async (bytes, T, f) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new T(f))).arrayBuffer());
  async function pack(turns) {
    const b = await pipe(new TextEncoder().encode(JSON.stringify(turns.map(t => [t.u, t.d ? 1 : 0, t.n || 0]))), CompressionStream, 'deflate-raw');
    return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  async function unpack(s) {
    if (s.length > 12000) throw Error('long');
    const b = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), t = new TextDecoder().decode(await pipe(b, DecompressionStream, 'deflate-raw'));
    if (t.length > 60000) throw Error('long');
    return JSON.parse(t).slice(0, 40).filter(x => Array.isArray(x) && typeof x[0] === 'string' && x[0].trim()).map(x => ({ u: x[0].slice(0, 1500), d: !!x[1], n: /^[sml]$/.test(x[2]) ? x[2] : 0 }));
  }
  return { works, list, save, drop, rename, back, load, id, pack, unpack, clear() { list().forEach(c => del(ONE + c.id)); del(LIST); }, LIST };
})();
