// Експорт каталогу для семантичного пошуку (етап 2h): теми бази, їхні запитання-перефразування й короткий зміст. Лише публічні дані з файлів сайту.
// node hybrid/export-index.mjs [куди]. Без мережі й моделей.
import fs from 'node:fs'; import path from 'node:path'; import { loadEngine } from './load.mjs';
const out = process.argv[2] || path.join(process.env.REDAGALUS_MODELS || path.join(process.env.HOME, 'models'), 'index', 'catalog.json'), X = loadEngine();
const topics = X.run(`(() => { const S = t => { const s = THREAD.S.find(z => z.id.test(t.id)); return s ? 's:' + s.n : /^(ppl|org|med)-/.test(t.id) ? t.id : ''; }, flat = x => [].concat(x || []).flat(9).filter(y => typeof y === 'string');
  return TOPICS.filter(t => !t.chat && !/^me-/.test(t.id)).map(t => ({ id: t.id, t: t.person ? t.person.n + ', ' + (t.person.r || '') : t.t || '', entity: S(t), q: [...new Set([...(t.q || []), t.q0, t.w].filter(Boolean))], body: [...flat(t.o).slice(0, 2), ...flat(t.m).slice(0, 4)].join(' ').slice(0, 900) })); })()`);
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify({ v: 1, topics }));
console.log(`тем ${topics.length}, перефразувань ${topics.reduce((a, t) => a + t.q.length, 0)} → ${out}`);
