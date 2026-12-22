// Адаптер (етап 2h): повний шлях Pipeline плюс локальний сервіс тлумачення. Збій, тайм-аут чи відсутність сервісу дають звичайну відповідь рушія без змін.
import './arbiter.js';
const A = globalThis.Arbiter;
export function http(url, timeout = 3000) { return async q => { const r = await fetch(url + '/api/interpret', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(q), signal: AbortSignal.timeout(timeout) }); if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); }; }
const USE = { e5: ['e5'], fg: ['fg'], both: ['e5', 'fg'] };
/** Структурований контекст (етап 2h.1): репліка, три попередні репліки людини, усі цілі плану й недавні предмети розмови, аспекти, період, стан події, до 8 тем від словникового пошуку. Жодних ідентифікаторів людини чи розмови */
export function request(E, text, turns, mode, c) { const C = c || (E.contract ? E.contract(text) : null), cur = E.current()[0], last = turns[turns.length - 1], lex = E.lex(text, 5), ctx = cur ? E.lex(cur.n + ' ' + text, 5) : [], ids = [...new Set([...lex, ...ctx].sort((a, b) => b[1] - a[1]).map(x => x[0]))].slice(0, 8);
  const seen = new Set(), targets = [...(C ? C.targets : []).map(t => ({ ...t, from: 'plan' })), ...E.current().slice(0, 4).map(t => ({ ...t, from: 'memory' }))].filter(t => t.n && !seen.has(t.id) && seen.add(t.id)).slice(0, 6).map(t => ({ id: t.id, title: t.n, kind: t.kind || '', from: t.from }));
  return { v: 2, use: USE[mode], text: text.slice(0, 600), prev: last ? String(last.u).slice(0, 200) : '', history: turns.slice(-3).map(t => String(t.u).slice(0, 200)), target: cur ? { id: cur.id, title: cur.n } : null, targets, plan: C ? { intent: C.intent, aspects: C.aspects, period: C.period, event: C.event, risk: C.risk, ambiguous: C.ambiguous } : null, lexical: ids }; }
export async function ask(X, text, turns, { mode = 'off', interpret, K, trace } = {}) {
  const { E, P, ctx } = X; if (mode === 'off') { const t = performance.now(), b = await P.ask(text, turns); return { ...b, ms: performance.now() - t }; }
  const z = E.snap(), c = ctx.Contract.of(E.prepare(text), text), cur = E.current()[0] || null, req = request(E, text, turns, mode, c);
  const t0 = performance.now(), base = await P.ask(text, turns);
  let H = null, err = ''; try { H = A.valid(await interpret(req), E.known); } catch (e) { err = String(e.message || e); } if (!H) return { ...base, ms: performance.now() - t0, hybrid: { error: err || 'порожньо' } };
  const KK = { ...A.T, ...(K || {}) }, R = A.read(H, mode, KK), names = E.names(text), D = A.decide({ signs: ctx.Intent.signs(text), near: turns.slice(-3).some(t => t.a && (/^(danger|unsure_safe|safe)/.test(t.a.reasonCode || '') || /^(safety|safe|rt-(threat|attack)|attack|police)/.test(t.a.topic || ''))), clashed: id => A.clash(text, id, E.label(id), E.fold), a: base.a, c, R, names, target: cur && cur.id, cur: cur && cur.id, title: cur && cur.n, K: KK }), info = { R: trace ? R : undefined, D, H: trace ? H : undefined, base: { topic: base.a.topic, reason: base.a.reasonCode } };
  if (!D) return { ...base, ms: performance.now() - t0, hybrid: info };
  const after = E.snap(); E.back(z); let a = null; try { a = D.do === 'first' ? (E.back(after), E.safeFirst(base.a)) : D.do === 'worry' ? E.worry(text) : D.do === 'neutral' || D.do === 'ask' ? E.neutral(text, D.opts) : E.askAs(text, D); } catch (e) { info.fail = String(e.message || e); }
  const ok = a && (D.do === 'first' || D.do === 'worry' || D.do === 'neutral' || D.do === 'ask' || !a.none && !a.clarify && ctx.Contract.check(a, plan2(E, c, names, D), 'engine').ok);
  if (!ok) { E.back(after); info.rejected = 1; return { ...base, ms: performance.now() - t0, hybrid: info }; }
  return { a: ctx.Envelope.finish(a, { route: 'engine' }), via: 'hybrid:' + D.do, slow: false, grave: false, ms: performance.now() - t0, hybrid: info }; }
/* план після підказки: названі в репліці цілі обов'язкові; якщо модель прив'язала репліку до відомої цілі, перевіряємо саме її. Аспект і період лишаються з плану */
function plan2(E, c, names, D) { const cur = E.current().find(e => e.id === D.entity), T = names.length ? names : D.entity ? [{ id: D.entity, n: cur ? cur.n : '' }].filter(t => t.n) : c.targets.filter(t => !/^s:/.test(t.id)); return { ...c, targets: T }; }
