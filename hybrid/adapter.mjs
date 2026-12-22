// Адаптер (етап 2h): повний шлях Pipeline плюс локальний сервіс тлумачення. Збій, тайм-аут чи відсутність сервісу дають звичайну відповідь рушія без змін.
import './arbiter.js';
const A = globalThis.Arbiter;
export function http(url, timeout = 3000) { return async q => { const r = await fetch(url + '/api/interpret', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(q), signal: AbortSignal.timeout(timeout) }); if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); }; }
const USE = { e5: ['e5'], fg: ['fg'], both: ['e5', 'fg'] };
/** найменший потрібний контекст: репліка, назва поточної цілі, попередня репліка, до 8 тем від словникового пошуку. Жодних ідентифікаторів людини чи розмови */
export function request(E, text, turns, mode) { const cur = E.current()[0], last = turns[turns.length - 1], lex = E.lex(text, 5), ctx = cur ? E.lex(cur.n + ' ' + text, 5) : [], ids = [...new Set([...lex, ...ctx].sort((a, b) => b[1] - a[1]).map(x => x[0]))].slice(0, 8);
  return { v: 1, use: USE[mode], text: text.slice(0, 600), prev: last ? String(last.u).slice(0, 200) : '', target: cur ? { id: cur.id, title: cur.n } : null, lexical: ids }; }
export async function ask(X, text, turns, { mode = 'off', interpret, K, trace } = {}) {
  const { E, P, ctx } = X; if (mode === 'off') { const t = performance.now(), b = await P.ask(text, turns); return { ...b, ms: performance.now() - t }; }
  const z = E.snap(), c = ctx.Contract.of(E.prepare(text), text), cur = E.current()[0] || null, req = request(E, text, turns, mode);
  const t0 = performance.now(), base = await P.ask(text, turns);
  let H = null, err = ''; try { H = A.valid(await interpret(req), E.known); } catch (e) { err = String(e.message || e); } if (!H) return { ...base, ms: performance.now() - t0, hybrid: { error: err || 'порожньо' } };
  const KK = { ...A.T, ...(K || {}) }, R = A.read(H, mode, KK), names = E.names(text), D = A.decide({ near: turns.slice(-3).some(t => t.a && (/^(danger|unsure_safe|safe)/.test(t.a.reasonCode || '') || /^(safety|safe|rt-(threat|attack)|attack|police)/.test(t.a.topic || ''))), clashed: id => A.clash(text, id, E.label(id), E.fold), a: base.a, c, R, names, target: cur && cur.id, cur: cur && cur.id, title: cur && cur.n, K: KK }), info = { R: trace ? R : undefined, D, H: trace ? H : undefined, base: { topic: base.a.topic, reason: base.a.reasonCode } };
  if (!D) return { ...base, ms: performance.now() - t0, hybrid: info };
  const after = E.snap(); E.back(z); let a = null; try { a = D.do === 'worry' ? E.worry(text) : D.do === 'neutral' || D.do === 'ask' ? E.neutral(text, D.opts) : E.askAs(text, D); } catch (e) { info.fail = String(e.message || e); }
  const ok = a && (D.do === 'worry' || D.do === 'neutral' || D.do === 'ask' || !a.none && !a.clarify && ctx.Contract.check(a, { ...c, targets: names }, 'engine').ok);
  if (!ok) { E.back(after); info.rejected = 1; return { ...base, ms: performance.now() - t0, hybrid: info }; }
  return { a: ctx.Envelope.finish(a, { route: 'engine' }), via: 'hybrid:' + D.do, slow: false, grave: false, ms: performance.now() - t0, hybrid: info }; }
