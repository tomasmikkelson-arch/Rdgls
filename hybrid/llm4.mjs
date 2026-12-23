// Дослід Qwen3.5-4B (гілка qwen35-4b). Безпека, балачка й команди лишаються рушієві, модель їх не бачить.
// Далі: модель переписує репліку як самостійне запитання → пошук E5 дає до 6 фактів → модель називає номери фактів і складає відповідь лише за ними.
//   card   за номером показуємо готову картку з бази дослівно
//   text   показуємо текст моделі, якщо він пройшов перевірку; для права й безпеки завжди картка
import { understand, guarded } from './adapter.mjs'; import { answerUnit } from './render.mjs';
const HOT = a => a.grave || /^(danger_|unsure_safe|harm_|policy)/.test(a.reasonCode || '') || !!a._pol || /^(safety|safe|sos|rt-(threat|attack)|attack)$/.test(a.topic || '');
export const EXACT = /^(rt-|attack|cyber|safety|safe|slapp|refute|sos|law|police)/; /* погоджені поради: лише дослівно */
export const plain = a => [a.title || '', ...(a.blocks || []).flatMap(b => [b.person && b.person.n + ', ' + b.person.r, ...(b.people || []).map(p => p.n ? p.n + ', ' + (p.r || '') : ''), b.h, b.p, ...(b.list || []), ...(b.steps || [])])].filter(x => typeof x === 'string' && x).join(' ').replace(/\s+/g, ' ');
const show = u => (u.title && !u.text.includes(u.title.slice(0, 12)) ? u.title + ': ' : '') + u.text;
/* кожне число й кожна власна назва відповіді мають бути у вжитих фактах або в самому запитанні */
const fold = s => s.toLowerCase().replace(/[іїйы]/g, 'и').replace(/[еёєэ]/g, 'е').replace(/[ьъ’'ʼ]/g, ''), LAT = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ю: 'yu', я: 'ya' };
const sk = s => [...fold(s)].map(c => LAT[c] ?? c).join('').replace(/kh/g, 'h').replace(/[aeiouy]/g, '').replace(/g/g, 'h').replace(/w/g, 'v');
export function verify(text, src) { const bad = [], N = new Set(src.match(/\d+/g) || []), W = (src.match(/[\p{L}’'ʼ]+/gu) || []).map(sk).filter(w => w.length > 1); for (const n of text.match(/\d+/g) || []) if (!N.has(n)) bad.push(n);
  for (const m of text.matchAll(/(^|[.!?…]\s+|[«"(]?)([\p{Lu}][\p{L}’'ʼ-]+)/gu)) { if (m.index === 0 || /[.!?…]\s+$/.test(text.slice(0, m.index + m[1].length))) continue; const w = sk(m[2]), k = w.slice(0, Math.max(2, Math.min(w.length, 4))); if (w.length > 1 && !W.some(z => z.startsWith(k))) bad.push(m[2]); } return bad; }
const last = t => { const x = t[t.length - 1]; return x ? x.u.slice(0, 160) : ''; };
export async function ask(X, text, turns, { search, rewrite, answer, units, K = 6 }) { const { E, ctx } = X, t0 = performance.now(), info = {}, end = (r, how) => ({ card: r, text: null, how, info, ms: performance.now() - t0 });
  const z = E.snap(), U = await understand(X, text, turns, async q => { const r = await rewrite(q); info.rwt = r; return { action: r.action, question: r.question, from: r.from }; }); let base = U.pre && U.pre.r, after = U.pre && U.pre.after; if (!base) { E.back(z); base = await X.P.ask(text, turns); after = E.snap(); }
  info.rw = { act: U.act, q: U.q, why: U.why, raw: U.raw }; const a0 = base.a, keep = how => { E.back(after); return end(a0, how); };
  if (guarded(E, a0, text) || HOT(a0) || a0.chat || a0.repeat || /безпека|небезпека|команда/.test(U.why || '') || ctx.Intent.risk(text) || ctx.Intent.harm(text) || ctx.Safety.hint(text) >= 2) return keep('рушій: безпека, балачка чи команда');
  const q = U.act === 'rewrite' ? U.q : text; let H; try { H = await search({ text: q.slice(0, 600), prev: '', targets: [], about: [], own: { text: '' }, variant: 'last', rerank: false }); } catch (e) { return keep('збій пошуку: ' + e.message); }
  /* відповідь рушія на те саме запитання теж серед кандидатів, нічим не позначена */
  let own = null, ownA = null; if (U.act === 'rewrite') { E.back(z); E.alone(); const r = await X.P.ask(q, []); ownA = r.a; } else ownA = a0; if (HOT(ownA)) ownA = null; if (ownA && !ownA.none && !ownA.clarify && !ownA.chat) own = plain(ownA);
  const L = [], seen = []; const put = (t, o) => { const s = t.replace(/\s+/g, ' ').trim(); if (!s || seen.some(x => x.includes(s.slice(0, 90)) || s.includes(x.slice(0, 90)))) return; seen.push(s); L.push({ t: s, ...o }); };
  for (const h of H.units || []) { const u = units.get(h.id || h.unit); if (u) put(show(u), { u }); if (L.length >= K - (own ? 1 : 0)) break; } if (own) put(own, { own: 1 }); info.cand = L.map(c => c.own ? 'own' : c.u.id);
  let R; try { R = await answer({ q, talk: U.act === 'rewrite' || !turns.length ? '' : last(turns), facts: L.map(c => c.t) }); } catch (e) { return keep('збій моделі: ' + e.message); } info.r = R;
  if (R.bad) return keep('форма не збіглася'); if (R.none) { E.back(z); const a = E.noInfo ? E.noInfo(text) : null; E.back(after); return { card: a0.none || a0.clarify ? a0 : a || NONE, text: null, how: 'немає факту', info, ms: performance.now() - t0 }; }
  const P = R.use.map(n => L[n - 1]), c = P[0]; let a = null; if (c.own) { if (U.act === 'rewrite') { E.back(z); E.alone(); a = (await X.P.ask(q, [])).a; } else { E.back(after); a = a0; } } else { E.back(z); try { a = answerUnit(X, q, c.u); } catch { a = null; } if (!a || a.none || a.clarify) a = { topic: c.u.topic, title: c.u.title, blocks: [{ p: c.u.text, lead: 1 }], src: c.u.src }; }
  if (E.saw) E.saw(a, 1); const exact = P.some(p => EXACT.test(p.own ? (ownA.topic || '') : p.u.topic || '')), bad = verify(R.text, P.map(p => p.t).join(' ') + ' ' + q + ' ' + text); info.exact = exact; info.unsupported = bad;
  return { card: a, text: R.text && !exact && !bad.length ? R.text : null, how: 'модель', info, ms: performance.now() - t0 }; }
const NONE = { topic: '', none: 1, blocks: [{ p: 'У моїй базі цього немає. Сформулюйте запитання інакше або зверніться до ІМІ за номером (050) 447-70-63.' }], reasonCode: 'no_match' };
