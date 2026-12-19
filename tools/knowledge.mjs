// Робить із imi.js читабельну базу знань: node tools/knowledge.mjs
import fs from 'node:fs'; import vm from 'node:vm';
const ctx = vm.createContext({ console });
vm.runInContext(['kb', 'answers', 'questions', 'people', 'media', 'think', 'persona', 'talk', 'world', 'guess', 'talkback', 'imi'].map(f => fs.readFileSync(new URL(`../${f}.js`, import.meta.url), 'utf8')).join('\n') + '\n;this.X = { SRC, PARTS, SHORT: IMI_TOPICS }', ctx);
const { SRC, PARTS } = ctx.X, dir = new URL('../knowledge/', import.meta.url); fs.mkdirSync(dir, { recursive: true });
const FILES = [['bilyj-spysok', 'Білий список', /^wl/], ['mapa', 'Мапа рекомендованих медіа', /^m[A-Z0-9]/], ['standarty', 'Професійні стандарти та етика', /^s[A-Z]/], ['seksyzm', 'Сексизм і жінки в новинах', /^x/], ['svoboda-slova', 'Барометр і свобода слова', /^b/], ['zlochyny-rf', 'Злочини росії проти медіа', /^r/], ['slapp', 'SLAPP і суди', /^p/], ['prava', 'Права журналіста', /^l/], ['proyekty', 'ІМІ та його проєкти', /^i/]];
const index = [];
for (const [file, title, rx] of FILES) {
  const ids = Object.keys(PARTS).filter(k => rx.test(k)), out = [`# ${title}`, '', 'Факти лише з матеріалів Інституту масової інформації. Під кожним розділом стоїть джерело.', ''];
  for (const id of ids) { const p = PARTS[id], [t, d, u] = SRC[p.s]; out.push(`## ${p.h}`, ''); p.v.forEach(v => out.push(Array.isArray(v) ? v.map(x => '- ' + x).join('\n') : v, '')); out.push(`Джерело [${t}](${u}), ${d}`, ''); }
  fs.writeFileSync(new URL(file + '.md', dir), out.join('\n')); index.push({ file: file + '.md', title, parts: ids.length });
}
fs.writeFileSync(new URL('index.json', dir), JSON.stringify({ topics: index, parts: Object.fromEntries(Object.entries(PARTS).map(([k, p]) => [k, { h: p.h, v: p.v, url: SRC[p.s][2] }])) }, null, 1));
fs.writeFileSync(new URL('README.md', dir), '# База знань Redagalus\n\nФакти з матеріалів ІМІ, зібрані за темами. Файли створює `node tools/knowledge.mjs` із `imi.js`.\n\n' + index.map(i => `- [${i.title}](${i.file}), розділів ${i.parts}`).join('\n') + '\n');
console.log(index.map(i => i.title + ' ' + i.parts).join(', '));
