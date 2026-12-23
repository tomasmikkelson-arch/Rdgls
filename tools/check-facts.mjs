// Перевірка записів factbase.js. node tools/check-facts.mjs. Код виходу 1, якщо запис не можна показувати
import { loadEngine } from '../hybrid/load.mjs';
const X = loadEngine(), FB = X.run('FACTBASE'), SRC = X.run('SRC'), T = X.ctx.TOPICS, bad = [], seen = new Set();
export function problems(r, FB = X.run('FACTBASE')) { const o = []; if (!FB.NAMES[r.e]) o.push('невідома сутність'); if (!FB.ATTR[r.a]) o.push('невідомий атрибут');
  if ([r.ref, r.ask, r.t].filter(Boolean).length !== 1) o.push('має бути рівно одне з ref, ask, t');
  if (r.ref) { const t = T.find(t => t.id === r.ref[0]), v = t && [].concat(t[r.ref[1]] || []).flat()[r.ref[2]]; if (!v) o.push('ref веде в нікуди'); else if (!(t.src || []).length) o.push('картка без джерела'); }
  if (r.ask) { X.reset(); const a = X.E.ask(r.ask); if (!a || a.none || a.clarify || !(a.src || []).length) o.push('рушій не має відповіді з джерелом'); }
  if (r.t) { const S = [].concat(r.src || []); if (!S.length || !S.every(s => SRC[s] || /^https:\/\/imi\.org\.ua\//.test(s))) o.push('немає джерела на imi.org.ua'); if (!r.p) o.push('немає періоду'); if (!r.ok) o.push('не перевірено (ok)'); if (/\d{1,2}\.\d{1,2}\.(19|20)\d\d/.test(r.t) || /\+?38\d{9}/.test(r.t.replace(/\D/g, ''))) o.push('схоже на приватні дані'); }
  return o; }
FB.F.forEach((r, i) => { const k = [r.e, r.a, r.p || ''].join('|'), P = problems(r); if (seen.has(k)) P.push('дубль'); seen.add(k); if (P.length) bad.push(`${i} ${k}: ${P.join('; ')}`); });
/* сам перевіряльник: зіпсовані записи мають відхилятися */
const M = 'Білий список', broken = [{ e: 'Чорний список', a: 'who', ref: ['wl-makes', 'o', 0, 1] }, { e: M, a: 'nema', ref: ['wl-makes', 'o', 0, 1] }, { e: M, a: 'who', ref: ['wl-makes', 'o', 99, 1] }, { e: M, a: 'who' }, { e: M, a: 'cost', t: 'Участь безплатна.' }, { e: M, a: 'cost', t: 'Участь безплатна.', src: 'https://example.com/', p: '2026', ok: 'х' }, { e: M, a: 'cost', t: 'Участь безплатна.', src: 'wl', p: '2026' }];
const missed = broken.filter(r => !problems(r).length); if (missed.length) bad.push('перевіряльник пропустив ' + JSON.stringify(missed));
const A = Object.keys(FB.ATTR), gaps = Object.keys(FB.NAMES).map(n => `  ${n}: ${A.filter(a => !FB.get(n, a)).join(', ') || 'усе є'}`);
console.log(bad.length ? bad.join('\n') : `записів ${FB.F.length}, усі справні; зіпсованих відхилено ${broken.length} з ${broken.length}`); console.log('Чого бракує:\n' + gaps.join('\n')); process.exit(bad.length ? 1 : 0);
